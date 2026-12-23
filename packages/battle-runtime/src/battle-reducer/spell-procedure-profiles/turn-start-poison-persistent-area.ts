import { leveledSpellInvocationOptions } from "./profile.ts";

import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-turn-start-poison-area
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_START_POISON_AREA
//
// Stinking Cloud: action-time Spell Slot casting creates a caster-owned
// Concentration Sphere. The runtime owns Spell Slot spending, Concentration
// duration, caller-supplied Sphere identity, the Heavily Obscured projection,
// the start-of-turn Constitution Saving Throw, the Poisoned condition with its
// bar on actions and Bonus Actions, and the end by strong wind. The table owns
// spatial membership, geometry and the wind.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Stinking Cloud":
//     Action; 90 feet; Concentration up to 1 minute; 20-foot-radius Sphere;
//     Heavily Obscured; "lingers in the air for the duration or until a strong
//     wind (such as the one created by Gust of Wind) disperses it"; a creature that starts its turn in the
//     Sphere saves or has the Poisoned condition "until the end of the current
//     turn", and "While Poisoned in this way, the creature can't take an
//     action or a Bonus Action."
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Slot, Concentration, Area of
//     Effect/Sphere, Heavily Obscured, Poisoned, Saving Throw, Bonus Action.

import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
import {
  spellDurationEndingPath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import type { SpellAdmissionContext } from "./profile.ts";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellOngoingOperationOccurrence,
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  admitSpellAreaAttachment,
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
  type SpellOngoingMechanics,
} from "./spell-mechanics-admission.ts";

type TurnStartPoisonAreaInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveComposite";
    readonly hazard: { readonly kind: "poisonedWithoutActions" };
  }
>;
type SaveGateEffect = Extract<
  SpellOngoingMechanics["operations"][number]["effect"],
  { readonly kind: "save_gate" }
>;
type FailedSaveComponent = Extract<
  SaveGateEffect["onFail"],
  { readonly kind: "composite" }
>["effects"][number];

export const TURN_START_POISON_PERSISTENT_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "attachment",
  "initialPhase",
  "authoredConditionalMechanics",
  "obscurementOperation",
  "startTurnOperation",
  "operationCount",
] as const;
type FailedFact =
  (typeof TURN_START_POISON_PERSISTENT_AREA_FAILED_FACTS)[number];
type Failure = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
export type TurnStartPoisonAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveComposite",
  FailedFact,
  SpellMechanicsBranchPath
>;
type ExecutionFacts = {
  readonly durationTicks: ElapsedTimeTicks;
  readonly rangeFeet: MovementFeetType;
  readonly radiusFeet: MovementFeetType;
};

const LEVEL = 3;
const RANGE_FEET = 90;
const RADIUS_FEET = 20;
const DURATION_MINUTES = 1;
const FIRST_OPERATION = PositiveInteger(1);
const SECOND_OPERATION = PositiveInteger(2);

function failureUnless(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly Failure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function poisonsUntilTurnEnds(effect: FailedSaveComponent): boolean {
  return (
    effect.kind === "apply_condition" &&
    effect.condition === "poisoned" &&
    effect.duration === "current_turn"
  );
}

function barsActionsWhilePoisoned(effect: FailedSaveComponent): boolean {
  return (
    effect.kind === "restrict_action_usage" &&
    effect.whileCondition === "poisoned" &&
    effect.duration === "current_turn" &&
    effect.actions.length === 2 &&
    effect.actions.includes("action") &&
    effect.actions.includes("bonus_action")
  );
}

function isPoisonWithoutActions(onFail: SaveGateEffect["onFail"]): boolean {
  return (
    onFail.kind === "composite" &&
    onFail.effects.length === 2 &&
    onFail.effects.some(poisonsUntilTurnEnds) &&
    onFail.effects.some(barsActionsWhilePoisoned)
  );
}

function isPlainObscurement({
  operation,
}: SpellOngoingOperationOccurrence): boolean {
  return (
    spellOngoingOperationUnsupportedFacts(operation).length === 0 &&
    operation.effect.kind === "area_is_heavily_obscured"
  );
}

function isTurnStartPoisonSave({
  operation,
}: SpellOngoingOperationOccurrence): boolean {
  const { effect } = operation;
  return (
    spellOngoingOperationUnsupportedFacts(operation).length === 0 &&
    effect.kind === "save_gate" &&
    effect.ability === "con" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "none" &&
    isPoisonWithoutActions(effect.onFail)
  );
}

function headerFailures(mechanics: SpellOngoingMechanics): readonly Failure[] {
  return [
    ...failureUnless(
      mechanics.level === LEVEL,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...failureUnless(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureUnless(
      mechanics.range.kind === "point" && mechanics.range.feet === RANGE_FEET,
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...failureUnless(
      mechanics.initialPhase === undefined,
      "initialPhase",
      spellOngoingInitialPhasePath(),
    ),
    ...(mechanics.authoredConditionalMechanics ?? []).map(
      (_mechanic, index): Failure => ({
        failedFact: "authoredConditionalMechanics",
        mechanicsPath: spellOngoingAuthoredConditionalMechanicPath(
          PositiveInteger(index + 1),
        ),
      }),
    ),
  ];
}

function durationFailures(
  duration: SpellMechanics["duration"],
): readonly Failure[] {
  const children = spellDurationChildCoordinates(duration);
  const windEnds = children.filter(
    (child) =>
      child.branch === "ending" &&
      child.ending.kind === "earlyEnd" &&
      child.ending.trigger.kind === "area_dispersed_by_strong_wind",
  );
  return [
    ...failureUnless(
      duration.kind === "concentration" &&
        duration.upTo.unit === "minute" &&
        duration.upTo.amount === DURATION_MINUTES,
      "durationValue",
      spellDurationValuePath(),
    ),
    ...failureUnless(
      windEnds.length === 1,
      "durationEnding",
      spellDurationEndingPath(PositiveInteger(1)),
    ),
    ...children
      .filter((child) => !windEnds.includes(child))
      .map(
        (child): Failure => ({
          failedFact: "durationEnding",
          mechanicsPath: spellDurationChildPath(child),
        }),
      ),
  ];
}

function isPointOriginSphere(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const admission = admitSpellAreaAttachment(attachment, [], []);
  if (admission.tag === "rejected") return false;
  const area =
    admission.attachment.kind === "hole"
      ? admission.attachment.value
      : admission.attachment;
  return (
    area.origin.kind === "point_within_range" &&
    area.shape.kind === "sphere" &&
    area.shape.radiusFeet === RADIUS_FEET
  );
}

function operationFailures(
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly Failure[] {
  const obscurement = occurrences.find(
    ({ operation }) => operation.trigger.kind === "passive",
  );
  const startTurn = occurrences.find(
    ({ operation }) =>
      operation.trigger.kind === "on_creature_starts_turn_in_area",
  );
  return [
    ...failureUnless(
      obscurement !== undefined && isPlainObscurement(obscurement),
      "obscurementOperation",
      spellOngoingOperationEffectPath(obscurement?.ordinal ?? FIRST_OPERATION),
    ),
    ...failureUnless(
      startTurn !== undefined && isTurnStartPoisonSave(startTurn),
      "startTurnOperation",
      spellOngoingOperationEffectPath(startTurn?.ordinal ?? SECOND_OPERATION),
    ),
    ...occurrences
      .filter(
        (occurrence) => occurrence !== obscurement && occurrence !== startTurn,
      )
      .map(
        ({ ordinal }): Failure => ({
          failedFact: "operationCount",
          mechanicsPath: spellOngoingOperationPath(ordinal),
        }),
      ),
  ];
}

// Any two of the range, the poison save and the obscured Sphere are this
// procedure, so a changed fact is reported instead of silently unclaimed.
function isRepresented(
  mechanics: SpellMechanics,
): mechanics is SpellOngoingMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      {
        name: "range",
        present:
          mechanics.range.kind === "point" &&
          mechanics.range.feet === RANGE_FEET,
      },
      {
        name: "poisonSave",
        present: occurrences.some(isTurnStartPoisonSave),
      },
      {
        name: "obscuredSphere",
        present:
          isPointOriginSphere(mechanics.attachment) &&
          occurrences.some(isPlainObscurement),
      },
    ],
  });
}

function admissionIssue(failure: Failure): TurnStartPoisonAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveComposite",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported turn-start poison persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

export function admitTurnStartPoisonPersistentAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveComposite",
  SpellProcedureMechanicsFacts,
  TurnStartPoisonAreaInvocation,
  TurnStartPoisonAdmissionIssue
> {
  const { mechanics } = source;
  if (!isRepresented(mechanics)) return { tag: "notRepresented" };
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  const durationTicks = ongoingAreaSpellDurationTicks(mechanics.duration);
  const failures = spellProcedureNonEmpty([
    ...headerFailures(mechanics),
    ...durationFailures(mechanics.duration),
    ...failureUnless(
      isPointOriginSphere(mechanics.attachment),
      "attachment",
      spellOngoingAttachmentPath(),
    ),
    ...operationFailures(occurrences),
  ]);
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(failures, admissionIssue),
    };
  }
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return {
      tag: "unsupported",
      issues: [
        admissionIssue({
          failedFact: "durationValue",
          mechanicsPath: spellDurationValuePath(),
        }),
      ],
    };
  }
  const executionFacts: ExecutionFacts = {
    durationTicks: durationTicks.success,
    rangeFeet: movementFeet(RANGE_FEET),
    radiusFeet: movementFeet(RADIUS_FEET),
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveComposite",
      facts: source.spellDefinitionRuleFacts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("family"),
          spellDurationValuePath(),
          spellDurationEndingPath(PositiveInteger(1)),
          spellOngoingAttachmentPath(),
          ...occurrences.flatMap(({ ordinal }) => [
            spellOngoingOperationPath(ordinal),
            spellOngoingOperationEffectPath(ordinal),
          ]),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        admitTurnStartPoisonPersistentArea(spell, ctx, executionFacts),
    },
  };
}

function admitTurnStartPoisonPersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: ExecutionFacts,
): readonly TurnStartPoisonAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly TurnStartPoisonAreaInvocation[] =>
      Number(slot.spellLevel) < LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveComposite",
              hazard: {
                kind: "poisonedWithoutActions",
                environmentalEnd: "strongWind",
              },
              ability: "con",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "pointOriginSphere",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: facts.durationTicks,
              rangeFeet: facts.rangeFeet,
            },
          ],
  );
}

export const TurnStartPoisonPersistentAreaInvocationSchema =
  spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal("persistentAreaSaveComposite"),
      hazard: Schema.Struct({
        kind: Schema.Literal("poisonedWithoutActions"),
        environmentalEnd: Schema.Literal("strongWind"),
      }),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      ability: Schema.Literal("con"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("pointOriginSphere"),
        radiusFeet: MovementFeet,
      }),
      durationTicks: ElapsedTimeTicksSchema,
      rangeFeet: MovementFeet,
    }),
  );
