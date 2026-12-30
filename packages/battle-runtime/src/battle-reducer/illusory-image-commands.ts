// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-illusory-image
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ILLUSORY_IMAGE
//
// What happens to an illusory image after its casting, besides the Study action
// (study-illusion.ts): its caster moves it with a Magic action, and the table
// reports the creatures to which physical interaction reveals it.
// RAW: .references/srd-5.2.1/spells.md, "Major Image" ("If you are within range
// of the illusion, you can take a Magic action to cause the image to move to
// any other spot within range." "Physical interaction with the image reveals it
// to be an illusion, for things can pass through it.").
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";

import type { IllusoryImageActiveEffect } from "../active-effect/types.ts";
import type {
  BattleIllusoryImageMoveFactsHole,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  illusoryImageOfCaster,
  stateWithImageDiscernedBy,
} from "./illusory-image.ts";
import {
  creaturesOnBattlefieldIssue,
  type ReportedCreaturesIssue,
} from "./away-from-battlefield.ts";
import { combatantCanTakeActions } from "./creature-state-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type RuntimeCommandSubject<Command extends string> = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: Command }
>;
type IllusoryImageMoveFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "illusoryImageMove" }
>;

/** What the table answers before a caster moves its image. */
export function illusoryImageMoveFactsHole({
  areaId,
  effectRef,
  rangeFeet,
  sourceCombatantId,
  sourceProcedureRef,
}: IllusoryImageActiveEffect): BattleIllusoryImageMoveFactsHole {
  const key = `battle:illusory-image:${effectRef}:move`;
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Distances from the caster to the image and to its new spot (each up to ${rangeFeet} feet)`,
    requiresTableSpatialFact: true,
    illusoryImageMoveRequest: {
      kind: "illusoryImageMove",
      casterId: sourceCombatantId,
      areaId,
      sourceProcedureRef,
    },
  };
}

/** The caster's Magic action to move its image to another spot within range. */
export function resolveMoveIllusoryImage(
  input: BattleResolutionInputForSubject<
    RuntimeCommandSubject<"moveIllusoryImage">
  >,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const image = illusoryImageOfCaster(
    state,
    subject.actorId,
    subject.effectRef,
  );
  if (image === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The caster's image is no longer in the battle.",
    );
  }
  const currentTurnResources = resourcesAfterMagicAction(
    state,
    subject.actorId,
  );
  if (currentTurnResources === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The caster can't take the Magic action that moves its image.",
    );
  }
  const hole = illusoryImageMoveFactsHole(image);
  const [answer, ...others] = fills;
  if (answer === undefined) return needsHolesResult(state, subject, [hole]);
  if (
    answer.holeId !== hole.holeId ||
    answer.kind !== "targetSpatialFacts" ||
    others.length > 0
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "Moving an image takes only the distances to it and to its new spot.",
    );
  }
  const issue = illusoryImageMoveIssue(hole, answer.spatialFacts, image);
  return issue === null
    ? resolvedResult({ ...state, currentTurnResources })
    : invalidResult(state, "invalidFill", issue);
}

/** What the current turn has left once this creature takes a Magic action, or undefined if it can't. */
function resourcesAfterMagicAction(
  state: BattleState,
  actorId: CombatantId,
): BattleState["currentTurnResources"] | undefined {
  if (!combatantCanTakeActions(state, state.combatants.get(actorId))) {
    return undefined;
  }
  return Result.getOrUndefined(
    spendAction(state.currentTurnResources, "magic"),
  );
}

function illusoryImageMoveIssue(
  { illusoryImageMoveRequest: request }: BattleIllusoryImageMoveFactsHole,
  facts: readonly BattleTargetSpatialFact[],
  { rangeFeet }: IllusoryImageActiveEffect,
): string | null {
  const [move, ...others] = facts.filter(
    (fact): fact is IllusoryImageMoveFact => fact.kind === "illusoryImageMove",
  );
  if (
    move === undefined ||
    move.casterId !== request.casterId ||
    move.areaId !== request.areaId ||
    move.sourceProcedureRef !== request.sourceProcedureRef ||
    others.length > 0
  ) {
    return "State once how far the image is from its caster, and how far its new spot is.";
  }
  if (move.imageDistanceFeet > rangeFeet) {
    return `The caster can move the image only while within ${rangeFeet} feet of it.`;
  }
  return move.newSpotDistanceFeet > rangeFeet
    ? `The image's new spot must be within ${rangeFeet} feet of the caster.`
    : null;
}

/** Why these can't be the creatures that see through the image, or undefined. */
function imageDiscernersIssue(
  state: BattleState,
  { discernedByIds: known, sourceCombatantId }: IllusoryImageActiveEffect,
  discernedByIds: readonly CombatantId[],
): ReportedCreaturesIssue | undefined {
  const unsupported = (message: string): ReportedCreaturesIssue => ({
    reason: "unsupportedActOption",
    message,
  });
  if (new Set(discernedByIds).size !== discernedByIds.length) {
    return unsupported("Report each creature that sees through an image once.");
  }
  if (discernedByIds.includes(sourceCombatantId)) {
    return unsupported("The caster of an image always knows what it is.");
  }
  if (!known.every((id) => discernedByIds.includes(id))) {
    return unsupported(
      "A creature that has discerned an image keeps seeing through it.",
    );
  }
  return creaturesOnBattlefieldIssue(
    state,
    discernedByIds.filter((id) => !known.includes(id)),
    "The creatures that newly see through an image",
  );
}

/** Record the creatures to which physical interaction reveals an image. */
export function resolveIllusoryImageDiscernersReport(
  input: BattleResolutionInputForSubject<
    RuntimeCommandSubject<"reportIllusoryImageDiscerners">
  >,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Reporting the creatures that see through an image accepts no fills.",
    );
  }
  const { effectOwnerId, effectRef, discernedByIds } = input.subject;
  const image = illusoryImageOfCaster(input.state, effectOwnerId, effectRef);
  if (image === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The reported image is no longer in the battle.",
    );
  }
  const issue = imageDiscernersIssue(input.state, image, discernedByIds);
  return issue === undefined
    ? resolvedResult(
        stateWithImageDiscernedBy(input.state, image, discernedByIds),
      )
    : invalidResult(input.state, issue.reason, issue.message);
}
