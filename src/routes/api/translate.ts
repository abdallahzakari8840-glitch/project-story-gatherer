import { createFileRoute } from "@tanstack/react-router";
import { handleTranslate } from "@/lib/ai/translate.server";

export const Route = createFileRoute("/api/translate")({
  server: {
    handlers: {
      POST: ({ request }) => handleTranslate(request),
      GET: () => Response.json({ error: "Method not allowed" }, { status: 405 }),
    },
  },
});
