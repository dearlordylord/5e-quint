// The table's answers to a saving throw of one or more creatures.
import {
  combatantId,
  type BattleFill,
  type BattleSavingThrowOutcome,
  type CombatantId,
} from "@dnd/battle-runtime";
import { caughtIn } from "./areas.test-support.ts";
import { anything, CASTER, PICKED, type Asked } from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";
import { d20Test } from "./rolls.test-support.ts";
import { damageReactionFacts } from "./target-facts.test-support.ts";

type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;
type BattleSavingThrowOutcomeValue = SavingThrowOutcomeFill["value"];

type Save = Asked<"savingThrowOutcome">;

function outcome(
  question: Save,
  targetId: CombatantId,
  succeeded: boolean,
): BattleSavingThrowOutcome {
  if (question.targetAutomaticFailures.some((at) => at.targetId === targetId))
    return { targetId, succeeded: false, withoutRoll: true };
  if (question.targetAutomaticSuccesses?.includes(targetId) === true)
    return { targetId, succeeded: true, withoutRoll: true };
  const mode = question.targetRollModes.find(
    (at) => at.targetId === targetId,
  )?.rollMode;
  return { targetId, succeeded, d20TestRoll: d20Test(succeeded, mode) };
}

/** The creatures a question names, in a list or in what caused the save. */
function namedBy(
  question: Save,
  named: readonly CombatantId[],
): readonly CombatantId[] {
  if ("targetIds" in question) return question.targetIds;
  const parts = Object.values(question).flatMap((part: unknown) =>
    typeof part === "object" && part !== null ? [part] : [],
  );
  const causes = parts.flatMap((part) =>
    "targetId" in part && typeof part.targetId === "string"
      ? [combatantId(part.targetId)]
      : "targetIds" in part && Array.isArray(part.targetIds)
        ? part.targetIds.map((id) => combatantId(String(id)))
        : [],
  );
  return causes.length === 0 ? named : [...new Set(causes)];
}

const saved = (
  question: Save,
  value: BattleSavingThrowOutcomeValue,
): SavingThrowOutcomeFill => ({
  kind: "savingThrowOutcome",
  holeId: question.holeId,
  value,
  spatialFacts:
    "damageTakenReactionRequests" in question
      ? damageReactionFacts(question)
      : [],
  ...enemyFacts(question, value),
});

const enemyFacts = (
  question: Save,
  { outcomes }: BattleSavingThrowOutcomeValue,
) => {
  const asked =
    "relationshipFactRequest" in question
      ? question.relationshipFactRequest
      : undefined;
  const [first, ...others] = outcomes.map(({ targetId }) => ({
    kind: "savingThrowTargetIsEnemy" as const,
    actorId: asked?.actorId ?? CASTER,
    targetId,
    targetIsEnemy: targetId !== CASTER,
  }));
  return asked === undefined || first === undefined
    ? {}
    : { relationshipFacts: [first, ...others] as const };
};

/** Failed and succeeded, by creatures whom an earlier answer chose. */
function byTargets(question: Save, named: readonly CombatantId[]): Handling {
  const targets = namedBy(question, named);
  const seen =
    "conditionEndTurnSave" in question &&
    question.conditionEndTurnSave.onlyWithoutLineOfSightToSource === true;
  const results = [false, true].map((succeeded) =>
    saved(question, {
      outcomes: targets.map((id) => outcome(question, id, succeeded)),
      ...(seen ? { lineOfSightToSource: "outOfLineOfSight" as const } : {}),
    }),
  );
  return anything(
    seen
      ? [
          ...results,
          saved(question, {
            outcomes: [],
            lineOfSightToSource: "withinLineOfSight",
          }),
        ]
      : results,
  );
}

type ReachedSave = Extract<Save, { readonly targetSpatialFactRequest: object }>;

/** Any one of the listed creatures, near enough, failing or succeeding. */
const byReach = (question: ReachedSave): Handling =>
  anything(
    question.targetIds.flatMap((targetId) =>
      [false, true].map((succeeded) => ({
        ...saved(question, {
          outcomes: [outcome(question, targetId, succeeded)],
        }),
        spatialFacts: [{ ...question.targetSpatialFactRequest, targetId }],
      })),
    ),
  );

type AreaSave = Extract<Save, { readonly areaInput: unknown }>;

function byArea(
  question: AreaSave,
  [caught = PICKED]: readonly CombatantId[],
): Handling {
  const { areaInput } = question;
  const origin =
    "originAnchorId" in areaInput ? areaInput.originAnchorId : undefined;
  const aroundTarget = "label" in question && isAroundTarget(question.label);
  const inArea = (ids: readonly CombatantId[], succeeded: boolean) =>
    saved(question, {
      area: caughtIn(areaInput.kind, {
        originAnchorId: origin ?? (aroundTarget ? caught : CASTER),
        affectedTargetIds: ids,
        failed: succeeded ? [] : ids,
      }),
      outcomes: ids.map((id) => outcome(question, id, succeeded)),
    });
  return {
    ...anything([inArea([caught], false), inArea([caught], true)]),
    // A burst around the target always has the target inside.
    ...(aroundTarget ? {} : { nobody: inArea([], false) }),
  };
}

type LineSave = Extract<Save, { readonly directionalPersistentArea: unknown }>;

/** One creature in a Line that stands in the battle already. */
const inLine = (question: LineSave): Handling => {
  const { targetId, sourceCombatantId } = question.directionalPersistentArea;
  return anything(
    [false, true].map((succeeded) =>
      saved(question, {
        area: caughtIn("directionalPersistentAreaArea", {
          originAnchorId: sourceCombatantId,
          affectedTargetIds: [targetId],
          failed: succeeded ? [] : [targetId],
        }),
        outcomes: [outcome(question, targetId, succeeded)],
      }),
    ),
  );
};

const isAroundTarget = (label: string): boolean =>
  label.includes("primary-target-origin");

export const savingThrowOutcome = (
  question: Save,
  named: readonly CombatantId[],
): Handling =>
  "areaInput" in question && question.areaInput !== undefined
    ? byArea(question, named)
    : "directionalPersistentArea" in question
      ? inLine(question)
      : "targetSpatialFactRequest" in question &&
          question.targetSpatialFactRequest !== undefined
        ? byReach(question)
        : byTargets(question, named);
