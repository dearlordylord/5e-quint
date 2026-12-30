// Whole low-level battles through the public tools, from character creation to
// the sheets after End Battle. Each step states the questions the rules ask, in
// order, and where everybody stands afterwards. SRD 5.2.1 lines are of
// .references/srd-5.2.1.
import { describe, it } from "vitest";
import type { CharacterWishes } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  keepsConcentration,
  losesConcentration,
  reportsAsAsked,
  sendsDartsAt,
  succeedsOnSave,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";
import { takesWith } from "./opportunity-attack-choice.test-support.ts";
import {
  WHOLE_BATTLE_TIMEOUT,
  corrects,
  d20,
  decides,
  dice,
  endsBattle,
  isNotOffered,
  isOrdinaryDamage,
  offersAt,
  reopensAt,
  rollsDeathSave,
  sitsDown,
  stands,
  takes,
  walks,
} from "./hunt-play-table.test-support.ts";

const levels = (classId: string, level: number) =>
  [classId, ...Array<string>(level - 1).fill(classId)] as const;

const cleric = (level: number) =>
  ({
    name: "cleric",
    classPath: levels("class_cleric", level),
    abilityScores: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:cha",
      "sacred_flame",
      "guidance",
      "spare_the_dying",
      "bless",
      "healing_word",
      "cure_wounds",
      "spiritual_weapon",
    ],
  }) satisfies CharacterWishes;
const fighter = (level: number) =>
  ({
    name: "fighter",
    classPath: levels("class_fighter", level),
    abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:str:con",
      "weapon_longsword",
    ],
  }) satisfies CharacterWishes;
const barbarian = {
  name: "barbarian",
  classPath: ["class_barbarian"],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: ["background_soldier", "species_human", "two_and_one:str:con"],
} as const satisfies CharacterWishes;
const wizard = (level: number) =>
  ({
    name: "wizard",
    classPath: levels("class_wizard", level),
    abilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
    options: [
      "background_sage",
      "species_human",
      "two_and_one:int:con",
      "shield",
      "magic_missile",
      "ray_of_frost",
      "mage_armor",
    ],
    byQuestion: {
      equipment_purchase: ["weapon_dagger"],
      "wizard_evocation_savant:c:wizard_spellbook_choices": [
        "scorching_ray",
        "shatter",
      ],
    },
  }) satisfies CharacterWishes;
const warlock = {
  name: "warlock",
  classPath: levels("class_warlock", 3),
  abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
  options: [
    "background_acolyte",
    "species_human",
    "two_and_one:cha:wis",
    "hellish_rebuke",
    "eldritch_blast",
    "hex",
  ],
} as const satisfies CharacterWishes;
const rogue = {
  name: "rogue",
  classPath: levels("class_rogue", 5),
  abilityScores: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 },
  options: [
    "background_criminal",
    "species_human",
    "two_and_one:dex:con",
    "weapon_shortsword",
  ],
} as const satisfies CharacterWishes;

const DOWN = ["incapacitated", "prone", "unconscious"];
const SCIMITAR =
  "Take the Attack action with Scimitar (roll damage, roll damage).";
const SHORTBOW =
  "Take the Attack action with Shortbow (roll damage, roll damage).";
const GREATCLUB = "Take the Attack action with Greatclub (roll damage).";
const FLAIL = "Take the Attack action with Flail.";
const savageAttacker = decides("Savage Attacker", "decline");

/** Nobody takes the Reaction, and the act goes on with these answers. */
async function declined(
  table: Table,
  offered: Played,
  who: string,
  ...answers: readonly Answer[]
): Promise<Played> {
  return table.settle(await table.declinesFor(offered, who), answers);
}

const grappleSaveFails: Answer = (hole) =>
  hole.kind === "grappleOutcome"
    ? {
        value: {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: 3 },
        },
      }
    : undefined;
const shoveSaveFails =
  (failedEffect?: { readonly kind: "prone" }): Answer =>
  (hole) =>
    hole.kind === "shoveOutcome"
      ? {
          value: {
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 3 },
            ...(failedEffect === undefined ? {} : { failedEffect }),
          },
        }
      : undefined;
const reaches =
  (kind: "grapple" | "shove", me: string, targetId: string): Answer =>
  (hole) =>
    hole.kind === "targetChoice" && hole.attack === undefined
      ? {
          value: targetId,
          spatialFacts: [
            kind === "grapple"
              ? { kind: "grappleTargetWithinReach", grapplerId: me, targetId }
              : { kind: "shoveTargetWithinReach", shoverId: me, targetId },
          ],
        }
      : undefined;
/** Readies the first weapon attack, or a move, for something that the table will see. */
const readies =
  (kind: "attack" | "movement", trigger: string): Answer =>
  (hole) =>
    hole.kind === "readyDeclaration" && Array.isArray(hole.responseChoices)
      ? {
          value: {
            trigger,
            response: hole.responseChoices.find(
              (choice: { readonly kind: string }) => choice.kind === kind,
            ),
          },
        }
      : undefined;

describe.each(SURFACES)("a whole battle on the %s surface", (surface) => {
  const plays = (game: (table: Table) => Promise<void>) =>
    Table.openSaved(surface, game);

  // playing-the-game.md:1228 (Falling Unconscious), :1232 (Death Saving
  // Throws), :1238 ("reset to zero when you regain any Hit Points"), :1240 ("a 1
  // ... two failures"); rules-glossary.md:1507 ("When this condition ends, you
  // remain Prone").
  it(
    "a Barbarian drops twice, fails death saves, is stabilized and healed",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          { initiative: 18, monster: { id: "ogre", statBlock: "ogre" } },
          { initiative: 15, hero: barbarian },
          { initiative: 10, hero: cleric(1) },
        ]);
        await stands(table, {
          turn: "ogre",
          barbarian: { hp: 14, conditions: [] },
          cleric: { hp: 9, slots: [2] },
        });
        // 2d8 + 4 = 15 on 14 Hit Points; 1 left over is less than 14.
        await takes(
          table,
          GREATCLUB,
          attacksFrom("barbarian", 5),
          d20(14),
          dice([6, 5]),
          isOrdinaryDamage,
        );
        await stands(table, {
          next: "acts",
          barbarian: { hp: 0, conditions: DOWN, speedFeet: 0 },
        });
        await corrects(table, "Use End Turn.", {
          wrong: rollsDeathSave(21),
          why: "less than or equal to 20",
          after: [rollsDeathSave(9)],
        });
        await stands(table, { turn: "barbarian", barbarian: { hp: 0 } });
        await isNotOffered(table, "Attack");
        await table.endTurn();
        await takes(
          table,
          "Use Healing Word.",
          castsAt("barbarian"),
          dice([3, 2]),
        );
        await stands(table, {
          turn: "cleric",
          barbarian: { hp: 8, conditions: ["prone"], speedFeet: 30 },
          cleric: { slots: [1] },
        });
        // A second leveled spell would need a second slot on this turn.
        await isNotOffered(table, "Use Cure Wounds.");
        await takes(
          table,
          "Use Sacred Flame.",
          castsAt("ogre"),
          failsSave("ogre"),
          dice([6]),
        );
        await stands(table, { ogre: { hp: 62 } });
        await table.endTurn();
        // Advantage within 5 feet of a Prone creature.
        await takes(
          table,
          GREATCLUB,
          attacksFrom("barbarian", 5),
          d20(18),
          dice([3, 3]),
          isOrdinaryDamage,
        );
        // Two failures: with the 9 of the first fall counted this would be death.
        await takes(table, "Use End Turn.", rollsDeathSave(1));
        await stands(table, {
          round: 2,
          turn: "barbarian",
          barbarian: { hp: 0, conditions: DOWN },
        });
        await table.endTurn();
        await takes(table, "Use Spare the Dying.", castsAt("barbarian"));
        await table.endTurn();
        // Stable: its turn starts without a Death Saving Throw.
        await table.endTurn();
        await stands(table, { turn: "barbarian", barbarian: { hp: 0 } });
        await table.endTurn();
        await takes(
          table,
          "Use Cure Wounds.",
          castsAt("barbarian"),
          dice([4, 4]),
        );
        await stands(table, {
          round: 3,
          barbarian: { hp: 11, conditions: ["prone"] },
          cleric: { slots: [0] },
        });
        await table.endTurn();
        await table.endTurn();
        await takes(table, "Use Stand.");
        await stands(table, {
          turn: "barbarian",
          barbarian: { conditions: [], spentFeet: 15 },
        });
        await endsBattle(table, {
          barbarian: { hp: 11 },
          cleric: { hp: 9, slots: [0] },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  // spells.md:4909 (Shield), :3129 (Hellish Rebuke), :457 of the glossary
  // (Concentration), equipment of slots in classes.md (Pact Magic).
  it(
    "Shield and Hellish Rebuke answer two hits of one round",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          { initiative: 18, monster: { id: "ogre", statBlock: "ogre" } },
          {
            initiative: 16,
            monster: { id: "bugbear", statBlock: "bugbear_warrior" },
          },
          { initiative: 14, hero: wizard(3) },
          { initiative: 12, hero: warlock },
        ]);
        const hammer =
          "Take the Attack action with Light Hammer as a melee attack (roll damage).";
        await stands(table, {
          wizard: { hp: 20, ac: 12, slots: [4, 2] },
          warlock: { hp: 21, ac: 12, slots: [2] },
        });
        await takes(table, GREATCLUB, attacksFrom("wizard", 5), d20(8));
        await stands(table, { next: "wizard on attackHit" });
        await table.react(
          await reopensAt(table),
          "castTriggeredReactionSpell",
          [],
        );
        // 14 against 12 + 5.
        await stands(table, {
          next: "acts",
          wizard: { hp: 20, ac: 17, reaction: false, slots: [3, 2] },
        });
        await table.endTurn();
        const struck = await takes(
          table,
          hammer,
          attacksFrom("warlock", 5, reportsAsAsked),
          d20(14),
          dice([4, 4, 2]),
        );
        await stands(table, {
          next: "warlock on afterDamage",
          warlock: { hp: 9 },
        });
        // A level 2 slot: 3d10.
        await table.react(struck, "castTriggeredReactionSpell", [
          failsSave("bugbear"),
          dice([5, 6, 1]),
        ]);
        await stands(table, {
          next: "acts",
          bugbear: { hp: 21 },
          warlock: { reaction: false, slots: [1] },
        });
        await table.endTurn();
        // Shield lasts "until the start of your next turn".
        await stands(table, {
          turn: "wizard",
          wizard: { ac: 12, reaction: true },
        });
        await takes(
          table,
          "Use Magic Missile. Level 1 Spell Slot.",
          sendsDartsAt("bugbear"),
          dice([3, 2, 2]),
        );
        await stands(table, {
          bugbear: { hp: 11 },
          wizard: { slots: [2, 2] },
        });
        await table.endTurn();
        await stands(table, { turn: "warlock", warlock: { reaction: true } });
        await table.endTurn();
        // Round 2: everybody declines.
        await takes(table, GREATCLUB, attacksFrom("wizard", 5), d20(9));
        await declined(table, await reopensAt(table), "wizard", dice([1, 1]));
        await stands(table, {
          round: 2,
          next: "acts",
          wizard: { hp: 14, reaction: true, slots: [2, 2] },
        });
        await table.endTurn();
        await declined(
          table,
          await takes(
            table,
            hammer,
            attacksFrom("warlock", 5, reportsAsAsked),
            d20(14),
            dice([1, 1, 1]),
          ),
          "warlock",
        );
        await stands(table, {
          next: "acts",
          warlock: { hp: 4, reaction: true, slots: [1] },
        });
        await endsBattle(table, {
          wizard: { hp: 14, slots: [2, 2] },
          warlock: { hp: 4, slots: [1] },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  // classes.md:7085 (Uncanny Dodge), the Rogue's Cunning Action and Steady Aim;
  // rules-glossary.md:1121 (Opportunity Attacks), "Prone".
  it(
    "a Rogue halves a hit, slips away and is caught",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          { initiative: 18, monster: { id: "bear", statBlock: "brown_bear" } },
          { initiative: 15, hero: rogue },
          { initiative: 13, monster: { id: "wolf", statBlock: "wolf" } },
          { initiative: 10, hero: fighter(1) },
        ]);
        const bearBite = "Take the Attack action with Bite (roll damage).";
        const claw = "Take the Attack action with Claw (roll damage).";
        await stands(table, { rogue: { hp: 38 }, fighter: { hp: 12, ac: 16 } });
        await takes(table, "Use Multiattack.");
        await takes(table, bearBite, attacksFrom("rogue", 5), d20(14));
        await stands(table, { next: "rogue on attackHit" });
        await table.reduces(
          await reopensAt(table),
          "attackDamageReduction",
          "rogue",
          [],
          [dice([5])],
        );
        // 8 halved.
        await stands(table, { rogue: { hp: 34, reaction: false } });
        // The Reaction is gone, so the Claw's hit asks for damage at once.
        await takes(table, claw, attacksFrom("rogue", 5), d20(14), dice([3]));
        await stands(table, { rogue: { hp: 28, conditions: ["prone"] } });
        await table.endTurn();
        await takes(table, "Use Stand.");
        await stands(table, {
          turn: "rogue",
          rogue: { reaction: true, conditions: [], spentFeet: 15 },
        });
        await takes(table, "Cunning Action: Disengage");
        await takes(table, "Move", walks(15));
        await stands(table, { next: "acts", rogue: { spentFeet: 30 } });
        await table.endTurn();
        await takes(
          table,
          bearBite,
          attacksFrom("fighter", 5),
          d20(14),
          dice([4]),
        );
        await stands(table, { fighter: { hp: 6, conditions: ["prone"] } });
        await table.endTurn();
        await takes(table, "Use Stand.");
        await takes(
          table,
          FLAIL,
          attacksFrom("wolf", 5),
          d20(15),
          savageAttacker,
          dice([6]),
        );
        await takes(table, "Use Second Wind.", dice([4]));
        await stands(table, { wolf: { hp: 2 }, fighter: { hp: 11 } });
        await table.endTurn();
        // Round 2: the Bear walks after the Rogue, and everybody declines.
        const left = await takes(
          table,
          "Move",
          walks(20, { leaves: [{ reactorId: "fighter", distanceFeet: 5 }] }),
        );
        await stands(table, { round: 2, next: "fighter on opportunityAttack" });
        await declined(table, left, "fighter");
        await stands(table, {
          next: "acts",
          bear: { spentFeet: 20 },
          fighter: { reaction: true },
        });
        await takes(table, "Use Multiattack.");
        await declined(
          table,
          await takes(table, claw, attacksFrom("rogue", 5), d20(14)),
          "rogue",
          dice([3]),
        );
        await stands(table, { rogue: { hp: 22, conditions: ["prone"] } });
        // The Bite is offered its own Uncanny Dodge.
        await declined(
          table,
          await takes(table, bearBite, attacksFrom("rogue", 5), d20(11)),
          "rogue",
          dice([2]),
        );
        await stands(table, {
          next: "acts",
          rogue: { hp: 17, reaction: true },
        });
        await table.endTurn();
        await takes(table, "Steady Aim");
        await stands(table, { turn: "rogue", rogue: { speedFeet: 0 } });
        await isNotOffered(table, "Use Stand.");
        await endsBattle(table, { rogue: { hp: 17 }, fighter: { hp: 11 } });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  // rules-glossary.md:828 (Grappled: Speed 0), :842 (Ending a Grapple), :1499
  // (Grapple, Shove), "Moving a Grappled Creature".
  it(
    "a Fighter grapples, shoves and drags a Bandit past an Ogre",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          { initiative: 20, hero: fighter(5) },
          { initiative: 15, monster: { id: "ogre", statBlock: "ogre" } },
          {
            initiative: 10,
            monster: {
              id: "bandit",
              statBlock: "bandit",
              ammunition: "bolt",
              size: "medium",
            },
          },
        ]);
        await stands(table, { turn: "fighter", fighter: { hp: 44 } });
        await takes(
          table,
          "Use Unarmed Strike (Grapple).",
          reaches("grapple", "fighter", "bandit"),
          grappleSaveFails,
        );
        await stands(table, {
          bandit: { conditions: ["grappled"], speedFeet: 0 },
        });
        // Extra Attack: the second attack of the action is a Shove.
        await corrects(table, "Use Unarmed Strike (Shove).", {
          before: [reaches("shove", "fighter", "bandit")],
          wrong: shoveSaveFails(),
          why: "needs failedEffect",
          after: [shoveSaveFails({ kind: "prone" })],
        });
        await stands(table, {
          next: "acts",
          bandit: { conditions: ["grappled", "prone"] },
        });
        await isNotOffered(table, "Take the Attack action");
        await takes(
          table,
          "Move",
          walks(10, {
            drags: ["bandit"],
            leaves: [{ reactorId: "ogre", distanceFeet: 5 }],
          }),
        );
        await stands(table, { next: "ogre on opportunityAttack" });
        await reopensAt(table);
        await takesWith(table, surface, "Greatclub", [d20(11), dice([4, 4])]);
        // Each foot of dragging costs 1 extra foot.
        await stands(table, {
          next: "acts",
          fighter: { hp: 32, spentFeet: 20 },
          ogre: { reaction: false },
        });
        await table.endTurn();
        await stands(table, { turn: "ogre", ogre: { reaction: true } });
        await takes(table, "Move", walks(5));
        await takes(
          table,
          GREATCLUB,
          attacksFrom("fighter", 5),
          d20(15),
          dice([1, 1]),
        );
        await table.endTurn();
        await stands(table, { turn: "bandit", fighter: { hp: 26 } });
        await isNotOffered(table, "Use Stand.");
        // Prone gives Disadvantage; the grappler is the target.
        await takes(
          table,
          "Take the Attack action with Scimitar (roll damage).",
          attacksFrom("fighter", 5),
          d20(10),
        );
        await table.endTurn();
        await takes(
          table,
          FLAIL,
          attacksFrom("bandit", 5),
          d20(10),
          savageAttacker,
          dice([2]),
        );
        await stands(table, { round: 2, bandit: { hp: 5 } });
        await takes(table, "Use Release Grapple.");
        await stands(table, {
          bandit: { conditions: ["prone"], speedFeet: 30 },
        });
        await table.endTurn();
        await takes(
          table,
          "Move",
          walks(10, { leaves: [{ reactorId: "fighter", distanceFeet: 5 }] }),
        );
        const passing = await table.played("read_battle_state", {});
        await declined(table, passing, "fighter");
        await stands(table, { next: "acts", fighter: { reaction: true } });
        await table.endTurn();
        await takes(table, "Use Stand.");
        await stands(table, {
          turn: "bandit",
          bandit: { conditions: [], spentFeet: 15 },
        });
        await endsBattle(table, { fighter: { hp: 26 } });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  // rules-glossary.md:1201-1208 (Ready).
  it(
    "a readied attack hits and lets a readied cantrip go",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          { initiative: 20, hero: wizard(2) },
          { initiative: 18, hero: fighter(2) },
          {
            initiative: 10,
            monster: {
              id: "hobgoblin",
              statBlock: "hobgoblin_warrior",
              ammunition: "arrow",
            },
          },
          {
            initiative: 8,
            monster: {
              id: "goblin",
              statBlock: "goblin_warrior",
              ammunition: "arrow",
            },
          },
        ]);
        await takes(table, "Ready Ray of Frost for an attack hit.");
        await stands(table, { wizard: { concentrating: true } });
        await table.endTurn();
        await takes(
          table,
          "Use Ready.",
          readies("attack", "an enemy comes within my reach"),
        );
        await isNotOffered(table, "Take the Attack action");
        await table.endTurn();
        await takes(table, "Move", walks(25));
        await takes(table, "Use Report Ready Trigger.");
        await stands(table, {
          turn: "hobgoblin",
          next: "fighter on reportedReadyTrigger",
        });
        const hit = await table.react(
          offersAt(await reopensAt(table), "hobgoblin"),
          "releaseReadiedAttack",
          [attacksFrom("hobgoblin", 5), d20(14)],
        );
        await stands(table, {
          next: "wizard on attackHit",
          fighter: { reaction: false },
          hobgoblin: { hp: 11 },
        });
        await table.react(hit, "releaseReadiedSpell", [
          castsAt("hobgoblin", undefined, { distanceFeet: 15 }),
          d20(15),
          dice([3]),
          savageAttacker,
          dice([3]),
        ]);
        await stands(table, {
          turn: "hobgoblin",
          next: "acts",
          hobgoblin: { hp: 2, speedFeet: 20, spentFeet: 25 },
          wizard: { reaction: false, concentrating: false, slots: [3] },
        });
        await table.endTurn();
        // The Wizard has no Reaction left for Shield.
        await takes(
          table,
          SHORTBOW,
          attacksFrom("wizard", 40),
          d20(10),
          dice([2]),
        );
        await stands(table, { next: "acts", wizard: { hp: 10 } });
        await table.endTurn();
        // Round 2: a readied Magic Missile and a readied move.
        await takes(
          table,
          "Ready Magic Missile for damage. Level 1 Spell Slot.",
        );
        await stands(table, {
          round: 2,
          wizard: { slots: [2], concentrating: true, reaction: true },
          hobgoblin: { speedFeet: 30 },
        });
        await table.endTurn();
        await takes(table, "Use Ready.", readies("movement", "it shoots"));
        await table.endTurn();
        const shot = await takes(
          table,
          "Take the Attack action with Longbow (roll damage, roll damage).",
          attacksFrom("wizard", 15),
          d20(14),
        );
        await stands(table, { next: "wizard on attackHit" });
        const hurt = await declined(
          table,
          shot,
          "wizard",
          dice([1], [1, 1, 1]),
          keepsConcentration,
        );
        // 1 + 1 Piercing and 3 Poison.
        await stands(table, {
          next: "wizard on afterDamage",
          wizard: { hp: 5, concentrating: true },
        });
        await declined(table, hurt, "wizard");
        await stands(table, {
          next: "acts",
          wizard: { reaction: true, concentrating: true, slots: [2] },
        });
        await declined(
          table,
          await takes(table, "Use Report Ready Trigger."),
          "fighter",
        );
        await table.endTurn();
        await table.endTurn();
        // The held spell is lost "up to the start of your next turn".
        await stands(table, {
          round: 3,
          turn: "wizard",
          wizard: { concentrating: false, slots: [2] },
        });
        await endsBattle(table, {
          wizard: { hp: 5, slots: [2] },
          fighter: { hp: 20 },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  // spells.md (Bless), classes.md (Second Wind, Action Surge),
  // rules-glossary.md:457 (Concentration), :1121 (Opportunity Attacks).
  it(
    "a Cleric and a Fighter beat two Goblins",
    async () => {
      await plays(async (table) => {
        await sitsDown(table, [
          {
            initiative: 18,
            monster: {
              id: "first",
              statBlock: "goblin_warrior",
              ammunition: "arrow",
            },
          },
          { initiative: 15, hero: cleric(3) },
          { initiative: 12, hero: fighter(3) },
          {
            initiative: 10,
            monster: {
              id: "second",
              statBlock: "goblin_warrior",
              ammunition: "arrow",
            },
          },
        ]);
        await stands(table, {
          cleric: { hp: 21, slots: [4, 2] },
          fighter: { hp: 28, ac: 16 },
        });
        await corrects(table, SCIMITAR, {
          wrong: attacksFrom("fighter", 10),
          why: "outside the selected attack's supported target constraint",
          after: [attacksFrom("fighter", 5), d20(12), dice([4])],
        });
        await stands(table, { next: "acts", fighter: { hp: 22 } });
        await takes(
          table,
          "Move",
          walks(10, { leaves: [{ reactorId: "fighter", distanceFeet: 5 }] }),
        );
        await stands(table, {
          next: "fighter on opportunityAttack",
          first: { spentFeet: 0 },
        });
        await declined(table, await reopensAt(table), "fighter");
        await stands(table, {
          next: "acts",
          first: { spentFeet: 10 },
          fighter: { reaction: true },
        });
        await table.endTurn();
        await takes(
          table,
          "Use Bless. Level 1 Spell Slot.",
          castsAtOnly("fighter"),
        );
        await stands(table, {
          cleric: { slots: [3, 2], concentrating: true },
        });
        await table.endTurn();
        await takes(
          table,
          FLAIL,
          attacksFrom("second", 5),
          d20(11),
          savageAttacker,
          dice([4]),
        );
        await stands(table, { second: { hp: 3 } });
        await takes(table, "Use Second Wind.", dice([2]));
        await takes(table, "Use Action Surge.");
        // Savage Attacker was not used, so the second hit offers it again.
        await takes(
          table,
          FLAIL,
          attacksFrom("second", 5),
          d20(12),
          savageAttacker,
          dice([5]),
        );
        await stands(table, { fighter: { hp: 27 }, second: { hp: 0 } });
        await table.endTurn();
        // The dead Goblin has no turn.
        await stands(table, { round: 2, turn: "first" });
        await takes(
          table,
          SHORTBOW,
          attacksFrom("cleric", 15),
          d20(14),
          dice([6]),
          losesConcentration,
        );
        await stands(table, { cleric: { hp: 13, concentrating: false } });
        await table.endTurn();
        await takes(
          table,
          "Use Sacred Flame.",
          castsAt("first"),
          succeedsOnSave("first"),
        );
        await stands(table, { first: { hp: 10 } });
        await table.endTurn();
        await endsBattle(table, {
          cleric: { hp: 13, slots: [3, 2] },
          fighter: { hp: 27 },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );
});
