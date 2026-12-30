// Translates small batches of the portal's Arabic text while preserving order.
// Primary: MyMemory's free API (no key needed); per string, when MyMemory is
// quota-blocked or unreachable, Google Translate's lightweight endpoint is
// tried next, so a single exhausted quota cannot strand a chapter in Arabic.
// Setting MYMEMORY_EMAIL (the site
// owner's real email) raises MyMemory's daily quota tenfold. Failures are
// isolated per string: the response keeps the same length/order with `null`
// for strings that could not be translated yet, so one quota hit no longer
// discards the whole batch. A 502 is returned only when every string failed
// (the browser then retries through its own connection).
import { z } from "zod";

const bodySchema = z.object({
  // Chapter paragraphs can run to several thousand characters; the limit
  // only guards against abuse, the client batches far below these values.
  texts: z.array(z.string().min(1).max(4000)).min(1).max(50),
});

function decodeHtmlEntities(text: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (body.startsWith("#")) {
      const code = parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return named[body.toLowerCase()] ?? match;
  });
}

/** MyMemory accepts at most ~500 chars per query; pack sentences under the limit. */
function splitForMyMemory(text: string, max = 450): string[] {
  const sentences = text.match(/[^.!؟?؛;\n]+[.!؟?؛;\n]*/g) ?? [text];
  const chunks: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).length > max && cur) {
      chunks.push(cur);
      cur = "";
    }
    cur += s;
    while (cur.length > max) {
      const cut = cur.lastIndexOf(" ", max);
      const at = cut > 40 ? cut : max;
      chunks.push(cur.slice(0, at));
      cur = cur.slice(at);
    }
  }
  if (cur) chunks.push(cur);
  return chunks.filter(Boolean);
}

async function translateOneViaMyMemory(text: string): Promise<string> {
  const contactEmail = process.env["MYMEMORY_EMAIL"]?.trim();
  const contact = contactEmail ? `&de=${encodeURIComponent(contactEmail)}` : "";
  const parts: string[] = [];
  for (const chunk of splitForMyMemory(text)) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=ar|en${contact}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`mymemory ${res.status}`);
    const data = (await res.json()) as {
      responseStatus?: number | string;
      responseData?: { translatedText?: string };
    };
    const translated = data.responseData?.translatedText;
    if (
      !translated ||
      String(data.responseStatus) !== "200" ||
      /MYMEMORY WARNING|YOU USED ALL/i.test(translated)
    ) {
      throw new Error("mymemory quota or bad response");
    }
    parts.push(decodeHtmlEntities(translated));
  }
  return parts.join("");
}

async function translateOneViaGoogle(text: string): Promise<string> {
  const parts: string[] = [];
  for (const chunk of splitForMyMemory(text)) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=${encodeURIComponent(chunk)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`google ${res.status}`);
    const data = (await res.json()) as unknown;
    const segments = Array.isArray(data) ? (data[0] as unknown) : null;
    if (!Array.isArray(segments)) throw new Error("google bad response");
    const translated = segments
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
      .join("");
    if (!translated) throw new Error("google empty response");
    parts.push(translated);
  }
  return parts.join("");
}

async function translateBatchViaMyMemory(texts: string[]): Promise<(string | null)[]> {
  const results: (string | null)[] = new Array(texts.length);
  let next = 0;
  async function worker() {
    while (next < texts.length) {
      const i = next++;
      try {
        results[i] = await translateOneViaMyMemory(texts[i]!);
      } catch {
        /* MyMemory quota/network: fall through to the Google endpoint. */
        try {
          results[i] = await translateOneViaGoogle(texts[i]!);
        } catch {
          results[i] = null;
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return results;
}

export async function handleTranslate(request: Request) {
  let texts: string[];
  try {
    const body = bodySchema.parse(await request.json());
    texts = body.texts;
    if (texts.reduce((sum, text) => sum + text.length, 0) > 24000) throw new Error("too long");
  } catch {
    return Response.json({ error: "طلب ترجمة غير صالح." }, { status: 400 });
  }

  const translations = await translateBatchViaMyMemory(texts);
  if (translations.every((t) => t === null)) {
    console.error("MyMemory translation failed for the whole batch (quota or network)");
    return Response.json({ error: "تعذّرت الترجمة الآن." }, { status: 502 });
  }
  return Response.json(
    { translations },
    { headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
