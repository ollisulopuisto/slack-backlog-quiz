import { describe, expect, it, vi } from "vitest";

import { mergeIntoDeck } from "./slideIds";
import { SlideData } from "./types";

const q = (id: number | string, question: string): SlideData => ({
  id,
  type: "multiple_choice",
  question,
});

describe("mergeIntoDeck", () => {
  it("never changes the id of a slide already in the deck", () => {
    const deck = [q(1, "eka"), q(4, "toka"), q(6, "kolmas")];
    const merged = mergeIntoDeck(deck, [q("bank_9", "uusi")]);
    expect(merged.slice(0, 3).map((s) => s.id)).toEqual([1, 4, 6]);
  });

  it("appends the new questions after the existing ones", () => {
    const merged = mergeIntoDeck([q(1, "eka")], [q("bank_9", "uusi")]);
    expect(merged.map((s) => s.question)).toEqual(["eka", "uusi"]);
  });

  it("keeps a bank question's own id when it doesn't clash", () => {
    const merged = mergeIntoDeck([q(1, "eka")], [q("bank_9", "uusi")]);
    expect(merged[1].id).toBe("bank_9");
  });

  it("gives a clashing id a fresh one rather than overwriting", () => {
    const merged = mergeIntoDeck([q(1, "eka")], [q(1, "toinen ykkönen")]);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe(1);
    expect(merged[1].id).not.toBe(1);
    expect(new Set(merged.map((s) => s.id)).size).toBe(2);
  });

  it("does not add the same question twice", () => {
    const deck = [q(1, "eka"), q("bank_9", "uusi")];
    const merged = mergeIntoDeck(deck, [q("bank_9", "uusi")]);
    expect(merged).toHaveLength(2);
  });

  it("leaves every id unique", () => {
    const merged = mergeIntoDeck(
      [q(1, "a"), q(2, "b")],
      [q(2, "c"), q(2, "d"), q("x", "e")]
    );
    expect(new Set(merged.map((s) => s.id)).size).toBe(merged.length);
  });
});

describe("duplicate index parity", () => {
  it("retains all original questions per id without indexing new additions", () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(100);
    try {
      const deck = [q(1, "first"), q("1", "second")];
      const additions = [q(1, "second"), q("1", "third"), q(1, "third")];
      expect(mergeIntoDeck(deck, additions)).toEqual([
        ...deck, q(100, "third"), q(101, "third"),
      ]);
    } finally {
      clock.mockRestore();
    }
  });

  it("matches the original scan across seeded mixed-id imports", () => {
    let seed = 3821;
    const rand = (max: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed >>> 16) % max;
    };
    const slides = () => Array.from({ length: rand(25) }, () => {
      const id = rand(16);
      const s = q(rand(2) ? id : String(id), `fixture-${rand(5)}`);
      if (rand(3) === 0) delete s.question;
      return s;
    });
    const clock = vi.spyOn(Date, "now").mockReturnValue(100);
    try {
      for (let trial = 0; trial < 150; trial++) {
        const deck = slides();
        const additions = slides();
        const taken = new Set(deck.map(s => String(s.id)));
        const expected = [...deck];
        for (const slide of additions) {
          let id: SlideData["id"] | undefined = slide.id;
          if (id !== undefined && taken.has(String(id))) {
            if (deck.some(s => String(s.id) === String(id) && s.question === slide.question)) continue;
            id = undefined;
          }
          if (id === undefined) {
            id = 100;
            while (taken.has(String(id))) id++;
          }
          taken.add(String(id));
          expected.push({ ...slide, id });
        }
        expect(JSON.stringify(mergeIntoDeck(deck, additions))).toBe(JSON.stringify(expected));
      }
    } finally {
      clock.mockRestore();
    }
  });
});
