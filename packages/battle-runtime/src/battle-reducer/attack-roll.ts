import type { BattleFrightenedSourceSightWitness } from "../battle-state-execution.ts";
import type { CoverType, MovementFeet } from "@dnd/shared/types";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { projectileDeflectionRequest } from "./projectile-deflection.ts";
import { attackTargetFactRequests } from "./attack-target-fact-requests.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  blindsightPerceivesAt,
  truesightSeesInvisibleAt,
  gatherObserverFacts,
  type BattleObserverSense,
  type BattleObserverSenses,
  type ObserverSightLineFacts,
} from "./observer-sight.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_VEX
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import {
  type AttackSpellDamageRollAbilityModifierOffer,
  attackSpellDamageRollAbilityModifierOptions,
} from "./attack-spell-damage-roll-ability-modifier.ts";
import { withSpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
import { Match } from "effect";
import type { AdmittedSpellObjectTargetFact } from "./spells-targeting.ts";
import type { FollowUpAttackProcedure } from "./triggered-use-stage.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import { ammunitionForAttackIsReady } from "../battle-ammunition.ts";
import {
  attackMovementFactIssue,
  weaponMasteryPushDistanceIssue,
} from "./attack-forced-movement-fact.ts";
import { attackFiresLoadingWeapon } from "./loading-weapon.ts";
import { weaponAttackIsThrown } from "./thrown-weapon-attack.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  attackTargetDistanceFact,
  qualifyAttackEnemyProximity,
} from "./attack-spatial.ts";
import { isSpatialQualificationIssue } from "./ranged-attack-close-combat.ts";
import { attackDamageDiceRequest } from "./attack-damage-dice-request.ts";
import { recordAttackRollDefenseHit } from "./attack-roll-defense.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// Shared ongoing-feature helpers avoid a cycle between attack rolls and unit
// features.
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.grappler unit-feature.hunters-prey unit-feature.weapon-mastery-sap unit-feature.weapon-mastery-topple unit-feature.weapon-mastery-cleave unit-feature.weapon-mastery-push unit-feature.weapon-mastery-slow unit-feature.fighter-tactical-master spell.invocation-object-contact-damage
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ROLL_MODIFIER_ACTIVE_EFFECTS BATTLE.SPELL.SAVE_GATED_ATTACK_ROLL_ADVANTAGE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.TABLE_CIRCUMSTANCE_DECISION
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE BATTLE.ATTACK.RANGED_CLOSE_COMBAT_ROLL_MODE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_ATTACKER_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.CONDITION_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_TYPE_PROTECTION_AND_CONDITION_PREVENTION
// KERNEL-COVERAGE: runtime-owner BATTLE.RELATIONSHIP_DISCOVERY
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ORDINARY_OBJECT_PROCEDURE BATTLE.DAMAGE.OBJECT_DAMAGE_TRANSITION

import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  d20TestRollMode,
  type AttackRollMode,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  abilityModifier,
  type AbilityModifier,
  movementDeltaFeet,
  SIZES,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

import type {
  BattleObjectId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { battleWithSourceProcedureEffect } from "./source-procedure-effect.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import {
  unboundAttackActionOption,
  attackExecutionSelectionForOption,
  type CharacterAttackActionOption,
  type CharacterWeaponAttackActionOption,
  type BoundCharacterWeaponAttackActionOption,
  type CharacterWeaponAttackAbilityChoice,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";

import {
  HUNTERS_PREY_SUPPORT_PROFILE,
  TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES,
  TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  weaponMasteryExecutionPropertyForSupportProfile,
  type WeaponMasteryPropertySupportProfile,
  type TacticalMasterReplacementMasteryProperty,
  type BattleFollowUpAttack,
} from "../unit-feature-execution-constants.ts";
import {
  type AttackDamageRider,
  type AttackRollFeatureActivation,
  type BattleActiveEffect,
  type BattleAttackRollHole,
  type BattleAttackRollRelationshipFact,
  type BattleAttackTargetRequest,
  type BattleChosenTargetFactRequest,
  type BattleDamageRollHole,
  type BattleAttackRollResult,
  type BattleCreatureState,
  type CharacterBattleCreatureState,
  type BattleFill,
  type BattleShovePushOutcome,
  type BattleTargetChoiceHole,
  type BattleUnitFeatureDecisionHole,
  type BattleLightEmitterMechanicalFacts,
  type BattleSavingThrowRelationshipFact,
  type BattleState,
  type BattleTargetSpatialFact,
  type SpellAttackDamageComponent,
  type SpellTargetDamageRider,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_ROLL_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";

type RuntimeSpellProcedure =
  | SupportedSpellInvocation
  | RuntimeSpellProcedureExecution;

import {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";

import { attackDamageDieFloorChoiceProcedureRefs } from "./attack-damage-die-floor-choice.ts";
import {
  activeRageSourceKeysForFrenzy,
  ongoingFeatureProfileIsRecklessAttackForFrenzy,
} from "./barbarian-frenzy.ts";
import {
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";

import {
  activeOngoingFeatureOccurrenceFromExecution,
  extendOngoingFeatureToEndOfNextTurn,
  ongoingFeatureProfileHasExtensionTrigger,
} from "./ongoing-feature-helpers.ts";

import {
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources,
  spellConcentrationEffectSourceFromEffect,
} from "./spell-condition-effects-helpers.ts";
import {
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_INSTANCE,
  WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_INSTANCE,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DECISION_HOLE_INSTANCE,
  WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_TARGET_HOLE_INSTANCE,
  TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID,
  TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_INSTANCE,
  HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID,
  HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_INSTANCE,
  WEAPON_MASTERY_SPEED_REDUCTION_FEET,
} from "./domain-constants.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  attackExecutionSelectionMatchesOption,
  creatureAttackTargetAdmission,
} from "./attack-spatial.ts";
import {
  type SpatialQualificationIssue,
  type RangedAttackEnemyProximityEvidence,
} from "./ranged-attack-close-combat.ts";

import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import { d20RollModifierHoleField } from "./d20-roll-modifier-terms.ts";
export { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import {
  attackRollTargetIsEnemy,
  parseSavingThrowRelationshipFacts,
  savingThrowTargetsEnemy,
} from "./roll-trigger-relationship-facts.ts";
import {
  admittedTableSource,
  combineD20TestRollMode,
  mechanicalD20TestRollModeSources,
} from "../d20-test-circumstance.ts";
import {
  attackActionBonusWithPassiveFeatureBonus,
  attackActionOptionName,
  attackDamageComponents,
  attackRollMissToHitReplacementHolePayloadForAttacker,
  attackOutcomeFactsForAttack,
  CREATURE_ATTACK_TARGET,
  attackTargetConstraint,
  weaponAttackDamageExpression,
} from "./statblock-attacks.ts";
import {
  attackOutcomeTriggerFires,
  type AttackGrant,
  type AttackOutcomeEvent,
  type AttackOutcomeFacts,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  attackAbilityMatchesModifier,
  attackRollModeContributions,
  attackRollModeFromContributions,
  collectedAttackRollMode,
  objectAttackRangedCircumstances,
  tableDeniesTargetSight,
  rangedAttackRollCircumstances,
  type AttackerSight,
  type AttackRollModeContribution,
  type AttackRollModeMeans,
} from "./attack-roll-mode-collector.ts";
import { rolledTurnBehaviorAllowsOnlyOneMeleeAttack } from "./rolled-turn-behavior.ts";

type SelectedWeaponMasteryProperty = {
  readonly attack: CharacterWeaponAttackActionOption;
  readonly procedureRef: BattleProcedureExecutionRef;
};

export function attackRollHole(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  rollMode?: AttackRollMode,
  ongoingFeatureActivations?: readonly AttackRollFeatureActivation[],
): BattleAttackRollHole {
  const name = attackActionOptionName(attack);
  return {
    kind: "attackRoll",
    holeId: ATTACK_ROLL_HOLE_ID,
    holeInstanceKey: ATTACK_ROLL_HOLE_INSTANCE,
    label: `${name} attack roll`,
    attack: unboundAttackActionOption(attack),
    attackBonus: attackActionBonusWithPassiveFeatureBonus(attacker, attack),
    ...optionalProperty("rollMode", rollMode),
    ...d20RollModifierHoleField(attacker, { kind: "attack_roll" }),
    ...nonEmptyArrayProperty(
      "ongoingFeatureActivations",
      ongoingFeatureActivations ?? [],
    ),
    ...(attacker === undefined
      ? {}
      : attackRollMissToHitReplacementHolePayloadForAttacker(attacker)),
  };
}

export function requiredAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
  opportunityAttack: boolean,
  observerSenses: BattleObserverSenses | undefined,
  frightenedRollHoleId = ATTACK_ROLL_HOLE_ID,
): AttackRollMode | undefined | SpatialQualificationIssue {
  const contributions = creatureTargetAttackRollModeContributions(state, {
    attackerId,
    target,
    means: { kind: "attack", attack, opportunityAttack },
    targetSpatialFacts,
    enemyProximity,
    frightenedRollHoleId,
    ...weaponAttackObserverSenses(
      state,
      attackerId,
      target.combatantId,
      attack,
      targetSpatialFacts,
      observerSenses,
    ),
  });
  return "tag" in contributions
    ? contributions
    : attackRollModeFromContributions(contributions);
}

type CreatureAttackSight = {
  readonly attackerSight?: AttackerSight;
  readonly targetSeesWithBlindsight?: boolean;
  readonly targetSeesInvisibleWithTruesight?: boolean;
  readonly frightenedRollHoleId?: BattleFrightenedSourceSightWitness["rollHoleId"];
};

function creatureTargetAttackRollModeContributions(
  state: BattleState,
  input: {
    readonly attackerId: CombatantId;
    readonly target: BattleCreatureState;
    readonly means: AttackRollModeMeans;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
    readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
  } & CreatureAttackSight,
): readonly AttackRollModeContribution[] | SpatialQualificationIssue {
  const ranged = rangedAttackRollCircumstances(state, {
    ...input,
    targetId: input.target.combatantId,
  });
  if ("tag" in ranged) return ranged;
  return attackRollModeContributions(state, {
    attackerId: input.attackerId,
    target: { kind: "creature", creature: input.target },
    means: input.means,
    targetSpatialFacts: input.targetSpatialFacts,
    ranged,
    ...(input.frightenedRollHoleId === undefined
      ? {}
      : { frightenedRollHoleId: input.frightenedRollHoleId }),
    ...optionalProperty("attackerSight", input.attackerSight),
    ...(input.targetSeesWithBlindsight === true
      ? { targetSeesWithBlindsight: true }
      : {}),
    ...(input.targetSeesInvisibleWithTruesight === true
      ? { targetSeesInvisibleWithTruesight: true }
      : {}),
  });
}

export function requiredSpellObjectTargetAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  invocation: RuntimeSpellProcedure,
  target: {
    readonly fact: AdmittedSpellObjectTargetFact;
    readonly attackerCanSeeObject: boolean;
  },
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
  observerSenses: BattleObserverSenses | undefined,
  frightenedRollHoleId = ATTACK_ROLL_HOLE_ID,
): AttackRollMode | undefined | SpatialQualificationIssue {
  const means = { kind: "spell" as const, invocation };
  const ranged = rangedAttackRollCircumstances(state, {
    attackerId,
    targetId: null,
    means,
    targetSpatialFacts: [],
    enemyProximity,
  });
  if ("tag" in ranged) return ranged;
  return collectedAttackRollMode(state, {
    attackerId,
    target: {
      kind: "object",
      objectId: target.fact.objectId,
      attackerCanSeeObject: target.attackerCanSeeObject,
    },
    means,
    targetSpatialFacts: [],
    ranged,
    attackerSight: {
      senses: combatantSenses(state, attackerId, observerSenses),
      place: {
        distanceFeet: target.fact.distanceFeet,
        cover: target.fact.cover,
      },
    },
    frightenedRollHoleId,
  });
}

export function requiredOrdinaryObjectAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  fact: Extract<
    BattleTargetSpatialFact,
    { readonly kind: "attackObjectTarget" }
  >,
  observerSenses: BattleObserverSenses | undefined,
): AttackRollMode | undefined {
  return collectedAttackRollMode(state, {
    attackerId,
    target: {
      kind: "object",
      objectId: fact.objectId,
      attackerCanSeeObject: fact.attackerCanSeeObject,
    },
    means: { kind: "attack", attack, opportunityAttack: false },
    targetSpatialFacts: [],
    ranged: objectAttackRangedCircumstances(fact.range),
    attackerSight: {
      senses: combatantSenses(state, attackerId, observerSenses),
    },
  });
}

export function objectInvisibleBenefitDenied(
  state: BattleState,
  targetObjectId: BattleObjectId,
): boolean {
  return (
    state.objectOutlines.some(
      (outline) => outline.objectId === targetObjectId,
    ) ||
    state.lightEmitters.some((emitter) =>
      objectLightEmitterDeniesInvisibleBenefit(emitter, targetObjectId),
    )
  );
}

function objectLightEmitterDeniesInvisibleBenefit(
  emitter: BattleLightEmitterMechanicalFacts,
  targetObjectId: BattleObjectId,
): boolean {
  return (
    emitter.kind === "objectInvisibleRevealLightEmitter" &&
    emitter.objectId === targetObjectId
  );
}

export function requiredSpellAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  invocation: RuntimeSpellProcedure,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
  observerSenses?: BattleObserverSenses,
  frightenedRollHoleId = ATTACK_ROLL_HOLE_ID,
): AttackRollMode | undefined | SpatialQualificationIssue {
  const sight = spellAttackObserverSenses(
    state,
    attackerId,
    target.combatantId,
    invocation,
    targetSpatialFacts,
    observerSenses,
  );
  if ("tag" in sight) return sight;
  const contributions = creatureTargetAttackRollModeContributions(state, {
    attackerId,
    target,
    means: { kind: "spell", invocation },
    targetSpatialFacts,
    enemyProximity,
    ...sight,
    frightenedRollHoleId,
  });
  return "tag" in contributions
    ? contributions
    : attackRollModeFromContributions(contributions);
}

export function attackRollHasAdvantageSource(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  enemyProximity: RangedAttackEnemyProximityEvidence | null,
): boolean | SpatialQualificationIssue {
  const contributions = creatureTargetAttackRollModeContributions(state, {
    attackerId,
    target,
    means: { kind: "attack", attack, opportunityAttack: false },
    targetSpatialFacts,
    enemyProximity,
  });
  return "tag" in contributions
    ? contributions
    : contributions.some((contribution) => contribution.mode === "advantage");
}

export function attackRollModeWithOptionalOngoingFeature(
  baseline: AttackRollMode | undefined,
  activation: Pick<AttackRollFeatureActivation, "rollMode"> | null,
): AttackRollMode | undefined {
  if (activation?.rollMode !== "advantage") return baseline;
  if (baseline === "normal" || baseline === "disadvantage") return "normal";
  return "advantage";
}

function ongoingFeatureActivationRollMode(
  attack: CharacterAttackActionOption | "spellAttack",
  feature: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "ongoingFeature" }
  >,
): AttackRollFeatureActivation["rollMode"] | undefined {
  if (attack === "spellAttack")
    return ongoingFeatureProfileIsRecklessAttackForFrenzy(feature)
      ? "normal"
      : undefined;
  if (
    feature.rollModifiers.some(
      (modifier) =>
        modifier.affects === "selfRoll" &&
        modifier.mode === "advantage" &&
        attackAbilityMatchesModifier(attack, modifier),
    )
  ) {
    return "advantage";
  }
  return ongoingFeatureProfileIsRecklessAttackForFrenzy(feature)
    ? "normal"
    : undefined;
}

function canTriggerFirstAttackRollActivation(
  state: BattleState,
  attackerId: CombatantId,
  feature: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "ongoingFeature" }
  >,
): boolean {
  return (
    feature.activationTrigger === "firstAttackRoll" &&
    (!ongoingFeatureProfileIsRecklessAttackForFrenzy(feature) ||
      currentActorId(state) === attackerId)
  );
}

function supportsFirstAttackRollActivation(
  attack: SupportedAttackActionOption | "spellAttack",
): attack is CharacterAttackActionOption | "spellAttack" {
  return (
    attack === "spellAttack" ||
    attack.kind === "weapon" ||
    attack.kind === "unarmedStrike"
  );
}

export function replayingFirstAttackRollOfSequence(
  index: number,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): boolean {
  return index === 0 && handledInterruptTrigger === "attackHit";
}

export function attackRollOngoingFeatureActivations(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption | "spellAttack",
): readonly AttackRollFeatureActivation[] {
  const attacker = state.combatants.get(attackerId);
  if (
    !isCharacterBattleCreatureState(attacker) ||
    state.currentTurnResources.attackRollMadeThisTurn ||
    !supportsFirstAttackRollActivation(attack)
  ) {
    return [];
  }
  return attacker.origin.execution.procedureBindings.flatMap(
    (binding): readonly AttackRollFeatureActivation[] => {
      const procedure = binding.procedure;
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "ongoingFeature"
      ) {
        return [];
      }
      const unitFeature = procedure.execution;
      if (
        unitFeature.spendsUse ||
        !canTriggerFirstAttackRollActivation(state, attackerId, unitFeature) ||
        activeOngoingFeatureOccurrencesForCombatant(state, attacker).has(
          binding.procedureRef,
        )
      ) {
        return [];
      }
      const rollMode = ongoingFeatureActivationRollMode(attack, unitFeature);
      return rollMode === undefined
        ? []
        : [{ procedureRef: binding.procedureRef, rollMode }];
    },
  );
}

export function attackRollOngoingFeatureActivationProfile(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption | "spellAttack",
  procedureRef: BattleProcedureExecutionRef | undefined,
  allowAlreadyActiveReplay: boolean,
):
  | (AttackRollFeatureActivation & {
      readonly execution: Extract<
        UnitFeatureProcedureExecution,
        { readonly kind: "ongoingFeature" }
      >;
    })
  | null {
  if (procedureRef === undefined) return null;
  const attacker = state.combatants.get(attackerId);
  if (
    !isCharacterBattleCreatureState(attacker) ||
    !supportsFirstAttackRollActivation(attack)
  ) {
    return null;
  }
  const procedure = characterUnitProcedure(
    attacker.origin.execution,
    procedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  if (
    procedure?.kind !== "unitFeature" ||
    procedure.execution.kind !== "ongoingFeature"
  ) {
    return null;
  }
  const execution = procedure.execution;
  if (!canTriggerFirstAttackRollActivation(state, attackerId, execution)) {
    return null;
  }
  const offeredActivation = attackRollOngoingFeatureActivations(
    state,
    attackerId,
    attack,
  ).find((option) => option.procedureRef === procedureRef);
  if (offeredActivation !== undefined) {
    return { ...offeredActivation, execution };
  }
  if (
    !allowAlreadyActiveReplay ||
    !activeOngoingFeatureOccurrencesForCombatant(state, attacker).has(
      procedureRef,
    )
  ) {
    return null;
  }
  const rollMode = ongoingFeatureActivationRollMode(attack, execution);
  return rollMode === undefined ? null : { procedureRef, execution, rollMode };
}

export function consumeHelpAttackForAttackRoll(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): BattleState {
  const helpIndex = state.helpAttacks.findIndex(
    (help) => help.allyId === attackerId && help.targetEnemyId === targetId,
  );
  const withoutOneShotEffects = consumeOneShotAttackRollEffects(
    state,
    attackerId,
    targetId,
  );
  if (helpIndex === -1) return withoutOneShotEffects;
  return {
    ...withoutOneShotEffects,
    helpAttacks: withoutOneShotEffects.helpAttacks.filter(
      (_, index) => index !== helpIndex,
    ),
  };
}

/**
 * The caller passes the attacker and target as they are in `state`, so the
 * only no-op is an attack without the Sap mastery.
 */
export function applyWeaponMasterySapOnHit(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
}): BattleState {
  const { state, attacker, target, attack } = input;
  const attackerId = attacker.combatantId;
  const selectedMastery = selectedWeaponMasteryProperty({
    state: input.state,
    attacker,
    attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy: input.grantedBy,
    supportProfile: WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
    event: "attackHit",
  });
  if (selectedMastery === null) {
    return state;
  }
  return battleWithSourceProcedureEffect({
    state,
    combatantId: target.combatantId,
    effect: {
      kind: "nextAttackRollBySelf",
      sourceProcedureRef: selectedMastery.procedureRef,
      sourceCombatantId: attackerId,
      mode: "disadvantage",
      expiresAt: { kind: "startOfTurn", combatantId: attackerId },
    },
  });
}

type TacticalMasterReplacementSelection = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly replacementProperties: readonly TacticalMasterReplacementMasteryProperty[];
};

export function tacticalMasterReplacementDecisionHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
  decisionKeys: Pick<
    BattleUnitFeatureDecisionHole,
    "holeId" | "holeInstanceKey"
  > = {
    holeId: TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID,
    holeInstanceKey: TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_INSTANCE,
  },
): BattleUnitFeatureDecisionHole | null {
  const selection = tacticalMasterReplacementSelection(
    state,
    attackerId,
    attack,
    grantedBy,
  );
  return selection === null
    ? null
    : {
        kind: "unitFeatureDecision",
        ...decisionKeys,
        label: "Tactical Master mastery replacement",
        choices: TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES,
      };
}

export function tacticalMasterAttackWithReplacement<
  TAttack extends SupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: TAttack;
  readonly grantedBy: AttackGrant;
  readonly decision:
    | Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>
    | undefined;
}):
  | { readonly tag: "ok"; readonly attack: TAttack }
  | { readonly tag: "invalid"; readonly message: string } {
  const selection = tacticalMasterReplacementSelection(
    input.state,
    input.attackerId,
    input.attack,
    input.grantedBy,
  );
  if (selection === null) {
    return input.decision === undefined
      ? { tag: "ok", attack: input.attack }
      : {
          tag: "invalid",
          message:
            "Tactical Master replacement is only valid for an eligible weapon mastery attack.",
        };
  }
  if (input.decision === undefined || input.decision.value === "decline") {
    return { tag: "ok", attack: input.attack };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!isTacticalMasterReplacementMasteryProperty(input.decision.value)) {
    return {
      tag: "invalid",
      message:
        "Tactical Master replacement choice is not one of the supported mastery options.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!selection.replacementProperties.includes(input.decision.value)) {
    return {
      tag: "invalid",
      message:
        "Tactical Master replacement choice is not admitted by the feature profile.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    attack: weaponAttackWithMasteryProperty(input.attack, input.decision.value),
  };
}

/**
 * Whether Push can move the creature: "you can push the creature up to 10 feet
 * straight away from yourself if it is Large or smaller" (SRD 5.2.1
 * equipment.md, Push).
 */
export function weaponMasteryPushCanMoveTarget(
  state: BattleState,
  target: BattleCreatureState,
): boolean {
  return creatureSizeIsAtMost(combatantEffectiveSize(state, target), "large");
}

/**
 * The caller passes the attacker and target as they are in `state`. The
 * result is `ok` with no shove pushes only when the attack lacks the Push
 * mastery; malformed fills return `invalid`.
 */
export function applyWeaponMasteryPushOnHit(input: {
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
  | { readonly tag: "invalid"; readonly message: string } {
  const { attacker, target } = input;
  const selectedMastery = selectedWeaponMasteryProperty({
    state: input.state,
    attacker,
    attack: input.attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy: input.grantedBy,
    supportProfile: WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
    event: "attackHit",
  });
  if (selectedMastery === null) {
    return { tag: "ok", state: input.state, shovePushes: [] };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!weaponMasteryPushCanMoveTarget(input.state, target)) {
    return {
      tag: "invalid",
      message: "Weapon Mastery Push target must be Large or smaller.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const pushDisposition = weaponMasteryPushDispositionForAttack({
    attackerId: attacker.combatantId,
    targetId: target.combatantId,
    attack: input.attack,
    targetSpatialFacts: input.targetSpatialFacts,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (pushDisposition === undefined) {
    return {
      tag: "invalid",
      message:
        "Weapon Mastery Push requires caller-supplied straight-away push disposition.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  const distanceIssue = weaponMasteryPushDistanceIssue(pushDisposition);
  if (distanceIssue !== null) {
    return { tag: "invalid", message: distanceIssue };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    state: input.state,
    shovePushes: [
      {
        targetId: target.combatantId,
        disposition: pushDisposition,
      },
    ],
  };
}

function weaponMasteryPushDispositionForAttack(input: {
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}):
  | Extract<
      BattleTargetSpatialFact,
      { readonly kind: "weaponMasteryPushDisposition" }
    >["disposition"]
  | undefined {
  return input.targetSpatialFacts.find(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "weaponMasteryPushDisposition" }
    > =>
      fact.kind === "weaponMasteryPushDisposition" &&
      fact.attackerId === input.attackerId &&
      fact.targetId === input.targetId &&
      attackExecutionSelectionMatchesOption(fact, input.attack),
  )?.disposition;
}

/**
 * The caller passes the attacker and target as they are in `state`, so the
 * only no-ops are no damage and an attack without the Slow mastery.
 */
export function applyWeaponMasterySlowAfterDamage(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  readonly target: BattleCreatureState;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly damageAmount: number;
}): BattleState {
  if (input.damageAmount <= 0) {
    return input.state;
  }
  const { attacker, target } = input;
  const attackerId = attacker.combatantId;
  const selectedMastery = selectedWeaponMasteryProperty({
    state: input.state,
    attacker,
    attack: input.attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy: input.grantedBy,
    supportProfile: WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
    event: "attackDamageDealt",
  });
  if (selectedMastery === null) {
    return input.state;
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: selectedMastery.procedureRef,
      sourceCombatantId: attackerId,
      change: {
        kind: "delta",
        deltaFeet: movementDeltaFeet(-WEAPON_MASTERY_SPEED_REDUCTION_FEET),
      },
      overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
      expiresAt: { kind: "startOfTurn", combatantId: attackerId },
    },
  });
  const activeEffects = [
    ...allocation.owner.activeEffects.filter(
      (effect) =>
        !(
          effect.kind === "speedModifier" &&
          "sourceProcedureRef" in effect &&
          effect.sourceProcedureRef === selectedMastery.procedureRef
        ),
    ),
    allocation.effect,
  ];
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(target.combatantId, {
      ...allocation.owner,
      activeEffects,
    }),
  };
}

export function applyWeaponMasteryToppleSavingThrow(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      /** Whether the target failed the save, and was knocked Prone. */
      readonly failed: boolean;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const outcomes = savingThrowOutcomesThatStand(fill.value).outcomes;
  // A chosen Topple forces the save: the use's owner declines with the use
  // decision, so the save has exactly the attacked creature's outcome.
  if (outcomes.length !== 1 || outcomes[0]?.targetId !== targetId) {
    return {
      tag: "invalid",
      message:
        "Weapon Mastery Topple save must have one outcome, for the attacked creature.",
    };
  }
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fill.relationshipFacts ?? [],
    attackerId,
    [targetId],
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      attackerId,
      "enemySavingThrow",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    return {
      tag: "invalid",
      message:
        "Weapon Mastery Topple relationship facts must answer the saving-throw hole request.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowExtendedState = extendSavingThrowOngoingFeatures(
    state,
    attackerId,
    [targetId],
    relationshipFacts,
  );
  if (outcomes[0].succeeded) {
    return { tag: "ok", state: savingThrowExtendedState, failed: false };
  }
  const target = savingThrowExtendedState.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (target === undefined) {
    return {
      tag: "invalid",
      message: "Weapon Mastery Topple target is no longer in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    failed: true,
    state: {
      ...savingThrowExtendedState,
      combatants: new Map(savingThrowExtendedState.combatants).set(targetId, {
        ...battleCreatureStateWithKnockOutPreservedConditions(
          target,
          applyCondition(target.standaloneConditions, "prone"),
        ),
      }),
    },
  };
}

/** The decision whether to make Cleave's attack, once it is selected. */
export const WEAPON_MASTERY_CLEAVE_DECISION_HOLE: BattleUnitFeatureDecisionHole =
  {
    kind: "unitFeatureDecision",
    holeId: WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID,
    holeInstanceKey: WEAPON_MASTERY_CLEAVE_DECISION_HOLE_INSTANCE,
    label: "Use Cleave",
    choices: ["use", "decline"],
  };

/** What a follow-up attack asks about its target, as any attack does. */
function followUpAttackTargetRequest(
  state: BattleState,
  attackerId: CombatantId,
  attack: BoundCharacterWeaponAttackActionOption,
  choices: readonly CombatantId[],
): BattleAttackTargetRequest {
  return {
    actorId: attackerId,
    selection: attackExecutionSelectionForOption(attack),
    targetConstraint: attackTargetConstraint(attack),
    ...projectileDeflectionRequest(state, attack),
    ...attackTargetFactRequests(state, attackerId, attack, choices),
  };
}

/** The fact that makes a creature Cleave's second target. */
function cleaveSecondTargetFactRequest(
  attackerId: CombatantId,
  firstTargetId: CombatantId,
): BattleChosenTargetFactRequest<"cleaveSecondTargetWithin5FeetOfFirstTarget"> {
  return {
    kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
    attackerId,
    firstTargetId,
  };
}

export function weaponMasteryCleaveTargetHole(
  state: BattleState,
  attackerId: CombatantId,
  firstTargetId: CombatantId,
  attack: BoundCharacterWeaponAttackActionOption,
): BattleTargetChoiceHole {
  const choices = followUpAttackTargetChoices(state, attackerId, firstTargetId);
  return {
    kind: "targetChoice",
    holeId: WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID,
    holeInstanceKey: WEAPON_MASTERY_CLEAVE_TARGET_HOLE_INSTANCE,
    label: "Cleave second target",
    requiresTableSpatialFact: true,
    attack: followUpAttackTargetRequest(state, attackerId, attack, choices),
    targetSpatialFactRequest: cleaveSecondTargetFactRequest(
      attackerId,
      firstTargetId,
    ),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      attackerId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId,
          },
        }
      : {}),
    choices,
    acceptsDecline: true,
  };
}

export function weaponMasteryCleaveAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  requiredRollMode: AttackRollMode | undefined,
): BattleAttackRollHole {
  return {
    ...attackRollHole(
      state.combatants.get(attackerId),
      attack,
      requiredRollMode,
    ),
    holeId: WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
    holeInstanceKey: WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_INSTANCE,
    label: "Cleave attack roll",
  };
}

/**
 * The attack a follow-up attack makes with the same weapon. Its damage takes
 * the attack's ability modifier as the follow-up attack says.
 */
export function followUpAttackWithSameWeapon(
  attack: BoundCharacterWeaponAttackActionOption,
  followUpAttack: BattleFollowUpAttack,
): BoundCharacterWeaponAttackActionOption;
export function followUpAttackWithSameWeapon(
  attack: CharacterWeaponAttackActionOption,
  followUpAttack: BattleFollowUpAttack,
): CharacterWeaponAttackActionOption;
export function followUpAttackWithSameWeapon(
  attack: CharacterWeaponAttackActionOption,
  followUpAttack: BattleFollowUpAttack,
): CharacterWeaponAttackActionOption {
  return Match.value(followUpAttack.damageAbilityModifier).pipe(
    Match.when("added", () => attack),
    Match.when("negativeOnly", () => ({
      ...attack,
      damageAbilityModifier: negativeOnlyAbilityModifier(
        attack.abilityModifier,
      ),
      ...(attack.alternateAbilityChoices === undefined
        ? {}
        : {
            alternateAbilityChoices: negativeOnlyDamageAbilityChoices(
              attack.alternateAbilityChoices,
            ),
          }),
    })),
    Match.exhaustive,
  );
}

/**
 * A follow-up attack the attacker may make: the use that grants it, and the
 * attack it is.
 */
export type FollowUpAttackSelection = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly followUpAttack: BattleFollowUpAttack;
};

/** The decision whether to make Horde Breaker's attack, once it is selected. */
export const HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE: BattleUnitFeatureDecisionHole =
  {
    kind: "unitFeatureDecision",
    holeId: HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID,
    holeInstanceKey: HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_INSTANCE,
    label: "Use Horde Breaker",
    choices: ["use", "decline"],
  };

/** The fact that makes a creature Horde Breaker's second target. */
function hordeBreakerSecondTargetFactRequest(
  attackerId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  originalTargetId: CombatantId,
): BattleChosenTargetFactRequest<"hordeBreakerSecondTargetEligible"> {
  return {
    kind: "hordeBreakerSecondTargetEligible",
    attackerId,
    sourceProcedureRef,
    originalTargetId,
  };
}

export function huntersPreyHordeBreakerTargetHole(
  state: BattleState,
  attackerId: CombatantId,
  firstTargetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  attack: BoundCharacterWeaponAttackActionOption,
): BattleTargetChoiceHole {
  const choices = followUpAttackTargetChoices(state, attackerId, firstTargetId);
  return {
    kind: "targetChoice",
    holeId: HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID,
    holeInstanceKey: HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_INSTANCE,
    label: "Horde Breaker second target",
    requiresTableSpatialFact: true,
    attack: followUpAttackTargetRequest(state, attackerId, attack, choices),
    targetSpatialFactRequest: hordeBreakerSecondTargetFactRequest(
      attackerId,
      sourceProcedureRef,
      firstTargetId,
    ),
    procedureRef: sourceProcedureRef,
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      attackerId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId,
          },
        }
      : {}),
    choices,
    acceptsDecline: true,
  };
}

export function huntersPreyHordeBreakerAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  requiredRollMode: AttackRollMode | undefined,
): BattleAttackRollHole {
  return {
    ...attackRollHole(
      state.combatants.get(attackerId),
      attack,
      requiredRollMode,
    ),
    holeId: HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
    holeInstanceKey: HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_INSTANCE,
    label: "Horde Breaker attack roll",
  };
}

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
export function followUpAttackDamageHole(
  procedure: FollowUpAttackProcedure,
  request: FollowUpAttackDamageRequest,
): BattleDamageRollHole {
  const { attack, critical, attackRoll } = request;
  const expression = weaponAttackDamageExpression(
    attack,
    critical,
    attackRoll,
    request.attackDamageRiders,
    request.spellWeaponDamageRiders,
    request.spellTargetDamageRiders,
    request.ongoingDamageModifier,
  );
  const damageDieFloorProcedureRefs = attackDamageDieFloorChoiceProcedureRefs(
    request.damageDieFloorChoiceProcedureRefs,
  );
  const spellDamageRollAbilityModifiers =
    attackSpellDamageRollAbilityModifierOptions(
      request.spellDamageRollAbilityModifierOffer,
      attackDamageComponents(
        attack,
        critical,
        attackRoll,
        request.attackDamageRiders,
        request.spellWeaponDamageRiders,
        request.spellTargetDamageRiders,
      ),
    );
  return withSpellDamageRollAbilityModifierOptions<BattleDamageRollHole>(
    {
      kind: "rolledDice",
      ...followUpAttackDamageHoleIdentity(procedure),
      label: `${followUpAttackName(procedure)} damage (${expression})`,
      attack: unboundAttackActionOption(attack),
      critical,
      damageDice: attackDamageDiceRequest({
        attack,
        critical,
        attackRoll,
        attackDamageRiders: request.attackDamageRiders,
        spellWeaponDamageRiders: request.spellWeaponDamageRiders,
        spellTargetDamageRiders: request.spellTargetDamageRiders,
      }),
      ...nonEmptyArrayProperty(
        "attackDamageRiders",
        request.attackDamageRiders,
      ),
      ...nonEmptyArrayProperty(
        "spellWeaponDamageRiders",
        request.spellWeaponDamageRiders,
      ),
      ...nonEmptyArrayProperty(
        "spellTargetDamageRiders",
        request.spellTargetDamageRiders,
      ),
      ...(damageDieFloorProcedureRefs === null
        ? {}
        : {
            attackDamageDieFloorChoiceProcedureRefs:
              damageDieFloorProcedureRefs,
          }),
    },
    spellDamageRollAbilityModifiers,
  );
}

/** The name a follow-up attack's holes are labelled with. */
export function followUpAttackName(procedure: FollowUpAttackProcedure): string {
  return Match.value(procedure).pipe(
    Match.when("weaponMasteryCleave", () => "Cleave"),
    Match.when("huntersPreyHordeBreaker", () => "Horde Breaker"),
    Match.exhaustive,
  );
}

/** The ids of a follow-up attack's damage roll hole. */
export function followUpAttackDamageHoleIdentity(
  procedure: FollowUpAttackProcedure,
): Pick<BattleDamageRollHole, "holeId" | "holeInstanceKey"> {
  return Match.value(procedure).pipe(
    Match.when("weaponMasteryCleave", () => ({
      holeId: WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
      holeInstanceKey: WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_INSTANCE,
    })),
    Match.when("huntersPreyHordeBreaker", () => ({
      holeId: HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
      holeInstanceKey: HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_INSTANCE,
    })),
    Match.exhaustive,
  );
}

type AdditionalWeaponAttackTargetAdmission = NonNullable<
  ReturnType<typeof creatureAttackTargetAdmission>
> & { readonly target: BattleCreatureState };

export function huntersPreyHordeBreakerTargetAdmission(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly firstTargetId: CombatantId;
  readonly secondTarget: BattleCreatureState | undefined;
  readonly attack: CharacterWeaponAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AdditionalWeaponAttackTargetAdmission | null {
  const secondTarget = input.secondTarget;
  if (secondTarget === undefined) return null;
  const request = hordeBreakerSecondTargetFactRequest(
    input.attackerId,
    input.sourceProcedureRef,
    input.firstTargetId,
  );
  if (
    secondTarget.combatantId === input.firstTargetId ||
    !input.targetSpatialFacts.some(
      (fact) =>
        factAnswersRequest(fact, request) &&
        fact.secondTargetId === secondTarget.combatantId,
    )
  )
    return null;
  const admission = creatureAttackTargetAdmission(
    input.state,
    input.attackerId,
    secondTarget,
    input.attack,
    input.targetSpatialFacts,
  );
  return admission === null ||
    attackMovementFactIssue(
      input.attackerId,
      secondTarget.combatantId,
      input.attack,
      input.targetSpatialFacts,
    ) !== null
    ? null
    : { ...admission, target: secondTarget };
}

export function huntersPreyHordeBreakerTargetIsLegal(
  input: Parameters<typeof huntersPreyHordeBreakerTargetAdmission>[0],
): boolean {
  return huntersPreyHordeBreakerTargetAdmission(input) !== null;
}

export function recordHuntersPreyHordeBreakerUsed(
  state: BattleState,
  attackerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): BattleState {
  return state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn.some(
    (usage) =>
      usage.attackerId === attackerId && usage.procedureRef === procedureRef,
  )
    ? state
    : {
        ...state,
        currentTurnResources: {
          ...state.currentTurnResources,
          huntersPreyHordeBreakerUsedThisTurn: [
            ...state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
            { attackerId, procedureRef },
          ],
        },
      };
}

/** The living creatures on the battlefield that a follow-up attack could be made against. */
function followUpAttackTargetChoices(
  state: BattleState,
  attackerId: CombatantId,
  firstTargetId: CombatantId,
): readonly CombatantId[] {
  return combatantsOnBattlefield(state)
    .filter(
      (combatant) =>
        combatant.combatantId !== attackerId &&
        combatant.combatantId !== firstTargetId &&
        !zeroHpLifecycleIsTerminal(combatant),
    )
    .map(({ combatantId }) => combatantId);
}

/** Whether an attack on the target can be followed by one on another creature. */
function followUpAttackIsAllowed(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return (
    state.combatants.has(targetId) &&
    followUpAttackTargetChoices(state, attackerId, targetId).length > 0 &&
    !rolledTurnBehaviorAllowsOnlyOneMeleeAttack(state, attackerId)
  );
}

/**
 * The Horde Breaker attack that may follow the attacker's attack, or null.
 * `state` has the ammunition of the attack it follows already spent.
 */
export function huntersPreyHordeBreakerSelection(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): FollowUpAttackSelection | null {
  if (
    attack.kind !== "weapon" ||
    // Horde Breaker's second attack uses the same weapon, which a throw has
    // already sent out of the attacker's hand.
    weaponAttackIsThrown(attack) ||
    // A Loading weapon fires one piece of ammunition per action or Bonus
    // Action, and the attack Horde Breaker follows has fired it (SRD
    // "Loading").
    attackFiresLoadingWeapon(attack) ||
    !followUpAttackIsAllowed(state, attackerId, targetId)
  ) {
    return null;
  }
  const attacker = state.combatants.get(attackerId);
  if (
    !isCharacterBattleCreatureState(attacker) ||
    !ammunitionForAttackIsReady(state, attacker, attack)
  ) {
    return null;
  }
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    grantedBy,
  );
  const selections = attacker.origin.execution.procedureBindings.flatMap(
    (candidate): readonly FollowUpAttackSelection[] => {
      const procedure = candidate.procedure;
      return !state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn.some(
        (usage) =>
          usage.attackerId === attackerId &&
          usage.procedureRef === candidate.procedureRef,
      ) &&
        procedure.kind === "unitSupportProfile" &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === HUNTERS_PREY_SUPPORT_PROFILE &&
        procedure.execution.huntersPrey.kind ===
          "nearbyDifferentTargetSameWeaponAttack" &&
        attackOutcomeTriggerFires(
          procedure.execution.huntersPrey.trigger,
          "attackMade",
          facts,
        )
        ? [
            {
              procedureRef: candidate.procedureRef,
              followUpAttack: procedure.execution.huntersPrey.followUpAttack,
            },
          ]
        : [];
    },
  );
  return selections[0] ?? null;
}

function negativeOnlyDamageAbilityChoices(
  choices: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>,
): ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice> {
  const [firstChoice, ...remainingChoices] = choices;
  return [
    negativeOnlyDamageAbilityChoice(firstChoice),
    ...remainingChoices.map(negativeOnlyDamageAbilityChoice),
  ];
}

function negativeOnlyDamageAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
): CharacterWeaponAttackAbilityChoice {
  return {
    ...choice,
    damageAbilityModifier: negativeOnlyAbilityModifier(choice.abilityModifier),
  };
}

/** An ability modifier added to damage only when it is negative. */
function negativeOnlyAbilityModifier(
  modifier: AbilityModifier,
): AbilityModifier {
  return modifier < 0 ? modifier : abilityModifier(0);
}

export function weaponMasteryCleaveTargetAdmission(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly firstTargetId: CombatantId;
  readonly secondTarget: BattleCreatureState | undefined;
  readonly attack: CharacterWeaponAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): AdditionalWeaponAttackTargetAdmission | null {
  const secondTarget = input.secondTarget;
  if (secondTarget === undefined) return null;
  const request = cleaveSecondTargetFactRequest(
    input.attackerId,
    input.firstTargetId,
  );
  if (
    secondTarget.combatantId === input.firstTargetId ||
    !input.targetSpatialFacts.some(
      (fact) =>
        factAnswersRequest(fact, request) &&
        fact.secondTargetId === secondTarget.combatantId,
    )
  )
    return null;
  const admission = creatureAttackTargetAdmission(
    input.state,
    input.attackerId,
    secondTarget,
    input.attack,
    input.targetSpatialFacts,
  );
  return admission === null ? null : { ...admission, target: secondTarget };
}

export function weaponMasteryCleaveTargetIsLegal(
  input: Parameters<typeof weaponMasteryCleaveTargetAdmission>[0],
): boolean {
  return weaponMasteryCleaveTargetAdmission(input) !== null;
}

export function recordWeaponMasteryCleaveUsed(
  state: BattleState,
  attackerId: CombatantId,
): BattleState {
  return state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
    attackerId,
  )
    ? state
    : {
        ...state,
        currentTurnResources: {
          ...state.currentTurnResources,
          weaponMasteryCleaveAttackersUsedThisTurn: [
            ...state.currentTurnResources
              .weaponMasteryCleaveAttackersUsedThisTurn,
            attackerId,
          ],
        },
      };
}

export function weaponMasteryCleaveSelection(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): FollowUpAttackSelection | null {
  if (
    !followUpAttackIsAllowed(state, attackerId, targetId) ||
    state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
      attackerId,
    )
  ) {
    return null;
  }
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) return null;
  const masteryAttack = weaponMasteryPropertyAttack({
    state,
    attacker,
    attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy,
    supportProfile: WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  });
  if (masteryAttack === null) return null;
  const selections =
    masteryAttack.attacker.origin.execution.procedureBindings.flatMap(
      (candidate): readonly FollowUpAttackSelection[] => {
        const procedure = candidate.procedure;
        return procedure.kind === "unitSupportProfile" &&
          typeof procedure.execution === "object" &&
          procedure.execution.kind === WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE &&
          attackOutcomeTriggerFires(
            procedure.execution.trigger,
            "attackHit",
            masteryAttack.facts,
          )
          ? [
              {
                procedureRef: candidate.procedureRef,
                followUpAttack: procedure.execution.followUpAttack,
              },
            ]
          : [];
      },
    );
  return selections[0] ?? null;
}

function tacticalMasterReplacementSelection(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): TacticalMasterReplacementSelection | null {
  // The replacement is offered with the attacker's own attack decisions, so
  // only on the attacker's turn.
  if (attack.kind !== "weapon" || currentActorId(state) !== attackerId) {
    return null;
  }
  const attacker = state.combatants.get(attackerId);
  if (!isCharacterBattleCreatureState(attacker)) {
    return null;
  }
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    grantedBy,
  );
  const binding = attacker.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitSupportProfile" &&
      typeof candidate.procedure.execution === "object" &&
      candidate.procedure.execution.kind ===
        TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE &&
      attackOutcomeTriggerFires(
        candidate.procedure.execution.trigger,
        "attackMade",
        facts,
      ),
  );
  return binding === undefined ||
    binding.procedure.kind !== "unitSupportProfile" ||
    typeof binding.procedure.execution !== "object" ||
    binding.procedure.execution.kind !==
      TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE
    ? null
    : {
        procedureRef: binding.procedureRef,
        replacementProperties:
          binding.procedure.execution.replacementProperties,
      };
}

function weaponAttackWithMasteryProperty<
  TAttack extends SupportedAttackActionOption,
>(
  attack: TAttack,
  property: TacticalMasterReplacementMasteryProperty,
): TAttack {
  return attack.kind !== "weapon"
    ? attack
    : {
        ...attack,
        weapon: {
          ...attack.weapon,
          masteryProperty: property,
        },
      };
}

function isTacticalMasterReplacementMasteryProperty(
  value: Extract<BattleFill, { readonly kind: "unitFeatureDecision" }>["value"],
): value is TacticalMasterReplacementMasteryProperty {
  return value === "push" || value === "sap" || value === "slow";
}

function creatureSizeIsAtMost(
  actual: (typeof SIZES)[number],
  maximum: (typeof SIZES)[number],
): boolean {
  return SIZES.indexOf(actual) <= SIZES.indexOf(maximum);
}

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

/**
 * A character's weapon attack whose weapon has the mastery property, with
 * the attack outcome facts its mastery triggers are tested against.
 */
function weaponMasteryPropertyAttack(
  input: WeaponMasteryPropertySelectionInput,
): {
  readonly attack: CharacterWeaponAttackActionOption;
  readonly attacker: CharacterBattleCreatureState;
  readonly facts: AttackOutcomeFacts;
} | null {
  const attack = input.attack;
  const property = weaponMasteryExecutionPropertyForSupportProfile(
    input.supportProfile,
  );
  if (
    property === undefined ||
    attack.kind !== "weapon" ||
    !("masteryProperty" in attack.weapon) ||
    attack.weapon.masteryProperty !== property
  ) {
    return null;
  }
  const attacker = input.attacker;
  if (!isCharacterBattleCreatureState(attacker)) {
    return null;
  }
  const facts = attackOutcomeFactsForAttack(
    input.state,
    attacker.combatantId,
    attack,
    input.target,
    input.grantedBy,
  );
  return { attack, attacker, facts };
}

export function selectedWeaponMasteryProperty(
  input: WeaponMasteryPropertySelectionInput & {
    readonly event: AttackOutcomeEvent;
  },
): SelectedWeaponMasteryProperty | null {
  const masteryAttack = weaponMasteryPropertyAttack(input);
  if (masteryAttack === null) return null;
  const binding =
    masteryAttack.attacker.origin.execution.procedureBindings.find(
      (candidate) =>
        candidate.procedure.kind === "unitSupportProfile" &&
        typeof candidate.procedure.execution === "object" &&
        candidate.procedure.execution.kind === input.supportProfile &&
        "trigger" in candidate.procedure.execution &&
        attackOutcomeTriggerFires(
          candidate.procedure.execution.trigger,
          input.event,
          masteryAttack.facts,
        ),
    );
  return binding === undefined
    ? null
    : { attack: masteryAttack.attack, procedureRef: binding.procedureRef };
}

export function consumeSelfAttackRollEffects(
  state: BattleState,
  attackerId: CombatantId,
  targetId?: CombatantId,
): BattleState {
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) {
    return state;
  }
  const isConsumed = (effect: BattleActiveEffect) =>
    effect.kind === "nextAttackRollBySelf" ||
    (effect.kind === "vexNextAttackRoll" && effect.targetId === targetId);
  const consumed = attacker.activeEffects.filter(isConsumed);
  const activeEffects = attacker.activeEffects.filter(
    (effect) => !isConsumed(effect),
  );
  if (activeEffects.length === attacker.activeEffects.length) {
    return state;
  }
  const combatants = new Map(state.combatants).set(attackerId, {
    ...attacker,
    activeEffects,
  });
  return {
    ...state,
    combatants:
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
        combatants,
        consumed.flatMap((effect) => {
          const source = spellConcentrationEffectSourceFromEffect(effect);
          return source === null ? [] : [source];
        }),
      ),
  };
}

export function consumeOneShotAttackRollEffects(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): BattleState {
  const stateWithoutSelfEffects = consumeSelfAttackRollEffects(
    state,
    attackerId,
    targetId,
  );
  const target = stateWithoutSelfEffects.combatants.get(targetId);
  const combatants = new Map(stateWithoutSelfEffects.combatants);
  let changed = false;
  if (target !== undefined) {
    const activeEffects = target.activeEffects.filter(
      (effect) => effect.kind !== "nextAttackRollAgainstSelf",
    );
    if (activeEffects.length !== target.activeEffects.length) {
      changed = true;
      combatants.set(targetId, { ...target, activeEffects });
    }
  }
  return changed
    ? { ...stateWithoutSelfEffects, combatants }
    : stateWithoutSelfEffects;
}

export function extendAttackRollOngoingFeatures(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  relationshipFacts: readonly BattleAttackRollRelationshipFact[],
): BattleState {
  if (!attackRollTargetIsEnemy(relationshipFacts, attackerId, targetId)) {
    return state;
  }
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) return state;
  const activeOngoingFeatureOccurrences =
    activeOngoingFeatureOccurrencesForCombatant(state, attacker);
  if (
    ![...activeOngoingFeatureOccurrences].some(([key]) =>
      ongoingFeatureProfileHasExtensionTrigger(
        ongoingFeatureProfileForSourceKey(attacker, key),
        "attackRollAgainstEnemy",
      ),
    )
  ) {
    return state;
  }
  const nextOccurrences = new Map(attacker.activeOngoingFeatureOccurrences);
  for (const [key, occurrence] of activeOngoingFeatureOccurrences) {
    if (
      ongoingFeatureProfileHasExtensionTrigger(
        ongoingFeatureProfileForSourceKey(attacker, key),
        "attackRollAgainstEnemy",
      )
    ) {
      nextOccurrences.set(
        key,
        extendOngoingFeatureToEndOfNextTurn(state, attackerId, occurrence),
      );
    }
  }
  const nextActor = {
    ...attacker,
    activeOngoingFeatureOccurrences: nextOccurrences,
  };
  return {
    ...state,
    combatants: new Map(state.combatants).set(attackerId, nextActor),
  };
}

export function extendSavingThrowOngoingFeatures(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  relationshipFacts: readonly BattleSavingThrowRelationshipFact[],
): BattleState {
  if (!savingThrowTargetsEnemy(relationshipFacts, actorId, targetIds)) {
    return state;
  }
  const actor = state.combatants.get(actorId);
  if (actor === undefined) return state;
  const activeOngoingFeatureOccurrences =
    activeOngoingFeatureOccurrencesForCombatant(state, actor);
  if (
    ![...activeOngoingFeatureOccurrences].some(([key]) =>
      ongoingFeatureProfileHasExtensionTrigger(
        ongoingFeatureProfileForSourceKey(actor, key),
        "enemySavingThrow",
      ),
    )
  ) {
    return state;
  }
  const nextOccurrences = new Map(actor.activeOngoingFeatureOccurrences);
  for (const [key, occurrence] of activeOngoingFeatureOccurrences) {
    if (
      ongoingFeatureProfileHasExtensionTrigger(
        ongoingFeatureProfileForSourceKey(actor, key),
        "enemySavingThrow",
      )
    ) {
      nextOccurrences.set(
        key,
        extendOngoingFeatureToEndOfNextTurn(state, actorId, occurrence),
      );
    }
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...actor,
      activeOngoingFeatureOccurrences: nextOccurrences,
    }),
  };
}

type AcceptedOngoingFeatureActivation = Pick<
  NonNullable<ReturnType<typeof attackRollOngoingFeatureActivationProfile>>,
  "procedureRef" | "execution"
>;

export function recordAttackRollOngoingFeatures(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  activatedOngoingFeatureProfile: AcceptedOngoingFeatureActivation | null,
  relationshipFacts: readonly BattleAttackRollRelationshipFact[],
  hit: boolean,
): BattleState {
  const hitState = recordAttackRollDefenseHit(state, attackerId, targetId, hit);
  const recorded = recordCurrentTurnAttackRoll(
    hitState,
    attackerId,
    activatedOngoingFeatureProfile,
  );
  return attackerId === currentActorId(state)
    ? extendAttackRollOngoingFeatures(
        recorded,
        attackerId,
        targetId,
        relationshipFacts,
      )
    : recorded;
}

export function recordCurrentTurnAttackRoll(
  state: BattleState,
  attackerId: CombatantId,
  activatedOngoingFeatureProfile: AcceptedOngoingFeatureActivation | null,
): BattleState {
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined || attackerId !== currentActorId(state)) {
    return state;
  }
  const recklessAttackWhileRagingUses =
    isCharacterBattleCreatureState(attacker) &&
    activatedOngoingFeatureProfile !== null &&
    ongoingFeatureProfileIsRecklessAttackForFrenzy(
      activatedOngoingFeatureProfile.execution,
    )
      ? activeRageSourceKeysForFrenzy(attacker).map((rageSourceKey) => ({
          attackerId,
          recklessAttackSourceKey: activatedOngoingFeatureProfile.procedureRef,
          rageSourceKey,
        }))
      : [];
  const withActivatedOngoingFeature =
    activatedOngoingFeatureProfile === null
      ? state
      : stateWithActiveOngoingFeatureOccurrence(
          state,
          attacker,
          attackerId,
          activatedOngoingFeatureProfile,
        );
  return {
    ...withActivatedOngoingFeature,
    currentTurnResources: {
      ...withActivatedOngoingFeature.currentTurnResources,
      attackRollMadeThisTurn: true,
      recklessAttackWhileRagingUsedThisTurn: [
        ...withActivatedOngoingFeature.currentTurnResources
          .recklessAttackWhileRagingUsedThisTurn,
        ...recklessAttackWhileRagingUses.filter(
          (usage) =>
            !withActivatedOngoingFeature.currentTurnResources.recklessAttackWhileRagingUsedThisTurn.some(
              (existing) =>
                existing.attackerId === usage.attackerId &&
                existing.recklessAttackSourceKey ===
                  usage.recklessAttackSourceKey &&
                existing.rageSourceKey === usage.rageSourceKey,
            ),
        ),
      ],
    },
  };
}

export function stateWithActiveOngoingFeatureOccurrence(
  state: BattleState,
  actor: BattleCreatureState,
  actorId: CombatantId,
  activation: {
    readonly procedureRef: BattleProcedureExecutionRef;
    readonly execution: Extract<
      UnitFeatureProcedureExecution,
      { readonly kind: "ongoingFeature" }
    >;
  },
): BattleState {
  const occurrences = new Map(actor.activeOngoingFeatureOccurrences);
  occurrences.set(
    activation.procedureRef,
    activeOngoingFeatureOccurrenceFromExecution(
      state,
      actorId,
      activation.execution,
    ),
  );
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...actor,
      activeOngoingFeatureOccurrences: occurrences,
    }),
  };
}

/**
 * Whether a roll has the mode its question states. Without a mode the battle
 * knows nothing that gives the roll one, and the table may still say that it has
 * Advantage or Disadvantage: "The GM can also decide that circumstances grant
 * Advantage or impose Disadvantage" (.references/srd-5.2.1/playing-the-game.md).
 * Over MCP the roll itself is the only place to say so.
 */
export function attackRollModeMatches(
  roll: BattleAttackRollResult,
  requiredMode: AttackRollMode | undefined,
): boolean {
  const tableSource = admittedTableSource(roll);
  if (tableSource === undefined) {
    return (
      requiredMode === undefined ||
      d20TestRollMode(roll.d20TestRoll) === requiredMode
    );
  }
  return (
    d20TestRollMode(roll.d20TestRoll) ===
    combineD20TestRollMode(
      mechanicalD20TestRollModeSources(requiredMode),
      tableSource,
    )
  );
}

/** A roll, and what decides which mode it has to have. */
type JudgedAttackRoll = {
  readonly roll: BattleAttackRollResult;
  /** The mode that the battle as it is now gives a roll. */
  readonly requiredMode: AttackRollMode | undefined;
  /**
   * Whether the attack goes on after the Reactions to this roll's hit. The roll
   * was judged before them, and what gave it Advantage can be used up since
   * (spells.md, Guiding Bolt: "the next attack roll").
   */
  readonly hitReactionsAreDone: boolean;
};

/** Whether a roll has the mode it needs, or had it when it was made. */
export function attackRollModeStands(judged: JudgedAttackRoll): boolean {
  return (
    judged.hitReactionsAreDone ||
    attackRollModeMatches(judged.roll, judged.requiredMode)
  );
}

/** The mode in which a roll's rerolls are made: its own once it stands. */
export function attackRollRerollMode(
  judged: JudgedAttackRoll,
): AttackRollMode | undefined {
  return judged.hitReactionsAreDone
    ? d20TestRollMode(judged.roll.d20TestRoll)
    : judged.requiredMode;
}

export function qualifiedAttackRollMode(
  state: BattleState,
  attackerId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
  observerSenses: BattleObserverSenses | undefined,
  frightenedRollHoleId = ATTACK_ROLL_HOLE_ID,
): ReturnType<typeof requiredAttackRollMode> {
  const evidence = qualifyAttackEnemyProximity(
    state,
    attackerId,
    attack,
    facts,
  );
  if (isSpatialQualificationIssue(evidence)) return evidence;
  return requiredAttackRollMode(
    state,
    attackerId,
    target,
    attack,
    facts,
    evidence,
    false,
    observerSenses,
    frightenedRollHoleId,
  );
}

/**
 * The senses that reach across a weapon, Unarmed Strike or Stat Block attack.
 * Unstated cover is none on either side, as for the target's Armor Class, so
 * silence never hides the attacker from the target's Blindsight. A table that
 * said the target can't see the attacker counted its senses: then only a cover
 * that it stated too lets Blindsight through.
 */
function weaponAttackObserverSenses(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
  observerSenses: BattleObserverSenses | undefined,
): CreatureAttackSight {
  const spatial = attackTargetDistanceFact(facts, attackerId, targetId, attack);
  return spatial === null
    ? {}
    : attackObserverSenses(
        state,
        {
          attackerId,
          targetId,
          attackerSenses: combatantSenses(state, attackerId, observerSenses),
          targetSenses: combatantSenses(state, targetId, observerSenses),
        },
        {
          distanceFeet: spatial.distanceFeet,
          cover: spatial.cover ?? "none",
          attackerCover:
            spatial.attackerCover ??
            (tableDeniesTargetSight(facts, attackerId, targetId)
              ? undefined
              : "none"),
          targetSightFacts: spatial.targetSightFacts,
        },
      );
}

function spellAttackObserverSenses(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  invocation: RuntimeSpellProcedure,
  facts: readonly BattleTargetSpatialFact[],
  reader: BattleObserverSenses | undefined,
): CreatureAttackSight | SpatialQualificationIssue {
  const spatial = facts.find(
    (
      f,
    ): f is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "spellTarget" }
    > =>
      f.kind === "spellTarget" &&
      f.casterId === attackerId &&
      f.targetId === targetId &&
      "sourceProcedureRef" in invocation &&
      f.sourceProcedureRef === invocation.sourceProcedureRef,
  );

  const attackerSenses = combatantSenses(state, attackerId, reader);
  const targetSenses = combatantSenses(state, targetId, reader);
  if (spatial === undefined || spatial.distanceFeet === undefined)
    return spellAttackUnplacedSight(
      [...attackerSenses, ...targetSenses],
      spatial?.targetSightFacts,
    );
  return (
    spellBlindsightCoverIssue(attackerSenses, targetSenses, spatial) ??
    attackObserverSenses(
      state,
      { attackerId, targetId, attackerSenses, targetSenses },
      {
        distanceFeet: spatial.distanceFeet,
        cover: spatial.cover ?? "none",
        attackerCover: spatial.attackerCover,
        targetSightFacts: spatial.targetSightFacts,
      },
    )
  );
}

/** A spell attack without its exact distance: nothing may turn on it. */
function spellAttackUnplacedSight(
  senses: readonly BattleObserverSense[],
  targetSightFacts: ObserverSightLineFacts | undefined,
): CreatureAttackSight | SpatialQualificationIssue {
  if (targetSightFacts !== undefined)
    return {
      tag: "invalid",
      message: "Sight facts on a spell attack require exact distanceFeet.",
    };
  return senses.some(
    (sense) => sense.kind === "blindsight" || sense.kind === "truesight",
  )
    ? {
        tag: "invalid",
        message: "Special senses on a spell attack require exact distanceFeet.",
      }
    : {};
}

/**
 * What the attacker's sight of the target turns on, and whether the target's
 * Blindsight and Truesight reach the attacker.
 */
function attackObserverSenses(
  state: BattleState,
  pair: {
    readonly attackerId: CombatantId;
    readonly targetId: CombatantId;
    readonly attackerSenses: readonly BattleObserverSense[];
    readonly targetSenses: readonly BattleObserverSense[];
  },
  spatial: {
    readonly distanceFeet: MovementFeet;
    /** The target's cover from the attacker. */
    readonly cover: CoverType;
    /** The attacker's cover from the target. */
    readonly attackerCover: CoverType | undefined;
    readonly targetSightFacts: ObserverSightLineFacts | undefined;
  },
): CreatureAttackSight {
  const { distanceFeet, cover, attackerCover } = spatial;
  const target = attackObserverFacts(state, pair.targetId, pair.targetSenses);
  return {
    attackerSight: {
      senses: pair.attackerSenses,
      place: { distanceFeet, cover },
      ...optionalProperty("line", spatial.targetSightFacts),
    },
    targetSeesWithBlindsight:
      target !== undefined &&
      attackerCover !== undefined &&
      blindsightPerceivesAt(target, { distanceFeet, cover: attackerCover }),
    targetSeesInvisibleWithTruesight:
      target !== undefined && truesightSeesInvisibleAt(target, distanceFeet),
  };
}

function attackObserverFacts(
  state: BattleState,
  observerId: CombatantId,
  senses: readonly BattleObserverSense[],
): ReturnType<typeof gatherObserverFacts> | undefined {
  const observer = state.combatants.get(observerId);
  return observer === undefined
    ? undefined
    : gatherObserverFacts(state, observer, senses);
}

function spellBlindsightCoverIssue(
  attackerSenses: ReturnType<BattleObserverSenses>,
  targetSenses: ReturnType<BattleObserverSenses>,
  spatial: Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>,
): SpatialQualificationIssue | null {
  if (
    targetSenses.some((sense) => sense.kind === "blindsight") &&
    spatial.attackerCover === undefined
  )
    return {
      tag: "invalid",
      message: "The spell target's Blindsight requires attackerCover.",
    };
  if (
    attackerSenses.some((sense) => sense.kind === "blindsight") &&
    spatial.cover === undefined
  )
    return {
      tag: "invalid",
      message: "The spell attacker's Blindsight requires cover.",
    };
  return null;
}
