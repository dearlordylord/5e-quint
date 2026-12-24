// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// RAW: .references/srd-5.2.1/animals.md, Giant Crocodile, "Bite": "If the
// target is a Large or smaller creature, it has the Grappled condition (escape
// DC 15). While Grappled, the target has the Restrained condition and can't be
// targeted by the crocodile's Tail." Giant Crab, "Claw": "it has the Grappled
// condition (escape DC 11) from one of two claws."
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet } from "@dnd/shared/types";

import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { endGrapplesAfterStraightAwayPush } from "./battle-reducer/creature-state-leaves.ts";
import {
  attackTargetFill,
  battleId,
  combatantId,
  endTurn,
  fighterId,
  goblinId,
  grappleOutcomeFill,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  testBattleCreatureStateWithConditions,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  afterMultiattack,
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleSessionWith,
  battleWith,
  combatantHasCondition,
  HIT,
  HIT_WITH_ADVANTAGE,
  hpLost,
  MISS,
  monster,
  monsterHitEffects,
  provokingMove,
  readBack,
  rolledAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";

const secondTargetId = combatantId("second-target");
const thirdTargetId = combatantId("third-target");

/** Every creature the attack's target hole offers. */
const offeredTargets = (state: BattleState, attackName: string) =>
  attackTargetHole(state, attackName).choices;

/** The battle after a hit on the fighter that starts a grapple. */
const grappling = (attacker: string, attackName: string, target?: string) =>
  battleAfterAttack({
    state: battleWith(attacker, target === undefined ? {} : { target }),
    attackName,
  });

const releaseSubject = {
  tag: "runtimeCommand",
  actorId: goblinId,
  command: "releaseGrapple",
  targetId: fighterId,
} as const satisfies BattleSubject;

const release = (state: BattleState) =>
  requireResolved(
    resolveBattleSubject({ state, subject: releaseSubject, fills: [] }),
  ).state;

/** The fighter's escape check, on its own turn. */
const escapeCheck = (state: BattleState) => {
  const fighterTurn = requireResolved(
    endTurn({ state, actorId: goblinId }),
  ).state;
  const subject: BattleSubject = {
    tag: "action",
    actorId: fighterId,
    action: "escapeGrapple",
    skill: "athletics",
  };
  const hole = requireHole(
    resolveBattleSubject({ state: fighterTurn, subject, fills: [] }),
    "grappleOutcome",
  );
  const after = (succeeded: boolean) =>
    requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [grappleOutcomeFill(hole, succeeded)],
      }),
    ).state;
  return { hole, after };
};

/** A freed target has none of what the grapple gave it. */
const expectNoGrapple = (state: BattleState) => {
  expect(state.grapples).toEqual([]);
  expect(combatantHasCondition(state, "grappled")).toBe(false);
  expect(combatantHasCondition(state, "restrained")).toBe(false);
};

describe("battle runtime: a Stat Block attack's hit grapples its target", () => {
  test("the target takes the damage and is held at the attack's reach, against its escape DC", () => {
    const state = battleWith("crocodile");
    const after = battleAfterAttack({ state, attackName: "Bite" });

    expect(hpLost(state, after)).toBe(6);
    expect(after.grapples).toEqual([
      {
        grapplerId: goblinId,
        targetId: fighterId,
        escapeDc: 12,
        reachFeet: 5,
        attackProcedureRef: attackSubject(state, "Bite").procedureRef,
        conditionWhileGrappled: "restrained",
      },
    ]);
    const target = snapshotBattle(after).combatants.find(
      (combatant) => combatant.combatantId === fighterId,
    );
    expect(target?.conditions).toEqual(
      expect.arrayContaining(["grappled", "restrained"]),
    );
    expect(target?.movement.speedFeet).toBe(0);
  });

  test("a grapple that prints no other condition gives only Grappled", () => {
    const after = grappling("giant_frog", "Bite");

    expect(combatantHasCondition(after, "grappled")).toBe(true);
    expect(combatantHasCondition(after, "restrained")).toBe(false);
  });

  test("a miss starts no grapple", () => {
    expectNoGrapple(
      battleAfterAttack({
        state: battleWith("crocodile"),
        attackName: "Bite",
        roll: MISS,
      }),
    );
  });

  test.each([
    ["the Crocodile can't hold a Large creature", "crocodile", "ogre", false],
    ["the Giant Crocodile can", "giant_crocodile", "ogre", true],
    [
      "the Giant Crocodile can't hold a Huge one",
      "giant_crocodile",
      "elephant",
      false,
    ],
  ])("the size limit decides: %s", (_case, attacker, target, held) => {
    expect(grappling(attacker, "Bite", target).grapples).toHaveLength(
      held ? 1 : 0,
    );
  });

  test("a grapple with no printed size limit holds a creature of any size", () => {
    const crocodile = monster("crocodile", goblinId, 20);
    const { statBlock } = crocodile;
    const bite = statBlock.statBlock.actions?.[0];
    if (bite?.kind !== "executable" || bite.procedure.kind !== "attack_roll") {
      throw new Error("Expected the Crocodile's Bite.");
    }
    const [damage, grapple] = bite.procedure.onHit;
    if (grapple?.kind !== "grapple_target") {
      throw new Error("Expected the Bite's grapple.");
    }
    const { maxCreatureSize: _limit, ...unlimited } = grapple;
    const state = startBattleRight({
      battleId: battleId("battle-grapple-any-size"),
      combatants: [
        {
          ...crocodile,
          statBlock: {
            ...statBlock,
            statBlock: {
              ...statBlock.statBlock,
              actions: [
                {
                  ...bite,
                  procedure: { ...bite.procedure, onHit: [damage, unlimited] },
                },
              ],
            },
          },
        },
        monster("purple_worm", fighterId, 10),
      ],
    });

    expect(
      battleAfterAttack({ state, attackName: "Bite" }).grapples,
    ).toHaveLength(1);
  });

  test("a creature immune to the Grappled condition is only damaged", () => {
    const state = battleWith("crocodile", { target: "specter" });
    const after = battleAfterAttack({ state, attackName: "Bite" });

    expect(hpLost(state, after)).toBeGreaterThan(0);
    expectNoGrapple(after);
  });

  test("a creature immune to Restrained alone is held without it", () => {
    const after = grappling("giant_crocodile", "Bite", "guardian_naga");

    expect(combatantHasCondition(after, "grappled")).toBe(true);
    expect(combatantHasCondition(after, "restrained")).toBe(false);
  });

  test("another hit on a creature already Grappled starts no second grapple", () => {
    const once = battleAfterAttack({
      state: battleWith("chain_devil"),
      attackName: "Chain",
    });
    const again = battleAfterAttack({
      state: { ...battleWith("chain_devil"), grapples: once.grapples },
      attackName: "Chain",
      roll: HIT_WITH_ADVANTAGE,
    });

    expect(again.grapples).toEqual(once.grapples);
  });

  test("the grapple takes none of the attacker's hands", () => {
    const after = grappling("bugbear_warrior", "Grab");

    expect(after.grapples).toHaveLength(1);
    expect(after.grapples[0]).not.toHaveProperty("hand");
    expect(attackActionOptionsForActor(after, goblinId)).toHaveLength(
      attackActionOptionsForActor(battleWith("bugbear_warrior"), goblinId)
        .length,
    );
  });

  test("the attack is made at creatures only", () => {
    expect(
      attackTargetHole(battleWith("crocodile"), "Bite").attack
        ?.acceptsObjectTarget,
    ).toBeUndefined();
  });

  test("a snapshot waiting on the damage roll reads back unchanged", () => {
    const { result } = rolledAttack({
      state: battleWith("giant_crocodile"),
      attackName: "Bite",
    });
    if (result.tag !== "needsHoles") throw new Error("Expected the damage.");

    expect(snapshotRoundTrip(result.state)).toEqual(
      snapshotBattle(result.state),
    );
  });
});

describe("battle runtime: a Stat Block attack's grapple ends", () => {
  test("Restrained ends with it when the grappler lets go", () => {
    expectNoGrapple(release(grappling("crocodile", "Bite")));
  });

  test("the target escapes with a check against the printed DC", () => {
    const { hole, after } = escapeCheck(grappling("crocodile", "Bite"));

    expect(hole).toMatchObject({
      mode: "escapeCheck",
      targetId: goblinId,
      dc: 12,
    });
    expect(hole).not.toHaveProperty("rollMode");
    expect(after(false).grapples).toHaveLength(1);
    expectNoGrapple(after(true));
  });

  test("Restrained ends with it when the grappler becomes Incapacitated", () => {
    const holding = grappling("giant_crocodile", "Bite");
    const crocodile = holding.combatants.get(goblinId);
    if (crocodile === undefined) throw new Error("Expected the crocodile.");
    const stunned: BattleState = {
      ...holding,
      combatants: new Map(holding.combatants).set(
        goblinId,
        testBattleCreatureStateWithConditions(
          crocodile,
          applyCondition(crocodile.standaloneConditions, "stunned"),
        ),
      ),
    };

    expectNoGrapple(
      requireResolved(endTurn({ state: stunned, actorId: goblinId })).state,
    );
  });

  test.each([
    ["the Giant Crocodile's 5-foot Bite", "giant_crocodile", 5],
    ["the Tyrannosaurus Rex's 10-foot Bite", "tyrannosaurus_rex", 10],
  ])(
    "a push past the attack's own reach ends it: %s",
    (_case, attacker, reachFeet) => {
      const holding = grappling(attacker, "Bite");
      const pushed = (distanceFeet: number) =>
        endGrapplesAfterStraightAwayPush(
          holding,
          fighterId,
          goblinId,
          movementFeet(distanceFeet),
        );

      expect(pushed(reachFeet).grapples).toHaveLength(1);
      expectNoGrapple(pushed(reachFeet + 5));
    },
  );

  test("the Mimic's grapple gives the escape check Disadvantage", () => {
    expect(escapeCheck(grappling("mimic", "Pseudopod")).hole).toMatchObject({
      dc: 13,
      rollMode: "disadvantage",
    });
  });
});

describe("battle runtime: what a Stat Block attack can target while it holds a creature", () => {
  const crowd = (attacker: string) =>
    battleWith(attacker, {
      others: [
        monster("berserker", secondTargetId, 9),
        monster("berserker", thirdTargetId, 8),
      ],
    });
  /** The battle with a fresh turn for the attacker, holding as in `after`. */
  const holdingAsIn = (attacker: string, after: BattleState): BattleState => ({
    ...crowd(attacker),
    grapples: after.grapples,
  });

  test("a bite that holds a creature can bite only that one, until it lets go", () => {
    const start = crowd("crocodile");
    expect(offeredTargets(start, "Bite")).toEqual([
      fighterId,
      secondTargetId,
      thirdTargetId,
    ]);
    const holding = holdingAsIn(
      "crocodile",
      battleAfterAttack({ state: start, attackName: "Bite" }),
    );

    expect(offeredTargets(holding, "Bite")).toEqual([fighterId]);
    expect(offeredTargets(release(holding), "Bite")).toEqual([
      fighterId,
      secondTargetId,
      thirdTargetId,
    ]);
  });

  test("a target the busy bite can't choose is refused", () => {
    const start = crowd("crocodile");
    const holding = holdingAsIn(
      "crocodile",
      battleAfterAttack({ state: start, attackName: "Bite" }),
    );
    const subject = attackSubject(holding, "Bite");

    expect(
      resolveBattleSubject({
        state: holding,
        subject,
        fills: [
          attackTargetFill(
            attackTargetHole(start, "Bite"),
            goblinId,
            secondTargetId,
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("two claws hold two creatures, and then attack only those", () => {
    const first = holdingAsIn(
      "giant_crab",
      battleAfterAttack({ state: crowd("giant_crab"), attackName: "Claw" }),
    );
    expect(offeredTargets(first, "Claw")).toHaveLength(3);
    const both = holdingAsIn(
      "giant_crab",
      battleAfterAttack({
        state: first,
        attackName: "Claw",
        targetId: secondTargetId,
      }),
    );

    expect(both.grapples.map(({ targetId }) => targetId)).toEqual([
      fighterId,
      secondTargetId,
    ]);
    expect(offeredTargets(both, "Claw")).toEqual([fighterId, secondTargetId]);
  });

  test.each([
    ["Giant Crocodile", "giant_crocodile"],
    ["Tyrannosaurus Rex", "tyrannosaurus_rex"],
  ])(
    "the %s's Tail can't target the creature its Bite holds, within one Multiattack",
    (_name, attacker) => {
      const start = crowd(attacker);
      const multiattack = discoverBattleActCandidates(start).find(
        ({ subject }) =>
          subject.tag === "action" && subject.action === "multiattack",
      )?.subject;
      if (multiattack === undefined) throw new Error("Expected Multiattack.");
      const activated = requireResolved(
        resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
      ).state;
      expect(offeredTargets(activated, "Tail")).toContain(fighterId);

      const bitten = battleAfterAttack({
        state: activated,
        attackName: "Bite",
      });
      expect(offeredTargets(bitten, "Tail")).toEqual([
        secondTargetId,
        thirdTargetId,
      ]);
      const swept = battleAfterAttack({
        state: bitten,
        attackName: "Tail",
        targetId: secondTargetId,
      });
      expect(swept.grapples).toEqual(bitten.grapples);
    },
  );

  test("the Griffon can let go between the attacks of its Multiattack, and rend another creature", () => {
    const rent = battleAfterAttack({
      state: afterMultiattack(crowd("griffon")),
      attackName: "Rend",
    });
    expect(offeredTargets(rent, "Rend")).toEqual([fighterId]);
    expect(
      discoverBattleActCandidates(rent).map(({ subject }) => subject),
    ).toContainEqual(releaseSubject);

    const released = release(rent);
    expectNoGrapple(released);
    expect(offeredTargets(released, "Rend")).toEqual([
      fighterId,
      secondTargetId,
      thirdTargetId,
    ]);
    expect(
      battleAfterAttack({
        state: released,
        attackName: "Rend",
        targetId: secondTargetId,
      }).grapples,
    ).toMatchObject([{ grapplerId: goblinId, targetId: secondTargetId }]);
  });

  test("another grappler can let go during the Griffon's Multiattack too", () => {
    const [held] = grappling("griffon", "Rend").grapples;
    if (held === undefined) throw new Error("Expected the grapple.");
    const state: BattleState = {
      ...afterMultiattack(crowd("griffon")),
      grapples: [
        {
          grapplerId: secondTargetId,
          targetId: thirdTargetId,
          escapeDc: held.escapeDc,
          reachFeet: held.reachFeet,
          hand: "left",
        },
      ],
    };
    const letGo = discoverBattleActCandidates(state).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "releaseGrapple",
    )?.subject;
    if (letGo === undefined) throw new Error("Expected the release.");

    expect(
      requireResolved(
        resolveBattleSubject({ state, subject: letGo, fills: [] }),
      ).state.grapples,
    ).toEqual([]);
  });

  test("an attack that holds nothing isn't limited by another attack's grapple", () => {
    const holding = holdingAsIn(
      "giant_scorpion",
      battleAfterAttack({ state: crowd("giant_scorpion"), attackName: "Claw" }),
    );

    expect(offeredTargets(holding, "Sting")).toHaveLength(3);
  });
});

describe("battle runtime: a saved battle with a Stat Block attack's grapple", () => {
  const session = battleSessionWith("giant_crocodile", {
    others: [monster("berserker", secondTargetId, 9)],
  });
  const holding = battleAfterAttack({
    state: session.state,
    attackName: "Bite",
  });
  const [link] = holding.grapples;
  if (link === undefined || !("attackProcedureRef" in link)) {
    throw new Error("Expected the Bite's grapple.");
  }
  const { conditionWhileGrappled: _restrained, ...unrestrained } = link;

  test("reads back with the grapple, which still limits the Bite", () => {
    const restored = Result.getOrThrow(readBack(session, holding));

    expect(restored.grapples).toEqual(holding.grapples);
    expect(combatantHasCondition(restored, "restrained")).toBe(true);
    const nextTurn = { ...session.state, grapples: restored.grapples };
    expect(offeredTargets(nextTurn, "Bite")).toEqual([fighterId]);
    expect(offeredTargets(nextTurn, "Tail")).toEqual([secondTargetId]);
  });

  test.each<readonly [string, BattleState["grapples"]]>([
    [
      "held by an attack that doesn't grapple",
      [
        {
          ...link,
          attackProcedureRef: attackSubject(session.state, "Tail").procedureRef,
        },
      ],
    ],
    [
      "held by a creature without the attack",
      [{ ...link, grapplerId: secondTargetId }],
    ],
    ["at another reach", [{ ...link, reachFeet: movementFeet(30) }]],
    ["without the attack's Restrained", [unrestrained]],
    [
      "that holds more creatures than the attack can",
      [link, { ...link, targetId: secondTargetId }],
    ],
  ])("is refused with a grapple %s", (_defect, grapples) => {
    expect(Result.isFailure(readBack(session, { ...holding, grapples }))).toBe(
      true,
    );
  });

  test("reads back with as many creatures as two claws hold, and no more", () => {
    const crab = battleSessionWith("giant_crab", {
      others: [
        monster("berserker", secondTargetId, 9),
        monster("berserker", thirdTargetId, 8),
      ],
    });
    const clawed = battleAfterAttack({
      state: crab.state,
      attackName: "Claw",
    });
    const heldBy = (...targetIds: readonly CombatantId[]): BattleState => ({
      ...clawed,
      grapples: targetIds.flatMap((targetId) =>
        clawed.grapples.map((claw) => ({ ...claw, targetId })),
      ),
    });

    expect(
      Result.isSuccess(readBack(crab, heldBy(fighterId, secondTargetId))),
    ).toBe(true);
    expect(
      Result.isSuccess(
        readBack(crab, heldBy(fighterId, secondTargetId, thirdTargetId)),
      ),
    ).toBe(false);
  });

  test.each([
    ["holds half a creature", { creatureLimit: 0.5 }],
    ["holds no creature", { creatureLimit: 0 }],
    ["bars an attack that can't exist", { barredProcedureOrdinal: 1.5 }],
  ])("is refused, not thrown at, if the attack %s", (_defect, malformed) => {
    expect(
      Result.isFailure(
        readBack(session, session.state, (saved) => {
          for (const effect of monsterHitEffects(saved)) {
            if (effect.kind === "grapple_target") {
              Object.assign(effect, malformed);
            }
          }
        }),
      ),
    ).toBe(true);
  });
});

describe("battle runtime: a Stat Block attack made as a Reaction grapples too", () => {
  test("a hit on a creature leaving the reach holds it there", () => {
    const after = battleAfterOpportunityAttack(
      battleWith("crocodile", { initiative: 5 }),
      "Bite",
      HIT,
    );

    expect(after.grapples).toHaveLength(1);
    expect(combatantHasCondition(after, "restrained")).toBe(true);
  });

  test("so does a readied attack", () => {
    expect(
      battleAfterReadiedAttack(
        battleWith("crocodile", { initiative: 5 }),
        "Bite",
      ).grapples,
    ).toHaveLength(1);
  });

  test("a busy bite makes no Opportunity Attack against another creature", () => {
    const state = battleWith("crocodile", {
      initiative: 5,
      others: [monster("berserker", secondTargetId, 9)],
    });
    const [link] = grappling("crocodile", "Bite").grapples;
    if (link === undefined) throw new Error("Expected the grapple.");
    const holdingSecond: BattleState = {
      ...state,
      grapples: [{ ...link, targetId: secondTargetId }],
    };

    expect(provokingMove(state, "Bite")).toMatchObject({ tag: "needsHoles" });
    expect(provokingMove(holdingSecond, "Bite")).toMatchObject({
      tag: "invalid",
    });
  });
});
