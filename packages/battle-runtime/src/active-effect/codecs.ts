import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { AttackOutcomeTriggerExecutionSchema } from "../battle-reducer/attack-outcome-codecs.ts";
import { ElapsedTimeTicksSchema } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  AbilitySchema,
  DamageTypeSchema,
  DcSourceSchema,
  DiceExprSchema,
  SkillSchema,
} from "@dnd/surface/surface/schema";
import {
  CreatureTypeProtectionPolicySchema,
  type CreatureTypeProtectionPolicy,
} from "@dnd/shared/creature-type-protection";
import type { DamageType, DiceExpr } from "@dnd/surface/surface/types";
import { MovementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { exactSchema } from "../exact-schema.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "./template-codec.ts";
import { MARKED_TARGET_FINDING_SKILLS } from "../battle-reducer/domain-constants.ts";
import {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  BattleActiveEffect,
  MarkedDamageRiderAbilityCheckBehavior,
  MarkedDamageRiderTransferState,
  SpellCurse,
  SpellSlotDurationExpiration,
  SpellCurseDamageRider,
  SpellEmanationTargetDamageRider,
  SpellMarkedDamageRider,
  SpellSiphoningAttackActiveEffect,
  SpellTurnStartDodgeSave,
} from "./types.ts";
import type {
  BattleActiveEffectExpiration,
  DurationBattleActiveEffectExpiration,
} from "./expiration.ts";
import { BattleRoundSchema } from "./round-codec.ts";
import {
  BattleActiveEffectExpirationSchema,
  ConcentrationBattleActiveEffectExpirationSchema,
  DurationBattleActiveEffectExpirationSchema,
} from "./expiration-codecs.ts";
export type { SpellWeaponAttackOverrideTemplate } from "../procedure-facts/weapon-attack-override.ts";
export { SpellWeaponAttackOverrideTemplateSchema } from "../procedure-execution/weapon-attack-override.ts";
export {
  BattleActiveEffectExpirationSchema,
  ConcentrationBattleActiveEffectExpirationSchema,
  DurationBattleActiveEffectExpirationSchema,
} from "./expiration-codecs.ts";

type ConcentrationBattleActiveEffectExpiration = Extract<
  BattleActiveEffectExpiration,
  { readonly kind: "concentration" }
>;

/** The turn a spell was cast on: its caster's turn and the round. */
export const BattleTurnAnchorSchema = Schema.Struct({
  actorId: CombatantId,
  round: BattleRoundSchema,
});

export const SpellTurnStartDodgeSaveSchema =
  exactSchema<SpellTurnStartDodgeSave>()(
    Schema.Struct({
      ability: AbilitySchema,
      dc: DcSourceSchema,
      failureForces: Schema.Literal("dodge"),
    }),
  );

export const SpellCurseSchema = exactSchema<SpellCurse>()(
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("abilityDisadvantage"),
      ability: AbilitySchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("attacksAgainstCasterDisadvantage"),
    }),
    Schema.Struct({
      kind: Schema.Literal("turnStartDodge"),
      save: SpellTurnStartDodgeSaveSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("extraDamageFromCaster"),
      damage: Schema.Struct({
        expr: DiceExprSchema,
        damageType: DamageTypeSchema,
      }),
    }),
  ]),
);

export const SpellSlotDurationExpirationSchema =
  exactSchema<SpellSlotDurationExpiration>()(
    Schema.Union([
      ConcentrationBattleActiveEffectExpirationSchema,
      DurationBattleActiveEffectExpirationSchema,
      Schema.Struct({ kind: Schema.Literal("untilDispelled") }),
    ]),
  );

/** The fields of what a phantasm lets its target and its caster do. */
export const SpellPhantasmFactsFields = {
  disbeliefCheck: Schema.Struct({ ability: AbilitySchema, skill: SkillSchema }),
  damage: Schema.Struct({ expr: DiceExprSchema, damageType: DamageTypeSchema }),
  damageWithinFeet: MovementFeet,
};

/** The fields of what an illusory image lets creatures do. */
export const SpellIllusoryImageFactsFields = {
  disbeliefCheck: Schema.Struct({ ability: AbilitySchema, skill: SkillSchema }),
  rangeFeet: MovementFeet,
};

export const MarkedDamageRiderTransferStateSchema =
  exactSchema<MarkedDamageRiderTransferState>()(
    Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("awaitingTargetDrop"),
        retargetTiming: Schema.Literals(["sameTurn", "laterTurn"]),
      }),
      Schema.Struct({
        kind: Schema.Literal("available"),
        retargetTiming: Schema.Literal("sameTurn"),
      }),
      Schema.Struct({
        kind: Schema.Literal("availableAfterTurn"),
        retargetTiming: Schema.Literal("laterTurn"),
        droppedOnTurn: Schema.Struct({
          actorId: CombatantId,
          round: BattleRoundSchema,
        }),
      }),
    ]),
  );

export const MarkedDamageRiderAbilityCheckBehaviorSchema =
  exactSchema<MarkedDamageRiderAbilityCheckBehavior>()(
    Schema.Union([
      Schema.Struct({ kind: Schema.Literal("none") }),
      Schema.Struct({
        kind: Schema.Literal("abilityDisadvantage"),
        ability: AbilitySchema,
      }),
      Schema.Struct({
        kind: Schema.Literal("findingAdvantage"),
        ability: Schema.Literal("wis"),
        skills: Schema.Tuple([
          Schema.Literal(MARKED_TARGET_FINDING_SKILLS[0]),
          Schema.Literal(MARKED_TARGET_FINDING_SKILLS[1]),
        ]),
      }),
    ]),
  );

type SpellWeaponDamageRider = Extract<
  BattleActiveEffect,
  { readonly kind: "spellWeaponDamageRider" }
>;
export type SpellWeaponDamageRiderTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "spellWeaponDamageRider";
  readonly trigger: AttackOutcomeTrigger;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly expiresAt: BattleActiveEffectExpiration;
};

const SpellWeaponDamageRiderMechanicalFields = {
  sourceCombatantId: CombatantId,
  kind: Schema.Literal("spellWeaponDamageRider"),
  trigger: AttackOutcomeTriggerExecutionSchema,
  damage: Schema.Struct({
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
  }),
  expiresAt: BattleActiveEffectExpirationSchema,
};

export const SpellWeaponDamageRiderTemplateSchema =
  exactSchema<SpellWeaponDamageRiderTemplate>()(
    Schema.Struct({
      ...SpellWeaponDamageRiderMechanicalFields,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export const SpellWeaponDamageRiderSchema =
  exactSchema<SpellWeaponDamageRider>()(
    Schema.Struct({
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      castOn: BattleTurnAnchorSchema,
      ...SpellWeaponDamageRiderMechanicalFields,
    }),
  );

export type SpellMarkedDamageRiderTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "spellMarkedDamageRider";
  readonly targetCombatantId: CombatantId;
  readonly transfer: MarkedDamageRiderTransferState;
  readonly abilityCheckBehavior: MarkedDamageRiderAbilityCheckBehavior;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly expiresAt: BattleActiveEffectExpiration;
  readonly isCurse?: true;
};

const SpellMarkedDamageRiderMechanicalFields = {
  sourceCombatantId: CombatantId,
  kind: Schema.Literal("spellMarkedDamageRider"),
  targetCombatantId: CombatantId,
  transfer: MarkedDamageRiderTransferStateSchema,
  abilityCheckBehavior: MarkedDamageRiderAbilityCheckBehaviorSchema,
  damage: Schema.Struct({
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
  }),
  expiresAt: BattleActiveEffectExpirationSchema,
  isCurse: Schema.optionalKey(Schema.Literal(true)),
};

export const SpellMarkedDamageRiderTemplateSchema =
  exactSchema<SpellMarkedDamageRiderTemplate>()(
    Schema.Struct({
      ...SpellMarkedDamageRiderMechanicalFields,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export const SpellMarkedDamageRiderSchema =
  exactSchema<SpellMarkedDamageRider>()(
    Schema.Struct({
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      castOn: BattleTurnAnchorSchema,
      ...SpellMarkedDamageRiderMechanicalFields,
    }),
  );

export const SpellEmanationTargetDamageRiderSchema =
  exactSchema<SpellEmanationTargetDamageRider>()(
    Schema.Struct({
      kind: Schema.Literal("spellEmanationTargetDamageRider"),
      sourceProcedureRef: BattleProcedureExecutionRef,
      sourceCombatantId: CombatantId,
      castOn: BattleTurnAnchorSchema,
      targetCombatantId: CombatantId,
      damage: Schema.Struct({
        expr: DiceExprSchema,
        damageType: DamageTypeSchema,
      }),
    }),
  );

export const SpellCurseDamageRiderSchema = exactSchema<SpellCurseDamageRider>()(
  Schema.Struct({
    kind: Schema.Literal("spellCurseDamageRider"),
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceCombatantId: CombatantId,
    targetCombatantId: CombatantId,
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: DamageTypeSchema,
    }),
  }),
);

export const SpellTargetDamageRiderSchema = Schema.Union([
  SpellMarkedDamageRiderSchema,
  SpellEmanationTargetDamageRiderSchema,
  SpellCurseDamageRiderSchema,
]);

export type TemporaryAbilityCheckRollModeTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "temporaryAbilityCheckRollMode";
  readonly expiresAt: DurationBattleActiveEffectExpiration;
};

export const TemporaryAbilityCheckRollModeTemplateSchema =
  exactSchema<TemporaryAbilityCheckRollModeTemplate>()(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      kind: Schema.Literal("temporaryAbilityCheckRollMode"),
      expiresAt: DurationBattleActiveEffectExpirationSchema,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export type PerceptionGatedAttackRollDefenseTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "perceptionGatedAttackRollDefense";
  readonly expiresAt: ConcentrationBattleActiveEffectExpiration;
};

export const PerceptionGatedAttackRollDefenseTemplateSchema =
  exactSchema<PerceptionGatedAttackRollDefenseTemplate>()(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      kind: Schema.Literal("perceptionGatedAttackRollDefense"),
      expiresAt: ConcentrationBattleActiveEffectExpirationSchema,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export type CreatureTypeProtectionTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "creatureTypeProtection";
  readonly expiresAt: BattleActiveEffectExpiration;
} & CreatureTypeProtectionPolicy;

const CreatureTypeProtectionMechanicalFields = {
  sourceCombatantId: CombatantId,
  kind: Schema.Literal("creatureTypeProtection"),
  creatureTypes: CreatureTypeProtectionPolicySchema.fields.creatureTypes,
  protections: CreatureTypeProtectionPolicySchema.fields.protections,
  expiresAt: BattleActiveEffectExpirationSchema,
};

export const CreatureTypeProtectionTemplateSchema =
  exactSchema<CreatureTypeProtectionTemplate>()(
    Schema.Struct({
      ...CreatureTypeProtectionMechanicalFields,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export type LinkedDefenseResistanceDamageShareTemplate = {
  readonly effectRef?: never;
  readonly sourceCombatantId: CombatantId;
  readonly kind: "linkedDefenseResistanceDamageShare";
  readonly expiresAt: DurationBattleActiveEffectExpiration;
};

export const LinkedDefenseResistanceDamageShareTemplateSchema =
  exactSchema<LinkedDefenseResistanceDamageShareTemplate>()(
    Schema.Struct({
      sourceCombatantId: CombatantId,
      kind: Schema.Literal("linkedDefenseResistanceDamageShare"),
      expiresAt: DurationBattleActiveEffectExpirationSchema,
      ...BattleEffectOccurrenceTemplateSchemaFields,
    }),
  );

export const SpellSiphoningAttackActiveEffectSchema =
  exactSchema<SpellSiphoningAttackActiveEffect>()(
    Schema.Struct({
      kind: Schema.Literal("spellSiphoningAttack"),
      sourceCombatantId: CombatantId,
      sourceProcedureRef: BattleProcedureExecutionRef,
      effectRef: BattleEffectExecutionRef,
      expiresAt: Schema.Struct({
        kind: Schema.Literal("concentration"),
        combatantId: CombatantId,
        durationTicks: ElapsedTimeTicksSchema,
      }),
    }),
  );

export const SpatialMeleeSpellAttackProxyRepeatTargetingSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("unrestricted") }),
  Schema.Struct({
    kind: Schema.Literal("fixedCombatant"),
    combatantId: CombatantId,
  }),
]);
