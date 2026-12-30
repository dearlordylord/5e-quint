import type {
  BattleHoleId,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";
import type { DamageTaken } from "./damage-helpers.ts";
import {
  damageLifecycleAnswers,
  type DamageLifecycleInput,
} from "./damage-lifecycle-answers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";

/**
 * Deals one damage roll's damage to one creature, with what taking it asks. The
 * questions are asked in `state`, and the damage is applied to `damagedState`.
 */
export function appliedDamage(
  input: DamageLifecycleInput &
    DamageTaken & { readonly damagedState: BattleState },
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      /** The holes of the answers it used. */
      readonly holeIds: readonly BattleHoleId[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, subject, fills, target, damageAmount, damageTypes } = input;
  const lifecycle = damageLifecycleAnswers(input);
  if (lifecycle.tag !== "ok") return lifecycle;
  const applied = resolveDamageRelationshipApplication({
    application: {
      state: input.damagedState,
      target,
      damageAmount,
      damageTypes,
      deathFailuresAtZeroHp: 1,
      ...optionalProperty("damageSourceId", input.damageSourceId),
      ...lifecycle.answers,
    },
    damageEventHoleId: input.damageRollHoleId,
    fills,
  });
  if (applied.tag === "needsHoles")
    return {
      tag: "result",
      result: needsHolesResult(state, subject, applied.holes),
    };
  if (applied.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", applied.message),
    };
  return {
    tag: "ok",
    state: applied.state,
    holeIds: [
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ],
  };
}
