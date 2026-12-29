// Browser-side narrator: streams Lovable AI speech chunk by chunk and exposes a live
// loudness level so the Thoth model can move its beak while it talks.
import { createParser } from "eventsource-parser";

import { getVoiceProfile, pickBrowserVoice } from "@/lib/ai/voices";

type Listener = (speaking: boolean) => void;

function cleanForSpeech(text: string) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^.*المصادر:.*$/gm, "")
    .replace(/[*_#>`~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Browser voices are happiest with one short utterance at a time: Chrome
 * pauses or drops very long ones (a whole chapter read as a single call).
 * Split already-cleaned speech chunks into sentences (breaking overlong
 * sentences at word boundaries) for the speechSynthesis fallback.
 */
function splitForBrowserSpeech(text: string, max = 180): string[] {
  const sentences = text.match(/[^.!؟?،;\n]+[.!؟?،;]*/g) ?? [text];
  const out: string[] = [];
  for (let s of sentences) {
    s = s.trim();
    if (!s) continue;
    while (s.length > max) {
      const cut = s.lastIndexOf(" ", max);
      const at = cut > 40 ? cut : max;
      out.push(s.slice(0, at).trim());
      s = s.slice(at).trim();
    }
    if (s) out.push(s);
  }
  return out.filter(Boolean);
}

export function splitForSpeech(text: string, max = 380): string[] {
  const clean = cleanForSpeech(text);
  const sentences = clean.match(/[^.!؟?،;\n]+[.!؟?،;]*/g) ?? [clean];
  const chunks: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).length > max && cur) {
      chunks.push(cur.trim());
      cur = "";
    }
    cur += s;
    while (cur.length > max * 1.6) {
      chunks.push(cur.slice(0, max));
      cur = cur.slice(max);
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks.filter((c) => c.replace(/[\s.،]/g, "").length > 0);
}

class Narrator {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private abort: AbortController | null = null;
  private listeners = new Set<Listener>();
  private buf = new Uint8Array(512);
  speaking = false;
  owner: string | null = null;

  onChange(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private set(v: boolean) {
    this.speaking = v;
    this.listeners.forEach((l) => l(v));
  }

  /** 0..1 loudness of what is currently playing. */
  level() {
    if (!this.analyser || !this.speaking) return 0;
    this.analyser.getByteTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) {
      const v = (this.buf[i]! - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / this.buf.length) * 4);
  }

  /**
   * Return a running AudioContext, or null when the browser won't start one
   * (e.g. inside the sandboxed preview iframe, where resume() can stay
   * pending forever). Raced against a timeout so narration can never hang —
   * the caller falls back to the browser voice instead.
   */
  private async ensureAudioContext(): Promise<AudioContext | null> {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ sampleRate: 24000 });
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.connect(this.ctx.destination);
      }
      if (this.ctx.state === "running") return this.ctx;
      const resumed = await Promise.race([
        this.ctx
          .resume()
          .then(() => this.ctx?.state === "running")
          .catch(() => false),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 800)),
      ]);
      return resumed ? this.ctx : null;
    } catch {
      return null;
    }
  }

  private stopBuffers() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    this.sources.clear();
  }

  stop() {
    this.abort?.abort();
    this.abort = null;
    this.stopBuffers();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    // Fallback speech may be running inside the portal iframe; stop it too.
    try {
      getPortalWindow()?.speechSynthesis?.cancel();
    } catch {
      /* cross-origin or missing frame — nothing to stop */
    }
    this.owner = null;
    if (this.speaking) this.set(false);
  }

  async speak(text: string, owner = "default", voice = "Charon"): Promise<void> {
    this.stop();
    const chunks = splitForSpeech(text);
    if (!chunks.length) return;
    this.owner = owner;
    const controller = new AbortController();
    this.abort = controller;
    // Prime both synthesizers synchronously, still inside the click that
    // triggered narration — browsers may drop speech started later or
    // outside a user-activation window (sandboxed preview iframes, mobile
    // Safari), and Chrome can stay paused after cancel() until resume().
    if (typeof speechSynthesis !== "undefined") speechSynthesis.resume();
    try {
      getPortalWindow()?.speechSynthesis?.resume();
    } catch {
      /* ignore */
    }
    if (ttsAvailable === false) {
      // Probed at startup: this deployment has no cloud TTS key (preview /
      // local dev). Skip the doomed request and the AudioContext entirely;
      // the browser voice — spoken from the portal iframe below — is the
      // only working audio path here.
      this.set(true);
      try {
        await this.browserSpeak(chunks, controller.signal, voice);
      } finally {
        if (this.abort === controller) {
          this.abort = null;
          this.owner = null;
          this.set(false);
        }
      }
      return;
    }
    const ctx = await this.ensureAudioContext();
    if (!ctx) {
      // No usable AudioContext (preview iframe autoplay policy or browser
      // limits): go straight to the browser voice instead of hanging.
      console.warn("AudioContext unavailable; using the browser voice directly.");
      this.set(true);
      try {
        await this.browserSpeak(chunks, controller.signal, voice);
      } finally {
        if (this.abort === controller) {
          this.abort = null;
          this.owner = null;
          this.set(false);
        }
      }
      return;
    }
    this.set(true);
    let playhead = ctx.currentTime + 0.05;
    let last: Promise<void> = Promise.resolve();
    try {
      for (let i = 0; i < chunks.length; i++) {
        if (controller.signal.aborted) return;
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: chunks[i], voice }),
          // Per-chunk timeout so a hung TTS request falls back to the
          // browser voice instead of leaving narration silent forever.
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        });
        if (!res.ok || !res.body) {
          // 503 from our route means "no gateway key on this deployment":
          // remember it so later narrations go straight to browser voices.
          if (res.status === 503) ttsAvailable = false;
          throw new Error(`tts ${res.status}`);
        }
        let pending = new Uint8Array(0);
        let done = false;
        const parser = createParser({
          onEvent: (ev) => {
            const p = JSON.parse(ev.data) as { type: string; audio?: string; error?: unknown };
            if (p.type === "error" || p.error) throw new Error("speech failed");
            if (p.type === "speech.audio.done") {
              done = true;
              return;
            }
            if (p.type !== "speech.audio.delta" || !p.audio) return;
            const inc = Uint8Array.from(atob(p.audio), (c) => c.charCodeAt(0));
            const bytes = new Uint8Array(pending.length + inc.length);
            bytes.set(pending);
            bytes.set(inc, pending.length);
            const usable = bytes.length - (bytes.length % 2);
            const view = new DataView(bytes.buffer);
            const samples = new Float32Array(usable / 2);
            for (let k = 0; k < samples.length; k++)
              samples[k] = view.getInt16(k * 2, true) / 32768;
            pending = bytes.slice(usable);
            if (!samples.length) return;
            const b = ctx.createBuffer(1, samples.length, 24000);
            b.copyToChannel(samples, 0);
            const src = ctx.createBufferSource();
            src.buffer = b;
            src.connect(this.analyser!);
            this.sources.add(src);
            last = new Promise((r) => {
              src.onended = () => {
                this.sources.delete(src);
                r();
              };
            });
            playhead = Math.max(playhead, ctx.currentTime + 0.05);
            src.start(playhead);
            playhead += b.duration;
          },
        });
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const n = await reader.read();
          if (n.done) break;
          parser.feed(n.value);
        }
        if (!done) throw new Error("incomplete speech");
      }
      await last;
    } catch (e) {
      if (controller.signal.aborted) return;
      console.warn("Lovable AI speech unavailable, using the browser voice", e);
      // A failed later chunk may leave earlier audio scheduled; stop it before the fallback starts.
      this.stopBuffers();
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      await this.browserSpeak(chunks, controller.signal, voice);
    } finally {
      if (this.abort === controller) {
        this.abort = null;
        this.owner = null;
        this.set(false);
      }
    }
  }

  private async browserSpeak(chunks: string[], signal: AbortSignal, voice = "Charon") {
    // Prefer the portal iframe's synthesizer: the read-aloud click happens
    // inside that document while this narrator lives in the parent. In the
    // sandboxed preview the parent realm's speechSynthesis stays silent (no
    // user activation in this realm), but the iframe's own — invoked from
    // its click handler — produces sound.
    const portalWindow = getPortalWindow();
    const synth =
      portalWindow?.speechSynthesis ??
      (typeof speechSynthesis !== "undefined" ? speechSynthesis : undefined);
    const UtteranceCtor =
      synth && portalWindow?.speechSynthesis === synth
        ? portalWindow.SpeechSynthesisUtterance
        : typeof SpeechSynthesisUtterance !== "undefined"
          ? SpeechSynthesisUtterance
          : undefined;
    if (!synth || !UtteranceCtor) {
      console.warn(
        "Browser voices are unavailable in this context (preview iframe policy?); narration will be silent.",
      );
      return;
    }
    if (signal.aborted) return;
    const profile = getVoiceProfile(voice);
    const voices = await loadVoicesFor(synth);
    if (signal.aborted) return;
    // Speak sentence by sentence: Chrome stalls or stays paused on one very
    // long utterance (a whole chapter), especially right after cancel().
    // Each persona still gets its own device voice (when several are
    // installed) plus its own pitch/rate, so choices stay audibly different
    // even on a single-voice machine. A sentence that errors is retried
    // once with the platform default voice.
    for (const chunk of chunks.flatMap((c) => splitForBrowserSpeech(c))) {
      if (signal.aborted) return;
      const english = !/[\u0600-\u06ff]/.test(chunk);
      const fallbackLang = english ? "en-US" : "ar-EG";
      const picked = pickBrowserVoice(voices, english, profile);
      const ok = await this.speakChunk(
        chunk,
        signal,
        synth,
        UtteranceCtor,
        picked ?? null,
        fallbackLang,
        profile,
      );
      if (!ok && picked && !signal.aborted) {
        await this.speakChunk(chunk, signal, synth, UtteranceCtor, null, fallbackLang, profile);
      }
    }
  }

  private speakChunk(
    text: string,
    signal: AbortSignal,
    synth: SpeechSynthesis,
    UtteranceCtor: typeof SpeechSynthesisUtterance,
    voice: SpeechSynthesisVoice | null,
    lang: string,
    profile: ReturnType<typeof getVoiceProfile>,
  ): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      try {
        const u = new UtteranceCtor(text);
        if (voice) u.voice = voice;
        u.lang = voice?.lang ?? lang;
        u.pitch = profile.pitch;
        u.rate = profile.rate;
        u.onend = () => done(true);
        u.onerror = () => done(false);
        signal.addEventListener("abort", () => done(false), { once: true });
        synth.resume();
        synth.speak(u);
      } catch {
        done(false);
      }
    });
  }
}

/**
 * The portal lives in a same-origin iframe; its window owns the document
 * where read-aloud clicks happen. Its SpeechSynthesis realm is the one that
 * actually produces sound in restricted previews (see browserSpeak).
 */
type PortalWindow = Window & {
  speechSynthesis?: SpeechSynthesis;
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
};

function getPortalWindow(): PortalWindow | null {
  try {
    const frame = document.querySelector("iframe") as HTMLIFrameElement | null;
    const win = frame?.contentWindow as PortalWindow | null | undefined;
    return win && "speechSynthesis" in win ? win : null;
  } catch {
    return null;
  }
}

// speechSynthesis.getVoices() is famously empty on first call in Chrome;
// resolve on the voiceschanged event (with a short timeout fallback).
// Cached per synthesizer realm (parent window vs portal iframe).
const voicesCache = new WeakMap<object, Promise<SpeechSynthesisVoice[]>>();
function loadVoicesFor(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const existing = synth.getVoices();
  if (existing.length) return Promise.resolve(existing);
  let pending = voicesCache.get(synth);
  if (!pending) {
    pending = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(synth.getVoices()), 1000);
      synth.addEventListener(
        "voiceschanged",
        () => {
          const voices = synth.getVoices();
          if (voices.length) {
            clearTimeout(timer);
            resolve(voices);
          }
        },
        { once: true },
      );
    });
    voicesCache.set(synth, pending);
  }
  return pending;
}

/**
 * Whether this deployment has cloud TTS configured (LOVABLE_API_KEY on the
 * server). Probed once at startup via GET /api/tts so narration in previews
 * and local dev skips the doomed POST and goes straight to browser voices.
 * null = not probed yet.
 */
let ttsAvailable: boolean | null = null;
let ttsProbe: Promise<boolean> | null = null;
function probeTtsAvailability(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(true);
  ttsProbe ??= (async () => {
    try {
      const res = await fetch("/api/tts", { headers: { Accept: "application/json" } });
      if (!res.ok) {
        ttsAvailable = false;
        return false;
      }
      const data = (await res.json()) as { available?: unknown };
      ttsAvailable = data.available === true;
    } catch {
      ttsAvailable = false;
    }
    return ttsAvailable;
  })();
  return ttsProbe;
}
void probeTtsAvailability();

export const narrator = new Narrator();
