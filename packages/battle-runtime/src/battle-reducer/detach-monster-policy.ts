// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// Who can detach an attached monster, and what it costs the monster itself
// (ASSUMPTIONS A154). RAW: .references/srd-5.2.1/monsters-A-Z.md, Stirge,
// "Proboscis": "The stirge can detach itself by spending 5 feet of its
// movement. The target or a creature within 5 feet of it can detach the stirge
// as an action."
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { AttachmentFacts } from "../active-effect/types.ts";
import type {
  BattleAttachedMonsterReachFactsHole,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";
import {
  attachmentsOf,
  battleAttachments,
  type BattleAttachment,
} from "./attachments.ts";
import { battleWithoutMonsterHold } from "./monster-holds.ts";
import { battleMovementBudgetForActor } from "./movement-speed.ts";
import { skillCheck, type BattleSkillCheck } from "./hole-helpers.ts";
import {
  detachMonsterAbilityCheckHoleKey,
  detachMonsterReachFactsHoleKey,
} from "./selected-effect-hole-key.ts";

/** The attachment that a subject names, if it still holds. */
export function selectedAttachment(
  state: BattleState,
  selected: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
  },
): BattleAttachment | undefined {
  return battleAttachments(state).find(
    ({ hostId, effect }) =>
      hostId === selected.targetId && effect.effectRef === selected.effectRef,
  );
}

/**
 * The movement the monster spends to detach itself, or null without enough of
 * it. A Darkmantle's Speed is 0 only while it is attached, so its movement is
 * what it has once it is off.
 */
export function selfDetachCostFeet(
  state: BattleState,
  attachment: BattleAttachment,
): number | null {
  const cost = Number(attachment.effect.detach.sourceMovementFeet);
  const { speedKinds } = battleMovementBudgetForActor(
    battleWithoutMonsterHold(state, attachment),
    attachment.effect.sourceCombatantId,
  );
  return speedKinds.some(({ remainingFeet }) => Number(remainingFeet) >= cost)
    ? cost
    : null;
}

/** The attachments that the monster has the movement to end. */
export function selfDetachableAttachments(
  state: BattleState,
  monsterId: CombatantId,
): readonly BattleAttachment[] {
  return attachmentsOf(state, monsterId).filter(
    (attachment) => selfDetachCostFeet(state, attachment) !== null,
  );
}

/**
 * The attachments that this creature can take an action to end. Only the
 * Darkmantle's target can detach it; anyone in reach can detach the others,
 * and a monster that wants off uses its movement.
 */
export function attachmentsDetachableByAction(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleAttachment[] {
  return battleAttachments(state).filter((attachment) =>
    canDetachByAction(attachment, actorId),
  );
}

export function canDetachByAction(
  { hostId, effect }: BattleAttachment,
  actorId: CombatantId,
): boolean {
  return (
    actorId === hostId ||
    (effect.detach.actionBy === "target_or_creature_within_5_feet" &&
      actorId !== effect.sourceCombatantId)
  );
}

/** What the action to detach the monster asks for, if anything. */
export type DetachMonsterRequest =
  | { readonly kind: "none" }
  | { readonly kind: "check"; readonly check: BattleSkillCheck }
  | {
      readonly kind: "reachFact";
      readonly hole: BattleAttachedMonsterReachFactsHole;
    };

/**
 * A check, if the monster's text has one, which also carries the table's fact
 * that another creature is within 5 feet. Without a check, only that fact.
 */
export function detachMonsterRequest(
  state: BattleState,
  attachment: BattleAttachment,
  actorId: CombatantId,
): DetachMonsterRequest {
  const { hostId, effect } = attachment;
  const { check } = effect.detach;
  if (check !== undefined) {
    return {
      kind: "check",
      check: detachMonsterSkillCheck(state, attachment, check, actorId),
    };
  }
  if (actorId === hostId) return { kind: "none" };
  const key = detachMonsterReachFactsHoleKey(effect.effectRef);
  return {
    kind: "reachFact",
    hole: {
      kind: "targetSpatialFacts",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: "Is the creature within 5 feet of the attached monster",
      requiresTableSpatialFact: true,
      attachedMonsterReachRequest: {
        kind: "monsterDetacherWithin5Feet",
        actorId,
        targetId: effect.sourceCombatantId,
      },
    },
  };
}

function detachMonsterSkillCheck(
  state: BattleState,
  { hostId, effect }: BattleAttachment,
  { ability, skill, dc }: NonNullable<AttachmentFacts["detach"]["check"]>,
  actorId: CombatantId,
): BattleSkillCheck {
  const key = detachMonsterAbilityCheckHoleKey(effect.effectRef);
  return skillCheck(
    state,
    actorId,
    { ability, skill },
    {
      holeInstanceKey: holeInstanceKey(key),
      holeId: holeId(key),
      label: `Detach monster Strength (Athletics) check (DC ${dc})`,
      dc,
      ...(actorId === hostId
        ? {}
        : {
            helperReachRequest: {
              kind: "monsterDetacherWithin5Feet",
              actorId,
              targetId: effect.sourceCombatantId,
            },
          }),
    },
  );
}

/** Whether the creature is on the monster's target, or in reach by the table. */
export function detacherIsInReach(
  { hostId, effect }: BattleAttachment,
  actorId: CombatantId,
  spatialFacts: readonly BattleTargetSpatialFact[],
): boolean {
  return (
    actorId === hostId ||
    spatialFacts.some(
      (fact) =>
        fact.kind === "monsterDetacherWithin5Feet" &&
        fact.actorId === actorId &&
        fact.targetId === effect.sourceCombatantId,
    )
  );
}
