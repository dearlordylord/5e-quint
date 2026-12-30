// Small cases about the drawn rules, expected from the SRD, for faults of Core.
// Run: pnpm exec tsx probes.ts
import * as core from "../prototype/core";
import { battle, held, saved, take } from "../prototype/table";
import { isDeepStrictEqual } from "node:util";
import { published } from "./settings";

const blade = {
  attackBonus: 5,
  abilityModifier: 3,
  melee: true,
  dice: { count: 1, sides: 8 },
  type: "slashing" as const,
};
type Setup = Parameters<typeof battle>[0];
/** Plays the actions, answering every question with the next answer. */
function play(
  setup: Omit<Setup, "published">,
  actions: readonly any[],
  answers: readonly any[],
) {
  let save = battle({ ...setup, published });
  const asked: string[] = [];
  const left = [...answers];
  for (const input of actions) {
    save = saved(
      take(core as never, save, "turn" in input ? input : { action: input }),
    );
    for (;;) {
      const now = core.open(save);
      if (now.state === "settled") break;
      const { question } = now;
      asked.push(`${question.decider}: ${question.about}`);
      const wanted = left.shift();
      const answer =
        question.kind === "choose"
          ? question.among.find(({ label }) => label === wanted)?.id
          : wanted;
      if (answer === undefined) return { asked, world: now.world, save };
      save = core.submit(save, question.id, answer);
    }
  }
  return { asked, world: core.open(save).world, save };
}
const refuses = (run: () => unknown) => {
  try {
    run();
    return "accepted";
  } catch (error) {
    if (error instanceof core.Refused) return "refused";
    throw error;
  }
};

const goblin = {
  kind: "monster" as const,
  hp: 3,
  maxHp: 10,
  ac: 15,
  at: [5, 0] as const,
};
const strike = {
  kind: "attack",
  attacker: "fighter",
  target: "goblin",
  weapon: "axe",
};
const upToTheKill = [
  "fighter: attack roll",
  "fighter: what happens next",
  "fighter: damage roll",
  "fighter: knock out",
];
const cases: readonly (readonly [string, () => unknown, unknown])[] = [
  [
    "A killed Goblin is not toppled (nearest text), so nobody is asked",
    () =>
      play(
        {
          creatures: {
            fighter: { weapons: { axe: blade }, spellSaveDc: 13 },
            goblin,
          },
          rules: [held("fighter", "mastery_topple", "axe")],
        },
        [strike],
        [[15], "the attack's damage", [8], false, true],
      ).asked,
    upToTheKill,
  ],
  [
    "A killed Goblin is not pushed (the prototype's own Push)",
    () =>
      play(
        {
          creatures: { fighter: { weapons: { axe: blade } }, goblin },
          rules: [held("fighter", "mastery_push", "axe")],
        },
        [strike],
        [[15], "the attack's damage", [8], false],
      ).asked,
    upToTheKill,
  ],
  [
    'Alter Self takes the action, so no attack follows it on that turn: "take one action" (playing-the-game.md:903)',
    () => {
      const { save } = play(
        {
          creatures: {
            wizard: { slots: { 2: 1 }, weapons: { claws: blade } },
            goblin,
          },
          rules: [held("wizard", "alter_self")],
        },
        [{ kind: "cast", caster: "wizard", spell: "alter_self" }],
        ["Change Appearance"],
      );
      return refuses(() =>
        core.open(
          take(core as never, save, {
            action: {
              kind: "attack",
              attacker: "wizard",
              target: "goblin",
              weapon: "claws",
            },
          }),
        ),
      );
    },
    "refused",
  ],
  [
    "The Druid concentrates on Entangle's plants even when everybody saves (nearest text)",
    () => {
      const { save, world } = play(
        {
          creatures: { druid: { slots: { 1: 1 }, spellSaveDc: 13 }, goblin },
          rules: [held("druid", "entangle")],
        },
        [{ kind: "cast", caster: "druid", spell: "entangle", at: [10, 0] }],
        [[20]],
      );
      return core.look({ world, rules: save.rules }, "druid").concentratesOn;
    },
    "entangle",
  ],
  [
    'With a slot and the feat\'s casting the player chooses: "You can also cast the spell using any spell slots" (feats.md:39)',
    () =>
      play(
        {
          creatures: {
            fighter: { slots: { 1: 1 }, freeCastings: { bless: 1 } },
          },
          rules: [held("fighter", "bless")],
        },
        [
          {
            kind: "cast",
            caster: "fighter",
            spell: "bless",
            targets: ["fighter"],
          },
        ],
        [],
      ).asked,
    ["fighter: Bless slot"],
  ],
  [
    "Two Clerics' Shield of Faith on one Fighter add 2 once (spells.md:254)",
    () => {
      const cleric = { slots: { 1: 1 } };
      const { save, world } = play(
        {
          creatures: { one: cleric, two: cleric, fighter: { ac: 16 } },
          rules: [
            held("one", "shield_of_faith"),
            held("two", "shield_of_faith"),
          ],
        },
        [
          {
            kind: "cast",
            caster: "one",
            spell: "shield_of_faith",
            targets: ["fighter"],
          },
          { turn: "two" },
          {
            kind: "cast",
            caster: "two",
            spell: "shield_of_faith",
            targets: ["fighter"],
          },
        ],
        [],
      );
      return core.look({ world, rules: save.rules }, "fighter").armorClass;
    },
    18,
  ],
];
let different = 0;
for (const [label, run, expected] of cases) {
  const seen = run();
  const right = isDeepStrictEqual(seen, expected);
  if (!right) different += 1;
  console.log(
    `${right ? "ok  " : "FAIL"} ${label}${right ? "" : `\n       ${JSON.stringify(seen)}, not ${JSON.stringify(expected)}`}`,
  );
}
console.log(`${cases.length} cases, ${different} differ`);
