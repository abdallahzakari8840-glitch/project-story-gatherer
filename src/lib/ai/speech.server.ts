// Text-to-speech through the Lovable AI gateway (Gemini TTS voices).
// Returns the gateway SSE stream (speech.audio.delta events the narrator
// decodes) via the official SDK so the selected voice is really forwarded.
import { GatewayError, streamSpeech } from "@lovable.dev/ai-gateway";

import { DEFAULT_VOICE_ID, isKnownVoiceId } from "./voices";

const MODEL = "google/gemini-3.1-flash-tts-preview";
const MAX_TEXT_LENGTH = 1800;

function getApiKey(): string | undefined {
  const fromEnv = process.env["LOVABLE_API_KEY"]?.trim();
  if (fromEnv) return fromEnv;
  // Some runtimes (Workers) expose bindings on globalThis instead of process.env.
  const globalEnv = (globalThis as { LOVABLE_API_KEY?: unknown }).LOVABLE_API_KEY;
  return typeof globalEnv === "string" && globalEnv.trim() ? globalEnv.trim() : undefined;
}

/** Capability probe so the client can skip doomed TTS requests entirely. */
export function handleSpeechAvailability() {
  return Response.json(
    { available: Boolean(getApiKey()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function handleSpeech(request: Request) {
  let text = "";
  let voice: string = DEFAULT_VOICE_ID;
  try {
    const body = (await request.json()) as { text?: unknown; voice?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
    if (isKnownVoiceId(body.voice)) voice = body.voice;
  } catch {
    /* fallthrough to validation below */
  }
  if (!text || text.length > MAX_TEXT_LENGTH) {
    return Response.json({ error: "نص غير صالح." }, { status: 400 });
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    // No gateway key on this deployment: tell the client so it can use its
    // own (now per-voice differentiated) browser voices instead of dying.
    console.warn("[tts] LOVABLE_API_KEY is not configured; client will use browser voices.");
    return Response.json(
      { error: "خدمة الصوت غير مهيأة على الخادم.", code: "tts_unavailable" },
      { status: 503 },
    );
  }

  try {
    const stream = await streamSpeech(
      {
        model: MODEL,
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      },
      { apiKey, signal: request.signal },
    );
    return stream.toResponse({
      headers: { "Cache-Control": "no-cache" },
    });
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("[tts] Speech gateway failed", error.code, error.ids);
    } else {
      console.error("[tts] Speech failed", error instanceof Error ? error.message : "unknown");
    }
    return Response.json({ error: "تعذّر توليد الصوت الآن.", code: "tts_failed" }, { status: 502 });
  }
}
