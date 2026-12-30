import {
  AttackRollDefenseSelectionSchema,
  CharacterClassLevelSchema,
} from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { ATTACK_ROLL_MODES } from "@dnd/shared-algebras/runtime-hole-algebra";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
import {
  CLASS_NAMES,
  CONDITIONS,
  CREATURE_TYPES,
} from "@dnd/shared/game-facts";
import { ClassLevel, ResourceCount } from "@dnd/shared/types";
import { AttackOutcomeTriggerExecutionSchema } from "./attack-outcome-codecs.ts";
import { DamageTakenReactionTriggerSchema } from "../damage-taken-reaction-trigger.ts";
import { SpellOutcomeTriggerSchema } from "../spell-outcome-trigger.ts";
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import {
  AbilitySchema,
  ActionRestrictionSchema,
  ClassNameSchema,
  D20_TEST_DIE_MINIMUM_FACE,
  SizeSchema,
  SkillSchema,
  SpellSchoolSchema,
  WeaponUsageSchema,
} from "@dnd/surface/surface/schema";
import {
  DRUID_CIRCLE_LAND_HOLE_ID,
  FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
} from "@dnd/surface/surface/types";
import {
  ATTACK_DAMAGE_RIDER_ROLL_ELIGIBILITIES,
  BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS,
  BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS,
  DRACONIC_ANCESTRY_DAMAGE_TYPES,
  DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID,
  D20_TEST_FEATURE_DIE_TESTS,
  D20_TEST_ADDED_DIE_OFFER_WINDOWS,
  MARTIAL_ARTS_BASE_DIE_SIZE,
  MARTIAL_ARTS_DIE_TIERS,
  ONGOING_FEATURE_SPEED_GRANT_KINDS,
  ONGOING_FEATURE_WILD_SHAPE_RETENTIONS,
  PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS,
  TRIGGER_ONLY_WEAPON_MASTERY_SUPPORT_PROFILES,
  FOLLOW_UP_ATTACK_RANGES,
  FOLLOW_UP_ATTACK_TARGET_BOUNDS,
  FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIERS,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  type BattleFollowUpAttack,
} from "../unit-feature-execution-constants.ts";
import {
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
} from "../identity.ts";
import {
  DamageDieSizeSchema,
  DamageTypeSchema,
  SpellAccessFreeCastExecutionResourceSchema,
  SpellSlotInvocationResourceSchema,
  MovementDeltaFeet,
  MovementFeet,
} from "./codec-building-blocks.ts";

const OngoingFeatureAugmentConditionsSchema = Schema.NonEmptyArray(
  Schema.Literals(CONDITIONS),
);

/**
 * What an augment adds to an Ongoing Feature while it is active, or when it
 * starts: condition immunity, conditions that end on activation, and how
 * many Metamagic options can apply to each spell.
 */
export const OngoingFeatureAugmentAdditionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("conditionImmunityWhileActive"),
    conditions: OngoingFeatureAugmentConditionsSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("conditionsEndOnActivation"),
    conditions: OngoingFeatureAugmentConditionsSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("metamagicOptionsPerSpellWhileActive"),
    count: Schema.Number.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
    ),
  }),
]);
export type OngoingFeatureAugmentAddition =
  typeof OngoingFeatureAugmentAdditionSchema.Type;

const PositiveIntegerNumberSchema = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(1),
);

/** The D20 Tests an Emanation aura can give its members Advantage on. */
export const EMANATION_AURA_ADVANTAGE_ROLLS = [
  "attackRoll",
  "savingThrow",
] as const;
export type EmanationAuraAdvantageRoll =
  (typeof EMANATION_AURA_ADVANTAGE_ROLLS)[number];

/**
 * What each creature that benefits from an active Emanation aura gains: a
 * bonus to its saving throws (Aura of Protection), Immunity to conditions
 * (Aura of Courage, Aura of Devotion), or Advantage on some of its D20 Tests
 * (the Hobgoblin Captain's Aura of Authority).
 */
export const EmanationAuraMemberGrantSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("savingThrowBonus"),
    amount: Schema.Struct({
      kind: Schema.Literal("originAbilityModifier"),
      ability: AbilitySchema,
      minimum: PositiveIntegerNumberSchema,
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("conditionImmunity"),
    conditions: Schema.NonEmptyArray(Schema.Literals(CONDITIONS)),
  }),
  Schema.Struct({
    kind: Schema.Literal("d20RollAdvantage"),
    rolls: Schema.NonEmptyArray(
      Schema.Literals(EMANATION_AURA_ADVANTAGE_ROLLS),
    ),
  }),
]);
export type EmanationAuraMemberGrant =
  typeof EmanationAuraMemberGrantSchema.Type;

/**
 * An Emanation aura that originates from its owner: who can be in it, when it
 * is inactive, what a creature in more than one such aura benefits from, and
 * what each member gains (Aura of Protection). The table reports the members.
 */
export const EmanationAuraSchema = Schema.Struct({
  radiusFeet: MovementFeet,
  members: Schema.Literal("selfAndAllies"),
  inactiveWhileOriginHas: Schema.Literal("incapacitated"),
  overlap: Schema.Literals(["oneAuraOfThisFeature", "everyAura"]),
  memberGrants: Schema.NonEmptyArray(EmanationAuraMemberGrantSchema),
});
export type EmanationAura = typeof EmanationAuraSchema.Type;
/**
 * A damage roll the user may make when using another feature: its dice count
 * is an ability modifier with a minimum, and each creature that fails its
 * save against that use takes the total as damage (Sear Undead).
 */
export const FeatureFailedSaveDamageRollSchema = Schema.Struct({
  dice: Schema.Struct({
    count: Schema.Struct({
      ability: AbilitySchema,
      minimum: Schema.Number.check(
        Schema.isInt(),
        Schema.isGreaterThanOrEqualTo(1),
      ),
    }),
    dieSize: DamageDieSizeSchema,
  }),
  damageType: DamageTypeSchema,
});
export type FeatureFailedSaveDamageRoll =
  typeof FeatureFailedSaveDamageRollSchema.Type;

export const LiteralUnitSupportProcedureExecutionSchema = Schema.Literals([
  "markedCreatureDefensesDisclosure",
  "combatTurnStartHeroicInspiration",
  "selfRestorationAtTurnEnd",
  "weaponOrUnarmedCriticalRange19",
  "attackDamageRider",
  "saveDamageReplacement",
  "reactionRollOrDamageReduction",
  "attackDamageReductionZeroDamageRedirect",
  "passiveArmorClassBonus",
  "attackDamageDieFloor",
  "bardicInspirationGrant",
  "druidWildCompanionSpellCast",
  "zeroHitPointReplacement",
]);

export const FollowUpAttackExecutionSchema = Schema.Struct({
  weapon: Schema.Literal("sameWeapon"),
  attackRange: Schema.Literals(FOLLOW_UP_ATTACK_RANGES),
  target: Schema.Struct({
    kind: Schema.Literal("differentCreatureNearFirstTarget"),
    withinFeetOfFirstTarget: MovementFeet,
    alsoWithin: Schema.Literals(FOLLOW_UP_ATTACK_TARGET_BOUNDS),
    notAttackedThisTurn: Schema.Boolean,
  }),
  damageAbilityModifier: Schema.Literals(
    FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIERS,
  ),
}) satisfies Schema.Schema<BattleFollowUpAttack>;

export const WeaponMasteryProcedureExecutionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literals(TRIGGER_ONLY_WEAPON_MASTERY_SUPPORT_PROFILES),
    trigger: AttackOutcomeTriggerExecutionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal(WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE),
    trigger: AttackOutcomeTriggerExecutionSchema,
    followUpAttack: FollowUpAttackExecutionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal(WEAPON_MASTERY_NICK_SUPPORT_PROFILE),
  }),
]);

export const WeaponDamageDiceRollChoiceSupportProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("weaponDamageDiceRollChoice"),
    trigger: AttackOutcomeTriggerExecutionSchema,
  });

export const AlternateActionCostProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("alternateActionCost"),
  from: Schema.Struct({
    kind: Schema.Literal("standardAction"),
    actions: Schema.NonEmptyArray(
      Schema.Literals(["dash", "disengage", "hide"]),
    ),
  }),
  to: Schema.Struct({ kind: Schema.Literal("bonusAction") }),
});

export const PassiveRangedAttackRollBonusProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("passiveRangedAttackRollBonus"),
    attackRoll: Schema.Struct({
      bonus: Schema.Literal(2),
      weaponFilter: Schema.Struct({
        kind: Schema.Literal("weaponCategory"),
        category: Schema.Literal("ranged"),
      }),
    }),
  });

export const AttackRollMissToHitReplacementProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("attackRollMissToHitReplacement"),
    replacement: Schema.Struct({
      optional: Schema.Literal(true),
      trigger: Schema.Literal("missWithAttackRoll"),
      effect: Schema.Literal("replaceMissWithHit"),
      resetCadence: Schema.Literal("startOfNextTurn"),
    }),
  });

export const AttackActionAttackCountScalingProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("attackActionAttackCountScaling"),
    additionalAttacks: Schema.Literals(BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS),
  });

export const AttackActionAreaSaveDamageReplacementProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("attackActionAreaSaveDamageReplacement"),
    breath: Schema.Struct({
      activationCost: Schema.Struct({ kind: Schema.Literal("replaceAttack") }),
      resource: Schema.Struct({
        cap: Schema.Struct({ kind: Schema.Literal("proficiencyBonus") }),
        resetCadence: Schema.Literal("longRest"),
      }),
      area: Schema.Struct({
        origin: Schema.Struct({ kind: Schema.Literal("self") }),
        shapeChoice: Schema.Tuple([
          Schema.Struct({
            kind: Schema.Literal("cone"),
            lengthFeet: MovementFeet,
          }),
          Schema.Struct({
            kind: Schema.Literal("line"),
            lengthFeet: MovementFeet,
            widthFeet: MovementFeet,
          }),
        ]),
      }),
      save: Schema.Struct({
        ability: Schema.Literal("dex"),
        dc: Schema.Struct({
          kind: Schema.Literal("innate"),
          base: Schema.Literal(8),
          ability: Schema.Literal("con"),
        }),
      }),
      damage: Schema.Struct({
        damageType: Schema.Struct({
          kind: Schema.Literal("draconicAncestry"),
          holeId: Schema.Literal(DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID),
          value: Schema.Literals(DRACONIC_ANCESTRY_DAMAGE_TYPES),
        }),
        amount: Schema.Struct({
          kind: Schema.Literal("characterLevelDice"),
          base: Schema.Struct({
            dice: Schema.Literal(1),
            dieSize: Schema.Literal(10),
          }),
          tiers: Schema.Tuple([
            Schema.Struct({
              atLevel: Schema.Literal(5),
              dice: Schema.Literal(2),
            }),
            Schema.Struct({
              atLevel: Schema.Literal(11),
              dice: Schema.Literal(3),
            }),
            Schema.Struct({
              atLevel: Schema.Literal(17),
              dice: Schema.Literal(4),
            }),
          ]),
        }),
        onSuccess: Schema.Literal("halfDamage"),
      }),
    }),
  });

export const BonusActionDashTemporaryHitPointsProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("bonusActionDashTemporaryHitPoints"),
    dashTemporaryHitPoints: Schema.Struct({
      activationCost: Schema.Struct({
        kind: Schema.Literal("bonusAction"),
        action: Schema.Literal("dash"),
      }),
      temporaryHitPoints: Schema.Struct({
        amount: Schema.Struct({ kind: Schema.Literal("proficiencyBonus") }),
      }),
      resource: Schema.Struct({
        cap: Schema.Struct({ kind: Schema.Literal("proficiencyBonus") }),
        resetCadence: Schema.Literal("shortOrLongRest"),
      }),
    }),
  });

export const SpellSlotHealingModifierProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("spellSlotHealingModifier"),
  healingModifier: Schema.Struct({
    trigger: Schema.Struct({
      kind: Schema.Literal("casterSpellSlotRestoresHitPoints"),
      timing: Schema.Literal("turnSpellIsCast"),
    }),
    appliesTo: Schema.Literal("eachCreatureHealedBySpell"),
    bonus: Schema.Struct({
      kind: Schema.Literal("flatPlusSpellSlotLevel"),
      flat: Schema.Literal(2),
    }),
  }),
});

const SpellSlotHealingCasterRecoveryProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("spellSlotHealingCasterRecovery"),
  flatHealing: Schema.Literal(2),
});

export const EnemyZeroHitPointTemporaryHitPointsProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("enemyZeroHitPointTemporaryHitPoints"),
    className: Schema.Literals(CLASS_NAMES),
    temporaryHitPoints: Schema.Struct({
      trigger: Schema.Struct({
        kind: Schema.Literal("enemyReducedToZeroHitPoints"),
        bySelf: Schema.Literal(true),
        byOtherWithinFeet: MovementFeet,
      }),
      amount: Schema.Struct({
        kind: Schema.Literal("abilityModifierPlusClassLevel"),
        ability: Schema.Literal("cha"),
        minimum: Schema.Literal(1),
      }),
    }),
  });

export const CreatureSpaceMovementPermissionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("creatureSpaceMovementPermission"),
    permission: Schema.Struct({
      moveThrough: Schema.Struct({
        kind: Schema.Literal("occupiedCreatureSpace"),
        creatureSizeRelationToSelf: Schema.Literal("larger"),
      }),
      canStopInOccupiedSpace: Schema.Literal(false),
    }),
  });

export const HideActionObscurementPermissionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("hideActionObscurementPermission"),
    permission: Schema.Struct({
      allowedObscurement: Schema.Struct({
        kind: Schema.Literal("obscuredOnlyByCreature"),
        creatureSizeRelationToSelf: Schema.Literal("atLeastOneSizeLarger"),
      }),
    }),
  });

export const SleeplessProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("sleepless"),
});

export const RogueSteadyAimProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("rogueSteadyAim"),
  steadyAim: Schema.Struct({
    activationCost: Schema.Struct({ kind: Schema.Literal("bonusAction") }),
    precondition: Schema.Literal("noMovementThisTurn"),
    attackRoll: Schema.Struct({
      mode: Schema.Literal("advantage"),
      appliesTo: Schema.Literal("nextAttackRollCurrentTurn"),
    }),
    speed: Schema.Struct({
      kind: Schema.Literal("setToZero"),
      until: Schema.Literal("endOfCurrentTurn"),
    }),
  }),
});

export const PotentCantripProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("potentCantrip"),
  potentCantrip: Schema.Struct({
    triggers: Schema.NonEmptyArray(SpellOutcomeTriggerSchema),
    damage: Schema.Literal("halfSpellDamageIfAny"),
    additionalEffect: Schema.Literal("none"),
  }),
});

export const ClassCantripDamageModifierProcedureExecutionSchema = Schema.Struct(
  {
    kind: Schema.Literal("classCantripDamageModifier"),
    classCantripDamageModifier: Schema.Struct({
      className: ClassNameSchema,
      ability: AbilitySchema,
      improvement: Schema.optionalKey(
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("rangeIncrease"),
            atClassLevel: CharacterClassLevelSchema,
            minimumRangeFeet: Schema.Literal(10),
            rangeIncreaseFeet: Schema.Literal(300),
          }),
          Schema.Struct({
            kind: Schema.Literal("damageTemporaryHitPoints"),
            atClassLevel: CharacterClassLevelSchema,
            recipientRangeFeet: Schema.Literal(60),
            abilityModifierMultiplier: Schema.Literal(2),
          }),
        ]),
      ),
    }),
  },
);

export const GrapplerProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("grappler"),
  grappler: Schema.Struct({
    punchAndGrab: Schema.Struct({
      trigger: Schema.Literal("attackActionUnarmedStrikeHitOnTurn"),
      options: Schema.Tuple([
        Schema.Literal("damage"),
        Schema.Literal("grapple"),
      ]),
      usageLimit: Schema.Literal("oncePerTurn"),
    }),
    attackAdvantage: Schema.Struct({
      mode: Schema.Literal("advantage"),
      target: Schema.Literal("creatureGrappledByYou"),
    }),
    fastWrestler: Schema.Struct({
      movementCost: Schema.Literal("noExtraGrappleDragCost"),
      targetSize: Schema.Literal("yourSizeOrSmaller"),
    }),
  }),
});

export const RetaliationReactionAttackProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("retaliationReactionAttack"),
  retaliation: Schema.Struct({
    trigger: DamageTakenReactionTriggerSchema,
    response: Schema.Struct({
      kind: Schema.Literal("oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource"),
      actionCost: Schema.Literal("reaction"),
    }),
  }),
});

export const TacticalMasterReplacementProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("tacticalMasterReplacement"),
  trigger: AttackOutcomeTriggerExecutionSchema,
  replacementProperties: Schema.Tuple([
    Schema.Literal("push"),
    Schema.Literal("sap"),
    Schema.Literal("slow"),
  ]),
});

export const LightExtraAttackDamageAbilityModifierProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("lightExtraAttackDamageAbilityModifier"),
    damageAbilityModifier: Schema.Struct({
      optional: Schema.Literal(true),
      trigger: Schema.Literal("lightPropertyExtraAttackDamageRoll"),
      attackWeapon: Schema.Struct({
        kind: Schema.Literal("weaponWithLightProperty"),
      }),
      modifierSource: Schema.Literal("attackAbilityModifier"),
      appliesWhen: Schema.Literal("notAlreadyAddingAbilityModifier"),
    }),
  });

export const InitiativeProficiencyAndSwapProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("initiativeProficiencyAndSwap"),
    initiative: Schema.Struct({
      initiativeRollBonus: Schema.Struct({
        amount: Schema.Struct({ kind: Schema.Literal("proficiencyBonus") }),
      }),
      swap: Schema.Struct({
        timing: Schema.Literal("immediatelyAfterInitiativeRoll"),
        ally: Schema.Literal("willingAllySameCombat"),
        prohibitedByCondition: Schema.Literal("incapacitated"),
      }),
    }),
  });

export const D20TestNaturalOneRerollProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("d20TestNaturalOneReroll"),
  reroll: Schema.Struct({
    optional: Schema.Literal(true),
    trigger: Schema.Struct({
      kind: Schema.Literal("d20TestRollIs"),
      dieFace: Schema.Literal(1),
    }),
    reroll: Schema.Struct({
      kind: Schema.Literal("triggeringD20"),
      use: Schema.Literal("newRoll"),
    }),
  }),
});

export const PassiveSavingThrowRollModeProcedureExecutionSchema = Schema.Struct(
  {
    kind: Schema.Literal("passiveSavingThrowRollMode"),
    savingThrow: Schema.Union([
      Schema.Struct({
        mode: Schema.Literal("advantage"),
        scope: Schema.Struct({
          kind: Schema.Literal("savingThrowAbilities"),
          abilities: Schema.NonEmptyArray(AbilitySchema),
        }),
      }),
      Schema.Struct({
        mode: Schema.Literal("advantage"),
        scope: Schema.Struct({
          kind: Schema.Literal("savingThrowAbility"),
          ability: Schema.Literal("dex"),
          suppressedByCondition: Schema.Literal("incapacitated"),
        }),
      }),
      Schema.Struct({
        mode: Schema.Literal("advantage"),
        scope: Schema.Struct({
          kind: Schema.Literal("condition"),
          condition: Schema.Literals(
            PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS,
          ),
        }),
      }),
    ]),
  },
);

export const PassiveAbilityCheckRollModeProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("passiveAbilityCheckRollMode"),
    abilityCheck: Schema.Struct({
      mode: Schema.Literal("advantage"),
      scope: Schema.Struct({
        kind: Schema.Literal("endingCondition"),
        condition: Schema.Literal("grappled"),
      }),
    }),
  });

/**
 * The spells whose damage rolls a modifier joins: a spell the caster casts
 * that deals the damage type (SRD 5.2.1 classes.md: Elemental Affinity), or a
 * spell of the school the caster casts through the class's Spellcasting
 * feature (Empowered Evocation: "a Wizard spell from the Evocation school").
 */
export const SpellDamageRollAbilityModifierSpellFilterSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("dealsDamageType"),
    damageType: DamageTypeSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("classSpellSchool"),
    className: ClassNameSchema,
    school: SpellSchoolSchema,
  }),
]);
export type SpellDamageRollAbilityModifierSpellFilter = Schema.Schema.Type<
  typeof SpellDamageRollAbilityModifierSpellFilterSchema
>;

export const SpellDamageRollAbilityModifierProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("spellDamageRollAbilityModifier"),
    spellDamageRollAbilityModifier: Schema.Struct({
      ability: AbilitySchema,
      spellFilter: SpellDamageRollAbilityModifierSpellFilterSchema,
    }),
  });

/**
 * A feature that lets the caster choose creatures a spell of the school makes
 * save; each chosen creature succeeds without rolling and takes no damage
 * where a success would halve it (SRD 5.2.1 classes.md: Sculpt Spells).
 */
export const SpellSaveProtectedCreaturesProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("spellSaveProtectedCreatures"),
    spellSaveProtectedCreatures: Schema.Struct({
      spellFilter: Schema.Struct({
        kind: Schema.Literal("spellSchool"),
        school: SpellSchoolSchema,
      }),
      maxCreatures: Schema.Literal("onePlusSpellLevel"),
    }),
  });

/**
 * A feature that lets a check with one of the skills use another ability while
 * the Ongoing Feature it names is active (SRD 5.2.1 classes.md: Primal
 * Knowledge).
 */
export const AbilityCheckAbilitySubstitutionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("abilityCheckAbilitySubstitution"),
    substitution: Schema.Struct({
      ability: AbilitySchema,
      skills: Schema.NonEmptyArray(SkillSchema),
      whileOngoingFeatureRef: BattleProcedureExecutionRef,
    }),
  });

/**
 * A Reaction that has a failed saving throw rerolled with Advantage, when the
 * save's effect applies one of the conditions and the roller is the reactor
 * or within range of it (SRD 5.2.1 classes.md: Countercharm).
 */
export const FailedSavingThrowReactionRerollProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("failedSavingThrowReactionReroll"),
    failedSavingThrowReactionReroll: Schema.Struct({
      rangeFeet: PositiveIntegerNumberSchema,
      againstEffectApplyingAnyOf: Schema.NonEmptyArray(
        Schema.Literals(CONDITIONS),
      ),
    }),
  });

export const PassiveDamageResistanceProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("passiveDamageResistance"),
  resistance: Schema.Struct({
    damageType: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("draconicAncestry"),
        holeId: Schema.Literals([
          "species_dragonborn_draconic_ancestry_damage_type",
        ]),
        value: DamageTypeSchema,
      }),
      Schema.Struct({ kind: Schema.Literal("fixed"), value: DamageTypeSchema }),
      Schema.Struct({
        kind: Schema.Literal("restChoice"),
        holeId: Schema.Literals([
          FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
          DRUID_CIRCLE_LAND_HOLE_ID,
        ]),
        value: DamageTypeSchema,
      }),
    ]),
  }),
});

export const PassiveConditionImmunityProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("passiveConditionImmunity"),
  conditions: Schema.NonEmptyArray(Schema.Literals(CONDITIONS)),
});

const PassiveSpeedBonusFactsSchema = Schema.Struct({
  deltaFeet: MovementDeltaFeet,
  condition: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("notWearingArmor"),
      categories: Schema.Tuple([Schema.Literal("heavy")]),
    }),
    Schema.Struct({ kind: Schema.Literal("unarmoredUnshielded") }),
  ]),
});

export const PassiveSpeedBonusProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("passiveSpeedBonus"),
  ...PassiveSpeedBonusFactsSchema.fields,
});

const PassiveSpeedKindGrantsFactsSchema = Schema.Struct({
  speed: Schema.optionalKey(PassiveSpeedBonusFactsSchema),
  grants: Schema.NonEmptyArray(
    Schema.Struct({
      speedKind: Schema.Literals(["climb", "swim"]),
      feet: Schema.Struct({ kind: Schema.Literal("walkSpeed") }),
    }),
  ),
});

export const PassiveSpeedKindGrantsProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("passiveSpeedKindGrants"),
  ...PassiveSpeedKindGrantsFactsSchema.fields,
});

export const AcrobaticMovementProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("acrobaticMovement"),
  acrobaticMovement: Schema.Struct({
    condition: Schema.Struct({ kind: Schema.Literal("unarmoredUnshielded") }),
    timing: Schema.Literal("onYourTurn"),
    paths: Schema.Tuple([
      Schema.Struct({
        kind: Schema.Literal("verticalSurface"),
        path: Schema.Literal("alongVerticalSurface"),
        withoutFallingDuringMovement: Schema.Literal(true),
      }),
      Schema.Struct({
        kind: Schema.Literal("liquid"),
        path: Schema.Literal("acrossLiquid"),
        withoutFallingDuringMovement: Schema.Literal(true),
      }),
    ]),
  }),
});

export const D20TestDieMinimumProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("d20TestDieMinimum"),
  dieMinimum: Schema.Struct({
    appliesTo: Schema.Literal("abilityCheckUsingOwnProficiency"),
    minimumDieFace: Schema.Literal(D20_TEST_DIE_MINIMUM_FACE),
  }),
});

export const MonkFocusBattleOptionsProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("monkFocusBattleOptions"),
  effectSaveDc: Schema.Struct({
    kind: Schema.Literal("classFeatureAbilitySaveDc"),
    base: Schema.Literal(8),
    ability: Schema.Literal("wis"),
    includesProficiencyBonus: Schema.Literal(true),
  }),
  flurryOfBlows: Schema.Struct({
    focusPointCost: Schema.Literal(1),
    strikeCount: Schema.Literal(2),
    displayName: Schema.optionalKey(Schema.Never),
  }),
  patientDefense: Schema.Struct({
    freeAction: Schema.Literal("disengage"),
    focusPointCost: Schema.Literal(1),
    focusActions: Schema.Tuple([
      Schema.Literal("disengage"),
      Schema.Literal("dodge"),
    ]),
    displayName: Schema.optionalKey(Schema.Never),
  }),
  stepOfTheWind: Schema.Struct({
    freeAction: Schema.Literal("dash"),
    focusPointCost: Schema.Literal(1),
    focusActions: Schema.Tuple([
      Schema.Literal("disengage"),
      Schema.Literal("dash"),
    ]),
    jumpDistanceMultiplier: Schema.Struct({
      multiplier: Schema.Literal(2),
      expires: Schema.Literal("endOfTurn"),
    }),
    displayName: Schema.optionalKey(Schema.Never),
  }),
});

export const DruidWildShapeKnownFormProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("druidWildShapeKnownForm"),
  classLevel: ClassLevel,
  knownFormRoster: Schema.Struct({
    creatureType: Schema.Literals(CREATURE_TYPES),
    count: Schema.Finite,
    maxChallengeRating: Schema.Finite,
    flySpeed: Schema.Literals(["allowed", "forbidden"]),
  }),
});

const BonusActionDelegatedStandardActionsFactsSchema = Schema.Struct({
  activationCost: Schema.Struct({ kind: Schema.Literal("bonusAction") }),
  sleightOfHand: Schema.Struct({
    abilityCheck: Schema.Struct({
      ability: Schema.Literal("dex"),
      skill: Schema.Literal("sleight_of_hand"),
    }),
    operations: Schema.Tuple([
      Schema.Literal("pick_lock_with_thieves_tools"),
      Schema.Literal("disarm_trap_with_thieves_tools"),
      Schema.Literal("pick_pocket"),
    ]),
  }),
  objectUse: Schema.Struct({
    actions: Schema.Tuple([
      Schema.Struct({ action: Schema.Literal("utilize") }),
      Schema.Struct({
        action: Schema.Literal("magic"),
        restrictedTo: Schema.Literal("magicItemRequiresMagicAction"),
      }),
    ]),
  }),
});

export const BonusActionDelegatedStandardActionsProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("bonusActionDelegatedStandardActions"),
    ...BonusActionDelegatedStandardActionsFactsSchema.fields,
  });

export const RemarkableAthleteProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("remarkableAthlete"),
  remarkableAthlete: Schema.Struct({
    abilityCheck: Schema.Struct({
      kind: Schema.Literal("rollAdvantage"),
      ability: Schema.Literal("str"),
      skill: Schema.Literal("athletics"),
    }),
    criticalHitMovement: Schema.Struct({
      trigger: Schema.Literal("scoreCriticalHit"),
      timing: Schema.Literal("immediatelyAfterTrigger"),
      distance: Schema.Struct({ kind: Schema.Literal("halfSpeed") }),
      opportunityAttacks: Schema.Literal("doesNotProvoke"),
    }),
  }),
});

export const HuntersPreyProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("huntersPrey"),
  huntersPrey: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("woundedTargetWeaponDamage"),
      trigger: AttackOutcomeTriggerExecutionSchema,
      targetPredicate: Schema.Literal("missingAnyHitPoints"),
      usageLimit: Schema.Literal("oncePerTurn"),
      damage: Schema.Struct({
        kind: Schema.Literal("addAttackDamageDice"),
        dice: Schema.Struct({
          dice: Schema.Literal(1),
          dieSize: Schema.Literal(8),
        }),
        damageType: Schema.Literal("sameAsAttack"),
      }),
    }),
    Schema.Struct({
      kind: Schema.Literal("nearbyDifferentTargetSameWeaponAttack"),
      trigger: AttackOutcomeTriggerExecutionSchema,
      usageLimit: Schema.Literal("oncePerTurn"),
      followUpAttack: FollowUpAttackExecutionSchema,
    }),
  ]),
});

export const BrutalStrikeProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("brutalStrike"),
  brutalStrike: Schema.Struct({
    trigger: AttackOutcomeTriggerExecutionSchema,
    chosenAttackRoll: Schema.Struct({
      advantageForgone: Schema.Literal(true),
      attackMustNotHaveDisadvantage: Schema.Literal(true),
    }),
    damage: Schema.Struct({
      dice: Schema.Literal(1),
      dieSize: Schema.Literal(10),
      damageType: Schema.Literal("sameAsAttack"),
    }),
    options: Schema.Tuple([
      Schema.Struct({
        selectionId: Schema.Literal("forceful_blow"),
        effect: Schema.Struct({
          kind: Schema.Literal("forcefulBlow"),
          pushFeet: MovementFeet,
          selfMovement: Schema.Struct({
            kind: Schema.Literal("moveTowardTargetWithoutOpportunityAttacks"),
            distance: Schema.Literal("halfSpeed"),
          }),
        }),
      }),
      Schema.Struct({
        selectionId: Schema.Literal("hamstring_blow"),
        effect: Schema.Struct({
          kind: Schema.Literal("hamstringBlow"),
          deltaFeet: MovementDeltaFeet,
          stacking: Schema.Literal("mostRecentOnly"),
          expires: Schema.Literal("startOfYourNextTurn"),
        }),
      }),
    ]),
  }),
});

export const SpellInvocationResourceExecutionSchema = Schema.Union([
  Schema.Struct({ tag: Schema.Literal("none") }),
  SpellSlotInvocationResourceSchema,
  SpellAccessFreeCastExecutionResourceSchema,
]);

const MechanicalResourceSpendSchema = Schema.Struct({
  resourcePoolRef: BattleResourcePoolExecutionRef,
  resourceUnitId: Schema.optionalKey(Schema.Never),
});

const MechanicalSingleResourceSpendSchema = Schema.Struct({
  resourcePoolRef: BattleResourcePoolExecutionRef,
  amount: Schema.Literal(1),
  resourceUnitId: Schema.optionalKey(Schema.Never),
});

export const ExtraActionGrantProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("extraActionGrant"),
  restriction: ActionRestrictionSchema,
});

const selfBonusActionHealingKind = Schema.Literal("selfBonusActionHealing");

export const SelfBonusActionHealingProcedureExecutionSchema = Schema.Union([
  Schema.Struct({
    kind: selfBonusActionHealingKind,
    dice: Schema.Finite,
    dieSize: Schema.Finite,
    abilityHealing: Schema.optionalKey(Schema.Never),
    flatBase: Schema.Finite,
    flatPerLevel: Schema.Finite,
    startingAtLevel: Schema.Finite,
    className: Schema.Literals(CLASS_NAMES),
    classLevel: ClassLevel,
  }),
  Schema.Struct({
    kind: selfBonusActionHealingKind,
    dice: Schema.Literal(1),
    dieSize: Schema.Literals([
      MARTIAL_ARTS_BASE_DIE_SIZE,
      ...MARTIAL_ARTS_DIE_TIERS.map(({ dieSize }) => dieSize),
    ]),
    abilityHealing: Schema.Struct({
      ability: Schema.Literal("wis"),
      minimum: Schema.Literal(1),
    }),
    flatBase: Schema.optionalKey(Schema.Never),
    flatPerLevel: Schema.optionalKey(Schema.Never),
    startingAtLevel: Schema.optionalKey(Schema.Never),
    className: Schema.optionalKey(Schema.Never),
    classLevel: Schema.optionalKey(Schema.Never),
  }),
]);

export const BonusActionHealingMovementRiderProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("bonusActionHealingMovementRider"),
    activatesWith: Schema.Struct({
      resourcePoolRef: BattleResourcePoolExecutionRef,
    }),
    movement: Schema.Struct({
      optional: Schema.Literal(true),
      maximum: Schema.Literal("halfCurrentSpeed"),
      opportunityAttacks: Schema.Literal("doesNotProvoke"),
    }),
  });

const OngoingFeatureLifecycleProcedureExecutionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("turnBoundary"),
    initialExpiration: Schema.Literals(["startOfNextTurn", "endOfNextTurn"]),
    earlyEndConditions: Schema.Array(Schema.Literals(CONDITIONS)),
    earlyEndArmorCategories: Schema.Union([
      Schema.Tuple([]),
      Schema.Tuple([Schema.Literal("heavy")]),
    ]),
    extensionTriggers: Schema.Tuple([]),
  }),
  Schema.Struct({
    kind: Schema.Literal("roundExtended"),
    initialExpiration: Schema.Literal("endOfNextTurn"),
    maximumDurationRounds: Schema.Finite,
    earlyEndConditions: Schema.Array(Schema.Literals(CONDITIONS)),
    earlyEndArmorCategories: Schema.Union([
      Schema.Tuple([]),
      Schema.Tuple([Schema.Literal("heavy")]),
    ]),
    extensionTriggers: Schema.NonEmptyArray(
      Schema.Literals([
        "attackRollAgainstEnemy",
        "bonusAction",
        "enemySavingThrow",
      ]),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("fixedDuration"),
    maximumDurationRounds: Schema.Finite,
    earlyEndConditions: Schema.Array(Schema.Literals(CONDITIONS)),
    earlyEndArmorCategories: Schema.Union([
      Schema.Tuple([]),
      Schema.Tuple([Schema.Literal("heavy")]),
    ]),
    extensionTriggers: Schema.Tuple([]),
    endsAtWill: Schema.Boolean,
  }),
]);

const OngoingFeatureRollModifierProcedureExecutionSchema = Schema.Struct({
  mode: Schema.Literals(ATTACK_ROLL_MODES),
  affects: Schema.Literals(["selfRoll", "rollsAgainstSelf"]),
  on: Schema.Literal("attackRoll"),
  abilityFilter: Schema.optionalKey(Schema.Array(AbilitySchema)),
});

const OngoingFeatureSpellModifierProcedureExecutionSchema = Schema.Struct({
  sourceClassName: Schema.Literals(CLASS_NAMES),
  saveDcBonus: Schema.Finite,
  attackRollMode: Schema.Literals(ATTACK_ROLL_MODES),
});

const OngoingFeatureDamageModifierProcedureExecutionSchema = Schema.Struct({
  amount: Schema.Finite,
  abilityFilter: Schema.optionalKey(Schema.Array(AbilitySchema)),
  weaponUsageFilter: Schema.optionalKey(WeaponUsageSchema),
});

const OngoingFeatureAbilityRollModesProcedureExecutionSchema = Schema.Array(
  Schema.Struct({
    mode: Schema.Literals(ATTACK_ROLL_MODES),
    ability: AbilitySchema,
  }),
);

export const OngoingFeatureProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("ongoingFeature"),
  activationTrigger: Schema.Literals(["bonusAction", "firstAttackRoll"]),
  spendsUse: Schema.Boolean,
  lifecycle: OngoingFeatureLifecycleProcedureExecutionSchema,
  concentrationEffect: Schema.optionalKey(Schema.Literal("breakAndPrevent")),
  actionRestrictions: Schema.Array(Schema.Literal("spellcasting")),
  rollModifiers: Schema.Array(
    OngoingFeatureRollModifierProcedureExecutionSchema,
  ),
  spellModifiers: Schema.Array(
    OngoingFeatureSpellModifierProcedureExecutionSchema,
  ),
  damageModifiers: Schema.Array(
    OngoingFeatureDamageModifierProcedureExecutionSchema,
  ),
  resistances: Schema.Array(DamageTypeSchema),
  speedGrants: Schema.Array(
    Schema.Struct({
      speedKind: Schema.Literals(ONGOING_FEATURE_SPEED_GRANT_KINDS),
      speed: Schema.Literal("equalToSpeed"),
    }),
  ),
  senseGrants: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        sense: Schema.Literal("tremorsense"),
        rangeFeet: Schema.Finite,
        requiresContactWith: Schema.optionalKey(Schema.Literal("stone")),
      }),
    ),
  ),
  sizeSetting: Schema.optionalKey(Schema.Struct({ size: SizeSchema })),
  abilityCheckRollModes: OngoingFeatureAbilityRollModesProcedureExecutionSchema,
  savingThrowRollModes: OngoingFeatureAbilityRollModesProcedureExecutionSchema,
  speedBonuses: Schema.Array(Schema.Struct({ deltaFeet: MovementDeltaFeet })),
  wildShapeRetention: Schema.Literals(ONGOING_FEATURE_WILD_SHAPE_RETENTIONS),
});

export const AttackDamageRiderProcedureExecutionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("attackDamageRider"),
    optional: Schema.Literal(true),
    usageLimit: Schema.Literal("oncePerTurn"),
    trigger: AttackOutcomeTriggerExecutionSchema,
    eligibility: Schema.Literals(ATTACK_DAMAGE_RIDER_ROLL_ELIGIBILITIES),
    classLevel: ClassLevel,
    dice: Schema.Struct({
      kind: Schema.Literal("classLevelTable"),
      dieSize: Schema.Finite,
      diceByLevel: Schema.Array(
        Schema.Struct({ atLevel: Schema.Finite, count: Schema.Finite }),
      ),
    }),
    damageType: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("sameAsAttack") }),
      Schema.Struct({
        kind: Schema.Literal("chosenAtHit"),
        options: Schema.TupleWithRest(
          Schema.Tuple([DamageTypeSchema, DamageTypeSchema]),
          [DamageTypeSchema],
        ),
      }),
    ]),
  }),
  Schema.Struct({
    kind: Schema.Literal("attackDamageRider"),
    optional: Schema.Literal(false),
    usageLimit: Schema.Literal("oncePerTurn"),
    trigger: AttackOutcomeTriggerExecutionSchema,
    prerequisite: Schema.Literal("rageActiveAndRecklessAttackUsedThisTurn"),
    hitLimit: Schema.Literal("firstTargetHitThisTurn"),
    classLevel: ClassLevel,
    dice: Schema.Struct({
      kind: Schema.Literal("rageDamageBonus"),
      dieSize: Schema.Literal(6),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("attackDamageRider"),
    optional: Schema.Literal(false),
    usageLimit: Schema.Literal("none"),
    trigger: AttackOutcomeTriggerExecutionSchema,
    hitLimit: Schema.Literal("everyHit"),
    classLevel: ClassLevel,
    dice: Schema.Struct({
      kind: Schema.Literal("classLevelTable"),
      dieSize: Schema.Finite,
      diceByLevel: Schema.Array(
        Schema.Struct({ atLevel: Schema.Finite, count: Schema.Finite }),
      ),
    }),
    damageType: Schema.Struct({
      kind: Schema.Literal("fixed"),
      damageType: DamageTypeSchema,
    }),
  }),
]);

export const SaveDamageReplacementProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("saveDamageReplacement"),
  ability: Schema.Literal("dex"),
  requiredSuccessDamage: Schema.Literal("half"),
  onSuccess: Schema.Literal("none"),
  onFail: Schema.Literal("half"),
  suppressedByCondition: Schema.Literal("incapacitated"),
});

const ResourceDieReductionProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("resourceDie"),
  dice: Schema.Literal(1),
  dieSize: Schema.Literals([6, 8, 10, 12]),
  flatModifier: Schema.Literal(0),
  spends: MechanicalSingleResourceSpendSchema,
});

const AttackDamageReductionZeroDamageRedirectProcedureExecutionSchema =
  Schema.Struct({
    spends: MechanicalSingleResourceSpendSchema,
    save: Schema.Struct({
      ability: Schema.Literal("dex"),
      dc: Schema.Struct({
        kind: Schema.Literal("abilityPlusProficiency"),
        base: Schema.Literal(8),
        ability: Schema.Literal("wis"),
      }),
    }),
    damage: Schema.Struct({
      dice: Schema.Struct({
        dice: Schema.Literal(2),
        dieSize: DamageDieSizeSchema,
      }),
      ability: Schema.Literal("dex"),
      damageType: Schema.Literal("sameTypeDealtByAttack"),
    }),
    targetGate: Schema.Struct({
      melee: Schema.Literal("visibleWithin5Feet"),
      ranged: Schema.Literal("visibleWithin60FeetWithoutTotalCover"),
    }),
  });

const AttackDamageReductionProcedureExecutionFields = {
  kind: Schema.Literal("attackDamageReduction"),
  requiresVisibleAttacker: Schema.optionalKey(Schema.Literal(true)),
  damageFilter: Schema.optionalKey(Schema.Never),
} as const;

const AttackDamageReductionRollProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("dicePlusAbilityModifierPlusClassLevel"),
  dieSize: Schema.Literal(10),
  ability: Schema.Literal("dex"),
});

const ListedAttackDamageReductionFields = {
  ...AttackDamageReductionProcedureExecutionFields,
  reduction: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("halfDamage") }),
    AttackDamageReductionRollProcedureExecutionSchema,
  ]),
  damageIncludes: Schema.optionalKey(Schema.Array(DamageTypeSchema)),
  acceptsAnyDamageType: Schema.optionalKey(Schema.Never),
} as const;

const ReactionRollOrDamageReductionModifierProcedureExecutionSchema =
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("attackRollReduction"),
      rangeFeet: MovementFeet,
      requiresVisibleCreature: Schema.Literal(true),
      reduction: ResourceDieReductionProcedureExecutionSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("abilityCheckReduction"),
      rangeFeet: MovementFeet,
      requiresVisibleCreature: Schema.Literal(true),
      reduction: ResourceDieReductionProcedureExecutionSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("attackDamageRollReduction"),
      rangeFeet: MovementFeet,
      requiresVisibleCreature: Schema.Literal(true),
      reduction: ResourceDieReductionProcedureExecutionSchema,
    }),
    Schema.Struct({
      ...ListedAttackDamageReductionFields,
      zeroDamageRedirect: Schema.optionalKey(Schema.Never),
    }),
    Schema.Struct({
      ...ListedAttackDamageReductionFields,
      zeroDamageRedirect:
        AttackDamageReductionZeroDamageRedirectProcedureExecutionSchema,
    }),
    Schema.Struct({
      ...AttackDamageReductionProcedureExecutionFields,
      reduction: AttackDamageReductionRollProcedureExecutionSchema,
      damageIncludes: Schema.NonEmptyArray(DamageTypeSchema),
      acceptsAnyDamageType: Schema.Literal(true),
      zeroDamageRedirect:
        AttackDamageReductionZeroDamageRedirectProcedureExecutionSchema,
    }),
    Schema.Struct({
      kind: Schema.Literal("fallDamageReduction"),
      reduction: Schema.Struct({
        kind: Schema.Literal("classLevelMultiplier"),
        multiplier: Schema.Literal(5),
      }),
    }),
  ]);

export const ReactionRollOrDamageReductionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("reactionRollOrDamageReduction"),
    classLevel: ClassLevel,
    modifiers: Schema.Array(
      ReactionRollOrDamageReductionModifierProcedureExecutionSchema,
    ),
  });

export const PassiveArmorClassBonusProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("passiveArmorClassBonus"),
  armorClass: Schema.Struct({
    bonus: Schema.Literal(1),
    condition: Schema.Struct({
      kind: Schema.Literal("wearingArmor"),
      categories: Schema.Tuple([
        Schema.Literal("light"),
        Schema.Literal("medium"),
        Schema.Literal("heavy"),
      ]),
    }),
  }),
});

export const UnitFeaturePassiveSpeedBonusProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("passiveSpeedBonus"),
    speed: PassiveSpeedBonusFactsSchema,
  });

export const UnitFeaturePassiveSpeedKindGrantsProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("passiveSpeedKindGrants"),
    speedKindGrants: PassiveSpeedKindGrantsFactsSchema,
  });

export const WeaponDamageDiceRollChoiceProcedureExecutionSchema = Schema.Struct(
  {
    kind: Schema.Literal("weaponDamageDiceRollChoice"),
    damageDiceChoice: Schema.Struct({
      optional: Schema.Literal(true),
      usageLimit: Schema.Literal("oncePerTurn"),
      diceScope: Schema.Literal("weaponDamageDice"),
      choose: Schema.Literal("eitherRoll"),
    }),
  },
);

export const AttackDamageDieFloorProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("attackDamageDieFloor"),
  damageDieFloor: Schema.Struct({
    optional: Schema.Literal(true),
    trigger: Schema.Literal("attackDamageRoll"),
    attackWeapon: Schema.Struct({
      kind: Schema.Literal("meleeWeaponHeldWithTwoHands"),
      propertyGate: Schema.Literal("twoHandedOrVersatile"),
    }),
    dieScope: Schema.Literal("attackDamageDice"),
    minimumResult: Schema.Literal(3),
  }),
});

export const MartialArtsAttackProjectionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("martialArtsAttackProjection"),
    classLevel: ClassLevel,
    martialArts: Schema.Struct({
      condition: Schema.Struct({
        kind: Schema.Literal("unarmoredUnshieldedOnlyMonkWeapons"),
      }),
      bonusActionAttack: Schema.Struct({
        kind: Schema.Literal("unarmedStrike"),
      }),
      damageReplacement: Schema.Struct({
        scope: Schema.Literal("unarmedOrMonkWeapon"),
        dice: Schema.Literal(1),
        dieSize: Schema.Literals([6, 8, 10, 12]),
      }),
      abilitySubstitution: Schema.Struct({
        use: Schema.Literal("dex"),
        replaces: Schema.Literal("str"),
        on: Schema.Tuple([
          Schema.Literal("attackRoll"),
          Schema.Literal("damageRoll"),
          Schema.Literal("unarmedStrikeSaveDc"),
        ]),
      }),
    }),
  });

export const BardicInspirationGrantProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("bardicInspirationGrant"),
  rangeFeet: MovementFeet,
  dieSize: DamageDieSizeSchema,
  durationTicks: ElapsedTimeTicksSchema,
  spends: MechanicalSingleResourceSpendSchema,
});

export const TouchHealingPoolProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("touchHealingPool"),
  rangeFeet: MovementFeet,
  conditionRemovals: Schema.Array(
    Schema.Struct({
      condition: Schema.Literals(CONDITIONS),
      points: ResourceCount,
    }),
  ),
});

/** Cloud's Jaunt, a Bonus Action teleport (SRD 5.2.1 character-origins.md, Goliath). */
export const GiantAncestryTeleportProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("giantAncestryTeleport"),
  name: Schema.String,
  maxDistanceFeet: MovementFeet,
});

/** A Giant Ancestry benefit after a hit (SRD 5.2.1 character-origins.md, Goliath). */
export const GiantAncestryAfterHitProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("giantAncestryAfterHit"),
  name: Schema.String,
  afterHit: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("extraDamage"),
      damage: Schema.Struct({
        dice: Schema.Literal(1),
        dieSize: Schema.Literals([6, 10]),
        damageType: Schema.Literals(["cold", "fire"]),
      }),
      speedReductionFeet: Schema.Literals([0, 10]),
    }),
    Schema.Struct({
      kind: Schema.Literal("prone"),
      targetSizeAtMost: Schema.Literal("large"),
    }),
  ]),
});

/** Stone's Endurance, a Reaction to damage taken (SRD 5.2.1 character-origins.md, Goliath). */
export const GiantAncestryDamageTakenProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("giantAncestryDamageTaken"),
  name: Schema.String,
  reduction: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(12),
    abilityModifier: Schema.Literal("con"),
  }),
});

/** Storm's Thunder, a Reaction to damage from a creature (SRD 5.2.1 character-origins.md, Goliath). */
export const GiantAncestryRetaliatoryDamageProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("giantAncestryRetaliatoryDamage"),
    name: Schema.String,
    trigger: DamageTakenReactionTriggerSchema,
    damage: Schema.Struct({
      dice: Schema.Literal(1),
      dieSize: Schema.Literal(8),
      damageType: Schema.Literal("thunder"),
    }),
  });

export const ZeroHitPointReplacementProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("zeroHitPointReplacement"),
  optional: Schema.Literal(true),
  trigger: Schema.Literal("reducedToZeroHitPointsNotKilledOutright"),
  replacementHp: Schema.Literal(1),
  resetCadence: Schema.Literal("longRest"),
});

export const UnitFeatureBonusActionDelegatedStandardActionsProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("bonusActionDelegatedStandardActions"),
    actionEconomy: BonusActionDelegatedStandardActionsProcedureExecutionSchema,
  });

export const D20TestFeatureDieProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("d20TestFeatureDie"),
  d20Test: Schema.Struct({
    offeredOn: Schema.Literals(D20_TEST_ADDED_DIE_OFFER_WINDOWS),
    tests: Schema.NonEmptyArray(Schema.Literals(D20_TEST_FEATURE_DIE_TESTS)),
    bonus: Schema.Struct({
      dice: Schema.Literal(1),
      dieSize: Schema.Literal(10),
    }),
    spends: MechanicalResourceSpendSchema,
    refundSpendOnStillFailed: Schema.Boolean,
  }),
});

export const FailedSavingThrowRerollProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("failedSavingThrowReroll"),
  savingThrow: Schema.Struct({
    trigger: Schema.Literal("failedSavingThrow"),
    reroll: Schema.Struct({
      use: Schema.Literal("newRoll"),
      bonus: Schema.Struct({
        kind: Schema.Literal("classLevel"),
        className: Schema.Literal("fighter"),
        level: ClassLevel,
      }),
    }),
    spends: MechanicalSingleResourceSpendSchema,
  }),
});

export const MagicActionHealingPoolProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("magicActionHealingPool"),
  className: Schema.Literals(CLASS_NAMES),
  healingPool: Schema.Struct({
    activationCost: Schema.Struct({
      kind: Schema.Literal("standardAction"),
      action: Schema.Literal("magic"),
    }),
    spends: MechanicalSingleResourceSpendSchema,
    rangeFeet: MovementFeet,
    targetSelection: Schema.Struct({
      mode: Schema.Literal("anyNumber"),
      targetKinds: Schema.Tuple([Schema.Literal("creature")]),
      stateFilter: Schema.Tuple([Schema.Literal("bloodied")]),
      includesSelf: Schema.Literal(true),
    }),
    pool: Schema.Struct({
      kind: Schema.Literal("classLevelMultiplier"),
      multiplier: Schema.Literal(5),
    }),
    perTargetCap: Schema.Literal("halfHitPointMaximum"),
  }),
});

const FixedD6AmountProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("fixed"),
  expr: Schema.Struct({
    dice: Schema.Literals([2, 3, 4]),
    dieSize: Schema.Literal(6),
  }),
});

const ClassSpellcastingSpellSaveDcSchema = Schema.Struct({
  kind: Schema.Literal("classSpellcastingSpellSaveDc"),
  className: ClassNameSchema,
});

export const MagicActionAreaSaveDamageHealingProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("magicActionAreaSaveDamageHealing"),
    damageHealing: Schema.Struct({
      activationCost: Schema.Struct({
        kind: Schema.Literal("standardAction"),
        action: Schema.Literal("magic"),
      }),
      spends: MechanicalSingleResourceSpendSchema,
      area: Schema.Struct({
        origin: Schema.Struct({
          kind: Schema.Literal("pointWithinRange"),
          rangeFeet: MovementFeet,
        }),
        shape: Schema.Struct({
          kind: Schema.Literal("sphere"),
          radiusFeet: MovementFeet,
        }),
      }),
      save: Schema.Struct({
        ability: Schema.Literal("con"),
        dc: ClassSpellcastingSpellSaveDcSchema,
      }),
      damage: Schema.Struct({
        targetSelection: Schema.Literal("creaturesOfYourChoiceInArea"),
        amount: FixedD6AmountProcedureExecutionSchema,
        damageType: Schema.Literal("necrotic"),
        onSuccess: Schema.Literal("halfDamage"),
      }),
      healing: Schema.Struct({
        targetSelection: Schema.Literal("oneCreatureOfYourChoiceInArea"),
        amount: FixedD6AmountProcedureExecutionSchema,
      }),
    }),
  });

export const MagicActionSaveGatedConditionProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("magicActionSaveGatedCondition"),
    condition: Schema.Struct({
      activationCost: Schema.Struct({
        kind: Schema.Literal("standardAction"),
        action: Schema.Literal("magic"),
      }),
      spends: MechanicalSingleResourceSpendSchema,
      targetSelection: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("visibleCreaturesWithinRange"),
          rangeFeet: MovementFeet,
          count: Schema.Struct({
            kind: Schema.Literal("abilityModifier"),
            ability: Schema.Literal("cha"),
            minimum: Schema.Literal(1),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("chosenCreaturesOfTypeWithinRange"),
          rangeFeet: MovementFeet,
          creatureTypes: Schema.NonEmptyArray(Schema.Literals(CREATURE_TYPES)),
        }),
      ]),
      save: Schema.Struct({
        ability: Schema.Literal("wis"),
        dc: ClassSpellcastingSpellSaveDcSchema,
      }),
      onFail: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("frightenedOneOfMoveActionOrBonusAction"),
          durationTicks: ElapsedTimeTicksSchema,
          conditions: Schema.Tuple([Schema.Literal("frightened")]),
        }),
        Schema.Struct({
          kind: Schema.Literal("frightenedIncapacitatedMovingAway"),
          durationTicks: ElapsedTimeTicksSchema,
          conditions: Schema.Tuple([
            Schema.Literal("frightened"),
            Schema.Literal("incapacitated"),
          ]),
        }),
      ]),
    }),
  });

export const MagicActionRestoreOrSaveDamageProcedureExecutionSchema =
  Schema.Struct({
    kind: Schema.Literal("magicActionRestoreOrSaveDamage"),
    restoreOrDamage: Schema.Struct({
      activationCost: Schema.Struct({
        kind: Schema.Literal("standardAction"),
        action: Schema.Literal("magic"),
      }),
      spends: MechanicalSingleResourceSpendSchema,
      target: Schema.Struct({
        kind: Schema.Literal("anotherVisibleCreatureWithinRange"),
        rangeFeet: MovementFeet,
      }),
      amount: Schema.Struct({
        dice: Schema.Literals([1, 2, 3, 4]),
        dieSize: Schema.Literal(8),
        abilityModifier: Schema.Literal("wis"),
      }),
      save: Schema.Struct({
        ability: Schema.Literal("con"),
        dc: ClassSpellcastingSpellSaveDcSchema,
      }),
      damageTypes: Schema.Tuple([
        Schema.Literal("necrotic"),
        Schema.Literal("radiant"),
      ]),
      onSuccess: Schema.Literal("halfDamage"),
    }),
  });

export const OpenHandTechniqueProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("openHandTechnique"),
  technique: Schema.Struct({
    trigger: AttackOutcomeTriggerExecutionSchema,
    optional: Schema.Literal(true),
    effectSaveDc: Schema.Struct({
      kind: Schema.Literal("classFeatureAbilitySaveDc"),
      base: Schema.Literal(8),
      ability: Schema.Literal("wis"),
    }),
    effects: Schema.Struct({
      denyOpportunityAttacks: Schema.Struct({
        kind: Schema.Literal("denyOpportunityAttacks"),
        expires: Schema.Literal("startOfTargetNextTurn"),
      }),
      pushAwayOnFailedSave: Schema.Struct({
        kind: Schema.Literal("pushAwayOnFailedSave"),
        save: Schema.Struct({ ability: Schema.Literal("str") }),
        distanceFeet: MovementFeet,
      }),
      applyConditionOnFailedSave: Schema.Struct({
        kind: Schema.Literal("applyConditionOnFailedSave"),
        save: Schema.Struct({ ability: Schema.Literal("dex") }),
        condition: Schema.Literal("prone"),
      }),
    }),
  }),
});

export const StunningStrikeProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("stunningStrike"),
  stunningStrike: Schema.Struct({
    trigger: AttackOutcomeTriggerExecutionSchema,
    usageLimit: Schema.Literal("oncePerTurn"),
    optional: Schema.Literal(true),
    spends: MechanicalSingleResourceSpendSchema,
    savingThrow: Schema.Struct({ ability: Schema.Literal("con") }),
    onFail: Schema.Struct({
      kind: Schema.Literal("applyCondition"),
      condition: Schema.Literal("stunned"),
      expires: Schema.Literal("startOfSourceNextTurn"),
    }),
    onSuccess: Schema.Struct({
      speed: Schema.Struct({
        kind: Schema.Literal("halve"),
        expires: Schema.Literal("startOfSourceNextTurn"),
      }),
      attackRoll: Schema.Struct({
        mode: Schema.Literal("advantage"),
        appliesTo: Schema.Literals([
          "nextAttackRollAgainstTargetBeforeExpiration",
        ]),
      }),
    }),
  }),
});

const CunningStrikeCostSchema = Schema.Struct({
  kind: Schema.Literal("sneakAttackDamageDice"),
  dice: Schema.Literal(1),
  dieSize: Schema.Literal(6),
});

const CunningStrikeEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("equipmentGatedConditionSave"),
    requires: Schema.Struct({
      kind: Schema.Literal("equipmentOnPerson"),
      equipment: Schema.Struct({
        kind: Schema.Literal("tool"),
        toolId: Schema.Literal("poisoners_kit"),
      }),
    }),
    save: Schema.Struct({ ability: Schema.Literal("con") }),
    onFail: Schema.Struct({
      kind: Schema.Literal("applyCondition"),
      condition: Schema.Literal("poisoned"),
      durationTicks: ElapsedTimeTicksSchema,
      repeatSave: Schema.Struct({
        cadence: Schema.Literal("endOfTargetTurn"),
        onSuccess: Schema.Literal("endCondition"),
      }),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("sizeGatedConditionSave"),
    target: Schema.Struct({ maxSize: Schema.Literal("large") }),
    save: Schema.Struct({ ability: Schema.Literal("dex") }),
    onFail: Schema.Struct({
      kind: Schema.Literal("applyCondition"),
      condition: Schema.Literal("prone"),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("postDamageMovement"),
    movement: Schema.Struct({
      timing: Schema.Literal("immediatelyAfterAttack"),
      distance: Schema.Struct({ kind: Schema.Literal("halfSpeed") }),
      opportunityAttacks: Schema.Literal("doesNotProvoke"),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("hideInvisibleEndSuppression"),
    prerequisite: Schema.Struct({
      kind: Schema.Literal("hideActionInvisibleCondition"),
    }),
    conditionSource: Schema.Literal("hideAction"),
    ifTurnEndsBehindCover: Schema.Tuple([
      Schema.Literals(["threeQuarters", "total"]),
      Schema.Literals(["threeQuarters", "total"]),
    ]),
  }),
]);

const CunningStrikeOptionSchema = Schema.Struct({
  selectionId: Schema.Literals(BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS),
  cost: CunningStrikeCostSchema,
  effect: CunningStrikeEffectSchema,
});

export const CunningStrikeProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("cunningStrike"),
  cunningStrike: Schema.Struct({
    trigger: Schema.Struct({
      kind: Schema.Literal("dealSneakAttackDamage"),
      damageRiderProcedureRef: BattleProcedureExecutionRef,
      sourceUnitId: Schema.optionalKey(Schema.Never),
    }),
    choice: Schema.Struct({
      kind: Schema.Literal("chooseOne"),
      maxOptions: Schema.Literal(1),
    }),
    effectSaveDc: Schema.Struct({
      kind: Schema.Literal("classFeatureAbilitySaveDc"),
      base: Schema.Literal(8),
      ability: Schema.Literal("dex"),
    }),
    options: Schema.Array(CunningStrikeOptionSchema),
  }),
});

export const CunningStrikeOptionGrantProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("cunningStrikeOptionGrant"),
  optionGrant: Schema.Struct({
    sourceProcedureRef: BattleProcedureExecutionRef,
    sourceUnitId: Schema.optionalKey(Schema.Never),
    option: CunningStrikeOptionSchema,
  }),
});

export const PaladinSacredWeaponProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("paladinSacredWeapon"),
  sacredWeapon: Schema.Struct({
    activationCost: Schema.Struct({
      kind: Schema.Literal("standardAction"),
      action: Schema.Literal("attack"),
    }),
    spends: MechanicalSingleResourceSpendSchema,
    target: Schema.Literal("heldMeleeWeapon"),
    duration: Schema.Struct({
      amount: Schema.Literal(10),
      unit: Schema.Literal("minute"),
      endsOn: Schema.Tuple([
        Schema.Literal("useFeatureAgain"),
        Schema.Literal("dismissNoAction"),
        Schema.Literal("notCarryingWeapon"),
      ]),
    }),
    attackRollBonus: Schema.Struct({
      kind: Schema.Literal("abilityModifier"),
      ability: Schema.Literal("cha"),
      minimum: Schema.Literal(1),
      appliesTo: Schema.Literal("imbuedWeaponAttackRolls"),
    }),
    hitDamageTypeChoice: Schema.Tuple([
      Schema.Literal("normal"),
      Schema.Literal("radiant"),
    ]),
    light: Schema.Struct({
      brightRadiusFeet: MovementFeet,
      dimAdditionalFeet: MovementFeet,
    }),
  }),
});

export const PaladinDivineSenseProcedureExecutionSchema = Schema.Struct({
  kind: Schema.Literal("paladinDivineSense"),
  divineSense: Schema.Struct({
    activationCost: Schema.Struct({ kind: Schema.Literal("bonusAction") }),
    spends: MechanicalSingleResourceSpendSchema,
    duration: Schema.Struct({
      amount: Schema.Literal(10),
      unit: Schema.Literal("minute"),
      endsOn: Schema.Tuple([Schema.Literal("incapacitated")]),
    }),
    creatureTypes: Schema.Tuple([
      Schema.Literal("celestial"),
      Schema.Literal("fiend"),
      Schema.Literal("undead"),
    ]),
    radiusFeet: MovementFeet,
  }),
});

export const UnitSupportProcedureExecutionSchema = Schema.Union([
  LiteralUnitSupportProcedureExecutionSchema,
  Schema.Struct({
    kind: Schema.Literal("spellConcentrationDamageProtection"),
    spellProcedureRefs: Schema.NonEmptyArray(BattleProcedureExecutionRef),
  }),
  Schema.Struct({
    kind: Schema.Literal("markedDamageSecondaryTarget"),
    markSpellProcedureRefs: Schema.NonEmptyArray(BattleProcedureExecutionRef),
    secondaryRangeFeet: Schema.Literal(30),
  }),
  Schema.Struct({
    kind: Schema.Literal("passiveInitiativeRollMode"),
    initiative: Schema.Struct({
      kind: Schema.Literal("rollAdvantage"),
      roll: Schema.Literal("initiative"),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("ongoingFeatureAugment"),
    ongoingFeatureRef: BattleProcedureExecutionRef,
    additions: Schema.NonEmptyArray(OngoingFeatureAugmentAdditionSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("emanationAura"),
    aura: EmanationAuraSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("emanationAuraRadius"),
    auraRef: BattleProcedureExecutionRef,
    radiusFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("emanationAuraMemberGrant"),
    auraRef: BattleProcedureExecutionRef,
    grant: EmanationAuraMemberGrantSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("featureFailedSaveDamageRoll"),
    featureRef: BattleProcedureExecutionRef,
    roll: FeatureFailedSaveDamageRollSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("ongoingFeatureActivationMovementRider"),
    activatesWith: Schema.Struct({
      resourcePoolRef: BattleResourcePoolExecutionRef,
    }),
    movement: Schema.Struct({
      optional: Schema.Literal(true),
      maximum: Schema.Literal("halfCurrentSpeed"),
      opportunityAttacks: Schema.Literal("ordinary"),
    }),
  }),
  BonusActionHealingMovementRiderProcedureExecutionSchema,
  AlternateActionCostProcedureExecutionSchema,
  PassiveRangedAttackRollBonusProcedureExecutionSchema,
  AttackRollMissToHitReplacementProcedureExecutionSchema,
  AttackActionAttackCountScalingProcedureExecutionSchema,
  AttackActionAreaSaveDamageReplacementProcedureExecutionSchema,
  GiantAncestryAfterHitProcedureExecutionSchema,
  GiantAncestryDamageTakenProcedureExecutionSchema,
  GiantAncestryRetaliatoryDamageProcedureExecutionSchema,
  BonusActionDashTemporaryHitPointsProcedureExecutionSchema,
  SpellSlotHealingModifierProcedureExecutionSchema,
  SpellSlotHealingCasterRecoveryProcedureExecutionSchema,
  EnemyZeroHitPointTemporaryHitPointsProcedureExecutionSchema,
  CreatureSpaceMovementPermissionProcedureExecutionSchema,
  HideActionObscurementPermissionProcedureExecutionSchema,
  SleeplessProcedureExecutionSchema,
  RogueSteadyAimProcedureExecutionSchema,
  PotentCantripProcedureExecutionSchema,
  ClassCantripDamageModifierProcedureExecutionSchema,
  GrapplerProcedureExecutionSchema,
  RetaliationReactionAttackProcedureExecutionSchema,
  TacticalMasterReplacementProcedureExecutionSchema,
  LightExtraAttackDamageAbilityModifierProcedureExecutionSchema,
  InitiativeProficiencyAndSwapProcedureExecutionSchema,
  D20TestNaturalOneRerollProcedureExecutionSchema,
  PassiveSavingThrowRollModeProcedureExecutionSchema,
  PassiveAbilityCheckRollModeProcedureExecutionSchema,
  PassiveDamageResistanceProcedureExecutionSchema,
  PassiveConditionImmunityProcedureExecutionSchema,
  SpellDamageRollAbilityModifierProcedureExecutionSchema,
  SpellSaveProtectedCreaturesProcedureExecutionSchema,
  AbilityCheckAbilitySubstitutionProcedureExecutionSchema,
  FailedSavingThrowReactionRerollProcedureExecutionSchema,
  PassiveSpeedBonusProcedureExecutionSchema,
  PassiveSpeedKindGrantsProcedureExecutionSchema,
  AcrobaticMovementProcedureExecutionSchema,
  D20TestDieMinimumProcedureExecutionSchema,
  MonkFocusBattleOptionsProcedureExecutionSchema,
  DruidWildShapeKnownFormProcedureExecutionSchema,
  BonusActionDelegatedStandardActionsProcedureExecutionSchema,
  RemarkableAthleteProcedureExecutionSchema,
  HuntersPreyProcedureExecutionSchema,
  Schema.Struct({
    kind: Schema.Literal("attackRollDefense"),
    selection: AttackRollDefenseSelectionSchema,
  }),
  BrutalStrikeProcedureExecutionSchema,
  D20TestFeatureDieProcedureExecutionSchema,
  FailedSavingThrowRerollProcedureExecutionSchema,
  MagicActionHealingPoolProcedureExecutionSchema,
  MagicActionAreaSaveDamageHealingProcedureExecutionSchema,
  MagicActionSaveGatedConditionProcedureExecutionSchema,
  MagicActionRestoreOrSaveDamageProcedureExecutionSchema,
  OpenHandTechniqueProcedureExecutionSchema,
  StunningStrikeProcedureExecutionSchema,
  CunningStrikeProcedureExecutionSchema,
  CunningStrikeOptionGrantProcedureExecutionSchema,
  PaladinSacredWeaponProcedureExecutionSchema,
  PaladinDivineSenseProcedureExecutionSchema,
  WeaponMasteryProcedureExecutionSchema,
  WeaponDamageDiceRollChoiceSupportProcedureExecutionSchema,
]);

export const UnitFeatureProcedureExecutionSchema = Schema.Union([
  ExtraActionGrantProcedureExecutionSchema,
  SelfBonusActionHealingProcedureExecutionSchema,
  OngoingFeatureProcedureExecutionSchema,
  AttackDamageRiderProcedureExecutionSchema,
  SaveDamageReplacementProcedureExecutionSchema,
  ReactionRollOrDamageReductionProcedureExecutionSchema,
  PassiveArmorClassBonusProcedureExecutionSchema,
  PassiveRangedAttackRollBonusProcedureExecutionSchema,
  InitiativeProficiencyAndSwapProcedureExecutionSchema,
  AttackRollMissToHitReplacementProcedureExecutionSchema,
  AttackActionAreaSaveDamageReplacementProcedureExecutionSchema,
  D20TestNaturalOneRerollProcedureExecutionSchema,
  PassiveSavingThrowRollModeProcedureExecutionSchema,
  PassiveAbilityCheckRollModeProcedureExecutionSchema,
  UnitFeaturePassiveSpeedBonusProcedureExecutionSchema,
  UnitFeaturePassiveSpeedKindGrantsProcedureExecutionSchema,
  AcrobaticMovementProcedureExecutionSchema,
  D20TestDieMinimumProcedureExecutionSchema,
  MonkFocusBattleOptionsProcedureExecutionSchema,
  CreatureSpaceMovementPermissionProcedureExecutionSchema,
  HideActionObscurementPermissionProcedureExecutionSchema,
  WeaponDamageDiceRollChoiceProcedureExecutionSchema,
  AttackDamageDieFloorProcedureExecutionSchema,
  LightExtraAttackDamageAbilityModifierProcedureExecutionSchema,
  MartialArtsAttackProjectionProcedureExecutionSchema,
  BardicInspirationGrantProcedureExecutionSchema,
  TouchHealingPoolProcedureExecutionSchema,
  GiantAncestryTeleportProcedureExecutionSchema,
  DruidWildShapeKnownFormProcedureExecutionSchema,
  AttackActionAttackCountScalingProcedureExecutionSchema,
  ZeroHitPointReplacementProcedureExecutionSchema,
  BonusActionDashTemporaryHitPointsProcedureExecutionSchema,
  D20TestFeatureDieProcedureExecutionSchema,
  FailedSavingThrowRerollProcedureExecutionSchema,
  SpellSlotHealingModifierProcedureExecutionSchema,
  SpellSlotHealingCasterRecoveryProcedureExecutionSchema,
  MagicActionHealingPoolProcedureExecutionSchema,
  MagicActionAreaSaveDamageHealingProcedureExecutionSchema,
  MagicActionSaveGatedConditionProcedureExecutionSchema,
  MagicActionRestoreOrSaveDamageProcedureExecutionSchema,
  EnemyZeroHitPointTemporaryHitPointsProcedureExecutionSchema,
  UnitFeatureBonusActionDelegatedStandardActionsProcedureExecutionSchema,
  RemarkableAthleteProcedureExecutionSchema,
  OpenHandTechniqueProcedureExecutionSchema,
  StunningStrikeProcedureExecutionSchema,
  PaladinSacredWeaponProcedureExecutionSchema,
  PaladinDivineSenseProcedureExecutionSchema,
  RogueSteadyAimProcedureExecutionSchema,
  PotentCantripProcedureExecutionSchema,
  ClassCantripDamageModifierProcedureExecutionSchema,
  GrapplerProcedureExecutionSchema,
  RetaliationReactionAttackProcedureExecutionSchema,
]);
