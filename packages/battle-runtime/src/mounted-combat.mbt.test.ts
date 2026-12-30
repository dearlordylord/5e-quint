// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.MOUNTED_COMBAT
// RAW trace: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat", and
// spells.md, "Find Steed". A Small caster rides its steed beside a second spellcaster
// that shoves them, pushes both with Thunderwave, or casts Command, Gaseous Form
// or Resilient Sphere on one of them, turns the steed into a Hyena with Polymorph, or takes one along with Dimension
// Door, while the caster may have a movement readied and may vanish by Blink. The
// model says what each step does; the driver plays it through the acts that the
// battle offers.
import {
  hasCondition,
  removeCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import { creatureIsMistCloud } from "./active-effect/mist-cloud-form.ts";
import { playedThrough, type BattlePlay } from "./battle-play.test-support.ts";
import { combatantIsOnEtherealPlane } from "./battle-reducer/away-from-battlefield.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { creatureIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { shoveOutcomeFill, targetFill } from "./battle-runtime.test-support.ts";
import type { BattleMountAction } from "./battle-subjects.ts";
import { actOf, steedId } from "./find-steed.test-support.ts";
import {
  battleTablePositionId,
  discoverBattleActs,
  type BattleRuntimeCommand,
} from "./index.ts";
import {
  HYENA,
  blinkingBesideSteedAndCaster,
  broughtAlong,
  commanded,
  commandedToHalt,
  creature,
  enclosed,
  isProne,
  isRiding,
  mountActed,
  movementReadied,
  readiedMovementOf,
  readiedMovementReleased,
  riderId,
  steedMadeBeast,
  thunderwaved,
  turnedToMist,
  withCondition,
  withCreature,
} from "./mounted-combat.test-support.ts";
import { formOf } from "./polymorph.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";

const TURNS = {
  [riderId]: "RidersTurn",
  [steedId]: "MountsPlace",
  [spellTargetId]: "FoesTurn",
};

const driverSchema = {
  init: {},
  doMount: {},
  doDismount: {},
  doMoveMount: { feet: mbtPickSchemas.int },
  doStandMount: {},
  doDirectMount: { choice: mbtPickSchemas.unknown },
  doRiderDropsProne: {},
  doRiderStands: {},
  doChangeIncapacitated: {},
  doShove: { shovesRider: mbtPickSchemas.bool, prone: mbtPickSchemas.bool },
  doPushBoth: {},
  doCompelMount: {},
  doBecomeMistyCloud: { riderDoes: mbtPickSchemas.bool },
  doEnclose: { enclosesRider: mbtPickSchemas.bool },
  doEndEnclosure: {},
  doMountBecomesBeast: {},
  doMountTurnsBack: {},
  doTeleportAlong: { takesRider: mbtPickSchemas.bool },
  doReadyMovement: {},
  doReleaseMovement: { feet: mbtPickSchemas.int },
  doMountDropsProne: {},
  doSave: { total: mbtPickSchemas.int },
  doEndTurn: { vanishes: mbtPickSchemas.bool },
} as const;

const MOUNT_ACTION_OF: Readonly<Record<string, BattleMountAction>> = {
  Dash: "dash",
  Disengage: "disengage",
  Dodge: "dodge",
};

function mountActionOf(choice: unknown): BattleMountAction {
  const tag = quintVariantTag(choice);
  const action = MOUNT_ACTION_OF[tag];
  if (action === undefined) throw new Error(`The model chooses ${tag}.`);
  return action;
}

/** The foe's Shove, whose target fails its saving throw. */
function shoved(
  play: BattlePlay,
  shovesRider: boolean,
  prone: boolean,
): BattlePlay {
  const targetId = shovesRider ? riderId : steedId;
  const act = actOf(
    play.session,
    ({ subject }) => subject.tag === "action" && subject.action === "shove",
  );
  return playedThrough(play, act, (hole) =>
    hole.kind === "targetChoice"
      ? targetFill(hole, targetId)
      : shoveOutcomeFill(hole, {
          succeeded: false,
          withoutRoll: true,
          failedEffect: prone
            ? { kind: "prone" }
            : {
                kind: "pushAway",
                disposition: {
                  kind: "pushed",
                  distanceFeet: movementFeet(5),
                  destinationId: battleTablePositionId("shoved"),
                  provokesOpportunityAttacks: false,
                },
              },
        }),
  );
}

const withIncapacitatedChanged = (play: BattlePlay): BattlePlay =>
  isIncapacitated(play)
    ? withCreature(play, riderId, (rider) =>
        battleCreatureStateWithKnockOutPreservedConditions(
          rider,
          removeCondition(rider.standaloneConditions, "incapacitated"),
        ),
      )
    : withCondition(play, riderId, "incapacitated");

const isIncapacitated = (play: BattlePlay) =>
  hasCondition(creature(play, riderId).standaloneConditions, "incapacitated");

const createMountedCombatDriver = () =>
  defineDriver(driverSchema, () => {
    let play = blinkingBesideSteedAndCaster();
    const commands = (command: BattleRuntimeCommand) => () => {
      play = commanded(play, command);
    };
    return {
      init: () => {
        play = blinkingBesideSteedAndCaster();
      },
      doMount: commands("mountCreature"),
      doDismount: commands("dismount"),
      doMoveMount: ({ feet }) => {
        play = commanded(play, "moveMount", { feet });
      },
      doStandMount: commands("standMountFromProne"),
      doDirectMount: ({ choice }) => {
        play = mountActed(play, mountActionOf(choice));
      },
      doRiderDropsProne: commands("dropProne"),
      doRiderStands: commands("standFromProne"),
      doChangeIncapacitated: () => {
        play = withIncapacitatedChanged(play);
      },
      doShove: ({ shovesRider, prone }) => {
        play = shoved(play, shovesRider, prone);
      },
      doPushBoth: () => {
        play = thunderwaved(play, [riderId, steedId]);
      },
      doBecomeMistyCloud: ({ riderDoes }) => {
        play = turnedToMist(play, riderDoes ? riderId : steedId);
      },
      doEnclose: ({ enclosesRider }) => {
        play = enclosed(play, enclosesRider ? riderId : steedId);
      },
      doEndEnclosure: commands("endConcentration"),
      doMountBecomesBeast: () => {
        play = steedMadeBeast(play);
      },
      doMountTurnsBack: commands("endConcentration"),
      doTeleportAlong: ({ takesRider }) => {
        play = broughtAlong(play, takesRider ? riderId : steedId);
      },
      doReadyMovement: () => {
        play = movementReadied(play);
      },
      doReleaseMovement: ({ feet }) => {
        play = readiedMovementReleased(play, feet);
      },
      doCompelMount: () => {
        play = commandedToHalt(play, steedId);
      },
      doMountDropsProne: commands("dropProne"),
      doSave: ({ total }) => {
        play = commanded(play, "saveToStayMounted", { total });
      },
      doEndTurn: ({ vanishes }) => {
        play = commanded(play, "endTurn", { vanishes });
      },
      getState: () => projection(play),
    };
  });

/**
 * The mount's movement and Disengage count on its rider's turn alone, and the
 * rider's movement too, while it isn't a misty cloud with a Speed of its own or
 * enclosed without room to move.
 */
function projection(play: BattlePlay) {
  const { state } = play.session;
  const turn = TURNS[currentActorId(state)];
  const directed =
    turn === "RidersTurn" && creature(play, steedId).turnAsMount !== undefined;
  const movementLeft = (id: typeof riderId) =>
    Number(battleMovementBudgetForActor(state, id).remainingFeet);
  const isMisty = (id: typeof riderId) =>
    creatureIsMistCloud(creature(play, id));
  const isEnclosed = (id: typeof riderId) =>
    creatureIsEnclosed(creature(play, id));
  return {
    turn,
    mounted: isRiding(play),
    riderProne: isProne(play, riderId),
    riderMisty: isMisty(riderId),
    mountMisty: isMisty(steedId),
    riderEnclosed: isEnclosed(riderId),
    riderVanished: combatantIsOnEtherealPlane(creature(play, riderId)),
    mountEnclosed: isEnclosed(steedId),
    mountIsBeast: formOf(play.session, steedId) === HYENA,
    riderMovementLeft:
      turn === "RidersTurn" && !isMisty(riderId) && !isEnclosed(riderId)
        ? movementLeft(riderId)
        : null,
    mountProne: isProne(play, steedId),
    mountDodging: creature(play, steedId).dodging,
    mountDisengaged: directed
      ? creature(play, steedId).turnAsMount?.disengaged
      : null,
    mountMovementLeft: directed ? movementLeft(steedId) : null,
    offers: offersOf(play),
  };
}

function offersOf(play: BattlePlay) {
  const { session } = play;
  const acts = discoverBattleActs(session);
  const offers = (command: BattleRuntimeCommand) =>
    acts.some(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === command,
    );
  return {
    mount: offers("mountCreature"),
    dismount: offers("dismount"),
    moveMount: offers("moveMount"),
    standMount: offers("standMountFromProne"),
    directMount: offers("directMount"),
    save: offers("saveToStayMounted"),
    mountActsForItself: acts.some(
      ({ subject }) => subject.tag === "action" && subject.actorId === steedId,
    ),
    readiedMovementFeet: readiedFeetOf(play),
  };
}

/** Left out for a misty cloud, which has a Speed of its own. */
const readiedFeetOf = (play: BattlePlay): number =>
  creatureIsMistCloud(creature(play, riderId))
    ? 0
    : Number(readiedMovementOf(play)?.movement.movementBudgetFeet ?? 0);

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const pair = quintRecordField(state, "qPair");
  const rider = quintRecordField(pair, "rider");
  const mount = quintRecordField(pair, "mount");
  const offers = quintRecordField(state, "qOffers");
  const turn = quintVariantTag(state["qTurn"]);
  const ridersTurn = turn === "RidersTurn";
  const directed =
    ridersTurn && quintVariantTag(mount["ridersTurn"]) === "Directed";
  return {
    turn,
    mounted: quintVariantTag(pair["seat"]) === "Mounted",
    riderProne: booleanField(rider, "prone"),
    riderMisty: booleanField(rider, "mistyCloud"),
    mountMisty: booleanField(mount, "mistyCloud"),
    riderEnclosed: booleanField(rider, "enclosed"),
    riderVanished: booleanField(rider, "vanished"),
    mountEnclosed: booleanField(mount, "enclosed"),
    mountIsBeast: booleanField(mount, "beast"),
    riderMovementLeft:
      ridersTurn &&
      !booleanField(rider, "mistyCloud") &&
      !booleanField(rider, "enclosed")
        ? Number(rider["movementLeftFeet"])
        : null,
    mountProne: booleanField(mount, "prone"),
    mountDodging: booleanField(mount, "dodging"),
    mountDisengaged: directed ? booleanField(mount, "disengaged") : null,
    mountMovementLeft: directed ? Number(mount["movementLeftFeet"]) : null,
    offers: {
      mount: booleanField(offers, "mount"),
      dismount: booleanField(offers, "dismount"),
      moveMount: booleanField(offers, "moveMount"),
      standMount: booleanField(offers, "standMount"),
      directMount: booleanField(offers, "directMount"),
      save: booleanField(offers, "save"),
      mountActsForItself: booleanField(offers, "mountActsForItself"),
      readiedMovementFeet: Number(offers["readiedMovementFeet"]),
    },
  };
}

it(
  "a caster on its steed follows the mounted combat model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-mounted-combat.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createMountedCombatDriver(),
      maxSteps: 24,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
