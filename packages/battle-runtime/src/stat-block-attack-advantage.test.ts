// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.ATTACK_ADVANTAGE BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Mimic, "Bite": "+5 (with Advantage
// if the target is Grappled by the mimic)"; Doppelganger, "Slam": "(with
// Advantage during the first round of each combat)". animals.md, Piranha,
// "Bite": "(with Advantage if the target doesn't have all its Hit Points)".
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { Hp } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  attackTargetFill,
  battleId,
  battleObjectId,
  characterSeed,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  startBattleRight,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  snapshotBattle,
  type BattleFill,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleWith,
  HIT_WITH_ADVANTAGE,
  hpLost,
  monster,
  rolledAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";

/** The mode the attack roll asks for, or `undefined` when it has none. */
const rollModeAgainst = (
  state: BattleState,
  attackName: string,
  targetId: CombatantId = fighterId,
) => {
  const subject = attackSubject(state, attackName);
  const target = attackTargetFill(
    attackTargetHole(state, attackName),
    goblinId,
    targetId,
  );
  return requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  ).rollMode;
};

const withFighter = (
  state: BattleState,
  changes: { readonly hp?: Hp; readonly tempHp?: Hp } & {
    readonly hitPointMaximumReduction?: Hp;
  },
): BattleState => {
  const fighter = state.combatants.get(fighterId);
  if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
    throw new Error("Expected the conscious fighter.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...fighter,
      ...changes,
    }),
  };
};

/** The battle with the fighter held by the monster's grappling attack. */
const heldBy = (start: BattleState, grapplingAttack: string): BattleState => ({
  ...start,
  grapples: battleAfterAttack({ state: start, attackName: grapplingAttack })
    .grapples,
});

/** An Ankheg without its Acid Spray, which the battle can't start with yet. */
const battleWithAnkheg = (): BattleState => {
  const ankheg = monster("ankheg", goblinId, 20);
  const { statBlock } = ankheg.statBlock;
  const bite = statBlock.actions?.find(
    ({ procedureOrdinal }) => procedureOrdinal === 1,
  );
  if (bite === undefined) throw new Error("Expected the Ankheg's Bite.");
  return startBattleRight({
    battleId: battleId("battle-ankheg-bite"),
    combatants: [
      {
        ...ankheg,
        statBlock: {
          ...ankheg.statBlock,
          statBlock: { ...statBlock, actions: [bite] },
        },
      },
      characterSeed({ initiative: 10, currentHp: 200, maxHp: 200 }),
    ],
  });
};

const afterMultiattack = (state: BattleState): BattleState => {
  const multiattack = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  )?.subject;
  if (multiattack === undefined) throw new Error("Expected Multiattack.");
  return requireResolved(
    resolveBattleSubject({ state, subject: multiattack, fills: [] }),
  ).state;
};

describe("battle runtime: a Stat Block attack roll with Advantage against a creature it holds", () => {
  test.each([
    ["mimic", "Pseudopod", "Bite"],
    ["bugbear_warrior", "Grab", "Light Hammer"],
  ])(
    "a %s that holds the target by its %s has Advantage on its %s",
    (attacker, grapplingAttack, attackName) => {
      const state = battleWith(attacker);

      expect(rollModeAgainst(state, attackName)).toBeUndefined();
      expect(rollModeAgainst(heldBy(state, grapplingAttack), attackName)).toBe(
        "advantage",
      );
    },
  );

  test("the Bugbear Stalker's Morningstar counts any grapple of its own", () => {
    const state = battleWith("bugbear_stalker");
    const [link] = heldBy(battleWith("mimic"), "Pseudopod").grapples;
    if (link === undefined) throw new Error("Expected the grapple.");

    expect(rollModeAgainst(state, "Morningstar")).toBeUndefined();
    expect(rollModeAgainst({ ...state, grapples: [link] }, "Morningstar")).toBe(
      "advantage",
    );
  });

  test("a creature someone else holds, or another creature, gives none", () => {
    const start = battleWith("mimic", {
      others: [monster("crocodile", skeletonId, 5)],
    });
    const held = heldBy(start, "Pseudopod");
    const heldByTheOther: BattleState = {
      ...held,
      grapples: held.grapples.map((link) => ({
        ...link,
        grapplerId: skeletonId,
      })),
    };

    expect(rollModeAgainst(held, "Bite")).toBe("advantage");
    expect(rollModeAgainst(held, "Bite", skeletonId)).toBeUndefined();
    expect(rollModeAgainst(heldByTheOther, "Bite")).toBeUndefined();
  });

  test("the Mimic's Bite deals its other damage to a creature it held before the hit", () => {
    const state = battleWith("mimic");
    const held = heldBy(state, "Pseudopod");

    expect(
      hpLost(state, battleAfterAttack({ state, attackName: "Bite" })),
    ).toBe(7 + 4);
    expect(
      hpLost(
        held,
        battleAfterAttack({
          state: held,
          attackName: "Bite",
          roll: HIT_WITH_ADVANTAGE,
        }),
      ),
    ).toBe(12 + 4);
  });

  test("the Ankheg's Bite holds the target it hits, and has Advantage on it after", () => {
    const state = battleWithAnkheg();
    const held = heldBy(state, "Bite");

    expect(
      hpLost(state, battleAfterAttack({ state, attackName: "Bite" })),
    ).toBe(10 + 3);
    expect(held.grapples).toMatchObject([
      { grapplerId: goblinId, targetId: fighterId, escapeDc: 13 },
    ]);
    expect(rollModeAgainst(state, "Bite")).toBeUndefined();
    expect(rollModeAgainst(held, "Bite")).toBe("advantage");
  });
});

describe("battle runtime: a Stat Block attack roll with Advantage against a creature that isn't at full Hit Points", () => {
  test.each([
    ["giant_shark", "Bite"],
    ["hunter_shark", "Bite"],
    ["piranha", "Bite"],
    ["swarm_of_piranhas", "Bites"],
  ])("a %s's %s has it once the target loses a Hit Point", (attacker, name) => {
    const state = battleWith(attacker);

    expect(rollModeAgainst(state, name)).toBeUndefined();
    expect(rollModeAgainst(withFighter(state, { hp: Hp(199) }), name)).toBe(
      "advantage",
    );
  });

  test("Temporary Hit Points don't stand in for lost ones, and a lower maximum loses none", () => {
    const state = battleWith("piranha");

    expect(
      rollModeAgainst(
        withFighter(state, { hp: Hp(199), tempHp: Hp(10) }),
        "Bite",
      ),
    ).toBe("advantage");
    expect(
      rollModeAgainst(
        withFighter(state, {
          hp: Hp(190),
          hitPointMaximumReduction: Hp(10),
        }),
        "Bite",
      ),
    ).toBeUndefined();
  });

  test("the first Bite of a Giant Shark's Multiattack gives the second Advantage", () => {
    const bitten = battleAfterAttack({
      state: afterMultiattack(battleWith("giant_shark")),
      attackName: "Bite",
    });

    expect(rollModeAgainst(bitten, "Bite")).toBe("advantage");
  });

  test("the attack is made at creatures only", () => {
    expect(
      attackTargetHole(battleWith("piranha"), "Bite").attack
        ?.acceptsObjectTarget,
    ).toBeUndefined();
  });
});

describe("battle runtime: a Stat Block attack roll with Advantage in the first round", () => {
  const nextRound = (state: BattleState): BattleState =>
    [goblinId, fighterId].reduce(
      (current, actorId) =>
        requireResolved(endTurn({ state: current, actorId })).state,
      state,
    );

  test("the Doppelganger's Slam has it in round 1 and not in round 2", () => {
    const state = battleWith("doppelganger");

    expect(rollModeAgainst(state, "Slam")).toBe("advantage");
    expect(rollModeAgainst(nextRound(state), "Slam")).toBeUndefined();
  });

  test("it reaches an object too", () => {
    const state = battleWith("doppelganger");
    const objectId = battleObjectId("door");
    const target: BattleFill = {
      kind: "objectTargetChoice",
      holeId: attackTargetHole(state, "Slam").holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: goblinId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    };

    expect(
      requireHole(
        resolveBattleSubject({
          state,
          subject: attackSubject(state, "Slam"),
          fills: [target],
        }),
        "attackRoll",
      ).rollMode,
    ).toBe("advantage");
  });
});

describe("battle runtime: a printed Advantage outside the attacker's own action", () => {
  test("an Opportunity Attack and a readied attack have it", () => {
    const state = withFighter(battleWith("hunter_shark", { initiative: 5 }), {
      hp: Hp(199),
    });

    expect(
      hpLost(
        state,
        battleAfterOpportunityAttack(state, "Bite", HIT_WITH_ADVANTAGE),
      ),
    ).toBe(14);
    expect(
      hpLost(
        state,
        battleAfterReadiedAttack(state, "Bite", [], HIT_WITH_ADVANTAGE),
      ),
    ).toBe(14);
  });

  test("a Bugbear Stalker's Multiattack mixes its Javelin and Morningstar", () => {
    const start = afterMultiattack(battleWith("bugbear_stalker"));
    const after = ["Javelin", "Morningstar"].reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      start,
    );

    expect(hpLost(start, after)).toBe(13 + 12);
  });
});

test("a battle waiting on the damage of an attack with a printed Advantage reads back unchanged", () => {
  const { result } = rolledAttack({
    state: heldBy(battleWith("mimic"), "Pseudopod"),
    attackName: "Bite",
    roll: HIT_WITH_ADVANTAGE,
  });
  if (result.tag !== "needsHoles") throw new Error("Expected the damage.");

  expect(snapshotRoundTrip(result.state)).toEqual(snapshotBattle(result.state));
});
