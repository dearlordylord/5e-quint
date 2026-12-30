// The facts of a route that only the table knows and that a movement can turn
// on. The movement question asks for each of them exactly while the check of the
// answer would take it, so both read the same functions.
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import type { UnitSupportProcedureExecution } from "../character-execution-queries.ts";
import type {
  BattleAcrobaticMovementPath,
  BattleCreatureState,
  BattleMovementFactRequest,
  BattleMovementHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import {
  boundControlledVerticalSuspensionEffect,
  selfAltitudeMovementOption,
} from "./controlled-vertical-suspension.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  combatantWearingArmor,
  combatantWieldingShield,
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { creatureIsEnclosed } from "./enclosing-barrier.ts";
import { frightenedSourceIdsField } from "./frightened-approach.ts";
import {
  areaDifficultTerrainAreas,
  directionalPersistentAreaMovementFacts,
} from "./movement-areas.ts";
import { creatureSizeIsLargerThanSelf } from "./movement-speed.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { opportunityAttackReactors } from "./opportunity-attack-reactors.ts";

/** What a movement question asks of the table beside the route itself. */
export type MovementTableFacts = Pick<
  BattleMovementHole,
  "frightenedSourceIds" | "opportunityAttackReactors" | "factRequests"
>;

/** The table facts of a movement that can provoke Opportunity Attacks. */
export function movementTableFacts(
  state: BattleState,
  moverId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
  fleesFromId?: CombatantId,
  ordinaryTurnMovement = false,
): MovementTableFacts {
  return {
    ...unprovokingMovementTableFacts(
      state,
      moverId,
      fleesFromId,
      ordinaryTurnMovement,
    ),
    opportunityAttackReactors: opportunityAttackReactors(
      state,
      moverId,
      battleObserverSenses,
    ),
  };
}

/** The table facts of a movement that a rule says provokes none. */
export function unprovokingMovementTableFacts(
  state: BattleState,
  moverId: CombatantId,
  fleesFromId?: CombatantId,
  ordinaryTurnMovement = false,
): MovementTableFacts {
  return {
    ...frightenedSourceIdsField(state, moverId, fleesFromId),
    opportunityAttackReactors: [],
    factRequests: movementFactRequests(state, moverId, ordinaryTurnMovement),
  };
}

/**
 * The table facts of rolling the barrier around a creature: only how a
 * suspended creature pushes itself along. The barrier goes through nobody's
 * space, and the ground doesn't slow it.
 */
export function rollingBarrierTableFacts(
  state: BattleState,
  moverId: CombatantId,
): MovementTableFacts {
  const facts = unprovokingMovementTableFacts(state, moverId);
  return {
    ...facts,
    factRequests: facts.factRequests.filter(
      ({ kind }) => kind === "controlledVerticalSuspensionMovement",
    ),
  };
}

function movementFactRequests(
  state: BattleState,
  moverId: CombatantId,
  ordinaryTurnMovement: boolean,
): readonly BattleMovementFactRequest[] {
  const mover = state.combatants.get(moverId);
  if (mover === undefined) return [];
  const occupantIds = crossableOccupantIds(state, mover);
  const [firstPath, ...otherPaths] = acrobaticMovementPaths(state, mover);
  const sources = areaDifficultTerrainAreas(state);
  const areas = directionalPersistentAreaMovementFacts(state);
  const suspension = boundControlledVerticalSuspensionEffect(state, mover);
  return [
    ...(isReadonlyArrayNonEmpty(occupantIds)
      ? [{ kind: "creatureSpaceTraversal" as const, occupantIds }]
      : []),
    ...(firstPath === undefined
      ? []
      : [
          {
            kind: "acrobaticMovement" as const,
            paths: [firstPath, ...otherPaths] as const,
          },
        ]),
    ...(isReadonlyArrayNonEmpty(sources)
      ? [{ kind: "areaDifficultTerrain" as const, sources }]
      : []),
    ...(isReadonlyArrayNonEmpty(areas)
      ? [{ kind: "directionalPersistentAreaMovement" as const, areas }]
      : []),
    ...(isReadonlyArrayNonEmpty(state.movementCostAreas)
      ? [
          {
            kind: "movementCostArea" as const,
            areas: state.movementCostAreas,
          },
        ]
      : []),
    ...(suspension === undefined
      ? []
      : [
          {
            kind: "controlledVerticalSuspensionMovement" as const,
            required: true as const,
            effectRef: suspension.effectRef,
            sourceCombatantId: suspension.sourceCombatantId,
            sourceProcedureRef: suspension.sourceProcedureRef,
            maxAltitudeChangeFeet: suspension.maxAltitudeChangeFeet,
            ...optionalProperty(
              "selfAltitude",
              selfAltitudeMovementOption(
                state,
                mover,
                suspension,
                ordinaryTurnMovement,
              ),
            ),
          },
        ]),
  ];
}

/**
 * The ways the mover can go along walls or across liquids now. A misty cloud
 * moves only by its Fly Speed.
 */
export function acrobaticMovementPaths(
  state: BattleState,
  mover: BattleCreatureState,
): readonly BattleAcrobaticMovementPath[] {
  const profile = acrobaticMovementProfileForCombatant(mover);
  return profile === null ||
    creatureIsMistCloud(mover) ||
    currentActorId(state) !== mover.combatantId ||
    combatantWearingArmor(state, mover) ||
    combatantWieldingShield(state, mover)
    ? []
    : profile.acrobaticMovement.paths.map(({ path }) => path);
}

export function acrobaticMovementProfileForCombatant(
  combatant: BattleCreatureState,
): Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "acrobaticMovement" }
> | null {
  if (combatant.origin.kind !== "character") {
    return null;
  }
  for (const binding of combatant.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "acrobaticMovement"
    ) {
      return procedure.execution;
    }
  }
  return null;
}

/** The other creatures whose spaces the mover may cross by a table fact. */
function crossableOccupantIds(
  state: BattleState,
  mover: BattleCreatureState,
): readonly CombatantId[] {
  return [...state.combatants.values()].flatMap((occupant) =>
    occupant.combatantId !== mover.combatantId &&
    !zeroHpLifecycleIsTerminal(occupant) &&
    mayCrossCreatureSpace(state, mover, occupant)
      ? [occupant.combatantId]
      : [],
  );
}

/**
 * Whether the mover may cross the occupant's space: that of an Incapacitated
 * creature, and with a feature such as Halfling Nimbleness that of a larger one.
 * The misty cloud of Gaseous Form can enter any creature's space.
 * A creature in Banishment's demiplane is Incapacitated and takes up no space.
 * Nothing crosses the barrier around an enclosed creature.
 */
export function mayCrossCreatureSpace(
  state: BattleState,
  mover: BattleCreatureState,
  occupant: BattleCreatureState,
): boolean {
  return (
    !combatantIsAwayFromBattlefield(occupant) &&
    !creatureIsEnclosed(occupant) &&
    (creatureIsMistCloud(mover) ||
      isIncapacitated(combatantConditions(state, occupant)) ||
      (creatureSpaceMovementPermissionProfileForCombatant(mover) !== null &&
        creatureSizeIsLargerThanSelf(
          combatantEffectiveSize(state, mover),
          combatantEffectiveSize(state, occupant),
        )))
  );
}

export function creatureSpaceMovementPermissionProfileForCombatant(
  combatant: BattleCreatureState,
): Extract<
  UnitSupportProcedureExecution,
  { readonly kind: "creatureSpaceMovementPermission" }
> | null {
  if (combatant.origin.kind !== "character") {
    return null;
  }
  for (const binding of combatant.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "creatureSpaceMovementPermission"
    ) {
      return procedure.execution;
    }
  }
  return null;
}
