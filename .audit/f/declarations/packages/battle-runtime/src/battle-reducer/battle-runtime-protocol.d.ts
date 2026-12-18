import type { RuntimeActionResource } from "@dnd/shared-algebras/action-economy-algebra";
export {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
} from "../procedure-execution/spell-cast-reaction-protocol.ts";
import { Hp, type Round as RoundType } from "@dnd/shared/types";
import type {
  BattleAttackDamageDisposition,
  BattleAttackRollRelationshipFact,
  BattleAttackRollResult,
  BattleFill,
  BattleRolledDiceFill,
  BattleSpellCastReactionFact,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import type { DamageRelationshipDecisionsByHole } from "./damage-relationship-decisions.ts";
export declare const INITIAL_ROUND: RoundType;
export declare const INITIAL_TURN_RESOURCES: {
  actionResources: never[];
  actionTakenThisTurn: false;
  currentHasBonusAction: false;
  actionOrBonusActionExclusion: {
    kind: "notRestricted";
  };
  movementActionBonusActionExclusion: {
    kind: "notRestricted";
  };
  objectInteraction: "available";
  compelledHalt: null;
  jumpDistanceMultiplier: null;
  heightenedStepOfTheWindCarriedCreatures: never[];
  spellSlotUsesThisTurn: never[];
  levelOnePlusSpellCastsThisTurn: never[];
  quickenedLevelOnePlusSpellCastsThisTurn: never[];
  attackRollMadeThisTurn: boolean;
  weaponChangeAfterAttack: "unavailable";
  brutalStrike: {
    readonly kind: "available";
  };
  attackDamageRidersUsedThisTurn: never[];
  stunningStrikesUsedThisTurn: never[];
  recklessAttackWhileRagingUsedThisTurn: never[];
  weaponDamageDiceRollChoicesUsedThisTurn: never[];
  weaponMasteryCleaveAttackersUsedThisTurn: never[];
  attackRollDefensesTriggeredThisTurn: never[];
  huntersPreyHordeBreakerUsedThisTurn: never[];
  grapplerPunchAndGrabUsedThisTurn: never[];
  dashMovementBonusFeet: number & import("effect/Brand").Brand<"MovementFeet">;
  disengaged: boolean;
};
export declare const ATTACK_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_ROLL_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const FRENZY_DAMAGE_TYPE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_DISPOSITION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_ROLL_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const FRENZY_DAMAGE_TYPE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_DAMAGE_DISPOSITION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS: readonly [
  "disengage",
  "hide",
];
export type SupportedStatBlockBonusActionStandardAction =
  (typeof SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS)[number];
export declare const ATTACK_ONLY_ACTION_RESOURCE_EXCLUDED_ACTIONS: readonly [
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
];
export type StatBlockMultiattackActionResource = Extract<
  RuntimeActionResource,
  {
    readonly source: "statBlockMultiattack";
  }
>;
export type ClassFeatureExtraAttackActionResource = Extract<
  RuntimeActionResource,
  {
    readonly source: "classFeatureExtraAttack";
  }
>;
export type MonkFocusFlurryOfBlowsActionResource = Extract<
  RuntimeActionResource,
  {
    readonly source: "monkFocusFlurryOfBlows";
  }
>;
export declare const HELP_ATTACK_ALLY_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HELP_ATTACK_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HELP_ATTACK_ALLY_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HELP_ATTACK_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HELP_ABILITY_CHECK_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HELP_ABILITY_CHECK_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const DEATH_SAVING_THROW_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const DEATH_SAVING_THROW_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const STAT_BLOCK_RECHARGE_ROLL_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const STAT_BLOCK_RECHARGE_ROLL_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CONCENTRATION_SAVING_THROW_HOLE_INSTANCE_PREFIX =
  "battle:concentration:saving-throw";
export declare const INTERRUPT_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const INTERRUPT_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const MOVEMENT_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const MOVEMENT_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HIDE_ABILITY_CHECK_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HIDE_ABILITY_CHECK_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SEARCH_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const SEARCH_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SEARCH_ABILITY_CHECK_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const SEARCH_ABILITY_CHECK_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const GRAPPLE_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const GRAPPLE_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const GRAPPLE_OUTCOME_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const GRAPPLE_OUTCOME_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SHOVE_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const SHOVE_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const SHOVE_OUTCOME_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const SHOVE_OUTCOME_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ESCAPE_GRAPPLE_OUTCOME_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ESCAPE_GRAPPLE_OUTCOME_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const REACTION_MODIFIER_ROLL_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const REACTION_MODIFIER_ROLL_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HIDE_DC: number &
  import("effect/Brand").Brand<"DifficultyClass">;
type BattleAttackTargetChoiceFill = Omit<
  Extract<
    BattleFill,
    {
      readonly kind: "targetChoice";
    }
  >,
  "relationshipFacts"
> & {
  readonly relationshipFacts?: readonly [
    BattleAttackRollRelationshipFact,
    ...BattleAttackRollRelationshipFact[],
  ];
};
export type OrdinaryObjectAttackFillSet = {
  readonly tag: "objectTarget";
  readonly target: {
    readonly objectId: BattleObjectId;
    readonly spatialFacts: readonly Extract<
      BattleTargetSpatialFact,
      {
        readonly kind: "attackObjectTarget";
      }
    >[];
  };
  readonly frenzyDamageTypeChoice:
    | Extract<
        BattleFill,
        {
          readonly kind: "damageTypeChoice";
        }
      >
    | undefined;
  readonly attackRoll: BattleAttackRollResult | undefined;
  readonly damageRoll: BattleRolledDiceFill | undefined;
};
export type AttackFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
      readonly targetRelationshipFacts: readonly BattleAttackRollRelationshipFact[];
      readonly attackRollRelationshipFacts: readonly BattleAttackRollRelationshipFact[];
      readonly attackRoll: BattleAttackRollResult | undefined;
      readonly frenzyDamageTypeChoice:
        | Extract<
            BattleFill,
            {
              readonly kind: "damageTypeChoice";
            }
          >
        | undefined;
      readonly concentrationSavingThrows: readonly Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
        BattleFill,
        {
          readonly kind: "savingThrowOutcome";
        }
      >[];
      readonly damageDisposition: BattleAttackDamageDisposition;
      readonly damageDispositionFilled: boolean;
      readonly damageRoll: BattleRolledDiceFill | undefined;
      readonly duplicateHitInterceptionRoll: BattleRolledDiceFill | undefined;
      readonly spellDamageReductionRoll: BattleRolledDiceFill | undefined;
      readonly sourceDamageRollPenaltyRolls: readonly BattleRolledDiceFill[];
      readonly attackDamageReductionRedirectDamageType:
        | Extract<
            BattleFill,
            {
              readonly kind: "damageTypeChoice";
            }
          >
        | undefined;
      readonly attackDamageReductionRedirectDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      readonly attackDamageReductionRedirectTarget:
        | Extract<
            BattleFill,
            {
              readonly kind: "targetChoice";
            }
          >
        | undefined;
      readonly attackDamageReductionRedirectSave:
        | Extract<
            BattleFill,
            {
              readonly kind: "savingThrowOutcome";
            }
          >
        | undefined;
      readonly attackDamageReductionRedirectDamage:
        | BattleRolledDiceFill
        | undefined;
      /** Fills for the uses the attack's Outcome Points offered. */
      readonly triggeredUseFills: TriggeredUseFills;
      /**
       * The table's facts for the Reaction window on a spell cast as the hit's
       * damage joins it (who can see its caster, for Counterspell), once asked.
       */
      readonly hitSpellCastReactionFacts:
        | readonly BattleSpellCastReactionFact[]
        | undefined;
      readonly tacticalMasterReplacementDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      readonly hordeBreakerTacticalMasterReplacementDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      readonly brutalStrikeDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      /** The Cunning Strike effect added to the hit's Sneak Attack, or none. */
      readonly cunningStrikeOption:
        | Extract<
            BattleFill,
            {
              readonly kind: "cunningStrikeOption";
            }
          >
        | undefined;
      readonly cunningStrikeSavingThrow:
        | Extract<
            BattleFill,
            {
              readonly kind: "savingThrowOutcome";
            }
          >
        | undefined;
      readonly cunningStrikeMovement:
        | Extract<
            BattleFill,
            {
              readonly kind: "movement";
            }
          >
        | undefined;
      readonly cunningStrikeToolPossession:
        | Extract<
            BattleFill,
            {
              readonly kind: "toolPossessionFacts";
            }
          >
        | undefined;
      readonly cunningStrikeEndTurnCover:
        | Extract<
            BattleFill,
            {
              readonly kind: "cunningStrikeEndTurnCoverFacts";
            }
          >
        | undefined;
      readonly weaponMasteryCleaveDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      readonly weaponMasteryCleaveTarget:
        | BattleAttackTargetChoiceFill
        | undefined;
      readonly weaponMasteryCleaveAttackRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "attackRoll";
            }
          >
        | undefined;
      readonly weaponMasteryCleaveDamageRoll: BattleRolledDiceFill | undefined;
      readonly weaponMasteryCleaveDamageDisposition: BattleAttackDamageDisposition;
      readonly weaponMasteryCleaveDamageDispositionFilled: boolean;
      readonly huntersPreyHordeBreakerDecision:
        | Extract<
            BattleFill,
            {
              readonly kind: "unitFeatureDecision";
            }
          >
        | undefined;
      readonly huntersPreyHordeBreakerTarget:
        | BattleAttackTargetChoiceFill
        | undefined;
      readonly huntersPreyHordeBreakerAttackRoll:
        | Extract<
            BattleFill,
            {
              readonly kind: "attackRoll";
            }
          >
        | undefined;
      readonly huntersPreyHordeBreakerDamageRoll:
        | BattleRolledDiceFill
        | undefined;
      readonly huntersPreyHordeBreakerDamageDisposition: BattleAttackDamageDisposition;
      readonly huntersPreyHordeBreakerDamageDispositionFilled: boolean;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type SelectedAttackFillSet = AttackFillSet | OrdinaryObjectAttackFillSet;
export type GrappleFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly outcome:
        | Extract<
            BattleFill,
            {
              readonly kind: "grappleOutcome";
            }
          >
        | undefined;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type ShoveFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly outcome:
        | Extract<
            BattleFill,
            {
              readonly kind: "shoveOutcome";
            }
          >
        | undefined;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type UnitFeatureRolledDiceFill =
  | {
      readonly tag: "ok";
      readonly value:
        | Extract<
            BattleFill,
            {
              readonly kind: "rolledDice";
            }
          >
        | undefined;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type HpDamageProjection = {
  readonly effectiveDamage: number;
  readonly currentTempHp: number;
  readonly tempHpAbsorbed: number;
  readonly currentHp: number;
  readonly hpDamage: number;
  readonly nextHp: Hp;
  readonly hitPointMaximumDeathTestKills: boolean;
};
