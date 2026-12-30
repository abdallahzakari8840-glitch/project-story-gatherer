import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { BookOpen, Mic, MicOff, Volume2, VolumeX, X, Square, Search } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputButton,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Tool, ToolContent, ToolHeader, ToolOutput } from "@/components/ai-elements/tool";
import { Switch } from "@/components/ui/switch";
import { VOICE_PROFILES, isKnownVoiceId } from "@/lib/ai/voices";
import { narrator } from "./speech";
import type { ThothMood } from "./Thoth3D";
import {
  answerFromWikipediaInBrowser,
  lastUserTextFromBody,
  uiStreamResponse,
} from "./wiki-fallback";

const Thoth3D = lazy(() => import("./Thoth3D"));

export type GuideContext = { civ?: string; chapter?: string; excerpt?: string };
type Language = "ar" | "en";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult:
    | ((e: {
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

function textOf(m: UIMessage) {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

const SUGGESTIONS = {
  ar: [
    "مين أنت؟",
    "لماذا بنى المصريون الأهرامات؟",
    "ما هي عاصمة الدولة العباسية؟",
    "ما أطول نهر في أفريقيا؟",
    "من هو حمورابي؟",
  ],
  en: [
    "Who are you?",
    "Why did Egyptians build pyramids?",
    "What was the Abbasid capital?",
    "What is Africa's longest river?",
    "Who was Hammurabi?",
  ],
};
const VOICES = VOICE_PROFILES;

function WikiResults({ output, language }: { output: unknown; language: Language }) {
  const o = output as {
    results?: { title: string; url: string; snippet: string }[];
    title?: string;
    url?: string;
    found?: boolean;
  };
  if (o?.results)
    return (
      <ul className="space-y-1 text-sm">
        {o.results.slice(0, 5).map((r) => (
          <li key={r.url}>
            <a
              className="text-primary underline underline-offset-2"
              href={r.url}
              target="_blank"
              rel="noreferrer"
            >
              {r.title}
            </a>
          </li>
        ))}
        {!o.results.length && (
          <li className="text-muted-foreground">{language === "ar" ? "لا نتائج" : "No results"}</li>
        )}
      </ul>
    );
  if (o?.url)
    return (
      <a
        className="text-sm text-primary underline underline-offset-2"
        href={o.url}
        target="_blank"
        rel="noreferrer"
      >
        {o.title}
      </a>
    );
  return (
    <span className="text-sm text-muted-foreground">
      {language === "ar" ? "لم يُعثر على المقال" : "Article not found"}
    </span>
  );
}

export default function ThothGuide({
  context,
  language,
  onClose,
}: {
  context: GuideContext;
  language: Language;
  onClose: () => void;
}) {
  const en = language === "en";
  const ctxRef = useRef(context);
  ctxRef.current = context;
  const langRef = useRef(language);
  langRef.current = language;
  const messagesRef = useRef<UIMessage[]>([]);
  // Set when the browser Wikipedia fallback produced the answer after a
  // server/stream failure, so the generic error banner does not show too.
  const [fallbackRecovered, setFallbackRecovered] = useState(false);
  const fallbackAttempted = useRef(new Set<string>());
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({ context: ctxRef.current, language: langRef.current }),
        // If the server cannot answer (gateway not configured/unreachable),
        // answer from Wikipedia right in the browser and hand useChat a
        // normal-looking stream instead of surfacing a dead-end error.
        fetch: async (input, init) => {
          const response = await fetch(input, init);
          if (response.ok) return response;
          try {
            const question = lastUserTextFromBody(init?.body);
            const answer = question
              ? await answerFromWikipediaInBrowser(question, langRef.current, ctxRef.current)
              : null;
            if (answer) return uiStreamResponse(answer);
          } catch {
            /* fall through to the original error response */
          }
          return response;
        },
      }),
    [],
  );
  const { messages, sendMessage, setMessages, status, stop, error } = useChat({
    transport,
    // Covers failures mid-stream (HTTP 200 already sent, then the gateway
    // errors): answer from Wikipedia in the browser and append the result.
    onError: async () => {
      const lastUser = [...messagesRef.current].reverse().find((m) => m.role === "user");
      if (!lastUser || fallbackAttempted.current.has(lastUser.id)) return;
      fallbackAttempted.current.add(lastUser.id);
      const question = textOf(lastUser);
      const answer = question
        ? await answerFromWikipediaInBrowser(question, langRef.current, ctxRef.current)
        : null;
      if (!answer) return;
      setFallbackRecovered(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `wiki-fallback-${lastUser.id}`,
          role: "assistant",
          parts: [{ type: "text", text: answer }],
        } as UIMessage,
      ]);
    },
  });
  messagesRef.current = messages;

  const ask = useCallback(
    (text: string) => {
      setFallbackRecovered(false);
      void sendMessage({ text });
    },
    [sendMessage],
  );
  const busy = status === "submitted" || status === "streaming";

  const [autoSpeak, setAutoSpeak] = useState(false);
  const [voice, setVoice] = useState("Charon");
  const [voiceMode, setVoiceMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceModeRef = useRef(voiceMode);
  voiceModeRef.current = voiceMode;
  const lastSpoken = useRef<string | null>(null);

  useEffect(() => {
    setAutoSpeak(localStorage.getItem("thothAutoSpeak") === "1");
    const saved = localStorage.getItem("hadaratVoice");
    if (isKnownVoiceId(saved)) setVoice(saved);
  }, []);
  useEffect(() => {
    const unsubscribe = narrator.onChange((v) => {
      setSpeaking(v);
      if (!v) setSpeakingId(null);
    });
    return () => {
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    localStorage.setItem("thothAutoSpeak", autoSpeak ? "1" : "0");
  }, [autoSpeak]);
  useEffect(
    () => () => {
      narrator.stop();
      recRef.current?.stop();
    },
    [],
  );

  const listen = useCallback(() => {
    const rec = getRecognition();
    if (!rec) {
      alert(
        en
          ? "This browser does not support microphone speech. Try Chrome or Edge."
          : "المتصفح لا يدعم التحدث بالميكروفون. جرّب Chrome أو Edge.",
      );
      setVoiceMode(false);
      return;
    }
    narrator.stop();
    rec.lang = en ? "en-US" : "ar-EG";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (text) ask(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }, [ask, en]);

  const speakMessage = useCallback(
    (m: UIMessage) => {
      setSpeakingId(m.id);
      void narrator.speak(textOf(m), "thoth", voice).then(() => {
        if (voiceModeRef.current) listen();
      });
    },
    [listen, voice],
  );

  useEffect(() => {
    if (status !== "ready") return;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant" || lastSpoken.current === last.id) return;
    lastSpoken.current = last.id;
    if (autoSpeak || voiceMode) speakMessage(last);
  }, [status, messages, autoSpeak, voiceMode, speakMessage]);

  const mood: ThothMood = listening
    ? "listening"
    : busy
      ? "thinking"
      : speaking && narrator.owner === "thoth"
        ? "speaking"
        : "idle";
  const toggleVoiceMode = () => {
    if (voiceMode) {
      setVoiceMode(false);
      recRef.current?.stop();
      narrator.stop();
    } else {
      setVoiceMode(true);
      listen();
    }
  };
  const statusText = listening
    ? en
      ? "Listening…"
      : "أستمع إليك…"
    : busy
      ? en
        ? "Searching the manuscripts…"
        : "أبحث في المخطوطات…"
      : mood === "speaking"
        ? en
          ? "Speaking…"
          : "أتحدث…"
        : en
          ? "Ask me about history or anything else"
          : "اسألني عن التاريخ أو أي سؤال عام";

  return (
    <section
      dir={en ? "ltr" : "rtl"}
      aria-label={en ? "Thoth, wisdom guide" : "تحوت، مرشد الحكمة"}
      className="thoth-panel fixed bottom-3 left-3 z-50 flex h-[min(760px,calc(100dvh-24px))] w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
    >
      <header className="relative h-52 shrink-0 bg-[radial-gradient(circle_at_50%_30%,var(--thoth-glow),transparent_60%),linear-gradient(180deg,var(--thoth-sky),var(--thoth-sand))]">
        <Suspense
          fallback={
            <div className="grid h-full place-items-center text-sm text-muted-foreground">
              {en ? "Thoth is awakening…" : "يستيقظ تحوت…"}
            </div>
          }
        >
          <Thoth3D mood={mood} className="absolute inset-0" />
        </Suspense>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="rounded-xl bg-background/80 px-3 py-1.5 backdrop-blur">
            <strong className="block font-display text-base">𓅝 {en ? "Thoth" : "تحوت"}</strong>
            <small className="block text-[11px] leading-tight text-muted-foreground">{en ? "God of knowledge in ancient Egypt" : "حاكم المعرفة عند المصريين القدماء"}</small>
            <small className="block text-xs text-muted-foreground">{statusText}</small>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={en ? "Close Thoth" : "إغلاق تحوت"}
            className="pointer-events-auto grid size-9 place-items-center rounded-xl bg-background/80 text-foreground backdrop-blur hover:bg-background"
          >
            <X className="size-4" />
          </button>
        </div>
        {context.chapter && (
          <div className="absolute bottom-2 end-3 flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1 text-xs backdrop-blur">
            <BookOpen className="size-3.5" /> {context.chapter}
          </div>
        )}
      </header>

      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2 text-xs">
        <label className="flex items-center gap-2">
          <Switch
            checked={autoSpeak}
            onCheckedChange={setAutoSpeak}
            aria-label={en ? "Read answers aloud automatically" : "قراءة الإجابات بصوت تلقائياً"}
          />
          {en ? "Read answers aloud" : "اقرأ إجاباتي بصوت تلقائياً"}
        </label>
        <select
          value={voice}
          onChange={(e) => {
            setVoice(e.target.value);
            localStorage.setItem("hadaratVoice", e.target.value);
            narrator.stop();
          }}
          aria-label={en ? "Narrator voice" : "صوت القارئ"}
          className="rounded-full border border-border bg-background px-2 py-1 text-xs"
        >
          {VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {en ? v.labelEn : v.labelAr}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggleVoiceMode}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 transition ${voiceMode ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
        >
          {voiceMode ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
          {voiceMode
            ? en
              ? "End voice chat"
              : "إنهاء المحادثة الصوتية"
            : en
              ? "Talk to me"
              : "تحدّث معي صوتياً"}
        </button>
        {speaking && (
          <button
            type="button"
            onClick={() => narrator.stop()}
            className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 hover:bg-muted"
          >
            <Square className="size-3" /> {en ? "Stop audio" : "إيقاف الصوت"}
          </button>
        )}
      </div>

      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="gap-5 px-3 py-4">
          {messages.length === 0 ? (
            <ConversationEmptyState
              title={en ? "Ask me anything — history or general knowledge" : "اسألني عن التاريخ أو أي سؤال عام"}
              description={
                en
                  ? "I search Wikipedia and the site's content and answer with sources."
                  : "أبحث في ويكيبيديا ومحتوى الموقع وأجيبك مع ذكر المصادر."
              }
              icon={
                <span className="text-4xl" aria-hidden>
                  𓅝
                </span>
              }
            >
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS[language].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-full border border-border px-3 py-1.5 text-xs hover:bg-muted"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                  {m.parts.map((part, i) => {
                    if (part.type === "text")
                      return m.role === "assistant" ? (
                        <MessageResponse key={i} className="leading-7">
                          {part.text}
                        </MessageResponse>
                      ) : (
                        <p key={i} className="whitespace-pre-wrap">
                          {part.text}
                        </p>
                      );
                    if (
                      part.type === "tool-search_wikipedia" ||
                      part.type === "tool-read_wikipedia"
                    ) {
                      const input = part.input as { query?: string; title?: string } | undefined;
                      const title =
                        part.type === "tool-search_wikipedia"
                          ? `${en ? "Wikipedia search" : "بحث في ويكيبيديا"}: ${input?.query ?? ""}`
                          : `${en ? "Reading" : "قراءة"}: ${input?.title ?? ""}`;
                      return (
                        <Tool key={i} defaultOpen={false} className="mb-0">
                          <ToolHeader type={part.type} state={part.state} title={title} />
                          <ToolContent>
                            <ToolOutput
                              output={
                                part.state === "output-available" ? (
                                  <WikiResults output={part.output} language={language} />
                                ) : undefined
                              }
                              errorText={part.state === "output-error" ? part.errorText : undefined}
                            />
                          </ToolContent>
                        </Tool>
                      );
                    }
                    return null;
                  })}
                </MessageContent>
                {m.role === "assistant" &&
                  (status === "ready" || m.id !== messages[messages.length - 1]?.id) &&
                  textOf(m) && (
                    <MessageActions>
                      {speakingId === m.id ? (
                        <MessageAction
                          tooltip={en ? "Stop" : "إيقاف"}
                          label={en ? "Stop reading" : "إيقاف القراءة"}
                          onClick={() => narrator.stop()}
                        >
                          <VolumeX className="size-4" />
                        </MessageAction>
                      ) : (
                        <MessageAction
                          tooltip={en ? "Read aloud" : "اقرأ بصوت"}
                          label={en ? "Read the answer aloud" : "اقرأ الإجابة بصوت"}
                          onClick={() => speakMessage(m)}
                        >
                          <Volume2 className="size-4" />
                        </MessageAction>
                      )}
                    </MessageActions>
                  )}
              </Message>
            ))
          )}
          {status === "submitted" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Search className="size-4" />
              <Shimmer>
                {en ? "Thoth is searching the manuscripts…" : "يفتّش تحوت في المخطوطات…"}
              </Shimmer>
            </div>
          )}
          {error && !fallbackRecovered && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <span>
                {en
                  ? "Thoth is unavailable now. Please try again shortly."
                  : "تعذّر الوصول إلى تحوت الآن. حاول مرة أخرى بعد قليل."}
              </span>
              <button
                type="button"
                className="rounded-full border border-destructive/40 px-2.5 py-1 text-xs font-medium hover:bg-destructive/10"
                onClick={() => {
                  const lastUser = [...messagesRef.current]
                    .reverse()
                    .find((m) => m.role === "user");
                  const text = lastUser ? textOf(lastUser) : "";
                  if (text) ask(text);
                }}
              >
                {en ? "Retry" : "حاول مرة أخرى"}
              </button>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="shrink-0 border-t border-border p-2">
        <PromptInput
          onSubmit={(msg) => {
            const text = msg.text.trim();
            if (!text || busy) return;
            narrator.stop();
            ask(text);
          }}
        >
          <PromptInputTextarea
            placeholder={en ? "Ask Thoth a question…" : "اكتب سؤالك لتحوت…"}
            dir={en ? "ltr" : "rtl"}
          />
          <PromptInputFooter>
            <PromptInputTools>
              <PromptInputButton
                onClick={() => (listening ? recRef.current?.stop() : listen())}
                aria-label={
                  listening
                    ? en
                      ? "Stop listening"
                      : "إيقاف الاستماع"
                    : en
                      ? "Speak your question"
                      : "تحدّث بسؤالك"
                }
                className={listening ? "text-primary" : undefined}
              >
                {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </PromptInputButton>
            </PromptInputTools>
            <PromptInputSubmit status={status} onStop={stop} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </section>
  );
}
