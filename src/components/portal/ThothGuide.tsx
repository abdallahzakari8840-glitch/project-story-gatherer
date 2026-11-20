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
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputButton, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, PromptInputTools } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Tool, ToolContent, ToolHeader, ToolOutput } from "@/components/ai-elements/tool";
import { Switch } from "@/components/ui/switch";
import { narrator } from "./speech";
import type { ThothMood } from "./Thoth3D";

const Thoth3D = lazy(() => import("./Thoth3D"));

export type GuideContext = { civ?: string; chapter?: string; excerpt?: string };

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

function textOf(m: UIMessage) {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

const SUGGESTIONS = [
  "لماذا بنى المصريون الأهرامات؟",
  "ما هي عاصمة الدولة العباسية؟",
  "ما أطول نهر في أفريقيا؟",
  "من هو حمورابي؟",
];

function WikiResults({ output }: { output: unknown }) {
  const o = output as { results?: { title: string; url: string; snippet: string }[]; title?: string; url?: string; found?: boolean };
  if (o?.results)
    return (
      <ul className="space-y-1 text-sm">
        {o.results.slice(0, 5).map((r) => (
          <li key={r.url}>
            <a className="text-primary underline underline-offset-2" href={r.url} target="_blank" rel="noreferrer">
              {r.title}
            </a>
          </li>
        ))}
        {!o.results.length && <li className="text-muted-foreground">لا نتائج</li>}
      </ul>
    );
  if (o?.url)
    return (
      <a className="text-sm text-primary underline underline-offset-2" href={o.url} target="_blank" rel="noreferrer">
        {o.title}
      </a>
    );
  return <span className="text-sm text-muted-foreground">لم يُعثر على المقال</span>;
}

export default function ThothGuide({ context, onClose }: { context: GuideContext; onClose: () => void }) {
  const ctxRef = useRef(context);
  ctxRef.current = context;
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", body: () => ({ context: ctxRef.current }) }),
    [],
  );
  const { messages, sendMessage, status, stop, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";

  const [autoSpeak, setAutoSpeak] = useState(() => typeof window !== "undefined" && localStorage.getItem("thothAutoSpeak") === "1");
  const [voiceMode, setVoiceMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceModeRef = useRef(voiceMode);
  voiceModeRef.current = voiceMode;
  const lastSpoken = useRef<string | null>(null);

  useEffect(() => {
    const off = narrator.onChange((v) => { setSpeaking(v); if (!v) setSpeakingId(null); });
    return () => { off(); };
  }, []);
  useEffect(() => { localStorage.setItem("thothAutoSpeak", autoSpeak ? "1" : "0"); }, [autoSpeak]);
  useEffect(() => () => { narrator.stop(); recRef.current?.stop(); }, []);

  const listen = useCallback(() => {
    const rec = getRecognition();
    if (!rec) {
      alert("المتصفح لا يدعم التحدث بالميكروفون. جرّب Chrome أو Edge.");
      setVoiceMode(false);
      return;
    }
    narrator.stop();
    rec.lang = "ar-EG";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
      if (text) sendMessage({ text });
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }, [sendMessage]);

  const speakMessage = useCallback((m: UIMessage) => {
    setSpeakingId(m.id);
    void narrator.speak(textOf(m), "thoth").then(() => {
      if (voiceModeRef.current) listen();
    });
  }, [listen]);

  // Read each finished answer aloud when auto-speak or voice conversation is on.
  useEffect(() => {
    if (status !== "ready") return;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant" || lastSpoken.current === last.id) return;
    lastSpoken.current = last.id;
    if (autoSpeak || voiceMode) speakMessage(last);
  }, [status, messages, autoSpeak, voiceMode, speakMessage]);

  const mood: ThothMood = listening ? "listening" : busy ? "thinking" : speaking && narrator.owner === "thoth" ? "speaking" : "idle";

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

  return (
    <section
      dir="rtl"
      aria-label="تحوت، مرشد الحكمة"
      className="thoth-panel fixed bottom-3 left-3 z-50 flex h-[min(760px,calc(100dvh-24px))] w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
    >
      <header className="relative h-52 shrink-0 bg-[radial-gradient(circle_at_50%_30%,var(--thoth-glow),transparent_60%),linear-gradient(180deg,var(--thoth-sky),var(--thoth-sand))]">
        <Suspense fallback={<div className="grid h-full place-items-center text-sm text-muted-foreground">يستيقظ تحوت…</div>}>
          <Thoth3D mood={mood} className="absolute inset-0" />
        </Suspense>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="rounded-xl bg-background/80 px-3 py-1.5 backdrop-blur">
            <strong className="block font-display text-base">𓅝 تحوت</strong>
            <small className="text-xs text-muted-foreground">
              {listening ? "أستمع إليك…" : busy ? "أبحث في المخطوطات…" : mood === "speaking" ? "أتحدث…" : "إله الحكمة والمعرفة"}
            </small>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تحوت"
            className="pointer-events-auto grid size-9 place-items-center rounded-xl bg-background/80 text-foreground backdrop-blur hover:bg-background"
          >
            <X className="size-4" />
          </button>
        </div>
        {context.chapter && (
          <div className="absolute bottom-2 right-3 flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1 text-xs backdrop-blur">
            <BookOpen className="size-3.5" /> {context.chapter}
          </div>
        )}
      </header>

      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-3 py-2 text-xs">
        <label className="flex items-center gap-2">
          <Switch checked={autoSpeak} onCheckedChange={setAutoSpeak} aria-label="قراءة الإجابات بصوت تلقائياً" />
          اقرأ إجاباتي بصوت تلقائياً
        </label>
        <button
          type="button"
          onClick={toggleVoiceMode}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 transition ${voiceMode ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
        >
          {voiceMode ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
          {voiceMode ? "إنهاء المحادثة الصوتية" : "تحدّث معي صوتياً"}
        </button>
        {speaking && (
          <button type="button" onClick={() => narrator.stop()} className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 hover:bg-muted">
            <Square className="size-3" /> إيقاف الصوت
          </button>
        )}
      </div>

      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="gap-5 px-3 py-4">
          {messages.length === 0 ? (
            <ConversationEmptyState
              title="اسألني عن التاريخ والحضارات والجغرافيا"
              description="أبحث لك في ويكيبيديا وأجيبك مع ذكر المصادر."
              icon={<span className="text-4xl" aria-hidden>𓅝</span>}
            >
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => sendMessage({ text: s })} className="rounded-full border border-border px-3 py-1.5 text-xs hover:bg-muted">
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
                        <MessageResponse key={i} className="leading-7">{part.text}</MessageResponse>
                      ) : (
                        <p key={i} className="whitespace-pre-wrap">{part.text}</p>
                      );
                    if (part.type === "tool-search_wikipedia" || part.type === "tool-read_wikipedia") {
                      const input = part.input as { query?: string; title?: string } | undefined;
                      return (
                        <Tool key={i} defaultOpen={false} className="mb-0">
                          <ToolHeader
                            type={part.type}
                            state={part.state}
                            title={part.type === "tool-search_wikipedia" ? `بحث في ويكيبيديا: ${input?.query ?? ""}` : `قراءة: ${input?.title ?? ""}`}
                          />
                          <ToolContent>
                            <ToolOutput output={part.state === "output-available" ? <WikiResults output={part.output} /> : undefined} errorText={part.state === "output-error" ? part.errorText : undefined} />
                          </ToolContent>
                        </Tool>
                      );
                    }
                    return null;
                  })}
                </MessageContent>
                {m.role === "assistant" && (status === "ready" || m.id !== messages[messages.length - 1]?.id) && textOf(m) && (
                  <MessageActions>
                    {speakingId === m.id ? (
                      <MessageAction tooltip="إيقاف" label="إيقاف القراءة" onClick={() => narrator.stop()}>
                        <VolumeX className="size-4" />
                      </MessageAction>
                    ) : (
                      <MessageAction tooltip="اقرأ بصوت" label="اقرأ الإجابة بصوت" onClick={() => speakMessage(m)}>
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
              <Shimmer>يفتّش تحوت في المخطوطات…</Shimmer>
            </div>
          )}
          {error && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              تعذّر الوصول إلى تحوت الآن. حاول مرة أخرى بعد قليل.
            </p>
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
            sendMessage({ text });
          }}
        >
          <PromptInputTextarea placeholder="اكتب سؤالك لتحوت…" dir="rtl" />
          <PromptInputFooter>
            <PromptInputTools>
              <PromptInputButton
                onClick={() => (listening ? recRef.current?.stop() : listen())}
                aria-label={listening ? "إيقاف الاستماع" : "تحدّث بسؤالك"}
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
