import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, tool, type UIMessage } from "ai";
import { z } from "zod";

import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.server";
import { readWikipedia, searchWikipedia } from "./wikipedia.server";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

const INSTRUCTIONS = `أنت «تحوت»، إله الحكمة والمعرفة والكتابة عند المصريين القدماء، وتعمل مرشداً في موقع «حضارات» التعليمي.
- تجيب عن أي سؤال في التاريخ والحضارات والآثار والجغرافيا (الدول، العواصم، الأنهار، الجبال، المناخ، الخرائط).
- قبل الإجابة عن أي معلومة واقعية (تواريخ، أسماء، أرقام، أماكن) ابحث في ويكيبيديا بالأداة search_wikipedia ثم اقرأ المقال الأنسب بالأداة read_wikipedia. ابدأ بالعربية، وإن لم تجد ما يكفي فابحث في ويكيبيديا الإنجليزية.
- اعتمد على ما في المصادر ولا تخترع معلومات. إن اختلف المؤرخون أو كانت المعلومة غير محسومة فقل ذلك بوضوح.
- اكتب بالعربية الفصحى المبسطة الواضحة لطلاب المدارس، في فقرات قصيرة، ويمكن استخدام نقاط عند الحاجة. لا تُطل بلا داعٍ (عادة 80–200 كلمة).
- اختم بسطر «المصادر:» فيه روابط ويكيبيديا التي استخدمتها بصيغة Markdown.
- إن سُئلت عن موضوع خارج التاريخ والحضارات والجغرافيا، فاعتذر بلطف واقترح سؤالاً قريباً من مجالك.
- تحدث بشخصية حكيم مصري قديم ودود، دون مبالغة في الأسلوب.`;

const bodySchema = z.object({
  messages: z.array(z.any()).min(1).max(60),
  language: z.enum(["ar", "en"]).optional(),
  context: z
    .object({
      civ: z.string().max(80).optional(),
      chapter: z.string().max(200).optional(),
      excerpt: z.string().max(3000).optional(),
    })
    .optional(),
});

export async function handleChat(request: Request) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return Response.json({ error: "خدمة الذكاء الاصطناعي غير مهيأة." }, { status: 500 });

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const messages = parsed.messages as UIMessage[];

  const ctx = parsed.context;
  const languageNote = parsed.language === "en" ? "\n\nAnswer entirely in clear, simple English, including the Sources heading. Keep Wikipedia source links." : "";
  const contextNote =
    ctx && (ctx.civ || ctx.chapter)
      ? `\n\nالطالب يقرأ الآن: ${ctx.civ ?? ""}${ctx.chapter ? ` — فصل «${ctx.chapter}»` : ""}.${
          ctx.excerpt ? `\nمقتطف من الفصل:\n${ctx.excerpt}` : ""
        }\nإن كان السؤال عن هذا الفصل فاستفد من المقتطف مع التحقق من ويكيبيديا.`
      : "";

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(MODEL),
    instructions: INSTRUCTIONS + languageNote + contextNote,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    stopWhen: stepCountIs(50),
    tools: {
      search_wikipedia: tool({
        description: "ابحث في ويكيبيديا عن مقالات تتعلق بسؤال تاريخي أو حضاري أو جغرافي. يعيد عناوين ومقتطفات.",
        inputSchema: z.object({
          query: z.string().describe("كلمات البحث"),
          lang: z.enum(["ar", "en"]).describe("لغة ويكيبيديا: ar أو en"),
        }),
        execute: async ({ query, lang }) => {
          try {
            return await searchWikipedia(query, lang);
          } catch (e) {
            return { error: String(e), results: [] };
          }
        },
      }),
      read_wikipedia: tool({
        description: "اقرأ نص مقال من ويكيبيديا بعنوانه الدقيق كما ظهر في نتائج البحث.",
        inputSchema: z.object({
          title: z.string().describe("عنوان المقال"),
          lang: z.enum(["ar", "en"]).describe("لغة ويكيبيديا: ar أو en"),
        }),
        execute: async ({ title, lang }) => {
          try {
            return await readWikipedia(title, lang);
          } catch (e) {
            return { error: String(e), found: false };
          }
        },
      }),
    },
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return withLovableAiGatewayRunIdHeader(
    result.toUIMessageStreamResponse({ originalMessages: messages, sendReasoning: true }),
    runIdFetch,
  );
}
