// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// The table's statements about where an attack moves its target and how far its
// attacker moved straight before it, judged with the attack's target. This
// module imports no reducer, so the target checks can use it without an import
// cycle.
import {
  boundAttackExecutionSelectionMatchesOption,
  type StatBlockAttackForcedMovementRider,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleForcedMovementDisposition,
  BattleShovePushDisposition,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { thrownWeaponLandingIssue } from "./thrown-weapon-attack.ts";

function factNamesPair(
  fact: { readonly attackerId: CombatantId; readonly targetId: CombatantId },
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return fact.attackerId === attackerId && fact.targetId === targetId;
}

const MOVED_BY_DIRECTION = {
  awayFromAttacker: "pushed",
  towardAttacker: "pulled",
} as const;

function forcedMovementIssue(
  { direction, distance }: StatBlockAttackForcedMovementRider,
  disposition: BattleForcedMovementDisposition,
): string | null {
  if (disposition.distanceFeet > distance.feet) {
    return `The attack moves its target at most ${distance.feet} feet.`;
  }
  if (disposition.kind === "blocked") return null;
  if (disposition.kind !== MOVED_BY_DIRECTION[direction]) {
    return `The attack's target can only be ${MOVED_BY_DIRECTION[direction]}.`;
  }
  return distance.kind === "exactly" &&
    disposition.distanceFeet !== distance.feet
    ? `The attack moves its target exactly ${distance.feet} feet.`
    : null;
}

/**
 * Why the stated push or pull isn't one this attack could make: the attack
 * moves no target, or the fact names another attacker or target, the wrong
 * direction or the wrong distance. Whether the hit then moves a target of its
 * size is the hit's to say (ASSUMPTIONS A115).
 */
function attackForcedMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  for (const fact of facts) {
    if (fact.kind !== "attackForcedMovement") continue;
    const rider =
      attack.kind === "statBlockAttack"
        ? attack.attack.onHit.forcedMovementRider
        : undefined;
    if (rider === undefined) {
      return "Only an attack that pushes or pulls its target takes a forced movement fact.";
    }
    if (!factNamesPair(fact, attackerId, targetId)) {
      return "A forced movement fact must name the attack's attacker and target.";
    }
    const issue = forcedMovementIssue(rider, fact.disposition);
    if (issue !== null) return issue;
  }
  return null;
}

/** "You can push the creature up to 10 feet" (SRD 5.2.1 equipment.md, Push). */
export function weaponMasteryPushDistanceIssue({
  distanceFeet,
}: BattleShovePushDisposition): string | null {
  return Number(distanceFeet) < 0 || Number(distanceFeet) > 10
    ? "Weapon Mastery Push distance must be from 0 to 10 feet."
    : null;
}

type WeaponMasteryPushFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "weaponMasteryPushDisposition" }
>;

function pushFactNamesAttack(
  fact: WeaponMasteryPushFact,
  attack: SupportedAttackActionOption,
): boolean {
  return (
    "procedureRef" in attack &&
    boundAttackExecutionSelectionMatchesOption(fact, attack)
  );
}

/**
 * Why the stated push isn't one this attack's Push mastery property could
 * make. A weapon with another usable property takes the fact, since Tactical
 * Master is asked after the target and can replace that property with Push.
 */
function weaponMasteryPushFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  for (const fact of facts) {
    if (fact.kind !== "weaponMasteryPushDisposition") continue;
    if (attack.kind !== "weapon" || !("masteryProperty" in attack.weapon)) {
      return "Only a weapon attack with a usable mastery property takes a Weapon Mastery Push fact.";
    }
    if (
      !factNamesPair(fact, attackerId, targetId) ||
      !pushFactNamesAttack(fact, attack)
    ) {
      return "A Weapon Mastery Push fact must name the attack, its attacker and its target.";
    }
    const issue = weaponMasteryPushDistanceIssue(fact.disposition);
    if (issue !== null) return issue;
  }
  return null;
}

function straightMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return facts.some(
    (fact) =>
      fact.kind === "attackerMovedStraightTowardTarget" &&
      !factNamesPair(fact, attackerId, targetId),
  )
    ? "A straight movement fact must name the attack's attacker and target."
    : null;
}

/** Why a stated push, pull or straight move can't be this attack's. */
export function attackMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return (
    attackForcedMovementFactIssue(attackerId, targetId, attack, facts) ??
    weaponMasteryPushFactIssue(attackerId, targetId, attack, facts) ??
    straightMovementFactIssue(attackerId, targetId, facts)
  );
}

/** Why the facts of the weapon's landing or of an attack's movement don't fit. */
export function weaponLandingOrMovementFactIssue(
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return (
    thrownWeaponLandingIssue(attackerId, attack, facts) ??
    attackMovementFactIssue(attackerId, targetId, attack, facts)
  );
}
