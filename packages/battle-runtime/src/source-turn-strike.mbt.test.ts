// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-source-turn-strike-save-damage
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
//
// Plays Faithful Hound in production battles. The rules stand in
// spell-source-turn-strike-save-damage.qnt, and
// battle-runtime-source-turn-strike.mbt.qnt says what is left out.
import { Hp } from "@dnd/shared/types";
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
  cancelled,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
  stateCheck,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { expendedSlotsForSpellLevel } from "./battle-runtime.test-support.ts";
import {
  afterBiteDamage,
  afterBiteSave,
  afterStrikeAnswer,
  biteDice,
  endedTurn,
  hitPoints,
  houndBattle,
  hounds,
  strikeFill,
  withHound,
} from "./faithful-hound.test-support.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import { discoverBattleActs, type AvailableBattleAct } from "./index.ts";
import {
  movementFeet,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 24;
const CREATURES = ["wizard", "goblin", "ogre"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = {
  wizard: spellCasterId,
  goblin: spellTargetId,
  ogre: combatantId("faithful-hound-ogre"),
} as const;
const HIT_POINTS = Hp(100);
const LEVEL_FOUR_SLOTS = 2;
const HOUND_AREAS = [battleAreaId("hound-1"), battleAreaId("hound-2")] as const;

const driverSchema = {
  init: {},
  doCast: {},
  doEndTurn: {},
  doBite: {
    creature: mbtPickSchemas.stringLiteral(...CREATURES),
    succeeded: mbtPickSchemas.bool,
    face: mbtPickSchemas.unknown,
  },
  doRefusedBite: { creature: mbtPickSchemas.stringLiteral(...CREATURES) },
  doFindNobody: {},
  doSeparate: {},
  doMove: { id: mbtPickSchemas.unknown, feet: mbtPickSchemas.unknown },
} as const;

function createSourceTurnStrikeDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    return {
      init: () => {
        play = openedBattle();
      },
      doCast: () => {
        const areaId = HOUND_AREAS[expendedSlots(play)];
        if (areaId === undefined) throw new Error("Expected a hound's slot.");
        play = withHound(play, { areaId });
      },
      doEndTurn: () => {
        play = inCastingOrder(endedTurn(play));
      },
      doBite: ({ creature, succeeded, face }) => {
        play = afterBite(play, creature, succeeded, quintNumber(face));
      },
      doRefusedBite: ({ creature }) => {
        const answer = tryAnswer(
          play,
          strikeFill(askedHole(play, "persistentAreaSourceTurnStrike"), {
            kind: "strikesEnemyWithinReach",
            targetId: CREATURE_IDS[creature],
          }),
        );
        expect(answer.tag).toBe("refused");
        play = answer.play;
      },
      doFindNobody: () => {
        play = afterStrikeAnswer(play, { kind: "noEnemyWithinReach" });
      },
      doSeparate: () => {
        play = afterStrikeAnswer(play, { kind: "casterTooFarAway" });
      },
      doMove: ({ id, feet }) => {
        play = afterMove(play, quintNumber(id), quintNumber(feet));
      },
      getState: () => projection(play),
    };
  });
}

const quintNumber = (raw: unknown): number => numberFromQuintInt(raw, "pick");

const openedBattle = (): BattlePlay =>
  houndBattle({
    casterHp: HIT_POINTS,
    casterMaxHp: HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    extraTargetIds: [CREATURE_IDS.ogre],
    extraTargetHp: HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    spellSlots: [{ spellLevel: 4, count: LEVEL_FOUR_SLOTS }],
  });

const expendedSlots = ({ session }: BattlePlay): number =>
  expendedSlotsForSpellLevel(session.state, spellCasterId, 4);

/** Two hounds ask for an order first, and offer that of their castings. */
function inCastingOrder(play: BattlePlay): BattlePlay {
  if (!play.pending?.holes.some(isOccurrenceOrder)) return play;
  const { holeId, occurrences } = askedHole(play, "startTurnOccurrenceOrder");
  const [first, second] = occurrences;
  return answered(play, {
    kind: "startTurnOccurrenceOrder",
    holeId,
    value: { occurrenceIds: [first.occurrenceId, second.occurrenceId] },
  });
}

const isOccurrenceOrder = ({ kind }: { readonly kind: string }): boolean =>
  kind === "startTurnOccurrenceOrder";

function afterBite(
  play: BattlePlay,
  creature: Creature,
  succeeded: boolean,
  face: number,
): BattlePlay {
  const targetId = CREATURE_IDS[creature];
  const saved = afterBiteSave(
    afterStrikeAnswer(play, { kind: "strikesEnemyWithinReach", targetId }),
    targetId,
    succeeded,
  );
  return succeeded ? saved : afterBiteDamage(saved, biteDice(face));
}

/** The acts that move a hound, with the number of the hound. */
const moves = ({
  session,
}: BattlePlay): readonly {
  readonly id: number;
  readonly act: AvailableBattleAct;
}[] =>
  discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" &&
    act.subject.command === "movableZoneReposition"
      ? [{ id: houndNumber(act.subject.areaId), act }]
      : [],
  );

function houndNumber(areaId: string): number {
  const index = HOUND_AREAS.findIndex((candidate) => candidate === areaId);
  if (index === -1) throw new Error(`Unexpected hound: ${areaId}.`);
  return index + 1;
}

/** A move that is too long is refused, and the wizard thinks better of it. */
function afterMove(play: BattlePlay, id: number, feet: number): BattlePlay {
  const move = moves(play).find((candidate) => candidate.id === id);
  if (move === undefined) throw new Error(`Expected a move of hound ${id}.`);
  const asked = begun(play, move.act);
  const answer = tryAnswer(asked, {
    kind: "movableZoneRepositionMovement",
    holeId: askedHole(asked, "movableZoneRepositionMovement").holeId,
    value: { moveFeet: movementFeet(feet) },
  });
  return answer.tag === "accepted" ? answer.play : cancelled(answer.play);
}

/**
 * What the start of the turn did is in the battle once each hound has its answer.
 * While one is open, the question's candidates show what the hounds before it did.
 */
type Projection =
  | { readonly tag: "asking"; readonly candidates: readonly Creature[] }
  | {
      readonly tag: "settled";
      readonly hounds: readonly {
        readonly id: number;
        readonly struck: readonly Creature[];
      }[];
      readonly movable: readonly number[];
      readonly hitPoints: readonly number[];
      readonly slots: number;
    };

const named = (ids: readonly string[]): readonly Creature[] =>
  CREATURES.filter((creature) => ids.includes(CREATURE_IDS[creature]));

const byId = (left: { readonly id: number }, right: { readonly id: number }) =>
  left.id - right.id;

function projection(play: BattlePlay): Projection {
  if (play.pending !== null) {
    const strike = askedHole(play, "persistentAreaSourceTurnStrike");
    return { tag: "asking", candidates: named(strike.candidateTargetIds) };
  }
  return {
    tag: "settled",
    hounds: hounds(play)
      .map(({ areaId, savedThisTurn }) => ({
        id: houndNumber(areaId),
        struck: named(savedThisTurn),
      }))
      .sort(byId),
    movable: moves(play)
      .map(({ id }) => id)
      .sort(),
    hitPoints: CREATURES.map((creature) =>
      hitPoints(play.session.state, CREATURE_IDS[creature]),
    ),
    slots: LEVEL_FOUR_SLOTS - expendedSlots(play),
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  if (quintList(state, "qLooking").length > 0) {
    return {
      tag: "asking",
      candidates: creatures(quintField(state, "qCandidates")),
    };
  }
  const hitPointsByName = quintField(state, "qHitPoints");
  if (!(hitPointsByName instanceof Map)) {
    throw new Error("Expected the map qHitPoints.");
  }
  return {
    tag: "settled",
    hounds: quintSet(quintField(state, "qHounds"), "qHounds")
      .map((value) => {
        const hound = quintStateRecord(value);
        return {
          id: quintNumber(quintField(hound, "id")),
          struck: creatures(quintField(hound, "struckThisTurn")),
        };
      })
      .sort(byId),
    movable: quintSet(quintField(state, "qMovable"), "qMovable")
      .map(quintNumber)
      .sort(),
    hitPoints: CREATURES.map((creature) =>
      quintNumber(hitPointsByName.get(creature)),
    ),
    slots: quintNumber(quintField(state, "qSlots")),
  };
}

function quintList(
  state: ReturnType<typeof quintStateRecord>,
  name: string,
): readonly unknown[] {
  const value = quintField(state, name);
  if (!Array.isArray(value)) throw new Error(`Expected the list ${name}.`);
  return value;
}

function creatures(raw: unknown): readonly Creature[] {
  const names = quintSet(raw, "creatures").map((name) =>
    stringLiteralValue(name, "creature", CREATURES),
  );
  return CREATURES.filter((creature) => names.includes(creature));
}

describe("start-of-turn strike focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-source-turn-strike.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSourceTurnStrikeDriver(),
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
