// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
//
// Plays Magic Circle in production battles. The rules stand in
// spell-creature-type-warded-area-core.qnt, and
// battle-runtime-creature-type-warded-area.mbt.qnt says what is left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { creatureTypeWardedAreas } from "./battle-reducer/creature-type-warded-area.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  beastId,
  fiendId,
  hindered,
  reportInside,
  settled,
  wardBattle,
  withState,
  withWard,
} from "./creature-type-warded-area.test-support.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import {
  attackRollFill,
  attackTargetFill,
  statBlockAttackAct,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { savingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 16;
const CREATURES = ["caster", "friend", "fiend", "beast"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = {
  caster: spellCasterId,
  friend: spellTargetId,
  fiend: fiendId,
  beast: beastId,
} as const;
const DIRECTIONS = ["keepsOut", "keepsIn"] as const;
const ROLLS = ["none", "normal", "disadvantage"] as const;

const driverSchema = {
  init: {
    direction: mbtPickSchemas.stringLiteral(...DIRECTIONS),
    slotLevel: mbtPickSchemas.int,
    late: mbtPickSchemas.bool,
    inside: mbtPickSchemas.unknown,
  },
  doReport: { inside: mbtPickSchemas.unknown },
  doCross: {
    name: mbtPickSchemas.stringLiteral(...CREATURES),
    saved: mbtPickSchemas.bool,
  },
  doAttack: { target: mbtPickSchemas.stringLiteral(...CREATURES) },
  doEndTurn: {},
} as const;

function createWardedAreaDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedPlay(wardBattle());
    let lastRoll: string = "none";
    return {
      init: ({ direction, slotLevel, late, inside }) => {
        const warded = withWard(
          wardBattle(),
          { direction, insideIds: idsOf(inside) },
          Number(slotLevel) === 5 ? 5 : 3,
        );
        play = openedPlay(late ? inItsLastRounds(warded) : warded);
        lastRoll = "none";
      },
      doReport: ({ inside }) => {
        play = openedPlay(settled(reportInside(play.session, idsOf(inside))));
        lastRoll = "none";
      },
      doCross: ({ name, saved }) => {
        play = afterCrossing(play, name, saved);
        lastRoll = "none";
      },
      doAttack: ({ target }) => {
        const attack = afterAttack(play, target);
        play = attack.play;
        lastRoll = attack.roll;
      },
      doEndTurn: () => {
        const act = commandAct(play, "endTurn");
        if (act === undefined) throw new Error("Expected the turn to end.");
        play = begun(play, act);
        lastRoll = "none";
      },
      getState: () => projection(play, lastRoll),
    };
  });
}

/** The same turn, with two rounds of the circle left. */
function inItsLastRounds(session: BattleRuntimeSession): BattleRuntimeSession {
  let { combatants } = session.state;
  for (let left = roundsLeft(session.state); left > 2; left -= 1)
    combatants = tickDurationEffects(combatants).value;
  return withState(session, { ...session.state, combatants });
}

const idsOf = (raw: unknown) =>
  creatures(raw).map((name) => CREATURE_IDS[name]);

function creatureOf(id: string): Creature {
  const creature = CREATURES.find((name) => CREATURE_IDS[name] === id);
  if (creature === undefined) throw new Error(`Unexpected creature: ${id}.`);
  return creature;
}

/** The saves to cross that the battle offers now, whoever's turn it is. */
const crossings = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" &&
    act.subject.command === "creatureTypeWardedAreaCrossingSave"
      ? [{ act, name: creatureOf(act.subject.actorId) }]
      : [],
  );

function afterCrossing(
  play: BattlePlay,
  name: Creature,
  succeeded: boolean,
): BattlePlay {
  const offered = crossings(play).find((crossing) => crossing.name === name);
  if (offered === undefined) throw new Error(`Expected ${name}'s save.`);
  const asked = begun(play, offered.act);
  return answered(
    asked,
    savingThrowOutcomeFill(askedHole(asked, "savingThrowOutcome"), [
      { targetId: CREATURE_IDS[name], succeeded, withoutRoll: true },
    ]),
  );
}

/** The acting creature's Scimitar misses the target. */
function afterAttack(play: BattlePlay, target: Creature) {
  const attackerId = currentActorId(play.session.state);
  const chosen = begun(
    play,
    statBlockAttackAct(play.session, attackerId, "Scimitar"),
  );
  const rolled = answered(
    chosen,
    attackTargetFill(
      askedHole(chosen, "targetChoice"),
      attackerId,
      CREATURE_IDS[target],
    ),
  );
  const hole = askedHole(rolled, "attackRoll");
  // The question names the mode only when it asks for two dice.
  const roll = hole.rollMode ?? "normal";
  return {
    roll,
    play: answered(
      rolled,
      attackRollFill(hole, { total: 1, naturalD20: 1, rollMode: roll }),
    ),
  };
}

const roundsLeft = (state: BattleState): number =>
  creatureTypeWardedAreas(state).reduce(
    (rounds, { expiresAt }) => rounds + Number(expiresAt.durationTicks),
    0,
  );

type Projection = {
  readonly acting: Creature;
  readonly roundsLeft: number;
  readonly inside: readonly Creature[];
  readonly barred: readonly Creature[];
  readonly hinders: readonly string[];
  readonly lastRoll: string;
};

const inOrder = (names: readonly Creature[]) =>
  CREATURES.filter((creature) => names.includes(creature));
const hindersText = (source: Creature, target: Creature) =>
  `${source} against ${target}`;

/** The circle does all of it or nothing, and never stops the Prone condition. */
function isHindered(
  session: BattleRuntimeSession,
  source: Creature,
  target: Creature,
): boolean {
  const { charmed, ...others } = hindered(
    session,
    CREATURE_IDS[source],
    CREATURE_IDS[target],
  );
  expect(others).toEqual({
    frightened: charmed,
    prone: false,
    possession: charmed ? "prevented" : "unprevented",
  });
  return charmed;
}

function projection(play: BattlePlay, lastRoll: string): Projection {
  const { state } = play.session;
  return {
    acting: creatureOf(currentActorId(state)),
    roundsLeft: roundsLeft(state),
    inside: inOrder(
      creatureTypeWardedAreas(state).flatMap(({ insideIds }) =>
        insideIds.map(creatureOf),
      ),
    ),
    barred: inOrder(crossings(play).map(({ name }) => name)),
    hinders: CREATURES.flatMap((source) =>
      CREATURES.filter(
        (target) =>
          target !== source && isHindered(play.session, source, target),
      ).map((target) => hindersText(source, target)),
    ).sort(),
    lastRoll,
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  return {
    acting: stringLiteralField(state, "qActing", CREATURES),
    roundsLeft: numberFromQuintInt(
      quintField(state, "qRoundsLeft"),
      "qRoundsLeft",
    ),
    inside: creatures(quintField(state, "qInside")),
    barred: creatures(quintField(state, "qBarred")),
    hinders: quintSet(quintField(state, "qHinders"), "qHinders")
      .map((entry) => quintStateRecord(entry))
      .map((pair) =>
        hindersText(
          stringLiteralField(pair, "source", CREATURES),
          stringLiteralField(pair, "target", CREATURES),
        ),
      )
      .sort(),
    lastRoll: stringLiteralField(state, "qLastRoll", ROLLS),
  };
}

const creatures = (raw: unknown): readonly Creature[] =>
  inOrder(
    quintSet(raw, "creatures").map((name) =>
      stringLiteralValue(name, "creature", CREATURES),
    ),
  );

describe("creature-type warded area focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-creature-type-warded-area.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createWardedAreaDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
