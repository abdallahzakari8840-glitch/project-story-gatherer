// Shared, isomorphic helpers that turn a Wikipedia article extract into the
// short sourced answer Thoth shows when the AI gateway is unavailable.
// Used by the server handler (wikipedia.server.ts) and by the browser
// fallback (ThothGuide), so it must stay free of Node/browser-only APIs.

export type WikiLang = "ar" | "en";

/** Strip punctuation/quotes that hurt full-text search and cap the length. */
export function cleanQuery(question: string): string {
  return question
    .replace(/[؟?!"«»""]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/**
 * Take the lead paragraphs of a plaintext extract up to ~maxChars.
 * Short heading-like fragments are skipped (except when nothing else exists).
 */
export function leadText(extract: string, maxChars = 950): string {
  const paragraphs = extract
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const picked: string[] = [];
  let total = 0;
  for (const paragraph of paragraphs) {
    // Skip short fragments (headings, captions) whenever real prose exists.
    if (paragraph.length < 30 && paragraphs.some((p) => p.length >= 30)) continue;
    if (total + paragraph.length > maxChars && picked.length > 0) break;
    picked.push(paragraph.length > maxChars ? paragraph.slice(0, maxChars) : paragraph);
    total += paragraph.length;
    if (total >= maxChars) break;
  }
  return picked.join("\n\n");
}

/** Compose the final answer text (body + sources line), or null if unusable. */
export function composeWikiAnswer(input: {
  title: string;
  url: string;
  extract: string;
  lang: WikiLang;
}): string | null {
  const body = leadText(input.extract);
  if (!body || body.replace(/[^\p{L}\p{N}]/gu, "").length < 20) return null;
  const heading = input.lang === "ar" ? "المصادر:" : "Sources:";
  return `${body}\n\n${heading}\n- [${input.title}](${input.url})`;
}
