import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleTargetSpatialFact } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { thrownWeaponLandingIssue } from "./thrown-weapon-attack.ts";

/**
 * Why the stated push or pull isn't one this attack could make: the attack
 * moves no target, or the fact names another attacker or target. Whether the
 * hit then moves a target of its size is the hit's to say (ASSUMPTIONS A115).
 */
function attackForcedMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  const movements = facts.filter(
    (fact) => fact.kind === "attackForcedMovement",
  );
  if (movements.length === 0) return null;
  if (
    attack.kind !== "statBlockAttack" ||
    attack.attack.onHit.forcedMovementRider === undefined
  ) {
    return "Only an attack that pushes or pulls its target takes a forced movement fact.";
  }
  return movements.every(
    (fact) => fact.attackerId === attackerId && fact.targetId === targetId,
  )
    ? null
    : "A forced movement fact must name the attack's attacker and target.";
}

/** Why the facts of the weapon's landing or the target's push don't fit. */
export function weaponLandingOrForcedMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return (
    thrownWeaponLandingIssue(attackerId, attack, facts) ??
    attackForcedMovementFactIssue(attackerId, targetId, attack, facts)
  );
}
