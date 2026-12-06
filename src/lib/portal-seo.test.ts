import { describe, expect, it } from "vitest";
import { portalHead, SITE_URL } from "./portal-seo";
import index from "@/data/portal-index.json";

describe("Indexable portal pages", () => {
  it("uses the published domain and a self-referencing canonical for each civilization", () => {
    expect(SITE_URL).toBe("https://project-story-gatherer.lovable.app");
    for (const civ of index) {
      const path = `/civilizations/${civ.id}`;
      expect(portalHead(civ.name, civ.short, path).links).toEqual([{ rel: "canonical", href: SITE_URL + path }]);
    }
  });
  it("classifies chapter pages as articles rather than websites", () => {
    const head = portalHead("الفصل", "عن الحضارة", "/chapters/egypt/1", true);
    expect(head.meta.find(meta => "property" in meta && meta.property === "og:type")).toEqual({ property: "og:type", content: "article" });
  });
});