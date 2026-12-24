// Size of the save and time per answer of a move through its Reactions. Prints
// a table; asserts nothing about the numbers.
import { expect, test } from "vitest";
import { goblinId } from "./battle-runtime.test-support.ts";
import {
  battle,
  bothClubs,
  enemy,
  mover,
  twoOgres,
  uncannyDodge,
  walked,
} from "./move-after-reaction.test-support.ts";
import {
  lastReopened,
  reopenListener,
} from "./spell-cast-reactions.test-support.ts";

const WARM_UP = 5;
const RUNS = 11;

const SCENES = [
  {
    name: "two Ogres declined",
    battle: () => battle(mover(uncannyDodge), ...twoOgres),
    threats: bothClubs,
    declines: twoOgres.map(({ combatantId }) => combatantId),
  },
  {
    name: "two Ogres, Uncanny Dodge",
    battle: () => battle(mover(uncannyDodge), ...twoOgres),
    threats: bothClubs,
  },
  {
    name: "a Hydra's five heads",
    battle: () => battle(mover(), enemy("hydra")),
    threats: [[goblinId, "Bite"]] as const,
  },
];
const replaceMap = (_key: string, value: unknown): unknown =>
  value instanceof Map || value instanceof Set
    ? [...value]
    : typeof value === "bigint"
      ? String(value)
      : value;
const median = (values: readonly number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

test("measures", { timeout: 600_000 }, () => {
  const lines: string[] = [];
  for (const scene of SCENES) {
    const answers: number[][] = [];
    const loads: number[][] = [];
    const sizes: number[] = [];
    const session = scene.battle();
    for (let run = 0; run < WARM_UP + RUNS; run += 1) {
      const answer: number[] = [];
      const load: number[] = [];
      lastReopened.at = performance.now();
      reopenListener.current = ({ saved, asked, reopened }) => {
        answer.push(asked - lastReopened.at);
        load.push(reopened - asked);
        if (run === 0) sizes.push(JSON.stringify(saved, replaceMap).length);
      };
      walked({ ...scene, session });
      answer.push(performance.now() - lastReopened.at);
      if (run >= WARM_UP) {
        answers.push(answer);
        loads.push(load);
      }
    }
    delete reopenListener.current;
    const columns = (table: readonly number[][]) =>
      (table[0] ?? [])
        .map((_, index) => median(table.map((row) => row[index] ?? 0)))
        .map((value) => value.toFixed(1))
        .join(" ");
    lines.push(
      `${scene.name} | questions ${sizes.length} | save KB ${sizes.map((size) => Math.round(size / 1024)).join(" ")} | answer ms ${columns(answers)} | whole ms ${median(answers.map((row) => row.reduce((a, b) => a + b, 0))).toFixed(1)} | save+load ms ${columns(loads)}`,
    );
  }
  console.log(lines.map((line) => `MEASURE ${line}`).join("\n"));
  expect(lines).toHaveLength(SCENES.length);
});
