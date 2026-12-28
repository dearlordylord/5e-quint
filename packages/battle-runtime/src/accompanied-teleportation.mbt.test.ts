// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
// RAW trace: .references/srd-5.2.1/spells.md, "Dimension Door" and "Warding
// Bond", and rules-glossary.md, "Simultaneous Effects". The model says which
// teleports are legal and what each traveller comes out with, whoever takes a
// blocked arrival's damage first; the driver plays each step through the acts
// that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  askedHole,
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  submitToBattle,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import {
  battleTablePositionId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import { withState } from "./revivify.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  accompaniedTeleportationFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** In Initiative order: the model names a creature by its place in it. */
const CREATURES = [spellCasterId, spellTargetId] as const;
/** One for each casting that a trace has room for: 6, one every 3 steps. */
const SPELL_SLOTS = [
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: 3 },
] as const;
const MAX_HIT_POINTS = 200;

const driverSchema = {
  init: {
    casterHitPoints: mbtPickSchemas.int,
    companionHitPoints: mbtPickSchemas.int,
    bonded: mbtPickSchemas.bool,
  },
  doTeleport: {
    distanceFeet: mbtPickSchemas.int,
    brings: mbtPickSchemas.bool,
    casterSpaceBlocked: mbtPickSchemas.bool,
    companionSpaceBlocked: mbtPickSchemas.bool,
    companionFirst: mbtPickSchemas.bool,
    damage: mbtPickSchemas.int,
  },
  doRefusedTeleport: {
    distanceFeet: mbtPickSchemas.int,
    brings: mbtPickSchemas.bool,
    fromCasterFeet: mbtPickSchemas.int,
    fromDestinationFeet: mbtPickSchemas.int,
  },
  doEndTurn: {},
  doRest: {},
} as const;

type Teleport = {
  readonly distanceFeet: number;
  readonly brings: boolean;
  readonly fromCasterFeet: number;
  readonly fromDestinationFeet: number;
  readonly arrival: "clear" | "blocked";
};
type BlockedArrival = {
  readonly damage: number;
  readonly companionFirst: boolean;
};

/** The battle, and who arrived somewhere else in the step that led to it. */
type Played = {
  readonly play: BattlePlay;
  readonly arrived: readonly CombatantId[];
};

function openingPlay(
  casterHp: number,
  targetHp: number,
  bonded: boolean,
): BattlePlay {
  const session = spellBattle({
    preparedSpells: [spellRecord("dimension_door")],
    spellSlots: SPELL_SLOTS,
    casterHp,
    casterMaxHp: MAX_HIT_POINTS,
    targetHp,
    targetMaxHp: MAX_HIT_POINTS,
  });
  return openedPlay(bonded ? withWardingBond(session) : session);
}

/** The caster's bond on its companion, which outlasts any trace. */
const withWardingBond = (session: BattleRuntimeSession) =>
  withState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: spellTargetId,
      effect: {
        kind: "linkedDefenseResistanceDamageShare",
        sourceProcedureRef: battleProcedureExecutionRefForTest("bond"),
        sourceCombatantId: spellCasterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      },
    }),
  );

function reported(play: BattlePlay, teleport: Teleport): BattleFill {
  return accompaniedTeleportationFill(
    askedHole(play, "accompaniedTeleportation"),
    {
      distanceFeet: movementFeet(teleport.distanceFeet),
      companion: teleport.brings
        ? {
            combatantId: spellTargetId,
            disposition: "willing",
            distanceFromCasterFeet: movementFeet(teleport.fromCasterFeet),
            destinationId: battleTablePositionId("companion-destination"),
            distanceFromDestinationFeet: movementFeet(
              teleport.fromDestinationFeet,
            ),
            magicSuppressionTransit: [],
          }
        : null,
      arrival: teleport.arrival,
    },
  );
}

/** 4d6 that come to the total. */
function diceOf(total: number): readonly number[] {
  const even = Math.floor(total / 4);
  return [0, 1, 2, 3].map((die) => even + (die < total % 4 ? 1 : 0));
}

/** The table's answer to what a blocked arrival asks. */
function blockedAnswer(
  hole: BattleHole,
  { damage, companionFirst }: BlockedArrival,
): BattleFill {
  switch (hole.kind) {
    case "rolledDice":
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: [{ results: diceOf(damage).map(DieRollResult) }],
      };
    case "simultaneousDamageOrder":
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          damagedIds: companionFirst
            ? [spellTargetId, spellCasterId]
            : [spellCasterId, spellTargetId],
        },
      };
    default:
      throw new Error(`Unexpected question: ${hole.kind}.`);
  }
}

/** Sends the answer that ends the spell, and reads who arrived from its result. */
function settled({ session, pending }: BattlePlay, fill: BattleFill): Played {
  if (pending === null) throw new Error("Expected the spell to ask something.");
  const { transaction, subject } = pending;
  const result = submitToBattle(session, transaction, {
    kind: "ordinarySubject",
    subject,
    fills: [fill],
  });
  if (result.tag !== "settled")
    throw new Error(`Expected the spell to be over, got ${result.tag}.`);
  return {
    play: openedPlay(result.session),
    arrived: (result.resolution.teleports ?? []).flatMap((teleport) =>
      teleport.kind === "accompaniedTeleportation"
        ? [teleport.travellerId]
        : [],
    ),
  };
}

const cast = (play: BattlePlay): BattlePlay =>
  begun(play, spellAct({ session: play.session, spellId: "dimension_door" }));

/** Casts the spell, and answers what it asks until it is over. */
function teleported(
  play: BattlePlay,
  teleport: Teleport,
  blocked: BlockedArrival,
): Played {
  let asked = cast(play);
  let fill = reported(asked, teleport);
  for (;;) {
    const tried = tryAnswer(asked, fill);
    if (tried.tag === "refused")
      throw new Error("Expected the battle to take the answer.");
    if (tried.play.pending === null) return settled(asked, fill);
    asked = tried.play;
    fill = blockedAnswer(onlyHole(asked), blocked);
  }
}

/** Tries the teleport, and gives up on the spell once the battle refuses. */
function refusedTeleport(play: BattlePlay, teleport: Teleport): BattlePlay {
  const asked = cast(play);
  const tried = tryAnswer(asked, reported(asked, teleport));
  if (tried.tag !== "refused")
    throw new Error("Expected the battle to refuse the teleport.");
  return cancelled(tried.play);
}

function turnEnded(play: BattlePlay): BattlePlay {
  const endTurn = commandAct(play, "endTurn");
  if (endTurn === undefined)
    throw new Error("Expected the battle to offer the end of the turn.");
  return playedThrough(play, endTurn, ({ kind }) => {
    throw new Error(`Unexpected question: ${kind}.`);
  });
}

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let played: Played = {
      play: openingPlay(MAX_HIT_POINTS, MAX_HIT_POINTS, false),
      arrived: [],
    };
    let refused = false;
    const plays = (play: BattlePlay) => {
      played = { play, arrived: [] };
      refused = false;
    };
    return {
      init: ({ casterHitPoints, companionHitPoints, bonded }) =>
        plays(openingPlay(casterHitPoints, companionHitPoints, bonded)),
      doTeleport: ({
        distanceFeet,
        brings,
        damage,
        companionFirst,
        ...space
      }) => {
        played = teleported(
          played.play,
          {
            distanceFeet,
            brings,
            fromCasterFeet: 5,
            fromDestinationFeet: 5,
            // Any traveller's blocked space blocks the arrival.
            arrival:
              space.casterSpaceBlocked ||
              (brings && space.companionSpaceBlocked)
                ? "blocked"
                : "clear",
          },
          { damage, companionFirst },
        );
        refused = false;
      },
      doRefusedTeleport: (teleport) => {
        plays(refusedTeleport(played.play, { ...teleport, arrival: "clear" }));
        refused = true;
      },
      doEndTurn: () => plays(turnEnded(played.play)),
      doRest: () => undefined,
      getState: () => projection(played, refused),
    };
  });

function projection(
  { play, arrived }: Played,
  refused: boolean,
): ReturnType<typeof normalizeQuintState> {
  const { state } = play.session;
  const [caster, companion] = CREATURES.map((id) => ({
    hitPoints: Number(requireCombatant(state, id).hp),
    arrived: arrived.includes(id),
  }));
  return {
    turnOf: CREATURES.findIndex((id) => id === currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    refused,
    caster,
    companion,
  };
}

function normalizeQuintState(raw: unknown) {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const travellers = quintRecordField(state, "qTravellers");
  const traveller = (vitals: string, place: string) => ({
    hitPoints: numberFromQuintInt(
      quintRecordField(travellers, vitals)["hitPoints"],
      "hitPoints",
    ),
    arrived: quintVariantTag(state[place]) === "AtDestination",
  });
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    refused: booleanField(state, "qRefused"),
    caster: traveller("caster", "qCasterPlace"),
    companion: traveller("companion", "qCompanionPlace"),
  };
}

it(
  "Dimension Door's teleports, refusals and blocked arrivals follow the model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-accompanied-teleportation.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver(),
      maxSteps: 16,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
