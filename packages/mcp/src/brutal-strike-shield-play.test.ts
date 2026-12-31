import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  choosesHamstringBlow,
  dealsOrdinaryDamage,
  keepsListedOrder,
  usesBrutalStrike,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const BARBARIAN = "barbarian";
const WIZARD = "wizard";

describe.each(SURFACES)("Brutal Strike through Shield on %s", (surface) => {
  it("plays created characters from the offered attack to end_battle", async () => {
    await Table.open(surface, async (table) => {
      const barbarian = await createsCharacter(table, {
        name: BARBARIAN,
        classPath: [
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
          "class_barbarian",
        ],
        abilityScores: { str: 14, dex: 13, con: 15, int: 8, wis: 12, cha: 10 },
        options: [
          "background_soldier",
          "species_human",
          "two_and_one:str:con",
          "subclass_barbarian_berserker",
          "feat_ability_score_improvement",
        ],
        byQuestion: { equipment_purchase: ["weapon_longsword"] },
        holds: "weapon_longsword",
      });
      const wizard = await createsCharacter(table, {
        name: WIZARD,
        classPath: ["class_wizard"],
        abilityScores: { str: 8, dex: 10, con: 14, int: 15, wis: 13, cha: 12 },
        options: ["background_sage", "species_human", "shield", "option_b"],
      });
      const started = await table.played("start_battle", {
        battleId: "battle:brutal-shield",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId: barbarian,
            combatantId: BARBARIAN,
            initiative: 20,
            ammunitionStocks: [],
          },
          {
            kind: "characterSession",
            characterId: wizard,
            combatantId: WIZARD,
            initiative: 10,
            ammunitionStocks: [],
          },
        ],
      });
      let rolls = 0;
      const rollsNormally: Answer = (hole) => {
        if (hole.kind !== "attackRoll") return undefined;
        const { attackBonus, ongoingFeatureActivations } =
          Schema.decodeUnknownSync(
            Schema.Struct({
              attackBonus: Schema.Number,
              ongoingFeatureActivations: Schema.NonEmptyArray(
                Schema.Struct({ procedureRef: Schema.String }),
              ),
            }),
          )(hole);
        rolls += 1;
        return {
          value: {
            total: 15 + attackBonus,
            d20TestRoll: { tag: "single", naturalD20: 15 },
            activatedOngoingFeatureProcedureRef:
              ongoingFeatureActivations[0].procedureRef,
          },
        };
      };
      const offered = await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [attacksFrom(WIZARD, 5), usesBrutalStrike, rollsNormally],
      );
      let brutalDice = 0;
      const damage: Answer = (hole) => {
        if (hole.kind !== "rolledDice") return undefined;
        const { groups } = Schema.decodeUnknownSync(
          Schema.Struct({
            groups: Schema.Array(
              Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
            ),
          }),
        )(hole.damageDice);
        brutalDice += groups
          .filter(({ dieSize }) => dieSize === 10)
          .reduce((sum, { dice }) => sum + dice, 0);
        return {
          value: groups.map(({ dice }) => ({
            results: Array<number>(dice).fill(2),
          })),
        };
      };
      const declinesSavageAttacker: Answer = (hole) =>
        hole.kind === "triggeredUseDecision" &&
        String(hole.label).startsWith("Use Savage Attacker")
          ? { value: "decline" }
          : undefined;
      const finished = await table.react(
        offered,
        "castTriggeredReactionSpell",
        [
          ifAsked(keepsListedOrder),
          choosesHamstringBlow,
          ifAsked(declinesSavageAttacker),
          damage,
          dealsOrdinaryDamage,
        ],
      );
      expect(rolls).toBe(1);
      expect(brutalDice).toBe(1);
      expect(
        Number(hitPointsOf(started, WIZARD)) -
          Number(hitPointsOf(finished, WIZARD)),
      ).toBeGreaterThan(4);
      expect(reactionIsAvailable(finished, WIZARD)).toBe(false);
      await table.act(
        ({ label }) => label === "End Turn",
        [
          ifAsked((hole) =>
            hole.kind === "deathSavingThrow" ? { value: 20 } : undefined,
          ),
        ],
      );
      const ended = await table.call("end_battle", {});
      expect(ended.refused, ended.text).toBe(false);
    });
  }, 300_000);
});
