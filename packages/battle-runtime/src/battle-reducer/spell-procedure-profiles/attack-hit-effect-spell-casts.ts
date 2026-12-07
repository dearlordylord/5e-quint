// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-after-hit-restraint-turn-start-damage
//
// The casting of the spell that acts on the creature a weapon attack hit
// (Ensnaring Strike) at the hit whose order took it: its spends, and the
// condition its failed save applies. This is the execution half of its
// profile, kept apart from the profile's admission of authored Surface
// mechanics so the attack that casts it reaches only execution code.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Ensnaring Strike": "the target makes a
//     Strength saving throw ... On a failed save, the target has the
//     Restrained condition until the spell ends"; Concentration.
import type {
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import {
  applyFailedSaveSpellConditionEffects,
  selectFailedSaveConditionEffect,
} from "../spells-active-effects.ts";
import { spendSpellCastResources } from "../spells-resolve-resources.ts";

type AfterHitSaveGatedConditionExecution = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "afterHitSaveGatedCondition" }
>;

/**
 * Ensnaring Strike cast at the hit whose order took it, once the Reaction
 * window on its casting closed without countering it and the target made its
 * save: its Bonus Action and spell slot are spent, and on a failed save its
 * Concentration starts and the target has its condition until the spell ends.
 */
export function castAfterHitSaveGatedCondition(input: {
  readonly input: {
    readonly state: BattleState;
    readonly casterId: CombatantId;
    readonly target: BattleCreatureState;
    readonly savingThrowSucceeded: boolean;
  };
  readonly invocation: AfterHitSaveGatedConditionExecution;
}): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  const { state, casterId, target, savingThrowSucceeded } = input.input;
  const failedTargets = savingThrowSucceeded ? [] : [target.combatantId];
  const resourced = spendSpellCastResources({
    state,
    actorId: casterId,
    invocation: input.invocation,
    errorState: state,
    startConcentration: failedTargets.length > 0,
  });
  if (resourced.tag === "invalid") return resourced;
  const selectedEffect = selectFailedSaveConditionEffect(
    input.invocation.effect,
    null,
  );
  /* v8 ignore start -- @preserve -- Internal invariant: the profile admits only a fixed failed-save condition. */
  if (selectedEffect.tag !== "selected") {
    return invalidResult(
      state,
      "invalidFill",
      "A spell cast on the creature a hit struck requires a fixed failed-save condition effect.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolvedResult(
    applyFailedSaveSpellConditionEffects(
      resourced.state,
      casterId,
      failedTargets,
      input.invocation,
      selectedEffect.effect,
    ),
  );
}
