import { leveledSpellInvocationOptions } from "./profile.ts";

import { optionalProperty } from "../../optional-property.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import { discoverSavingThrowSpellCastActs } from "../saving-throw-metamagic-holes.ts";
import {
  ongoingAreaSpellDurationTicks,
  ongoingAreaSpellFacts,
} from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-grease-ground-hazard unit-feature.metamagic-heightened-save-disadvantage
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
//
// The persistentAreaSaveCondition Spell Procedure Profile: action-time Spell Slot
// casting that creates a one-minute ground-area Difficult Terrain hazard and
// gates Prone application behind Dexterity Saving Throws when the profileShape
// appears, when a creature enters it, and when a creature ends its turn there.
//
// RAW anchors:
//   - SRD 5.2.1 Spells: Grease creates a 10-foot square of Difficult Terrain
//     for 1 minute; creatures standing there when it appears, entering it, or
//     ending their turn there make Dexterity Saving Throws or fall Prone.
//   - UBIQUITOUS_LANGUAGE.md: Difficult Terrain, Saving Throw, Condition,
//     Prone, Magic Action, and Spell Invocation.

import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  OngoingTrigger,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import {
  type BattleSpellAdmissionSource,
  type BattleSpellExecutionSource,
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleResolutionResult,
  type BattleState,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { type CombatantId } from "../../identity.ts";
import { resolvePersistentAreaSaveConditionSpellAct } from "../spells-resolve-save-gates.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import {
  DcSourceSchema,
  MovementFeet,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";
import { Match, Result, Schema } from "effect";
import type {
  SpellMechanicsAdmissionSource,
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
} from "./spell-mechanics-admission.ts";
import { persistentAreaDurationChildPaths } from "./persistent-area-save-evidence.ts";

type PersistentAreaSaveConditionSpellInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "persistentAreaSaveCondition" }
>;

type PersistentAreaSaveConditionMechanics = Extract<
  BattleSpellAdmissionSource["mechanics"],
  { readonly family: "ongoing_effect" }
>;
type PersistentAreaSaveConditionPhase = Extract<
  NonNullable<PersistentAreaSaveConditionMechanics["initialPhase"]>,
  { readonly kind: "save_gate" }
> & {
  readonly ability: "dex";
  readonly attachment: {
    readonly kind: "hole";
    readonly value: {
      readonly kind: "area";
      readonly origin: { readonly kind: "point_within_range" };
      readonly shape: {
        readonly kind: "ground_square";
        readonly sideFeet: 10;
      };
    };
  };
};
type PersistentAreaSaveConditionProfileShape = {
  readonly ability: PersistentAreaSaveConditionPhase["ability"];
  readonly dc: PersistentAreaSaveConditionPhase["dc"];
  readonly sideFeet: MovementFeetType;
};
type OngoingPersistentAreaSaveConditionFacts = NonNullable<
  ReturnType<typeof ongoingAreaSpellFacts>
>;
type PersistentAreaSaveConditionMechanicsFacts = SpellProcedureMechanicsFacts &
  PersistentAreaSaveConditionProfileShape;
type PersistentAreaSaveConditionAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveCondition",
  PersistentAreaSaveConditionFailedFact,
  SpellMechanicsBranchPath
>;

export const PERSISTENT_AREA_SAVE_CONDITION_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "duration",
  "durationTicks",
  "attachment",
  "initialPhase",
  "passiveOperation",
  "enterOperation",
  "endTurnOperation",
  "operationCount",
] as const;
type PersistentAreaSaveConditionFailedFact =
  (typeof PERSISTENT_AREA_SAVE_CONDITION_FAILED_FACTS)[number];

const PERSISTENT_AREA_SAVE_CONDITION_BASE_CONSUMED_PATHS = [
  spellMechanicsHeaderPath("level"),
  spellMechanicsHeaderPath("school"),
  spellMechanicsHeaderPath("range"),
  spellMechanicsHeaderPath("components"),
  spellMechanicsHeaderPath("duration"),
  spellMechanicsHeaderPath("castingTime"),
  spellMechanicsHeaderPath("family"),
  spellDurationValuePath(),
  spellOngoingAttachmentPath(),
  spellOngoingInitialPhasePath(),
  spellOngoingOperationPath(PositiveInteger(1)),
  spellOngoingOperationPath(PositiveInteger(2)),
  spellOngoingOperationPath(PositiveInteger(3)),
  spellOngoingOperationEffectPath(PositiveInteger(1)),
  spellOngoingOperationEffectPath(PositiveInteger(2)),
  spellOngoingOperationEffectPath(PositiveInteger(3)),
] as const;

const PERSISTENT_AREA_SAVE_CONDITION_UNOWNED_PATHS = [] as const;

type PersistentAreaSaveConditionResolveInput =
  SpellProcedureProfileResolveInput<PersistentAreaSaveConditionSpellInvocation>;

const PERSISTENT_AREA_SAVE_CONDITION_LEVEL = 1;
const PERSISTENT_AREA_SAVE_CONDITION_RANGE_FEET = 60;
const PERSISTENT_AREA_SAVE_CONDITION_DURATION_MINUTES = 1;
const PERSISTENT_AREA_SAVE_CONDITION_OPERATION_COUNT = 3;
const PERSISTENT_AREA_SAVE_CONDITION_SIDE_FEET = 10;

type PersistentAreaSaveConditionOperationRole =
  | "passive"
  | "enter"
  | "endTurn"
  | null;

type PersistentAreaSaveConditionOperationOccurrence = {
  readonly operation: PersistentAreaSaveConditionMechanics["operations"][number];
  readonly ordinal: PositiveInteger;
};

type PersistentAreaSaveConditionOperations = {
  readonly passive: PersistentAreaSaveConditionOperationOccurrence | undefined;
  readonly enter: PersistentAreaSaveConditionOperationOccurrence | undefined;
  readonly endTurn: PersistentAreaSaveConditionOperationOccurrence | undefined;
  readonly extraOperations: readonly PersistentAreaSaveConditionOperationOccurrence[];
};

function persistentAreaSaveConditionOperationRole(
  trigger: OngoingTrigger,
): PersistentAreaSaveConditionOperationRole {
  return Match.value(trigger.kind).pipe(
    Match.when("passive", () => "passive" as const),
    Match.when("on_creature_enters_area", () => "enter" as const),
    Match.when("on_creature_ends_turn_in_area", () => "endTurn" as const),
    Match.whenOr(
      "on_effect_starts",
      "attack_outcome",
      "on_caster_deals_damage_to_attachment",
      "on_attached_hit_by_attack_roll",
      "on_attached_turn_start",
      "on_attached_turn_end",
      "on_caster_turn_start",
      "on_caster_turn_end",
      "on_attached_damaged",
      "on_attached_targeted",
      "on_creature_moves",
      "on_creature_starts_turn_in_area",
      "on_creature_ends_turn_within_distance_of_area",
      "on_creature_moves_through_area",
      "on_creature_moves_within_area",
      "on_creature_starts_turn_within_area",
      "on_creature_attempts_magical_escape",
      "on_object_section_destroyed",
      "on_area_moves_into_creature_space",
      "on_spatial_manifestation_moves_within_distance_of_creature",
      "on_creature_enters_distance_of_spatial_manifestation",
      "on_creature_ends_turn_within_distance_of_spatial_manifestation",
      "on_creature_starts_turn_within_distance_of_spatial_manifestation",
      "on_creature_exits_area",
      "on_caster_moves_on_turn",
      "on_structure_collapses",
      "on_caster_spends_action",
      "on_attached_spends_action",
      "on_affected_creature_spends_action",
      "on_creature_studies",
      () => null,
    ),
    Match.exhaustive,
  );
}

function persistentAreaSaveConditionOperations(
  mechanics: PersistentAreaSaveConditionMechanics,
): PersistentAreaSaveConditionOperations {
  const occurrences = mechanics.operations.map(
    (operation, index): PersistentAreaSaveConditionOperationOccurrence => ({
      operation,
      ordinal: PositiveInteger(index + 1),
    }),
  );
  const selected = new Set<PositiveInteger>();
  const select = (
    role: Exclude<PersistentAreaSaveConditionOperationRole, null>,
    effect: (
      operation: PersistentAreaSaveConditionMechanics["operations"][number],
    ) => boolean,
  ): PersistentAreaSaveConditionOperationOccurrence | undefined => {
    const expected = occurrences.find(
      (occurrence) =>
        !selected.has(occurrence.ordinal) &&
        persistentAreaSaveConditionOperationRole(
          occurrence.operation.trigger,
        ) === role &&
        effect(occurrence.operation),
    );
    const occurrence =
      expected ??
      occurrences.find(
        (candidate) =>
          !selected.has(candidate.ordinal) &&
          persistentAreaSaveConditionOperationRole(
            candidate.operation.trigger,
          ) === role,
      );
    if (occurrence !== undefined) selected.add(occurrence.ordinal);
    return occurrence;
  };
  const passive = select(
    "passive",
    (operation) => operation.effect.kind === "area_is_difficult_terrain",
  );
  const enter = select("enter", (operation) =>
    isPersistentAreaSaveConditionEffect(operation.effect),
  );
  const endTurn = select("endTurn", (operation) =>
    isPersistentAreaSaveConditionEffect(operation.effect),
  );
  return {
    passive,
    enter,
    endTurn,
    extraOperations: occurrences.filter(
      (occurrence) => !selected.has(occurrence.ordinal),
    ),
  };
}

function persistentAreaSaveConditionOperationPath(
  occurrence: PersistentAreaSaveConditionOperationOccurrence | undefined,
  fallbackOrdinal: PositiveInteger,
): SpellMechanicsBranchPath {
  return spellOngoingOperationPath(occurrence?.ordinal ?? fallbackOrdinal);
}

function persistentAreaSaveConditionOperationEffectPath(
  occurrence: PersistentAreaSaveConditionOperationOccurrence | undefined,
  fallbackOrdinal: PositiveInteger,
): SpellMechanicsBranchPath {
  return spellOngoingOperationEffectPath(
    occurrence?.ordinal ?? fallbackOrdinal,
  );
}

type PersistentAreaSaveConditionFailure = {
  readonly failedFact: PersistentAreaSaveConditionFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

type PersistentAreaSaveConditionProjection =
  | {
      readonly tag: "unsupported";
      readonly failures: ReadonlyNonEmptyArray<PersistentAreaSaveConditionFailure>;
    }
  | {
      readonly tag: "supported";
      readonly profileShape: PersistentAreaSaveConditionProfileShape;
    };

function persistentAreaSaveConditionFailureIf(
  supported: boolean,
  failedFact: PersistentAreaSaveConditionFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly PersistentAreaSaveConditionFailure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function persistentAreaSaveConditionHeaderFailures(
  mechanics: PersistentAreaSaveConditionMechanics,
  durationTicks: ReturnType<typeof ongoingAreaSpellDurationTicks>,
): readonly PersistentAreaSaveConditionFailure[] {
  return [
    ...persistentAreaSaveConditionFailureIf(
      mechanics.level === PERSISTENT_AREA_SAVE_CONDITION_LEVEL,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...persistentAreaSaveConditionFailureIf(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...persistentAreaSaveConditionFailureIf(
      mechanics.range.kind === "point" &&
        mechanics.range.feet === PERSISTENT_AREA_SAVE_CONDITION_RANGE_FEET,
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...persistentAreaSaveConditionFailureIf(
      mechanics.duration.kind === "timed" &&
        mechanics.duration.value.unit === "minute" &&
        mechanics.duration.value.amount ===
          PERSISTENT_AREA_SAVE_CONDITION_DURATION_MINUTES,
      "duration",
      spellDurationValuePath(),
    ),
    ...persistentAreaDurationChildPaths(mechanics.duration).map(
      (mechanicsPath) => ({ failedFact: "duration" as const, mechanicsPath }),
    ),
    ...persistentAreaSaveConditionFailureIf(
      durationTicks !== undefined && Result.isSuccess(durationTicks),
      "durationTicks",
      spellDurationValuePath(),
    ),
  ];
}

function persistentAreaSaveConditionOperationFailures(
  mechanics: PersistentAreaSaveConditionMechanics,
  operations: PersistentAreaSaveConditionOperations,
): readonly PersistentAreaSaveConditionFailure[] {
  return [
    ...persistentAreaSaveConditionFailureIf(
      operations.passive?.operation.effect.kind === "area_is_difficult_terrain",
      "passiveOperation",
      persistentAreaSaveConditionOperationEffectPath(
        operations.passive,
        PositiveInteger(1),
      ),
    ),
    ...persistentAreaSaveConditionFailureIf(
      operations.enter !== undefined &&
        isPersistentAreaSaveConditionEffect(operations.enter.operation.effect),
      "enterOperation",
      persistentAreaSaveConditionOperationEffectPath(
        operations.enter,
        PositiveInteger(2),
      ),
    ),
    ...persistentAreaSaveConditionFailureIf(
      operations.endTurn !== undefined &&
        isPersistentAreaSaveConditionEffect(
          operations.endTurn.operation.effect,
        ),
      "endTurnOperation",
      persistentAreaSaveConditionOperationEffectPath(
        operations.endTurn,
        PositiveInteger(3),
      ),
    ),
    ...persistentAreaSaveConditionFailureIf(
      mechanics.operations.length ===
        PERSISTENT_AREA_SAVE_CONDITION_OPERATION_COUNT ||
        operations.extraOperations.length > 0,
      "operationCount",
      spellOngoingOperationPath(
        PositiveInteger(mechanics.operations.length + 1),
      ),
    ),
    ...operations.extraOperations.map((occurrence) => ({
      failedFact: "operationCount" as const,
      mechanicsPath: persistentAreaSaveConditionOperationPath(
        occurrence,
        occurrence.ordinal,
      ),
    })),
  ];
}

function persistentAreaSaveConditionSideFeet(
  area: OngoingPersistentAreaSaveConditionFacts["mechanics"]["attachment"]["value"],
): MovementFeetType | null {
  return area.origin.kind === "point_within_range" &&
    area.shape.kind === "ground_square" &&
    area.shape.sideFeet === PERSISTENT_AREA_SAVE_CONDITION_SIDE_FEET
    ? movementFeet(area.shape.sideFeet)
    : null;
}

function persistentAreaSaveConditionSupportedShape(
  phase: PersistentAreaSaveConditionPhase | null,
  sideFeet: MovementFeetType | null,
  durationTicks: ReturnType<typeof ongoingAreaSpellDurationTicks>,
): PersistentAreaSaveConditionProfileShape | null {
  if (
    phase === null ||
    sideFeet === null ||
    durationTicks === undefined ||
    Result.isFailure(durationTicks)
  ) {
    return null;
  }
  return { ability: phase.ability, dc: phase.dc, sideFeet };
}

function persistentAreaSaveConditionProjectionFallbackFailure(
  phase: PersistentAreaSaveConditionPhase | null,
  sideFeet: MovementFeetType | null,
): PersistentAreaSaveConditionFailure {
  if (phase === null) {
    return {
      failedFact: "initialPhase",
      mechanicsPath: spellOngoingInitialPhasePath(),
    };
  }
  if (sideFeet === null) {
    return {
      failedFact: "attachment",
      mechanicsPath: spellOngoingAttachmentPath(),
    };
  }
  return {
    failedFact: "durationTicks",
    mechanicsPath: spellDurationValuePath(),
  };
}

function persistentAreaSaveConditionProjection(
  ongoing: OngoingPersistentAreaSaveConditionFacts,
): PersistentAreaSaveConditionProjection {
  const { mechanics } = ongoing;
  const durationTicks = ongoingAreaSpellDurationTicks(mechanics.duration);
  const operations = persistentAreaSaveConditionOperations(mechanics);
  const phase = isPersistentAreaSaveConditionPhase(mechanics.initialPhase)
    ? mechanics.initialPhase
    : null;
  const sideFeet = persistentAreaSaveConditionSideFeet(
    mechanics.attachment.value,
  );
  const failures = [
    ...persistentAreaSaveConditionHeaderFailures(mechanics, durationTicks),
    ...persistentAreaSaveConditionFailureIf(
      sideFeet !== null,
      "attachment",
      spellOngoingAttachmentPath(),
    ),
    ...persistentAreaSaveConditionFailureIf(
      phase !== null,
      "initialPhase",
      spellOngoingInitialPhasePath(),
    ),
    ...persistentAreaSaveConditionOperationFailures(mechanics, operations),
  ];
  const unsupportedFailures = spellProcedureNonEmpty(failures);
  if (unsupportedFailures !== undefined) {
    return { tag: "unsupported", failures: unsupportedFailures };
  }
  const profileShape = persistentAreaSaveConditionSupportedShape(
    phase,
    sideFeet,
    durationTicks,
  );
  if (profileShape === null) {
    return {
      tag: "unsupported",
      failures: [
        persistentAreaSaveConditionProjectionFallbackFailure(phase, sideFeet),
      ],
    };
  }
  return { tag: "supported", profileShape };
}

function persistentAreaSaveConditionAdmissionIssue(
  failure: PersistentAreaSaveConditionFailure,
): PersistentAreaSaveConditionAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveCondition",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported persistent-area save condition mechanics fact: ${failure.failedFact}.`,
  };
}

function isPersistentAreaSaveConditionRepresentation(
  mechanics: SpellMechanics,
): mechanics is PersistentAreaSaveConditionMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  if (
    mechanics.attachment.kind !== "hole" ||
    mechanics.attachment.value.kind !== "area" ||
    mechanics.attachment.value.shape.kind !== "ground_square"
  ) {
    return false;
  }
  return ![
    mechanics.initialPhase,
    ...mechanics.operations.map(({ effect }) => effect),
  ].some(failedSaveDealsDamage);
}

// A ground square any of whose failed saves also deals damage is another procedure's.
function failedSaveDealsDamage(
  effect:
    | PersistentAreaSaveConditionMechanics["initialPhase"]
    | PersistentAreaSaveConditionMechanics["operations"][number]["effect"],
): boolean {
  return (
    effect?.kind === "save_gate" &&
    effect.onFail.kind === "composite" &&
    effect.onFail.effects.some(({ kind }) => kind === "damage")
  );
}

function admitPersistentAreaSaveCondition(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: PersistentAreaSaveConditionMechanicsFacts,
): readonly PersistentAreaSaveConditionSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  const rangeFeet = spellDefinitionPointRangeFeet(facts.range);
  if (
    durationTicks === undefined ||
    Result.isFailure(durationTicks) ||
    rangeFeet === undefined
  ) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly PersistentAreaSaveConditionSpellInvocation[] => {
      if (Number(slot.spellLevel) < PERSISTENT_AREA_SAVE_CONDITION_LEVEL) {
        return [];
      }
      return [
        {
          ...slot.facts,
          procedure: "persistentAreaSaveCondition",

          ability: facts.ability,
          dc: facts.dc,
          targeting: {
            kind: "pointOriginGroundSquare",
            sideFeet: facts.sideFeet,
          },
          durationTicks: durationTicks.success,
          rangeFeet,
        },
      ];
    },
  );
}

function persistentAreaSaveConditionMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveCondition",
  PersistentAreaSaveConditionMechanicsFacts,
  PersistentAreaSaveConditionSpellInvocation,
  PersistentAreaSaveConditionAdmissionIssue
> {
  if (!isPersistentAreaSaveConditionRepresentation(source.mechanics)) {
    return { tag: "notRepresented" };
  }
  const ongoing = ongoingAreaSpellFacts(source.mechanics);
  if (ongoing === null) {
    return { tag: "notRepresented" };
  }
  const projection = persistentAreaSaveConditionProjection(ongoing);
  if (projection.tag === "unsupported") {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        projection.failures,
        persistentAreaSaveConditionAdmissionIssue,
      ),
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    ...projection.profileShape,
  } satisfies PersistentAreaSaveConditionMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveCondition",
      facts,
      evidence: {
        consumed: [
          ...PERSISTENT_AREA_SAVE_CONDITION_BASE_CONSUMED_PATHS,
          ...spellConsumedMaterialEvidencePaths(ongoing.mechanics.components),
        ],
        unowned: PERSISTENT_AREA_SAVE_CONDITION_UNOWNED_PATHS,
      },
      admit: (executionSource, ctx) =>
        admitPersistentAreaSaveCondition(executionSource, ctx, facts),
    },
  };
}

function isPersistentAreaSaveConditionPhase(
  phase: PersistentAreaSaveConditionMechanics["initialPhase"],
): phase is PersistentAreaSaveConditionPhase {
  return (
    isPersistentAreaSaveConditionEffect(phase) &&
    phase.attachment.kind === "hole" &&
    phase.attachment.value.kind === "area" &&
    phase.attachment.value.origin.kind === "point_within_range" &&
    phase.attachment.value.shape.kind === "ground_square" &&
    phase.attachment.value.shape.sideFeet ===
      PERSISTENT_AREA_SAVE_CONDITION_SIDE_FEET
  );
}

function isPersistentAreaSaveConditionEffect(
  effect:
    | PersistentAreaSaveConditionMechanics["initialPhase"]
    | PersistentAreaSaveConditionMechanics["operations"][number]["effect"]
    | undefined,
): effect is Extract<
  NonNullable<typeof effect>,
  { readonly kind: "save_gate" }
> {
  if (effect?.kind !== "save_gate") return false;
  if (!hasNoPersistentAreaSaveConditionRepeatSaves(effect)) return false;
  if (effect.ability !== "dex") return false;
  if (effect.dc.kind !== "caster_spell_save_dc") return false;
  if (effect.onSuccess.kind !== "none") return false;
  return (
    effect.onFail.kind === "apply_condition" &&
    effect.onFail.condition === "prone"
  );
}

function hasNoPersistentAreaSaveConditionRepeatSaves(
  effect: Extract<
    NonNullable<
      | PersistentAreaSaveConditionMechanics["initialPhase"]
      | PersistentAreaSaveConditionMechanics["operations"][number]["effect"]
    >,
    { readonly kind: "save_gate" }
  >,
): boolean {
  return !("repeatSaves" in effect) || effect.repeatSaves === undefined;
}

function discoverPersistentAreaSaveConditionCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<PersistentAreaSaveConditionSpellInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  return discoverSavingThrowSpellCastActs(state, actorId, invocation);
}

function resolvePersistentAreaSaveCondition(
  input: PersistentAreaSaveConditionResolveInput,
): BattleResolutionResult {
  return resolvePersistentAreaSaveConditionSpellAct({
    input: input.input,
    actorId: input.actorId,
    invocation: input.invocation,
    fillSet: input.fillSet,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
}

const PersistentAreaSaveConditionInvocationSchema =
  spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal("persistentAreaSaveCondition"),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      ability: Schema.Literal("dex"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("pointOriginGroundSquare"),
        sideFeet: MovementFeet,
      }),
      durationTicks: ElapsedTimeTicksSchema,
      rangeFeet: MovementFeet,
      spellCombiningKey: SpellCombiningKeySchema,
    }),
  );
export const persistentAreaSaveConditionProfile = {
  procedure: "persistentAreaSaveCondition",
  executionSchema: PersistentAreaSaveConditionInvocationSchema,
  casterRequirements: (facts) => ({
    spellAttackBonus: "unused",
    spellSaveDc:
      facts.dc.kind === "caster_spell_save_dc" ? "required" : "unused",
  }),
  admitMechanics: persistentAreaSaveConditionMechanicsAdmission,
  discoverCastAct: discoverPersistentAreaSaveConditionCastAct,
  resolve: resolvePersistentAreaSaveCondition,
} satisfies SpellProcedureDeclaration<
  "persistentAreaSaveCondition",
  PersistentAreaSaveConditionSpellInvocation,
  PersistentAreaSaveConditionMechanicsFacts,
  PersistentAreaSaveConditionAdmissionIssue
>;
