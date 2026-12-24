// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Elk, "Ram": "If the target is a Large
// or smaller creature and the elk moved 20+ feet straight toward it
// immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning
// damage and has the Prone condition."
import { classLevel, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  battleFrontierInterruptDecisionForState,
  battleId,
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
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleState,
} from "./index.ts";
import {
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleWith,
  combatantHasCondition,
  CRITICAL_HIT,
  HIT,
  HIT_WITH_ADVANTAGE,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  snapshotRoundTrip,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";

type StraightMovementFact = Extract<
  TargetFact,
  { readonly kind: "attackerMovedStraightTowardTarget" }
>;

const movedStraight = (
  movedFeet: number,
  ids: Partial<Pick<StraightMovementFact, "attackerId" | "targetId">> = {},
): StraightMovementFact => ({
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId: fighterId,
  movedFeet: movementFeet(movedFeet),
  ...ids,
});

/** What a hit's damage roll asks for. */
const damageRollLabel = (input: Parameters<typeof rolledAttack>[0]) =>
  requireHole(rolledAttack(input).result, "rolledDice").label;

/** What the fighter's place took from an attack. */
const outcome = (before: BattleState, after: BattleState) => ({
  damage: hpLost(before, after),
  prone: combatantHasCondition(after, "prone"),
});

/** The attack with its printed damage, resolved. */
const staticAttack = (
  state: BattleState,
  attackName: string,
  facts: readonly StraightMovementFact[] = [],
  roll: Parameters<typeof rolledAttack>[0]["roll"] = HIT,
) => {
  const after = battleAfterAttack({ state, attackName, facts, roll });
  return { ...outcome(state, after), after };
};

describe("battle runtime: Stat Block riders after a straight move", () => {
  test("a hit after 20 feet straight toward the target deals the extra damage and knocks it Prone", () => {
    expect(
      staticAttack(battleWith("elk"), "Ram", [movedStraight(20)]),
    ).toMatchObject({ damage: 6 + 3, prone: true });
  });

  test.each([
    ["no stated move", []],
    ["a move of 19 feet", [movedStraight(19)]],
  ])("a hit after %s is an ordinary one", (_move, facts) => {
    expect(staticAttack(battleWith("elk"), "Ram", facts)).toMatchObject({
      damage: 6,
      prone: false,
    });
  });

  test.each([
    ["another creature's move", { attackerId: fighterId, targetId: goblinId }],
    ["a move toward another creature", { targetId: goblinId }],
  ])("a statement about %s is refused", (_move, ids) => {
    expect(() =>
      staticAttack(battleWith("elk"), "Ram", [movedStraight(20, ids)]),
    ).toThrow(
      "A straight movement fact must name the attack's attacker and target.",
    );
  });

  test("two statements about one move are refused, even when they agree", () => {
    for (const movedFeet of [10, 20]) {
      expect(() =>
        staticAttack(battleWith("elk"), "Ram", [
          movedStraight(movedFeet),
          movedStraight(20),
        ]),
      ).toThrow("at most one movement for each attacker and target");
    }
  });

  test("a miss does nothing, however far the attacker moved", () => {
    expect(
      staticAttack(battleWith("elk"), "Ram", [movedStraight(60)], MISS),
    ).toMatchObject({ damage: 0, prone: false });
  });

  test("the size limit decides the rider: a Large target escapes the Boar's Gore but not the Elk's Ram", () => {
    const facts = [movedStraight(20)];

    expect(
      staticAttack(battleWith("boar", { target: "ogre" }), "Gore", facts),
    ).toMatchObject({ damage: 4, prone: false });
    expect(
      staticAttack(battleWith("elk", { target: "ogre" }), "Ram", facts),
    ).toMatchObject({ damage: 6 + 3, prone: true });
  });

  test("a target immune to Prone still takes the extra damage", () => {
    expect(
      staticAttack(battleWith("elk", { target: "gelatinous_cube" }), "Ram", [
        movedStraight(20),
      ]),
    ).toMatchObject({ damage: 6 + 3, prone: false });
  });

  test("the damage roll asks for the extra dice, doubled on a Critical Hit", () => {
    const state = battleWith("elk");
    const attackName = "Ram";
    const facts = [movedStraight(20)];

    expect(damageRollLabel({ state, attackName })).toBe(
      "Stat Block Attack damage (1d6+3-bludgeoning)",
    );
    expect(damageRollLabel({ state, attackName, facts })).toBe(
      "Stat Block Attack damage (1d6+1d6+3-bludgeoning)",
    );
    expect(
      damageRollLabel({ state, attackName, facts, roll: CRITICAL_HIT }),
    ).toBe("Stat Block Attack damage (2d6+2d6+3-bludgeoning)");
  });

  test("the rolled extra damage adds to its own type beside a second base type", () => {
    const state = battleWith("giant_elk");
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Ram",
      facts: [movedStraight(20)],
    });
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          damageRollFillWithGroups(requireHole(result, "rolledDice"), [
            [1, 2],
            [3, 4],
            [2, 2],
          ]),
        ],
      }),
    ).state;

    expect(hpLost(state, after)).toBe(1 + 2 + 4 + (3 + 4) + (2 + 2));
    expect(combatantHasCondition(after, "prone")).toBe(true);
  });

  test("the attack is made at creatures only", () => {
    const state = battleWith("elk");
    expect(
      attackTargetHole(state, "Ram").attack?.acceptsObjectTarget,
    ).toBeUndefined();
  });

  test("the target hole asks for the move only when the attack needs it", () => {
    const requestedFeet = (attacker: string, attackName: string) =>
      attackTargetHole(battleWith(attacker), attackName).attack
        ?.straightMovementRiderMinimumFeet;

    expect(requestedFeet("elk", "Ram")).toBe(movementFeet(20));
    expect(requestedFeet("minotaur_of_baphomet", "Gore (Recharge 5–6)")).toBe(
      movementFeet(10),
    );
    expect(requestedFeet("dire_wolf", "Bite")).toBeUndefined();
  });

  test("each attack of a Multiattack has its own move", () => {
    const start = battleWith("triceratops");
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;

    const charge = staticAttack(activated, "Gore", [movedStraight(20)]);
    expect(charge).toMatchObject({ damage: 19 + 9, prone: true });
    // The Prone target gives the second Gore Advantage.
    expect(
      staticAttack(charge.after, "Gore", [], HIT_WITH_ADVANTAGE).damage,
    ).toBe(19);
  });

  test("a snapshot waiting on the damage roll reads back unchanged", () => {
    const { result } = rolledAttack({
      state: battleWith("elk"),
      attackName: "Ram",
      facts: [movedStraight(20)],
    });
    if (result.tag !== "needsHoles") throw new Error("Expected the damage.");

    expect(snapshotRoundTrip(result.state)).toEqual(
      snapshotBattle(result.state),
    );
  });
});

describe("battle runtime: a Reaction to the damage of a hit after a straight move", () => {
  test("the waiting damage reads back from a snapshot and lands with its extra dice", () => {
    const retaliation = unitLibrary.requireUnit("barbarian_retaliation");
    const classLevels = [{ className: "barbarian", level: 10 }] as const;
    const state = startBattleRight({
      battleId: battleId("battle-straight-movement-retaliation"),
      combatants: [
        monster("elk", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: 100,
          maxHp: 100,
          classLevels: [...classLevels],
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
    });
    const damaged = rolledAttack({
      state,
      attackName: "Ram",
      facts: [
        movedStraight(20),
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
    expect(hpLost(state, after)).toBe(6 + 3);
    expect(combatantHasCondition(after, "prone")).toBe(true);
  });
});

/** The monster's Opportunity Attack as the fighter leaves its reach. */
const opportunityAttack = (
  attacker: string,
  attackName: string,
  roll: Parameters<typeof battleAfterOpportunityAttack>[2],
) => {
  const state = battleWith(attacker, { initiative: 5 });
  return outcome(state, battleAfterOpportunityAttack(state, attackName, roll));
};

/** The monster's readied attack, released on the fighter's turn. */
const readiedAttack = (
  attacker: string,
  attackName: string,
  facts: readonly StraightMovementFact[] = [],
) => {
  const state = battleWith(attacker, { initiative: 5 });
  return outcome(state, battleAfterReadiedAttack(state, attackName, facts));
};

describe("battle runtime: a Stat Block attack made as a Reaction applies its hit's condition", () => {
  test("a Dire Wolf's Opportunity Attack knocks its target Prone", () => {
    expect(opportunityAttack("dire_wolf", "Bite", HIT)).toEqual({
      damage: 8,
      prone: true,
    });
    expect(opportunityAttack("dire_wolf", "Bite", MISS)).toEqual({
      damage: 0,
      prone: false,
    });
  });

  test("so does its readied attack", () => {
    expect(readiedAttack("dire_wolf", "Bite")).toEqual({
      damage: 8,
      prone: true,
    });
  });

  test("a Reaction with no straight move before it is an ordinary attack", () => {
    expect(opportunityAttack("elk", "Ram", HIT)).toEqual({
      damage: 6,
      prone: false,
    });
    expect(readiedAttack("elk", "Ram")).toEqual({ damage: 6, prone: false });
  });

  test("a readied attack counts the straight move the table states", () => {
    expect(readiedAttack("elk", "Ram", [movedStraight(20)])).toEqual({
      damage: 6 + 3,
      prone: true,
    });
  });
});
