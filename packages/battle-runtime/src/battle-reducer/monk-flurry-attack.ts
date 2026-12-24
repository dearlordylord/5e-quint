import type {
  AdmittedMonkFocusFlurryOfBlowsStrikeBattleResolutionInput,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import { resolveSelectedAttackProcedure } from "./attack-main.ts";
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
  const strikes = flurryOfBlowsStrikesForActor(
    input.state,
    input.subject.actorId,
  );
  if (strikes.length === 0) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Flurry of Blows requires an available Unarmed Strike target.",
    );
  }
  const unarmedStrike = strikes.find(
    ({ selection }) =>
      selection.attackDamageType === input.subject.attackDamageType,
  )?.unarmedStrike;
  if (unarmedStrike === undefined) {
    const damageTypes = strikes.flatMap(
      ({ selection }) => selection.attackDamageType ?? [],
    );
    return invalidResult(
      input.state,
      "unsupportedActOption",
      damageTypes.length === 0
        ? "This Flurry of Blows strike has no choice of damage type: leave out attackDamageType."
        : `This Flurry of Blows strike needs its attackDamageType: ${damageTypes.join(" or ")}.`,
    );
  }
  if (unarmedStrike.procedureRef !== input.subject.procedureRef) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Flurry of Blows requires the actor's Unarmed Strike.",
    );
  }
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
