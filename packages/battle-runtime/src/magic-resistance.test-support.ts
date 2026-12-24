import type {
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

type StatBlockMechanics = Extract<
  BattleCreatureState["origin"],
  { readonly kind: "statBlock" }
>["mechanics"];

/** The state with these mechanics given to a Stat Block creature. */
export function battleStateWithStatBlockMechanicsForTest(
  state: BattleState,
  targetId: CombatantId,
  mechanics: Partial<StatBlockMechanics>,
): BattleState {
  const target = requireCombatant(state, targetId);
  if (target.origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block creature.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      origin: {
        ...target.origin,
        mechanics: { ...target.origin.mechanics, ...mechanics },
      },
    }),
  };
}

/** The state with Magic Resistance added to a Stat Block creature's traits. */
export function battleStateWithMagicResistanceForTest(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  return battleStateWithStatBlockMechanicsForTest(state, targetId, {
    savingThrowRollModes: [
      { mode: "advantage", predicate: "againstSpellOrOtherMagicalEffect" },
    ],
  });
}
