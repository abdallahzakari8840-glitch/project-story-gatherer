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
    // Prime the browser synthesizer synchronously, still inside the click
    // that triggered narration — some browsers silently drop speech that
    // starts outside a user-activation window (e.g. mobile Safari), and
    // Chrome can stay paused after cancel() until resume() is called.
    if (typeof speechSynthesis !== "undefined") speechSynthesis.resume();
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
        if (!res.ok || !res.body) throw new Error(`tts ${res.status}`);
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
    if (typeof speechSynthesis === "undefined") {
      console.warn(
        "Browser voices are unavailable in this context (preview iframe policy?); narration will be silent.",
      );
      return;
    }
    if (signal.aborted) return;
    const profile = getVoiceProfile(voice);
    const voices = await loadVoices();
    if (signal.aborted) return;
    // Speak chunk by chunk: Chrome stalls or stays paused on one very long
    // utterance (a whole chapter), especially right after cancel(). Each
    // persona still gets its own device voice (when several are installed)
    // plus its own pitch/rate, so choices stay audibly different even on a
    // single-voice machine. A chunk that errors is retried once with the
    // platform default voice.
    for (const chunk of chunks) {
      if (signal.aborted) return;
      const english = !/[\u0600-\u06ff]/.test(chunk);
      const fallbackLang = english ? "en-US" : "ar-EG";
      const picked = pickBrowserVoice(voices, english, profile);
      const ok = await this.speakChunk(chunk, signal, picked ?? null, fallbackLang, profile);
      if (!ok && picked && !signal.aborted) {
        await this.speakChunk(chunk, signal, null, fallbackLang, profile);
      }
    }
  }

  private speakChunk(
    text: string,
    signal: AbortSignal,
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
        const u = new SpeechSynthesisUtterance(text);
        if (voice) u.voice = voice;
        u.lang = voice?.lang ?? lang;
        u.pitch = profile.pitch;
        u.rate = profile.rate;
        u.onend = () => done(true);
        u.onerror = () => done(false);
        signal.addEventListener("abort", () => done(false), { once: true });
        speechSynthesis.resume();
        speechSynthesis.speak(u);
      } catch {
        done(false);
      }
    });
  }
}

// speechSynthesis.getVoices() is famously empty on first call in Chrome;
// resolve on the voiceschanged event (with a short timeout fallback).
let voicesPromise: Promise<SpeechSynthesisVoice[]> | null = null;
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof speechSynthesis === "undefined") return Promise.resolve([]);
  const existing = speechSynthesis.getVoices();
  if (existing.length) return Promise.resolve(existing);
  voicesPromise ??= new Promise((resolve) => {
    const timer = setTimeout(() => resolve(speechSynthesis.getVoices()), 1000);
    speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        const voices = speechSynthesis.getVoices();
        if (voices.length) {
          clearTimeout(timer);
          resolve(voices);
        }
      },
      { once: true },
    );
  });
  return voicesPromise;
}

export const narrator = new Narrator();
