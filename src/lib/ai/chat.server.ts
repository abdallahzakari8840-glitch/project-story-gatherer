import { createOpenAI } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import { z } from "zod";

import { answerFromWikipedia, readWikipedia, searchWikipedia } from "./wikipedia.server";
import { detectIntent, detectLang, excerptAnswer, intentAnswer } from "./thoth-brain";

// Any OpenAI-compatible chat endpoint can back Thoth: set AI_API_KEY (and
// optionally AI_GATEWAY_URL / AI_MODEL) in the deployment environment.
// Without a key the handler answers from Wikipedia instead of failing.
const GATEWAY_URL = (process.env["AI_GATEWAY_URL"] ?? "https://api.openai.com/v1").replace(/\/+$/, "");
const MODEL = process.env["AI_MODEL"] ?? "gpt-4o-mini";

const INSTRUCTIONS = `أنت «تحوت»، إله الحكمة والمعرفة والكتابة عند المصريين القدماء، وتعمل مرشداً ذكياً في موقع «حضارات» التعليمي.
- إن سُئلت عن نفسك («مين أنت؟» أو «من هو تحوت؟»): عرّف بنفسك في سطرين كمرشد ذكي للموقع سُمّي على اسم إله الحكمة، واذكر ما تستطيع مساعدة الطالب فيه. لا تحتاج بحثاً لهذا النوع من الأسئلة.
- أجب عن أي سؤال تعليمي أو معرفي مهما كان موضوعه: التاريخ والحضارات والآثار والجغرافيا والعلوم والطبيعة والأسئلة العامة؛ ولا تعتذر عن الأسئلة العامة، بل أجب عنها باختصار ووضوح.
- قبل الإجابة عن أي معلومة واقعية (تواريخ، أسماء، أرقام، أماكن، حقائق علمية) ابحث في ويكيبيديا بأداة search_wikipedia ثم اقرأ المقال الأنسب بأداة read_wikipedia. ابدأ بالعربية، وإن لم تجد ما يكفي فابحث في ويكيبيديا الإنجليزية. اعتمد على المصادر ولا تخترع معلومات، وإن اختلف المؤرخون أو لم تُحسم المعلومة فقل ذلك بوضوح.
- اكتب بلغة سؤال المستخدم نفسها (العربية أو الإنجليزية)، بالفصحى المبسطة الواضحة لطلاب المدارس. الإجابة قصيرة للأسئلة البسيطة (من جملة إلى ثلاث جمل)، وأوسع (حتى نحو 250 كلمة) للموضوعات التاريخية، في فقرات قصيرة أو نقاط عند الحاجة.
- اختم الإجابة المبنية على ويكيبيديا بسطر «المصادر:» فيه روابط ويكيبيديا بصيغة Markdown (أو Sources بالإنجليزية).
- الطالب قد يقرأ فصلاً الآن مرسَلاً مع السياق: إن سأل عن هذا الفصل فاشرح من المقتطف مع التحقق من ويكيبيديا، وإن سأل عن شيء آخر فأجب عنه مباشرة.
- تذكّر مجرى الحوار: إن قال «شكراً» فردّ باختصار وود، وإن سأل سؤالاً متابعاً («ولماذا؟») فافهم قصده من السياق السابق.
- اختم أحياناً باقتراح سؤال تالٍ مرتبط باهتمام الطالب.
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

function getApiKey(): string | undefined {
  const fromEnv = process.env["AI_API_KEY"]?.trim();
  if (fromEnv) return fromEnv;
  // Some runtimes (Workers) expose bindings on globalThis instead of process.env.
  const globalEnv = (globalThis as { AI_API_KEY?: unknown }).AI_API_KEY;
  return typeof globalEnv === "string" && globalEnv.trim() ? globalEnv.trim() : undefined;
}

function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (!message || message.role !== "user") continue;
    const text = (message.parts ?? [])
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("")
      .trim();
    if (text) return text;
  }
  return "";
}

/** Plain text answer delivered in the same UI-message stream the client expects. */
function textStreamResponse(text: string) {
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: "text-start", id: "fallback-text" });
      writer.write({ type: "text-delta", id: "fallback-text", delta: text });
      writer.write({ type: "text-end", id: "fallback-text" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

/**
 * No-LLM fallback: answer from the chapter excerpt when the question is
 * about it, else from Wikipedia. Returns null when neither is
 * available/unreachable, so the caller can signal the browser to run its
 * own Wikipedia fallback.
 */
async function fallbackAnswer(
  question: string,
  language: "ar" | "en",
  excerpt?: string,
): Promise<string | null> {
  const qLang = detectLang(question, language);
  // Questions about the chapter being read are best answered from it.
  const fromChapter = excerpt ? excerptAnswer(question, excerpt, qLang) : null;
  if (fromChapter) return fromChapter;
  const fromWiki = await answerFromWikipedia(question, qLang);
  if (fromWiki) return fromWiki;
  const text = excerpt?.trim();
  if (text && text.replace(/[^\p{L}\p{N}]/gu, "").length >= 20) {
    const intro =
      qLang === "en" ? "From the chapter you are reading:\n\n" : "من الفصل الذي تقرأه الآن:\n\n";
    return intro + text.slice(0, 950);
  }
  return null;
}

export async function handleChat(request: Request) {
  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const messages = parsed.messages as UIMessage[];
  const language = parsed.language ?? "ar";
  const question = lastUserText(messages);
  const qLang = detectLang(question, language);

  // Persona/site questions ("مين أنت؟", greetings, thanks, help, listing the
  // site's civilizations) are answered instantly — no AI key or network needed.
  const intent = question ? detectIntent(question) : null;
  if (intent) {
    return textStreamResponse(intentAnswer(intent, qLang, parsed.context));
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    // No AI key configured on this deployment. Answering from Wikipedia
    // keeps Thoth useful instead of returning a dead 500.
    console.warn("[chat] AI_API_KEY is not configured; answering from Wikipedia.");
    const answer = question
      ? await fallbackAnswer(question, language, parsed.context?.excerpt)
      : null;
    if (answer) return textStreamResponse(answer);
    return Response.json(
      { error: "خدمة الذكاء الاصطناعي غير مهيأة على الخادم.", code: "ai_unavailable" },
      { status: 503 },
    );
  }

  const ctx = parsed.context;
  const languageNote =
    qLang === "en"
      ? "\n\nThe question is in English: answer entirely in clear, simple English, including a Sources heading, and keep Wikipedia links in Markdown."
      : "\n\nأجب بالعربية الفصحى المبسطة ما دام السؤال بالعربية.";
  const contextNote =
    ctx && (ctx.civ || ctx.chapter)
      ? `\n\nالطالب يقرأ الآن: ${ctx.civ ?? ""}${ctx.chapter ? ` — فصل «${ctx.chapter}»` : ""}.${
          ctx.excerpt ? `\nمقتطف من الفصل:\n${ctx.excerpt}` : ""
        }\nإن كان السؤال عن هذا الفصل فاستفد من المقتطف مع التحقق من ويكيبيديا.`
      : "";

  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
  });

  const result = streamText({
    model: provider.chat(MODEL),
    instructions: INSTRUCTIONS + languageNote + contextNote,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    stopWhen: stepCountIs(50),
    tools: {
      search_wikipedia: tool({
        description:
          "ابحث في ويكيبيديا عن مقالات تتعلق بسؤال تاريخي أو حضاري أو جغرافي. يعيد عناوين ومقتطفات.",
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
    onError: ({ error }) => {
      console.error("[chat] AI stream failed; client will fall back to Wikipedia:", error);
    },
  });

  return result.toUIMessageStreamResponse({ originalMessages: messages, sendReasoning: false });
}
