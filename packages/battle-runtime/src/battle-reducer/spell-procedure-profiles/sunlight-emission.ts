import { leveledSpellInvocationOptions } from "./profile.ts";

import type {
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  BattleState,
  BattleSunlightAreaChoice,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sunlight-emission
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE
//
// Daylight: an action-time Spell Slot casting puts sunlight at a point or on an
// object for an hour without Concentration. The runtime owns Spell Slot
// spending, the stored light and its duration, and the end of the spells whose
// magical Darkness the table reports in the sunlight. The table owns geometry,
// range, opaque cover and who carries the object.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Daylight":
//     Action; 60 feet; 1 hour; "sunlight spreads from a point within range and
//     fills a 60-foot-radius Sphere. The sunlight's area is Bright Light and
//     sheds Dim Light for an additional 60 feet"; "Alternatively, you cast the
//     spell on an object that isn't being worn or carried, causing the sunlight
//     to fill a 60-foot Emanation originating from that object. Covering that
//     object with something opaque ... blocks the sunlight"; "If any of this
//     spell's area overlaps with an area of Darkness created by a spell of
//     level 3 or lower, that other spell is dispelled."
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Slot, Area of Effect/Sphere,
//     Bright Light, Dim Light, Darkness.

import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
import {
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
import { Match, Result, Schema } from "effect";

import { allocateBattleStoredLightEmitterForCreature } from "../../effect-execution-ref.ts";
import type { CombatantId } from "../../identity.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { nextSpellLightEffectOccurrenceId } from "../spell-light-effect-occurrence.ts";
import {
  BattleSpellEffectLevel,
  spellInvocationEffectiveSpellLevel,
} from "../spells-effective-level.ts";
import { spellAreaChoiceHoleWithOverlaps } from "../spell-area-overlap-choices.ts";
import { spellAreaChoiceHoleId } from "../spells-targeting.ts";
import {
  spellCreatedDarknessEffects,
  spellCreatedDarknessDispelledUpTo,
  stateAfterPersistentAreaSpellEnds,
} from "../sunlight-and-darkness.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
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

type SunlightEmissionInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "sunlightEmission" }
>;

export const SUNLIGHT_EMISSION_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "attachment",
  "initialPhase",
  "authoredConditionalMechanics",
  "sunlightOperation",
  "endDarknessOperation",
  "operationCount",
] as const;
type FailedFact = (typeof SUNLIGHT_EMISSION_FAILED_FACTS)[number];
type Failure = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
export type SunlightEmissionAdmissionIssue = SpellProcedureAdmissionIssue<
  "sunlightEmission",
  FailedFact,
  SpellMechanicsBranchPath
>;
type ExecutionFacts = {
  readonly durationTicks: ElapsedTimeTicks;
  readonly rangeFeet: MovementFeetType;
  readonly radiusFeet: MovementFeetType;
  readonly dimAdditionalFeet: MovementFeetType;
  readonly dispelledSpellCreatedDarknessMaxSpellLevel: BattleSpellEffectLevel;
};

const LEVEL = 3;
const RANGE_FEET = 60;
const RADIUS_FEET = 60;
const DIM_ADDITIONAL_FEET = 60;
const DURATION_HOURS = 1;
const DISPELLED_MAX_SPELL_LEVEL = 3;
const FIRST_OPERATION = PositiveInteger(1);
const SECOND_OPERATION = PositiveInteger(2);

function failureUnless(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly Failure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function isPassiveOperation({
  operation,
}: SpellOngoingOperationOccurrence): boolean {
  return (
    spellOngoingOperationUnsupportedFacts(operation).length === 0 &&
    operation.trigger.kind === "passive"
  );
}

function shedsSunlight({
  operation: { effect },
}: SpellOngoingOperationOccurrence): boolean {
  return (
    effect.kind === "emit_bright_and_dim_illumination" &&
    effect.sunlight === true
  );
}

function isSupportedSunlight(
  occurrence: SpellOngoingOperationOccurrence,
): boolean {
  const { effect } = occurrence.operation;
  return (
    isPassiveOperation(occurrence) &&
    shedsSunlight(occurrence) &&
    effect.kind === "emit_bright_and_dim_illumination" &&
    effect.brightRadiusFeet === RADIUS_FEET &&
    effect.dimAdditionalFeet === DIM_ADDITIONAL_FEET
  );
}

function endsSpellCreatedDarkness({
  operation,
}: SpellOngoingOperationOccurrence): boolean {
  return operation.effect.kind === "end_overlapping_spell_created_darkness";
}

function isSupportedEndOfDarkness(
  occurrence: SpellOngoingOperationOccurrence,
): boolean {
  const { effect } = occurrence.operation;
  return (
    isPassiveOperation(occurrence) &&
    effect.kind === "end_overlapping_spell_created_darkness" &&
    effect.maxSpellLevel === DISPELLED_MAX_SPELL_LEVEL
  );
}

function isPointOrObjectOriginSphere(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const admission = admitSpellAreaAttachment(attachment, [], []);
  if (admission.tag === "rejected") return false;
  const area =
    admission.attachment.kind === "hole"
      ? admission.attachment.value
      : admission.attachment;
  return (
    area.origin.kind === "point_or_object_within_range" &&
    area.shape.kind === "sphere" &&
    area.shape.radiusFeet === RADIUS_FEET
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
  return [
    ...failureUnless(
      duration.kind === "timed" &&
        duration.value.unit === "hour" &&
        duration.value.amount === DURATION_HOURS,
      "durationValue",
      spellDurationValuePath(),
    ),
    ...spellDurationChildCoordinates(duration).map(
      (child): Failure => ({
        failedFact: "durationEnding",
        mechanicsPath: spellDurationChildPath(child),
      }),
    ),
  ];
}

function operationFailures(
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly Failure[] {
  const sunlight = occurrences.find(shedsSunlight);
  const dispel = occurrences.find(endsSpellCreatedDarkness);
  return [
    ...failureUnless(
      sunlight !== undefined && isSupportedSunlight(sunlight),
      "sunlightOperation",
      spellOngoingOperationEffectPath(sunlight?.ordinal ?? FIRST_OPERATION),
    ),
    ...failureUnless(
      dispel !== undefined && isSupportedEndOfDarkness(dispel),
      "endDarknessOperation",
      spellOngoingOperationEffectPath(dispel?.ordinal ?? SECOND_OPERATION),
    ),
    ...occurrences
      .filter((occurrence) => occurrence !== sunlight && occurrence !== dispel)
      .map(
        ({ ordinal }): Failure => ({
          failedFact: "operationCount",
          mechanicsPath: spellOngoingOperationPath(ordinal),
        }),
      ),
  ];
}

// Any two of the origin, the sunlight and the end of Darkness are this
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
        name: "origin",
        present: isPointOrObjectOriginSphere(mechanics.attachment),
      },
      { name: "sunlight", present: occurrences.some(shedsSunlight) },
      {
        name: "darknessEnd",
        present: occurrences.some(endsSpellCreatedDarkness),
      },
    ],
  });
}

function admissionIssue(failure: Failure): SunlightEmissionAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "sunlightEmission",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported sunlight emission mechanics fact: ${failure.failedFact}.`,
  };
}

function admitSunlightEmissionMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "sunlightEmission",
  SpellProcedureMechanicsFacts,
  SunlightEmissionInvocation,
  SunlightEmissionAdmissionIssue
> {
  const { mechanics } = source;
  if (!isRepresented(mechanics)) return { tag: "notRepresented" };
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  const durationTicks = ongoingAreaSpellDurationTicks(mechanics.duration);
  const failures = spellProcedureNonEmpty([
    ...headerFailures(mechanics),
    ...durationFailures(mechanics.duration),
    ...failureUnless(
      isPointOrObjectOriginSphere(mechanics.attachment),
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
    dimAdditionalFeet: movementFeet(DIM_ADDITIONAL_FEET),
    dispelledSpellCreatedDarknessMaxSpellLevel: BattleSpellEffectLevel.make(
      DISPELLED_MAX_SPELL_LEVEL,
    ),
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "sunlightEmission",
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
          spellOngoingAttachmentPath(),
          ...occurrences.flatMap(({ ordinal }) => [
            spellOngoingOperationPath(ordinal),
            spellOngoingOperationEffectPath(ordinal),
          ]),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => admitSunlightEmission(spell, ctx, executionFacts),
    },
  };
}

function admitSunlightEmission(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: ExecutionFacts,
): readonly SunlightEmissionInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly SunlightEmissionInvocation[] =>
      Number(slot.spellLevel) < LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "sunlightEmission",
              targeting: {
                kind: "pointOrObjectOriginSphere",
                radiusFeet: facts.radiusFeet,
              },
              dimAdditionalFeet: facts.dimAdditionalFeet,
              durationTicks: facts.durationTicks,
              rangeFeet: facts.rangeFeet,
              dispelledSpellCreatedDarknessMaxSpellLevel:
                facts.dispelledSpellCreatedDarknessMaxSpellLevel,
            },
          ],
  );
}

function resolveSunlightEmission(
  input: SpellProcedureProfileResolveInput<SunlightEmissionInvocation>,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !fillsBelongToSpellCastHoles(input.input.fills, [
      spellAreaChoiceHoleId(input.invocation),
    ])
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A sunlight casting uses one table-supplied sunlight area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { areaChoice } = input.fillSet;
  if (areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHoleWithOverlaps(input.input.state, input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaChoice.kind !== "sunlightArea") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "A sunlight casting names the point or the object its sunlight comes from.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const invalidReason = sunlightAreaChoiceInvalidReason(
    input.input.state,
    areaChoice,
    input.invocation,
  );
  if (invalidReason !== undefined) {
    return invalidResult(input.input.state, "invalidFill", invalidReason);
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [],
    castingResource: { kind: "magicAction" },
    applyEffect: (state) =>
      stateAfterSunlightAppears({
        state,
        actorId: input.actorId,
        areaChoice,
        invocation: input.invocation,
      }),
    ...(input.metamagicApplications === undefined
      ? {}
      : { metamagicApplications: input.metamagicApplications }),
  });
}

function sunlightAreaChoiceInvalidReason(
  state: BattleState,
  areaChoice: BattleSunlightAreaChoice,
  invocation: BattleExecutableSpellInvocation<SunlightEmissionInvocation>,
): string | undefined {
  const originId =
    areaChoice.origin.kind === "point"
      ? areaChoice.origin.areaId
      : areaChoice.origin.objectId;
  if (originId.length === 0) {
    return "Sunlight must come from a named point or object.";
  }
  const dispelled = new Set(
    spellCreatedDarknessDispelledUpTo(
      state,
      invocation.dispelledSpellCreatedDarknessMaxSpellLevel,
    ).map(({ effectRef }) => effectRef),
  );
  const named = areaChoice.spellCreatedDarknessOverlaps.map(
    ({ effectRef }) => effectRef,
  );
  if (new Set(named).size !== named.length) {
    return "A sunlight overlap must name each area of Darkness once.";
  }
  return named.every((effectRef) => dispelled.has(effectRef))
    ? undefined
    : "A sunlight overlap must name spell-created Darkness of a level the sunlight dispels.";
}

function stateAfterSunlightAppears(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaChoice: BattleSunlightAreaChoice;
  readonly invocation: BattleExecutableSpellInvocation<SunlightEmissionInvocation>;
}): BattleState {
  const { actorId, areaChoice, invocation } = input;
  const overlapped = new Set(
    areaChoice.spellCreatedDarknessOverlaps.map(({ effectRef }) => effectRef),
  );
  const state = spellCreatedDarknessEffects(input.state)
    .filter(({ effectRef }) => overlapped.has(effectRef))
    .reduce(stateAfterPersistentAreaSpellEnds, input.state);
  const owner = state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the casting's resources were just spent by this combatant. */
  if (owner === undefined) return state;
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleStoredLightEmitterForCreature({
    owner,
    emitter: {
      kind: "spellLightEmitter",
      sourceProcedureRef: invocation.sourceProcedureRef,
      sourceCombatantId: actorId,
      sourceEffectId: nextSpellLightEffectOccurrenceId(
        state,
        `${actorId}:${invocation.sourceProcedureRef}:sunlight:`,
      ),
      sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
      ...sunlightSource(areaChoice.origin),
      emission: {
        kind: "brightAndDim",
        brightRadiusFeet: invocation.targeting.radiusFeet,
        dimAdditionalFeet: invocation.dimAdditionalFeet,
        sunlight: true,
      },
      expiresAt: { kind: "duration", durationTicks: invocation.durationTicks },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, allocation.owner),
    lightEmitters: [...state.lightEmitters, allocation.emitter],
  };
}

// Only sunlight on an object can be covered with something opaque.
function sunlightSource(origin: BattleSunlightAreaChoice["origin"]) {
  return Match.value(origin).pipe(
    Match.when({ kind: "point" }, ({ areaId }) => ({
      attachment: { kind: "area" as const, areaId },
      opaqueCoverInteraction: { kind: "doesNotBlockEmission" as const },
    })),
    Match.when({ kind: "object" }, ({ objectId }) => ({
      attachment: { kind: "object" as const, objectId },
      opaqueCoverInteraction: { kind: "blocksEmission" as const },
    })),
    Match.exhaustive,
  );
}

const SunlightEmissionInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("sunlightEmission"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("pointOrObjectOriginSphere"),
      radiusFeet: MovementFeet,
    }),
    dimAdditionalFeet: MovementFeet,
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    dispelledSpellCreatedDarknessMaxSpellLevel: BattleSpellEffectLevel,
  }),
);

export const sunlightEmissionProfile = {
  procedure: "sunlightEmission",
  executionSchema: SunlightEmissionInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitSunlightEmissionMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveSunlightEmission,
} satisfies SpellProcedureDeclaration<
  "sunlightEmission",
  SunlightEmissionInvocation,
  SpellProcedureMechanicsFacts,
  SunlightEmissionAdmissionIssue
>;
