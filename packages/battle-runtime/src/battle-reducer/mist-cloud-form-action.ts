// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-mist-cloud-form magic-item.owned-consumable-effects
//
// How a misty creature ends the form on itself: with a Magic action when a
// casting gave it, and with a Bonus Action when a potion did.
// RAW: .references/srd-5.2.1/spells.md, "Gaseous Form", and
// .references/srd-5.2.1/magic-items.md, "Potion of Gaseous Form" ("until you end
// the effect as a Bonus Action").
import {
  spendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import { mistCloudFormEndedBy } from "../active-effect/mist-cloud-form.ts";
import type { MistCloudFormDismissal } from "../active-effect/types.ts";
import type {
  BattleResolutionResult,
  BattleTurnResources,
  EndMistCloudFormBattleResolutionInput,
  EndMistCloudFormWithBonusActionBattleResolutionInput,
} from "../battle-state-execution.ts";
import { battleWithoutMistCloudForm } from "./mist-cloud-form-end.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

export function resolveEndMistCloudForm(
  input: EndMistCloudFormBattleResolutionInput,
): BattleResolutionResult {
  return resolveOwnMistCloudFormEnd(
    input,
    "magicAction",
    spendAction(input.state.currentTurnResources, "magic"),
  );
}

export function resolveEndMistCloudFormWithBonusAction(
  input: EndMistCloudFormWithBonusActionBattleResolutionInput,
): BattleResolutionResult {
  return resolveOwnMistCloudFormEnd(
    input,
    "bonusAction",
    spendActivationResource(input.state.currentTurnResources, {
      kind: "bonusAction",
    }),
  );
}

function resolveOwnMistCloudFormEnd(
  {
    state,
    subject,
    fills,
  }:
    | EndMistCloudFormBattleResolutionInput
    | EndMistCloudFormWithBonusActionBattleResolutionInput,
  dismissal: MistCloudFormDismissal,
  spent: Result.Result<BattleTurnResources, unknown>,
): BattleResolutionResult {
  if (fills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Ending a misty form accepts no fills.",
    );
  }
  const form = mistCloudFormEndedBy(
    state.combatants.get(subject.actorId),
    dismissal,
  );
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
