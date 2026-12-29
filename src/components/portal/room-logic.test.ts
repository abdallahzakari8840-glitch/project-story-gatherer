import { describe, expect, it } from "vitest";

import { buildQuestionSet, makeRoomCode, normalizeCode, scoreAnswer, type CivQuestions } from "./room-logic";

describe("room codes", () => {
  it("generated codes are always joinable after normalization (5 chars)", () => {
    // Deterministic pseudo-random sequence incl. edge values.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 200; i++) {
      const code = makeRoomCode(rand);
      expect(code).toMatch(/^[A-Z0-9]{5}$/);
      // The join button enables at exactly 5 normalized chars.
      expect(normalizeCode(code)).toBe(code);
      expect(normalizeCode(code.toLowerCase())).toBe(code);
    }
  });

  it("normalizeCode trims, uppercases, strips separators and caps at 5", () => {
    expect(normalizeCode(" ab-cd ")).toBe("ABCD");
    expect(normalizeCode("a1b2c3d4")).toBe("A1B2C");
    expect(normalizeCode("")).toBe("");
  });
});

describe("buildQuestionSet", () => {
  const civs: CivQuestions[] = [
    {
      id: "egypt",
      name: "مصر",
      questions: [
        { q: "س1", options: ["أ", "ب", "ج"], answer: 1 },
        { q: "س1", options: ["أ", "ب"], answer: 0 }, // duplicate text: skipped
        { q: "س2", options: ["أ"], answer: 0 }, // too few options: skipped
        { q: "س3", options: ["أ", "ب"], answer: 5 }, // bad answer index: skipped
      ],
    },
    {
      id: "rome",
      name: "روما",
      questions: [{ q: "س4", options: ["أ", "ب", "ج", "د"], answer: 2 }],
    },
  ];

  it("keeps only valid distinct questions, tags civilization, preserves the right answer", () => {
    const rand = () => 0.5;
    const set = buildQuestionSet(civs, "all", 10, rand);
    expect(set.map((q) => q.q).sort()).toEqual(["س1", "س4"]);
    const s1 = set.find((q) => q.q === "س1")!;
    expect(s1.civ).toBe("مصر");
    expect(s1.options[s1.answer]).toBe("ب");
    const s4 = set.find((q) => q.q === "س4")!;
    expect(s4.options[s4.answer]).toBe("ج");
  });

  it("filters by civilization and caps the count", () => {
    expect(buildQuestionSet(civs, "rome", 10, () => 0.5)).toHaveLength(1);
    expect(buildQuestionSet(civs, "all", 1, () => 0.5)).toHaveLength(1);
    expect(buildQuestionSet([], "all", 5, () => 0.5)).toEqual([]);
  });
});

describe("scoreAnswer", () => {
  it("scores wrong answers 0 and correct answers 500–1000 by speed", () => {
    expect(scoreAnswer(false, 1000)).toBe(0);
    expect(scoreAnswer(true, 0)).toBe(1000);
    expect(scoreAnswer(true, 20000)).toBe(500);
    expect(scoreAnswer(true, 999999)).toBe(500); // clamped to the limit
    expect(scoreAnswer(true, -50)).toBe(1000); // clamped to 0
  });
});
