// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.MOUNTED_COMBAT
//
// A rider on its controlled mount (ASSUMPTIONS.md A213). The runtime keeps no
// positions: a rider is on its mount from the act that mounts it until one that
// takes it off.
// RAW: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat", and
// spells.md, "Find Steed" ("it functions as a controlled mount while you ride
// it").
import { movementFeet } from "@dnd/shared/types";

import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleResolvedMovement,
  BattleRiding,
  BattleShovePushOutcome,
  BattleSpellAreaChoice,
  BattleState,
  BattleTurnAsMount,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import {
  combatantIsAwayFromBattlefield,
  combatantIsOffBattlefield,
} from "./away-from-battlefield.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { spellOfSummonedCreatureIsOver } from "./summoned-creatures.ts";
import { subjectIsInProgress } from "./subject-in-progress.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  initiativeOrder,
  insertDirectlyAfter,
  removeFromInitiative,
} from "@dnd/shared-algebras/initiative-algebra";
import { Option } from "effect";

/** A rider, the mount it is on, and what its falls have settled. */
export type BattleRide = {
  readonly rider: BattleCreatureState;
  readonly mount: BattleCreatureState;
  readonly riding: BattleRiding;
};

/** The ride the creature is on, or undefined when it is on foot. */
export function rideOf(
  state: BattleState,
  riderId: CombatantId,
): BattleRide | undefined {
  const rider = state.combatants.get(riderId);
  const riding = rider?.riding;
  const mount =
    riding === undefined ? undefined : state.combatants.get(riding.mountId);
  return rider !== undefined &&
    riding !== undefined &&
    mount !== undefined &&
    creatureCanCarryRider(state, mount, rider)
    ? { rider, mount, riding }
    : undefined;
}

function battleRides(state: BattleState): readonly BattleRide[] {
  return [...state.combatants.keys()].flatMap((riderId) => {
    const ride = rideOf(state, riderId);
    return ride === undefined ? [] : [ride];
  });
}

export function rideOnMount(
  state: BattleState,
  mountId: CombatantId,
): BattleRide | undefined {
  return battleRides(state).find(({ mount }) => mount.combatantId === mountId);
}

/**
 * SRD 5.2.1 "Mounted Combat": "at least one size larger than a rider and that
 * has an appropriate anatomy". A misty cloud has none, and doesn't ride either:
 * its "only method of movement" is its own Fly Speed (Gaseous Form). A barrier
 * around one of the two keeps the other out (Resilient Sphere). Whether the
 * Beast that Polymorph makes of a mount has the anatomy isn't known here, so it
 * carries nobody.
 */
function creatureCanCarryRider(
  state: BattleState,
  mount: BattleCreatureState,
  rider: BattleCreatureState,
): boolean {
  return (
    !combatantIsOffBattlefield(state, mount) &&
    !combatantIsAwayFromBattlefield(rider) &&
    !creatureIsMistCloud(mount) &&
    !creatureIsMistCloud(rider) &&
    mount.trueForm === undefined &&
    !barrierSeparates(state, rider.combatantId, mount.combatantId) &&
    !creatureSizeIsAtMost(
      combatantEffectiveSize(state, mount),
      combatantEffectiveSize(state, rider),
    )
  );
}

/** A creature that can carry a rider, and who has to have chosen that rider. */
export type BattleAvailableMount = {
  readonly mount: BattleCreatureState;
  /** The mount's summoner, when that isn't the rider itself. */
  readonly chosenBySummonerId?: CombatantId;
};

/** The creatures that can carry this one as its mount, once it is beside them. */
export function mountsFor(
  state: BattleState,
  rider: BattleCreatureState,
): readonly BattleAvailableMount[] {
  return [...state.combatants.values()].flatMap((mount) =>
    creatureTakesRider(mount, rider) &&
    rideOnMount(state, mount.combatantId) === undefined &&
    creatureCanCarryRider(state, mount, rider)
      ? [
          mount.summoning.summonerId === rider.combatantId
            ? { mount }
            : { mount, chosenBySummonerId: mount.summoning.summonerId },
        ]
      : [],
  );
}

/**
 * Whether the spell that brought the creature lets this one mount it. One that
 * fades takes no new rider.
 */
function creatureTakesRider(
  mount: BattleCreatureState,
  rider: BattleCreatureState,
): mount is BattleCreatureState & {
  readonly summoning: BattleCreatureSummoning;
} {
  const { summoning } = mount;
  if (
    summoning === undefined ||
    summoning.riders === "nobody" ||
    zeroHpLifecycleIsTerminal(mount) ||
    spellOfSummonedCreatureIsOver(mount)
  )
    return false;
  return (
    summoning.summonerId === rider.combatantId ||
    summoning.riders === "summonerOrChosenCreature"
  );
}

/**
 * Whether the spell behind the effect decides what its creature does on its
 * next turn: Command, Confusion, Fear, or a direction given with Compulsion.
 */
function decidesNextTurn(
  state: BattleState,
  effect: BattleActiveEffect,
): boolean {
  if (isConditionActiveEffectEndingBy(effect, "directedMoveSave"))
    return effect.end.designatedMove?.onTurn.round === state.initiative.round;
  return effect.kind === "condition"
    ? effect.turnRestriction?.kind === "dashAwayFromSource"
    : effect.kind === "compelledNextTurnBehavior" ||
        effect.kind === "rolledTurnBehavior";
}

/**
 * Whether the rider directs its mount: not while Incapacitated, nor while a
 * spell decides what the mount does on its next turn.
 */
function riderControlsMount(
  state: BattleState,
  { rider, mount }: BattleRide,
): boolean {
  return (
    combatantCanTakeActions(state, rider) &&
    !mount.activeEffects.some((effect) => decidesNextTurn(state, effect))
  );
}

export type BattleDirectedRide = BattleRide & {
  readonly turn: BattleTurnAsMount;
};

/** The ride the current actor can direct now, with what is left of its turn. */
export function directedRide(
  state: BattleState,
  riderId: CombatantId,
): BattleDirectedRide | undefined {
  const ride = rideOf(state, riderId);
  const turn = ride?.mount.turnAsMount;
  return ride !== undefined &&
    turn !== undefined &&
    riderId === currentActorId(state) &&
    riderControlsMount(state, ride)
    ? { ...ride, turn }
    : undefined;
}

/** The mount as its turn begins, on its rider's. */
function mountToDirect(
  mount: BattleCreatureState,
  ownPlacePassed = false,
): BattleCreatureState {
  return {
    ...mount,
    dodging: false,
    movementSpentFeet: movementFeet(0),
    turnAsMount: {
      used: false,
      ownPlacePassed,
      actionTaken: false,
      bonusActionTaken: false,
      dashMovementBonusFeet: movementFeet(0),
      disengaged: false,
    },
  };
}

export function creatureOnFoot(
  creature: BattleCreatureState,
): BattleCreatureState {
  const { riding: _riding, ...onFoot } = creature;
  return onFoot;
}

function creatureWithoutTurnAsMount(
  creature: BattleCreatureState,
): BattleCreatureState {
  const { turnAsMount: _turnAsMount, ...rest } = creature;
  return rest;
}

const isProne = (state: BattleState, creature: BattleCreatureState): boolean =>
  hasCondition(combatantConditions(state, creature), "prone");

/**
 * The mount's Initiative "changes to match yours when you mount it": its place
 * is directly after its rider's from then on, also when the rider gets off
 * (ASSUMPTIONS.md A223).
 */
function battleWithMountOnRidersCount(
  state: BattleState,
  rider: BattleCreatureState,
  mount: BattleCreatureState,
): BattleState {
  const withoutMount = Option.getOrElse(
    removeFromInitiative(state.initiative, (id) => id === mount.combatantId),
    () => state.initiative,
  );
  return {
    ...state,
    initiative: insertDirectlyAfter(withoutMount, rider.combatantId, {
      creature: mount.combatantId,
      initiative: rider.initiative,
    }),
  };
}

/** Whether the mount's place in this round came before its rider's turn. */
function placeHasPassed(
  { initiative }: BattleState,
  rider: BattleCreatureState,
  mount: BattleCreatureState,
): boolean {
  const order = initiativeOrder(initiative);
  return order.indexOf(mount.combatantId) < order.indexOf(rider.combatantId);
}

/**
 * The battle with the rider on the mount, which can move and act "even on the
 * turn that you mount it", also when it had a turn before in this round. It gets
 * no second one of its own then (ASSUMPTIONS.md A223). Mounted again in the same
 * turn, it has what it had left.
 */
export function battleWithRiderMounted(
  state: BattleState,
  rider: BattleCreatureState,
  mount: BattleCreatureState,
): BattleState {
  return battleWithCreature(
    battleWithCreature(battleWithMountOnRidersCount(state, rider, mount), {
      ...(mount.turnAsMount === undefined
        ? mountToDirect(mount, placeHasPassed(state, rider, mount))
        : mount),
      initiative: rider.initiative,
    }),
    {
      ...rider,
      riding: {
        mountId: mount.combatantId,
        riderProneSettled: false,
        mountProneSettled: isProne(state, mount),
        mountMoved: false,
      },
    },
  );
}

export function battleWithRiderOnFoot(
  state: BattleState,
  riderId: CombatantId,
): BattleState {
  const rider = state.combatants.get(riderId);
  return rider?.riding === undefined
    ? state
    : battleWithCreature(state, creatureOnFoot(rider));
}

/**
 * The battle once the creature, a rider or a mount, has gone to a space of its
 * own (Dimension Door brings another creature "to a space within 5 feet of your
 * destination space"). It went willingly, so nobody saves.
 */
export function battleWithRidePartedAt(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const riderId = rideOnMount(state, creatureId)?.rider.combatantId;
  return battleWithRiderOnFoot(state, riderId ?? creatureId);
}

/**
 * The battle as a creature's turn starts. It begins the turn of the mount it
 * controls with its own. A mount that has had its turn that way, or could
 * have, has none left at its own place, and what it did lasts until its next.
 */
export function battleWithMountsAtTurnStart(
  before: BattleState,
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const atOwnPlace = battleWithMountAtOwnPlace(before, state, actorId);
  const ride = rideOf(atOwnPlace, actorId);
  return ride !== undefined && riderControlsMount(atOwnPlace, ride)
    ? battleWithCreature(atOwnPlace, mountToDirect(ride.mount))
    : atOwnPlace;
}

function mountHadItsTurn(
  state: BattleState,
  mountId: CombatantId,
  turn: BattleTurnAsMount,
): boolean {
  const ride = rideOnMount(state, mountId);
  return (
    turn.used ||
    turn.ownPlacePassed ||
    (ride !== undefined && riderControlsMount(state, ride))
  );
}

function battleWithMountAtOwnPlace(
  before: BattleState,
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const actor = state.combatants.get(actorId);
  const turn = actor?.turnAsMount;
  if (actor === undefined || turn === undefined) return state;
  return battleWithCreature(
    state,
    mountHadItsTurn(state, actorId, turn)
      ? {
          ...actor,
          dodging: before.combatants.get(actorId)?.dodging === true,
          turnAsMount: { ...turn, used: true },
        }
      : creatureWithoutTurnAsMount(actor),
  );
}

/** The battle once the creature's place in the Initiative order has passed. */
export function battleAfterOwnPlaceOfMount(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const actor = state.combatants.get(actorId);
  return actor?.turnAsMount === undefined
    ? state
    : battleWithCreature(state, creatureWithoutTurnAsMount(actor));
}

/** Whether the current actor is a mount whose turn went by on its rider's. */
export function currentActorHadTurnAsMount(state: BattleState): boolean {
  return (
    state.combatants.get(currentActorId(state))?.turnAsMount?.used === true
  );
}

/**
 * The battle once the mover has moved itself, dragged others along, and carried
 * a willing one (Heightened Focus). A rider that is carried leaves its mount. A
 * mount that is carried goes willingly, with its rider on it.
 */
export function battleAfterOwnMovement(
  state: BattleState,
  {
    moverId,
    draggedCreatureIds,
    carriedCreaturePlacement,
  }: Pick<
    BattleResolvedMovement,
    "moverId" | "draggedCreatureIds" | "carriedCreaturePlacement"
  >,
): BattleState {
  const mover = state.combatants.get(moverId);
  const turn = mover?.turnAsMount;
  const moved = battleWithRiderOnFoot(
    mover === undefined || turn === undefined
      ? state
      : battleWithCreature(state, {
          ...mover,
          turnAsMount: { ...turn, used: true },
        }),
    moverId,
  );
  return battleAfterCreaturesWereMoved(
    carriedCreaturePlacement === undefined
      ? moved
      : battleWithRiderOnFoot(moved, carriedCreaturePlacement.combatantId),
    draggedCreatureIds ?? [],
  );
}

/**
 * The battle once something moved these creatures against their will. A rider
 * whose mount was moved owes a save, also when it was moved with its mount. One
 * that was moved alone is off its mount.
 */
export function battleAfterCreaturesWereMoved(
  state: BattleState,
  movedIds: readonly CombatantId[],
): BattleState {
  if (movedIds.length === 0) return state;
  return battleRides(state).reduce(
    (battle, { rider, riding }) =>
      movedIds.includes(riding.mountId)
        ? battleWithCreature(battle, {
            ...rider,
            riding: { ...riding, mountMoved: true },
          })
        : movedIds.includes(rider.combatantId)
          ? battleWithRiderOnFoot(battle, rider.combatantId)
          : battle,
    state,
  );
}

/** The battle once a spell has lifted the creature, or moved it up or down. */
export function battleAfterCreatureWasLifted(
  state: BattleState,
  {
    casterId,
    targetId,
    targetIsWilling,
  }: {
    readonly casterId: CombatantId;
    readonly targetId: CombatantId;
    readonly targetIsWilling: boolean;
  },
): BattleState {
  const ridden = rideOnMount(state, targetId);
  // A mount that let the spell take it, or that its rider lifts, isn't moved
  // against its will.
  return ridden !== undefined &&
    (targetIsWilling || ridden.rider.combatantId === casterId)
    ? state
    : battleAfterCreaturesWereMoved(state, [targetId]);
}

/** The creatures these pushes and pulls moved, without those that stayed. */
export function creaturesMovedByPushes(
  pushes: readonly {
    readonly targetId: CombatantId;
    readonly disposition: Pick<BattleShovePushOutcome["disposition"], "kind">;
  }[],
): readonly CombatantId[] {
  return pushes.flatMap(({ targetId, disposition }) =>
    disposition.kind === "blocked" ? [] : [targetId],
  );
}

/** The battle once the area of a spell has pushed creatures, where it pushes any. */
export function battleAfterAreaPushes(
  state: BattleState,
  area: BattleSpellAreaChoice | undefined,
): BattleState {
  return area !== undefined && "creaturePushes" in area
    ? battleAfterCreaturesWereMoved(
        state,
        creaturesMovedByPushes(area.creaturePushes),
      )
    : state;
}

/** The rides whose rider has to save now or fall off. */
export function ridesOwingFallSave(state: BattleState): readonly BattleRide[] {
  return subjectIsInProgress(state)
    ? []
    : battleRides(state).filter(
        ({ rider, mount, riding }) =>
          riding.mountMoved ||
          (isProne(state, rider) && !riding.riderProneSettled) ||
          (isProne(state, mount) && !riding.mountProneSettled),
      );
}

/** The battle once the save has settled what has happened to the ride. */
export function battleWithFallSettled(
  state: BattleState,
  { rider, mount, riding }: BattleRide,
): BattleState {
  return battleWithCreature(state, {
    ...rider,
    riding: {
      ...riding,
      riderProneSettled: isProne(state, rider),
      mountProneSettled: isProne(state, mount),
      mountMoved: false,
    },
  });
}

/** The battle once a creature dropped Prone by itself, and wasn't knocked Prone. */
export function battleAfterDroppingProne(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  return battleRides(state).reduce(
    (battle, { rider, mount, riding }) =>
      rider.combatantId === actorId
        ? battleWithCreature(battle, {
            ...rider,
            riding: { ...riding, riderProneSettled: true },
          })
        : mount.combatantId === actorId
          ? battleWithCreature(battle, {
              ...rider,
              riding: { ...riding, mountProneSettled: true },
            })
          : battle,
    state,
  );
}

/**
 * The battle once a procedure is over: without the rides that have ended, and
 * with a Prone condition that has ended asking for a new save next time.
 */
export function battleWithRidesUpToDate(state: BattleState): BattleState {
  return [...state.combatants.values()].reduce((battle, { combatantId }) => {
    const creature = battle.combatants.get(combatantId);
    if (creature?.riding === undefined) return battle;
    const ride = rideOf(battle, combatantId);
    if (ride === undefined) return battleWithRiderOnFoot(battle, combatantId);
    const { rider, mount, riding } = ride;
    const riderProneSettled =
      riding.riderProneSettled && isProne(battle, rider);
    const mountProneSettled =
      riding.mountProneSettled && isProne(battle, mount);
    return riderProneSettled === riding.riderProneSettled &&
      mountProneSettled === riding.mountProneSettled
      ? battle
      : battleWithCreature(battle, {
          ...rider,
          riding: { ...riding, riderProneSettled, mountProneSettled },
        });
  }, state);
}

export function isFallSaveSubject(
  subject: BattleSubject,
): subject is Extract<
  BattleSubject,
  { readonly command: "saveToStayMounted" }
> {
  return (
    subject.tag === "runtimeCommand" && subject.command === "saveToStayMounted"
  );
}

const movesOnFoot = (subject: BattleSubject): boolean =>
  subject.tag === "runtimeCommand" &&
  (subject.command === "move" ||
    subject.command === "fixedCostMovementReplacement");

/** Why a rider's save, or its mount, keeps this subject back, or null. */
export function mountedCombatSubjectIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  if (isFallSaveSubject(subject)) return null;
  if (ridesOwingFallSave(state).length > 0) {
    return "A rider must first make its saving throw against falling off its mount.";
  }
  return movesOnFoot(subject) && rideOf(state, subject.actorId) !== undefined
    ? "A mounted creature moves with its mount, or dismounts first."
    : null;
}
