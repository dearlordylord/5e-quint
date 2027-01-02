// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt magic-item.thrown-weapon-bolt
// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.THROWN_WEAPON_BOLT
// RAW trace: .references/srd-5.2.1/magic-items.md, "Javelin of Lightning".
// The model says which javelins the thrower can turn into a bolt, whom the bolt
// reaches past a Resilient Sphere, an Antimagic Field or Gaseous Form, what one
// roll deals to each creature, and which javelins are in hand afterwards; the
// driver throws them as a table does.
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
  playedThrough,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { ownedWeaponIsHeld } from "./battle-reducer/owned-weapon-custody.ts";
import {
  behindId,
  boltSession,
  boltStates,
  bolts,
  carried,
  extraAttack,
  handsFull,
  held,
  heldAndCarried,
  javelinId,
  lineFill,
  offHandJavelinId,
  onGround,
  secondJavelinId,
  targetId,
  thrower,
  throwerId,
  type BoltState,
} from "./battle-reducer/thrown-weapon-bolt.test-support.ts";
import { withAntimagicField } from "./battle-reducer/worn-item-detonation.test-support.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
} from "./battle-runtime.test-support.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import {
  discoverBattleActs,
  type BattleHole,
  type BattleObjectId,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

/** By the names the model gives them. */
const OTHERS = [
  ["near", targetId],
  ["far", behindId],
] as const;
/** The totals of the model's saves. */
const SAVED = 13;
const FAILED = 12;
/** The dice of the model's `PRINT`; a roll with another count is refused. */
const BOLT_DICE = 4;
const HIT_POINTS = { currentHp: 1000, maxHp: 1000 };

const driverSchema = {
  init: {
    arrangement: mbtPickSchemas.stringLiteral(
      "held",
      "handsFull",
      "belt",
      "ground",
    ),
    firstReady: mbtPickSchemas.bool,
    secondReady: mbtPickSchemas.bool,
    attacks: mbtPickSchemas.int,
    spell: mbtPickSchemas.stringLiteral(
      "none",
      "gaseousForm",
      "antimagicField",
      "resilientSphere",
    ),
    spellOn: mbtPickSchemas.stringLiteral("thrower", "near"),
  },
  doBolt: {
    name: mbtPickSchemas.stringLiteral("first", "second"),
    affected: mbtPickSchemas.unknown,
    face: mbtPickSchemas.int,
    saved: mbtPickSchemas.unknown,
  },
  doMiss: {},
  doNextRound: {},
} as const;

type Arrangement = "held" | "handsFull" | "belt" | "ground";
type Weapons = Readonly<Partial<Record<"first" | "second", BattleObjectId>>>;

/** Where the javelins are, and the object that each name of the model stands for. */
const ARRANGEMENTS: Record<
  Arrangement,
  {
    readonly weapons: Weapons;
    readonly seed: (
      first: BoltState,
      second: BoltState,
    ) => ReturnType<typeof held>;
  }
> = {
  held: {
    weapons: { first: javelinId, second: secondJavelinId },
    seed: heldAndCarried,
  },
  handsFull: {
    weapons: { first: javelinId, second: offHandJavelinId },
    seed: handsFull,
  },
  belt: { weapons: { first: javelinId }, seed: (first) => carried(first) },
  ground: { weapons: { first: javelinId }, seed: (first) => held(first) },
};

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

const boltState = (ready: boolean): BoltState =>
  ready ? "ready" : "spentUntilDawn";

const named = (raw: unknown, field: string) => {
  const names = quintSet(raw, field);
  return OTHERS.filter(([name]) => names.includes(name));
};

/** Attacks the creature that no spell of the model is on, and misses. */
function missesFar(hole: BattleHole) {
  return hole.kind === "targetChoice"
    ? attackTargetFill(hole, throwerId, behindId)
    : attackRollFill(hole, { total: 1, naturalD20: 2 });
}

type DriverState = { readonly play: BattlePlay; readonly weapons: Weapons };

const createThrownWeaponBoltDriver = () =>
  defineDriver(driverSchema, () => {
    let state: DriverState = {
      play: openedPlay(boltSession()),
      weapons: ARRANGEMENTS.belt.weapons,
    };
    const goesOn = (play: BattlePlay) => {
      state = { ...state, play };
    };
    return {
      init: (picked) => {
        const { weapons, seed } = ARRANGEMENTS[picked.arrangement];
        const session = boltSession(
          {
            ...seed(
              boltState(picked.firstReady),
              boltState(picked.secondReady),
            ),
            ...HIT_POINTS,
            characterUnitRefs: picked.attacks === 2 ? [extraAttack] : [],
          },
          HIT_POINTS,
        );
        state = {
          weapons,
          play: openedPlay(
            SPELLS[picked.spell](
              picked.arrangement === "ground" ? onGround(session) : session,
              picked.spellOn === "thrower" ? throwerId : targetId,
            ),
          ),
        };
      },
      doBolt: ({ name, affected, face, saved }) => {
        const { play, weapons } = state;
        const bolt = bolts(play.session).find(
          ({ subject }) => subject.weaponObjectId === weapons[name],
        );
        if (bolt === undefined) throw new Error(`Expected ${name}'s bolt.`);
        const asked = begun(play, bolt.act);
        const hole = askedHole(asked, "savingThrowOutcome");
        if (hole.dc?.kind !== "fixed") throw new Error("Expected a fixed DC.");
        const dc = Number(hole.dc.dc);
        const savedNames = quintSet(saved, "saved");
        const inLine = named(affected, "affected");
        const landed = answered(
          asked,
          lineFill(
            hole,
            inLine.map(([creature, id]) => [
              id,
              (savedNames.includes(creature) ? SAVED : FAILED) >= dc,
            ]),
          ),
        );
        if (inLine.length === 0) {
          goesOn(landed);
          return;
        }
        const damage = askedHole(landed, "rolledDice");
        goesOn(
          answered(
            landed,
            damageRollFillWithGroups(damage, [
              Array.from({ length: BOLT_DICE }, () => face),
            ]),
          ),
        );
      },
      doMiss: () => {
        const { play } = state;
        const attack = discoverBattleActs(play.session).find(
          ({ subject }) =>
            subject.tag === "action" && subject.action === "attack",
        );
        if (attack === undefined) throw new Error("Expected an attack.");
        goesOn(playedThrough(play, attack, missesFar));
      },
      doNextRound: () => {
        do goesOn(turnEnded(state.play));
        while (currentActorId(state.play.session.state) !== throwerId);
      },
      getState: () => projection(state),
    };
  });

function projection({ play: { session }, weapons }: DriverState) {
  const { state } = session;
  const offered = bolts(session);
  const left = boltStates(state);
  return {
    ready: Object.entries(weapons).flatMap(([name, objectId]) =>
      left[objectId] === "ready" ? [name] : [],
    ),
    inHand: Object.entries(weapons).flatMap(([name, objectId]) =>
      ownedWeaponIsHeld(state, thrower(state), objectId) ? [name] : [],
    ),
    offered: Object.entries(weapons).flatMap(([name, objectId]) =>
      offered.some(({ subject }) => subject.weaponObjectId === objectId)
        ? [name]
        : [],
    ),
    reached: offered.map(({ hole }) =>
      OTHERS.flatMap(([name, id]) =>
        "targetIds" in hole && hole.targetIds.includes(id) ? [name] : [],
      ),
    ),
    attackLeft: canSpendAction(state.currentTurnResources, "attack"),
    hitPoints: OTHERS.map(([, id]) => Number(requireCombatant(state, id).hp)),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const fighter = quintRecordField(state, "qThrower");
  const { qWeapons: weapons, qOthers: others } = state;
  if (!(weapons instanceof Map) || !(others instanceof Map))
    throw new Error("Expected the weapons and the other creatures.");
  const offered = quintSet(state["qOffered"], "qOffered");
  const reached = named(state["qReached"], "qReached").map(([name]) => name);
  const names = (["first", "second"] as const).filter((name) =>
    weapons.has(name),
  );
  return {
    ready: names.filter((name) =>
      booleanField(quintStateRecord(weapons.get(name)), "boltReady"),
    ),
    inHand: names.filter(
      (name) =>
        quintVariantTag(
          quintStateRecord(weapons.get(name))["place"],
          "place",
        ) === "Held",
    ),
    offered: names.filter((name) => offered.includes(name)),
    // Each offered bolt lists the creatures that it reaches.
    reached: offered.map(() => reached),
    attackLeft: numberFromQuintInt(fighter["attacksLeft"], "attacksLeft") > 0,
    hitPoints: OTHERS.map(([name]) =>
      numberFromQuintInt(
        quintStateRecord(others.get(name))["hitPoints"],
        "hitPoints",
      ),
    ),
  };
}

it(
  "a weapon thrown as a bolt follows the bolt model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-thrown-weapon-bolt.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createThrownWeaponBoltDriver(),
      maxSteps: 8,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
