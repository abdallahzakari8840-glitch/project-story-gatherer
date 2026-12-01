// Translates small batches of the portal's Arabic text while preserving order.
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const bodySchema = z.object({
  texts: z.array(z.string().min(1).max(1600)).min(1).max(50),
});

const responseSchema = z.object({ translations: z.array(z.string()) });

export async function handleTranslate(request: Request) {
  let texts: string[];
  try {
    const body = bodySchema.parse(await request.json());
    texts = body.texts;
    if (texts.reduce((sum, text) => sum + text.length, 0) > 12000) throw new Error("too long");
  } catch {
    return Response.json({ error: "طلب ترجمة غير صالح." }, { status: 400 });
  }

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions:
        "You are the translation engine for an educational history website. Translate every Arabic string in the supplied JSON array into clear, accurate English for school students. Preserve historical names, dates, BCE/CE meaning, numbers, emojis and punctuation. Return only JSON matching the schema. The translations array must have exactly the same length and order as the input array. Never answer the text or add explanations.",
      input: JSON.stringify(texts),
      reasoning: { effort: "low" },
      max_output_tokens: 8000,
      text: {
        format: {
          type: "json_schema",
          name: "portal_translations",
          strict: true,
          schema: {
            type: "object",
            properties: {
              translations: { type: "array", items: { type: "string" } },
            },
            required: ["translations"],
            additionalProperties: false,
          },
        },
      },
    });
    let output = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
    }
    const parsed = responseSchema.parse(JSON.parse(output));
    if (parsed.translations.length !== texts.length) throw new Error("translation count mismatch");
    return Response.json(
      { translations: parsed.translations },
      { headers: { "Cache-Control": "public, max-age=86400" } },
    );
  } catch (error) {
    if (error instanceof GatewayError) console.error("Translation gateway failed", error.code, error.ids);
    else console.error("Translation failed", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: "تعذّرت الترجمة الآن." }, { status: 502 });
  }
}
