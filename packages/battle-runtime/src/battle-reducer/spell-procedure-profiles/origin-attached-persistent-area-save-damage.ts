// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
//
// A Concentration Emanation that originates from its caster and moves with
// it. At casting the caster designates creatures it leaves unaffected and
// picks the damage type; every other creature in it has its Speed halved and
// makes a Wisdom save, for half damage on a success, whenever the Emanation
// enters its space, it enters the Emanation, or it ends its turn there, once
// per turn. The table owns where creatures are: it reports who is in the
// Emanation and each trigger.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Spirit Guardians": Action; Self;
//     Concentration up to 10 minutes; 15-foot Emanation; designate creatures
//     to be unaffected; Speed halved in the Emanation; Wisdom save when the
//     Emanation enters a creature's space, a creature enters it, or ends its
//     turn there; 3d8 Radiant (good or neutral) or Necrotic (evil), half on a
//     success; once per turn; +1d8 per slot level above 3.
//   - .references/srd-5.2.1/rules-glossary.md "Emanation [Area of Effect]":
//     it moves with its origin, which isn't in its area unless its creator
//     decides otherwise.
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { DiceExprSchema } from "@dnd/surface/surface/schema";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  OngoingTrigger,
  SpellMechanics,
  UsageLimit,
} from "@dnd/surface/surface/types";
import { Match, Result, Schema } from "effect";

import type {
  BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { supportedDamageAmountExpr } from "../spells-execution-facts.ts";
import { resolveOriginAttachedPersistentAreaAreaHazardSpellAct } from "../spells-resolve-area-effects.ts";
import {
  leveledSpellInvocationOptions,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { sharedOncePerTurnLimitGroup } from "./usage-limit-admission.ts";

type OriginAttachedPersistentAreaSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "originAttached" };
  }
>;
type OriginAttachedPersistentAreaMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type OriginAttachedPersistentAreaOperation =
  OriginAttachedPersistentAreaMechanics["operations"][number];
type OriginAttachedPersistentAreaSaveGate = Extract<
  OriginAttachedPersistentAreaOperation["effect"],
  { readonly kind: "save_gate" }
>;
type OriginAttachedPersistentAreaDamageAmount = Extract<
  OriginAttachedPersistentAreaSaveGate["onFail"],
  { readonly kind: "damage" }
>["amount"];

const ORIGIN_ATTACHED_PERSISTENT_AREA_LEVEL = 3;
const ORIGIN_ATTACHED_PERSISTENT_AREA_RADIUS_FEET = 15;
const ORIGIN_ATTACHED_PERSISTENT_AREA_DURATION_MINUTES = 10;
const ORIGIN_ATTACHED_PERSISTENT_AREA_BASE_DAMAGE_DICE = 3;
const ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_DIE_SIZE = 8;
const ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_DICE_PER_SLOT_LEVEL = 1;
const ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPES = [
  "radiant",
  "necrotic",
] as const;
const ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO = {
  numerator: 1,
  denominator: 2,
} as const;

export const ORIGIN_ATTACHED_PERSISTENT_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "duration",
  "durationTicks",
  "attachment",
  "speedOperation",
  "areaEntersSpaceOperation",
  "enterOperation",
  "endTurnOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
] as const;
type OriginAttachedPersistentAreaFailedFact =
  (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_FAILED_FACTS)[number];
type OriginAttachedPersistentAreaAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  OriginAttachedPersistentAreaFailedFact,
  SpellMechanicsBranchPath
>;
type OriginAttachedPersistentAreaFailure = {
  readonly failedFact: OriginAttachedPersistentAreaFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type OriginAttachedPersistentAreaMechanicsFacts =
  SpellProcedureMechanicsFacts & {
    readonly radiusFeet: MovementFeetType;
    readonly damageAmount: OriginAttachedPersistentAreaDamageAmount;
  };

// The operations in the order the record lists them: Speed, then the three
// save triggers.
const ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES = [
  "speed",
  "areaEntersSpace",
  "enter",
  "endTurn",
] as const;
type OriginAttachedPersistentAreaOperationRole =
  (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES)[number];

const ORIGIN_ATTACHED_PERSISTENT_AREA_CONSUMED_PATHS = [
  spellMechanicsHeaderPath("level"),
  spellMechanicsHeaderPath("school"),
  spellMechanicsHeaderPath("range"),
  spellMechanicsHeaderPath("components"),
  spellMechanicsHeaderPath("duration"),
  spellMechanicsHeaderPath("castingTime"),
  spellMechanicsHeaderPath("family"),
  spellDurationValuePath(),
  spellOngoingAttachmentPath(),
  ...ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES.flatMap((_, index) => [
    spellOngoingOperationPath(PositiveInteger(index + 1)),
    spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
  ]),
] as const;

function originAttachedOperationRole(
  trigger: OngoingTrigger,
): OriginAttachedPersistentAreaOperationRole | null {
  return Match.value(trigger.kind).pipe(
    Match.when("passive", () => "speed" as const),
    Match.when(
      "on_area_moves_into_creature_space",
      () => "areaEntersSpace" as const,
    ),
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
      "on_spatial_manifestation_moves_within_distance_of_creature",
      "on_creature_enters_distance_of_spatial_manifestation",
      "on_creature_ends_turn_within_distance_of_spatial_manifestation",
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

type OriginAttachedPersistentAreaAreaAttachment = Extract<
  OriginAttachedPersistentAreaMechanics["attachment"],
  { readonly kind: "area" }
>;

// The area facts a caster-attached Emanation leaves unset.
function hasNoOtherAreaFacts(
  attachment: OriginAttachedPersistentAreaAreaAttachment,
): boolean {
  return (
    attachment.selection === undefined &&
    attachment.occupantDispositionFilter === undefined &&
    attachment.occupantPerceptionFilter === undefined &&
    attachment.excludedAreas === undefined &&
    attachment.rangeOrigin === undefined
  );
}

function isOriginAttachedArea(
  attachment: OriginAttachedPersistentAreaMechanics["attachment"],
): boolean {
  return (
    attachment.kind === "area" &&
    attachment.origin.kind === "self" &&
    attachment.shape.kind === "emanation" &&
    attachment.shape.radiusFeet ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_RADIUS_FEET &&
    attachment.unaffectedCreatures?.designatedBy === "caster" &&
    hasNoOtherAreaFacts(attachment)
  );
}

function isOriginAttachedSpeedOperation(
  operation: OriginAttachedPersistentAreaOperation | undefined,
): boolean {
  return (
    operation?.usageLimit === undefined &&
    operation?.effect.kind === "set_speed_ratio" &&
    operation.effect.numerator ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO.numerator &&
    operation.effect.denominator ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO.denominator
  );
}

function isOriginAttachedDamageAmount(
  amount: OriginAttachedPersistentAreaDamageAmount,
): boolean {
  if (amount.kind !== "linear_per_level") return false;
  const perLevel = amount.perLevel;
  if (perLevel === undefined) return false;
  return (
    amount.axis === "slot" &&
    amount.startingAtLevel === ORIGIN_ATTACHED_PERSISTENT_AREA_LEVEL &&
    amount.base.dice === ORIGIN_ATTACHED_PERSISTENT_AREA_BASE_DAMAGE_DICE &&
    amount.base.dieSize === ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_DIE_SIZE &&
    [
      amount.base.flat,
      amount.base.spellcastingMod,
      amount.base.abilityModifier,
      perLevel.flat,
      perLevel.dieSize,
    ].every((modifier) => modifier === undefined) &&
    perLevel.dice === ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_DICE_PER_SLOT_LEVEL
  );
}

function isOriginAttachedDamageTypeChoice(
  damageType: Extract<
    OriginAttachedPersistentAreaSaveGate["onFail"],
    { readonly kind: "damage" }
  >["damageType"],
): boolean {
  if (typeof damageType !== "object" || damageType.kind !== "hole") {
    return false;
  }
  const { value } = damageType;
  return (
    typeof value === "object" &&
    value.kind === "choice" &&
    value.options.length ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPES.length &&
    ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPES.every((choice) =>
      value.options.includes(choice),
    )
  );
}

// The operation's effect, when it is a Wisdom save against the caster's spell
// save DC for half damage on a success.
function originAttachedSaveGate(
  operation: OriginAttachedPersistentAreaOperation | undefined,
): OriginAttachedPersistentAreaSaveGate | null {
  const effect = operation?.effect;
  return effect?.kind === "save_gate" &&
    effect.ability === "wis" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "half_damage"
    ? effect
    : null;
}

function originAttachedSaveDamageAmount(
  operation: OriginAttachedPersistentAreaOperation | undefined,
): OriginAttachedPersistentAreaDamageAmount | null {
  const onFail = originAttachedSaveGate(operation)?.onFail;
  if (onFail?.kind !== "damage") return null;
  return isOriginAttachedDamageTypeChoice(onFail.damageType) &&
    isOriginAttachedDamageAmount(onFail.amount)
    ? onFail.amount
    : null;
}

function isOriginAttachedPersistentAreaRepresentation(
  mechanics: SpellMechanics,
): mechanics is OriginAttachedPersistentAreaMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const roles = mechanics.operations.map((operation) =>
    originAttachedOperationRole(operation.trigger),
  );
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      {
        name: "geometry",
        present: isOriginAttachedArea(mechanics.attachment),
      },
      { name: "range", present: mechanics.range.kind === "self" },
      {
        name: "areaEntersSpaceOperation",
        present: roles.includes("areaEntersSpace") && !roles.includes(null),
      },
    ],
  });
}

function originAttachedFailureIf(
  supported: boolean,
  failedFact: OriginAttachedPersistentAreaFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly OriginAttachedPersistentAreaFailure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function originAttachedHeaderFailures(
  mechanics: OriginAttachedPersistentAreaMechanics,
): readonly OriginAttachedPersistentAreaFailure[] {
  const { duration } = mechanics;
  const durationTicks = ongoingAreaSpellDurationTicks(duration);
  return [
    ...originAttachedFailureIf(
      mechanics.level === ORIGIN_ATTACHED_PERSISTENT_AREA_LEVEL,
      "level",
      spellMechanicsHeaderPath("level"),
    ),
    ...originAttachedFailureIf(
      mechanics.castingTime.kind === "action",
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ),
    ...originAttachedFailureIf(
      mechanics.range.kind === "self",
      "range",
      spellMechanicsHeaderPath("range"),
    ),
    ...originAttachedFailureIf(
      duration.kind === "concentration" &&
        duration.upTo.unit === "minute" &&
        duration.upTo.amount ===
          ORIGIN_ATTACHED_PERSISTENT_AREA_DURATION_MINUTES,
      "duration",
      spellDurationValuePath(),
    ),
    ...originAttachedFailureIf(
      durationTicks !== undefined && Result.isSuccess(durationTicks),
      "durationTicks",
      spellDurationValuePath(),
    ),
    ...originAttachedFailureIf(
      isOriginAttachedArea(mechanics.attachment),
      "attachment",
      spellOngoingAttachmentPath(),
    ),
  ];
}

// The operations either hold or fail. They hold when each holds its role, in
// order, and the three saves share one once-per-turn limit; the held check
// carries the damage amount it validated on the first save, which the later
// saves must repeat.
type OriginAttachedOperationCheck =
  | {
      readonly tag: "held";
      readonly damageAmount: OriginAttachedPersistentAreaDamageAmount;
    }
  | {
      readonly tag: "failed";
      readonly failures: ReadonlyNonEmptyArray<OriginAttachedPersistentAreaFailure>;
    };

const ORIGIN_ATTACHED_FIRST_SAVE_INDEX = 1;

function originAttachedOperationCheck(
  operations: readonly OriginAttachedPersistentAreaOperation[],
): OriginAttachedOperationCheck {
  const firstSave = originAttachedFirstSaveCheck(
    operations[ORIGIN_ATTACHED_FIRST_SAVE_INDEX],
  );
  const otherFailures = [
    ...ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES.flatMap((role, index) =>
      index === ORIGIN_ATTACHED_FIRST_SAVE_INDEX
        ? []
        : originAttachedRoleFailures(operations[index], role, index),
    ),
    ...originAttachedExtraOperationFailures(operations),
    ...originAttachedLimitFailures(operations),
  ];
  if (firstSave.tag === "failed") {
    return {
      tag: "failed",
      failures: [firstSave.failure, ...otherFailures],
    };
  }
  const [first, ...rest] = otherFailures;
  return first === undefined
    ? { tag: "held", damageAmount: firstSave.damageAmount }
    : { tag: "failed", failures: [first, ...rest] };
}

function originAttachedFirstSaveCheck(
  operation: OriginAttachedPersistentAreaOperation | undefined,
):
  | {
      readonly tag: "held";
      readonly damageAmount: OriginAttachedPersistentAreaDamageAmount;
    }
  | {
      readonly tag: "failed";
      readonly failure: OriginAttachedPersistentAreaFailure;
    } {
  const damageAmount =
    operation !== undefined &&
    originAttachedOperationRole(operation.trigger) === "areaEntersSpace"
      ? originAttachedSaveDamageAmount(operation)
      : null;
  return damageAmount === null
    ? {
        tag: "failed",
        failure: {
          failedFact: "areaEntersSpaceOperation",
          mechanicsPath: spellOngoingOperationEffectPath(
            PositiveInteger(ORIGIN_ATTACHED_FIRST_SAVE_INDEX + 1),
          ),
        },
      }
    : { tag: "held", damageAmount };
}

// The later saves repeat the first save's amount, so this check only asks
// that each holds its role.
function originAttachedRoleFailures(
  operation: OriginAttachedPersistentAreaOperation | undefined,
  role: OriginAttachedPersistentAreaOperationRole,
  index: number,
): readonly OriginAttachedPersistentAreaFailure[] {
  const holdsRole =
    operation !== undefined &&
    originAttachedOperationRole(operation.trigger) === role &&
    (role === "speed"
      ? isOriginAttachedSpeedOperation(operation)
      : originAttachedSaveDamageAmount(operation) !== null);
  return originAttachedFailureIf(
    holdsRole,
    role === "speed" ? "speedOperation" : `${role}Operation`,
    spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
  );
}

function originAttachedExtraOperationFailures(
  operations: readonly OriginAttachedPersistentAreaOperation[],
): readonly OriginAttachedPersistentAreaFailure[] {
  return operations
    .slice(ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES.length)
    .map(
      (_, index): OriginAttachedPersistentAreaFailure => ({
        failedFact: "operationCount",
        mechanicsPath: spellOngoingOperationPath(
          PositiveInteger(
            ORIGIN_ATTACHED_PERSISTENT_AREA_OPERATION_ROLES.length + index + 1,
          ),
        ),
      }),
    );
}

function originAttachedLimitFailures(
  operations: readonly OriginAttachedPersistentAreaOperation[],
): readonly OriginAttachedPersistentAreaFailure[] {
  const saveOrdinals = [2, 3, 4] as const;
  const limits: readonly (UsageLimit | undefined)[] = saveOrdinals.map(
    (ordinal) => operations[ordinal - 1]?.usageLimit,
  );
  const group = sharedOncePerTurnLimitGroup(limits);
  return group !== null && group.length > 0
    ? []
    : saveOrdinals.map((ordinal) => ({
        failedFact: "oncePerTurnLimitGroup" as const,
        mechanicsPath: spellOngoingOperationPath(PositiveInteger(ordinal)),
      }));
}

function originAttachedAdmissionIssue(
  failure: OriginAttachedPersistentAreaFailure,
): OriginAttachedPersistentAreaAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveDamage",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported moving-Emanation persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function originAttachedUnsupported(
  failures: ReadonlyNonEmptyArray<OriginAttachedPersistentAreaFailure>,
): {
  readonly tag: "unsupported";
  readonly issues: ReadonlyNonEmptyArray<OriginAttachedPersistentAreaAdmissionIssue>;
} {
  return {
    tag: "unsupported",
    issues: spellProcedureMapNonEmpty(failures, originAttachedAdmissionIssue),
  };
}

function admitOriginAttachedPersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: OriginAttachedPersistentAreaMechanicsFacts,
): readonly OriginAttachedPersistentAreaSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly OriginAttachedPersistentAreaSpellInvocation[] => {
      const expr = supportedDamageAmountExpr({
        amount: facts.damageAmount,
        spellLevel: ORIGIN_ATTACHED_PERSISTENT_AREA_LEVEL,
        slotLevel: slot.spellLevel,
      });
      return Number(slot.spellLevel) < ORIGIN_ATTACHED_PERSISTENT_AREA_LEVEL ||
        expr === null
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: {
                kind: "originAttached",
                unaffectedCreatures: "casterDesignatesAtCasting",
                speedRatio: ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO,
              },
              ability: "wis",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "selfOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: durationTicks.success,
              rangeFeet: movementFeet(0),
              damage: {
                expr,
                damageTypeChoices: ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPES,
              },
            },
          ];
    },
  );
}

function originAttachedPersistentAreaMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  OriginAttachedPersistentAreaMechanicsFacts,
  OriginAttachedPersistentAreaSpellInvocation,
  OriginAttachedPersistentAreaAdmissionIssue
> {
  const { mechanics } = source;
  if (!isOriginAttachedPersistentAreaRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const operations = originAttachedOperationCheck(mechanics.operations);
  const [first, ...rest] = originAttachedHeaderFailures(mechanics);
  if (first !== undefined) {
    return originAttachedUnsupported([
      first,
      ...rest,
      ...(operations.tag === "failed" ? operations.failures : []),
    ]);
  }
  if (operations.tag === "failed") {
    return originAttachedUnsupported(operations.failures);
  }
  const { damageAmount } = operations;
  const facts = {
    ...source.spellDefinitionRuleFacts,
    radiusFeet: movementFeet(ORIGIN_ATTACHED_PERSISTENT_AREA_RADIUS_FEET),
    damageAmount,
  } satisfies OriginAttachedPersistentAreaMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
      facts,
      evidence: {
        consumed: [
          ...ORIGIN_ATTACHED_PERSISTENT_AREA_CONSUMED_PATHS,
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        admitOriginAttachedPersistentArea(executionSource, ctx, facts),
    },
  };
}

export function resolveOriginAttachedPersistentAreaAreaHazard(
  input: SpellProcedureProfileResolveInput<OriginAttachedPersistentAreaSpellInvocation>,
): BattleResolutionResult {
  return Match.value(input.invocation).pipe(
    Match.when(
      { lifecycle: { kind: "originAttached" } },
      (invocation): BattleResolutionResult =>
        resolveOriginAttachedPersistentAreaAreaHazardSpellAct({
          input: input.input,
          actorId: input.actorId,
          invocation:
            invocation as BattleOriginAttachedPersistentAreaSaveDamageInvocation,
          fillSet: input.fillSet,
        }),
    ),
    Match.orElse(() =>
      invalidResult(
        input.input.state,
        "unsupportedSubject",
        "Stored procedure does not match the moving-Emanation persistent-area profile.",
      ),
    ),
  );
}

const OriginAttachedPersistentAreaInvocationSchema =
  spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal("persistentAreaSaveDamage"),
      lifecycle: Schema.Struct({
        kind: Schema.Literal("originAttached"),
        unaffectedCreatures: Schema.Literal("casterDesignatesAtCasting"),
        speedRatio: Schema.Struct({
          numerator: Schema.Literal(1),
          denominator: Schema.Literal(2),
        }),
      }),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      ability: Schema.Literal("wis"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("selfOriginEmanation"),
        radiusFeet: MovementFeet,
      }),
      durationTicks: ElapsedTimeTicksSchema,
      rangeFeet: MovementFeet,
      damage: Schema.Struct({
        expr: DiceExprSchema,
        damageTypeChoices: Schema.Tuple([
          Schema.Literal("radiant"),
          Schema.Literal("necrotic"),
        ]),
      }),
      spellCombiningKey: SpellCombiningKeySchema,
    }),
  );

export const originAttachedPersistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  OriginAttachedPersistentAreaSpellInvocation,
  OriginAttachedPersistentAreaMechanicsFacts,
  OriginAttachedPersistentAreaAdmissionIssue
> = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: OriginAttachedPersistentAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: originAttachedPersistentAreaMechanicsAdmission,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveOriginAttachedPersistentAreaAreaHazard,
};
