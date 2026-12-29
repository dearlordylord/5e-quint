// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-reanimation
// RAW trace: .references/srd-5.2.1/spells.md, "Animate Dead". A caster makes
// creatures out of remains, gives them orders and fights beside them. The model
// says who is in the battle, whose turn it is, who Dodges and who may attack;
// the driver plays each step through the acts that the battle offers.
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  d20Roll,
  movementFeet,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  animateDeadUnitId,
  beastId,
  FORMS,
  humanoidId,
  offered,
  readyToComplete,
  reanimationBattle,
  skeletonId,
  zombieId,
  type Creatures,
} from "./animate-dead.test-support.ts";
import {
  askedHole,
  begun,
  cancelled,
  commandAct,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  quintList,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { attacked, damaged } from "./find-steed.test-support.ts";
import {
  combatantId,
  snapshotBattle,
  type BattleFill,
  type CombatantId,
} from "./index.ts";
import { withKilledCreature } from "./revivify.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  reanimatedCreaturesFill,
  spellAct,
  summonedCreatureOrdersFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const SLOT_LEVEL = 4;
const secondSkeletonId = combatantId("reanimated-second-skeleton");
const secondZombieId = combatantId("reanimated-second-zombie");
/** The creatures by the names that the model gives them. */
const CREATURES = {
  caster: spellCasterId,
  monster: spellTargetId,
  "dead humanoid": humanoidId,
  "dead beast": beastId,
  skeleton: skeletonId,
  "second skeleton": secondSkeletonId,
  zombie: zombieId,
} as const;

/**
 * The caster's tenth turn of casting, beside the two bodies. One hit kills the
 * caster outright: it has 1 Hit Point, also as its maximum.
 */
const OPENING = openedPlay(
  [humanoidId, beastId].reduce(
    withKilledCreature,
    readyToComplete(
      reanimationBattle({
        targetStatBlock: statBlockWithCreatureType("humanoid"),
        casterHp: 1,
        casterMaxHp: 1,
      }),
      SLOT_LEVEL,
    ),
  ),
);

type Creature = Creatures[number];
const bodyOf = (id: CombatantId) =>
  ({ kind: "combatantBody", combatantId: id }) as const;
const bones: Creature = {
  combatantId: skeletonId,
  formOrdinal: FORMS.skeleton,
  distanceFeet: movementFeet(5),
};
const corpse: Creature = {
  combatantId: zombieId,
  formOrdinal: FORMS.zombie,
  distanceFeet: movementFeet(10),
};
const body: Creature = { ...corpse, remains: bodyOf(humanoidId) };

const MADE = {
  bones: [bones],
  corpse: [corpse],
  body: [body],
  "bones and body": [bones, body],
  "bones twice and body": [
    bones,
    {
      ...bones,
      combatantId: secondSkeletonId,
      distanceFeet: movementFeet(10),
    },
    body,
  ],
} as const satisfies Readonly<Record<string, Creatures>>;
const FAULTY = {
  "too far": [{ ...bones, distanceFeet: movementFeet(15) }],
  "unknown form": [{ ...bones, formOrdinal: 3 }],
  "taken name": [{ ...bones, combatantId: spellTargetId }],
  "living body": [{ ...body, remains: bodyOf(spellTargetId) }],
  "beast body": [{ ...body, remains: bodyOf(beastId) }],
  "body as bones": [{ ...bones, remains: bodyOf(humanoidId) }],
  "same body twice": [body, { ...body, combatantId: skeletonId }],
  "too many": [
    bones,
    { ...bones, combatantId: secondSkeletonId },
    corpse,
    { ...corpse, combatantId: secondZombieId },
  ],
  "another form's roll": [bones],
} as const satisfies Readonly<Record<string, Creatures>>;

const names = <const Names extends Readonly<Record<string, unknown>>>(
  of: Names,
) => {
  const [first, ...others] = Object.keys(of) as (keyof Names & string)[];
  if (first === undefined) throw new Error("The model names something.");
  return mbtPickSchemas.stringLiteral(first, ...others);
};

const driverSchema = {
  init: {},
  doCast: {
    remains: names(MADE),
    bonesRoll: mbtPickSchemas.int,
    corpseRoll: mbtPickSchemas.int,
  },
  doCastWrongly: { fault: names(FAULTY) },
  doOrder: {
    toSkeleton: mbtPickSchemas.bool,
    toSecondSkeleton: mbtPickSchemas.bool,
    toZombie: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
    untilComplete: mbtPickSchemas.bool,
  },
  doStrikeDead: { target: names(CREATURES) },
  doEndTurn: {},
} as const;

const initiativeRoll = (formOrdinal: number, d20: number) => ({
  formOrdinal: PositiveInteger(formOrdinal),
  d20: d20Roll(d20),
});

const createReanimationDriver = () =>
  defineDriver(driverSchema, () => {
    let play = OPENING;
    let refused = false;
    const answers = (asked: BattlePlay, fill: BattleFill) => {
      const answer = tryAnswer(asked, fill);
      refused = answer.tag === "refused";
      play = answer.tag === "refused" ? cancelled(answer.play) : answer.play;
    };
    const casts = (
      creatures: Creatures,
      value: Parameters<typeof reanimatedCreaturesFill>[2] = {},
    ) => {
      const asked = begun(
        play,
        spellAct({
          session: play.session,
          spellId: animateDeadUnitId,
          slotLevel: SLOT_LEVEL,
        }),
      );
      answers(
        asked,
        reanimatedCreaturesFill(
          askedHole(asked, "reanimatedCreatures"),
          creatures,
          value,
        ),
      );
    };
    return {
      init: () => {
        play = OPENING;
        refused = false;
      },
      doCast: ({ remains, bonesRoll, corpseRoll }) => {
        const creatures: Creatures = MADE[remains];
        const [first, ...others] = [
          initiativeRoll(FORMS.skeleton, bonesRoll),
          initiativeRoll(FORMS.zombie, corpseRoll),
        ].filter((roll) =>
          creatures.some(
            ({ formOrdinal }) => formOrdinal === Number(roll.formOrdinal),
          ),
        );
        if (first === undefined) throw new Error("Each creature has a form.");
        casts(creatures, { initiativeRolls: [first, ...others] });
      },
      doCastWrongly: ({ fault }) => {
        casts(
          FAULTY[fault],
          fault === "another form's roll"
            ? { initiativeRolls: [initiativeRoll(FORMS.zombie, 10)] }
            : {},
        );
      },
      doOrder: ({
        toSkeleton,
        toSecondSkeleton,
        toZombie,
        distanceFeet,
        untilComplete,
      }) => {
        const ordered = [
          ...(toSkeleton ? [skeletonId] : []),
          ...(toSecondSkeleton ? [secondSkeletonId] : []),
          ...(toZombie ? [zombieId] : []),
        ];
        const act = commandAct(play, "orderSummonedCreatures");
        if (act === undefined || !isNonEmpty(ordered))
          throw new Error("The model orders creatures that are there.");
        const asked = begun(play, act);
        answers(
          asked,
          summonedCreatureOrdersFill(
            askedHole(asked, "summonedCreatureOrders"),
            ordered,
            untilComplete ? "untilComplete" : "nextTurn",
            distanceFeet,
          ),
        );
      },
      doStrikeDead: ({ target }) => {
        play = openedPlay(
          attacked(
            damaged(play.session, CREATURES[target], 1),
            currentActorId(play.session.state),
            CREATURES[target],
            4,
            "ordinaryDamage",
          ),
        );
        refused = false;
      },
      doEndTurn: () => {
        const endTurn = commandAct(play, "endTurn");
        if (endTurn === undefined) throw new Error("The turn can't end.");
        play = begun(play, endTurn);
        refused = false;
      },
      getState: () => projection(play, refused),
    };
  });

const isNonEmpty = <A>(
  values: readonly A[],
): values is ReadonlyNonEmptyArray<A> => values.length > 0;

function projection({ session }: BattlePlay, refused: boolean) {
  const { state } = session;
  const { combatants, turnOrder } = snapshotBattle(state);
  const turnOf = currentActorId(state);
  return {
    battle: turnOrder.map((id) => {
      const creature = combatants.find(
        (candidate) => candidate.combatantId === id,
      );
      if (creature === undefined) throw new Error("Expected the creature.");
      const dead = Number(creature.hp) === 0;
      return {
        id,
        initiative: Number(creature.initiative),
        dead,
        reanimated: creature.bodyReanimated === true,
        dodging: creature.dodging && !dead,
        summonerId: creature.summonerId ?? null,
        // Nothing rests on the orders of a body.
        orders: dead ? null : (creature.orders ?? null),
      };
    }),
    turnOf,
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    bonusActionSpent: !canSpendBonusAction(state.currentTurnResources),
    // The caster could strike somebody unarmed, which the model leaves out.
    mayAttack: turnOf !== spellCasterId && offered(session).includes("attack"),
    refused,
  };
}

const ORDERS = {
  NoOrders: "none",
  OrdersForNextTurn: "nextTurn",
  OrdersUntilComplete: "untilComplete",
} as const;

function creatureNamed(name: unknown): CombatantId {
  const creature = Object.entries(CREATURES).find(([known]) => known === name);
  if (creature === undefined)
    throw new Error(`The model names ${String(name)}.`);
  return creature[1];
}

function controlOf(control: unknown, dead: boolean) {
  if (quintVariantTag(control) === "ActsForItself")
    return { summonerId: null, orders: null };
  const made = quintStateRecord(quintVariantValue(control, "MadeBy"));
  return {
    summonerId: creatureNamed(made["summoner"]),
    orders: dead
      ? null
      : quintVariantMappedValue(made["orders"], "orders", ORDERS, "Orders"),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    battle: quintList(state["qBattle"], "qBattle").map((entry) => {
      const creature = quintStateRecord(entry);
      const dead = booleanField(creature, "dead");
      return {
        id: creatureNamed(creature["id"]),
        initiative: numberFromQuintInt(creature["initiative"], "initiative"),
        dead,
        reanimated: booleanField(creature, "reanimated"),
        dodging: booleanField(creature, "dodging") && !dead,
        ...controlOf(creature["control"], dead),
      };
    }),
    turnOf: creatureNamed(state["qTurnOf"]),
    acted: booleanField(state, "qActed"),
    bonusActionSpent: booleanField(state, "qBonusActionSpent"),
    mayAttack: booleanField(state, "qMayAttack"),
    refused: booleanField(state, "qRefused"),
  };
}

it(
  "a caster and the creatures it made follow the reanimation model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-reanimated-creatures.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createReanimationDriver(),
      maxSteps: 24,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
