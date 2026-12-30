// Giant Ancestry after a hit, where another rule meets it: the hit of a spell
// that makes a weapon attack, and the hit of a Wild Shape form.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  keepsListedOrder,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { merges } from "./wild-shape-monk.test-support.ts";

const GOLIATH = "goliath";
/** stat_block_ogre: "HP 68", "Speed 40 ft." */
const OGRE_HIT_POINTS = 68;
const OGRE_SPEED = 40;

type Wishes = Parameters<typeof createsCharacter>[1];

/** The Goliath's turn, next to an Ogre. */
async function battleOf(table: Table, wishes: Omit<Wishes, "name">) {
  const characterId = await createsCharacter(table, {
    ...wishes,
    name: GOLIATH,
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:giant-ancestry-limits",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: GOLIATH,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

const usesEverything: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" ? { value: "use" } : undefined;
const choosesRadiant: Answer = (hole) =>
  hole.kind === "damageTypeChoice" ? { value: "radiant" } : undefined;
const usesNamed = (questions: readonly Json[]) =>
  questions
    .filter(({ kind }) => kind === "triggeredUseDecision")
    .map(({ label }) => label);
const ogreOf = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === OGRE,
  );

const SheetSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({
          benefitsLeftToTable: Schema.Array(
            Schema.Struct({
              benefit: Schema.String,
              instruction: Schema.String,
            }),
          ),
        }),
      }),
    }),
  }),
});

describe.each(SURFACES)("a Goliath's hit on the %s surface", (surface) => {
  // spells.md, "True Strike": "make one attack with the weapon used in the
  // spell's casting". Slow (equipment.md) and Hill's Tumble
  // (character-origins.md) both follow a hit that deals damage.
  it("with True Strike takes the uses that follow its damage", async () => {
    await Table.open(surface, async (table) => {
      await battleOf(table, {
        classPath: ["class_fighter"],
        abilityScores: { str: 15, dex: 13, con: 14, int: 12, wis: 10, cha: 8 },
        options: [
          "background_sage",
          "species_goliath",
          "hills_tumble",
          "true_strike",
          "option_c",
          "weapon_javelin",
        ],
        byQuestion: { background_equipment_choice: ["option_b"] },
      });
      const asked: Json[] = [];
      const struck = await table.act(casts("True Strike (Javelin)"), [
        noting(asked),
        choosesRadiant,
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        keepsListedOrder,
        usesEverything,
      ]);
      expect([...new Set(usesNamed(asked))]).toEqual([
        "Use Slow",
        "Hill's Tumble: give the target the Prone condition",
      ]);
      expect(ogreOf(struck)).toMatchObject({
        conditions: ["prone"],
        movement: { speedFeet: OGRE_SPEED - 10 },
      });
      await table.goesOn();
    });
  });

  // classes.md, Wild Shape, "Game Statistics": in a form "you retain your [...]
  // class features; languages; and feats", and no species traits.
  it("in a Wild Shape form offers no Giant Ancestry benefit", async () => {
    await Table.open(surface, async (table) => {
      await battleOf(table, {
        classPath: ["class_druid", "class_druid"],
        abilityScores: { str: 13, dex: 14, con: 12, int: 10, wis: 15, cha: 8 },
        options: [
          "background_soldier",
          "species_goliath",
          "fires_burn",
          "two_and_one:str:con",
        ],
        finalize: {
          druidWildShapeKnownFormStatBlockIds: [
            "stat_block_rat",
            "stat_block_riding_horse",
            "stat_block_spider",
            "stat_block_wolf",
          ],
        },
      });
      await table.act(({ label }) => label === "Wild Shape: Wolf", [merges]);
      const asked: Json[] = [];
      const bitten = await table.act(casts("Attack action with Bite"), [
        noting(asked),
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
      ]);
      expect(usesNamed(asked)).toEqual([]);
      // The Wolf's Bite: 1d6 + 2 Piercing damage.
      expect(hitPointsOf(bitten, OGRE)).toBe(OGRE_HIT_POINTS - 4);
      await table.goesOn();
    });
  });

  // character-origins.md: "When you hit a target with an attack roll". A Battle
  // doesn't offer the benefit on Fire Bolt's hit, so the sheet says who does.
  it("with a spell attack is left to the table, as the sheet says", async () => {
    await Table.open(surface, async (table) => {
      const characterId = await createsCharacter(table, {
        name: GOLIATH,
        classPath: ["class_sorcerer"],
        abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
        options: ["background_soldier", "species_goliath", "fires_burn"],
      });
      const { json } = await table.call("inspect_character_session", {
        characterId,
      });
      const [left] =
        Schema.decodeUnknownSync(SheetSchema)(json).operation.result.detail
          .sheetProjection.benefitsLeftToTable;
      expect(left?.benefit).toBe("Fire's Burn");
      expect(left?.instruction).toContain(
        "The table applies it on a hit with any other spell attack or on an object, and counts those uses with the Battle's",
      );
    });
  });
});
