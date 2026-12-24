// Size of the save and time per answer of an attack that goes on after
// Reactions. Prints a table; asserts nothing about the numbers.
import { classLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  allyId,
  attackerId,
  played,
  targetId,
  type Play,
  type Seed,
} from "./action-after-reaction.test-support.ts";
import {
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  fighterAttackSubject,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testLongswordAttack,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  lastReopened,
  reopenListener,
} from "./spell-cast-reactions.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const WARM_UP = 20;
const RUNS = 60;

const caster = (spells: readonly string[], spellLevel: 1 | 3 = 1): Seed => ({
  spellcasting: wizardSpellcasting({
    className: "wizard",
    cantrips: [],
    preparedSpells: spells.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count: 1 }],
  }),
});
const retaliation: Seed = {
  attack: testLongswordAttack(),
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("barbarian_retaliation"),
      [{ className: "barbarian", level: classLevel(10) }],
    ),
  ],
  characterUnitRefs: [
    supportedBattleUnitRef(unitLibrary.requireUnit("barbarian_retaliation")),
  ],
};
const tough: Seed = { currentHp: 200, maxHp: 200 };

type Scene = {
  readonly name: string;
  readonly attacker?: Seed;
  readonly target: Seed;
  readonly ally?: Seed;
  readonly total: number;
  readonly reactions: Play["reactions"];
};
const SCENES: readonly Scene[] = [
  { name: "Shield declined", target: caster(["shield"]), total: 15, reactions: "declined" },
  { name: "Shield, still a hit", target: caster(["shield"]), total: 15, reactions: "taken" },
  {
    name: "Shield, Counterspell to it",
    target: caster(["shield"]),
    ally: caster(["counterspell"], 3),
    total: 14,
    reactions: "taken",
  },
  {
    name: "Retaliation, Shield to it",
    attacker: caster(["shield"]),
    target: retaliation,
    total: 14,
    reactions: "taken",
  },
];

const replaceMap = (_key: string, value: unknown): unknown =>
  value instanceof Map
    ? [...value]
    : value instanceof Set
      ? [...value]
      : typeof value === "bigint"
        ? String(value)
        : value;
const median = (values: readonly number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

test("measures", { timeout: 600_000 }, () => {
  const lines: string[] = [];
  for (const scene of SCENES) {
    const session = startBattleSessionRight({
      battleId: battleId("measure"),
      combatants: [
        characterSeed({
          ...tough,
          attack: testLongswordAttack(),
          ...scene.attacker,
          initiative: 20,
        }),
        characterSeed({
          ...tough,
          attack: null,
          ...scene.target,
          combatantId: targetId,
          displayName: "Target",
          initiative: 10,
        }),
        ...(scene.ally === undefined
          ? []
          : [
              characterSeed({
                ...tough,
                attack: null,
                ...scene.ally,
                combatantId: allyId,
                displayName: "Ally",
                initiative: 5,
              }),
            ]),
      ],
    });
    const answers: number[][] = [];
    const loads: number[][] = [];
    let sizes: number[] = [];
    for (let run = 0; run < WARM_UP + RUNS; run += 1) {
      let question = 0;
      const answer: number[] = [];
      const load: number[] = [];
      const runSizes: number[] = [];
      lastReopened.at = performance.now();
      reopenListener.current = ({ saved, asked, reopened }) => {
        answer.push(asked - lastReopened.at);
        load.push(reopened - asked);
        if (run === 0) runSizes.push(JSON.stringify(saved, replaceMap).length);
        question += 1;
      };
      played({
        session,
        subject: (state) => fighterAttackSubject(state, "Longsword"),
        answers: { total: scene.total, spellSaver: targetId },
        reactions: scene.reactions,
        declines: undefined,
      } as Play);
      answer.push(performance.now() - lastReopened.at);
      if (run === 0) sizes = runSizes;
      if (run >= WARM_UP) {
        answers.push(answer);
        loads.push(load);
      }
    }
    delete reopenListener.current;
    const column = (table: readonly number[][], index: number) =>
      median(table.map((row) => row[index] ?? 0)).toFixed(2);
    lines.push(
      `${scene.name} | questions ${sizes.length} | save KB ${sizes.map((size) => Math.round(size / 1024)).join(" ")} | answer ms ${(answers[0] ?? []).map((_, index) => column(answers, index)).join(" ")} | whole ms ${median(answers.map((row) => row.reduce((a, b) => a + b, 0))).toFixed(2)} | save+load ms ${(loads[0] ?? []).map((_, index) => column(loads, index)).join(" ")}`,
    );
  }
  console.log(`MEASURE ${attackerId}\n${lines.map((line) => `MEASURE ${line}`).join("\n")}`);
  expect(lines).toHaveLength(SCENES.length);
});
