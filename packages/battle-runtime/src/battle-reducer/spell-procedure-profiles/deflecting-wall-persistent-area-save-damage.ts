import { leveledSpellInvocationOptions } from "./profile.ts";

import type {
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-wind-wall
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WIND_WALL
//
// Wind Wall: action-time Spell Slot casting creates a caster-owned
// Concentration area, a wall along a path on the ground. The runtime owns Spell
// Slot spending, Concentration duration, caller-supplied area identity, the
// Strength Saving Throw as the wall appears and its damage. After that the wall
// harms nobody; a weapon or Stat Block attack whose projectile the table says
// it deflects misses (projectile-deflection.ts). The table owns the wall's
// place and shape, who is in it as it appears and who is behind it, which
// projectiles are ordinary (ASSUMPTIONS.md A155), and what the wind stops:
// gases, creatures in gaseous form, and Small or smaller flyers.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Wind Wall":
//     Action; 120 feet; Concentration up to 1 minute; a wall up to 50 feet
//     long, 15 feet high and 1 foot thick, in any shape that "makes one
//     continuous path along the ground"; a Strength save when it appears, 4d8
//     Bludgeoning damage or half; "Arrows, bolts, and other ordinary
//     projectiles launched at targets behind the wall are deflected upward and
//     miss automatically." A higher slot adds nothing.
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Spell Slot, Concentration, Area of
//     Effect, Saving Throw, Damage Type.

import { movementFeet } from "@dnd/shared/types";
import { DiceExprSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationValuePath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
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
  PointOriginDeflectingWallTargetingSchema,
} from "../codec-building-blocks.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import {
  concentrationMinutesFailures,
  lingeringAreaConsumedPaths,
  lingeringAreaHeaderFailures,
  lingeringAreaOperationFailures,
  type LingeringAreaOperationRole,
} from "./_lingering-area-admission.ts";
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
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import {
  failureUnless,
  type SpellMechanicsFailure,
  admitSpellAreaAttachment,
  spellHasOnlyNamedFields,
  spellOngoingOperationOccurrences,
  spellOngoingOperationUnsupportedFacts,
  spellProcedureHasRedundantSignature,
  spellProcedureMapNonEmpty,
  spellProcedureNonEmpty,
  type SpellOngoingMechanics,
} from "./spell-mechanics-admission.ts";
import { resolveStationaryPersistentAreaAreaHazard } from "./stationary-persistent-area-save-damage.ts";

type DeflectingWallInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly hazard: { readonly kind: "deflectingWindAfterAppearance" };
  }
>;
type OngoingOperation = SpellOngoingMechanics["operations"][number];
type InitialPhase = SpellOngoingMechanics["initialPhase"];
type InitialSaveGate = Extract<
  NonNullable<InitialPhase>,
  { readonly kind: "save_gate" }
>;

export const DEFLECTING_WALL_PERSISTENT_AREA_FAILED_FACTS = [
  "level",
  "castingTime",
  "range",
  "durationValue",
  "durationEnding",
  "attachment",
  "initialSave",
  "authoredConditionalMechanics",
  "projectileOperation",
  "gasOperation",
  "flyerOperation",
  "operationCount",
] as const;
type FailedFact = (typeof DEFLECTING_WALL_PERSISTENT_AREA_FAILED_FACTS)[number];
type Failure = SpellMechanicsFailure<FailedFact>;
type AdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  FailedFact,
  SpellMechanicsBranchPath
>;

const LEVEL = 3;
const RANGE_FEET = 120;
const DURATION_MINUTES = 1;
const MAX_LENGTH_FEET = 50;
const MAX_HEIGHT_FEET = 15;
const THICKNESS_FEET = 1;
const DAMAGE = { dice: 4, dieSize: 8 } as const;
const INITIAL_SAVE_FIELDS = [
  "kind",
  "attachment",
  "ability",
  "dc",
  "onFail",
  "onSuccess",
] as const satisfies readonly (keyof InitialSaveGate)[];

function isWindDamage(effect: InitialSaveGate["onFail"]): boolean {
  return (
    effect.kind === "damage" &&
    spellHasOnlyNamedFields(effect, ["kind", "damageType", "amount"]) &&
    effect.damageType === "bludgeoning" &&
    effect.amount.kind === "fixed" &&
    effect.amount.expr.dice === DAMAGE.dice &&
    effect.amount.expr.dieSize === DAMAGE.dieSize &&
    (effect.amount.expr.flat ?? 0) === 0
  );
}

function isAppearanceSave(phase: InitialPhase): boolean {
  return (
    phase?.kind === "save_gate" &&
    phase.ability === "str" &&
    phase.dc.kind === "caster_spell_save_dc" &&
    phase.onSuccess.kind === "half_damage" &&
    isWindDamage(phase.onFail)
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

function isWallAttachment(
  attachment: SpellOngoingMechanics["attachment"],
): boolean {
  const admission = admitSpellAreaAttachment(attachment, [], []);
  if (admission.tag === "rejected") return false;
  const { origin, shape } =
    admission.attachment.kind === "hole"
      ? admission.attachment.value
      : admission.attachment;
  return (
    origin.kind === "point_within_range" &&
    shape.kind === "wall_volume" &&
    shape.maxLengthFeet === MAX_LENGTH_FEET &&
    shape.maxHeightFeet === MAX_HEIGHT_FEET &&
    shape.thicknessFeet === THICKNESS_FEET
  );
}

function isUnqualified(operation: OngoingOperation): boolean {
  return spellOngoingOperationUnsupportedFacts(operation).length === 0;
}

function deflectsProjectiles(operation: OngoingOperation | undefined): boolean {
  return (
    operation?.effect.kind === "block_projectiles" &&
    operation.effect.exception === "giant_or_siege" &&
    isUnqualified(operation)
  );
}

function stopsGases(operation: OngoingOperation | undefined): boolean {
  return (
    operation?.effect.kind === "block_gases_and_gaseous_creatures" &&
    isUnqualified(operation)
  );
}

function stopsFlyers(operation: OngoingOperation | undefined): boolean {
  return (
    operation?.effect.kind === "block_flying_movement" &&
    operation.effect.includesObjects === true &&
    isUnqualified(operation)
  );
}

const OPERATION_ROLES = [
  {
    trigger: "passive",
    effect: "block_projectiles",
    failedFact: "projectileOperation",
    supports: deflectsProjectiles,
  },
  {
    trigger: "passive",
    effect: "block_gases_and_gaseous_creatures",
    failedFact: "gasOperation",
    supports: stopsGases,
  },
  {
    trigger: "passive",
    effect: "block_flying_movement",
    failedFact: "flyerOperation",
    supports: stopsFlyers,
  },
] as const satisfies readonly LingeringAreaOperationRole[];

// Any two of the wall, the appearance save and the deflected projectiles are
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
        name: "deflectedProjectiles",
        present: mechanics.operations.some(deflectsProjectiles),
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
    message: `Unsupported deflecting wall persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitDeflectingWallMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SpellProcedureMechanicsFacts,
  DeflectingWallInvocation,
  AdmissionIssue
> {
  const { mechanics } = source;
  if (!isRepresented(mechanics)) return { tag: "notRepresented" };
  const occurrences = spellOngoingOperationOccurrences(mechanics);
  const durationTicks = ongoingAreaSpellDurationTicks(mechanics.duration);
  const failures = spellProcedureNonEmpty([
    ...lingeringAreaHeaderFailures(mechanics, {
      level: LEVEL,
      rangeFeet: RANGE_FEET,
    }),
    ...concentrationMinutesFailures(mechanics.duration, DURATION_MINUTES),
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
    ...lingeringAreaOperationFailures(OPERATION_ROLES, occurrences),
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
        consumed: lingeringAreaConsumedPaths(mechanics, occurrences),
        unowned: [],
      },
      admit: (spell, ctx) =>
        admitDeflectingWall(spell, ctx, durationTicks.success),
    },
  };
}

function admitDeflectingWall(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  durationTicks: ElapsedTimeTicks,
): readonly DeflectingWallInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly DeflectingWallInvocation[] =>
      Number(slot.spellLevel) < LEVEL
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: { kind: "stationary" },
              hazard: { kind: "deflectingWindAfterAppearance" },
              ability: "str",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "pointOriginDeflectingWall",
                maxLengthFeet: movementFeet(MAX_LENGTH_FEET),
                maxHeightFeet: movementFeet(MAX_HEIGHT_FEET),
                thicknessFeet: movementFeet(THICKNESS_FEET),
                deflectsOrdinaryProjectiles: true,
                stopsGasesAndGaseousCreatures: true,
                stopsFlyersUpToSize: "small",
              },
              durationTicks,
              rangeFeet: movementFeet(RANGE_FEET),
              damage: { expr: DAMAGE, damageType: "bludgeoning" },
            },
          ],
  );
}

const DeflectingWallInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({ kind: Schema.Literal("stationary") }),
    hazard: Schema.Struct({
      kind: Schema.Literal("deflectingWindAfterAppearance"),
    }),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    ability: Schema.Literal("str"),
    dc: DcSourceSchema,
    targeting: PointOriginDeflectingWallTargetingSchema,
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: Schema.Literal("bludgeoning"),
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const deflectingWallPersistentAreaSaveDamageProfile = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: DeflectingWallInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitDeflectingWallMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveStationaryPersistentAreaAreaHazard,
} satisfies SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  DeflectingWallInvocation,
  SpellProcedureMechanicsFacts,
  AdmissionIssue
>;
