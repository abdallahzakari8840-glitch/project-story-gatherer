// Browser-side Wikipedia fallback for Thoth.
//
// The /api/chat route answers with the configured AI model when AI_API_KEY
// is set on the server, and from Wikipedia server-side when it is not.
// But in environments where the server itself cannot reach the gateway or
// Wikipedia (e.g. sandboxed previews), the request fails outright. The
// visitor's browser usually can reach Wikipedia, so ThothGuide retries the
// question directly against the Wikipedia API (which allows CORS via
// origin=*) and renders the result as if the server had answered.
import { composeWikiAnswer, type WikiLang } from "@/lib/ai/wiki-answer";
import {
  detectIntent,
  detectLang,
  intentAnswer,
  rankWikiHits,
  smartQuery,
  type ThothContext,
} from "@/lib/ai/thoth-brain";

type WikiSearchPage = { title: string };
type WikiArticlePage = { title: string; extract?: string; missing?: boolean };

async function wikiApi(lang: WikiLang, params: Record<string, string>) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    format: "json",
    formatversion: "2",
    utf8: "1",
    origin: "*",
    ...params,
  }).toString();
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

async function bestArticle(lang: WikiLang, query: string) {
  const search = (await wikiApi(lang, {
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "5",
  })) as { query?: { search?: WikiSearchPage[] } };
  for (const hit of rankWikiHits(search.query?.search ?? [], query).slice(0, 3)) {
    const data = (await wikiApi(lang, {
      action: "query",
      prop: "extracts",
      explaintext: "1",
      redirects: "1",
      titles: hit.title,
    })) as { query?: { pages?: WikiArticlePage[] } };
    const page = data.query?.pages?.[0];
    if (page && !page.missing && page.extract) return page;
  }
  return null;
}

/**
 * Answer a question directly in the browser, or null. Persona questions
 * ("مين أنت؟", greetings, thanks, help, site civilizations) are answered
 * instantly from Thoth's built-in knowledge; everything else goes to
 * Wikipedia with a focused query and relevance-ranked hits.
 */
export async function answerFromWikipediaInBrowser(
  question: string,
  lang: WikiLang,
  ctx?: ThothContext,
): Promise<string | null> {
  const detected = detectLang(question, lang);
  const intent = detectIntent(question);
  if (intent) return intentAnswer(intent, detected, ctx);
  const query = smartQuery(question);
  if (!query) return null;
  const order: WikiLang[] = detected === "en" ? ["en", "ar"] : ["ar", "en"];
  for (const candidate of order) {
    try {
      const page = await bestArticle(candidate, query);
      if (!page?.extract) continue;
      const answer = composeWikiAnswer({
        title: page.title,
        url: `https://${candidate}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
        extract: page.extract,
        lang: candidate,
      });
      if (answer) return answer;
    } catch {
      // Try the other language / give up to the caller's error UI.
    }
  }
  return null;
}

/** Extract the last user text from a chat transport request body. */
export function lastUserTextFromBody(body: unknown): string | null {
  let parsed: unknown = body;
  if (typeof body === "string") {
    try {
      parsed = JSON.parse(body);
    } catch {
      return null;
    }
  }
  const messages = (parsed as { messages?: unknown })?.messages;
  if (!Array.isArray(messages)) return null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i] as { role?: string; parts?: unknown; content?: unknown };
    if (message?.role !== "user") continue;
    if (Array.isArray(message.parts)) {
      const text = message.parts
        .map((p) =>
          p && typeof p === "object" && (p as { type?: string }).type === "text"
            ? String((p as { text?: unknown }).text ?? "")
            : "",
        )
        .join("")
        .trim();
      if (text) return text;
    }
    if (typeof message.content === "string" && message.content.trim())
      return message.content.trim();
  }
  return null;
}

/**
 * Wrap plain answer text in the UI-message SSE stream format that
 * useChat/DefaultChatTransport parses (same bytes the AI SDK emits:
 * text-start / text-delta / text-end, then [DONE]).
 */
export function uiStreamResponse(text: string): Response {
  const lines = [
    { type: "text-start", id: "wiki-fallback-text" },
    { type: "text-delta", id: "wiki-fallback-text", delta: text },
    { type: "text-end", id: "wiki-fallback-text" },
  ]
    .map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`)
    .join("");
  return new Response(lines + "data: [DONE]\n\n", {
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}
