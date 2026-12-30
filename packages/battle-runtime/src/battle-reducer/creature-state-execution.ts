// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.legendary-action-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.paladin-divine-sense
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE
// Authored-free creature-state queries and transitions used by battle execution.
// Creature initialization, support-profile admission, and presentation joins stay
// in creature-state.ts so execution roots do not inherit those owners.

import {
  hasCondition,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import { awayFromBattlefieldPlace } from "./away-from-battlefield.ts";
import { type Condition } from "@dnd/shared/types";
import { combatantConditions } from "./combatant-conditions.ts";
import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import { optionalProperty } from "../optional-property.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { Match } from "effect";
import { CONDITIONS as ALL_CONDITIONS } from "@dnd/shared/types";
import { characterProcedureBindingSnapshots } from "../character-execution-queries.ts";
import {
  characterBattleResourceIsPointPool,
  characterBattleResourceUsage,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  battleAttackExecutionScopeRefForProcedureRef,
  type BattleAreaId,
  type BattleObjectId,
  type CombatantId,
} from "../identity.ts";
import { statBlockExecutionSnapshot } from "../stat-block-execution-state.ts";
import {
  type BattleActiveEffect,
  type BattleActiveEffectOccurrenceLocation,
  type BattleCharacterResourceSnapshot,
  type BattleCreatureOriginSnapshot,
  type BattleCreatureSnapshot,
  type BattleCreatureState,
  type BattleCreatureZeroHpLifecycleSnapshot,
  type BattleState,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";

export {
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleCreatureStateWithoutKnockOut,
  knockedOutConditionState,
  knockedOutOneHp,
  nonKnockOutLifecycleFields,
} from "./creature-hit-point-state.ts";

import { collectedArmorClass } from "./armor-class-collector.ts";
import { effectiveHitPointMaximum } from "./hit-point-maximum.ts";
import {
  activeDruidWildShapeEffect,
  combatantEffectiveSize,
  removeEndedDruidWildShapeEffects,
} from "./druid-wild-shape.ts";
import { loadoutWeaponIsHeld } from "./character-effective-loadout.ts";
import { battleMovementBudgetForActor } from "./movement-speed.ts";
import { spellExecutionFacts } from "./spell-execution-facts.ts";
import { wildShapeCanUseWornLoadoutObject } from "./wild-shape-equipment.ts";
import {
  combatantInvisibleBenefitDenied,
  currentActorId,
  grappledBy,
} from "./creature-state-leaves.ts";

export {
  combatantCanTakeActions,
  combatantCanTakeOpportunityAttackReaction,
  combatantCanTakeReactions,
} from "./creature-state-leaves.ts";

import {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
} from "./creature-state-queries.ts";
export {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";

export function normalizeEarlyEndedOngoingFeatures(
  state: BattleState,
): BattleState {
  const combatants = new Map<CombatantId, BattleCreatureState>();
  let changed = false;
  for (const [id, combatant] of state.combatants) {
    const activeOngoingFeatureOccurrences =
      activeOngoingFeatureOccurrencesForCombatant(state, combatant);
    const activeEffects = activeEffectsWithoutSourceDisabledEffects(
      state,
      activeEffectsWithoutDetachedBoundHeldWeaponEffects(state, combatant),
    );
    if (
      activeOngoingFeatureOccurrences.size !==
        combatant.activeOngoingFeatureOccurrences.size ||
      activeEffects.length !== combatant.activeEffects.length
    ) {
      changed = true;
      combatants.set(id, {
        ...combatant,
        activeEffects,
        activeOngoingFeatureOccurrences,
      });
    } else {
      combatants.set(id, combatant);
    }
  }
  return changed ? { ...state, combatants } : state;
}

/**
 * Drops the effects that end when their source has the Incapacitated condition
 * or dies (Turn Undead, Divine Sense), once the source has it or is dead.
 */
function activeEffectsWithoutSourceDisabledEffects(
  state: BattleState,
  activeEffects: BattleCreatureState["activeEffects"],
): BattleCreatureState["activeEffects"] {
  return activeEffects.filter(
    (effect) =>
      !(
        effect.kind === "paladinDivineSense" ||
        isConditionActiveEffectEndingBy(
          effect,
          "anyDamageOrSourceIncapacitatedOrDead",
        )
      ) || !effectSourceDisabled(state, effect.sourceCombatantId),
  );
}

function effectSourceDisabled(
  state: BattleState,
  sourceId: CombatantId,
): boolean {
  const source = state.combatants.get(sourceId);
  return (
    source !== undefined &&
    (zeroHpLifecycleIsTerminal(source) ||
      hasCondition(combatantConditions(state, source), "incapacitated"))
  );
}

function activeEffectsWithoutDetachedBoundHeldWeaponEffects(
  state: BattleState,
  combatant: BattleCreatureState,
): BattleCreatureState["activeEffects"] {
  if (!isCharacterBattleCreatureState(combatant)) {
    return removeEndedDruidWildShapeEffects(state, combatant);
  }
  return removeEndedDruidWildShapeEffects(state, combatant).filter((effect) => {
    const boundWeaponItemId = activeEffectBoundHeldWeaponItemId(effect);
    return (
      boundWeaponItemId === null ||
      combatantCanStillHoldBoundWeaponItem(state, combatant, boundWeaponItemId)
    );
  });
}

function combatantCanStillHoldBoundWeaponItem(
  state: BattleState,
  combatant: CharacterBattleCreatureState,
  itemId: BattleObjectId,
): boolean {
  if (!loadoutWeaponIsHeld(state, combatant.combatantId, itemId)) {
    return false;
  }
  const activeWildShape = activeDruidWildShapeEffect(state, combatant);
  const main = combatant.origin.selectedLoadout.weapon;
  const offHand = combatant.origin.selectedLoadout.offHandWeapon;
  if (activeWildShape === null) {
    return main?.itemId === itemId || offHand?.itemId === itemId;
  }
  return (
    (main?.itemId === itemId &&
      wildShapeCanUseWornLoadoutObject({
        loadout: combatant.origin.selectedLoadout,
        formLimbs: activeWildShape.formLimbs,
        equipmentDisposition: activeWildShape.equipmentDisposition,
        objectKind: "mainWeapon",
        objectId: main.itemId,
      })) ||
    (offHand?.itemId === itemId &&
      wildShapeCanUseWornLoadoutObject({
        loadout: combatant.origin.selectedLoadout,
        formLimbs: activeWildShape.formLimbs,
        equipmentDisposition: activeWildShape.equipmentDisposition,
        objectKind: "offHandWeapon",
        objectId: offHand.itemId,
      }))
  );
}

export type BattleActiveEffectOccurrenceSpatialClass =
  | "nonSpatial"
  | "area"
  | "line"
  | "object"
  | "anchored";

export type BattleActiveEffectOccurrenceSpatialProjection =
  | {
      readonly spatialClass: "nonSpatial";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        { readonly kind: "nonSpatial" }
      >;
    }
  | {
      readonly spatialClass: "area";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        { readonly kind: "area" }
      >;
    }
  | {
      readonly spatialClass: "line";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        { readonly kind: "line" }
      >;
    }
  | {
      readonly spatialClass: "object";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        { readonly kind: "object" }
      >;
    }
  | {
      readonly spatialClass: "anchored";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        { readonly kind: "area" | "object" }
      >;
    };

function spatialProjectionHandler<
  SpatialClass extends BattleActiveEffectOccurrenceSpatialClass,
  Effect,
>(
  spatialClass: SpatialClass,
  project: (
    effect: Effect,
  ) => Extract<
    BattleActiveEffectOccurrenceSpatialProjection,
    { readonly spatialClass: SpatialClass }
  >,
): ((
  effect: Effect,
) => Extract<
  BattleActiveEffectOccurrenceSpatialProjection,
  { readonly spatialClass: SpatialClass }
>) & { readonly spatialClass: SpatialClass } {
  return Object.assign(project, { spatialClass });
}

const nonSpatialActiveEffectOccurrence = spatialProjectionHandler(
  "nonSpatial",
  () => ({
    spatialClass: "nonSpatial" as const,
    location: { kind: "nonSpatial" as const },
  }),
);

const areaActiveEffectOccurrence = spatialProjectionHandler(
  "area",
  (effect: { readonly areaId: BattleAreaId }) => ({
    spatialClass: "area" as const,
    location: { kind: "area" as const, areaId: effect.areaId },
  }),
);

const activeEffectOccurrenceSpatialProjectionHandlers = {
  magicSuppressionEmanation: areaActiveEffectOccurrence,
  persistentAreaSaveDamage: areaActiveEffectOccurrence,
  persistentAreaTrait: areaActiveEffectOccurrence,
  persistentAreaSaveCondition: areaActiveEffectOccurrence,
  persistentAreaSaveConditionEscape: areaActiveEffectOccurrence,
  persistentAreaSaveComposite: areaActiveEffectOccurrence,
  areaMovementDistanceDamage: areaActiveEffectOccurrence,
  magicalDarknessPointOrigin: areaActiveEffectOccurrence,
  creatureTypeWardedArea: areaActiveEffectOccurrence,
  soundlessArea: areaActiveEffectOccurrence,
  illusoryImage: areaActiveEffectOccurrence,
  directionalPersistentArea: spatialProjectionHandler("line", (line) => ({
    spatialClass: "line" as const,
    location: {
      kind: "line" as const,
      areaId: line.areaId,
      directionId: line.directionId,
    },
  })),
  spellObjectContactDamage: spatialProjectionHandler(
    "object",
    ({ objectId }) => ({
      spatialClass: "object" as const,
      location: { kind: "object" as const, objectId },
    }),
  ),
  glyphDurableOccurrence: spatialProjectionHandler(
    "anchored",
    ({ anchor }) => ({
      spatialClass: "anchored" as const,
      location: Match.value(anchor).pipe(
        Match.discriminatorsExhaustive("kind")({
          surface: ({ areaId }) => ({ kind: "area" as const, areaId }),
          closeableObject: ({ objectId }) => ({
            kind: "object" as const,
            objectId,
          }),
        }),
      ),
    }),
  ),
  abilityCheckRollMode: nonSpatialActiveEffectOccurrence,
  abilityD20TestRollModeEndTurnSave: nonSpatialActiveEffectOccurrence,
  attackAndAbilityCheckRollModeEndTurnSave: nonSpatialActiveEffectOccurrence,
  bardicInspirationDie: nonSpatialActiveEffectOccurrence,
  perceptionGatedAttackRollDefense: nonSpatialActiveEffectOccurrence,
  compelledNextTurnBehavior: nonSpatialActiveEffectOccurrence,
  condition: nonSpatialActiveEffectOccurrence,
  conditionImmunity: nonSpatialActiveEffectOccurrence,
  conditionSavingThrowRollMode: nonSpatialActiveEffectOccurrence,
  creatureTypeProtection: nonSpatialActiveEffectOccurrence,
  abilityScoreFloor: nonSpatialActiveEffectOccurrence,
  climbingCheckAdvantage: nonSpatialActiveEffectOccurrence,
  d20RollModifier: nonSpatialActiveEffectOccurrence,
  damageResistance: nonSpatialActiveEffectOccurrence,
  movableLightManifestation: nonSpatialActiveEffectOccurrence,
  grantedAreaSaveDamageAction: nonSpatialActiveEffectOccurrence,
  druidWildShapeForm: nonSpatialActiveEffectOccurrence,
  saveGatedTargetProjection: nonSpatialActiveEffectOccurrence,
  fallingCreatureMitigationReaction: nonSpatialActiveEffectOccurrence,
  spawnedCompanionSharedSenses: nonSpatialActiveEffectOccurrence,
  heldLight: nonSpatialActiveEffectOccurrence,
  hitPointMaximumIncrease: nonSpatialActiveEffectOccurrence,
  speedModifier: nonSpatialActiveEffectOccurrence,
  hitPointRegainPrevented: nonSpatialActiveEffectOccurrence,
  hitPointRegainMaximized: nonSpatialActiveEffectOccurrence,
  deathSavingThrowAdvantage: nonSpatialActiveEffectOccurrence,
  invisibleBenefitDenied: nonSpatialActiveEffectOccurrence,
  fixedCostMovementReplacement: nonSpatialActiveEffectOccurrence,
  duplicateHitInterception: nonSpatialActiveEffectOccurrence,
  spellDamageZeroHitPointProtection: nonSpatialActiveEffectOccurrence,
  unhinderedMovement: nonSpatialActiveEffectOccurrence,
  mistCloudForm: nonSpatialActiveEffectOccurrence,
  spellBroughtCreature: nonSpatialActiveEffectOccurrence,
  nextAttackRollAgainstSelf: nonSpatialActiveEffectOccurrence,
  nextAttackRollBySelf: nonSpatialActiveEffectOccurrence,
  vexNextAttackRoll: nonSpatialActiveEffectOccurrence,
  opportunityAttackDenied: nonSpatialActiveEffectOccurrence,
  reactionsDenied: nonSpatialActiveEffectOccurrence,
  paladinSacredWeapon: nonSpatialActiveEffectOccurrence,
  paladinDivineSense: nonSpatialActiveEffectOccurrence,
  possession: nonSpatialActiveEffectOccurrence,
  targetingSaveInterdiction: nonSpatialActiveEffectOccurrence,
  savingThrowRollMode: nonSpatialActiveEffectOccurrence,
  seeInvisibleAndEthereal: nonSpatialActiveEffectOccurrence,
  selfAttackRollAndAbilityCheckRollMode: nonSpatialActiveEffectOccurrence,
  selfTransformation: nonSpatialActiveEffectOccurrence,
  afterHitDamageAndIllumination: nonSpatialActiveEffectOccurrence,
  saveGatedTurnConstraintBundle: nonSpatialActiveEffectOccurrence,
  rolledTurnBehavior: nonSpatialActiveEffectOccurrence,
  sourceDamageRollPenalty: nonSpatialActiveEffectOccurrence,
  specialSpeedGrant: nonSpatialActiveEffectOccurrence,
  spellArmorClassBonus: nonSpatialActiveEffectOccurrence,
  spellArmorClassFloor: nonSpatialActiveEffectOccurrence,
  spellBaseArmorClass: nonSpatialActiveEffectOccurrence,
  spellConcentrationDuration: nonSpatialActiveEffectOccurrence,
  spellCreatedHeldObject: nonSpatialActiveEffectOccurrence,
  spellCreatureSizeChange: nonSpatialActiveEffectOccurrence,
  spellDamageReduction: nonSpatialActiveEffectOccurrence,
  spellBonusActionStandardAction: nonSpatialActiveEffectOccurrence,
  spellEndTargetState: nonSpatialActiveEffectOccurrence,
  spellGrantedActionResource: nonSpatialActiveEffectOccurrence,
  controlledVerticalSuspension: nonSpatialActiveEffectOccurrence,
  enclosingBarrier: nonSpatialActiveEffectOccurrence,
  weaponAttackDamageEnhancement: nonSpatialActiveEffectOccurrence,
  spellMarkedDamageRider: nonSpatialActiveEffectOccurrence,
  spellShapeShiftedForm: nonSpatialActiveEffectOccurrence,
  spellEmanationAura: nonSpatialActiveEffectOccurrence,
  spellTurnEndDamage: nonSpatialActiveEffectOccurrence,
  meleeHitRetaliatoryDamage: nonSpatialActiveEffectOccurrence,
  turnEndEtherealPhase: nonSpatialActiveEffectOccurrence,
  spellTurnStartDamageAndSave: nonSpatialActiveEffectOccurrence,
  wound: nonSpatialActiveEffectOccurrence,
  burning: nonSpatialActiveEffectOccurrence,
  attachedMonster: nonSpatialActiveEffectOccurrence,
  smotheringGrapple: nonSpatialActiveEffectOccurrence,
  spellCurse: nonSpatialActiveEffectOccurrence,
  phantasm: nonSpatialActiveEffectOccurrence,
  spellWeaponAttackOverride: nonSpatialActiveEffectOccurrence,
  spellWeaponDamageRider: nonSpatialActiveEffectOccurrence,
  spellSiphoningAttack: nonSpatialActiveEffectOccurrence,
  spatialMeleeSpellAttackProxy: nonSpatialActiveEffectOccurrence,
  temporaryAbilityCheckRollMode: nonSpatialActiveEffectOccurrence,
  turnStartTemporaryHitPoints: nonSpatialActiveEffectOccurrence,
  linkedDefenseResistanceDamageShare: nonSpatialActiveEffectOccurrence,
} satisfies {
  readonly [Kind in BattleActiveEffect["kind"]]: ((
    effect: Extract<BattleActiveEffect, { readonly kind: Kind }>,
  ) => BattleActiveEffectOccurrenceSpatialProjection) & {
    readonly spatialClass: BattleActiveEffectOccurrenceSpatialClass;
  };
};

/** Structural class used when validating an encoded snapshot without effect payloads. */
export function battleActiveEffectOccurrenceSpatialClass(
  kind: BattleActiveEffect["kind"],
): BattleActiveEffectOccurrenceSpatialClass {
  return activeEffectOccurrenceSpatialProjectionHandlers[kind].spatialClass;
}

export function battleActiveEffectOccurrenceSpatialProjection(
  effect: BattleActiveEffect,
): BattleActiveEffectOccurrenceSpatialProjection {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")(
      activeEffectOccurrenceSpatialProjectionHandlers,
    ),
  );
}

function activeEffectBoundHeldWeaponItemId(
  effect: BattleActiveEffect,
): BattleObjectId | null {
  return effect.kind === "spellWeaponAttackOverride" ||
    effect.kind === "paladinSacredWeapon"
    ? effect.weaponItemId
    : null;
}

function summoningSnapshot({
  summoning,
}: BattleCreatureState): Pick<
  BattleCreatureSnapshot,
  "summonerId" | "orders" | "fadesUntilRound"
> {
  return summoning === undefined
    ? {}
    : {
        summonerId: summoning.summonerId,
        ...optionalProperty("orders", summoning.command?.orders),
        ...optionalProperty("fadesUntilRound", summoning.fading?.goneInRound),
      };
}

export function combatantSnapshot(
  state: BattleState,
  combatant: BattleCreatureState,
): BattleCreatureSnapshot {
  const sourceGrapple = grappledBy(state, combatant.combatantId) ?? null;
  const awayPlace = awayFromBattlefieldPlace(combatant);
  const common: Omit<BattleCreatureSnapshot, "origin"> = {
    combatantId: combatant.combatantId,
    ...summoningSnapshot(combatant),
    ...optionalProperty("bodyReanimated", combatant.bodyReanimated),
    ...optionalProperty("mountId", combatant.riding?.mountId),
    ...(combatant.trueForm === undefined
      ? {}
      : { trueFormOrigin: combatantOriginSnapshot(combatant.trueForm) }),
    initiative: combatant.initiative,
    hp: combatant.hp,
    maxHp: effectiveHitPointMaximum(combatant),
    tempHp: combatant.tempHp,
    nextEffectOrdinal: combatant.nextEffectOrdinal,
    activeEffectOccurrences: combatant.activeEffects.map((effect) => {
      const spatial = battleActiveEffectOccurrenceSpatialProjection(effect);
      return {
        kind: "activeEffect" as const,
        effectRef: effect.effectRef,
        activeEffectKind: effect.kind,
        location: spatial.location,
      };
    }),
    armorClass: collectedArmorClass(state, combatant),
    size: combatantEffectiveSize(state, combatant),
    exhaustionLevel: combatant.exhaustionLevel,
    zeroHpLifecycle: combatantZeroHpLifecycleSnapshot(combatant),
    conditions: activeConditions(
      combatantConditions(state, combatant),
      sourceGrapple !== null,
      combatant.hidden !== null && !combatantInvisibleBenefitDenied(combatant),
    ),
    ...(awayPlace === null ? {} : { awayFromBattlefield: awayPlace }),
    concentrating: combatant.concentration !== null,
    dodging: combatant.dodging,
    reactionAvailable: combatant.reactionAvailable,
    movement: battleMovementBudgetForActor(state, combatant.combatantId),
    ammunitionStocks: combatant.ammunitionStocks,
  };
  const origin = combatantOriginSnapshot(combatant);
  return Match.value(origin).pipe(
    Match.when({ kind: "character" }, (characterOrigin) => ({
      ...common,
      origin: characterOrigin,
    })),
    Match.when({ kind: "statBlock" }, (statBlockOrigin) => ({
      ...common,
      origin: statBlockOrigin,
    })),
    Match.exhaustive,
  );
}

type BattleCreatureOriginProjection =
  | Extract<BattleCreatureOriginSnapshot, { readonly kind: "character" }>
  | Extract<BattleCreatureOriginSnapshot, { readonly kind: "statBlock" }>;

export function combatantOriginSnapshot(source: {
  readonly origin: BattleCreatureState["origin"];
}): BattleCreatureOriginProjection {
  return Match.value(source.origin).pipe(
    Match.when({ kind: "character" }, (origin) => ({
      kind: "character" as const,
      characterId: origin.characterId,
      ...(origin.attunement === undefined
        ? {}
        : { attunement: { kind: origin.attunement.kind } }),
      execution: {
        scopeRef: origin.execution.scopeRef,
        procedureBindings: characterProcedureBindingSnapshots(
          origin.execution,
          spellExecutionFacts,
        ),
      },
      attackExecution: {
        scopeRef: battleAttackExecutionScopeRefForProcedureRef(
          origin.unarmedStrike.procedureRef,
        ),
        attackProcedureRef: origin.attack?.procedureRef ?? null,
        unarmedStrikeProcedureRef: origin.unarmedStrike.procedureRef,
        offHandAttackProcedureRef: origin.offHandAttack?.procedureRef ?? null,
        otherOwnedWeaponAttackProcedureRefs: origin.otherOwnedWeaponAttacks.map(
          ({ procedureRef }) => procedureRef,
        ),
      },
      resources: origin.resources.map(characterResourceSnapshot),
      heroicInspiration: origin.heroicInspiration,
      druidWildShapeAvailableForms: (
        origin.druidWildShapeAvailableForms ?? []
      ).map((admission) => ({
        statBlockId: admission.statBlock.id,
        execution: statBlockExecutionSnapshot(admission.execution),
      })),
      spellcasting:
        origin.spellcasting === undefined
          ? null
          : { spellSlots: origin.spellcasting.spellSlots },
    })),
    Match.when({ kind: "statBlock" }, (origin) => ({
      kind: "statBlock" as const,
      statBlockId: origin.statBlockId,
      execution: statBlockExecutionSnapshot(origin.execution),
    })),
    Match.exhaustive,
  );
}

export function characterResourceSnapshot(
  resource: CharacterBattleResourceState,
): BattleCharacterResourceSnapshot {
  if (characterBattleResourceIsPointPool(resource)) {
    return {
      resourcePoolRef: resource.resourcePoolRef,
      usage: "pointPool",
      pointsRemaining: resource.pointsRemaining,
    };
  }
  const common = {
    resourcePoolRef: resource.resourcePoolRef,
    usedThisTurn: resource.usedThisTurn,
  };
  const usage = characterBattleResourceUsage(resource);
  const usesRemaining =
    "usesRemaining" in resource ? resource.usesRemaining : undefined;
  if (usage === "unlimited" || usesRemaining === undefined) {
    return { ...common, usage: "unlimited" };
  }
  return { ...common, usage: "limited", usesRemaining };
}

export function combatantZeroHpLifecycleSnapshot(
  combatant: BattleCreatureState,
): BattleCreatureZeroHpLifecycleSnapshot {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, (lifecycle) => ({
      policy: lifecycle.policy,
      dead: combatant.hp === 0,
    })),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) => ({
      policy: lifecycle.policy,
      deathSaves: lifecycle.deathSaves,
    })),
    Match.exhaustive,
  );
}

export function activeConditions(
  state: ConditionState,
  includeGrappled = false,
  includeHiddenInvisible = false,
): readonly Condition[] {
  return ALL_CONDITIONS.filter(
    (condition) =>
      hasCondition(state, condition) ||
      (condition === "grappled" && includeGrappled) ||
      (condition === "invisible" && includeHiddenInvisible),
  );
}

export function battleSubjectActorId(subject: BattleSubject): CombatantId {
  return subject.actorId;
}

export function isLegendaryAttackSubject(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  if (
    subject.tag !== "action" ||
    subject.action !== "attack" ||
    subject.procedureRef === undefined
  ) {
    return false;
  }
  const actor = state.combatants.get(subject.actorId);
  if (actor?.origin.kind !== "statBlock") return false;
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === subject.procedureRef,
  );
  return (
    binding?.procedure.kind === "attack" &&
    binding.procedure.section === "legendaryActions"
  );
}

export function statBlockLegendaryActionWindowIsOpen(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return (
    state.legendaryActionWindow !== null &&
    !state.legendaryActionWindow.consumed &&
    actorId !== state.legendaryActionWindow.afterTurnActorId &&
    actorId !== currentActorId(state)
  );
}

export function closeLegendaryActionWindow(state: BattleState): BattleState {
  return state.legendaryActionWindow === null
    ? state
    : { ...state, legendaryActionWindow: null };
}

export function consumeLegendaryActionWindow(state: BattleState): BattleState {
  return state.legendaryActionWindow === null
    ? state
    : {
        ...state,
        legendaryActionWindow: {
          ...state.legendaryActionWindow,
          consumed: true,
        },
      };
}
