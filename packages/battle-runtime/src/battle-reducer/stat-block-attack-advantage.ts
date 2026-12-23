// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_ADVANTAGE
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Mimic, "Bite": "+5 (with Advantage
// if the target is Grappled by the mimic)"; Doppelganger, "Slam": "(with
// Advantage during the first round of each combat)". animals.md, Piranha,
// "Bite": "(with Advantage if the target doesn't have all its Hit Points)".
import { Match } from "effect";
import type { StatBlockAttackAdvantageCircumstance } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { targetIsGrappledBy } from "./creature-state-leaves.ts";
import { effectiveHitPointMaximum } from "./hit-point-maximum.ts";

/** Whether the attack roll has the Advantage printed beside its bonus. */
export function statBlockAttackAdvantageApplies(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  /** The creature attacked, or `null` for an object. */
  readonly target: BattleCreatureState | null;
  readonly advantageWhen: StatBlockAttackAdvantageCircumstance;
}): boolean {
  const { state, attackerId, target } = input;
  return Match.value(input.advantageWhen).pipe(
    // Only a creature can have the Grappled condition.
    Match.when(
      "target_is_grappled_by_source",
      () =>
        target !== null &&
        targetIsGrappledBy(state, target.combatantId, attackerId),
    ),
    // Temporary Hit Points aren't Hit Points, so they don't count.
    Match.when(
      "target_is_missing_hit_points",
      () =>
        target !== null &&
        Number(target.hp) < Number(effectiveHitPointMaximum(target)),
    ),
    Match.when(
      "first_round_of_combat",
      () => Number(state.initiative.round) === 1,
    ),
    Match.exhaustive,
  );
}
