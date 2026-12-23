import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

/** The state with Magic Resistance added to a Stat Block creature's traits. */
export function battleStateWithMagicResistanceForTest(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const target = requireCombatant(state, targetId);
  if (target.origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block creature for Magic Resistance.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      origin: {
        ...target.origin,
        mechanics: {
          ...target.origin.mechanics,
          savingThrowRollModes: [
            {
              mode: "advantage",
              predicate: "againstSpellOrOtherMagicalEffect",
            },
          ],
        },
      },
    }),
  };
}
