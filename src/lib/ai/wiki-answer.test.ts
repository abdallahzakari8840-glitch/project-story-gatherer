import { describe, expect, it } from "vitest";

import { cleanQuery, composeWikiAnswer, leadText } from "./wiki-answer";

const LONG_PARA =
  "الأهرامات في الجيزة بناها المصريون القدماء قبل آلاف السنين لتكون مقابر ملكية للفراعنة وحفظت أجسادهم وممتلكاتهم في العالم الآخر حسب معتقداتهم الدينية القديمة.";

describe("cleanQuery", () => {
  it("strips Arabic question marks and quotes for Wikipedia search", () => {
    expect(cleanQuery("لماذا بنى المصريون الأهرامات؟")).toBe("لماذا بنى المصريون الأهرامات");
    expect(cleanQuery('  من هو "حمورابي"؟  ')).toBe("من هو حمورابي");
  });
});

describe("leadText", () => {
  it("keeps lead paragraphs and skips short heading fragments", () => {
    const extract = `عنوان قصير\n\n${LONG_PARA}\n\n${LONG_PARA}`;
    const lead = leadText(extract, 400);
    expect(lead).toContain("الأهرامات في الجيزة");
    expect(lead).not.toContain("عنوان قصير");
  });

  it("truncates to the requested budget", () => {
    expect(leadText(`${LONG_PARA}\n\n${LONG_PARA}`, 60)).toHaveLength(60);
  });
});

describe("composeWikiAnswer", () => {
  it("appends an Arabic sources line with a Markdown link", () => {
    const answer = composeWikiAnswer({
      title: "أهرامات الجيزة",
      url: "https://ar.wikipedia.org/wiki/%D8%A3%D9%87%D8%B1%D8%A7%D9%85%D8%A7%D8%AA_%D8%A7%D9%84%D8%AC%D9%8A%D8%B2%D8%A9",
      extract: LONG_PARA,
      lang: "ar",
    });
    expect(answer).toContain("المصادر:");
    expect(answer).toContain("[أهرامات الجيزة](https://ar.wikipedia.org/wiki/");
  });

  it("returns null for unusable extracts", () => {
    expect(
      composeWikiAnswer({ title: "x", url: "https://example.com", extract: "قصير", lang: "en" }),
    ).toBeNull();
  });
});
