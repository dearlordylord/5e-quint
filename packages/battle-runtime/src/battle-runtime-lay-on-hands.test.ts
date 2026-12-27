// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.touch-healing-pool
// .references/srd-5.2.1/classes.md:5621-5625 (Lay On Hands): "As a Bonus
// Action, you can touch a creature (which could be yourself) and draw power
// from the pool of healing to restore a number of Hit Points to that creature,
// up to the maximum amount remaining in the pool." "You can also expend 5 Hit
// Points from the pool of healing power to remove the Poisoned condition from
// the creature; those points don't also restore Hit Points to the creature."
import { describe, expect, test } from "vitest";
import { deathSaveCount, Hp, Round } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleActUnitPresentation } from "./battle-act-composition.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  battleId,
  battleResolutionHolesForTest,
  characterSeed,
  combatantId,
  holeId,
  discoverBattleActs,
  fighterId,
  goblinId,
  requireResolved,
  resolveBattleSubject,
  resolveBattleSubjectUncheckedForTest,
  startBattleSessionRight,
  statBlockCreatureInit,
  unitLibrary,
  wizardId,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import type { BattleRuntimeSession } from "./index.ts";

const LAY_ON_HANDS = "paladin_lay_on_hands";
const outsiderId = combatantId("outsider");

function layOnHandsBattle(input?: {
  readonly pointsRemaining?: number;
  readonly allyHp?: number;
  readonly allyPoisoned?: boolean;
  readonly goblinHp?: number;
}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-lay-on-hands"),
    combatants: [
      characterSeed({
        combatantId: fighterId,
        displayName: "Paladin",
        initiative: 20,
        classLevels: [{ className: "paladin", level: 3 }],
        currentHp: 20,
        maxHp: 28,
        resources: [
          {
            unit: unitLibrary.requireUnit(LAY_ON_HANDS),
            ...(input?.pointsRemaining === undefined
              ? {}
              : { pointsRemaining: input.pointsRemaining }),
          },
        ],
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Ally",
        initiative: 15,
        currentHp: input?.allyHp ?? 4,
        maxHp: 12,
        ...(input?.allyHp === 0
          ? {
              conditions: ["unconscious"],
              zeroHpLifecycle: {
                policy: "usesDeathSavingThrows",
                deathSaves: {
                  tag: "dying",
                  deathSaves: {
                    successes: deathSaveCount(1),
                    failures: deathSaveCount(2),
                  },
                },
              },
            }
          : {}),
        ...(input?.allyPoisoned === true ? { conditions: ["poisoned"] } : {}),
      }),
      statBlockCreatureInit({
        initiative: 10,
        ...(input?.goblinHp === undefined ? {} : { currentHp: input.goblinHp }),
      }),
    ],
  });
}

function layOnHandsAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === LAY_ON_HANDS,
  );
  if (act === undefined) throw new Error("Expected the Lay On Hands act.");
  const hole = act.initialHoles.find(
    (
      candidate,
    ): candidate is Extract<
      BattleHole,
      { readonly kind: "healingPoolTouch" }
    > => candidate.kind === "healingPoolTouch",
  );
  if (hole === undefined) throw new Error("Expected the Lay On Hands hole.");
  return { act, hole };
}

function touchFill(
  session: BattleRuntimeSession,
  input: {
    readonly targetId: typeof fighterId;
    readonly hitPoints: number;
    readonly removeConditions?: readonly "poisoned"[];
    readonly holeId?: string;
  },
): Extract<BattleFill, { readonly kind: "healingPoolTouch" }> {
  const { hole } = layOnHandsAct(session);
  return {
    kind: "healingPoolTouch",
    holeId: input.holeId === undefined ? hole.holeId : holeId(input.holeId),
    value: {
      targetId: input.targetId,
      hitPoints: Hp(input.hitPoints),
      removeConditions: [...(input.removeConditions ?? [])],
    },
    spatialFacts: [
      { ...hole.targetSpatialFactRequest, targetId: input.targetId },
    ],
  };
}

function touch(session: BattleRuntimeSession, fills: readonly BattleFill[]) {
  return resolveBattleSubject({
    state: session.state,
    subject: layOnHandsAct(session).act.subject,
    fills: [...fills],
  });
}

function refusal(result: ReturnType<typeof touch>): string {
  if (result.tag !== "invalid") {
    throw new Error(`Expected a refused touch, got ${result.tag}.`);
  }
  return result.message;
}

function pointsLeft(session: BattleRuntimeSession): number {
  return layOnHandsAct(session).hole.healingPool.pointsRemaining;
}

function hpOf(
  source: { readonly state: BattleRuntimeSession["state"] },
  id: typeof fighterId,
): number {
  return Number(source.state.combatants.get(id)?.hp);
}

describe("battle runtime: Lay On Hands", () => {
  test("asks one question, then heals from the pool and spends the Bonus Action", () => {
    const session = layOnHandsBattle();
    expect(pointsLeft(session)).toBe(15);
    const asked = touch(session, []);
    if (asked.tag !== "needsHoles") throw new Error("Expected the question.");
    expect(
      battleResolutionHolesForTest(asked).map((hole) => hole.kind),
    ).toEqual(["healingPoolTouch"]);
    const healed = requireResolved(
      touch(session, [
        touchFill(session, { targetId: wizardId, hitPoints: 6 }),
      ]),
    );
    expect(hpOf(healed, wizardId)).toBe(10);
    expect(healed.state.currentTurnResources.currentHasBonusAction).toBe(false);
  });

  test("heals a creature at 0 Hit Points, which wakes it and resets its death saves", () => {
    // playing-the-game.md:1240: "The number of both is reset to zero when you
    // regain any Hit Points".
    const session = layOnHandsBattle({ allyHp: 0 });
    const dying = session.state.combatants.get(wizardId);
    if (dying === undefined) throw new Error("Expected the ally.");
    expect(
      hasCondition(combatantConditions(session.state, dying), "unconscious"),
    ).toBe(true);
    const revived = requireResolved(
      touch(session, [
        touchFill(session, { targetId: wizardId, hitPoints: 1 }),
      ]),
    );
    const ally = revived.state.combatants.get(wizardId);
    if (ally === undefined) throw new Error("Expected the ally.");
    expect(Number(ally.hp)).toBe(1);
    expect(
      hasCondition(combatantConditions(revived.state, ally), "unconscious"),
    ).toBe(false);
    expect(ally.zeroHpLifecycle).toEqual({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 0 } },
    });
  });

  test("refuses fills that don't answer the question once", () => {
    const session = layOnHandsBattle();
    const fill = touchFill(session, { targetId: wizardId, hitPoints: 1 });
    expect(
      refusal(
        touch(session, [
          touchFill(session, {
            targetId: wizardId,
            hitPoints: 1,
            holeId: "battle:unit-feature:other:healing-pool-touch",
          }),
        ]),
      ),
    ).toContain("does not answer the Lay On Hands question");
    expect(refusal(touch(session, [fill, fill]))).toContain("answered twice");
  });

  test("refuses a target that is dead, outside the battle or can't regain Hit Points", () => {
    const withDeadGoblin = layOnHandsBattle({ goblinHp: 0 });
    expect(
      refusal(
        touch(withDeadGoblin, [
          touchFill(withDeadGoblin, { targetId: goblinId, hitPoints: 1 }),
        ]),
      ),
    ).toContain("isn't dead");
    const session = layOnHandsBattle();
    expect(
      refusal(
        touch(session, [
          touchFill(session, { targetId: outsiderId, hitPoints: 1 }),
        ]),
      ),
    ).toContain("isn't dead");

    const ally = session.state.combatants.get(wizardId);
    if (ally === undefined) throw new Error("Expected the ally.");
    const occurrence = allocateBattleEffectOccurrenceForCreature({
      owner: ally,
      effect: {
        kind: "hitPointRegainPrevented",
        sourceProcedureRef:
          layOnHandsAct(session).hole.healingPool.sourceProcedureRef,
        sourceCombatantId: goblinId,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: goblinId,
          round: Round(1),
        },
      },
    });
    const prevented = battleRuntimeSessionForTest({
      context: session.context,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(wizardId, {
          ...occurrence.owner,
          activeEffects: [occurrence.effect],
        }),
      },
    });
    expect(
      refusal(
        touch(prevented, [
          touchFill(prevented, { targetId: wizardId, hitPoints: 1 }),
        ]),
      ),
    ).toContain("can't regain Hit Points");
  });

  test("ends the Poisoned that stops healing, then heals, in one touch", () => {
    // monsters-A-Z.md:1333 (Bearded Devil, Beard): "Until this poison ends, the
    // target can't regain Hit Points." rules-glossary.md:1297: the player whose
    // turn it is orders what happens at the same time.
    const session = layOnHandsBattle();
    const ally = session.state.combatants.get(wizardId);
    if (ally === undefined) throw new Error("Expected the ally.");
    const { effect, owner } = allocateBattleEffectOccurrenceForCreature({
      owner: ally,
      effect: {
        kind: "condition",
        conditions: ["poisoned"],
        end: { kind: "expiry" },
        turnStartDamage: null,
        turnRestriction: null,
        preventsHitPointRegain: true,
        sourceProcedureRef:
          layOnHandsAct(session).hole.healingPool.sourceProcedureRef,
        sourceCombatantId: goblinId,
        speed: null,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: goblinId,
          round: Round(1),
        },
      },
    });
    const poisoned = battleRuntimeSessionForTest({
      context: session.context,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(wizardId, {
          ...owner,
          activeEffects: [effect],
        }),
      },
    });
    expect(
      refusal(
        touch(poisoned, [
          touchFill(poisoned, { targetId: wizardId, hitPoints: 3 }),
        ]),
      ),
    ).toContain("can't regain Hit Points");
    const healed = requireResolved(
      touch(poisoned, [
        touchFill(poisoned, {
          targetId: wizardId,
          hitPoints: 3,
          removeConditions: ["poisoned"],
        }),
      ]),
    );
    expect(hpOf(healed, wizardId)).toBe(7);
  });

  test("refuses a touch that costs too much, heals too much or ends a condition it can't", () => {
    const session = layOnHandsBattle({ pointsRemaining: 6 });
    const full = layOnHandsBattle();
    const blinded: BattleFill = {
      ...touchFill(session, { targetId: wizardId, hitPoints: 0 }),
      value: {
        targetId: wizardId,
        hitPoints: Hp(0),
        removeConditions: ["blinded"],
      },
    };
    expect(refusal(touch(session, [blinded]))).toContain("can't end Blinded");
    expect(
      refusal(
        touch(session, [
          touchFill(session, { targetId: wizardId, hitPoints: 7 }),
        ]),
      ),
    ).toContain("costs 7 points, and the pool of healing has 6");
    expect(
      refusal(
        touch(full, [touchFill(full, { targetId: wizardId, hitPoints: 9 })]),
      ),
    ).toContain("missing 8 Hit Points");
    expect(
      refusal(
        touch(session, [
          touchFill(session, {
            targetId: wizardId,
            hitPoints: 0,
            removeConditions: ["poisoned"],
          }),
        ]),
      ),
    ).toContain("isn't Poisoned");
    expect(
      refusal(
        touch(session, [
          touchFill(session, { targetId: wizardId, hitPoints: 0 }),
        ]),
      ),
    ).toContain("at least 1 point");
  });

  test("ends Poisoned for 5 points, and refuses Poisoned named twice", () => {
    const session = layOnHandsBattle({ allyPoisoned: true });
    expect(
      refusal(
        touch(session, [
          {
            ...touchFill(session, { targetId: wizardId, hitPoints: 0 }),
            value: {
              targetId: wizardId,
              hitPoints: Hp(0),
              removeConditions: ["poisoned", "poisoned"],
            },
          },
        ]),
      ),
    ).toContain("names Poisoned more than once");
    const cured = requireResolved(
      touch(session, [
        touchFill(session, {
          targetId: wizardId,
          hitPoints: 0,
          removeConditions: ["poisoned"],
        }),
      ]),
    );
    const curedAlly = cured.state.combatants.get(wizardId);
    if (curedAlly === undefined) throw new Error("Expected the ally.");
    expect(
      hasCondition(combatantConditions(cured.state, curedAlly), "poisoned"),
    ).toBe(false);
    expect(hpOf(cured, wizardId)).toBe(4);
  });

  test("is not offered, and a stale act is refused, with no points or no Bonus Action left", () => {
    const session = layOnHandsBattle();
    const { act } = layOnHandsAct(session);
    const fill = touchFill(session, { targetId: wizardId, hitPoints: 1 });
    const empty = layOnHandsBattle({ pointsRemaining: 0 });
    expect(
      discoverBattleActs(empty).some(
        (candidate) =>
          battleActUnitPresentation(candidate)?.unitId === LAY_ON_HANDS,
      ),
    ).toBe(false);
    const emptied = {
      ...session.state,
      combatants: empty.state.combatants,
    };
    const spentBonusAction = {
      ...session.state,
      currentTurnResources: {
        ...session.state.currentTurnResources,
        currentHasBonusAction: false,
      },
    };
    for (const state of [emptied, spentBonusAction]) {
      expect(
        resolveBattleSubjectUncheckedForTest({
          state,
          subject: act.subject,
          fills: [fill],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    }
  });
});
