// Wikipedia lookups used by the Thoth guide's tools. Runs on the server only.
import { composeWikiAnswer, type WikiLang } from "./wiki-answer";
import { detectLang, rankWikiHits, smartQuery } from "./thoth-brain";

const UA = "Hadarat-Educational/1.0";

type Lang = "ar" | "en";

async function wikiApi(lang: Lang, params: Record<string, string>) {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    format: "json",
    formatversion: "2",
    utf8: "1",
    ...params,
  }).toString();
  const res = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA } });
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

const stripTags = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

export async function searchWikipedia(query: string, lang: Lang = "ar") {
  const data = (await wikiApi(lang, {
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "5",
  })) as { query?: { search?: { title: string; snippet: string }[] } };
  const results = (data.query?.search ?? []).map((r) => ({
    title: r.title,
    snippet: stripTags(r.snippet),
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
  }));
  return { lang, query, results };
}

export async function readWikipedia(title: string, lang: Lang = "ar") {
  const data = (await wikiApi(lang, {
    action: "query",
    prop: "extracts",
    explaintext: "1",
    redirects: "1",
    titles: title,
  })) as { query?: { pages?: { title: string; extract?: string; missing?: boolean }[] } };
  const page = data.query?.pages?.[0];
  if (!page || page.missing || !page.extract) return { found: false, title, lang };
  const text = page.extract.replace(/\n{3,}/g, "\n\n");
  return {
    found: true,
    lang,
    title: page.title,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
    // Keep the tool result compact: the lead and first sections carry most answers.
    text: text.length > 7000 ? text.slice(0, 7000) + "\n…" : text,
  };
}

/**
 * Direct (no-LLM) answer built from the best Wikipedia match.
 * Used when the AI gateway is not configured or fails, so Thoth still
 * answers instead of dying with a generic error. The question is turned
 * into a focused search query, hits are ranked by relevance to it, and
 * the question's own language is tried first (then the other one).
 * Returns null when nothing usable was found (including when Wikipedia
 * is unreachable from the server).
 */
export async function answerFromWikipedia(
  question: string,
  lang: Lang = "ar",
): Promise<string | null> {
  const query = smartQuery(question);
  if (!query) return null;
  const detected = detectLang(question, lang);
  const order: Lang[] = detected === "en" ? ["en", "ar"] : ["ar", "en"];
  for (const candidate of order) {
    try {
      const { results } = await searchWikipedia(query, candidate);
      for (const hit of rankWikiHits(results, query).slice(0, 3)) {
        const article = await readWikipedia(hit.title, candidate);
        if (!article.found || !("text" in article) || !article.url) continue;
        const answer = composeWikiAnswer({
          title: article.title,
          url: article.url,
          extract: article.text,
          lang: candidate as WikiLang,
        });
        if (answer) return answer;
      }
      // Short queries may be exact article titles that search ranked poorly.
      if (query.split(/\s+/).length <= 4) {
        const article = await readWikipedia(query, candidate);
        if (article.found && "text" in article && article.url) {
          const answer = composeWikiAnswer({
            title: article.title,
            url: article.url,
            extract: article.text,
            lang: candidate as WikiLang,
          });
          if (answer) return answer;
        }
      }
    } catch {
      // Network/HTTP failure for this language — try the next one.
    }
  }
  return null;
}
