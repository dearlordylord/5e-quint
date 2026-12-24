// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.PROJECTILE_DEFLECTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-wind-wall
// Wind Wall deflects the arrows and bolts that the table says it does: weapon
// and Stat Block attacks at creatures and objects, and an extra attack's
// (ASSUMPTIONS.md A155).
import { DieRollResult, Hp } from "@dnd/shared/types";
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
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
  findHole,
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
  statBlockCatalog,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testCharacterWeaponAttackForUnit,
  unitFeatureDecisionFill,
  unitLibrary,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import { BARDIC_INSPIRATION_DIE_EFFECT_KIND } from "./battle-state-execution.ts";
import { battleObjectId, type BattleEffectExecutionRef } from "./identity.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
} from "./index.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  attackSubject,
  pendingHolesRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";
import {
  attackRollFill,
  battleUnitRefWithSupportProfiles,
  boonOfCombatProwessUnitId,
  bonusSpellAct,
  requireCombatant,
  spellAct,
  spellBattle,
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
  zeroAbilityWeaponAttack,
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
const MISS = { total: 5, naturalD20: 2 } as const;
const MISS_WITH_BARDIC_DIE = {
  ...MISS,
  d20TestAddedDice: [
    {
      kind: "addDie",
      effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
      dieRoll: DieRollResult(6),
    },
  ],
} as const;
const NOT_RANGED = "projectileDeflectedBy is only for a ranged attack.";
const NO_SUCH_WALL =
  "projectileDeflectedBy must name an active area that deflects projectiles.";

type AttackSubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
>;

/**
 * A wizard has raised a wall of wind and ended its turn. Then a Ranger with
 * Horde Breaker acts, then a goblin; a second goblin stands by the first. The
 * wizard may have cast Sanctuary on the first goblin on the turn before.
 */
function behindTheWall({
  weapon = "weapon_longbow",
  wallSpell = { spellId: windWallUnitId, slotLevel: 3 },
  characterUnitRefs = [huntersPreyUnitRef("hordeBreaker")],
  goblinIsWarded = false,
  goblin = {},
}: {
  readonly weapon?: "weapon_longbow" | "weapon_longsword";
  readonly wallSpell?: { readonly spellId: string; readonly slotLevel: 3 | 4 };
  readonly characterUnitRefs?: Parameters<
    typeof characterSeed
  >[0]["characterUnitRefs"];
  readonly goblinIsWarded?: boolean;
  /** Another Stat Block in the goblin's place. */
  readonly goblin?: Pick<
    Parameters<typeof statBlockCreatureInit>[0],
    "statBlock"
  >;
} = {}) {
  const started = startBattleSessionRight({
    battleId: battleId("battle-projectile-deflection"),
    combatants: [
      characterSeed({
        combatantId: windCasterId,
        displayName: "Wind Caster",
        initiative: 30,
        attack: null,
        spellcasting: wizardSpellcasting({
          preparedSpells: [
            spellRecord(wallSpell.spellId),
            spellRecord("sanctuary"),
          ],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: wallSpell.slotLevel, count: 1 },
          ],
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
      statBlockCreatureInit({ initiative: 10, ...goblin }),
      statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
    ],
  });
  const session = goblinIsWarded ? roundAfterSanctuary(started) : started;
  const cast = requireResolved(windWallCast(session, wallSpell)).state;
  const state = afterTurnsOf(cast, windCasterId);
  return {
    wall: windWallEffect(cast, windCasterId).effectRef,
    state,
    session: battleRuntimeSessionForTest({ ...session, state }),
  };
}

function afterTurnsOf(
  state: BattleState,
  ...actorIds: readonly (typeof goblinId)[]
): BattleState {
  return actorIds.reduce(
    (current, actorId) =>
      requireResolved(endTurn({ state: current, actorId })).state,
    state,
  );
}

function roundAfterSanctuary(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const { subject, initialHoles } = bonusSpellAct({
    session,
    spellId: "sanctuary",
  });
  const warded = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        spellTargetListFillForTest(
          findHole(initialHoles, "spellTargetList"),
          windCasterId,
          goblinId,
        ),
      ],
    }),
  ).state;
  return battleRuntimeSessionForTest({
    ...session,
    state: afterTurnsOf(warded, windCasterId, fighterId, goblinId, skeletonId),
  });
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

/** One attack on the object behind the wall, up to its attack roll. */
function objectShot(
  state: BattleState,
  subject: AttackSubject,
  projectileDeflectedBy?: BattleEffectExecutionRef,
) {
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const hole = requireHole(resolve([]), "targetChoice");
  const target: BattleFill = {
    kind: "objectTargetChoice",
    holeId: hole.holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "attackObjectTarget",
        actorId: fighterId,
        objectId,
        range:
          hole.attack?.targetConstraint.kind === "meleeReach"
            ? { kind: "meleeReach" }
            : {
                kind: "rangedRange",
                band: "normal",
                enemyWithin5FeetCanSeeAttacker: false,
              },
        attackerCanSeeObject: true,
        cover: "none",
        armorClass: armorClass(15),
        damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        ...(projectileDeflectedBy === undefined
          ? {}
          : { projectileDeflectedBy }),
      },
    ],
  };
  return {
    aim: () => resolve([target]),
    rolled: (value: Parameters<typeof attackRollFill>[1]) =>
      resolve([
        target,
        attackRollFill(requireHole(resolve([target]), "attackRoll"), value),
      ]),
  };
}

function withoutTheWall(state: BattleState): BattleState {
  return breakBattleConcentration(state, windCasterId);
}

/** Horde Breaker's choice of a second target, after a first arrow that missed. */
function hordeBreakerShot(
  state: BattleState,
  firstDeflectedBy?: BattleEffectExecutionRef,
) {
  const subject = fighterAttackSubject(state, "Longbow");
  const { fills } = shot(state, subject, goblinId, firstDeflectedBy).rolled(
    firstDeflectedBy === undefined ? MISS : HIT,
  );
  const resolve = (more: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [...fills, ...more] });
  const use = unitFeatureDecisionFill(
    requireHole(resolve([]), "unitFeatureDecision"),
    "use",
  );
  const hole = requireHole(resolve([use]), "targetChoice");
  const aim = (deflectedBy?: BattleEffectExecutionRef) => {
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
    return { target, result: resolve([use, target]) };
  };
  return {
    hole,
    aim,
    rolled: (deflectedBy?: BattleEffectExecutionRef) => {
      const { target, result } = aim(deflectedBy);
      const roll = requireHole(result, "attackRoll");
      return resolve([use, target, attackRollFill(roll, NATURAL_20)]);
    },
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

  // classes.md, "Bardic Inspiration": "when the creature fails a D20 Test, the
  // creature can roll the Bardic Inspiration die".
  test("is offered a Bardic Inspiration die, which is spent and mends nothing", () => {
    const { state, wall } = behindTheWall({ characterUnitRefs: [] });
    const inspired = withBardicInspirationDie(state, fighterId);
    const subject = fighterAttackSubject(inspired, "Longbow");
    const plain = shot(inspired, subject, goblinId);
    expect(holeKinds(plain.rolled(MISS).result)).toEqual(["attackRoll"]);
    const deflected = shot(inspired, subject, goblinId, wall);
    for (const roll of [MISS, NATURAL_20]) {
      expect(
        requireHole(deflected.rolled(roll).result, "attackRoll"),
      ).toHaveProperty("bardicInspirationDice");
    }
    const after = requireResolved(
      deflected.rolled(MISS_WITH_BARDIC_DIE).result,
    ).state;
    expect(hp(after, goblinId)).toBe(hp(state, goblinId));
    expect(combatantHasBardicInspirationDie(after, fighterId)).toBe(false);
  });

  test("is Horde Breaker's second, after a first that hit nothing", () => {
    const { state, wall } = behindTheWall();
    const second = hordeBreakerShot(state, wall);
    expect(holeKinds(second.rolled())).toEqual(["rolledDice"]);
    const after = requireResolved(second.rolled(wall)).state;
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
    for (const roll of [NATURAL_20, MISS]) {
      expect(holeKinds(reported.release(roll, wall))).toEqual(["attackRoll"]);
    }
    const after = requireResolved(
      reported.release(MISS_WITH_BARDIC_DIE, wall),
    ).state;
    expect(hp(after, goblinId)).toBe(hp(state, goblinId));
    expect(arrowsLeft(after)).toEqual([4]);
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
    const subject = fighterAttackSubject(state, "Longbow");
    expect(holeKinds(objectShot(state, subject).rolled(NATURAL_20))).toEqual([
      "rolledDice",
    ]);
    const inspired = withBardicInspirationDie(state, fighterId);
    const deflected = objectShot(inspired, subject, wall);
    for (const roll of [NATURAL_20, MISS]) {
      expect(holeKinds(deflected.rolled(roll))).toEqual(["attackRoll"]);
    }
    for (const missed of [
      objectShot(state, subject, wall).rolled(NATURAL_20),
      deflected.rolled(MISS_WITH_BARDIC_DIE),
    ]) {
      const { objectDamages, state: after } = requireResolved(missed);
      expect(objectDamages ?? []).toEqual([]);
      expect(arrowsLeft(after)).toEqual([4]);
    }
  });

  // monsters-A-Z.md, "Sprite", Enchanting Bow: "Hit: 1 Piercing damage, and the
  // target has the Charmed condition until the start of the sprite's next turn."
  test("has none of the hit's other effects", () => {
    const { state, wall } = behindTheWall({
      goblin: {
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_sprite"),
        ),
      },
    });
    const spritesTurn = afterTurnsOf(state, fighterId);
    const subject = attackSubject(spritesTurn, "Enchanting Bow");
    const isCharmed = (projectileDeflectedBy?: BattleEffectExecutionRef) => {
      const after = requireResolved(
        shot(spritesTurn, subject, fighterId, projectileDeflectedBy).rolled(HIT)
          .result,
      ).state;
      return hasCondition(
        combatantConditions(after, requireCombatant(after, fighterId)),
        "charmed",
      );
    };
    expect(isCharmed()).toBe(true);
    expect(isCharmed(wall)).toBe(false);
  });

  // spells.md, "True Strike": "you make one attack with the weapon used in the
  // spell's casting". The arrow is the Shortbow's, not the spell's.
  test("can be True Strike's", () => {
    const session = spellBattle({
      cantrips: [spellRecord(trueStrikeUnitId)],
      preparedSpells: [spellRecord(windWallUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_shortbow"),
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "simple" },
      ],
      casterAmmunitionStocks: [battleAmmunitionStock("arrow", 5)],
    });
    const raised = requireResolved(windWallCast(session)).state;
    const state = afterTurnsOf(raised, spellCasterId, spellTargetId);
    const { subject, initialHoles } = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: trueStrikeUnitId,
    });
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const damageType: BattleFill = {
      kind: "damageTypeChoice",
      holeId: findHole(initialHoles, "damageTypeChoice").holeId,
      value: "radiant",
    };
    const hole = requireHole(resolve([damageType]), "targetChoice");
    if (hole.attack === undefined) throw new Error("Expected a bow's attack.");
    const { selection } = hole.attack;
    const natural20 = (projectileDeflectedBy?: BattleEffectExecutionRef) => {
      const fills = [
        damageType,
        targetFill(hole, spellTargetId, [
          {
            ...attackTargetSpatialFact(spellCasterId, spellTargetId, selection),
            ...(projectileDeflectedBy === undefined
              ? {}
              : { projectileDeflectedBy }),
          },
          ...rangedAttackEnemyProximityFactsForTest(hole),
        ]),
      ];
      const roll = requireHole(resolve(fills), "attackRoll");
      return resolve([...fills, attackRollFill(roll, NATURAL_20)]);
    };
    expect(holeKinds(natural20())).toEqual(["rolledDice"]);
    const wall = windWallEffect(raised, spellCasterId).effectRef;
    const after = requireResolved(natural20(wall)).state;
    expect(hp(after, spellTargetId)).toBe(hp(state, spellTargetId));
  });

  test("can be one that Sanctuary moved to a creature behind the wall", () => {
    const { state, wall } = behindTheWall({
      characterUnitRefs: [],
      goblinIsWarded: true,
    });
    const moved = (
      battle: BattleState,
      projectileDeflectedBy?: BattleEffectExecutionRef,
    ) => {
      const subject = fighterAttackSubject(battle, "Longbow");
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({ state: battle, subject, fills });
      const { target, aim } = shot(battle, subject, goblinId);
      const ward = requireHole(aim(), "targetingSaveInterdictionOutcome");
      return {
        resolve,
        fills: [
          target,
          {
            kind: "targetingSaveInterdictionOutcome",
            holeId: ward.holeId,
            value: {
              succeeded: false,
              withoutRoll: true,
              failedOutcome: {
                kind: "newTarget",
                targetId: skeletonId,
                replacementTargetKind: "attackRoll",
                spatialFacts:
                  shot(battle, subject, skeletonId, projectileDeflectedBy)
                    .target.spatialFacts ?? [],
              },
            },
          },
        ] satisfies readonly BattleFill[],
      };
    };
    const natural20 = (projectileDeflectedBy?: BattleEffectExecutionRef) => {
      const { fills, resolve } = moved(state, projectileDeflectedBy);
      const roll = requireHole(resolve(fills), "attackRoll");
      return resolve([...fills, attackRollFill(roll, NATURAL_20)]);
    };
    expect(holeKinds(natural20())).toEqual(["rolledDice"]);
    const after = requireResolved(natural20(wall)).state;
    expect(hp(after, skeletonId)).toBe(hp(state, skeletonId));

    const ended = moved(withoutTheWall(state), wall);
    expect(ended.resolve(ended.fills)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NO_SUCH_WALL,
    });
  });

  test("misses in a battle saved and read back with the wall standing", () => {
    const { session, wall } = behindTheWall({ characterUnitRefs: [] });
    const retained = retainBattleRuntimeContinuation(session, null);
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    const { state } = restored.success.session;
    const subject = fighterAttackSubject(state, "Longbow");
    expect(
      holeKinds(shot(state, subject, goblinId).rolled(NATURAL_20).result),
    ).toEqual(["rolledDice"]);
    const after = requireResolved(
      shot(state, subject, goblinId, wall).rolled(NATURAL_20).result,
    ).state;
    expect(hp(after, goblinId)).toBe(hp(state, goblinId));
  });
});

describe("an attack's target question", () => {
  const deflectingAreas = (state: BattleState, attackName = "Longbow") =>
    requireHole(
      resolveBattleSubject({
        state,
        subject: fighterAttackSubject(state, attackName),
        fills: [],
      }),
      "targetChoice",
    ).attack?.projectileDeflectingEffectRefs;

  test("lists the standing wall for a ranged attack", () => {
    const { state, wall } = behindTheWall();
    expect(deflectingAreas(state)).toEqual([wall]);
    expect(
      hordeBreakerShot(state, wall).hole.attack?.projectileDeflectingEffectRefs,
    ).toEqual([wall]);
    expect(deflectingAreas(withoutTheWall(state))).toBeUndefined();
  });

  test("keeps its list in a saved battle, which must hold the wall", () => {
    const { state } = behindTheWall();
    const asked = (battle: BattleState) =>
      requireNeedsHoles(
        resolveBattleSubject({
          state: battle,
          subject: fighterAttackSubject(battle, "Longbow"),
          fills: [],
        }),
      );
    const standing = asked(state);
    expect(pendingHolesRoundTrip(standing)).toEqual(
      battleResolutionHolesForTest(standing),
    );
    const ended = asked(withoutTheWall(state));
    expect(pendingHolesRoundTrip(ended)).toEqual(
      battleResolutionHolesForTest(ended),
    );
    expect(() =>
      pendingHolesRoundTrip({ ...standing, snapshot: ended.snapshot }),
    ).toThrow();
  });

  test("lists nothing for a melee attack, or for a wall that deflects nothing", () => {
    expect(
      deflectingAreas(
        behindTheWall({ weapon: "weapon_longsword" }).state,
        "Longsword",
      ),
    ).toBeUndefined();
    expect(
      deflectingAreas(
        behindTheWall({ wallSpell: { spellId: "wall_of_fire", slotLevel: 4 } })
          .state,
      ),
    ).toBeUndefined();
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
    expect(objectShot(state, subject).aim()).toMatchObject({
      tag: "needsHoles",
    });
    expect(objectShot(state, subject, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining(NOT_RANGED),
    });
  });

  test("is refused once the wall's caster loses Concentration", () => {
    const { state, wall } = behindTheWall();
    const ended = withoutTheWall(state);
    const subject = fighterAttackSubject(ended, "Longbow");
    expect(shot(ended, subject, goblinId, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: NO_SUCH_WALL,
    });
    expect(objectShot(ended, subject, wall).aim()).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining(NO_SUCH_WALL),
    });
    expect(hordeBreakerShot(ended).aim(wall).result).toMatchObject({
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
