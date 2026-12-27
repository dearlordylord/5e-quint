// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-ongoing-spell-ending
// .references/srd-5.2.1/spells.md, "Dispel Magic" on "Charm Person" and "Charm
// Monster", played with a Sorcerer that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { conditionsOf } from "./chosen-target-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  withLevelTwoSlot,
} from "./impossible-spell-battle.test-support.ts";
import {
  castsAtOnly,
  dispelsOn,
  dispelsTheOnlySpell,
} from "./spell-target-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const FIGHTER = "fighter";
const SECOND_FIGHTER = "second-fighter";

const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "charm_person",
    "charm_monster",
    "dispel_magic",
  ],
};

/** Charm Person needs Humanoids. */
const fighter = (name: string): CharacterWishes => ({
  name,
  classPath: ["class_fighter"],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: ["background_soldier", "species_human"],
});

/** The Sorcerer goes first, then two Fighters and an Ogre. */
const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      const characters = [SORCERER, fighter(FIGHTER), fighter(SECOND_FIGHTER)];
      const initialCombatants: Json[] = [];
      for (const [index, wishes] of characters.entries())
        initialCombatants.push({
          kind: "characterSession",
          characterId: await createsCharacter(table, wishes),
          combatantId: wishes.name,
          initiative: 20 - index,
          ammunitionStocks: [],
        });
      await table.played("start_battle", {
        battleId: "battle:dispelled-charm",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          ...initialCombatants,
          {
            kind: "statBlock",
            statBlockId: "stat_block_ogre",
            combatantId: OGRE,
            initiative: 5,
            ammunitionStocks: [],
            admissionSource: { kind: "encounterParticipant" },
          },
        ],
      });
      await play(table);
    });

const CharmHoleSchema = Schema.Struct({
  relationshipFactRequest: JsonSchema,
});

/** The charm is cast on these creatures, which nobody on its side is fighting. */
const charms =
  (...targetIds: readonly string[]): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { relationshipFactRequest } =
      Schema.decodeUnknownSync(CharmHoleSchema)(hole);
    return {
      value: { targetIds },
      spatialFacts: targetIds.flatMap((targetId) =>
        Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
          castsAtOnly(targetId)(hole)?.spatialFacts,
        ),
      ),
      relationshipFacts: targetIds.map((targetId) => ({
        ...relationshipFactRequest,
        targetId,
        targetIsHostileToCaster: false,
      })),
    };
  };

const allFailSaves =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            outcomes: targetIds.map((targetId) => ({
              targetId,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 2 },
            })),
          },
        }
      : undefined;

/** The check that a spell above the slot's level asks for. */
const checksAgainst14 =
  (total: number): Answer =>
  (hole) => {
    if (hole.kind !== "spellcastingAbilityCheck") return undefined;
    expect(hole.dc).toBe(14);
    return {
      kind: "abilityCheck",
      value: {
        total,
        d20TestRoll: { tag: "single", naturalD20: total - 4 },
      },
    };
  };

const isCharmed = async (table: Table, id: string): Promise<boolean> =>
  (await conditionsOf(table, id))?.includes("charmed") === true;

async function round(table: Table): Promise<void> {
  for (let ended = 0; ended < 4; ended += 1) await table.endTurn();
}

describe.each(SURFACES)("Dispel Magic on the %s surface", (surface) => {
  // "Any ongoing spell of level 3 or lower on the target ends." (ASSUMPTIONS A212)
  it(
    "ends Charm Person on the Fighter it is cast on and not on the other",
    plays(surface, async (table) => {
      const both = [FIGHTER, SECOND_FIGHTER];
      await table.act(withLevelTwoSlot("Charm Person"), [
        charms(...both),
        allFailSaves(...both),
      ]);
      expect(await isCharmed(table, FIGHTER)).toBe(true);
      expect(await isCharmed(table, SECOND_FIGHTER)).toBe(true);
      await round(table);
      await table.act(castsSpell("Dispel Magic"), [dispelsOn(FIGHTER)]);
      expect(await isCharmed(table, FIGHTER)).toBe(false);
      expect(await isCharmed(table, SECOND_FIGHTER)).toBe(true);
      await table.goesOn();
    }),
  );

  // "For each ongoing spell of level 4 or higher on the target, make an ability
  // check using your spellcasting ability (DC 10 plus that spell's level)."
  it(
    "ends Charm Monster on the Ogre only with a check of 14",
    plays(surface, async (table) => {
      await table.act(castsSpell("Charm Monster"), [
        charms(OGRE),
        allFailSaves(OGRE),
      ]);
      await round(table);
      await table.act(castsSpell("Dispel Magic"), [
        dispelsOn(OGRE),
        checksAgainst14(13),
      ]);
      expect(await isCharmed(table, OGRE)).toBe(true);
      await round(table);
      await table.act(castsSpell("Dispel Magic"), [
        dispelsTheOnlySpell,
        checksAgainst14(14),
      ]);
      expect(await isCharmed(table, OGRE)).toBe(false);
      await table.goesOn();
    }),
  );
});

playsGoOnRecord(import.meta.filename);
