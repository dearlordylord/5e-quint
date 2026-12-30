// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
import type {
  BattleExecutableSpellInvocation,
  BattleActiveEffect,
  BattleCreatureState,
  BattleSavingThrowBonusProjection,
  BattleState,
  BattleTargetSpatialFact,
  BattleLinkedEffectDistanceRequest,
  BattleLinkedEffectFactRequests,
  BattleLinkedEffectSeparationFactsHole,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import { allocateBattleEffectExecutionRefForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import {
  LINKED_DEFENSE_DAMAGE_SHARE_CONNECTION_RANGE_FEET,
  LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_ID,
  LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_INSTANCE,
  LINKED_DEFENSE_DAMAGE_SHARE_SAVING_THROW_BONUS,
} from "./domain-constants.ts";

export type LinkedDefenseResistanceDamageShareEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "linkedDefenseResistanceDamageShare" }
>;

export function isLinkedDefenseResistanceDamageShareEffect(
  effect: BattleActiveEffect,
): effect is LinkedDefenseResistanceDamageShareEffect {
  return effect.kind === "linkedDefenseResistanceDamageShare";
}

export function combatantHasLinkedDefenseResistanceDamageShareResistance(
  combatant: BattleCreatureState,
): boolean {
  return combatant.activeEffects.some(
    isLinkedDefenseResistanceDamageShareEffect,
  );
}

export function linkedDefenseResistanceDamageShareSavingThrowFlatBonusProjectionsForTarget(
  target: BattleCreatureState,
): readonly Extract<
  BattleSavingThrowBonusProjection,
  { readonly kind: "effect" }
>[] {
  const effect = target.activeEffects.find(
    isLinkedDefenseResistanceDamageShareEffect,
  );
  return effect === undefined
    ? []
    : [
        {
          kind: "effect",
          targetId: target.combatantId,
          sourceCombatantId: effect.sourceCombatantId,
          sourceProcedureRef: effect.sourceProcedureRef,
          bonus: LINKED_DEFENSE_DAMAGE_SHARE_SAVING_THROW_BONUS,
        },
      ];
}

type LinkedDefenseInvocation = BattleExecutableSpellInvocation<
  Extract<
    SupportedSpellInvocation,
    { readonly procedure: "linkedDefenseResistanceDamageShare" }
  >
>;

/** What the table has to confirm of the creature that the caster bonds with. */
export function linkedDefenseCastFactRequests(
  casterId: CombatantId,
  invocation: LinkedDefenseInvocation,
): BattleLinkedEffectFactRequests {
  const { sourceProcedureRef } = invocation;
  return [
    { kind: "linkedEffectPairedWornComponents", casterId, sourceProcedureRef },
    {
      kind: "linkedEffectCreaturesDistance",
      casterId,
      sourceProcedureRef,
      maxDistanceFeet: invocation.connectionRangeFeet,
    },
  ];
}

export function linkedDefenseResistanceDamageShareCastFactsAreSatisfied(input: {
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly invocation: LinkedDefenseInvocation;
  readonly facts: readonly BattleTargetSpatialFact[];
}): boolean {
  const [worn, { maxDistanceFeet, ...apart }] = linkedDefenseCastFactRequests(
    input.casterId,
    input.invocation,
  );
  return (
    input.facts.some(
      (fact) =>
        factAnswersRequest(fact, worn) && fact.targetId === input.targetId,
    ) &&
    input.facts.some(
      (fact) =>
        factAnswersRequest(fact, apart) &&
        fact.targetId === input.targetId &&
        Number(fact.distanceFeet) <= Number(maxDistanceFeet),
    )
  );
}

export function applyLinkedDefenseResistanceDamageShareSpellEffect(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      SupportedSpellInvocation,
      { readonly procedure: "linkedDefenseResistanceDamageShare" }
    >
  >,
): BattleState {
  const withoutPriorBonds =
    battleStateWithoutLinkedDefenseResistanceDamageShareConnectedToCombatants(
      state,
      [casterId, targetId],
    );
  const target = withoutPriorBonds.combatants.get(targetId);
  if (target === undefined) {
    return withoutPriorBonds;
  }
  const allocation = allocateBattleEffectExecutionRefForCreature({
    owner: target,
  });
  const allocatedTarget = allocation.owner;
  return {
    ...withoutPriorBonds,
    combatants: new Map(withoutPriorBonds.combatants).set(targetId, {
      ...allocatedTarget,
      activeEffects: [
        ...allocatedTarget.activeEffects,
        {
          ...invocation.activeEffect,
          sourceProcedureRef: invocation.sourceProcedureRef,
          sourceCombatantId: casterId,
          effectRef: allocation.effectRef,
        },
      ],
    }),
  };
}

export function battleStateWithoutLinkedDefenseResistanceDamageShareConnectedToCombatants(
  state: BattleState,
  combatantIds: readonly CombatantId[],
): BattleState {
  const connectedIds = new Set(combatantIds);
  return battleStateWithoutLinkedDefenseResistanceDamageShareEffects(
    state,
    (hostId, effect) =>
      linkedDefenseResistanceDamageShareEffectIsConnectedToAny(
        effect,
        hostId,
        connectedIds,
      ),
  );
}

export function battleStateAfterLinkedDefenseResistanceDamageShareCasterZeroHitPoints(
  state: BattleState,
): BattleState {
  return battleStateWithoutLinkedDefenseResistanceDamageShareEffects(
    state,
    (_hostId, effect) => {
      const caster = state.combatants.get(effect.sourceCombatantId);
      return caster !== undefined && Number(caster.hp) === 0;
    },
  );
}

/**
 * What the table has to say of each bond on or from this creature once it has
 * been moved: how far apart the two are now.
 */
export function linkedDefenseDistanceRequests(
  state: BattleState,
  movedId: CombatantId,
): readonly BattleLinkedEffectDistanceRequest[] {
  return [...state.combatants].flatMap(([hostId, { activeEffects }]) =>
    activeEffects
      .filter(isLinkedDefenseResistanceDamageShareEffect)
      .filter(
        ({ sourceCombatantId }) =>
          hostId === movedId || sourceCombatantId === movedId,
      )
      .map(({ sourceCombatantId, sourceProcedureRef }) => ({
        kind: "linkedEffectCreaturesDistance",
        casterId: sourceCombatantId,
        targetId: hostId,
        sourceProcedureRef,
        maxDistanceFeet: LINKED_DEFENSE_DAMAGE_SHARE_CONNECTION_RANGE_FEET,
      })),
  );
}

export function linkedDefenseResistanceDamageShareSeparationFactsHole(input: {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: LinkedDefenseResistanceDamageShareEffect["sourceProcedureRef"];
  readonly targetId: CombatantId;
}): BattleLinkedEffectSeparationFactsHole {
  return {
    kind: "targetSpatialFacts",
    holeId: LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_ID,
    holeInstanceKey: LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_INSTANCE,
    label: "Linked-effect separation facts",
    linkedEffectSeparation: {
      kind: "linkedEffectCreaturesDistance",
      casterId: input.sourceCombatantId,
      targetId: input.targetId,
      sourceProcedureRef: input.sourceProcedureRef,
      maxDistanceFeet: LINKED_DEFENSE_DAMAGE_SHARE_CONNECTION_RANGE_FEET,
    },
    requiresTableSpatialFact: true,
  };
}

export function linkedDefenseResistanceDamageShareSeparationFactsAreSatisfied(input: {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: LinkedDefenseResistanceDamageShareEffect["sourceProcedureRef"];
  readonly targetId: CombatantId;
  readonly facts: readonly BattleTargetSpatialFact[];
}): boolean {
  const { maxDistanceFeet, ...apart } =
    linkedDefenseResistanceDamageShareSeparationFactsHole(
      input,
    ).linkedEffectSeparation;
  return input.facts.some(
    (fact) =>
      factAnswersRequest(fact, apart) &&
      Number(fact.distanceFeet) > Number(maxDistanceFeet),
  );
}

export function battleStateAfterLinkedDefenseResistanceDamageShareSeparation(input: {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: LinkedDefenseResistanceDamageShareEffect["sourceProcedureRef"];
  readonly targetId: CombatantId;
}): BattleState {
  return battleStateWithoutLinkedDefenseResistanceDamageShareEffects(
    input.state,
    (hostId, effect) =>
      hostId === input.targetId &&
      effect.sourceCombatantId === input.sourceCombatantId &&
      effect.sourceProcedureRef === input.sourceProcedureRef,
  );
}

function battleStateWithoutLinkedDefenseResistanceDamageShareEffects(
  state: BattleState,
  remove: (
    hostId: CombatantId,
    effect: LinkedDefenseResistanceDamageShareEffect,
  ) => boolean,
): BattleState {
  let changed = false;
  const combatants = new Map(state.combatants);
  for (const [hostId, combatant] of state.combatants) {
    const activeEffects = combatant.activeEffects.filter((effect) => {
      if (
        !isLinkedDefenseResistanceDamageShareEffect(effect) ||
        !remove(hostId, effect)
      ) {
        return true;
      }
      changed = true;
      return false;
    });
    if (activeEffects.length !== combatant.activeEffects.length) {
      combatants.set(hostId, { ...combatant, activeEffects });
    }
  }
  return changed ? { ...state, combatants } : state;
}

function linkedDefenseResistanceDamageShareEffectIsConnectedToAny(
  effect: LinkedDefenseResistanceDamageShareEffect,
  hostId: CombatantId,
  combatantIds: ReadonlySet<CombatantId>,
): boolean {
  return combatantIds.has(hostId) || combatantIds.has(effect.sourceCombatantId);
}
