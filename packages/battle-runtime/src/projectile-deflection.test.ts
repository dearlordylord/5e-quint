// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.PROJECTILE_DEFLECTION
// Wind Wall deflects the arrows and bolts that the table says it does: weapon
// and Stat Block attacks at creatures and objects, and an extra attack's
// (ASSUMPTIONS.md A155).
import { Hp } from "@dnd/shared/types";
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleResolutionHolesForTest,
  characterSeed,
  combatantHasBardicInspirationDie,
  combatantId,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  huntersPreyUnitRef,
  interruptDecisionFill,
  rangedAttackEnemyProximityFactsForTest,
  readyTriggerDescriptionForTest,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testCharacterWeaponAttackForUnit,
  unitFeatureDecisionFill,
  unitLibrary,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleObjectId, type BattleEffectExecutionRef } from "./identity.ts";
import type { BattleFill, BattleState, BattleSubject } from "./index.ts";
import {
  attackRollFill,
  battleUnitRefWithSupportProfiles,
  boonOfCombatProwessUnitId,
  requireCombatant,
} from "./unit-profile-admission.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  windWallCast,
  windWallEffect,
  windWallUnitId,
} from "./wind-wall.test-support.ts";

const windCasterId = combatantId("wind-caster");
const objectId = battleObjectId("synthetic_shield_behind_the_wall");
const HIT = { total: 25, naturalD20: 15 } as const;
const NATURAL_20 = { total: 25, naturalD20: 20 } as const;
const NOT_RANGED = "projectileDeflectedBy is only for a ranged attack.";
const NO_SUCH_WALL =
  "projectileDeflectedBy must name an active area that deflects projectiles.";

type AttackSubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
>;

/**
 * A wizard has raised a wall of wind and ended its turn. Then a Ranger with
 * Horde Breaker acts, then a goblin; a second goblin stands by the first.
 */
function behindTheWall({
  weapon = "weapon_longbow",
  wallSpell = { spellId: windWallUnitId, slotLevel: 3 },
  characterUnitRefs = [huntersPreyUnitRef("hordeBreaker")],
}: {
  readonly weapon?: "weapon_longbow" | "weapon_longsword";
  readonly wallSpell?: { readonly spellId: string; readonly slotLevel: 3 | 4 };
  readonly characterUnitRefs?: Parameters<
    typeof characterSeed
  >[0]["characterUnitRefs"];
} = {}) {
  const session = startBattleSessionRight({
    battleId: battleId("battle-projectile-deflection"),
    combatants: [
      characterSeed({
        combatantId: windCasterId,
        displayName: "Wind Caster",
        initiative: 30,
        attack: null,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(wallSpell.spellId)],
          spellSlots: [{ spellLevel: wallSpell.slotLevel, count: 1 }],
        }),
      }),
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "ranger", level: 3 }],
        characterUnitRefs,
        d20Statistics: testCharacterD20Statistics({ str: 16, dex: 16 }),
        attack: testCharacterWeaponAttackForUnit(unitId(weapon)),
        ammunitionStocks: [battleAmmunitionStock("arrow", 5)],
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
    ],
  });
  const cast = requireResolved(windWallCast(session, wallSpell)).state;
  return {
    wall: windWallEffect(cast, windCasterId).effectRef,
    state: requireResolved(endTurn({ state: cast, actorId: windCasterId }))
      .state,
  };
}

/** One attack, as the table reports it, up to its attack roll. */
function shot(
  state: BattleState,
  subject: AttackSubject,
  targetId: typeof goblinId,
  projectileDeflectedBy?: BattleEffectExecutionRef,
) {
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const hole = requireHole(resolve([]), "targetChoice");
  const target = targetFill(hole, targetId, [
    {
      ...attackTargetSpatialFact(
        subject.actorId,
        targetId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      ...(projectileDeflectedBy === undefined ? {} : { projectileDeflectedBy }),
    },
    ...rangedAttackEnemyProximityFactsForTest(hole),
  ]);
  return {
    target,
    aim: () => resolve([target]),
    rolled: (value: Parameters<typeof attackRollFill>[1]) => {
      const fills = [
        target,
        attackRollFill(requireHole(resolve([target]), "attackRoll"), value),
      ];
      return { fills, result: resolve(fills), resolve };
    },
  };
}

function withoutTheWall(state: BattleState): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(windCasterId, {
      ...requireCombatant(state, windCasterId),
      activeEffects: [],
    }),
  };
}

/** The Ranger has readied a shot at the goblin, whose turn sets it off. */
function readiedShotTriggered(state: BattleState) {
  const attack = fighterAttackSubject(state, "Longbow");
  const selection = attackExecutionSelectionForSubjectForTest(attack);
  const goblinsTurn = requireResolved(
    endTurn({
      state: {
        ...state,
        readiedResponses: new Map(state.readiedResponses).set(fighterId, {
          trigger: readyTriggerDescriptionForTest("the goblin moves"),
          response: { kind: "attack", selection },
          expiresAt: { kind: "startOfTurn", combatantId: fighterId },
        }),
      },
      actorId: fighterId,
    }),
  ).state;
  const awaiting = requireNeedsHoles(
    resolveBattleSubject({
      state: goblinsTurn,
      subject: {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "reportReadyTrigger",
        readiedActorId: fighterId,
      },
      fills: [],
    }),
  );
  const choice = battleFrontierInterruptDecisionForState(
    awaiting.state,
  )?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "releaseReadiedAttack" &&
      candidate.subject.targetId === goblinId,
  );
  if (choice?.kind !== "nestedProcedure") {
    throw new Error("Expected the readied shot.");
  }
  const { subject } = choice;
  const facts = (
    projectileDeflectedBy?: BattleEffectExecutionRef,
  ): BattleFill => ({
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      {
        ...attackTargetSpatialFact(fighterId, goblinId, selection),
        ...(projectileDeflectedBy === undefined
          ? {}
          : { projectileDeflectedBy }),
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: fighterId,
        procedureRef: attack.procedureRef,
        enemies: [],
      },
    ],
  });
  const begin = (projectileDeflectedBy?: BattleEffectExecutionRef) =>
    resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(requireHole(awaiting, "interruptDecision"), {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId: goblinId,
          procedureRef: attack.procedureRef,
          fills: [facts(projectileDeflectedBy)],
        },
      }),
    });
  return {
    begin,
    release: (
      roll: Parameters<typeof attackRollFill>[1],
      projectileDeflectedBy?: BattleEffectExecutionRef,
    ) => {
      const started = requireNeedsHoles(begin(projectileDeflectedBy));
      return resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          facts(projectileDeflectedBy),
          attackRollFill(requireHole(started, "attackRoll"), roll),
        ],
      });
    },
  };
}

function hp(state: BattleState, id: typeof goblinId): number {
  return Number(requireCombatant(state, id).hp);
}

function arrowsLeft(state: BattleState) {
  return requireCombatant(state, fighterId).ammunitionStocks?.map(
    ({ remaining }) => Number(remaining),
  );
}

function holeKinds(result: ReturnType<typeof resolveBattleSubject>) {
  if (result.tag !== "needsHoles") throw new Error(result.tag);
  return battleResolutionHolesForTest(result).map(({ kind }) => kind);
}

describe("an arrow that a wall of wind deflects", () => {
  test("hits as usual when the table doesn't report the wall", () => {
    const { state } = behindTheWall();
    const { result } = shot(
      state,
      fighterAttackSubject(state, "Longbow"),
      goblinId,
    ).rolled(HIT);
    expect(holeKinds(result)).toEqual(["rolledDice"]);
  });

  test.each([
    ["a roll that would hit", HIT],
    ["a natural 20", NATURAL_20],
  ])("misses on %s, and is spent", (_name, roll) => {
    const { state, wall } = behindTheWall();
    const { fills, result, resolve } = shot(
      state,
      fighterAttackSubject(state, "Longbow"),
      goblinId,
      wall,
    ).rolled(roll);
    const decision = requireHole(result, "unitFeatureDecision");
    const after = requireResolved(
      resolve([...fills, unitFeatureDecisionFill(decision, "decline")]),
    ).state;
    expect(hp(after, goblinId)).toBe(hp(state, goblinId));
    expect(arrowsLeft(after)).toEqual([4]);
  });

  test("isn't offered a Bardic Inspiration die, which couldn't help", () => {
    const { state, wall } = behindTheWall();
    const inspired = withBardicInspirationDie(state, fighterId);
    const subject = fighterAttackSubject(inspired, "Longbow");
    const missed = shot(inspired, subject, goblinId).rolled({
      total: 5,
      naturalD20: 2,
    });
    expect(holeKinds(missed.result)).toEqual(["attackRoll"]);
    const deflected = shot(inspired, subject, goblinId, wall).rolled({
      total: 5,
      naturalD20: 2,
    });
    expect(holeKinds(deflected.result)).toEqual(["unitFeatureDecision"]);
    if (deflected.result.tag !== "needsHoles") throw new Error("unreachable");
    expect(
      combatantHasBardicInspirationDie(deflected.result.state, fighterId),
    ).toBe(true);
  });

  test("is Horde Breaker's second, after a first that hit nothing", () => {
    const { state, wall } = behindTheWall();
    const subject = fighterAttackSubject(state, "Longbow");
    const { fills } = shot(state, subject, goblinId, wall).rolled(HIT);
    const resolve = (more: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills: [...fills, ...more] });
    const use = unitFeatureDecisionFill(
      requireHole(resolve([]), "unitFeatureDecision"),
      "use",
    );
    const hole = requireHole(resolve([use]), "targetChoice");
    const second = (deflectedBy?: BattleEffectExecutionRef) => {
      const target = targetFill(hole, skeletonId, [
        {
          ...attackTargetSpatialFact(
            fighterId,
            skeletonId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
          ...(deflectedBy === undefined
            ? {}
            : { projectileDeflectedBy: deflectedBy }),
        },
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(hole),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]);
      const roll = requireHole(resolve([use, target]), "attackRoll");
      return resolve([use, target, attackRollFill(roll, NATURAL_20)]);
    };
    expect(holeKinds(second())).toEqual(["rolledDice"]);
    const after = requireResolved(second(wall)).state;
    expect(hp(after, skeletonId)).toBe(hp(state, skeletonId));
    expect(arrowsLeft(after)).toEqual([3]);
  });

  test.each([
    ["a hit", HIT, "1d8"],
    ["a Critical Hit, on a natural 20", NATURAL_20, "2d8"],
  ])("becomes %s with Peerless Aim", (_name, roll, dice) => {
    const unit = unitLibrary.requireUnit(boonOfCombatProwessUnitId);
    const { state, wall } = behindTheWall({
      characterUnitRefs: [
        Result.getOrThrow(
          battleUnitRefWithSupportProfiles({
            unitRef: { unitId: unit.id },
            unit,
          }),
        ),
      ],
    });
    const subject = fighterAttackSubject(state, "Longbow");
    const attack = shot(state, subject, goblinId, wall);
    const [replacement] =
      requireHole(attack.aim(), "attackRoll").missToHitReplacements ?? [];
    if (replacement === undefined) throw new Error("Expected Peerless Aim.");
    const { result } = attack.rolled({
      ...roll,
      missToHitReplacementProcedureRef: replacement.procedureRef,
    });
    expect(requireHole(result, "rolledDice").label).toContain(dice);
  });

  test("can be a readied shot", () => {
    const { state, wall } = behindTheWall();
    const inspired = withBardicInspirationDie(state, fighterId);
    const reported = readiedShotTriggered(inspired);
    expect(holeKinds(reported.release(HIT))).toEqual(["rolledDice"]);
    const missed = { total: 5, naturalD20: 2 };
    expect(holeKinds(reported.release(missed))).toEqual(["attackRoll"]);
    for (const roll of [NATURAL_20, missed]) {
      const after = requireResolved(reported.release(roll, wall)).state;
      expect(hp(after, goblinId)).toBe(hp(state, goblinId));
      expect(arrowsLeft(after)).toEqual([4]);
    }
    const ended = readiedShotTriggered(withoutTheWall(state));
    expect(ended.begin(wall)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NO_SUCH_WALL,
    });
  });

  test("can be a Stat Block's", () => {
    const { state, wall } = behindTheWall();
    const goblinsTurn = requireResolved(
      endTurn({ state, actorId: fighterId }),
    ).state;
    const subject = goblinAttackSubject(goblinsTurn, "Shortbow");
    expect(
      holeKinds(
        shot(goblinsTurn, subject, fighterId).rolled(NATURAL_20).result,
      ),
    ).toEqual(["rolledDice"]);
    const after = requireResolved(
      shot(goblinsTurn, subject, fighterId, wall).rolled(NATURAL_20).result,
    ).state;
    expect(hp(after, fighterId)).toBe(hp(goblinsTurn, fighterId));
  });

  test("misses an object behind the wall, Bardic Inspiration or not", () => {
    const { state, wall } = behindTheWall();
    const inspired = withBardicInspirationDie(state, fighterId);
    const subject = fighterAttackSubject(inspired, "Longbow");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: inspired, subject, fills });
    const { holeId } = requireHole(resolve([]), "targetChoice");
    const attack = (
      deflectedBy: BattleEffectExecutionRef | undefined,
      roll: Parameters<typeof attackRollFill>[1],
    ) => {
      const target: BattleFill = {
        kind: "objectTargetChoice",
        holeId,
        value: objectId,
        spatialFacts: [
          {
            kind: "attackObjectTarget",
            actorId: fighterId,
            objectId,
            range: {
              kind: "rangedRange",
              band: "normal",
              enemyWithin5FeetCanSeeAttacker: false,
            },
            attackerCanSeeObject: true,
            cover: "none",
            armorClass: armorClass(15),
            damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
            ...(deflectedBy === undefined
              ? {}
              : { projectileDeflectedBy: deflectedBy }),
          },
        ],
      };
      return resolve([
        target,
        attackRollFill(requireHole(resolve([target]), "attackRoll"), roll),
      ]);
    };
    const missed = { total: 5, naturalD20: 2 };
    expect(holeKinds(attack(undefined, NATURAL_20))).toEqual(["rolledDice"]);
    expect(holeKinds(attack(undefined, missed))).toEqual(["attackRoll"]);
    for (const roll of [NATURAL_20, missed]) {
      const deflected = requireResolved(attack(wall, roll));
      expect(deflected.objectDamages ?? []).toEqual([]);
      expect(arrowsLeft(deflected.state)).toEqual([4]);
    }
  });
});

describe("the table's report of a deflected projectile", () => {
  test("is refused for a melee attack", () => {
    const { state, wall } = behindTheWall({ weapon: "weapon_longsword" });
    const subject = fighterAttackSubject(state, "Longsword");
    expect(shot(state, subject, goblinId, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NOT_RANGED,
    });
  });

  test("is refused once the wall is gone", () => {
    const { state, wall } = behindTheWall();
    const ended = withoutTheWall(state);
    const subject = fighterAttackSubject(ended, "Longbow");
    expect(shot(ended, subject, goblinId, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NO_SUCH_WALL,
    });
  });

  test("is refused for an area that deflects nothing", () => {
    const { state, wall } = behindTheWall({
      wallSpell: { spellId: "wall_of_fire", slotLevel: 4 },
    });
    const subject = fighterAttackSubject(state, "Longbow");
    expect(shot(state, subject, goblinId, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NO_SUCH_WALL,
    });
  });

  test("survives being saved and read back", () => {
    const { state, wall } = behindTheWall();
    const { target } = shot(
      state,
      fighterAttackSubject(state, "Longbow"),
      goblinId,
      wall,
    );
    const saved: unknown = JSON.parse(
      JSON.stringify(Schema.encodeSync(BattleFillSchema)(target)),
    );
    expect(Schema.decodeUnknownSync(BattleFillSchema)(saved)).toEqual(target);
  });
});
