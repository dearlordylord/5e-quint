// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// The three ways an attached monster comes off a living creature: its own
// movement, another creature's action, and a table ruling that something moved
// the two apart (ASSUMPTIONS A154).
import {
  canSpendMovement,
  markMovementSpentForMovementActionBonusActionExclusion,
} from "@dnd/shared-algebras/action-economy-algebra";
import { movementFeet } from "@dnd/shared/types";
import { Match, Result } from "effect";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleAttachedMonsterReachFactsHole,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleState,
  DetachMonsterBattleResolutionInput,
} from "../battle-state-execution.ts";
import type { BattleAttachment } from "./attachments.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { spendTurnAction } from "./battle-discovery.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import {
  canDetachByAction,
  detacherIsInReach,
  detachMonsterRequest,
  selectedAttachment,
  selfDetachCostFeet,
} from "./detach-monster-policy.ts";
import type { BattleSkillCheck } from "./hole-helpers.ts";
import { battleWithoutMonsterHold } from "./monster-holds.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type AttachmentInput<Command extends string> = Omit<
  BattleResolutionInput,
  "subject"
> & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: Command }
  >;
};

/** The monster detaches itself with its movement. */
export function resolveDetachFromCreature(
  input: AttachmentInput<"detachFromCreature">,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) return acceptsNoFills(state);
  const attachment = selectedAttachment(state, subject);
  const monster = state.combatants.get(subject.actorId);
  if (
    monster === undefined ||
    attachment === undefined ||
    attachment.effect.sourceCombatantId !== subject.actorId
  ) {
    return noLongerAttached(state);
  }
  const cost = selfDetachCostFeet(state, attachment);
  if (cost === null || !canSpendMovement(state.currentTurnResources)) {
    return invalidResult(
      state,
      "staleSubject",
      "The monster doesn't have the movement to detach itself.",
    );
  }
  return resolvedResult(
    battleWithoutMonsterHold(
      battleWithCreature(
        {
          ...state,
          currentTurnResources:
            markMovementSpentForMovementActionBonusActionExclusion(
              state.currentTurnResources,
            ),
        },
        {
          ...monster,
          movementSpentFeet: movementFeet(
            Number(monster.movementSpentFeet) + cost,
          ),
        },
      ),
      attachment,
    ),
  );
}

/** The table rules that something moved the monster and its target apart. */
export function resolveEndAttachment(
  input: AttachmentInput<"endAttachment">,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) return acceptsNoFills(state);
  const attachment = selectedAttachment(state, subject);
  return attachment === undefined
    ? noLongerAttached(state)
    : resolvedResult(battleWithoutMonsterHold(state, attachment));
}

/** A creature takes an action to detach the monster from its target. */
export function resolveDetachMonster(
  input: DetachMonsterBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject } = input;
  const attachment = selectedAttachment(state, subject);
  if (
    attachment === undefined ||
    !canDetachByAction(attachment, subject.actorId)
  ) {
    return noLongerAttached(state);
  }
  return Match.value(
    detachMonsterRequest(state, attachment, subject.actorId),
  ).pipe(
    Match.when({ kind: "none" }, () =>
      input.fills.length > 0
        ? acceptsNoFills(state)
        : battleAfterDetachAction(state, attachment, true),
    ),
    Match.when({ kind: "check" }, ({ check }) =>
      resolveDetachCheck(input, attachment, check),
    ),
    Match.when({ kind: "reachFact" }, ({ hole }) =>
      resolveDetachInReach(input, attachment, hole),
    ),
    Match.exhaustive,
  );
}

function resolveDetachCheck(
  input: DetachMonsterBattleResolutionInput,
  attachment: BattleAttachment,
  { hole, stateAfterCheck }: BattleSkillCheck,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const check = abilityCheckFill(input, fills, hole.holeId, "Detach monster");
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.value === undefined) {
    return needsHolesResult(state, subject, [hole]);
  }
  const { value, spatialFacts = [] } = check.value;
  return detacherIsInReach(attachment, subject.actorId, spatialFacts)
    ? battleAfterDetachAction(
        stateAfterCheck,
        attachment,
        value.total >= hole.dc,
      )
    : detacherOutOfReach(state);
}

function resolveDetachInReach(
  { state, subject, fills }: DetachMonsterBattleResolutionInput,
  attachment: BattleAttachment,
  hole: BattleAttachedMonsterReachFactsHole,
): BattleResolutionResult {
  const [fill, ...extraFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (
    extraFills.length > 0 ||
    fill.kind !== "targetSpatialFacts" ||
    fill.holeId !== hole.holeId
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Detaching this monster takes only the table's fact that the creature is within 5 feet of it.",
    );
  }
  return detacherIsInReach(attachment, subject.actorId, fill.spatialFacts)
    ? battleAfterDetachAction(state, attachment, true)
    : detacherOutOfReach(state);
}

function battleAfterDetachAction(
  state: BattleState,
  attachment: BattleAttachment,
  detached: boolean,
): BattleResolutionResult {
  const spent = spendTurnAction(state.currentTurnResources);
  if (Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Detaching a monster is no longer available for the current actor.",
    );
  }
  const afterAction = { ...state, currentTurnResources: spent.success };
  return resolvedResult(
    detached ? battleWithoutMonsterHold(afterAction, attachment) : afterAction,
  );
}

function detacherOutOfReach(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "Another creature that detaches a monster must be within 5 feet of it by table-supplied fact.",
  );
}

function noLongerAttached(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "staleSubject",
    "The monster is no longer attached to the creature.",
  );
}

function acceptsNoFills(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "Detaching the monster this way accepts no fills.",
  );
}
