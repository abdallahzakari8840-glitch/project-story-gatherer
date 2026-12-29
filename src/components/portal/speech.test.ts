import { afterAll, describe, expect, it, vi } from "vitest";

import { narrator } from "./speech";

// Regression coverage for the sandboxed-preview silence bug: inside the
// Arena preview iframe AudioContext.resume() can stay pending forever.
// speak() must time out, skip the server-audio path, and read with the
// selected browser voice persona instead of hanging.

interface MockVoice {
  name: string;
  lang: string;
}

class MockUtterance {
  lang = "";
  voice: MockVoice | null = null;
  pitch = 1;
  rate = 1;
  onend: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(public text: string) {}
}

const audioInstances: MockAudioContext[] = [];

class MockAudioContext {
  state = "suspended";
  currentTime = 0;
  destination = {};
  constructor() {
    audioInstances.push(this);
  }
  // Never resolves, like a suspended context in a restricted iframe.
  resume() {
    return new Promise<void>(() => {});
  }
  createAnalyser() {
    return { fftSize: 0, connect: () => {} };
  }
  createBuffer() {
    return { copyToChannel: () => {}, duration: 0 };
  }
  createBufferSource() {
    return {
      buffer: null as unknown,
      onended: null as (() => void) | null,
      connect: () => {},
      start: () => {},
      stop: () => {},
    };
  }
}

const utterances: MockUtterance[] = [];
const mockVoices: MockVoice[] = [
  { name: "Microsoft Zariyah", lang: "ar-SA" },
  { name: "Microsoft Salma", lang: "ar-EG" },
];

vi.stubGlobal("AudioContext", MockAudioContext);
vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
let failNextExplicitVoice = false;

vi.stubGlobal("speechSynthesis", {
  getVoices: () => mockVoices,
  resume: () => {},
  speak: (u: MockUtterance) => {
    utterances.push(u);
    if (failNextExplicitVoice && u.voice) {
      failNextExplicitVoice = false;
      queueMicrotask(() => u.onerror?.(new Event("error")));
      return;
    }
    queueMicrotask(() => u.onend?.());
  },
  cancel: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
});

afterAll(() => {
  narrator.stop();
  vi.unstubAllGlobals();
});

describe("narrator in restricted preview contexts", () => {
  it("falls back to the selected browser voice instead of hanging when AudioContext.resume() never resolves", async () => {
    await narrator.speak("مرحبا بالعالم", "test-hang", "Fenrir");

    expect(utterances).toHaveLength(1);
    // Fenrir persona: deep pitch/rate, second sorted Arabic device voice.
    expect(utterances[0]?.pitch).toBeCloseTo(0.62);
    expect(utterances[0]?.rate).toBeCloseTo(0.9);
    expect(utterances[0]?.voice?.name).toBe("Microsoft Zariyah");
  });

  it("falls back to the browser voice with the selected persona when /api/tts fails", async () => {
    const instance = audioInstances[0];
    if (instance) instance.state = "running";
    utterances.length = 0;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, body: null }));

    await narrator.speak("نص تجريبي للقراءة", "test-tts", "Charon");

    expect(utterances).toHaveLength(1);
    // Charon persona: calm pitch/rate, first sorted Arabic device voice.
    expect(utterances[0]?.pitch).toBeCloseTo(0.9);
    expect(utterances[0]?.voice?.name).toBe("Microsoft Salma");
  });

  it("speaks a long text chunk by chunk instead of one giant utterance", async () => {
    const instance = audioInstances[0];
    if (instance) instance.state = "running";
    utterances.length = 0;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, body: null }));

    await narrator.speak(
      "أهلا بكم في حضارات. هذه فقرة ثانية طويلة نسبيا. وهذه الثالثة.",
      "test-chunks",
      "Charon",
    );

    // One utterance per sentence — never the whole text in a single call,
    // which Chrome pauses or drops silently.
    expect(utterances.length).toBeGreaterThan(1);
    for (const u of utterances) {
      expect(u.text.length).toBeLessThan(120);
    }
  });

  it("retries a failed explicit voice with the platform default voice", async () => {
    const instance = audioInstances[0];
    if (instance) instance.state = "running";
    utterances.length = 0;
    failNextExplicitVoice = true;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, body: null }));

    await narrator.speak("نص واحد قصير.", "test-retry", "Fenrir");

    expect(utterances).toHaveLength(2);
    expect(utterances[0]?.voice).toBeTruthy();
    expect(utterances[1]?.voice).toBeFalsy();
  });
});
