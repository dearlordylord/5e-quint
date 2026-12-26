// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  deathSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleTargetSpatialFact } from "./battle-state-execution.ts";
import {
  combatantId,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
import {
  linkedDefenseResistanceDamageShareUnitId as wardingBondId,
  poisonSprayUnitId,
  spellCasterId as sourceId,
  spellTargetId as wardId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const rivalId = combatantId("warding-bond-rival-caster");
const attackerId = combatantId("warding-bond-attacker");
const bystanderId = combatantId("warding-bond-bystander");

const RIVAL_TARGET_IDS = {
  ward: wardId,
  source: sourceId,
  bystander: bystanderId,
} as const;
type RivalTarget = keyof typeof RIVAL_TARGET_IDS;

const MAX_STEPS = 6;
/** Enough for a cast in every step of the longest trace. */
const WARDING_BOND_SLOTS = [
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
] as const;
const HIT_POINT_MAXIMUM = 40;
/** The spell's range for keeping the bond. */
const CONNECTION_RANGE_FEET = 60;
/** How far the table says a creature is from the caster who bonds with it. */
const CAST_DISTANCE_FEET = movementFeet(CONNECTION_RANGE_FEET);
const SEPARATION_NOT_SHOWN_REFUSAL =
  "Linked defense separation requires a table fact that the connected creatures are beyond 60 feet.";

type Opening = {
  readonly sourceHitPoints: number;
  readonly rivalHitPoints: number;
  readonly wardHitPoints: number;
  readonly bondPresent: boolean;
};

const driverSchema = {
  init: {
    sourceHitPoints: mbtPickSchemas.int,
    rivalHitPoints: mbtPickSchemas.int,
    wardHitPoints: mbtPickSchemas.int,
    bondPresent: mbtPickSchemas.bool,
  },
  doDamageWard: { incomingDamage: mbtPickSchemas.int },
  doMeasureDistance: { distanceFeet: mbtPickSchemas.int },
  doRivalCast: {
    target: mbtPickSchemas.stringLiteral("ward", "source", "bystander"),
  },
} as const;

function createWardingBondDriver() {
  return defineDriver(driverSchema, () => {
    let play: BattlePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: (opening) => {
        play = openedBattle(opening);
      },
      doDamageWard: ({ incomingDamage }) => {
        play = afterPoisonSprayOnWard(current(), incomingDamage);
      },
      doMeasureDistance: ({ distanceFeet }) => {
        play = afterDistanceMeasured(current(), distanceFeet);
      },
      doRivalCast: ({ target }) => {
        play = afterWardingBondCast(
          current(),
          rivalId,
          RIVAL_TARGET_IDS[target],
        );
      },
      getState: () => projection(current()),
    };
  });
}

function openedBattle(opening: Opening): BattlePlay {
  const battle = openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(wardingBondId)],
      spellSlots: WARDING_BOND_SLOTS,
      casterHp: opening.sourceHitPoints,
      casterMaxHp: HIT_POINT_MAXIMUM,
      targetHp: opening.wardHitPoints,
      targetMaxHp: HIT_POINT_MAXIMUM,
      extraTargetIds: [rivalId, attackerId, bystanderId],
      extraTargetHp: opening.rivalHitPoints,
      extraTargetMaxHp: HIT_POINT_MAXIMUM,
      extraTargetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord(poisonSprayUnitId)],
        preparedSpells: [spellRecord(wardingBondId)],
        spellSlots: WARDING_BOND_SLOTS,
      }),
    }),
  );
  return opening.bondPresent
    ? afterWardingBondCast(battle, sourceId, wardId)
    : battle;
}

function afterWardingBondCast(
  battle: BattlePlay,
  casterId: CombatantId,
  targetId: CombatantId,
): BattlePlay {
  const { play, act } = turnOffering(battle, casterId, wardingBondId);
  return playedThrough(play, act, (hole) => castFill(hole, targetId));
}

/** States about the target only the facts that the question asks for. */
function castFill(hole: BattleHole, targetId: CombatantId): BattleFill {
  if (hole.kind !== "targetChoice") throw unexpectedQuestion(hole);
  const {
    spellTargetSpatialFactRequest: asked,
    linkedEffectFactRequests: bondRequests = [],
  } = hole;
  const spellFacts: BattleTargetSpatialFact[] = [];
  if (asked !== undefined) {
    const { casterId, sourceProcedureRef } = asked;
    const about = { casterId, targetId, sourceProcedureRef };
    spellFacts.push({ kind: "spellTarget", ...about });
    if (asked.requiresKnownWillingTarget)
      spellFacts.push({ kind: "spellTargetKnownWilling", ...about });
  }
  const bondFacts = bondRequests.map((request): BattleTargetSpatialFact => {
    const { casterId, sourceProcedureRef } = request;
    const about = { casterId, targetId, sourceProcedureRef };
    return request.kind === "linkedEffectCreaturesDistance"
      ? { kind: request.kind, ...about, distanceFeet: CAST_DISTANCE_FEET }
      : { kind: request.kind, ...about };
  });
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [...spellFacts, ...bondFacts],
  };
}

function afterPoisonSprayOnWard(
  battle: BattlePlay,
  incomingDamage: number,
): BattlePlay {
  const { play, act } = turnOffering(battle, attackerId, poisonSprayUnitId);
  const roll =
    incomingDamage === 0
      ? { total: 1, naturalD20: 1 }
      : { total: 25, naturalD20: 15 };
  return playedThrough(play, act, (hole) => {
    if (hole.kind === "targetChoice")
      return spellTargetFill(hole, poisonSprayUnitId, attackerId, wardId);
    if (hole.kind === "attackRoll") {
      return attackRollFill(hole, {
        ...roll,
        ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
      });
    }
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [[incomingDamage]]);
    throw unexpectedQuestion(hole);
  });
}

/** Without a bond the battle offers no act that asks for the distance. */
function afterDistanceMeasured(
  play: BattlePlay,
  distanceFeet: number,
): BattlePlay {
  const act = commandAct(play, "linkedDefenseResistanceDamageShareSeparation");
  if (act === undefined) return play;
  const asked = begun(play, act);
  const answer = tryAnswer(asked, distanceFill(onlyHole(asked), distanceFeet));
  if (answer.tag === "accepted") {
    if (answer.play.pending !== null)
      throw unexpectedQuestion(onlyHole(answer.play));
    return answer.play;
  }
  // Within range the battle refuses the answer and the bond holds.
  const { reason, message } = answer;
  if (
    distanceFeet > CONNECTION_RANGE_FEET ||
    reason !== "invalidFill" ||
    message !== SEPARATION_NOT_SHOWN_REFUSAL
  )
    throw new Error(
      `Unexpected refusal of ${distanceFeet} feet (${reason}): ${message}`,
    );
  return cancelled(answer.play);
}

function distanceFill(hole: BattleHole, distanceFeet: number): BattleFill {
  if (hole.kind !== "targetSpatialFacts" || !("linkedEffectSeparation" in hole))
    throw unexpectedQuestion(hole);
  const { casterId, targetId, sourceProcedureRef } =
    hole.linkedEffectSeparation;
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    spatialFacts: [
      {
        kind: "linkedEffectCreaturesDistance",
        casterId,
        targetId,
        sourceProcedureRef,
        distanceFeet: movementFeet(distanceFeet),
      },
    ],
  };
}

/** Ends turns until the battle offers the spell on the caster's own turn. */
function turnOffering(
  play: BattlePlay,
  casterId: CombatantId,
  spellId: string,
): { readonly play: BattlePlay; readonly act: AvailableBattleAct } {
  let current = play;
  for (
    let turn = 0;
    turn <= play.session.state.combatants.size + 1;
    turn += 1
  ) {
    const act =
      currentActorId(current.session.state) === casterId
        ? maybeSpellAct({ session: current.session, spellId })
        : undefined;
    if (act !== undefined) return { play: current, act };
    current = afterTurnBoundary(current);
  }
  throw new Error(`Expected ${spellId} on a turn of ${casterId}.`);
}

/** A battle that opens on a creature at 0 Hit Points first starts its turn. */
function afterTurnBoundary(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "endTurn") ?? commandAct(play, "startTurn");
  if (act === undefined) throw new Error("Expected a turn to end or start.");
  return playedThrough(play, act, (hole) => {
    if (hole.kind !== "deathSavingThrow") throw unexpectedQuestion(hole);
    return deathSavingThrowFill(hole, 10);
  });
}

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

type Projection = {
  readonly sourceHitPoints: number;
  readonly rivalHitPoints: number;
  readonly wardHitPoints: number;
  /** Whose bonds the ward has, one entry for each. */
  readonly wardBondCasters: readonly CombatantId[];
};

function projection({ session: { state } }: BattlePlay): Projection {
  const hitPoints = (id: CombatantId) => Number(requireCombatant(state, id).hp);
  return {
    sourceHitPoints: hitPoints(sourceId),
    rivalHitPoints: hitPoints(rivalId),
    wardHitPoints: hitPoints(wardId),
    wardBondCasters: requireCombatant(state, wardId).activeEffects.flatMap(
      (effect) =>
        effect.kind === "linkedDefenseResistanceDamageShare"
          ? [effect.sourceCombatantId]
          : [],
    ),
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const int = (field: string) => numberFromQuintInt(state[field], field);
  return {
    sourceHitPoints: int("qSourceHitPoints"),
    rivalHitPoints: int("qRivalHitPoints"),
    wardHitPoints: int("qWardHitPoints"),
    wardBondCasters: [
      ...(booleanField(state, "qSourceBondPresent") ? [sourceId] : []),
      ...(booleanField(state, "qRivalBondPresent") ? [rivalId] : []),
    ],
  };
}

const bonded = (hitPoints: Partial<Opening> = {}) =>
  openedBattle({
    sourceHitPoints: 12,
    rivalHitPoints: 12,
    wardHitPoints: 12,
    bondPresent: true,
    ...hitPoints,
  });

describe("Warding Bond damage-sharing MBT parity", () => {
  it("deals the source the damage the ward takes after Resistance", () => {
    expect(projection(afterPoisonSprayOnWard(bonded(), 9))).toEqual({
      sourceHitPoints: 8,
      rivalHitPoints: 12,
      wardHitPoints: 8,
      wardBondCasters: [sourceId],
    });
  });

  it("neither halves nor shares damage without a bond", () => {
    const unbonded = bonded({ bondPresent: false });
    expect(projection(afterPoisonSprayOnWard(unbonded, 9))).toEqual({
      sourceHitPoints: 12,
      rivalHitPoints: 12,
      wardHitPoints: 3,
      wardBondCasters: [],
    });
  });

  it("ends when the shared damage drops the source to 0 Hit Points", () => {
    const dropped = afterPoisonSprayOnWard(bonded({ sourceHitPoints: 4 }), 9);
    expect(projection(dropped)).toMatchObject({
      sourceHitPoints: 0,
      wardHitPoints: 8,
      wardBondCasters: [],
    });
  });

  it("stays when the damage drops the ward to 0 Hit Points", () => {
    const dropped = afterPoisonSprayOnWard(bonded({ wardHitPoints: 4 }), 9);
    expect(projection(dropped)).toMatchObject({
      sourceHitPoints: 8,
      wardHitPoints: 0,
      wardBondCasters: [sourceId],
    });
  });

  it.each([
    [60, [sourceId]],
    [61, []],
  ])("at %i feet apart leaves the bonds %j", (distanceFeet, casters) => {
    const measured = afterDistanceMeasured(bonded(), distanceFeet);
    expect(projection(measured).wardBondCasters).toEqual(casters);
  });

  it.each<[RivalTarget, readonly CombatantId[]]>([
    ["ward", [rivalId]],
    ["source", []],
    ["bystander", [sourceId]],
  ])(
    "after a rival casts it on the %s leaves the bonds %j",
    (target, casters) => {
      const recast = afterWardingBondCast(
        bonded(),
        rivalId,
        RIVAL_TARGET_IDS[target],
      );
      expect(projection(recast).wardBondCasters).toEqual(casters);
    },
  );

  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-warding-bond-damage-sharing.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createWardingBondDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (runtime, quint) => {
          expect(runtime).toEqual(quint);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
