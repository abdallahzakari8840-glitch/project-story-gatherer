import type { RealtimeChannel } from "@supabase/supabase-js";
import { Copy, Crown, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  buildQuestionSet,
  makeRoomCode,
  MAX_PLAYERS,
  normalizeCode,
  QUESTION_SECONDS,
  scoreAnswer,
  type CivQuestions,
  type RoomQuestion,
} from "./room-logic";

type Player = { id: string; name: string; host: boolean };
type Phase = "lobby" | "connecting" | "waiting" | "question" | "reveal" | "final" | "closed";
type GameState = {
  phase: "waiting" | "question" | "reveal" | "final";
  index: number;
  total: number;
  question?: Omit<RoomQuestion, "answer"> & { answer?: number };
  startedAt?: number;
  scores: Record<string, number>;
  names: Record<string, string>;
  lastRight?: string[];
};

const myId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());

export function RoomDialog({
  open,
  onOpenChange,
  civs,
  defaultName,
  initialCode,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  civs: CivQuestions[];
  defaultName: string;
  initialCode?: string;
}) {
  const [phase, setPhase] = useState<Phase>("lobby");
  const [name, setName] = useState(defaultName);
  const [code, setCode] = useState(initialCode ?? "");
  const [isHost, setIsHost] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [civChoice, setCivChoice] = useState<string>("all");
  const [count, setCount] = useState(8);
  const [game, setGame] = useState<GameState | null>(null);
  const [myChoice, setMyChoice] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);

  const chRef = useRef<RealtimeChannel | null>(null);
  const hostData = useRef<{ questions: RoomQuestion[]; answers: Record<string, { choice: number; ms: number }>; state: GameState | null; timer?: ReturnType<typeof setTimeout> }>({ questions: [], answers: {}, state: null });
  const playersRef = useRef<Player[]>([]);

  useEffect(() => setName((n) => n || defaultName), [defaultName]);
  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [phase]);

  const leave = useCallback(() => {
    if (hostData.current.timer) clearTimeout(hostData.current.timer);
    const ch = chRef.current;
    chRef.current = null;
    if (ch) void supabase.removeChannel(ch);
    hostData.current = { questions: [], answers: {}, state: null };
    setPlayers([]);
    setGame(null);
    setIsHost(false);
    setPhase("lobby");
  }, []);

  useEffect(() => {
    if (!open) leave();
  }, [open, leave]);
  useEffect(() => () => leave(), [leave]);

  // ---- host side ----
  const pushState = useCallback((s: GameState) => {
    hostData.current.state = s;
    setGame(s);
    setPhase(s.phase === "waiting" ? "waiting" : s.phase);
    void chRef.current?.send({ type: "broadcast", event: "state", payload: s });
  }, []);

  const reveal = useCallback(() => {
    const h = hostData.current;
    const s = h.state;
    if (!s || s.phase !== "question") return;
    if (h.timer) clearTimeout(h.timer);
    const q = h.questions[s.index];
    if (!q) return;
    const scores = { ...s.scores };
    const right: string[] = [];
    for (const [pid, a] of Object.entries(h.answers)) {
      const pts = scoreAnswer(a.choice === q.answer, a.ms);
      if (pts) right.push(pid);
      scores[pid] = (scores[pid] ?? 0) + pts;
    }
    pushState({ ...s, phase: "reveal", question: { ...q }, scores, lastRight: right });
  }, [pushState]);

  const askQuestion = useCallback(
    (index: number) => {
      const h = hostData.current;
      const s = h.state!;
      const q = h.questions[index];
      if (!q) return;
      h.answers = {};
      setMyChoice(null);
      const names: Record<string, string> = { ...s.names };
      playersRef.current.forEach((p) => (names[p.id] = p.name));
      pushState({ ...s, names, phase: "question", index, question: { q: q.q, options: q.options, civ: q.civ }, startedAt: Date.now(), lastRight: [] });
      h.timer = setTimeout(reveal, QUESTION_SECONDS * 1000 + 600);
    },
    [pushState, reveal],
  );

  const recordAnswer = useCallback(
    (pid: string, index: number, choice: number) => {
      const h = hostData.current;
      const s = h.state;
      if (!s || s.phase !== "question" || s.index !== index || h.answers[pid]) return;
      h.answers[pid] = { choice, ms: Date.now() - (s.startedAt ?? Date.now()) };
      const active = playersRef.current.map((p) => p.id);
      if (active.every((id) => h.answers[id])) reveal();
    },
    [reveal],
  );

  // ---- connection ----
  const connect = useCallback(
    (roomCode: string, host: boolean) => {
      const clean = name.trim().slice(0, 30);
      if (!clean) {
        setError("اكتب اسمك أولاً.");
        return;
      }
      setError(null);
      setPhase("connecting");
      setIsHost(host);
      setCode(roomCode);
      const ch = supabase.channel(`hadarat-room-${roomCode}`, {
        config: { broadcast: { self: false }, presence: { key: myId } },
      });
      chRef.current = ch;
      let sawHost = host;

      ch.on("presence", { event: "sync" }, () => {
        const st = ch.presenceState<{ name: string; host: boolean }>();
        const list: Player[] = Object.entries(st).map(([id, metas]) => ({ id, name: metas[0]?.name ?? "لاعب", host: !!metas[0]?.host }));
        list.sort((a, b) => Number(b.host) - Number(a.host));
        playersRef.current = list;
        setPlayers(list);
        if (list.some((p) => p.host)) sawHost = true;
        else if (!host && sawHost) {
          setPhase("closed");
        }
      })
        .on("presence", { event: "join" }, () => {
          // Bring late joiners up to date.
          if (host && hostData.current.state) void ch.send({ type: "broadcast", event: "state", payload: hostData.current.state });
        })
        .on("broadcast", { event: "state" }, ({ payload }) => {
          if (host) return;
          const s = payload as GameState;
          setGame((prev) => {
            if (!prev || prev.index !== s.index || s.phase === "question" && prev.phase !== "question") setMyChoice(null);
            return s;
          });
          setPhase(s.phase === "waiting" ? "waiting" : s.phase);
        })
        .on("broadcast", { event: "answer" }, ({ payload }) => {
          if (!host) return;
          const a = payload as { id: string; index: number; choice: number };
          recordAnswer(a.id, a.index, a.choice);
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            const st = ch.presenceState();
            if (!host && Object.keys(st).length >= MAX_PLAYERS) {
              setError("الغرفة ممتلئة (8 لاعبين).");
              leave();
              return;
            }
            await ch.track({ name: clean, host });
            if (host) {
              pushState({ phase: "waiting", index: 0, total: 0, scores: {}, names: {} });
            } else {
              setPhase("waiting");
              setTimeout(() => {
                if (chRef.current === ch && !sawHost) {
                  setError("لم نجد غرفة بهذا الرمز، أو صاحب الغرفة غير متصل.");
                  leave();
                }
              }, 5000);
            }
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setError("تعذّر الاتصال بالغرفة. تأكد من الإنترنت وحاول مجدداً.");
            leave();
          }
        });
    },
    [name, pushState, recordAnswer, leave],
  );

  const startGame = () => {
    const qs = buildQuestionSet(civs, civChoice, count);
    if (qs.length < 3) {
      setError("لا توجد أسئلة كافية لهذا الاختيار.");
      return;
    }
    hostData.current.questions = qs;
    const names: Record<string, string> = {};
    const scores: Record<string, number> = {};
    playersRef.current.forEach((p) => {
      names[p.id] = p.name;
      scores[p.id] = 0;
    });
    hostData.current.state = { phase: "waiting", index: 0, total: qs.length, scores, names };
    askQuestion(0);
  };

  const next = () => {
    const s = hostData.current.state;
    if (!s) return;
    if (s.index + 1 >= s.total) pushState({ ...s, phase: "final" });
    else askQuestion(s.index + 1);
  };

  const answer = (choice: number) => {
    if (!game || game.phase !== "question" || myChoice !== null) return;
    setMyChoice(choice);
    if (isHost) recordAnswer(myId, game.index, choice);
    else void chRef.current?.send({ type: "broadcast", event: "answer", payload: { id: myId, index: game.index, choice } });
  };

  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/?room=${code}` : "";
  const remaining = game?.startedAt ? Math.max(0, Math.ceil(QUESTION_SECONDS - (now - game.startedAt) / 1000)) : QUESTION_SECONDS;
  const ranking = game
    ? Object.entries(game.scores)
        .map(([id, s]) => ({ id, s, name: game.names[id] ?? players.find((p) => p.id === id)?.name ?? "لاعب" }))
        .sort((a, b) => b.s - a.s)
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[92dvh] max-w-lg overflow-y-auto text-right">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Users className="size-5" /> اللعبة الجماعية
          </DialogTitle>
          <DialogDescription>غرفة مسابقة مباشرة: كل اللاعبين يرون نفس السؤال، والأسرع في الإجابة الصحيحة يكسب نقاطاً أكثر.</DialogDescription>
        </DialogHeader>

        {error && <p className="rounded-md bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}

        {phase === "lobby" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="room-name">اسمك</Label>
              <Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="اسمك في اللعبة" />
            </div>
            <Button className="w-full" onClick={() => connect(makeRoomCode(), true)}>
              إنشاء غرفة جديدة
            </Button>
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="room-code">أو ادخل برمز غرفة</Label>
                <Input id="room-code" dir="ltr" className="text-center font-mono tracking-[0.3em]" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="ABCDE" />
              </div>
              <Button variant="outline" disabled={code.length !== 5} onClick={() => connect(code, false)}>
                انضمام
              </Button>
            </div>
          </div>
        )}

        {phase === "connecting" && <p className="py-6 text-center text-muted-foreground">جارٍ الاتصال بالغرفة…</p>}

        {phase === "closed" && (
          <div className="space-y-3 py-4 text-center">
            <p>غادر صاحب الغرفة، فانتهت اللعبة.</p>
            <Button onClick={leave}>العودة</Button>
          </div>
        )}

        {(phase === "waiting" || phase === "question" || phase === "reveal" || phase === "final") && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-secondary p-3">
              <div>
                <small className="block text-xs text-muted-foreground">رمز الغرفة</small>
                <b dir="ltr" className="font-mono text-2xl tracking-[0.3em]">{code}</b>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                <Copy className="size-4" /> {copied ? "تم النسخ" : "نسخ رابط الدعوة"}
              </Button>
            </div>

            {phase === "waiting" && (
              <>
                <div>
                  <h4 className="mb-2 text-sm font-semibold">اللاعبون ({players.length}/{MAX_PLAYERS})</h4>
                  <ul className="flex flex-wrap gap-2">
                    {players.map((p) => (
                      <li key={p.id} className="flex items-center gap-1 rounded-full border border-border px-3 py-1 text-sm">
                        {p.host && <Crown className="size-3.5 text-accent" />} {p.name} {p.id === myId && "(أنت)"}
                      </li>
                    ))}
                  </ul>
                </div>
                {isHost ? (
                  <div className="space-y-3 rounded-xl border border-border p-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1 text-sm">
                        <span>الحضارة</span>
                        <select className="w-full rounded-md border border-input bg-background p-2" value={civChoice} onChange={(e) => setCivChoice(e.target.value)}>
                          <option value="all">كل الحضارات</option>
                          {civs.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-sm">
                        <span>عدد الأسئلة</span>
                        <select className="w-full rounded-md border border-input bg-background p-2" value={count} onChange={(e) => setCount(+e.target.value)}>
                          {[5, 8, 10, 15].map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <Button className="w-full" onClick={startGame} disabled={!civs.length}>
                      ابدأ اللعبة
                    </Button>
                    <p className="text-xs text-muted-foreground">شارك الرمز أو الرابط مع أصدقائك، وابدأ عندما ينضموا.</p>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground">بانتظار صاحب الغرفة ليبدأ اللعبة…</p>
                )}
              </>
            )}

            {(phase === "question" || phase === "reveal") && game?.question && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>سؤال {game.index + 1} من {game.total} • {game.question.civ}</span>
                  {phase === "question" && <b className={remaining <= 5 ? "text-destructive" : ""}>⏳ {remaining}</b>}
                </div>
                <h3 className="font-display text-lg leading-8">{game.question.q}</h3>
                <div className="grid gap-2">
                  {game.question.options.map((o, i) => {
                    const isRight = phase === "reveal" && game.question?.answer === i;
                    const isMineWrong = phase === "reveal" && myChoice === i && !isRight;
                    return (
                      <button
                        key={i}
                        disabled={phase !== "question" || myChoice !== null}
                        onClick={() => answer(i)}
                        className={`rounded-xl border p-3 text-right transition ${isRight ? "border-chart-3 bg-chart-3/15" : isMineWrong ? "border-destructive bg-destructive/10" : myChoice === i ? "border-primary bg-primary/10" : "border-border hover:bg-muted"}`}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
                {phase === "question" && myChoice !== null && <p className="text-center text-sm text-muted-foreground">تم إرسال إجابتك ✓ بانتظار الباقين…</p>}
                {phase === "reveal" && (
                  <>
                    <p className="text-center text-sm">
                      {game.lastRight?.includes(myId) ? "🎉 إجابة صحيحة!" : myChoice === null ? "انتهى الوقت." : "إجابة خاطئة."}
                    </p>
                    <Scoreboard ranking={ranking} />
                    {isHost && (
                      <Button className="w-full" onClick={next}>
                        {game.index + 1 >= game.total ? "عرض النتيجة النهائية" : "السؤال التالي"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}

            {phase === "final" && game && (
              <div className="space-y-3 text-center">
                <div className="text-5xl">🏆</div>
                <h3 className="font-display text-xl">الفائز: {ranking[0]?.name ?? "—"}</h3>
                <Scoreboard ranking={ranking} />
                {isHost && (
                  <Button className="w-full" onClick={() => pushState({ phase: "waiting", index: 0, total: 0, scores: {}, names: {} })}>
                    جولة جديدة
                  </Button>
                )}
              </div>
            )}

            <Button variant="ghost" className="w-full" onClick={leave}>
              مغادرة الغرفة
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Scoreboard({ ranking }: { ranking: { id: string; name: string; s: number }[] }) {
  return (
    <ol className="space-y-1.5 text-right">
      {ranking.map((r, i) => (
        <li key={r.id} className={`flex items-center justify-between rounded-lg px-3 py-2 ${r.id === myId ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
          <span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} {r.name}</span>
          <b>{r.s}</b>
        </li>
      ))}
    </ol>
  );
}
