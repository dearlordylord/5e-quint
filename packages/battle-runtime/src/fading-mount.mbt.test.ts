// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning
// RAW trace: .references/srd-5.2.1/spells.md, "Phantom Steed". A caster brings
// the steed into a fight, it or its ally rides it, and a foe strikes it. The
// model says where the steed stands in the Initiative order, who can mount it,
// which turns it gets and how long it stays; the driver plays each step through the acts that the
// battle offers.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { d20Roll } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  quintList,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attacked,
  damaged,
  order,
  settled,
} from "./find-steed.test-support.ts";
import { combatantId, discoverBattleActs, type CombatantId } from "./index.ts";
import {
  commanded,
  creature,
  mountActed,
  mountActionAct,
} from "./mounted-combat.test-support.ts";
import {
  appeared,
  dispelledSteed,
  otherId,
  phantomBattle,
  phantomId,
  phantomSteedUnitId,
  readyToAppear,
  withRoundsLeft,
} from "./phantom-steed.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";

const foeId = combatantId("fading-mount-foe");
/** The creatures by the names that the model gives them. */
const NAMES = new Map<CombatantId, string>([
  [spellCasterId, "caster"],
  [otherId, "ally"],
  [foeId, "foe"],
  [phantomId, "steed"],
]);
const nameOf = (id: CombatantId) => NAMES.get(id) ?? String(id);

/** The steed's Hit Points, all of which one blow of the foe's takes, or not. */
const STEED_HIT_POINTS = 13;

const ready = readyToAppear(
  phantomBattle({
    preparedSpells: [
      spellRecord(phantomSteedUnitId),
      spellRecord("dispel_magic"),
    ],
    statBlockTargets: [
      {
        combatantId: foeId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 10,
      },
    ],
  }),
);

const driverSchema = {
  init: {},
  doAppear: { d20: mbtPickSchemas.int, roundsLeft: mbtPickSchemas.int },
  doMount: {},
  doDismount: {},
  doDirect: {},
  doStrikeSteed: { kills: mbtPickSchemas.bool },
  doDispel: {},
  doEndTurn: {},
  doRoundsPass: { rounds: mbtPickSchemas.int },
} as const;

/** The foe's hit, of 3 damage, on a steed with all its Hit Points or with 3. */
function steedStruck({ session }: BattlePlay, kills: boolean): BattlePlay {
  const struck = damaged(session, phantomId, kills ? 3 : STEED_HIT_POINTS);
  return openedPlay(
    kills
      ? attacked(struck, foeId, phantomId, 1, "ordinaryDamage")
      : attacked(struck, foeId, phantomId, 1),
  );
}

/** A turn that would have been the steed's, had it not just gone, is to start. */
function turnPassed(play: BattlePlay): BattlePlay {
  const ended = commanded(play, "endTurn");
  return commandAct(ended, "startTurn") === undefined
    ? ended
    : commanded(ended, "startTurn");
}

function roundsPassed(play: BattlePlay, rounds: number): BattlePlay {
  let current = play;
  for (let left = rounds; left > 0; ) {
    current = turnPassed(current);
    if (currentActorId(current.session.state) === spellCasterId) left -= 1;
  }
  return current;
}

const createFadingMountDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openedPlay(ready);
    return {
      init: () => {
        play = openedPlay(ready);
      },
      doAppear: ({ d20, roundsLeft }) => {
        const steed = appeared(play.session, { initiativeD20: d20Roll(d20) });
        play = withRoundsLeft(openedPlay(settled(steed)), roundsLeft);
      },
      doMount: () => {
        play = commanded(play, "mountCreature");
      },
      doDismount: () => {
        play = commanded(play, "dismount");
      },
      doDirect: () => {
        play = mountActed(play, "dash");
      },
      doStrikeSteed: ({ kills }) => {
        play = steedStruck(play, kills);
      },
      doDispel: () => {
        play = dispelledSteed(play);
      },
      doEndTurn: () => {
        play = turnPassed(play);
      },
      doRoundsPass: ({ rounds }) => {
        play = roundsPassed(play, rounds);
      },
      getState: () => projection(play),
    };
  });

function projection(play: BattlePlay) {
  const { session } = play;
  const steed = session.state.combatants.get(phantomId);
  const rider = [...session.state.combatants.values()].find(
    ({ riding }) => riding?.mountId === phantomId,
  );
  return {
    order: order(session).map((id) => ({
      id: nameOf(id),
      count: Number(creature(play, id).initiative),
    })),
    turnOf: nameOf(currentActorId(session.state)),
    stay: steed === undefined ? null : stayOf(play),
    steedDead: steed === undefined ? null : zeroHpLifecycleIsTerminal(steed),
    rider: rider === undefined ? "nobody" : nameOf(rider.combatantId),
    mountOffered: commandAct(play, "mountCreature") !== undefined,
    directOffered: mountActionAct(play, "dash") !== undefined,
    steedActsForItself: discoverBattleActs(session).some(
      ({ subject }) =>
        subject.tag === "action" && subject.actorId === phantomId,
    ),
  };
}

/** How many more rounds start before the spell is over, or the steed gone. */
function stayOf(play: BattlePlay) {
  const { activeEffects, summoning } = creature(play, phantomId);
  const spell = activeEffects.find(
    (effect) => effect.kind === "spellBroughtCreature",
  );
  return {
    lasting: spell === undefined ? null : Number(spell.expiresAt.durationTicks),
    fading:
      summoning?.fading === undefined
        ? null
        : summoning.fading.goneInRound - play.session.state.initiative.round,
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const stay = quintVariantTag(state["qStay"]);
  const rounds =
    stay === "Gone" ? null : Number(quintVariantValue(state["qStay"], stay));
  return {
    order: quintList(state["qOrder"], "qOrder").map((place) => {
      const { id, count } = quintStateRecord(place);
      return { id: String(id), count: Number(count) };
    }),
    turnOf: String(state["qTurnOf"]),
    stay:
      rounds === null
        ? null
        : {
            lasting: stay === "Lasting" ? rounds : null,
            fading: stay === "Fading" ? rounds : null,
          },
    steedDead: stay === "Gone" ? null : booleanField(state, "qSteedDead"),
    rider: String(state["qRider"]),
    mountOffered: booleanField(state, "qMountOffered"),
    directOffered: booleanField(state, "qDirectOffered"),
    steedActsForItself: booleanField(state, "qSteedActsForItself"),
  };
}

it(
  "a steed that fades follows the model of a mount that a spell brings",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-fading-mount.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createFadingMountDriver(),
      maxSteps: 16,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
