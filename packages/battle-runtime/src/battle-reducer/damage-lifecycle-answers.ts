import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleAttackDamageDispositionHole,
  BattleConcentrationSavingThrowHole,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleConcentrationSavingThrowHoles,
  resolveSaveGatedConditionDamageRepeatSave,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import { fillsBelongToDeclaredHoles } from "./fill-hole-protocol.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { answersSharedDamageDisposition } from "./shared-damage-disposition.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";

/** One damage roll's damage to one creature, and the subject it comes from. */
export type DamageLifecycleInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly target: BattleCreatureState;
  /** The damage after what the target resists. */
  readonly damageAmount: number;
  readonly damageRollHoleId: BattleHoleId;
  /** The creature that deals the damage, if any does. */
  readonly damageSourceId?: CombatantId;
};

type DamageApplicationAnswers = Pick<
  BattleHitPointDamageApplication,
  | "concentrationSavingThrow"
  | "damageDisposition"
  | "linkedDefenseResistanceDamageShareConcentrationSavingThrows"
  | "saveGatedConditionDamageRepeatSave"
>;

export type DamageConcentrationAnswers = Pick<
  DamageApplicationAnswers,
  | "concentrationSavingThrow"
  | "linkedDefenseResistanceDamageShareConcentrationSavingThrows"
>;

/** What taking the damage asks: repeated saves, Concentration, and dropping to 0 Hit Points. */
export function damageLifecycleAnswers(input: DamageLifecycleInput):
  | {
      readonly tag: "ok";
      readonly answers: DamageApplicationAnswers;
      readonly holeIds: readonly BattleHoleId[];
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, subject, fills, target, damageAmount } = input;
  const result = (value: BattleResolutionResult) =>
    ({ tag: "result", result: value }) as const;
  const repeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state,
    target,
    damageAmount,
    fills: fillsOfKind(fills, "savingThrowOutcome"),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
      input.damageRollHoleId,
    ),
  });
  if (repeatSave.tag === "invalid")
    return result(invalidResult(state, "invalidFill", repeatSave.message));
  if (repeatSave.tag === "needsHoles")
    return result(needsHolesResult(state, subject, repeatSave.missingHoles));
  const concentrationFills = fillsOfKind(fills, "concentrationSavingThrow");
  const concentration = damageLifecycleConcentrationSavingThrowFillCheck({
    state,
    target,
    damageAmount,
    fills: concentrationFills,
  });
  if (concentration.tag === "invalid")
    return result(invalidResult(state, "invalidFill", concentration.message));
  if (concentration.tag === "needsHoles")
    return result(needsHolesResult(state, subject, concentration.holes));
  const disposition = damageDispositionAnswer(input);
  if (disposition.tag !== "ok") return disposition;
  const targetConcentrationHole = concentrationSavingThrowHole(
    state,
    target,
    damageAmount,
  );
  return {
    tag: "ok",
    answers: {
      concentrationSavingThrow: concentrationFills.find(
        (fill) => fill.holeId === targetConcentrationHole?.holeId,
      ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        concentrationFills,
      damageDisposition: disposition.fill?.value,
      saveGatedConditionDamageRepeatSave: repeatSave.context,
    },
    holeIds: [
      ...repeatSave.holes,
      ...concentration.holes,
      ...disposition.holes,
    ].map((hole) => hole.holeId),
  };
}

/** Whether the damage that would drop the target to 0 Hit Points does. */
function damageDispositionAnswer(input: DamageLifecycleInput):
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleAttackDamageDispositionHole[];
      readonly fill:
        | Extract<BattleFill, { readonly kind: "attackDamageDisposition" }>
        | undefined;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, subject, fills } = input;
  const hole = zeroHitPointReplacementDispositionHole(input);
  const holes = hole === null ? [] : [hole];
  const dispositionFills = fillsOfKind(fills, "attackDamageDisposition").filter(
    (fill) => !answersSharedDamageDisposition(fill),
  );
  const issue = damageDispositionFillsValidation({
    holes,
    fills: dispositionFills,
  });
  if (issue !== null)
    return {
      tag: "result",
      result: invalidResult(state, "invalidFill", issue),
    };
  const [fill] = dispositionFills;
  return hole !== null && fill === undefined
    ? { tag: "result", result: needsHolesResult(state, subject, [hole]) }
    : { tag: "ok", holes, fill };
}

/**
 * The Concentration saves that one damage asks for: its target's, and those of
 * everyone who takes the same damage. A procedure that can deal damage more
 * than once tells its holes apart with `holeOf`.
 */
export function damageLifecycleConcentrationAnswers(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly BattleFill[];
  readonly holeOf?: (
    hole: BattleConcentrationSavingThrowHole,
  ) => BattleConcentrationSavingThrowHole;
}):
  | {
      readonly tag: "ok";
      readonly answers: DamageConcentrationAnswers;
      readonly holeIds: readonly BattleHoleId[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleConcentrationSavingThrowHole>;
      readonly holeIds: readonly BattleHoleId[];
    }
  | { readonly tag: "duplicateFill" } {
  const { target, holeOf = (hole) => hole } = input;
  const fills = fillsOfKind(input.fills, "concentrationSavingThrow");
  const asked = damageLifecycleConcentrationSavingThrowHoles(input).map(
    (lifecycleHole) => {
      const hole = holeOf(lifecycleHole);
      return {
        lifecycleHole,
        hole,
        answers: fills.filter(({ holeId }) => holeId === hole.holeId),
      };
    },
  );
  if (asked.some(({ answers }) => answers.length > 1))
    return { tag: "duplicateFill" };
  const holeIds = asked.map(({ hole }) => hole.holeId);
  const missing = asked.flatMap(({ hole, answers }) =>
    answers.length === 0 ? [hole] : [],
  );
  if (isReadonlyArrayNonEmpty(missing))
    return { tag: "needsHoles", holes: missing, holeIds };
  // The damage looks its answers up by the holes of the lifecycle itself.
  const answered = asked.flatMap(({ lifecycleHole, answers }) =>
    answers.map((fill) => ({
      combatantId: lifecycleHole.combatantId,
      fill: { ...fill, holeId: lifecycleHole.holeId },
    })),
  );
  return {
    tag: "ok",
    answers: {
      concentrationSavingThrow: answered.find(
        ({ combatantId }) => combatantId === target.combatantId,
      )?.fill,
      linkedDefenseResistanceDamageShareConcentrationSavingThrows: answered.map(
        ({ fill }) => fill,
      ),
    },
    holeIds,
  };
}

export function fillsOfKind<Kind extends BattleFill["kind"]>(
  fills: readonly BattleFill[],
  kind: Kind,
): readonly Extract<BattleFill, { readonly kind: Kind }>[] {
  return fills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: Kind }> =>
      fill.kind === kind,
  );
}

/** Whether each fill answers a different one of the expected holes. */
export function fillsAnswerDistinctHoles(
  fills: readonly BattleFill[],
  expected: readonly BattleHoleId[],
): boolean {
  const answered = new Set(fills.map((fill) => fill.holeId));
  return (
    answered.size === fills.length &&
    fillsBelongToDeclaredHoles(fills, expected)
  );
}
