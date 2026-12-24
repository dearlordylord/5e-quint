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
} from "@dnd/shared/types";
import { DamageTypeSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationEndingPath,
  spellDurationValuePath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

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
import {
  isLargeManifestation,
  manifestationConsumedPaths,
  manifestationFacts,
  manifestationFailed,
  manifestationRangeCheck,
  type ManifestationCheck,
  type ManifestationMechanics,
} from "./spatial-manifestation-admission.ts";
import { sharedOncePerTurnLimitGroup } from "./usage-limit-admission.ts";
import {
  spellProcedureHasRedundantSignature,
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
type SpatialManifestationOperation =
  ManifestationMechanics["operations"][number];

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

type SpatialManifestationCheck<Value> = ManifestationCheck<
  SpatialManifestationFailedFact,
  Value
>;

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
    return manifestationFailed(
      "enterOperation",
      spellOngoingOperationEffectPath(PositiveInteger(1)),
    );
  }
  const startTurn = spatialManifestationRoleSave(operations[1], "startTurn");
  if (startTurn === null || !sameSpatialManifestationSave(startTurn, enter)) {
    return manifestationFailed(
      "startTurnOperation",
      spellOngoingOperationEffectPath(PositiveInteger(2)),
    );
  }
  if (operations.length > SPATIAL_MANIFESTATION_SAVE_ROLES.length) {
    return manifestationFailed(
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
    ? manifestationFailed(
        "oncePerTurnLimitGroup",
        spellOngoingOperationPath(PositiveInteger(1)),
      )
    : { tag: "held", value: enter };
}

// A timed duration that ends early only once the spell has dealt a total of
// damage.
function spatialManifestationLifecycle(
  duration: ManifestationMechanics["duration"],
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
  mechanics: ManifestationMechanics,
): SpatialManifestationCheck<SpatialManifestationHeader> {
  const range = manifestationRangeCheck(mechanics);
  if (range.tag === "failed") return range;
  const lifecycle = spatialManifestationLifecycle(mechanics.duration);
  if (lifecycle === null) {
    return manifestationFailed("duration", spellDurationValuePath());
  }
  return isLargeManifestation(mechanics.attachment, "spectral_guardian")
    ? { tag: "held", value: { lifecycle, ...range.value } }
    : manifestationFailed("attachment", spellOngoingAttachmentPath());
}

// The guardian itself, both of its triggers, and the total of damage it
// vanishes at: any two of the three own the record. Conjure Animals' pack has
// a profile of its own.
function isSpatialManifestationRepresentation(
  mechanics: SpellMechanics,
): mechanics is ManifestationMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const roles = mechanics.operations.map(spatialManifestationSaveRole);
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      {
        name: "attachment",
        present: isLargeManifestation(
          mechanics.attachment,
          "spectral_guardian",
        ),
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
  const checked = manifestationFacts({
    source,
    header: spatialManifestationHeaderCheck(mechanics),
    operations: spatialManifestationOperationsCheck(mechanics.operations),
    areaName: "spatial-manifestation",
  });
  if (checked.tag === "unsupported") return checked;
  const { facts } = checked;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
      facts,
      evidence: {
        consumed: [
          ...manifestationConsumedPaths(mechanics),
          spellDurationEndingPath(PositiveInteger(1)),
        ],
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
  return resolveSpatialManifestationPersistentAreaSpellAct({
    input: input.input,
    actorId: input.actorId,
    invocation:
      input.invocation as BattleSpatialManifestationPersistentAreaSaveDamageInvocation,
    fillSet: input.fillSet,
  });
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
