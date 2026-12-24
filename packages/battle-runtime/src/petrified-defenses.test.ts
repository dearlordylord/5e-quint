// KERNEL-COVERAGE: parity-witness BATTLE.CONDITION.PETRIFIED_DEFENSES
// RAW: .references/srd-5.2.1/rules-glossary.md, "Petrified": "Resist Damage.
// You have Resistance to all damage. Poison Immunity. You have Immunity to the
// Poisoned condition."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  DAMAGE_TYPES,
  type Condition,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { combatantHasDamageResistance } from "./battle-reducer/damage-helpers.ts";
import {
  conditionApplicationPreventedByConditionImmunity,
  conditionApplicationPreventedByFeatureOrItemImmunity,
} from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./index.ts";
import {
  attackSubject,
  battleWith,
  combatantHasCondition,
  HIT_WITH_ADVANTAGE,
  hpLost,
  rolledAttack,
} from "./stat-block-attack-rider.test-support.ts";

const withConditions = (
  state: BattleState,
  conditions: ReadonlyNonEmptyArray<Condition>,
) =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: fighterId,
    effect: {
      kind: "condition",
      conditions,
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      sourceProcedureRef: attackSubject(state, "Bite").procedureRef,
      sourceCombatantId: goblinId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });

const target = (state: BattleState) => {
  const combatant = state.combatants.get(fighterId);
  if (combatant === undefined) throw new Error("Expected the target.");
  return combatant;
};

const flesh = () => battleWith("homunculus");
const stone = () => withConditions(flesh(), ["petrified"]);

describe("battle runtime: a Petrified creature's defenses", () => {
  test("Resistance to all damage", () => {
    for (const damageType of DAMAGE_TYPES) {
      const resists = (state: BattleState) =>
        combatantHasDamageResistance(state, target(state), damageType);
      expect([damageType, resists(flesh()), resists(stone())]).toEqual([
        damageType,
        false,
        true,
      ]);
    }
  });

  test("a hit deals half its damage", () => {
    const state = stone();
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Bite",
      notation: "static",
      roll: HIT_WITH_ADVANTAGE,
    });
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          savingThrowOutcomeFill(requireHole(result, "savingThrowOutcome"), [
            {
              targetId: fighterId,
              succeeded: false,
              naturalD20: 2,
              failedByFiveOrMore: true,
            },
          ]),
        ],
      }),
    ).state;

    expect(hpLost(state, after)).toBe(0);
    expect(combatantHasCondition(after, "poisoned")).toBe(false);
    expect(combatantHasCondition(after, "unconscious")).toBe(false);
  });

  test.each([
    conditionApplicationPreventedByConditionImmunity,
    conditionApplicationPreventedByFeatureOrItemImmunity,
  ])("Immunity to Poisoned, and to no other condition", (prevents) => {
    const prevented = (state: BattleState, condition: Condition) =>
      prevents(state, target(state), condition);

    expect(prevented(stone(), "poisoned")).toBe(true);
    expect(prevented(stone(), "restrained")).toBe(false);
    expect(prevented(flesh(), "poisoned")).toBe(false);
  });

  test("a Poisoned from before doesn't affect it", () => {
    const poisoned = withConditions(flesh(), ["poisoned", "charmed"]);
    const both = withConditions(poisoned, ["petrified"]);

    expect(combatantHasCondition(poisoned, "poisoned")).toBe(true);
    expect(combatantHasCondition(both, "poisoned")).toBe(false);
    expect(combatantHasCondition(both, "charmed")).toBe(true);
  });
});
