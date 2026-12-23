import { leveledSpellInvocationOptions } from "./profile.ts";

import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-wall-area-save-damage
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WALL_AREA_SAVE_DAMAGE
//
// Wall of Fire: action-time Spell Slot casting creates a caster-owned
// Concentration area, a straight or a ringed wall. The runtime owns Spell Slot
// spending, Concentration duration, caller-supplied area identity, the
// Dexterity Saving Throw as the wall appears, the Fire damage without a save
// for a creature that enters the wall or ends its turn by it, and the limit of
// one such damage a turn (ASSUMPTIONS.md A152). The table owns the wall's
// place and shape, which of its sides burns, and who is in it or near that
// side. It also knows that the wall is opaque when it says who sees whom.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Wall of Fire":
//     Action; 120 feet; Concentration up to 1 minute; a wall up to 60 feet
//     long, or a ring up to 20 feet in diameter, 20 feet high and 1 foot
//     thick; opaque; a Dexterity save when it appears, 5d8 Fire damage or
//     half; "5d8 Fire damage to each creature that ends its turn within 10
//     feet of that side or inside the wall. A creature takes the same damage
//     when it enters the wall for the first time on a turn or ends its turn
//     there"; +1d8 per slot level above 4.
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Slot, Concentration, Area of
//     Effect, Saving Throw, Damage Type.

import { PositiveInteger, movementFeet } from "@dnd/shared/types";
import { DiceExprSchema } from "@dnd/surface/surface/schema";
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
import type {
  AreaShapeDescriptor,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  PointOriginWallTargetingSchema,
} from "../codec-building-blocks.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import {
  slotLinearDamageAmountExpr,
  type SlotLinearDamageAmount,
} from "../spells-execution-facts.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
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
  spellHasOnlyNamedFields,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
  type SpellOngoingMechanics,
} from "./spell-mechanics-admission.ts";
import { resolveStationaryPersistentAreaAreaHazard } from "./stationary-persistent-area-save-damage.ts";
import { sharedOncePerTurnLimitGroup } from "./usage-limit-admission.ts";

type WallAreaInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly hazard: { readonly kind: "damageWithoutSaveAfterAppearance" };
  }
>;
type OngoingOperation = SpellOngoingMechanics["operations"][number];
type InitialPhase = SpellOngoingMechanics["initialPhase"];
type InitialSaveGate = Extract<
  NonNullable<InitialPhase>,
  { readonly kind: "save_gate" }
>;
type AreaShape = Extract<
  SpellOngoingMechanics["attachment"],
  { readonly kind: "area" }
>["shape"];

export const WALL_PERSISTENT_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "attachment",
  "initialSave",
  "authoredConditionalMechanics",
  "opaqueOperation",
  "enterOperation",
  "endTurnOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
] as const;
type FailedFact = (typeof WALL_PERSISTENT_AREA_FAILED_FACTS)[number];
type Failure = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type AdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  FailedFact,
  SpellMechanicsBranchPath
>;

const LEVEL = 4;
const RANGE_FEET = 120;
const DURATION_MINUTES = 1;
const MAX_LENGTH_FEET = 60;
const MAX_RING_DIAMETER_FEET = 20;
const MAX_HEIGHT_FEET = 20;
const THICKNESS_FEET = 1;
const DAMAGING_SIDE_REACH_FEET = 10;
const DAMAGE = {
  kind: "linear_per_level",
  axis: "slot",
  base: { dice: 5, dieSize: 8 },
  perLevel: { dice: 1 },
  startingAtLevel: LEVEL,
} as const satisfies SlotLinearDamageAmount;
const INITIAL_SAVE_FIELDS = [
  "kind",
  "attachment",
  "ability",
  "dc",
  "onFail",
  "onSuccess",
] as const satisfies readonly (keyof InitialSaveGate)[];

function failureUnless(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly Failure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function isWallDamageAmount(
  amount: Extract<
    InitialSaveGate["onFail"],
    { readonly kind: "damage" }
  >["amount"],
): boolean {
  return (
    amount.kind === DAMAGE.kind &&
    amount.axis === DAMAGE.axis &&
    amount.startingAtLevel === DAMAGE.startingAtLevel &&
    amount.base.dice === DAMAGE.base.dice &&
    amount.base.dieSize === DAMAGE.base.dieSize &&
    (amount.base.flat ?? 0) === 0 &&
    isOneDiePerSlotLevel(amount.perLevel)
  );
}

function isOneDiePerSlotLevel(
  perLevel: SlotLinearDamageAmount["perLevel"],
): boolean {
  return (
    perLevel !== undefined &&
    spellHasOnlyNamedFields(perLevel, ["dice"]) &&
    perLevel.dice === DAMAGE.perLevel.dice
  );
}

function isWallDamage(
  effect: OngoingOperation["effect"] | InitialSaveGate["onFail"],
): boolean {
  return (
    effect.kind === "damage" &&
    spellHasOnlyNamedFields(effect, ["kind", "damageType", "amount"]) &&
    effect.damageType === "fire" &&
    isWallDamageAmount(effect.amount)
  );
}

function isAppearanceSave(phase: InitialPhase): boolean {
  return (
    phase?.kind === "save_gate" &&
    phase.ability === "dex" &&
    phase.dc.kind === "caster_spell_save_dc" &&
    phase.onSuccess.kind === "half_damage" &&
    isWallDamage(phase.onFail)
  );
}

function isWallAppearanceSave(phase: InitialPhase): boolean {
  return (
    phase?.kind === "save_gate" &&
    spellHasOnlyNamedFields(phase, INITIAL_SAVE_FIELDS) &&
    isWallAttachment(phase.attachment) &&
    isAppearanceSave(phase)
  );
}

function isDamageWithoutSave(operation: OngoingOperation | undefined): boolean {
  return (
    operation !== undefined &&
    operation.predicate === undefined &&
    operation.targetLimit === undefined &&
    isWallDamage(operation.effect)
  );
}

function isOpaque(operation: OngoingOperation | undefined): boolean {
  return (
    operation?.effect.kind === "block_line_of_sight" &&
    spellOngoingOperationUnsupportedFacts(operation).length === 0
  );
}

// "Within 10 feet of that side or inside the wall": the side the caster chose.
function isDamageByChosenSide(
  operation: OngoingOperation | undefined,
): boolean {
  return (
    operation?.trigger.kind ===
      "on_creature_ends_turn_within_distance_of_area" &&
    operation.trigger.distanceFeet === DAMAGING_SIDE_REACH_FEET &&
    operation.trigger.side === "chosen_at_casting" &&
    isDamageWithoutSave(operation)
  );
}

function isStraightWall(shape: AreaShapeDescriptor): boolean {
  return (
    shape.kind === "wall_volume" &&
    shape.maxLengthFeet === MAX_LENGTH_FEET &&
    shape.maxHeightFeet === MAX_HEIGHT_FEET &&
    shape.thicknessFeet === THICKNESS_FEET
  );
}

function isRingedWall(shape: AreaShapeDescriptor): boolean {
  return (
    shape.kind === "wall_ring" &&
    shape.maxDiameterFeet === MAX_RING_DIAMETER_FEET &&
    shape.maxHeightFeet === MAX_HEIGHT_FEET &&
    shape.thicknessFeet === THICKNESS_FEET
  );
}

function isWallShape(shape: AreaShape): boolean {
  return (
    shape.kind === "choice" &&
    shape.options.length === 2 &&
    shape.options.some(isStraightWall) &&
    shape.options.some(isRingedWall)
  );
}

function isWallAttachment(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const admission = admitSpellAreaAttachment(attachment, [], []);
  if (admission.tag === "rejected") return false;
  const area =
    admission.attachment.kind === "hole"
      ? admission.attachment.value
      : admission.attachment;
  return area.origin.kind === "point_within_range" && isWallShape(area.shape);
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
      isRange(mechanics.range),
      "range",
      spellMechanicsHeaderPath("range"),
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

function isRange(range: SpellMechanics["range"]): boolean {
  return range.kind === "point" && range.feet === RANGE_FEET;
}

function durationFailures(
  duration: SpellMechanics["duration"],
): readonly Failure[] {
  return [
    ...failureUnless(
      duration.kind === "concentration" &&
        duration.upTo.unit === "minute" &&
        duration.upTo.amount === DURATION_MINUTES,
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

const OPERATION_ROLES = [
  { trigger: "passive", failedFact: "opaqueOperation", supports: isOpaque },
  {
    trigger: "on_creature_enters_area",
    failedFact: "enterOperation",
    supports: isDamageWithoutSave,
  },
  {
    trigger: "on_creature_ends_turn_within_distance_of_area",
    failedFact: "endTurnOperation",
    supports: isDamageByChosenSide,
  },
] as const satisfies readonly {
  readonly trigger: OngoingOperation["trigger"]["kind"];
  readonly failedFact: FailedFact;
  readonly supports: (operation: OngoingOperation | undefined) => boolean;
}[];

type AreaOperation = {
  readonly role: (typeof OPERATION_ROLES)[number];
  readonly occurrence: SpellOngoingOperationOccurrence | undefined;
  /** Where the operation is, or where this spell authors it when it is missing. */
  readonly ordinal: PositiveInteger;
};

function areaOperations(
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly AreaOperation[] {
  return OPERATION_ROLES.map((role, index) => {
    const occurrence = occurrences.find(
      ({ operation }) => operation.trigger.kind === role.trigger,
    );
    return {
      role,
      occurrence,
      ordinal: occurrence?.ordinal ?? PositiveInteger(index + 1),
    };
  });
}

function operationFailures(
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly Failure[] {
  const operations = areaOperations(occurrences);
  return [
    ...operations.flatMap(({ role, occurrence, ordinal }) =>
      failureUnless(
        role.supports(occurrence?.operation),
        role.failedFact,
        spellOngoingOperationEffectPath(ordinal),
      ),
    ),
    ...occurrences
      .filter(
        (candidate) =>
          !operations.some(({ occurrence }) => occurrence === candidate),
      )
      .map(
        ({ ordinal }): Failure => ({
          failedFact: "operationCount",
          mechanicsPath: spellOngoingOperationPath(ordinal),
        }),
      ),
  ];
}

// "For the first time on a turn or ends its turn there": entering the wall and
// ending a turn by it share one limit, which the appearance save is outside.
function usageLimitFailures(
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly Failure[] {
  const damaging = areaOperations(occurrences).filter(
    ({ role }) => role.supports !== isOpaque,
  );
  return sharedOncePerTurnLimitGroup(
    damaging.map(({ occurrence }) => occurrence?.operation.usageLimit),
  ) === null
    ? damaging.map(({ ordinal }) => ({
        failedFact: "oncePerTurnLimitGroup" as const,
        mechanicsPath: spellOngoingOperationPath(ordinal),
      }))
    : [];
}

// Any two of the wall, the appearance save and the damage without a save are
// this procedure, so a changed fact is reported instead of silently unclaimed.
function isRepresented(
  mechanics: SpellMechanics,
): mechanics is SpellOngoingMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      { name: "wall", present: isWallAttachment(mechanics.attachment) },
      {
        name: "appearanceSave",
        present: isAppearanceSave(mechanics.initialPhase),
      },
      {
        name: "damageWithoutSave",
        present: mechanics.operations.some(isDamageWithoutSave),
      },
    ],
  });
}

function admissionIssue(failure: Failure): AdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveDamage",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported wall persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitWallPersistentAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SpellProcedureMechanicsFacts,
  WallAreaInvocation,
  AdmissionIssue
> {
  const { mechanics } = source;
  if (!isRepresented(mechanics)) return { tag: "notRepresented" };
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  const durationTicks = ongoingAreaSpellDurationTicks(mechanics.duration);
  const failures = spellProcedureNonEmpty([
    ...headerFailures(mechanics),
    ...durationFailures(mechanics.duration),
    ...failureUnless(
      isWallAttachment(mechanics.attachment),
      "attachment",
      spellOngoingAttachmentPath(),
    ),
    ...failureUnless(
      isWallAppearanceSave(mechanics.initialPhase),
      "initialSave",
      spellOngoingInitialPhasePath(),
    ),
    ...operationFailures(occurrences),
    ...usageLimitFailures(occurrences),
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
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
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
          spellOngoingInitialPhasePath(),
          ...occurrences.flatMap(({ ordinal }) => [
            spellOngoingOperationPath(ordinal),
            spellOngoingOperationEffectPath(ordinal),
          ]),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        admitWallPersistentArea(spell, ctx, durationTicks.success),
    },
  };
}

function admitWallPersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  durationTicks: ElapsedTimeTicks,
): readonly WallAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly WallAreaInvocation[] =>
      Number(slot.spellLevel) < LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: { kind: "stationary" },
              hazard: { kind: "damageWithoutSaveAfterAppearance" },
              ability: "dex",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "pointOriginWall",
                maxLengthFeet: movementFeet(MAX_LENGTH_FEET),
                maxRingDiameterFeet: movementFeet(MAX_RING_DIAMETER_FEET),
                maxHeightFeet: movementFeet(MAX_HEIGHT_FEET),
                thicknessFeet: movementFeet(THICKNESS_FEET),
                opaque: true,
                damagingSideReachFeet: movementFeet(DAMAGING_SIDE_REACH_FEET),
              },
              durationTicks,
              rangeFeet: movementFeet(RANGE_FEET),
              damage: {
                expr: slotLinearDamageAmountExpr({
                  amount: DAMAGE,
                  spellLevel: LEVEL,
                  slotLevel: slot.spellLevel,
                }),
                damageType: "fire",
              },
            },
          ],
  );
}

const WallPersistentAreaInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({ kind: Schema.Literal("stationary") }),
    hazard: Schema.Struct({
      kind: Schema.Literal("damageWithoutSaveAfterAppearance"),
    }),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    targeting: PointOriginWallTargetingSchema,
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: Schema.Literal("fire"),
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const wallPersistentAreaSaveDamageProfile = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: WallPersistentAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitWallPersistentAreaMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveStationaryPersistentAreaAreaHazard,
} satisfies SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  WallAreaInvocation,
  SpellProcedureMechanicsFacts,
  AdmissionIssue
>;
