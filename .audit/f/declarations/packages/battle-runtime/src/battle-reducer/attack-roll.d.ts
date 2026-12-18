import { type AttackSpellDamageRollAbilityModifierOffer } from "./attack-spell-damage-roll-ability-modifier.ts";
import type { FollowUpAttackProcedure } from "./triggered-use-stage.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { type AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleObjectId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  type CharacterWeaponAttackActionOption,
  type BoundCharacterWeaponAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  type WeaponMasteryPropertySupportProfile,
  type BattleFollowUpAttack,
} from "../unit-feature-execution-constants.ts";
import {
  type AttackDamageRider,
  type AttackRollFeatureActivation,
  type BattleAttackRollHole,
  type BattleAttackRollRelationshipFact,
  type BattleDamageRollHole,
  type BattleAttackRollResult,
  type BattleCreatureState,
  type BattleFill,
  type BattleShovePushOutcome,
  type BattleTargetChoiceHole,
  type BattleUnitFeatureDecisionHole,
  type BattleSavingThrowRelationshipFact,
  type BattleState,
  type BattleTargetSpatialFact,
  type SpellAttackDamageComponent,
  type SpellTargetDamageRider,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
type RuntimeSpellProcedure =
  | SupportedSpellInvocation
  | RuntimeSpellProcedureExecution;
import { creatureAttackTargetAdmission } from "./attack-spatial.ts";
import {
  type SpatialQualificationIssue,
  type RangedAttackEnemyProximityEvidence,
} from "./ranged-attack-close-combat.ts";
export { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import {
  type AttackGrant,
  type AttackOutcomeEvent,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
type SelectedWeaponMasteryProperty = {
  readonly attack: CharacterWeaponAttackActionOption;
  readonly procedureRef: BattleProcedureExecutionRef;
};
export declare function attackRollHole(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  rollMode?: AttackRollMode,
  ongoingFeatureActivations?: readonly AttackRollFeatureActivation[],
): BattleAttackRollHole;
export declare function requiredAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
  opportunityAttack?: boolean,
  sight?: CreatureAttackBlindsight,
): AttackRollMode | undefined | SpatialQualificationIssue;
type CreatureAttackBlindsight = {
  readonly attackerSeesWithBlindsight?: boolean;
  readonly targetSeesWithBlindsight?: boolean;
};
export declare function requiredSpellObjectTargetAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  invocation: RuntimeSpellProcedure,
  targetObjectId: BattleObjectId,
  sightFact: {
    readonly attackerCanSeeObject: boolean;
  },
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
): AttackRollMode | undefined | SpatialQualificationIssue;
export declare function requiredOrdinaryObjectAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  fact: Extract<
    BattleTargetSpatialFact,
    {
      readonly kind: "attackObjectTarget";
    }
  >,
): AttackRollMode | undefined;
export declare function objectInvisibleBenefitDenied(
  state: BattleState,
  targetObjectId: BattleObjectId,
): boolean;
export declare function requiredSpellAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  invocation: RuntimeSpellProcedure,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
): AttackRollMode | undefined | SpatialQualificationIssue;
export declare function attackRollHasAdvantageSource(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
): boolean | SpatialQualificationIssue;
export declare function attackRollModeWithOptionalOngoingFeature(
  baseline: AttackRollMode | undefined,
  activation: Pick<AttackRollFeatureActivation, "rollMode"> | null,
): AttackRollMode | undefined;
export declare function replayingFirstAttackRollOfSequence(
  index: number,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): boolean;
export declare function attackRollOngoingFeatureActivations(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption | "spellAttack",
): readonly AttackRollFeatureActivation[];
export declare function attackRollOngoingFeatureActivationProfile(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption | "spellAttack",
  procedureRef: BattleProcedureExecutionRef | undefined,
  allowAlreadyActiveReplay: boolean,
):
  | (AttackRollFeatureActivation & {
      readonly execution: Extract<
        UnitFeatureProcedureExecution,
        {
          readonly kind: "ongoingFeature";
        }
      >;
    })
  | null;
export declare function consumeHelpAttackForAttackRoll(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): BattleState;
/**
 * The caller passes the attacker and target as they are in `state`, so the
 * only no-op is an attack without the Sap mastery.
 */
export declare function applyWeaponMasterySapOnHit(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
}): BattleState;
export declare function tacticalMasterReplacementDecisionHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
  decisionKeys?: Pick<
    BattleUnitFeatureDecisionHole,
    "holeId" | "holeInstanceKey"
  >,
): BattleUnitFeatureDecisionHole | null;
export declare function tacticalMasterAttackWithReplacement<
  TAttack extends SupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: TAttack;
  readonly grantedBy: AttackGrant;
  readonly decision:
    | Extract<
        BattleFill,
        {
          readonly kind: "unitFeatureDecision";
        }
      >
    | undefined;
}):
  | {
      readonly tag: "ok";
      readonly attack: TAttack;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/**
 * Whether Push can move the creature: "you can push the creature up to 10 feet
 * straight away from yourself if it is Large or smaller" (SRD 5.2.1
 * equipment.md, Push).
 */
export declare function weaponMasteryPushCanMoveTarget(
  state: BattleState,
  target: BattleCreatureState,
): boolean;
/**
 * The caller passes the attacker and target as they are in `state`. The
 * result is `ok` with no shove pushes only when the attack lacks the Push
 * mastery; malformed fills return `invalid`.
 */
export declare function applyWeaponMasteryPushOnHit(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly shovePushes: readonly BattleShovePushOutcome[];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/**
 * The caller passes the attacker and target as they are in `state`, so the
 * only no-ops are no damage and an attack without the Slow mastery.
 */
export declare function applyWeaponMasterySlowAfterDamage(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly damageAmount: number;
}): BattleState;
export declare function applyWeaponMasteryToppleSavingThrow(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  fill: Extract<
    BattleFill,
    {
      readonly kind: "savingThrowOutcome";
    }
  >,
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      /** Whether the target failed the save, and was knocked Prone. */
      readonly failed: boolean;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/** The decision whether to make Cleave's attack, once it is selected. */
export declare const WEAPON_MASTERY_CLEAVE_DECISION_HOLE: BattleUnitFeatureDecisionHole;
export declare function weaponMasteryCleaveTargetHole(
  state: BattleState,
  attackerId: CombatantId,
  firstTargetId: CombatantId,
): BattleTargetChoiceHole;
export declare function weaponMasteryCleaveAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  requiredRollMode: AttackRollMode | undefined,
): BattleAttackRollHole;
/**
 * The attack a follow-up attack makes with the same weapon. Its damage takes
 * the attack's ability modifier as the follow-up attack says.
 */
export declare function followUpAttackWithSameWeapon(
  attack: BoundCharacterWeaponAttackActionOption,
  followUpAttack: BattleFollowUpAttack,
): BoundCharacterWeaponAttackActionOption;
export declare function followUpAttackWithSameWeapon(
  attack: CharacterWeaponAttackActionOption,
  followUpAttack: BattleFollowUpAttack,
): CharacterWeaponAttackActionOption;
/**
 * A follow-up attack the attacker may make: the use that grants it, and the
 * attack it is.
 */
export type FollowUpAttackSelection = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly followUpAttack: BattleFollowUpAttack;
};
/** The decision whether to make Horde Breaker's attack, once it is selected. */
export declare const HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE: BattleUnitFeatureDecisionHole;
export declare function huntersPreyHordeBreakerTargetHole(
  state: BattleState,
  attackerId: CombatantId,
  firstTargetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  attack: BoundCharacterWeaponAttackActionOption,
): BattleTargetChoiceHole;
export declare function huntersPreyHordeBreakerAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  requiredRollMode: AttackRollMode | undefined,
): BattleAttackRollHole;
/** What a follow-up attack's damage roll asks for once the attack hits. */
export type FollowUpAttackDamageRequest = {
  readonly attack: CharacterWeaponAttackActionOption;
  readonly critical: boolean;
  readonly attackRoll: BattleAttackRollResult;
  readonly attackDamageRiders: readonly AttackDamageRider[];
  readonly spellWeaponDamageRiders: readonly SpellAttackDamageComponent[];
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  /** The ongoing features' bonus to the damage, such as Rage Damage. */
  readonly ongoingDamageModifier: number;
  readonly damageDieFloorChoiceProcedureRefs: readonly BattleProcedureExecutionRef[];
  /** Whether the roll offers the casters' modifiers on its spell rolls. */
  readonly spellDamageRollAbilityModifierOffer: AttackSpellDamageRollAbilityModifierOffer;
};
/** The damage roll hole of Cleave's or Horde Breaker's attack. */
export declare function followUpAttackDamageHole(
  procedure: FollowUpAttackProcedure,
  request: FollowUpAttackDamageRequest,
): BattleDamageRollHole;
/** The name a follow-up attack's holes are labelled with. */
export declare function followUpAttackName(
  procedure: FollowUpAttackProcedure,
): string;
/** The ids of a follow-up attack's damage roll hole. */
export declare function followUpAttackDamageHoleIdentity(
  procedure: FollowUpAttackProcedure,
): Pick<BattleDamageRollHole, "holeId" | "holeInstanceKey">;
type AdditionalWeaponAttackTargetAdmission = NonNullable<
  ReturnType<typeof creatureAttackTargetAdmission>
> & {
  readonly target: BattleCreatureState;
};
export declare function huntersPreyHordeBreakerTargetAdmission(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly firstTargetId: CombatantId;
  readonly secondTarget: BattleCreatureState | undefined;
  readonly attack: CharacterWeaponAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AdditionalWeaponAttackTargetAdmission | null;
export declare function huntersPreyHordeBreakerTargetIsLegal(
  input: Parameters<typeof huntersPreyHordeBreakerTargetAdmission>[0],
): boolean;
export declare function recordHuntersPreyHordeBreakerUsed(
  state: BattleState,
  attackerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): BattleState;
export declare function huntersPreyHordeBreakerSelection(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): FollowUpAttackSelection | null;
export declare function weaponMasteryCleaveTargetAdmission(input: {
  readonly attackerId: CombatantId;
  readonly firstTargetId: CombatantId;
  readonly secondTarget: BattleCreatureState | undefined;
  readonly attack: CharacterWeaponAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AdditionalWeaponAttackTargetAdmission | null;
export declare function weaponMasteryCleaveTargetIsLegal(
  input: Parameters<typeof weaponMasteryCleaveTargetAdmission>[0],
): boolean;
export declare function recordWeaponMasteryCleaveUsed(
  state: BattleState,
  attackerId: CombatantId,
): BattleState;
export declare function weaponMasteryCleaveSelection(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): FollowUpAttackSelection | null;
/**
 * The attacker's Weapon Mastery of the given kind, when the attack's weapon has
 * that mastery property and the mastery's trigger fires at this event of the
 * attack against this kind of target.
 */
type WeaponMasteryPropertySelectionInput = {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly target: AttackTargetKind;
  readonly grantedBy: AttackGrant;
  readonly supportProfile: WeaponMasteryPropertySupportProfile;
};
export declare function selectedWeaponMasteryProperty(
  input: WeaponMasteryPropertySelectionInput & {
    readonly event: AttackOutcomeEvent;
  },
): SelectedWeaponMasteryProperty | null;
export declare function consumeSelfAttackRollEffects(
  state: BattleState,
  attackerId: CombatantId,
  targetId?: CombatantId,
): BattleState;
export declare function consumeOneShotAttackRollEffects(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): BattleState;
export declare function extendAttackRollOngoingFeatures(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  relationshipFacts: readonly BattleAttackRollRelationshipFact[],
): BattleState;
export declare function extendSavingThrowOngoingFeatures(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  relationshipFacts: readonly BattleSavingThrowRelationshipFact[],
): BattleState;
type AcceptedOngoingFeatureActivation = Pick<
  NonNullable<ReturnType<typeof attackRollOngoingFeatureActivationProfile>>,
  "procedureRef" | "execution"
>;
export declare function recordAttackRollOngoingFeatures(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  activatedOngoingFeatureProfile: AcceptedOngoingFeatureActivation | null,
  relationshipFacts: readonly BattleAttackRollRelationshipFact[],
  hit: boolean,
): BattleState;
export declare function recordCurrentTurnAttackRoll(
  state: BattleState,
  attackerId: CombatantId,
  activatedOngoingFeatureProfile: AcceptedOngoingFeatureActivation | null,
): BattleState;
export declare function stateWithActiveOngoingFeatureOccurrence(
  state: BattleState,
  actor: BattleCreatureState,
  actorId: CombatantId,
  activation: {
    readonly procedureRef: BattleProcedureExecutionRef;
    readonly execution: Extract<
      UnitFeatureProcedureExecution,
      {
        readonly kind: "ongoingFeature";
      }
    >;
  },
): BattleState;
export declare function attackRollModeMatches(
  roll: BattleAttackRollResult,
  requiredMode: AttackRollMode | undefined,
): boolean;
export declare function qualifiedAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): ReturnType<typeof requiredAttackRollMode>;
