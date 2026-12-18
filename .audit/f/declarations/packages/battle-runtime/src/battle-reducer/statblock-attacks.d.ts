import { type AttackBonus } from "@dnd/shared/types";
import type { DamageType, DiceExpr } from "@dnd/surface/surface/types";
import { type AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import {
  type AttackGrant,
  type AttackOutcomeFacts,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  type BoundSupportedAttackActionOption,
  type BattleWeaponDamage,
  type CharacterUnarmedStrikeActionOption,
  type CharacterWeaponAttackActionOption,
  type SelectedStatBlockAttackDamage,
  type StatBlockAttackActionOption,
  type SupportedAttackActionOption,
  type SupportedStatBlockAttackRollMechanics,
} from "../battle-action-options.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { type BattleSubject } from "../battle-subjects.ts";
import {
  type AttackDamageRider,
  type OfferedAttackDamageRider,
  type AttackTargetConstraint,
  type BattleAttackHostSubject,
  type AttackRollMissToHitReplacement,
  type BattleAttackRollHole,
  type BattleAttackRollResult,
  type BattleDamageTypeChoiceHole,
  type CharacterBattleCreatureState,
  type BattleCreatureState,
  type BattleState,
  type BattleTargetSpatialFact,
  type BattleTurnResources,
  type PendingAttackRollMissToHitReplacementContext,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
  type WeaponDamageDiceRollChoiceFill,
} from "../battle-state-execution.ts";
import { type AttackDamageDieFloorChoiceFill } from "./attack-damage-die-floor-choice.ts";
import type { SpellAttackKind } from "../active-effect/execution-vocabulary.ts";
import type { LaterSpellDamageRollSource } from "./spell-damage-roll-ability-modifier-uses.ts";
export declare function supportedStatBlockAttackTargetConstraint(
  attack: SupportedStatBlockAttackRollMechanics,
): AttackTargetConstraint;
export declare function statBlockAttackDamage(
  attack: StatBlockAttackActionOption,
): SelectedStatBlockAttackDamage;
export declare function statBlockAttackTargetConstraint(
  attack: StatBlockAttackActionOption,
): AttackTargetConstraint;
export declare function statBlockAttackBonus(
  attack: StatBlockAttackActionOption,
): AttackBonus;
export declare function attackTargetConstraint(
  attack: SupportedAttackActionOption,
): AttackTargetConstraint;
/** The target kind of an attack whose caller holds the creature it attacked. */
export declare const CREATURE_ATTACK_TARGET = "creature";
/** The grant of an attack the Attack action makes. */
export declare const ATTACK_ACTION_GRANT: "attackAction";
/**
 * The grant of another attack with the same weapon that an earlier attack lets
 * its attacker make (Cleave, Horde Breaker). The earlier attack's host subject
 * also hosts this attack, so its grant is not the subject's.
 */
export declare const ADDITIONAL_WEAPON_ATTACK_GRANT: "additionalWeaponAttack";
/**
 * The act that granted the attack a host subject makes: the act's own rule
 * lets its attacker make this attack.
 */
export declare function attackGrantForHostSubject(
  subject: BattleAttackHostSubject,
): AttackGrant;
/**
 * The facts of any attack a creature makes that an Attack Outcome Trigger's
 * filter reads: what it is made with, whether its attack roll is melee or
 * ranged, what it is made against, the ability its roll uses, whether it is
 * made on the attacker's turn, the act that granted it, and whether its weapon
 * has a mastery property the attacker can use. A weapon option carries
 * `masteryProperty` only when the attacker can use it.
 */
export declare function attackOutcomeFactsForAttack(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): AttackOutcomeFacts;
/**
 * The facts of a spell's attack on a creature (Fire Bolt's) that an Attack
 * Outcome Trigger's filter reads. It is made with neither a weapon nor an
 * Unarmed Strike, so it matches no source facet and no weapon category, usage
 * or properties facet; its roll uses the spellcasting ability, and the spell
 * granted it.
 */
export declare function spellAttackOutcomeFacts(
  state: BattleState,
  attackerId: CombatantId,
  attackKind: SpellAttackKind,
): Extract<
  AttackOutcomeFacts,
  {
    readonly attackSource: "spellAttack";
  }
>;
export declare function attackCanCarryKnockOutChoice(
  attack: SupportedAttackActionOption,
): boolean;
export declare function weaponAttackTargetConstraint(
  attack: Pick<CharacterWeaponAttackActionOption, "weaponDelivery"> & {
    readonly weapon: Pick<
      CharacterWeaponAttackActionOption["weapon"],
      "usage" | "properties"
    >;
  },
): AttackTargetConstraint;
export declare function weaponTargetConstraint(
  weapon: Pick<
    CharacterWeaponAttackActionOption["weapon"],
    "usage" | "properties"
  >,
): AttackTargetConstraint;
export declare function selectedWeaponDamage(
  weapon: CharacterWeaponAttackActionOption["weapon"],
): BattleWeaponDamage;
export declare function attackActionOptionName(
  attack: SupportedAttackActionOption,
): string;
export declare function attackAbilityAndDamageTypeOptions(
  attack: Extract<
    BoundSupportedAttackActionOption,
    {
      readonly kind: "weapon";
    }
  >,
): readonly Extract<
  BoundSupportedAttackActionOption,
  {
    readonly kind: "weapon";
  }
>[];
export declare function attackAbilityAndDamageTypeOptions(
  attack: BoundSupportedAttackActionOption,
): readonly BoundSupportedAttackActionOption[];
export declare function attackAbilityAndDamageTypeOptions(
  attack: SupportedAttackActionOption,
): readonly SupportedAttackActionOption[];
/**
 * SRD 5.2.1 "Thrown": a held Melee weapon with the Thrown property can also be
 * thrown to make a ranged attack, with the same ability modifier as its melee
 * attack. Both deliveries retain base weapon facts; the actor-owned option
 * factory derives damage after choosing delivery, before ability and damage-type
 * choices. A Ranged weapon's attack is already ranged.
 */
export declare function characterWeaponAttackDeliveryOptions(
  attack: Extract<
    BoundSupportedAttackActionOption,
    {
      readonly kind: "weapon";
    }
  >,
): readonly Extract<
  BoundSupportedAttackActionOption,
  {
    readonly kind: "weapon";
  }
>[];
export declare function characterWeaponAttackDeliveryOptions(
  attack: CharacterWeaponAttackActionOption,
): readonly CharacterWeaponAttackActionOption[];
export declare function attackDamage(attack: SupportedAttackActionOption):
  | {
      readonly dice: number;
      readonly dieSize: number;
      readonly flat?: number;
      readonly damageType: DamageType;
    }
  | {
      readonly static: number;
      readonly damageType: DamageType;
    };
export declare function unarmedStrikeAttackDamage(
  attack: CharacterUnarmedStrikeActionOption,
): {
  readonly dice: number;
  readonly dieSize: number;
  readonly flat?: number;
  readonly damageType: DamageType;
};
export declare function unarmedStrikeDamageDiceExpr(
  attack: CharacterUnarmedStrikeActionOption,
  critical: boolean,
): DiceExpr | null;
export type AttackDamageComponent = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
  readonly operation?: "add" | "subtract";
  readonly minimumDamageTotal?: 1;
  /**
   * The casting whose own damage roll this is, when it is a spell's damage
   * added to the attack (a smite's, Divine Favor's, Hex's): a modifier on
   * "one damage roll of that spell" can go on it.
   */
  readonly spellDamageRoll?: LaterSpellDamageRollSource;
};
export declare function attackDamageRiderDiceCount(
  profile: Extract<
    UnitFeatureProcedureExecution,
    {
      readonly kind: "attackDamageRider";
    }
  >,
  rageDamageBonus: number,
): number;
export declare function attackDamageRiderForProfile(
  profile: Extract<
    UnitFeatureProcedureExecution,
    {
      readonly kind: "attackDamageRider";
    }
  >,
  procedureRef: BattleProcedureExecutionRef,
  attackerId: CombatantId,
  damageType: DamageType,
  rageDamageBonus: number,
): AttackDamageRider | null;
/**
 * Whether no attack damage rider the character has asks more than the
 * ordinary object attack route resolves: only first-target riders (Frenzy)
 * apply to an object, since the others name a creature.
 */
export declare function attackDamageRidersApplyOnlyToFirstTarget(
  origin: Pick<CharacterBattleCreatureState["origin"], "execution">,
): boolean;
export type FrenzyDamageTypeDecision =
  | {
      readonly tag: "notApplicable";
    }
  | {
      readonly tag: "selected";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "decisionRequired";
      readonly hole: BattleDamageTypeChoiceHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type FrenzyDamageTypeSelection =
  | {
      readonly tag: "automatic";
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "decisionRequired";
      readonly choices: readonly [DamageType, DamageType, ...DamageType[]];
    }
  | {
      readonly tag: "selected";
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "invalid";
      readonly reason: "selectionForAutomaticType" | "outsideOfferedTypes";
    };
export declare function frenzyDamageTypeSelection(input: {
  readonly authoredDamageTypes: readonly [DamageType, ...DamageType[]];
  readonly selectedDamageType: DamageType | undefined;
}): FrenzyDamageTypeSelection;
export declare function frenzyDamageTypeDecision(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly target: AttackTargetKind;
  readonly grantedBy: AttackGrant;
  readonly hitWithAttackRoll: boolean;
  readonly selectedDamageType: DamageType | undefined;
}): FrenzyDamageTypeDecision;
export declare function targetHasAdjacentNonIncapacitatedAlly(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): boolean;
export declare function eligibleAttackDamageRiders(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
  attackRoll: AttackRollResult,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  frenzyDamageType: Extract<
    FrenzyDamageTypeDecision,
    {
      readonly tag: "notApplicable" | "selected";
    }
  >,
): readonly OfferedAttackDamageRider[];
type ResolvedFrenzyDamageType = Extract<
  FrenzyDamageTypeDecision,
  {
    readonly tag: "notApplicable" | "selected";
  }
>;
export declare function frenzyAttackDamageRiders(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly frenzyDamageType: ResolvedFrenzyDamageType;
}): readonly AttackDamageRider[];
export declare function attackDamageComponents(
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders?: readonly AttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): readonly AttackDamageComponent[];
export declare function weaponDamageComponent(
  attack: SupportedAttackActionOption,
  critical: boolean,
): AttackDamageComponent | null;
export declare function attackPotentialDamageTypes(
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll: AttackRollResult,
  eligibleAttackDamageRiders: readonly OfferedAttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): readonly DamageType[];
export declare function attackDamageModifier(
  attack: SupportedAttackActionOption,
): number;
export declare function attackActionBonus(
  attack: SupportedAttackActionOption,
): AttackBonus;
export declare function attackActionBonusWithPassiveFeatureBonus(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): AttackBonus;
export declare function passiveRangedAttackRollBonus(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): number;
export declare function eligibleWeaponDamageDiceRollChoiceProcedureRefs(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): readonly BattleProcedureExecutionRef[];
export declare function eligibleAttackDamageDieFloorProcedureRefs(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
): readonly BattleProcedureExecutionRef[];
export declare function eligibleAttackDamageDieFloorProcedureRefsForAttacker(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
): readonly BattleProcedureExecutionRef[];
export declare function attackRollMissToHitReplacementHolePayload(
  state: BattleState,
  attackerId: CombatantId,
): Pick<BattleAttackRollHole, "missToHitReplacements">;
export declare function attackRollMissToHitReplacementHolePayloadForAttacker(
  attacker: BattleCreatureState,
): Pick<BattleAttackRollHole, "missToHitReplacements">;
export declare function eligibleAttackRollMissToHitReplacements(
  attacker: BattleCreatureState | undefined,
): readonly AttackRollMissToHitReplacement[];
/** Finalize the hit outcome once after the admitted miss-to-hit choice. */
export declare function attackRollHitAfterMissToHitReplacement(
  ordinaryHit: boolean,
  replacement: AttackRollMissToHitReplacement | null,
): boolean;
export declare function selectedAttackRollMissToHitReplacement(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attackRoll: BattleAttackRollResult;
  readonly ordinaryHit: boolean;
}): AttackRollMissToHitReplacement | null;
export declare function attackRollMissToHitReplacementForProcedure(
  state: BattleState,
  attackerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  context: PendingAttackRollMissToHitReplacementContext,
): AttackRollMissToHitReplacement | null;
export declare function recordAttackRollMissToHitReplacementUsed(
  state: BattleState,
  attackerId: CombatantId,
  replacement: AttackRollMissToHitReplacement | null,
  context: PendingAttackRollMissToHitReplacementContext,
): BattleState;
export declare function samePendingAttackRollMissToHitReplacementContext(
  left: PendingAttackRollMissToHitReplacementContext,
  right: PendingAttackRollMissToHitReplacementContext,
): boolean;
export declare function sameAttackRollMissToHitReplacementRoll(
  left: BattleAttackRollResult,
  right: BattleAttackRollResult,
): boolean;
export declare function clearPendingAttackRollMissToHitReplacementSelection(
  resources: BattleTurnResources,
  attackerId: CombatantId,
): BattleTurnResources;
export declare function selectedWeaponDamageDiceRollChoice(
  eligibleProcedureRefs: readonly BattleProcedureExecutionRef[],
  choice: WeaponDamageDiceRollChoiceFill | undefined,
): WeaponDamageDiceRollChoiceFill | null;
export declare function selectedAttackDamageDieFloorChoice(
  eligibleProcedureRefs: readonly BattleProcedureExecutionRef[],
  choice: AttackDamageDieFloorChoiceFill | undefined,
): AttackDamageDieFloorChoiceFill | null;
export declare function weaponAttackDamageExpression(
  attack: SupportedAttackActionOption,
  critical?: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders?: readonly AttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
  ongoingDamageModifier?: number,
): string;
export declare function signedModifier(modifier: number): string;
export {};
