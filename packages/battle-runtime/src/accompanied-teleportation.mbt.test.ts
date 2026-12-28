// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
// RAW trace: .references/srd-5.2.1/spells.md, "Dimension Door". The model says
// which teleports are legal and what each traveller comes out with; the driver
// plays each step through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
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
import {
  battleTablePositionId,
  type BattleFill,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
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
  },
  doTeleport: {
    distanceFeet: mbtPickSchemas.int,
    brings: mbtPickSchemas.bool,
    fromCasterFeet: mbtPickSchemas.int,
    fromDestinationFeet: mbtPickSchemas.int,
    casterSpaceBlocked: mbtPickSchemas.bool,
    companionSpaceBlocked: mbtPickSchemas.bool,
    damage: mbtPickSchemas.int,
  },
  doEndTurn: {},
  doRest: {},
} as const;

type Teleport = {
  readonly distanceFeet: number;
  readonly brings: boolean;
  readonly fromCasterFeet: number;
  readonly fromDestinationFeet: number;
  readonly casterSpaceBlocked: boolean;
  readonly companionSpaceBlocked: boolean;
  readonly damage: number;
};

/** The battle, and who arrived somewhere else in the step that led to it. */
type Played = {
  readonly play: BattlePlay;
  readonly arrived: readonly CombatantId[];
};

const openingPlay = (casterHp: number, targetHp: number): BattlePlay =>
  openedPlay(
    spellBattle({
      preparedSpells: [spellRecord("dimension_door")],
      spellSlots: SPELL_SLOTS,
      casterHp,
      casterMaxHp: MAX_HIT_POINTS,
      targetHp,
      targetMaxHp: MAX_HIT_POINTS,
    }),
  );

/** The table's answer: any traveller's blocked space blocks the arrival. */
function reported(play: BattlePlay, teleport: Teleport): BattleFill {
  const { brings, casterSpaceBlocked, companionSpaceBlocked } = teleport;
  return accompaniedTeleportationFill(
    askedHole(play, "accompaniedTeleportation"),
    {
      distanceFeet: movementFeet(teleport.distanceFeet),
      companion: brings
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
      arrival:
        casterSpaceBlocked || (brings && companionSpaceBlocked)
          ? "blocked"
          : "clear",
    },
  );
}

/** 4d6 that come to the total. */
function diceOf(total: number): readonly number[] {
  const even = Math.floor(total / 4);
  return [0, 1, 2, 3].map((die) => even + (die < total % 4 ? 1 : 0));
}

function rolled({ kind, holeId }: BattleHole, damage: number): BattleFill {
  if (kind !== "rolledDice")
    throw new Error(`Expected the blocked arrival's roll, got ${kind}.`);
  return {
    kind,
    holeId,
    value: [{ results: diceOf(damage).map(DieRollResult) }],
  };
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

/** Casts the spell, or gives up on it where the battle refuses the teleport. */
function teleported(
  play: BattlePlay,
  teleport: Teleport,
): Played & { readonly refused: boolean } {
  const asked = begun(
    play,
    spellAct({ session: play.session, spellId: "dimension_door" }),
  );
  const answer = reported(asked, teleport);
  const tried = tryAnswer(asked, answer);
  if (tried.tag === "refused")
    return { play: cancelled(tried.play), arrived: [], refused: true };
  return {
    ...(tried.play.pending === null
      ? settled(asked, answer)
      : settled(tried.play, rolled(onlyHole(tried.play), teleport.damage))),
    refused: false,
  };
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
      play: openingPlay(MAX_HIT_POINTS, MAX_HIT_POINTS),
      arrived: [],
    };
    let refused = false;
    const plays = (play: BattlePlay) => {
      played = { play, arrived: [] };
      refused = false;
    };
    return {
      init: ({ casterHitPoints, companionHitPoints }) =>
        plays(openingPlay(casterHitPoints, companionHitPoints)),
      doTeleport: (teleport) => {
        ({ refused, ...played } = teleported(played.play, teleport));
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
  const traveller = (field: string) => {
    const outcome = quintRecordField(state, field);
    return {
      hitPoints: numberFromQuintInt(
        quintRecordField(outcome, "vitals")["hitPoints"],
        "hitPoints",
      ),
      arrived: quintVariantTag(outcome["place"]) === "AtDestination",
    };
  };
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    refused: booleanField(state, "qRefused"),
    caster: traveller("qCaster"),
    companion: traveller("qCompanion"),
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
