import { describe, expect, it } from "vitest";

import { getVoiceProfile, isKnownVoiceId, pickBrowserVoice, VOICE_PROFILES } from "./voices";

describe("VOICE_PROFILES", () => {
  it("has unique ids and keeps the original six voices", () => {
    const ids = VOICE_PROFILES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        "Charon",
        "Kore",
        "Puck",
        "Fenrir",
        "Aoede",
        "Leda",
        "Zephyr",
        "Orus",
      ]),
    );
  });

  it("gives every persona a distinct pitch/rate so voices differ even on single-voice devices", () => {
    const combos = VOICE_PROFILES.map((p) => `${p.pitch}/${p.rate}`);
    expect(new Set(combos).size).toBe(combos.length);
    for (const p of VOICE_PROFILES) {
      expect(p.pitch).toBeGreaterThanOrEqual(0);
      expect(p.pitch).toBeLessThanOrEqual(2);
      expect(p.rate).toBeGreaterThanOrEqual(0.5);
      expect(p.rate).toBeLessThanOrEqual(2);
    }
  });

  it("falls back to Charon for unknown or missing ids", () => {
    expect(getVoiceProfile("Fenrir").id).toBe("Fenrir");
    expect(getVoiceProfile("no-such-voice").id).toBe("Charon");
    expect(getVoiceProfile(null).id).toBe("Charon");
    expect(getVoiceProfile(undefined).id).toBe("Charon");
    expect(isKnownVoiceId("Kore")).toBe(true);
    expect(isKnownVoiceId("Kore2")).toBe(false);
    expect(isKnownVoiceId(42)).toBe(false);
  });
});

describe("pickBrowserVoice", () => {
  const arabicVoices = [
    { name: "Microsoft Zariyah", lang: "ar-SA" },
    { name: "Google العربية", lang: "ar" },
    { name: "Microsoft Salma", lang: "ar-EG" },
    { name: "Microsoft Hamid", lang: "ar-EG" },
    { name: "Apple Laila", lang: "ar-SA" },
    { name: "Apple Tariq", lang: "ar-SA" },
  ];
  const englishVoices = [
    { name: "Google US English", lang: "en-US" },
    { name: "Microsoft Aria", lang: "en-US" },
    { name: "Apple Samantha", lang: "en-US" },
    { name: "Microsoft Guy", lang: "en-US" },
  ];

  it("spreads personas across different device voices instead of always the first", () => {
    const picked = new Set(
      VOICE_PROFILES.map((p) => pickBrowserVoice(arabicVoices, false, p)?.name),
    );
    expect(picked.size).toBeGreaterThanOrEqual(4);
  });

  it("is deterministic for the same input", () => {
    const profile = getVoiceProfile("Fenrir");
    const first = pickBrowserVoice(arabicVoices, false, profile)?.name;
    const second = pickBrowserVoice([...arabicVoices].reverse(), false, profile)?.name;
    expect(first).toBe(second);
  });

  it("filters by the wanted language when matches exist", () => {
    const all = [...arabicVoices, ...englishVoices];
    for (const profile of VOICE_PROFILES) {
      expect(pickBrowserVoice(all, false, profile)?.lang.startsWith("ar")).toBe(true);
      expect(pickBrowserVoice(all, true, profile)?.lang.startsWith("en")).toBe(true);
    }
  });

  it("falls back to the only voice available and to undefined for an empty list", () => {
    const only = [{ name: "Solo Voice", lang: "ar-EG" }];
    expect(pickBrowserVoice(only, false, getVoiceProfile("Puck"))?.name).toBe("Solo Voice");
    expect(pickBrowserVoice(only, true, getVoiceProfile("Puck"))?.name).toBe("Solo Voice");
    expect(pickBrowserVoice([], false, getVoiceProfile("Puck"))).toBeUndefined();
  });
});
