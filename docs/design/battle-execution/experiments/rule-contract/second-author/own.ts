// Plays every prediction in predictions.ts on the Core and compares what I
// expected of this contract with what happened. Written without reading the Core.
import { readFileSync } from "node:fs";
import * as core from "../prototype/core.ts";
import type {
  Action,
  Answer,
  Creature,
  Instance,
  Save,
} from "../prototype/core.ts";
import { creature, held } from "../prototype/frozen.ts";
import { saved, take, type Input } from "../prototype/table.ts";
import { active, documents } from "./judge.ts";
import { predictions } from "./predictions.ts";

const weapon = (
  attackBonus: number,
  abilityModifier: number,
  sides: number,
  count = 1,
  melee = true,
  type: "slashing" | "piercing" | "bludgeoning" = "slashing",
) => ({ attackBonus, abilityModifier, melee, dice: { count, sides }, type });
const act = (action: Action): Input => ({ action });
const attack = (attacker: string, target: string, weapon: string) =>
  act({ kind: "attack", attacker, target, weapon });
const cast = (caster: string, spell: string, target: string) =>
  act({ kind: "cast", caster, spell, target });
/** Slots of one level only. With two levels the Core also asks which to spend. */
const caster = (level: number, slots = 1) => ({
  spellSaveDc: 15,
  slots: { [level]: slots },
});

type Play = Readonly<{
  creatures: Readonly<Record<string, Partial<Creature>>>;
  rules: readonly Instance[];
  /** An expected question by its end, and the answer to it. Otherwise an input. */
  play: readonly (
    | Input
    | readonly [ends: string, answer: Answer | "first" | "last"]
  )[];
  /** Facts that must hold at the end, `creature.fact`. */
  end: Readonly<Record<string, unknown>>;
  wrong?: string;
  /** Another rule text to put on the table. */
  text?: { id: string };
  /** What the Core did that predictions.ts does not say. Added after the run. */
  surprise?: string;
}>;
const fireballAt = (hp: number): Play["creatures"] => ({
  wizard: { ...caster(3, 2), saves: { con: 0 }, at: [0, 0] },
  rogue: { hp, maxHp: hp, saves: { dex: 2, con: 1 }, at: [40, 0] },
  sorcerer: { ...caster(3), at: [30, 0] },
});
const shielded = {
  fighter: {
    hp: 40,
    maxHp: 40,
    weapons: {
      longsword: weapon(20, 4, 8),
      bow: weapon(20, 0, 8, 1, false, "piercing"),
    },
  },
  wizard: { ...caster(4), hp: 40, maxHp: 40, at: [5, 0] },
} as const;
const bandit = {
  bandit: {
    saves: { wis: 1 },
    weapons: { warhammer: weapon(20, 0, 8, 1, true, "bludgeoning") },
  },
  rogue: {
    hp: 40,
    maxHp: 40,
    at: [5, 0],
    weapons: { dagger: weapon(0, 0, 4) },
  },
  cleric: { ...caster(1), at: [5, 5] },
} as const;

const plays: Readonly<Record<string, Play>> = {
  "fireball-one-concentrating-target": {
    creatures: { ...fireballAt(40), friend: { at: [45, 0] } },
    rules: [
      held("wizard", "fireball"),
      active("bless", "friend", "rogue", true),
    ],
    play: [
      cast("wizard", "fireball", "rogue"),
      ["dex save @rogue", [10]],
      ["damage roll @wizard", [4, 3, 5, 2, 6, 1, 4, 3]],
      ["save @rogue", [12]],
    ],
    end: { "rogue.hp": 12, "effect.bless": false },
  },
  "fireball-saved": {
    creatures: fireballAt(40),
    rules: [held("wizard", "fireball")],
    play: [
      cast("wizard", "fireball", "rogue"),
      ["dex save @rogue", [13]],
      ["damage roll @wizard", [4, 3, 5, 2, 6, 1, 4, 4]],
    ],
    end: { "rogue.hp": 26 },
  },
  "fireball-two-castings": {
    creatures: {
      ...fireballAt(40),
      cleric: { hp: 40, maxHp: 40, at: [45, 0] },
    },
    rules: [held("wizard", "fireball")],
    play: [
      cast("wizard", "fireball", "rogue"),
      ["dex save @rogue", [2]],
      ["damage roll @wizard", [4, 3, 5, 2, 6, 1, 4, 3]],
      act({ kind: "end_turn" }),
      cast("wizard", "fireball", "cleric"),
      ["dex save @cleric", [2]],
      ["damage roll @wizard", [2, 3, 5, 2, 1, 1, 3, 3]],
    ],
    end: { "rogue.hp": 12, "cleric.hp": 20 },
    surprise:
      "The second casting was refused in the same turn. The Core knows that one turn spends one slot, so the wizard waits a turn.",
  },
  "counterspell-does-nothing": {
    creatures: fireballAt(40),
    rules: [held("wizard", "fireball"), held("sorcerer", "counterspell")],
    play: [
      cast("wizard", "fireball", "rogue"),
      ["use it? @sorcerer", true],
      ["con save @wizard", [2]],
      ["dex save @rogue", [2]],
      ["damage roll @wizard", [4, 3, 5, 2, 6, 1, 4, 3]],
    ],
    end: { "rogue.hp": 12, "sorcerer.reaction": false, "sorcerer.slots3": 0 },
  },
  "counterspell-as-immunity": {
    creatures: {
      ...fireballAt(40),
      wizard2: { ...caster(3), at: [0, 5] },
    },
    rules: [
      held("wizard", "fireball"),
      held("wizard2", "fireball"),
      held("sorcerer", "counterspell"),
    ],
    wrong: "counterspell_as_immunity",
    play: [
      cast("wizard", "fireball", "rogue"),
      ["use it? @sorcerer", true],
      ["con save @wizard", [2]],
      ["dex save @rogue", [2]],
      ["damage roll @wizard", [4, 3, 5, 2, 6, 1, 4, 3]],
      cast("wizard2", "fireball", "rogue"),
      ["dex save @rogue", [2]],
      ["damage roll @wizard2", [4, 3, 5, 2, 6, 1, 4, 3]],
    ],
    end: { "rogue.hp": 40, "wizard.slots3": 1 },
  },
  "fire-shield-warm": {
    creatures: shielded,
    rules: [held("wizard", "fire_shield")],
    play: [
      cast("wizard", "fire_shield", "wizard"),
      attack("fighter", "wizard", "longsword"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [5]],
      ["damage roll @wizard", [5, 6]],
    ],
    end: { "wizard.hp": 31, "fighter.hp": 29 },
  },
  "fire-shield-ranged": {
    creatures: shielded,
    rules: [active("fire_shield", "wizard", "wizard")],
    play: [
      attack("fighter", "wizard", "bow"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [6]],
      ["damage roll @wizard", [5, 6]],
    ],
    end: { "wizard.hp": 34, "fighter.hp": 29 },
  },
  "fire-shield-two-offers": {
    creatures: shielded,
    rules: [held("wizard", "fire_shield")],
    wrong: "fire_shield_two_offers",
    play: [
      cast("wizard", "fire_shield", "wizard"),
      ["@wizard", "first"],
      ["use it? @wizard", true],
      ["use it? @wizard", true],
      attack("fighter", "wizard", "longsword"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [5]],
      ["@fighter", "first"],
      ["damage roll @wizard", [1, 1]],
      ["damage roll @wizard", [2, 2]],
    ],
    end: { "wizard.hp": 31, "fighter.hp": 34 },
    surprise: "The Wizard must also order the two offers.",
  },
  "bless-with-bane": {
    creatures: {
      fighter: { saves: { wis: 1 }, weapons: { longsword: weapon(6, 0, 8) } },
      ogre: { kind: "monster", hp: 20, maxHp: 20, ac: 18, at: [5, 0] },
      cleric: { at: [5, 5] },
      warlock: { at: [10, 5] },
      enemy: { ...caster(2), at: [20, 0] },
    },
    rules: [
      active("bless", "fighter", "cleric", true),
      active("bane", "fighter", "warlock", true),
      held("enemy", "hold_person"),
    ],
    play: [
      attack("fighter", "ogre", "longsword"),
      ["attack roll @fighter", [11]],
      ["Bless @fighter", [3]],
      ["Bane @fighter", [2]],
      ["damage roll @fighter", [5]],
      cast("enemy", "hold_person", "fighter"),
      ["wis save @fighter", [13]],
      ["Bless @fighter", [4]],
      ["Bane @fighter", [3]],
    ],
    end: { "ogre.hp": 15, "fighter.conditions": "" },
  },
  "sanctuary-only-ends": {
    creatures: bandit,
    rules: [held("cleric", "sanctuary")],
    play: [
      cast("cleric", "sanctuary", "rogue"),
      attack("bandit", "rogue", "warhammer"),
      ["attack roll @bandit", [10]],
      ["damage roll @bandit", [6]],
      attack("rogue", "bandit", "dagger"),
      ["attack roll @rogue", [2]],
    ],
    end: { "rogue.hp": 34, "effect.sanctuary": false },
  },
  "sanctuary-at-the-hit": {
    creatures: bandit,
    rules: [
      held("cleric", "sanctuary"),
      held("bandit", "mastery_push", "warhammer"),
    ],
    wrong: "sanctuary_at_the_hit",
    play: [
      cast("cleric", "sanctuary", "rogue"),
      attack("bandit", "rogue", "warhammer"),
      ["attack roll @bandit", [10]],
      ["wis save @bandit", [2]],
      ["@bandit", "first"],
      ["damage roll @bandit", [6]],
      ["how far @bandit", "last"],
    ],
    end: { "rogue.hp": 40, "rogue.moved": true },
  },
  "rebuke-kills-before-extra-attack": {
    creatures: {
      fighter: { hp: 11, maxHp: 30, weapons: { longsword: weapon(20, 4, 8) } },
      warlock: { ...caster(1), hp: 40, maxHp: 40, at: [5, 0] },
    },
    rules: [held("warlock", "hellish_rebuke")],
    play: [
      attack("fighter", "warlock", "longsword"),
      ["attack roll @fighter", [10]],
      ["damage roll @fighter", [5]],
      ["use it? @warlock", true],
      ["dex save @fighter", [2]],
      ["damage roll @warlock", [6, 6]],
    ],
    end: { "warlock.hp": 31, "fighter.hp": 0 },
  },
  "feather-fall-as-resistance": {
    creatures: bandit,
    rules: [held("cleric", "feather_fall")],
    wrong: "feather_fall_as_resistance",
    play: [
      cast("cleric", "feather_fall", "rogue"),
      attack("bandit", "rogue", "warhammer"),
      ["attack roll @bandit", [10]],
      ["damage roll @bandit", [6]],
    ],
    end: { "rogue.hp": 37 },
  },
  "savage-as-extra-dice": {
    creatures: {
      fighter: { weapons: { greatsword: weapon(20, 4, 6, 2) } },
      ogre: { kind: "monster", hp: 60, maxHp: 60, at: [5, 0] },
    },
    rules: [held("fighter", "savage_attacker")],
    wrong: "savage_attacker_as_extra_dice",
    play: [
      attack("fighter", "ogre", "greatsword"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [3, 4]],
      ["use it? @fighter", true],
      ["damage roll @fighter", [4, 5]],
      attack("fighter", "ogre", "greatsword"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [3, 4]],
      ["use it? @fighter", false],
    ],
    end: { "ogre.hp": 29 },
  },
};

/**
 * Written after reading the Core, so these are not predictions from outside.
 * Each shows something that the rules text wants and the Core does otherwise.
 */
const counterspellForShield = JSON.parse(
  JSON.stringify(documents.get("counterspell")).replaceAll(
    "fireball",
    "shield",
  ),
) as { id: string };
const probes: Readonly<Record<string, Play>> = {
  "two Clerics bless one Fighter, and both dice count (spells.md:254)": {
    creatures: {
      fighter: { weapons: { longsword: weapon(6, 0, 8) } },
      ogre: { kind: "monster", hp: 20, maxHp: 20, ac: 18, at: [5, 0] },
      cleric: { at: [5, 5] },
      priest: { at: [10, 5] },
    },
    rules: [
      active("bless", "fighter", "cleric", true),
      active("bless", "fighter", "priest", true),
    ],
    play: [
      attack("fighter", "ogre", "longsword"),
      ["attack roll @fighter", [6]],
      ["Bless @fighter", [3]],
      ["Bless @fighter", [3]],
      ["damage roll @fighter", [5]],
    ],
    end: { "ogre.hp": 15 },
  },
  "Fire Shield cast twice burns twice (spells.md:254)": {
    creatures: { ...shielded, wizard: { ...shielded.wizard, ...caster(4, 2) } },
    rules: [held("wizard", "fire_shield")],
    play: [
      cast("wizard", "fire_shield", "wizard"),
      act({ kind: "end_turn" }),
      cast("wizard", "fire_shield", "wizard"),
      attack("fighter", "wizard", "longsword"),
      ["attack roll @fighter", [10]],
      ["@fighter", "first"],
      ["damage roll @fighter", [5]],
      ["@fighter", "first"],
      ["damage roll @wizard", [5, 6]],
      ["damage roll @wizard", [5, 6]],
    ],
    end: { "fighter.hp": 18 },
  },
  "Shield is cast in front of a Counterspell that names it, and nobody is asked":
    {
      creatures: {
        fighter: { ...shielded.fighter, ...caster(3) },
        wizard: { ...shielded.wizard, ...caster(1) },
      },
      rules: [held("wizard", "shield"), held("fighter", "counterspell")],
      text: counterspellForShield,
      play: [
        attack("fighter", "wizard", "longsword"),
        ["attack roll @fighter", [10]],
        ["use it? @wizard", true],
        ["damage roll @fighter", [5]],
      ],
      end: { "fighter.reaction": true, "fighter.slots3": 1 },
    },
};

function run({
  creatures,
  rules,
  play,
  end,
  wrong,
  text,
}: Play): readonly string[] {
  const texts = new Map(documents);
  if (text !== undefined) texts.set(text.id, text);
  if (wrong !== undefined) {
    const file = new URL(`wrong/${wrong}.json`, import.meta.url);
    const text = JSON.parse(readFileSync(file, "utf8")) as { id: string };
    texts.set(text.id, text);
  }
  const ids = Object.keys(creatures);
  const problems: string[] = [];
  let save = saved({
    world: {
      settled: 0,
      round: 1,
      order: ids,
      turn: ids[0]!,
      castWithSlot: [],
      creatures: Object.fromEntries(
        ids.map((one) => [one, creature(creatures[one]!)]),
      ),
      rules: [...rules],
    },
    rules: [...new Set(rules.map(({ rule }) => rule))].map((rule) =>
      texts.get(rule),
    ),
    concentration: "save_first",
    action: {
      kind: "move",
      who: ids[0]!,
      to: creatures[ids[0]!]!.at ?? [0, 0],
    },
    answers: {},
  } as Save);
  const first = saved(save);
  try {
    for (const step of play) {
      const now = core.open(save);
      if (!Array.isArray(step)) {
        if (now.state === "asks") {
          problems.push(`not predicted: ${now.question.id}`);
          break;
        }
        // Whoever acts has the turn. The scenes are about the rules.
        const { action } = step as { action: Action };
        const who = "attacker" in action ? action.attacker : undefined;
        const by = who ?? ("caster" in action ? action.caster : ids[0]!);
        save = saved(take(core, save, { turn: by }));
        save = saved(take(core, save, step as Input));
        continue;
      }
      const [ends, answer] = step as readonly [
        string,
        Answer | "first" | "last",
      ];
      if (now.state !== "asks") {
        problems.push(`not asked: ${ends}`);
        break;
      }
      const { question } = now;
      if (!question.id.endsWith(ends)) {
        problems.push(`asked ${question.id} instead of ${ends}`);
        break;
      }
      const value =
        answer === "last" && question.kind === "choose"
          ? question.among.at(-1)!.id
          : answer === "first" && question.kind === "choose"
            ? (
                question.among.find(
                  ({ label }) => label === "the attack's damage",
                ) ?? question.among[0]!
              ).id
            : answer;
      save = saved(core.submit(save, question.id, value as Answer));
    }
    const now = core.open(save);
    if (now.state === "asks") problems.push(`still asks ${now.question.id}`);
    for (const [key, should] of Object.entries(end)) {
      const [who = "", field = ""] = key.split(".");
      const at = now.world.creatures[who];
      const is =
        who === "effect"
          ? now.world.rules.some(({ rule, at }) => rule === field && at)
          : field === "conditions"
            ? core.look({ ...now, rules: save.rules }, who).conditions.join()
            : field === "moved"
              ? !Object.is(at!.at[0], first.world.creatures[who]!.at[0])
              : field === "slots3"
                ? (at!.slots as Record<string, number>)[3]
                : (at as unknown as Record<string, unknown>)[field];
      if (is !== should)
        problems.push(`${key} is ${String(is)}, not ${String(should)}`);
    }
  } catch (error) {
    problems.push(String(error));
  }
  return problems;
}

for (const { id, srd } of predictions) {
  const problems = run(plays[id]!);
  const against = srd === undefined ? "agrees with" : "contradicts";
  console.log(
    problems.length === 0
      ? `as predicted  ${id} (${against} the SRD)`
      : `NOT PREDICTED ${id}\n    ${problems.join("\n    ")}`,
  );
  const { surprise } = plays[id]!;
  if (surprise !== undefined) console.log(`    but: ${surprise}`);
}
for (const [what, probe] of Object.entries(probes)) {
  const problems = run(probe);
  console.log(
    problems.length === 0
      ? `shown         ${what}`
      : `NOT SHOWN     ${what}\n    ${problems.join("\n    ")}`,
  );
}
