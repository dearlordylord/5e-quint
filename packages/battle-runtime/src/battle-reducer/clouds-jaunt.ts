// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-teleport
//
// Cloud's Jaunt (SRD 5.2.1 character-origins.md, Goliath): "As a Bonus
// Action, you magically teleport up to 30 feet to an unoccupied space you can
// see." It spends one of Giant Ancestry's uses (ASSUMPTIONS.md A225).
import {
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleResolutionResult,
  BattleState,
  BattleTeleportDestinationHole,
  CharacterBattleCreatureState,
  UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { arrivalSpaceIssue } from "./arrival-space-issue.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { battleWithoutEnclosingBarrier } from "./enclosing-barrier-end.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { magicSuppressionTransitInvalidReason } from "./magic-suppression-transit-blocking.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { grapplePreventsTeleportation } from "./stat-block-grapple.ts";

type GiantAncestryTeleport = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "giantAncestryTeleport" }
>;
type DestinationFill = Extract<
  UnitFeatureBattleResolutionInput["fills"][number],
  { readonly kind: "teleportDestination" }
>;

/** Cloud's Jaunt, while the Goliath has a Bonus Action, a use and nothing that keeps it from teleporting. */
export function giantAncestryTeleportActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    teleportIsKept(state, actor)
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    ({ procedureRef, procedure }): readonly BattleActDiscoveryCandidate[] => {
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "giantAncestryTeleport" ||
        procedure.source.kind !== "resourcePool"
      ) {
        return [];
      }
      const { resourcePoolRef } = procedure.source;
      const resource = actor.origin.resources.find(
        (candidate) => candidate.resourcePoolRef === resourcePoolRef,
      );
      return resource !== undefined && resourceHasUsesRemaining(resource)
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [
                destinationHole(
                  actor.combatantId,
                  procedureRef,
                  procedure.execution,
                ),
              ],
            },
          ]
        : [];
    },
  );
}

/**
 * Teleportation is magical (rules-glossary.md, "Teleportation"), and a Wild
 * Shape form keeps no species trait (classes.md, Wild Shape, "Game
 * Statistics").
 */
function teleportIsKept(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): boolean {
  return (
    grapplePreventsTeleportation(state, actor.combatantId) ||
    combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId) ||
    combatantActiveDruidWildShape(state, actor) !== null
  );
}

function destinationHole(
  actorId: CharacterBattleCreatureState["combatantId"],
  procedureRef: BattleProcedureExecutionRef,
  { name, maxDistanceFeet }: GiantAncestryTeleport,
): BattleTeleportDestinationHole {
  const key = `battle:giant-ancestry-teleport:${JSON.stringify([actorId, procedureRef])}:destination`;
  return {
    kind: "teleportDestination",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${name}: an unoccupied space within ${maxDistanceFeet} feet that the character can see, to teleport to`,
    sourceProcedureRef: procedureRef,
    actorId,
    destinationKind: "unoccupiedVisibleDestination",
    maxDistanceFeet,
    requiresTableSpatialFact: true,
  };
}

/** The teleport to the space the table names. It spends no movement and provokes no Opportunity Attack. */
export function resolveGiantAncestryTeleportUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: GiantAncestryTeleport,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const spentBonusAction = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (
    Result.isFailure(spentBonusAction) ||
    !resourceHasUsesRemaining(resource) ||
    teleportIsKept(state, actor)
  ) {
    return invalidResult(
      state,
      "staleSubject",
      `${unitFeature.name} is no longer available for the current actor.`,
    );
  }
  const hole = destinationHole(
    actor.combatantId,
    subject.procedureRef,
    unitFeature,
  );
  if (fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const answer = destinationAnswer(state, actor, hole, fills, unitFeature);
  if (typeof answer === "string")
    return invalidResult(state, "invalidFill", answer);
  const paid = battleWithCreature(
    { ...state, currentTurnResources: spentBonusAction.success },
    withUseSpent(actor, resource),
  );
  const { kind, destinationId, distanceFeet } = answer.value;
  return {
    // The battle parts a rider from its mount after a self teleport.
    ...resolvedResult(battleWithoutEnclosingBarrier(paid, actor.combatantId)),
    teleports: [
      {
        kind: "selfTeleport",
        actorId: actor.combatantId,
        sourceProcedureRef: subject.procedureRef,
        destination: { kind, destinationId, distanceFeet },
        spendsMovement: false,
        provokesOpportunityAttacks: false,
        transportsWornAndCarriedEquipment: true,
      },
    ],
  };
}

/** The one destination fill for the hole, or why the table's answer is refused. */
function destinationAnswer(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  hole: BattleTeleportDestinationHole,
  fills: UnitFeatureBattleResolutionInput["fills"],
  { name }: GiantAncestryTeleport,
): DestinationFill | string {
  const [fill, ...extraFills] = fills;
  if (
    extraFills.length > 0 ||
    fill?.kind !== "teleportDestination" ||
    fill.holeId !== hole.holeId
  ) {
    return `${name} takes only the destination.`;
  }
  return (
    arrivalSpaceIssue(hole, fill.value) ??
    magicSuppressionTransitInvalidReason({
      state,
      actorId: actor.combatantId,
      witnesses: fill.value.magicSuppressionTransit,
    }) ??
    fill
  );
}

function withUseSpent(
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
): BattleCreatureState {
  return {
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
}
