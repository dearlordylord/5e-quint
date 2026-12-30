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
  admitSelectedWeaponMasteryForCharacterSeed,
  admittedWeaponMasteryUnitRef,
  attackDamageDispositionFill,
  attackTargetFill,
  battleTablePositionId,
  characterAttackSubjectForTest,
  deathSavingThrowFill,
  pushedTargetFill,
  simultaneousEffectOrderFill,
  testLibraryWeaponAttack,
  triggeredUseDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { sameBattleSubject } from "./battle-subjects.ts";
import type { BattleTargetSpatialFact } from "./battle-state-execution.ts";
import {
  combatantId,
  discoverBattleActs,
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

const warhammer = (() => {
  const unit = unitLibrary.requireUnit("weapon_warhammer");
  if (unit.kind !== "weapon") throw new Error("Expected the Warhammer.");
  return unit;
})();
const WARHAMMER_MASTERY = [{ weaponUnitId: warhammer.id }];
/** The Strength modifier that the Warhammer adds to its 1d8. */
const WARHAMMER_MODIFIER = 3;
const USE_PUSH = "Use Push";
const ATTACK_DAMAGE = "The attack's damage";

type Strike = {
  readonly damage: number;
  readonly pushFirst: boolean;
  /** How far the push leaves the ward from the other ring, or 0 to decline it. */
  readonly apartFeet: number;
};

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
  initWarded: {
    sourceHitPoints: mbtPickSchemas.int,
    rivalHitPoints: mbtPickSchemas.int,
    wardHitPoints: mbtPickSchemas.int,
  },
  doDamageWard: { incomingDamage: mbtPickSchemas.int },
  doStrikeAndPush: {
    damage: mbtPickSchemas.int,
    pushFirst: mbtPickSchemas.bool,
    apartFeet: mbtPickSchemas.int,
  },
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
      initWarded: (hitPoints) => {
        play = openedBattle({ ...hitPoints, bondPresent: true });
      },
      doDamageWard: ({ incomingDamage }) => {
        play = afterPoisonSprayOnWard(current(), incomingDamage);
      },
      doStrikeAndPush: (strike) => {
        play = afterWarhammerOnWard(current(), strike);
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
      extraTargetAttack: admitSelectedWeaponMasteryForCharacterSeed(
        testLibraryWeaponAttack(warhammer.id),
        WARHAMMER_MASTERY,
      ),
      extraTargetMastery: {
        characterUnitRefs: [
          admittedWeaponMasteryUnitRef(warhammer.masteryUnitId),
        ],
        weaponMasteries: WARHAMMER_MASTERY,
      },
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

/** The attacker hits the ward, whom its Push can take out of the bond. */
function afterWarhammerOnWard(battle: BattlePlay, strike: Strike): BattlePlay {
  const { play, act } = turnWith(battle, attackerId, ({ session }) => {
    const subject = characterAttackSubjectForTest(
      session.state,
      attackerId,
      warhammer.name,
    );
    return discoverBattleActs(session).find((candidate) =>
      sameBattleSubject(candidate.subject, subject),
    );
  });
  return playedThrough(play, act, (hole) => strikeFill(hole, strike));
}

function strikeFill(hole: BattleHole, strike: Strike): BattleFill {
  switch (hole.kind) {
    case "targetChoice":
      return hole.pushRequest === undefined
        ? attackTargetFill(hole, attackerId, wardId)
        : pushedTargetFill(
            hole,
            {
              kind: "pushed",
              distanceFeet: movementFeet(10),
              destinationId: battleTablePositionId("after-the-push"),
              provokesOpportunityAttacks: false,
            },
            undefined,
            () => strike.apartFeet,
          );
    case "attackRoll":
      return attackRollFill(hole, { total: 25, naturalD20: 15 });
    case "simultaneousEffectOrder":
      return simultaneousEffectOrderFill(
        hole,
        strike.pushFirst
          ? [USE_PUSH, ATTACK_DAMAGE]
          : [ATTACK_DAMAGE, USE_PUSH],
      );
    case "triggeredUseDecision":
      return triggeredUseDecisionFill(
        hole,
        strike.apartFeet > 0 ? "use" : "decline",
      );
    case "rolledDice":
      return damageRollFillWithGroups(hole, [
        [strike.damage - WARHAMMER_MODIFIER],
      ]);
    case "attackDamageDisposition":
      return attackDamageDispositionFill(hole, { kind: "ordinaryDamage" });
    default:
      throw unexpectedQuestion(hole);
  }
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
): TurnWithAct {
  return turnWith(play, casterId, ({ session }) =>
    maybeSpellAct({ session, spellId }),
  );
}

type TurnWithAct = {
  readonly play: BattlePlay;
  readonly act: AvailableBattleAct;
};

/** Ends turns until the battle offers the act on the creature's own turn. */
function turnWith(
  play: BattlePlay,
  actorId: CombatantId,
  offered: (current: BattlePlay) => AvailableBattleAct | undefined,
): TurnWithAct {
  let current = play;
  for (
    let turn = 0;
    turn <= play.session.state.combatants.size + 1;
    turn += 1
  ) {
    const act =
      currentActorId(current.session.state) === actorId
        ? offered(current)
        : undefined;
    if (act !== undefined) return { play: current, act };
    current = afterTurnBoundary(current);
  }
  throw new Error(`Expected the act on a turn of ${actorId}.`);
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

  it.each([
    { pushFirst: true, apartFeet: 65, ward: 1, source: 12, casters: [] },
    { pushFirst: true, apartFeet: 60, ward: 7, source: 7, casters: [sourceId] },
    { pushFirst: false, apartFeet: 65, ward: 7, source: 7, casters: [] },
  ])(
    "a hit for 11 whose push comes first ($pushFirst) and leaves $apartFeet feet",
    ({ pushFirst, apartFeet, ward, source, casters }) => {
      const strike = { damage: 11, pushFirst, apartFeet };
      expect(projection(afterWarhammerOnWard(bonded(), strike))).toEqual({
        sourceHitPoints: source,
        rivalHitPoints: 12,
        wardHitPoints: ward,
        wardBondCasters: casters,
      });
    },
  );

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

  it.each([
    ["every step", "init", "step"],
    ["pushes and casts on a warded creature", "initWarded", "stepPushes"],
  ])(
    "matches production battles against bounded random MBT traces of %s",
    async (_steps, init, step) => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-warding-bond-damage-sharing.mbt.qnt",
        ),
        init,
        step,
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
