import { createFileRoute } from "@tanstack/react-router";
import { handleSpeech, handleSpeechAvailability } from "@/lib/ai/speech.server";

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: ({ request }) => handleSpeech(request),
      GET: () => handleSpeechAvailability(),
    },
  },
});
