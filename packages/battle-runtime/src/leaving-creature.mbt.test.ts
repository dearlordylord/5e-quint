// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START
//
// Takes creatures out of production battles, on their own turn and on others'.
// The rules stand in turn-start-lifecycle-core.qnt, and
// battle-runtime-leaving-creature.mbt.qnt says what is left out.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  begun,
  openedPlay,
  turnEnded,
  turnStarting,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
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
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  removeBattleCombatantsRight,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { battleId, combatantId } from "./identity.ts";
import { discoverBattleActs, type AvailableBattleAct } from "./index.ts";

const MAX_STEPS = 20;
/** In few traces a round ends before a turn that never starts: 4 traces often had none. */
const TRACES = 100;
const EFFECT_ROUNDS = 10;
/** In Initiative order. */
const CREATURES = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
] as const;
type Creature = (typeof CREATURES)[number];

const driverSchema = {
  init: {},
  doDodge: {},
  doEndTurn: {},
  doStartTurn: {},
  doLeaveOnItsTurn: {},
  doLeaveOnAnothersTurn: {
    creature: mbtPickSchemas.stringLiteral(...CREATURES),
  },
} as const;

function createLeavingCreatureDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    return {
      init: () => {
        play = openedBattle();
      },
      doDodge: () => {
        play = dodged(play);
      },
      doEndTurn: () => {
        play = turnEnded(play);
      },
      doStartTurn: () => {
        play = turnStarting(play);
      },
      doLeaveOnItsTurn: () => {
        play = afterLeaving(play, acting(play));
      },
      doLeaveOnAnothersTurn: ({ creature }) => {
        play = afterLeaving(play, creature);
      },
      getState: () => projection(play),
    };
  });
}

/** Six creatures, each with an effect that lasts the same 10 rounds. */
function openedBattle(): BattlePlay {
  const session = startBattleSessionRight({
    battleId: battleId("battle:leaving-creature"),
    combatants: CREATURES.map((creature, index) =>
      characterSeed({
        combatantId: combatantId(creature),
        initiative: 20 - index,
      }),
    ),
  });
  const state = CREATURES.reduce(
    (battle: BattleState, creature) =>
      battleStateWithAllocatedEffectForTest({
        state: battle,
        ownerId: combatantId(creature),
        effect: {
          kind: "nextAttackRollBySelf",
          sourceCombatantId: combatantId(creature),
          sourceProcedureRef: battleProcedureExecutionRefForTest("lasting"),
          mode: "advantage",
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(EFFECT_ROUNDS),
          },
        },
      }),
    session.state,
  );
  return openedPlay(battleRuntimeSessionWithState(session, state));
}

const acting = ({ session }: BattlePlay): Creature =>
  stringLiteralValue(currentActorId(session.state), "acting", CREATURES);

const isDodge = ({ subject }: AvailableBattleAct) =>
  subject.tag === "action" && subject.action === "dodge";

function dodged(play: BattlePlay): BattlePlay {
  const act = discoverBattleActs(play.session).find(isDodge);
  if (act === undefined) throw new Error("Expected the Dodge action.");
  return begun(play, act);
}

function afterLeaving({ session }: BattlePlay, creature: Creature): BattlePlay {
  const state = removeBattleCombatantsRight({
    state: session.state,
    combatantIds: [combatantId(creature)],
  });
  return openedPlay(battleRuntimeSessionWithState(session, state));
}

type Projection = {
  readonly present: readonly Creature[];
  readonly acting: Creature;
  readonly round: number;
  readonly dodging: readonly Creature[];
  /** For each creature in the battle, 0 once its effect has ended. */
  readonly effectRoundsLeft: readonly number[];
  readonly offered: readonly string[];
};

function projection(play: BattlePlay): Projection {
  const { session } = play;
  const { state } = session;
  const present = [...state.combatants.values()];
  return {
    present: creatures(present.map((creature) => creature.combatantId)),
    acting: acting(play),
    round: Number(state.initiative.round),
    dodging: creatures(
      present
        .filter(({ dodging }) => dodging)
        .map((creature) => creature.combatantId),
    ),
    effectRoundsLeft: present.map(({ activeEffects }) =>
      activeEffects.reduce(
        (rounds, effect) =>
          effect.kind === "nextAttackRollBySelf" &&
          effect.expiresAt.kind === "duration"
            ? rounds + Number(effect.expiresAt.durationTicks)
            : rounds,
        0,
      ),
    ),
    offered: offeredActs(session),
  };
}

/** What the module offers, of the acts that the battle offers. */
function offeredActs(session: BattlePlay["session"]): readonly string[] {
  const acts = discoverBattleActs(session);
  const commands = acts.flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" &&
    (subject.command === "startTurn" || subject.command === "endTurn")
      ? [subject.command]
      : [],
  );
  return [...commands, ...(acts.some(isDodge) ? ["dodge"] : [])].sort();
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const battle = quintStateRecord(quintField(state, "qBattle"));
  const present = creatures(quintSet(quintField(battle, "present"), "present"));
  const roundsLeft = numberFromQuintInt(
    battle["effectRoundsLeft"],
    "effectRoundsLeft",
  );
  return {
    present,
    acting: stringLiteralField(battle, "acting", CREATURES),
    round: numberFromQuintInt(battle["round"], "round"),
    dodging: creatures(quintSet(quintField(battle, "dodging"), "dodging")),
    effectRoundsLeft: present.map(() => roundsLeft),
    offered: quintSet(quintField(state, "qOffered"), "qOffered")
      .map(String)
      .sort(),
  };
}

const creatures = (names: readonly unknown[]): readonly Creature[] =>
  CREATURES.filter((creature) => names.includes(creature));

describe("creatures that leave a battle, focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-leaving-creature.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createLeavingCreatureDriver(),
        maxSteps: MAX_STEPS,
        minimumTraces: TRACES,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
