import { battleWithoutMonsterHoldsWhere } from "./monster-holds.ts";
import { removeFromInitiative } from "@dnd/shared-algebras/initiative-algebra";
import * as Option from "effect/Option";
import { Result } from "effect";

import { activeEffectOutlivesSource } from "../active-effect/source.ts";
import {
  spawnedCompanionDisappearedAtZeroHitPointsState,
  type BattleCompanionPresentState,
  type BattleCompanionState,
} from "../companion-state.ts";
import { retainedStoredFormForPresentCompanion } from "../companion-stored-form.ts";
import { battleCompanionEntries } from "../spawned-companion-state.ts";
import {
  battleAttackExecutionScopeRefForProcedureRef,
  combatantId,
  type CombatantId,
} from "../identity.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleHidePrerequisite,
  BattleInterruptFrame,
  BattleMeleeHitRetaliatoryDamageFrame,
  BattleRetiredExecutionScopeOwnership,
  BattleState,
  BattleStateInitIssue,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import {
  currentActorId,
  normalizeBattleGrapples,
} from "./creature-state-leaves.ts";
import {
  battleStateWithRecordedDeaths,
  deathTimeAfterRemoval,
} from "./creature-death.ts";
import { battleStateInitIssue } from "./domain-helpers.ts";
import {
  fallIsSlowedBySpell,
  isTableFallResolutionFrame,
} from "./falling-creature.ts";
import { emanationAuraMembersEntry } from "./emanation-aura.ts";
import { familiarHasDropped } from "./summoned-creatures.ts";
import { resetBattleTurnResources } from "./turn-resource-reset.ts";

function retiredExecutionScopeOwnership(
  combatant: BattleCreatureState,
): BattleRetiredExecutionScopeOwnership {
  return combatant.origin.kind === "statBlock"
    ? {
        kind: "statBlock",
        statBlockScopeRef: combatant.origin.execution.scopeRef,
      }
    : {
        kind: "character",
        characterScopeRef: combatant.origin.execution.scopeRef,
        attackScopeRef: battleAttackExecutionScopeRefForProcedureRef(
          combatant.origin.unarmedStrike.procedureRef,
        ),
        formScopeRefs: (
          combatant.origin.druidWildShapeAvailableForms ?? []
        ).map((form) => form.execution.scopeRef),
      };
}

/** An effect of a remaining creature, without the removed ones in its area. */
function effectWithoutRemovedMembers(
  effect: BattleActiveEffect,
  removeIds: ReadonlySet<CombatantId>,
): BattleActiveEffect {
  const remaining = (ids: readonly CombatantId[]) =>
    ids.filter((id) => !removeIds.has(id));
  if (
    effect.kind === "creatureTypeWardedArea" ||
    effect.kind === "soundlessArea"
  ) {
    return { ...effect, insideIds: remaining(effect.insideIds) };
  }
  return effect.kind === "magicSuppressionEmanation"
    ? {
        ...effect,
        auraMembership: {
          ...effect.auraMembership,
          nonOriginCombatantIds: remaining(
            effect.auraMembership.nonOriginCombatantIds,
          ),
        },
      }
    : effect;
}

export function removeCombatantsFromBattle(input: {
  readonly state: BattleState;
  readonly combatantIds: readonly CombatantId[];
}): Result.Result<BattleState, BattleStateInitIssue> {
  const removeIds = combatantIdsWithPresentSpawnedCompanionDependents(
    input.state,
    input.combatantIds,
  );
  if (removeIds.size === 0) return Result.succeed(input.state);
  const removalIssue = combatantRemovalIssue(input.state, removeIds);
  if (removalIssue !== null) return battleStateInitIssue(removalIssue);
  const executionScopeCursors = new Map(input.state.executionScopeCursors);
  for (const id of removeIds) {
    const combatant = input.state.combatants.get(id);
    const allocation = executionScopeCursors.get(id);
    /* v8 ignore start -- @preserve -- BattleState invariant: every present combatant is initialized with one active execution-scope allocation at the same roster boundary. */
    if (combatant === undefined || allocation?.kind !== "active") {
      return battleStateInitIssue(
        "Cannot retire a combatant without an active execution-scope allocation.",
      );
    }
    /* v8 ignore stop -- @preserve */
    executionScopeCursors.set(id, {
      kind: "retired",
      nextScopeOrdinal: allocation.nextScopeOrdinal,
      ownership: retiredExecutionScopeOwnership(combatant),
    });
  }
  const currentRemoved = removeIds.has(currentActorId(input.state));
  const initiativeOption = removeFromInitiative(input.state.initiative, (id) =>
    removeIds.has(id),
  );
  /* v8 ignore start -- @preserve -- BattleState invariant: roster and Initiative contain the same combatants, and the all-combatants removal case is rejected above. */
  if (Option.isNone(initiativeOption)) {
    return battleStateInitIssue(
      "Cannot remove every combatant from Initiative.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const settled = battleStateWithRecordedDeaths(input.state);
  const combatants = new Map(
    [
      ...battleWithoutMonsterHoldsWhere(settled, ({ effect }) =>
        removeIds.has(effect.sourceCombatantId),
      ).combatants,
    ]
      .filter(([id]) => !removeIds.has(id))
      .map(([id, combatant]) => [
        id,
        {
          ...combatant,
          deathTime: deathTimeAfterRemoval(
            combatant.deathTime,
            settled,
            removeIds,
          ),
          activeEffects: activeEffectsAfterRemoval(
            combatant.activeEffects,
            removeIds,
          ),
        },
      ]),
  );
  const retaliatesBetweenRemaining = (
    frame: BattleMeleeHitRetaliatoryDamageFrame,
  ): boolean =>
    !removeIds.has(frame.attackerId) && !removeIds.has(frame.sourceCombatantId);
  return Result.succeed(
    normalizeBattleGrapples({
      ...input.state,
      initiative: initiativeOption.value,
      combatants,
      executionScopeCursors,
      companions: companionsAfterCombatantRemoval(input.state, removeIds),
      objectOutlines: input.state.objectOutlines.filter(
        (outline) =>
          !removeIds.has(outline.sourceCombatantId) &&
          !removeIds.has(outline.expiresAt.combatantId),
      ),
      lightEmitters: input.state.lightEmitters.filter(
        (emitter) =>
          !removeIds.has(emitter.sourceCombatantId) &&
          !(
            emitter.kind === "spellLightEmitter" &&
            emitter.attachment.kind === "combatant" &&
            removeIds.has(emitter.attachment.combatantId)
          ),
      ),
      currentTurnResources: currentRemoved
        ? resetBattleTurnResources(input.state.currentTurnResources)
        : turnResourcesAfterRemoval(
            input.state.currentTurnResources,
            removeIds,
          ),
      subjectResolutionPhase:
        input.state.subjectResolutionPhase.kind === "subjectContinuation"
          ? { kind: "subjectSelection" }
          : input.state.subjectResolutionPhase,
      hidePrerequisites: new Map(
        [...input.state.hidePrerequisites].filter(([id, prerequisite]) =>
          hidePrerequisiteReferencedCombatantIds(id, prerequisite).every(
            (referencedId) => !removeIds.has(referencedId),
          ),
        ),
      ),
      readiedSpells: new Map(
        [...input.state.readiedSpells].filter(([id]) => !removeIds.has(id)),
      ),
      readiedResponses: new Map(
        [...input.state.readiedResponses].filter(([id]) => !removeIds.has(id)),
      ),
      helpAttacks: input.state.helpAttacks.filter(
        (help) =>
          !removeIds.has(help.helperId) &&
          !removeIds.has(help.allyId) &&
          !removeIds.has(help.targetEnemyId),
      ),
      helpAbilityChecks: input.state.helpAbilityChecks.filter(
        (help) => !removeIds.has(help.helperId) && !removeIds.has(help.allyId),
      ),
      grapples: input.state.grapples.filter(
        (grapple) =>
          !removeIds.has(grapple.grapplerId) &&
          !removeIds.has(grapple.targetId),
      ),
      emanationAuraMembers: input.state.emanationAuraMembers.flatMap((entry) =>
        removeIds.has(entry.originId)
          ? []
          : emanationAuraMembersEntry(
              entry,
              entry.memberIds.filter((id) => !removeIds.has(id)),
            ),
      ),
      // Open procedures end, but damage due for a hit is still dealt, and a
      // creature that falls still lands.
      interruptStack: input.state.interruptStack.flatMap((frame) =>
        frame.kind === "meleeHitRetaliatoryDamage"
          ? retaliatesBetweenRemaining(frame)
            ? [frame]
            : []
          : fallFramesLeft(frame, combatants),
      ),
      pendingMeleeHitRetaliatoryDamage:
        input.state.pendingMeleeHitRetaliatoryDamage.filter(
          retaliatesBetweenRemaining,
        ),
      legendaryActionWindow:
        input.state.legendaryActionWindow === null ||
        removeIds.has(input.state.legendaryActionWindow.afterTurnActorId)
          ? null
          : input.state.legendaryActionWindow,
    }),
  );
}

/**
 * What is left of a fall for a creature that is still in the battle. An open
 * Reaction window to it closes, and the creature goes on to its landing, unless a
 * spell already slows it.
 */
function fallFramesLeft(
  frame: BattleInterruptFrame,
  combatants: BattleState["combatants"],
): readonly BattleInterruptFrame[] {
  if (isTableFallResolutionFrame(frame))
    return combatants.has(frame.targetId) ? [frame] : [];
  if (
    frame.kind !== "interruptCheckpoint" ||
    frame.frame.trigger !== "creatureFalls"
  )
    return [];
  const { fallingCreatureId, fallDamageReductionAmount } = frame.frame;
  const faller = combatants.get(fallingCreatureId);
  return faller === undefined || fallIsSlowedBySpell(faller)
    ? []
    : [
        {
          kind: "fallDamageLanding",
          targetId: fallingCreatureId,
          reductionAmount: fallDamageReductionAmount,
        },
      ];
}

/** An effect ends with the creature that caused it, unless it outlives it. */
function activeEffectsAfterRemoval(
  activeEffects: readonly BattleActiveEffect[],
  removeIds: ReadonlySet<CombatantId>,
): readonly BattleActiveEffect[] {
  return activeEffects.flatMap((effect): readonly BattleActiveEffect[] => {
    if (
      removeIds.has(effect.sourceCombatantId) &&
      !activeEffectOutlivesSource(effect)
    ) {
      return [];
    }
    return [effectWithoutRemovedMembers(effect, removeIds)];
  });
}

/** An attack that a hit granted against a creature goes with that creature. */
function turnResourcesAfterRemoval(
  resources: BattleTurnResources,
  removeIds: ReadonlySet<CombatantId>,
): BattleTurnResources {
  return {
    ...resources,
    actionResources: resources.actionResources.filter(
      (resource) =>
        resource.source !== "statBlockHitGrantedAttack" ||
        !removeIds.has(combatantId(resource.targetId)),
    ),
  };
}

function combatantRemovalIssue(
  state: BattleState,
  removeIds: ReadonlySet<CombatantId>,
): string | null {
  for (const id of removeIds) {
    if (!state.combatants.has(id)) {
      return "Cannot remove a combatant that is not in this battle.";
    }
  }
  if (removeIds.size >= state.combatants.size) {
    return "Cannot remove every combatant from a battle.";
  }
  return null;
}

function hidePrerequisiteReferencedCombatantIds(
  combatantId: CombatantId,
  prerequisite: BattleHidePrerequisite,
): readonly CombatantId[] {
  return prerequisite.kind === "obscuredOnlyByCreatureOutOfEnemyLineOfSight"
    ? [combatantId, prerequisite.obscuringCreatureId]
    : [combatantId];
}

function combatantIdsWithPresentSpawnedCompanionDependents(
  state: BattleState,
  combatantIds: readonly CombatantId[],
): ReadonlySet<CombatantId> {
  const removeIds = new Set(combatantIds);
  for (const { companion } of battleCompanionEntries(state)) {
    if (companion.status === "present" && removeIds.has(companion.ownerId)) {
      removeIds.add(companion.combatantId);
    }
  }
  return removeIds;
}

function companionsAfterCombatantRemoval(
  state: BattleState,
  removeIds: ReadonlySet<CombatantId>,
): BattleState["companions"] {
  const retainedEntries: Array<readonly [CombatantId, BattleCompanionState]> =
    [];
  for (const { ownerId, companion } of battleCompanionEntries(state)) {
    if (removeIds.has(companion.ownerId)) continue;
    if (
      companion.status === "present" &&
      removeIds.has(companion.combatantId)
    ) {
      const dropped = droppedFamiliarRecord(state, companion);
      if (dropped !== null) retainedEntries.push([ownerId, dropped]);
      continue;
    }
    retainedEntries.push([ownerId, companion]);
  }
  return new Map(retainedEntries);
}

/**
 * How its owner's familiar is kept once it dropped to 0 Hit Points, so that it
 * can reappear, or null for one that leaves in another way.
 */
function droppedFamiliarRecord(
  state: BattleState,
  companion: BattleCompanionPresentState,
): BattleCompanionState | null {
  const familiar = state.combatants.get(companion.combatantId);
  const storedForm = retainedStoredFormForPresentCompanion({
    state,
    companionId: companion.combatantId,
    companion,
  });
  return familiar === undefined ||
    typeof storedForm === "string" ||
    !familiarHasDropped(state, familiar)
    ? null
    : spawnedCompanionDisappearedAtZeroHitPointsState({
        storedForm,
        ownerId: companion.ownerId,
        identity: companion.identity,
        protocol: companion.protocol,
        creatureTypeOverride: companion.creatureTypeOverride,
        reactionAvailable: familiar.reactionAvailable,
      });
}
