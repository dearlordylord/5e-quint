// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-soundless-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOUNDLESS_AREA
//
// Silence: a Spell Slot casting makes a Sphere where no sound can be. The
// runtime owns the casting, its Concentration, and what the area does to the
// creatures inside it; the table owns geometry, range, sound itself and what
// happens to objects.
//
// RAW: .references/srd-5.2.1/spells.md, "Silence" ("For the duration, no sound
// can be created within or pass through a 20-foot-radius Sphere centered on a
// point you choose within range.").

import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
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
import {
  isFixedDistancePointRange,
  type SpellMechanics,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import type {
  BattleSoundlessAreaChoice,
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { optionalProperty } from "../../optional-property.ts";
import { replaceTargetSpellActiveEffect } from "../active-effect-replacement.ts";
import { soundlessAreas } from "../soundless-area.ts";
import { soundlessAreaInsideIdsIssue } from "../soundless-area-report.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import {
  ongoingAreaSpellDurationTicks,
  ongoingAreaSpellFacts,
} from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { resolveSpellActiveEffectCast } from "../spell-active-effect-resolution.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { spellInvocationEffectiveSpellLevel } from "../spells-effective-level.ts";
import { spellAreaChoiceHole } from "../spells-holes-fills.ts";
import { spellAreaChoiceHoleId } from "../spells-targeting.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  leveledSpellInvocationOptions,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
} from "./spell-mechanics-admission.ts";

type SoundlessAreaInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "soundlessArea" }
>;
type SoundlessAreaMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type SoundlessAreaFacts = Pick<
  SoundlessAreaInvocation,
  "durationTicks" | "rangeFeet" | "targeting"
>;

export const SOUNDLESS_AREA_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "durationEnding",
  "area",
  "initialPhase",
  "authoredConditionalMechanics",
  "operationCount",
  "operationTrigger",
] as const;
type FailedFact = (typeof SOUNDLESS_AREA_FAILED_FACTS)[number];
type Failure = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
export type SoundlessAreaAdmissionIssue = SpellProcedureAdmissionIssue<
  "soundlessArea",
  FailedFact,
  SpellMechanicsBranchPath
>;

function isSoundlessAreaOperation({
  effect,
}: SoundlessAreaMechanics["operations"][number]): boolean {
  return effect.kind === "area_of_silence";
}

function failureUnless(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly Failure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

/** The fixed radius of a Sphere at a point in range, or undefined for another area. */
function pointSphereRadiusFeet(
  mechanics: SoundlessAreaMechanics,
): number | undefined {
  const area = ongoingAreaSpellFacts(mechanics)?.mechanics.attachment.value;
  return area?.origin.kind === "point_within_range" &&
    area.shape.kind === "sphere" &&
    typeof area.shape.radiusFeet === "number"
    ? area.shape.radiusFeet
    : undefined;
}

/** How long Concentration keeps the area, or undefined for another duration. */
function concentrationTicks({
  duration,
}: SoundlessAreaMechanics): ElapsedTimeTicks | undefined {
  if (duration.kind !== "concentration") return undefined;
  const ticks = ongoingAreaSpellDurationTicks(duration);
  return Result.isSuccess(ticks) ? ticks.success : undefined;
}

function operationFailures({
  operations,
}: SoundlessAreaMechanics): readonly Failure[] {
  return operations.flatMap((operation, index) => {
    const path = spellOngoingOperationPath(PositiveInteger(index + 1));
    return isSoundlessAreaOperation(operation)
      ? failureUnless(
          operation.trigger.kind === "passive",
          "operationTrigger",
          path,
        )
      : failureUnless(false, "operationCount", path);
  });
}

function soundlessAreaFailures(
  mechanics: SoundlessAreaMechanics,
): readonly Failure[] {
  return [
    ...failureUnless(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...failureUnless(
      isFixedDistancePointRange(mechanics.range),
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...failureUnless(
      concentrationTicks(mechanics) !== undefined,
      "duration",
      spellDurationValuePath(),
    ),
    ...spellDurationChildCoordinates(mechanics.duration).map(
      (child): Failure => ({
        failedFact: "durationEnding",
        mechanicsPath: spellDurationChildPath(child),
      }),
    ),
    ...failureUnless(
      pointSphereRadiusFeet(mechanics) !== undefined,
      "area",
      spellOngoingAttachmentPath(),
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
    ...operationFailures(mechanics),
  ];
}

function admissionIssue(failure: Failure): SoundlessAreaAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "soundlessArea",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported soundless area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitSoundlessAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "soundlessArea",
  SpellProcedureMechanicsFacts,
  SoundlessAreaInvocation,
  SoundlessAreaAdmissionIssue
> {
  const { mechanics } = source;
  if (
    mechanics.family !== "ongoing_effect" ||
    !mechanics.operations.some(isSoundlessAreaOperation)
  ) {
    return { tag: "notRepresented" };
  }
  const failures = spellProcedureNonEmpty(soundlessAreaFailures(mechanics));
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(failures, admissionIssue),
    };
  }
  const { range } = mechanics;
  const durationTicks = concentrationTicks(mechanics);
  const radiusFeet = pointSphereRadiusFeet(mechanics);
  /* v8 ignore start -- @preserve -- Type refinement only: the failures above already reject every other range, duration and area. */
  if (
    !isFixedDistancePointRange(range) ||
    durationTicks === undefined ||
    radiusFeet === undefined
  ) {
    return { tag: "notRepresented" };
  }
  /* v8 ignore stop -- @preserve */
  const facts: SoundlessAreaFacts = {
    durationTicks,
    rangeFeet: movementFeet(range.feet),
    targeting: {
      kind: "pointOriginSphere",
      radiusFeet: movementFeet(radiusFeet),
    },
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "soundlessArea",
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
          ...mechanics.operations.flatMap((_operation, index) => {
            const ordinal = PositiveInteger(index + 1);
            return [
              spellOngoingOperationPath(ordinal),
              spellOngoingOperationEffectPath(ordinal),
            ];
          }),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) => admitSoundlessArea(spell, ctx, facts),
    },
  };
}

function admitSoundlessArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: SoundlessAreaFacts,
): readonly SoundlessAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).map((slot) => ({
    ...slot.facts,
    ...facts,
    procedure: "soundlessArea",
  }));
}

function resolveSoundlessArea(
  input: SpellProcedureProfileResolveInput<SoundlessAreaInvocation>,
): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !fillsBelongToSpellCastHoles(fills, [
      spellAreaChoiceHoleId(input.invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A soundless area casting uses one table-supplied area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const { areaChoice } = input.fillSet;
  if (areaChoice === undefined) {
    return needsHolesResult(state, subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  if (areaChoice.kind !== "soundlessArea") {
    return invalidResult(
      state,
      "invalidFill",
      "The spell's area is a soundlessArea: its areaId, and the insideIds of the creatures entirely inside it, the caster too if it is one.",
    );
  }
  const invalidReason = soundlessAreaChoiceInvalidReason(state, areaChoice);
  if (invalidReason !== undefined) {
    return invalidResult(state, "invalidFill", invalidReason);
  }
  return resolveSpellActiveEffectCast({
    resolution: input,
    targetIds: [],
    castingResource: { kind: "magicAction" },
    applyEffect: (castState) =>
      stateWithSoundlessArea(
        castState,
        input.actorId,
        areaChoice,
        input.invocation,
      ),
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
}

function soundlessAreaChoiceInvalidReason(
  state: BattleState,
  { areaId, insideIds }: BattleSoundlessAreaChoice,
): string | undefined {
  if (soundlessAreas(state).some((area) => area.areaId === areaId)) {
    return "A soundless area must have a name no other one has.";
  }
  return soundlessAreaInsideIdsIssue(state, insideIds)?.message;
}

// The casting has already ended the caster's earlier Concentration, and with it
// any earlier soundless area of its own.
function stateWithSoundlessArea(
  state: BattleState,
  actorId: CombatantId,
  { areaId, insideIds }: BattleSoundlessAreaChoice,
  invocation: BattleExecutableSpellInvocation<SoundlessAreaInvocation>,
): BattleState {
  return replaceTargetSpellActiveEffect(state, actorId, () => false, {
    kind: "soundlessArea",
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    sourceSpellLevel: spellInvocationEffectiveSpellLevel(invocation),
    areaId,
    insideIds,
    expiresAt: {
      kind: "concentration",
      combatantId: actorId,
      durationTicks: invocation.durationTicks,
    },
  });
}

const SoundlessAreaInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("soundlessArea"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("pointOriginSphere"),
      radiusFeet: MovementFeet,
    }),
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
  }),
);

export const soundlessAreaProfile = {
  procedure: "soundlessArea",
  executionSchema: SoundlessAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: admitSoundlessAreaMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveSoundlessArea,
} satisfies SpellProcedureDeclaration<
  "soundlessArea",
  SoundlessAreaInvocation,
  SpellProcedureMechanicsFacts,
  SoundlessAreaAdmissionIssue
>;
