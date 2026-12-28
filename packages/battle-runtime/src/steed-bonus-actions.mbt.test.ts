// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK
// RAW trace: .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed:
// "Life Bond", "Fell Glare", "Fey Step" and "Healing Touch". The model says what
// each step does; the driver plays it through the acts that the battle offers.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  answered,
  begun,
  onlyHole,
  openedPlay,
  playedThrough,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { savingThrowOutcomeFill } from "./battle-runtime.test-support.ts";
import { creatureIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  actOf,
  damaged,
  snapshotOf,
  steedId,
} from "./find-steed.test-support.ts";
import {
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  commanded,
  creature,
  enclosed,
  isRiding,
  mountActed,
  offered,
  riderId,
} from "./mounted-combat.test-support.ts";
import {
  beside,
  bonusActionTaken,
  curedRider,
  SPELLCASTING_FOE,
  isFrightened,
  sharedAt,
  withLimitedSteed,
  withSlowedSteed,
  type SteedForm,
} from "./steed-bonus-actions.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";

const TURNS = {
  [riderId]: "CastersTurn",
  [steedId]: "SteedsPlace",
  [spellTargetId]: "FoesTurn",
};

const driverSchema = {
  init: { kind: mbtPickSchemas.unknown, limit: mbtPickSchemas.unknown },
  doMount: {},
  doSteedMoves: {},
  doSteedDodges: {},
  doHealingTouch: {
    target: mbtPickSchemas.unknown,
    first: mbtPickSchemas.int,
    second: mbtPickSchemas.int,
  },
  doFellGlare: {
    atCaster: mbtPickSchemas.bool,
    succeeded: mbtPickSchemas.bool,
  },
  doFeyStep: { feet: mbtPickSchemas.int },
  doFoeCures: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  doFoeEnclosesSteed: {},
  doCasterIsWounded: { hp: mbtPickSchemas.int },
  doShare: { feet: mbtPickSchemas.int },
  doEndTurn: {},
} as const;

function chosen<Value>(
  values: Readonly<Record<string, Value>>,
  pick: unknown,
): Value {
  const tag = quintVariantTag(pick);
  const value = values[tag];
  if (value === undefined) throw new Error(`The model chooses ${tag}.`);
  return value;
}

const FORM_OF: Readonly<Record<string, SteedForm>> = {
  Celestial: "celestial",
  Fey: "fey",
  Fiend: "fiend",
};
const CREATURE_OF: Readonly<Record<string, CombatantId>> = {
  Caster: riderId,
  Steed: steedId,
  Foe: spellTargetId,
};
const LIMITED: Readonly<Record<string, (play: BattlePlay) => BattlePlay>> = {
  Unlimited: (play) => play,
  NeitherActionNorBonusAction: (play) =>
    withLimitedSteed(play, "noActionOrBonusAction"),
  ActionOrBonusAction: withSlowedSteed,
  OneOfThree: (play) => withLimitedSteed(play, "moveActionOrBonusAction"),
};

const withHitPoints = (play: BattlePlay, id: CombatantId, hp: number) =>
  openedPlay(damaged(play.session, id, hp));

const opened = (kind: SteedForm): BattlePlay =>
  withHitPoints(
    withHitPoints(
      withHitPoints(beside(kind, SPELLCASTING_FOE), riderId, 50),
      steedId,
      5,
    ),
    spellTargetId,
    40,
  );

/** The steed fails each save that would end Slow, at the end of its turns. */
function stillSlowed(hole: BattleHole): BattleFill {
  if (hole.kind !== "savingThrowOutcome")
    throw new Error(`A turn's end asks ${hole.kind}.`);
  return savingThrowOutcomeFill(hole, [
    { targetId: steedId, succeeded: false },
  ]);
}

const isSteedsDodge = (subject: BattleSubject): boolean =>
  subject.tag === "action" &&
  subject.action === "dodge" &&
  subject.actorId === steedId;

const createSteedDriver = () =>
  defineDriver(driverSchema, () => {
    let play = opened("celestial");
    return {
      init: ({ kind, limit }) => {
        play = chosen(LIMITED, limit)(opened(chosen(FORM_OF, kind)));
      },
      doMount: () => {
        play = commanded(play, "mountCreature");
      },
      doSteedMoves: () => {
        play = commanded(play, isRiding(play) ? "moveMount" : "move", {
          feet: 5,
        });
      },
      doSteedDodges: () => {
        play = isRiding(play)
          ? mountActed(play, "dodge")
          : begun(
              play,
              actOf(play.session, ({ subject }) => isSteedsDodge(subject)),
            );
      },
      doHealingTouch: ({ target, first, second }) => {
        play = bonusActionTaken(play, {
          targetId: chosen(CREATURE_OF, target),
          dice: [first, second],
        });
      },
      doFellGlare: ({ atCaster, succeeded }) => {
        play = bonusActionTaken(play, {
          targetId: atCaster ? riderId : spellTargetId,
          succeeded,
        });
      },
      doFeyStep: ({ feet }) => {
        play = bonusActionTaken(play, { feet });
      },
      doFoeCures: ({ first, second }) => {
        play = curedRider(play, spellTargetId, [first, second]);
      },
      doFoeEnclosesSteed: () => {
        play = enclosed(play, steedId);
      },
      doCasterIsWounded: ({ hp }) => {
        play = withHitPoints(play, riderId, hp);
      },
      doShare: ({ feet }) => {
        const asked = begun(play, offered(play, "shareRegainedHitPoints"));
        play = answered(asked, sharedAt(onlyHole(asked), feet));
      },
      doEndTurn: () => {
        play = playedThrough(play, offered(play, "endTurn"), stillSlowed);
      },
      getState: () => projection(play),
    };
  });

function projection(play: BattlePlay) {
  const hp = (id: CombatantId) => Number(snapshotOf(play.session, id).hp);
  return {
    turn: TURNS[currentActorId(play.session.state)],
    ridden: isRiding(play),
    enclosed: creatureIsEnclosed(creature(play, steedId)),
    casterHp: hp(riderId),
    steedHp: hp(steedId),
    foeHp: hp(spellTargetId),
    casterAfraid: isFrightened(play, riderId),
    foeAfraid: isFrightened(play, spellTargetId),
    offers: offersOf(play),
  };
}

/** What the battle offers of the steed's turn, whoever directs it. */
function offersOf(play: BattlePlay) {
  const subjects = discoverBattleActs(play.session).map(
    ({ subject }) => subject,
  );
  const offers = (command: BattleRuntimeCommand, actorId?: CombatantId) =>
    subjects.some(
      (subject) =>
        subject.tag === "runtimeCommand" &&
        subject.command === command &&
        (actorId === undefined || subject.actorId === actorId),
    );
  return {
    bonusAction: offers("takeStatBlockBonusAction"),
    dodge: offers("directMount") || subjects.some(isSteedsDodge),
    move:
      Number(creature(play, steedId).movementSpentFeet) === 0 &&
      (offers("moveMount") || offers("move", steedId)),
    share: offers("shareRegainedHitPoints"),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const pair = quintRecordField(state, "qPair");
  const offers = quintRecordField(state, "qOffers");
  const isAfraid = (field: string) =>
    quintVariantTag(state[field]) === "AfraidForTurnEnds";
  return {
    turn: quintVariantTag(state["qTurn"]),
    ridden: booleanField(pair, "ridden"),
    enclosed: booleanField(pair, "barrierBetween"),
    casterHp: Number(quintRecordField(pair, "summoner")["hp"]),
    steedHp: Number(quintRecordField(pair, "creature")["hp"]),
    foeHp: Number(quintRecordField(state, "qFoe")["hp"]),
    casterAfraid: isAfraid("qCasterFear"),
    foeAfraid: isAfraid("qFoeFear"),
    offers: {
      bonusAction: booleanField(offers, "bonusAction"),
      dodge: booleanField(offers, "dodge"),
      move: booleanField(offers, "move"),
      share: booleanField(offers, "share"),
    },
  };
}

it(
  "a steed's Bonus Actions and Life Bond follow their models",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-steed-bonus-actions.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSteedDriver(),
      maxSteps: 24,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
