// Mirror Image at a weapon attack's hit, for every attack that rolls to hit a
// creature with a weapon or an Unarmed Strike: the attack itself, a Reaction
// attack, and the attacks that Cleave and Horde Breaker add.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION

import { Match } from "effect";
import type {
  BattleAttackRollResult,
  BattleHoleId,
  BattleResolutionResult,
  BattleRolledDiceFill,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  attackRollIsCriticalHit,
  type criticalThresholdForAttack,
} from "./attack-resolution.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  type AttackFillSet,
} from "./battle-runtime-protocol.ts";
import { duplicateHitInterceptionCheck } from "./duplicate-hit-interception.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { combatantSenses } from "./observer-senses.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult } from "./result-helpers.ts";
import { triggeredUseFillsOutsidePoint } from "./triggered-use-stage.ts";

type WeaponAttackDuplicateHit =
  /** The attack goes on against its target: it missed, or no duplicate took the hit. */
  | { readonly tag: "attackContinues" }
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  /** A duplicate took the hit: the uses at the hit are done and the attack is over. */
  | { readonly tag: "hitDuplicate"; readonly state: BattleState };

type WeaponAttackDuplicateHitInput = {
  readonly resolution: {
    readonly state: BattleState;
    readonly subject: BattleSubject;
    readonly handledInterruptTrigger?: BattleInterruptTrigger | undefined;
    readonly battleObserverSenses?: BattleObserverSenses | undefined;
  };
  readonly attackRolledState: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attackRollHoleId: BattleHoleId;
  readonly hit: boolean;
  readonly roll: BattleAttackRollResult;
  readonly criticalThreshold: ReturnType<typeof criticalThresholdForAttack>;
  readonly duplicateRoll: BattleRolledDiceFill | undefined;
  readonly triggeredUseFills: TriggeredUseFills;
  /** Whether the attack received fills that only a hit on its target asks for. */
  readonly targetHitFillsArePresent: boolean;
};

/**
 * Whether a duplicate takes a weapon attack's hit. The roll comes before the
 * Reactions to the hit, so it is settled once an attack resumes from their
 * window, which opens only if no duplicate took the hit: it isn't rolled or
 * judged again, though the battle gives the roll to the attack again with each
 * later answer.
 */
export function weaponAttackDuplicateHit(
  input: WeaponAttackDuplicateHitInput,
): WeaponAttackDuplicateHit {
  const { resolution, attackRolledState, attackerId } = input;
  if (resolution.handledInterruptTrigger === "attackHit") {
    return { tag: "attackContinues" };
  }
  if (!input.hit) {
    return input.duplicateRoll === undefined
      ? { tag: "attackContinues" }
      : invalidDuplicateHitFill(
          resolution.state,
          "Duplicate-interception roll is only valid at an attack-roll hit.",
        );
  }
  const attacker = attackRolledState.combatants.get(attackerId);
  const target = attackRolledState.combatants.get(input.targetId);
  /* v8 ignore start -- @preserve -- Internal invariant: recording an attack roll removes neither of its participants from the battle. */
  if (attacker === undefined || target === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        resolution.state,
        "missingCombatant",
        "Attack participants are no longer in this battle.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  const check = duplicateHitInterceptionCheck({
    state: attackRolledState,
    attacker,
    target,
    attackerSenses: combatantSenses(
      attackRolledState,
      attackerId,
      resolution.battleObserverSenses,
    ),
    triggeringAttackRollHoleId: input.attackRollHoleId,
    fill: input.duplicateRoll,
  });
  return Match.value(check).pipe(
    Match.withReturnType<WeaponAttackDuplicateHit>(),
    Match.whenOr({ tag: "notAvailable" }, { tag: "hitCaster" }, () => ({
      tag: "attackContinues",
    })),
    Match.when({ tag: "needsHoles" }, ({ hole }) => ({
      tag: "result",
      result: needsHolesResult(attackRolledState, resolution.subject, [hole]),
    })),
    Match.when({ tag: "invalid" }, ({ message }) =>
      invalidDuplicateHitFill(resolution.state, message),
    ),
    Match.when({ tag: "hitDuplicate" }, ({ state }) =>
      duplicateTakesHit(input, state),
    ),
    Match.exhaustive,
  );
}

/** The attack's hit struck a duplicate: the uses at the hit, then the attack is over. */
function duplicateTakesHit(
  input: WeaponAttackDuplicateHitInput,
  duplicateDestroyedState: BattleState,
): WeaponAttackDuplicateHit {
  const { resolution } = input;
  if (input.targetHitFillsArePresent) {
    return invalidDuplicateHitFill(
      resolution.state,
      "Attack damage and after-hit fills are not valid when duplicate-hit interception redirects the hit to a duplicate.",
    );
  }
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: duplicateDestroyedState,
    beforeDuplicateDestroyed: input.attackRolledState,
    subject: resolution.subject,
    invalidFillState: resolution.state,
    actorId: input.attackerId,
    attackRollHoleId: input.attackRollHoleId,
    hit: true,
    // The duplicate has none of the target's conditions.
    criticalHit: attackRollIsCriticalHit(input.roll, input.criticalThreshold),
    fills: input.triggeredUseFills,
    // The hit struck a duplicate, not a creature.
    meleeHit: null,
  });
  return hitUses.tag === "result"
    ? hitUses
    : { tag: "hitDuplicate", state: hitUses.state };
}

function invalidDuplicateHitFill(
  state: BattleState,
  message: string,
): WeaponAttackDuplicateHit {
  return {
    tag: "result",
    result: invalidResult(state, "invalidFill", message),
  };
}

/**
 * Whether an attack with no follow-up attack received fills that only a hit
 * on its target asks for.
 */
export function attackTargetHitFillsArePresent(
  fillSet: Extract<AttackFillSet, { readonly tag: "ok" }>,
): boolean {
  return [
    triggeredUseFillsOutsidePoint(fillSet.triggeredUseFills, {
      attackRollHoleId: ATTACK_ROLL_HOLE_ID,
      outcome: "attackHit",
    }),
    fillSet.frenzyDamageTypeChoice !== undefined,
    fillSet.cunningStrikeOption !== undefined,
    fillSet.damageRoll !== undefined,
    fillSet.damageDispositionFilled,
    fillSet.damageRelationshipDecisions.unexpectedFillForAbsentEvent(
      ATTACK_ROLL_HOLE_ID,
    ) !== null,
    fillSet.spellDamageReductionRoll !== undefined,
    fillSet.sourceDamageRollPenaltyRolls.length > 0,
    [
      fillSet.attackDamageReductionRedirectDamageType,
      fillSet.attackDamageReductionRedirectDecision,
      fillSet.attackDamageReductionRedirectTarget,
      fillSet.attackDamageReductionRedirectSave,
      fillSet.attackDamageReductionRedirectDamage,
    ].some((fill) => fill !== undefined),
    fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.length > 0,
    fillSet.concentrationSavingThrows.length > 0,
  ].some(Boolean);
}
