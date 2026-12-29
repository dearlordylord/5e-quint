// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form
//
// The Magic action with which a misty creature ends the spell on itself.
// RAW: .references/srd-5.2.1/spells.md, "Gaseous Form".
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import { mistCloudFormEffect } from "../active-effect/mist-cloud-form.ts";
import type {
  BattleResolutionResult,
  EndMistCloudFormBattleResolutionInput,
} from "../battle-state-execution.ts";
import { battleWithoutMistCloudForm } from "./mist-cloud-form-end.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

export function resolveEndMistCloudForm(
  input: EndMistCloudFormBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  if (fills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Ending a misty form accepts no fills.",
    );
  }
  const actor = state.combatants.get(subject.actorId);
  const form = actor === undefined ? undefined : mistCloudFormEffect(actor);
  const spent = spendAction(state.currentTurnResources, "magic");
  if (form === undefined || Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Ending the misty form is no longer available.",
    );
  }
  return resolvedResult(
    battleWithoutMistCloudForm(
      { ...state, currentTurnResources: spent.success },
      subject.actorId,
      form,
    ),
  );
}
