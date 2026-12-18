import { Schema } from "effect";
/**
 * What an augment adds to an Ongoing Feature while it is active, or when it
 * starts: condition immunity, conditions that end on activation, and how
 * many Metamagic options can apply to each spell.
 */
export declare const OngoingFeatureAugmentAdditionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"conditionImmunityWhileActive">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"conditionsEndOnActivation">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"metamagicOptionsPerSpellWhileActive">;
      readonly count: Schema.Number;
    }>,
  ]
>;
export type OngoingFeatureAugmentAddition =
  typeof OngoingFeatureAugmentAdditionSchema.Type;
/**
 * What each creature that benefits from an active Emanation aura gains: a
 * bonus to its saving throws (Aura of Protection), or Immunity to conditions
 * (Aura of Courage, Aura of Devotion).
 */
export declare const EmanationAuraMemberGrantSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"savingThrowBonus">;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"originAbilityModifier">;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly minimum: Schema.Number;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"conditionImmunity">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
  ]
>;
export type EmanationAuraMemberGrant =
  typeof EmanationAuraMemberGrantSchema.Type;
/**
 * An Emanation aura that originates from its owner: who can be in it, when it
 * is inactive, what a creature in more than one such aura benefits from, and
 * what each member gains (Aura of Protection). The table reports the members.
 */
export declare const EmanationAuraSchema: Schema.Struct<{
  readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
  readonly members: Schema.Literal<"selfAndAllies">;
  readonly inactiveWhileOriginHas: Schema.Literal<"incapacitated">;
  readonly overlap: Schema.Literal<"oneAuraOfThisFeature">;
  readonly memberGrants: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"savingThrowBonus">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"originAbilityModifier">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly minimum: Schema.Number;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"conditionImmunity">;
          readonly conditions: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >;
        }>,
      ]
    >
  >;
}>;
export type EmanationAura = typeof EmanationAuraSchema.Type;
/**
 * A damage roll the user may make when using another feature: its dice count
 * is an ability modifier with a minimum, and each creature that fails its
 * save against that use takes the total as damage (Sear Undead).
 */
export declare const FeatureFailedSaveDamageRollSchema: Schema.Struct<{
  readonly dice: Schema.Struct<{
    readonly count: Schema.Struct<{
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly minimum: Schema.Number;
    }>;
    readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
  }>;
  readonly damageType: Schema.Literals<
    readonly [
      "bludgeoning",
      "piercing",
      "slashing",
      "acid",
      "cold",
      "fire",
      "force",
      "lightning",
      "necrotic",
      "poison",
      "psychic",
      "radiant",
      "thunder",
    ]
  >;
}>;
export type FeatureFailedSaveDamageRoll =
  typeof FeatureFailedSaveDamageRollSchema.Type;
export declare const LiteralUnitSupportProcedureExecutionSchema: Schema.Literals<
  readonly [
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
  ]
>;
export declare const FollowUpAttackExecutionSchema: Schema.Struct<{
  readonly weapon: Schema.Literal<"sameWeapon">;
  readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
  readonly target: Schema.Struct<{
    readonly kind: Schema.Literal<"differentCreatureNearFirstTarget">;
    readonly withinFeetOfFirstTarget: Schema.brand<
      Schema.Number,
      "MovementFeet"
    >;
    readonly alsoWithin: Schema.Literals<readonly ["yourReach", "weaponRange"]>;
    readonly notAttackedThisTurn: Schema.Boolean;
  }>;
  readonly damageAbilityModifier: Schema.Literals<
    readonly ["added", "negativeOnly"]
  >;
}>;
export declare const WeaponMasteryProcedureExecutionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly [
          "weaponMasteryPush",
          "weaponMasterySap",
          "weaponMasterySlow",
          "weaponMasteryTopple",
          "weaponMasteryGraze",
          "weaponMasteryVex",
        ]
      >;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"weaponMasteryCleave">;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
      readonly followUpAttack: Schema.Struct<{
        readonly weapon: Schema.Literal<"sameWeapon">;
        readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
        readonly target: Schema.Struct<{
          readonly kind: Schema.Literal<"differentCreatureNearFirstTarget">;
          readonly withinFeetOfFirstTarget: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
          readonly alsoWithin: Schema.Literals<
            readonly ["yourReach", "weaponRange"]
          >;
          readonly notAttackedThisTurn: Schema.Boolean;
        }>;
        readonly damageAbilityModifier: Schema.Literals<
          readonly ["added", "negativeOnly"]
        >;
      }>;
    }>,
  ]
>;
export declare const WeaponDamageDiceRollChoiceSupportProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"weaponDamageDiceRollChoice">;
  readonly trigger: Schema.Struct<
    import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
  >;
}>;
export declare const AlternateActionCostProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"alternateActionCost">;
  readonly from: Schema.Struct<{
    readonly kind: Schema.Literal<"standardAction">;
    readonly actions: Schema.NonEmptyArray<
      Schema.Literals<readonly ["dash", "disengage", "hide"]>
    >;
  }>;
  readonly to: Schema.Struct<{
    readonly kind: Schema.Literal<"bonusAction">;
  }>;
}>;
export declare const PassiveRangedAttackRollBonusProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveRangedAttackRollBonus">;
  readonly attackRoll: Schema.Struct<{
    readonly bonus: Schema.Literal<2>;
    readonly weaponFilter: Schema.Struct<{
      readonly kind: Schema.Literal<"weaponCategory">;
      readonly category: Schema.Literal<"ranged">;
    }>;
  }>;
}>;
export declare const AttackRollMissToHitReplacementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attackRollMissToHitReplacement">;
  readonly replacement: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Literal<"missWithAttackRoll">;
    readonly effect: Schema.Literal<"replaceMissWithHit">;
    readonly resetCadence: Schema.Literal<"startOfNextTurn">;
  }>;
}>;
export declare const AttackActionAttackCountScalingProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attackActionAttackCountScaling">;
  readonly additionalAttacks: Schema.Literals<readonly [1, 2, 3]>;
}>;
export declare const AttackActionAreaSaveDamageReplacementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attackActionAreaSaveDamageReplacement">;
  readonly breath: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"replaceAttack">;
    }>;
    readonly resource: Schema.Struct<{
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"proficiencyBonus">;
      }>;
      readonly resetCadence: Schema.Literal<"longRest">;
    }>;
    readonly area: Schema.Struct<{
      readonly origin: Schema.Struct<{
        readonly kind: Schema.Literal<"self">;
      }>;
      readonly shapeChoice: Schema.Tuple<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"cone">;
            readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"line">;
            readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
        ]
      >;
    }>;
    readonly save: Schema.Struct<{
      readonly ability: Schema.Literal<"dex">;
      readonly dc: Schema.Struct<{
        readonly kind: Schema.Literal<"innate">;
        readonly base: Schema.Literal<8>;
        readonly ability: Schema.Literal<"con">;
      }>;
    }>;
    readonly damage: Schema.Struct<{
      readonly damageType: Schema.Struct<{
        readonly kind: Schema.Literal<"draconicAncestry">;
        readonly holeId: Schema.Literal<"species_dragonborn_draconic_ancestry_damage_type">;
        readonly value: Schema.Literals<
          readonly ["acid", "cold", "fire", "lightning", "poison"]
        >;
      }>;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"characterLevelDice">;
        readonly base: Schema.Struct<{
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<10>;
        }>;
        readonly tiers: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly atLevel: Schema.Literal<5>;
              readonly dice: Schema.Literal<2>;
            }>,
            Schema.Struct<{
              readonly atLevel: Schema.Literal<11>;
              readonly dice: Schema.Literal<3>;
            }>,
            Schema.Struct<{
              readonly atLevel: Schema.Literal<17>;
              readonly dice: Schema.Literal<4>;
            }>,
          ]
        >;
      }>;
      readonly onSuccess: Schema.Literal<"halfDamage">;
    }>;
  }>;
}>;
export declare const BonusActionDashTemporaryHitPointsProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"bonusActionDashTemporaryHitPoints">;
  readonly dashTemporaryHitPoints: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonusAction">;
      readonly action: Schema.Literal<"dash">;
    }>;
    readonly temporaryHitPoints: Schema.Struct<{
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"proficiencyBonus">;
      }>;
    }>;
    readonly resource: Schema.Struct<{
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"proficiencyBonus">;
      }>;
      readonly resetCadence: Schema.Literal<"shortOrLongRest">;
    }>;
  }>;
}>;
export declare const SpellSlotHealingModifierProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spellSlotHealingModifier">;
  readonly healingModifier: Schema.Struct<{
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"casterSpellSlotRestoresHitPoints">;
      readonly timing: Schema.Literal<"turnSpellIsCast">;
    }>;
    readonly appliesTo: Schema.Literal<"eachCreatureHealedBySpell">;
    readonly bonus: Schema.Struct<{
      readonly kind: Schema.Literal<"flatPlusSpellSlotLevel">;
      readonly flat: Schema.Literal<2>;
    }>;
  }>;
}>;
export declare const EnemyZeroHitPointTemporaryHitPointsProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"enemyZeroHitPointTemporaryHitPoints">;
  readonly className: Schema.Literals<
    readonly [
      "barbarian",
      "bard",
      "cleric",
      "druid",
      "fighter",
      "monk",
      "paladin",
      "ranger",
      "rogue",
      "sorcerer",
      "warlock",
      "wizard",
    ]
  >;
  readonly temporaryHitPoints: Schema.Struct<{
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"enemyReducedToZeroHitPoints">;
      readonly bySelf: Schema.Literal<true>;
      readonly byOtherWithinFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"abilityModifierPlusClassLevel">;
      readonly ability: Schema.Literal<"cha">;
      readonly minimum: Schema.Literal<1>;
    }>;
  }>;
}>;
export declare const CreatureSpaceMovementPermissionProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"creatureSpaceMovementPermission">;
  readonly permission: Schema.Struct<{
    readonly moveThrough: Schema.Struct<{
      readonly kind: Schema.Literal<"occupiedCreatureSpace">;
      readonly creatureSizeRelationToSelf: Schema.Literal<"larger">;
    }>;
    readonly canStopInOccupiedSpace: Schema.Literal<false>;
  }>;
}>;
export declare const HideActionObscurementPermissionProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"hideActionObscurementPermission">;
  readonly permission: Schema.Struct<{
    readonly allowedObscurement: Schema.Struct<{
      readonly kind: Schema.Literal<"obscuredOnlyByCreature">;
      readonly creatureSizeRelationToSelf: Schema.Literal<"atLeastOneSizeLarger">;
    }>;
  }>;
}>;
export declare const SleeplessProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"sleepless">;
}>;
export declare const RogueSteadyAimProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"rogueSteadyAim">;
  readonly steadyAim: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonusAction">;
    }>;
    readonly precondition: Schema.Literal<"noMovementThisTurn">;
    readonly attackRoll: Schema.Struct<{
      readonly mode: Schema.Literal<"advantage">;
      readonly appliesTo: Schema.Literal<"nextAttackRollCurrentTurn">;
    }>;
    readonly speed: Schema.Struct<{
      readonly kind: Schema.Literal<"setToZero">;
      readonly until: Schema.Literal<"endOfCurrentTurn">;
    }>;
  }>;
}>;
export declare const PotentCantripProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"potentCantrip">;
  readonly potentCantrip: Schema.Struct<{
    readonly triggers: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly on: Schema.Literals<
          readonly ["attackMissed", "savingThrowSucceeded"]
        >;
        readonly filter: Schema.Struct<{
          readonly spellLevel: Schema.optionalKey<
            Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
          >;
          readonly target: Schema.optionalKey<
            Schema.Literals<readonly ["creature", "object"]>
          >;
        }>;
      }>
    >;
    readonly damage: Schema.Literal<"halfSpellDamageIfAny">;
    readonly additionalEffect: Schema.Literal<"none">;
  }>;
}>;
export declare const ClassCantripDamageModifierProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"classCantripDamageModifier">;
  readonly classCantripDamageModifier: Schema.Struct<{
    readonly className: Schema.Literals<
      readonly [
        "barbarian",
        "bard",
        "cleric",
        "druid",
        "fighter",
        "monk",
        "paladin",
        "ranger",
        "rogue",
        "sorcerer",
        "warlock",
        "wizard",
      ]
    >;
    readonly ability: Schema.Literals<
      readonly ["str", "dex", "con", "int", "wis", "cha"]
    >;
    readonly improvement: Schema.optionalKey<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"rangeIncrease">;
            readonly atClassLevel: Schema.brand<
              Schema.Finite,
              "CharacterClassLevel"
            >;
            readonly minimumRangeFeet: Schema.Literal<10>;
            readonly rangeIncreaseFeet: Schema.Literal<300>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"damageTemporaryHitPoints">;
            readonly atClassLevel: Schema.brand<
              Schema.Finite,
              "CharacterClassLevel"
            >;
            readonly recipientRangeFeet: Schema.Literal<60>;
            readonly abilityModifierMultiplier: Schema.Literal<2>;
          }>,
        ]
      >
    >;
  }>;
}>;
export declare const GrapplerProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"grappler">;
  readonly grappler: Schema.Struct<{
    readonly punchAndGrab: Schema.Struct<{
      readonly trigger: Schema.Literal<"attackActionUnarmedStrikeHitOnTurn">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"damage">, Schema.Literal<"grapple">]
      >;
      readonly usageLimit: Schema.Literal<"oncePerTurn">;
    }>;
    readonly attackAdvantage: Schema.Struct<{
      readonly mode: Schema.Literal<"advantage">;
      readonly target: Schema.Literal<"creatureGrappledByYou">;
    }>;
    readonly fastWrestler: Schema.Struct<{
      readonly movementCost: Schema.Literal<"noExtraGrappleDragCost">;
      readonly targetSize: Schema.Literal<"yourSizeOrSmaller">;
    }>;
  }>;
}>;
export declare const RetaliationReactionAttackProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"retaliationReactionAttack">;
  readonly retaliation: Schema.Struct<{
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"takesDamageFromCreature">;
      readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly requiresVisibleSource: Schema.Boolean;
    }>;
    readonly response: Schema.Struct<{
      readonly kind: Schema.Literal<"oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource">;
      readonly actionCost: Schema.Literal<"reaction">;
    }>;
  }>;
}>;
export declare const TacticalMasterReplacementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"tacticalMasterReplacement">;
  readonly trigger: Schema.Struct<
    import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
  >;
  readonly replacementProperties: Schema.Tuple<
    readonly [
      Schema.Literal<"push">,
      Schema.Literal<"sap">,
      Schema.Literal<"slow">,
    ]
  >;
}>;
export declare const LightExtraAttackDamageAbilityModifierProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"lightExtraAttackDamageAbilityModifier">;
  readonly damageAbilityModifier: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Literal<"lightPropertyExtraAttackDamageRoll">;
    readonly attackWeapon: Schema.Struct<{
      readonly kind: Schema.Literal<"weaponWithLightProperty">;
    }>;
    readonly modifierSource: Schema.Literal<"attackAbilityModifier">;
    readonly appliesWhen: Schema.Literal<"notAlreadyAddingAbilityModifier">;
  }>;
}>;
export declare const InitiativeProficiencyAndSwapProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"initiativeProficiencyAndSwap">;
  readonly initiative: Schema.Struct<{
    readonly initiativeRollBonus: Schema.Struct<{
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"proficiencyBonus">;
      }>;
    }>;
    readonly swap: Schema.Struct<{
      readonly timing: Schema.Literal<"immediatelyAfterInitiativeRoll">;
      readonly ally: Schema.Literal<"willingAllySameCombat">;
      readonly prohibitedByCondition: Schema.Literal<"incapacitated">;
    }>;
  }>;
}>;
export declare const D20TestNaturalOneRerollProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"d20TestNaturalOneReroll">;
  readonly reroll: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestRollIs">;
      readonly dieFace: Schema.Literal<1>;
    }>;
    readonly reroll: Schema.Struct<{
      readonly kind: Schema.Literal<"triggeringD20">;
      readonly use: Schema.Literal<"newRoll">;
    }>;
  }>;
}>;
export declare const PassiveSavingThrowRollModeProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveSavingThrowRollMode">;
  readonly savingThrow: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly scope: Schema.Struct<{
          readonly kind: Schema.Literal<"savingThrowAbilities">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
      }>,
      Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly scope: Schema.Struct<{
          readonly kind: Schema.Literal<"savingThrowAbility">;
          readonly ability: Schema.Literal<"dex">;
          readonly suppressedByCondition: Schema.Literal<"incapacitated">;
        }>;
      }>,
      Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly scope: Schema.Struct<{
          readonly kind: Schema.Literal<"condition">;
          readonly condition: Schema.Literals<
            readonly ["poisoned", "frightened", "charmed"]
          >;
        }>;
      }>,
    ]
  >;
}>;
export declare const PassiveAbilityCheckRollModeProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveAbilityCheckRollMode">;
  readonly abilityCheck: Schema.Struct<{
    readonly mode: Schema.Literal<"advantage">;
    readonly scope: Schema.Struct<{
      readonly kind: Schema.Literal<"endingCondition">;
      readonly condition: Schema.Literal<"grappled">;
    }>;
  }>;
}>;
/**
 * The spells whose damage rolls a modifier joins: a spell the caster casts
 * that deals the damage type (SRD 5.2.1 classes.md: Elemental Affinity), or a
 * spell of the school the caster casts through the class's Spellcasting
 * feature (Empowered Evocation: "a Wizard spell from the Evocation school").
 */
export declare const SpellDamageRollAbilityModifierSpellFilterSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"dealsDamageType">;
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"classSpellSchool">;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly school: Schema.Literals<
        readonly [
          "abjuration",
          "conjuration",
          "divination",
          "enchantment",
          "evocation",
          "illusion",
          "necromancy",
          "transmutation",
        ]
      >;
    }>,
  ]
>;
export type SpellDamageRollAbilityModifierSpellFilter = Schema.Schema.Type<
  typeof SpellDamageRollAbilityModifierSpellFilterSchema
>;
export declare const SpellDamageRollAbilityModifierProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spellDamageRollAbilityModifier">;
  readonly spellDamageRollAbilityModifier: Schema.Struct<{
    readonly ability: Schema.Literals<
      readonly ["str", "dex", "con", "int", "wis", "cha"]
    >;
    readonly spellFilter: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"dealsDamageType">;
          readonly damageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"classSpellSchool">;
          readonly className: Schema.Literals<
            readonly [
              "barbarian",
              "bard",
              "cleric",
              "druid",
              "fighter",
              "monk",
              "paladin",
              "ranger",
              "rogue",
              "sorcerer",
              "warlock",
              "wizard",
            ]
          >;
          readonly school: Schema.Literals<
            readonly [
              "abjuration",
              "conjuration",
              "divination",
              "enchantment",
              "evocation",
              "illusion",
              "necromancy",
              "transmutation",
            ]
          >;
        }>,
      ]
    >;
  }>;
}>;
export declare const PassiveDamageResistanceProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveDamageResistance">;
  readonly resistance: Schema.Struct<{
    readonly damageType: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"draconicAncestry">;
          readonly holeId: Schema.Literals<
            readonly ["species_dragonborn_draconic_ancestry_damage_type"]
          >;
          readonly value: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly value: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>,
      ]
    >;
  }>;
}>;
export declare const PassiveSpeedBonusProcedureExecutionSchema: Schema.Struct<{
  readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
  readonly condition: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"notWearingArmor">;
        readonly categories: Schema.Tuple<readonly [Schema.Literal<"heavy">]>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"unarmoredUnshielded">;
      }>,
    ]
  >;
  readonly kind: Schema.Literal<"passiveSpeedBonus">;
}>;
export declare const PassiveSpeedKindGrantsProcedureExecutionSchema: Schema.Struct<{
  readonly speed: Schema.optionalKey<
    Schema.Struct<{
      readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
      readonly condition: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"notWearingArmor">;
            readonly categories: Schema.Tuple<
              readonly [Schema.Literal<"heavy">]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"unarmoredUnshielded">;
          }>,
        ]
      >;
    }>
  >;
  readonly grants: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly speedKind: Schema.Literals<readonly ["climb", "swim"]>;
      readonly feet: Schema.Struct<{
        readonly kind: Schema.Literal<"walkSpeed">;
      }>;
    }>
  >;
  readonly kind: Schema.Literal<"passiveSpeedKindGrants">;
}>;
export declare const AcrobaticMovementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"acrobaticMovement">;
  readonly acrobaticMovement: Schema.Struct<{
    readonly condition: Schema.Struct<{
      readonly kind: Schema.Literal<"unarmoredUnshielded">;
    }>;
    readonly timing: Schema.Literal<"onYourTurn">;
    readonly paths: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"verticalSurface">;
          readonly path: Schema.Literal<"alongVerticalSurface">;
          readonly withoutFallingDuringMovement: Schema.Literal<true>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"liquid">;
          readonly path: Schema.Literal<"acrossLiquid">;
          readonly withoutFallingDuringMovement: Schema.Literal<true>;
        }>,
      ]
    >;
  }>;
}>;
export declare const D20TestDieMinimumProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"d20TestDieMinimum">;
  readonly dieMinimum: Schema.Struct<{
    readonly appliesTo: Schema.Literal<"abilityCheckUsingOwnProficiency">;
    readonly minimumDieFace: Schema.Literal<10>;
  }>;
}>;
export declare const MonkFocusBattleOptionsProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"monkFocusBattleOptions">;
  readonly effectSaveDc: Schema.Struct<{
    readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
    readonly base: Schema.Literal<8>;
    readonly ability: Schema.Literal<"wis">;
    readonly includesProficiencyBonus: Schema.Literal<true>;
  }>;
  readonly flurryOfBlows: Schema.Struct<{
    readonly focusPointCost: Schema.Literal<1>;
    readonly strikeCount: Schema.Literal<2>;
    readonly displayName: Schema.optionalKey<Schema.Never>;
  }>;
  readonly patientDefense: Schema.Struct<{
    readonly freeAction: Schema.Literal<"disengage">;
    readonly focusPointCost: Schema.Literal<1>;
    readonly focusActions: Schema.Tuple<
      readonly [Schema.Literal<"disengage">, Schema.Literal<"dodge">]
    >;
    readonly displayName: Schema.optionalKey<Schema.Never>;
  }>;
  readonly stepOfTheWind: Schema.Struct<{
    readonly freeAction: Schema.Literal<"dash">;
    readonly focusPointCost: Schema.Literal<1>;
    readonly focusActions: Schema.Tuple<
      readonly [Schema.Literal<"disengage">, Schema.Literal<"dash">]
    >;
    readonly jumpDistanceMultiplier: Schema.Struct<{
      readonly multiplier: Schema.Literal<2>;
      readonly expires: Schema.Literal<"endOfTurn">;
    }>;
    readonly displayName: Schema.optionalKey<Schema.Never>;
  }>;
}>;
export declare const DruidWildShapeKnownFormProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"druidWildShapeKnownForm">;
  readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
  readonly knownFormRoster: Schema.Struct<{
    readonly creatureType: Schema.Literals<
      readonly [
        "aberration",
        "beast",
        "celestial",
        "construct",
        "dragon",
        "elemental",
        "fey",
        "fiend",
        "giant",
        "humanoid",
        "monstrosity",
        "ooze",
        "plant",
        "undead",
      ]
    >;
    readonly count: Schema.Finite;
    readonly maxChallengeRating: Schema.Finite;
    readonly flySpeed: Schema.Literals<readonly ["allowed", "forbidden"]>;
  }>;
}>;
export declare const BonusActionDelegatedStandardActionsProcedureExecutionSchema: Schema.Struct<{
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonusAction">;
  }>;
  readonly sleightOfHand: Schema.Struct<{
    readonly abilityCheck: Schema.Struct<{
      readonly ability: Schema.Literal<"dex">;
      readonly skill: Schema.Literal<"sleight_of_hand">;
    }>;
    readonly operations: Schema.Tuple<
      readonly [
        Schema.Literal<"pick_lock_with_thieves_tools">,
        Schema.Literal<"disarm_trap_with_thieves_tools">,
        Schema.Literal<"pick_pocket">,
      ]
    >;
  }>;
  readonly objectUse: Schema.Struct<{
    readonly actions: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly action: Schema.Literal<"utilize">;
        }>,
        Schema.Struct<{
          readonly action: Schema.Literal<"magic">;
          readonly restrictedTo: Schema.Literal<"magicItemRequiresMagicAction">;
        }>,
      ]
    >;
  }>;
  readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
}>;
export declare const RemarkableAthleteProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"remarkableAthlete">;
  readonly remarkableAthlete: Schema.Struct<{
    readonly abilityCheck: Schema.Struct<{
      readonly kind: Schema.Literal<"rollAdvantage">;
      readonly ability: Schema.Literal<"str">;
      readonly skill: Schema.Literal<"athletics">;
    }>;
    readonly criticalHitMovement: Schema.Struct<{
      readonly trigger: Schema.Literal<"scoreCriticalHit">;
      readonly timing: Schema.Literal<"immediatelyAfterTrigger">;
      readonly distance: Schema.Struct<{
        readonly kind: Schema.Literal<"halfSpeed">;
      }>;
      readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
    }>;
  }>;
}>;
export declare const HuntersPreyProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"huntersPrey">;
  readonly huntersPrey: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"woundedTargetWeaponDamage">;
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly targetPredicate: Schema.Literal<"missingAnyHitPoints">;
        readonly usageLimit: Schema.Literal<"oncePerTurn">;
        readonly damage: Schema.Struct<{
          readonly kind: Schema.Literal<"addAttackDamageDice">;
          readonly dice: Schema.Struct<{
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literal<8>;
          }>;
          readonly damageType: Schema.Literal<"sameAsAttack">;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"nearbyDifferentTargetSameWeaponAttack">;
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly usageLimit: Schema.Literal<"oncePerTurn">;
        readonly followUpAttack: Schema.Struct<{
          readonly weapon: Schema.Literal<"sameWeapon">;
          readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
          readonly target: Schema.Struct<{
            readonly kind: Schema.Literal<"differentCreatureNearFirstTarget">;
            readonly withinFeetOfFirstTarget: Schema.brand<
              Schema.Number,
              "MovementFeet"
            >;
            readonly alsoWithin: Schema.Literals<
              readonly ["yourReach", "weaponRange"]
            >;
            readonly notAttackedThisTurn: Schema.Boolean;
          }>;
          readonly damageAbilityModifier: Schema.Literals<
            readonly ["added", "negativeOnly"]
          >;
        }>;
      }>,
    ]
  >;
}>;
export declare const BrutalStrikeProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"brutalStrike">;
  readonly brutalStrike: Schema.Struct<{
    readonly trigger: Schema.Struct<
      import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
    >;
    readonly chosenAttackRoll: Schema.Struct<{
      readonly advantageForgone: Schema.Literal<true>;
      readonly attackMustNotHaveDisadvantage: Schema.Literal<true>;
    }>;
    readonly damage: Schema.Struct<{
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<10>;
      readonly damageType: Schema.Literal<"sameAsAttack">;
    }>;
    readonly options: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly selectionId: Schema.Literal<"forceful_blow">;
          readonly effect: Schema.Struct<{
            readonly kind: Schema.Literal<"forcefulBlow">;
            readonly pushFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly selfMovement: Schema.Struct<{
              readonly kind: Schema.Literal<"moveTowardTargetWithoutOpportunityAttacks">;
              readonly distance: Schema.Literal<"halfSpeed">;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly selectionId: Schema.Literal<"hamstring_blow">;
          readonly effect: Schema.Struct<{
            readonly kind: Schema.Literal<"hamstringBlow">;
            readonly deltaFeet: Schema.brand<
              Schema.Number,
              "MovementDeltaFeet"
            >;
            readonly stacking: Schema.Literal<"mostRecentOnly">;
            readonly expires: Schema.Literal<"startOfYourNextTurn">;
          }>;
        }>,
      ]
    >;
  }>;
}>;
export declare const SpellInvocationResourceExecutionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"none">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellSlot">;
      readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellAccessFreeCast">;
      readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
    }>,
  ]
>;
export declare const ExtraActionGrantProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"extraActionGrant">;
  readonly restriction: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"exclude">;
        readonly actions: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "attack",
              "dash",
              "disengage",
              "dodge",
              "help",
              "hide",
              "influence",
              "magic",
              "ready",
              "search",
              "study",
              "utilize",
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"allow_only">;
        readonly actions: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly action: Schema.Literal<"attack">;
                readonly attackLimit: Schema.Struct<{
                  readonly kind: Schema.Literal<"attack_count">;
                  readonly count: Schema.Literal<1>;
                }>;
              }>,
              Schema.Struct<{
                readonly action: Schema.Literals<
                  readonly ["dash", "disengage", "hide", "utilize"]
                >;
              }>,
            ]
          >
        >;
      }>,
    ]
  >;
}>;
export declare const SelfBonusActionHealingProcedureExecutionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfBonusActionHealing">;
      readonly dice: Schema.Finite;
      readonly dieSize: Schema.Finite;
      readonly abilityHealing: Schema.optionalKey<Schema.Never>;
      readonly flatBase: Schema.Finite;
      readonly flatPerLevel: Schema.Finite;
      readonly startingAtLevel: Schema.Finite;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfBonusActionHealing">;
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literals<readonly [6, ...(8 | 10 | 12)[]]>;
      readonly abilityHealing: Schema.Struct<{
        readonly ability: Schema.Literal<"wis">;
        readonly minimum: Schema.Literal<1>;
      }>;
      readonly flatBase: Schema.optionalKey<Schema.Never>;
      readonly flatPerLevel: Schema.optionalKey<Schema.Never>;
      readonly startingAtLevel: Schema.optionalKey<Schema.Never>;
      readonly className: Schema.optionalKey<Schema.Never>;
      readonly classLevel: Schema.optionalKey<Schema.Never>;
    }>,
  ]
>;
export declare const BonusActionHealingMovementRiderProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"bonusActionHealingMovementRider">;
  readonly activatesWith: Schema.Struct<{
    readonly resourcePoolRef: Schema.brand<
      Schema.Trimmed,
      "BattleResourcePoolExecutionRef"
    >;
  }>;
  readonly movement: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly maximum: Schema.Literal<"halfCurrentSpeed">;
    readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
  }>;
}>;
export declare const OngoingFeatureProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"ongoingFeature">;
  readonly activationTrigger: Schema.Literals<
    readonly ["bonusAction", "firstAttackRoll"]
  >;
  readonly spendsUse: Schema.Boolean;
  readonly lifecycle: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"turnBoundary">;
        readonly initialExpiration: Schema.Literals<
          readonly ["startOfNextTurn", "endOfNextTurn"]
        >;
        readonly earlyEndConditions: Schema.$Array<
          Schema.Literals<
            readonly [
              "blinded",
              "charmed",
              "deafened",
              "frightened",
              "grappled",
              "incapacitated",
              "invisible",
              "paralyzed",
              "petrified",
              "poisoned",
              "prone",
              "restrained",
              "stunned",
              "unconscious",
            ]
          >
        >;
        readonly earlyEndArmorCategories: Schema.Union<
          readonly [
            Schema.Tuple<readonly []>,
            Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
          ]
        >;
        readonly extensionTriggers: Schema.Tuple<readonly []>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"roundExtended">;
        readonly initialExpiration: Schema.Literal<"endOfNextTurn">;
        readonly maximumDurationRounds: Schema.Finite;
        readonly earlyEndConditions: Schema.$Array<
          Schema.Literals<
            readonly [
              "blinded",
              "charmed",
              "deafened",
              "frightened",
              "grappled",
              "incapacitated",
              "invisible",
              "paralyzed",
              "petrified",
              "poisoned",
              "prone",
              "restrained",
              "stunned",
              "unconscious",
            ]
          >
        >;
        readonly earlyEndArmorCategories: Schema.Union<
          readonly [
            Schema.Tuple<readonly []>,
            Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
          ]
        >;
        readonly extensionTriggers: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "attackRollAgainstEnemy",
              "bonusAction",
              "enemySavingThrow",
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixedDuration">;
        readonly maximumDurationRounds: Schema.Finite;
        readonly earlyEndConditions: Schema.$Array<
          Schema.Literals<
            readonly [
              "blinded",
              "charmed",
              "deafened",
              "frightened",
              "grappled",
              "incapacitated",
              "invisible",
              "paralyzed",
              "petrified",
              "poisoned",
              "prone",
              "restrained",
              "stunned",
              "unconscious",
            ]
          >
        >;
        readonly earlyEndArmorCategories: Schema.Union<
          readonly [
            Schema.Tuple<readonly []>,
            Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
          ]
        >;
        readonly extensionTriggers: Schema.Tuple<readonly []>;
        readonly endsAtWill: Schema.Boolean;
      }>,
    ]
  >;
  readonly concentrationEffect: Schema.optionalKey<
    Schema.Literal<"breakAndPrevent">
  >;
  readonly actionRestrictions: Schema.$Array<Schema.Literal<"spellcasting">>;
  readonly rollModifiers: Schema.$Array<
    Schema.Struct<{
      readonly mode: Schema.Literals<
        readonly ["normal", "advantage", "disadvantage"]
      >;
      readonly affects: Schema.Literals<
        readonly ["selfRoll", "rollsAgainstSelf"]
      >;
      readonly on: Schema.Literal<"attackRoll">;
      readonly abilityFilter: Schema.optionalKey<
        Schema.$Array<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >
      >;
    }>
  >;
  readonly spellModifiers: Schema.$Array<
    Schema.Struct<{
      readonly sourceClassName: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly saveDcBonus: Schema.Finite;
      readonly attackRollMode: Schema.Literals<
        readonly ["normal", "advantage", "disadvantage"]
      >;
    }>
  >;
  readonly damageModifiers: Schema.$Array<
    Schema.Struct<{
      readonly amount: Schema.Finite;
      readonly abilityFilter: Schema.optionalKey<
        Schema.$Array<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >
      >;
      readonly weaponUsageFilter: Schema.optionalKey<
        Schema.Literals<readonly ["melee", "ranged"]>
      >;
    }>
  >;
  readonly resistances: Schema.$Array<
    Schema.Literals<
      readonly [
        "bludgeoning",
        "piercing",
        "slashing",
        "acid",
        "cold",
        "fire",
        "force",
        "lightning",
        "necrotic",
        "poison",
        "psychic",
        "radiant",
        "thunder",
      ]
    >
  >;
  readonly speedGrants: Schema.$Array<
    Schema.Struct<{
      readonly speedKind: Schema.Literals<readonly ["fly"]>;
      readonly speed: Schema.Literal<"equalToSpeed">;
    }>
  >;
  readonly sizeSetting: Schema.optionalKey<
    Schema.Struct<{
      readonly size: Schema.Literals<
        readonly ["tiny", "small", "medium", "large", "huge", "gargantuan"]
      >;
    }>
  >;
  readonly abilityCheckRollModes: Schema.$Array<
    Schema.Struct<{
      readonly mode: Schema.Literals<
        readonly ["normal", "advantage", "disadvantage"]
      >;
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
    }>
  >;
  readonly speedBonuses: Schema.$Array<
    Schema.Struct<{
      readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
    }>
  >;
  readonly wildShapeRetention: Schema.Literals<
    readonly ["retained", "setAside"]
  >;
}>;
export declare const AttackDamageRiderProcedureExecutionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackDamageRider">;
      readonly optional: Schema.Literal<true>;
      readonly usageLimit: Schema.Literal<"oncePerTurn">;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
      readonly eligibility: Schema.Literals<
        readonly [
          "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage",
          "anyMatchingHit",
        ]
      >;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly dice: Schema.Struct<{
        readonly kind: Schema.Literal<"classLevelTable">;
        readonly dieSize: Schema.Finite;
        readonly diceByLevel: Schema.$Array<
          Schema.Struct<{
            readonly atLevel: Schema.Finite;
            readonly count: Schema.Finite;
          }>
        >;
      }>;
      readonly damageType: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"sameAsAttack">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"chosenAtHit">;
            readonly options: Schema.TupleWithRest<
              Schema.Tuple<
                readonly [
                  Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >,
                  Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >,
                ]
              >,
              readonly [
                Schema.Literals<
                  readonly [
                    "bludgeoning",
                    "piercing",
                    "slashing",
                    "acid",
                    "cold",
                    "fire",
                    "force",
                    "lightning",
                    "necrotic",
                    "poison",
                    "psychic",
                    "radiant",
                    "thunder",
                  ]
                >,
              ]
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackDamageRider">;
      readonly optional: Schema.Literal<false>;
      readonly usageLimit: Schema.Literal<"oncePerTurn">;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
      readonly prerequisite: Schema.Literal<"rageActiveAndRecklessAttackUsedThisTurn">;
      readonly hitLimit: Schema.Literal<"firstTargetHitThisTurn">;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly dice: Schema.Struct<{
        readonly kind: Schema.Literal<"rageDamageBonus">;
        readonly dieSize: Schema.Literal<6>;
      }>;
    }>,
  ]
>;
export declare const SaveDamageReplacementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"saveDamageReplacement">;
  readonly ability: Schema.Literal<"dex">;
  readonly requiredSuccessDamage: Schema.Literal<"half">;
  readonly onSuccess: Schema.Literal<"none">;
  readonly onFail: Schema.Literal<"half">;
  readonly suppressedByCondition: Schema.Literal<"incapacitated">;
}>;
export declare const ReactionRollOrDamageReductionProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"reactionRollOrDamageReduction">;
  readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
  readonly modifiers: Schema.$Array<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackRollReduction">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly requiresVisibleCreature: Schema.Literal<true>;
          readonly reduction: Schema.Struct<{
            readonly kind: Schema.Literal<"resourceDie">;
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
            readonly flatModifier: Schema.Literal<0>;
            readonly spends: Schema.Struct<{
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
              readonly amount: Schema.Literal<1>;
              readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"abilityCheckReduction">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly requiresVisibleCreature: Schema.Literal<true>;
          readonly reduction: Schema.Struct<{
            readonly kind: Schema.Literal<"resourceDie">;
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
            readonly flatModifier: Schema.Literal<0>;
            readonly spends: Schema.Struct<{
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
              readonly amount: Schema.Literal<1>;
              readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageRollReduction">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly requiresVisibleCreature: Schema.Literal<true>;
          readonly reduction: Schema.Struct<{
            readonly kind: Schema.Literal<"resourceDie">;
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
            readonly flatModifier: Schema.Literal<0>;
            readonly spends: Schema.Struct<{
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
              readonly amount: Schema.Literal<1>;
              readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageReduction">;
          readonly requiresVisibleAttacker: Schema.optionalKey<
            Schema.Literal<true>
          >;
          readonly damageFilter: Schema.optionalKey<Schema.Never>;
          readonly reduction: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"halfDamage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
                readonly dieSize: Schema.Literal<10>;
                readonly ability: Schema.Literal<"dex">;
              }>,
            ]
          >;
          readonly damageIncludes: Schema.optionalKey<
            Schema.$Array<
              Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >
            >
          >;
          readonly acceptsAnyDamageType: Schema.optionalKey<Schema.Never>;
          readonly zeroDamageRedirect: Schema.optionalKey<Schema.Never>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageReduction">;
          readonly requiresVisibleAttacker: Schema.optionalKey<
            Schema.Literal<true>
          >;
          readonly damageFilter: Schema.optionalKey<Schema.Never>;
          readonly reduction: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"halfDamage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
                readonly dieSize: Schema.Literal<10>;
                readonly ability: Schema.Literal<"dex">;
              }>,
            ]
          >;
          readonly damageIncludes: Schema.optionalKey<
            Schema.$Array<
              Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >
            >
          >;
          readonly acceptsAnyDamageType: Schema.optionalKey<Schema.Never>;
          readonly zeroDamageRedirect: Schema.Struct<{
            readonly spends: Schema.Struct<{
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
              readonly amount: Schema.Literal<1>;
              readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
            }>;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"dex">;
              readonly dc: Schema.Struct<{
                readonly kind: Schema.Literal<"abilityPlusProficiency">;
                readonly base: Schema.Literal<8>;
                readonly ability: Schema.Literal<"wis">;
              }>;
            }>;
            readonly damage: Schema.Struct<{
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<2>;
                readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
              }>;
              readonly ability: Schema.Literal<"dex">;
              readonly damageType: Schema.Literal<"sameTypeDealtByAttack">;
            }>;
            readonly targetGate: Schema.Struct<{
              readonly melee: Schema.Literal<"visibleWithin5Feet">;
              readonly ranged: Schema.Literal<"visibleWithin60FeetWithoutTotalCover">;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageReduction">;
          readonly requiresVisibleAttacker: Schema.optionalKey<
            Schema.Literal<true>
          >;
          readonly damageFilter: Schema.optionalKey<Schema.Never>;
          readonly reduction: Schema.Struct<{
            readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
            readonly dieSize: Schema.Literal<10>;
            readonly ability: Schema.Literal<"dex">;
          }>;
          readonly damageIncludes: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "bludgeoning",
                "piercing",
                "slashing",
                "acid",
                "cold",
                "fire",
                "force",
                "lightning",
                "necrotic",
                "poison",
                "psychic",
                "radiant",
                "thunder",
              ]
            >
          >;
          readonly acceptsAnyDamageType: Schema.Literal<true>;
          readonly zeroDamageRedirect: Schema.Struct<{
            readonly spends: Schema.Struct<{
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
              readonly amount: Schema.Literal<1>;
              readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
            }>;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"dex">;
              readonly dc: Schema.Struct<{
                readonly kind: Schema.Literal<"abilityPlusProficiency">;
                readonly base: Schema.Literal<8>;
                readonly ability: Schema.Literal<"wis">;
              }>;
            }>;
            readonly damage: Schema.Struct<{
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<2>;
                readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
              }>;
              readonly ability: Schema.Literal<"dex">;
              readonly damageType: Schema.Literal<"sameTypeDealtByAttack">;
            }>;
            readonly targetGate: Schema.Struct<{
              readonly melee: Schema.Literal<"visibleWithin5Feet">;
              readonly ranged: Schema.Literal<"visibleWithin60FeetWithoutTotalCover">;
            }>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fallDamageReduction">;
          readonly reduction: Schema.Struct<{
            readonly kind: Schema.Literal<"classLevelMultiplier">;
            readonly multiplier: Schema.Literal<5>;
          }>;
        }>,
      ]
    >
  >;
}>;
export declare const PassiveArmorClassBonusProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveArmorClassBonus">;
  readonly armorClass: Schema.Struct<{
    readonly bonus: Schema.Literal<1>;
    readonly condition: Schema.Struct<{
      readonly kind: Schema.Literal<"wearingArmor">;
      readonly categories: Schema.Tuple<
        readonly [
          Schema.Literal<"light">,
          Schema.Literal<"medium">,
          Schema.Literal<"heavy">,
        ]
      >;
    }>;
  }>;
}>;
export declare const UnitFeaturePassiveSpeedBonusProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveSpeedBonus">;
  readonly speed: Schema.Struct<{
    readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
    readonly condition: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"notWearingArmor">;
          readonly categories: Schema.Tuple<readonly [Schema.Literal<"heavy">]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"unarmoredUnshielded">;
        }>,
      ]
    >;
  }>;
}>;
export declare const UnitFeaturePassiveSpeedKindGrantsProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"passiveSpeedKindGrants">;
  readonly speedKindGrants: Schema.Struct<{
    readonly speed: Schema.optionalKey<
      Schema.Struct<{
        readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
        readonly condition: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"notWearingArmor">;
              readonly categories: Schema.Tuple<
                readonly [Schema.Literal<"heavy">]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unarmoredUnshielded">;
            }>,
          ]
        >;
      }>
    >;
    readonly grants: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly speedKind: Schema.Literals<readonly ["climb", "swim"]>;
        readonly feet: Schema.Struct<{
          readonly kind: Schema.Literal<"walkSpeed">;
        }>;
      }>
    >;
  }>;
}>;
export declare const WeaponDamageDiceRollChoiceProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"weaponDamageDiceRollChoice">;
  readonly damageDiceChoice: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly usageLimit: Schema.Literal<"oncePerTurn">;
    readonly diceScope: Schema.Literal<"weaponDamageDice">;
    readonly choose: Schema.Literal<"eitherRoll">;
  }>;
}>;
export declare const AttackDamageDieFloorProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attackDamageDieFloor">;
  readonly damageDieFloor: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Literal<"attackDamageRoll">;
    readonly attackWeapon: Schema.Struct<{
      readonly kind: Schema.Literal<"meleeWeaponHeldWithTwoHands">;
      readonly propertyGate: Schema.Literal<"twoHandedOrVersatile">;
    }>;
    readonly dieScope: Schema.Literal<"attackDamageDice">;
    readonly minimumResult: Schema.Literal<3>;
  }>;
}>;
export declare const MartialArtsAttackProjectionProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"martialArtsAttackProjection">;
  readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
  readonly martialArts: Schema.Struct<{
    readonly condition: Schema.Struct<{
      readonly kind: Schema.Literal<"unarmoredUnshieldedOnlyMonkWeapons">;
    }>;
    readonly bonusActionAttack: Schema.Struct<{
      readonly kind: Schema.Literal<"unarmedStrike">;
    }>;
    readonly damageReplacement: Schema.Struct<{
      readonly scope: Schema.Literal<"unarmedOrMonkWeapon">;
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
    }>;
    readonly abilitySubstitution: Schema.Struct<{
      readonly use: Schema.Literal<"dex">;
      readonly replaces: Schema.Literal<"str">;
      readonly on: Schema.Tuple<
        readonly [
          Schema.Literal<"attackRoll">,
          Schema.Literal<"damageRoll">,
          Schema.Literal<"unarmedStrikeSaveDc">,
        ]
      >;
    }>;
  }>;
}>;
export declare const BardicInspirationGrantProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"bardicInspirationGrant">;
  readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
  readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
  readonly durationTicks: Schema.brand<Schema.Number, "ElapsedTimeTicks">;
  readonly spends: Schema.Struct<{
    readonly resourcePoolRef: Schema.brand<
      Schema.Trimmed,
      "BattleResourcePoolExecutionRef"
    >;
    readonly amount: Schema.Literal<1>;
    readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
  }>;
}>;
export declare const ZeroHitPointReplacementProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"zeroHitPointReplacement">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Literal<"reducedToZeroHitPointsNotKilledOutright">;
  readonly replacementHp: Schema.Literal<1>;
  readonly resetCadence: Schema.Literal<"longRest">;
}>;
export declare const UnitFeatureBonusActionDelegatedStandardActionsProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
  readonly actionEconomy: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonusAction">;
    }>;
    readonly sleightOfHand: Schema.Struct<{
      readonly abilityCheck: Schema.Struct<{
        readonly ability: Schema.Literal<"dex">;
        readonly skill: Schema.Literal<"sleight_of_hand">;
      }>;
      readonly operations: Schema.Tuple<
        readonly [
          Schema.Literal<"pick_lock_with_thieves_tools">,
          Schema.Literal<"disarm_trap_with_thieves_tools">,
          Schema.Literal<"pick_pocket">,
        ]
      >;
    }>;
    readonly objectUse: Schema.Struct<{
      readonly actions: Schema.Tuple<
        readonly [
          Schema.Struct<{
            readonly action: Schema.Literal<"utilize">;
          }>,
          Schema.Struct<{
            readonly action: Schema.Literal<"magic">;
            readonly restrictedTo: Schema.Literal<"magicItemRequiresMagicAction">;
          }>,
        ]
      >;
    }>;
    readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
  }>;
}>;
export declare const D20TestFeatureDieProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"d20TestFeatureDie">;
  readonly d20Test: Schema.Struct<{
    readonly offeredOn: Schema.Literals<
      readonly ["failedD20Test", "anyD20Test"]
    >;
    readonly tests: Schema.NonEmptyArray<
      Schema.Literals<readonly ["abilityCheck", "savingThrow"]>
    >;
    readonly bonus: Schema.Struct<{
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<10>;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly refundSpendOnStillFailed: Schema.Boolean;
  }>;
}>;
export declare const FailedSavingThrowRerollProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"failedSavingThrowReroll">;
  readonly savingThrow: Schema.Struct<{
    readonly trigger: Schema.Literal<"failedSavingThrow">;
    readonly reroll: Schema.Struct<{
      readonly use: Schema.Literal<"newRoll">;
      readonly bonus: Schema.Struct<{
        readonly kind: Schema.Literal<"classLevel">;
        readonly className: Schema.Literal<"fighter">;
        readonly level: Schema.brand<Schema.Number, "ClassLevel">;
      }>;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
  }>;
}>;
export declare const MagicActionHealingPoolProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"magicActionHealingPool">;
  readonly className: Schema.Literals<
    readonly [
      "barbarian",
      "bard",
      "cleric",
      "druid",
      "fighter",
      "monk",
      "paladin",
      "ranger",
      "rogue",
      "sorcerer",
      "warlock",
      "wizard",
    ]
  >;
  readonly healingPool: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"standardAction">;
      readonly action: Schema.Literal<"magic">;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
    readonly targetSelection: Schema.Struct<{
      readonly mode: Schema.Literal<"anyNumber">;
      readonly targetKinds: Schema.Tuple<readonly [Schema.Literal<"creature">]>;
      readonly stateFilter: Schema.Tuple<readonly [Schema.Literal<"bloodied">]>;
      readonly includesSelf: Schema.Literal<true>;
    }>;
    readonly pool: Schema.Struct<{
      readonly kind: Schema.Literal<"classLevelMultiplier">;
      readonly multiplier: Schema.Literal<5>;
    }>;
    readonly perTargetCap: Schema.Literal<"halfHitPointMaximum">;
  }>;
}>;
export declare const MagicActionAreaSaveDamageHealingProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"magicActionAreaSaveDamageHealing">;
  readonly damageHealing: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"standardAction">;
      readonly action: Schema.Literal<"magic">;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly area: Schema.Struct<{
      readonly origin: Schema.Struct<{
        readonly kind: Schema.Literal<"pointWithinRange">;
        readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
      readonly shape: Schema.Struct<{
        readonly kind: Schema.Literal<"sphere">;
        readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
    }>;
    readonly save: Schema.Struct<{
      readonly ability: Schema.Literal<"con">;
      readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
    }>;
    readonly damage: Schema.Struct<{
      readonly targetSelection: Schema.Literal<"creaturesOfYourChoiceInArea">;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly expr: Schema.Struct<{
          readonly dice: Schema.Literals<readonly [2, 3, 4]>;
          readonly dieSize: Schema.Literal<6>;
        }>;
      }>;
      readonly damageType: Schema.Literal<"necrotic">;
      readonly onSuccess: Schema.Literal<"halfDamage">;
    }>;
    readonly healing: Schema.Struct<{
      readonly targetSelection: Schema.Literal<"oneCreatureOfYourChoiceInArea">;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly expr: Schema.Struct<{
          readonly dice: Schema.Literals<readonly [2, 3, 4]>;
          readonly dieSize: Schema.Literal<6>;
        }>;
      }>;
    }>;
  }>;
}>;
export declare const MagicActionSaveGatedConditionProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"magicActionSaveGatedCondition">;
  readonly condition: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"standardAction">;
      readonly action: Schema.Literal<"magic">;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly targetSelection: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"visibleCreaturesWithinRange">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly count: Schema.Struct<{
            readonly kind: Schema.Literal<"abilityModifier">;
            readonly ability: Schema.Literal<"cha">;
            readonly minimum: Schema.Literal<1>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"chosenCreaturesOfTypeWithinRange">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly creatureTypes: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "aberration",
                "beast",
                "celestial",
                "construct",
                "dragon",
                "elemental",
                "fey",
                "fiend",
                "giant",
                "humanoid",
                "monstrosity",
                "ooze",
                "plant",
                "undead",
              ]
            >
          >;
        }>,
      ]
    >;
    readonly save: Schema.Struct<{
      readonly ability: Schema.Literal<"wis">;
      readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
    }>;
    readonly onFail: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"frightenedOneOfMoveActionOrBonusAction">;
          readonly durationTicks: Schema.brand<
            Schema.Number,
            "ElapsedTimeTicks"
          >;
          readonly conditions: Schema.Tuple<
            readonly [Schema.Literal<"frightened">]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"frightenedIncapacitatedMovingAway">;
          readonly durationTicks: Schema.brand<
            Schema.Number,
            "ElapsedTimeTicks"
          >;
          readonly conditions: Schema.Tuple<
            readonly [
              Schema.Literal<"frightened">,
              Schema.Literal<"incapacitated">,
            ]
          >;
        }>,
      ]
    >;
  }>;
}>;
export declare const OpenHandTechniqueProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"openHandTechnique">;
  readonly technique: Schema.Struct<{
    readonly trigger: Schema.Struct<
      import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
    >;
    readonly optional: Schema.Literal<true>;
    readonly effectSaveDc: Schema.Struct<{
      readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
      readonly base: Schema.Literal<8>;
      readonly ability: Schema.Literal<"wis">;
    }>;
    readonly effects: Schema.Struct<{
      readonly denyOpportunityAttacks: Schema.Struct<{
        readonly kind: Schema.Literal<"denyOpportunityAttacks">;
        readonly expires: Schema.Literal<"startOfTargetNextTurn">;
      }>;
      readonly pushAwayOnFailedSave: Schema.Struct<{
        readonly kind: Schema.Literal<"pushAwayOnFailedSave">;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"str">;
        }>;
        readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
      readonly applyConditionOnFailedSave: Schema.Struct<{
        readonly kind: Schema.Literal<"applyConditionOnFailedSave">;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
        }>;
        readonly condition: Schema.Literal<"prone">;
      }>;
    }>;
  }>;
}>;
export declare const StunningStrikeProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"stunningStrike">;
  readonly stunningStrike: Schema.Struct<{
    readonly trigger: Schema.Struct<
      import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
    >;
    readonly usageLimit: Schema.Literal<"oncePerTurn">;
    readonly optional: Schema.Literal<true>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly savingThrow: Schema.Struct<{
      readonly ability: Schema.Literal<"con">;
    }>;
    readonly onFail: Schema.Struct<{
      readonly kind: Schema.Literal<"applyCondition">;
      readonly condition: Schema.Literal<"stunned">;
      readonly expires: Schema.Literal<"startOfSourceNextTurn">;
    }>;
    readonly onSuccess: Schema.Struct<{
      readonly speed: Schema.Struct<{
        readonly kind: Schema.Literal<"halve">;
        readonly expires: Schema.Literal<"startOfSourceNextTurn">;
      }>;
      readonly attackRoll: Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly appliesTo: Schema.Literals<
          readonly ["nextAttackRollAgainstTargetBeforeExpiration"]
        >;
      }>;
    }>;
  }>;
}>;
export declare const CunningStrikeProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"cunningStrike">;
  readonly cunningStrike: Schema.Struct<{
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"dealSneakAttackDamage">;
      readonly damageRiderProcedureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly choice: Schema.Struct<{
      readonly kind: Schema.Literal<"chooseOne">;
      readonly maxOptions: Schema.Literal<1>;
    }>;
    readonly effectSaveDc: Schema.Struct<{
      readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
      readonly base: Schema.Literal<8>;
      readonly ability: Schema.Literal<"dex">;
    }>;
    readonly options: Schema.$Array<
      Schema.Struct<{
        readonly selectionId: Schema.Literals<
          readonly ["poison", "trip", "withdraw", "stealth_attack"]
        >;
        readonly cost: Schema.Struct<{
          readonly kind: Schema.Literal<"sneakAttackDamageDice">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<6>;
        }>;
        readonly effect: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"equipmentGatedConditionSave">;
              readonly requires: Schema.Struct<{
                readonly kind: Schema.Literal<"equipmentOnPerson">;
                readonly equipment: Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Literal<"poisoners_kit">;
                }>;
              }>;
              readonly save: Schema.Struct<{
                readonly ability: Schema.Literal<"con">;
              }>;
              readonly onFail: Schema.Struct<{
                readonly kind: Schema.Literal<"applyCondition">;
                readonly condition: Schema.Literal<"poisoned">;
                readonly durationTicks: Schema.brand<
                  Schema.Number,
                  "ElapsedTimeTicks"
                >;
                readonly repeatSave: Schema.Struct<{
                  readonly cadence: Schema.Literal<"endOfTargetTurn">;
                  readonly onSuccess: Schema.Literal<"endCondition">;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"sizeGatedConditionSave">;
              readonly target: Schema.Struct<{
                readonly maxSize: Schema.Literal<"large">;
              }>;
              readonly save: Schema.Struct<{
                readonly ability: Schema.Literal<"dex">;
              }>;
              readonly onFail: Schema.Struct<{
                readonly kind: Schema.Literal<"applyCondition">;
                readonly condition: Schema.Literal<"prone">;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"postDamageMovement">;
              readonly movement: Schema.Struct<{
                readonly timing: Schema.Literal<"immediatelyAfterAttack">;
                readonly distance: Schema.Struct<{
                  readonly kind: Schema.Literal<"halfSpeed">;
                }>;
                readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"hideInvisibleEndSuppression">;
              readonly prerequisite: Schema.Struct<{
                readonly kind: Schema.Literal<"hideActionInvisibleCondition">;
              }>;
              readonly conditionSource: Schema.Literal<"hideAction">;
              readonly ifTurnEndsBehindCover: Schema.Tuple<
                readonly [
                  Schema.Literals<readonly ["threeQuarters", "total"]>,
                  Schema.Literals<readonly ["threeQuarters", "total"]>,
                ]
              >;
            }>,
          ]
        >;
      }>
    >;
  }>;
}>;
export declare const CunningStrikeOptionGrantProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"cunningStrikeOptionGrant">;
  readonly optionGrant: Schema.Struct<{
    readonly sourceProcedureRef: Schema.brand<
      Schema.Trimmed,
      "BattleProcedureExecutionRef"
    >;
    readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
    readonly option: Schema.Struct<{
      readonly selectionId: Schema.Literals<
        readonly ["poison", "trip", "withdraw", "stealth_attack"]
      >;
      readonly cost: Schema.Struct<{
        readonly kind: Schema.Literal<"sneakAttackDamageDice">;
        readonly dice: Schema.Literal<1>;
        readonly dieSize: Schema.Literal<6>;
      }>;
      readonly effect: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"equipmentGatedConditionSave">;
            readonly requires: Schema.Struct<{
              readonly kind: Schema.Literal<"equipmentOnPerson">;
              readonly equipment: Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Literal<"poisoners_kit">;
              }>;
            }>;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"con">;
            }>;
            readonly onFail: Schema.Struct<{
              readonly kind: Schema.Literal<"applyCondition">;
              readonly condition: Schema.Literal<"poisoned">;
              readonly durationTicks: Schema.brand<
                Schema.Number,
                "ElapsedTimeTicks"
              >;
              readonly repeatSave: Schema.Struct<{
                readonly cadence: Schema.Literal<"endOfTargetTurn">;
                readonly onSuccess: Schema.Literal<"endCondition">;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"sizeGatedConditionSave">;
            readonly target: Schema.Struct<{
              readonly maxSize: Schema.Literal<"large">;
            }>;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly onFail: Schema.Struct<{
              readonly kind: Schema.Literal<"applyCondition">;
              readonly condition: Schema.Literal<"prone">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"postDamageMovement">;
            readonly movement: Schema.Struct<{
              readonly timing: Schema.Literal<"immediatelyAfterAttack">;
              readonly distance: Schema.Struct<{
                readonly kind: Schema.Literal<"halfSpeed">;
              }>;
              readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"hideInvisibleEndSuppression">;
            readonly prerequisite: Schema.Struct<{
              readonly kind: Schema.Literal<"hideActionInvisibleCondition">;
            }>;
            readonly conditionSource: Schema.Literal<"hideAction">;
            readonly ifTurnEndsBehindCover: Schema.Tuple<
              readonly [
                Schema.Literals<readonly ["threeQuarters", "total"]>,
                Schema.Literals<readonly ["threeQuarters", "total"]>,
              ]
            >;
          }>,
        ]
      >;
    }>;
  }>;
}>;
export declare const PaladinSacredWeaponProcedureExecutionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"paladinSacredWeapon">;
  readonly sacredWeapon: Schema.Struct<{
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"standardAction">;
      readonly action: Schema.Literal<"attack">;
    }>;
    readonly spends: Schema.Struct<{
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
      readonly amount: Schema.Literal<1>;
      readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
    }>;
    readonly target: Schema.Literal<"heldMeleeWeapon">;
    readonly duration: Schema.Struct<{
      readonly amount: Schema.Literal<10>;
      readonly unit: Schema.Literal<"minute">;
      readonly endsOn: Schema.Tuple<
        readonly [
          Schema.Literal<"useFeatureAgain">,
          Schema.Literal<"dismissNoAction">,
          Schema.Literal<"notCarryingWeapon">,
        ]
      >;
    }>;
    readonly attackRollBonus: Schema.Struct<{
      readonly kind: Schema.Literal<"abilityModifier">;
      readonly ability: Schema.Literal<"cha">;
      readonly minimum: Schema.Literal<1>;
      readonly appliesTo: Schema.Literal<"imbuedWeaponAttackRolls">;
    }>;
    readonly hitDamageTypeChoice: Schema.Tuple<
      readonly [Schema.Literal<"normal">, Schema.Literal<"radiant">]
    >;
    readonly light: Schema.Struct<{
      readonly brightRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly dimAdditionalFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>;
  }>;
}>;
export declare const UnitSupportProcedureExecutionSchema: Schema.Union<
  readonly [
    Schema.Literals<
      readonly [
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
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellConcentrationDamageProtection">;
      readonly spellProcedureRefs: Schema.NonEmptyArray<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"markedDamageSecondaryTarget">;
      readonly markSpellProcedureRefs: Schema.NonEmptyArray<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
      >;
      readonly secondaryRangeFeet: Schema.Literal<30>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveInitiativeRollMode">;
      readonly initiative: Schema.Struct<{
        readonly kind: Schema.Literal<"rollAdvantage">;
        readonly roll: Schema.Literal<"initiative">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"ongoingFeatureAugment">;
      readonly ongoingFeatureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly additions: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"conditionImmunityWhileActive">;
              readonly conditions: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
                    "frightened",
                    "grappled",
                    "incapacitated",
                    "invisible",
                    "paralyzed",
                    "petrified",
                    "poisoned",
                    "prone",
                    "restrained",
                    "stunned",
                    "unconscious",
                  ]
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"conditionsEndOnActivation">;
              readonly conditions: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
                    "frightened",
                    "grappled",
                    "incapacitated",
                    "invisible",
                    "paralyzed",
                    "petrified",
                    "poisoned",
                    "prone",
                    "restrained",
                    "stunned",
                    "unconscious",
                  ]
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"metamagicOptionsPerSpellWhileActive">;
              readonly count: Schema.Number;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"emanationAura">;
      readonly aura: Schema.Struct<{
        readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly members: Schema.Literal<"selfAndAllies">;
        readonly inactiveWhileOriginHas: Schema.Literal<"incapacitated">;
        readonly overlap: Schema.Literal<"oneAuraOfThisFeature">;
        readonly memberGrants: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"savingThrowBonus">;
                readonly amount: Schema.Struct<{
                  readonly kind: Schema.Literal<"originAbilityModifier">;
                  readonly ability: Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >;
                  readonly minimum: Schema.Number;
                }>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"conditionImmunity">;
                readonly conditions: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >;
              }>,
            ]
          >
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"emanationAuraRadius">;
      readonly auraRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"emanationAuraMemberGrant">;
      readonly auraRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly grant: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"savingThrowBonus">;
            readonly amount: Schema.Struct<{
              readonly kind: Schema.Literal<"originAbilityModifier">;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
              readonly minimum: Schema.Number;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"conditionImmunity">;
            readonly conditions: Schema.NonEmptyArray<
              Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
                  "frightened",
                  "grappled",
                  "incapacitated",
                  "invisible",
                  "paralyzed",
                  "petrified",
                  "poisoned",
                  "prone",
                  "restrained",
                  "stunned",
                  "unconscious",
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"featureFailedSaveDamageRoll">;
      readonly featureRef: Schema.brand<
        Schema.Trimmed,
        "BattleProcedureExecutionRef"
      >;
      readonly roll: Schema.Struct<{
        readonly dice: Schema.Struct<{
          readonly count: Schema.Struct<{
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly minimum: Schema.Number;
          }>;
          readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
        }>;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"ongoingFeatureActivationMovementRider">;
      readonly activatesWith: Schema.Struct<{
        readonly resourcePoolRef: Schema.brand<
          Schema.Trimmed,
          "BattleResourcePoolExecutionRef"
        >;
      }>;
      readonly movement: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly maximum: Schema.Literal<"halfCurrentSpeed">;
        readonly opportunityAttacks: Schema.Literal<"ordinary">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionHealingMovementRider">;
      readonly activatesWith: Schema.Struct<{
        readonly resourcePoolRef: Schema.brand<
          Schema.Trimmed,
          "BattleResourcePoolExecutionRef"
        >;
      }>;
      readonly movement: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly maximum: Schema.Literal<"halfCurrentSpeed">;
        readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"alternateActionCost">;
      readonly from: Schema.Struct<{
        readonly kind: Schema.Literal<"standardAction">;
        readonly actions: Schema.NonEmptyArray<
          Schema.Literals<readonly ["dash", "disengage", "hide"]>
        >;
      }>;
      readonly to: Schema.Struct<{
        readonly kind: Schema.Literal<"bonusAction">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveRangedAttackRollBonus">;
      readonly attackRoll: Schema.Struct<{
        readonly bonus: Schema.Literal<2>;
        readonly weaponFilter: Schema.Struct<{
          readonly kind: Schema.Literal<"weaponCategory">;
          readonly category: Schema.Literal<"ranged">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackRollMissToHitReplacement">;
      readonly replacement: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Literal<"missWithAttackRoll">;
        readonly effect: Schema.Literal<"replaceMissWithHit">;
        readonly resetCadence: Schema.Literal<"startOfNextTurn">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackActionAttackCountScaling">;
      readonly additionalAttacks: Schema.Literals<readonly [1, 2, 3]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackActionAreaSaveDamageReplacement">;
      readonly breath: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"replaceAttack">;
        }>;
        readonly resource: Schema.Struct<{
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
          readonly resetCadence: Schema.Literal<"longRest">;
        }>;
        readonly area: Schema.Struct<{
          readonly origin: Schema.Struct<{
            readonly kind: Schema.Literal<"self">;
          }>;
          readonly shapeChoice: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"cone">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"line">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
            ]
          >;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
          readonly dc: Schema.Struct<{
            readonly kind: Schema.Literal<"innate">;
            readonly base: Schema.Literal<8>;
            readonly ability: Schema.Literal<"con">;
          }>;
        }>;
        readonly damage: Schema.Struct<{
          readonly damageType: Schema.Struct<{
            readonly kind: Schema.Literal<"draconicAncestry">;
            readonly holeId: Schema.Literal<"species_dragonborn_draconic_ancestry_damage_type">;
            readonly value: Schema.Literals<
              readonly ["acid", "cold", "fire", "lightning", "poison"]
            >;
          }>;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"characterLevelDice">;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literal<10>;
            }>;
            readonly tiers: Schema.Tuple<
              readonly [
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<5>;
                  readonly dice: Schema.Literal<2>;
                }>,
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<11>;
                  readonly dice: Schema.Literal<3>;
                }>,
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<17>;
                  readonly dice: Schema.Literal<4>;
                }>,
              ]
            >;
          }>;
          readonly onSuccess: Schema.Literal<"halfDamage">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionDashTemporaryHitPoints">;
      readonly dashTemporaryHitPoints: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"bonusAction">;
          readonly action: Schema.Literal<"dash">;
        }>;
        readonly temporaryHitPoints: Schema.Struct<{
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
        }>;
        readonly resource: Schema.Struct<{
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
          readonly resetCadence: Schema.Literal<"shortOrLongRest">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellSlotHealingModifier">;
      readonly healingModifier: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"casterSpellSlotRestoresHitPoints">;
          readonly timing: Schema.Literal<"turnSpellIsCast">;
        }>;
        readonly appliesTo: Schema.Literal<"eachCreatureHealedBySpell">;
        readonly bonus: Schema.Struct<{
          readonly kind: Schema.Literal<"flatPlusSpellSlotLevel">;
          readonly flat: Schema.Literal<2>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellSlotHealingCasterRecovery">;
      readonly flatHealing: Schema.Literal<2>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"enemyZeroHitPointTemporaryHitPoints">;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly temporaryHitPoints: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"enemyReducedToZeroHitPoints">;
          readonly bySelf: Schema.Literal<true>;
          readonly byOtherWithinFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
        }>;
        readonly amount: Schema.Struct<{
          readonly kind: Schema.Literal<"abilityModifierPlusClassLevel">;
          readonly ability: Schema.Literal<"cha">;
          readonly minimum: Schema.Literal<1>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"creatureSpaceMovementPermission">;
      readonly permission: Schema.Struct<{
        readonly moveThrough: Schema.Struct<{
          readonly kind: Schema.Literal<"occupiedCreatureSpace">;
          readonly creatureSizeRelationToSelf: Schema.Literal<"larger">;
        }>;
        readonly canStopInOccupiedSpace: Schema.Literal<false>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"hideActionObscurementPermission">;
      readonly permission: Schema.Struct<{
        readonly allowedObscurement: Schema.Struct<{
          readonly kind: Schema.Literal<"obscuredOnlyByCreature">;
          readonly creatureSizeRelationToSelf: Schema.Literal<"atLeastOneSizeLarger">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"sleepless">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"rogueSteadyAim">;
      readonly steadyAim: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"bonusAction">;
        }>;
        readonly precondition: Schema.Literal<"noMovementThisTurn">;
        readonly attackRoll: Schema.Struct<{
          readonly mode: Schema.Literal<"advantage">;
          readonly appliesTo: Schema.Literal<"nextAttackRollCurrentTurn">;
        }>;
        readonly speed: Schema.Struct<{
          readonly kind: Schema.Literal<"setToZero">;
          readonly until: Schema.Literal<"endOfCurrentTurn">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"potentCantrip">;
      readonly potentCantrip: Schema.Struct<{
        readonly triggers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly on: Schema.Literals<
              readonly ["attackMissed", "savingThrowSucceeded"]
            >;
            readonly filter: Schema.Struct<{
              readonly spellLevel: Schema.optionalKey<
                Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
              >;
              readonly target: Schema.optionalKey<
                Schema.Literals<readonly ["creature", "object"]>
              >;
            }>;
          }>
        >;
        readonly damage: Schema.Literal<"halfSpellDamageIfAny">;
        readonly additionalEffect: Schema.Literal<"none">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"classCantripDamageModifier">;
      readonly classCantripDamageModifier: Schema.Struct<{
        readonly className: Schema.Literals<
          readonly [
            "barbarian",
            "bard",
            "cleric",
            "druid",
            "fighter",
            "monk",
            "paladin",
            "ranger",
            "rogue",
            "sorcerer",
            "warlock",
            "wizard",
          ]
        >;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly improvement: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"rangeIncrease">;
                readonly atClassLevel: Schema.brand<
                  Schema.Finite,
                  "CharacterClassLevel"
                >;
                readonly minimumRangeFeet: Schema.Literal<10>;
                readonly rangeIncreaseFeet: Schema.Literal<300>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"damageTemporaryHitPoints">;
                readonly atClassLevel: Schema.brand<
                  Schema.Finite,
                  "CharacterClassLevel"
                >;
                readonly recipientRangeFeet: Schema.Literal<60>;
                readonly abilityModifierMultiplier: Schema.Literal<2>;
              }>,
            ]
          >
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"grappler">;
      readonly grappler: Schema.Struct<{
        readonly punchAndGrab: Schema.Struct<{
          readonly trigger: Schema.Literal<"attackActionUnarmedStrikeHitOnTurn">;
          readonly options: Schema.Tuple<
            readonly [Schema.Literal<"damage">, Schema.Literal<"grapple">]
          >;
          readonly usageLimit: Schema.Literal<"oncePerTurn">;
        }>;
        readonly attackAdvantage: Schema.Struct<{
          readonly mode: Schema.Literal<"advantage">;
          readonly target: Schema.Literal<"creatureGrappledByYou">;
        }>;
        readonly fastWrestler: Schema.Struct<{
          readonly movementCost: Schema.Literal<"noExtraGrappleDragCost">;
          readonly targetSize: Schema.Literal<"yourSizeOrSmaller">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"retaliationReactionAttack">;
      readonly retaliation: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"takesDamageFromCreature">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly requiresVisibleSource: Schema.Boolean;
        }>;
        readonly response: Schema.Struct<{
          readonly kind: Schema.Literal<"oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource">;
          readonly actionCost: Schema.Literal<"reaction">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"tacticalMasterReplacement">;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
      readonly replacementProperties: Schema.Tuple<
        readonly [
          Schema.Literal<"push">,
          Schema.Literal<"sap">,
          Schema.Literal<"slow">,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"lightExtraAttackDamageAbilityModifier">;
      readonly damageAbilityModifier: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Literal<"lightPropertyExtraAttackDamageRoll">;
        readonly attackWeapon: Schema.Struct<{
          readonly kind: Schema.Literal<"weaponWithLightProperty">;
        }>;
        readonly modifierSource: Schema.Literal<"attackAbilityModifier">;
        readonly appliesWhen: Schema.Literal<"notAlreadyAddingAbilityModifier">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"initiativeProficiencyAndSwap">;
      readonly initiative: Schema.Struct<{
        readonly initiativeRollBonus: Schema.Struct<{
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
        }>;
        readonly swap: Schema.Struct<{
          readonly timing: Schema.Literal<"immediatelyAfterInitiativeRoll">;
          readonly ally: Schema.Literal<"willingAllySameCombat">;
          readonly prohibitedByCondition: Schema.Literal<"incapacitated">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestNaturalOneReroll">;
      readonly reroll: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"d20TestRollIs">;
          readonly dieFace: Schema.Literal<1>;
        }>;
        readonly reroll: Schema.Struct<{
          readonly kind: Schema.Literal<"triggeringD20">;
          readonly use: Schema.Literal<"newRoll">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveSavingThrowRollMode">;
      readonly savingThrow: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"savingThrowAbilities">;
              readonly abilities: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"savingThrowAbility">;
              readonly ability: Schema.Literal<"dex">;
              readonly suppressedByCondition: Schema.Literal<"incapacitated">;
            }>;
          }>,
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"condition">;
              readonly condition: Schema.Literals<
                readonly ["poisoned", "frightened", "charmed"]
              >;
            }>;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveAbilityCheckRollMode">;
      readonly abilityCheck: Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly scope: Schema.Struct<{
          readonly kind: Schema.Literal<"endingCondition">;
          readonly condition: Schema.Literal<"grappled">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveDamageResistance">;
      readonly resistance: Schema.Struct<{
        readonly damageType: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"draconicAncestry">;
              readonly holeId: Schema.Literals<
                readonly ["species_dragonborn_draconic_ancestry_damage_type"]
              >;
              readonly value: Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly value: Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellDamageRollAbilityModifier">;
      readonly spellDamageRollAbilityModifier: Schema.Struct<{
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly spellFilter: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"dealsDamageType">;
              readonly damageType: Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"classSpellSchool">;
              readonly className: Schema.Literals<
                readonly [
                  "barbarian",
                  "bard",
                  "cleric",
                  "druid",
                  "fighter",
                  "monk",
                  "paladin",
                  "ranger",
                  "rogue",
                  "sorcerer",
                  "warlock",
                  "wizard",
                ]
              >;
              readonly school: Schema.Literals<
                readonly [
                  "abjuration",
                  "conjuration",
                  "divination",
                  "enchantment",
                  "evocation",
                  "illusion",
                  "necromancy",
                  "transmutation",
                ]
              >;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
      readonly condition: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"notWearingArmor">;
            readonly categories: Schema.Tuple<
              readonly [Schema.Literal<"heavy">]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"unarmoredUnshielded">;
          }>,
        ]
      >;
      readonly kind: Schema.Literal<"passiveSpeedBonus">;
    }>,
    Schema.Struct<{
      readonly speed: Schema.optionalKey<
        Schema.Struct<{
          readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
          readonly condition: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"notWearingArmor">;
                readonly categories: Schema.Tuple<
                  readonly [Schema.Literal<"heavy">]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unarmoredUnshielded">;
              }>,
            ]
          >;
        }>
      >;
      readonly grants: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly speedKind: Schema.Literals<readonly ["climb", "swim"]>;
          readonly feet: Schema.Struct<{
            readonly kind: Schema.Literal<"walkSpeed">;
          }>;
        }>
      >;
      readonly kind: Schema.Literal<"passiveSpeedKindGrants">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"acrobaticMovement">;
      readonly acrobaticMovement: Schema.Struct<{
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"unarmoredUnshielded">;
        }>;
        readonly timing: Schema.Literal<"onYourTurn">;
        readonly paths: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"verticalSurface">;
              readonly path: Schema.Literal<"alongVerticalSurface">;
              readonly withoutFallingDuringMovement: Schema.Literal<true>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"liquid">;
              readonly path: Schema.Literal<"acrossLiquid">;
              readonly withoutFallingDuringMovement: Schema.Literal<true>;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestDieMinimum">;
      readonly dieMinimum: Schema.Struct<{
        readonly appliesTo: Schema.Literal<"abilityCheckUsingOwnProficiency">;
        readonly minimumDieFace: Schema.Literal<10>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"monkFocusBattleOptions">;
      readonly effectSaveDc: Schema.Struct<{
        readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
        readonly base: Schema.Literal<8>;
        readonly ability: Schema.Literal<"wis">;
        readonly includesProficiencyBonus: Schema.Literal<true>;
      }>;
      readonly flurryOfBlows: Schema.Struct<{
        readonly focusPointCost: Schema.Literal<1>;
        readonly strikeCount: Schema.Literal<2>;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
      readonly patientDefense: Schema.Struct<{
        readonly freeAction: Schema.Literal<"disengage">;
        readonly focusPointCost: Schema.Literal<1>;
        readonly focusActions: Schema.Tuple<
          readonly [Schema.Literal<"disengage">, Schema.Literal<"dodge">]
        >;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
      readonly stepOfTheWind: Schema.Struct<{
        readonly freeAction: Schema.Literal<"dash">;
        readonly focusPointCost: Schema.Literal<1>;
        readonly focusActions: Schema.Tuple<
          readonly [Schema.Literal<"disengage">, Schema.Literal<"dash">]
        >;
        readonly jumpDistanceMultiplier: Schema.Struct<{
          readonly multiplier: Schema.Literal<2>;
          readonly expires: Schema.Literal<"endOfTurn">;
        }>;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"druidWildShapeKnownForm">;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly knownFormRoster: Schema.Struct<{
        readonly creatureType: Schema.Literals<
          readonly [
            "aberration",
            "beast",
            "celestial",
            "construct",
            "dragon",
            "elemental",
            "fey",
            "fiend",
            "giant",
            "humanoid",
            "monstrosity",
            "ooze",
            "plant",
            "undead",
          ]
        >;
        readonly count: Schema.Finite;
        readonly maxChallengeRating: Schema.Finite;
        readonly flySpeed: Schema.Literals<readonly ["allowed", "forbidden"]>;
      }>;
    }>,
    Schema.Struct<{
      readonly activationCost: Schema.Struct<{
        readonly kind: Schema.Literal<"bonusAction">;
      }>;
      readonly sleightOfHand: Schema.Struct<{
        readonly abilityCheck: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
          readonly skill: Schema.Literal<"sleight_of_hand">;
        }>;
        readonly operations: Schema.Tuple<
          readonly [
            Schema.Literal<"pick_lock_with_thieves_tools">,
            Schema.Literal<"disarm_trap_with_thieves_tools">,
            Schema.Literal<"pick_pocket">,
          ]
        >;
      }>;
      readonly objectUse: Schema.Struct<{
        readonly actions: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly action: Schema.Literal<"utilize">;
            }>,
            Schema.Struct<{
              readonly action: Schema.Literal<"magic">;
              readonly restrictedTo: Schema.Literal<"magicItemRequiresMagicAction">;
            }>,
          ]
        >;
      }>;
      readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"remarkableAthlete">;
      readonly remarkableAthlete: Schema.Struct<{
        readonly abilityCheck: Schema.Struct<{
          readonly kind: Schema.Literal<"rollAdvantage">;
          readonly ability: Schema.Literal<"str">;
          readonly skill: Schema.Literal<"athletics">;
        }>;
        readonly criticalHitMovement: Schema.Struct<{
          readonly trigger: Schema.Literal<"scoreCriticalHit">;
          readonly timing: Schema.Literal<"immediatelyAfterTrigger">;
          readonly distance: Schema.Struct<{
            readonly kind: Schema.Literal<"halfSpeed">;
          }>;
          readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"huntersPrey">;
      readonly huntersPrey: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"woundedTargetWeaponDamage">;
            readonly trigger: Schema.Struct<
              import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
            >;
            readonly targetPredicate: Schema.Literal<"missingAnyHitPoints">;
            readonly usageLimit: Schema.Literal<"oncePerTurn">;
            readonly damage: Schema.Struct<{
              readonly kind: Schema.Literal<"addAttackDamageDice">;
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literal<8>;
              }>;
              readonly damageType: Schema.Literal<"sameAsAttack">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"nearbyDifferentTargetSameWeaponAttack">;
            readonly trigger: Schema.Struct<
              import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
            >;
            readonly usageLimit: Schema.Literal<"oncePerTurn">;
            readonly followUpAttack: Schema.Struct<{
              readonly weapon: Schema.Literal<"sameWeapon">;
              readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
              readonly target: Schema.Struct<{
                readonly kind: Schema.Literal<"differentCreatureNearFirstTarget">;
                readonly withinFeetOfFirstTarget: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly alsoWithin: Schema.Literals<
                  readonly ["yourReach", "weaponRange"]
                >;
                readonly notAttackedThisTurn: Schema.Boolean;
              }>;
              readonly damageAbilityModifier: Schema.Literals<
                readonly ["added", "negativeOnly"]
              >;
            }>;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackRollDefense">;
      readonly selection: Schema.Literals<
        readonly [
          "opportunityAttackDisadvantage",
          "repeatAttackerAfterHitDisadvantage",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"brutalStrike">;
      readonly brutalStrike: Schema.Struct<{
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly chosenAttackRoll: Schema.Struct<{
          readonly advantageForgone: Schema.Literal<true>;
          readonly attackMustNotHaveDisadvantage: Schema.Literal<true>;
        }>;
        readonly damage: Schema.Struct<{
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<10>;
          readonly damageType: Schema.Literal<"sameAsAttack">;
        }>;
        readonly options: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly selectionId: Schema.Literal<"forceful_blow">;
              readonly effect: Schema.Struct<{
                readonly kind: Schema.Literal<"forcefulBlow">;
                readonly pushFeet: Schema.brand<Schema.Number, "MovementFeet">;
                readonly selfMovement: Schema.Struct<{
                  readonly kind: Schema.Literal<"moveTowardTargetWithoutOpportunityAttacks">;
                  readonly distance: Schema.Literal<"halfSpeed">;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly selectionId: Schema.Literal<"hamstring_blow">;
              readonly effect: Schema.Struct<{
                readonly kind: Schema.Literal<"hamstringBlow">;
                readonly deltaFeet: Schema.brand<
                  Schema.Number,
                  "MovementDeltaFeet"
                >;
                readonly stacking: Schema.Literal<"mostRecentOnly">;
                readonly expires: Schema.Literal<"startOfYourNextTurn">;
              }>;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestFeatureDie">;
      readonly d20Test: Schema.Struct<{
        readonly offeredOn: Schema.Literals<
          readonly ["failedD20Test", "anyD20Test"]
        >;
        readonly tests: Schema.NonEmptyArray<
          Schema.Literals<readonly ["abilityCheck", "savingThrow"]>
        >;
        readonly bonus: Schema.Struct<{
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<10>;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly refundSpendOnStillFailed: Schema.Boolean;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"failedSavingThrowReroll">;
      readonly savingThrow: Schema.Struct<{
        readonly trigger: Schema.Literal<"failedSavingThrow">;
        readonly reroll: Schema.Struct<{
          readonly use: Schema.Literal<"newRoll">;
          readonly bonus: Schema.Struct<{
            readonly kind: Schema.Literal<"classLevel">;
            readonly className: Schema.Literal<"fighter">;
            readonly level: Schema.brand<Schema.Number, "ClassLevel">;
          }>;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionHealingPool">;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly healingPool: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly targetSelection: Schema.Struct<{
          readonly mode: Schema.Literal<"anyNumber">;
          readonly targetKinds: Schema.Tuple<
            readonly [Schema.Literal<"creature">]
          >;
          readonly stateFilter: Schema.Tuple<
            readonly [Schema.Literal<"bloodied">]
          >;
          readonly includesSelf: Schema.Literal<true>;
        }>;
        readonly pool: Schema.Struct<{
          readonly kind: Schema.Literal<"classLevelMultiplier">;
          readonly multiplier: Schema.Literal<5>;
        }>;
        readonly perTargetCap: Schema.Literal<"halfHitPointMaximum">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionAreaSaveDamageHealing">;
      readonly damageHealing: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly area: Schema.Struct<{
          readonly origin: Schema.Struct<{
            readonly kind: Schema.Literal<"pointWithinRange">;
            readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
          readonly shape: Schema.Struct<{
            readonly kind: Schema.Literal<"sphere">;
            readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"con">;
          readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
        }>;
        readonly damage: Schema.Struct<{
          readonly targetSelection: Schema.Literal<"creaturesOfYourChoiceInArea">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Literals<readonly [2, 3, 4]>;
              readonly dieSize: Schema.Literal<6>;
            }>;
          }>;
          readonly damageType: Schema.Literal<"necrotic">;
          readonly onSuccess: Schema.Literal<"halfDamage">;
        }>;
        readonly healing: Schema.Struct<{
          readonly targetSelection: Schema.Literal<"oneCreatureOfYourChoiceInArea">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Literals<readonly [2, 3, 4]>;
              readonly dieSize: Schema.Literal<6>;
            }>;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionSaveGatedCondition">;
      readonly condition: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly targetSelection: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"visibleCreaturesWithinRange">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly count: Schema.Struct<{
                readonly kind: Schema.Literal<"abilityModifier">;
                readonly ability: Schema.Literal<"cha">;
                readonly minimum: Schema.Literal<1>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"chosenCreaturesOfTypeWithinRange">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly creatureTypes: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "aberration",
                    "beast",
                    "celestial",
                    "construct",
                    "dragon",
                    "elemental",
                    "fey",
                    "fiend",
                    "giant",
                    "humanoid",
                    "monstrosity",
                    "ooze",
                    "plant",
                    "undead",
                  ]
                >
              >;
            }>,
          ]
        >;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"wis">;
          readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
        }>;
        readonly onFail: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"frightenedOneOfMoveActionOrBonusAction">;
              readonly durationTicks: Schema.brand<
                Schema.Number,
                "ElapsedTimeTicks"
              >;
              readonly conditions: Schema.Tuple<
                readonly [Schema.Literal<"frightened">]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"frightenedIncapacitatedMovingAway">;
              readonly durationTicks: Schema.brand<
                Schema.Number,
                "ElapsedTimeTicks"
              >;
              readonly conditions: Schema.Tuple<
                readonly [
                  Schema.Literal<"frightened">,
                  Schema.Literal<"incapacitated">,
                ]
              >;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"openHandTechnique">;
      readonly technique: Schema.Struct<{
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly optional: Schema.Literal<true>;
        readonly effectSaveDc: Schema.Struct<{
          readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
          readonly base: Schema.Literal<8>;
          readonly ability: Schema.Literal<"wis">;
        }>;
        readonly effects: Schema.Struct<{
          readonly denyOpportunityAttacks: Schema.Struct<{
            readonly kind: Schema.Literal<"denyOpportunityAttacks">;
            readonly expires: Schema.Literal<"startOfTargetNextTurn">;
          }>;
          readonly pushAwayOnFailedSave: Schema.Struct<{
            readonly kind: Schema.Literal<"pushAwayOnFailedSave">;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"str">;
            }>;
            readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
          readonly applyConditionOnFailedSave: Schema.Struct<{
            readonly kind: Schema.Literal<"applyConditionOnFailedSave">;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly condition: Schema.Literal<"prone">;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"stunningStrike">;
      readonly stunningStrike: Schema.Struct<{
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly usageLimit: Schema.Literal<"oncePerTurn">;
        readonly optional: Schema.Literal<true>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly savingThrow: Schema.Struct<{
          readonly ability: Schema.Literal<"con">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"applyCondition">;
          readonly condition: Schema.Literal<"stunned">;
          readonly expires: Schema.Literal<"startOfSourceNextTurn">;
        }>;
        readonly onSuccess: Schema.Struct<{
          readonly speed: Schema.Struct<{
            readonly kind: Schema.Literal<"halve">;
            readonly expires: Schema.Literal<"startOfSourceNextTurn">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly appliesTo: Schema.Literals<
              readonly ["nextAttackRollAgainstTargetBeforeExpiration"]
            >;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"cunningStrike">;
      readonly cunningStrike: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"dealSneakAttackDamage">;
          readonly damageRiderProcedureRef: Schema.brand<
            Schema.Trimmed,
            "BattleProcedureExecutionRef"
          >;
          readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly choice: Schema.Struct<{
          readonly kind: Schema.Literal<"chooseOne">;
          readonly maxOptions: Schema.Literal<1>;
        }>;
        readonly effectSaveDc: Schema.Struct<{
          readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
          readonly base: Schema.Literal<8>;
          readonly ability: Schema.Literal<"dex">;
        }>;
        readonly options: Schema.$Array<
          Schema.Struct<{
            readonly selectionId: Schema.Literals<
              readonly ["poison", "trip", "withdraw", "stealth_attack"]
            >;
            readonly cost: Schema.Struct<{
              readonly kind: Schema.Literal<"sneakAttackDamageDice">;
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literal<6>;
            }>;
            readonly effect: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"equipmentGatedConditionSave">;
                  readonly requires: Schema.Struct<{
                    readonly kind: Schema.Literal<"equipmentOnPerson">;
                    readonly equipment: Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Literal<"poisoners_kit">;
                    }>;
                  }>;
                  readonly save: Schema.Struct<{
                    readonly ability: Schema.Literal<"con">;
                  }>;
                  readonly onFail: Schema.Struct<{
                    readonly kind: Schema.Literal<"applyCondition">;
                    readonly condition: Schema.Literal<"poisoned">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                    readonly repeatSave: Schema.Struct<{
                      readonly cadence: Schema.Literal<"endOfTargetTurn">;
                      readonly onSuccess: Schema.Literal<"endCondition">;
                    }>;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"sizeGatedConditionSave">;
                  readonly target: Schema.Struct<{
                    readonly maxSize: Schema.Literal<"large">;
                  }>;
                  readonly save: Schema.Struct<{
                    readonly ability: Schema.Literal<"dex">;
                  }>;
                  readonly onFail: Schema.Struct<{
                    readonly kind: Schema.Literal<"applyCondition">;
                    readonly condition: Schema.Literal<"prone">;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"postDamageMovement">;
                  readonly movement: Schema.Struct<{
                    readonly timing: Schema.Literal<"immediatelyAfterAttack">;
                    readonly distance: Schema.Struct<{
                      readonly kind: Schema.Literal<"halfSpeed">;
                    }>;
                    readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hideInvisibleEndSuppression">;
                  readonly prerequisite: Schema.Struct<{
                    readonly kind: Schema.Literal<"hideActionInvisibleCondition">;
                  }>;
                  readonly conditionSource: Schema.Literal<"hideAction">;
                  readonly ifTurnEndsBehindCover: Schema.Tuple<
                    readonly [
                      Schema.Literals<readonly ["threeQuarters", "total"]>,
                      Schema.Literals<readonly ["threeQuarters", "total"]>,
                    ]
                  >;
                }>,
              ]
            >;
          }>
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"cunningStrikeOptionGrant">;
      readonly optionGrant: Schema.Struct<{
        readonly sourceProcedureRef: Schema.brand<
          Schema.Trimmed,
          "BattleProcedureExecutionRef"
        >;
        readonly sourceUnitId: Schema.optionalKey<Schema.Never>;
        readonly option: Schema.Struct<{
          readonly selectionId: Schema.Literals<
            readonly ["poison", "trip", "withdraw", "stealth_attack"]
          >;
          readonly cost: Schema.Struct<{
            readonly kind: Schema.Literal<"sneakAttackDamageDice">;
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literal<6>;
          }>;
          readonly effect: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"equipmentGatedConditionSave">;
                readonly requires: Schema.Struct<{
                  readonly kind: Schema.Literal<"equipmentOnPerson">;
                  readonly equipment: Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Literal<"poisoners_kit">;
                  }>;
                }>;
                readonly save: Schema.Struct<{
                  readonly ability: Schema.Literal<"con">;
                }>;
                readonly onFail: Schema.Struct<{
                  readonly kind: Schema.Literal<"applyCondition">;
                  readonly condition: Schema.Literal<"poisoned">;
                  readonly durationTicks: Schema.brand<
                    Schema.Number,
                    "ElapsedTimeTicks"
                  >;
                  readonly repeatSave: Schema.Struct<{
                    readonly cadence: Schema.Literal<"endOfTargetTurn">;
                    readonly onSuccess: Schema.Literal<"endCondition">;
                  }>;
                }>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"sizeGatedConditionSave">;
                readonly target: Schema.Struct<{
                  readonly maxSize: Schema.Literal<"large">;
                }>;
                readonly save: Schema.Struct<{
                  readonly ability: Schema.Literal<"dex">;
                }>;
                readonly onFail: Schema.Struct<{
                  readonly kind: Schema.Literal<"applyCondition">;
                  readonly condition: Schema.Literal<"prone">;
                }>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"postDamageMovement">;
                readonly movement: Schema.Struct<{
                  readonly timing: Schema.Literal<"immediatelyAfterAttack">;
                  readonly distance: Schema.Struct<{
                    readonly kind: Schema.Literal<"halfSpeed">;
                  }>;
                  readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
                }>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"hideInvisibleEndSuppression">;
                readonly prerequisite: Schema.Struct<{
                  readonly kind: Schema.Literal<"hideActionInvisibleCondition">;
                }>;
                readonly conditionSource: Schema.Literal<"hideAction">;
                readonly ifTurnEndsBehindCover: Schema.Tuple<
                  readonly [
                    Schema.Literals<readonly ["threeQuarters", "total"]>,
                    Schema.Literals<readonly ["threeQuarters", "total"]>,
                  ]
                >;
              }>,
            ]
          >;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"paladinSacredWeapon">;
      readonly sacredWeapon: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"attack">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly target: Schema.Literal<"heldMeleeWeapon">;
        readonly duration: Schema.Struct<{
          readonly amount: Schema.Literal<10>;
          readonly unit: Schema.Literal<"minute">;
          readonly endsOn: Schema.Tuple<
            readonly [
              Schema.Literal<"useFeatureAgain">,
              Schema.Literal<"dismissNoAction">,
              Schema.Literal<"notCarryingWeapon">,
            ]
          >;
        }>;
        readonly attackRollBonus: Schema.Struct<{
          readonly kind: Schema.Literal<"abilityModifier">;
          readonly ability: Schema.Literal<"cha">;
          readonly minimum: Schema.Literal<1>;
          readonly appliesTo: Schema.Literal<"imbuedWeaponAttackRolls">;
        }>;
        readonly hitDamageTypeChoice: Schema.Tuple<
          readonly [Schema.Literal<"normal">, Schema.Literal<"radiant">]
        >;
        readonly light: Schema.Struct<{
          readonly brightRadiusFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
          readonly dimAdditionalFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
        }>;
      }>;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literals<
            readonly [
              "weaponMasteryPush",
              "weaponMasterySap",
              "weaponMasterySlow",
              "weaponMasteryTopple",
              "weaponMasteryGraze",
              "weaponMasteryVex",
            ]
          >;
          readonly trigger: Schema.Struct<
            import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weaponMasteryCleave">;
          readonly trigger: Schema.Struct<
            import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
          >;
          readonly followUpAttack: Schema.Struct<{
            readonly weapon: Schema.Literal<"sameWeapon">;
            readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
            readonly target: Schema.Struct<{
              readonly kind: Schema.Literal<"differentCreatureNearFirstTarget">;
              readonly withinFeetOfFirstTarget: Schema.brand<
                Schema.Number,
                "MovementFeet"
              >;
              readonly alsoWithin: Schema.Literals<
                readonly ["yourReach", "weaponRange"]
              >;
              readonly notAttackedThisTurn: Schema.Boolean;
            }>;
            readonly damageAbilityModifier: Schema.Literals<
              readonly ["added", "negativeOnly"]
            >;
          }>;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"weaponDamageDiceRollChoice">;
      readonly trigger: Schema.Struct<
        import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
      >;
    }>,
  ]
>;
export declare const UnitFeatureProcedureExecutionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"extraActionGrant">;
      readonly restriction: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"exclude">;
            readonly actions: Schema.NonEmptyArray<
              Schema.Literals<
                readonly [
                  "attack",
                  "dash",
                  "disengage",
                  "dodge",
                  "help",
                  "hide",
                  "influence",
                  "magic",
                  "ready",
                  "search",
                  "study",
                  "utilize",
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"allow_only">;
            readonly actions: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly action: Schema.Literal<"attack">;
                    readonly attackLimit: Schema.Struct<{
                      readonly kind: Schema.Literal<"attack_count">;
                      readonly count: Schema.Literal<1>;
                    }>;
                  }>,
                  Schema.Struct<{
                    readonly action: Schema.Literals<
                      readonly ["dash", "disengage", "hide", "utilize"]
                    >;
                  }>,
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"selfBonusActionHealing">;
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly abilityHealing: Schema.optionalKey<Schema.Never>;
          readonly flatBase: Schema.Finite;
          readonly flatPerLevel: Schema.Finite;
          readonly startingAtLevel: Schema.Finite;
          readonly className: Schema.Literals<
            readonly [
              "barbarian",
              "bard",
              "cleric",
              "druid",
              "fighter",
              "monk",
              "paladin",
              "ranger",
              "rogue",
              "sorcerer",
              "warlock",
              "wizard",
            ]
          >;
          readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selfBonusActionHealing">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literals<readonly [6, ...(8 | 10 | 12)[]]>;
          readonly abilityHealing: Schema.Struct<{
            readonly ability: Schema.Literal<"wis">;
            readonly minimum: Schema.Literal<1>;
          }>;
          readonly flatBase: Schema.optionalKey<Schema.Never>;
          readonly flatPerLevel: Schema.optionalKey<Schema.Never>;
          readonly startingAtLevel: Schema.optionalKey<Schema.Never>;
          readonly className: Schema.optionalKey<Schema.Never>;
          readonly classLevel: Schema.optionalKey<Schema.Never>;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"ongoingFeature">;
      readonly activationTrigger: Schema.Literals<
        readonly ["bonusAction", "firstAttackRoll"]
      >;
      readonly spendsUse: Schema.Boolean;
      readonly lifecycle: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"turnBoundary">;
            readonly initialExpiration: Schema.Literals<
              readonly ["startOfNextTurn", "endOfNextTurn"]
            >;
            readonly earlyEndConditions: Schema.$Array<
              Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
                  "frightened",
                  "grappled",
                  "incapacitated",
                  "invisible",
                  "paralyzed",
                  "petrified",
                  "poisoned",
                  "prone",
                  "restrained",
                  "stunned",
                  "unconscious",
                ]
              >
            >;
            readonly earlyEndArmorCategories: Schema.Union<
              readonly [
                Schema.Tuple<readonly []>,
                Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
              ]
            >;
            readonly extensionTriggers: Schema.Tuple<readonly []>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"roundExtended">;
            readonly initialExpiration: Schema.Literal<"endOfNextTurn">;
            readonly maximumDurationRounds: Schema.Finite;
            readonly earlyEndConditions: Schema.$Array<
              Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
                  "frightened",
                  "grappled",
                  "incapacitated",
                  "invisible",
                  "paralyzed",
                  "petrified",
                  "poisoned",
                  "prone",
                  "restrained",
                  "stunned",
                  "unconscious",
                ]
              >
            >;
            readonly earlyEndArmorCategories: Schema.Union<
              readonly [
                Schema.Tuple<readonly []>,
                Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
              ]
            >;
            readonly extensionTriggers: Schema.NonEmptyArray<
              Schema.Literals<
                readonly [
                  "attackRollAgainstEnemy",
                  "bonusAction",
                  "enemySavingThrow",
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixedDuration">;
            readonly maximumDurationRounds: Schema.Finite;
            readonly earlyEndConditions: Schema.$Array<
              Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
                  "frightened",
                  "grappled",
                  "incapacitated",
                  "invisible",
                  "paralyzed",
                  "petrified",
                  "poisoned",
                  "prone",
                  "restrained",
                  "stunned",
                  "unconscious",
                ]
              >
            >;
            readonly earlyEndArmorCategories: Schema.Union<
              readonly [
                Schema.Tuple<readonly []>,
                Schema.Tuple<readonly [Schema.Literal<"heavy">]>,
              ]
            >;
            readonly extensionTriggers: Schema.Tuple<readonly []>;
            readonly endsAtWill: Schema.Boolean;
          }>,
        ]
      >;
      readonly concentrationEffect: Schema.optionalKey<
        Schema.Literal<"breakAndPrevent">
      >;
      readonly actionRestrictions: Schema.$Array<
        Schema.Literal<"spellcasting">
      >;
      readonly rollModifiers: Schema.$Array<
        Schema.Struct<{
          readonly mode: Schema.Literals<
            readonly ["normal", "advantage", "disadvantage"]
          >;
          readonly affects: Schema.Literals<
            readonly ["selfRoll", "rollsAgainstSelf"]
          >;
          readonly on: Schema.Literal<"attackRoll">;
          readonly abilityFilter: Schema.optionalKey<
            Schema.$Array<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >
          >;
        }>
      >;
      readonly spellModifiers: Schema.$Array<
        Schema.Struct<{
          readonly sourceClassName: Schema.Literals<
            readonly [
              "barbarian",
              "bard",
              "cleric",
              "druid",
              "fighter",
              "monk",
              "paladin",
              "ranger",
              "rogue",
              "sorcerer",
              "warlock",
              "wizard",
            ]
          >;
          readonly saveDcBonus: Schema.Finite;
          readonly attackRollMode: Schema.Literals<
            readonly ["normal", "advantage", "disadvantage"]
          >;
        }>
      >;
      readonly damageModifiers: Schema.$Array<
        Schema.Struct<{
          readonly amount: Schema.Finite;
          readonly abilityFilter: Schema.optionalKey<
            Schema.$Array<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >
          >;
          readonly weaponUsageFilter: Schema.optionalKey<
            Schema.Literals<readonly ["melee", "ranged"]>
          >;
        }>
      >;
      readonly resistances: Schema.$Array<
        Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >
      >;
      readonly speedGrants: Schema.$Array<
        Schema.Struct<{
          readonly speedKind: Schema.Literals<readonly ["fly"]>;
          readonly speed: Schema.Literal<"equalToSpeed">;
        }>
      >;
      readonly sizeSetting: Schema.optionalKey<
        Schema.Struct<{
          readonly size: Schema.Literals<
            readonly ["tiny", "small", "medium", "large", "huge", "gargantuan"]
          >;
        }>
      >;
      readonly abilityCheckRollModes: Schema.$Array<
        Schema.Struct<{
          readonly mode: Schema.Literals<
            readonly ["normal", "advantage", "disadvantage"]
          >;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
        }>
      >;
      readonly speedBonuses: Schema.$Array<
        Schema.Struct<{
          readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
        }>
      >;
      readonly wildShapeRetention: Schema.Literals<
        readonly ["retained", "setAside"]
      >;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageRider">;
          readonly optional: Schema.Literal<true>;
          readonly usageLimit: Schema.Literal<"oncePerTurn">;
          readonly trigger: Schema.Struct<
            import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
          >;
          readonly eligibility: Schema.Literals<
            readonly [
              "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage",
              "anyMatchingHit",
            ]
          >;
          readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
          readonly dice: Schema.Struct<{
            readonly kind: Schema.Literal<"classLevelTable">;
            readonly dieSize: Schema.Finite;
            readonly diceByLevel: Schema.$Array<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly count: Schema.Finite;
              }>
            >;
          }>;
          readonly damageType: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"sameAsAttack">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"chosenAtHit">;
                readonly options: Schema.TupleWithRest<
                  Schema.Tuple<
                    readonly [
                      Schema.Literals<
                        readonly [
                          "bludgeoning",
                          "piercing",
                          "slashing",
                          "acid",
                          "cold",
                          "fire",
                          "force",
                          "lightning",
                          "necrotic",
                          "poison",
                          "psychic",
                          "radiant",
                          "thunder",
                        ]
                      >,
                      Schema.Literals<
                        readonly [
                          "bludgeoning",
                          "piercing",
                          "slashing",
                          "acid",
                          "cold",
                          "fire",
                          "force",
                          "lightning",
                          "necrotic",
                          "poison",
                          "psychic",
                          "radiant",
                          "thunder",
                        ]
                      >,
                    ]
                  >,
                  readonly [
                    Schema.Literals<
                      readonly [
                        "bludgeoning",
                        "piercing",
                        "slashing",
                        "acid",
                        "cold",
                        "fire",
                        "force",
                        "lightning",
                        "necrotic",
                        "poison",
                        "psychic",
                        "radiant",
                        "thunder",
                      ]
                    >,
                  ]
                >;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackDamageRider">;
          readonly optional: Schema.Literal<false>;
          readonly usageLimit: Schema.Literal<"oncePerTurn">;
          readonly trigger: Schema.Struct<
            import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
          >;
          readonly prerequisite: Schema.Literal<"rageActiveAndRecklessAttackUsedThisTurn">;
          readonly hitLimit: Schema.Literal<"firstTargetHitThisTurn">;
          readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
          readonly dice: Schema.Struct<{
            readonly kind: Schema.Literal<"rageDamageBonus">;
            readonly dieSize: Schema.Literal<6>;
          }>;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"saveDamageReplacement">;
      readonly ability: Schema.Literal<"dex">;
      readonly requiredSuccessDamage: Schema.Literal<"half">;
      readonly onSuccess: Schema.Literal<"none">;
      readonly onFail: Schema.Literal<"half">;
      readonly suppressedByCondition: Schema.Literal<"incapacitated">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"reactionRollOrDamageReduction">;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly modifiers: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"attackRollReduction">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly requiresVisibleCreature: Schema.Literal<true>;
              readonly reduction: Schema.Struct<{
                readonly kind: Schema.Literal<"resourceDie">;
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
                readonly flatModifier: Schema.Literal<0>;
                readonly spends: Schema.Struct<{
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                  readonly amount: Schema.Literal<1>;
                  readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"abilityCheckReduction">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly requiresVisibleCreature: Schema.Literal<true>;
              readonly reduction: Schema.Struct<{
                readonly kind: Schema.Literal<"resourceDie">;
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
                readonly flatModifier: Schema.Literal<0>;
                readonly spends: Schema.Struct<{
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                  readonly amount: Schema.Literal<1>;
                  readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"attackDamageRollReduction">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly requiresVisibleCreature: Schema.Literal<true>;
              readonly reduction: Schema.Struct<{
                readonly kind: Schema.Literal<"resourceDie">;
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
                readonly flatModifier: Schema.Literal<0>;
                readonly spends: Schema.Struct<{
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                  readonly amount: Schema.Literal<1>;
                  readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"attackDamageReduction">;
              readonly requiresVisibleAttacker: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly damageFilter: Schema.optionalKey<Schema.Never>;
              readonly reduction: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"halfDamage">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
                    readonly dieSize: Schema.Literal<10>;
                    readonly ability: Schema.Literal<"dex">;
                  }>,
                ]
              >;
              readonly damageIncludes: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >
                >
              >;
              readonly acceptsAnyDamageType: Schema.optionalKey<Schema.Never>;
              readonly zeroDamageRedirect: Schema.optionalKey<Schema.Never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"attackDamageReduction">;
              readonly requiresVisibleAttacker: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly damageFilter: Schema.optionalKey<Schema.Never>;
              readonly reduction: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"halfDamage">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
                    readonly dieSize: Schema.Literal<10>;
                    readonly ability: Schema.Literal<"dex">;
                  }>,
                ]
              >;
              readonly damageIncludes: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >
                >
              >;
              readonly acceptsAnyDamageType: Schema.optionalKey<Schema.Never>;
              readonly zeroDamageRedirect: Schema.Struct<{
                readonly spends: Schema.Struct<{
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                  readonly amount: Schema.Literal<1>;
                  readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
                }>;
                readonly save: Schema.Struct<{
                  readonly ability: Schema.Literal<"dex">;
                  readonly dc: Schema.Struct<{
                    readonly kind: Schema.Literal<"abilityPlusProficiency">;
                    readonly base: Schema.Literal<8>;
                    readonly ability: Schema.Literal<"wis">;
                  }>;
                }>;
                readonly damage: Schema.Struct<{
                  readonly dice: Schema.Struct<{
                    readonly dice: Schema.Literal<2>;
                    readonly dieSize: Schema.Literals<
                      readonly [4, 6, 8, 10, 12]
                    >;
                  }>;
                  readonly ability: Schema.Literal<"dex">;
                  readonly damageType: Schema.Literal<"sameTypeDealtByAttack">;
                }>;
                readonly targetGate: Schema.Struct<{
                  readonly melee: Schema.Literal<"visibleWithin5Feet">;
                  readonly ranged: Schema.Literal<"visibleWithin60FeetWithoutTotalCover">;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"attackDamageReduction">;
              readonly requiresVisibleAttacker: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly damageFilter: Schema.optionalKey<Schema.Never>;
              readonly reduction: Schema.Struct<{
                readonly kind: Schema.Literal<"dicePlusAbilityModifierPlusClassLevel">;
                readonly dieSize: Schema.Literal<10>;
                readonly ability: Schema.Literal<"dex">;
              }>;
              readonly damageIncludes: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "bludgeoning",
                    "piercing",
                    "slashing",
                    "acid",
                    "cold",
                    "fire",
                    "force",
                    "lightning",
                    "necrotic",
                    "poison",
                    "psychic",
                    "radiant",
                    "thunder",
                  ]
                >
              >;
              readonly acceptsAnyDamageType: Schema.Literal<true>;
              readonly zeroDamageRedirect: Schema.Struct<{
                readonly spends: Schema.Struct<{
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                  readonly amount: Schema.Literal<1>;
                  readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
                }>;
                readonly save: Schema.Struct<{
                  readonly ability: Schema.Literal<"dex">;
                  readonly dc: Schema.Struct<{
                    readonly kind: Schema.Literal<"abilityPlusProficiency">;
                    readonly base: Schema.Literal<8>;
                    readonly ability: Schema.Literal<"wis">;
                  }>;
                }>;
                readonly damage: Schema.Struct<{
                  readonly dice: Schema.Struct<{
                    readonly dice: Schema.Literal<2>;
                    readonly dieSize: Schema.Literals<
                      readonly [4, 6, 8, 10, 12]
                    >;
                  }>;
                  readonly ability: Schema.Literal<"dex">;
                  readonly damageType: Schema.Literal<"sameTypeDealtByAttack">;
                }>;
                readonly targetGate: Schema.Struct<{
                  readonly melee: Schema.Literal<"visibleWithin5Feet">;
                  readonly ranged: Schema.Literal<"visibleWithin60FeetWithoutTotalCover">;
                }>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fallDamageReduction">;
              readonly reduction: Schema.Struct<{
                readonly kind: Schema.Literal<"classLevelMultiplier">;
                readonly multiplier: Schema.Literal<5>;
              }>;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveArmorClassBonus">;
      readonly armorClass: Schema.Struct<{
        readonly bonus: Schema.Literal<1>;
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"wearingArmor">;
          readonly categories: Schema.Tuple<
            readonly [
              Schema.Literal<"light">,
              Schema.Literal<"medium">,
              Schema.Literal<"heavy">,
            ]
          >;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveRangedAttackRollBonus">;
      readonly attackRoll: Schema.Struct<{
        readonly bonus: Schema.Literal<2>;
        readonly weaponFilter: Schema.Struct<{
          readonly kind: Schema.Literal<"weaponCategory">;
          readonly category: Schema.Literal<"ranged">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"initiativeProficiencyAndSwap">;
      readonly initiative: Schema.Struct<{
        readonly initiativeRollBonus: Schema.Struct<{
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
        }>;
        readonly swap: Schema.Struct<{
          readonly timing: Schema.Literal<"immediatelyAfterInitiativeRoll">;
          readonly ally: Schema.Literal<"willingAllySameCombat">;
          readonly prohibitedByCondition: Schema.Literal<"incapacitated">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackRollMissToHitReplacement">;
      readonly replacement: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Literal<"missWithAttackRoll">;
        readonly effect: Schema.Literal<"replaceMissWithHit">;
        readonly resetCadence: Schema.Literal<"startOfNextTurn">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackActionAreaSaveDamageReplacement">;
      readonly breath: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"replaceAttack">;
        }>;
        readonly resource: Schema.Struct<{
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
          readonly resetCadence: Schema.Literal<"longRest">;
        }>;
        readonly area: Schema.Struct<{
          readonly origin: Schema.Struct<{
            readonly kind: Schema.Literal<"self">;
          }>;
          readonly shapeChoice: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"cone">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"line">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
            ]
          >;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
          readonly dc: Schema.Struct<{
            readonly kind: Schema.Literal<"innate">;
            readonly base: Schema.Literal<8>;
            readonly ability: Schema.Literal<"con">;
          }>;
        }>;
        readonly damage: Schema.Struct<{
          readonly damageType: Schema.Struct<{
            readonly kind: Schema.Literal<"draconicAncestry">;
            readonly holeId: Schema.Literal<"species_dragonborn_draconic_ancestry_damage_type">;
            readonly value: Schema.Literals<
              readonly ["acid", "cold", "fire", "lightning", "poison"]
            >;
          }>;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"characterLevelDice">;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literal<10>;
            }>;
            readonly tiers: Schema.Tuple<
              readonly [
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<5>;
                  readonly dice: Schema.Literal<2>;
                }>,
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<11>;
                  readonly dice: Schema.Literal<3>;
                }>,
                Schema.Struct<{
                  readonly atLevel: Schema.Literal<17>;
                  readonly dice: Schema.Literal<4>;
                }>,
              ]
            >;
          }>;
          readonly onSuccess: Schema.Literal<"halfDamage">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestNaturalOneReroll">;
      readonly reroll: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"d20TestRollIs">;
          readonly dieFace: Schema.Literal<1>;
        }>;
        readonly reroll: Schema.Struct<{
          readonly kind: Schema.Literal<"triggeringD20">;
          readonly use: Schema.Literal<"newRoll">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveSavingThrowRollMode">;
      readonly savingThrow: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"savingThrowAbilities">;
              readonly abilities: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"savingThrowAbility">;
              readonly ability: Schema.Literal<"dex">;
              readonly suppressedByCondition: Schema.Literal<"incapacitated">;
            }>;
          }>,
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly scope: Schema.Struct<{
              readonly kind: Schema.Literal<"condition">;
              readonly condition: Schema.Literals<
                readonly ["poisoned", "frightened", "charmed"]
              >;
            }>;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveAbilityCheckRollMode">;
      readonly abilityCheck: Schema.Struct<{
        readonly mode: Schema.Literal<"advantage">;
        readonly scope: Schema.Struct<{
          readonly kind: Schema.Literal<"endingCondition">;
          readonly condition: Schema.Literal<"grappled">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveSpeedBonus">;
      readonly speed: Schema.Struct<{
        readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
        readonly condition: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"notWearingArmor">;
              readonly categories: Schema.Tuple<
                readonly [Schema.Literal<"heavy">]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unarmoredUnshielded">;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"passiveSpeedKindGrants">;
      readonly speedKindGrants: Schema.Struct<{
        readonly speed: Schema.optionalKey<
          Schema.Struct<{
            readonly deltaFeet: Schema.brand<
              Schema.Number,
              "MovementDeltaFeet"
            >;
            readonly condition: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"notWearingArmor">;
                  readonly categories: Schema.Tuple<
                    readonly [Schema.Literal<"heavy">]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unarmoredUnshielded">;
                }>,
              ]
            >;
          }>
        >;
        readonly grants: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly speedKind: Schema.Literals<readonly ["climb", "swim"]>;
            readonly feet: Schema.Struct<{
              readonly kind: Schema.Literal<"walkSpeed">;
            }>;
          }>
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"acrobaticMovement">;
      readonly acrobaticMovement: Schema.Struct<{
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"unarmoredUnshielded">;
        }>;
        readonly timing: Schema.Literal<"onYourTurn">;
        readonly paths: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"verticalSurface">;
              readonly path: Schema.Literal<"alongVerticalSurface">;
              readonly withoutFallingDuringMovement: Schema.Literal<true>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"liquid">;
              readonly path: Schema.Literal<"acrossLiquid">;
              readonly withoutFallingDuringMovement: Schema.Literal<true>;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestDieMinimum">;
      readonly dieMinimum: Schema.Struct<{
        readonly appliesTo: Schema.Literal<"abilityCheckUsingOwnProficiency">;
        readonly minimumDieFace: Schema.Literal<10>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"monkFocusBattleOptions">;
      readonly effectSaveDc: Schema.Struct<{
        readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
        readonly base: Schema.Literal<8>;
        readonly ability: Schema.Literal<"wis">;
        readonly includesProficiencyBonus: Schema.Literal<true>;
      }>;
      readonly flurryOfBlows: Schema.Struct<{
        readonly focusPointCost: Schema.Literal<1>;
        readonly strikeCount: Schema.Literal<2>;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
      readonly patientDefense: Schema.Struct<{
        readonly freeAction: Schema.Literal<"disengage">;
        readonly focusPointCost: Schema.Literal<1>;
        readonly focusActions: Schema.Tuple<
          readonly [Schema.Literal<"disengage">, Schema.Literal<"dodge">]
        >;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
      readonly stepOfTheWind: Schema.Struct<{
        readonly freeAction: Schema.Literal<"dash">;
        readonly focusPointCost: Schema.Literal<1>;
        readonly focusActions: Schema.Tuple<
          readonly [Schema.Literal<"disengage">, Schema.Literal<"dash">]
        >;
        readonly jumpDistanceMultiplier: Schema.Struct<{
          readonly multiplier: Schema.Literal<2>;
          readonly expires: Schema.Literal<"endOfTurn">;
        }>;
        readonly displayName: Schema.optionalKey<Schema.Never>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"creatureSpaceMovementPermission">;
      readonly permission: Schema.Struct<{
        readonly moveThrough: Schema.Struct<{
          readonly kind: Schema.Literal<"occupiedCreatureSpace">;
          readonly creatureSizeRelationToSelf: Schema.Literal<"larger">;
        }>;
        readonly canStopInOccupiedSpace: Schema.Literal<false>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"hideActionObscurementPermission">;
      readonly permission: Schema.Struct<{
        readonly allowedObscurement: Schema.Struct<{
          readonly kind: Schema.Literal<"obscuredOnlyByCreature">;
          readonly creatureSizeRelationToSelf: Schema.Literal<"atLeastOneSizeLarger">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"weaponDamageDiceRollChoice">;
      readonly damageDiceChoice: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly usageLimit: Schema.Literal<"oncePerTurn">;
        readonly diceScope: Schema.Literal<"weaponDamageDice">;
        readonly choose: Schema.Literal<"eitherRoll">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackDamageDieFloor">;
      readonly damageDieFloor: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Literal<"attackDamageRoll">;
        readonly attackWeapon: Schema.Struct<{
          readonly kind: Schema.Literal<"meleeWeaponHeldWithTwoHands">;
          readonly propertyGate: Schema.Literal<"twoHandedOrVersatile">;
        }>;
        readonly dieScope: Schema.Literal<"attackDamageDice">;
        readonly minimumResult: Schema.Literal<3>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"lightExtraAttackDamageAbilityModifier">;
      readonly damageAbilityModifier: Schema.Struct<{
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Literal<"lightPropertyExtraAttackDamageRoll">;
        readonly attackWeapon: Schema.Struct<{
          readonly kind: Schema.Literal<"weaponWithLightProperty">;
        }>;
        readonly modifierSource: Schema.Literal<"attackAbilityModifier">;
        readonly appliesWhen: Schema.Literal<"notAlreadyAddingAbilityModifier">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"martialArtsAttackProjection">;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly martialArts: Schema.Struct<{
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"unarmoredUnshieldedOnlyMonkWeapons">;
        }>;
        readonly bonusActionAttack: Schema.Struct<{
          readonly kind: Schema.Literal<"unarmedStrike">;
        }>;
        readonly damageReplacement: Schema.Struct<{
          readonly scope: Schema.Literal<"unarmedOrMonkWeapon">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literals<readonly [6, 8, 10, 12]>;
        }>;
        readonly abilitySubstitution: Schema.Struct<{
          readonly use: Schema.Literal<"dex">;
          readonly replaces: Schema.Literal<"str">;
          readonly on: Schema.Tuple<
            readonly [
              Schema.Literal<"attackRoll">,
              Schema.Literal<"damageRoll">,
              Schema.Literal<"unarmedStrikeSaveDc">,
            ]
          >;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bardicInspirationGrant">;
      readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
      readonly durationTicks: Schema.brand<Schema.Number, "ElapsedTimeTicks">;
      readonly spends: Schema.Struct<{
        readonly resourcePoolRef: Schema.brand<
          Schema.Trimmed,
          "BattleResourcePoolExecutionRef"
        >;
        readonly amount: Schema.Literal<1>;
        readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"druidWildShapeKnownForm">;
      readonly classLevel: Schema.brand<Schema.Number, "ClassLevel">;
      readonly knownFormRoster: Schema.Struct<{
        readonly creatureType: Schema.Literals<
          readonly [
            "aberration",
            "beast",
            "celestial",
            "construct",
            "dragon",
            "elemental",
            "fey",
            "fiend",
            "giant",
            "humanoid",
            "monstrosity",
            "ooze",
            "plant",
            "undead",
          ]
        >;
        readonly count: Schema.Finite;
        readonly maxChallengeRating: Schema.Finite;
        readonly flySpeed: Schema.Literals<readonly ["allowed", "forbidden"]>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attackActionAttackCountScaling">;
      readonly additionalAttacks: Schema.Literals<readonly [1, 2, 3]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"zeroHitPointReplacement">;
      readonly optional: Schema.Literal<true>;
      readonly trigger: Schema.Literal<"reducedToZeroHitPointsNotKilledOutright">;
      readonly replacementHp: Schema.Literal<1>;
      readonly resetCadence: Schema.Literal<"longRest">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionDashTemporaryHitPoints">;
      readonly dashTemporaryHitPoints: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"bonusAction">;
          readonly action: Schema.Literal<"dash">;
        }>;
        readonly temporaryHitPoints: Schema.Struct<{
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
        }>;
        readonly resource: Schema.Struct<{
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"proficiencyBonus">;
          }>;
          readonly resetCadence: Schema.Literal<"shortOrLongRest">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"d20TestFeatureDie">;
      readonly d20Test: Schema.Struct<{
        readonly offeredOn: Schema.Literals<
          readonly ["failedD20Test", "anyD20Test"]
        >;
        readonly tests: Schema.NonEmptyArray<
          Schema.Literals<readonly ["abilityCheck", "savingThrow"]>
        >;
        readonly bonus: Schema.Struct<{
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<10>;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly refundSpendOnStillFailed: Schema.Boolean;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"failedSavingThrowReroll">;
      readonly savingThrow: Schema.Struct<{
        readonly trigger: Schema.Literal<"failedSavingThrow">;
        readonly reroll: Schema.Struct<{
          readonly use: Schema.Literal<"newRoll">;
          readonly bonus: Schema.Struct<{
            readonly kind: Schema.Literal<"classLevel">;
            readonly className: Schema.Literal<"fighter">;
            readonly level: Schema.brand<Schema.Number, "ClassLevel">;
          }>;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellSlotHealingModifier">;
      readonly healingModifier: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"casterSpellSlotRestoresHitPoints">;
          readonly timing: Schema.Literal<"turnSpellIsCast">;
        }>;
        readonly appliesTo: Schema.Literal<"eachCreatureHealedBySpell">;
        readonly bonus: Schema.Struct<{
          readonly kind: Schema.Literal<"flatPlusSpellSlotLevel">;
          readonly flat: Schema.Literal<2>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellSlotHealingCasterRecovery">;
      readonly flatHealing: Schema.Literal<2>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionHealingPool">;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly healingPool: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly targetSelection: Schema.Struct<{
          readonly mode: Schema.Literal<"anyNumber">;
          readonly targetKinds: Schema.Tuple<
            readonly [Schema.Literal<"creature">]
          >;
          readonly stateFilter: Schema.Tuple<
            readonly [Schema.Literal<"bloodied">]
          >;
          readonly includesSelf: Schema.Literal<true>;
        }>;
        readonly pool: Schema.Struct<{
          readonly kind: Schema.Literal<"classLevelMultiplier">;
          readonly multiplier: Schema.Literal<5>;
        }>;
        readonly perTargetCap: Schema.Literal<"halfHitPointMaximum">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionAreaSaveDamageHealing">;
      readonly damageHealing: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly area: Schema.Struct<{
          readonly origin: Schema.Struct<{
            readonly kind: Schema.Literal<"pointWithinRange">;
            readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
          readonly shape: Schema.Struct<{
            readonly kind: Schema.Literal<"sphere">;
            readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"con">;
          readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
        }>;
        readonly damage: Schema.Struct<{
          readonly targetSelection: Schema.Literal<"creaturesOfYourChoiceInArea">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Literals<readonly [2, 3, 4]>;
              readonly dieSize: Schema.Literal<6>;
            }>;
          }>;
          readonly damageType: Schema.Literal<"necrotic">;
          readonly onSuccess: Schema.Literal<"halfDamage">;
        }>;
        readonly healing: Schema.Struct<{
          readonly targetSelection: Schema.Literal<"oneCreatureOfYourChoiceInArea">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Literals<readonly [2, 3, 4]>;
              readonly dieSize: Schema.Literal<6>;
            }>;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magicActionSaveGatedCondition">;
      readonly condition: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly targetSelection: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"visibleCreaturesWithinRange">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly count: Schema.Struct<{
                readonly kind: Schema.Literal<"abilityModifier">;
                readonly ability: Schema.Literal<"cha">;
                readonly minimum: Schema.Literal<1>;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"chosenCreaturesOfTypeWithinRange">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly creatureTypes: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "aberration",
                    "beast",
                    "celestial",
                    "construct",
                    "dragon",
                    "elemental",
                    "fey",
                    "fiend",
                    "giant",
                    "humanoid",
                    "monstrosity",
                    "ooze",
                    "plant",
                    "undead",
                  ]
                >
              >;
            }>,
          ]
        >;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"wis">;
          readonly dc: Schema.Literal<"classSpellcastingSpellSaveDc">;
        }>;
        readonly onFail: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"frightenedOneOfMoveActionOrBonusAction">;
              readonly durationTicks: Schema.brand<
                Schema.Number,
                "ElapsedTimeTicks"
              >;
              readonly conditions: Schema.Tuple<
                readonly [Schema.Literal<"frightened">]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"frightenedIncapacitatedMovingAway">;
              readonly durationTicks: Schema.brand<
                Schema.Number,
                "ElapsedTimeTicks"
              >;
              readonly conditions: Schema.Tuple<
                readonly [
                  Schema.Literal<"frightened">,
                  Schema.Literal<"incapacitated">,
                ]
              >;
            }>,
          ]
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"enemyZeroHitPointTemporaryHitPoints">;
      readonly className: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly temporaryHitPoints: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"enemyReducedToZeroHitPoints">;
          readonly bySelf: Schema.Literal<true>;
          readonly byOtherWithinFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
        }>;
        readonly amount: Schema.Struct<{
          readonly kind: Schema.Literal<"abilityModifierPlusClassLevel">;
          readonly ability: Schema.Literal<"cha">;
          readonly minimum: Schema.Literal<1>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
      readonly actionEconomy: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"bonusAction">;
        }>;
        readonly sleightOfHand: Schema.Struct<{
          readonly abilityCheck: Schema.Struct<{
            readonly ability: Schema.Literal<"dex">;
            readonly skill: Schema.Literal<"sleight_of_hand">;
          }>;
          readonly operations: Schema.Tuple<
            readonly [
              Schema.Literal<"pick_lock_with_thieves_tools">,
              Schema.Literal<"disarm_trap_with_thieves_tools">,
              Schema.Literal<"pick_pocket">,
            ]
          >;
        }>;
        readonly objectUse: Schema.Struct<{
          readonly actions: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly action: Schema.Literal<"utilize">;
              }>,
              Schema.Struct<{
                readonly action: Schema.Literal<"magic">;
                readonly restrictedTo: Schema.Literal<"magicItemRequiresMagicAction">;
              }>,
            ]
          >;
        }>;
        readonly kind: Schema.Literal<"bonusActionDelegatedStandardActions">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"remarkableAthlete">;
      readonly remarkableAthlete: Schema.Struct<{
        readonly abilityCheck: Schema.Struct<{
          readonly kind: Schema.Literal<"rollAdvantage">;
          readonly ability: Schema.Literal<"str">;
          readonly skill: Schema.Literal<"athletics">;
        }>;
        readonly criticalHitMovement: Schema.Struct<{
          readonly trigger: Schema.Literal<"scoreCriticalHit">;
          readonly timing: Schema.Literal<"immediatelyAfterTrigger">;
          readonly distance: Schema.Struct<{
            readonly kind: Schema.Literal<"halfSpeed">;
          }>;
          readonly opportunityAttacks: Schema.Literal<"doesNotProvoke">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"openHandTechnique">;
      readonly technique: Schema.Struct<{
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly optional: Schema.Literal<true>;
        readonly effectSaveDc: Schema.Struct<{
          readonly kind: Schema.Literal<"classFeatureAbilitySaveDc">;
          readonly base: Schema.Literal<8>;
          readonly ability: Schema.Literal<"wis">;
        }>;
        readonly effects: Schema.Struct<{
          readonly denyOpportunityAttacks: Schema.Struct<{
            readonly kind: Schema.Literal<"denyOpportunityAttacks">;
            readonly expires: Schema.Literal<"startOfTargetNextTurn">;
          }>;
          readonly pushAwayOnFailedSave: Schema.Struct<{
            readonly kind: Schema.Literal<"pushAwayOnFailedSave">;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"str">;
            }>;
            readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>;
          readonly applyConditionOnFailedSave: Schema.Struct<{
            readonly kind: Schema.Literal<"applyConditionOnFailedSave">;
            readonly save: Schema.Struct<{
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly condition: Schema.Literal<"prone">;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"stunningStrike">;
      readonly stunningStrike: Schema.Struct<{
        readonly trigger: Schema.Struct<
          import("./attack-outcome-codecs.ts").AttackOutcomeTriggerExecutionFieldSchemas
        >;
        readonly usageLimit: Schema.Literal<"oncePerTurn">;
        readonly optional: Schema.Literal<true>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly savingThrow: Schema.Struct<{
          readonly ability: Schema.Literal<"con">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"applyCondition">;
          readonly condition: Schema.Literal<"stunned">;
          readonly expires: Schema.Literal<"startOfSourceNextTurn">;
        }>;
        readonly onSuccess: Schema.Struct<{
          readonly speed: Schema.Struct<{
            readonly kind: Schema.Literal<"halve">;
            readonly expires: Schema.Literal<"startOfSourceNextTurn">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly appliesTo: Schema.Literals<
              readonly ["nextAttackRollAgainstTargetBeforeExpiration"]
            >;
          }>;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"paladinSacredWeapon">;
      readonly sacredWeapon: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standardAction">;
          readonly action: Schema.Literal<"attack">;
        }>;
        readonly spends: Schema.Struct<{
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
          readonly amount: Schema.Literal<1>;
          readonly resourceUnitId: Schema.optionalKey<Schema.Never>;
        }>;
        readonly target: Schema.Literal<"heldMeleeWeapon">;
        readonly duration: Schema.Struct<{
          readonly amount: Schema.Literal<10>;
          readonly unit: Schema.Literal<"minute">;
          readonly endsOn: Schema.Tuple<
            readonly [
              Schema.Literal<"useFeatureAgain">,
              Schema.Literal<"dismissNoAction">,
              Schema.Literal<"notCarryingWeapon">,
            ]
          >;
        }>;
        readonly attackRollBonus: Schema.Struct<{
          readonly kind: Schema.Literal<"abilityModifier">;
          readonly ability: Schema.Literal<"cha">;
          readonly minimum: Schema.Literal<1>;
          readonly appliesTo: Schema.Literal<"imbuedWeaponAttackRolls">;
        }>;
        readonly hitDamageTypeChoice: Schema.Tuple<
          readonly [Schema.Literal<"normal">, Schema.Literal<"radiant">]
        >;
        readonly light: Schema.Struct<{
          readonly brightRadiusFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
          readonly dimAdditionalFeet: Schema.brand<
            Schema.Number,
            "MovementFeet"
          >;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"rogueSteadyAim">;
      readonly steadyAim: Schema.Struct<{
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"bonusAction">;
        }>;
        readonly precondition: Schema.Literal<"noMovementThisTurn">;
        readonly attackRoll: Schema.Struct<{
          readonly mode: Schema.Literal<"advantage">;
          readonly appliesTo: Schema.Literal<"nextAttackRollCurrentTurn">;
        }>;
        readonly speed: Schema.Struct<{
          readonly kind: Schema.Literal<"setToZero">;
          readonly until: Schema.Literal<"endOfCurrentTurn">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"potentCantrip">;
      readonly potentCantrip: Schema.Struct<{
        readonly triggers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly on: Schema.Literals<
              readonly ["attackMissed", "savingThrowSucceeded"]
            >;
            readonly filter: Schema.Struct<{
              readonly spellLevel: Schema.optionalKey<
                Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
              >;
              readonly target: Schema.optionalKey<
                Schema.Literals<readonly ["creature", "object"]>
              >;
            }>;
          }>
        >;
        readonly damage: Schema.Literal<"halfSpellDamageIfAny">;
        readonly additionalEffect: Schema.Literal<"none">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"classCantripDamageModifier">;
      readonly classCantripDamageModifier: Schema.Struct<{
        readonly className: Schema.Literals<
          readonly [
            "barbarian",
            "bard",
            "cleric",
            "druid",
            "fighter",
            "monk",
            "paladin",
            "ranger",
            "rogue",
            "sorcerer",
            "warlock",
            "wizard",
          ]
        >;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly improvement: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"rangeIncrease">;
                readonly atClassLevel: Schema.brand<
                  Schema.Finite,
                  "CharacterClassLevel"
                >;
                readonly minimumRangeFeet: Schema.Literal<10>;
                readonly rangeIncreaseFeet: Schema.Literal<300>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"damageTemporaryHitPoints">;
                readonly atClassLevel: Schema.brand<
                  Schema.Finite,
                  "CharacterClassLevel"
                >;
                readonly recipientRangeFeet: Schema.Literal<60>;
                readonly abilityModifierMultiplier: Schema.Literal<2>;
              }>,
            ]
          >
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"grappler">;
      readonly grappler: Schema.Struct<{
        readonly punchAndGrab: Schema.Struct<{
          readonly trigger: Schema.Literal<"attackActionUnarmedStrikeHitOnTurn">;
          readonly options: Schema.Tuple<
            readonly [Schema.Literal<"damage">, Schema.Literal<"grapple">]
          >;
          readonly usageLimit: Schema.Literal<"oncePerTurn">;
        }>;
        readonly attackAdvantage: Schema.Struct<{
          readonly mode: Schema.Literal<"advantage">;
          readonly target: Schema.Literal<"creatureGrappledByYou">;
        }>;
        readonly fastWrestler: Schema.Struct<{
          readonly movementCost: Schema.Literal<"noExtraGrappleDragCost">;
          readonly targetSize: Schema.Literal<"yourSizeOrSmaller">;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"retaliationReactionAttack">;
      readonly retaliation: Schema.Struct<{
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"takesDamageFromCreature">;
          readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
          readonly requiresVisibleSource: Schema.Boolean;
        }>;
        readonly response: Schema.Struct<{
          readonly kind: Schema.Literal<"oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource">;
          readonly actionCost: Schema.Literal<"reaction">;
        }>;
      }>;
    }>,
  ]
>;
