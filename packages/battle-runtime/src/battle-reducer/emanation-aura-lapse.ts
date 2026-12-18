// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// What happens when an aura's Immunity stops covering a creature whose stored
// condition it was suppressing: the condition affects the creature again, and
// if that makes it Incapacitated its Concentration and grapples end as they
// would for any new Incapacitated condition.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Concentration": "Your
// Concentration also ends if you have the Incapacitated condition or if you
// die."; "Grappled [Condition]": the grapple ends if the grappler "has the
// Incapacitated condition".
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import { combatantConditionsApartFromAuras } from "../active-effect/condition-ledger.ts";
import type {
  BattleCreatureState,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { battleResolutionResultCommitsState } from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { normalizeBattleGrapples } from "./creature-state-leaves.ts";
import { breakBattleConcentration } from "./damage-apply.ts";

/**
 * Whether an aura was keeping the creature's stored Incapacitated from
 * affecting it before, and no longer is: its stored conditions make it
 * Incapacitated, an aura suppressed that in `before`, and nothing suppresses
 * it in `after`.
 */
function auraSuppressionOfIncapacitatedLapsed(
  before: BattleState,
  after: BattleState,
  creature: BattleCreatureState,
): boolean {
  const prior = before.combatants.get(creature.combatantId);
  return (
    prior !== undefined &&
    isIncapacitated(combatantConditionsApartFromAuras(prior)) &&
    !isIncapacitated(combatantConditions(before, prior)) &&
    isIncapacitated(combatantConditions(after, creature))
  );
}

/**
 * The battle after a change that may end an aura's cover, with the
 * Concentration of each creature made Incapacitated by it ended and the
 * grapples its Incapacitated ends released.
 */
export function battleAfterEmanationAuraSuppressionLapses(
  before: BattleState,
  after: BattleState,
): BattleState {
  const lapsed = [...after.combatants.values()].filter((creature) =>
    auraSuppressionOfIncapacitatedLapsed(before, after, creature),
  );
  if (lapsed.length === 0) return after;
  return normalizeBattleGrapples(
    lapsed.reduce(
      (state, { combatantId }) =>
        state.combatants.get(combatantId)?.concentration == null
          ? state
          : breakBattleConcentration(state, combatantId),
      after,
    ),
  );
}

/**
 * A subject's result once the creatures whose stored Incapacitated it uncovers
 * have lost their Concentration and grapples. A subject can end an aura's
 * cover by a new report, or by its Paladin becoming Incapacitated or leaving;
 * only a result that commits its state is checked.
 */
export function resultAfterEmanationAuraSuppressionLapses(
  before: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag === "invalid" || !battleResolutionResultCommitsState(result))
    return result;
  const state = battleAfterEmanationAuraSuppressionLapses(before, result.state);
  return state === result.state
    ? result
    : { ...result, state, snapshot: snapshotBattle(state) };
}
