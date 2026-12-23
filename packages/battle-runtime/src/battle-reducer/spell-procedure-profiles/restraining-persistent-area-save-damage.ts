import { leveledSpellInvocationOptions } from "./profile.ts";

import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-restraining-area-save-damage
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RESTRAINING_AREA_SAVE_DAMAGE
//
// Black Tentacles: action-time Spell Slot casting creates a caster-owned
// Concentration area on the ground. The runtime owns Spell Slot spending,
// Concentration duration, whether the caster sees the ground it picks,
// caller-supplied area identity, the Difficult Terrain projection, the
// Strength Saving Throw with its Bludgeoning damage and Restrained condition,
// the once-per-turn save ledger, and the Strength (Athletics) escape. The
// table owns spatial membership and geometry.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Black Tentacles":
//     Action; 90 feet; Concentration up to 1 minute; "a 20-foot square on
//     ground that you can see within range"; Difficult Terrain; a Strength
//     save for each creature in the area, one that enters it or ends its turn
//     there, once per turn, or "it takes 3d6 Bludgeoning damage, and it has
//     the Restrained condition until the spell ends"; "A Restrained creature
//     can take an action to make a Strength (Athletics) check against your
//     spell save DC, ending the condition on itself on a success."
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Slot, Concentration, Area of
//     Effect, Difficult Terrain, Restrained, Saving Throw, Ability Check.

import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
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
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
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

type RestrainingAreaInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly hazard: { readonly kind: "damageAndRestrained" };
  }
>;
type OngoingOperation = SpellOngoingMechanics["operations"][number];
type SaveGateEffect =
  | Extract<OngoingOperation["effect"], { readonly kind: "save_gate" }>
  | Extract<
      NonNullable<SpellOngoingMechanics["initialPhase"]>,
      { readonly kind: "save_gate" }
    >;
type FailedSaveComponent = Extract<
  SaveGateEffect["onFail"],
  { readonly kind: "composite" }
>["effects"][number];

export const RESTRAINING_PERSISTENT_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "attachment",
  "initialSave",
  "authoredConditionalMechanics",
  "terrainOperation",
  "enterOperation",
  "endTurnOperation",
  "escapeOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
] as const;
type FailedFact = (typeof RESTRAINING_PERSISTENT_AREA_FAILED_FACTS)[number];
type Failure = {
  readonly failedFact: FailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type AdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  FailedFact,
  SpellMechanicsBranchPath
>;
type ExecutionFacts = {
  readonly durationTicks: ElapsedTimeTicks;
  readonly rangeFeet: MovementFeetType;
  readonly sideFeet: MovementFeetType;
};

const LEVEL = 4;
const RANGE_FEET = 90;
const SIDE_FEET = 20;
const DURATION_MINUTES = 1;
const DAMAGE = { dice: 3, dieSize: 6 } as const;
const SAVE_GATE_FIELDS = [
  "kind",
  "attachment",
  "ability",
  "dc",
  "onFail",
  "onSuccess",
] as const satisfies readonly (keyof SaveGateEffect)[];

function failureUnless(
  supported: boolean,
  failedFact: FailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): readonly Failure[] {
  return supported ? [] : [{ failedFact, mechanicsPath }];
}

function isCrushingDamage(effect: FailedSaveComponent): boolean {
  return (
    effect.kind === "damage" &&
    effect.damageType === "bludgeoning" &&
    effect.amount.kind === "fixed" &&
    effect.amount.expr.dice === DAMAGE.dice &&
    effect.amount.expr.dieSize === DAMAGE.dieSize &&
    (effect.amount.expr.flat ?? 0) === 0
  );
}

function restrainsUntilSpellEnds(effect: FailedSaveComponent): boolean {
  return (
    effect.kind === "apply_condition" &&
    effect.condition === "restrained" &&
    effect.duration === "spell_duration"
  );
}

function isDamageAndRestraint(onFail: SaveGateEffect["onFail"]): boolean {
  return (
    onFail.kind === "composite" &&
    onFail.effects.length === 2 &&
    onFail.effects.some(isCrushingDamage) &&
    onFail.effects.some(restrainsUntilSpellEnds)
  );
}

function isRestrainingSave(
  effect:
    | OngoingOperation["effect"]
    | SpellOngoingMechanics["initialPhase"]
    | undefined,
): boolean {
  return (
    effect?.kind === "save_gate" &&
    effect.ability === "str" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "none" &&
    isDamageAndRestraint(effect.onFail)
  );
}

function isInitialRestrainingSave(
  initialPhase: SpellOngoingMechanics["initialPhase"],
): boolean {
  return (
    initialPhase?.kind === "save_gate" &&
    spellHasOnlyNamedFields(initialPhase, [
      ...SAVE_GATE_FIELDS,
      "usageLimit",
    ]) &&
    isGroundSquare(initialPhase.attachment) &&
    isRestrainingSave(initialPhase)
  );
}

function isRecurringRestrainingSave(
  operation: OngoingOperation | undefined,
): boolean {
  return (
    operation?.effect.kind === "save_gate" &&
    operation.predicate === undefined &&
    operation.targetLimit === undefined &&
    spellHasOnlyNamedFields(operation.effect, SAVE_GATE_FIELDS) &&
    operation.effect.attachment === undefined &&
    isRestrainingSave(operation.effect)
  );
}

function isPlainDifficultTerrain(
  operation: OngoingOperation | undefined,
): boolean {
  return (
    operation?.effect.kind === "area_is_difficult_terrain" &&
    spellOngoingOperationUnsupportedFacts(operation).length === 0
  );
}

function isAthleticsCheckToEndRestraint(
  effect: OngoingOperation["effect"],
): boolean {
  return (
    effect.kind === "ability_check_gate" &&
    effect.ability === "str" &&
    effect.skill === "athletics" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onFail === undefined &&
    effect.onPass.kind === "remove_condition" &&
    effect.onPass.condition === "restrained"
  );
}

function isRestrainedCreaturesAction({
  trigger,
  predicate,
}: OngoingOperation): boolean {
  return (
    trigger.kind === "on_affected_creature_spends_action" &&
    trigger.cost.kind === "action" &&
    predicate?.kind === "has_condition" &&
    predicate.condition === "restrained"
  );
}

function isRestrainedCreatureActionEscape(
  operation: OngoingOperation | undefined,
): boolean {
  return (
    operation !== undefined &&
    isRestrainedCreaturesAction(operation) &&
    operation.targetLimit === undefined &&
    operation.usageLimit === undefined &&
    isAthleticsCheckToEndRestraint(operation.effect)
  );
}

function isGroundSquare(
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
    area.shape.kind === "ground_square" &&
    area.shape.sideFeet === SIDE_FEET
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
  {
    trigger: "passive",
    failedFact: "terrainOperation",
    supports: isPlainDifficultTerrain,
  },
  {
    trigger: "on_creature_enters_area",
    failedFact: "enterOperation",
    supports: isRecurringRestrainingSave,
  },
  {
    trigger: "on_creature_ends_turn_in_area",
    failedFact: "endTurnOperation",
    supports: isRecurringRestrainingSave,
  },
  {
    trigger: "on_affected_creature_spends_action",
    failedFact: "escapeOperation",
    supports: isRestrainedCreatureActionEscape,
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

// "A creature makes that save only once per turn": the save as the tentacles
// appear, on entering and on ending a turn there share one limit.
function usageLimitFailures(
  mechanics: SpellOngoingMechanics,
  occurrences: readonly SpellOngoingOperationOccurrence[],
): readonly Failure[] {
  const { initialPhase } = mechanics;
  const recurringSaves = areaOperations(occurrences).filter(
    ({ role }) => role.supports === isRecurringRestrainingSave,
  );
  const sharedLimitGroup = sharedOncePerTurnLimitGroup([
    initialPhase?.kind === "save_gate" ? initialPhase.usageLimit : undefined,
    ...recurringSaves.map(({ occurrence }) => occurrence?.operation.usageLimit),
  ]);
  if (sharedLimitGroup !== null) return [];
  return [
    spellOngoingInitialPhasePath(),
    ...recurringSaves.map(({ ordinal }) => spellOngoingOperationPath(ordinal)),
  ].map((mechanicsPath) => ({
    failedFact: "oncePerTurnLimitGroup" as const,
    mechanicsPath,
  }));
}

// Any two of the ground square, the restraining save and the escape are this
// procedure, so a changed fact is reported instead of silently unclaimed.
function isRepresented(
  mechanics: SpellMechanics,
): mechanics is SpellOngoingMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const { operations } = mechanics;
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      { name: "groundSquare", present: isGroundSquare(mechanics.attachment) },
      {
        name: "restrainingSave",
        present:
          isRestrainingSave(mechanics.initialPhase) ||
          operations.some(isRecurringRestrainingSave),
      },
      {
        name: "actionEscape",
        present: operations.some(isRestrainedCreatureActionEscape),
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
    message: `Unsupported restraining persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitRestrainingPersistentAreaMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SpellProcedureMechanicsFacts,
  RestrainingAreaInvocation,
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
      isGroundSquare(mechanics.attachment),
      "attachment",
      spellOngoingAttachmentPath(),
    ),
    ...failureUnless(
      isInitialRestrainingSave(mechanics.initialPhase),
      "initialSave",
      spellOngoingInitialPhasePath(),
    ),
    ...operationFailures(occurrences),
    ...usageLimitFailures(mechanics, occurrences),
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
    sideFeet: movementFeet(SIDE_FEET),
  };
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
        admitRestrainingPersistentArea(spell, ctx, executionFacts),
    },
  };
}

function admitRestrainingPersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: ExecutionFacts,
): readonly RestrainingAreaInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly RestrainingAreaInvocation[] =>
      Number(slot.spellLevel) < LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: { kind: "stationary" },
              hazard: { kind: "damageAndRestrained" },
              ability: "str",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "pointOriginGroundSquare",
                sideFeet: facts.sideFeet,
              },
              durationTicks: facts.durationTicks,
              rangeFeet: facts.rangeFeet,
              damage: { expr: DAMAGE, damageType: "bludgeoning" },
            },
          ],
  );
}

const RestrainingPersistentAreaInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({ kind: Schema.Literal("stationary") }),
    hazard: Schema.Struct({ kind: Schema.Literal("damageAndRestrained") }),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    ability: Schema.Literal("str"),
    dc: DcSourceSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("pointOriginGroundSquare"),
      sideFeet: MovementFeet,
    }),
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: Schema.Literal("bludgeoning"),
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const restrainingPersistentAreaSaveDamageProfile = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: RestrainingPersistentAreaInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitRestrainingPersistentAreaMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveStationaryPersistentAreaAreaHazard,
} satisfies SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  RestrainingAreaInvocation,
  SpellProcedureMechanicsFacts,
  AdmissionIssue
>;
