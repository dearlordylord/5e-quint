// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.PHANTASM
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ILLUSORY_IMAGE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-phantasm
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-illusory-image
//
// A creature's Study action to see through an illusion, with the check that the
// spell names against the caster's spell save DC. For both spells below that is
// Intelligence (Investigation).
//
// RAW anchors:
//   - SRD 5.2.1, spells.md, Phantasmal Force: on a success the spell ends.
//   - SRD 5.2.1, spells.md, Major Image: on a success the creature determines
//     that the image is an illusion, and can see through it.
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";

import type {
  BattleResolutionResult,
  BattleState,
  StudyIllusoryImageBattleResolutionInput,
  StudyPhantasmBattleResolutionInput,
} from "../battle-state-execution.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import {
  type BattleSkillCheck,
  studyIllusoryImageSkillCheck,
  studyPhantasmSkillCheck,
} from "./hole-helpers.ts";
import {
  creatureIsFooledByImage,
  illusoryImageOfCaster,
  stateWithImageDiscernedBy,
} from "./illusory-image.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { perceivedPhantasms } from "./phantasm.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

/** The target's Study action to see through a phantasm, which ends the spell. */
export function resolveStudyPhantasm(
  input: StudyPhantasmBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject } = input;
  const { actorId, effectRef } = subject;
  const phantasm = perceivedPhantasms(
    state,
    state.combatants.get(actorId),
  ).find((candidate) => candidate.effectRef === effectRef);
  if (phantasm === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The creature no longer perceives the phantasm.",
    );
  }
  return resolveStudy(input, {
    check: studyPhantasmSkillCheck(state, actorId, phantasm),
    studied: "phantasm",
    onPass: (next) =>
      breakBattleConcentration(next, phantasm.sourceCombatantId),
  });
}

/** A creature's Study action on an image, after which it can see through it. */
export function resolveStudyIllusoryImage(
  input: StudyIllusoryImageBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject } = input;
  const { actorId, effectOwnerId, effectRef } = subject;
  const image = illusoryImageOfCaster(state, effectOwnerId, effectRef);
  if (image === undefined || !creatureIsFooledByImage(image, actorId)) {
    return invalidResult(
      state,
      "staleSubject",
      "The creature has no such image left to see through.",
    );
  }
  return resolveStudy(input, {
    check: studyIllusoryImageSkillCheck(state, actorId, image),
    studied: "image",
    onPass: (next) =>
      stateWithImageDiscernedBy(next, image, [
        ...image.discernedByIds,
        actorId,
      ]),
  });
}

/** Spends the Study action on the illusion's check. */
function resolveStudy(
  input:
    | StudyPhantasmBattleResolutionInput
    | StudyIllusoryImageBattleResolutionInput,
  study: {
    readonly check: BattleSkillCheck;
    readonly studied: "phantasm" | "image";
    readonly onPass: (state: BattleState) => BattleState;
  },
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { hole, stateAfterCheck } = study.check;
  const check = abilityCheckFill(
    input,
    fills,
    hole.holeId,
    `Study ${study.studied}`,
  );
  if (check.tag === "invalid")
    return invalidResult(state, "invalidFill", check.message);
  if (check.value === undefined)
    return needsHolesResult(state, subject, [hole]);
  const spent = spendAction(state.currentTurnResources, "study");
  if (Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "The Study action is no longer available for the current actor.",
    );
  }
  const studied = { ...stateAfterCheck, currentTurnResources: spent.success };
  return resolvedResult(
    check.value.value.total >= hole.dc ? study.onPass(studied) : studied,
  );
}
