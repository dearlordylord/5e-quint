// A table that gives first aid through the public tools, from character creation
// to the sheet after End Battle.
//
// playing-the-game.md:1245 (Stabilizing a Character): "You can take the Help action
// to try to stabilize a creature with 0 Hit Points, which requires a successful DC
// 10 Wisdom (Medicine) check." :1205 (Knocking Out a Creature): the Unconscious
// condition "ends early if ... someone takes an action to administer first aid to
// it, making a successful DC 10 Wisdom (Medicine) check."
import { describe, expect, it } from "vitest";
import { createdBattle } from "./chosen-target-battle.test-support.ts";
import type { CharacterWishes } from "./character-over-tools.test-support.ts";
import { attacksFrom, hits } from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  WHOLE_BATTLE_TIMEOUT,
  corrects,
  dice,
  endsBattle,
  isNotOffered,
  isOrdinaryDamage,
  rollsDeathSave,
  sitsDown,
  stands,
  takes,
} from "./hunt-play-table.test-support.ts";

const FIGHTER = {
  name: "fighter",
  classPath: ["class_fighter"],
  abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
  options: [
    "background_soldier",
    "species_human",
    "two_and_one:str:con",
    "weapon_longsword",
  ],
} as const satisfies CharacterWishes;
const CLERIC = {
  name: "cleric",
  classPath: ["class_cleric"],
  abilityScores: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 },
  options: ["background_acolyte", "species_human", "healing_word"],
} as const satisfies CharacterWishes;
const OGRE = { id: "ogre", statBlock: "ogre" };
const GREATCLUB = "Take the Attack action with Greatclub (roll damage).";
const DOWN = ["incapacitated", "prone", "unconscious"];

/** The Wisdom (Medicine) check, and that the helper is within 5 feet, or not. */
const medicine =
  (total: number, isNear = true): Answer =>
  (hole: Json) => {
    if (hole.kind !== "abilityCheck") return undefined;
    expect(hole).toMatchObject({ ability: "wis", skill: "medicine", dc: 10 });
    return {
      value: { total },
      ...(isNear ? { spatialFacts: [hole.helperReachRequest] } : {}),
    };
  };
const knocksOut: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "knockOut" } }
    : undefined;

/** The one offered act that gives this creature first aid. */
async function firstAid(table: Table, creature: string): Promise<string> {
  const summaries = (await table.acts())
    .map(({ summary }) => summary)
    .filter((summary) => /stabilize|first aid/i.test(summary));
  expect(summaries).toEqual([expect.stringContaining(creature)]);
  return String(summaries[0]);
}

/** The same, and the table places each Bard within 60 feet of the helper. */
const medicineNearBard =
  (total: number): Answer =>
  (hole) => {
    const answer = medicine(total)(hole);
    const { reactionReductionRangeFactRequests: requests } = hole;
    return answer === undefined || !Array.isArray(requests)
      ? answer
      : {
          ...answer,
          reactionReductionRangeFacts: requests.map(
            ({ reactorId, sourceProcedureRef, rangeFeet }) => ({
              kind: "reactionRollOrDamageReductionTargetWithinRange",
              reactorId,
              targetId: "wizard",
              sourceProcedureRef,
              rangeFeet,
            }),
          ),
        };
  };

// classes.md, Cutting Words: a Bard who sees a creature succeed on an ability check
// can take a Reaction, roll their Bardic Inspiration die and subtract the number.
describe.each(SURFACES)(
  "first aid against Cutting Words on the %s surface",
  (surface) => {
    // The Ogre's Greatclub brings the Cleric from 5 Hit Points to 0 in round 1. In
    // round 2 the Wizard's check is 12 against DC 10: less 3 it fails, and declined it
    // stands. The action is spent either way.
    it.each([
      { words: "taken", dying: true },
      { words: "declined", dying: false },
    ])(
      "with the Reaction $words",
      async ({ words, dying }) => {
        const battle = createdBattle(["wizard", "bard", "cleric"], {
          currentHp: { cleric: 5 },
        });
        await Table.play(surface, battle, async (table) => {
          for (const _hero of ["wizard", "bard", "cleric"])
            await table.endTurn();
          const hit = await takes(
            table,
            GREATCLUB,
            attacksFrom("cleric", 5),
            hits,
          );
          // The Bard could lower the Ogre's roll too, and doesn't.
          await table.passes(hit, [dice([6, 5]), isOrdinaryDamage]);
          await table.endTurn();
          // Refused before the Bard is asked: the check stays open.
          const offered = await corrects(
            table,
            await firstAid(table, "cleric"),
            {
              wrong: medicine(12, false),
              why: "within 5 feet",
              after: [medicineNearBard(12), medicineNearBard(12)],
            },
          );
          expect(offered.operation.result.envelope.frontier.kind).toBe(
            "interruptDecision",
          );
          const after =
            words === "taken"
              ? await table.reduces(
                  offered,
                  "abilityCheckReduction",
                  "bard",
                  [3],
                  [],
                )
              : await table.passes(offered, []);
          expect(hitPointsOf(after, "cleric")).toBe(0);
          expect(reactionIsAvailable(after, "bard")).toBe(words !== "taken");
          await isNotOffered(table, "tabilize");
          await table.endTurn();
          // Only a dying Cleric makes a Death Saving Throw as its turn starts.
          await (dying
            ? takes(table, "Use End Turn.", rollsDeathSave(12))
            : table.endTurn());
          await stands(table, { turn: "cleric", cleric: { hp: 0 } });
        });
      },
      WHOLE_BATTLE_TIMEOUT,
    );
  },
);

describe.each(SURFACES)("first aid on the %s surface", (surface) => {
  it(
    "stabilizes a dying Cleric, who stays Stable on the sheet",
    async () => {
      await Table.openSaved(surface, async (table) => {
        await sitsDown(table, [
          { initiative: 20, monster: OGRE },
          { initiative: 15, hero: CLERIC },
          { initiative: 10, hero: FIGHTER },
        ]);
        await takes(
          table,
          GREATCLUB,
          attacksFrom("cleric", 5),
          hits,
          dice([6, 5]),
          isOrdinaryDamage,
        );
        await takes(table, "Use End Turn.", rollsDeathSave(12));
        await table.endTurn();
        await stands(table, { turn: "fighter", cleric: { hp: 0 } });
        // Too far away: refused, and the check is still open.
        await corrects(table, await firstAid(table, "cleric"), {
          wrong: medicine(15, false),
          why: "within 5 feet",
          after: [medicine(9)],
        });
        await isNotOffered(table, "tabilize");
        await table.endTurn();
        await takes(table, "Use End Turn.", rollsDeathSave(9));
        await table.endTurn();
        const act = await firstAid(table, "cleric");
        await table.reopen();
        await takes(table, act, medicine(10));
        await stands(table, { cleric: { hp: 0, conditions: DOWN } });
        await table.endTurn();
        // No Death Saving Throw: End Turn asks nothing.
        await table.endTurn();
        await stands(table, { round: 3, turn: "cleric", cleric: { hp: 0 } });
        await table.endTurn();
        await isNotOffered(table, "tabilize");
        await endsBattle(table, { cleric: { hp: 0 }, fighter: { hp: 12 } });

        // The next battle knows that the Cleric is Stable.
        await table.played("start_battle", {
          battleId: "battle:next",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: ["fighter", "cleric"].map((name, index) => ({
            kind: "characterSession",
            characterId: `character:draft%3A${name}`,
            combatantId: name,
            initiative: 20 - index,
            ammunitionStocks: [],
          })),
        });
        await isNotOffered(table, "tabilize");
        await table.endTurn();
        await stands(table, {
          turn: "cleric",
          cleric: { hp: 0, conditions: DOWN },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );

  it(
    "wakes a knocked-out Cleric at 1 Hit Point",
    async () => {
      await Table.open(surface, async (table) => {
        await sitsDown(table, [
          { initiative: 20, monster: OGRE },
          { initiative: 15, hero: CLERIC },
          { initiative: 10, hero: FIGHTER },
        ]);
        await takes(
          table,
          GREATCLUB,
          attacksFrom("cleric", 5),
          hits,
          dice([6, 5]),
          knocksOut,
        );
        await table.endTurn();
        await stands(table, {
          turn: "cleric",
          cleric: { hp: 1, conditions: DOWN },
        });
        await table.endTurn();
        await takes(table, await firstAid(table, "cleric"), medicine(10));
        await stands(table, {
          turn: "fighter",
          cleric: { hp: 1, conditions: ["prone"] },
        });
        await isNotOffered(table, "irst aid");
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );
});
