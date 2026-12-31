// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.feature-failed-save-damage-roll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.activation-alternate-cost
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY BATTLE.FEATURE.ACTIVATION_ALTERNATE_COST
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-condition-immunity
import { featureTargetEvidenceIssue } from "./feature-target-evidence.ts";
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import {
  combatantHalfHitPointMaximum,
  combatantIsBloodied,
  effectiveHitPointMaximum,
} from "./hit-point-maximum.ts";
import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { conditionsEndedOnOngoingFeatureEntry } from "./ongoing-feature-augment.ts";
import {
  battleAfterEndingConditionContributions,
  conditionApplicationPreventedByConditionImmunity,
} from "./spell-condition-effects-helpers.ts";
import { combatantAnchoredAreaOriginIs } from "./spell-area-origin.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-activation-movement-rider
import { resolveOngoingFeatureActivationMovement } from "./ongoing-feature-activation-movement.ts";
import {
  affordableActivationAlternateCost,
  resourcesAfterActivationAlternateCost,
} from "./activation-alternate-cost.ts";
import { savingThrowOutcomeFillThatStands } from "./d20-test-rolls-that-stand.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bonus-action-healing-movement-rider
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-action-interdiction
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-magical-effect-interdiction
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_ACTION_INTERDICTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_MAGICAL_EFFECT_INTERDICTION
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.TURN_UNDEAD BATTLE.FEATURE.FAILED_SAVE_DAMAGE_ROLL
// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-area-save-damage-replacement unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.magic-action-area-save-damage-healing unit-feature.magic-action-healing-pool unit-feature.magic-action-save-gated-condition unit-feature.paladin-sacred-weapon unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.rogue-steady-aim unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff

import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import {
  grantUnitActionResource,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicksFromTimeSpanDuration } from "@dnd/shared-algebras/elapsed-time-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { healingDiceTotal } from "./healing-dice.ts";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { HoleInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  Condition,
  DamageType,
  DifficultyClass,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability, DiceExpr } from "@dnd/surface/surface/types";
import * as Result from "effect/Result";
import * as Match from "effect/Match";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleResourceState,
  type CharacterBattleUseCountResourceState,
} from "../character-battle-resource-execution.ts";
import { CombatantId, type BattleProcedureExecutionRef } from "../identity.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  allocateBattleEffectOccurrencesForCreature,
} from "../effect-execution-ref.ts";
import { normalizeBattleGrapples } from "./creature-state-leaves.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import {
  activeDruidWildShapeEffect,
  assumeDruidWildShapeForm,
  combatantSizeWithSizeSetting,
  dismissDruidWildShapeForm,
} from "./druid-wild-shape.ts";
import {
  applyHpHealing,
  breakBattleConcentration,
  breakConcentrationIfCombatantIsIncapacitated,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import {
  belongsToMarkedSecondaryDamage,
  isPrimaryDamageRelationshipAnswer,
  settleAttributedCreatureDamage,
} from "./marked-secondary-damage.ts";
import { isDamageRelationshipAnswer } from "./damage-relationship-decisions.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSpellDamageReduction,
  applySpellDamageReductionConsumption,
  damageTakenByTarget,
  isLoweringDieRollFill,
  LOWERING_DIE_MISMATCH,
  type DamageTaken,
  type SpellDamageReductionConsumption,
  applySourceDamageRollPenaltyFromRolls,
  applySpellDamageReductionFromRolls,
} from "./damage-helpers.ts";
import {
  extendSavingThrowOngoingFeatures,
  ongoingFeatureEnemyRelationshipDecisionRequired,
} from "./attack-roll.ts";
import { parseSavingThrowRelationshipFacts } from "./roll-trigger-relationship-facts.ts";
import {
  OTHER_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { spendAttackActionResource } from "./attack-action-resource.ts";
import { openClassFeatureExtraAttackResource } from "./attack-resolution.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  activeOngoingFeatureOccurrenceFromExecution,
  extendOngoingFeatureToEndOfNextTurn,
} from "./ongoing-feature-helpers.ts";
import { invalidResult } from "./result-helpers.ts";
import { ongoingFeatureSizeChangeSpace } from "./ongoing-feature-size-change-space.ts";
import { scoreModifier } from "./domain-helpers.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import { combatantShapeShiftingSuppressed } from "./shape-shifting.ts";
import {
  type ResolvedWildShapeEquipmentDisposition,
  validateWildShapeEquipmentDispositionFill,
  wildShapeActiveEquipmentDispositions,
  wildShapeEquipmentObjectRefs,
  wildShapeEquipmentThatCannotFall,
} from "./wild-shape-equipment.ts";
import { battleStateWithWildShapeGroundObjects } from "./battle-object-lifecycle.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleCreatureState,
  BattleDroppedObjectOutcome,
  BattleFill,
  AdmittedDruidWildShapeBattleResolutionInput,
  AdmittedUnitFeatureBattleResolutionInput,
  AdmittedUnitFeatureHeldWeaponActivationBattleResolutionInput,
  BattleHoleId,
  BattleResolutionResult,
  BattleSavingThrowOutcome,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  BattleUnitFeatureSphereFactsHole,
  BattleUnitFeatureRollHole,
  BattleUnitFeatureSavingThrowOutcomeHole,
  CharacterBattleCreatureState,
  UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import type {
  ConditionActiveEffect,
  ConditionEffectEnd,
} from "../active-effect/types.ts";
import { characterAfterHeroicInspirationSpend } from "./heroic-inspiration-reroll.ts";
import { resolveSelfHealingRoll } from "./self-healing-heroic-inspiration.ts";
import type { UnitFeatureRolledDiceFill } from "./battle-runtime-protocol.ts";
import type { BattleRolledDiceFill } from "../battle-state-execution.ts";
import { turnResourcesWithOpenedAttackAction } from "./attack-action-opening.ts";
import { validateRolledDiceFillForDiceExpr } from "../battle-state-execution.ts";
import { failedSavingThrowTargetIds } from "./saving-throw-outcomes.ts";
import { resolveMagicActionRestoreOrSaveDamageUnitFeature } from "./restore-or-save-damage.ts";
import { damageAfterHalfDamageSave } from "./save-damage-result.ts";
import {
  type FeatureFailedSaveDamage,
  type FeatureFailedSaveDamageRollFills,
  featureFailedSaveDamagePlan,
  featureFailedSaveDamageRollHoleId,
  featureFailedSaveDamageRollOpenDecisionHoles,
  splitFeatureFailedSaveDamageRollFills,
} from "./feature-failed-save-damage-roll.ts";
import { participantIsDead } from "./turn-order-advance.ts";
import type { BattleOrdinaryHole } from "../battle-state-execution.ts";
import {
  magicActionAreaSaveDamageHealingSphereFactsHole,
  magicActionAreaSaveDamageHealingSphereFactsHoleId,
  attackActionAreaSaveDamageReplacementProtocolId,
  attackActionAreaSaveDamageReplacementSavingThrowHole,
  attackActionAreaSaveDamageReplacementSavingThrowHoleId,
  bardicInspirationGrantTargetChoices,
  bardicInspirationGrantTargetHole,
  bardicInspirationGrantTargetHoleId,
  bardicInspirationTargetCanPerceiveSurroundings,
  characterTotalLevel,
  diceExprLabel,
  magicActionAreaSaveDamageHealingDamageRollHole,
  magicActionAreaSaveDamageHealingDamageRollHoleId,
  magicActionAreaSaveDamageHealingHealingRollHole,
  magicActionAreaSaveDamageHealingHealingRollHoleId,
  magicActionAreaSaveDamageHealingHealingTargetHole,
  magicActionAreaSaveDamageHealingHealingTargetHoleId,
  magicActionAreaSaveDamageHealingSavingThrowHole,
  magicActionAreaSaveDamageHealingSavingThrowHoleId,
  magicActionHealingPoolDistributionHole,
  magicActionHealingPoolDistributionHoleId,
  magicActionHealingPoolSize,
  magicActionSaveGatedConditionSavingThrowHole,
  magicActionSaveGatedConditionSavingThrowHoleId,
  ongoingFeatureIsAvailable,
  sacredWeaponHeldMeleeWeapons,
  selfBonusActionHealingRollHole,
  wildShapeEquipmentDispositionHole,
} from "./unit-feature-discovery.ts";
import { resolveBonusActionHealingMovement } from "./bonus-action-healing-movement.ts";
import { resolvePaladinDivineSenseUnitFeature } from "./paladin-divine-sense.ts";
import { resolveTouchHealingPoolUnitFeature } from "./touch-healing-pool.ts";
import { resolveGiantAncestryTeleportUnitFeature } from "./clouds-jaunt.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { creatureChoiceSightIssue } from "./visible-creature-choice.ts";
import type {
  AttackActionAreaSaveDamageReplacementProfile,
  MagicActionAreaSaveDamageHealingProfile,
  MagicActionSaveGatedConditionProfile,
  MechanicalUnitFeature,
} from "./unit-feature-discovery.ts";
export {
  discoverLegendaryActionActs,
  druidWildShapeActsForResource,
  ongoingFeatureIsAvailable,
  selfBonusActionHealingRollHole,
  selfBonusActionHealingRollHoleId,
  selfBonusActionHealingRollHoleInstanceKey,
  selfBonusActionHealingRollProtocolId,
  supportedUnitFeatureActs,
} from "./unit-feature-discovery.ts";

type MagicActionTargetFeature = MechanicalUnitFeature<
  "magicActionSaveGatedCondition" | "magicActionRestoreOrSaveDamage"
>;

const isMagicActionTargetFeature = (unitFeature: {
  readonly kind: string;
}): unitFeature is MagicActionTargetFeature =>
  unitFeature.kind === "magicActionSaveGatedCondition" ||
  unitFeature.kind === "magicActionRestoreOrSaveDamage";

/** A Magic action feature that asks the table for its targets. */
function resolveMagicActionTargetUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: MagicActionTargetFeature,
): BattleResolutionResult {
  return unitFeature.kind === "magicActionSaveGatedCondition"
    ? resolveMagicActionSaveGatedConditionUnitFeature(input, actor, unitFeature)
    : resolveMagicActionRestoreOrSaveDamageUnitFeature(
        input,
        actor,
        unitFeature,
      );
}

function resolveActorOnlyUnitFeature(
  input: AdmittedUnitFeatureBattleResolutionInput,
  actor: AdmittedUnitFeatureBattleResolutionInput["unitFeatureAdmission"]["actor"],
  unitFeature: AdmittedUnitFeatureBattleResolutionInput["unitFeatureAdmission"]["procedure"]["execution"],
): BattleResolutionResult | undefined {
  if (unitFeature.kind === "paladinSacredWeapon") {
    return resolvePaladinSacredWeaponDismissUnitFeature(input, actor);
  }
  if (unitFeature.kind === "paladinDivineSense") {
    return resolvePaladinDivineSenseUnitFeature(input, actor, unitFeature);
  }
  if (unitFeature.kind === "rogueSteadyAim") {
    return resolveRogueSteadyAimUnitFeature(input, actor, unitFeature);
  }
  return undefined;
}

export function resolveUnitFeature(
  input: AdmittedUnitFeatureBattleResolutionInput,
): BattleResolutionResult {
  const { actor, procedure } = input.unitFeatureAdmission;
  const source = procedure.source;
  const resource =
    source.kind === "resourcePool"
      ? actor.origin.resources.find((candidate) => {
          return candidate.resourcePoolRef === source.resourcePoolRef;
        })
      : undefined;

  const unitFeature = procedure.execution;
  const resourceOwned =
    resource === undefined
      ? null
      : resolveResourceOwnedUnitFeature(input, actor, resource, unitFeature);
  if (resourceOwned !== null) return resourceOwned;

  const actorOnlyResult = resolveActorOnlyUnitFeature(
    input,
    actor,
    unitFeature,
  );
  if (actorOnlyResult !== undefined) return actorOnlyResult;

  const attackActionAreaSaveDamageReplacementResource = resource;
  if (
    attackActionAreaSaveDamageReplacementResource !== undefined &&
    unitFeature.kind === "attackActionAreaSaveDamageReplacement"
  ) {
    return resolveAttackActionAreaSaveDamageReplacementUnitFeature(
      input,
      actor,
      attackActionAreaSaveDamageReplacementResource,
      unitFeature,
    );
  }

  if (unitFeature.kind === "magicActionHealingPool") {
    return resolveMagicActionHealingPoolUnitFeature(input, actor, unitFeature);
  }

  if (unitFeature.kind === "magicActionAreaSaveDamageHealing") {
    return resolveMagicActionAreaSaveDamageHealingUnitFeature(
      input,
      actor,
      unitFeature,
    );
  }

  if (isMagicActionTargetFeature(unitFeature)) {
    return resolveMagicActionTargetUnitFeature(input, actor, unitFeature);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Unsupported Unit feature does not accept battle fills.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return invalidResult(
    input.state,
    "staleSubject",
    "Unit feature is no longer available for the current actor.",
  );
}

/** A feature that its own resource pays for, or null for any other feature. */
function resolveResourceOwnedUnitFeature(
  input: AdmittedUnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: AdmittedUnitFeatureBattleResolutionInput["unitFeatureAdmission"]["procedure"]["execution"],
): BattleResolutionResult | null {
  if (unitFeature.kind === "extraActionGrant") {
    return resolveExtraActionGrantUnitFeature(
      input,
      actor,
      resource,
      unitFeature,
    );
  }
  if (unitFeature.kind === "selfBonusActionHealing") {
    return resolveSelfBonusActionHealingUnitFeature(
      input,
      actor,
      resource,
      unitFeature,
    );
  }
  if (unitFeature.kind === "ongoingFeature") {
    return resolveOngoingFeatureUnitFeature(
      input,
      actor,
      resource,
      unitFeature,
    );
  }
  if (unitFeature.kind === "giantAncestryTeleport") {
    return resolveGiantAncestryTeleportUnitFeature(
      input,
      actor,
      resource,
      unitFeature,
    );
  }
  if (unitFeature.kind === "touchHealingPool") {
    return resolveTouchHealingPoolUnitFeature(
      input,
      actor,
      resource,
      unitFeature,
    );
  }
  return unitFeature.kind === "bardicInspirationGrant"
    ? resolveBardicInspirationGrantUnitFeature(
        input,
        actor,
        resource,
        unitFeature,
      )
    : null;
}

export function resolveUnitFeatureHeldWeaponActivation(
  input: AdmittedUnitFeatureHeldWeaponActivationBattleResolutionInput,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Held-weapon Unit feature activation does not accept battle fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const actor = input.state.combatants.get(input.subject.actorId);
  /* v8 ignore start -- @preserve -- Admitted-subject invariant: held-weapon Unit subjects pass character-owner procedure admission before this resolver is dispatched. */
  if (!isCharacterBattleCreatureState(actor)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Held-weapon Unit feature is no longer available for the current actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const procedure = characterUnitProcedure(
    actor.origin.execution,
    input.subject.procedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  /* v8 ignore start -- @preserve -- Discovered-subject invariant: held-weapon activation discovery emits only the selected Sacred Weapon procedure admitted above. */
  if (
    procedure?.kind !== "unitFeature" ||
    procedure.execution.kind !== "paladinSacredWeapon"
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Held-weapon Unit feature is no longer selected for the current actor.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const unitFeature = procedure.execution;
  if (
    !sacredWeaponHeldMeleeWeapons(input.state, actor).some(
      (weapon) => weapon.itemId === input.subject.weaponItemId,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Sacred Weapon requires a selected held Melee weapon.",
    );
  }
  const resource = availableSacredWeaponResource(
    actor,
    unitFeature.sacredWeapon.spends.resourcePoolRef,
  );
  if (resource === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Sacred Weapon has no Channel Divinity uses remaining.",
    );
  }
  // Sacred Weapon is used as the Attack action starts, and leaves its attacks.
  const spentAction = turnResourcesWithOpenedAttackAction({
    state: input.state,
    actorId: actor.combatantId,
    sourceProcedureRef: input.subject.procedureRef,
  });
  if (Result.isFailure(spentAction)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Sacred Weapon is used as an Attack action starts, and no Attack action can start now.",
    );
  }
  const durationTicks = elapsedTimeTicksFromTimeSpanDuration({
    unit: unitFeature.sacredWeapon.duration.unit,
    amount: unitFeature.sacredWeapon.duration.amount,
  });
  /* v8 ignore start -- @preserve -- Admitted Sacred Weapon invariant: the support-profile parser accepts the SRD one-minute duration before producing execution facts. */
  if (Result.isFailure(durationTicks)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Sacred Weapon duration is not supported by battle runtime.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: actor,
    effect: {
      kind: "paladinSacredWeapon",
      sourceProcedureRef: input.subject.procedureRef,
      sourceCombatantId: actor.combatantId,
      weaponItemId: input.subject.weaponItemId,
      expiresAt: {
        kind: "duration",
        durationTicks: durationTicks.success,
      },
    },
  });
  const nextActor: CharacterBattleCreatureState = {
    ...allocation.owner,
    activeEffects: [
      ...allocation.owner.activeEffects.filter(
        (effect) =>
          !(
            effect.kind === "paladinSacredWeapon" &&
            effect.sourceProcedureRef === input.subject.procedureRef &&
            effect.sourceCombatantId === actor.combatantId
          ),
      ),
      allocation.effect,
    ],
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const nextState = {
    ...input.state,
    currentTurnResources: spentAction.success,
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      nextActor,
    ),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function availableSacredWeaponResource(
  actor: CharacterBattleCreatureState,
  resourcePoolRef: CharacterBattleResourceState["resourcePoolRef"],
): CharacterBattleResourceState | undefined {
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  return resource !== undefined && resourceHasUsesRemaining(resource)
    ? resource
    : undefined;
}

function resolvePaladinSacredWeaponDismissUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Sacred Weapon dismissal does not accept battle fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const activeEffects = actor.activeEffects.filter(
    (effect) =>
      !(
        effect.kind === "paladinSacredWeapon" &&
        effect.sourceProcedureRef === input.subject.procedureRef &&
        effect.sourceCombatantId === actor.combatantId
      ),
  );
  if (activeEffects.length === actor.activeEffects.length) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Sacred Weapon is not active for this actor.",
    );
  }
  const nextState = {
    ...input.state,
    combatants: new Map(input.state.combatants).set(actor.combatantId, {
      ...actor,
      activeEffects,
    }),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveRogueSteadyAimUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"rogueSteadyAim">,
): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Steady Aim does not accept battle fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (Number(actor.movementSpentFeet) > 0) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Steady Aim is available only if the actor has not moved this turn.",
    );
  }
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Steady Aim Bonus Action is no longer available.",
    );
  }
  const allocation = allocateBattleEffectOccurrencesForCreature({
    owner: actor,
    effects: [
      {
        kind: "nextAttackRollBySelf",
        sourceProcedureRef: input.subject.procedureRef,
        sourceCombatantId: actor.combatantId,
        mode: unitFeature.steadyAim.attackRoll.mode,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: actor.combatantId,
          round: input.state.initiative.round,
        },
      },
      {
        kind: "speedModifier",
        sourceProcedureRef: input.subject.procedureRef,
        sourceCombatantId: actor.combatantId,
        change: { kind: "zero" },
        overlap: { kind: "mostRecentOnly", feature: "steadyAim" },
        expiresAt: {
          kind: "endOfTurn",
          combatantId: actor.combatantId,
          round: input.state.initiative.round,
        },
      },
    ],
  });
  const activeEffects = [
    ...allocation.owner.activeEffects.filter(
      (effect) =>
        !(
          "sourceProcedureRef" in effect &&
          effect.sourceProcedureRef === input.subject.procedureRef &&
          effect.sourceCombatantId === actor.combatantId &&
          (effect.kind === "nextAttackRollBySelf" ||
            effect.kind === "speedModifier")
        ),
    ),
    ...allocation.effects,
  ];
  const nextState = {
    ...input.state,
    currentTurnResources: spent.success,
    combatants: new Map(input.state.combatants).set(actor.combatantId, {
      ...allocation.owner,
      activeEffects,
    }),
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveMagicActionHealingPoolUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"magicActionHealingPool">,
): BattleResolutionResult {
  const resource = actor.origin.resources.find(
    (candidate) =>
      candidate.resourcePoolRef ===
      unitFeature.healingPool.spends.resourcePoolRef,
  );
  if (resource === undefined || !resourceHasUsesRemaining(resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action healing has no resource uses remaining.",
    );
  }

  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action healing is no longer available.",
    );
  }

  const distribution = magicActionHealingPoolDistributionFill(
    input.fills,
    input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (distribution.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", distribution.message);
  }
  /* v8 ignore stop -- @preserve */
  if (distribution.value === undefined) {
    return needsHolesResult(input.state, input.subject, [
      magicActionHealingPoolDistributionHole(
        input.state,
        actor,
        input.subject.procedureRef,
        unitFeature,
      ),
    ]);
  }

  const validation = validateMagicActionHealingPoolDistribution({
    state: input.state,
    actor,
    actorId: actor.combatantId,
    sourceProcedureRef: input.subject.procedureRef,
    unitFeature,
    fill: distribution.value,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", validation.message);
  }
  /* v8 ignore stop -- @preserve */
  const nextActor: BattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef ===
          unitFeature.healingPool.spends.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const combatants = new Map(input.state.combatants).set(
    actor.combatantId,
    nextActor,
  );
  for (const allocation of distribution.value.value.allocations) {
    const target = combatants.get(allocation.targetId);
    if (target !== undefined) {
      combatants.set(
        allocation.targetId,
        applyHpHealing(
          { ...input.state, combatants },
          target,
          Number(allocation.hitPoints),
        ),
      );
    }
  }
  const nextState = {
    ...input.state,
    currentTurnResources: spent.success,
    combatants,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function resolveMagicActionAreaSaveDamageHealingUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"magicActionAreaSaveDamageHealing">,
): BattleResolutionResult {
  const resource = actor.origin.resources.find(
    (candidate) =>
      candidate.resourcePoolRef ===
      unitFeature.damageHealing.spends.resourcePoolRef,
  );
  if (
    resource?.usesRemaining === undefined ||
    !resourceHasUsesRemaining(resource)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action damage and healing has no resource uses remaining.",
    );
  }
  const spellSaveDc = spellSaveDcForCaster(
    input.state,
    actor.combatantId,
    input.subject.procedureRef,
  );
  if (spellSaveDc === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action damage and healing requires a spell save DC.",
    );
  }

  const fills = magicActionAreaSaveDamageHealingFills(
    input.fills.filter((fill) => !isDamageConsequenceFill(fill)),
    input.subject.procedureRef,
    unitFeature,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fills.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fills.message);
  }
  /* v8 ignore stop -- @preserve */
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action damage and healing is no longer available.",
    );
  }
  const validation = validateMagicActionAreaSaveDamageHealing({
    state: input.state,
    actorId: actor.combatantId,
    sourceProcedureRef: input.subject.procedureRef,
    unitFeature,
    sphereFacts: fills.value.sphereFacts,
    savingThrows: fills.value.savingThrows,
    healingTarget: fills.value.healingTarget,
    damageRoll: fills.value.damageRoll,
    healingRoll: fills.value.healingRoll,
  });
  if (validation.tag === "invalid")
    return invalidResult(input.state, "invalidFill", validation.message);
  if (
    fills.value.sphereFacts === undefined ||
    fills.value.savingThrows === undefined ||
    fills.value.healingTarget === undefined ||
    fills.value.damageRoll === undefined ||
    fills.value.healingRoll === undefined
  ) {
    return resolveMagicActionAreaSaveDamageHealingMissingHoles({
      input,
      actor,
      unitFeature,
      spellSaveDc,
      fills: fills.value,
      sphereTargetIds: validation.sphereTargetIds,
    });
  }

  const savingThrowTargetIds = [...validation.outcomesByTargetId.keys()];
  const relationshipFacts = validation.relationshipFacts;

  const actorAfterResourceSpend: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef ===
          unitFeature.damageHealing.spends.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const stateAfterSpend = extendSavingThrowOngoingFeatures(
    {
      ...input.state,
      currentTurnResources: spent.success,
      combatants: new Map(input.state.combatants).set(
        actor.combatantId,
        actorAfterResourceSpend,
      ),
    },
    actor.combatantId,
    savingThrowTargetIds,
    relationshipFacts,
  );
  return resolveMagicActionAreaSaveDamageHealingAfterSpend({
    input,
    actor,
    damageOccurrenceId: paidAreaDamageOccurrenceId(
      fills.value.damageRoll.holeId,
      resource.resourcePoolRef,
      resource.usesRemaining,
    ),
    savingThrowAbility: unitFeature.damageHealing.save.ability,
    damageType: unitFeature.damageHealing.damage.damageType,
    damageTargetIds: validation.damageTargetIds,
    outcomesByTargetId: validation.outcomesByTargetId,
    healingTargetId: fills.value.healingTarget.value,
    damageRoll: fills.value.damageRoll,
    healingRoll: fills.value.healingRoll,
    healingDice: unitFeature.damageHealing.healing.amount.expr,
    savingThrows: fills.value.savingThrows,
    damageRepeatSaves: fills.value.damageRepeatSaves,
    stateAfterSpend,
  });
}

function resolveMagicActionAreaSaveDamageHealingMissingHoles(input: {
  readonly input: UnitFeatureBattleResolutionInput;
  readonly actor: CharacterBattleCreatureState;
  readonly unitFeature: MechanicalUnitFeature<"magicActionAreaSaveDamageHealing">;
  readonly spellSaveDc: DifficultyClass;
  readonly fills: MagicActionAreaSaveDamageHealingFillSet;
  readonly sphereTargetIds: readonly CombatantId[] | undefined;
}): BattleResolutionResult {
  const missingHoles = magicActionAreaSaveDamageHealingMissingHoles({
    state: input.input.state,
    actorId: input.actor.combatantId,
    procedureRef: input.input.subject.procedureRef,
    unitFeature: input.unitFeature,
    spellSaveDc: input.spellSaveDc,
    fills: input.fills,
    sphereTargetIds: input.sphereTargetIds,
  });
  if (!isReadonlyArrayNonEmpty(missingHoles)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Magic Action damage and healing has no missing Hole despite an incomplete fill set.",
    );
  }
  return needsHolesResult(input.input.state, input.input.subject, missingHoles);
}

type UnitFeatureAreaDamageRepeatSave = Extract<
  ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
  { readonly tag: "ok" }
>;

type UnitFeatureAreaDamageEntry = {
  readonly targetId: CombatantId;
  readonly damage: DamageTaken;
  /** The Resistance die the target spent on this damage, if any. */
  readonly spellDamageReduction: SpellDamageReductionConsumption;
  readonly damageRepeatSave: UnitFeatureAreaDamageRepeatSave;
};

type UnitFeatureAreaDamageInput = {
  readonly state: BattleState;
  /** The creature whose roll it is. */
  readonly source: BattleCreatureState;
  /** The dice of Ray of Enfeeblement and Resistance the table rolled. */
  readonly loweringDice: readonly BattleRolledDiceFill[];
  readonly damageTargetIds: readonly CombatantId[];
  readonly outcomesByTargetId: ReadonlyMap<
    CombatantId,
    BattleSavingThrowOutcome
  >;
  /**
   * The ability of the saving throw that halves the damage on a success, or
   * null where only the creatures that failed take it, in full.
   */
  readonly halvingSaveAbility: Ability | null;
  readonly damageRollTotal: number;
  readonly damageType: DamageType;
  readonly damageRollHoleId: BattleHoleId;
  readonly damageRepeatSaves: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[];
  readonly unmatchedFillMessage: string;
};

type UnitFeatureAreaDamageIssue =
  | {
      readonly tag: "needsHoles";
      readonly missingHoles: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

/** A fill that only damage dealt can ask for. */
function isDamageConsequenceFill(fill: BattleFill): boolean {
  return (
    belongsToMarkedSecondaryDamage(fill) ||
    isLoweringDieRollFill(fill) ||
    isDamageRelationshipAnswer(fill)
  );
}

/**
 * The damage each creature takes: the roll less the die of what lowers its
 * user's damage rolls (Ray of Enfeeblement), once for the whole area; halved
 * by the save; then less a die of the creature (Resistance).
 */
function resolveUnitFeatureAreaDamageEntries(
  input: UnitFeatureAreaDamageInput,
):
  | {
      readonly tag: "ok";
      readonly entries: readonly UnitFeatureAreaDamageEntry[];
    }
  | UnitFeatureAreaDamageIssue {
  const penalized = penalizedAreaDamageRoll(input);
  if (penalized.tag !== "ok") return penalized;
  const lowered = loweredAreaDamage(input, penalized.total);
  if (lowered.tag !== "ok") return lowered;
  const answered = [...penalized.holeIds, ...lowered.holeIds];
  if (
    input.loweringDice.length !== answered.length ||
    input.loweringDice.some((die) => !answered.includes(die.holeId))
  ) {
    return { tag: "invalid", message: LOWERING_DIE_MISMATCH };
  }
  const entries: UnitFeatureAreaDamageEntry[] = [];
  for (const target of lowered.targets) {
    const damage = damageTakenByTarget(
      input.state,
      target.target,
      target.damageByType,
    );
    const damageRepeatSave = resolveSaveGatedConditionDamageRepeatSave({
      state: input.state,
      target: target.target,
      damageAmount: damage.damageAmount,
      fills: input.damageRepeatSaves,
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
        holeId: input.damageRollHoleId,
        targetId: target.target.combatantId,
      }),
    });
    if (damageRepeatSave.tag !== "ok") return damageRepeatSave;
    entries.push({
      targetId: target.target.combatantId,
      damage,
      spellDamageReduction: target.consumption,
      damageRepeatSave,
    });
  }
  const acceptedHoleIds = new Set(
    entries.flatMap((entry) =>
      entry.damageRepeatSave.holes.map((hole) => hole.holeId),
    ),
  );
  if (
    input.damageRepeatSaves.some((fill) => !acceptedHoleIds.has(fill.holeId))
  ) {
    return { tag: "invalid", message: input.unmatchedFillMessage };
  }
  return { tag: "ok", entries };
}

/** The roll less the die of Ray of Enfeeblement on its user, if any. */
function penalizedAreaDamageRoll(input: UnitFeatureAreaDamageInput):
  | {
      readonly tag: "ok";
      readonly total: number;
      readonly holeIds: readonly BattleHoleId[];
    }
  | UnitFeatureAreaDamageIssue {
  if (input.damageTargetIds.length === 0)
    return { tag: "ok", total: input.damageRollTotal, holeIds: [] };
  const rolled = new Map([[input.damageType, input.damageRollTotal]]);
  const { roll, result: penalized } = applySourceDamageRollPenaltyFromRolls(
    input.source,
    rolled,
    input.damageRollHoleId,
    input.loweringDice,
  );
  if (penalized.tag === "needsHoles") {
    return { tag: "needsHoles", missingHoles: penalized.holes };
  }
  if (penalized.tag === "invalid") {
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(penalized, LOWERING_DIE_MISMATCH),
    };
  }
  return {
    tag: "ok",
    total: penalized.damageByType.get(input.damageType) ?? 0,
    holeIds: roll === undefined ? [] : [roll.holeId],
  };
}

type LoweredAreaDamage = Extract<
  ReturnType<typeof applyAvailableSpellDamageReduction>,
  { readonly tag: "ok" }
>;

/**
 * Each creature's damage after its save and its Resistance die. It asks for
 * the dice of all the creatures that Resistance protects at once.
 */
function loweredAreaDamage(
  input: UnitFeatureAreaDamageInput,
  rolledDamage: number,
):
  | {
      readonly tag: "ok";
      readonly targets: readonly LoweredAreaDamage[];
      readonly holeIds: readonly BattleHoleId[];
    }
  | UnitFeatureAreaDamageIssue {
  const targets: LoweredAreaDamage[] = [];
  const missingHoles: BattleOrdinaryHole[] = [];
  const holeIds: BattleHoleId[] = [];
  for (const targetId of input.damageTargetIds) {
    const target = input.state.combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Validation proves every affected target exists in the current battle. */
    if (target === undefined) continue;
    /* v8 ignore stop -- @preserve */
    const saved = new Map([
      [input.damageType, savedAreaDamage(input, target, rolledDamage)],
    ]);
    const { roll, result: reduced } = applySpellDamageReductionFromRolls(
      target,
      saved,
      input.loweringDice,
    );
    if (reduced.tag === "invalid") {
      return {
        tag: "invalid",
        message: damageRollAdjustmentRefusal(reduced, LOWERING_DIE_MISMATCH),
      };
    }
    if (reduced.tag === "needsHoles") missingHoles.push(...reduced.holes);
    else targets.push(reduced);
    if (roll !== undefined) holeIds.push(roll.holeId);
  }
  return isReadonlyArrayNonEmpty(missingHoles)
    ? { tag: "needsHoles", missingHoles }
    : { tag: "ok", targets, holeIds };
}

function savedAreaDamage(
  input: UnitFeatureAreaDamageInput,
  target: BattleCreatureState,
  rolledDamage: number,
): number {
  return input.halvingSaveAbility === null
    ? rolledDamage
    : damageAfterHalfDamageSave({
        state: input.state,
        target,
        ability: input.halvingSaveAbility,
        savingThrowSucceeded:
          input.outcomesByTargetId.get(target.combatantId)?.succeeded === true,
        rolledDamage,
      });
}

/**
 * One damage occurrence per paid use: the roll's Hole and the pool's uses
 * before payment (none for an unlimited pool) tell repeated uses apart.
 */
function paidAreaDamageOccurrenceId(
  rollId: BattleHoleId,
  pool: CharacterBattleResourceState["resourcePoolRef"],
  usesBeforePayment: CharacterBattleResourceState["usesRemaining"],
): BattleHoleId {
  return holeId(JSON.stringify([rollId, pool, usesBeforePayment]));
}

function applyUnitFeatureAreaDamageEntries(input: {
  readonly state: BattleState;
  readonly entries: readonly UnitFeatureAreaDamageEntry[];
  readonly damageSourceId: CombatantId;
  readonly damageOccurrenceId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ReturnType<typeof settleAttributedCreatureDamage> {
  const featureFills = input.fills.filter(belongsToMarkedSecondaryDamage);
  const relationshipFills = input.fills.filter(
    isPrimaryDamageRelationshipAnswer,
  );
  const consumedRelationships = new Set<BattleFill>();
  const scope = {
    kind: "targets",
    targetIds: input.entries.map(({ targetId }) => targetId),
  } as const;
  let consumed = 0;
  let state = input.state;
  for (const entry of input.entries) {
    const current = state.combatants.get(entry.targetId);
    if (current === undefined) continue;
    const target = applySpellDamageReductionConsumption(
      current,
      entry.spellDamageReduction,
    );
    const result = settleAttributedCreatureDamage(
      {
        saveGatedConditionDamageRepeatSave: entry.damageRepeatSave.context,
        state,
        target,
        ...entry.damage,
        deathFailuresAtZeroHp: 1,
        damageSourceId: input.damageSourceId,
        spatialFacts: input.spatialFacts,
      },
      input.damageOccurrenceId,
      [...featureFills.slice(consumed), ...relationshipFills],
      input.battleObserverSenses,
      "immediate",
      scope,
    );
    if (result.tag !== "settled") return result;
    consumed += result.consumed;
    for (const fill of result.consumedRelationships ?? [])
      consumedRelationships.add(fill);
    state = normalizeBattleGrapples(result.state);
  }
  if (consumed !== featureFills.length)
    return {
      tag: "invalid",
      message: "Secondary damage fills require an eligible damage occurrence.",
    };
  return consumedRelationships.size === relationshipFills.length
    ? { tag: "settled", state, consumed }
    : {
        tag: "invalid",
        message:
          "Damage relationship answers require their completed damage occurrence.",
      };
}

function resolveMagicActionAreaSaveDamageHealingAfterSpend(input: {
  readonly input: UnitFeatureBattleResolutionInput;
  readonly damageOccurrenceId: BattleHoleId;
  readonly actor: CharacterBattleCreatureState;
  readonly stateAfterSpend: BattleState;
  readonly damageTargetIds: readonly CombatantId[];
  readonly outcomesByTargetId: ReadonlyMap<
    CombatantId,
    BattleSavingThrowOutcome
  >;
  readonly healingTargetId: CombatantId;
  readonly savingThrowAbility: Ability;
  readonly damageType: DamageType;
  readonly damageRoll: MagicActionAreaSaveDamageHealingRollFill;
  readonly healingRoll: MagicActionAreaSaveDamageHealingRollFill;
  readonly healingDice: Pick<DiceExpr, "dice" | "dieSize">;
  readonly savingThrows: MagicActionAreaSaveDamageHealingSavingThrowFill;
  readonly damageRepeatSaves: readonly MagicActionAreaSaveDamageHealingSavingThrowFill[];
}): BattleResolutionResult {
  const damage = resolveUnitFeatureAreaDamageEntries({
    state: input.input.state,
    source: input.actor,
    loweringDice: input.input.fills.filter(isLoweringDieRollFill),
    damageTargetIds: input.damageTargetIds,
    outcomesByTargetId: input.outcomesByTargetId,
    halvingSaveAbility: input.savingThrowAbility,
    damageRollTotal: rolledDiceTotal(input.damageRoll.value),
    damageType: input.damageType,
    damageRollHoleId: input.damageRoll.holeId,
    damageRepeatSaves: input.damageRepeatSaves,
    unmatchedFillMessage:
      "Magic Action damage repeat save fill does not match a damaged target.",
  });
  if (damage.tag === "invalid") {
    return invalidResult(input.input.state, "invalidFill", damage.message);
  }
  if (damage.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      damage.missingHoles,
    );
  }
  const applied = applyUnitFeatureAreaDamageEntries({
    battleObserverSenses: input.input.battleObserverSenses,
    damageOccurrenceId: input.damageOccurrenceId,
    fills: input.input.fills,
    state: input.stateAfterSpend,
    entries: damage.entries,
    damageSourceId: input.actor.combatantId,
    spatialFacts: input.savingThrows.spatialFacts ?? [],
  });
  if (applied.tag === "invalid")
    return invalidResult(input.input.state, "invalidFill", applied.message);
  if (applied.tag === "needsHoles")
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      applied.holes,
    );
  const stateAfterDamage = applied.state;
  const healingTarget = stateAfterDamage.combatants.get(input.healingTargetId);
  /* v8 ignore start -- @preserve -- Validation proves the healing target exists, and damage application preserves combatant-map membership. */
  if (healingTarget === undefined) {
    return invalidResult(
      input.input.state,
      "staleSubject",
      "Magic Action healing target is no longer in the battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const stateAfterHealing = {
    ...stateAfterDamage,
    combatants: new Map(stateAfterDamage.combatants).set(
      input.healingTargetId,
      applyHpHealing(
        stateAfterDamage,
        healingTarget,
        healingDiceTotal(healingTarget, input.healingRoll, input.healingDice),
      ),
    ),
  };
  return {
    tag: "resolved",
    state: stateAfterHealing,
    snapshot: snapshotBattle(stateAfterHealing),
  };
}

function resolveMagicActionSaveGatedConditionUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"magicActionSaveGatedCondition">,
): BattleResolutionResult {
  const resource = actor.origin.resources.find(
    (candidate) =>
      candidate.resourcePoolRef ===
      unitFeature.condition.spends.resourcePoolRef,
  );
  if (resource === undefined || !resourceHasUsesRemaining(resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action condition has no resource uses remaining.",
    );
  }
  const spellSaveDc = spellSaveDcForCaster(
    input.state,
    actor.combatantId,
    input.subject.procedureRef,
  );
  if (spellSaveDc === null) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action condition requires a spell save DC.",
    );
  }
  const fills = magicActionSaveGatedConditionFillSet(
    input.fills,
    input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fills.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fills.message);
  }
  /* v8 ignore stop -- @preserve */
  if (fills.value.savingThrows === undefined) {
    return needsHolesResult(input.state, input.subject, [
      magicActionSaveGatedConditionSavingThrowHole(
        input.state,
        actor.combatantId,
        unitFeature,
        input.subject.procedureRef,
        spellSaveDc,
        input.battleObserverSenses,
      ),
      ...featureFailedSaveDamageRollOpenDecisionHoles(
        actor,
        input.subject.procedureRef,
        fills.value.failedSaveDamage,
      ),
    ]);
  }
  const validation = validateMagicActionSaveGatedCondition({
    state: input.state,
    spellSaveDc,
    actor,
    sourceProcedureRef: input.subject.procedureRef,
    unitFeature,
    savingThrows: fills.value.savingThrows,
    battleObserverSenses: input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", validation.message);
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowTargetIds = validation.outcomes.map(
    (outcome) => outcome.targetId,
  );
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fills.value.savingThrows.relationshipFacts ?? [],
    actor.combatantId,
    savingThrowTargetIds,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      actor.combatantId,
      "enemySavingThrow",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Magic Action condition relationship facts must answer the saving-throw hole request.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "action",
    action: "magic",
  });
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Magic Action condition is no longer available.",
    );
  }
  const actorAfterResourceSpend: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef ===
          unitFeature.condition.spends.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const stateAfterSpend = extendSavingThrowOngoingFeatures(
    {
      ...input.state,
      currentTurnResources: spent.success,
      combatants: new Map(input.state.combatants).set(
        actor.combatantId,
        actorAfterResourceSpend,
      ),
    },
    actor.combatantId,
    savingThrowTargetIds,
    relationshipFacts,
  );
  return resolveMagicActionSaveGatedConditionFailures({
    input,
    actor,
    unitFeature,
    resource,
    stateAfterSpend,
    outcomes: validation.outcomes,
    fills: fills.value,
  });
}

type MagicActionSaveGatedConditionFailuresInput = {
  readonly input: UnitFeatureBattleResolutionInput;
  readonly actor: CharacterBattleCreatureState;
  readonly unitFeature: MechanicalUnitFeature<"magicActionSaveGatedCondition">;
  readonly resource: CharacterBattleUseCountResourceState;
  readonly stateAfterSpend: BattleState;
  readonly outcomes: readonly BattleSavingThrowOutcome[];
  readonly fills: MagicActionSaveGatedConditionResolutionFills;
};

/**
 * Deals any failed-save damage the actor rolls with this use first, so the
 * damage can't end the conditions the same use gives, then gives those
 * conditions to each creature that failed and is still alive.
 */
function resolveMagicActionSaveGatedConditionFailures(
  input: MagicActionSaveGatedConditionFailuresInput,
): BattleResolutionResult {
  const failedTargetIds = failedSavingThrowTargetIds(input.outcomes);
  const damaged = applyFeatureFailedSaveDamage(input, failedTargetIds);
  if (damaged.tag === "invalid") {
    return invalidResult(input.input.state, "invalidFill", damaged.message);
  }
  if (damaged.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      damaged.holes,
    );
  }
  const stateAfterConditions = applyMagicActionSaveGatedConditionFailures(
    damaged.state,
    input.actor.combatantId,
    input.unitFeature,
    input.input.subject.procedureRef,
    failedTargetIds.filter(
      (targetId) => !participantIsDead(damaged.state, targetId),
    ),
  );
  return {
    tag: "resolved",
    state: stateAfterConditions,
    snapshot: snapshotBattle(stateAfterConditions),
  };
}

function applyFeatureFailedSaveDamage(
  input: MagicActionSaveGatedConditionFailuresInput,
  failedTargetIds: readonly CombatantId[],
):
  | { readonly tag: "applied"; readonly state: BattleState }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const plan = featureFailedSaveDamagePlan(
    input.actor,
    input.input.subject.procedureRef,
    input.fills.failedSaveDamage,
    failedTargetIds.length > 0,
  );
  if (plan.tag === "invalid") return plan;
  if (plan.tag === "needsHole")
    return { tag: "needsHoles", holes: [plan.hole] };
  const entries = featureFailedSaveDamageEntries(
    input,
    failedTargetIds,
    plan.damage,
  );
  if (entries.tag !== "ok") return entries;
  const applied = applyUnitFeatureAreaDamageEntries({
    battleObserverSenses: input.input.battleObserverSenses,
    state: input.stateAfterSpend,
    entries: entries.entries,
    damageSourceId: input.actor.combatantId,
    damageOccurrenceId: paidAreaDamageOccurrenceId(
      featureFailedSaveDamageRollHoleId(input.input.subject.procedureRef),
      input.resource.resourcePoolRef,
      input.resource.usesRemaining,
    ),
    fills: input.input.fills,
    spatialFacts: input.fills.savingThrows?.spatialFacts ?? [],
  });
  return applied.tag === "settled"
    ? { tag: "applied", state: applied.state }
    : applied;
}

function featureFailedSaveDamageEntries(
  input: MagicActionSaveGatedConditionFailuresInput,
  failedTargetIds: readonly CombatantId[],
  damage: FeatureFailedSaveDamage | undefined,
):
  | {
      readonly tag: "ok";
      readonly entries: readonly UnitFeatureAreaDamageEntry[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  if (damage === undefined) return withoutFailedSaveDamage(input);
  const entries = resolveUnitFeatureAreaDamageEntries({
    state: input.input.state,
    source: input.actor,
    loweringDice: input.input.fills.filter(isLoweringDieRollFill),
    damageTargetIds: failedTargetIds,
    outcomesByTargetId: new Map(
      input.outcomes.map((outcome) => [outcome.targetId, outcome]),
    ),
    halvingSaveAbility: null,
    damageRollTotal: damage.total,
    damageType: damage.damageType,
    damageRollHoleId: damage.rollHoleId,
    damageRepeatSaves: input.fills.damageRepeatSaves,
    unmatchedFillMessage:
      "Magic Action condition repeat save fill does not match a damaged target.",
  });
  return entries.tag === "needsHoles"
    ? { tag: "needsHoles", holes: entries.missingHoles }
    : entries;
}

/** Without damage, nothing can be saved against again or lowered. */
function withoutFailedSaveDamage(
  input: MagicActionSaveGatedConditionFailuresInput,
):
  | { readonly tag: "ok"; readonly entries: readonly [] }
  | { readonly tag: "invalid"; readonly message: string } {
  if (input.input.fills.some(isLoweringDieRollFill))
    return { tag: "invalid", message: LOWERING_DIE_MISMATCH };
  return input.fills.damageRepeatSaves.length === 0
    ? { tag: "ok", entries: [] }
    : {
        tag: "invalid",
        message:
          "Magic Action condition repeat save fills require failed-save damage.",
      };
}

export function resolveDruidWildShapeUnitFeature(
  input: AdmittedDruidWildShapeBattleResolutionInput,
): BattleResolutionResult {
  const { actor, procedure } = input.wildShapeAdmission;
  const source = procedure.source;
  const resource = actor.origin.resources.find((candidate) => {
    return candidate.resourcePoolRef === source.resourcePoolRef;
  });
  if (resource === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Druid Wild Shape is no longer available for the current actor.",
    );
  }
  const unitFeature = procedure.execution;

  if (input.subject.action === "dismiss") {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (input.fills.length > 0) {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.state,
        "invalidFill",
        "Druid Wild Shape dismiss does not accept battle fills.",
      );
    }
    /* v8 ignore stop -- @preserve */
    if (activeDruidWildShapeEffect(input.state, actor) === null) {
      return invalidResult(
        input.state,
        "staleSubject",
        "Druid Wild Shape has no active Beast form to dismiss.",
      );
    }
    const spent = spendActivationResource(input.state.currentTurnResources, {
      kind: "bonusAction",
    });
    /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher Wild Shape eligibility calls canSpendBonusAction on these unchanged turn resources before routing. */
    if (Result.isFailure(spent)) {
      return invalidResult(
        input.state,
        "staleSubject",
        "Druid Wild Shape Bonus Action is no longer available.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const nextState = dismissDruidWildShapeForm({
      state: { ...input.state, currentTurnResources: spent.success },
      actorId: actor.combatantId,
    });
    return {
      tag: "resolved",
      state: nextState,
      snapshot: snapshotBattle(nextState),
    };
  }

  const subject = input.subject;
  if (
    subject.action === "assumeForm" &&
    combatantShapeShiftingSuppressed(input.state, actor.combatantId)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Druid Wild Shape is suppressed while the creature remains in the movable radiant cylinder Cylinder.",
    );
  }
  if (!resourceHasUsesRemaining(resource)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Druid Wild Shape has no uses remaining.",
    );
  }
  const formAdmission = actor.origin.druidWildShapeAvailableForms?.find(
    (candidate) => candidate.execution.scopeRef === subject.formExecutionRef,
  );
  if (formAdmission === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Druid Wild Shape form is not battle-available.",
    );
  }
  const equipmentCandidates = wildShapeEquipmentObjectRefs(input.state, actor);
  const cannotFall = wildShapeEquipmentThatCannotFall(
    actor,
    equipmentCandidates,
  );
  const expectedEquipmentDispositionHole = wildShapeEquipmentDispositionHole({
    actorId: actor.combatantId,
    formExecutionRef: formAdmission.execution.scopeRef,
    candidates: equipmentCandidates,
    cannotFall,
  });
  const equipmentDisposition = (() => {
    if (input.fills.length === 0) {
      return {
        tag: "needsHoles" as const,
        hole: expectedEquipmentDispositionHole,
      };
    }
    if (input.fills.length !== 1) {
      /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid" as const,
        message: "Druid Wild Shape equipment disposition must be filled once.",
      };
      /* v8 ignore stop -- @preserve */
    }
    const fill = input.fills[0];
    if (
      fill?.kind !== "wildShapeEquipmentDisposition" ||
      fill.holeId !== expectedEquipmentDispositionHole.holeId
    ) {
      /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid" as const,
        message:
          "Druid Wild Shape equipment disposition fill must match the equipment disposition hole.",
      };
      /* v8 ignore stop -- @preserve */
    }
    const validation = validateWildShapeEquipmentDispositionFill({
      candidates: equipmentCandidates,
      cannotFall,
      value: fill.value,
    });
    if (validation.tag === "valid") {
      return {
        tag: "valid" as const,
        formLimbs: fill.value.formLimbs,
        dispositions: validation.dispositions,
      };
    }
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: the equipment parser already classified this replay fill as contradictory. */
    return validation;
  })();
  if (equipmentDisposition.tag === "needsHoles") {
    return needsHolesResult(input.state, input.subject, [
      equipmentDisposition.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (equipmentDisposition.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      equipmentDisposition.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  /* v8 ignore start -- @preserve -- Defensive internal guard: dispatcher Wild Shape eligibility calls canSpendBonusAction on these unchanged turn resources before routing. */
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Druid Wild Shape Bonus Action is no longer available.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const nextActor: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const stateWithResourceSpend = {
    ...input.state,
    currentTurnResources: spent.success,
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      nextActor,
    ),
  };
  const stateWithActiveForm = assumeDruidWildShapeForm({
    state: stateWithResourceSpend,
    actor: nextActor,
    procedureRef: input.subject.procedureRef,
    formAdmission,
    formLimbs: equipmentDisposition.formLimbs,
    equipmentDisposition: wildShapeActiveEquipmentDispositions(
      equipmentDisposition.dispositions,
    ),
    profile: unitFeature,
  });
  const dropSource = {
    kind: "druidWildShape",
    procedureRef: input.subject.procedureRef,
    formExecutionRef: formAdmission.execution.scopeRef,
  } as const satisfies Extract<
    BattleDroppedObjectOutcome["source"],
    { readonly kind: "druidWildShape" }
  >;
  const placement = battleStateWithWildShapeGroundObjects({
    state: stateWithActiveForm,
    actor,
    dispositions: equipmentDisposition.dispositions,
    source: dropSource,
  });
  if (placement.tag === "conflict") {
    return invalidResult(input.state, "staleSubject", placement.message);
  }
  const nextState = placement.state;
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
    ...wildShapeDroppedObjectsResultField({
      actorId: actor.combatantId,
      source: dropSource,
      dispositions: equipmentDisposition.dispositions,
    }),
  };
}

function wildShapeDroppedObjectsResultField(input: {
  readonly actorId: BattleDroppedObjectOutcome["actorId"];
  readonly source: Extract<
    BattleDroppedObjectOutcome["source"],
    { readonly kind: "druidWildShape" }
  >;
  readonly dispositions: readonly ResolvedWildShapeEquipmentDisposition[];
}): Pick<
  Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  "droppedObjects"
> {
  const droppedObjects = input.dispositions.flatMap(
    (disposition): readonly BattleDroppedObjectOutcome[] =>
      disposition.disposition === "falls"
        ? [
            {
              kind: "objectDropped",
              actorId: input.actorId,
              objectId: disposition.item.objectId,
              source: input.source,
            },
          ]
        : [],
  );
  return droppedObjects.length === 0 ? {} : { droppedObjects };
}

export function resolveBardicInspirationGrantUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"bardicInspirationGrant">,
): BattleResolutionResult {
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (!resourceHasUsesRemaining(resource) || Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Bardic Inspiration is no longer available for the current actor.",
    );
  }

  const targetFill = bardicInspirationGrantTargetFill(
    input.fills,
    input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (targetFill.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", targetFill.message);
  }
  /* v8 ignore stop -- @preserve */
  if (targetFill.value === undefined) {
    return needsHolesResult(input.state, input.subject, [
      bardicInspirationGrantTargetHole(
        input.state,
        input.subject.actorId,
        input.subject.procedureRef,
        unitFeature,
        input.battleObserverSenses,
      ),
    ]);
  }

  const target = input.state.combatants.get(targetFill.value.value);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (target === undefined || target.combatantId === input.subject.actorId) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Bardic Inspiration target must be another creature in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    target.activeEffects.some(
      (effect) => effect.kind === "bardicInspirationDie",
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Bardic Inspiration target already has a Bardic Inspiration die.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!bardicInspirationTargetCanPerceiveSurroundings(input.state, target)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Bardic Inspiration target must be able to see or hear the Bard.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !bardicInspirationGrantTargetChoices(
      input.state,
      input.subject.actorId,
    ).includes(target.combatantId)
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Bardic Inspiration target must be another creature in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const perceptionIssue = bardicInspirationPerceptionIssue({
    state: input.state,
    bardId: input.subject.actorId,
    target,
    facts: targetFill.value.spatialFacts ?? [],
    sourceProcedureRef: input.subject.procedureRef,
    unitFeature,
    battleObserverSenses: input.battleObserverSenses,
  });
  if (perceptionIssue !== null) {
    return invalidResult(input.state, "invalidFill", perceptionIssue);
  }

  const nextActor: BattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === unitFeature.spends.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const targetAllocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "bardicInspirationDie",
      sourceProcedureRef: input.subject.procedureRef,
      sourceCombatantId: input.subject.actorId,
      dieSize: unitFeature.dieSize,
      expiresAt: {
        kind: "duration",
        durationTicks: unitFeature.durationTicks,
      },
    },
  });
  const nextTarget: BattleCreatureState = {
    ...targetAllocation.owner,
    activeEffects: [
      ...targetAllocation.owner.activeEffects,
      targetAllocation.effect,
    ],
  };
  const combatants = new Map(input.state.combatants)
    .set(input.subject.actorId, nextActor)
    .set(target.combatantId, nextTarget);
  const nextState = {
    ...input.state,
    combatants,
    currentTurnResources: spent.success,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function bardicInspirationGrantTargetFill(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly tag: "ok";
      readonly value:
        | Extract<BattleFill, { readonly kind: "targetChoice" }>
        | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let target:
    | Extract<BattleFill, { readonly kind: "targetChoice" }>
    | undefined;
  for (const fill of fills) {
    if (
      fill.kind === "targetChoice" &&
      fill.holeId === bardicInspirationGrantTargetHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (target !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message: "Bardic Inspiration target was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (fill.relationshipFacts !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message:
            "Bardic Inspiration target relationship facts were not requested.",
        };
      }
      /* v8 ignore stop -- @preserve */
      target = fill;
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the Bardic Inspiration replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }
  return { tag: "ok", value: target };
}

/** Why the target isn't a creature within range that can see or hear the Bard. */
function bardicInspirationPerceptionIssue(input: {
  readonly state: BattleState;
  readonly bardId: CombatantId;
  readonly target: BattleCreatureState;
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MechanicalUnitFeature<"bardicInspirationGrant">;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): string | null {
  const { state, bardId, target, sourceProcedureRef, unitFeature } = input;
  const { rangeFeet } = unitFeature;
  const inRange = input.facts.flatMap((fact) =>
    fact.kind === "bardicInspirationTargetWithinRange" &&
    fact.bardId === bardId &&
    fact.targetId === target.combatantId &&
    fact.sourceProcedureRef === sourceProcedureRef &&
    fact.rangeFeet === rangeFeet
      ? [fact]
      : [],
  );
  if (inRange.length === 0) {
    return `Bardic Inspiration target must be within ${rangeFeet} feet.`;
  }
  const sightIssues = inRange.flatMap(
    (fact) =>
      creatureChoiceSightIssue({
        state,
        observerId: target.combatantId,
        targetId: bardId,
        battleObserverSenses: input.battleObserverSenses,
        sightFacts: fact.sightFacts,
        withinFeet: rangeFeet,
      }) ?? [],
  );
  if (sightIssues.includes("beyondRange")) {
    return `The sightFacts put the Bardic Inspiration target beyond ${rangeFeet} feet.`;
  }
  if (
    sightIssues.length === 0 ||
    bardicInspirationTargetHears(input.facts, {
      state,
      bardId,
      target,
      sourceProcedureRef,
    })
  ) {
    return null;
  }
  return sightIssues.includes("factsMissing")
    ? "Whether the Bardic Inspiration target sees the Bard depends on a special sense: supply sightFacts with its range fact, or the fact that it can hear the Bard."
    : "Bardic Inspiration target must be able to see or hear the Bard.";
}

function bardicInspirationTargetHears(
  facts: readonly BattleTargetSpatialFact[],
  input: {
    readonly state: BattleState;
    readonly bardId: CombatantId;
    readonly target: BattleCreatureState;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  },
): boolean {
  const { state, bardId, target, sourceProcedureRef } = input;
  return (
    !hasCondition(combatantConditions(state, target), "deafened") &&
    facts.some(
      (fact) =>
        fact.kind === "bardicInspirationTargetCanHear" &&
        fact.bardId === bardId &&
        fact.targetId === target.combatantId &&
        fact.sourceProcedureRef === sourceProcedureRef,
    )
  );
}

type MagicActionHealingPoolDistributionFill = Extract<
  BattleFill,
  { readonly kind: "hitPointHealingDistribution" }
>;

function magicActionHealingPoolDistributionFill(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly tag: "ok";
      readonly value: MagicActionHealingPoolDistributionFill | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let distribution: MagicActionHealingPoolDistributionFill | undefined;
  for (const fill of fills) {
    if (
      fill.kind === "hitPointHealingDistribution" &&
      fill.holeId === magicActionHealingPoolDistributionHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (distribution !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message: "Magic Action healing distribution was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      distribution = fill;
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the Magic Action healing replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }
  return { tag: "ok", value: distribution };
}

function validateMagicActionHealingPoolDistribution(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MechanicalUnitFeature<"magicActionHealingPool">;
  readonly fill: MagicActionHealingPoolDistributionFill;
}):
  | { readonly tag: "ok" }
  | { readonly tag: "invalid"; readonly message: string } {
  const allocations = input.fill.value.allocations;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (allocations.length === 0) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: "Magic Action healing requires at least one allocation.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const seenTargets = new Set<CombatantId>();
  let spentHitPoints = 0;
  const poolHitPoints = magicActionHealingPoolSize(
    input.actor,
    input.unitFeature,
  );
  for (const allocation of allocations) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (seenTargets.has(allocation.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message: "Magic Action healing target was allocated twice.",
      };
    }
    /* v8 ignore stop -- @preserve */
    seenTargets.add(allocation.targetId);
    const healing = Number(allocation.hitPoints);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!Number.isInteger(healing) || healing <= 0) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action healing allocations must restore a positive integer number of Hit Points.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const target = input.state.combatants.get(allocation.targetId);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (target === undefined) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action healing target must be a creature in this battle.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
      state: input.state,
      source: OTHER_MAGICAL_EFFECT_SOURCE,
      targetIds: [allocation.targetId],
    });
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (antimagicInterdiction !== null) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return { tag: "invalid", message: antimagicInterdiction };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!combatantIsBloodied(target)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message: "Magic Action healing target must be Bloodied.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (
      allocation.targetId !== input.actorId &&
      !hasMagicActionHealingPoolRangeFact(
        input.fill.spatialFacts,
        input.actorId,
        allocation.targetId,
        input.sourceProcedureRef,
        input.unitFeature,
      )
    ) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message: "Magic Action healing target must be within range.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const cap = combatantHalfHitPointMaximum(target);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (Number(target.hp) + healing > cap) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message: `Magic Action healing cannot restore target "${allocation.targetId}" above half its Hit Point Maximum (${cap} HP). The target has ${target.hp}/${effectiveHitPointMaximum(target)} HP; healing it by ${healing} HP exceeds the ${cap - Number(target.hp)} HP it can regain before reaching that ceiling. allocations.hitPoints means HP regained, not final HP.`,
      };
    }
    /* v8 ignore stop -- @preserve */
    spentHitPoints += healing;
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (spentHitPoints > poolHitPoints) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message: "Magic Action healing allocations exceed the healing pool.",
      };
    }
    /* v8 ignore stop -- @preserve */
  }
  return { tag: "ok" };
}

function hasMagicActionHealingPoolRangeFact(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  unitFeature: MechanicalUnitFeature<"magicActionHealingPool">,
): boolean {
  return facts.some(
    (fact) =>
      fact.kind === "magicActionHealingPoolTargetWithinRange" &&
      fact.actorId === actorId &&
      fact.targetId === targetId &&
      fact.sourceProcedureRef === sourceProcedureRef &&
      fact.rangeFeet === unitFeature.healingPool.rangeFeet,
  );
}

type AttackActionAreaSaveDamageReplacementSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

type AttackActionAreaSaveDamageReplacementRollFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

type AttackActionAreaSaveDamageReplacementFillSet = {
  readonly savingThrows:
    | AttackActionAreaSaveDamageReplacementSavingThrowFill
    | undefined;
  readonly damageRoll:
    | AttackActionAreaSaveDamageReplacementRollFill
    | undefined;
  readonly damageRepeatSaves: readonly AttackActionAreaSaveDamageReplacementSavingThrowFill[];
};

function resolveAttackActionAreaSaveDamageReplacementUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
): BattleResolutionResult {
  if (
    resource.usesRemaining === undefined ||
    !resourceHasUsesRemaining(resource)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Area damage replacement has no uses remaining.",
    );
  }

  const fills = attackActionAreaSaveDamageReplacementFills(
    input.fills.filter((fill) => !isDamageConsequenceFill(fill)),
    actor,
    unitFeature,
    input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (fills.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", fills.message);
  }
  /* v8 ignore stop -- @preserve */
  if (fills.value.savingThrows === undefined) {
    return needsHolesResult(input.state, input.subject, [
      attackActionAreaSaveDamageReplacementSavingThrowHole(
        input.state,
        actor,
        unitFeature,
        input.subject.procedureRef,
      ),
    ]);
  }
  const validation = validateAttackActionAreaSaveDamageReplacementSavingThrows({
    state: input.state,
    actorId: actor.combatantId,
    unitFeature,
    savingThrows: fills.value.savingThrows,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", validation.message);
  }
  /* v8 ignore stop -- @preserve */
  const savingThrowTargetIds = [...validation.outcomesByTargetId.keys()];
  const relationshipFacts = parseSavingThrowRelationshipFacts(
    fills.value.savingThrows.relationshipFacts ?? [],
    actor.combatantId,
    savingThrowTargetIds,
    ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      actor.combatantId,
      "enemySavingThrow",
    ),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (relationshipFacts === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Area damage replacement relationship facts must answer the saving-throw hole request.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    validation.damageTargetIds.length > 0 &&
    fills.value.damageRoll === undefined
  ) {
    return needsHolesResult(input.state, input.subject, [
      attackActionAreaSaveDamageReplacementDamageRollHole(
        actor,
        unitFeature,
        input.subject.procedureRef,
      ),
    ]);
  }

  const spent = spendAttackActionResource(input.state.currentTurnResources);
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Area damage replacement Attack action is no longer available.",
    );
  }
  const nextActor: CharacterBattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const stateAfterSpend = extendSavingThrowOngoingFeatures(
    {
      ...input.state,
      currentTurnResources: openClassFeatureExtraAttackResource({
        state: {
          ...input.state,
          currentTurnResources: spent.success.state,
        },
        actorId: actor.combatantId,
        spentResource: spent.success.spentResource,
      }),
      combatants: new Map(input.state.combatants).set(
        actor.combatantId,
        nextActor,
      ),
    },
    actor.combatantId,
    savingThrowTargetIds,
    relationshipFacts,
  );
  if (validation.damageTargetIds.length === 0) {
    if (input.fills.some(isDamageConsequenceFill))
      return invalidResult(
        input.state,
        "invalidFill",
        "No target took the triggering damage.",
      );
    return {
      tag: "resolved",
      state: stateAfterSpend,
      snapshot: snapshotBattle(stateAfterSpend),
    };
  }
  const damageRoll = fills.value.damageRoll;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageRoll === undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "Area damage replacement requires a damage roll for affected targets.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveAttackActionAreaSaveDamageAfterSpend({
    input,
    actor,
    damageOccurrenceId: paidAreaDamageOccurrenceId(
      damageRoll.holeId,
      resource.resourcePoolRef,
      resource.usesRemaining,
    ),
    stateAfterSpend,
    damageTargetIds: validation.damageTargetIds,
    outcomesByTargetId: validation.outcomesByTargetId,
    savingThrowAbility: unitFeature.breath.save.ability,
    damageType: unitFeature.breath.damage.damageType.value,
    damageRoll,
    damageRepeatSaves: fills.value.damageRepeatSaves,
    savingThrows: fills.value.savingThrows,
  });
}

function resolveAttackActionAreaSaveDamageAfterSpend(input: {
  readonly input: UnitFeatureBattleResolutionInput;
  readonly damageOccurrenceId: BattleHoleId;
  readonly actor: CharacterBattleCreatureState;
  readonly stateAfterSpend: BattleState;
  readonly damageTargetIds: readonly CombatantId[];
  readonly outcomesByTargetId: ReadonlyMap<
    CombatantId,
    BattleSavingThrowOutcome
  >;
  readonly savingThrowAbility: Ability;
  readonly damageType: DamageType;
  readonly damageRoll: AttackActionAreaSaveDamageReplacementRollFill;
  readonly damageRepeatSaves: readonly AttackActionAreaSaveDamageReplacementSavingThrowFill[];
  readonly savingThrows: AttackActionAreaSaveDamageReplacementSavingThrowFill;
}): BattleResolutionResult {
  const damage = resolveUnitFeatureAreaDamageEntries({
    state: input.input.state,
    source: input.actor,
    loweringDice: input.input.fills.filter(isLoweringDieRollFill),
    damageTargetIds: input.damageTargetIds,
    outcomesByTargetId: input.outcomesByTargetId,
    halvingSaveAbility: input.savingThrowAbility,
    damageRollTotal: rolledDiceTotal(input.damageRoll.value),
    damageType: input.damageType,
    damageRollHoleId: input.damageRoll.holeId,
    damageRepeatSaves: input.damageRepeatSaves,
    unmatchedFillMessage:
      "Area damage replacement repeat save fill does not match a damaged target.",
  });
  if (damage.tag === "invalid") {
    return invalidResult(input.input.state, "invalidFill", damage.message);
  }
  if (damage.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      damage.missingHoles,
    );
  }
  const applied = applyUnitFeatureAreaDamageEntries({
    battleObserverSenses: input.input.battleObserverSenses,
    damageOccurrenceId: input.damageOccurrenceId,
    fills: input.input.fills,
    state: input.stateAfterSpend,
    entries: damage.entries,
    damageSourceId: input.actor.combatantId,
    spatialFacts: input.savingThrows.spatialFacts ?? [],
  });
  if (applied.tag === "invalid")
    return invalidResult(input.input.state, "invalidFill", applied.message);
  if (applied.tag === "needsHoles")
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      applied.holes,
    );
  const stateAfterDamage = applied.state;
  return {
    tag: "resolved",
    state: stateAfterDamage,
    snapshot: snapshotBattle(stateAfterDamage),
  };
}

function attackActionAreaSaveDamageReplacementFills(
  fills: readonly BattleFill[],
  actor: CharacterBattleCreatureState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly tag: "ok";
      readonly value: AttackActionAreaSaveDamageReplacementFillSet;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let savingThrows:
    | AttackActionAreaSaveDamageReplacementSavingThrowFill
    | undefined;
  let damageRoll: AttackActionAreaSaveDamageReplacementRollFill | undefined;
  const damageRepeatSaves = unitFeatureDamageRepeatSaveFills(
    fills,
    attackActionAreaSaveDamageReplacementSavingThrowHoleId(procedureRef),
  );
  const damageRepeatSaveSet = new Set<BattleFill>(damageRepeatSaves);
  for (const fill of fills.filter(
    (candidate) => !damageRepeatSaveSet.has(candidate),
  )) {
    if (
      fill.kind === "savingThrowOutcome" &&
      fill.holeId ===
        attackActionAreaSaveDamageReplacementSavingThrowHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (savingThrows !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message:
            "Area damage replacement Saving Throw outcomes were filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      savingThrows = savingThrowOutcomeFillThatStands(fill);
      continue;
    }
    if (
      fill.kind === "rolledDice" &&
      fill.holeId ===
        attackActionAreaSaveDamageReplacementDamageRollHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (damageRoll !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message: "Area damage replacement damage roll was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      const validation = validateRolledDiceFillForDiceExpr(
        fill,
        attackActionAreaSaveDamageReplacementDamageDiceExpr(actor, unitFeature),
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (validation !== null) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return { tag: "invalid", message: validation };
      }
      /* v8 ignore stop -- @preserve */
      damageRoll = fill;
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the area damage replacement replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }
  return {
    tag: "ok",
    value: { savingThrows, damageRoll, damageRepeatSaves },
  };
}

function unitFeatureDamageRepeatSaveFills(
  fills: readonly BattleFill[],
  primarySavingThrowHoleId: BattleHoleId,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>[] {
  return fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" &&
      fill.holeId !== primarySavingThrowHoleId,
  );
}

function validateAttackActionAreaSaveDamageReplacementSavingThrows(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly unitFeature: AttackActionAreaSaveDamageReplacementProfile;
  readonly savingThrows: AttackActionAreaSaveDamageReplacementSavingThrowFill;
}):
  | {
      readonly tag: "ok";
      readonly damageTargetIds: readonly CombatantId[];
      readonly outcomesByTargetId: ReadonlyMap<
        CombatantId,
        BattleSavingThrowOutcome
      >;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!("area" in input.savingThrows.value)) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Area damage replacement requires table-supplied Cone or Line area facts.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const area = input.savingThrows.value.area;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!combatantAnchoredAreaOriginIs(area, input.actorId)) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Area damage replacement must originate from the acting creature.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!input.state.combatants.has(area.originAnchorId)) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Area damage replacement origin must be a combatant in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if ("kind" in area || "sleepNonSleeperFacts" in area) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: "Area damage replacement uses plain Cone or Line area facts.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const affectedTargetIds = new Set(area.affectedTargetIds);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (affectedTargetIds.size !== area.affectedTargetIds.length) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Area damage replacement affected targets must not duplicate targets.",
    };
  }
  /* v8 ignore stop -- @preserve */
  for (const targetId of affectedTargetIds) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!input.state.combatants.has(targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Area damage replacement target must be a creature in this battle.",
      };
    }
    /* v8 ignore stop -- @preserve */
  }
  const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
    state: input.state,
    source: OTHER_MAGICAL_EFFECT_SOURCE,
    targetIds: [...affectedTargetIds],
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (antimagicInterdiction !== null) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return { tag: "invalid", message: antimagicInterdiction };
  }
  /* v8 ignore stop -- @preserve */
  const outcomesByTargetId = new Map<CombatantId, BattleSavingThrowOutcome>();
  for (const outcome of input.savingThrows.value.outcomes) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!affectedTargetIds.has(outcome.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Area damage replacement Saving Throw outcomes must match the table-supplied affected targets.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (outcomesByTargetId.has(outcome.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Area damage replacement Saving Throw outcomes must not duplicate targets.",
      };
    }
    /* v8 ignore stop -- @preserve */
    outcomesByTargetId.set(outcome.targetId, outcome);
  }
  if (outcomesByTargetId.size === affectedTargetIds.size) {
    return {
      tag: "ok",
      damageTargetIds: [...affectedTargetIds],
      outcomesByTargetId,
    };
  }
  /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: admitted replay fills cover every table-supplied affected target. */
  return {
    tag: "invalid",
    message:
      "Area damage replacement Saving Throw outcomes must cover every table-supplied affected target.",
  };
  /* v8 ignore stop -- @preserve */
}

function attackActionAreaSaveDamageReplacementDamageRollHole(
  actor: CharacterBattleCreatureState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
  procedureRef: BattleProcedureExecutionRef,
): BattleUnitFeatureRollHole {
  const expr = attackActionAreaSaveDamageReplacementDamageDiceExpr(
    actor,
    unitFeature,
  );
  return {
    kind: "rolledDice",
    holeId: attackActionAreaSaveDamageReplacementDamageRollHoleId(procedureRef),
    holeInstanceKey:
      attackActionAreaSaveDamageReplacementDamageRollHoleInstanceKey(
        procedureRef,
      ),
    label: `Area damage replacement (${diceExprLabel(expr)})`,
  };
}

function attackActionAreaSaveDamageReplacementDamageRollHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    attackActionAreaSaveDamageReplacementProtocolId(
      procedureRef,
      "damage-roll",
    ),
  );
}

function attackActionAreaSaveDamageReplacementDamageRollHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    attackActionAreaSaveDamageReplacementProtocolId(
      procedureRef,
      "damage-roll",
    ),
  );
}

function attackActionAreaSaveDamageReplacementDamageDiceExpr(
  actor: CharacterBattleCreatureState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
): DiceExpr {
  const characterLevel = characterTotalLevel(actor);
  const dice =
    [...unitFeature.breath.damage.amount.tiers]
      .filter((tier) => characterLevel >= tier.atLevel)
      .at(-1)?.dice ?? unitFeature.breath.damage.amount.base.dice;
  return {
    dice,
    dieSize: unitFeature.breath.damage.amount.base.dieSize,
    flat: 0,
  };
}

type MagicActionAreaSaveDamageHealingSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

type MagicActionAreaSaveDamageHealingTargetFill = Extract<
  BattleFill,
  { readonly kind: "targetChoice" }
>;

type MagicActionAreaSaveDamageHealingRollFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

type MagicActionAreaSaveDamageHealingFillSet = {
  readonly sphereFacts:
    | Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>
    | undefined;
  readonly savingThrows:
    | MagicActionAreaSaveDamageHealingSavingThrowFill
    | undefined;
  readonly healingTarget:
    | MagicActionAreaSaveDamageHealingTargetFill
    | undefined;
  readonly damageRoll: MagicActionAreaSaveDamageHealingRollFill | undefined;
  readonly healingRoll: MagicActionAreaSaveDamageHealingRollFill | undefined;
  readonly damageRepeatSaves: readonly MagicActionAreaSaveDamageHealingSavingThrowFill[];
};

type MagicActionSaveGatedConditionSavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

type MagicActionSaveGatedConditionFillSet = {
  readonly savingThrows:
    | MagicActionSaveGatedConditionSavingThrowFill
    | undefined;
};

type MagicActionSaveGatedConditionResolutionFills =
  MagicActionSaveGatedConditionFillSet & {
    readonly failedSaveDamage: FeatureFailedSaveDamageRollFills;
    readonly damageRepeatSaves: readonly MagicActionSaveGatedConditionSavingThrowFill[];
  };

/**
 * Reads the condition's own fills, the failed-save damage decision and roll,
 * and the repeat saves that damage prompts; the fills that only damage dealt
 * can ask for are left for the damage to consume.
 */
function magicActionSaveGatedConditionFillSet(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly tag: "ok";
      readonly value: MagicActionSaveGatedConditionResolutionFills;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const { own, rest } = splitFeatureFailedSaveDamageRollFills(
    fills.filter((fill) => !isDamageConsequenceFill(fill)),
    procedureRef,
  );
  const damageRepeatSaves = unitFeatureDamageRepeatSaveFills(
    rest,
    magicActionSaveGatedConditionSavingThrowHoleId(procedureRef),
  );
  const parsed = magicActionSaveGatedConditionFills(
    rest.filter((fill) => !damageRepeatSaves.some((repeat) => repeat === fill)),
    procedureRef,
  );
  return parsed.tag === "invalid"
    ? parsed
    : {
        tag: "ok",
        value: { ...parsed.value, failedSaveDamage: own, damageRepeatSaves },
      };
}

function magicActionSaveGatedConditionFills(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly tag: "ok";
      readonly value: MagicActionSaveGatedConditionFillSet;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let savingThrows: MagicActionSaveGatedConditionSavingThrowFill | undefined;
  for (const fill of fills) {
    if (
      fill.kind === "savingThrowOutcome" &&
      fill.holeId ===
        magicActionSaveGatedConditionSavingThrowHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (savingThrows !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message:
            "Magic Action condition Saving Throw outcomes were filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      savingThrows = savingThrowOutcomeFillThatStands(fill);
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the Magic Action condition replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }
  return { tag: "ok", value: { savingThrows } };
}

function validateMagicActionSaveGatedCondition(input: {
  readonly state: BattleState;
  readonly spellSaveDc: DifficultyClass;
  readonly actor: CharacterBattleCreatureState;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MagicActionSaveGatedConditionProfile;
  readonly savingThrows: MagicActionSaveGatedConditionSavingThrowFill;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}):
  | {
      readonly tag: "ok";
      readonly outcomes: readonly BattleSavingThrowOutcome[];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const hole = magicActionSaveGatedConditionSavingThrowHole(
    input.state,
    input.actor.combatantId,
    input.unitFeature,
    input.sourceProcedureRef,
    input.spellSaveDc,
    input.battleObserverSenses,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.savingThrows.holeId !== hole.holeId) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Magic Action condition Saving Throw fill must use the selected feature hole.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!("outcomes" in input.savingThrows.value)) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: "Magic Action condition uses target Saving Throw outcomes.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const choices = new Set(hole.targetIds);
  const maxTargets = magicActionSaveGatedConditionMaxTargets(
    input.actor,
    input.unitFeature,
    choices.size,
  );
  const outcomes = input.savingThrows.value.outcomes;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (outcomes.length < 1 || outcomes.length > maxTargets) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Magic Action condition requires between 1 and ${maxTargets} selected targets.`,
    };
  }
  /* v8 ignore stop -- @preserve */
  const seen = new Set<CombatantId>();
  for (const outcome of outcomes) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (seen.has(outcome.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action condition Saving Throw outcomes must not duplicate targets.",
      };
    }
    /* v8 ignore stop -- @preserve */
    seen.add(outcome.targetId);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (!choices.has(outcome.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action condition target must be one of the creatures it can target.",
      };
    }
    /* v8 ignore stop -- @preserve */
    const evidenceIssue = featureTargetEvidenceIssue({
      state: input.state,
      spatialFacts: input.savingThrows.spatialFacts,
      request: hole.targetSpatialFactRequest,
      targetId: outcome.targetId,
      battleObserverSenses: input.battleObserverSenses,
    });
    if (evidenceIssue !== null) {
      return { tag: "invalid", message: evidenceIssue };
    }
  }
  return { tag: "ok", outcomes };
}

/**
 * The most creatures the activation can target: the ability modifier (at
 * least the minimum) for a counted selection, or every chosen creature.
 */
function magicActionSaveGatedConditionMaxTargets(
  actor: CharacterBattleCreatureState,
  unitFeature: MagicActionSaveGatedConditionProfile,
  choiceCount: number,
): number {
  return Match.value(unitFeature.condition.targetSelection).pipe(
    Match.discriminatorsExhaustive("kind")({
      visibleCreaturesWithinRange: (visible) =>
        Math.max(
          visible.count.minimum,
          scoreModifier(
            characterAbilityScores(actor.origin)[visible.count.ability],
          ),
        ),
      chosenCreaturesOfTypeWithinRange: () => choiceCount,
    }),
  );
}

/**
 * The conditions a failed save gives a creature with no Immunity to them, what
 * ends them early, and the turn restriction they carry.
 */
function magicActionSaveGatedConditionEffectFields(
  onFail: MagicActionSaveGatedConditionProfile["condition"]["onFail"],
): {
  readonly conditions: ReadonlyNonEmptyArray<Condition>;
  readonly end: Extract<
    ConditionEffectEnd,
    {
      readonly kind: "anyDamage" | "anyDamageOrSourceIncapacitatedOrDead";
    }
  >;
  readonly turnRestriction: ConditionActiveEffect["turnRestriction"];
} {
  return Match.value(onFail).pipe(
    Match.discriminatorsExhaustive("kind")({
      frightenedOneOfMoveActionOrBonusAction: (failure) => ({
        conditions: failure.conditions,
        end: { kind: "anyDamage" as const },
        turnRestriction: { kind: "moveActionOrBonusAction" as const },
      }),
      frightenedIncapacitatedMovingAway: (failure) => ({
        conditions: failure.conditions,
        end: { kind: "anyDamageOrSourceIncapacitatedOrDead" as const },
        turnRestriction: { kind: "moveAwayFromSource" as const },
      }),
    }),
  );
}

function applicableSaveGatedConditionFields(
  state: BattleState,
  target: BattleCreatureState,
  effectFields: ReturnType<typeof magicActionSaveGatedConditionEffectFields>,
) {
  const conditions = effectFields.conditions.filter(
    (condition) =>
      !conditionApplicationPreventedByConditionImmunity(
        state,
        target,
        condition,
      ),
  );
  if (isReadonlyArrayNonEmpty(conditions))
    return { ...effectFields, conditions };
  // Turning still compels movement when condition immunity prevents Frightened.
  if (effectFields.turnRestriction?.kind !== "moveAwayFromSource") return null;
  return {
    conditions: [] as const,
    turnRestriction: { kind: "moveAwayFromSource" as const },
    end: { kind: "anyDamageOrSourceIncapacitatedOrDead" as const },
  };
}

function applyMagicActionSaveGatedConditionFailures(
  state: BattleState,
  actorId: CombatantId,
  unitFeature: MagicActionSaveGatedConditionProfile,
  sourceProcedureRef: BattleProcedureExecutionRef,
  targetIds: readonly CombatantId[],
): BattleState {
  const combatants = new Map(state.combatants);
  const effectFields = magicActionSaveGatedConditionEffectFields(
    unitFeature.condition.onFail,
  );
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    if (target === undefined) continue;
    const applicableFields = applicableSaveGatedConditionFields(
      state,
      target,
      effectFields,
    );
    if (applicableFields === null) continue;
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "condition",
        sourceProcedureRef,
        sourceCombatantId: actorId,
        ...applicableFields,
        turnStartDamage: null,
        speed: null,
        expiresAt: {
          kind: "duration",
          durationTicks: unitFeature.condition.onFail.durationTicks,
        },
      },
    });
    const nextTarget = battleCreatureWithActiveEffects(allocation.owner, [
      ...allocation.owner.activeEffects.filter(
        (candidate) =>
          !(
            candidate.kind === "condition" &&
            candidate.sourceProcedureRef === sourceProcedureRef &&
            candidate.sourceCombatantId === actorId
          ),
      ),
      allocation.effect,
    ]);
    combatants.set(targetId, nextTarget);
  }
  return targetIds.reduce(breakConcentrationIfCombatantIsIncapacitated, {
    ...state,
    combatants,
  });
}

function magicActionAreaSaveDamageHealingFills(
  fills: readonly BattleFill[],
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
):
  | {
      readonly tag: "ok";
      readonly value: MagicActionAreaSaveDamageHealingFillSet;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  let sphereFacts:
    | Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>
    | undefined;
  let savingThrows: MagicActionAreaSaveDamageHealingSavingThrowFill | undefined;
  let healingTarget: MagicActionAreaSaveDamageHealingTargetFill | undefined;
  let damageRoll: MagicActionAreaSaveDamageHealingRollFill | undefined;
  let healingRoll: MagicActionAreaSaveDamageHealingRollFill | undefined;
  const damageRepeatSaves = unitFeatureDamageRepeatSaveFills(
    fills,
    magicActionAreaSaveDamageHealingSavingThrowHoleId(procedureRef),
  );
  const damageRepeatSaveSet = new Set<BattleFill>(damageRepeatSaves);
  for (const fill of fills.filter(
    (candidate) => !damageRepeatSaveSet.has(candidate),
  )) {
    if (
      fill.kind === "targetSpatialFacts" &&
      fill.holeId ===
        magicActionAreaSaveDamageHealingSphereFactsHoleId(procedureRef)
    ) {
      if (sphereFacts !== undefined)
        return {
          tag: "invalid",
          message:
            "Magic Action damage and healing Sphere membership was filled twice.",
        };
      sphereFacts = fill;
      continue;
    }
    if (
      fill.kind === "savingThrowOutcome" &&
      fill.holeId ===
        magicActionAreaSaveDamageHealingSavingThrowHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (savingThrows !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message:
            "Magic Action damage and healing Saving Throw outcomes were filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      savingThrows = savingThrowOutcomeFillThatStands(fill);
      continue;
    }
    if (
      fill.kind === "targetChoice" &&
      fill.holeId ===
        magicActionAreaSaveDamageHealingHealingTargetHoleId(procedureRef)
    ) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (healingTarget !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message: "Magic Action damage and healing target was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      healingTarget = fill;
      continue;
    }
    const roll = magicActionAreaSaveDamageHealingRoll({
      fill,
      procedureRef,
      unitFeature,
      damageRoll,
      healingRoll,
    });
    if (roll.tag === "invalid") return roll;
    if (roll.tag === "damage") {
      damageRoll = roll.fill;
      continue;
    }
    if (roll.tag === "healing") {
      healingRoll = roll.fill;
      continue;
    }
    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the Magic Action damage and healing replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }
  return {
    tag: "ok",
    value: {
      sphereFacts,
      savingThrows,
      healingTarget,
      damageRoll,
      healingRoll,
      damageRepeatSaves,
    },
  };
}

function magicActionAreaSaveDamageHealingRoll(input: {
  readonly fill: BattleFill;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MagicActionAreaSaveDamageHealingProfile;
  readonly damageRoll: MagicActionAreaSaveDamageHealingFillSet["damageRoll"];
  readonly healingRoll: MagicActionAreaSaveDamageHealingFillSet["healingRoll"];
}):
  | { readonly tag: "notRoll" }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "damage" | "healing";
      readonly fill: MagicActionAreaSaveDamageHealingRollFill;
    } {
  const { fill, procedureRef, unitFeature } = input;
  if (fill.kind !== "rolledDice") return { tag: "notRoll" };
  const role =
    fill.holeId ===
    magicActionAreaSaveDamageHealingDamageRollHoleId(procedureRef)
      ? "damage"
      : fill.holeId ===
          magicActionAreaSaveDamageHealingHealingRollHoleId(procedureRef)
        ? "healing"
        : undefined;
  if (role === undefined) return { tag: "notRoll" };
  const previous = role === "damage" ? input.damageRoll : input.healingRoll;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (previous !== undefined)
    return {
      tag: "invalid",
      message: `Magic Action damage and healing ${role} roll was filled twice.`,
    };
  /* v8 ignore stop -- @preserve */
  const validation = validateRolledDiceFillForDiceExpr(
    fill,
    unitFeature.damageHealing[role].amount.expr,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (validation !== null) return { tag: "invalid", message: validation };
  /* v8 ignore stop -- @preserve */
  return { tag: role, fill };
}

type MagicActionAreaSaveDamageHealingValidationInput = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MagicActionAreaSaveDamageHealingProfile;
  readonly sphereFacts: MagicActionAreaSaveDamageHealingFillSet["sphereFacts"];
  readonly savingThrows: MagicActionAreaSaveDamageHealingFillSet["savingThrows"];
  readonly healingTarget: MagicActionAreaSaveDamageHealingFillSet["healingTarget"];
  readonly damageRoll: MagicActionAreaSaveDamageHealingFillSet["damageRoll"];
  readonly healingRoll: MagicActionAreaSaveDamageHealingFillSet["healingRoll"];
};

function validateMagicActionAreaSaveDamageHealing(
  input: MagicActionAreaSaveDamageHealingValidationInput,
):
  | {
      readonly tag: "ok";
      readonly relationshipFacts: NonNullable<
        ReturnType<typeof parseSavingThrowRelationshipFacts>
      >;
      readonly damageTargetIds: readonly CombatantId[];
      readonly outcomesByTargetId: ReadonlyMap<
        CombatantId,
        BattleSavingThrowOutcome
      >;
      /** The creatures in the Sphere, once the table has said. */
      readonly sphereTargetIds: readonly CombatantId[] | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const healingTarget = input.healingTarget?.value;
  const indexed = magicActionAreaSaveDamageHealingOutcomes(
    input.state,
    input.savingThrows,
  );
  if (indexed.tag === "invalid") return indexed;
  const outcomesByTargetId = indexed.outcomesByTargetId;
  const selectedTargetIds = [
    ...outcomesByTargetId.keys(),
    ...(healingTarget === undefined ? [] : [healingTarget]),
  ];
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    healingTarget !== undefined &&
    input.state.combatants.get(healingTarget) === undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Magic Action damage and healing target must be a creature in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
    state: input.state,
    source: OTHER_MAGICAL_EFFECT_SOURCE,
    targetIds: selectedTargetIds,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (antimagicInterdiction !== null) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return { tag: "invalid", message: antimagicInterdiction };
  }
  /* v8 ignore stop -- @preserve */
  const relationshipFacts = magicActionAreaSaveDamageHealingRelationshipFacts(
    input,
    [...outcomesByTargetId.keys()],
  );
  if (relationshipFacts === null)
    return {
      tag: "invalid",
      message:
        "Magic Action damage and healing relationship facts must answer the saving-throw hole request.",
    };
  const sphere = magicActionAreaSaveDamageHealingSphere(input);
  if (sphere.tag === "invalid") return sphere;
  const membershipIssue = magicActionAreaSaveDamageHealingMembershipIssue({
    state: input.state,
    actorId: input.actorId,
    sourceProcedureRef: input.sourceProcedureRef,
    areaFact: sphere.areaFact,
    selectedTargetIds,
  });
  if (membershipIssue !== null)
    return { tag: "invalid", message: membershipIssue };
  return {
    tag: "ok",
    relationshipFacts,
    damageTargetIds: [...outcomesByTargetId.keys()],
    outcomesByTargetId,
    sphereTargetIds: sphere.sphereTargetIds,
  };
}

function magicActionAreaSaveDamageHealingRelationshipFacts(
  input: Pick<
    MagicActionAreaSaveDamageHealingValidationInput,
    "savingThrows" | "state" | "actorId"
  >,
  damageTargetIds: readonly CombatantId[],
): ReturnType<typeof parseSavingThrowRelationshipFacts> {
  const relationshipFacts =
    input.savingThrows === undefined
      ? []
      : parseSavingThrowRelationshipFacts(
          input.savingThrows.relationshipFacts ?? [],
          input.actorId,
          damageTargetIds,
          ongoingFeatureEnemyRelationshipDecisionRequired(
            input.state,
            input.actorId,
            "enemySavingThrow",
          ),
        );
  return relationshipFacts;
}

function magicActionAreaSaveDamageHealingSphere(
  input: MagicActionAreaSaveDamageHealingValidationInput,
):
  | {
      readonly tag: "ok";
      readonly areaFact: ReturnType<
        typeof magicActionAreaSaveDamageHealingAreaFact
      >;
      readonly sphereTargetIds: readonly CombatantId[] | undefined;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const areaFact = magicActionAreaSaveDamageHealingAreaFact(
    input.sphereFacts?.spatialFacts ?? [],
    input.actorId,
    input.sourceProcedureRef,
    input.unitFeature,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.sphereFacts !== undefined &&
    (input.sphereFacts.spatialFacts.length !== 1 || areaFact === undefined)
  ) {
    /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message:
        "Magic Action damage and healing requires caller-supplied Sphere area membership.",
    };
  }
  /* v8 ignore stop -- @preserve */
  if (answeredBeforeTheSphere(input))
    return {
      tag: "invalid",
      message:
        "Magic Action damage and healing needs to know who is in the Sphere before the Saving Throws, the healing target and the dice.",
    };
  return { tag: "ok", areaFact, sphereTargetIds: areaFact?.targetIds };
}

function answeredBeforeTheSphere(
  input: MagicActionAreaSaveDamageHealingValidationInput,
): boolean {
  return (
    input.sphereFacts === undefined &&
    [
      input.savingThrows,
      input.healingTarget,
      input.damageRoll,
      input.healingRoll,
    ].some((fill) => fill !== undefined)
  );
}

function magicActionAreaSaveDamageHealingMembershipIssue(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly areaFact: ReturnType<
    typeof magicActionAreaSaveDamageHealingAreaFact
  >;
  readonly selectedTargetIds: readonly CombatantId[];
}): string | null {
  const { state, actorId, sourceProcedureRef, areaFact, selectedTargetIds } =
    input;
  if (areaFact === undefined) return null;
  const areaTargetIds = new Set(areaFact.targetIds);
  if (
    areaTargetIds.size !== areaFact.targetIds.length ||
    areaFact.targetIds.some((id) => !state.combatants.has(id))
  )
    return "Sphere membership requires unique creatures in this battle.";
  const healingChoices = magicActionAreaSaveDamageHealingHealingTargetHole(
    state,
    actorId,
    sourceProcedureRef,
  ).choices;
  if (!areaFact.targetIds.some((targetId) => healingChoices.includes(targetId)))
    return "The Sphere area requires a creature available for the mandatory healing target.";
  return selectedTargetIds.every((targetId) => areaTargetIds.has(targetId))
    ? null
    : "Magic Action damage and healing target must be in the supplied Sphere area.";
}

function magicActionAreaSaveDamageHealingOutcomes(
  state: BattleState,
  savingThrows: MagicActionAreaSaveDamageHealingFillSet["savingThrows"],
):
  | {
      readonly tag: "ok";
      readonly outcomesByTargetId: ReadonlyMap<
        CombatantId,
        BattleSavingThrowOutcome
      >;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const outcomes = savingThrows?.value.outcomes ?? [];
  const outcomesByTargetId = new Map<CombatantId, BattleSavingThrowOutcome>();
  for (const outcome of outcomes) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (outcomesByTargetId.has(outcome.targetId)) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action damage and healing target Saving Throw was filled twice.",
      };
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (state.combatants.get(outcome.targetId) === undefined) {
      /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
      return {
        tag: "invalid",
        message:
          "Magic Action damage and healing Saving Throw target must be a creature in this battle.",
      };
    }
    /* v8 ignore stop -- @preserve */
    outcomesByTargetId.set(outcome.targetId, outcome);
  }
  return { tag: "ok", outcomesByTargetId };
}

/**
 * What is left to ask. The Sphere comes first: the saves are those of the
 * creatures in it, and the creature that regains Hit Points is one of them.
 */
function magicActionAreaSaveDamageHealingMissingHoles(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly unitFeature: MagicActionAreaSaveDamageHealingProfile;
  readonly spellSaveDc: DifficultyClass;
  readonly fills: MagicActionAreaSaveDamageHealingFillSet;
  readonly sphereTargetIds: readonly CombatantId[] | undefined;
}): readonly (
  | BattleUnitFeatureSavingThrowOutcomeHole
  | BattleUnitFeatureSphereFactsHole
  | BattleTargetChoiceHole
  | BattleUnitFeatureRollHole
)[] {
  const { sphereTargetIds } = input;
  if (sphereTargetIds === undefined)
    return [
      magicActionAreaSaveDamageHealingSphereFactsHole(
        input.actorId,
        input.procedureRef,
        input.unitFeature,
      ),
    ];
  const healingTarget = magicActionAreaSaveDamageHealingHealingTargetHole(
    input.state,
    input.actorId,
    input.procedureRef,
  );
  return [
    ...(input.fills.savingThrows === undefined
      ? [
          magicActionAreaSaveDamageHealingSavingThrowHole(
            input.state,
            input.actorId,
            input.procedureRef,
            input.unitFeature,
            input.spellSaveDc,
            sphereTargetIds,
          ),
        ]
      : []),
    ...(input.fills.damageRoll === undefined
      ? [
          magicActionAreaSaveDamageHealingDamageRollHole(
            input.procedureRef,
            input.unitFeature,
          ),
        ]
      : []),
    ...(input.fills.healingTarget === undefined
      ? [
          {
            ...healingTarget,
            choices: healingTarget.choices.filter((targetId) =>
              sphereTargetIds.includes(targetId),
            ),
          },
        ]
      : []),
    ...(input.fills.healingRoll === undefined
      ? [
          magicActionAreaSaveDamageHealingHealingRollHole(
            input.procedureRef,
            input.unitFeature,
          ),
        ]
      : []),
  ];
}

function magicActionAreaSaveDamageHealingAreaFact(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
):
  | Extract<
      BattleTargetSpatialFact,
      { readonly kind: "magicActionAreaSaveDamageHealingTargetsInSphere" }
    >
  | undefined {
  return facts.find(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "magicActionAreaSaveDamageHealingTargetsInSphere" }
    > =>
      fact.kind === "magicActionAreaSaveDamageHealingTargetsInSphere" &&
      fact.actorId === actorId &&
      fact.sourceProcedureRef === sourceProcedureRef &&
      fact.originWithinRangeFeet ===
        unitFeature.damageHealing.area.origin.rangeFeet &&
      fact.radiusFeet === unitFeature.damageHealing.area.shape.radiusFeet,
  );
}

export function resolveExtraActionGrantUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"extraActionGrant">,
): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fills.length > 0) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.state,
      "invalidFill",
      "This Unit feature does not accept battle fills.",
    );
  }
  /* v8 ignore stop -- @preserve */

  if (!resourceHasUsesRemaining(resource) || resource.usedThisTurn) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Unit feature is no longer available for the current actor.",
    );
  }

  const granted = grantUnitActionResource(
    input.state.currentTurnResources,
    input.subject.actorId,
    input.subject.procedureRef,
    unitFeature.restriction,
  );
  if (Result.isFailure(granted)) {
    return invalidResult(
      input.state,
      "staleSubject",
      granted.failure === "unit-granted action resource already granted"
        ? "This Unit feature has already granted an action this turn."
        : "This Unit feature cannot grant an action for the current turn.",
    );
  }

  const nextActor: BattleCreatureState = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? {
              ...spendCharacterResourceUse(candidate),
              usedThisTurn: true,
            }
          : candidate,
      ),
    },
  };
  const nextState = {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.subject.actorId,
      nextActor,
    ),
    currentTurnResources: granted.success,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

export function resolveSelfBonusActionHealingUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
): BattleResolutionResult {
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (!resourceHasUsesRemaining(resource) || Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      selfBonusActionHealingStaleMessage(),
    );
  }

  const hole = selfBonusActionHealingRollHole(
    unitFeature,
    input.subject.procedureRef,
  );
  const healingRoll = selfBonusActionHealingRollFill(
    input.fills.filter((fill) => fill.holeId === hole.holeId),
    unitFeature,
    hole.holeId,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (healingRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.state, "invalidFill", healingRoll.message);
  }
  /* v8 ignore stop -- @preserve */
  if (healingRoll.value === undefined) {
    return missingSelfHealingRoll(input, unitFeature, hole);
  }

  const roll = resolveSelfHealingRoll(
    input,
    actor,
    unitFeature,
    healingRoll.value,
  );
  if (roll.tag === "result") return roll.result;
  const healingAmountFor = (healed: CharacterBattleCreatureState) =>
    selfBonusActionHealingAmount(unitFeature, roll.roll, healed);
  const healedState = {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.subject.actorId,
      applyHpHealing(input.state, actor, healingAmountFor(actor)),
    ),
  };

  const movement = resolveBonusActionHealingMovement({
    state: input.state,
    healedState,
    subject: input.subject,
    actor,
    resourcePoolRef: resource.resourcePoolRef,
    fills: roll.remainingFills,
  });
  if (movement.tag === "result") return movement.result;
  return finishSelfBonusActionHealingUnitFeature(
    input,
    resource,
    movement,
    healingAmountFor,
    spent.success,
    roll.spendsHeroicInspiration,
  );
}

function missingSelfHealingRoll(
  input: UnitFeatureBattleResolutionInput,
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
  hole: BattleUnitFeatureRollHole,
): BattleResolutionResult {
  return input.fills.length === 0
    ? needsHolesResult(input.state, input.subject, [hole])
    : invalidResult(
        input.state,
        "invalidFill",
        unitFeature.abilityHealing === undefined
          ? "Second Wind healing roll fill does not match its hole."
          : "Self-healing roll fill does not match its hole.",
      );
}

function finishSelfBonusActionHealingUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  resource: CharacterBattleResourceState,
  movement: Exclude<
    ReturnType<typeof resolveBonusActionHealingMovement>,
    { readonly tag: "result" }
  >,
  healingAmountFor: (healed: CharacterBattleCreatureState) => number,
  currentTurnResources: BattleState["currentTurnResources"],
  spendsHeroicInspiration: boolean,
): BattleResolutionResult {
  const movedActor = movement.state.combatants.get(input.subject.actorId);
  if (!isCharacterBattleCreatureState(movedActor)) {
    return invalidResult(
      input.state,
      "staleSubject",
      selfBonusActionHealingStaleMessage(),
    );
  }

  const actor = spendsHeroicInspiration
    ? characterAfterHeroicInspirationSpend(movedActor)
    : movedActor;
  const resourcedActor = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === resource.resourcePoolRef &&
        resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const nextActor =
    movement.tag === "moved"
      ? Match.value(movement.order).pipe(
          Match.when("healFirst", () => resourcedActor),
          Match.when("moveFirst", () =>
            applyHpHealing(
              movement.state,
              resourcedActor,
              healingAmountFor(resourcedActor),
            ),
          ),
          Match.exhaustive,
        )
      : applyHpHealing(
          movement.state,
          resourcedActor,
          healingAmountFor(resourcedActor),
        );
  const nextState = {
    ...movement.state,
    combatants: new Map(movement.state.combatants).set(
      input.subject.actorId,
      nextActor,
    ),
    currentTurnResources,
  };
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
    ...(movement.tag === "moved" ? { movements: [movement.movement] } : {}),
  };
}

export function resolveOngoingFeatureUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"ongoingFeature">,
): BattleResolutionResult {
  if (
    !ongoingFeatureIsAvailable(
      input.state,
      actor,
      resource,
      unitFeature,
      input.subject.procedureRef,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Unit feature is no longer available for the current actor.",
    );
  }

  const occurrenceKey = input.subject.procedureRef;
  const activeOngoingFeature = activeOngoingFeatureOccurrencesForCombatant(
    input.state,
    actor,
  ).get(occurrenceKey);
  const { sizeSetting } = unitFeature;
  if (activeOngoingFeature === undefined && sizeSetting !== undefined) {
    const space = ongoingFeatureSizeChangeSpace(
      input,
      combatantSizeWithSizeSetting(input.state, actor, sizeSetting),
    );
    if (Result.isFailure(space)) {
      return invalidResult(input.state, "invalidFill", space.failure);
    }
    if (space.success.kind === "needsTableFact") {
      return needsHolesResult(input.state, input.subject, [space.success.hole]);
    }
    if (!space.success.bigEnough) {
      return invalidResult(
        input.state,
        "unsupportedActOption",
        "The table ruled that the space isn't big enough for this size change, so the feature can't start.",
      );
    }
    return activateOngoingFeatureUnitFeature(
      { ...input, fills: space.success.otherFills },
      actor,
      resource,
      unitFeature,
      undefined,
    );
  }
  return activateOngoingFeatureUnitFeature(
    input,
    actor,
    resource,
    unitFeature,
    activeOngoingFeature,
  );
}

// Entering the feature spends one of its uses; once they are gone, an
// alternate cost (such as Sorcery Points) pays for it instead.
function resourcesAfterOngoingFeatureActivationCost(
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
): readonly CharacterBattleResourceState[] {
  const alternateCost = affordableActivationAlternateCost(actor, resource);
  if (alternateCost !== undefined) {
    return resourcesAfterActivationAlternateCost(
      actor.origin.resources,
      alternateCost,
    );
  }
  return actor.origin.resources.map((candidate) =>
    candidate.resourcePoolRef === resource.resourcePoolRef &&
    resourceHasUsesRemaining(candidate)
      ? spendCharacterResourceUse(candidate)
      : candidate,
  );
}

function activateOngoingFeatureUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"ongoingFeature">,
  activeOngoingFeature: ActiveOngoingFeatureOccurrence | undefined,
): BattleResolutionResult {
  const occurrenceKey = input.subject.procedureRef;
  const currentTurnResources =
    unitFeature.activationTrigger === "bonusAction"
      ? Result.getOrThrow(
          spendActivationResource(input.state.currentTurnResources, {
            kind: "bonusAction",
          }),
        )
      : input.state.currentTurnResources;
  const nextActiveOngoingFeatureOccurrences = new Map(
    actor.activeOngoingFeatureOccurrences,
  );
  nextActiveOngoingFeatureOccurrences.set(
    occurrenceKey,
    activeOngoingFeature === undefined
      ? activeOngoingFeatureOccurrenceFromExecution(
          input.state,
          input.subject.actorId,
          unitFeature,
        )
      : extendOngoingFeatureToEndOfNextTurn(
          input.state,
          input.subject.actorId,
          activeOngoingFeature,
        ),
  );
  const nextActorWithFeature: BattleCreatureState = {
    ...actor,
    activeOngoingFeatureOccurrences: nextActiveOngoingFeatureOccurrences,
    origin: {
      ...actor.origin,
      resources:
        activeOngoingFeature === undefined && unitFeature.spendsUse
          ? resourcesAfterOngoingFeatureActivationCost(actor, resource)
          : actor.origin.resources,
    },
  };
  const nextActor = nextActorWithFeature;
  const nextStateBeforeConcentration = {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.subject.actorId,
      nextActor,
    ),
    currentTurnResources,
  };
  const nextStateAfterConditionEnd =
    activeOngoingFeature === undefined
      ? battleAfterEndingConditionContributions(
          nextStateBeforeConcentration,
          input.subject.actorId,
          conditionsEndedOnOngoingFeatureEntry(actor, occurrenceKey),
        )
      : nextStateBeforeConcentration;
  const nextState =
    unitFeature.concentrationEffect === "breakAndPrevent"
      ? breakBattleConcentration(
          nextStateAfterConditionEnd,
          input.subject.actorId,
        )
      : nextStateAfterConditionEnd;
  return resolveOngoingFeatureActivationMovement({
    input,
    activatedState: nextState,
    actor,
    resourcePoolRef: resource.resourcePoolRef,
    entering:
      activeOngoingFeature === undefined &&
      unitFeature.activationTrigger === "bonusAction",
  });
}

export function selfBonusActionHealingRollFill(
  fills: readonly BattleFill[],
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
  expectedHoleId: BattleFill["holeId"],
): UnitFeatureRolledDiceFill {
  let healingRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  for (const fill of fills) {
    if (fill.kind === "rolledDice" && fill.holeId === expectedHoleId) {
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (healingRoll !== undefined) {
        /* v8 ignore next -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
        return {
          tag: "invalid",
          message: "Self-healing roll was filled twice.",
        };
      }
      /* v8 ignore stop -- @preserve */
      healingRoll = fill;
      continue;
    }

    /* v8 ignore start -- @preserve -- Malformed Unit-feature fill set: this validation result rejects duplicate, mismatched, out-of-range, or mechanically contradictory feature fills. */
    return {
      tag: "invalid",
      message: `Fill ${fill.kind} does not match the self-healing replay holes.`,
    };
    /* v8 ignore stop -- @preserve */
  }

  if (healingRoll === undefined) {
    return { tag: "ok", value: undefined };
  }

  const validation = validateRolledDiceFillForDiceExpr(healingRoll, {
    dice: unitFeature.dice,
    dieSize: unitFeature.dieSize,
  });
  return validation == null
    ? { tag: "ok", value: healingRoll }
    : { tag: "invalid", message: validation };
}

export function selfBonusActionHealingStaleMessage(): string {
  return "Self-healing is no longer available for the current actor.";
}

export function selfBonusActionHealingAmount(
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
  healingRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  actor: CharacterBattleCreatureState,
): number {
  const diceTotal = healingDiceTotal(actor, healingRoll, unitFeature);
  if (unitFeature.abilityHealing !== undefined) {
    const { ability, minimum } = unitFeature.abilityHealing;
    return Math.max(
      minimum,
      diceTotal + scoreModifier(characterAbilityScores(actor.origin)[ability]),
    );
  }
  return (
    diceTotal +
    unitFeature.flatBase +
    Math.max(0, unitFeature.classLevel - unitFeature.startingAtLevel) *
      unitFeature.flatPerLevel
  );
}
