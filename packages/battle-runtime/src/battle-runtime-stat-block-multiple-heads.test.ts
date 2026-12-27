import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.MULTIPLE_HEADS
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.OPPORTUNITY_ATTACK_REACTION_PER_HEAD
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Hydra":
// - "Multiple Heads": "Whenever the hydra takes 25 damage or more on a single
//   turn, one of its heads dies. The hydra dies if all its heads are dead. At
//   the end of each of its turns when it has at least one living head, the hydra
//   grows two heads for each of its heads that died since its last turn, unless
//   it has taken Fire damage since its last turn. The hydra regains 20 Hit
//   Points when it grows new heads."
// - "Reactive Heads": "For each head the hydra has beyond one, it gets an extra
//   Reaction that can be used only for Opportunity Attacks."
// - "Multiattack": "The hydra makes as many Bite attacks as it has heads."
// ASSUMPTIONS.md A157 says how these are read.
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp, NonNegativeInteger } from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { statBlockMultiattackContinuationActionResourcesAreValid } from "./battle-reducer/action-resource-kinds.ts";
import { zeroHpLifecycleIsTerminal } from "./battle-reducer/creature-state-leaves.ts";
import {
  applyBattleHitPointDamage,
  resolveHpDamage,
} from "./battle-reducer/damage-apply.ts";
import { damageTakenByTarget } from "./battle-reducer/damage-helpers.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleOpportunityAttackThreat,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleEffectExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterSeed,
  damageRollFill,
  discoverBattleActCandidates,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFeet,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  snapshotBattle,
  startBattleRight,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  combatantCanTakeOpportunityAttackReaction,
  combatantCanTakeReactions,
} from "./battle-reducer/creature-state-leaves.ts";
import {
  castDeathWard,
  damageProtections,
  deathWardClericSeed,
} from "./death-ward.test-support.ts";
import { combatantId } from "./identity.ts";
import {
  statBlockExecutionSnapshot,
  statBlockExecutionWithMultipleHeads,
  type StatBlockMultipleHeadsState,
} from "./stat-block-execution-state.ts";
import { battleStateWithStatBlockMechanicsForTest } from "./magic-resistance.test-support.ts";
import {
  castRevivify,
  revivifyBattle,
  withCreature,
  withKilledCreature,
} from "./revivify.test-support.ts";
import { rollAttack, spellAttack } from "./spell-attack-routes.test-support.ts";
import {
  burningHandsUnitId,
  fireBoltUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole as requireInitialHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const hydraId = combatantId("combatant:hydra");
const hydraStatBlock = assertStatBlockForTest(
  statBlockCatalog,
  statBlockId("stat_block_hydra"),
);
const hydraInit = (
  initiative: number,
  hitPoints: { readonly currentHp?: number; readonly tempHp?: number } = {},
) =>
  statBlockCreatureInit({
    combatantId: hydraId,
    statBlock: hydraStatBlock,
    initiative,
    ...hitPoints,
  });

const battle = (
  order: "fighterFirst" | "hydraFirst",
  hitPoints?: Parameters<typeof hydraInit>[1],
) =>
  startBattleRight({
    battleId: battleId("battle:hydra"),
    combatants: [
      characterSeed({ initiative: 15 }),
      hydraInit(order === "hydraFirst" ? 20 : 1, hitPoints),
    ],
  });

function headsOf(state: BattleState, creatureId = hydraId) {
  const { origin } = requireCombatant(state, creatureId);
  const heads =
    origin.kind === "statBlock" ? origin.execution.multipleHeads : undefined;
  if (heads === undefined) throw new Error("Expected a creature with heads.");
  return heads;
}

/** The creature with some of its heads' counts set. */
function withHeadCounts(
  creature: BattleCreatureState,
  counts: Partial<StatBlockMultipleHeadsState>,
): BattleCreatureState {
  const { origin } = creature;
  if (
    origin.kind !== "statBlock" ||
    origin.execution.multipleHeads === undefined
  ) {
    throw new Error("Expected a creature with heads.");
  }
  return {
    ...creature,
    origin: {
      ...origin,
      execution: statBlockExecutionWithMultipleHeads(origin.execution, {
        ...origin.execution.multipleHeads,
        ...counts,
      }),
    },
  };
}
const withLivingHeads = (state: BattleState, heads: number): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(
    hydraId,
    withHeadCounts(requireCombatant(state, hydraId), {
      livingHeads: NonNegativeInteger(heads),
    }),
  ),
});
const livingHeads = (state: BattleState) => headsOf(state).livingHeads;
const hitPoints = (state: BattleState) =>
  Number(requireCombatant(state, hydraId).hp);
const isDead = (state: BattleState) =>
  zeroHpLifecycleIsTerminal(requireCombatant(state, hydraId));

function takeDamage(
  state: BattleState,
  damageAmount: number,
  damageType: DamageType = "slashing",
): BattleState {
  const target = requireCombatant(state, hydraId);
  return applyBattleHitPointDamage({
    state,
    target,
    ...damageTakenByTarget(
      state,
      target,
      new Map([[damageType, damageAmount]]),
    ),
    deathFailuresAtZeroHp: 1,
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
  });
}

const afterTurnOf = (
  state: BattleState,
  actorId: typeof fighterId | typeof hydraId,
) => requireResolved(endTurn({ state, actorId })).state;

describe("a head dies", () => {
  test.each([
    { taken: [24], heads: 5 },
    { taken: [25], heads: 4 },
    { taken: [12, 13], heads: 4 },
    { taken: [80], heads: 4 },
    { taken: [25, 25], heads: 4 },
  ])("$taken damage in one turn leaves $heads heads", ({ taken, heads }) => {
    const after = taken.reduce<BattleState>(
      (state, amount) => takeDamage(state, amount),
      battle("fighterFirst"),
    );
    expect(livingHeads(after)).toBe(heads);
  });

  test("each turn counts its damage anew, whoever's turn it is", () => {
    const start = battle("fighterFirst");
    const wounded = afterTurnOf(takeDamage(start, 24), fighterId);
    expect(livingHeads(takeDamage(wounded, 24))).toBe(5);
    const lostOne = afterTurnOf(takeDamage(start, 25), fighterId);
    expect(livingHeads(takeDamage(lostOne, 25))).toBe(3);
  });

  test("damage its Temporary Hit Points take counts", () => {
    const after = takeDamage(battle("fighterFirst", { tempHp: 30 }), 25);
    expect([livingHeads(after), hitPoints(after)]).toEqual([4, 184]);
  });

  test("a weapon's damage brings the turn's total to 25", () => {
    const start = takeDamage(battle("fighterFirst"), 24);
    const subject = fighterAttackSubject(start);
    const hit = rollAttack({
      state: start,
      subject,
      targetId: hydraId,
      distanceFeet: 5,
      attackRoll: { total: 25, naturalD20: 15 },
    });
    if (hit.result.tag !== "needsHoles") throw new Error("Expected a hit.");
    const damage = battleResolutionHolesForTest(hit.result).find(
      (hole) => hole.kind === "rolledDice",
    );
    if (damage === undefined) throw new Error("Expected the damage roll.");
    const { state } = requireResolved(
      resolveBattleSubject({
        state: start,
        subject,
        fills: [...hit.fills, damageRollFill(damage, 1)],
      }),
    );
    expect(headsOf(state)).toMatchObject({
      livingHeads: 4,
      headsDiedSinceLastTurn: 1,
      growthPrevented: false,
    });
  });

  test("the hydra dies with its last head, whatever its Hit Points", () => {
    const twoTurns = [1, 2, 3, 4].reduce<BattleState>((state) => {
      const lost = afterTurnOf(takeDamage(state, 25, "fire"), fighterId);
      return afterTurnOf(lost, hydraId);
    }, battle("fighterFirst"));
    expect([livingHeads(twoTurns), hitPoints(twoTurns)]).toEqual([1, 84]);

    const target = requireCombatant(twoTurns, hydraId);
    const last = resolveHpDamage({
      state: twoTurns,
      target,
      damageAmount: 25,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
    });
    expect(last.targetReducedToZeroHitPoints).toBe(true);

    const killed = takeDamage(twoTurns, 25);
    const dead = requireCombatant(killed, hydraId);
    expect(Number(dead.hp)).toBe(0);
    expect(
      snapshotBattle(killed).combatants.find(
        (creature) => creature.combatantId === hydraId,
      ),
    ).toMatchObject({ hp: 0, zeroHpLifecycle: { dead: true } });
    // What it takes afterwards changes nothing.
    expect(headsOf(takeDamage(killed, 25))).toEqual(headsOf(killed));
  });

  // RAW: spells.md, "Death Ward": "The first time the target would drop to 0 Hit
  // Points before the spell ends, the target instead drops to 1 Hit Point, and
  // the spell ends. If the spell is still in effect when the target is subjected
  // to an effect that would kill it instantly without dealing damage, that effect
  // is negated".
  test.each([
    {
      heads: 5,
      currentHp: 20,
      left: { heads: 4, hitPoints: 1, dead: false, wards: 0 },
    },
    {
      heads: 1,
      currentHp: 20,
      left: { heads: 0, hitPoints: 0, dead: true, wards: 0 },
    },
    {
      heads: 1,
      currentHp: 184,
      left: { heads: 0, hitPoints: 0, dead: true, wards: 1 },
    },
  ])(
    "Death Ward answers a drop to 0 Hit Points, not the last head's death: $heads heads, $currentHp Hit Points",
    ({ heads, currentHp, left }) => {
      const start = startBattleRight({
        battleId: battleId("battle:warded-hydra"),
        combatants: [
          deathWardClericSeed({ initiative: 20 }),
          hydraInit(1, { currentHp }),
        ],
      });
      const warded = castDeathWard(start, fighterId, hydraId).state;
      const damaged = takeDamage(withLivingHeads(warded, heads), 25);
      expect({
        heads: livingHeads(damaged),
        hitPoints: hitPoints(damaged),
        dead: isDead(damaged),
        wards: damageProtections(damaged, hydraId).length,
      }).toEqual(left);
    },
  );

  test("a saved battle can't have a living hydra without a head", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle:saved-hydra"),
      combatants: [characterSeed({ initiative: 15 }), hydraInit(1)],
    });
    const isRestored = (state: BattleState) =>
      Result.isSuccess(
        restoreBattleRuntimeContinuation(
          Result.getOrThrow(
            retainBattleRuntimeContinuation(
              battleRuntimeSessionWithState(session, state),
              null,
            ),
          ),
        ),
      );
    const lastHead = withLivingHeads(session.state, 1);
    expect(isRestored(lastHead)).toBe(true);
    expect(isRestored(takeDamage(lastHead, 25))).toBe(true);
    expect(isRestored(withLivingHeads(session.state, 0))).toBe(false);
  });

  test("a hydra that died with its last head has it again when it revives", () => {
    const session = revivifyBattle({ targetStatBlock: hydraStatBlock });
    const revivedWith = (heads: {
      readonly livingHeads: number;
      readonly headsDiedSinceLastTurn: number;
    }) => {
      const dead = withCreature(
        withKilledCreature(session, spellTargetId),
        spellTargetId,
        (creature) =>
          withHeadCounts(creature, {
            livingHeads: NonNegativeInteger(heads.livingHeads),
            headsDiedSinceLastTurn: NonNegativeInteger(
              heads.headsDiedSinceLastTurn,
            ),
          }),
      );
      const { state } = castRevivify(dead, spellTargetId);
      expect(Number(requireCombatant(state, spellTargetId).hp)).toBe(1);
      return headsOf(state, spellTargetId);
    };
    expect(
      revivedWith({ livingHeads: 0, headsDiedSinceLastTurn: 2 }),
    ).toMatchObject({ livingHeads: 1, headsDiedSinceLastTurn: 1 });
    // Its Hit Points killed it, and its heads are as they were.
    expect(
      revivedWith({ livingHeads: 3, headsDiedSinceLastTurn: 2 }),
    ).toMatchObject({ livingHeads: 3, headsDiedSinceLastTurn: 2 });
  });
});

describe("heads grow back at the end of its turn", () => {
  const wounded = (damageType: DamageType) => {
    const first = takeDamage(battle("fighterFirst"), 30, damageType);
    return takeDamage(afterTurnOf(first, fighterId), 30);
  };

  test("two for each that died, and 20 Hit Points once", () => {
    const state = wounded("cold");
    expect([livingHeads(state), hitPoints(state)]).toEqual([3, 124]);
    const grown = afterTurnOf(state, hydraId);
    expect([livingHeads(grown), hitPoints(grown)]).toEqual([7, 144]);
    expect(headsOf(grown).headsDiedSinceLastTurn).toBe(0);

    // Nothing died since, so nothing grows at the end of its next turn.
    const next = afterTurnOf(afterTurnOf(grown, fighterId), hydraId);
    expect([livingHeads(next), hitPoints(next)]).toEqual([7, 144]);
  });

  test("not after Fire damage, and those heads stay dead", () => {
    const burned = afterTurnOf(wounded("fire"), hydraId);
    expect([livingHeads(burned), hitPoints(burned)]).toEqual([3, 124]);
    const next = afterTurnOf(afterTurnOf(burned, fighterId), hydraId);
    expect(livingHeads(next)).toBe(3);
    // The Fire damage counted for one turn only.
    const lostOne = afterTurnOf(takeDamage(next, 25), fighterId);
    expect(livingHeads(afterTurnOf(lostOne, hydraId))).toBe(4);
  });

  test("Fire damage it is immune to doesn't stop them", () => {
    const immune = battleStateWithStatBlockMechanicsForTest(
      wounded("cold"),
      hydraId,
      { immunities: { damageTypes: ["fire"], conditions: [] } },
    );
    expect(
      livingHeads(afterTurnOf(takeDamage(immune, 30, "fire"), hydraId)),
    ).toBe(7);
  });

  test("not on a hydra its Hit Points killed with heads left", () => {
    const dead = takeDamage(wounded("cold"), 200);
    expect([livingHeads(dead), isDead(dead)]).toEqual([3, true]);
    const turnEnded = afterTurnOf(dead, hydraId);
    expect([livingHeads(turnEnded), hitPoints(turnEnded)]).toEqual([3, 0]);
  });

  test("they grow without Hit Points while it can't regain any", () => {
    const state = wounded("cold");
    const hydra = requireCombatant(state, hydraId);
    const chilled: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(hydraId, {
        ...hydra,
        activeEffects: [
          ...hydra.activeEffects,
          {
            kind: "hitPointRegainPrevented",
            effectRef: battleEffectExecutionRefForTest("regain-prevented"),
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "regain-prevented-source",
            ),
            sourceCombatantId: fighterId,
            expiresAt: finiteConcentrationForTest(fighterId, {
              unit: "round",
              amount: 3,
            }),
          },
        ],
      }),
    };
    const grown = afterTurnOf(chilled, hydraId);
    expect([livingHeads(grown), hitPoints(grown)]).toEqual([7, 124]);
  });

  test("not while it burns", () => {
    const burning = battleStateWithAllocatedEffectForTest({
      state: takeDamage(battle("fighterFirst"), 30),
      ownerId: hydraId,
      effect: {
        kind: "burning",
        sourceProcedureRef: battleProcedureExecutionRefForTest("fire-source"),
        sourceCombatantId: fighterId,
        outlivesSource: true,
        expiresAt: { kind: "untilExtinguished" },
      },
    });
    const fire = requireHole(
      endTurn({ state: burning, actorId: fighterId }),
      "rolledDice",
    );
    const { state } = requireResolved(
      endTurn({
        state: burning,
        actorId: fighterId,
        fills: [damageRollFillWithGroups(fire, [[3]])],
      }),
    );
    expect(headsOf(state).growthPrevented).toBe(true);
    expect(livingHeads(afterTurnOf(state, hydraId))).toBe(4);
  });

  test("a spell's Fire damage is noted", () => {
    const { state, subject } = spellAttack(fireBoltUnitId, {
      targetStatBlock: hydraStatBlock,
    });
    const hit = rollAttack({
      state,
      subject,
      targetId: spellTargetId,
      distanceFeet: 5,
      attackRoll: { total: 25, naturalD20: 15 },
    });
    const damage = battleResolutionHolesForTest(
      hit.result.tag === "needsHoles"
        ? hit.result
        : (() => {
            throw new Error("Expected a hit.");
          })(),
    ).find((hole) => hole.kind === "rolledDice");
    if (damage === undefined) throw new Error("Expected the damage roll.");
    const burned = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hit.fills, damageRollFill(damage, 6)],
      }),
    ).state;
    expect(headsOf(burned, spellTargetId)).toMatchObject({
      damageTakenThisTurn: 6,
      growthPrevented: true,
    });
  });

  test.each([
    { outcome: "success", succeeded: true, damage: 6 },
    { outcome: "failure", succeeded: false, damage: 12 },
  ])(
    "Burning Hands' Fire damage is noted on a $outcome",
    ({ succeeded, damage }) => {
      const session = spellBattle({
        preparedSpells: [spellRecord(burningHandsUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
        targetStatBlock: hydraStatBlock,
      });
      const { subject, initialHoles } = spellAct({
        session,
        spellId: burningHandsUnitId,
        slotLevel: 1,
      });
      const save = savingThrowOutcomeFill(
        requireInitialHole(initialHoles, "savingThrowOutcome"),
        [{ targetId: spellTargetId, succeeded, withoutRoll: true }],
      );
      const { state } = session;
      const damageRoll = requireResultHole(
        resolveBattleSubject({ state, subject, fills: [save] }),
        "rolledDice",
      );
      const burned = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [save, damageRollFillWithGroups(damageRoll, [[4, 4, 4]])],
        }),
      ).state;
      expect(headsOf(burned, spellTargetId)).toMatchObject({
        damageTakenThisTurn: damage,
        growthPrevented: true,
      });
    },
  );

  test("the Fire part of a weapon's damage is noted", () => {
    const state = startBattleRight({
      battleId: battleId("battle:hydra-and-azer"),
      combatants: [
        statBlockCreatureInit({
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_azer_sentinel"),
          ),
          initiative: 20,
        }),
        hydraInit(1),
      ],
    });
    const subject = statBlockAttackSubjectForTest(
      state,
      goblinId,
      "Burning Hammer",
      "actions",
    );
    const hit = rollAttack({
      state,
      subject,
      targetId: hydraId,
      distanceFeet: 5,
      attackRoll: { total: 25, naturalD20: 15 },
    });
    const damageRoll = requireResultHole(hit.result, "rolledDice");
    const burned = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...hit.fills, damageRollFillWithGroups(damageRoll, [[5], [3]])],
      }),
    ).state;
    expect(headsOf(burned)).toMatchObject({ growthPrevented: true });
  });
});

describe("Multiattack", () => {
  const attackSubjects = (state: BattleState) =>
    discoverBattleActCandidates(state).flatMap(({ subject }) =>
      subject.tag === "action" && subject.action === "attack" ? [subject] : [],
    );

  function takeMultiattack(state: BattleState): BattleState {
    const subject = discoverBattleActCandidates(state).find(
      (candidate) =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "multiattack",
    )?.subject;
    if (subject === undefined) throw new Error("Expected its Multiattack.");
    return requireResolved(resolveBattleSubject({ state, subject, fills: [] }))
      .state;
  }

  function missWithBite(state: BattleState): BattleState {
    const subject = attackSubjects(state)[0];
    if (subject === undefined) throw new Error("Expected another Bite.");
    return requireResolved(
      rollAttack({
        state,
        subject,
        targetId: fighterId,
        distanceFeet: 5,
        attackRoll: { total: 2, naturalD20: 1 },
      }).result,
    ).state;
  }

  /** How many Bites the Multiattack makes until none is left. */
  function bites(
    start: BattleState,
    afterFirstBite: (state: BattleState) => BattleState = (state) => state,
  ): number {
    let state = takeMultiattack(start);
    let count = 0;
    while (attackSubjects(state).length > 0) {
      state = missWithBite(state);
      count += 1;
      if (count === 1) state = afterFirstBite(state);
      assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(state));
    }
    return count;
  }

  test("one Bite for each of its five heads", () => {
    expect(bites(battle("hydraFirst"))).toBe(5);
  });

  test("one for each head that lives, and for each it grew", () => {
    const wounded = takeDamage(battle("hydraFirst"), 25);
    expect(bites(wounded)).toBe(4);
    const grown = afterTurnOf(afterTurnOf(wounded, hydraId), fighterId);
    expect(bites(grown)).toBe(6);
  });

  test("a saved battle can't have a Bite for a head that died before it", () => {
    const pendingBitesAreValid = (state: BattleState, extraBites: number) => {
      const { origin } = requireCombatant(state, hydraId);
      if (origin.kind !== "statBlock") throw new Error("Expected a hydra.");
      const { actionResources } = state.currentTurnResources;
      const pending = actionResources.filter(
        (resource) => resource.source === "statBlockMultiattack",
      );
      return statBlockMultiattackContinuationActionResourcesAreValid(
        [...actionResources, ...pending.slice(0, extraBites)],
        hydraId,
        statBlockExecutionSnapshot(origin.execution),
      );
    };
    const lostOne = afterTurnOf(
      takeDamage(battle("fighterFirst"), 25),
      fighterId,
    );
    const taken = takeMultiattack(lostOne);
    expect(pendingBitesAreValid(taken, 0)).toBe(true);
    expect(pendingBitesAreValid(taken, 1)).toBe(false);
    // The head that dies now had its Bite when the Multiattack was taken.
    expect(pendingBitesAreValid(takeDamage(taken, 25), 0)).toBe(true);
    // A wound that kills no head leaves the four Bites it took.
    expect(pendingBitesAreValid(takeDamage(taken, 1), 1)).toBe(false);
    // So does a head that died earlier on the same turn.
    const lostOnItsTurn = takeMultiattack(takeDamage(battle("hydraFirst"), 25));
    expect(pendingBitesAreValid(lostOnItsTurn, 0)).toBe(true);
    expect(pendingBitesAreValid(lostOnItsTurn, 1)).toBe(false);
  });

  test("a head that dies during it doesn't take a Bite away", () => {
    expect(bites(battle("hydraFirst"), (state) => takeDamage(state, 25))).toBe(
      5,
    );
  });
});

describe("Reactive Heads", () => {
  /** The Fighter's turn, then a Goblin's, then the hydra's. */
  const start = () =>
    startBattleRight({
      battleId: battleId("battle:reactive-heads"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
        hydraInit(1),
      ],
    });

  function movePast(
    state: BattleState,
    moverId: typeof fighterId | typeof goblinId = fighterId,
    otherThreats: readonly BattleOpportunityAttackThreat[] = [],
  ): BattleResolutionResult {
    const subject: BattleSubject = {
      tag: "runtimeCommand",
      actorId: moverId,
      command: "move",
    };
    const hole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "movement",
    );
    return resolveBattleSubject({
      state,
      subject,
      fills: [
        movementFill(hole, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: hydraId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                statBlockAttackSubjectForTest(
                  state,
                  hydraId,
                  "Bite",
                  "actions",
                ),
              ),
            },
            ...otherThreats,
          ],
        }),
      ],
    });
  }

  /** The Reaction the battle waits for, once a Bite ends or the move begins. */
  const pendingReaction = (result: BattleResolutionResult) => {
    if (result.tag === "invalid") throw new Error(result.message);
    return battleFrontierInterruptDecisionForState(result.state);
  };
  const isOffered = (result: BattleResolutionResult) =>
    pendingReaction(result)?.decisionHole.trigger === "opportunityAttack";

  function decisionFor(result: BattleResolutionResult) {
    const pending = pendingReaction(result);
    if (result.tag === "invalid" || pending === null) {
      throw new Error("Expected the Reaction decision.");
    }
    return { state: result.state, pending };
  }

  /** A Bite that misses, or one whose damage would drop what it hits to 0. */
  function bite(
    offered: BattleResolutionResult,
    outcome: "miss" | "drop" | "knockOut" = "miss",
  ): BattleResolutionResult {
    const { state, pending } = decisionFor(offered);
    const choice = reactionChoiceWithSubject(pending.choices);
    const started = resolveBattleInterrupt({
      state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: hydraId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (started.tag !== "needsHoles") throw new Error("Expected its roll.");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: started.state,
        subject: choice.subject,
        fills,
      });
    const roll = attackRollFill(
      requireHole(started, "attackRoll"),
      outcome === "miss"
        ? { total: 2, naturalD20: 2 }
        : { total: 25, naturalD20: 17 },
    );
    const rolled = resolve([roll]);
    if (outcome === "miss") return rolled;
    const damage = damageRollFill(requireHole(rolled, "rolledDice"), 10);
    const disposition = attackDamageDispositionFill(
      requireHole(resolve([roll, damage]), "attackDamageDisposition"),
      { kind: outcome === "knockOut" ? "knockOut" : "ordinaryDamage" },
    );
    return resolve([roll, damage, disposition]);
  }

  function decline(offered: BattleResolutionResult): BattleResolutionResult {
    const { state, pending } = decisionFor(offered);
    return resolveBattleInterrupt({
      state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "decline",
        responderId: hydraId,
      }),
    });
  }

  /** Bites until the trigger offers no more. */
  function biteWhileOffered(offered: BattleResolutionResult) {
    let result = offered;
    let count = 0;
    while (isOffered(result)) {
      result = bite(result);
      count += 1;
    }
    return { count, state: requireResolved(result).state };
  }
  const reactionAvailable = (state: BattleState) =>
    requireCombatant(state, hydraId).reactionAvailable;

  test("a hit that denies it Reactions denies those of its heads", () => {
    const state = start();
    const denied = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: hydraId,
      effect: {
        kind: "reactionsDenied",
        sourceProcedureRef: battleProcedureExecutionRefForTest("blade-source"),
        sourceCombatantId: fighterId,
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      },
    });
    const canReact = (battleState: BattleState) => {
      const hydra = requireCombatant(battleState, hydraId);
      return [
        combatantCanTakeReactions(battleState, hydra),
        combatantCanTakeOpportunityAttackReaction(battleState, hydra),
      ];
    };
    expect(canReact(state)).toEqual([true, true]);
    expect(canReact(denied)).toEqual([false, false]);
    expect(isOffered(movePast(denied))).toBe(false);
  });

  test.each([5, 2, 1])(
    "with %i heads it makes as many Opportunity Attacks on one creature",
    (heads) => {
      const { count, state } = biteWhileOffered(
        movePast(withLivingHeads(start(), heads)),
      );
      expect(count).toBe(heads);
      expect(reactionAvailable(state)).toBe(false);
      // None is left for that turn or the Goblin's.
      expect(isOffered(movePast(state))).toBe(false);
      const goblinTurn = afterTurnOf(state, fighterId);
      expect(isOffered(movePast(goblinTurn, goblinId))).toBe(false);
      // They come back at the start of its turn.
      const ownTurn = requireResolved(
        endTurn({ state: goblinTurn, actorId: goblinId }),
      ).state;
      expect(reactionAvailable(ownTurn)).toBe(true);
      expect(headsOf(ownTurn).opportunityAttackReactionsSpent).toBe(0);
    },
  );

  test("declining ends it for that trigger, and keeps the other Reactions", () => {
    const biteOnce = bite(movePast(start()));
    expect(isOffered(biteOnce)).toBe(true);
    const { state } = requireResolved(decline(biteOnce));
    expect(headsOf(state).opportunityAttackReactionsSpent).toBe(1);
    expect(reactionAvailable(state)).toBe(true);
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(state));

    const { count } = biteWhileOffered(
      movePast(afterTurnOf(state, fighterId), goblinId),
    );
    expect(count).toBe(4);
  });

  test("the ordinary Reaction is the last it uses", () => {
    const { state } = requireResolved(
      decline(bite(movePast(withLivingHeads(start(), 2)))),
    );
    expect(reactionAvailable(state)).toBe(true);
  });

  test("it stops when the creature that provoked it dies", () => {
    const goblinTurn = afterTurnOf(start(), fighterId);
    const bitten = bite(movePast(goblinTurn, goblinId), "drop");
    const { state } = requireResolved(bitten);
    expect(Number(requireCombatant(state, goblinId).hp)).toBe(0);
    expect(isOffered(bitten)).toBe(false);
    expect(headsOf(state).opportunityAttackReactionsSpent).toBe(1);
    expect(reactionAvailable(state)).toBe(true);
    expect(Number(requireCombatant(state, goblinId).movementSpentFeet)).toBe(0);
  });

  test.each([
    ["dying", "drop", 0],
    ["knocked out", "knockOut", 1],
  ] as const)(
    "it stops when its Bite leaves a character Unconscious, %s",
    (_name, outcome, hitPoints) => {
      const battle = start();
      const healthy = requireCombatant(battle, fighterId);
      if (healthy.positiveHpUnconscious !== null) {
        throw new Error("Expected a conscious Fighter.");
      }
      const wounded: BattleState = {
        ...battle,
        combatants: new Map(battle.combatants).set(fighterId, {
          ...healthy,
          hp: Hp(5),
        }),
      };
      const bitten = bite(movePast(wounded), outcome);
      const { state } = requireResolved(bitten);
      const fighter = requireCombatant(state, fighterId);
      expect(Number(fighter.hp)).toBe(hitPoints);
      expect(zeroHpLifecycleIsTerminal(fighter)).toBe(false);
      expect(isOffered(bitten)).toBe(false);
      expect(headsOf(state).opportunityAttackReactionsSpent).toBe(1);
    },
  );

  test("nor is a second creature the same move provoked asked then", () => {
    const goblinTurn = afterTurnOf(start(), fighterId);
    const provoking = movePast(goblinTurn, goblinId, [
      {
        reactorId: fighterId,
        distanceFeet: movementFeet(5),
        ...attackExecutionSelectionForSubjectForTest(
          fighterAttackSubject(goblinTurn),
        ),
      },
    ]);
    const asked = (result: BattleResolutionResult) =>
      pendingReaction(result)?.decisionHole.eligibleResponders ?? [];
    expect(asked(provoking)).toEqual([hydraId, fighterId]);
    expect(asked(bite(provoking))).toEqual([hydraId, fighterId]);
    expect(asked(bite(provoking, "drop"))).toEqual([]);
  });
});
