import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
} from "./profile.ts";

import { optionalProperty } from "../../optional-property.ts";
import {
  completeSpellActiveEffectCast,
  maybeOpenConfiguredSpellCastReactionWindow,
} from "../spell-active-effect-resolution.ts";
import type { BattleSpellExecutionSource } from "../../battle-state-execution.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.scalar-buff
import { DiceExprSchema } from "@dnd/surface/surface/schema";
import {
  ArmorClassDeltaSchema,
  ArmorClassSchema,
  armorClass,
  armorClassDelta,
  type ArmorClassDelta,
} from "@dnd/shared-algebras/armor-class-algebra";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-stored-concentration-full-duration
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SCALAR_BUFF_ACTIVE_EFFECTS
import {
  isEffectAtom,
  topLevelSpellCastingTime,
} from "@dnd/surface/surface/types";
import type {
  Attachment,
  AreaDirectEffectAtom,
  DamageType,
  DiceAmount,
  DiceExpr,
  DiceExprDelta,
  EffectAtom,
  OngoingEffect,
  OngoingEffectMechanicsOperation,
  SpellLevel,
  SpellMechanics,
  TargetSelection,
} from "@dnd/surface/surface/types";
import {
  movementDeltaFeet,
  movementFeet,
  NonNegativeInteger,
  PositiveInteger,
  HP,
  Hp,
  type NonNegativeInteger as NonNegativeIntegerType,
  type PositiveInteger as PositiveIntegerType,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
  type HP as HPType,
} from "@dnd/shared/types";
import { BATTLE_SPECIAL_SPEED_KINDS } from "../../battle-subjects.ts";
import {
  type BattleActDiscoveryCandidate,
  type BattleActiveEffectExpiration,
  type BattleCreatureState,
  type BattleExecutableSpellInvocation,
  type BattleHole,
  type BattleTemporaryHitPointChoiceHole,
  type BattleResolutionResult,
  type BattleState,
  type HealingSpellActionCost,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  CombatantId,
  type BattleProcedureExecutionRef,
} from "../../identity.ts";
import { BattleActiveEffectExpirationSchema } from "../../active-effect/codecs.ts";
import { battleCreatureWithSpellActiveEffects } from "../../active-effect/lifecycle.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  allocateBattleEffectOccurrencesForCreature,
} from "../../effect-execution-ref.ts";
import { creatureWithOtherTemporaryHitPoints } from "../../active-effect/assumed-form.ts";
import { battleWithCreature } from "../battle-with-creature.ts";
import { applyHitPointMaximumIncrease } from "../damage-apply.ts";
import {
  battleStateWithFlySpeedGrantEndFallCleanupFrames,
  grantedFlightEndFallCleanupFramesForExpiredEffects,
} from "../granted-flight-end-fall-cleanup.ts";
import {
  needsHolesResult,
  spellSelectionResolution,
} from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { ATTACK_TARGET_HOLE_ID } from "../battle-runtime-protocol.ts";
import { scalarBuffTemporaryHitPointsAmount } from "../spell-effects.ts";
import {
  readiedSpellAct,
  spellCastSelectionSubject,
  targetListSpellUsesTargetListHole,
} from "../spells-discovery.ts";
import { isScalarBuffTargetListInvocation } from "../spells-invocation-guards.ts";
import {
  spellScalarBuffRollHole,
  validateScalarBuffTemporaryHitPointsFill,
} from "../spells-damage-fills.ts";
import {
  scalarBuffSpellActionCost,
  scalarBuffSpellRangeFeet,
} from "../spells-profiles-support.ts";
import { scalarBuffSpellTargetSelection } from "../spells-resolve-target-selection.ts";
import {
  spellTargetHole,
  spellTargetListHole,
  spellTargetListHoleId,
} from "../spells-targeting.ts";
import type {
  SpellAdmissionContext,
  SpellProcedureDeclaration,
  SpellProcedureProfileResolveInput,
} from "./profile.ts";

import { Match, Schema } from "effect";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import {
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
} from "./profile.ts";
import {
  DamageTypeSchema,
  MovementDeltaFeet,
  MovementFeet,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
} from "../codec-building-blocks.ts";
import { discoverSubtleSpellMetamagicSelections } from "../metamagic.ts";
import {
  SpellCombiningKeySchema,
  type SpellCombiningKey,
} from "../../procedure-execution/spell-combining-key.ts";
import {
  admitSpellAreaAttachment,
  admitSpellTargetAttachment,
  isSpellCanonicalDurationValue,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellDurationChildCoordinates,
  spellDurationChildPath,
  spellDurationEvidencePaths,
  spellDurationTicksFromCanonicalValue,
  spellConsumedMaterialEvidencePaths,
  spellProcedureHasRedundantSignature,
  spellProcedureHasCompleteSignature,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
  spellPositiveIntegerFromSurface,
  spellSlotLevelFromSurface,
  type SpellAttachmentRejection,
  type SpellMechanicsAdmissionSource,
  type SpellCanonicalDurationValue,
  type SpellOngoingOperationOccurrence,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";

type ScalarBuffInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "scalarBuff" }
>;

const ScalarBuffActiveEffectTemplateSchema = Schema.Union([
  Schema.Struct({
    sourceCombatantId: CombatantId,
    kind: Schema.Literal("speedModifier"),
    change: Schema.Struct({
      kind: Schema.Literal("delta"),
      deltaFeet: MovementDeltaFeet,
    }),
    overlap: Schema.Struct({
      kind: Schema.Literal("sameSpell"),
      spellCombiningKey: SpellCombiningKeySchema,
    }),
    expiresAt: BattleActiveEffectExpirationSchema,
    ...BattleEffectOccurrenceTemplateSchemaFields,
  }),
  Schema.Struct({
    sourceCombatantId: CombatantId,
    kind: Schema.Literal("specialSpeedGrant"),
    speedKind: Schema.Literals([
      BATTLE_SPECIAL_SPEED_KINDS[0],
      BATTLE_SPECIAL_SPEED_KINDS[1],
    ]),
    speed: Schema.Struct({ kind: Schema.Literal("equalToSpeed") }),
    hover: Schema.Literal(false),
    expiresAt: BattleActiveEffectExpirationSchema,
    ...BattleEffectOccurrenceTemplateSchemaFields,
  }),
  Schema.Struct({
    sourceCombatantId: CombatantId,
    kind: Schema.Literal("specialSpeedGrant"),
    speedKind: Schema.Literal(BATTLE_SPECIAL_SPEED_KINDS[2]),
    speed: Schema.Struct({
      kind: Schema.Literal("fixed"),
      speedFeet: MovementFeet,
    }),
    hover: Schema.Literal(true),
    expiresAt: BattleActiveEffectExpirationSchema,
    ...BattleEffectOccurrenceTemplateSchemaFields,
  }),
  Schema.Struct({
    sourceCombatantId: CombatantId,
    kind: Schema.Literal("spellArmorClassBonus"),
    spellCombiningKey: SpellCombiningKeySchema,
    bonus: ArmorClassDeltaSchema,
    negatesRepeatedDamageAllocation: Schema.Boolean,
    expiresAt: BattleActiveEffectExpirationSchema,
    ...BattleEffectOccurrenceTemplateSchemaFields,
  }),
  Schema.Struct({
    sourceCombatantId: CombatantId,
    kind: Schema.Literal("spellArmorClassFloor"),
    floor: ArmorClassSchema,
    expiresAt: BattleActiveEffectExpirationSchema,
    ...BattleEffectOccurrenceTemplateSchemaFields,
  }),
]);

const DamageResistanceTemplateSchema = Schema.Struct({
  sourceCombatantId: CombatantId,
  kind: Schema.Literal("damageResistance"),
  damageType: DamageTypeSchema,
  expiresAt: BattleActiveEffectExpirationSchema,
  ...BattleEffectOccurrenceTemplateSchemaFields,
});
const HitPointMaximumIncreaseTemplateSchema = Schema.Struct({
  sourceCombatantId: CombatantId,
  kind: Schema.Literal("hitPointMaximumIncrease"),
  spellCombiningKey: SpellCombiningKeySchema,
  amount: Schema.Finite,
  expiresAt: BattleActiveEffectExpirationSchema,
  ...BattleEffectOccurrenceTemplateSchemaFields,
});
type ScalarBuffActiveEffectTemplate =
  | Extract<
      ScalarBuffInvocation["effect"],
      { readonly kind: "activeEffect" }
    >["activeEffect"]
  | Extract<
      ScalarBuffInvocation["effect"],
      { readonly kind: "damageResistances" }
    >["activeEffects"][number];
type ScalarBuffResolveInput =
  SpellProcedureProfileResolveInput<ScalarBuffInvocation>;

type ScalarBuffMechanics =
  | Extract<SpellMechanics, { readonly family: "activation" }>
  | Extract<SpellMechanics, { readonly family: "ongoing_effect" }>;
type ScalarBuffSurfaceEffect =
  | Extract<
      EffectAtom | OngoingEffect,
      {
        readonly kind:
          | "grant_temp_hp"
          | "grant_speed"
          | "modify_speed"
          | "modify_ac"
          | "modify_ac_set_floor"
          | "modify_max_hp";
      }
    >
  | ScalarBuffDamageResistances;
/** Resistance to several damage types, authored as one composite effect. */
type ScalarBuffDamageResistances = {
  readonly kind: "composite";
  readonly effects: ReadonlyNonEmptyArray<
    Extract<EffectAtom, { readonly kind: "grant_resistance" }>
  >;
};
type ScalarBuffDuration =
  | { readonly kind: "instantaneous" }
  | (Extract<
      SpellProcedureMechanicsFacts["duration"],
      { readonly kind: "timed" }
    > & { readonly value: SpellCanonicalDurationValue })
  | (Extract<
      SpellProcedureMechanicsFacts["duration"],
      { readonly kind: "concentration" }
    > & { readonly upTo: SpellCanonicalDurationValue });
type ScalarBuffTargetCountProjection =
  | { readonly kind: "fixed"; readonly count: PositiveIntegerType }
  | {
      readonly kind: "linear";
      readonly base: PositiveIntegerType;
      readonly baseLevel: SpellSlotLevel;
      readonly perSlotAboveBase: PositiveIntegerType;
    };
type ScalarBuffTargetingProjection =
  | { readonly kind: "self" }
  | {
      readonly kind: "targetList";
      readonly count: ScalarBuffTargetCountProjection;
      readonly requiredTargetDisposition: "unrestricted" | "willing";
    };
type ScalarBuffMaxHitPointProjection = {
  readonly base: HPType;
  readonly perLevel: HPType;
  readonly startingAtLevel: PositiveIntegerType;
};
type ScalarBuffDiceExprProjection = {
  readonly dice: NonNegativeIntegerType;
  readonly dieSize: PositiveIntegerType;
  readonly flat: HPType;
};
type ScalarBuffTemporaryHitPointProjection =
  | { readonly kind: "fixed"; readonly expr: ScalarBuffDiceExprProjection }
  | {
      readonly kind: "linear";
      readonly baseDice: NonNegativeIntegerType;
      readonly baseDieSize: PositiveIntegerType;
      readonly baseFlat: HPType;
      readonly perLevelDice: NonNegativeIntegerType;
      readonly perLevelFlat: HPType;
      readonly startingAtLevel: PositiveIntegerType;
    };
type ScalarBuffEffectProjection =
  | {
      readonly kind: "temporaryHitPoints";
      readonly amount: ScalarBuffTemporaryHitPointProjection;
    }
  | {
      readonly kind: "specialSpeedEqualTo";
      readonly speedKind: "climb" | "swim";
    }
  | {
      readonly kind: "specialSpeedFixed";
      readonly speedFeet: MovementFeet;
    }
  | { readonly kind: "speedDelta"; readonly deltaFeet: MovementDeltaFeet }
  | { readonly kind: "armorClassBonus"; readonly bonus: ArmorClassDelta }
  | {
      readonly kind: "armorClassFloor";
      readonly floor: ReturnType<typeof armorClass>;
    }
  | {
      readonly kind: "damageResistances";
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
    }
  | {
      readonly kind: "hitPointMaximumIncrease";
      readonly amount: ScalarBuffMaxHitPointProjection;
    };
type ScalarBuffNonInstantDuration = Exclude<
  ScalarBuffDuration,
  { readonly kind: "instantaneous" }
>;
type ScalarBuffNonTemporaryEffect = Exclude<
  ScalarBuffEffectProjection,
  { readonly kind: "temporaryHitPoints" }
>;
type ScalarBuffProfileShape = {
  readonly castingTime: ScalarBuffMechanics["castingTime"];
  readonly actionCost: HealingSpellActionCost;
  readonly targeting: ScalarBuffTargetingProjection;
  readonly rangeFeet: MovementFeet;
};
type ScalarBuffMechanicsFacts =
  | (Omit<SpellProcedureMechanicsFacts, "duration"> &
      ScalarBuffProfileShape & {
        readonly branchKind: "instantaneous";
        readonly duration: { readonly kind: "instantaneous" };
        readonly effect: Extract<
          ScalarBuffEffectProjection,
          { readonly kind: "temporaryHitPoints" }
        >;
      })
  | (Omit<SpellProcedureMechanicsFacts, "duration"> &
      ScalarBuffProfileShape & {
        readonly branchKind: "nonInstant";
        readonly duration: ScalarBuffNonInstantDuration;
        readonly effect: ScalarBuffNonTemporaryEffect;
      });
type ScalarBuffFailedFact =
  | "castingTime"
  | "range"
  | "duration"
  | "authoredConditionalMechanics"
  | "durationExtension"
  | "durationEnding"
  | "phaseCount"
  | "phase"
  | "attachment"
  | "initialPhase"
  | "operation"
  | "operationCount"
  | "effect"
  | "rangeOrigin"
  | "selection"
  | "typeFilter"
  | "stateFilter"
  | "visibility"
  | "creatureSizeFilter"
  | "maxCreatureSize"
  | "relativePosition"
  | "objectFilter"
  | "creatureDisposition"
  | "castingRequirement"
  | "repeatsAllowed"
  | "occupantDispositionFilter"
  | "occupantPerceptionFilter"
  | "excludedAreas"
  | "unaffectedCreatures"
  | "predicate"
  | "targetLimit"
  | "usageLimit"
  | "mode";
type ScalarBuffAdmissionIssue = SpellProcedureAdmissionIssue<
  "scalarBuff",
  ScalarBuffFailedFact,
  UnitMechanicsPath
>;

const SCALAR_BUFF_TARGET_SELECTION_FIELDS = [
  "mode",
  "count",
  "targetKinds",
  "disposition",
] as const;
const SCALAR_BUFF_AREA_SELECTION_FIELDS = [] as const;
const SCALAR_BUFF_AREA_OPTIONAL_FIELDS = [] as const;
const FIRST_ORDINAL = PositiveInteger(1);

type ScalarBuffActivationPhaseOccurrence = {
  readonly phase: Extract<
    SpellMechanics,
    { readonly family: "activation" }
  >["phases"][number];
  readonly ordinal: PositiveInteger;
};
type ScalarBuffActivationEffectOccurrence = {
  readonly phase: Extract<
    SpellMechanics,
    { readonly family: "activation" }
  >["phases"][number] & { readonly kind: "direct" };
  readonly phaseOrdinal: PositiveInteger;
  readonly effect: EffectAtom;
  readonly effectOrdinal: PositiveInteger;
};
type ScalarBuffBranchProjection =
  | {
      readonly tag: "supported";
      readonly branchKind: "instantaneous";
      readonly targeting: ScalarBuffTargetingProjection;
      readonly duration: { readonly kind: "instantaneous" };
      readonly effect: Extract<
        ScalarBuffEffectProjection,
        { readonly kind: "temporaryHitPoints" }
      >;
    }
  | {
      readonly tag: "supported";
      readonly branchKind: "nonInstant";
      readonly targeting: ScalarBuffTargetingProjection;
      readonly duration: ScalarBuffNonInstantDuration;
      readonly effect: ScalarBuffNonTemporaryEffect;
    }
  | { readonly tag: "unsupported" };
type ScalarBuffSupportedBranch = Extract<
  ScalarBuffBranchProjection,
  { readonly tag: "supported" }
>;
type ScalarBuffEffectInput =
  | AreaDirectEffectAtom
  | OngoingEffectMechanicsOperation["effect"];

function isScalarBuffEffectKind(
  effect: ScalarBuffEffectInput,
): effect is ScalarBuffSurfaceEffect {
  return (
    effect.kind === "grant_temp_hp" ||
    effect.kind === "grant_speed" ||
    effect.kind === "modify_speed" ||
    effect.kind === "modify_ac" ||
    effect.kind === "modify_ac_set_floor" ||
    effect.kind === "modify_max_hp" ||
    isScalarBuffDamageResistances(effect)
  );
}

function isScalarBuffDamageResistances(
  effect: ScalarBuffEffectInput,
): effect is ScalarBuffDamageResistances {
  return (
    effect.kind === "composite" &&
    effect.effects.every(({ kind }) => kind === "grant_resistance")
  );
}

function isForeignScalarBuffCharacteristicEffect(
  effect: ScalarBuffEffectInput,
): boolean {
  return effect.kind !== "none" && !isScalarBuffEffectKind(effect);
}

function isScalarBuffDuration(
  duration: SpellProcedureMechanicsFacts["duration"],
): duration is ScalarBuffDuration {
  return (
    duration.kind === "instantaneous" ||
    (duration.kind === "timed" &&
      isSpellCanonicalDurationValue(duration.value)) ||
    (duration.kind === "concentration" &&
      isSpellCanonicalDurationValue(duration.upTo))
  );
}

function scalarBuffActivationPhaseOccurrences(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
): readonly ScalarBuffActivationPhaseOccurrence[] {
  return mechanics.phases.map((phase, index) => ({
    phase,
    ordinal: PositiveInteger(index + 1),
  }));
}

function scalarBuffActivationEffectOccurrences(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
): readonly ScalarBuffActivationEffectOccurrence[] {
  return scalarBuffActivationPhaseOccurrences(mechanics).flatMap(
    ({ phase, ordinal: phaseOrdinal }) => {
      if (phase.kind !== "direct") return [];
      return (phase.effects ?? []).flatMap((candidate, index) =>
        isEffectAtom(candidate)
          ? [
              {
                phase,
                phaseOrdinal,
                effect: candidate,
                effectOrdinal: PositiveInteger(index + 1),
              },
            ]
          : [],
      );
    },
  );
}

function nonNegativeIntegerFromSurface(
  value: number,
): NonNegativeInteger | undefined {
  return Number.isInteger(value) && value >= 0
    ? NonNegativeInteger(value)
    : undefined;
}

function hitPointAmountFromSurface(value: number): HP | undefined {
  return Number.isInteger(value) && value >= 0 ? HP.make(value) : undefined;
}

function scalarBuffTargetCountProjection(
  selection: TargetSelection,
  spellLevel: SpellLevel,
): ScalarBuffTargetCountProjection | undefined {
  if (selection.mode === "one") {
    return { kind: "fixed", count: PositiveInteger(1) };
  }
  if (selection.mode !== "choose_up_to") return undefined;
  if (selection.count === undefined) return undefined;
  if (typeof selection.count === "number") {
    const count = spellPositiveIntegerFromSurface(selection.count);
    return count === undefined ? undefined : { kind: "fixed", count };
  }
  if (selection.count.kind !== "linear") return undefined;
  const base = spellPositiveIntegerFromSurface(selection.count.base);
  const perSlotAboveBase = spellPositiveIntegerFromSurface(
    selection.count.perSlotAboveBase,
  );
  const baseLevel = spellSlotLevelFromSurface(
    selection.count.baseLevel ?? spellLevel,
  );
  return scalarBuffLinearTargetCountProjection(
    base,
    baseLevel,
    perSlotAboveBase,
  );
}

function scalarBuffLinearTargetCountProjection(
  base: PositiveIntegerType | undefined,
  baseLevel: SpellSlotLevel | undefined,
  perSlotAboveBase: PositiveIntegerType | undefined,
):
  | Extract<ScalarBuffTargetCountProjection, { readonly kind: "linear" }>
  | undefined {
  if (base === undefined) return undefined;
  if (baseLevel === undefined) return undefined;
  if (perSlotAboveBase === undefined) return undefined;
  return {
    kind: "linear",
    base,
    baseLevel,
    perSlotAboveBase,
  };
}

type ScalarBuffTargetingProjectionResult =
  | {
      readonly tag: "supported";
      readonly targeting: ScalarBuffTargetingProjection;
    }
  | {
      readonly tag: "rejected";
      readonly rejections: readonly SpellAttachmentRejection[];
    }
  | { readonly tag: "unsupported" };

function scalarBuffTargetingProjection(
  attachment: Attachment,
  spellLevel: SpellLevel,
): ScalarBuffTargetingProjectionResult {
  if (attachment.kind === "self") {
    return { tag: "supported", targeting: { kind: "self" } };
  }
  const admitted = admitSpellTargetAttachment(
    attachment,
    SCALAR_BUFF_TARGET_SELECTION_FIELDS,
  );
  if (admitted.tag === "rejected") {
    if (admitted.reason !== "targetAttachmentMissing") {
      return { tag: "rejected", rejections: [...admitted.rejections] };
    }
    const areaAdmission = admitSpellAreaAttachment(
      attachment,
      SCALAR_BUFF_AREA_SELECTION_FIELDS,
      SCALAR_BUFF_AREA_OPTIONAL_FIELDS,
    );
    if (areaAdmission.tag === "rejected") {
      return { tag: "rejected", rejections: [...areaAdmission.rejections] };
    }
    return { tag: "unsupported" };
  }
  const selection = admitted.attachment.value.selection;
  if (!scalarBuffTargetKindsAreSupported(selection)) {
    return { tag: "unsupported" };
  }
  const count = scalarBuffTargetCountProjection(selection, spellLevel);
  return count === undefined
    ? { tag: "unsupported" }
    : {
        tag: "supported",
        targeting: {
          kind: "targetList",
          count,
          requiredTargetDisposition:
            scalarBuffRequiredTargetDisposition(selection),
        },
      };
}

function scalarBuffTargetKindsAreSupported(
  selection: TargetSelection,
): boolean {
  if (selection.targetKinds === undefined) return true;
  if (selection.targetKinds.length !== 1) return false;
  return selection.targetKinds[0] === "creature";
}

function scalarBuffRequiredTargetDisposition(
  selection: TargetSelection,
): "unrestricted" | "willing" {
  return "disposition" in selection && selection.disposition === "willing"
    ? "willing"
    : "unrestricted";
}

function scalarBuffTargetingForSlot(
  targeting: ScalarBuffTargetingProjection,
  slotLevel: SpellSlotLevel,
): ScalarBuffInvocation["targeting"] {
  if (targeting.kind === "self") return { kind: "self" };
  const maxTargets =
    targeting.count.kind === "fixed"
      ? targeting.count.count
      : targeting.count.base +
        Math.max(0, slotLevel - targeting.count.baseLevel) *
          targeting.count.perSlotAboveBase;
  return {
    kind: "targetList",
    minTargets: 1,
    maxTargets,
    requiredTargetDisposition: targeting.requiredTargetDisposition,
  };
}

function scalarBuffMaxHitPointProjection(
  amount: DiceAmount,
  spellLevel: SpellLevel,
): ScalarBuffMaxHitPointProjection | undefined {
  const deterministic = (expr: DiceExpr): HP | undefined =>
    expr.dice === 0 &&
    expr.dieSize === 1 &&
    expr.spellcastingMod !== true &&
    expr.abilityModifier === undefined
      ? hitPointAmountFromSurface(expr.flat ?? 0)
      : undefined;
  const deterministicDelta = (expr: DiceExprDelta): HP | undefined =>
    (expr.dice ?? 0) === 0 && (expr.dieSize ?? 1) === 1
      ? hitPointAmountFromSurface(expr.flat ?? 0)
      : undefined;
  const startingAtLevel = spellPositiveIntegerFromSurface(spellLevel);
  if (startingAtLevel === undefined) return undefined;
  if (amount.kind === "fixed") {
    const base = deterministic(amount.expr);
    return base === undefined
      ? undefined
      : { base, perLevel: HP.make(0), startingAtLevel };
  }
  if (amount.kind !== "linear_per_level") return undefined;
  if (!scalarBuffMaxHitPointLinearAmountIsSupported(amount, spellLevel)) {
    return undefined;
  }
  const base = deterministic(amount.base);
  const perLevel = deterministicDelta(amount.perLevel);
  const amountStartingAtLevel = spellPositiveIntegerFromSurface(
    amount.startingAtLevel,
  );
  return scalarBuffMaxHitPointFacts(base, perLevel, amountStartingAtLevel);
}

function scalarBuffMaxHitPointLinearAmountIsSupported(
  amount: Extract<DiceAmount, { readonly kind: "linear_per_level" }>,
  spellLevel: SpellLevel,
): boolean {
  if (amount.axis !== "slot") return false;
  return amount.startingAtLevel === spellLevel;
}

function scalarBuffMaxHitPointFacts(
  base: HPType | undefined,
  perLevel: HPType | undefined,
  startingAtLevel: PositiveIntegerType | undefined,
): ScalarBuffMaxHitPointProjection | undefined {
  if (base === undefined) return undefined;
  if (perLevel === undefined) return undefined;
  if (startingAtLevel === undefined) return undefined;
  return { base, perLevel, startingAtLevel };
}

function scalarBuffDiceExprProjection(
  expr: DiceExpr,
): ScalarBuffDiceExprProjection | undefined {
  if (expr.spellcastingMod === true || expr.abilityModifier !== undefined) {
    return undefined;
  }
  const dice = nonNegativeIntegerFromSurface(expr.dice);
  const dieSize = spellPositiveIntegerFromSurface(expr.dieSize);
  const flat = hitPointAmountFromSurface(expr.flat ?? 0);
  return dice === undefined || dieSize === undefined || flat === undefined
    ? undefined
    : { dice, dieSize, flat };
}

function scalarBuffTemporaryHitPointProjection(
  amount: DiceAmount,
  spellLevel: SpellLevel,
): ScalarBuffTemporaryHitPointProjection | undefined {
  if (amount.kind === "fixed") {
    const expr = scalarBuffDiceExprProjection(amount.expr);
    return expr === undefined ? undefined : { kind: "fixed", expr };
  }
  if (amount.kind !== "linear_per_level") return undefined;
  const authoredBaseDieSize = amount.base.dieSize;
  if (authoredBaseDieSize === undefined) return undefined;
  if (!scalarBuffTemporaryHitPointLinearAmountIsSupported(amount, spellLevel)) {
    return undefined;
  }
  const baseDice = nonNegativeIntegerFromSurface(amount.base.dice);
  const baseDieSize = spellPositiveIntegerFromSurface(authoredBaseDieSize);
  const startingAtLevel = spellPositiveIntegerFromSurface(
    amount.startingAtLevel,
  );
  return scalarBuffLinearTemporaryHitPointProjection({
    baseDice,
    baseDieSize,
    ...scalarBuffLinearTemporaryHitPointOptionalValues(amount),
    startingAtLevel,
  });
}

function scalarBuffLinearTemporaryHitPointOptionalValues(
  amount: Extract<DiceAmount, { readonly kind: "linear_per_level" }>,
): {
  readonly baseFlat: HPType | undefined;
  readonly perLevelDice: NonNegativeIntegerType | undefined;
  readonly perLevelFlat: HPType | undefined;
} {
  return {
    baseFlat: hitPointAmountFromSurface(amount.base.flat ?? 0),
    perLevelDice: nonNegativeIntegerFromSurface(amount.perLevel?.dice ?? 0),
    perLevelFlat: hitPointAmountFromSurface(amount.perLevel?.flat ?? 0),
  };
}

function scalarBuffTemporaryHitPointLinearAmountIsSupported(
  amount: Extract<DiceAmount, { readonly kind: "linear_per_level" }>,
  spellLevel: SpellLevel,
): boolean {
  if (amount.axis !== "slot") return false;
  if (amount.startingAtLevel !== spellLevel + 1) return false;
  if (amount.base.spellcastingMod === true) return false;
  if (amount.base.abilityModifier !== undefined) return false;
  return amount.perLevel.dieSize === undefined;
}

function scalarBuffLinearTemporaryHitPointProjection(input: {
  readonly baseDice: NonNegativeIntegerType | undefined;
  readonly baseDieSize: PositiveIntegerType | undefined;
  readonly baseFlat: HPType | undefined;
  readonly perLevelDice: NonNegativeIntegerType | undefined;
  readonly perLevelFlat: HPType | undefined;
  readonly startingAtLevel: PositiveIntegerType | undefined;
}):
  | Extract<ScalarBuffTemporaryHitPointProjection, { readonly kind: "linear" }>
  | undefined {
  if (input.baseDice === undefined) return undefined;
  if (input.baseDieSize === undefined) return undefined;
  if (input.baseFlat === undefined) return undefined;
  if (input.perLevelDice === undefined) return undefined;
  if (input.perLevelFlat === undefined) return undefined;
  if (input.startingAtLevel === undefined) return undefined;
  return {
    kind: "linear",
    baseDice: input.baseDice,
    baseDieSize: input.baseDieSize,
    baseFlat: input.baseFlat,
    perLevelDice: input.perLevelDice,
    perLevelFlat: input.perLevelFlat,
    startingAtLevel: input.startingAtLevel,
  };
}

function scalarBuffEffectProjection(
  effect: ScalarBuffSurfaceEffect,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
): ScalarBuffEffectProjection | undefined {
  return Match.value(effect).pipe(
    Match.when({ kind: "grant_temp_hp" }, (candidate) =>
      scalarBuffTemporaryHitPointEffectProjection(
        candidate,
        duration,
        spellLevel,
      ),
    ),
    Match.when({ kind: "grant_speed" }, scalarBuffSpeedEffectProjection),
    Match.when({ kind: "modify_speed" }, scalarBuffSpeedDeltaProjection),
    Match.when({ kind: "modify_ac" }, scalarBuffArmorClassBonusProjection),
    Match.when(
      { kind: "modify_ac_set_floor" },
      scalarBuffArmorClassFloorProjection,
    ),
    Match.when({ kind: "modify_max_hp" }, (candidate) =>
      scalarBuffMaxHitPointEffectProjection(candidate, spellLevel),
    ),
    Match.when({ kind: "composite" }, scalarBuffDamageResistancesProjection),
    Match.exhaustive,
  );
}

function scalarBuffTemporaryHitPointEffectProjection(
  effect: Extract<ScalarBuffSurfaceEffect, { readonly kind: "grant_temp_hp" }>,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
): ScalarBuffEffectProjection | undefined {
  if (duration?.kind !== "instantaneous") return undefined;
  const amount = scalarBuffTemporaryHitPointProjection(
    effect.amount,
    spellLevel,
  );
  return amount === undefined
    ? undefined
    : { kind: "temporaryHitPoints", amount };
}

function scalarBuffSpeedEffectProjection(
  effect: Extract<ScalarBuffSurfaceEffect, { readonly kind: "grant_speed" }>,
): ScalarBuffEffectProjection | undefined {
  if (typeof effect.feet !== "number") {
    if (!isScalarBuffEqualSpecialSpeedKind(effect.speedKind)) return undefined;
    if (effect.feet.kind !== "walk_speed") return undefined;
    if (effect.hover !== undefined) return undefined;
    return { kind: "specialSpeedEqualTo", speedKind: effect.speedKind };
  }
  if (effect.speedKind !== "fly") return undefined;
  if (effect.hover !== true) return undefined;
  return { kind: "specialSpeedFixed", speedFeet: movementFeet(effect.feet) };
}

function isScalarBuffEqualSpecialSpeedKind(
  speedKind: Extract<
    ScalarBuffSurfaceEffect,
    { readonly kind: "grant_speed" }
  >["speedKind"],
): speedKind is "climb" | "swim" {
  return speedKind === "climb" || speedKind === "swim";
}

function scalarBuffSpeedDeltaProjection(
  effect: Extract<ScalarBuffSurfaceEffect, { readonly kind: "modify_speed" }>,
): ScalarBuffEffectProjection | undefined {
  return effect.unit === "feet"
    ? { kind: "speedDelta", deltaFeet: movementDeltaFeet(effect.delta) }
    : undefined;
}

function scalarBuffArmorClassBonusProjection(
  effect: Extract<ScalarBuffSurfaceEffect, { readonly kind: "modify_ac" }>,
): ScalarBuffEffectProjection | undefined {
  if (effect.delta.kind !== "fixed_dice") return undefined;
  if (effect.delta.sign !== "+") return undefined;
  if (effect.delta.dieSize !== 1) return undefined;
  if (!Number.isInteger(effect.delta.dice)) return undefined;
  return {
    kind: "armorClassBonus",
    bonus: armorClassDelta(effect.delta.dice),
  };
}

function scalarBuffArmorClassFloorProjection(
  effect: Extract<
    ScalarBuffSurfaceEffect,
    { readonly kind: "modify_ac_set_floor" }
  >,
): ScalarBuffEffectProjection | undefined {
  if (!Number.isInteger(effect.const)) return undefined;
  return effect.const > 0
    ? { kind: "armorClassFloor", floor: armorClass(effect.const) }
    : undefined;
}

function scalarBuffMaxHitPointEffectProjection(
  effect: Extract<ScalarBuffSurfaceEffect, { readonly kind: "modify_max_hp" }>,
  spellLevel: SpellLevel,
): ScalarBuffEffectProjection | undefined {
  if (effect.direction !== "increase") return undefined;
  const amount = scalarBuffMaxHitPointProjection(effect.delta, spellLevel);
  return amount === undefined
    ? undefined
    : { kind: "hitPointMaximumIncrease", amount };
}

function scalarBuffDamageResistancesProjection(
  effect: ScalarBuffDamageResistances,
): ScalarBuffEffectProjection | undefined {
  const damageTypes = effect.effects.flatMap(({ damageType, sourceFilter }) =>
    typeof damageType === "string" && sourceFilter === undefined
      ? [damageType]
      : [],
  );
  const nonEmpty = spellProcedureNonEmpty(damageTypes);
  return nonEmpty?.length === effect.effects.length
    ? { kind: "damageResistances", damageTypes: nonEmpty }
    : undefined;
}

function scalarBuffOngoingCharacteristicOperationIsProjectable(
  operation: Extract<
    SpellMechanics,
    { readonly family: "ongoing_effect" }
  >["operations"][number],
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
): boolean {
  return (
    operation.trigger.kind === "passive" &&
    isScalarBuffEffectKind(operation.effect) &&
    scalarBuffEffectProjection(operation.effect, duration, spellLevel) !==
      undefined &&
    spellOngoingOperationUnsupportedFacts(operation).length === 0
  );
}

function scalarBuffExpiration(
  actorId: CombatantId,
  duration: Exclude<ScalarBuffDuration, { readonly kind: "instantaneous" }>,
  includeConcentrationDuration: boolean,
): BattleActiveEffectExpiration {
  return duration.kind === "concentration"
    ? {
        kind: "concentration",
        combatantId: actorId,
        ...(includeConcentrationDuration
          ? {
              durationTicks: spellDurationTicksFromCanonicalValue(
                duration.upTo,
              ),
            }
          : {}),
      }
    : {
        kind: "duration",
        durationTicks: spellDurationTicksFromCanonicalValue(duration.value),
      };
}

function scalarBuffAttachmentFailedFact(
  rejection: SpellAttachmentRejection,
): ScalarBuffFailedFact {
  return Match.value(rejection.failedFact).pipe(
    Match.whenOr(
      "attachment",
      "selection",
      "rangeOrigin",
      "typeFilter",
      "stateFilter",
      "visibility",
      "creatureSizeFilter",
      "maxCreatureSize",
      "relativePosition",
      "objectFilter",
      "creatureDisposition",
      "castingRequirement",
      "repeatsAllowed",
      (fact) => fact,
    ),
    Match.whenOr(
      "mode",
      "targetKinds",
      "objectOrLocationMaxDimensionFeet",
      "count",
      "disposition",
      "shape",
      "origin",
      "occupantDispositionFilter",
      "occupantPerceptionFilter",
      "excludedAreas",
      "unaffectedCreatures",
      () => "attachment" as const,
    ),
    Match.exhaustive,
  );
}

function scalarBuffIssue(
  failedFact: ScalarBuffFailedFact,
  mechanicsPath: UnitMechanicsPath,
): ScalarBuffAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "scalarBuff",
    failedFact,
    mechanicsPath,
    message: `Unsupported scalarBuff mechanics fact: ${failedFact}.`,
  };
}

function scalarBuffSupportedBranch(
  targeting: ScalarBuffTargetingProjection,
  duration: ScalarBuffDuration | undefined,
  effect: ScalarBuffEffectProjection | undefined,
): ScalarBuffBranchProjection {
  if (duration === undefined || effect === undefined) {
    return { tag: "unsupported" };
  }
  if (duration.kind === "instantaneous") {
    return effect.kind === "temporaryHitPoints"
      ? {
          tag: "supported",
          branchKind: "instantaneous",
          targeting,
          duration,
          effect,
        }
      : { tag: "unsupported" };
  }
  return effect.kind === "temporaryHitPoints"
    ? { tag: "unsupported" }
    : {
        tag: "supported",
        branchKind: "nonInstant",
        targeting,
        duration,
        effect,
      };
}

function scalarBuffFactsFromBranch(
  baseFacts: SpellProcedureMechanicsFacts,
  branch: ScalarBuffSupportedBranch,
  actionCost: HealingSpellActionCost,
  rangeFeet: MovementFeet,
  castingTime: ScalarBuffMechanics["castingTime"],
): ScalarBuffMechanicsFacts {
  if (branch.branchKind === "instantaneous") {
    return {
      ...baseFacts,
      castingTime,
      actionCost,
      targeting: branch.targeting,
      rangeFeet,
      branchKind: "instantaneous",
      duration: branch.duration,
      effect: branch.effect,
    };
  }
  return {
    ...baseFacts,
    castingTime,
    actionCost,
    targeting: branch.targeting,
    rangeFeet,
    branchKind: "nonInstant",
    duration: branch.duration,
    effect: branch.effect,
  };
}

function scalarBuffActivationBranchProjection(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffBranchProjection {
  const phases = scalarBuffActivationPhaseOccurrences(mechanics);
  reportScalarBuffActivationModeIssues(phases, pushIssue);
  const effects = scalarBuffActivationEffectOccurrences(mechanics);
  const selection = scalarBuffActivationSelection(phases, effects);
  reportScalarBuffActivationPhaseIssues(
    mechanics,
    phases,
    selection.phaseOrdinal,
    pushIssue,
  );
  const targeting = scalarBuffActivationTargetingProjection(
    selection.phase,
    selection.phaseOrdinal,
    spellLevel,
    pushIssue,
  );
  reportScalarBuffActivationPhaseKindIssue(selection, pushIssue);
  reportScalarBuffExtraActivationEffectIssues(selection, effects, pushIssue);
  const effectProjection = scalarBuffSelectedActivationEffectProjection(
    selection,
    duration,
    spellLevel,
    pushIssue,
  );
  return scalarBuffBranchProjection(targeting, duration, effectProjection);
}

type ScalarBuffActivationSelection = {
  readonly effect: ScalarBuffActivationEffectOccurrence | undefined;
  readonly phase: ScalarBuffActivationPhaseOccurrence["phase"] | undefined;
  readonly phaseOrdinal: PositiveInteger;
};

type ScalarBuffIssueReporter = (
  failedFact: ScalarBuffFailedFact,
  mechanicsPath: UnitMechanicsPath,
) => void;

function reportScalarBuffActivationModeIssues(
  phases: readonly ScalarBuffActivationPhaseOccurrence[],
  pushIssue: ScalarBuffIssueReporter,
): void {
  for (const occurrence of phases) {
    if (
      occurrence.phase.kind === "direct" &&
      occurrence.phase.mode !== undefined
    ) {
      pushIssue("mode", spellActivationPhasePath(occurrence.ordinal));
    }
  }
}

function scalarBuffActivationSelection(
  phases: readonly ScalarBuffActivationPhaseOccurrence[],
  effects: readonly ScalarBuffActivationEffectOccurrence[],
): ScalarBuffActivationSelection {
  const effect = effects.find(({ effect }) => isScalarBuffEffectKind(effect));
  const phaseOrdinal =
    effect?.phaseOrdinal ??
    phases.find(({ phase }) => phase.kind === "direct")?.ordinal ??
    FIRST_ORDINAL;
  return {
    effect,
    phase: phases.find(({ ordinal }) => ordinal === phaseOrdinal)?.phase,
    phaseOrdinal,
  };
}

function reportScalarBuffActivationPhaseIssues(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
  phases: readonly ScalarBuffActivationPhaseOccurrence[],
  selectedPhaseOrdinal: PositiveInteger,
  pushIssue: ScalarBuffIssueReporter,
): void {
  if (mechanics.phases.length === 1 && selectedPhaseOrdinal === FIRST_ORDINAL) {
    return;
  }
  for (const occurrence of phases) {
    if (occurrence.ordinal === selectedPhaseOrdinal) continue;
    pushIssue("phaseCount", spellActivationPhasePath(occurrence.ordinal));
  }
  if (phases.length === 0) {
    pushIssue("phase", spellActivationPhasePath(FIRST_ORDINAL));
  }
}

function scalarBuffActivationTargetingProjection(
  phase: ScalarBuffActivationSelection["phase"],
  phaseOrdinal: PositiveInteger,
  spellLevel: SpellLevel,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffTargetingProjectionResult {
  const attachmentPath = spellActivationAttachmentPath(phaseOrdinal);
  if (phase?.kind !== "direct") {
    pushIssue("attachment", attachmentPath);
    return { tag: "unsupported" };
  }
  return scalarBuffTargetingProjectionWithIssues(
    phase.attachment,
    spellLevel,
    attachmentPath,
    pushIssue,
  );
}

function reportScalarBuffActivationPhaseKindIssue(
  selection: ScalarBuffActivationSelection,
  pushIssue: ScalarBuffIssueReporter,
): void {
  if (selection.phase?.kind !== "direct") {
    pushIssue("phase", spellActivationPhasePath(selection.phaseOrdinal));
  }
}

function reportScalarBuffExtraActivationEffectIssues(
  selection: ScalarBuffActivationSelection,
  effects: readonly ScalarBuffActivationEffectOccurrence[],
  pushIssue: ScalarBuffIssueReporter,
): void {
  if (selection.effect?.phaseOrdinal !== selection.phaseOrdinal) return;
  const selectedEffects = effects.filter(
    ({ phaseOrdinal }) => phaseOrdinal === selection.phaseOrdinal,
  );
  for (const occurrence of selectedEffects) {
    if (occurrence.effectOrdinal === selection.effect.effectOrdinal) continue;
    pushIssue(
      "effect",
      spellActivationEffectPath(
        selection.phaseOrdinal,
        occurrence.effectOrdinal,
      ),
    );
  }
}

function scalarBuffSelectedActivationEffectProjection(
  selection: ScalarBuffActivationSelection,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffEffectProjection | undefined {
  const selectedEffect =
    selection.effect?.phaseOrdinal === selection.phaseOrdinal
      ? selection.effect
      : undefined;
  if (selectedEffect === undefined) {
    pushIssue(
      "effect",
      spellActivationEffectPath(selection.phaseOrdinal, FIRST_ORDINAL),
    );
    return undefined;
  }
  const projection = isScalarBuffEffectKind(selectedEffect.effect)
    ? scalarBuffEffectProjection(selectedEffect.effect, duration, spellLevel)
    : undefined;
  if (projection === undefined) {
    pushIssue(
      "effect",
      spellActivationEffectPath(
        selection.phaseOrdinal,
        selectedEffect.effectOrdinal,
      ),
    );
  }
  return projection;
}

function scalarBuffOngoingBranchProjection(
  mechanics: Extract<SpellMechanics, { readonly family: "ongoing_effect" }>,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffBranchProjection {
  reportScalarBuffOngoingHeaderIssues(mechanics, pushIssue);
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  reportScalarBuffOngoingOperationIssues(occurrences, pushIssue);
  const expected = occurrences.find(
    ({ operation }) =>
      operation.trigger.kind === "passive" &&
      isScalarBuffEffectKind(operation.effect),
  );
  reportScalarBuffOngoingOperationCountIssues(
    mechanics,
    occurrences,
    expected,
    pushIssue,
  );
  const targeting = scalarBuffTargetingProjectionWithIssues(
    mechanics.attachment,
    spellLevel,
    spellOngoingAttachmentPath(),
    pushIssue,
  );
  const effectProjection = scalarBuffOngoingEffectProjection(
    expected,
    duration,
    spellLevel,
    pushIssue,
  );
  return scalarBuffBranchProjection(targeting, duration, effectProjection);
}

function reportScalarBuffOngoingHeaderIssues(
  mechanics: Extract<SpellMechanics, { readonly family: "ongoing_effect" }>,
  pushIssue: ScalarBuffIssueReporter,
): void {
  if (mechanics.initialPhase !== undefined) {
    pushIssue("initialPhase", spellOngoingInitialPhasePath());
  }
  if (mechanics.authoredConditionalMechanics !== undefined) {
    pushIssue("authoredConditionalMechanics", spellMechanicsRootPath());
  }
}

function reportScalarBuffOngoingOperationIssues(
  occurrences: readonly SpellOngoingOperationOccurrence[],
  pushIssue: ScalarBuffIssueReporter,
): void {
  for (const occurrence of occurrences) {
    for (const failedFact of spellOngoingOperationUnsupportedFacts(
      occurrence.operation,
    )) {
      pushIssue(failedFact, spellOngoingOperationPath(occurrence.ordinal));
    }
  }
}

function reportScalarBuffOngoingOperationCountIssues(
  mechanics: Extract<SpellMechanics, { readonly family: "ongoing_effect" }>,
  occurrences: readonly SpellOngoingOperationOccurrence[],
  expected: SpellOngoingOperationOccurrence | undefined,
  pushIssue: ScalarBuffIssueReporter,
): void {
  if (mechanics.operations.length === 0) {
    pushIssue("operationCount", spellOngoingOperationPath(FIRST_ORDINAL));
  }
  if (expected === undefined) return;
  for (const occurrence of occurrences) {
    if (occurrence.ordinal === expected.ordinal) continue;
    pushIssue("operationCount", spellOngoingOperationPath(occurrence.ordinal));
  }
}

function scalarBuffTargetingProjectionWithIssues(
  attachment: Attachment,
  spellLevel: SpellLevel,
  attachmentPath: UnitMechanicsPath,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffTargetingProjectionResult {
  const targeting = scalarBuffTargetingProjection(attachment, spellLevel);
  if (targeting.tag === "rejected") {
    for (const rejection of targeting.rejections) {
      pushIssue(scalarBuffAttachmentFailedFact(rejection), attachmentPath);
    }
  } else if (targeting.tag === "unsupported") {
    pushIssue("attachment", attachmentPath);
  }
  return targeting;
}

function scalarBuffBranchProjection(
  targeting: ScalarBuffTargetingProjectionResult,
  duration: ScalarBuffDuration | undefined,
  effect: ScalarBuffEffectProjection | undefined,
): ScalarBuffBranchProjection {
  return targeting.tag !== "supported"
    ? { tag: "unsupported" }
    : scalarBuffSupportedBranch(targeting.targeting, duration, effect);
}

function scalarBuffOngoingEffectProjection(
  expected: SpellOngoingOperationOccurrence | undefined,
  duration: ScalarBuffDuration | undefined,
  spellLevel: SpellLevel,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffEffectProjection | undefined {
  const effectPath = spellOngoingOperationEffectPath(
    expected?.ordinal ?? FIRST_ORDINAL,
  );
  if (expected === undefined) {
    pushIssue("operation", effectPath);
    pushIssue("effect", effectPath);
    return undefined;
  }
  const projection = isScalarBuffEffectKind(expected.operation.effect)
    ? scalarBuffEffectProjection(
        expected.operation.effect,
        duration,
        spellLevel,
      )
    : undefined;
  if (projection === undefined) pushIssue("effect", effectPath);
  return projection;
}

/**
 * Identify or Telepathic Bond: the record states there is no effect to apply.
 * A lasting spell that is no Ritual, such as Longstrider, has lost its effect.
 */
function isNoEffectRoot(
  mechanics: Extract<SpellMechanics, { readonly family: "activation" }>,
): boolean {
  const { castingTime, duration } = mechanics;
  const isRitual = "ritual" in castingTime && castingTime.ritual === true;
  if (duration.kind !== "instantaneous" && !isRitual) return false;
  return mechanics.phases.every((phase) => {
    if (phase.kind !== "direct") return false;
    const effects = phase.effects;
    return (
      effects !== undefined &&
      effects.length > 0 &&
      effects.every((effect) => effect.kind === "none")
    );
  });
}

function isScalarBuffRepresentation(
  mechanics: SpellMechanics,
): mechanics is ScalarBuffMechanics {
  if (
    mechanics.family !== "activation" &&
    mechanics.family !== "ongoing_effect"
  ) {
    return false;
  }
  return Match.value(mechanics).pipe(
    Match.when({ family: "activation" }, (activation) => {
      if (isNoEffectRoot(activation)) return false;
      const hasSupportedRangeRole =
        scalarBuffSpellRangeFeet(activation.range) !== null;
      const hasSupportedDurationRole = isScalarBuffDuration(
        activation.duration,
      );
      const castingTime = topLevelSpellCastingTime(activation);
      const hasSupportedCastingRole =
        castingTime !== null && scalarBuffSpellActionCost(castingTime) !== null;
      const hasSingleDirectPhase =
        activation.phases.length === 1 &&
        activation.phases[0]?.kind === "direct";
      const hasSupportedAttachmentRole = activation.phases.some(
        (phase) =>
          phase.kind === "direct" && phase.attachment.kind !== "object",
      );
      const duration = isScalarBuffDuration(activation.duration)
        ? activation.duration
        : undefined;
      const hasProjectableScalarEffect = scalarBuffActivationEffectOccurrences(
        activation,
      ).some(
        ({ effect }) =>
          isScalarBuffEffectKind(effect) &&
          scalarBuffEffectProjection(effect, duration, activation.level) !==
            undefined,
      );
      const hasForeignCharacteristicEffect = activation.phases.some(
        (phase) =>
          phase.kind === "direct" &&
          (phase.effects ?? []).some(isForeignScalarBuffCharacteristicEffect),
      );
      const hasAtMostOneEffect =
        activation.phases.flatMap((phase) =>
          phase.kind === "direct" ? (phase.effects ?? []) : [],
        ).length <= 1;
      const hasSupportedTargetProjection = activation.phases.some(
        (phase) =>
          phase.kind === "direct" &&
          scalarBuffTargetingProjection(phase.attachment, activation.level)
            .tag === "supported",
      );
      const hasScalarActivationShape = activation.phases.some(
        (phase) =>
          phase.kind === "direct" &&
          (phase.attachment.kind === "hole" ||
            (phase.attachment.kind === "self" &&
              activation.duration.kind === "instantaneous")),
      );
      if (!hasProjectableScalarEffect) {
        return spellProcedureHasCompleteSignature([
          { name: "singleDirectPhase", present: hasSingleDirectPhase },
          { name: "atMostOneEffect", present: hasAtMostOneEffect },
          { name: "range", present: hasSupportedRangeRole },
          { name: "duration", present: hasSupportedDurationRole },
          { name: "castingTime", present: hasSupportedCastingRole },
          {
            name: "targetProjection",
            present: hasSupportedTargetProjection,
          },
          {
            name: "scalarActivationShape",
            present: hasScalarActivationShape,
          },
          {
            name: "noForeignCharacteristicEffect",
            present: !hasForeignCharacteristicEffect,
          },
        ]);
      }
      return spellProcedureHasRedundantSignature({
        kind: "twoWitnessesMayBeMissing",
        witnesses: [
          { name: "singleDirectPhase", present: hasSingleDirectPhase },
          { name: "range", present: hasSupportedRangeRole },
          { name: "duration", present: hasSupportedDurationRole },
          { name: "castingTime", present: hasSupportedCastingRole },
          { name: "attachment", present: hasSupportedAttachmentRole },
        ],
      });
    }),
    Match.when({ family: "ongoing_effect" }, (ongoing) => {
      const hasSupportedCastingRole =
        scalarBuffSpellActionCost(ongoing.castingTime) !== null;
      const hasSupportedRangeRole =
        scalarBuffSpellRangeFeet(ongoing.range) !== null;
      const hasSupportedDurationRole = isScalarBuffDuration(ongoing.duration);
      const hasSupportedAttachmentRole = ongoing.attachment.kind !== "object";
      const hasAtMostOnePassiveOperation =
        ongoing.operations.length <= 1 &&
        ongoing.operations.every(({ trigger }) => trigger.kind === "passive");
      const duration = isScalarBuffDuration(ongoing.duration)
        ? ongoing.duration
        : undefined;
      const hasProjectableScalarEffect = ongoing.operations.some((operation) =>
        scalarBuffOngoingCharacteristicOperationIsProjectable(
          operation,
          duration,
          ongoing.level,
        ),
      );
      const hasForeignCharacteristicEffect = ongoing.operations.some(
        ({ effect }) => isForeignScalarBuffCharacteristicEffect(effect),
      );
      const hasSupportedTargetProjection =
        scalarBuffTargetingProjection(ongoing.attachment, ongoing.level).tag ===
        "supported";
      const hasScalarOngoingShape = scalarBuffHasOngoingShape(ongoing);
      if (!hasProjectableScalarEffect) {
        return spellProcedureHasCompleteSignature([
          {
            name: "atMostOnePassiveOperation",
            present: hasAtMostOnePassiveOperation,
          },
          {
            name: "noInitialPhase",
            present: ongoing.initialPhase === undefined,
          },
          {
            name: "noConditionalMechanics",
            present: ongoing.authoredConditionalMechanics === undefined,
          },
          { name: "castingTime", present: hasSupportedCastingRole },
          { name: "range", present: hasSupportedRangeRole },
          { name: "duration", present: hasSupportedDurationRole },
          { name: "attachment", present: hasSupportedAttachmentRole },
          {
            name: "targetProjection",
            present: hasSupportedTargetProjection,
          },
          {
            name: "scalarOngoingShape",
            present: hasScalarOngoingShape,
          },
          {
            name: "noForeignCharacteristicEffect",
            present: !hasForeignCharacteristicEffect,
          },
        ]);
      }
      return spellProcedureHasRedundantSignature({
        kind: "twoWitnessesMayBeMissing",
        witnesses: [
          {
            name: "singleOperation",
            present: ongoing.operations.length <= 1,
          },
          { name: "castingTime", present: hasSupportedCastingRole },
          { name: "range", present: hasSupportedRangeRole },
          { name: "duration", present: hasSupportedDurationRole },
          { name: "attachment", present: hasSupportedAttachmentRole },
        ],
      });
    }),
    Match.exhaustive,
  );
}

function scalarBuffHasOngoingShape(
  mechanics: Extract<SpellMechanics, { readonly family: "ongoing_effect" }>,
): boolean {
  if (mechanics.duration.kind !== "timed") return false;
  if (mechanics.attachment.kind === "self") return true;
  if (mechanics.attachment.kind !== "hole") return false;
  if (mechanics.attachment.value.kind !== "target") return false;
  return mechanics.attachment.value.selection.mode === "one";
}

function scalarBuffMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "scalarBuff",
  ScalarBuffMechanicsFacts,
  ScalarBuffInvocation,
  ScalarBuffAdmissionIssue
> {
  if (!isScalarBuffRepresentation(source.mechanics)) {
    return { tag: "notRepresented" };
  }
  const mechanics = source.mechanics;
  const issues: Array<{
    readonly failedFact: ScalarBuffFailedFact;
    readonly mechanicsPath: UnitMechanicsPath;
  }> = [];
  const pushIssue = (
    failedFact: ScalarBuffFailedFact,
    mechanicsPath: UnitMechanicsPath,
  ): void => {
    issues.push({ failedFact, mechanicsPath });
  };
  const header = scalarBuffAdmissionHeaderProjection(mechanics, pushIssue);
  const { actionCost, range, duration } = header;
  const branch = Match.value(mechanics).pipe(
    Match.when({ family: "activation" }, (activation) =>
      scalarBuffActivationBranchProjection(
        activation,
        duration,
        mechanics.level,
        pushIssue,
      ),
    ),
    Match.when({ family: "ongoing_effect" }, (ongoing) =>
      scalarBuffOngoingBranchProjection(
        ongoing,
        duration,
        mechanics.level,
        pushIssue,
      ),
    ),
    Match.exhaustive,
  );
  const failures = spellProcedureNonEmpty(issues);
  if (failures !== undefined) {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        failures,
        ({ failedFact, mechanicsPath }) =>
          scalarBuffIssue(failedFact, mechanicsPath),
      ),
    };
  }
  const ready = scalarBuffReadyAdmissionParts(
    actionCost,
    range,
    duration,
    branch,
  );
  if (ready === null) {
    return {
      tag: "unsupported",
      issues: [scalarBuffIssue("effect", spellMechanicsHeaderPath("family"))],
    };
  }
  const facts = scalarBuffFactsFromBranch(
    source.spellDefinitionRuleFacts,
    ready.branch,
    ready.actionCost,
    ready.range,
    mechanics.castingTime,
  );
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "scalarBuff",
      facts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("family"),
          ...spellDurationEvidencePaths(mechanics.duration),
          ...(mechanics.family === "activation"
            ? [
                spellActivationPhasePath(FIRST_ORDINAL),
                spellActivationAttachmentPath(FIRST_ORDINAL),
                spellActivationEffectPath(FIRST_ORDINAL, FIRST_ORDINAL),
              ]
            : [
                spellOngoingAttachmentPath(),
                spellOngoingOperationPath(FIRST_ORDINAL),
                spellOngoingOperationEffectPath(FIRST_ORDINAL),
              ]),
          ...spellConsumedMaterialEvidencePaths(mechanics.components),
        ],
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        admitScalarBuff(executionSource, ctx, facts),
    },
  };
}

type ScalarBuffAdmissionHeaderProjection = {
  readonly actionCost: HealingSpellActionCost | null;
  readonly range: MovementFeet | null;
  readonly duration: ScalarBuffDuration | undefined;
};

function scalarBuffAdmissionHeaderProjection(
  mechanics: ScalarBuffMechanics,
  pushIssue: ScalarBuffIssueReporter,
): ScalarBuffAdmissionHeaderProjection {
  const castingTime = topLevelSpellCastingTime(mechanics);
  const actionCost =
    castingTime === null ? null : scalarBuffSpellActionCost(castingTime);
  if (actionCost === null) {
    pushIssue("castingTime", spellMechanicsHeaderPath("castingTime"));
  }
  const range = scalarBuffSpellRangeFeet(mechanics.range);
  if (range === null) {
    pushIssue("range", spellMechanicsHeaderPath("range"));
  }
  const duration = isScalarBuffDuration(mechanics.duration)
    ? mechanics.duration
    : undefined;
  if (duration === undefined) {
    pushIssue("duration", spellDurationValuePath());
  }
  for (const child of spellDurationChildCoordinates(mechanics.duration)) {
    pushIssue(
      child.branch === "extension" ? "durationExtension" : "durationEnding",
      spellDurationChildPath(child),
    );
  }
  return { actionCost, range, duration };
}

type ScalarBuffReadyAdmissionParts = {
  readonly actionCost: HealingSpellActionCost;
  readonly range: MovementFeet;
  readonly branch: ScalarBuffSupportedBranch;
};

function scalarBuffReadyAdmissionParts(
  actionCost: HealingSpellActionCost | null,
  range: MovementFeet | null,
  duration: ScalarBuffDuration | undefined,
  branch: ScalarBuffBranchProjection,
): ScalarBuffReadyAdmissionParts | null {
  if (actionCost === null) return null;
  if (range === null) return null;
  if (duration === undefined) return null;
  if (branch.tag !== "supported") return null;
  return { actionCost, range, branch };
}

function scalarBuffTemporaryHitPointExpr(
  amount: ScalarBuffTemporaryHitPointProjection,
  slotLevel: SpellSlotLevel,
): DiceExpr {
  return Match.value(amount).pipe(
    Match.when({ kind: "fixed" }, ({ expr }) => expr),
    Match.when({ kind: "linear" }, (linear) => {
      const slotDelta = Math.max(0, slotLevel - linear.startingAtLevel + 1);
      return {
        dice: linear.baseDice + linear.perLevelDice * slotDelta,
        dieSize: linear.baseDieSize,
        flat: linear.baseFlat + linear.perLevelFlat * slotDelta,
      };
    }),
    Match.exhaustive,
  );
}

function scalarBuffExpirationForEffect(
  actorId: CombatantId,
  duration: ScalarBuffNonInstantDuration,
  includeConcentrationDuration: boolean,
): BattleActiveEffectExpiration {
  return scalarBuffExpiration(actorId, duration, includeConcentrationDuration);
}

function scalarBuffEffectForCast(
  actorId: CombatantId,
  spellCombiningKey: SpellCombiningKey,
  facts: ScalarBuffMechanicsFacts,
  slotLevel: SpellSlotLevel,
): ScalarBuffInvocation["effect"] {
  return Match.value(facts).pipe(
    Match.when({ branchKind: "instantaneous" }, ({ effect }) => ({
      kind: "temporaryHitPoints" as const,
      amount: {
        expr: scalarBuffTemporaryHitPointExpr(effect.amount, slotLevel),
      },
    })),
    Match.when({ branchKind: "nonInstant" }, ({ duration, effect }) =>
      scalarBuffNonInstantEffectForCast(
        { actorId, spellCombiningKey },
        effect,
        duration,
        slotLevel,
      ),
    ),
    Match.exhaustive,
  );
}

function scalarBuffNonInstantEffectForCast(
  {
    actorId,
    spellCombiningKey,
  }: {
    readonly actorId: CombatantId;
    readonly spellCombiningKey: SpellCombiningKey;
  },
  effect: ScalarBuffNonTemporaryEffect,
  duration: ScalarBuffNonInstantDuration,
  slotLevel: SpellSlotLevel,
): ScalarBuffInvocation["effect"] {
  return Match.value(effect).pipe(
    Match.when({ kind: "specialSpeedEqualTo" }, ({ speedKind }) => ({
      kind: "activeEffect" as const,
      activeEffect: {
        kind: "specialSpeedGrant" as const,
        sourceCombatantId: actorId,
        speedKind,
        speed: { kind: "equalToSpeed" as const },
        hover: false as const,
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, true),
      },
    })),
    Match.when({ kind: "specialSpeedFixed" }, ({ speedFeet }) => ({
      kind: "activeEffect" as const,
      activeEffect: {
        kind: "specialSpeedGrant" as const,
        sourceCombatantId: actorId,
        speedKind: "fly" as const,
        speed: { kind: "fixed" as const, speedFeet },
        hover: true as const,
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, true),
      },
    })),
    Match.when({ kind: "speedDelta" }, ({ deltaFeet }) => ({
      kind: "activeEffect" as const,
      activeEffect: {
        kind: "speedModifier" as const,
        sourceCombatantId: actorId,
        change: { kind: "delta" as const, deltaFeet },
        overlap: { kind: "sameSpell" as const, spellCombiningKey },
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, false),
      },
    })),
    Match.when({ kind: "armorClassBonus" }, ({ bonus }) => ({
      kind: "activeEffect" as const,
      activeEffect: {
        kind: "spellArmorClassBonus" as const,
        sourceCombatantId: actorId,
        spellCombiningKey,
        bonus,
        negatesRepeatedDamageAllocation: false,
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, false),
      },
    })),
    Match.when({ kind: "armorClassFloor" }, ({ floor }) => ({
      kind: "activeEffect" as const,
      activeEffect: {
        kind: "spellArmorClassFloor" as const,
        sourceCombatantId: actorId,
        floor,
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, false),
      },
    })),
    Match.when({ kind: "damageResistances" }, ({ damageTypes }) => ({
      kind: "damageResistances" as const,
      activeEffects: spellProcedureMapNonEmpty(damageTypes, (damageType) => ({
        kind: "damageResistance" as const,
        sourceCombatantId: actorId,
        damageType,
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, true),
      })),
    })),
    Match.when({ kind: "hitPointMaximumIncrease" }, ({ amount }) => ({
      kind: "hitPointMaximumIncrease" as const,
      activeEffect: {
        kind: "hitPointMaximumIncrease" as const,
        sourceCombatantId: actorId,
        spellCombiningKey,
        amount:
          amount.base +
          amount.perLevel * Math.max(0, slotLevel - amount.startingAtLevel),
        expiresAt: scalarBuffExpirationForEffect(actorId, duration, false),
      },
    })),
    Match.exhaustive,
  );
}

function admitScalarBuff(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: ScalarBuffMechanicsFacts,
): readonly ScalarBuffInvocation[] {
  if (
    (facts.castingTime.kind === "minutes" ||
      facts.castingTime.kind === "hours") &&
    ctx.castingSource.tag !== "statBlock"
  )
    return [];
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly ScalarBuffInvocation[] => {
      if (slot.spellLevel < facts.level) return [];
      return [
        {
          ...slot.facts,
          procedure: "scalarBuff",
          actionCost: spellAdmissionActionCost(ctx, facts.actionCost),
          targeting: scalarBuffTargetingForSlot(
            facts.targeting,
            slot.spellLevel,
          ),
          effect: scalarBuffEffectForCast(
            ctx.actor.combatantId,
            spell.spellCombiningKey,
            facts,
            slot.spellLevel,
          ),
          rangeFeet: facts.rangeFeet,
        },
      ];
    },
  );
}

function discoverScalarBuffCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<ScalarBuffInvocation>,
): readonly BattleActDiscoveryCandidate[] {
  if (invocation.targeting.kind === "self") {
    const initialHoles = scalarBuffInitialHoles(invocation);
    const castActs = [
      {
        subject: spellCastSelectionSubject(actorId, invocation),
        initialHoles,
      },
      ...scalarBuffSubtleMetamagicCastActs({
        state,
        actorId,
        invocation,
        initialHoles,
      }),
    ];
    return [...castActs, ...readiedSpellAct(state, actorId, invocation)];
  }
  if (!isScalarBuffTargetListInvocation(invocation)) {
    return [];
  }
  const targetHole = targetListSpellUsesTargetListHole(invocation)
    ? spellTargetListHole(state, actorId, invocation)
    : spellTargetHole(state, actorId, invocation);
  const castActs =
    targetHole.choices.length === 0
      ? []
      : [
          {
            subject: spellCastSelectionSubject(actorId, invocation),
            initialHoles: [targetHole],
          },
          ...scalarBuffSubtleMetamagicCastActs({
            state,
            actorId,
            invocation,
            initialHoles: [targetHole],
          }),
        ];
  return [...castActs, ...readiedSpellAct(state, actorId, invocation)];
}

function scalarBuffSubtleMetamagicCastActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<
    import("../../battle-state-execution.ts").BattleExecutableSpellInvocation<ScalarBuffInvocation>
  >;
  readonly initialHoles: readonly BattleHole[];
}): readonly BattleActDiscoveryCandidate[] {
  const subject = spellCastSelectionSubject(input.actorId, input.invocation);
  return discoverSubtleSpellMetamagicSelections({
    actor: input.state.combatants.get(input.actorId),
    invocation: input.invocation,
    subject,
  }).map((metamagic) => {
    return {
      subject: {
        ...subject,
        metamagic,
      },
      initialHoles: input.initialHoles,
    };
  });
}

function scalarBuffInitialHoles(
  invocation: BattleExecutableSpellInvocation<ScalarBuffInvocation>,
): readonly ReturnType<typeof spellScalarBuffRollHole>[] {
  return invocation.effect.kind === "temporaryHitPoints"
    ? [spellScalarBuffRollHole(invocation)]
    : [];
}

function scalarBuffTemporaryHitPointChoiceKey(
  cast: ScalarBuffResolveInput,
  recipientId: CombatantId,
): string {
  return `battle:scalar-buff:temporary-hit-point-choice:${JSON.stringify([
    cast.actorId,
    cast.invocation.sourceProcedureRef,
    recipientId,
  ])}`;
}

function validateScalarBuffTemporaryHitPointChoiceAddresses(
  cast: ScalarBuffResolveInput,
  targetIds: readonly CombatantId[],
): string | null {
  const choices = cast.fillSet.temporaryHitPointChoices;
  if (choices.length === 0) return null;
  if (cast.fillSet.healingRoll === undefined) {
    return "Temporary Hit Point choices require a completed grant roll.";
  }
  const targetChoices = new Set(
    targetIds.map((targetId) =>
      holeId(scalarBuffTemporaryHitPointChoiceKey(cast, targetId)),
    ),
  );
  return choices.every((choice) => targetChoices.delete(choice.holeId))
    ? null
    : "Each Temporary Hit Point choice must answer a different recipient.";
}

function scalarBuffTemporaryHitPointChoiceHole(input: {
  readonly cast: ScalarBuffResolveInput;
  readonly recipientId: CombatantId;
  readonly existingTemporaryHitPoints: Hp;
  readonly grantedTemporaryHitPoints: Hp;
}): BattleTemporaryHitPointChoiceHole {
  const {
    cast,
    recipientId,
    existingTemporaryHitPoints,
    grantedTemporaryHitPoints,
  } = input;
  const sourceProcedureRef = cast.invocation.sourceProcedureRef;
  const key = scalarBuffTemporaryHitPointChoiceKey(cast, recipientId);
  return {
    kind: "temporaryHitPointChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose which Temporary Hit Points to keep",
    sourceCombatantId: cast.actorId,
    sourceProcedureRef,
    recipientId,
    existingTemporaryHitPoints,
    grantedTemporaryHitPoints,
  };
}

type ScalarBuffTemporaryHitPointSettlement =
  | {
      readonly tag: "ready";
      /** What each creature gets that doesn't keep its own instead. */
      readonly amounts: ReadonlyMap<CombatantId, Hp>;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

function scalarBuffTemporaryHitPointSettlement(
  input: ScalarBuffResolveInput,
  targetIds: readonly CombatantId[],
  grantedTemporaryHitPoints: Hp,
): ScalarBuffTemporaryHitPointSettlement {
  const state = input.input.state;
  const choices = input.fillSet.temporaryHitPointChoices;
  const pending: BattleTemporaryHitPointChoiceHole[] = [];
  const answered = new Set<BattleTemporaryHitPointChoiceHole["holeId"]>();
  const amounts = new Map<CombatantId, Hp>();
  for (const recipientId of targetIds) {
    const recipient = state.combatants.get(recipientId);
    if (recipient === undefined) {
      return {
        tag: "result",
        result: invalidResult(
          state,
          "invalidFill",
          "Temporary Hit Points require an admitted recipient.",
        ),
      };
    }
    if (recipient.tempHp === 0) {
      amounts.set(recipientId, grantedTemporaryHitPoints);
      continue;
    }
    const hole = scalarBuffTemporaryHitPointChoiceHole({
      cast: input,
      recipientId,
      existingTemporaryHitPoints: recipient.tempHp,
      grantedTemporaryHitPoints,
    });
    const choice = choices.find((fill) => fill.holeId === hole.holeId);
    if (choice === undefined) {
      pending.push(hole);
      continue;
    }
    answered.add(hole.holeId);
    if (choice.value === "replaceWithGranted")
      amounts.set(recipientId, grantedTemporaryHitPoints);
  }
  if (answered.size !== choices.length) {
    return {
      tag: "result",
      result: invalidResult(
        state,
        "invalidFill",
        "Each Temporary Hit Point choice must answer a different offered choice.",
      ),
    };
  }
  const [first, ...rest] = pending;
  return first === undefined
    ? { tag: "ready", amounts }
    : {
        tag: "result",
        result: needsHolesResult(state, input.input.subject, [first, ...rest]),
      };
}

function scalarBuffTargetWithActiveEffects(
  target: BattleCreatureState,
  actorId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  templates: ReadonlyNonEmptyArray<ScalarBuffActiveEffectTemplate>,
): BattleCreatureState {
  const [first, ...rest] = templates;
  const sourced = (template: ScalarBuffActiveEffectTemplate) => ({
    ...template,
    sourceProcedureRef,
    sourceCombatantId: actorId,
  });
  const allocation = allocateBattleEffectOccurrencesForCreature({
    owner: target,
    effects: [sourced(first), ...rest.map(sourced)],
  });
  return battleCreatureWithSpellActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects,
    ...allocation.effects,
  ]);
}

function applyScalarBuffEffect(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: BattleExecutableSpellInvocation<ScalarBuffInvocation>,
  temporaryHitPointAmounts: ReadonlyMap<CombatantId, Hp>,
): BattleState {
  const scalarEffect = invocation.effect;
  return targetIds.reduce((nextState, targetId) => {
    const target = nextState.combatants.get(targetId);
    if (target === undefined) {
      return nextState;
    }
    if (scalarEffect.kind === "temporaryHitPoints") {
      const tempHp = temporaryHitPointAmounts.get(targetId);
      return tempHp === undefined
        ? nextState
        : battleWithCreature(
            nextState,
            creatureWithOtherTemporaryHitPoints(target, tempHp),
          );
    }
    if (scalarEffect.kind === "hitPointMaximumIncrease") {
      const allocation = allocateBattleEffectOccurrenceForCreature({
        owner: target,
        effect: {
          ...scalarEffect.activeEffect,
          sourceProcedureRef: invocation.sourceProcedureRef,
          sourceCombatantId: actorId,
        },
      });
      const nextTarget = applyHitPointMaximumIncrease(
        allocation.owner,
        allocation.effect,
      );
      return {
        ...nextState,
        combatants: new Map(nextState.combatants).set(targetId, nextTarget),
      };
    }
    const templates =
      scalarEffect.kind === "damageResistances"
        ? scalarEffect.activeEffects
        : ([scalarEffect.activeEffect] as const);
    const replacing = target.activeEffects.filter(
      (effect) =>
        effect.kind === templates[0].kind &&
        effect.sourceProcedureRef === invocation.sourceProcedureRef,
    );
    const nextTarget = scalarBuffTargetWithActiveEffects(
      {
        ...target,
        activeEffects: target.activeEffects.filter(
          (effect) => !replacing.includes(effect),
        ),
      },
      actorId,
      invocation.sourceProcedureRef,
      templates,
    );
    const applied = {
      ...nextState,
      combatants: new Map(nextState.combatants).set(targetId, nextTarget),
    };
    return battleStateWithFlySpeedGrantEndFallCleanupFrames(
      applied,
      grantedFlightEndFallCleanupFramesForExpiredEffects(
        targetId,
        replacing,
        nextTarget.activeEffects,
      ),
    );
  }, state);
}

function resolveScalarBuffTemporaryHitPoints(
  input: ScalarBuffResolveInput,
  targetIds: readonly CombatantId[],
): ScalarBuffTemporaryHitPointSettlement {
  const roll = input.fillSet.healingRoll;
  if (roll === undefined) {
    return {
      tag: "result",
      result: needsHolesResult(input.input.state, input.input.subject, [
        spellScalarBuffRollHole(input.invocation),
      ]),
    };
  }
  const validation = validateScalarBuffTemporaryHitPointsFill(
    roll,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation !== null) {
    return {
      tag: "result",
      result: invalidResult(input.input.state, "invalidFill", validation),
    };
  }
  /* v8 ignore stop -- @preserve */
  const grant = scalarBuffTemporaryHitPointsAmount(input.invocation, roll);
  if (grant > 0)
    return scalarBuffTemporaryHitPointSettlement(input, targetIds, Hp(grant));
  return input.fillSet.temporaryHitPointChoices.length === 0
    ? { tag: "ready", amounts: new Map() }
    : {
        tag: "result",
        result: invalidResult(
          input.input.state,
          "invalidFill",
          "Temporary Hit Point choices require a positive grant.",
        ),
      };
}

function resolveScalarBuff(
  input: ScalarBuffResolveInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !fillsBelongToSpellCastHoles(
      input.input.fills.filter(
        (fill) => fill.kind !== "temporaryHitPointChoice",
      ),
      [
        ATTACK_TARGET_HOLE_ID,
        spellTargetListHoleId(input.invocation),
        spellScalarBuffRollHole(input.invocation).holeId,
      ],
    )
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Scalar buff spells use target fills and optional scalar dice roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetSelectionResolution = spellSelectionResolution(
    input.input.state,
    input.input.subject,
    scalarBuffSpellTargetSelection(input),
  );
  if (targetSelectionResolution.tag === "resolution")
    return targetSelectionResolution.result;
  const targetSelection = targetSelectionResolution.selection;

  const choiceAddressError = validateScalarBuffTemporaryHitPointChoiceAddresses(
    input,
    targetSelection.targetIds,
  );
  if (choiceAddressError !== null) {
    return invalidResult(input.input.state, "invalidFill", choiceAddressError);
  }

  const spellCastReactionWindow = maybeOpenConfiguredSpellCastReactionWindow({
    resolution: input,
    targetIds: targetSelection.targetIds,
  });
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }

  const temporaryHitPoints: ScalarBuffTemporaryHitPointSettlement =
    input.invocation.effect.kind === "temporaryHitPoints"
      ? resolveScalarBuffTemporaryHitPoints(input, targetSelection.targetIds)
      : ({ tag: "ready", amounts: new Map<CombatantId, Hp>() } as const);
  if (temporaryHitPoints.tag === "result") return temporaryHitPoints.result;

  return completeSpellActiveEffectCast({
    resolution: input,
    ...optionalProperty("actionCostOverride", input.actionCostOverride),
    applyEffect: (state) =>
      applyScalarBuffEffect(
        state,
        input.actorId,
        targetSelection.targetIds,
        input.invocation,
        temporaryHitPoints.amounts,
      ),
  });
}

const ScalarBuffInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("scalarBuff"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literals(["magicAction", "bonusAction"]),
    targeting: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("self"),
      }),
      Schema.Struct({
        kind: Schema.Literal("targetList"),
        minTargets: Schema.Literal(1),
        maxTargets: Schema.Finite,
        requiredTargetDisposition: Schema.Literals(["unrestricted", "willing"]),
      }),
    ]),
    effect: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("temporaryHitPoints"),
        amount: Schema.Struct({
          expr: DiceExprSchema,
        }),
      }),
      Schema.Struct({
        kind: Schema.Literal("activeEffect"),
        activeEffect: ScalarBuffActiveEffectTemplateSchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("damageResistances"),
        activeEffects: Schema.NonEmptyArray(DamageResistanceTemplateSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("hitPointMaximumIncrease"),
        activeEffect: HitPointMaximumIncreaseTemplateSchema,
      }),
    ]),
    rangeFeet: MovementFeet,
  }),
);
export const scalarBuffProfile: SpellProcedureDeclaration<
  "scalarBuff",
  ScalarBuffInvocation,
  ScalarBuffMechanicsFacts,
  ScalarBuffAdmissionIssue
> = {
  procedure: "scalarBuff",
  executionSchema: ScalarBuffInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics: scalarBuffMechanicsAdmission,
  discoverCastAct: discoverScalarBuffCastAct,
  resolve: resolveScalarBuff,
};
