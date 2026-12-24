// Time per answer and size of the save at the end of a turn with many effects.
// Prints a table; asserts nothing about the numbers.
import { expect, test } from "vitest";
import { boundarySession, answerTurnEnd } from "./turn-end-reactions.test-support.ts";
import {
  castThroughReactions,
  reopenedCast,
  reopenListener,
} from "./spell-cast-reactions.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { combatantId } from "./battle-runtime.test-support.ts";

const WARM_UP = 15;
const RUNS = 40;
const SAVES = 5;
const everybody = [
  spellTargetId,
  spellCasterId,
  combatantId("cloud-caster"),
];

const median = (values: readonly number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const replaceMap = (_key: string, value: unknown): unknown =>
  value instanceof Map || value instanceof Set
    ? [...value]
    : typeof value === "bigint"
      ? String(value)
      : value;

test("measures", { timeout: 800_000 }, () => {
  const lines: string[] = [];
  for (const { name, noRay, reached } of [
    {
      name: "3 creatures in the cloud, nobody can react",
      noRay: true,
      reached: everybody,
    },
    {
      name: "1 creature in the cloud, 1 window declined",
      noRay: false,
      reached: [spellTargetId],
    },
    {
      name: "3 creatures in the cloud, 3 windows declined",
      noRay: false,
      reached: everybody,
    },
  ]) {
    const session = boundarySession(noRay);
    try {
    const play = (reopen: typeof reopenedCast) => {
      const kinds: string[] = [];
      const { outcome, windows } = castThroughReactions({
        session,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "endTurn",
        },
        answer: (hole) => {
          kinds.push(hole.kind);
          return answerTurnEnd(hole, {}, reached);
        },
        decide: (responderId) => {
          kinds.push("decline");
          return { kind: "decline", responderId };
        },
        reopen,
      });
      expect(outcome).toBe("settled");
      expect(windows).toHaveLength(noRay ? 0 : reached.length);
      return kinds;
    };
    const times: number[][] = [];
    let kinds: string[] = [];
    for (let run = 0; run < WARM_UP + RUNS; run += 1) {
      const row: number[] = [];
      let last = performance.now();
      kinds = play((pending) => {
        const now = performance.now();
        row.push(now - last);
        last = performance.now();
        return pending;
      });
      row.push(performance.now() - last);
      if (run >= WARM_UP) times.push(row);
    }
    const loads: number[][] = [];
    let sizes: number[] = [];
    for (let run = 0; run < SAVES; run += 1) {
      const row: number[] = [];
      const size: number[] = [];
      reopenListener.current = ({ saved, asked, reopened }) => {
        row.push(reopened - asked);
        if (run === 0) size.push(JSON.stringify(saved, replaceMap).length);
      };
      play(reopenedCast);
      loads.push(row);
      if (run === 0) sizes = size;
    }
    delete reopenListener.current;
    const columns = (table: readonly number[][]) =>
      (table[0] ?? [])
        .map((_, index) => median(table.map((row) => row[index] ?? 0)).toFixed(1))
        .join(" ");
    lines.push(
      `${name}`,
      `  answers: ask ${kinds.join(" ")}`,
      `  answer ms: ${columns(times)}`,
      `  whole ms: ${median(times.map((row) => row.reduce((a, b) => a + b, 0))).toFixed(1)}`,
      `  save+load ms: ${columns(loads)}`,
      `  save KB: ${sizes.map((size) => Math.round(size / 1024)).join(" ")}`,
    );
    } catch (refusal) {
      // The base can't play every scene to its end.
      lines.push(name, `  refused: ${String(refusal)}`);
    }
  }
  const spent = (globalThis as { journalSpent?: Record<string, number> })
    .journalSpent;
  if (spent !== undefined) lines.push(JSON.stringify(spent));
  console.log(lines.map((line) => `MEASURE ${line}`).join("\n"));
});
