import { optionalProperty } from "../../optional-property.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation spell.invocation-conjure-woodland-beings-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
//
// A Concentration Emanation that originates from its caster and moves with
// it. Whenever the Emanation enters a creature's space, a creature enters it,
// or one ends its turn there, the creature makes a Wisdom save, for half
// damage on a success, once per turn. The record says what else the spell
// does: Spirit Guardians lets its caster designate creatures it leaves
// unaffected, has the caster pick the damage type at casting and halves the
// others' Speed in it; Conjure Woodland Beings fixes its damage type, lets
// the caster force each save or not, and lets the caster take the Disengage
// action as a Bonus Action while it lasts. The table owns where creatures
// are: it reports who is in the Emanation and each trigger, and it runs a
// save only when the caster forces one.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Spirit Guardians": Action; Self;
//     Concentration up to 10 minutes; 15-foot Emanation; designate creatures
//     to be unaffected; Speed halved in the Emanation; Wisdom save when the
//     Emanation enters a creature's space, a creature enters it, or ends its
//     turn there; 3d8 Radiant (good or neutral) or Necrotic (evil), half on a
//     success; once per turn; +1d8 per slot level above 3.
//   - .references/srd-5.2.1/spells.md "Conjure Woodland Beings": Action;
//     Self; Concentration up to 10 minutes; 10-foot Emanation; "you can
//     force that creature to make a Wisdom saving throw" on the same three
//     triggers; 5d8 Force, half on a success; once per turn; Disengage as a
//     Bonus Action for the duration; +1d8 per slot level above 4.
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
import { DamageTypeSchema, DiceExprSchema } from "@dnd/surface/surface/schema";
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
  DamageType,
  DiceExpr,
  OngoingTrigger,
  SpellMechanics,
  UsageLimit,
} from "@dnd/surface/surface/types";
import type {
  OriginAttachedPersistentAreaCasterBonusAction,
  OriginAttachedPersistentAreaDamage,
  OriginAttachedPersistentAreaLifecycle,
} from "../../procedure-execution/spell-procedure-execution.ts";
import { ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_APPLICATIONS } from "../../procedure-execution/spell-procedure-execution.ts";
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

const ORIGIN_ATTACHED_PERSISTENT_AREA_DURATION_MINUTES = 10;
const ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPE_CHOICES = [
  "radiant",
  "necrotic",
] as const;
const ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO = {
  kind: "ratio",
  numerator: 1,
  denominator: 2,
} as const;
const ORIGIN_ATTACHED_PERSISTENT_AREA_CASTER_BONUS_ACTION = {
  kind: "standardAction",
  action: "disengage",
} as const;

export const ORIGIN_ATTACHED_PERSISTENT_AREA_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "durationTicks",
  "attachment",
  "speedOperation",
  "areaEntersSpaceOperation",
  "enterOperation",
  "endTurnOperation",
  "casterBonusActionOperation",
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

// What the save's damage type is: one the caster picks at casting, or one
// the spell fixes.
type OriginAttachedPersistentAreaDamageTypeFact =
  | { readonly kind: "castingChoice" }
  | { readonly kind: "fixed"; readonly damageType: DamageType };

// Damage that grows by whole dice of the base's size for each slot level
// above the spell's.
type OriginAttachedSlotScaledDamageAmount = Extract<
  OriginAttachedPersistentAreaDamageAmount,
  { readonly kind: "linear_per_level" }
>;

// The damage the saves deal: every save deals the same.
type OriginAttachedPersistentAreaSaveDamage = {
  readonly amount: OriginAttachedSlotScaledDamageAmount;
  readonly damageType: OriginAttachedPersistentAreaDamageTypeFact;
};

// One save trigger's save: its damage, and whether the trigger forces it.
type OriginAttachedPersistentAreaSave = {
  readonly targetVisibility?: "caster_can_see";
  readonly saveDamage: OriginAttachedPersistentAreaSaveDamage;
  readonly saveApplication: OriginAttachedPersistentAreaLifecycle["saveApplication"];
};

type OriginAttachedPersistentAreaMechanicsFacts =
  SpellProcedureMechanicsFacts & {
    readonly radiusFeet: MovementFeetType;
    readonly saveDamage: OriginAttachedPersistentAreaSaveDamage;
    readonly lifecycle: OriginAttachedPersistentAreaLifecycle;
    readonly casterBonusAction: OriginAttachedPersistentAreaCasterBonusAction;
  };

// The operations in the order the record lists them: an optional Speed
// operation, the three save triggers, then an optional Bonus Action the
// caster spends on the spell.
const ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES = [
  "areaEntersSpace",
  "enter",
  "endTurn",
] as const;
type OriginAttachedPersistentAreaOperationRole =
  | "speed"
  | (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES)[number]
  | "casterBonusAction";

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
    Match.when("on_caster_spends_action", () => "casterBonusAction" as const),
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
      "on_creature_starts_turn_within_distance_of_spatial_manifestation",
      "on_creature_exits_area",
      "on_caster_moves_on_turn",
      "on_structure_collapses",
      "on_attached_spends_action",
      "on_affected_creature_spends_action",
      "on_creature_studies",
      () => null,
    ),
    Match.exhaustive,
  );
}

function operationHasRole(
  operation: OriginAttachedPersistentAreaOperation | undefined,
  role: OriginAttachedPersistentAreaOperationRole,
): operation is OriginAttachedPersistentAreaOperation {
  return (
    operation !== undefined &&
    originAttachedOperationRole(operation.trigger) === role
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

// The Emanation's radius, when the attachment is one originating from the
// caster.
function originAttachedRadiusFeet(
  attachment: OriginAttachedPersistentAreaMechanics["attachment"],
): number | null {
  return attachment.kind === "area" &&
    attachment.origin.kind === "self" &&
    attachment.shape.kind === "emanation" &&
    typeof attachment.shape.radiusFeet === "number" &&
    attachment.shape.radiusFeet > 0 &&
    hasNoOtherAreaFacts(attachment)
    ? attachment.shape.radiusFeet
    : null;
}

function originAttachedUnaffectedCreatures(
  attachment: OriginAttachedPersistentAreaMechanics["attachment"],
): OriginAttachedPersistentAreaLifecycle["unaffectedCreatures"] {
  return attachment.kind === "area" &&
    attachment.unaffectedCreatures !== undefined
    ? "casterDesignatesAtCasting"
    : "noneDesignated";
}

function isOriginAttachedSpeedOperation(
  operation: OriginAttachedPersistentAreaOperation,
): boolean {
  return (
    operation.usageLimit === undefined &&
    operation.predicate === undefined &&
    operation.effect.kind === "set_speed_ratio" &&
    operation.effect.numerator ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO.numerator &&
    operation.effect.denominator ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO.denominator
  );
}

// "You can take the Disengage action as a Bonus Action for the spell's
// duration": a Bonus Action the caster spends on the spell, from the turn it
// is cast, that takes the Disengage action.
function isOriginAttachedCasterDisengageOperation(
  operation: OriginAttachedPersistentAreaOperation,
): boolean {
  const { trigger, effect } = operation;
  return (
    operation.usageLimit === undefined &&
    operation.predicate === undefined &&
    trigger.kind === "on_caster_spends_action" &&
    trigger.cost.kind === "bonus_action" &&
    trigger.laterTurnsOnly === undefined &&
    effect.kind === "take_standard_action" &&
    effect.action ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_CASTER_BONUS_ACTION.action &&
    effect.cost === "included_in_effect"
  );
}

// The damage grows by whole dice for each slot level above the spell's: the
// record may name the spell's level or the first higher one.
function isOriginAttachedDamageAmount(
  amount: OriginAttachedPersistentAreaDamageAmount,
  level: number,
): amount is OriginAttachedSlotScaledDamageAmount {
  if (amount.kind !== "linear_per_level") return false;
  return (
    amount.axis === "slot" &&
    (amount.startingAtLevel === level ||
      amount.startingAtLevel === level + 1) &&
    hasOnlyWholeDice(amount)
  );
}

// Whole dice of one size and nothing else: the base rolls some dice of a real
// die, and no flat or modifier term is added.
function hasOnlyWholeDice(
  amount: OriginAttachedSlotScaledDamageAmount,
): boolean {
  const { base, perLevel } = amount;
  return (
    base.dice > 0 &&
    base.dieSize > 1 &&
    [
      base.flat,
      base.spellcastingMod,
      base.abilityModifier,
      perLevel?.flat,
      perLevel?.dieSize,
    ].every((modifier) => modifier === undefined) &&
    (perLevel?.dice ?? 0) > 0
  );
}

function originAttachedDamageTypeFact(
  damageType: Extract<
    OriginAttachedPersistentAreaSaveGate["onFail"],
    { readonly kind: "damage" }
  >["damageType"],
): OriginAttachedPersistentAreaDamageTypeFact | null {
  if (typeof damageType === "string") return { kind: "fixed", damageType };
  if (damageType.kind !== "hole") return null;
  const { value } = damageType;
  return typeof value === "object" &&
    value.kind === "choice" &&
    value.options.length ===
      ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPE_CHOICES.length &&
    ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPE_CHOICES.every((choice) =>
      value.options.includes(choice),
    )
    ? { kind: "castingChoice" }
    : null;
}

// The operation's effect, when it is a Wisdom save against the caster's spell
// save DC for half damage on a success, that every trigger forces or that the
// caster can force ("you can force that creature to make a ... save").
function originAttachedSaveGate(
  operation: OriginAttachedPersistentAreaOperation,
): OriginAttachedPersistentAreaSaveGate | null {
  const { effect } = operation;
  return effect.kind === "save_gate" &&
    effect.attachment === undefined &&
    effect.ability === "wis" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "half_damage" &&
    operation.predicate === undefined
    ? effect
    : null;
}

// The save the operation's effect gives, if the battle supports it.
function originAttachedSave(
  operation: OriginAttachedPersistentAreaOperation,
  level: number,
): OriginAttachedPersistentAreaSave | null {
  const gate = originAttachedSaveGate(operation);
  if (gate?.onFail.kind !== "damage") return null;
  const { amount } = gate.onFail;
  const damageType = originAttachedDamageTypeFact(gate.onFail.damageType);
  return damageType !== null && isOriginAttachedDamageAmount(amount, level)
    ? {
        saveDamage: { amount, damageType },
        ...optionalProperty("targetVisibility", gate.targetVisibility),
        saveApplication:
          gate.saveApplication === undefined
            ? "forcedOnEveryTrigger"
            : "casterMayForce",
      }
    : null;
}

// Whether two saves deal the same damage the same way. The amounts carry
// only the fields isOriginAttachedDamageAmount admits.
function sameOriginAttachedSave(
  save: OriginAttachedPersistentAreaSave,
  other: OriginAttachedPersistentAreaSave,
): boolean {
  return (
    save.saveApplication === other.saveApplication &&
    save.targetVisibility === other.targetVisibility &&
    sameOriginAttachedDamageAmount(
      save.saveDamage.amount,
      other.saveDamage.amount,
    ) &&
    sameOriginAttachedDamageType(
      save.saveDamage.damageType,
      other.saveDamage.damageType,
    )
  );
}

function sameOriginAttachedDamageAmount(
  amount: OriginAttachedSlotScaledDamageAmount,
  other: OriginAttachedSlotScaledDamageAmount,
): boolean {
  return (
    amount.startingAtLevel === other.startingAtLevel &&
    amount.base.dice === other.base.dice &&
    amount.base.dieSize === other.base.dieSize &&
    amount.perLevel?.dice === other.perLevel?.dice
  );
}

function sameOriginAttachedDamageType(
  damageType: OriginAttachedPersistentAreaDamageTypeFact,
  other: OriginAttachedPersistentAreaDamageTypeFact,
): boolean {
  return Match.value(damageType).pipe(
    Match.when({ kind: "castingChoice" }, () => other.kind === "castingChoice"),
    Match.when(
      { kind: "fixed" },
      (fixed) =>
        other.kind === "fixed" && other.damageType === fixed.damageType,
    ),
    Match.exhaustive,
  );
}

// A self Emanation, a save trigger on the Emanation entering a creature's
// space, and a save for damage: any two of the three own the record. A self
// range goes with every self Emanation, so it is no separate witness, and
// other self Emanations (Aura of Life) stay with their own profiles.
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
        present: originAttachedRadiusFeet(mechanics.attachment) !== null,
      },
      {
        name: "areaEntersSpaceOperation",
        present: roles.includes("areaEntersSpace") && !roles.includes(null),
      },
      {
        name: "saveDamageOperation",
        present: mechanics.operations.some(
          ({ effect }) =>
            effect.kind === "save_gate" && effect.onFail.kind === "damage",
        ),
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

// The header either holds, with the Emanation's radius, or fails.
type OriginAttachedHeaderCheck =
  | { readonly tag: "held"; readonly radiusFeet: number }
  | Extract<OriginAttachedOperationCheck, { readonly tag: "failed" }>;

function originAttachedHeaderCheck(
  mechanics: OriginAttachedPersistentAreaMechanics,
): OriginAttachedHeaderCheck {
  const radiusFeet = originAttachedRadiusFeet(mechanics.attachment);
  if (radiusFeet === null) {
    return {
      tag: "failed",
      failures: [
        {
          failedFact: "attachment",
          mechanicsPath: spellOngoingAttachmentPath(),
        },
        ...originAttachedHeaderFailures(mechanics),
      ],
    };
  }
  const [first, ...rest] = originAttachedHeaderFailures(mechanics);
  return first === undefined
    ? { tag: "held", radiusFeet }
    : { tag: "failed", failures: [first, ...rest] };
}

function originAttachedHeaderFailures(
  mechanics: OriginAttachedPersistentAreaMechanics,
): readonly OriginAttachedPersistentAreaFailure[] {
  const { duration } = mechanics;
  const durationTicks = ongoingAreaSpellDurationTicks(duration);
  return [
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
  ];
}

// The roles the record's operations must hold, in order: the Speed operation
// and the caster's Bonus Action are there when the record lists them.
function originAttachedOperationLayout(
  operations: readonly OriginAttachedPersistentAreaOperation[],
): readonly OriginAttachedPersistentAreaOperationRole[] {
  const leading = operationHasRole(operations[0], "speed")
    ? (["speed"] as const)
    : [];
  const trailing = operationHasRole(
    operations[
      leading.length + ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES.length
    ],
    "casterBonusAction",
  )
    ? (["casterBonusAction"] as const)
    : [];
  return [
    ...leading,
    ...ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES,
    ...trailing,
  ];
}

// The operations either hold or fail. They hold when each holds its role, in
// order, the three saves are the same save, and they share one once-per-turn
// limit; the held check carries that save.
type OriginAttachedOperationCheck =
  | {
      readonly tag: "held";
      readonly layout: readonly OriginAttachedPersistentAreaOperationRole[];
      readonly save: OriginAttachedPersistentAreaSave;
    }
  | {
      readonly tag: "failed";
      readonly failures: ReadonlyNonEmptyArray<OriginAttachedPersistentAreaFailure>;
    };

function originAttachedOperationCheck(
  operations: readonly OriginAttachedPersistentAreaOperation[],
  level: number,
): OriginAttachedOperationCheck {
  const layout = originAttachedOperationLayout(operations);
  const saveOffset = layout.indexOf(
    ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES[0],
  );
  const saves = originAttachedSavesCheck(operations, saveOffset, level);
  const failures = [
    ...layout.flatMap((role, index) =>
      Match.value(role).pipe(
        Match.whenOr("speed", "casterBonusAction", (otherRole) =>
          originAttachedRoleFailures(operations[index], otherRole, index),
        ),
        // originAttachedSavesCheck checks the save triggers, once each.
        Match.whenOr("areaEntersSpace", "enter", "endTurn", () => []),
        Match.exhaustive,
      ),
    ),
    ...(saves.tag === "failed" ? saves.failures : []),
    ...originAttachedExtraOperationFailures(operations, layout.length),
    ...originAttachedLimitFailures(
      operations,
      ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES.map(
        (_, index) => saveOffset + index,
      ),
    ),
  ];
  const [first, ...rest] = failures;
  if (first !== undefined) return { tag: "failed", failures: [first, ...rest] };
  return saves.tag === "held"
    ? { tag: "held", layout, save: saves.save }
    : saves;
}

type OriginAttachedSavesCheck =
  | { readonly tag: "held"; readonly save: OriginAttachedPersistentAreaSave }
  | Extract<OriginAttachedOperationCheck, { readonly tag: "failed" }>;

// The three save triggers' save, parsed once: the first trigger's, which the
// later triggers must repeat.
function originAttachedSavesCheck(
  operations: readonly OriginAttachedPersistentAreaOperation[],
  saveOffset: number,
  level: number,
): OriginAttachedSavesCheck {
  const [firstRole, ...laterRoles] = ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES;
  const first = originAttachedRoleSave(
    operations,
    firstRole,
    saveOffset,
    level,
  );
  if (first === null) {
    return {
      tag: "failed",
      failures: [originAttachedSaveFailure(firstRole, saveOffset)],
    };
  }
  const [failure, ...rest] = laterRoles.flatMap((role, laterIndex) => {
    const index = saveOffset + laterIndex + 1;
    const later = originAttachedRoleSave(operations, role, index, level);
    return later !== null && sameOriginAttachedSave(later, first)
      ? []
      : [originAttachedSaveFailure(role, index)];
  });
  return failure === undefined
    ? { tag: "held", save: first }
    : { tag: "failed", failures: [failure, ...rest] };
}

function originAttachedRoleSave(
  operations: readonly OriginAttachedPersistentAreaOperation[],
  role: (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES)[number],
  index: number,
  level: number,
): OriginAttachedPersistentAreaSave | null {
  const operation = operations[index];
  return operationHasRole(operation, role)
    ? originAttachedSave(operation, level)
    : null;
}

function originAttachedSaveFailure(
  role: (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES)[number],
  index: number,
): OriginAttachedPersistentAreaFailure {
  return {
    failedFact: `${role}Operation`,
    mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
  };
}

// The roles other than the save triggers, which originAttachedSavesCheck
// checks with their saves.
type OriginAttachedPersistentAreaOtherRole = Exclude<
  OriginAttachedPersistentAreaOperationRole,
  (typeof ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_ROLES)[number]
>;

// Whether the operation at a role's place holds that role.
function originAttachedRoleHolds(
  operation: OriginAttachedPersistentAreaOperation,
  role: OriginAttachedPersistentAreaOtherRole,
): boolean {
  return Match.value(role).pipe(
    Match.when("speed", () => isOriginAttachedSpeedOperation(operation)),
    Match.when("casterBonusAction", () =>
      isOriginAttachedCasterDisengageOperation(operation),
    ),
    Match.exhaustive,
  );
}

function originAttachedRoleFailures(
  operation: OriginAttachedPersistentAreaOperation | undefined,
  role: OriginAttachedPersistentAreaOtherRole,
  index: number,
): readonly OriginAttachedPersistentAreaFailure[] {
  return originAttachedFailureIf(
    operationHasRole(operation, role) &&
      originAttachedRoleHolds(operation, role),
    `${role}Operation`,
    spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
  );
}

function originAttachedExtraOperationFailures(
  operations: readonly OriginAttachedPersistentAreaOperation[],
  layoutLength: number,
): readonly OriginAttachedPersistentAreaFailure[] {
  return operations.slice(layoutLength).map(
    (_, index): OriginAttachedPersistentAreaFailure => ({
      failedFact: "operationCount",
      mechanicsPath: spellOngoingOperationPath(
        PositiveInteger(layoutLength + index + 1),
      ),
    }),
  );
}

function originAttachedLimitFailures(
  operations: readonly OriginAttachedPersistentAreaOperation[],
  saveIndexes: readonly number[],
): readonly OriginAttachedPersistentAreaFailure[] {
  const limits: readonly (UsageLimit | undefined)[] = saveIndexes.map(
    (index) => operations[index]?.usageLimit,
  );
  const group = sharedOncePerTurnLimitGroup(limits);
  return group !== null && group.length > 0
    ? []
    : saveIndexes.map((index) => ({
        failedFact: "oncePerTurnLimitGroup" as const,
        mechanicsPath: spellOngoingOperationPath(PositiveInteger(index + 1)),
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

// The invocation's damage at a slot: the type the caster picks among at
// casting, or the spell's own.
function originAttachedInvocationDamage(
  saveDamage: OriginAttachedPersistentAreaSaveDamage,
  expr: DiceExpr,
): OriginAttachedPersistentAreaDamage {
  return Match.value(saveDamage.damageType).pipe(
    Match.when({ kind: "castingChoice" }, () => ({
      kind: "castingChoice" as const,
      expr,
      damageTypeChoices: ORIGIN_ATTACHED_PERSISTENT_AREA_DAMAGE_TYPE_CHOICES,
    })),
    Match.when({ kind: "fixed" }, ({ damageType }) => ({
      kind: "fixed" as const,
      expr,
      damageType,
    })),
    Match.exhaustive,
  );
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
        amount: facts.saveDamage.amount,
        spellLevel: facts.level,
        slotLevel: slot.spellLevel,
      });
      return Number(slot.spellLevel) < facts.level || expr === null
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: facts.lifecycle,
              casterBonusAction: facts.casterBonusAction,
              ability: "wis",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "selfOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: durationTicks.success,
              rangeFeet: movementFeet(0),
              damage: originAttachedInvocationDamage(facts.saveDamage, expr),
            },
          ];
    },
  );
}

function originAttachedPersistentAreaConsumedPaths(
  mechanics: OriginAttachedPersistentAreaMechanics,
  layout: readonly OriginAttachedPersistentAreaOperationRole[],
): ReadonlyNonEmptyArray<SpellMechanicsBranchPath> {
  return [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("family"),
    spellDurationValuePath(),
    spellOngoingAttachmentPath(),
    ...layout.flatMap((_, index) => [
      spellOngoingOperationPath(PositiveInteger(index + 1)),
      spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
    ]),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
}

// The lifecycle and caster facts the record's attachment and operations give.
function originAttachedLifecycleFacts(
  mechanics: OriginAttachedPersistentAreaMechanics,
  layout: readonly OriginAttachedPersistentAreaOperationRole[],
  saveApplication: OriginAttachedPersistentAreaLifecycle["saveApplication"],
  targetVisibility: "caster_can_see" | undefined,
): Pick<
  OriginAttachedPersistentAreaMechanicsFacts,
  "lifecycle" | "casterBonusAction"
> {
  return {
    lifecycle: {
      kind: "originAttached",
      unaffectedCreatures: originAttachedUnaffectedCreatures(
        mechanics.attachment,
      ),
      memberSpeed: layout.includes("speed")
        ? ORIGIN_ATTACHED_PERSISTENT_AREA_SPEED_RATIO
        : { kind: "unchanged" },
      saveApplication,
      ...optionalProperty("targetVisibility", targetVisibility),
    },
    casterBonusAction: layout.includes("casterBonusAction")
      ? ORIGIN_ATTACHED_PERSISTENT_AREA_CASTER_BONUS_ACTION
      : { kind: "none" },
  };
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
  const operations = originAttachedOperationCheck(
    mechanics.operations,
    mechanics.level,
  );
  const header = originAttachedHeaderCheck(mechanics);
  if (header.tag === "failed") {
    const [first, ...rest] = header.failures;
    return originAttachedUnsupported([
      first,
      ...rest,
      ...(operations.tag === "failed" ? operations.failures : []),
    ]);
  }
  if (operations.tag === "failed") {
    return originAttachedUnsupported(operations.failures);
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    radiusFeet: movementFeet(header.radiusFeet),
    saveDamage: operations.save.saveDamage,
    ...originAttachedLifecycleFacts(
      mechanics,
      operations.layout,
      operations.save.saveApplication,
      operations.save.targetVisibility,
    ),
  } satisfies OriginAttachedPersistentAreaMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
      facts,
      evidence: {
        consumed: originAttachedPersistentAreaConsumedPaths(
          mechanics,
          operations.layout,
        ),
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
        unaffectedCreatures: Schema.Literals([
          "casterDesignatesAtCasting",
          "noneDesignated",
        ]),
        memberSpeed: Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("ratio"),
            numerator: Schema.Literal(1),
            denominator: Schema.Literal(2),
          }),
          Schema.Struct({ kind: Schema.Literal("unchanged") }),
        ]),
        targetVisibility: Schema.optionalKey(Schema.Literal("caster_can_see")),
        saveApplication: Schema.Literals(
          ORIGIN_ATTACHED_PERSISTENT_AREA_SAVE_APPLICATIONS,
        ),
      }),
      casterBonusAction: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("none") }),
        Schema.Struct({
          kind: Schema.Literal("standardAction"),
          action: Schema.Literal("disengage"),
        }),
      ]),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      ability: Schema.Literal("wis"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("selfOriginEmanation"),
        radiusFeet: MovementFeet,
      }),
      durationTicks: ElapsedTimeTicksSchema,
      rangeFeet: MovementFeet,
      damage: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("castingChoice"),
          expr: DiceExprSchema,
          damageTypeChoices: Schema.Tuple([
            Schema.Literal("radiant"),
            Schema.Literal("necrotic"),
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("fixed"),
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
      ]),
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
