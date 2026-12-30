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
  damageLifecycleConcentrationSavingThrowHoles,
  resolveSaveGatedConditionDamageRepeatSave,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import { fillsBelongToDeclaredHoles } from "./fill-hole-protocol.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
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

/**
 * Damage to a creature, with what the creature answered. `undefined` says that
 * the damage asked nothing: a procedure that forgets to ask doesn't compile.
 */
export type AnsweredHitPointDamageApplication =
  BattleHitPointDamageApplication &
    Required<
      Pick<
        BattleHitPointDamageApplication,
        "concentrationSavingThrow" | "damageDisposition"
      >
    >;

type DamageApplicationAnswers = Pick<
  AnsweredHitPointDamageApplication,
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

type AnsweredDamage = {
  readonly tag: "ok";
  readonly answers: DamageApplicationAnswers;
  readonly holeIds: readonly BattleHoleId[];
};

/** What taking the damage asks: repeated saves, Concentration, and dropping to 0 Hit Points. */
export function damageLifecycleAnswers({
  subject,
  damageRollHoleId,
  ...damage
}: DamageLifecycleInput):
  | AnsweredDamage
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state } = damage;
  const answered = damageApplicationAnswers({
    ...damage,
    damageOccurrenceKey:
      saveGatedConditionDamageOccurrenceKeyForHole(damageRollHoleId),
  });
  switch (answered.tag) {
    case "ok":
      return answered;
    case "invalid":
      return {
        tag: "result",
        result: invalidResult(state, "invalidFill", answered.message),
      };
    case "needsHoles":
      return {
        tag: "result",
        result: needsHolesResult(state, subject, answered.holes),
      };
  }
}

/** What tells the questions of one damage from those of another. */
export type DamageQuestionKeys = {
  readonly damageOccurrenceKey: ReturnType<
    typeof saveGatedConditionDamageOccurrenceKeyForHole
  >;
} & Pick<Parameters<typeof damageLifecycleConcentrationAnswers>[0], "holeOf"> &
  Pick<Parameters<typeof zeroHitPointReplacementDispositionHole>[0], "holeKey">;

/**
 * The same questions for one of several damages. It reads only the fills that
 * answer them, so the caller checks that no other fill is left over.
 */
export function damageApplicationAnswers(
  input: Omit<DamageLifecycleInput, "subject" | "damageRollHoleId"> &
    DamageQuestionKeys,
):
  | AnsweredDamage
  | {
      readonly tag: "needsHoles";
      readonly holes: Parameters<typeof needsHolesResult>[2];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const repeatSave = resolveSaveGatedConditionDamageRepeatSave({
    ...input,
    fills: fillsOfKind(input.fills, "savingThrowOutcome"),
  });
  if (repeatSave.tag === "invalid") return repeatSave;
  if (repeatSave.tag === "needsHoles")
    return { tag: "needsHoles", holes: repeatSave.missingHoles };
  const concentration = damageLifecycleConcentrationAnswers(input);
  if (concentration.tag === "duplicateFill")
    return {
      tag: "invalid",
      message: "Each Concentration save must be answered once.",
    };
  if (concentration.tag === "needsHoles") return concentration;
  const disposition = damageDispositionAnswer(input);
  if (disposition.tag !== "ok") return disposition;
  return {
    tag: "ok",
    answers: {
      ...concentration.answers,
      damageDisposition: disposition.value,
      saveGatedConditionDamageRepeatSave: repeatSave.context,
    },
    holeIds: [
      ...repeatSave.holes.map((hole) => hole.holeId),
      ...concentration.holeIds,
      ...disposition.holeIds,
    ],
  };
}

/** Whether the damage that would drop the target to 0 Hit Points does. */
function damageDispositionAnswer(
  input: Parameters<typeof zeroHitPointReplacementDispositionHole>[0] & {
    readonly fills: readonly BattleFill[];
  },
):
  | {
      readonly tag: "ok";
      readonly value: DamageApplicationAnswers["damageDisposition"];
      readonly holeIds: readonly BattleHoleId[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleAttackDamageDispositionHole];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const hole = zeroHitPointReplacementDispositionHole(input);
  if (hole === null) return { tag: "ok", value: undefined, holeIds: [] };
  const fills = fillsOfKind(input.fills, "attackDamageDisposition").filter(
    ({ holeId }) => holeId === hole.holeId,
  );
  const issue = damageDispositionFillsValidation({ holes: [hole], fills });
  if (issue !== null) return { tag: "invalid", message: issue };
  const [fill] = fills;
  return fill === undefined
    ? { tag: "needsHoles", holes: [hole] }
    : { tag: "ok", value: fill.value, holeIds: [hole.holeId] };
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
