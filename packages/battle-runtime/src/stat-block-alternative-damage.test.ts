// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
// RAW: .references/srd-5.2.1/animals.md, Swarm of Bats, "Bites": "Hit: 5 (2d4)
// Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied."
// rules-glossary.md, "Bloodied": "A creature is Bloodied while it has half its
// Hit Points or fewer remaining."
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { classLevel, Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleObjectId,
  battleUnitSupportProfilesForUnit,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  retaliationDamageSourceFactForTest,
  startBattleRight,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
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
  combatantHasCondition,
  CRITICAL_HIT,
  HIT,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  snapshotRoundTrip,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";

const withHitPoints = (
  state: BattleState,
  combatantId: CombatantId,
  hitPoints: number,
): BattleState => {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) throw new Error("Expected the combatant.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...combatant,
      hp: Hp(hitPoints),
      positiveHpUnconscious: null,
    }),
  };
};

const movedStraight = (movedFeet: number): TargetFact => ({
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId: fighterId,
  movedFeet: movementFeet(movedFeet),
});

const damageDealt = (input: Parameters<typeof battleAfterAttack>[0]) =>
  hpLost(input.state, battleAfterAttack(input));

describe("battle runtime: Stat Block damage with an alternative", () => {
  test.each([
    ["swarm_of_bats", "Bites", 11, 5, 5, 2],
    ["swarm_of_rats", "Bites", 14, 7, 5, 2],
    ["swarm_of_ravens", "Beaks", 11, 5, 5, 2],
    ["swarm_of_venomous_snakes", "Bites", 36, 18, 8 + 10, 6 + 10],
    ["swarm_of_crawling_claws", "Swarm of Grasping Hands", 49, 24, 20, 11],
  ])(
    "a %s deals its %s' other damage once half its Hit Points are gone",
    (swarm, attackName, hitPoints, half, printed, alternative) => {
      const state = battleWith(swarm);
      expect(state.combatants.get(goblinId)?.hp).toBe(hitPoints);

      expect(
        damageDealt({
          state: withHitPoints(state, goblinId, half + 1),
          attackName,
        }),
      ).toBe(printed);
      expect(
        damageDealt({
          state: withHitPoints(state, goblinId, half),
          attackName,
        }),
      ).toBe(alternative);
    },
  );

  test("a Blood Hawk's Beak deals more to a target that was Bloodied before the hit", () => {
    const state = battleWith("blood_hawk");
    const beak = (targetHitPoints: number) =>
      damageDealt({
        state: withHitPoints(state, fighterId, targetHitPoints),
        attackName: "Beak",
      });

    // The fighter has 200 Hit Points; the hit itself takes 101 below half.
    expect(beak(101)).toBe(4);
    expect(beak(100)).toBe(6);
  });

  test.each([
    ["goat", 1, 2],
    ["giant_seahorse", 9, 11],
  ])(
    "a %s's Ram deals its other damage after a straight move of 20 feet",
    (attacker, printed, alternative) => {
      const state = battleWith(attacker);
      const ram = (facts: readonly TargetFact[]) =>
        damageDealt({ state, attackName: "Ram", facts });

      expect(ram([])).toBe(printed);
      expect(ram([movedStraight(19)])).toBe(printed);
      expect(ram([movedStraight(20)])).toBe(alternative);
      expect(
        attackTargetHole(state, "Ram").attack?.straightMovementRiderMinimumFeet,
      ).toBe(movementFeet(20));
    },
  );

  test("a miss deals neither amount", () => {
    expect(
      damageDealt({
        state: withHitPoints(battleWith("swarm_of_bats"), goblinId, 5),
        attackName: "Bites",
        roll: MISS,
      }),
    ).toBe(0);
  });

  test("the damage roll asks for the dice of the amount dealt, doubled on a Critical Hit", () => {
    const state = battleWith("swarm_of_ravens");
    const bloodied = withHitPoints(state, goblinId, 5);
    const label = (
      input: Pick<Parameters<typeof rolledAttack>[0], "state" | "roll">,
    ) =>
      requireHole(
        rolledAttack({ ...input, attackName: "Beaks" }).result,
        "rolledDice",
      ).label;

    expect(label({ state })).toBe("Stat Block Attack damage (1d6+2-piercing)");
    expect(label({ state: bloodied })).toBe(
      "Stat Block Attack damage (1d4-piercing)",
    );
    expect(label({ state: bloodied, roll: CRITICAL_HIT })).toBe(
      "Stat Block Attack damage (2d4-piercing)",
    );
  });

  test("the attack's other damage is rolled with either amount", () => {
    const state = withHitPoints(
      battleWith("swarm_of_venomous_snakes"),
      goblinId,
      18,
    );
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Bites",
    });
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          damageRollFillWithGroups(requireHole(result, "rolledDice"), [
            [3],
            [1, 2, 6],
          ]),
        ],
      }),
    ).state;

    expect(hpLost(state, after)).toBe(3 + 4 + (1 + 2 + 6));
  });

  test("Crawling Claws knock their target Prone with either amount", () => {
    const state = battleWith("swarm_of_crawling_claws");
    for (const hitPoints of [49, 24]) {
      expect(
        combatantHasCondition(
          battleAfterAttack({
            state: withHitPoints(state, goblinId, hitPoints),
            attackName: "Swarm of Grasping Hands",
          }),
          "prone",
        ),
      ).toBe(true);
    }
  });
});

describe("battle runtime: a Stat Block attack with alternative damage at an object", () => {
  const damageToDoor = (state: BattleState) => {
    const subject = attackSubject(state, "Bites");
    const objectId = battleObjectId("door");
    const target: BattleFill = {
      kind: "objectTargetChoice",
      holeId: attackTargetHole(state, "Bites").holeId,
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
    const roll = attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      HIT,
    );
    return requireResolved(
      resolveBattleSubject({ state, subject, fills: [target, roll] }),
    ).objectDamages;
  };

  test("a swarm deals the object the damage its own Hit Points call for", () => {
    const state = battleWith("swarm_of_bats");

    expect(damageToDoor(state)).toMatchObject([{ nextHitPoints: 30 - 5 }]);
    expect(damageToDoor(withHitPoints(state, goblinId, 5))).toMatchObject([
      { nextHitPoints: 30 - 2 },
    ]);
  });

  test("an attack that asks how far its attacker moved is made at creatures only", () => {
    expect(
      attackTargetHole(battleWith("goat"), "Ram").attack?.acceptsObjectTarget,
    ).toBeUndefined();
  });
});

describe("battle runtime: alternative damage outside the attacker's own action", () => {
  const offTurn = (attacker: string) => battleWith(attacker, { initiative: 5 });

  test("a Bloodied swarm's Opportunity Attack and readied attack deal the alternative", () => {
    const state = withHitPoints(offTurn("swarm_of_bats"), goblinId, 5);

    expect(hpLost(state, battleAfterOpportunityAttack(state, "Bites"))).toBe(2);
    expect(hpLost(state, battleAfterReadiedAttack(state, "Bites"))).toBe(2);
  });

  test("a readied attack counts the straight move the table states", () => {
    const state = offTurn("giant_seahorse");

    expect(hpLost(state, battleAfterReadiedAttack(state, "Ram"))).toBe(9);
    expect(
      hpLost(
        state,
        battleAfterReadiedAttack(state, "Ram", [movedStraight(20)]),
      ),
    ).toBe(11);
  });
});

describe("battle runtime: a snapshot of alternative damage", () => {
  test("one waiting on the damage roll reads back unchanged", () => {
    const { result } = rolledAttack({
      state: battleWith("giant_seahorse"),
      attackName: "Ram",
      facts: [movedStraight(20)],
    });
    if (result.tag !== "needsHoles") throw new Error("Expected the damage.");

    expect(snapshotRoundTrip(result.state)).toEqual(
      snapshotBattle(result.state),
    );
  });

  test("one waiting on a Reaction to the damage reads back, and the alternative lands", () => {
    const retaliation = unitLibrary.requireUnit("barbarian_retaliation");
    const state = withHitPoints(
      startBattleRight({
        battleId: battleId("battle-alternative-damage-retaliation"),
        combatants: [
          monster("swarm_of_bats", goblinId, 20),
          characterSeed({
            initiative: 10,
            currentHp: 100,
            maxHp: 100,
            classLevels: [{ className: "barbarian", level: 10 }],
            unitFeatures: [
              characterBattleFeatureInitForTest(retaliation, [
                { className: "barbarian", level: classLevel(10) },
              ]),
            ],
            characterUnitRefs: [
              {
                unit: retaliation,
                supportProfiles: Result.getOrThrow(
                  battleUnitSupportProfilesForUnit({ unit: retaliation }),
                ),
              },
            ],
          }),
        ],
      }),
      goblinId,
      5,
    );
    const damaged = rolledAttack({
      state,
      attackName: "Bites",
      facts: [
        retaliationDamageSourceFactForTest(state, {
          reactorId: fighterId,
          damageSourceId: goblinId,
        }),
      ],
      notation: "static",
    }).result;
    if (damaged.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    const pending = battleFrontierInterruptDecisionForState(damaged.state);
    if (pending === null) throw new Error("Expected Retaliation's decision.");
    expect(snapshotRoundTrip(damaged.state)).toEqual(
      snapshotBattle(damaged.state),
    );

    const after = requireResolved(
      resolveBattleInterrupt({
        state: damaged.state,
        fill: interruptDecisionFill(pending.decisionHole, {
          kind: "decline",
          responderId: fighterId,
        }),
      }),
    ).state;
    expect(hpLost(state, after)).toBe(2);
  });
});
