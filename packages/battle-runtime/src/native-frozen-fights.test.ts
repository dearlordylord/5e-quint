// The 36 frozen fights of the BEDR rule contract, played on the present Battle
// Runtime. Record:
// docs/design/battle-execution/experiments/counterexamples/frozen-fights/README.md
import { describe, expect, test } from "vitest";
import {
  scenes,
  wrongAnswers,
} from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/fight.ts";
import { furtherScenes } from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/further-rules.ts";
import type { Scene } from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/types.ts";
import {
  ACCEPTED,
  playFrozenFight,
  withOneWrongValue,
  type PlayOptions,
} from "./native-frozen-fights.test-support.ts";

const all: readonly Scene[] = [...scenes, ...furtherScenes];
const ids = all.map(({ id }) => id);
const fight = (id: string): Scene => {
  const scene = all.find((candidate) => candidate.id === id);
  if (scene === undefined) throw new Error(`No scene ${id}.`);
  return scene;
};

const SURPLUS_SAVE =
  "b a1.dice: a question the scene doesn't have: cleric, Concentration save";
const NEVER_ASKED = (step: string) => `b ${step}: the battle never asks this`;
const NO_BANE =
  'a rebuke.save: the dice added to attacker\'s save: expected ["-1d4"], got []';

/** What is wrong today, scene by scene. A repair turns its scene red here. */
const WRONG: Readonly<Record<string, readonly string[]>> = {
  "share-drops-the-caster": [SURPLUS_SAVE],
  "unseen-attacker": [
    'b a1.hit: the options: expected "decline, shield", got "decline, shield, uncannyDodge"',
  ],
  "push-before-damage": [
    SURPLUS_SAVE,
    "a a1.dice: rogue.hp is 38 while the next question is open",
    "a a1.dice: cleric.hp is 33 while the next question is open",
    "a end: rogue.hp: expected 32, got 38",
    "a end: cleric.hp: expected 38, got 33",
  ],
  "dodge-then-push-before-damage": [
    SURPLUS_SAVE,
    "a a1.dice: rogue.hp is 41 while the next question is open",
    "a a1.dice: cleric.hp is 36 while the next question is open",
    "a end: rogue.hp: expected 38, got 41",
    "a end: cleric.hp: expected 38, got 36",
  ],
  "turn-end-hold-first": [
    NEVER_ASKED("tough.turnEnd.order"),
    NEVER_ASKED("tough.turnEnd.flamingSphere"),
    "a end: tough.hp: expected 28, got 23",
  ],
  "turn-end-sphere-first": [NEVER_ASKED("tough.turnEnd.order")],
  "reaction-first-bane": [NO_BANE],
  "attacker-orders-save-first-bane": [NEVER_ASKED("a1.order")],
  "attacker-orders-reaction-first-bane": [NO_BANE, NEVER_ASKED("a1.order")],
  "fireball-blesser-saves-first": [
    'a fireball.concentration.holder: the dice added to holder\'s save: expected [], got ["+1d4"]',
    NEVER_ASKED("fireball.order"),
  ],
  "fireball-holder-saves-first": [NEVER_ASKED("fireball.order")],
  "nick-keeps-the-bonus-action": [
    'b turn.bonusAction: the options: expected "dash, decline, disengage, sleightOfHand, steadyAim, useAnObject", got "dash, decline, disengage, steadyAim"',
  ],
};

/** The differences that make a scene wrong. */
const wrongs = (scene: Scene, options?: PlayOptions) =>
  playFrozenFight(scene, options)
    .differences.filter(({ class: kind }) => kind === "a" || kind === "b")
    .map(({ class: kind, at, what }) => `${kind} ${at}: ${what}`);

test("there are 36 scenes, and 12 of them are wrong today", () => {
  expect(new Set(ids).size).toBe(36);
  expect(ids.filter((id) => id in WRONG)).toHaveLength(12);
  expect(Object.keys(WRONG)).toHaveLength(12);
});

describe("the battle plays the scene as it is frozen", () => {
  for (const scene of all) {
    const play = () => expect(wrongs(scene)).toEqual([]);
    if (scene.id in WRONG) test.fails(scene.id, play);
    else test(scene.id, play);
  }
});

describe("a wrong scene is wrong in the known way and in no other", () => {
  test.each(Object.entries(WRONG))("%s", (id, known) => {
    expect([...wrongs(fight(id))].sort()).toEqual([...known].sort());
  });
});

test.each(ids)("%s: every other difference has a reason", (id) => {
  const unexplained = playFrozenFight(fight(id)).differences.filter(
    (difference) =>
      (difference.class === "c" || difference.class === "d") &&
      !ACCEPTED.some(
        (row) =>
          row.class === difference.class && row.what.test(difference.what),
      ),
  );
  expect(unexplained).toEqual([]);
});

describe.each([
  ["saved and loaded at every question", { restart: true }],
  ["with every list on the sheets reversed", { reversed: true }],
  ["after wrong answers at every question", { wrongAnswers: true }],
] as const)("%s", (_how, options) => {
  test.each(ids)("%s plays the same", (id) => {
    const scene = fight(id);
    expect(playFrozenFight(scene, options)).toEqual(playFrozenFight(scene));
  });
});

// An answer to the first attack is taken as an answer to the same question of
// the second: the two questions have one `holeId`. The third is the offer that
// makes `unseen-attacker` wrong.
const TAKEN = [
  "declined-then-sibling-attack a2.hit",
  "declined-then-sibling-attack a2.share.concentration",
  "unseen-attacker a1.hit",
];
describe("the frozen wrong answers", () => {
  for (const wrong of wrongAnswers) {
    const name = `${wrong.scene} ${wrong.at}`;
    const refusal = () =>
      playFrozenFight(fight(wrong.scene), { wrong }).refused;
    if (TAKEN.includes(name)) {
      test.fails(`${name}: refuses ${wrong.kind}`, () => {
        expect(refusal()).toEqual(expect.any(String));
      });
      test(`${name}: accepts ${wrong.kind} today`, () => {
        expect(refusal()).toBeNull();
      });
    } else
      test(`${name}: refuses ${wrong.kind}`, () => {
        expect(refusal()).toEqual(expect.any(String));
      });
    test(`${name}: trying ${wrong.kind} changes nothing`, () => {
      const scene = fight(wrong.scene);
      const { refused: _reason, ...played } = playFrozenFight(scene, { wrong });
      expect(played).toEqual(playFrozenFight(scene));
    });
  }
});

// A driver that compared nothing would be green too.
describe("control: one changed value turns the scene red", () => {
  test.each(ids)("%s", (id) => {
    const scene = fight(id);
    const known = new Set(wrongs(scene));
    const changed = withOneWrongValue(scene);
    const samples = [
      changed.find(({ what }) => what.startsWith("end ")),
      changed.find(
        ({ what }) =>
          !what.startsWith("end ") &&
          !known.has(NEVER_ASKED(what.split(" ")[0] ?? "")),
      ),
    ].filter((sample) => sample !== undefined);
    expect(samples).not.toEqual([]);
    for (const sample of samples)
      expect(
        wrongs(sample.scene).filter((what) => !known.has(what)),
        sample.what,
      ).not.toEqual([]);
  });
});
