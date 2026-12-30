import { afterEach, describe, expect, it, vi } from "vitest";

import { handleChat } from "./chat.server";
import {
  detectIntent,
  detectLang,
  excerptAnswer,
  intentAnswer,
  normalizeArabic,
  rankWikiHits,
  smartQuery,
} from "./thoth-brain";
import { answerFromWikipediaInBrowser } from "@/components/portal/wiki-fallback";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("normalizeArabic", () => {
  it("strips diacritics and unifies letterforms", () => {
    expect(normalizeArabic("أَهْلًا بِكَ")).toBe("اهلا بك");
    expect(normalizeArabic("الأهرامات")).toBe("الاهرامات");
  });
});

describe("detectLang", () => {
  it("detects the question's own language", () => {
    expect(detectLang("مين أنت؟", "en")).toBe("ar");
    expect(detectLang("Who are you?", "ar")).toBe("en");
    expect(detectLang("ما عاصمة فرنسا؟", "en")).toBe("ar");
    expect(detectLang("What is the capital of France?", "ar")).toBe("en");
  });
  it("falls back to the UI language for ambiguous text", () => {
    expect(detectLang("", "en")).toBe("en");
    expect(detectLang("", "ar")).toBe("ar");
  });
});

describe("detectIntent", () => {
  it.each([
    "مين أنت؟",
    "من انت",
    "عرف بنفسك",
    "ما اسمك؟",
    "من هو تحوت؟",
    "تحوت مين هو؟",
    "يا تحوت، مين انت؟",
    "تحوت",
    "Who are you?",
    "what is your name",
  ])("identity: %s", (q) => {
    expect(detectIntent(q)).toBe("identity");
  });

  it.each(["السلام عليكم", "أهلاً وسهلاً", "مرحبا", "hello", "السلام عليكم ورحمة الله وبركاته"])(
    "greeting: %s",
    (q) => {
      expect(detectIntent(q)).toBe("greeting");
    },
  );

  it.each(["شكرا لك", "شكرًا جزيلاً على المساعدة", "thanks!"])("thanks: %s", (q) => {
    expect(detectIntent(q)).toBe("thanks");
  });

  it.each(["تقدر تساعدني في ايه؟", "ماذا تستطيع؟", "what can you do?"])("help: %s", (q) => {
    expect(detectIntent(q)).toBe("help");
  });

  it.each([
    "ما هي الحضارات الموجودة في الموقع؟",
    "ايه الحضارات في الموقع؟",
    "What civilizations are on this site?",
  ])("site: %s", (q) => {
    expect(detectIntent(q)).toBe("site");
  });

  it.each([
    "ما عاصمة فرنسا؟",
    "من هو حمورابي؟",
    "لماذا بنى المصريون الأهرامات؟",
    "ما أطول نهر في أفريقيا؟",
    "مرحبا، ما عاصمة فرنسا؟",
    "شكرا، ومن هو حمورابي؟",
  ])("not an intent: %s", (q) => {
    expect(detectIntent(q)).toBeNull();
  });
});

describe("intentAnswer", () => {
  it("introduces Thoth in Arabic and mentions the chapter being read", () => {
    const answer = intentAnswer("identity", "ar", { chapter: "أصل المصريين" });
    expect(answer).toContain("تحوت");
    expect(answer).toContain("حضارات");
    expect(answer).toContain("أصل المصريين");
  });
  it("introduces Thoth in English", () => {
    expect(intentAnswer("identity", "en")).toContain("Thoth");
    expect(intentAnswer("identity", "en")).toContain("Hadarat");
  });
  it("lists the site's seven civilizations", () => {
    const answer = intentAnswer("site", "ar");
    for (const name of ["المصرية", "العراقية", "اليونانية", "الرومانية", "الصينية", "الإسلامية", "الثورة الصناعية"]) {
      expect(answer).toContain(name);
    }
  });
});

describe("smartQuery", () => {
  it("strips Arabic question leads and fillers", () => {
    expect(smartQuery("من هو حمورابي؟")).toBe("حمورابي");
    expect(smartQuery("ما هو أطول نهر في أفريقيا؟")).toBe("أطول نهر في أفريقيا");
    expect(smartQuery("لماذا بنى المصريون الأهرامات؟")).toBe("بنى المصريون الأهرامات");
    expect(smartQuery("من فضلك ما هو أطول نهر في أفريقيا؟")).toBe("أطول نهر في أفريقيا");
  });
  it("strips English question leads", () => {
    expect(smartQuery("Who was Hammurabi?")).toBe("Hammurabi");
    expect(smartQuery("Why did Egyptians build the pyramids?")).toBe(
      "Egyptians build the pyramids",
    );
  });
  it("keeps plain queries intact", () => {
    expect(smartQuery("حمورابي")).toBe("حمورابي");
    expect(smartQuery("تحوت")).toBe("تحوت");
  });
});

describe("rankWikiHits", () => {
  it("prefers the exact-title hit", () => {
    const ranked = rankWikiHits(
      [{ title: "أطول أنهار أفريقيا" }, { title: "نهر النيل" }],
      "نهر النيل",
    );
    expect(ranked[0]?.title).toBe("نهر النيل");
  });
});

const EXCERPT_AR =
  "بنى المصريون القدماء الأهرامات في الجيزة لتكون مقابر ملكية تحفظ أجساد الفراعنة وممتلكاتهم في العالم الآخر حسب معتقداتهم الدينية. " +
  "استخدموا في بنائها أحجارا ضخمة نقلوها عبر نهر النيل بمراكب خشبية خاصة. " +
  "استغرقت عملية بناء الهرم الأكبر نحو عشرين عاما وشارك فيها آلاف العمال المهرة. " +
  "يبلغ ارتفاع الهرم الأكبر الحالي نحو 146 مترا وكان أطول بناء شيده الإنسان لقرون طويلة.";

const EXCERPT_EN =
  "The Egyptians built the pyramids of Giza as royal tombs to protect the bodies of the pharaohs. " +
  "They hauled huge stone blocks along the Nile river on wooden boats. " +
  "Building the Great Pyramid took about twenty years and thousands of skilled workers.";

describe("excerptAnswer", () => {
  it("answers from the chapter when the question is about it (Arabic)", () => {
    const answer = excerptAnswer("لماذا بنى المصريون الأهرامات؟", EXCERPT_AR, "ar");
    expect(answer).toContain("من الفصل الذي تقرأه");
    expect(answer).toContain("الجيزة");
  });
  it("answers from the chapter when the question is about it (English)", () => {
    const answer = excerptAnswer("Why did Egyptians build the pyramids?", EXCERPT_EN, "en");
    expect(answer).toContain("From the chapter you are reading");
    expect(answer).toContain("royal tombs");
  });
  it("returns null for unrelated questions", () => {
    expect(excerptAnswer("ما عاصمة اليابان؟", EXCERPT_AR, "ar")).toBeNull();
    expect(excerptAnswer("What is the capital of Japan?", EXCERPT_EN, "en")).toBeNull();
  });
});

describe("persona questions end-to-end (no AI key, no network)", () => {
  it("browser fallback answers 'مين أنت؟' instantly without fetching", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const answer = await answerFromWikipediaInBrowser("مين أنت؟", "ar");
    expect(answer).toContain("تحوت");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  async function chatRequest(text: string, language: "ar" | "en" = "ar") {
    return handleChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", parts: [{ type: "text", text }] }],
          language,
        }),
      }),
    );
  }

  it("/api/chat answers 'مين أنت؟' with a 200 stream and no fetch", async () => {
    vi.stubEnv("AI_API_KEY", "");
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const res = await chatRequest("مين أنت؟");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("تحوت");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("/api/chat still signals ai_unavailable when nothing can answer", async () => {
    vi.stubEnv("AI_API_KEY", "");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const res = await chatRequest("ما عاصمة فرنسا؟");
    expect(res.status).toBe(503);
    const json = (await res.json()) as { code?: string };
    expect(json.code).toBe("ai_unavailable");
  });
});
