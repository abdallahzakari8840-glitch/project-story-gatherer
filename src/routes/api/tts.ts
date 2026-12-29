import { createFileRoute } from "@tanstack/react-router";
import { handleSpeech } from "@/lib/ai/speech.server";

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: ({ request }) => handleSpeech(request),
      GET: () => Response.json({ error: "Method not allowed" }, { status: 405 }),
    },
  },
});
