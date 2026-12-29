// Voice personas for narration, shared by the server TTS route, the browser
// narrator, ThothGuide and (mirrored by hand) public/portal-v5/v5.js.
//
// Each persona is a distinct Gemini prebuilt voice on the server. When the
// gateway is unavailable the browser falls back to device voices, so every
// persona ALSO carries its own pitch/rate and a different slot in the sorted
// device-voice list — meaning the choices still sound different from each
// other even on a machine with a single installed voice.

export interface VoiceProfile {
  /** Gemini prebuilt voice name sent to the gateway. */
  id: string;
  labelAr: string;
  labelEn: string;
  gender: "male" | "female";
  /** 0..2 — applied to the browser fallback voice. */
  pitch: number;
  /** 0.5..2 — applied to the browser fallback voice. */
  rate: number;
  /** Deterministic slot chosen from the sorted device voices. */
  seed: number;
}

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: "Charon",
    labelAr: "قارئ هادئ",
    labelEn: "Calm male",
    gender: "male",
    pitch: 0.9,
    rate: 0.95,
    seed: 0,
  },
  {
    id: "Kore",
    labelAr: "قارئة دافئة",
    labelEn: "Warm female",
    gender: "female",
    pitch: 1.15,
    rate: 0.95,
    seed: 2,
  },
  {
    id: "Puck",
    labelAr: "قارئ مرح",
    labelEn: "Lively male",
    gender: "male",
    pitch: 1.28,
    rate: 1.12,
    seed: 4,
  },
  {
    id: "Fenrir",
    labelAr: "قارئ عميق",
    labelEn: "Deep male",
    gender: "male",
    pitch: 0.62,
    rate: 0.9,
    seed: 1,
  },
  {
    id: "Aoede",
    labelAr: "قارئة واضحة",
    labelEn: "Clear female",
    gender: "female",
    pitch: 1.05,
    rate: 1.02,
    seed: 3,
  },
  {
    id: "Leda",
    labelAr: "قارئة ناعمة",
    labelEn: "Soft female",
    gender: "female",
    pitch: 1.2,
    rate: 0.85,
    seed: 5,
  },
  {
    id: "Zephyr",
    labelAr: "قارئة مشرقة",
    labelEn: "Bright female",
    gender: "female",
    pitch: 1.38,
    rate: 1.05,
    seed: 6,
  },
  {
    id: "Orus",
    labelAr: "قارئ حازم",
    labelEn: "Firm male",
    gender: "male",
    pitch: 0.78,
    rate: 0.98,
    seed: 7,
  },
];

export const DEFAULT_VOICE_ID = "Charon";

export function isKnownVoiceId(id: unknown): id is string {
  return typeof id === "string" && VOICE_PROFILES.some((p) => p.id === id);
}

export function getVoiceProfile(id?: string | null): VoiceProfile {
  return VOICE_PROFILES.find((p) => p.id === id) ?? VOICE_PROFILES[0]!;
}

export interface BrowserVoiceLike {
  name: string;
  lang: string;
  default?: boolean;
}

/**
 * Pick a *different* device voice per persona. Candidates matching the
 * wanted language are sorted by name (stable across calls on one machine)
 * and the persona's seed indexes into them, so personas spread across the
 * installed voices instead of all taking the first one. Falls back to any
 * voice, then to the platform default.
 */
export function pickBrowserVoice<T extends BrowserVoiceLike>(
  voices: readonly T[],
  english: boolean,
  profile: VoiceProfile,
): T | undefined {
  if (!voices.length) return undefined;
  const prefix = english ? "en" : "ar";
  const matching = voices
    .filter((v) => v.lang?.toLowerCase().startsWith(prefix))
    .sort((a, b) => a.name.localeCompare(b.name));
  const candidates = matching.length
    ? matching
    : [...voices].sort((a, b) => a.name.localeCompare(b.name));
  const seeded = candidates[profile.seed % candidates.length];
  if (seeded) return seeded;
  return candidates.find((v) => v.default) ?? candidates[0];
}
