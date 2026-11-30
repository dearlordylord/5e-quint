// Owns battle hole identifiers, initial turn resources, supported
// action-resource projections, and small fill-set result types used by resolver
// modules.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete

import type { RuntimeActionResource } from "@dnd/shared-algebras/action-economy-algebra";
import { resetTurnActionEconomy } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
export {
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
} from "../procedure-execution/spell-cast-reaction-protocol.ts";
import type { StandardActionKind } from "@dnd/shared/game-facts";
import {
  difficultyClass,
  Hp,
  movementFeet,
  Round,
  type Round as RoundType,
} from "@dnd/shared/types";
import type {
  BattleAttackDamageDisposition,
  BattleAttackRollRelationshipFact,
  BattleAttackRollResult,
  BattleBrutalStrikeForcefulBlowMovementFill,
  BattleFill,
  BattleRolledDiceFill,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import type { DamageRelationshipDecisionsByHole } from "./damage-relationship-decisions.ts";

export const INITIAL_ROUND: RoundType = Round(1);
export const INITIAL_TURN_RESOURCES = resetTurnActionEconomy({
  actionResources: [],
  actionTakenThisTurn: false,
  currentHasBonusAction: false,
  actionOrBonusActionExclusion: { kind: "notRestricted" },
  movementActionBonusActionExclusion: { kind: "notRestricted" },
  objectInteraction: "available",
  compelledHalt: null,
  jumpDistanceMultiplier: null,
  heightenedStepOfTheWindCarriedCreatures: [],
  spellSlotUsesThisTurn: [],
  levelOnePlusSpellCastsThisTurn: [],
  quickenedLevelOnePlusSpellCastsThisTurn: [],
  attackRollMadeThisTurn: false,
  weaponChangeAfterAttack: "unavailable" as const,
  brutalStrike: { kind: "available" } as const,
  attackDamageRidersUsedThisTurn: [],
  stunningStrikesUsedThisTurn: [],
  recklessAttackWhileRagingUsedThisTurn: [],
  weaponDamageDiceRollChoicesUsedThisTurn: [],
  weaponMasteryCleaveAttackersUsedThisTurn: [],
  attackRollDefensesTriggeredThisTurn: [],
  huntersPreyHordeBreakerUsedThisTurn: [],
  grapplerPunchAndGrabUsedThisTurn: [],
  dashMovementBonusFeet: movementFeet(0),
  disengaged: false,
});
export const ATTACK_TARGET_HOLE_ID = holeId("battle:attack:target");
export const ATTACK_ROLL_HOLE_ID = holeId("battle:attack:roll");
export const FRENZY_DAMAGE_TYPE_HOLE_ID = holeId(
  "battle:attack:frenzy-damage-type",
);
export const ATTACK_DAMAGE_DISPOSITION_HOLE_ID = holeId(
  "battle:attack:damage-disposition",
);
export const ATTACK_TARGET_HOLE_INSTANCE = holeInstanceKey(
  "battle:attack:target",
);
export const ATTACK_ROLL_HOLE_INSTANCE = holeInstanceKey("battle:attack:roll");
export const FRENZY_DAMAGE_TYPE_HOLE_INSTANCE = holeInstanceKey(
  "battle:attack:frenzy-damage-type",
);
export const ATTACK_DAMAGE_DISPOSITION_HOLE_INSTANCE = holeInstanceKey(
  "battle:attack:damage-disposition",
);
export const SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS = [
  "disengage",
  "hide",
] as const satisfies ReadonlyArray<StandardActionKind>;
export type SupportedStatBlockBonusActionStandardAction =
  (typeof SUPPORTED_STAT_BLOCK_BONUS_ACTION_STANDARD_ACTIONS)[number];
export const ATTACK_ONLY_ACTION_RESOURCE_EXCLUDED_ACTIONS = [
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
] as const satisfies readonly [StandardActionKind, ...StandardActionKind[]];
export type StatBlockMultiattackActionResource = Extract<
  RuntimeActionResource,
  { readonly source: "statBlockMultiattack" }
>;
export type ClassFeatureExtraAttackActionResource = Extract<
  RuntimeActionResource,
  { readonly source: "classFeatureExtraAttack" }
>;
export type MonkFocusFlurryOfBlowsActionResource = Extract<
  RuntimeActionResource,
  { readonly source: "monkFocusFlurryOfBlows" }
>;
export const HELP_ATTACK_ALLY_HOLE_ID = holeId("battle:help-attack:ally");
export const HELP_ATTACK_TARGET_HOLE_ID = holeId("battle:help-attack:target");
export const HELP_ATTACK_ALLY_HOLE_INSTANCE = holeInstanceKey(
  "battle:help-attack:ally",
);
export const HELP_ATTACK_TARGET_HOLE_INSTANCE = holeInstanceKey(
  "battle:help-attack:target",
);
export const HELP_ABILITY_CHECK_HOLE_ID = holeId(
  "battle:help-ability-check:decision",
);
export const HELP_ABILITY_CHECK_HOLE_INSTANCE = holeInstanceKey(
  "battle:help-ability-check:decision",
);
export const HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_ID = holeId(
  "battle:hit-point-budget-condition-shake-awake:target",
);
export const HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_TARGET_HOLE_INSTANCE =
  holeInstanceKey("battle:hit-point-budget-condition-shake-awake:target");
export const SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_ID = holeId(
  "battle:save-gated-area-control-shake-awake:target",
);
export const SAVE_GATED_AREA_CONTROL_SHAKE_AWAKE_TARGET_HOLE_INSTANCE =
  holeInstanceKey("battle:save-gated-area-control-shake-awake:target");
export const DEATH_SAVING_THROW_HOLE_ID = holeId(
  "battle:end-turn:death-saving-throw",
);
export const DEATH_SAVING_THROW_HOLE_INSTANCE = holeInstanceKey(
  "battle:end-turn:death-saving-throw",
);
export const STAT_BLOCK_RECHARGE_ROLL_HOLE_ID = holeId(
  "battle:end-turn:stat-block-recharge-roll",
);
export const STAT_BLOCK_RECHARGE_ROLL_HOLE_INSTANCE = holeInstanceKey(
  "battle:end-turn:stat-block-recharge-roll",
);
export const CONCENTRATION_SAVING_THROW_HOLE_INSTANCE_PREFIX =
  "battle:concentration:saving-throw";
export const INTERRUPT_DECISION_HOLE_ID = holeId("battle:interrupt:decision");
export const INTERRUPT_DECISION_HOLE_INSTANCE = holeInstanceKey(
  "battle:interrupt:decision",
);
export const MOVEMENT_HOLE_ID = holeId("battle:movement");
export const MOVEMENT_HOLE_INSTANCE = holeInstanceKey("battle:movement");
export const HIDE_ABILITY_CHECK_HOLE_ID = holeId("battle:hide:stealth-check");
export const HIDE_ABILITY_CHECK_HOLE_INSTANCE = holeInstanceKey(
  "battle:hide:stealth-check",
);
export const SEARCH_TARGET_HOLE_ID = holeId("battle:search:target");
export const SEARCH_TARGET_HOLE_INSTANCE = holeInstanceKey(
  "battle:search:target",
);
export const SEARCH_ABILITY_CHECK_HOLE_ID = holeId(
  "battle:search:perception-check",
);
export const SEARCH_ABILITY_CHECK_HOLE_INSTANCE = holeInstanceKey(
  "battle:search:perception-check",
);
export const GRAPPLE_TARGET_HOLE_ID = holeId("battle:grapple:target");
export const GRAPPLE_TARGET_HOLE_INSTANCE = holeInstanceKey(
  "battle:grapple:target",
);
export const GRAPPLE_OUTCOME_HOLE_ID = holeId("battle:grapple:outcome");
export const GRAPPLE_OUTCOME_HOLE_INSTANCE = holeInstanceKey(
  "battle:grapple:outcome",
);
export const SHOVE_TARGET_HOLE_ID = holeId("battle:shove:target");
export const SHOVE_TARGET_HOLE_INSTANCE = holeInstanceKey(
  "battle:shove:target",
);
export const SHOVE_OUTCOME_HOLE_ID = holeId("battle:shove:outcome");
export const SHOVE_OUTCOME_HOLE_INSTANCE = holeInstanceKey(
  "battle:shove:outcome",
);
export const ESCAPE_GRAPPLE_OUTCOME_HOLE_ID = holeId(
  "battle:escape-grapple:outcome",
);
export const ESCAPE_GRAPPLE_OUTCOME_HOLE_INSTANCE = holeInstanceKey(
  "battle:escape-grapple:outcome",
);
export const REACTION_MODIFIER_ROLL_HOLE_ID = holeId(
  "battle:reaction:modifier-roll",
);
export const REACTION_MODIFIER_ROLL_HOLE_INSTANCE = holeInstanceKey(
  "battle:reaction:modifier-roll",
);
export const HIDE_DC = difficultyClass(15);
type BattleAttackTargetChoiceFill = Omit<
  Extract<BattleFill, { readonly kind: "targetChoice" }>,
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
      { readonly kind: "attackObjectTarget" }
    >[];
  };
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
        | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
        | undefined;
      readonly concentrationSavingThrows: readonly Extract<
        BattleFill,
        { readonly kind: "concentrationSavingThrow" }
      >[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
        BattleFill,
        { readonly kind: "savingThrowOutcome" }
      >[];
      readonly damageDisposition: BattleAttackDamageDisposition;
      readonly damageDispositionFilled: boolean;
      readonly damageRoll: BattleRolledDiceFill | undefined;
      readonly duplicateHitInterceptionRoll: BattleRolledDiceFill | undefined;
      readonly spellDamageReductionRoll: BattleRolledDiceFill | undefined;
      readonly sourceDamageRollPenaltyRolls: readonly BattleRolledDiceFill[];
      readonly attackDamageReductionRedirectDamageType:
        | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
        | undefined;
      readonly attackDamageReductionRedirectDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly attackDamageReductionRedirectTarget:
        | Extract<BattleFill, { readonly kind: "targetChoice" }>
        | undefined;
      readonly attackDamageReductionRedirectSave:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly attackDamageReductionRedirectDamage:
        | BattleRolledDiceFill
        | undefined;
      readonly weaponMasteryToppleSavingThrow:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly tacticalMasterReplacementDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly brutalStrikeDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly brutalStrikeEffectDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly brutalStrikeForcefulBlowMovementDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly brutalStrikeForcefulBlowMovement:
        | BattleBrutalStrikeForcefulBlowMovementFill
        | undefined;
      readonly openHandTechniqueDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly openHandTechniqueSavingThrow:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly stunningStrikeDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly stunningStrikeSavingThrow:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly cunningStrikeSavingThrow:
        | Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>
        | undefined;
      readonly cunningStrikeMovement:
        | Extract<BattleFill, { readonly kind: "movement" }>
        | undefined;
      readonly cunningStrikeToolPossession:
        | Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>
        | undefined;
      readonly cunningStrikeEndTurnCover:
        | Extract<
            BattleFill,
            { readonly kind: "cunningStrikeEndTurnCoverFacts" }
          >
        | undefined;
      readonly weaponMasteryCleaveDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly weaponMasteryCleaveTarget:
        | BattleAttackTargetChoiceFill
        | undefined;
      readonly weaponMasteryCleaveAttackRoll:
        | Extract<BattleFill, { readonly kind: "attackRoll" }>
        | undefined;
      readonly weaponMasteryCleaveDamageRoll: BattleRolledDiceFill | undefined;
      readonly weaponMasteryCleaveDamageDisposition: BattleAttackDamageDisposition;
      readonly weaponMasteryCleaveDamageDispositionFilled: boolean;
      readonly remarkableAthleteCriticalHitMovementDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly remarkableAthleteCriticalHitMovement:
        | Extract<BattleFill, { readonly kind: "movement" }>
        | undefined;
      readonly weaponMasteryCleaveRemarkableAthleteCriticalHitMovementDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly weaponMasteryCleaveRemarkableAthleteCriticalHitMovement:
        | Extract<BattleFill, { readonly kind: "movement" }>
        | undefined;
      readonly huntersPreyHordeBreakerDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly huntersPreyHordeBreakerTarget:
        | BattleAttackTargetChoiceFill
        | undefined;
      readonly huntersPreyHordeBreakerAttackRoll:
        | Extract<BattleFill, { readonly kind: "attackRoll" }>
        | undefined;
      readonly huntersPreyHordeBreakerDamageRoll:
        | BattleRolledDiceFill
        | undefined;
      readonly huntersPreyHordeBreakerDamageDisposition: BattleAttackDamageDisposition;
      readonly huntersPreyHordeBreakerDamageDispositionFilled: boolean;
      readonly grapplerPunchAndGrabDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly grapplerPunchAndGrabOutcome:
        | Extract<BattleFill, { readonly kind: "grappleOutcome" }>
        | undefined;
      readonly weaponMasteryGrazeDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
      readonly huntersPreyHordeBreakerGrazeDecision:
        | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string };
export type SelectedAttackFillSet = AttackFillSet | OrdinaryObjectAttackFillSet;
export type GrappleFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly outcome:
        | Extract<BattleFill, { readonly kind: "grappleOutcome" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string };
export type ShoveFillSet =
  | {
      readonly tag: "ok";
      readonly targetId: CombatantId | undefined;
      readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
      readonly outcome:
        | Extract<BattleFill, { readonly kind: "shoveOutcome" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string };
export type UnitFeatureRolledDiceFill =
  | {
      readonly tag: "ok";
      readonly value:
        | Extract<BattleFill, { readonly kind: "rolledDice" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string };

export type HpDamageProjection = {
  readonly effectiveDamage: number;
  readonly currentTempHp: number;
  readonly tempHpAbsorbed: number;
  readonly currentHp: number;
  readonly hpDamage: number;
  readonly nextHp: Hp;
  readonly hitPointMaximumDeathTestKills: boolean;
};
