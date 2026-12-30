// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-source-turn-strike-save-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
//
// Something the spell puts in an unoccupied space its caster can see, without
// Concentration. At the start of each of the caster's turns it strikes one
// enemy of the caster near it: a Dexterity save against rolled damage, none on
// a success. With a Magic action on a later turn the caster moves it, and the
// spell ends once the two are too far apart. The table owns where creatures are
// and who is an enemy: it places the manifestation, and names the creature it
// strikes when it is asked.
//
// RAW anchor:
//   - .references/srd-5.2.1/spells.md "Faithful Hound": Action; 30 feet; 8
//     hours; "You conjure a phantom watchdog in an unoccupied space that you
//     can see within range. The hound remains for the duration or until the two
//     of you are more than 300 feet apart from each other." "At the start of
//     each of your turns, the hound attempts to bite one enemy within 5 feet
//     of it. That enemy must succeed on a Dexterity saving throw or take 4d8
//     Force damage." "On your later turns, you can take a Magic action to move
//     the hound up to 30 feet."
//
// The rest of the hound stays with the table: nobody but its caster sees it, it
// is intangible and invulnerable, it barks at a creature that comes near
// without the password, and it has Truesight (ASSUMPTIONS A219).
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type MovementFeet as MovementFeetType,
} from "@dnd/shared/types";
import { DamageTypeSchema, DiceExprSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationEndingPath,
  spellDurationValuePath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { DiceExpr, SpellMechanics } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import type {
  BattleResolutionResult,
  BattleSourceTurnStrikePersistentAreaSaveDamageInvocation,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type {
  SourceTurnStrikePersistentAreaDamage,
  SourceTurnStrikePersistentAreaLifecycle,
} from "../../procedure-execution/spell-procedure-execution.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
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
  manifestationConsumedPaths,
  manifestationFacts,
  manifestationFailed,
  manifestationRangeCheck,
  placedManifestation,
  type ManifestationCheck,
  type ManifestationMechanics,
} from "./spatial-manifestation-admission.ts";
import {
  spellProcedureHasRedundantSignature,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

type SourceTurnStrikeSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "sourceTurnStrike" };
  }
>;
type SourceTurnStrikeOperation = ManifestationMechanics["operations"][number];

export const SOURCE_TURN_STRIKE_PERSISTENT_AREA_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "attachment",
  "strikeOperation",
  "moveOperation",
  "operationCount",
] as const;
type SourceTurnStrikeFailedFact =
  (typeof SOURCE_TURN_STRIKE_PERSISTENT_AREA_FAILED_FACTS)[number];
type SourceTurnStrikeAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  SourceTurnStrikeFailedFact,
  SpellMechanicsBranchPath
>;

// How near the creature it strikes must be, and the damage.
type SourceTurnStrike = {
  readonly radiusFeet: MovementFeetType;
  readonly damage: SourceTurnStrikePersistentAreaDamage;
};

type SourceTurnStrikeHeader = {
  readonly rangeFeet: MovementFeetType;
  readonly endsBeyondCasterFeet: MovementFeetType;
};

type SourceTurnStrikeOperations = SourceTurnStrike & {
  readonly maxMoveFeet: MovementFeetType;
};

type SourceTurnStrikeMechanicsFacts = SpellProcedureMechanicsFacts &
  SourceTurnStrikeHeader &
  SourceTurnStrikeOperations;

type SourceTurnStrikeCheck<Value> = ManifestationCheck<
  SourceTurnStrikeFailedFact,
  Value
>;

type SourceTurnStrikeSaveGate = Extract<
  SourceTurnStrikeOperation["effect"],
  { readonly kind: "save_gate" }
>;

function isSourceTurnStrikeOperation({
  trigger,
  effect,
}: SourceTurnStrikeOperation): boolean {
  return (
    trigger.kind === "on_caster_turn_start" &&
    effect.kind === "save_gate" &&
    effect.target !== undefined
  );
}

// An operation that depends on nothing beside its trigger.
function unconditionalOperation(
  operation: SourceTurnStrikeOperation | undefined,
): SourceTurnStrikeOperation | null {
  return operation === undefined ||
    operation.predicate !== undefined ||
    operation.usageLimit !== undefined
    ? null
    : operation;
}

// A Dexterity save against the caster's DC that a success escapes unharmed.
function isDexteritySaveToEscape(effect: SourceTurnStrikeSaveGate): boolean {
  return (
    effect.ability === "dex" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "none" &&
    effect.attachment === undefined &&
    effect.saveApplication === undefined &&
    effect.targetVisibility === undefined
  );
}

// Dice and nothing added to them.
function wholeDice(expr: DiceExpr): boolean {
  return (
    expr.dice > 0 &&
    expr.flat === undefined &&
    expr.spellcastingMod === undefined &&
    expr.abilityModifier === undefined
  );
}

function sourceTurnStrikeDamage(
  onFail: SourceTurnStrikeSaveGate["onFail"],
): SourceTurnStrikePersistentAreaDamage | null {
  return onFail.kind === "damage" &&
    typeof onFail.damageType === "string" &&
    onFail.amount.kind === "fixed" &&
    wholeDice(onFail.amount.expr)
    ? { expr: onFail.amount.expr, damageType: onFail.damageType }
    : null;
}

// The strike at one enemy of the caster near the manifestation.
function sourceTurnStrike(
  operation: SourceTurnStrikeOperation | undefined,
): SourceTurnStrike | null {
  const strike = unconditionalOperation(operation);
  if (strike === null || !isSourceTurnStrikeOperation(strike)) return null;
  const { effect } = strike;
  if (
    effect.kind !== "save_gate" ||
    effect.target === undefined ||
    !isDexteritySaveToEscape(effect)
  ) {
    return null;
  }
  const damage = sourceTurnStrikeDamage(effect.onFail);
  return damage === null
    ? null
    : { radiusFeet: movementFeet(effect.target.distanceFeet), damage };
}

function isMagicActionOnLaterTurns({
  trigger,
}: SourceTurnStrikeOperation): boolean {
  return (
    trigger.kind === "on_caster_spends_action" &&
    trigger.cost.kind === "standard_action" &&
    trigger.cost.action === "magic" &&
    trigger.laterTurnsOnly === true
  );
}

// How far a Magic action on a later turn moves it.
function sourceTurnStrikeMoveFeet(
  operation: SourceTurnStrikeOperation | undefined,
): MovementFeetType | null {
  const move = unconditionalOperation(operation);
  if (move === null || !isMagicActionOnLaterTurns(move)) return null;
  const { effect } = move;
  return effect.kind === "reposition_attachment" &&
    effect.destination === undefined &&
    effect.maxMoveFeet !== undefined &&
    effect.maxMoveFeet > 0
    ? movementFeet(effect.maxMoveFeet)
    : null;
}

// The operations in the order the record lists them.
function sourceTurnStrikeOperationsCheck([
  strikeOperation,
  moveOperation,
  ...otherOperations
]: readonly SourceTurnStrikeOperation[]): SourceTurnStrikeCheck<SourceTurnStrikeOperations> {
  const strike = sourceTurnStrike(strikeOperation);
  if (strike === null) {
    return manifestationFailed(
      "strikeOperation",
      spellOngoingOperationEffectPath(PositiveInteger(1)),
    );
  }
  const maxMoveFeet = sourceTurnStrikeMoveFeet(moveOperation);
  if (maxMoveFeet === null) {
    return manifestationFailed(
      "moveOperation",
      spellOngoingOperationEffectPath(PositiveInteger(2)),
    );
  }
  return otherOperations.length > 0
    ? manifestationFailed(
        "operationCount",
        spellOngoingOperationPath(PositiveInteger(3)),
      )
    : { tag: "held", value: { ...strike, maxMoveFeet } };
}

// A timed duration that ends early only once the caster and the manifestation
// are too far apart.
function endsBeyondCasterFeet(
  duration: ManifestationMechanics["duration"],
): MovementFeetType | null {
  if (duration.kind !== "timed" || duration.permanentAfter !== undefined) {
    return null;
  }
  const [ending, ...otherEndings] = duration.earlyEnd ?? [];
  return ending?.kind === "caster_separated_from_spatial_manifestation" &&
    otherEndings.length === 0
    ? movementFeet(ending.beyondFeet)
    : null;
}

function isPhantomWatchdog(
  attachment: ManifestationMechanics["attachment"],
): boolean {
  return placedManifestation(attachment)?.appearance === "phantom_watchdog";
}

function sourceTurnStrikeHeaderCheck(
  mechanics: ManifestationMechanics,
): SourceTurnStrikeCheck<SourceTurnStrikeHeader> {
  const range = manifestationRangeCheck(mechanics);
  if (range.tag === "failed") return range;
  const beyondFeet = endsBeyondCasterFeet(mechanics.duration);
  if (beyondFeet === null) {
    return manifestationFailed("duration", spellDurationValuePath());
  }
  return isPhantomWatchdog(mechanics.attachment)
    ? {
        tag: "held",
        value: { endsBeyondCasterFeet: beyondFeet, ...range.value },
      }
    : manifestationFailed("attachment", spellOngoingAttachmentPath());
}

// The watchdog itself, its bite, and the distance that ends the spell: any two
// of the three own the record.
function isSourceTurnStrikeRepresentation(
  mechanics: SpellMechanics,
): mechanics is ManifestationMechanics {
  return (
    mechanics.family === "ongoing_effect" &&
    spellProcedureHasRedundantSignature({
      kind: "oneWitnessMayBeMissing",
      witnesses: [
        {
          name: "attachment",
          present: isPhantomWatchdog(mechanics.attachment),
        },
        {
          name: "strikeOperation",
          present: mechanics.operations.some(isSourceTurnStrikeOperation),
        },
        {
          name: "separationEnding",
          present: endsBeyondCasterFeet(mechanics.duration) !== null,
        },
      ],
    })
  );
}

function sourceTurnStrikeLifecycle({
  maxMoveFeet,
  endsBeyondCasterFeet: beyondFeet,
}: SourceTurnStrikeMechanicsFacts): SourceTurnStrikePersistentAreaLifecycle {
  return {
    kind: "sourceTurnStrike",
    maxMoveFeet,
    endsBeyondCasterFeet: beyondFeet,
  };
}

function admitSourceTurnStrikePersistentArea(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: SourceTurnStrikeMechanicsFacts,
): readonly SourceTurnStrikeSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly SourceTurnStrikeSpellInvocation[] =>
      Number(slot.spellLevel) < facts.level
        ? []
        : [
            {
              ...slot.facts,
              procedure: "persistentAreaSaveDamage",
              lifecycle: sourceTurnStrikeLifecycle(facts),
              ability: "dex",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "unoccupiedSpaceOriginEmanation",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: durationTicks.success,
              rangeFeet: facts.rangeFeet,
              damage: facts.damage,
            },
          ],
  );
}

function sourceTurnStrikeMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  SourceTurnStrikeMechanicsFacts,
  SourceTurnStrikeSpellInvocation,
  SourceTurnStrikeAdmissionIssue
> {
  const { mechanics } = source;
  if (!isSourceTurnStrikeRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const checked = manifestationFacts({
    source,
    header: sourceTurnStrikeHeaderCheck(mechanics),
    operations: sourceTurnStrikeOperationsCheck(mechanics.operations),
    areaName: "source-turn-strike",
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
        admitSourceTurnStrikePersistentArea(executionSource, ctx, facts),
    },
  };
}

export function resolveSourceTurnStrikePersistentArea(
  input: SpellProcedureProfileResolveInput<SourceTurnStrikeSpellInvocation>,
): BattleResolutionResult {
  return resolveSpatialManifestationPersistentAreaSpellAct({
    ...input,
    invocation:
      input.invocation as BattleSourceTurnStrikePersistentAreaSaveDamageInvocation,
  });
}

const SourceTurnStrikeInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({
      kind: Schema.Literal("sourceTurnStrike"),
      maxMoveFeet: MovementFeet,
      endsBeyondCasterFeet: MovementFeet,
    }),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    ability: Schema.Literal("dex"),
    dc: DcSourceSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("unoccupiedSpaceOriginEmanation"),
      radiusFeet: MovementFeet,
    }),
    durationTicks: ElapsedTimeTicksSchema,
    rangeFeet: MovementFeet,
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: DamageTypeSchema,
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const sourceTurnStrikePersistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  SourceTurnStrikeSpellInvocation,
  SourceTurnStrikeMechanicsFacts,
  SourceTurnStrikeAdmissionIssue
> = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: SourceTurnStrikeInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: sourceTurnStrikeMechanicsAdmission,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveSourceTurnStrikePersistentArea,
};
