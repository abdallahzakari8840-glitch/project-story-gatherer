// Thoth's shared "brain": persona intents (identity, greetings, thanks,
// help, site questions), question-language detection, smarter Wikipedia
// query building, best-hit ranking and answers taken from the chapter the
// student is reading. Isomorphic (no Node/browser-only APIs): used by the
// /api/chat server handler and by the browser fallback in ThothGuide.
import { cleanQuery, type WikiLang } from "./wiki-answer";

export type ThothIntent = "identity" | "greeting" | "thanks" | "help" | "site";
export type ThothContext =
  | { civ?: string | undefined; chapter?: string | undefined; excerpt?: string | undefined }
  | undefined;

/** Strip Arabic diacritics and unify letterforms for robust matching. */
export function normalizeArabic(text: string): string {
  return text
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ئ/g, "ي")
    .replace(/ؤ/g, "و");
}

function tokens(text: string): string[] {
  return normalizeArabic(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const AR_STOPWORDS = new Set([
  "في", "من", "الي", "علي", "عن", "ان", "ما", "هو", "هي", "كان", "كانت", "يكون", "تكون",
  "مع", "هذا", "هذه", "ذلك", "التي", "الذي", "ثم", "قد", "لم", "لن", "لا", "كل", "اي",
  "بين", "عند", "لدي", "غير", "اكثر", "ايضا", "لماذا", "متي", "اين", "كيف", "كم", "هل",
  "ماذا", "له", "لها", "به", "بها", "فيه", "فيها", "منه", "منها", "عليه", "عليها", "اليه",
  "اليها", "ذو", "ذات", "بعد", "قبل", "حتي", "منذ", "عبر", "نحو", "دون", "ضمن", "او", "ام",
  "ايا", "ايها", "انها", "انه", "لقد", "قدما", "بينما", "حيث", "لذا", "لذلك",
]);

const EN_STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being", "what", "who",
  "whom", "when", "where", "why", "how", "did", "do", "does", "done", "in", "on", "of",
  "to", "and", "or", "for", "with", "at", "by", "from", "about", "tell", "me", "please",
  "many", "much", "old", "it", "its", "this", "that", "these", "those", "as", "into",
]);

function contentTokens(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokens(text)) {
    if (t.length < 2) continue;
    if (AR_STOPWORDS.has(t) || EN_STOPWORDS.has(t)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

/** Light Arabic-friendly stem used only for keyword matching. */
function stem(token: string): string {
  let s = token.replace(/^(وال|فال|بال|كال|لل|ال)/, "");
  s = s.replace(/(اتهما|ات|ون|ين|نا|ها|هم|هن|كم|ني|وا|ان|ه|ي|ا|ت)$/, "");
  return s.length >= 2 ? s : token;
}

function stemMatch(q: string, s: string): boolean {
  if (q === s) return true;
  const [short, long] = q.length <= s.length ? [q, s] : [s, q];
  return short.length >= 2 && long.startsWith(short) && long.length - short.length <= 2;
}

/** Detect the language of the question itself (falls back to the UI language). */
export function detectLang(text: string, fallback: WikiLang = "ar"): WikiLang {
  const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (arabic >= 2 && arabic >= latin) return "ar";
  if (latin >= 2 && arabic === 0) return "en";
  if (latin >= 2 && latin > arabic) return "en";
  return fallback;
}

const IDENTITY_PATTERNS: RegExp[] = [
  /(?:^|\s)(مين|من)\s+(انت|انتي|انتا)(?=\s|[؟?.,،]|$)/,
  /عرف\s*(ب|عن)?\s*نفسك/,
  /ما\s+اسمك|اسمك\s+ايه|ايه\s+اسمك/,
  /(مين|من)\s+هو\s+تحوت/,
  /ما\s+هو\s+تحوت/,
  /تحوت\s+(مين|من\s+هو)/,
  /who\s+are\s+you/,
  /what\s+is\s+your\s+name/,
  /introduce\s+yourself/,
  /tell\s+me\s+about\s+yourself/,
];

/** Full-message greetings (optional polite tails), so real questions are not hijacked. */
const GREETING_RE =
  /^(السلام عليكم|سلام عليكم|السلام|سلام|اهلا وسهلا|اهلا|مرحبا|هلا|هاي|صباح الخير|مساء الخير|hello|hi|hey|salam|good morning|good evening|good afternoon)(\s+بك)?(\s+ورحمه الله)?(\s+وبركاته)?$/;

const HELP_RE =
  /(تقدر|تستطيع)\s+(تساعدني|تجاوبني|تخدمني)|تساعدني\s+في\s+(ايه|ماذا)|ماذا\s+تستطيع|ما\s+الذي\s+يمكنك|كيف\s+تساعدني|ممكن\s+(تساعدني|تساعد)|what\s+can\s+you\s+do|how\s+can\s+you\s+help/;

const SITE_PATTERNS: RegExp[] = [
  /الحضارات\s+(الموجوده|في\s+الموقع|الموجوده\s+في\s+الموقع)/,
  /حضارات\s+(الموقع|في\s+الموقع)/,
  /ايه\s+الحضارات|ما\s+هي\s+الحضارات\s+(الموجوده|في)/,
  /what\s+civilizations/,
  /civilizations\s+(are\s+)?(in|on|here)\b/,
  /civilizations\s+does\s+(the|this)\s+(site|website)/,
];

function wordCount(text: string): number {
  return tokens(text).length;
}

/**
 * Recognise persona/site intents that Thoth can answer instantly (no AI key
 * or network needed): identity, greetings, thanks, capabilities and
 * "which civilizations are on this site?". Guards keep real content
 * questions flowing to the normal answering paths.
 */
export function detectIntent(question: string): ThothIntent | null {
  const raw = question.trim();
  if (!raw) return null;
  const full = normalizeArabic(raw).replace(/\s+/g, " ").trim();
  if (full === "تحوت" || full === "يا تحوت") return "identity";
  if (wordCount(full) <= 8 && IDENTITY_PATTERNS.some((re) => re.test(full.toLowerCase()))) {
    return "identity";
  }
  // Drop a leading vocative ("يا تحوت، …" / "تحوت، …") for the other intents.
  const norm = full.replace(/^(يا\s+)?تحوت\s*[,،:\-]?\s*/, "");
  if (!norm) return null;
  const lower = norm.toLowerCase();
  const words = wordCount(norm);
  if (GREETING_RE.test(lower)) return "greeting";
  if (words <= 6 && !/[?؟]/.test(raw) && /(شكرا|مشكور|thank|thanks)/.test(lower)) return "thanks";
  if (words <= 6 && HELP_RE.test(lower)) return "help";
  if (SITE_PATTERNS.some((re) => re.test(lower))) return "site";
  return null;
}

const CIVS_AR: [string, string][] = [
  ["الحضارة المصرية القديمة", "أرض الفراعنة والأهرامات"],
  ["الحضارة العراقية القديمة (بلاد الرافدين)", "أرض الكتابة الأولى والقوانين"],
  ["الحضارة اليونانية القديمة", "مهد الفلسفة والديمقراطية"],
  ["الحضارة الرومانية", "إمبراطورية القانون والطرق"],
  ["الحضارة الصينية القديمة", "إمبراطورية الوسط والاختراعات"],
  ["الحضارة العربية الإسلامية", "عصر الذهب والعلوم"],
  ["عصر الثورة الصناعية", "من الآلة البخارية إلى العالم الحديث"],
];

const CIVS_EN: [string, string][] = [
  ["Ancient Egyptian Civilization", "Land of the Pharaohs and Pyramids"],
  ["Ancient Iraqi Civilization (Mesopotamia)", "Land of the First Writing and Laws"],
  ["Ancient Greek Civilization", "Cradle of Philosophy and Democracy"],
  ["Roman Civilization", "Empire of Law and Roads"],
  ["Ancient Chinese Civilization", "Middle Empire of Inventions"],
  ["Arab-Islamic Civilization", "The Golden Age of Science"],
  ["The Industrial Revolution", "From the Steam Engine to the Modern World"],
];

/** Canned, instant answer for a detected intent, in the question's language. */
export function intentAnswer(intent: ThothIntent, lang: WikiLang, ctx?: ThothContext): string {
  const en = lang === "en";
  const chapterLine = ctx?.chapter
    ? en
      ? `\n\nI see you are reading “${ctx.chapter}” — ask me anything about it.`
      : `\n\nوأراك الآن تقرأ فصل «${ctx.chapter}» — اسألني عن أي شيء فيه.`
    : "";
  switch (intent) {
    case "identity":
      return (
        (en
          ? "I'm Thoth, your smart guide on the Hadarat website — named after the ancient Egyptian god of wisdom, knowledge, and writing. I can help with history, civilizations, archaeology, and geography, and I also answer general questions about science, nature, and everyday life, searching Wikipedia and the site's content and showing you the sources.\n\nTry asking: “Why did Egyptians build the pyramids?” or “What is Africa's longest river?”"
          : "أنا تحوت، مرشدك الذكي في موقع «حضارات» — سُمّيت على اسم إله الحكمة والمعرفة والكتابة عند المصريين القدماء. أساعدك في أسئلة التاريخ والحضارات والآثار والجغرافيا، وأجيبك أيضاً عن الأسئلة العامة في العلوم والطبيعة والحياة اليومية، مستعيناً بويكيبيديا وبمحتوى الموقع مع ذكر المصادر.\n\nجرّب أن تسألني مثلاً: «لماذا بنى المصريون الأهرامات؟» أو «ما أطول نهر في أفريقيا؟»") +
        chapterLine
      );
    case "greeting":
      return en
        ? "Hello and welcome! I'm Thoth, your guide on the Hadarat site. Ask me about history and civilizations, or any general question you have.\n\nTry: “Who was Hammurabi?” or “What is the longest river in Africa?”"
        : "أهلاً وسهلاً بك! أنا تحوت، مرشدك في موقع «حضارات». اسألني عن التاريخ والحضارات أو أي سؤال عام يخطر ببالك.\n\nجرّب: «من هو حمورابي؟» أو «ما أطول نهر في أفريقيا؟»";
    case "thanks":
      return en
        ? "You're welcome! Happy to help. If you have another question — about a chapter you're reading or any general topic — I'm here."
        : "العفو! سعيد بمساعدتك. إن كان لديك سؤال آخر — عن فصل تقرأه أو أي معلومة عامة — فأنا هنا.";
    case "help":
      return en
        ? "Here's how I can help:\n- Explain the chapters of the site's seven civilizations — their events and key figures.\n- Answer history, geography, and archaeology questions from Wikipedia, with sources.\n- Summarize and simplify any part of the chapter you're reading.\n- Answer general questions about science, nature, and everyday life.\n\nType your question and I'll answer right away."
        : "أستطيع مساعدتك في:\n- شرح فصول الحضارات السبع في الموقع وأحداثها وشخصياتها.\n- الإجابة عن أسئلة التاريخ والجغرافيا والآثار من ويكيبيديا مع ذكر المصادر.\n- تلخيص أي جزء من الفصل الذي تقرأه الآن وشرحه بطريقة أبسط.\n- الإجابة عن الأسئلة العامة في العلوم والطبيعة والحياة اليومية.\n\nاكتب سؤالك وسأجيبك فوراً.";
    case "site": {
      const list = (en ? CIVS_EN : CIVS_AR).map(([name, short]) => `- ${name}: ${short}`).join("\n");
      return en
        ? `The Hadarat website explores seven great civilizations:\n${list}\n\nOpen any of them from the home page to start its journey, or ask me about one here.`
        : `يعرض موقع «حضارات» سبع حضارات كبرى:\n${list}\n\nاختر أياً منها من الصفحة الرئيسية لتبدأ رحلتها، أو اسألني عنها هنا.`;
    }
  }
}

const AR_FILLER_RE =
  /^(من فضلك|لو سمحت|ارجوك|أرجوك|يا تحوت|تحوت|عايز اعرف|عاوز اعرف|اريد ان اعرف|أريد أن أعرف|ابحث عن|ابحث لي عن)(?=\s|$)\s*[,،]?\s*/;
const AR_LEAD_RE =
  /^(ما هو|ما هي|من هو|من هي|من هم|ما اسم|من|ما|ماذا|متى|أين|اين|لماذا|كيف|كم|هل|مين|ايه|إيه)\s+/;
const EN_LEAD_RE =
  /^(who is|who was|who were|what is|what was|what are|what were|when is|when was|when did|where is|where was|where are|why is|why was|why did|why does|how many|how much|how old is|how old was|tell me about|search for|look up)\s+/i;

/**
 * Turn a natural question into a focused Wikipedia search query by removing
 * polite fillers and leading question words ("من هو حمورابي؟" → "حمورابي").
 */
export function smartQuery(question: string): string {
  const cleaned = cleanQuery(question);
  let q = cleaned;
  let prev = "";
  while (q !== prev) {
    prev = q;
    q = q
      .replace(AR_FILLER_RE, "")
      .replace(EN_LEAD_RE, "")
      .replace(AR_LEAD_RE, "")
      .trim();
  }
  return q || cleaned;
}

export interface WikiHit {
  title: string;
  snippet?: string;
}

/** Rank search hits by relevance to the query (exact-title and token overlap). */
export function rankWikiHits<T extends WikiHit>(results: T[], query: string): T[] {
  const qNorm = normalizeArabic(query).toLowerCase().replace(/\s+/g, " ").trim();
  const qStems = contentTokens(query).map(stem);
  const scored = results.map((r, i) => {
    const titleNorm = normalizeArabic(r.title).toLowerCase().replace(/\s+/g, " ").trim();
    let score = 0;
    if (titleNorm === qNorm) score += 10;
    else if (qNorm.length >= 3 && titleNorm.includes(qNorm)) score += 5;
    const titleStems = tokens(r.title).map(stem);
    const snippetStems = new Set(tokens(r.snippet ?? "").map(stem));
    for (const qs of qStems) {
      if (titleStems.some((ts) => stemMatch(qs, ts))) score += 3;
      else if ([...snippetStems].some((ss) => stemMatch(qs, ss))) score += 1;
    }
    return { r, score, i };
  });
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored.map((s) => s.r);
}

/**
 * Answer from the chapter excerpt the student is currently reading, when the
 * question clearly relates to it (keyword overlap). Returns null otherwise,
 * so the caller can fall back to Wikipedia.
 */
export function excerptAnswer(question: string, excerpt: string, lang: WikiLang): string | null {
  const qStems = [...new Set(contentTokens(question).map(stem))];
  if (qStems.length < 2 || !excerpt?.trim()) return null;
  const plain = excerpt.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const sentences = plain
    .split(/(?<=[.!؟?؛])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40);
  if (!sentences.length) return null;
  const scored = sentences
    .map((s, i) => {
      const stems = tokens(s).map(stem);
      let hit = 0;
      for (const qs of qStems) if (stems.some((ss) => stemMatch(qs, ss))) hit++;
      return { s, i, hit };
    })
    .filter((x) => x.hit > 0)
    .sort((a, b) => b.hit - a.hit || a.i - b.i);
  if (!scored.length) return null;
  const top = scored[0]?.hit ?? 0;
  if (top < 2 && top / qStems.length < 0.34) return null;
  const chosen = scored
    .slice(0, 3)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
  const lead =
    lang === "en" ? "From the chapter you are reading:\n\n" : "من الفصل الذي تقرأه الآن:\n\n";
  return lead + chosen.join(" ");
}
