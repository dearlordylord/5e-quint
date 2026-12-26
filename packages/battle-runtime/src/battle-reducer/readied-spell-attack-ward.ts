// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
import type {
  ActionSpellBattleResolutionInput,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  spellTargetHole,
  spellTargetInterdictionRequests,
  spellTargetIsLegal,
} from "./spells-targeting.ts";
import {
  type AttackRollTargetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;
type WardInput = {
  readonly input: ActionSpellBattleResolutionInput;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackDamage" }
  >;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: Parameters<typeof spellTargetIsLegal>[4];
};
type WardResult =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | { readonly tag: "moved"; readonly fills: readonly BattleFill[] }
  | null;

/**
 * The ward's save as a released readied spell attack targets a creature that
 * it can reach: null when there is no ward or the save is passed, the question
 * or the end of the lost spell, or the answers with the target moved to its new
 * creature. The slot was spent when the spell was readied.
 */
export function readiedSpellAttackWard(input: WardInput): WardResult {
  const { state, subject, fills } = input.input;
  if (
    !spellTargetIsLegal(
      state,
      subject.actorId,
      input.targetId,
      input.invocation,
      input.targetSpatialFacts,
    )
  )
    return null;
  const check = targetingSaveInterdictionCheck({
    state,
    triggeringProcedureRef: input.invocation.sourceProcedureRef,
    triggeringCombatantId: subject.actorId,
    wardedCombatantId: input.targetId,
    triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
    ...spellTargetInterdictionRequests(
      spellTargetHole(state, subject.actorId, input.invocation),
    ),
    replacementTargetKind: "attackRoll",
    fills,
  });
  if (check.tag === "newTarget") return movedReadiedSpell(input, check);
  if (check.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(state, subject, [check.hole]),
    };
  }
  if (check.tag === "invalid") return refused(input, check.message);
  return check.tag === "lost"
    ? {
        tag: "result",
        result: { tag: "resolved", state, snapshot: snapshotBattle(state) },
      }
    : null;
}

const refused = (input: WardInput, message: string): WardResult => ({
  tag: "result",
  result: invalidResult(input.input.state, "invalidFill", message),
});

/** The answers with the spell moved to a new creature that it can reach. */
function movedReadiedSpell(
  input: WardInput,
  check: Extract<
    AttackRollTargetingSaveInterdictionCheck,
    { readonly tag: "newTarget" }
  >,
): WardResult {
  const { state, subject, fills } = input.input;
  if (
    !spellTargetIsLegal(
      state,
      subject.actorId,
      check.targetId,
      input.invocation,
      check.spatialFacts,
    )
  ) {
    return refused(
      input,
      `The spell can't reach ${check.targetId} as its new target: it is out of range or behind Total Cover.`,
    );
  }
  const originalFill = fills.find(
    (fill): fill is TargetChoiceFill =>
      fill.kind === "targetChoice" &&
      fill.holeId === ATTACK_TARGET_HOLE_ID &&
      fill.value === input.targetId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: the target answer is what named the warded creature. */
  if (originalFill === undefined) {
    return refused(
      input,
      "A ward's new target needs the readied spell's target answer.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "moved",
    fills: fillsWithMovedTarget({
      fills,
      originalFill,
      movedFill:
        targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
          fill: originalFill,
          replacement: check,
        }),
    }),
  };
}
