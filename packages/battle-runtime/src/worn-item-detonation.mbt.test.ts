// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt magic-item.worn-thrown-detonation
// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// RAW trace: .references/srd-5.2.1/magic-items.md, "Necklace of Fireballs".
// The model says how many charges the wearer can throw, whom the detonation
// reaches past a Resilient Sphere, an Antimagic Field or Gaseous Form, and what
// one roll deals to each creature; the driver throws them as a table does.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  areaFill,
  beadsLeft,
  farId,
  nearId,
  necklaceSession,
  throwOf,
  throwerId,
  throws,
  withAntimagicField,
} from "./battle-reducer/worn-item-detonation.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { damageRollFillWithGroups } from "./battle-runtime.test-support.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import type { BattleRuntimeSession, CombatantId } from "./index.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

/** By the names the model gives them. */
const CREATURES = [
  ["wearer", throwerId],
  ["near", nearId],
  ["far", farId],
] as const;
/** The totals of the model's saves. */
const SAVED = 15;
const FAILED = 14;
const HIT_POINTS = { currentHp: 1000, maxHp: 1000 };

const driverSchema = {
  init: {
    charges: mbtPickSchemas.int,
    spell: mbtPickSchemas.stringLiteral(
      "none",
      "gaseousForm",
      "antimagicField",
      "resilientSphere",
    ),
    spellOn: mbtPickSchemas.stringLiteral("wearer", "near"),
  },
  doThrow: {
    count: mbtPickSchemas.int,
    affected: mbtPickSchemas.unknown,
    face: mbtPickSchemas.int,
    saved: mbtPickSchemas.unknown,
  },
  doNextRound: {},
} as const;

const SPELLS = {
  none: (session) => session,
  gaseousForm: (session, id) =>
    battleRuntimeSessionWithState(
      session,
      withMistCloudForm(session.state, id),
    ),
  antimagicField: withAntimagicField,
  resilientSphere: (session, id) =>
    battleRuntimeSessionWithState(
      session,
      withEnclosingBarrier(session.state, id),
    ),
} satisfies Record<
  string,
  (session: BattleRuntimeSession, id: CombatantId) => BattleRuntimeSession
>;

const openingSession = (beads: number) =>
  necklaceSession({
    beads,
    thrower: HIT_POINTS,
    near: HIT_POINTS,
    far: HIT_POINTS,
  });

const named = (raw: unknown, field: string) => {
  const names = quintSet(raw, field);
  return CREATURES.filter(([name]) => names.includes(name));
};

/** Rolls the dice that the question names, each showing the same face. */
function damaged(play: BattlePlay, face: number): BattlePlay {
  const hole = askedHole(play, "rolledDice");
  const dice = Number(/\((\d+)d6 fire\)$/.exec(hole.label)?.[1]);
  return answered(
    play,
    damageRollFillWithGroups(hole, [Array.from({ length: dice }, () => face)]),
  );
}

const createWornItemDetonationDriver = () =>
  defineDriver(driverSchema, () => {
    let play: BattlePlay = openedPlay(openingSession(1));
    return {
      init: ({ charges, spell, spellOn }) => {
        const target = spellOn === "wearer" ? throwerId : nearId;
        play = openedPlay(SPELLS[spell](openingSession(charges), target));
      },
      doThrow: ({ count, affected, face, saved }) => {
        const asked = begun(play, throwOf(play.session, count).act);
        const hole = askedHole(asked, "savingThrowOutcome");
        if (hole.dc?.kind !== "fixed") throw new Error("Expected a fixed DC.");
        const dc = Number(hole.dc.dc);
        const savedNames = quintSet(saved, "saved");
        const creatures = named(affected, "affected");
        const landed = answered(
          asked,
          areaFill(
            hole,
            creatures.map(([name, id]) => [
              id,
              (savedNames.includes(name) ? SAVED : FAILED) >= dc,
            ]),
          ),
        );
        // An area without creatures needs no damage roll.
        play = creatures.length === 0 ? landed : damaged(landed, face);
      },
      doNextRound: () => {
        do play = turnEnded(play);
        while (currentActorId(play.session.state) !== throwerId);
      },
      getState: () => projection(play),
    };
  });

function projection({ session }: BattlePlay) {
  const { state } = session;
  const offered = throws(session);
  return {
    charges: beadsLeft(state),
    magicAvailable: canSpendAction(state.currentTurnResources, "magic"),
    offered: offered.map(({ subject }) => Number(subject.charges)),
    reached: offered.map(({ hole }) =>
      CREATURES.flatMap(([name, id]) =>
        "targetIds" in hole && hole.targetIds.includes(id) ? [name] : [],
      ),
    ),
    hitPoints: CREATURES.map(([, id]) =>
      Number(requireCombatant(state, id).hp),
    ),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const item = quintRecordField(state, "qItem");
  const creatures = state["qCreatures"];
  if (!(creatures instanceof Map)) throw new Error("Expected the creatures.");
  const offered = quintSet(state["qOffered"], "qOffered")
    .map((count) => numberFromQuintInt(count, "qOffered"))
    .sort((left, right) => left - right);
  const reached = named(state["qReached"], "qReached").map(([name]) => name);
  return {
    charges: numberFromQuintInt(item["charges"], "charges"),
    magicAvailable: booleanField(item, "magicActionAvailable"),
    offered,
    // Each offered throw lists the creatures that the detonation reaches.
    reached: offered.map(() => reached),
    hitPoints: CREATURES.map(([name]) =>
      numberFromQuintInt(
        quintStateRecord(creatures.get(name))["hitPoints"],
        "hitPoints",
      ),
    ),
  };
}

it(
  "charges thrown from a worn item follow the detonation model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-worn-item-detonation.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createWornItemDetonationDriver(),
      maxSteps: 8,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
