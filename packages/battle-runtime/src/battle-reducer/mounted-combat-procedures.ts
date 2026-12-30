// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.MOUNTED_COMBAT
//
// Mounting, dismounting, directing the mount, and the save against falling off
// (ASSUMPTIONS.md A213).
// RAW: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat".
import {
  canSpendMovement,
  markMovementSpentForMovementActionBonusActionExclusion,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  applyCondition,
  removeCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleFill,
  BattleMountReachFactsHole,
  BattleResolutionResult,
  BattleState,
  BattleTurnAsMount,
  BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import {
  MOUNT_ACTIONS,
  type BattleMountAction,
  type BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  battleWithFallSettled,
  battleWithRiderMounted,
  battleWithRiderOnFoot,
  directedRide,
  mountsFor,
  rideOf,
  ridesOwingFallSave,
  type BattleAvailableMount,
  type BattleDirectedRide,
  type BattleRide,
} from "./mounted-combat.ts";
import { dashIncreaseFeet } from "./mobility-actions.ts";
import { mountTurnHasLeft } from "./mount-turn-limits.ts";
import { movementHole } from "./movement-holes.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveInState,
  mountOrDismountCostFeet,
} from "./movement-speed.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./saving-throw-modifier-collector.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { standFromProneCostFeet } from "./stand-from-prone-policy.ts";

const MOUNTED_COMBAT_COMMANDS = [
  "mountCreature",
  "dismount",
  "directMount",
  "standMountFromProne",
] as const;

export type MountedCombatSubject = Extract<
  BattleSubject,
  { readonly command: (typeof MOUNTED_COMBAT_COMMANDS)[number] }
>;

type MountedCombatInput<Subject extends BattleSubject = MountedCombatSubject> =
  {
    readonly state: BattleState;
    readonly subject: Subject;
    readonly fills: readonly BattleFill[];
  };

export function isMountedCombatSubject(
  subject: BattleSubject,
): subject is MountedCombatSubject {
  return (
    subject.tag === "runtimeCommand" &&
    MOUNTED_COMBAT_COMMANDS.some((command) => command === subject.command)
  );
}

export function resolveMountedCombat(
  input: MountedCombatInput,
): BattleResolutionResult {
  return Match.value(input.subject).pipe(
    Match.discriminatorsExhaustive("command")({
      mountCreature: (subject) => resolveMountCreature({ ...input, subject }),
      dismount: (subject) => resolveDismount({ ...input, subject }),
      directMount: (subject) => resolveDirectMount({ ...input, subject }),
      standMountFromProne: (subject) =>
        resolveStandMountFromProne({ ...input, subject }),
    }),
  );
}

type SubjectOf<
  Command extends MountedCombatSubject["command"] | "saveToStayMounted",
> = Extract<BattleSubject, { readonly command: Command }>;

/** What the creature pays to mount or dismount in its move, or null when it can't. */
function seatChangeCostFeet(
  state: BattleState,
  rider: BattleCreatureState,
): number | null {
  const costFeet = mountOrDismountCostFeet(state, rider);
  const { remainingFeet } = battleMovementBudgetForActor(
    state,
    rider.combatantId,
  );
  return costFeet !== null &&
    Number(costFeet) <= Number(remainingFeet) &&
    canSpendMovement(state.currentTurnResources)
    ? Number(costFeet)
    : null;
}

function battleWithSeatChangePaid(
  state: BattleState,
  rider: BattleCreatureState,
  costFeet: number,
): { readonly state: BattleState; readonly rider: BattleCreatureState } {
  const paid = {
    ...rider,
    movementSpentFeet: movementFeet(Number(rider.movementSpentFeet) + costFeet),
  };
  return {
    rider: paid,
    state: battleWithCreature(
      {
        ...state,
        currentTurnResources:
          markMovementSpentForMovementActionBonusActionExclusion(
            state.currentTurnResources,
          ),
      },
      paid,
    ),
  };
}

function mountReachHole(
  riderId: CombatantId,
  { mount: { combatantId: mountId }, chosenBySummonerId }: BattleAvailableMount,
): BattleMountReachFactsHole {
  const key = `battle:mounted-combat:mount:${JSON.stringify([riderId, mountId])}`;
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label:
      chosenBySummonerId === undefined
        ? "Is the rider within 5 feet of its mount"
        : "Is the rider within 5 feet of its mount, and chosen to ride it",
    requiresTableSpatialFact: true,
    mountReachRequest: {
      kind: "mountWithin5Feet",
      actorId: riderId,
      targetId: mountId,
      ...optionalProperty("chosenBySummonerId", chosenBySummonerId),
    },
  };
}

/** The rider, the mount beside it, and what getting on costs, if it can. */
function mountingOf(
  state: BattleState,
  { actorId, mountId }: SubjectOf<"mountCreature">,
):
  | {
      readonly rider: BattleCreatureState;
      readonly available: BattleAvailableMount;
      readonly costFeet: number;
    }
  | undefined {
  const rider = state.combatants.get(actorId);
  if (rider === undefined || rideOf(state, actorId) !== undefined)
    return undefined;
  const available = mountsFor(state, rider).find(
    ({ mount }) => mount.combatantId === mountId,
  );
  const costFeet = seatChangeCostFeet(state, rider);
  return available === undefined || costFeet === null
    ? undefined
    : { rider, available, costFeet };
}

function confirmsMountReach(
  { holeId, mountReachRequest: { kind, ...asked } }: BattleMountReachFactsHole,
  fill: BattleFill,
): boolean {
  return (
    fill.kind === "targetSpatialFacts" &&
    fill.holeId === holeId &&
    fill.spatialFacts.some(
      (fact) =>
        fact.kind === kind &&
        fact.actorId === asked.actorId &&
        fact.targetId === asked.targetId &&
        fact.chosenBySummonerId === asked.chosenBySummonerId,
    )
  );
}

function resolveMountCreature({
  state,
  subject,
  fills,
}: MountedCombatInput<SubjectOf<"mountCreature">>): BattleResolutionResult {
  const mounting = mountingOf(state, subject);
  if (mounting === undefined) {
    return stale(state, "The creature can't be mounted now.");
  }
  const hole = mountReachHole(subject.actorId, mounting.available);
  const [fill, ...extraFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (extraFills.length > 0 || !confirmsMountReach(hole, fill)) {
    return invalidResult(
      state,
      "invalidFill",
      "Mounting takes only the table's fact that the mount is within 5 feet of its rider, and whose choice the rider is when the question names its summoner.",
    );
  }
  const paid = battleWithSeatChangePaid(
    state,
    mounting.rider,
    mounting.costFeet,
  );
  return resolvedResult(
    battleWithRiderMounted(paid.state, paid.rider, mounting.available.mount),
  );
}

function resolveDismount(
  input: MountedCombatInput<SubjectOf<"dismount">>,
): BattleResolutionResult {
  const { state, subject } = input;
  const ride = rideOf(state, subject.actorId);
  const costFeet =
    ride === undefined ? null : seatChangeCostFeet(state, ride.rider);
  return ride === undefined || costFeet === null
    ? stale(state, "The rider can't dismount now.")
    : resolvedWithoutFills(input, () =>
        battleWithRiderOnFoot(
          battleWithSeatChangePaid(state, ride.rider, costFeet).state,
          subject.actorId,
        ),
      );
}

function resolveDirectMount(
  input: MountedCombatInput<SubjectOf<"directMount">>,
): BattleResolutionResult {
  const { state, subject } = input;
  const ride = rideToAct(state, subject.actorId);
  return ride === undefined
    ? stale(state, "The mount can't take an action now.")
    : resolvedWithoutFills(input, () =>
        battleWithCreature(
          state,
          mountAfterAction(state, ride, subject.mountAction),
        ),
      );
}

function rideToAct(
  state: BattleState,
  riderId: CombatantId,
): BattleDirectedRide | undefined {
  const ride = directedRide(state, riderId);
  return ride !== undefined &&
    mountTurnHasLeft(state, ride, "action") &&
    combatantCanTakeActions(state, ride.mount)
    ? ride
    : undefined;
}

function mountAfterAction(
  state: BattleState,
  { mount, turn }: BattleDirectedRide,
  action: BattleMountAction,
): BattleCreatureState {
  const acted = { ...turn, used: true, actionTaken: true };
  const withTurn = (turnAsMount: BattleTurnAsMount) => ({
    ...mount,
    turnAsMount,
  });
  return Match.value(action).pipe(
    Match.when("dash", () =>
      withTurn({
        ...acted,
        // The steed walks and flies at the same Speed.
        dashMovementBonusFeet: dashIncreaseFeet(state, mount, "walk"),
      }),
    ),
    Match.when("disengage", () => withTurn({ ...acted, disengaged: true })),
    Match.when("dodge", () => ({ ...withTurn(acted), dodging: true })),
    Match.exhaustive,
  );
}

function resolveStandMountFromProne(
  input: MountedCombatInput<SubjectOf<"standMountFromProne">>,
): BattleResolutionResult {
  const { state, subject } = input;
  const ride = directedRide(state, subject.actorId);
  const costFeet =
    ride === undefined || !mountTurnHasLeft(state, ride, "move")
      ? null
      : standFromProneCostFeet(state, ride.mount.combatantId);
  return ride === undefined || costFeet === null
    ? stale(state, "The mount can't stand up now.")
    : resolvedWithoutFills(input, () =>
        battleWithCreature(state, {
          ...battleCreatureStateWithKnockOutPreservedConditions(
            ride.mount,
            removeCondition(ride.mount.standaloneConditions, "prone"),
          ),
          movementSpentFeet: movementFeet(
            Number(ride.mount.movementSpentFeet) + costFeet,
          ),
          turnAsMount: { ...ride.turn, used: true },
        }),
      );
}

const FALL_OFF_MOUNT_DC = difficultyClass(10);

function fallSaveHole(
  state: BattleState,
  { rider: { combatantId } }: BattleRide,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const key = `battle:mounted-combat:stay-mounted:${combatantId}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Dexterity saving throw to stay mounted",
    ability: "dex",
    dc: { kind: "fixed", dc: FALL_OFF_MOUNT_DC },
    targetIds: [combatantId],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: "dex",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["prone"],
      },
      [combatantId],
    ),
  };
}

/** The saves against falling off that are owed, whoever's turn it is. */
export function fallSaveActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return ridesOwingFallSave(state).map((ride) => ({
    subject: {
      tag: "runtimeCommand",
      actorId: ride.rider.combatantId,
      command: "saveToStayMounted",
    },
    initialHoles: [fallSaveHole(state, ride)],
  }));
}

/** "you must succeed on a DC 10 Dexterity saving throw or fall off". */
export function resolveSaveToStayMounted({
  state,
  subject,
  fills,
}: MountedCombatInput<SubjectOf<"saveToStayMounted">>): BattleResolutionResult {
  const { actorId } = subject;
  const ride = ridesOwingFallSave(state).find(
    ({ rider }) => rider.combatantId === actorId,
  );
  if (ride === undefined) {
    return stale(state, "The creature owes no saving throw to stay mounted.");
  }
  const hole = fallSaveHole(state, ride);
  if (fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const outcome = onlySaveOutcome(hole, fills);
  return outcome?.targetId !== actorId
    ? invalidResult(
        state,
        "invalidFill",
        "Staying mounted takes only the rider's own saving throw.",
      )
    : resolvedResult(
        outcome.succeeded
          ? battleWithFallSettled(state, ride)
          : battleAfterFall(state, ride),
      );
}

/** The one outcome that answers the question, or undefined for other fills. */
function onlySaveOutcome(
  hole: BattleUnitFeatureSavingThrowOutcomeHole,
  [fill, ...extraFills]: readonly BattleFill[],
) {
  if (
    extraFills.length > 0 ||
    fill?.kind !== "savingThrowOutcome" ||
    fill.holeId !== hole.holeId
  )
    return undefined;
  const [outcome, ...others] = savingThrowOutcomesThatStand(
    fill.value,
  ).outcomes;
  return others.length > 0 ? undefined : outcome;
}

/** The table places the rider "in an unoccupied space within 5 feet". */
function battleAfterFall(
  state: BattleState,
  { rider }: BattleRide,
): BattleState {
  return battleWithRiderOnFoot(
    conditionApplicationPreventedByConditionImmunity(state, rider, "prone")
      ? state
      : battleWithCreature(
          state,
          battleCreatureStateWithKnockOutPreservedConditions(
            rider,
            applyCondition(rider.standaloneConditions, "prone"),
          ),
        ),
    rider.combatantId,
  );
}

/** What the current actor can do about a mount: get on, or direct its own. */
export function mountedCombatActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const rider = state.combatants.get(actorId);
  if (rider === undefined || actorId !== currentActorId(state)) return [];
  return [
    ...seatChangeActs(state, rider),
    ...directMountActs(state, actorId, battleObserverSenses),
  ];
}

function seatChangeActs(
  state: BattleState,
  rider: BattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  const actorId = rider.combatantId;
  if (seatChangeCostFeet(state, rider) === null) return [];
  return rideOf(state, actorId) === undefined
    ? mountsFor(state, rider).map((available) => ({
        subject: {
          tag: "runtimeCommand",
          actorId,
          command: "mountCreature",
          mountId: available.mount.combatantId,
        },
        initialHoles: [mountReachHole(actorId, available)],
      }))
    : [
        {
          subject: { tag: "runtimeCommand", actorId, command: "dismount" },
          initialHoles: [],
        },
      ];
}

function directMountActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const ride = directedRide(state, actorId);
  if (ride === undefined) return [];
  const mountId = ride.mount.combatantId;
  const mayMove = mountTurnHasLeft(state, ride, "move");
  const direction = { tag: "runtimeCommand", actorId } as const;
  return [
    ...(mayMove && combatantCanMoveInState(state, mountId)
      ? [
          {
            subject: { ...direction, command: "moveMount" as const },
            initialHoles: [movementHole(state, mountId, battleObserverSenses)],
          },
        ]
      : []),
    ...(!mayMove || standFromProneCostFeet(state, mountId) === null
      ? []
      : [
          {
            subject: {
              ...direction,
              command: "standMountFromProne" as const,
            },
            initialHoles: [],
          },
        ]),
    ...(rideToAct(state, actorId) === undefined
      ? []
      : MOUNT_ACTIONS.map((mountAction) => ({
          subject: {
            ...direction,
            command: "directMount" as const,
            mountAction,
          },
          initialHoles: [],
        }))),
  ];
}

function resolvedWithoutFills(
  { state, fills }: MountedCombatInput,
  resolve: () => BattleState,
): BattleResolutionResult {
  return fills.length > 0
    ? invalidResult(state, "invalidFill", "This act takes no fills.")
    : resolvedResult(resolve());
}

function stale(state: BattleState, message: string): BattleResolutionResult {
  return invalidResult(state, "staleSubject", message);
}
