// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleTargetChoiceHole,
  BattleWardNewTargetFactRequest,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  type AttackRollTargetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

/** What the ward does to a follow-up attack, once its target is chosen. */
export type FollowUpAttackWard =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "lost" }
  | { readonly tag: "moved"; readonly fills: readonly BattleFill[] };

/**
 * The ward's save as Cleave's or Horde Breaker's attack targets its second
 * creature: null when there is no ward or the save is passed. A failed save
 * loses the attack, or moves it to another creature that its question offers.
 */
export function followUpAttackWard(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly attackerId: BattleTargetChoiceHole["choices"][number];
  /** The second target's question, with who could react to the damage. */
  readonly targetHole: BattleTargetChoiceHole;
  readonly targetFill: TargetChoiceFill;
  readonly fills: readonly BattleFill[];
}): FollowUpAttackWard | null {
  const { state, targetHole, targetFill } = input;
  const attack =
    targetHole.attack === undefined
      ? undefined
      : withoutTargetOnlyRequests(targetHole.attack);
  const check = targetingSaveInterdictionCheck({
    state,
    ...optionalProperty("attack", attack),
    targetChoices: targetHole.choices,
    ...optionalProperty(
      "damageTakenReactionRequests",
      targetHole.damageTakenReactionRequests,
    ),
    ...optionalProperty(
      "targetSpatialFactRequest",
      secondTargetRequest(targetHole.targetSpatialFactRequest),
    ),
    triggeringProcedureRef: input.procedureRef,
    triggeringCombatantId: input.attackerId,
    wardedCombatantId: targetFill.value,
    triggeringTargetEventId: targetFill.holeId,
    replacementTargetKind: "attackRoll",
    fills: input.fills,
  });
  if (check.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(state, input.subject, [check.hole]),
    };
  }
  if (check.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", check.message),
    };
  }
  if (check.tag === "lost") return { tag: "lost" };
  return check.tag === "newTarget" ? movedFollowUpAttack(input, check) : null;
}

/** The answers with the attack moved to the creature the ward's answer names. */
function movedFollowUpAttack(
  input: Parameters<typeof followUpAttackWard>[0],
  check: Extract<
    AttackRollTargetingSaveInterdictionCheck,
    { readonly tag: "newTarget" }
  >,
): FollowUpAttackWard {
  const { state, targetFill } = input;
  const originalFill = input.fills.find(
    (fill): fill is TargetChoiceFill =>
      fill.kind === "targetChoice" &&
      fill.holeId === targetFill.holeId &&
      fill.value === targetFill.value,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: the target answer is what named the warded creature. */
  if (originalFill === undefined) {
    return {
      tag: "result",
      result: invalidResult(
        state,
        "invalidFill",
        "A ward's new target needs the second target's answer.",
      ),
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "moved",
    fills: fillsWithMovedTarget({
      fills: input.fills,
      originalFill,
      movedFill:
        targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
          fill: originalFill,
          replacement: check,
        }),
    }),
  };
}

/** What the second target's question asks of it besides its distance. */
function secondTargetRequest(
  request: BattleTargetChoiceHole["targetSpatialFactRequest"],
): BattleWardNewTargetFactRequest | undefined {
  return request?.kind === "cleaveSecondTargetWithin5FeetOfFirstTarget" ||
    request?.kind === "hordeBreakerSecondTargetEligible"
    ? request
    : undefined;
}

/** The throw's landing comes with the first target's answer. */
function withoutTargetOnlyRequests(
  attack: NonNullable<BattleTargetChoiceHole["attack"]>,
) {
  const { requiresThrownWeaponLanding: _landing, ...rest } = attack;
  return rest;
}
