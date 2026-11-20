// Pure rules for the group quiz room (no React, no network) so they can be tested.
export type RoomQuestion = { q: string; options: string[]; answer: number; civ: string };
export type CivQuestions = { id: string; name: string; questions: { q: string; options: string[]; answer: number }[] };

export const QUESTION_SECONDS = 20;
export const MAX_PLAYERS = 8;

export function makeRoomCode(rand: () => number = Math.random) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
  return s;
}

export function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
}

function shuffle<T>(arr: T[], rand: () => number) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}

/** Picks distinct questions (by text) and shuffles each one's options, keeping the right answer. */
export function buildQuestionSet(civs: CivQuestions[], civId: string | "all", count: number, rand: () => number = Math.random): RoomQuestion[] {
  const seen = new Set<string>();
  const pool: RoomQuestion[] = [];
  for (const c of civs) {
    if (civId !== "all" && c.id !== civId) continue;
    for (const q of c.questions) {
      if (!q || !Array.isArray(q.options) || q.options.length < 2 || seen.has(q.q)) continue;
      if (q.answer < 0 || q.answer >= q.options.length) continue;
      seen.add(q.q);
      pool.push({ ...q, civ: c.name });
    }
  }
  return shuffle(pool, rand)
    .slice(0, count)
    .map((q) => {
      const order = shuffle(q.options.map((_, i) => i), rand);
      return { ...q, options: order.map((i) => q.options[i]!), answer: order.indexOf(q.answer) };
    });
}

/** Points for one answer: wrong or missing = 0, correct = 500 + up to 500 for speed. */
export function scoreAnswer(correct: boolean, msTaken: number, limitMs = QUESTION_SECONDS * 1000) {
  if (!correct) return 0;
  const t = Math.max(0, Math.min(limitMs, msTaken));
  return 500 + Math.round(500 * (1 - t / limitMs));
}
