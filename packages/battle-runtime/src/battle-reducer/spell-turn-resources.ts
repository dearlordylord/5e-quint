import { statBlockSpellcastingPoolAvailable } from "../stat-block-execution-state.ts";
// Spell turn-resource predicates and markers shared by discovery and resolve.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE

import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { canExpendSpellSlotCapacity } from "@dnd/shared-algebras/spell-slot-expenditure-algebra";
import { Match, Result } from "effect";

import type {
  BattleCreatureState,
  BattleState,
  BattleInterruptCheckpointInput,
  BattleInterruptedProcedure,
  BattleExecutableSpellInvocation,
  BattleTurnResources,
  BattleTurnSpellSlotUse,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import { resourceHasUsesRemaining } from "../character-battle-resource-execution.ts";
import { creatureRetainedSpellProcedureExecution } from "../creature-spell-procedure.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { heldItemSpellcastingPool } from "./held-item-spell-charges.ts";
import type {
  BattleStoredSpellProcedureExecution,
  RuntimeSpellProcedureExecution,
} from "../character-execution.ts";

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;

export function spellHasAvailableSpend(
  state: CombatantConditionsBattle,
  actor: BattleCreatureState,
  invocation: RuntimeSpellProcedure,
): boolean {
  const origin = actor.origin;
  return Match.value(invocation.resource).pipe(
    Match.discriminatorsExhaustive("tag")({
      none: () =>
        origin.kind === "character" || invocation.access.tag === "spellEffect",
      statBlockAtWill: () => origin.kind === "statBlock",
      statBlockLimited: ({ resourcePoolRef }) =>
        origin.kind === "statBlock" &&
        statBlockSpellcastingPoolAvailable(origin.execution, resourcePoolRef),
      spellAccessFreeCast: ({ resourcePoolRef }) =>
        origin.kind === "character" &&
        origin.resources.some(
          (candidate) =>
            candidate.resourcePoolRef === resourcePoolRef &&
            resourceHasUsesRemaining(candidate),
        ),
      heldItemCharges: ({ chargeCost }) =>
        heldItemSpellcastingPool(state, actor, chargeCost) !== undefined,
      spellSlot: (slot) =>
        origin.kind === "character" &&
        origin.spellcasting?.spellSlots.some((capacity) =>
          canExpendSpellSlotCapacity(capacity, slot),
        ) === true,
    }),
  );
}

export function spellActTurnResourceAvailable(
  resources: BattleTurnResources,
  actorId: CombatantId,
  invocation: RuntimeSpellProcedure,
  options?: {
    readonly actionCostOverride?: "magicAction" | "bonusAction";
  },
): boolean {
  if (
    spellInvocationIsLevelOnePlus(invocation) &&
    combatantHasQuickenedLevelOnePlusSpellCastThisTurn(resources, actorId)
  ) {
    return false;
  }
  if (
    invocation.resource.tag === "spellSlot" &&
    combatantHasSpellSlotUseThisTurn(resources, actorId)
  ) {
    return false;
  }
  const actionCost = spellInvocationActionCost(invocation, options);
  if (actionCost === "bonusAction") {
    return canSpendBonusAction(resources);
  }
  if (invocation.resource.tag === "none") {
    return canSpendAction(resources, "magic");
  }
  return canSpendAction(resources, "magic");
}

export function spellInvocationSpendsMagicAction(
  invocation: RuntimeSpellProcedure,
  options?: {
    readonly actionCostOverride?: "magicAction" | "bonusAction";
  },
): boolean {
  return spellInvocationActionCost(invocation, options) === "magicAction";
}

function spellInvocationActionCost(
  invocation: RuntimeSpellProcedure,
  options?: {
    readonly actionCostOverride?: "magicAction" | "bonusAction";
  },
): "magicAction" | "bonusAction" {
  return (
    options?.actionCostOverride ??
    ("actionCost" in invocation ? invocation.actionCost : "magicAction")
  );
}

export function spellInvocationIsLevelOnePlus(
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    spellInvocationIsSpellcasting(invocation) &&
    invocation.spellRuleFacts.level >= 1
  );
}

export function spellInvocationIsSpellcasting(
  invocation:
    | RuntimeSpellProcedure
    | BattleStoredSpellProcedureExecution
    | BattleExecutableSpellInvocation
    | SupportedSpellInvocation,
): boolean {
  return "access" in invocation &&
    typeof invocation.access === "object" &&
    invocation.access !== null &&
    "tag" in invocation.access
    ? invocation.access.tag !== "spellEffect"
    : "spellRuleFacts" in invocation;
}

export function markLevelOnePlusSpellCastThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): BattleTurnResources {
  return combatantHasLevelOnePlusSpellCastThisTurn(resources, combatantId)
    ? resources
    : {
        ...resources,
        levelOnePlusSpellCastsThisTurn: [
          ...resources.levelOnePlusSpellCastsThisTurn,
          combatantId,
        ],
      };
}

export function markInvocationLevelOnePlusSpellCastThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
  invocation: RuntimeSpellProcedure,
): BattleTurnResources {
  return spellInvocationIsLevelOnePlus(invocation)
    ? markLevelOnePlusSpellCastThisTurn(resources, combatantId)
    : resources;
}

export function markQuickenedLevelOnePlusSpellCastThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): BattleTurnResources {
  return combatantHasQuickenedLevelOnePlusSpellCastThisTurn(
    resources,
    combatantId,
  )
    ? resources
    : {
        ...resources,
        quickenedLevelOnePlusSpellCastsThisTurn: [
          ...resources.quickenedLevelOnePlusSpellCastsThisTurn,
          combatantId,
        ],
      };
}

export function markSpellSlotExpendedThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): Result.Result<BattleTurnResources, "spell slot already expended this turn"> {
  if (combatantHasCommittedSpellSlotUseThisTurn(resources, combatantId)) {
    return Result.fail("spell slot already expended this turn" as const);
  }
  const pending = resources.spellSlotUsesThisTurn.some(
    (use) => use.kind === "pending" && use.combatantId === combatantId,
  );
  const nextUse: BattleTurnSpellSlotUse = {
    kind: "committed",
    combatantId,
  };
  return Result.succeed(
    markLevelOnePlusSpellCastThisTurn(
      {
        ...resources,
        spellSlotUsesThisTurn: pending
          ? resources.spellSlotUsesThisTurn.map((use) =>
              use.kind === "pending" && use.combatantId === combatantId
                ? nextUse
                : use,
            )
          : [...resources.spellSlotUsesThisTurn, nextUse],
      },
      combatantId,
    ),
  );
}

/** The caster cannot use a second slot during Reactions to this casting. */
export function pendingSpellSlotCaster(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): CombatantId | undefined {
  if (frame.trigger === "spellCast")
    return frame.paymentCommitment.kind === "pendingCasterSpellSlot"
      ? frame.casterId
      : undefined;
  if (frame.trigger === "attackHit")
    return pendingAttackSlot(state, frame.attackerId, frame.continuation);
  if (frame.trigger === "afterDamage")
    return pendingAttackSlot(state, frame.damageSourceId, frame.continuation);
  return undefined;
}

/** A slotted attack spell can open Reactions before it pays for the cast. */
function pendingAttackSlot(
  state: BattleState,
  sourceId: CombatantId,
  continuation: BattleInterruptedProcedure,
): CombatantId | undefined {
  if (
    continuation.kind !== "replay" ||
    continuation.glyphStoredSpellReleaseReplay !== undefined ||
    combatantHasCommittedSpellSlotUseThisTurn(
      state.currentTurnResources,
      sourceId,
    )
  )
    return undefined;
  return isSlottedCastBy(state.combatants.get(sourceId), continuation.subject)
    ? sourceId
    : undefined;
}

/** Look up the original binding even if the caster can no longer start this spell. */
function isSlottedCastBy(
  caster: BattleCreatureState | undefined,
  subject: BattleSubject,
): boolean {
  if (
    caster === undefined ||
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.mode.tag !== "cast" ||
    subject.actorId !== caster.combatantId
  )
    return false;
  const invocation = creatureRetainedSpellProcedureExecution(
    caster,
    subject.procedureRef,
  );
  return (
    invocation !== undefined &&
    "resource" in invocation &&
    invocation.resource.tag === "spellSlot"
  );
}

export function claimPendingSpellSlotUseThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): Result.Result<BattleTurnResources, "spell slot already expended this turn"> {
  return combatantHasSpellSlotUseThisTurn(resources, combatantId)
    ? Result.fail("spell slot already expended this turn" as const)
    : Result.succeed({
        ...resources,
        spellSlotUsesThisTurn: [
          ...resources.spellSlotUsesThisTurn,
          { kind: "pending", combatantId },
        ],
      });
}

export function releasePendingSpellSlotUseThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): BattleTurnResources {
  return {
    ...resources,
    spellSlotUsesThisTurn: resources.spellSlotUsesThisTurn.filter(
      (use) => !(use.kind === "pending" && use.combatantId === combatantId),
    ),
  };
}

export function combatantHasSpellSlotUseThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): boolean {
  return resources.spellSlotUsesThisTurn.some(
    (use) => use.combatantId === combatantId,
  );
}

export function combatantHasCommittedSpellSlotUseThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): boolean {
  return resources.spellSlotUsesThisTurn.some(
    (use) => use.kind === "committed" && use.combatantId === combatantId,
  );
}

export function combatantHasLevelOnePlusSpellCastThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): boolean {
  return resources.levelOnePlusSpellCastsThisTurn.includes(combatantId);
}

export function combatantHasQuickenedLevelOnePlusSpellCastThisTurn(
  resources: BattleTurnResources,
  combatantId: CombatantId,
): boolean {
  return resources.quickenedLevelOnePlusSpellCastsThisTurn.includes(
    combatantId,
  );
}
