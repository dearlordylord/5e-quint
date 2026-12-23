// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SMOTHERING_GRAPPLE
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Animated Rug of Smothering,
// "Smother", and Tarrasque, "Bite"; rules-glossary.md, "Suffocation [Hazard]".
// The readings of them are in ASSUMPTIONS.md A158.
import { difficultyClass, Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  grappleOutcomeFill,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  afterMultiattack,
  battleAfterAttack,
  battleWith,
  combatantHasCondition,
  concentrates,
  concentrating,
  CRITICAL_HIT,
  HIT,
  HIT_WITH_ADVANTAGE,
  hpLost,
  MISS,
  monster,
  offeredActsRoundTrip,
  pendingHolesRoundTrip,
  provokingMove,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { bonusSpellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  mistyStepUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";

const RUG = "animated_rug_of_smothering";
const SMOTHER = "Smother";
const secondTargetId = combatantId("second-target");

type Choice = "use" | "decline";

const rug = (target?: string): BattleState =>
  battleWith(RUG, target === undefined ? {} : { target });

const rugAndTwoTargets = (): BattleState =>
  battleWith(RUG, { others: [monster("goblin_warrior", secondTargetId, 5)] });

/** The answer to whether the hit smothers its target. */
const answering =
  (choice: Choice) =>
  (asked: BattleResolutionResult): BattleFill =>
    unitFeatureDecisionFill(requireHole(asked, "unitFeatureDecision"), choice);

/** The rug's Smother at the fighter's place, up to and with its choice. */
const smother = (
  choice: Choice,
  input: Omit<Partial<Parameters<typeof rolledAttack>[0]>, "attackName"> = {},
) => {
  const { state = rug(), ...rest } = input;
  const { subject, fills, result } = rolledAttack({
    notation: "static",
    ...rest,
    state,
    attackName: SMOTHER,
  });
  const decided = [...fills, answering(choice)(result)];
  return {
    subject,
    fills: decided,
    result: resolveBattleSubject({ state, subject, fills: decided }),
  };
};

const smothered = (state: BattleState = rug()): BattleState =>
  requireResolved(smother("use", { state }).result).state;

const smotherings = (state: BattleState) =>
  requireCombatant(state, fighterId).activeEffects.flatMap((effect) =>
    effect.kind === "smotheringGrapple" ? [effect] : [],
  );

const expectSmothered = (state: BattleState) => {
  expect(state.grapples).toHaveLength(1);
  expect(smotherings(state)).toHaveLength(1);
};

/** A freed target has nothing left of what the rug did to it. */
const expectFree = (state: BattleState) => {
  expect(state.grapples).toEqual([]);
  for (const condition of ["grappled", "restrained", "blinded"] as const) {
    expect(combatantHasCondition(state, condition)).toBe(false);
  }
  if (state.combatants.has(fighterId)) expect(smotherings(state)).toEqual([]);
};

const exhaustion = (state: BattleState) =>
  requireCombatant(state, fighterId).exhaustionLevel;

const afterTurnOf = (
  state: BattleState,
  actorId: CombatantId,
  fills: readonly BattleFill[] = [],
): BattleState => requireResolved(endTurn({ state, actorId, fills })).state;

const startDamageFill = (
  state: BattleState,
  dice: readonly [number, number] = [2, 3],
) =>
  damageRollFillWithGroups(
    requireHole(endTurn({ state, actorId: goblinId }), "rolledDice"),
    [dice],
  );

/** The start of the smothered fighter's turn, with the 2d6 it takes rolled. */
const fightersTurn = (
  state: BattleState,
  dice?: readonly [number, number],
): BattleState => afterTurnOf(state, goblinId, [startDamageFill(state, dice)]);

/** Whether the battle offers the rug's Smother. */
const offersSmother = (state: BattleState) => {
  const { procedureRef } = attackSubject(rug(), SMOTHER);
  return discoverBattleActCandidates(state).some(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.procedureRef === procedureRef,
  );
};

const withExhaustion = (state: BattleState, level: 1 | 5): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(fighterId, {
    ...requireCombatant(state, fighterId),
    exhaustionLevel: level,
  }),
});

describe("battle runtime: a rug that can smother instead of dealing damage", () => {
  test("its hit asks which, before any damage", () => {
    const pending = requireNeedsHoles(
      rolledAttack({ state: rug(), attackName: SMOTHER }).result,
    );
    const hole = requireHole(pending, "unitFeatureDecision");

    expect(battleResolutionHolesForTest(pending)).toEqual([hole]);
    expect(hole.choices).toEqual(["use", "decline"]);
    expect(pendingHolesRoundTrip(pending)).toEqual([hole]);
  });

  test("smothering deals no damage, critical hit or not", () => {
    const state = rug();
    for (const notation of ["static", "rolled"] as const) {
      for (const roll of [HIT, CRITICAL_HIT]) {
        const { result } = smother("use", { state, notation, roll });
        const after = requireResolved(result).state;

        expect(hpLost(state, after)).toBe(0);
        expectSmothered(after);
      }
    }
  });

  test("the target is held against the escape DC, with all three conditions", () => {
    const state = rug();
    const after = smothered(state);
    const { procedureRef } = attackSubject(state, SMOTHER);

    expect(after.grapples).toEqual([
      {
        grapplerId: goblinId,
        targetId: fighterId,
        escapeDc: 13,
        reachFeet: 5,
        attackProcedureRef: procedureRef,
        conditionWhileGrappled: "restrained",
      },
    ]);
    expect(smotherings(after)).toMatchObject([
      {
        sourceCombatantId: goblinId,
        sourceProcedureRef: procedureRef,
        covering: { condition: "blinded", exhaustionLevelsGained: 0 },
        expiresAt: { kind: "untilGrappleEnds" },
      },
    ]);
    for (const condition of ["grappled", "restrained", "blinded"] as const) {
      expect(combatantHasCondition(after, condition)).toBe(true);
    }
    expect(snapshotRoundTrip(after)).toEqual(snapshotBattle(after));
  });

  test("the hit deals its damage and grapples no one if it doesn't", () => {
    const state = rug();
    const after = requireResolved(smother("decline", { state }).result).state;

    expect(hpLost(state, after)).toBe(10);
    expectFree(after);
  });

  test("the damage dice are rolled only once it has declined", () => {
    const state = rug();
    const { subject, fills, result } = smother("decline", {
      state,
      notation: "rolled",
    });
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          damageRollFillWithGroups(requireHole(result, "rolledDice"), [[4, 5]]),
        ],
      }),
    ).state;

    expect(hpLost(state, after)).toBe(12);
    expectFree(after);
  });

  test("a hit whose grapple can't take hold isn't asked, and deals damage", () => {
    const held: BattleState = {
      ...rugAndTwoTargets(),
      grapples: [
        {
          grapplerId: secondTargetId,
          targetId: fighterId,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    };

    for (const state of [
      rug("ogre"),
      withImmunityTo(rug(), SMOTHER, "grappled"),
      held,
    ]) {
      const after = battleAfterAttack({ state, attackName: SMOTHER });
      expect(hpLost(state, after)).toBe(10);
      expect(smotherings(after)).toEqual([]);
      expect(after.grapples).toEqual(state.grapples);
    }
  });

  test("a miss isn't asked and does nothing", () => {
    const state = rug();
    const after = battleAfterAttack({
      state,
      attackName: SMOTHER,
      roll: MISS,
    });

    expect(hpLost(state, after)).toBe(0);
    expectFree(after);
  });

  test("an answer to a question that isn't asked is refused", () => {
    const answer = smother("use").fills.slice(-1);
    for (const [state, roll] of [
      [rug(), MISS],
      [rug("ogre"), HIT],
    ] as const) {
      const { subject, fills } = rolledAttack({
        state,
        attackName: SMOTHER,
        roll,
        notation: "static",
      });
      expect(
        resolveBattleSubject({ state, subject, fills: [...fills, ...answer] }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("only smothering or not is an answer", () => {
    const state = rug();
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: SMOTHER,
    });
    const answer = answering("use")(result);
    if (answer.kind !== "unitFeatureDecision") return failNoGrapple();

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [...fills, { ...answer, value: "push" }],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("damage it doesn't deal can't break Concentration", () => {
    const state = concentrating(rug(), SMOTHER);

    expect(concentrates(smothered(state))).toBe(true);
    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(smother("decline", { state }).result),
      ),
    ).toMatchObject([{ kind: "concentrationSavingThrow" }]);
  });

  test("an Opportunity Attack and a readied attack can smother too", () => {
    const state = afterTurnOf(rug(), goblinId);

    for (const result of [
      rolledReadiedAttack(state, SMOTHER, [], answering("use")),
      ...(["damageRoll", "savingThrow"] as const).map((stage) =>
        rolledOpportunityAttack({
          state,
          attackName: SMOTHER,
          [stage]: answering("use"),
        }),
      ),
    ]) {
      const after = requireResolved(result).state;
      expect(hpLost(state, after)).toBe(0);
      expectSmothered(after);
    }
    const declined = requireResolved(
      rolledOpportunityAttack({
        state,
        attackName: SMOTHER,
        savingThrow: answering("decline"),
      }),
    ).state;
    expect(hpLost(state, declined)).toBe(10);
    expectFree(declined);
  });

  test("a Reaction's attack that misses takes no answer", () => {
    const state = afterTurnOf(rug(), goblinId);
    const answer = smother("use").fills.slice(-1);
    const [fill] = answer;
    if (fill === undefined) return failNoGrapple();

    expect(
      rolledOpportunityAttack({
        state,
        attackName: SMOTHER,
        roll: MISS,
        savingThrow: () => fill,
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });
});

function failNoGrapple(): never {
  throw new Error("Expected the rug's grapple.");
}

describe("battle runtime: what a smothering rug can do", () => {
  test("it can't make its attack again until the grapple ends", () => {
    const next = afterTurnOf(fightersTurn(smothered()), fighterId);

    expect(offersSmother(rug())).toBe(true);
    expect(offersSmother(next)).toBe(false);
    expect(offersSmother(released(next))).toBe(true);
  });

  test("not even as an Opportunity Attack on another creature", () => {
    const holdingAnother = requireResolved(
      smother("use", { state: rugAndTwoTargets(), targetId: secondTargetId })
        .result,
    ).state;
    const onFightersTurn = (state: BattleState) => afterTurnOf(state, goblinId);

    expect(provokingMove(onFightersTurn(rugAndTwoTargets()), SMOTHER).tag).toBe(
      "needsHoles",
    );
    expect(provokingMove(onFightersTurn(holdingAnother), SMOTHER).tag).toBe(
      "invalid",
    );
  });
});

/** The rug letting its target go, on its own turn. */
const released = (state: BattleState): BattleState =>
  requireResolved(
    resolveBattleSubject({
      state,
      subject: {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "releaseGrapple",
        targetId: fighterId,
      },
      fills: [],
    }),
  ).state;

/** The fighter's escape check, on its own turn. */
const afterEscapeCheck = (state: BattleState, succeeded: boolean) => {
  const subject: BattleSubject = {
    tag: "action",
    actorId: fighterId,
    action: "escapeGrapple",
    skill: "athletics",
  };
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "grappleOutcome",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [grappleOutcomeFill(hole, succeeded)],
    }),
  ).state;
};

describe("battle runtime: a creature a rug smothers", () => {
  test("it takes 2d6 + 3 Bludgeoning damage as each of its turns starts", () => {
    const hit = smothered();
    const pending = requireNeedsHoles(
      endTurn({ state: hit, actorId: goblinId }),
    );
    const asked = requireHole(pending, "rolledDice");

    expect(asked).toMatchObject({
      spellTurnStartDamage: {
        targetId: fighterId,
        sourceCombatantId: goblinId,
        trigger: { kind: "smotheringGrapple" },
        damage: {
          expr: { dice: 2, dieSize: 6 },
          damageType: "bludgeoning",
        },
      },
    });
    expect(pendingHolesRoundTrip(pending)).toEqual([asked]);
    const turn = fightersTurn(hit, [2, 3]);
    expect(hpLost(hit, turn)).toBe(8);
    const next = fightersTurn(afterTurnOf(turn, fighterId), [6, 6]);
    expect(hpLost(hit, next)).toBe(23);
  });

  test("a Concentration saving throw follows that damage", () => {
    const hit = concentrating(smothered(), SMOTHER);
    const damage = startDamageFill(hit);
    const save = requireHole(
      endTurn({ state: hit, actorId: goblinId, fills: [damage] }),
      "concentrationSavingThrow",
    );

    for (const succeeded of [true, false]) {
      expect(
        concentrates(
          afterTurnOf(hit, goblinId, [
            damage,
            concentrationSavingThrowFill(save, succeeded),
          ]),
        ),
      ).toBe(succeeded);
    }
  });

  test("it gains a level of Exhaustion as each of its turns ends", () => {
    const once = afterTurnOf(fightersTurn(smothered()), fighterId);
    const twice = afterTurnOf(fightersTurn(once), fighterId);

    expect(exhaustion(fightersTurn(smothered()))).toBe(0);
    expect(exhaustion(once)).toBe(1);
    expect(exhaustion(twice)).toBe(2);
    expect(snapshotRoundTrip(twice)).toEqual(snapshotBattle(twice));
  });

  test("escaping ends all of it, but keeps the Exhaustion it had before", () => {
    const tired = withExhaustion(smothered(), 1);
    const turn = fightersTurn(afterTurnOf(fightersTurn(tired), fighterId));

    expect(exhaustion(turn)).toBe(2);
    const free = afterEscapeCheck(turn, true);
    expectFree(free);
    expect(exhaustion(free)).toBe(1);
    expect(hpLost(free, afterTurnOf(free, fighterId))).toBe(0);
    expectSmothered(afterEscapeCheck(turn, false));
  });

  test("so does the rug letting it go, dying, leaving or being knocked out", () => {
    const hit = smothered();
    const gone = Result.getOrThrow(
      removeCombatantsFromBattle({ state: hit, combatantIds: [goblinId] }),
    );

    expectFree(released(hit));
    expectFree(gone);
    for (const kind of ["ordinaryDamage", "knockOut"] as const) {
      const turn = fightersTurn(hit);
      const nearlyDead: BattleState = {
        ...turn,
        combatants: new Map(turn.combatants).set(goblinId, {
          ...requireCombatant(turn, goblinId),
          hp: Hp(1),
          positiveHpUnconscious: null,
        }),
      };
      const disposition = attackDamageDispositionFill(
        requireHole(struck(nearlyDead), "attackDamageDisposition"),
        { kind },
      );
      expectFree(requireResolved(struck(nearlyDead, [disposition])).state);
    }
  });

  test("dying under it, it is let go without the Exhaustion it gained", () => {
    const nearly = withExhaustion(smothered(), 5);
    const dead = afterTurnOf(fightersTurn(nearly), fighterId);

    expect(zeroHpLifecycleIsTerminal(requireCombatant(dead, fighterId))).toBe(
      true,
    );
    expect(smotherings(dead)).toEqual([]);
    expect(exhaustion(dead)).toBe(5);
  });

  test("a battle with a smothered creature can be saved on any turn", () => {
    const hit = smothered();
    const turn = fightersTurn(hit);

    for (const state of [hit, turn, afterTurnOf(turn, fighterId)]) {
      expect(offeredActsRoundTrip(state)).toEqual(
        discoverBattleActCandidates(state),
      );
    }
  });
});

/** The fighter's Longsword hit on the rug, up to its damage roll. */
const struck = (state: BattleState, extra: readonly BattleFill[] = []) => {
  const subject = fighterAttackSubject(state);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    goblinId,
  );
  const asked = requireHole(resolve([target]), "attackRoll");
  const roll = attackRollFill(asked, {
    ...HIT,
    ...(asked.rollMode === "disadvantage"
      ? { rollMode: "disadvantage" as const }
      : {}),
  });
  const damage = damageRollFillWithGroups(
    requireHole(resolve([target, roll]), "rolledDice"),
    [[6]],
  );
  return resolve([target, roll, damage, ...extra]);
};

describe("battle runtime: damage to a rug that smothers a creature", () => {
  const rugsHpLost = (before: BattleState, after: BattleState) =>
    Number(requireCombatant(before, goblinId).hp) -
    Number(requireCombatant(after, goblinId).hp);

  test("it is halved, and its target takes the same", () => {
    const free = afterTurnOf(rug(), goblinId);
    const full = rugsHpLost(free, requireResolved(struck(free)).state);
    const turn = fightersTurn(smothered());
    const after = requireResolved(struck(turn)).state;

    expect(full % 2).toBe(1);
    expect(rugsHpLost(turn, after)).toBe(Math.floor(full / 2));
    expect(hpLost(turn, after)).toBe(Math.floor(full / 2));
    expect(hpLost(free, requireResolved(struck(free)).state)).toBe(0);
  });
});

/** A caster with Misty Step, on its turn, in the grapple of the Tarrasque's Bite. */
const casterInTheTarrasquesBite = () => {
  const battle = spellBattle({
    preparedSpells: [spellRecord(mistyStepUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
  });
  const [bite] = battleAfterAttack({
    state: battleWith("tarrasque", { onlyItsActions: true }),
    attackName: "Bite",
  }).grapples;
  if (bite === undefined) return failNoGrapple();
  const held: BattleState = {
    ...battle.state,
    grapples: [{ ...bite, grapplerId: spellTargetId, targetId: spellCasterId }],
  };
  return { battle, held };
};

describe("battle runtime: a grapple that keeps its target from teleporting", () => {
  test("Misty Step is neither offered nor allowed until it ends", () => {
    const { battle, held } = casterInTheTarrasquesBite();
    const offered = bonusSpellAct({
      session: battle,
      spellId: mistyStepUnitId,
    });
    const offers = (state: BattleState) =>
      discoverBattleActCandidates(state).some(
        ({ subject }) =>
          subject.tag === "bonusActionSpell" &&
          subject.procedureRef === offered.subject.procedureRef,
      );
    const cast = (state: BattleState) =>
      resolveBattleSubject({ state, subject: offered.subject, fills: [] });

    expect(offers(held)).toBe(false);
    expect(cast(held)).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    const freed = { ...held, grapples: [] };
    expect(offers(freed)).toBe(true);
    expect(cast(freed).tag).toBe("needsHoles");
  });

  test("another grapple doesn't keep it from teleporting", () => {
    const { battle, held } = casterInTheTarrasquesBite();
    const grapples = held.grapples.map((link) => {
      if (!("attackProcedureRef" in link)) return link;
      const { preventsTeleportation: _prevents, ...other } = link;
      return other;
    });

    expect(
      resolveBattleSubject({
        state: { ...held, grapples },
        subject: bonusSpellAct({ session: battle, spellId: mistyStepUnitId })
          .subject,
        fills: [],
      }).tag,
    ).toBe("needsHoles");
  });

  test("the Tarrasque's Bite holds its target Restrained", () => {
    const state = battleWith("tarrasque", { onlyItsActions: true });
    const after = battleAfterAttack({ state, attackName: "Bite" });

    expect(hpLost(state, after)).toBe(36);
    expect(after.grapples).toMatchObject([
      {
        escapeDc: 20,
        reachFeet: 15,
        conditionWhileGrappled: "restrained",
        preventsTeleportation: true,
      },
    ]);
    expect(combatantHasCondition(after, "restrained")).toBe(true);
    expect(snapshotRoundTrip(after)).toEqual(snapshotBattle(after));
  });

  test("its Multiattack is a Bite and three other attacks", () => {
    const afterAttacks = (names: readonly string[]) =>
      names.reduce(
        (state, attackName) =>
          battleAfterAttack({
            state,
            attackName,
            // The Bite leaves its target Restrained.
            roll: attackName === "Bite" ? HIT : HIT_WITH_ADVANTAGE,
          }),
        afterMultiattack(battleWith("tarrasque", { onlyItsActions: true })),
      );
    const offered = (state: BattleState) =>
      discoverBattleActCandidates(state).flatMap(({ subject }) =>
        subject.tag === "action" && subject.action === "attack"
          ? [subject.procedureRef]
          : [],
      );
    const bite = attackSubject(
      battleWith("tarrasque", { onlyItsActions: true }),
      "Bite",
    ).procedureRef;

    expect(offered(afterAttacks([]))).toContain(bite);
    const bitten = offered(afterAttacks(["Bite"]));
    expect(bitten).not.toContain(bite);
    expect(new Set(bitten).size).toBe(2);
    expect(offered(afterAttacks(["Bite", "Claw", "Tail"]))).toEqual(bitten);
    expect(offered(afterAttacks(["Bite", "Claw", "Tail", "Claw"]))).toEqual([]);
  });
});
