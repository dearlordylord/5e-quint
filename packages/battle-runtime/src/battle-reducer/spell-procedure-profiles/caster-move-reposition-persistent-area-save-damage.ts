// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-caster-move-reposition-save-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CASTER_MOVE_REPOSITION_SAVE_DAMAGE
//
// A pack the spell puts in an unoccupied space its caster can see, which its
// caster moves when they move on their turn while they concentrate. The caster
// may force a creature they can see to save against the spell's damage when the
// pack comes within reach of it, when it enters the area around the pack and
// when it ends its turn there, once per turn; a success avoids the damage. The
// caster has Advantage on one ability's saving throws while they are near the
// pack. The table owns where creatures are: it places and moves the pack, and
// reports each trigger the caster uses and whether the caster is near it.
//
// RAW anchor:
//   - .references/srd-5.2.1/spells.md "Conjure Animals": Action; 60 feet;
//     Concentration, up to 10 minutes; "a Large pack of spectral, intangible
//     animals in an unoccupied space you can see within range"; "You have
//     Advantage on Strength saving throws while you're within 5 feet of the
//     pack, and when you move on your turn, you can also move the pack up to
//     30 feet to an unoccupied space you can see. Whenever the pack moves
//     within 10 feet of a creature you can see and whenever a creature you can
//     see enters a space within 10 feet of the pack or ends its turn there,
//     you can force that creature to make a Dexterity saving throw. On a
//     failed save, the creature takes 3d10 Slashing damage. A creature makes
//     this save only once per turn."; +1d10 for each slot level above 3.
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  PositiveInteger,
  movementFeet,
  type Ability,
  type DamageType,
  type MovementFeet as MovementFeetType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { AbilitySchema, DamageTypeSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { AbilityFilter, SpellMechanics } from "@dnd/surface/surface/types";
import { Match, Result, Schema } from "effect";

import type {
  BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation,
  BattleResolutionResult,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type { CasterMoveRepositionPersistentAreaLifecycle } from "../../procedure-execution/spell-procedure-execution.ts";
import {
  DcSourceSchema,
  DiceExprSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { ongoingAreaSpellDurationTicks } from "../ongoing-concentration-area-spell.ts";
import { invalidResult } from "../result-helpers.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { supportedDamageAmountExpr } from "../spells-execution-facts.ts";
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
  isSlotScaledWholeDice,
  sameSlotScaledWholeDice,
  type SlotScaledDiceAmount,
} from "./slot-scaled-whole-dice.ts";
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

type CasterMovedPackSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "casterMoveReposition" };
  }
>;
type CasterMovedPackMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;
type CasterMovedPackOperation = CasterMovedPackMechanics["operations"][number];

// The operations in the order the record lists them: the caster's Advantage,
// the pack's move, then the three saves.
const CASTER_MOVED_PACK_SAVE_ROLES = [
  "packMovesNear",
  "enter",
  "endTurn",
] as const;
const CASTER_MOVED_PACK_ROLES = [
  "casterAdvantage",
  "packMove",
  ...CASTER_MOVED_PACK_SAVE_ROLES,
] as const;
type CasterMovedPackSaveRole = (typeof CASTER_MOVED_PACK_SAVE_ROLES)[number];
type CasterMovedPackRole = (typeof CASTER_MOVED_PACK_ROLES)[number];

const CASTER_MOVED_PACK_TRIGGERS = {
  casterAdvantage: "passive",
  packMove: "on_caster_moves_on_turn",
  packMovesNear: "on_spatial_manifestation_moves_within_distance_of_creature",
  enter: "on_creature_enters_distance_of_spatial_manifestation",
  endTurn: "on_creature_ends_turn_within_distance_of_spatial_manifestation",
} as const satisfies Record<
  CasterMovedPackRole,
  CasterMovedPackOperation["trigger"]["kind"]
>;

export const CASTER_MOVED_PACK_PERSISTENT_AREA_FAILED_FACTS = [
  "castingTime",
  "range",
  "duration",
  "attachment",
  "casterAdvantageOperation",
  "packMoveOperation",
  "packMovesNearOperation",
  "enterOperation",
  "endTurnOperation",
  "operationCount",
  "oncePerTurnLimitGroup",
] as const;
type CasterMovedPackFailedFact =
  (typeof CASTER_MOVED_PACK_PERSISTENT_AREA_FAILED_FACTS)[number];
type CasterMovedPackAdmissionIssue = SpellProcedureAdmissionIssue<
  "persistentAreaSaveDamage",
  CasterMovedPackFailedFact,
  SpellMechanicsBranchPath
>;
type CasterMovedPackFailure = {
  readonly failedFact: CasterMovedPackFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};

// The save a trigger lets the caster force: how near the pack reaches and the
// damage.
type CasterMovedPackSave = {
  readonly radiusFeet: MovementFeetType;
  readonly amount: SlotScaledDiceAmount;
  readonly damageType: DamageType;
};

type CasterMovedPackMechanicsFacts = SpellProcedureMechanicsFacts &
  CasterMovedPackSave & {
    readonly rangeFeet: MovementFeetType;
    readonly lifecycle: CasterMoveRepositionPersistentAreaLifecycle;
  };

type CasterMovedPackCheck<Value> =
  | { readonly tag: "held"; readonly value: Value }
  | {
      readonly tag: "failed";
      readonly failures: ReadonlyNonEmptyArray<CasterMovedPackFailure>;
    };

function casterMovedPackFailed(
  failedFact: CasterMovedPackFailedFact,
  mechanicsPath: SpellMechanicsBranchPath,
): Extract<CasterMovedPackCheck<never>, { readonly tag: "failed" }> {
  return { tag: "failed", failures: [{ failedFact, mechanicsPath }] };
}

// Whether the attachment is a Large, intangible pack in the unoccupied space
// its caster sees and picks.
function isSpectralPackAttachment(
  attachment: CasterMovedPackMechanics["attachment"],
): boolean {
  if (
    attachment.kind !== "hole" ||
    attachment.value.kind !== "spell_spatial_manifestation"
  ) {
    return false;
  }
  const { manifestation, placement } = attachment.value;
  return (
    manifestation.appearance === "spectral_animals_pack" &&
    manifestation.creatureSize === "large" &&
    placement.kind === "visible_unoccupied_space_within_range"
  );
}

function casterMovedPackRoles(
  operations: readonly CasterMovedPackOperation[],
): readonly (CasterMovedPackRole | undefined)[] {
  return operations.map(({ trigger }) =>
    CASTER_MOVED_PACK_ROLES.find(
      (role) => CASTER_MOVED_PACK_TRIGGERS[role] === trigger.kind,
    ),
  );
}

// The one ability whose saving throws the caster has Advantage on near the
// pack, and how near.
function casterMovedPackAdvantage(
  operation: CasterMovedPackOperation | undefined,
):
  | CasterMoveRepositionPersistentAreaLifecycle["casterSavingThrowAdvantage"]
  | null {
  if (
    operation?.trigger.kind !== CASTER_MOVED_PACK_TRIGGERS.casterAdvantage ||
    operation.usageLimit !== undefined ||
    operation.predicate?.kind !== "caster_within_feet_of_attachment" ||
    operation.predicate.feet <= 0
  ) {
    return null;
  }
  const ability = soleSelfSaveAdvantageAbility(operation.effect);
  return ability === null
    ? null
    : { ability, withinFeet: movementFeet(operation.predicate.feet) };
}

// The only ability an effect gives its bearer Advantage on saving throws with.
function soleSelfSaveAdvantageAbility(
  effect: CasterMovedPackOperation["effect"],
): Ability | null {
  if (
    effect.kind !== "modify_roll_advantage" ||
    effect.mode !== "advantage" ||
    !("affects" in effect) ||
    effect.affects !== "self_roll"
  ) {
    return null;
  }
  const {
    kind: _kind,
    mode: _mode,
    affects: _affects,
    on: [roll, ...otherRolls],
    saveAbilityFilter,
    ...narrowing
  } = effect;
  return roll === "saving_throw" &&
    otherRolls.length === 0 &&
    Object.keys(narrowing).length === 0
    ? soleAbility(saveAbilityFilter)
    : null;
}

function soleAbility(filter: AbilityFilter | undefined): Ability | null {
  if (filter === undefined || "holeId" in filter) return null;
  const [ability, ...otherAbilities] = filter;
  return otherAbilities.length === 0 && ability !== undefined ? ability : null;
}

// How far the caster can move the pack when they move on their turn, into an
// unoccupied space they see.
function casterMovedPackMoveFeet(
  operation: CasterMovedPackOperation | undefined,
): MovementFeetType | null {
  if (
    operation?.trigger.kind !== CASTER_MOVED_PACK_TRIGGERS.packMove ||
    operation.predicate !== undefined ||
    operation.usageLimit !== undefined
  ) {
    return null;
  }
  const { effect } = operation;
  return effect.kind === "reposition_attachment" &&
    effect.destination?.kind === "visible_unoccupied_space"
    ? positiveMoveFeet(effect.maxMoveFeet)
    : null;
}

function positiveMoveFeet(feet: number | undefined): MovementFeetType | null {
  return feet !== undefined && feet > 0 ? movementFeet(feet) : null;
}

// How near the pack a creature its caster sees triggers the save.
function casterMovedPackTriggerRadiusFeet(
  { trigger }: CasterMovedPackOperation,
  role: CasterMovedPackSaveRole,
): MovementFeetType | null {
  if (
    trigger.kind !== CASTER_MOVED_PACK_TRIGGERS.packMovesNear &&
    trigger.kind !== CASTER_MOVED_PACK_TRIGGERS.enter &&
    trigger.kind !== CASTER_MOVED_PACK_TRIGGERS.endTurn
  ) {
    return null;
  }
  return trigger.kind === CASTER_MOVED_PACK_TRIGGERS[role] &&
    trigger.requiresVisibleCreature === true &&
    !("creatureDispositionFilter" in trigger) &&
    trigger.distanceFeet > 0
    ? movementFeet(trigger.distanceFeet)
    : null;
}

type CasterMovedPackSaveGate = Extract<
  CasterMovedPackOperation["effect"],
  { readonly kind: "save_gate" }
>;

// A Dexterity save against the caster's DC that the caster may force, which a
// success escapes unharmed.
function isForcedDexteritySaveToEscape(
  effect: CasterMovedPackSaveGate,
): boolean {
  return (
    effect.attachment === undefined &&
    effect.targetVisibility === undefined &&
    effect.saveApplication?.kind === "caster_may_force_target_save" &&
    effect.ability === "dex" &&
    effect.dc.kind === "caster_spell_save_dc" &&
    effect.onSuccess.kind === "none"
  );
}

function casterMovedPackRoleSave(
  operation: CasterMovedPackOperation | undefined,
  role: CasterMovedPackSaveRole,
  level: number,
): CasterMovedPackSave | null {
  if (operation === undefined || operation.predicate !== undefined) return null;
  const { effect } = operation;
  const radiusFeet = casterMovedPackTriggerRadiusFeet(operation, role);
  if (
    radiusFeet === null ||
    effect.kind !== "save_gate" ||
    !isForcedDexteritySaveToEscape(effect)
  ) {
    return null;
  }
  const damage = slotScaledFailureDamage(effect.onFail, level);
  return damage === null ? null : { radiusFeet, ...damage };
}

// The damage of one type that a failed save takes, more for a higher slot.
function slotScaledFailureDamage(
  onFail: CasterMovedPackSaveGate["onFail"],
  level: number,
): Pick<CasterMovedPackSave, "amount" | "damageType"> | null {
  if (onFail.kind !== "damage") return null;
  const { amount, damageType } = onFail;
  return typeof damageType === "string" && isSlotScaledWholeDice(amount, level)
    ? { amount, damageType }
    : null;
}

function sameCasterMovedPackSave(
  save: CasterMovedPackSave,
  other: CasterMovedPackSave,
): boolean {
  return (
    save.radiusFeet === other.radiusFeet &&
    save.damageType === other.damageType &&
    sameSlotScaledWholeDice(save.amount, other.amount)
  );
}

function casterMovedPackRoleFailed(
  role: CasterMovedPackRole,
): Extract<CasterMovedPackCheck<never>, { readonly tag: "failed" }> {
  return casterMovedPackFailed(
    `${role}Operation`,
    spellOngoingOperationEffectPath(
      PositiveInteger(CASTER_MOVED_PACK_ROLES.indexOf(role) + 1),
    ),
  );
}

// The one save every save trigger gives.
function casterMovedPackSaveCheck(
  operations: readonly CasterMovedPackOperation[],
  level: number,
): CasterMovedPackCheck<CasterMovedPackSave> {
  const [firstRole, ...laterRoles] = CASTER_MOVED_PACK_SAVE_ROLES;
  const roleSave = (role: CasterMovedPackSaveRole) =>
    casterMovedPackRoleSave(
      operations[CASTER_MOVED_PACK_ROLES.indexOf(role)],
      role,
      level,
    );
  const first = roleSave(firstRole);
  if (first === null) return casterMovedPackRoleFailed(firstRole);
  const failedRole = laterRoles.find((role) => {
    const save = roleSave(role);
    return save === null || !sameCasterMovedPackSave(save, first);
  });
  return failedRole === undefined
    ? { tag: "held", value: first }
    : casterMovedPackRoleFailed(failedRole);
}

type CasterMovedPackOperations = CasterMovedPackSave &
  Pick<CasterMovedPackMechanicsFacts, "lifecycle">;

function casterMovedPackOperationsCheck(
  operations: readonly CasterMovedPackOperation[],
  level: number,
): CasterMovedPackCheck<CasterMovedPackOperations> {
  const [advantageOperation, moveOperation, ...saveOperations] = operations;
  const casterSavingThrowAdvantage =
    casterMovedPackAdvantage(advantageOperation);
  if (casterSavingThrowAdvantage === null) {
    return casterMovedPackRoleFailed("casterAdvantage");
  }
  const maxMoveFeet = casterMovedPackMoveFeet(moveOperation);
  if (maxMoveFeet === null) return casterMovedPackRoleFailed("packMove");
  const save = casterMovedPackSaveCheck(operations, level);
  if (save.tag === "failed") return save;
  if (operations.length > CASTER_MOVED_PACK_ROLES.length) {
    return casterMovedPackFailed(
      "operationCount",
      spellOngoingOperationPath(
        PositiveInteger(CASTER_MOVED_PACK_ROLES.length + 1),
      ),
    );
  }
  // "A creature makes this save only once per turn", whichever trigger.
  return sharedOncePerTurnLimitGroup(
    saveOperations.map(({ usageLimit }) => usageLimit),
  ) === null
    ? casterMovedPackFailed(
        "oncePerTurnLimitGroup",
        spellOngoingOperationPath(
          PositiveInteger(
            CASTER_MOVED_PACK_ROLES.indexOf(CASTER_MOVED_PACK_SAVE_ROLES[0]) +
              1,
          ),
        ),
      )
    : {
        tag: "held",
        value: {
          ...save.value,
          lifecycle: {
            kind: "casterMoveReposition",
            maxMoveFeet,
            casterSavingThrowAdvantage,
          },
        },
      };
}

function casterMovedPackHeaderCheck(
  mechanics: CasterMovedPackMechanics,
): CasterMovedPackCheck<Pick<CasterMovedPackMechanicsFacts, "rangeFeet">> {
  const { range } = mechanics;
  if (mechanics.castingTime.kind !== "action") {
    return casterMovedPackFailed(
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    );
  }
  if (range.kind !== "point" || typeof range.feet !== "number") {
    return casterMovedPackFailed("range", spellMechanicsHeaderPath("range"));
  }
  if (mechanics.duration.kind !== "concentration") {
    return casterMovedPackFailed("duration", spellDurationValuePath());
  }
  return isSpectralPackAttachment(mechanics.attachment)
    ? { tag: "held", value: { rangeFeet: movementFeet(range.feet) } }
    : casterMovedPackFailed("attachment", spellOngoingAttachmentPath());
}

// The pack itself, its move with its caster, and the save on its coming near a
// creature: any two of the three own the record.
function isCasterMovedPackRepresentation(
  mechanics: SpellMechanics,
): mechanics is CasterMovedPackMechanics {
  if (mechanics.family !== "ongoing_effect") return false;
  const roles = casterMovedPackRoles(mechanics.operations);
  return spellProcedureHasRedundantSignature({
    kind: "oneWitnessMayBeMissing",
    witnesses: [
      {
        name: "attachment",
        present: isSpectralPackAttachment(mechanics.attachment),
      },
      { name: "packMoveOperation", present: roles.includes("packMove") },
      {
        name: "packMovesNearOperation",
        present: roles.includes("packMovesNear"),
      },
    ],
  });
}

function casterMovedPackAdmissionIssue(
  failure: CasterMovedPackFailure,
): CasterMovedPackAdmissionIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "persistentAreaSaveDamage",
    failedFact: failure.failedFact,
    mechanicsPath: failure.mechanicsPath,
    message: `Unsupported caster-moved persistent-area mechanics fact: ${failure.failedFact}.`,
  };
}

function admitCasterMovedPack(
  spell: BattleSpellExecutionSource,
  ctx: SpellAdmissionContext,
  facts: CasterMovedPackMechanicsFacts,
): readonly CasterMovedPackSpellInvocation[] {
  const durationTicks = ongoingAreaSpellDurationTicks(facts.duration);
  if (durationTicks === undefined || Result.isFailure(durationTicks)) {
    return [];
  }
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly CasterMovedPackSpellInvocation[] => {
      const expr = supportedDamageAmountExpr({
        amount: facts.amount,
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
              ability: "dex",
              dc: { kind: "caster_spell_save_dc" },
              targeting: {
                kind: "unoccupiedSpaceOriginEmanation",
                occupantSize: "large",
                radiusFeet: facts.radiusFeet,
              },
              durationTicks: durationTicks.success,
              rangeFeet: facts.rangeFeet,
              damage: { expr, damageType: facts.damageType },
            },
          ];
    },
  );
}

function casterMovedPackConsumedPaths(
  mechanics: CasterMovedPackMechanics,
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
    ...CASTER_MOVED_PACK_ROLES.flatMap((_, index) => [
      spellOngoingOperationPath(PositiveInteger(index + 1)),
      spellOngoingOperationEffectPath(PositiveInteger(index + 1)),
    ]),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
}

function casterMovedPackMechanicsAdmission(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "persistentAreaSaveDamage",
  CasterMovedPackMechanicsFacts,
  CasterMovedPackSpellInvocation,
  CasterMovedPackAdmissionIssue
> {
  const { mechanics } = source;
  if (!isCasterMovedPackRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const header = casterMovedPackHeaderCheck(mechanics);
  const operations = casterMovedPackOperationsCheck(
    mechanics.operations,
    mechanics.level,
  );
  if (header.tag === "failed") {
    const [first, ...rest] = header.failures;
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        [
          first,
          ...rest,
          ...(operations.tag === "failed" ? operations.failures : []),
        ],
        casterMovedPackAdmissionIssue,
      ),
    };
  }
  if (operations.tag === "failed") {
    return {
      tag: "unsupported",
      issues: spellProcedureMapNonEmpty(
        operations.failures,
        casterMovedPackAdmissionIssue,
      ),
    };
  }
  const facts = {
    ...source.spellDefinitionRuleFacts,
    ...header.value,
    ...operations.value,
  } satisfies CasterMovedPackMechanicsFacts;
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "persistentAreaSaveDamage",
      facts,
      evidence: {
        consumed: casterMovedPackConsumedPaths(mechanics),
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        admitCasterMovedPack(executionSource, ctx, facts),
    },
  };
}

export function resolveCasterMovedPackPersistentArea(
  input: SpellProcedureProfileResolveInput<CasterMovedPackSpellInvocation>,
): BattleResolutionResult {
  return Match.value(input.invocation).pipe(
    Match.when(
      { lifecycle: { kind: "casterMoveReposition" } },
      (invocation): BattleResolutionResult =>
        resolveSpatialManifestationPersistentAreaSpellAct({
          input: input.input,
          actorId: input.actorId,
          invocation:
            invocation as BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation,
          fillSet: input.fillSet,
        }),
    ),
    Match.orElse(() =>
      invalidResult(
        input.input.state,
        "unsupportedSubject",
        "Stored procedure does not match the caster-moved persistent-area profile.",
      ),
    ),
  );
}

const CasterMovedPackInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("persistentAreaSaveDamage"),
    lifecycle: Schema.Struct({
      kind: Schema.Literal("casterMoveReposition"),
      maxMoveFeet: MovementFeet,
      casterSavingThrowAdvantage: Schema.Struct({
        ability: AbilitySchema,
        withinFeet: MovementFeet,
      }),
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
      expr: DiceExprSchema,
      damageType: DamageTypeSchema,
    }),
    spellCombiningKey: SpellCombiningKeySchema,
  }),
);

export const casterMovedPackPersistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  CasterMovedPackSpellInvocation,
  CasterMovedPackMechanicsFacts,
  CasterMovedPackAdmissionIssue
> = {
  procedure: "persistentAreaSaveDamage",
  executionSchema: CasterMovedPackInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: casterMovedPackMechanicsAdmission,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveCasterMovedPackPersistentArea,
};
