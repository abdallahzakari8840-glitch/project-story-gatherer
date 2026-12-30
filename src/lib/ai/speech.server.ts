// Server text-to-speech is not configured on this deployment: there is no
// server-side TTS provider. The client narrator falls back to the browser's
// own per-voice speechSynthesis whenever this endpoint reports unavailable,
// so read-aloud keeps working everywhere.

/** Capability probe so the client can skip doomed TTS requests entirely. */
export function handleSpeechAvailability() {
  return Response.json(
    { available: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function handleSpeech(_request: Request) {
  return Response.json(
    { error: "خدمة الصوت غير مهيأة على الخادم.", code: "tts_unavailable" },
    { status: 503 },
  );
}
