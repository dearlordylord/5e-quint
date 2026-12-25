import type {
  AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import { resolveSelectedAttackProcedure } from "./attack-main.ts";
import { extraAttackOption } from "./extra-attack-option.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  flurryOfBlowsStrikesForActor,
  spendMonkFocusFlurryOfBlowsActionResource,
  stateHasMonkFocusFlurryOfBlowsActionResource,
} from "./monk-focus.ts";

export function resolveMonkFocusFlurryOfBlowsStrike(
  input: AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
): BattleResolutionResult {
  if (
    !stateHasMonkFocusFlurryOfBlowsActionResource(
      input.state,
      input.subject.actorId,
      input.subject.focusProcedureRef,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Flurry of Blows Unarmed Strike is no longer available.",
    );
  }
  const unarmedStrike = extraAttackOption(input.state, input.subject);
  if (unarmedStrike === undefined) return unavailableFlurryStrike(input);
  return resolveSelectedAttackProcedure(
    input,
    unarmedStrike,
    (state, actorId, attack) =>
      spendMonkFocusFlurryOfBlowsActionResource(
        state,
        actorId,
        attack,
        input.subject.focusProcedureRef,
      ),
  );
}

/** Why Flurry of Blows doesn't offer the strike that the subject names. */
function unavailableFlurryStrike({
  state,
  subject,
}: AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput): BattleResolutionResult {
  const strikes = flurryOfBlowsStrikesForActor(state, subject.actorId);
  if (strikes.length === 0) {
    return invalidResult(
      state,
      "staleSubject",
      "Flurry of Blows requires an available Unarmed Strike target.",
    );
  }
  const damageTypes = strikes.map(
    ({ selection }) => selection.attackDamageType,
  );
  if (damageTypes.includes(subject.attackDamageType)) {
    return invalidResult(
      state,
      "unsupportedActOption",
      "Flurry of Blows requires the actor's Unarmed Strike.",
    );
  }
  return invalidResult(
    state,
    "unsupportedActOption",
    damageTypes.includes(undefined)
      ? "This Flurry of Blows strike has no choice of damage type: leave out attackDamageType."
      : `This Flurry of Blows strike needs its attackDamageType: ${damageTypes.join(" or ")}.`,
  );
}
