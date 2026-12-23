// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spatial-manifestation-save-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SPATIAL_MANIFESTATION_SAVE_DAMAGE
//
// Something the spell puts in an unoccupied space its caster can see, which
// stays there without Concentration. An enemy of the caster makes a Dexterity
// save against damage the spell fixes, half on a success, when it enters the
// area around it for the first time on a turn and when it starts its turn
// there; the spell ends once it has dealt its total of damage. The table owns
// where creatures are and who is an enemy: it places the manifestation and
// reports each trigger.
//
// RAW anchor:
//   - .references/srd-5.2.1/spells.md "Guardian of Faith": Action; 30 feet; 8
//     hours; a Large guardian in an unoccupied space you can see within range,
//     which occupies that space and is invulnerable; "Any enemy that moves to
//     a space within 10 feet of the guardian for the first time on a turn or
//     starts its turn there makes a Dexterity saving throw, taking 20 Radiant
//     damage on a failed save or half as much damage on a successful one. The
//     guardian vanishes when it has dealt a total of 60 damage."
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { DamageTypeSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationEndingPath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Match, Result, Schema } from "effect";

import type {
  BattleResolutionResult,
  BattleSpatialManifestationPersistentAreaSaveDamageInvocation,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type {
  SpatialManifestationPersistentAreaDamage,
  SpatialManifestationPersistentAreaLifecycle,
} from "../../procedure-execution/spell-procedure-execution.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  PositiveIntegerSchema,
} from "../codec-building-blocks.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { resolveSpatialManifestationPersistentAreaSpellAct } from "../spells-resolve-area-effects.ts";
import {
  leveledSpellInvocationOptions,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import { sharedOncePerTurnLimitGroup } from "./usage-limit-admission.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

type SpatialManifestationSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "spatialManifestation" };
  }
>;
type SpatialManifestationMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type SpatialManifestationOperation =
  SpatialManifestationMechanics["operations"][number];

// The operations in the order the record lists them.
const SPATIAL_MANIFESTATION_SAVE_ROLES = ["enter", "startTurn"] as const;
type SpatialManifestationSaveRole =
  (typeof SPATIAL_MANIFESTATION_SAVE_ROLES)[number];

const SPATIAL_MANIFESTATION_SAVE_TRIGGERS = {
  enter: "on_creature_enters_distance_of_spatial_manifestation",
  startTurn: "on_creature_starts_turn_within_distance_of_spatial_manifestation",
} as const satisfies Record<
  SpatialManifestationSaveRole,
  SpatialManifestationOperation["trigger"]["kind"]
>;

export const SPATIAL_MANIFESTATION_PERSISTENT_AREA_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "attachment",
  "enterOperation",
  "startTurnOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
] as const;
type SpatialManifestationFailedFact =
  (typeof SPATIAL_MANIFESTATION_PERSISTENT_AREA_FAILED_FACTS)[number];
type SpatialManifestationAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  SpatialManifestationFailedFact,
  SpellMechanicsBranchPath
>;
type SpatialManifestationFailure = {
  readonly failedFact: SpatialManifestationFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

// The save a trigger gives: how near the manifestation reaches and the damage.
type SpatialManifestationSave = {
  readonly radiusFeet: MovementFeetType;
  readonly damage: SpatialManifestationPersistentAreaDamage;
};

type SpatialManifestationMechanicsFacts = SpellProcedureMechanicsFacts &
  SpatialManifestationSave & {
    readonly rangeFeet: MovementFeetType;
    readonly lifecycle: SpatialManifestationPersistentAreaLifecycle;
  };

type SpatialManifestationCheck<Value> =
  | { readonly tag: "held"; readonly value: Value }
  | {
      readonly tag: "failed";
      readonly failures: ReadonlyNonEmptyArray<SpatialManifestationFailure>;
    };

function spatialManifestationFailed(
  failedFact: SpatialManifestationFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): Extract<SpatialManifestationCheck<never>, { readonly tag: "failed" }> {
  return { tag: "failed", failures: [{ failedFact, mechanicsPath }] };
}

// Whether the attachment is an invulnerable Large guardian that occupies the
// unoccupied space its caster sees and picks.
function isSpectralGuardianAttachment(
  attachment: SpatialManifestationMechanics["attachment"],
): boolean {
  if (
    attachment.kind !== "hole" ||
    attachment.value.kind !== "spell_spatial_manifestation"
  ) {
    return false;
  }
  const { manifestation, placement } = attachment.value;
  return (
    manifestation.appearance === "spectral_guardian" &&
    manifestation.creatureSize === "large" &&
    placement.kind === "visible_unoccupied_space_within_range"
  );
}

function spatialManifestationSaveRole(
  operation: SpatialManifestationOperation,
): SpatialManifestationSaveRole | undefined {
  return SPATIAL_MANIFESTATION_SAVE_ROLES.find(
    (role) =>
      SPATIAL_MANIFESTATION_SAVE_TRIGGERS[role] === operation.trigger.kind,
  );
}

// How near the manifestation its caster's enemies trigger the save.
function enemyTriggerRadiusFeet(
  { trigger }: SpatialManifestationOperation,
  role: SpatialManifestationSaveRole,
): MovementFeetType | null {
  if (
    trigger.kind !== "on_creature_enters_distance_of_spatial_manifestation" &&
    trigger.kind !==
      "on_creature_starts_turn_within_distance_of_spatial_manifestation"
  ) {
    return null;
  }
  return trigger.kind === SPATIAL_MANIFESTATION_SAVE_TRIGGERS[role] &&
    trigger.creatureDispositionFilter === "hostile_to_source" &&
    !("requiresVisibleCreature" in trigger) &&
    trigger.distanceFeet > 0
    ? movementFeet(trigger.distanceFeet)
    : null;
}

type SpatialManifestationSaveGate = Extract<
  SpatialManifestationOperation["effect"],
  { readonly kind: "save_gate" }
>;

// A Dexterity save for half against the caster's DC.
function isDexteritySaveForHalf(effect: SpatialManifestationSaveGate): boolean {
  return (
    effect.ability === "dex" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "half_damage"
  );
}

// Nothing narrows who saves or when.
function isUnconditionalSave(effect: SpatialManifestationSaveGate): boolean {
  return (
    effect.attachment === undefined &&
    effect.saveApplication === undefined &&
    effect.targetVisibility === undefined
  );
}

// The fixed damage of an operation's save.
function spatialManifestationSaveDamage({
  effect,
  predicate,
}: SpatialManifestationOperation): SpatialManifestationPersistentAreaDamage | null {
  if (
    predicate !== undefined ||
    effect.kind !== "save_gate" ||
    !isUnconditionalSave(effect) ||
    !isDexteritySaveForHalf(effect) ||
    effect.onFail.kind !== "damage" ||
    typeof effect.onFail.damageType !== "string"
  ) {
    return null;
  }
  const amount = fixedDamageAmount(effect.onFail.amount);
  return amount === null
    ? null
    : { amount, damageType: effect.onFail.damageType };
}

// An amount with no dice and nothing added to it.
function fixedDamageAmount(
  amount: Extract<
    SpatialManifestationSaveGate["onFail"],
    { readonly kind: "damage" }
  >["amount"],
): PositiveInteger | null {
  if (amount.kind !== "fixed") return null;
  const { dice, flat, spellcastingMod, abilityModifier } = amount.expr;
  return dice === 0 &&
    flat !== undefined &&
    flat > 0 &&
    Number.isInteger(flat) &&
    spellcastingMod === undefined &&
    abilityModifier === undefined
    ? PositiveInteger(flat)
    : null;
}

function spatialManifestationRoleSave(
  operation: SpatialManifestationOperation | undefined,
  role: SpatialManifestationSaveRole,
): SpatialManifestationSave | null {
  if (operation === undefined) return null;
  const radiusFeet = enemyTriggerRadiusFeet(operation, role);
  const damage = spatialManifestationSaveDamage(operation);
  return radiusFeet === null || damage === null ? null : { radiusFeet, damage };
}

function sameSpatialManifestationSave(
  save: SpatialManifestationSave,
  other: SpatialManifestationSave,
): boolean {
  return (
    save.radiusFeet === other.radiusFeet &&
    save.damage.amount === other.damage.amount &&
    save.damage.damageType === other.damage.damageType
  );
}

// The one save both triggers give.
function spatialManifestationOperationsCheck(
  operations: readonly SpatialManifestationOperation[],
): SpatialManifestationCheck<SpatialManifestationSave> {
  const enter = spatialManifestationRoleSave(operations[0], "enter");
  if (enter === null) {
    return spatialManifestationFailed(
      "enterOperation",
      spellOngoingOperationEffectPath(PositiveInteger(1)),
    );
  }
  const startTurn = spatialManifestationRoleSave(operations[1], "startTurn");
  if (startTurn === null || !sameSpatialManifestationSave(startTurn, enter)) {
    return spatialManifestationFailed(
      "startTurnOperation",
      spellOngoingOperationEffectPath(PositiveInteger(2)),
    );
  }
  if (operations.length > SPATIAL_MANIFESTATION_SAVE_ROLES.length) {
    return spatialManifestationFailed(
      "operationCount",
      spellOngoingOperationPath(
        PositiveInteger(SPATIAL_MANIFESTATION_SAVE_ROLES.length + 1),
      ),
    );
  }
  // One save on a turn at most, whichever trigger comes first (ASSUMPTIONS
  // A146).
  return sharedOncePerTurnLimitGroup(
    operations.map(({ usageLimit }) => usageLimit),
  ) === null
    ? spatialManifestationFailed(
        "oncePerTurnLimitGroup",
        spellOngoingOperationPath(PositiveInteger(1)),
      )
    : { tag: "held", value: enter };
}

// A timed duration that ends early only once the spell has dealt a total of
// damage.
function spatialManifestationLifecycle(
  duration: SpatialManifestationMechanics["duration"],
): SpatialManifestationPersistentAreaLifecycle | null {
  if (duration.kind !== "timed" || duration.permanentAfter !== undefined) {
    return null;
  }
  const [ending, ...otherEndings] = duration.earlyEnd ?? [];
  return ending?.kind === "spell_has_dealt_total_damage" &&
    otherEndings.length === 0
    ? {
        kind: "spatialManifestation",
        endsAfterTotalDamage: PositiveInteger(ending.amount),
      }
    : null;
}

type SpatialManifestationHeader = Pick<
  SpatialManifestationMechanicsFacts,
  "lifecycle" | "rangeFeet"
>;

function spatialManifestationHeaderCheck(
  mechanics: SpatialManifestationMechanics,
): SpatialManifestationCheck<SpatialManifestationHeader> {
  const { range } = mechanics;
  if (mechanics.castingTime.kind !== "action") {
    return spatialManifestationFailed(
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    );
  }
  if (range.kind !== "point" || typeof range.feet !== "number") {
    return spatialManifestationFailed(
      "range",
      spellMechanicsHeaderPath("range"),
    );
  }
  const lifecycle = spatialManifestationLifecycle(mechanics.duration);
  if (lifecycle === null) {
    return spatialManifestationFailed("duration", spellDurationValuePath());
  }
  return isSpectralGuardianAttachment(mechanics.attachment)
    ? {
        tag: "held",
        value: { lifecycle, rangeFeet: movementFeet(range.feet) },
      }
    : spatialManifestationFailed("attachment", spellOngoingAttachmentPath());
}

// The guardian itself, both of its triggers, and the total of damage it
// vanishes at: any two of the three own the record. Conjure Animals' pack has
// other triggers and no such total.
function isSpatialManifestationRepresentation(
  mechanics: SpellMechanics,
): mechanics is SpatialManifestationMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const roles = mechanics.operations.map(spatialManifestationSaveRole);
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      {
        name: "attachment",
        present: isSpectralGuardianAttachment(mechanics.attachment),
      },
      {
        name: "saveOperations",
        present: SPATIAL_MANIFESTATION_SAVE_ROLES.every((role) =>
          roles.includes(role),
        ),
      },
      {
        name: "totalDamageEnding",
        present: spatialManifestationLifecycle(mechanics.duration) !== null,
      },
    ],
  });
}

function spatialManifestationAdmissionIssue(
  failure: SpatialManifestationFailure,
): SpatialManifestationAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveDamage",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported spatial-manifestation persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitSpatialManifestationPersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: SpatialManifestationMechanicsFacts,
): readonly SpatialManifestationSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly SpatialManifestationSpellInvocation[] =>
      Number(slot.spellLevel) < facts.level
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: facts.lifecycle,
              ability: "dex",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "unoccupiedSpaceOriginEmanation",
                occupantSize: "large",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: durationTicks.success,
              rangeFeet: facts.rangeFeet,
              damage: facts.damage,
            },
          ],
  );
}

function spatialManifestationConsumedPaths(
  mechanics: SpatialManifestationMechanics,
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
    spellDurationEndingPath(PositiveInteger(1)),
    spellOngoingAttachmentPath(),
    ...SPATIAL_MANIFESTATION_SAVE_ROLES.flatMap((_, index) => [
      spellOngoingOperationPath(PositiveInteger(index + 1)),
      spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
    ]),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
}

function spatialManifestationMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SpatialManifestationMechanicsFacts,
  SpatialManifestationSpellInvocation,
  SpatialManifestationAdmissionIssue
> {
  const { mechanics } = source;
  if (!isSpatialManifestationRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const header = spatialManifestationHeaderCheck(mechanics);
  const save = spatialManifestationOperationsCheck(mechanics.operations);
  if (header.tag === "failed") {
    const [first, ...rest] = header.failures;
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        [first, ...rest, ...(save.tag === "failed" ? save.failures : [])],
        spatialManifestationAdmissionIssue,
      ),
    };
  }
  if (save.tag === "failed") {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        save.failures,
        spatialManifestationAdmissionIssue,
      ),
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    ...header.value,
    ...save.value,
  } satisfies SpatialManifestationMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
      facts,
      evidence: {
        consumed: spatialManifestationConsumedPaths(mechanics),
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        admitSpatialManifestationPersistentArea(executionSource, ctx, facts),
    },
  };
}

export function resolveSpatialManifestationPersistentArea(
  input: SpellProcedureProfileResolveInput<SpatialManifestationSpellInvocation>,
): BattleResolutionResult {
  return Match.value(input.invocation).pipe(
    Match.when(
      { lifecycle: { kind: "spatialManifestation" } },
      (invocation): BattleResolutionResult =>
        resolveSpatialManifestationPersistentAreaSpellAct({
          input: input.input,
          actorId: input.actorId,
          invocation:
            invocation as BattleSpatialManifestationPersistentAreaSaveDamageInvocation,
          fillSet: input.fillSet,
        }),
    ),
    Match.orElse(() =>
      invalidResult(
        input.input.state,
        "unsupportedSubject",
        "Stored procedure does not match the spatial-manifestation persistent-area profile.",
      ),
    ),
  );
}

const SpatialManifestationInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({
      kind: Schema.Literal("spatialManifestation"),
      endsAfterTotalDamage: PositiveIntegerSchema,
    }),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("unoccupiedSpaceOriginEmanation"),
      occupantSize: Schema.Literal("large"),
      radiusFeet: MovementFeet,
    }),
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    damage: Schema.Struct({
      amount: PositiveIntegerSchema,
      damageType: DamageTypeSchema,
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const spatialManifestationPersistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  SpatialManifestationSpellInvocation,
  SpatialManifestationMechanicsFacts,
  SpatialManifestationAdmissionIssue
> = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: SpatialManifestationInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: spatialManifestationMechanicsAdmission,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveSpatialManifestationPersistentArea,
};
