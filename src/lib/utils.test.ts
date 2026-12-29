import { describe, expect, it } from "vitest";

import { resolveLovableAssetUrl } from "./utils";

const ASSET = "/__l5e/assets-v1/d2a3c02e-95ee-43af-b183-85435582e36f/hadarat-mark.png";
const PUBLISHED = "https://project-story-gatherer.lovable.app";

describe("resolveLovableAssetUrl", () => {
  it("prefixes the published host outside Lovable hosts", () => {
    expect(resolveLovableAssetUrl(ASSET, "localhost")).toBe(PUBLISHED + ASSET);
    expect(resolveLovableAssetUrl(ASSET, "5173-abc.e2b.app")).toBe(PUBLISHED + ASSET);
    expect(resolveLovableAssetUrl(ASSET, "")).toBe(PUBLISHED + ASSET);
  });

  it("keeps the relative path on Lovable hosts", () => {
    expect(resolveLovableAssetUrl(ASSET, "project-story-gatherer.lovable.app")).toBe(ASSET);
    expect(resolveLovableAssetUrl(ASSET, "id-preview--x.lovable.app")).toBe(ASSET);
    expect(resolveLovableAssetUrl(ASSET, "x.lovableproject.com")).toBe(ASSET);
  });

  it("leaves non-Lovable URLs untouched", () => {
    expect(resolveLovableAssetUrl("/portal.html", "localhost")).toBe("/portal.html");
    expect(resolveLovableAssetUrl("https://example.com/a.png", "localhost")).toBe(
      "https://example.com/a.png",
    );
    expect(resolveLovableAssetUrl("data:image/png;base64,xx", "localhost")).toBe(
      "data:image/png;base64,xx",
    );
  });

  it("does not treat lookalike hosts as Lovable", () => {
    expect(resolveLovableAssetUrl(ASSET, "notlovable.app")).toBe(PUBLISHED + ASSET);
    expect(resolveLovableAssetUrl(ASSET, "lovable.app.evil.com")).toBe(PUBLISHED + ASSET);
  });
});
