import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
// Active Effect lifecycle model: expiration, early-end, effect bases, and the
// shared payload vocabulary that battle active effects are built from. This is
// pure type vocabulary with leaf dependencies only; the BattleActiveEffect union
// and its runtime depend on these types one-directionally.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-gust-of-wind-line unit-feature.metamagic-heightened-save-disadvantage unit-feature.spell-save-protected-creatures
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-durable-occurrence
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GLYPH_DURABLE_OCCURRENCE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-explosive-rune-release
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GLYPH_EXPLOSIVE_RUNE_RELEASE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-glyph-stored-spell-release spell.invocation-glyph-stored-concentration-full-duration spell.invocation-glyph-stored-summon-object-placement
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.GLYPH_STORED_SPELL_RELEASE BATTLE.SPELL.GLYPH_STORED_CONCENTRATION_FULL_DURATION
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import type {
  SpeedModifier,
  SpeedModifierChange,
  SpellSpeedModifier,
} from "./speed-modifier.ts";
import type { ArmorClass } from "@dnd/shared-algebras/armor-class-values";
import type { AttackOnceOrDashDisengageHideUtilizeActionRestriction } from "@dnd/shared-algebras/action-economy-algebra";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { CreatureType } from "@dnd/shared/game-facts";
import type { CreatureTypeProtectionPolicy } from "@dnd/shared/creature-type-protection";
import type {
  AbilityModifier,
  AbilityScore,
  AttackBonus,
  Condition,
  DamageDieSize,
  DifficultyClass,
  MovementFeet,
  NonNegativeInteger,
  PositiveInteger,
  ReadonlyNonEmptyArray,
  Round as RoundType,
} from "@dnd/shared/types";
import type { GlyphStoredSpellRelease } from "../procedure-execution/glyph-stored-spell.ts";
import type { StatBlockAttachedSourceAttackLimit } from "@dnd/surface/surface/stat-block-types";
import type {
  Ability,
  DamageType,
  DcSource,
  DiceExpr,
  Size,
  Skill,
} from "@dnd/surface/surface/types";
import type {
  ActiveWildShapeEquipmentDisposition,
  WildShapeFormLimbObjectHandlingWitness,
} from "../procedure-execution/wild-shape-equipment.ts";
// Shared authored-free execution vocabulary used by active-effect payloads.
import type {
  BattleMagicSuppressionEmanationMembership,
  BattleMagicSuppressionOngoingSpellEffectRef,
  BattleCompelledBehaviorOption,
  BattleD20RollModifierDelta,
  BattleD20RollModifierSkillFilter,
  BattleMovableLight,
  BattleMovableLightList,
  BattleSpecialSpeedKind,
  SpellAttackKind,
  SpellConditionRepeatSave,
} from "./execution-vocabulary.ts";
import type {
  BattleD20RollModifierKind,
  MARKED_TARGET_FINDING_SKILLS,
  SPELL_CONDITION_ABILITY_CHECK_ACTORS,
  SPELL_CONDITION_ABILITY_CHECK_SUCCESS_ENDS,
  DuplicateHitInterceptionDuplicateCount,
  SelfTransformationNonNaturalWeaponModeKind,
} from "../battle-reducer/domain-constants.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  BattleAreaId,
  BattleLineDirectionId,
  BattleObjectId,
  BattleSpellEffectOccurrenceId,
  BattleStatBlockExecutionScopeRef,
  BattleTablePositionId,
  CombatantId,
} from "../identity.ts";
import type { BattleSpellEffectLevel } from "../procedure-execution/spell-effect-level.ts";
import type { SourcedSpellWeaponAttackOverrideTemplate as SpellWeaponAttackOverrideEffect } from "../procedure-execution/weapon-attack-override.ts";
import type {
  BattleActiveEffectExpiration,
  BattleAttachmentActiveEffectExpiration,
  BattleGrappleActiveEffectExpiration,
  BattleFireActiveEffectExpiration,
} from "./expiration.ts";

export type {
  BattleActiveEffectExpiration,
  TurnAnchoredBattleActiveEffectExpiration,
} from "./expiration.ts";
import type { BattleActiveEffectSource, OutlivesSource } from "./source.ts";
import type { BattleStatBlockRuntimeSense } from "../stat-block-execution-state.ts";

export type AreaSpellEffectHeightenedRepeatSaveRider = null | {
  readonly kind: "heightenedSpellTargetDisadvantage";
  readonly targetId: CombatantId;
};
export type CombatantOwnedSpellEffectHeightenedRepeatSaveRider = null | {
  readonly kind: "heightenedSpellTargetDisadvantage";
};
export type BattleSpellEffectEarlyEnd =
  | { readonly kind: "targetDonsArmor" }
  | { readonly kind: "concentrationBroken" };
export type BattleTargetDonsArmorEarlyEnd = Extract<
  BattleSpellEffectEarlyEnd,
  { readonly kind: "targetDonsArmor" }
>;
export type BattleConcentrationBrokenEarlyEnd = Extract<
  BattleSpellEffectEarlyEnd,
  { readonly kind: "concentrationBroken" }
>;
export type BattleEffectOccurrenceIdentity = {
  readonly effectRef: BattleEffectExecutionRef;
};
/** Mechanical effect facts before Battle admission binds occurrence identity. */
export type BattleEffectOccurrenceTemplate<E> = E extends unknown
  ? Omit<E, keyof BattleEffectOccurrenceIdentity> & {
      readonly [Key in keyof BattleEffectOccurrenceIdentity]?: never;
    }
  : never;
export type BattleSpellEffectBase = BattleActiveEffectSource;
export const BATTLE_CREATURE_TYPE_WARD_DIRECTIONS = [
  "keepsOut",
  "keepsIn",
] as const;
/** Whether a ward keeps the creatures it hampers out of its area or in it. */
export type BattleCreatureTypeWardDirection =
  (typeof BATTLE_CREATURE_TYPE_WARD_DIRECTIONS)[number];
/**
 * What a spell does to keep its creature's movement free (Freedom of
 * Movement): Difficult Terrain costs it nothing extra, and spells and other
 * magical effects can't reduce its Speed or give it the Paralyzed or
 * Restrained condition. Spending `restraintEscapeCostFeet` of movement ends a
 * nonmagical restraint, such as a grapple.
 */
export type UnhinderedMovementEffect = BattleSpellEffectBase & {
  readonly kind: "unhinderedMovement";
  readonly restraintEscapeCostFeet: MovementFeet;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
};
/**
 * A spell's shape-shift into a misty cloud (Gaseous Form). It can't attack,
 * cast spells or handle objects, and moves only by the Fly Speed that the same
 * source grants. Talking, narrow openings and liquids are the table's.
 */
export type MistCloudFormEffect =
  | MistCloudFormOfCasting
  | MistCloudFormOfPotion;
type MistCloudFormEffectBase = BattleSpellEffectBase & {
  readonly kind: "mistCloudForm";
};
export type MistCloudFormOfCasting = MistCloudFormEffectBase & {
  /** What it costs the creature to end the form on itself. */
  readonly dismissal: "magicAction";
  /** The level it was cast at, which Dispel Magic reads. */
  readonly sourceSpellLevel: BattleSpellEffectLevel;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  >;
};
/** A potion gives the spell's effect without a spell, so the form has no level. */
type MistCloudFormOfPotion = MistCloudFormEffectBase &
  OutlivesSource & {
    readonly dismissal: "bonusAction";
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "duration" }
    >;
  };
export type MistCloudFormDismissal = MistCloudFormEffect["dismissal"];
/**
 * The spell that keeps a creature it brought into the battle there, on that
 * creature. Once this effect is gone the creature disappears, at once or after it
 * has faded.
 */
export type SpellBroughtCreatureEffect = BattleSpellEffectBase &
  Partial<OutlivesSource> & {
    readonly kind: "spellBroughtCreature";
    /** The level it was cast at, which Dispel Magic reads. */
    readonly sourceSpellLevel: BattleSpellEffectLevel;
    readonly spellCombiningKey: SpellCombiningKey;
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" } | { readonly kind: "duration" }
    >;
  };
export type SpellDamageZeroHitPointProtectionEffect = BattleSpellEffectBase & {
  readonly kind: "spellDamageZeroHitPointProtection";
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "duration" }
  >;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly sourceSpellLevel: BattleSpellEffectLevel;
};
export type MarkedDamageRiderFindingAdvantage = {
  readonly kind: "findingAdvantage";
  readonly ability: "wis";
  readonly skills: typeof MARKED_TARGET_FINDING_SKILLS;
};
export type MarkedDamageRiderAbilityCheckBehavior =
  | { readonly kind: "none" }
  | { readonly kind: "abilityDisadvantage"; readonly ability: Ability }
  | MarkedDamageRiderFindingAdvantage;
export type BattleReplayAddressableEffect = BattleEffectOccurrenceIdentity;
/** Mechanical spell facts before Battle admission binds occurrence identity. */
export type BattleSpellActiveEffectTemplate<E extends BattleSpellEffectBase> =
  E extends BattleSpellEffectBase
    ? BattleEffectOccurrenceTemplate<Omit<E, "sourceProcedureRef">>
    : never;
/** Source-bound effect facts before Battle admission binds occurrence identity. */
export type BattleSourcedActiveEffectTemplate<
  E extends BattleActiveEffect & BattleActiveEffectSource,
> = E extends BattleActiveEffect ? BattleEffectOccurrenceTemplate<E> : never;
export type BattleShapeShiftReplacementFormFacts = {
  readonly kind: "runtimeCreatureForm";
  readonly creatureSize: Size;
};
export type SpellShapeShiftedFormActiveEffect = BattleSpellEffectBase & {
  readonly kind: "spellShapeShiftedForm";
  readonly sourceSpellLevel: BattleSpellEffectLevel;
  readonly replacementForm: BattleShapeShiftReplacementFormFacts;
  readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
};
export type SpellCreatureSizeChangeDirection = "increase" | "decrease";
export type SpellCreatureSizeChangeActiveEffect = BattleSpellEffectBase &
  Partial<OutlivesSource> & {
    readonly kind: "spellCreatureSizeChange";
    readonly direction: SpellCreatureSizeChangeDirection;
    readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
  };
export type ControlledVerticalSuspensionActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect & {
    readonly kind: "controlledVerticalSuspension";
    readonly altitudeFeet: MovementFeet;
    /** The creature let the spell take it, without a saving throw. */
    readonly targetIsWilling?: true;
    readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
  };
/** A barrier around the creature that nothing passes in or out. */
export type EnclosingBarrierActiveEffect = BattleSpellEffectBase & {
  readonly kind: "enclosingBarrier";
  readonly sourceSpellLevel: BattleSpellEffectLevel;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "concentration" }
  >;
};
export type BattleUnitFeatureEffectBase = BattleActiveEffectSource;
export type SpellConditionAbilityCheckSuccessEnd =
  (typeof SPELL_CONDITION_ABILITY_CHECK_SUCCESS_ENDS)[number];
export type SpellConditionAbilityCheckActor =
  (typeof SPELL_CONDITION_ABILITY_CHECK_ACTORS)[number];
export type CreatureTypeProtectionPreventedCondition = Extract<
  Condition,
  "charmed" | "frightened"
>;
export type BattlePossessionAttemptDisposition =
  | {
      readonly tag: "prevented";
      readonly prevention: "creatureTypeProtection";
      readonly sourceCombatantId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly tag: "unprevented";
      readonly sourceCombatantId: CombatantId;
      readonly targetId: CombatantId;
    }
  | {
      readonly tag: "invalid";
      readonly reason:
        | "unknownSourceCombatant"
        | "unknownSourceCreatureType"
        | "unknownTargetCombatant";
      readonly sourceCombatantId: CombatantId;
      readonly targetId: CombatantId;
    };
export type SpellConditionEscape =
  | {
      readonly kind: "abilityCheck";
      readonly ability: "str";
      readonly skill: "athletics";
      readonly allowedActor: SpellConditionAbilityCheckActor;
      readonly successEnds: SpellConditionAbilityCheckSuccessEnd;
    }
  | {
      readonly kind: "targetDamagedByCasterOrAlly";
      /** The table can also report that the creature did what was suggested. */
      readonly alsoEndsWhen?: "suggestedActivityCompleted";
    };
export type SpellTurnStartDamage = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
};
/**
 * A condition effect's damage at the start of each of the creature's turns: a
 * spell's (Ensnaring Strike's), with the turn it was cast on, which with the
 * effect's procedure is the casting each roll belongs to; or, with no casting,
 * a monster attack's (the Pit Fiend's Bite).
 */
export type ConditionTurnStartDamage = SpellTurnStartDamage & {
  readonly castOn: BattleTurnAnchor | null;
};
export type SpellTurnEndDamage = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
};
/**
 * The roll a spell makes at the end of each of its caster's turns. The caster
 * goes to the Ethereal Plane when the die shows this number or higher.
 */
export type TurnEndEtherealPhaseRoll = {
  readonly expr: DiceExpr;
  readonly phasesOnAtLeast: PositiveInteger;
};
export type SpellMeleeHitRetaliatoryDamage = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
};
export type SpellTurnStartDamageSave = {
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly successEnds: "spell";
};
/**
 * A creature's save at the start of each of its turns that makes it take the
 * Dodge action on that turn when it fails (Bestow Curse).
 */
export type SpellTurnStartDodgeSave = {
  readonly ability: Ability;
  readonly dc: DcSource;
  readonly failureForces: "dodge";
};
/** What a curse does to the creature under it: the caster picks one. */
export type SpellCurse =
  /** Disadvantage on ability checks and saving throws made with the ability. */
  | { readonly kind: "abilityDisadvantage"; readonly ability: Ability }
  /** Disadvantage on attack rolls against the curse's caster. */
  | { readonly kind: "attacksAgainstCasterDisadvantage" }
  | {
      readonly kind: "turnStartDodge";
      readonly save: SpellTurnStartDodgeSave;
    }
  /** Extra damage when the caster's attack roll or spell damages it. */
  | {
      readonly kind: "extraDamageFromCaster";
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
    };
/** How long a spell lasts whose casting level decides it. */
export type SpellSlotDurationExpiration = Extract<
  BattleActiveEffectExpiration,
  { readonly kind: "concentration" | "duration" | "untilDispelled" }
>;
export type SpellCurseActiveEffect = BattleSpellEffectBase & {
  readonly kind: "spellCurse";
  /** The spell that made it: castings of one spell don't combine. */
  readonly spellCombiningKey: SpellCombiningKey;
  readonly curse: SpellCurse;
  readonly expiresAt: SpellSlotDurationExpiration;
};
/** What a phantasm lets its target and its caster do while it lasts. */
export type SpellPhantasmFacts = {
  /** The check the target makes with a Study action to see through it. */
  readonly disbeliefCheck: { readonly ability: Ability; readonly skill: Skill };
  readonly damage: { readonly expr: DiceExpr; readonly damageType: DamageType };
  /** How far from the phantasm the target can be and still take the damage. */
  readonly damageWithinFeet: MovementFeet;
};
/** An illusion in the mind of the creature it is on, which alone perceives it. */
export type PhantasmActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect &
  SpellPhantasmFacts & {
    readonly kind: "phantasm";
    /** The level it was cast at, which Dispel Magic reads. */
    readonly sourceSpellLevel: BattleSpellEffectLevel;
    /** The spell that made it: castings of one spell don't combine. */
    readonly spellCombiningKey: SpellCombiningKey;
    /** The turn it was cast on: with its procedure, its casting. */
    readonly castOn: BattleTurnAnchor;
    /** The caster's last turn on which it dealt damage: once on each. */
    readonly lastDamagedOn: BattleTurnAnchor | null;
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    >;
  };
/** What an illusory image lets its caster and the other creatures do. */
export type SpellIllusoryImageFacts = {
  /** The check a creature makes with a Study action to see through it. */
  readonly disbeliefCheck: { readonly ability: Ability; readonly skill: Skill };
  /** How far from the caster the image can be when moved, and moved to. */
  readonly rangeFeet: MovementFeet;
};
/** An image that every creature perceives, held by its caster (Major Image). */
export type IllusoryImageActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect &
  SpellIllusoryImageFacts & {
    readonly kind: "illusoryImage";
    /** The level it was cast at, which Dispel Magic reads. */
    readonly sourceSpellLevel: BattleSpellEffectLevel;
    readonly areaId: BattleAreaId;
    /** The creatures that know it for an illusion and see through it. */
    readonly discernedByIds: readonly CombatantId[];
    readonly expiresAt: SpellSlotDurationExpiration;
  };
export type MarkedDamageRiderRetargetTiming = "sameTurn" | "laterTurn";
export type BattleTurnAnchor = {
  readonly actorId: CombatantId;
  readonly round: RoundType;
};
/** What makes an area damage a creature without a save. */
export type DamageWithoutSaveTrigger = "firstEntryOnTurn" | "turnEndInArea";
/** The creatures each trigger damaged this turn; one doesn't use up the other. */
export type DamagedWithoutSaveThisTurn = {
  readonly [Trigger in DamageWithoutSaveTrigger]: readonly CombatantId[];
};
export type MarkedDamageRiderTransferState =
  | {
      readonly kind: "awaitingTargetDrop";
      readonly retargetTiming: MarkedDamageRiderRetargetTiming;
    }
  | {
      readonly kind: "available";
      readonly retargetTiming: "sameTurn";
    }
  | {
      readonly kind: "availableAfterTurn";
      readonly retargetTiming: "laterTurn";
      readonly droppedOnTurn: BattleTurnAnchor;
    };
export type SelfTransformationNaturalWeaponFacts = {
  readonly damage: {
    readonly dice: 1;
    readonly dieSize: DamageDieSize;
    readonly damageTypeChoices: readonly [DamageType, ...DamageType[]];
  };
  readonly spellcastingAbilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
};
export type SelfTransformationModeEffectPayload = {
  readonly naturalWeaponFacts: SelfTransformationNaturalWeaponFacts;
} & (
  | {
      readonly mode: SelfTransformationNonNaturalWeaponModeKind;
    }
  | {
      readonly mode: "naturalWeapons";
      readonly naturalWeaponDamageType: DamageType;
    }
);
export type SpellCreatedHeldObjectState =
  | { readonly kind: "held" }
  | { readonly kind: "notHeld" };
export type SpellCreatedHeldObjectActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect & {
    readonly kind: "spellCreatedHeldObject";
    readonly objectState: SpellCreatedHeldObjectState;
    readonly light: {
      readonly brightRadiusFeet: MovementFeet;
      readonly dimAdditionalFeet: MovementFeet;
    };
    readonly attack: {
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly attackKind: Extract<SpellAttackKind, "melee_spell_attack">;
      readonly attackBonus: AttackBonus;
    };
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    > & { readonly durationTicks: ElapsedTimeTicks };
  };
export type SpellObjectContactDamageActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect & {
    readonly kind: "spellObjectContactDamage";
    readonly sourceSpellLevel: BattleSpellEffectLevel;
    readonly objectId: BattleObjectId;
    readonly rangeFeet: MovementFeet;
    readonly damage: {
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };
    readonly startedOn: BattleTurnAnchor;
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    > & { readonly durationTicks: ElapsedTimeTicks };
  };
export type SpellSiphoningAttackActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect & {
    readonly kind: "spellSiphoningAttack";
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    > & { readonly durationTicks: ElapsedTimeTicks };
  };

export type SpatialMeleeSpellAttackProxyRepeatTargeting =
  typeof import("./codecs.ts").SpatialMeleeSpellAttackProxyRepeatTargetingSchema.Type;
export type SpellConcentrationOrStoredDurationExpiration =
  | (Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    > & { readonly durationTicks: ElapsedTimeTicks })
  | Extract<BattleActiveEffectExpiration, { readonly kind: "duration" }>;
export type SpatialMeleeSpellAttackProxyActiveEffect = BattleSpellEffectBase &
  BattleReplayAddressableEffect & {
    readonly kind: "spatialMeleeSpellAttackProxy";
    readonly repeatTargeting: SpatialMeleeSpellAttackProxyRepeatTargeting;
    readonly forcePositionId: BattleTablePositionId;
    readonly startedOn: BattleTurnAnchor;
    readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
  };
/** The standard actions a spell can let its caster take as a Bonus Action while it lasts. */
export const SPELL_BONUS_ACTION_STANDARD_ACTIONS = [
  "dash",
  "disengage",
] as const;
export type SpellBonusActionStandardAction =
  (typeof SPELL_BONUS_ACTION_STANDARD_ACTIONS)[number];
/* v8 ignore start -- @preserve -- This canonical value exists only to derive SpellTurnStartDamageAndSaveSource; production code consumes the derived type and has no runtime array consumer. */
export const SPELL_TURN_START_DAMAGE_AND_SAVE_SOURCES = [
  "afterHitTimedDamageAndSave",
  "turnBoundaryEffectLifecycle",
] as const;
/* v8 ignore stop -- @preserve */
export type SpellTurnStartDamageAndSaveSource =
  (typeof SPELL_TURN_START_DAMAGE_AND_SAVE_SOURCES)[number];
export type GlyphDurableOccurrenceAnchor =
  | {
      readonly kind: "surface";
      readonly areaId: BattleAreaId;
    }
  | {
      readonly kind: "closeableObject";
      readonly objectId: BattleObjectId;
    };
export type GlyphDurableOccurrenceRelease =
  | {
      readonly kind: "explosiveRune";
      readonly damageType: DamageType;
    }
  | GlyphStoredSpellRelease;
export type GlyphDurableOccurrenceActiveEffect = BattleSpellEffectBase & {
  readonly kind: "glyphDurableOccurrence";
  readonly sourceEffectId: BattleSpellEffectOccurrenceId;
  readonly sourceSpellLevel: BattleSpellEffectLevel;
  readonly release: GlyphDurableOccurrenceRelease;
  readonly anchor: GlyphDurableOccurrenceAnchor;
  readonly coveredAreaId: BattleAreaId;
  readonly castLocationId: BattleTablePositionId;
  readonly maxCoveredDiameterFeet: MovementFeet;
  readonly notice: {
    readonly ability: Extract<Ability, "wis">;
    readonly skill: Extract<Skill, "perception">;
    readonly dc: Extract<DcSource, { readonly kind: "caster_spell_save_dc" }>;
    readonly owner: "table_witnessed_glyph_notice";
  };
  readonly trigger: {
    readonly occurrence: "table_witnessed_trigger_occurrence";
    readonly activationFilter: "creature_type";
    readonly nonTriggerExclusion: "password_or_other_condition";
    readonly onTriggered: "spell_ends";
  };
  readonly movementInvalidation: {
    readonly movedSubject: "inscribed_surface_or_object";
    readonly distanceFrom: "cast_location";
    readonly moreThanFeet: MovementFeet;
    readonly outcome: "glyph_breaks_spell_ends_without_triggering";
  };
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "untilDispelled" }
  >;
};
export type ObjectContactPenaltyActiveEffect = BattleSpellEffectBase & {
  readonly kind: "selfAttackRollAndAbilityCheckRollMode";
  readonly sourceEffectRef: BattleEffectExecutionRef;
  readonly mode: Extract<AttackRollMode, "disadvantage">;
  readonly expiresAt: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "startOfTurn" }
  >;
};
/** A condition effect that ends only when it expires. */
export type ConditionEffectExpiryEnd = { readonly kind: "expiry" };
/** A condition effect the creature, or another, can escape. */
export type ConditionEffectEscapeEnd = {
  readonly kind: "escape";
  /** The exact area whose failed save gave this hold. Other escapes have no area. */
  readonly sourceAreaEffectRef?: BattleEffectExecutionRef;
  readonly escape: SpellConditionEscape;
};
/**
 * Where a creature must be to shake another out of a condition effect: within
 * 5 feet of it, or able to reach it physically.
 */
export type ConditionEffectShakerReach = "within5Feet" | "physicalReach";
/** A condition effect that ends when the creature takes any damage. */
export type ConditionEffectAnyDamageEnd = { readonly kind: "anyDamage" };
/**
 * A condition effect that ends when the creature takes any damage, or when
 * its source has the Incapacitated condition or dies.
 */
export type ConditionEffectAnyDamageOrSourceIncapacitatedOrDeadEnd = {
  readonly kind: "anyDamageOrSourceIncapacitatedOrDead";
};
/**
 * A condition effect that ends when the creature takes any damage, or when
 * another creature takes an action to shake it out.
 */
export type ConditionEffectShakeEnd = {
  readonly kind: "shake";
  /** Where the creature that shakes it must be. */
  readonly shakerReach: ConditionEffectShakerReach;
  /** The one save still to come before the effect settles, if any. */
  readonly followUpSave: ConditionEffectFollowUpSave | null;
};
/**
 * A save a condition effect asks for once, at the end of a set turn: a
 * success ends the effect, and a failure makes it give these other
 * conditions for the rest of its duration.
 */
export type ConditionEffectFollowUpSave = {
  readonly at: Extract<
    BattleActiveEffectExpiration,
    { readonly kind: "endOfTurn" }
  >;
  readonly save: SpellConditionRepeatSave;
  readonly failedSaveConditions: ReadonlyNonEmptyArray<Condition>;
};
/**
 * A condition effect that lasts until one save the creature repeats: a success
 * ends it, and a failure makes it give other conditions for a time of their
 * own (the Cockatrice's Petrifying Bite).
 */
export type ConditionEffectFollowUpSaveEnd = {
  readonly kind: "followUpSave";
  readonly followUpSave: ConditionEffectFollowUpSave;
  readonly failedSaveDurationTicks: ElapsedTimeTicks;
};
/**
 * A condition effect that gives its second condition only while its first
 * affects the creature, and until the creature takes any damage: "While
 * Poisoned, the target has the Unconscious condition, which ends early if the
 * target takes any damage" (the Homunculus's Bite). The first stays until the
 * effect expires.
 */
export type ConditionEffectDependentConditionEnd = {
  readonly kind: "dependentConditionEndsOnDamage";
};
/** A condition effect that ends when the creature takes an action to end it. */
export type ConditionEffectTargetActionEnd = { readonly kind: "targetAction" };
/** A condition effect the creature can save against again when a rule offers it. */
export type ConditionEffectRepeatSaveEnd = {
  readonly kind: "repeatSave";
  readonly save: SpellConditionRepeatSave;
};
/** A condition effect that ends when the creature succeeds on a save at the end of its turn. */
export type ConditionEffectEndTurnSaveEnd = {
  readonly kind: "endTurnSave";
  readonly save: SpellConditionRepeatSave;
  readonly heightenedSpellTargetDisadvantage: CombatantOwnedSpellEffectHeightenedRepeatSaveRider;
  /** Whether taking damage also offers the save, and with what roll mode. */
  readonly damageSave: null | { readonly rollMode: "advantage" };
  /**
   * The save is only made when the creature ends its turn where it has no line
   * of sight to the effect's source (Fear). The table says whether it has.
   */
  readonly onlyWithoutLineOfSightToSource?: true;
};
/**
 * A condition effect the creature saves against each time it takes damage,
 * ending it on a success.
 */
export type ConditionEffectDamageSaveEnd = {
  readonly kind: "damageSave";
  readonly commandReactionCost?: "controllerReaction";
  readonly save: SpellConditionRepeatSave;
  readonly heightenedSpellTargetDisadvantage: CombatantOwnedSpellEffectHeightenedRepeatSaveRider;
};
/**
 * A condition effect whose end-of-turn saves are counted: enough successes
 * end it, and enough failures lock it in for its duration.
 */
export type ConditionEffectCountedEndTurnSaveEnd = {
  readonly kind: "countedEndTurnSave";
  readonly save: SpellConditionRepeatSave;
  readonly successes: number;
  readonly failures: number;
  readonly successThreshold: number;
  readonly failureThreshold: number;
  readonly savingThrowDisadvantageAbility: Ability;
  readonly lockedIn: boolean;
};
/**
 * The way a creature has been directed to move, and the one turn it applies
 * to. Once that turn has passed it no longer asks for anything.
 */
export type DesignatedDirectedMove = {
  readonly directionId: BattleLineDirectionId;
  readonly onTurn: {
    readonly combatantId: CombatantId;
    readonly round: RoundType;
  };
};
/**
 * A condition effect whose source can direct the creature's movement: after
 * the creature moves the way it was directed, a success on a save ends the
 * effect.
 */
export type ConditionEffectDirectedMoveSaveEnd = {
  readonly kind: "directedMoveSave";
  readonly save: SpellConditionRepeatSave;
  readonly heightenedSpellTargetDisadvantage: CombatantOwnedSpellEffectHeightenedRepeatSaveRider;
  /** The move still to make, or null while none has been designated. */
  readonly designatedMove: DesignatedDirectedMove | null;
};
/** How a condition effect ends before it expires. */
export type ConditionEffectEnd =
  | ConditionEffectExpiryEnd
  | ConditionEffectEscapeEnd
  | ConditionEffectAnyDamageEnd
  | ConditionEffectAnyDamageOrSourceIncapacitatedOrDeadEnd
  | ConditionEffectShakeEnd
  | ConditionEffectFollowUpSaveEnd
  | ConditionEffectDependentConditionEnd
  | ConditionEffectTargetActionEnd
  | ConditionEffectRepeatSaveEnd
  | ConditionEffectEndTurnSaveEnd
  | ConditionEffectDamageSaveEnd
  | ConditionEffectCountedEndTurnSaveEnd
  | ConditionEffectDirectedMoveSaveEnd;

/**
 * On each of its turns, while it has the Frightened condition, the creature
 * takes the Dash action and moves away from the effect's source, unless it has
 * nowhere to move (Fear). The rest of its turn is its own.
 */
export type DashAwayFromSourceTurnRestriction = {
  readonly kind: "dashAwayFromSource";
  /**
   * The last turn the creature dealt with the restriction on: it has taken the
   * Dash and still has to move, or it is done for that turn.
   */
  readonly lastFlight: null | {
    readonly turn: BattleTurnAnchor;
    readonly stage: "dashed" | "done";
  };
};

/**
 * The effect holds the creature in a harmless demiplane, off the battlefield
 * (Banishment). When the effect ends the creature is back, unless the spell
 * lasted its full duration and the creature is of one of these types: it goes
 * to a plane associated with its type instead.
 */
export type SpellDemiplaneTransport = {
  readonly kind: "harmlessDemiplane";
  readonly typesGoneAfterFullDuration: ReadonlyNonEmptyArray<CreatureType>;
};

type ConditionActiveEffectFields = BattleActiveEffectSource &
  Partial<OutlivesSource> &
  BattleReplayAddressableEffect & {
    readonly kind: "condition";
    /**
     * Present when a spell or a magic item gives the conditions: they are a
     * magical effect's.
     * A feature's or a monster's nonmagical condition leaves it out.
     */
    readonly magical?: true;
    /** Damage the creature takes at the start of each of its turns. */
    readonly turnStartDamage: ConditionTurnStartDamage | null;
    /** Limits what the creature can do on its turns. */
    readonly turnRestriction:
      | null
      | { readonly kind: "moveActionOrBonusAction" }
      | { readonly kind: "cannotEndProneOnItself" }
      /** The creature can take neither while it has the effect's condition. */
      | { readonly kind: "noActionOrBonusAction" }
      /**
       * On each of its turns the creature moves as far from the effect's
       * source as it can, and then its turn ends (Turn Undead).
       */
      | { readonly kind: "moveAwayFromSource" }
      | DashAwayFromSourceTurnRestriction;
    /** The linked Incapacitated and Speed 0 consequences of Charmed. */
    readonly speed: null | { readonly kind: "zeroWhileCharmed" };
    /** "While Poisoned, the target can't regain Hit Points." */
    readonly preventsHitPointRegain?: true;
    readonly transport?: SpellDemiplaneTransport;
  };

/**
 * A condition a spell gives directly: it lasts for the spell's duration, and
 * may also end when a target of the spell acts.
 */
type DirectConditionSpellActiveEffectShape = {
  readonly conditions: ReadonlyNonEmptyArray<Condition>;
  readonly end: ConditionEffectTargetActionEnd | ConditionEffectExpiryEnd;
  readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
};

/**
 * An active effect that gives a creature one or more conditions until it
 * expires or its ending clause ends it.
 */
export type ConditionActiveEffect = ConditionActiveEffectFields &
  (
    | {
        /** Turn Undead's movement lasts even when both conditions are prevented. */
        readonly conditions: readonly [];
        readonly turnRestriction: { readonly kind: "moveAwayFromSource" };
        readonly end: ConditionEffectAnyDamageOrSourceIncapacitatedOrDeadEnd;
        readonly expiresAt: BattleActiveEffectExpiration;
      }
    | {
        readonly conditions: ReadonlyNonEmptyArray<Condition>;
        readonly end:
          | ConditionEffectExpiryEnd
          | ConditionEffectEscapeEnd
          | ConditionEffectAnyDamageEnd
          | ConditionEffectAnyDamageOrSourceIncapacitatedOrDeadEnd
          | ConditionEffectShakeEnd
          | ConditionEffectFollowUpSaveEnd
          | ConditionEffectEndTurnSaveEnd
          | ConditionEffectDamageSaveEnd
          | ConditionEffectCountedEndTurnSaveEnd
          | ConditionEffectDirectedMoveSaveEnd;
        readonly expiresAt: BattleActiveEffectExpiration;
      }
    | {
        readonly conditions: readonly [first: Condition, dependent: Condition];
        readonly end: ConditionEffectDependentConditionEnd;
        readonly expiresAt: BattleActiveEffectExpiration;
      }
    | DirectConditionSpellActiveEffectShape
    | {
        readonly conditions: readonly [
          CreatureTypeProtectionPreventedCondition,
        ];
        readonly end: ConditionEffectRepeatSaveEnd;
        readonly expiresAt: BattleActiveEffectExpiration;
      }
  );

/** A condition effect whose ending clause is of one kind. */
export type ConditionActiveEffectEndingBy<
  End extends ConditionEffectEnd["kind"],
> = ConditionActiveEffect extends infer Effect
  ? Effect extends ConditionActiveEffect
    ? Effect extends { readonly end: infer EffectEnd }
      ? EffectEnd extends { readonly kind: End }
        ? Omit<Effect, "end"> & { readonly end: EffectEnd }
        : never
      : never
    : never
  : never;

/** Which wound it is: a creature has at most one of each kind. */
export type WoundKind = "infernal";

/** What an open wound does, and the check that closes it. */
export type WoundFacts = {
  readonly woundKind: WoundKind;
  /** The Hit Points the creature loses at the start of each of its turns. */
  readonly turnStartHitPointLoss: DiceExpr;
  /** The check of an action to stanch it. */
  readonly stanchCheck: {
    readonly ability: "wis";
    readonly skill: "medicine";
    readonly dc: DifficultyClass;
  };
};

/**
 * A wound that a monster's attack leaves (the Bearded Devil's Infernal
 * Glaive). It closes after its duration, when a spell restores Hit Points to
 * the creature, or when a creature stanches it.
 */
export type WoundActiveEffect = BattleActiveEffectSource &
  OutlivesSource &
  BattleReplayAddressableEffect &
  WoundFacts & {
    readonly kind: "wound";
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "duration" }
    >;
  };

/**
 * The Burning hazard on a creature, whose damage is the hazard's own
 * (`BURNING_TURN_START_DAMAGE`). No turn or duration ends it: a creature
 * extinguishes the fire on itself, or the table rules that it goes out.
 */
export type BurningActiveEffect = BattleActiveEffectSource &
  OutlivesSource &
  BattleReplayAddressableEffect & {
    readonly kind: "burning";
    readonly expiresAt: BattleFireActiveEffectExpiration;
  };

/** What an attached monster does to the creature it is on, and what frees it. */
export type AttachmentFacts = {
  readonly sourceAttacks: StatBlockAttachedSourceAttackLimit;
  /** What the creature has while the monster is attached (the Cloaker). */
  readonly targetCondition?: AttachmentCondition;
  /** Taken at the start of each of the attached monster's turns (the Stirge). */
  readonly turnStartDamage?: SpellTurnStartDamage;
  readonly halvesDamageAndTargetTakesTheSame?: true;
  /** The attached monster's Speed is 0, and it moves with the creature. */
  readonly sourceMovesOnlyWithTarget?: true;
  readonly detach: {
    readonly sourceMovementFeet: MovementFeet;
    readonly actionBy: "target" | "target_or_creature_within_5_feet";
    /** The check of the action to detach it; without one it always works. */
    readonly check?: {
      readonly ability: "str";
      readonly skill: "athletics";
      readonly dc: DifficultyClass;
    };
  };
};

export type AttachmentCondition = "blinded";

/**
 * A monster attached to the creature that has this effect, which its attack's
 * hit leaves (the Stirge's Proboscis). `sourceCombatantId` is the monster.
 */
export type AttachedMonsterActiveEffect = BattleActiveEffectSource &
  BattleReplayAddressableEffect &
  AttachmentFacts & {
    readonly kind: "attachedMonster";
    /** The Darkmantle covers the creature, which can't see or breathe. */
    readonly covering?: MonsterCovering;
    readonly expiresAt: BattleAttachmentActiveEffectExpiration;
  };

/** What a monster that covers a creature gives it, besides suffocation. */
export type MonsterCovering = {
  readonly condition: AttachmentCondition;
  /** The levels suffocating has given it, which it loses once uncovered. */
  readonly exhaustionLevelsGained: NonNegativeInteger;
};

/**
 * An Animated Rug smothering the creature that has this effect, for as long as
 * its grapple holds: "the rug halves the damage it takes (round down), and the
 * target takes the same amount of damage". `sourceCombatantId` is the rug.
 */
export type SmotheringGrappleActiveEffect = BattleActiveEffectSource &
  BattleReplayAddressableEffect & {
    readonly kind: "smotheringGrapple";
    readonly covering: MonsterCovering;
    /** Taken at the start of each of the creature's own turns. */
    readonly turnStartDamage: SpellTurnStartDamage;
    readonly expiresAt: BattleGrappleActiveEffectExpiration;
  };

export type BattleActiveEffect = (
  | (BattleUnitFeatureEffectBase & {
      readonly kind: "bardicInspirationDie";
      readonly dieSize: DamageDieSize;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleUnitFeatureEffectBase & {
      readonly kind: "druidWildShapeForm";
      // Execution-scope reference to the admitted Wild Shape form. The reducer
      // resolves the form's mechanical facts through this scope ref, never by
      // authored Stat Block identity.
      readonly formScopeRef: BattleStatBlockExecutionScopeRef;
      readonly formLimbs: WildShapeFormLimbObjectHandlingWitness;
      readonly equipmentDisposition: readonly ActiveWildShapeEquipmentDisposition[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleUnitFeatureEffectBase & {
      readonly kind: "paladinSacredWeapon";
      readonly weaponItemId: BattleObjectId;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleUnitFeatureEffectBase & {
      /** Divine Sense; it ends early when its owner has the Incapacitated condition. */
      readonly kind: "paladinDivineSense";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleActiveEffectSource &
      Partial<OutlivesSource> &
      BattleReplayAddressableEffect &
      SpeedModifier & {
        readonly kind: "speedModifier";
      })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> & {
        readonly kind: "specialSpeedGrant";
        readonly expiresAt: BattleActiveEffectExpiration;
      } & (
        | {
            readonly speedKind: Exclude<BattleSpecialSpeedKind, "fly">;
            readonly speed: { readonly kind: "equalToSpeed" };
            readonly hover: false;
          }
        | {
            readonly speedKind: Extract<BattleSpecialSpeedKind, "fly">;
            readonly speed:
              | { readonly kind: "equalToSpeed" }
              | {
                  readonly kind: "fixed";
                  readonly speedFeet: MovementFeet;
                };
            readonly hover: true;
          }
      ))
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "selfTransformation";
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      } & SelfTransformationModeEffectPayload)
  | SpellShapeShiftedFormActiveEffect
  | SpellCurseActiveEffect
  | PhantasmActiveEffect
  | IllusoryImageActiveEffect
  | ControlledVerticalSuspensionActiveEffect
  | EnclosingBarrierActiveEffect
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> &
      BattleReplayAddressableEffect & {
        readonly kind: "spellArmorClassBonus";
        /** The spell that made it: castings of one spell don't combine. */
        readonly spellCombiningKey: SpellCombiningKey;
        readonly bonus: number;
        readonly negatesRepeatedDamageAllocation: boolean;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "spellArmorClassFloor";
      readonly floor: ArmorClass;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "hitPointMaximumIncrease";
      /** The spell that made it: castings of one spell don't combine. */
      readonly spellCombiningKey: SpellCombiningKey;
      readonly amount: number;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "spellBaseArmorClass";
      readonly base: ArmorClass;
      readonly ability: "dex";
    } & (
        | {
            readonly earlyEnds: readonly [BattleTargetDonsArmorEarlyEnd];
            readonly expiresAt: Extract<
              BattleActiveEffectExpiration,
              { readonly kind: "duration" }
            >;
          }
        | {
            readonly earlyEnds: readonly [BattleConcentrationBrokenEarlyEnd];
            readonly expiresAt: Extract<
              BattleActiveEffectExpiration,
              { readonly kind: "concentration" }
            >;
          }
      ))
  | ConditionActiveEffect
  | WoundActiveEffect
  | BurningActiveEffect
  | AttachedMonsterActiveEffect
  | SmotheringGrappleActiveEffect
  | (BattleSpellEffectBase & {
      readonly kind: "abilityD20TestRollModeEndTurnSave";
      readonly ability: Ability;
      readonly mode: AttackRollMode;
      readonly save: SpellConditionRepeatSave;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    })
  | (BattleSpellEffectBase & {
      /**
       * Attack rolls and ability checks in the mode, whatever their ability,
       * with a save at the end of each of the creature's turns: a failure
       * deals the damage again and a success ends the spell on it
       * (Phantasmal Killer).
       */
      readonly kind: "attackAndAbilityCheckRollModeEndTurnSave";
      readonly spellCombiningKey: SpellCombiningKey;
      readonly mode: AttackRollMode;
      readonly save: SpellConditionRepeatSave;
      readonly damage: SpellTurnEndDamage;
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      /** The caster's Concentration, or its full duration from a glyph. */
      readonly expiresAt:
        | (Extract<
            BattleActiveEffectExpiration,
            { readonly kind: "concentration" }
          > & { readonly durationTicks: ElapsedTimeTicks })
        | Extract<BattleActiveEffectExpiration, { readonly kind: "duration" }>;
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "possession";
        readonly save: SpellConditionRepeatSave;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "saveGatedTurnConstraintBundle";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    })
  | (BattleSpellEffectBase & {
      /** Its creature rolls for its behavior at the start of each of its turns. */
      readonly kind: "rolledTurnBehavior";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaSaveCondition";
      readonly areaId: BattleAreaId;
      readonly heightenedSpellTargetDisadvantage: AreaSpellEffectHeightenedRepeatSaveRider;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaSaveConditionEscape";
      readonly castOn: BattleTurnAnchor;
      readonly areaId: BattleAreaId;
      readonly savedThisTurn: readonly CombatantId[];
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaSaveComposite";
      readonly castOn: BattleTurnAnchor;
      readonly areaId: BattleAreaId;
      readonly savedThisTurn: readonly CombatantId[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        readonly lifecycle: "stationary";
        readonly appearanceOccurrence: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        readonly savedThisTurn: readonly CombatantId[];
        /**
         * The creatures the area damaged this turn without a save, apart from
         * its saves. Always empty for an area that only damages on a save.
         */
        readonly damagedWithoutSaveThisTurn: DamagedWithoutSaveThisTurn;
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        readonly lifecycle: "sourceTurnTranslation";
        readonly appearanceOccurrence: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        readonly savedThisTurn: readonly CombatantId[];
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        // The area is an Emanation that moves with its caster (Spirit
        // Guardians, Conjure Woodland Beings), with the creatures the caster
        // designated unaffected at casting (none for a spell that has no
        // designation) and its damage type, picked at casting or the spell's.
        readonly lifecycle: "originAttached";
        /** The turn the spell was cast on: with its procedure, its casting. */
        readonly castOn: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        readonly savedThisTurn: readonly CombatantId[];
        readonly unaffectedCreatureIds: readonly CombatantId[];
        readonly targetVisibility?: "caster_can_see";
        readonly damageType: DamageType;
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        // Something the spell put in a space, and the area around it (Guardian
        // of Faith).
        readonly lifecycle: "spatialManifestation";
        /** The turn the spell was cast on: with its procedure, its casting. */
        readonly castOn: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        readonly savedThisTurn: readonly CombatantId[];
        /**
         * The damage the spell has dealt, before the creatures' defenses. It
         * ends once this reaches its total.
         */
        readonly damageDealt: NonNegativeInteger;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        // Something the spell put in a space, and the area around it, which
        // its caster moves when they move on their turn (Conjure Animals).
        readonly lifecycle: "casterMoveReposition";
        /** The turn the spell was cast on: with its procedure, its casting. */
        readonly castOn: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        readonly savedThisTurn: readonly CombatantId[];
        /** How far its caster has moved it this turn. */
        readonly movedFeetThisTurn: MovementFeet;
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "persistentAreaSaveDamage";
        // Something the spell put in a space, which strikes one enemy near it
        // at the start of each of its caster's turns (Faithful Hound).
        readonly lifecycle: "sourceTurnStrike";
        /** The turn the spell was cast on: with its procedure, its casting. */
        readonly castOn: BattleTurnAnchor;
        readonly areaId: BattleAreaId;
        /** The creature it struck this turn, if it did. */
        readonly savedThisTurn: readonly CombatantId[];
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaSaveDamage";
      readonly lifecycle: "collisionReposition";
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly areaId: BattleAreaId;
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "areaMovementDistanceDamage";
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly areaId: BattleAreaId;
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaSaveDamage";
      readonly lifecycle: "directedReposition";
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly areaId: BattleAreaId;
      readonly savedThisTurn: readonly CombatantId[];
      readonly shapeShiftSuppressed: readonly CombatantId[];
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "directionalPersistentArea";
      readonly areaId: BattleAreaId;
      readonly directionId: BattleLineDirectionId;
      readonly heightenedSpellTargetDisadvantage: AreaSpellEffectHeightenedRepeatSaveRider;
      /** The creatures the cast affected that a caster feature protects from its saves (Sculpt Spells). */
      readonly featureProtectedTargetIds: readonly CombatantId[];
      readonly castTurn: BattleTurnAnchor;
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "persistentAreaTrait";
      readonly areaId: BattleAreaId;
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "magicalDarknessPointOrigin";
      readonly areaId: BattleAreaId;
      readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
    })
  | (BattleSpellEffectBase & {
      // A ward that hampers creatures of the chosen types (Magic Circle). The
      // save to cross it by magic is the spell's execution fact.
      readonly kind: "creatureTypeWardedArea";
      readonly sourceSpellLevel: BattleSpellEffectLevel;
      readonly areaId: BattleAreaId;
      readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
      readonly direction: BattleCreatureTypeWardDirection;
      /** The creatures the table last reported inside the area. */
      readonly insideIds: readonly CombatantId[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      // An area where no sound can be (Silence), held by its caster.
      readonly kind: "soundlessArea";
      readonly sourceSpellLevel: BattleSpellEffectLevel;
      readonly areaId: BattleAreaId;
      /** The creatures the table last reported entirely inside the area. */
      readonly insideIds: readonly CombatantId[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | (BattleSpellEffectBase & {
      // An aura its caster's spell gives the members of its Emanation (Aura
      // of Life); the grants are the spell's execution facts.
      readonly kind: "spellEmanationAura";
      /** The turn the spell was cast on: its grants' damage is that casting's. */
      readonly castOn: BattleTurnAnchor;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "magicSuppressionEmanation";
      readonly areaId: BattleAreaId;
      readonly auraMembership: BattleMagicSuppressionEmanationMembership;
      readonly suppressedOngoingSpellEffects: readonly BattleMagicSuppressionOngoingSpellEffectRef[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "compelledNextTurnBehavior";
        readonly option: BattleCompelledBehaviorOption;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "endOfTurn" }
        >;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "spellTurnStartDamageAndSave";
      readonly source: SpellTurnStartDamageAndSaveSource;
      readonly damage: SpellTurnStartDamage;
      readonly save: SpellTurnStartDamageSave;
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "spellTurnEndDamage";
      readonly damage: SpellTurnEndDamage;
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "endOfTurn" }
      >;
    })
  | (BattleSpellEffectBase & {
      /**
       * A spell on its caster that deals damage back to a creature whose melee
       * attack roll hits the caster from within a distance, and that sheds
       * light while it lasts.
       */
      readonly kind: "meleeHitRetaliatoryDamage";
      readonly damage: SpellMeleeHitRetaliatoryDamage;
      readonly attackerWithinFeet: MovementFeet;
      readonly light: {
        readonly brightRadiusFeet: MovementFeet;
        readonly dimAdditionalFeet: MovementFeet;
      };
      /** The spell that made it: castings of one spell don't combine. */
      readonly spellCombiningKey: SpellCombiningKey;
      /** The turn the spell was cast on: with its procedure, its casting. */
      readonly castOn: BattleTurnAnchor;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      /**
       * A spell on its caster that rolls at the end of each of the caster's
       * turns whether the caster is on the Ethereal Plane until its next turn,
       * or until the spell ends before that.
       */
      readonly kind: "turnEndEtherealPhase";
      readonly phaseRoll: TurnEndEtherealPhaseRoll;
      /** The last roll took the caster there, off the battlefield. */
      readonly onEtherealPlane: boolean;
      /** The level it was cast at, which Dispel Magic reads. */
      readonly sourceSpellLevel: BattleSpellEffectLevel;
      /** The spell that made it: castings of one spell don't combine. */
      readonly spellCombiningKey: SpellCombiningKey;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | ((BattleSpellEffectBase | BattleUnitFeatureEffectBase) & {
      readonly kind: "opportunityAttackDenied";
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleUnitFeatureEffectBase & {
      readonly kind: "reactionsDenied";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "startOfTurn" }
      >;
    })
  | ((BattleSpellEffectBase | BattleUnitFeatureEffectBase) & {
      readonly kind: "nextAttackRollBySelf";
      readonly mode: AttackRollMode;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleUnitFeatureEffectBase & {
      readonly kind: "vexNextAttackRoll";
      readonly targetId: CombatantId;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "endOfTurn" }
      >;
    })
  | ((BattleSpellEffectBase | BattleUnitFeatureEffectBase) & {
      readonly kind: "nextAttackRollAgainstSelf";
      readonly mode: AttackRollMode;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "perceptionGatedAttackRollDefense";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | SpellDamageZeroHitPointProtectionEffect
  | UnhinderedMovementEffect
  | MistCloudFormEffect
  | SpellBroughtCreatureEffect
  | (BattleSpellEffectBase & {
      readonly kind: "duplicateHitInterception";
      readonly remainingDuplicates: DuplicateHitInterceptionDuplicateCount;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "hitPointRegainPrevented";
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  /** Dice rolled for Hit Points its creature regains count as their maximum. */
  | (BattleSpellEffectBase & {
      readonly kind: "hitPointRegainMaximized";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "deathSavingThrowAdvantage";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "invisibleBenefitDenied";
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "seeInvisibleAndEthereal";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "spellConcentrationDuration";
      readonly expiresAt:
        | (Extract<
            BattleActiveEffectExpiration,
            { readonly kind: "concentration" }
          > & { readonly durationTicks: ElapsedTimeTicks })
        | Extract<BattleActiveEffectExpiration, { readonly kind: "duration" }>;
    })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> & {
        readonly kind: "d20RollModifier";
        /** The spell that made it: castings of one spell don't combine. */
        readonly spellCombiningKey: SpellCombiningKey;
        readonly on: readonly BattleD20RollModifierKind[];
        readonly delta: BattleD20RollModifierDelta;
        readonly skillFilter: BattleD20RollModifierSkillFilter;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "abilityCheckRollMode";
      readonly mode: AttackRollMode;
      readonly ability: Ability;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | SpellCreatureSizeChangeActiveEffect
  | (BattleSpellEffectBase & {
      readonly kind: "temporaryAbilityCheckRollMode";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase &
      CreatureTypeProtectionPolicy & {
        readonly kind: "creatureTypeProtection";
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "conditionSavingThrowRollMode";
      readonly condition: Condition;
      readonly mode: "advantage";
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> &
      BattleReplayAddressableEffect & {
        readonly kind: "savingThrowRollMode";
        readonly ability: Ability;
        readonly mode: "advantage";
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> &
      BattleReplayAddressableEffect & {
        readonly kind: "spellGrantedActionResource";
        /** The spell that made it: castings of one spell give one action. */
        readonly spellCombiningKey: SpellCombiningKey;
        readonly restriction: AttackOnceOrDashDisengageHideUtilizeActionRestriction;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "spellEndTargetState";
        /** The spell that made it: castings of one spell don't combine. */
        readonly spellCombiningKey: SpellCombiningKey;
        readonly condition: "incapacitated";
        readonly expiresAt: SpellConcentrationOrStoredDurationExpiration;
      })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> & {
        readonly kind: "damageResistance";
        readonly damageType: DamageType;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleActiveEffectSource &
      OutlivesSource & {
        /** Advantage on Strength (Athletics) checks to climb, and no others. */
        readonly kind: "climbingCheckAdvantage";
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleActiveEffectSource &
      OutlivesSource & {
        /** Raises a lower ability score to this one, and changes no other. */
        readonly kind: "abilityScoreFloor";
        readonly ability: "str";
        readonly score: AbilityScore;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "saveGatedTargetProjection";
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "afterHitDamageAndIllumination";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "concentration" }
      > & { readonly durationTicks: ElapsedTimeTicks };
    })
  | (BattleSpellEffectBase &
      Partial<OutlivesSource> & {
        readonly kind: "conditionImmunity";
        readonly condition: Condition;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "turnStartTemporaryHitPoints";
      readonly amount: number;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "spellDamageReduction";
      readonly damageType: DamageType;
      readonly amount: {
        readonly dice: 1;
        readonly dieSize: 4;
      };
      readonly usedThisTurn: boolean;
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "sourceDamageRollPenalty";
      readonly amount: {
        readonly dice: 1;
        readonly dieSize: 8;
      };
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "linkedDefenseResistanceDamageShare";
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleSpellEffectBase & {
      readonly kind: "spellWeaponDamageRider";
      /** The hits whose damage it adds to. */
      readonly trigger: AttackOutcomeTrigger;
      /** The turn the spell was cast on: its rider damage is that casting's. */
      readonly castOn: BattleTurnAnchor;
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
      readonly expiresAt: BattleActiveEffectExpiration;
    })
  | Omit<SpellWeaponAttackOverrideEffect, "effectRef">
  | (BattleSpellEffectBase & {
      readonly kind: "weaponAttackDamageEnhancement";
      readonly holderCombatantId: CombatantId;
      readonly weaponItemId: BattleObjectId;
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "spellMarkedDamageRider";
        readonly targetCombatantId: CombatantId;
        /** The turn the spell was cast on; a transferred mark keeps it. */
        readonly castOn: BattleTurnAnchor;
        readonly transfer: MarkedDamageRiderTransferState;
        readonly abilityCheckBehavior: MarkedDamageRiderAbilityCheckBehavior;
        readonly damage: {
          readonly expr: DiceExpr;
          readonly damageType: DamageType;
        };
        readonly expiresAt: BattleActiveEffectExpiration;
        /** Present when the spell calls its mark a curse. */
        readonly isCurse?: true;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "spellBonusActionStandardAction";
        /** The standard action the spell lets its caster take as a Bonus Action. */
        readonly action: SpellBonusActionStandardAction;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "concentration" }
        >;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "fixedCostMovementReplacement";
        readonly usedThisTurn: boolean;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "duration" }
        >;
      })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "grantedAreaSaveDamageAction";
        readonly damageType: DamageType;
        /**
         * The area the spell set up at casting, under which each strike's
         * point falls (Call Lightning's storm cloud). A spell whose area
         * moves with the creature it is attached to has none.
         */
        readonly hostAreaId?: BattleAreaId;
        /** The turn the spell was cast on: with its procedure, its casting. */
        readonly castOn: BattleTurnAnchor;
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "concentration" }
        > & { readonly durationTicks: ElapsedTimeTicks };
      })
  | (BattleSpellEffectBase & {
      readonly kind: "fallingCreatureMitigationReaction";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase & {
      readonly kind: "targetingSaveInterdiction";
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "duration" }
      >;
    })
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "heldLight";
        readonly brightRadiusFeet: MovementFeet;
        readonly dimAdditionalFeet: MovementFeet;
        readonly expiresAt: BattleActiveEffectExpiration;
      })
  | SpellCreatedHeldObjectActiveEffect
  | SpellObjectContactDamageActiveEffect
  | SpellSiphoningAttackActiveEffect
  | SpatialMeleeSpellAttackProxyActiveEffect
  | GlyphDurableOccurrenceActiveEffect
  | ObjectContactPenaltyActiveEffect
  | (BattleSpellEffectBase &
      BattleReplayAddressableEffect & {
        readonly kind: "movableLightManifestation";
        readonly expiresAt: Extract<
          BattleActiveEffectExpiration,
          { readonly kind: "concentration" }
        > & { readonly durationTicks: ElapsedTimeTicks };
      } & (
        | {
            readonly form: "separateLights";
            readonly lights: BattleMovableLightList;
          }
        | {
            readonly form: "combinedMediumForm";
            readonly light: BattleMovableLight;
          }
      ))
  | (BattleReplayAddressableEffect & {
      readonly kind: "spawnedCompanionSharedSenses";
      readonly source: {
        readonly kind: "companionSharedSenses";
        readonly ownerId: CombatantId;
        readonly companionId: CombatantId;
      };
      readonly sourceCombatantId: CombatantId;
      readonly familiarId: CombatantId;
      readonly canSeeThroughFamiliar: true;
      readonly canHearThroughFamiliar: true;
      readonly familiarSenses: readonly BattleStatBlockRuntimeSense[];
      readonly expiresAt: Extract<
        BattleActiveEffectExpiration,
        { readonly kind: "startOfTurn" }
      >;
    })
) &
  BattleEffectOccurrenceIdentity;

/** Canonical discriminants for durable active-effect occurrence metadata. */
export const BATTLE_ACTIVE_EFFECT_KINDS = [
  "abilityCheckRollMode",
  "abilityD20TestRollModeEndTurnSave",
  "attackAndAbilityCheckRollModeEndTurnSave",
  "abilityScoreFloor",
  "climbingCheckAdvantage",
  "magicSuppressionEmanation",
  "bardicInspirationDie",
  "perceptionGatedAttackRollDefense",
  "persistentAreaSaveDamage",
  "compelledNextTurnBehavior",
  "condition",
  "conditionImmunity",
  "conditionSavingThrowRollMode",
  "creatureTypeProtection",
  "d20RollModifier",
  "damageResistance",
  "movableLightManifestation",
  "grantedAreaSaveDamageAction",
  "druidWildShapeForm",
  "saveGatedTargetProjection",
  "fallingCreatureMitigationReaction",
  "spawnedCompanionSharedSenses",
  "persistentAreaTrait",
  "glyphDurableOccurrence",
  "persistentAreaSaveCondition",
  "directionalPersistentArea",
  "heldLight",
  "hitPointMaximumIncrease",
  "hitPointRegainPrevented",
  "hitPointRegainMaximized",
  "deathSavingThrowAdvantage",
  "invisibleBenefitDenied",
  "fixedCostMovementReplacement",
  "magicalDarknessPointOrigin",
  "creatureTypeWardedArea",
  "soundlessArea",
  "illusoryImage",
  "duplicateHitInterception",
  "spellDamageZeroHitPointProtection",
  "unhinderedMovement",
  "mistCloudForm",
  "spellBroughtCreature",
  "spellEmanationAura",
  "nextAttackRollAgainstSelf",
  "nextAttackRollBySelf",
  "vexNextAttackRoll",
  "opportunityAttackDenied",
  "reactionsDenied",
  "paladinSacredWeapon",
  "paladinDivineSense",
  "possession",
  "targetingSaveInterdiction",
  "savingThrowRollMode",
  "seeInvisibleAndEthereal",
  "selfAttackRollAndAbilityCheckRollMode",
  "selfTransformation",
  "afterHitDamageAndIllumination",
  "persistentAreaSaveComposite",
  "saveGatedTurnConstraintBundle",
  "rolledTurnBehavior",
  "sourceDamageRollPenalty",
  "specialSpeedGrant",
  "speedModifier",
  "spellArmorClassBonus",
  "spellArmorClassFloor",
  "spellBaseArmorClass",
  "spellConcentrationDuration",
  "spellCreatedHeldObject",
  "spellCreatureSizeChange",
  "spellCurse",
  "phantasm",
  "spellDamageReduction",
  "spellBonusActionStandardAction",
  "spellEndTargetState",
  "spellGrantedActionResource",
  "controlledVerticalSuspension",
  "enclosingBarrier",
  "weaponAttackDamageEnhancement",
  "spellMarkedDamageRider",
  "spellObjectContactDamage",
  "spellShapeShiftedForm",
  "spellTurnEndDamage",
  "meleeHitRetaliatoryDamage",
  "turnEndEtherealPhase",
  "spellTurnStartDamageAndSave",
  "spellWeaponAttackOverride",
  "spellWeaponDamageRider",
  "areaMovementDistanceDamage",
  "spellSiphoningAttack",
  "spatialMeleeSpellAttackProxy",
  "temporaryAbilityCheckRollMode",
  "turnStartTemporaryHitPoints",
  "linkedDefenseResistanceDamageShare",
  "persistentAreaSaveConditionEscape",
  "wound",
  "burning",
  "attachedMonster",
  "smotheringGrapple",
] as const satisfies readonly BattleActiveEffect["kind"][];

type MissingBattleActiveEffectKind = Exclude<
  BattleActiveEffect["kind"],
  (typeof BATTLE_ACTIVE_EFFECT_KINDS)[number]
>;
const _battleActiveEffectKindsAreExhaustive: MissingBattleActiveEffectKind extends never
  ? true
  : never = true;
void _battleActiveEffectKindsAreExhaustive;

export type PersistentArmorSpellActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "spellBaseArmorClass";
    readonly earlyEnds: readonly [BattleTargetDonsArmorEarlyEnd];
    readonly expiresAt: { readonly kind: "duration" };
  }
>;

export type SpellMarkedDamageRider = Extract<
  BattleActiveEffect,
  { readonly kind: "spellMarkedDamageRider" }
>;

/**
 * The extra damage a spell's Emanation adds to its caster's hit on a creature
 * the table reports in it (Conjure Minor Elementals), with the damage type the
 * caster chose for the attack.
 */
export type SpellEmanationTargetDamageRider = {
  readonly kind: "spellEmanationTargetDamageRider";
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  /** The turn the Emanation's spell was cast on. */
  readonly castOn: BattleTurnAnchor;
  readonly targetCombatantId: CombatantId;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};

/**
 * The extra damage a creature's curse makes it take when the curse's caster
 * damages it with an attack roll or a spell (Bestow Curse).
 */
export type SpellCurseDamageRider = {
  readonly kind: "spellCurseDamageRider";
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly targetCombatantId: CombatantId;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};

/**
 * A spell's extra damage on its caster's hit on one creature: the creature
 * the spell marks (Hunter's Mark, Hex) or curses (Bestow Curse), or a creature
 * in the spell's Emanation (Conjure Minor Elementals).
 */
export type SpellTargetDamageRider =
  | SpellMarkedDamageRider
  | SpellEmanationTargetDamageRider
  | SpellCurseDamageRider;

export type DirectConditionSpellActiveEffectTemplate =
  BattleSpellActiveEffectTemplate<
    ConditionActiveEffectFields & DirectConditionSpellActiveEffectShape
  >;

/** A spell's Speed modifier effect, whose change is of one kind. */
export type BattleSpellSpeedModifierEffect<
  Change extends SpeedModifierChange["kind"],
> = BattleActiveEffectSource &
  BattleReplayAddressableEffect &
  SpellSpeedModifier<
    Extract<SpeedModifierChange, { readonly kind: Change }>
  > & { readonly kind: "speedModifier" };

/** A Spirit Guardians-shaped Emanation's active effect: a persistent save-damage area attached to its caster. */
export type OriginAttachedPersistentAreaSaveDamageActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached";
  }
>;

/** A Guardian of Faith-shaped manifestation's active effect: a persistent save-damage area around something the spell put in a space. */
export type SpatialManifestationPersistentAreaSaveDamageActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "spatialManifestation";
  }
>;

/** A Faithful Hound-shaped manifestation's active effect: it strikes one enemy near it at the start of each of its caster's turns. */
export type SourceTurnStrikePersistentAreaSaveDamageActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "sourceTurnStrike";
  }
>;

/** A Conjure Animals-shaped pack's active effect: a persistent save-damage area around something its caster moves along with their own movement. */
export type CasterMoveRepositionPersistentAreaSaveDamageActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "casterMoveReposition";
  }
>;
