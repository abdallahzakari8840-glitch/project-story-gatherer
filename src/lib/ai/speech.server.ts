// Text-to-speech through Lovable AI. Returns the upstream SSE body unchanged.
const GATEWAY = "https://ai.gateway.lovable.dev";
const MODEL = "google/gemini-3.1-flash-tts-preview";
const VOICES = new Set(["Charon", "Kore", "Puck", "Fenrir", "Aoede", "Leda"]);

export async function handleSpeech(request: Request) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return Response.json({ error: "خدمة الصوت غير مهيأة." }, { status: 500 });
  let text = "";
  let voice = "Charon";
  try {
    const body = (await request.json()) as { text?: unknown; voice?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
    if (typeof body.voice === "string" && VOICES.has(body.voice)) voice = body.voice;
  } catch {
    /* fallthrough */
  }
  if (!text || text.length > 1800) return Response.json({ error: "نص غير صالح." }, { status: 400 });

  const upstream = await fetch(`${GATEWAY}/v1/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
      stream_format: "sse",
    }),
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}
