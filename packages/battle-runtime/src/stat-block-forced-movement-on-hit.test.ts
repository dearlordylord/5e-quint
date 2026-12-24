// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Satyr, "Hooves": "If the target
// is a Medium or smaller creature, the satyr pushes the target up to 10 feet
// straight away from itself." Merrow, "Harpoon": "the merrow pulls the target
// up to 15 feet straight toward itself." Shambling Mound, "Charged Tendril":
// "pulls the target 5 feet straight toward itself." Fire Giant, "Hammer Throw":
// "is pushed up to 15 feet straight away from the giant and has Disadvantage on
// the next attack roll it makes before the end of its next turn."
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinId,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ordinaryObjectAttackOptionIsSupported } from "./battle-reducer/hole-helpers.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { battleTablePositionId } from "./identity.ts";
import {
  discoverBattleActCandidates,
  snapshotBattle,
  spellSlotInvocationRef,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleWith,
  combatantHasCondition,
  HIT,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type ForcedMovementFact = Extract<
  TargetFact,
  { readonly kind: "attackForcedMovement" }
>;

const stated = (
  disposition: ForcedMovementFact["disposition"],
): ForcedMovementFact => ({
  kind: "attackForcedMovement",
  attackerId: goblinId,
  targetId: fighterId,
  disposition,
});

const moved = (kind: "pushed" | "pulled", feet: number) =>
  stated({
    kind,
    distanceFeet: movementFeet(feet),
    destinationId: battleTablePositionId("where-it-ends"),
    provokesOpportunityAttacks: false,
  });
const pushed = (feet: number) => moved("pushed", feet);
const pulled = (feet: number) => moved("pulled", feet);
const blocked = (feet: number) =>
  stated({
    kind: "blocked",
    distanceFeet: movementFeet(feet),
    reason: "blocked",
    provokesOpportunityAttacks: false,
  });

const attacked = (
  attacker: string,
  attackName: string,
  facts: readonly TargetFact[],
  options: Parameters<typeof battleWith>[1] & {
    readonly roll?: typeof MISS;
  } = {},
): BattleResolutionResult => {
  const { roll = HIT, ...battle } = options;
  return rolledAttack({
    state: battleWith(attacker, battle),
    attackName,
    facts,
    roll,
    notation: "static",
  }).result;
};

/** What the attack reports about where its target went. */
const movementsOf = (result: BattleResolutionResult) =>
  requireResolved(result).shovePushes ?? [];

const outcomeOf = (fact: ForcedMovementFact) => [
  { targetId: fighterId, disposition: fact.disposition },
];

const afterTurnOf = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

const nextAttackEffects = (state: BattleState) =>
  state.combatants
    .get(fighterId)
    ?.activeEffects.filter(({ kind }) => kind === "nextAttackRollBySelf") ?? [];

const ONLY_ITS_ACTIONS = { onlyItsActions: true };

describe("battle runtime: a Stat Block attack's hit pushes or pulls its target", () => {
  test.each([
    ["satyr", "Hooves", 5, pushed(10)],
    ["satyr", "Hooves", 5, pushed(5)],
    ["tough_boss", "Warhammer", 12, pushed(10)],
    ["fire_giant", "Hammer Throw", 27, pushed(15)],
    ["merrow", "Harpoon", 11, pulled(15)],
    ["merrow", "Harpoon", 11, pulled(0)],
    ["shambling_mound", "Charged Tendril", 12, pulled(5)],
    ["balor", "Flame Whip", 35, pulled(25)],
  ])("%s: %s", (attacker, attackName, damage, fact) => {
    const state = battleWith(attacker, ONLY_ITS_ACTIONS);
    const { result } = rolledAttack({
      state,
      attackName,
      facts: [fact],
      notation: "static",
    });

    expect(hpLost(state, requireResolved(result).state)).toBe(damage);
    expect(movementsOf(result)).toEqual(outcomeOf(fact));
  });

  test.each([
    ["satyr", "Hooves", blocked(10)],
    ["shambling_mound", "Charged Tendril", blocked(0)],
  ])("%s: %s against a target something holds in place", (...at) => {
    const [attacker, attackName, fact] = at;

    expect(movementsOf(attacked(attacker, attackName, [fact]))).toEqual(
      outcomeOf(fact),
    );
  });

  test("the attack's target hole says which way and how far", () => {
    const rider = (attacker: string, attackName: string) =>
      attackTargetHole(battleWith(attacker), attackName).attack
        ?.forcedMovementRider;

    expect(rider("satyr", "Hooves")).toEqual({
      direction: "awayFromAttacker",
      distance: { kind: "upTo", feet: 10 },
      targetSizePredicate: {
        kind: "targetCreatureSizeAtMost",
        maxCreatureSize: "medium",
      },
    });
    expect(rider("fire_giant", "Hammer Throw")).toEqual({
      direction: "awayFromAttacker",
      distance: { kind: "upTo", feet: 15 },
    });
    expect(rider("merrow", "Claw")).toBeUndefined();
  });

  test("a miss, or no stated movement, leaves the target where it is", () => {
    expect(
      movementsOf(attacked("satyr", "Hooves", [pushed(10)], { roll: MISS })),
    ).toEqual([]);
    expect(movementsOf(attacked("satyr", "Hooves", []))).toEqual([]);
  });

  test.each([
    [
      "about another target",
      "satyr",
      "Hooves",
      { ...pushed(10), targetId: goblinId },
    ],
    [
      "about another attacker",
      "satyr",
      "Hooves",
      { ...pushed(10), attackerId: fighterId },
    ],
    ["for an attack that moves no target", "merrow", "Claw", pulled(5)],
  ])("refuses a statement %s", (_what, attacker, attackName, fact) => {
    expect(() => attacked(attacker, attackName, [fact])).toThrow(
      /forced movement fact/,
    );
  });

  test.each([
    ["satyr", "Hooves", "goblin_warrior", true],
    ["satyr", "Hooves", "ogre", false],
    ["tough_boss", "Warhammer", "ogre", true],
    ["tough_boss", "Warhammer", "hill_giant", false],
    ["fire_giant", "Hammer Throw", "purple_worm", true],
  ])(
    "%s's %s on a %s: moves it is %s",
    (attacker, attackName, target, moves) => {
      const fact = pushed(10);

      expect(
        movementsOf(
          rolledAttack({
            state: battleWith(attacker, { target }),
            attackName,
            facts: [fact],
            notation: "static",
          }).result,
        ),
      ).toEqual(moves ? outcomeOf(fact) : []);
    },
  );

  test.each([
    [
      "farther than the attack pushes",
      "satyr",
      "Hooves",
      pushed(15),
      "The attack moves its target at most 10 feet.",
    ],
    [
      "a pull where the attack pushes",
      "satyr",
      "Hooves",
      pulled(10),
      "The attack's target can only be pushed.",
    ],
    [
      "a push where the attack pulls",
      "merrow",
      "Harpoon",
      pushed(10),
      "The attack's target can only be pulled.",
    ],
    [
      "less than an exact pull",
      "shambling_mound",
      "Charged Tendril",
      pulled(0),
      "The attack moves its target exactly 5 feet.",
    ],
    [
      "a block farther than the pull",
      "merrow",
      "Harpoon",
      blocked(20),
      "The attack moves its target at most 15 feet.",
    ],
  ])(
    "refuses %s with the target, before the attack roll",
    (_what, attacker, attackName, fact, message) => {
      const state = battleWith(attacker);
      const subject = attackSubject(state, attackName);
      const target = attackTargetFill(
        attackTargetHole(state, attackName),
        goblinId,
        fighterId,
        undefined,
        [fact],
      );

      expect(
        resolveBattleSubject({ state, subject, fills: [target] }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill", message });
    },
  );

  test("refuses two statements about one target", () => {
    expect(() => attacked("satyr", "Hooves", [pushed(10), pulled(5)])).toThrow(
      "at most one movement for each attacker and target",
    );
  });

  test("a push out of reach ends a grapple between the two, a shorter one doesn't", () => {
    const start = battleWith("tough_boss");
    const state: BattleState = {
      ...start,
      grapples: [
        {
          grapplerId: fighterId,
          targetId: goblinId,
          hand: "left",
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
        },
      ],
    };
    const grapplesAfter = (distanceFeet: number, fact: ForcedMovementFact) =>
      battleAfterAttack({
        state,
        attackName: "Warhammer",
        facts: [fact],
        distanceFeet: movementFeet(distanceFeet),
      }).grapples;

    expect(grapplesAfter(5, pushed(5))).toHaveLength(0);
    expect(grapplesAfter(5, blocked(10))).toHaveLength(1);
    expect(grapplesAfter(0, pushed(5))).toHaveLength(1);
    expect(grapplesAfter(0, pushed(10))).toHaveLength(0);
  });

  test("an object is no target for an attack that moves its target", () => {
    const state = battleWith("satyr");
    const takesObjects = (movesItsTarget: boolean) =>
      attackActionOptionsForActor(state, goblinId).flatMap((option) =>
        option.kind === "statBlockAttack" &&
        (option.attack.onHit.forcedMovementRider !== undefined) ===
          movesItsTarget
          ? [ordinaryObjectAttackOptionIsSupported(state, goblinId, option)]
          : [],
      );

    expect(new Set(takesObjects(true))).toEqual(new Set([false]));
    expect(new Set(takesObjects(false))).toEqual(new Set([true]));
  });
});

describe("battle runtime: a Balor's pulled target falls Prone", () => {
  const whipped = (target: string | undefined) =>
    requireResolved(
      attacked("balor", "Flame Whip", [pulled(25)], {
        ...ONLY_ITS_ACTIONS,
        ...(target === undefined ? {} : { target }),
      }),
    );

  test("a Huge or smaller target is pulled and has the Prone condition", () => {
    const { state, shovePushes } = whipped(undefined);

    expect(shovePushes).toHaveLength(1);
    expect(combatantHasCondition(state, "prone")).toBe(true);
  });

  test("a Gargantuan target only takes the damage", () => {
    const { state, shovePushes } = whipped("purple_worm");

    expect(shovePushes ?? []).toEqual([]);
    expect(combatantHasCondition(state, "prone")).toBe(false);
  });

  test("a target the table leaves in place still falls Prone", () => {
    expect(
      combatantHasCondition(
        requireResolved(attacked("balor", "Flame Whip", [], ONLY_ITS_ACTIONS))
          .state,
        "prone",
      ),
    ).toBe(true);
  });
});

describe("battle runtime: a hit gives its target Disadvantage on its next attack roll", () => {
  test.each([
    ["fire_giant", "Hammer Throw"],
    ["ettin", "Morningstar"],
  ])("%s: %s", (attacker, attackName) => {
    const state = battleWith(attacker);
    const hit = battleAfterAttack({ state, attackName });

    expect(nextAttackEffects(hit)).toMatchObject([
      { mode: "disadvantage", sourceCombatantId: goblinId },
    ]);
    expect(
      nextAttackEffects(battleAfterAttack({ state, attackName, roll: MISS })),
    ).toEqual([]);
  });

  test("only the target's first attack roll has it", () => {
    const fightersTurn = afterTurnOf(
      battleAfterAttack({
        state: battleWith("ettin"),
        attackName: "Morningstar",
      }),
      goblinId,
    );
    const attack = discoverBattleActCandidates(fightersTurn).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    )?.subject;
    if (attack === undefined) throw new Error("Expected the fighter's attack.");
    const target = attackTargetFill(
      requireHole(
        resolveBattleSubject({
          state: fightersTurn,
          subject: attack,
          fills: [],
        }),
        "targetChoice",
      ),
      fighterId,
      goblinId,
    );
    const rollHole = requireHole(
      resolveBattleSubject({
        state: fightersTurn,
        subject: attack,
        fills: [target],
      }),
      "attackRoll",
    );
    const after = requireResolved(
      resolveBattleSubject({
        state: fightersTurn,
        subject: attack,
        fills: [
          target,
          attackRollFill(rollHole, { ...MISS, rollMode: "disadvantage" }),
        ],
      }),
    ).state;

    expect(rollHole).toMatchObject({ rollMode: "disadvantage" });
    expect(nextAttackEffects(after)).toEqual([]);
  });

  test("it ends with the target's next turn", () => {
    const fightersTurn = afterTurnOf(
      battleAfterAttack({
        state: battleWith("ettin"),
        attackName: "Morningstar",
      }),
      goblinId,
    );

    expect(nextAttackEffects(fightersTurn)).toHaveLength(1);
    expect(nextAttackEffects(afterTurnOf(fightersTurn, fighterId))).toEqual([]);
  });

  test("an Opportunity Attack on the target's turn lasts through its next one", () => {
    const fightersTurn = afterTurnOf(battleWith("ettin"), goblinId);
    const hit = battleAfterOpportunityAttack(fightersTurn, "Morningstar");
    const nextTurn = afterTurnOf(afterTurnOf(hit, fighterId), goblinId);

    expect(nextAttackEffects(nextTurn)).toHaveLength(1);
    expect(nextAttackEffects(afterTurnOf(nextTurn, fighterId))).toEqual([]);
  });

  test("another hit with the same attack gives no second one", () => {
    const first = battleAfterAttack({
      state: battleWith("ettin"),
      attackName: "Morningstar",
    });
    const second = battleAfterOpportunityAttack(
      afterTurnOf(first, goblinId),
      "Morningstar",
    );

    expect(nextAttackEffects(second)).toHaveLength(1);
  });

  test("the snapshot keeps it", () => {
    const hit = battleAfterAttack({
      state: battleWith("fire_giant"),
      attackName: "Hammer Throw",
      facts: [pushed(15)],
    });
    const readBack = snapshotRoundTrip(hit);

    expect(readBack).toEqual(snapshotBattle(hit));
    expect(
      readBack.combatants.find(({ combatantId }) => combatantId === fighterId)
        ?.activeEffectOccurrences,
    ).toMatchObject([{ activeEffectKind: "nextAttackRollBySelf" }]);
  });
});

describe("battle runtime: a Reaction attack pushes or pulls its target too", () => {
  test("an Opportunity Attack asks where its hit pushes the target", () => {
    const result = rolledOpportunityAttack({
      state: battleWith("tough_boss", { initiative: 5 }),
      attackName: "Warhammer",
      facts: [pushed(10)],
    });

    expect(movementsOf(result)).toEqual(outcomeOf(pushed(10)));
  });

  test("it refuses a distance the attack can't push where it asks", () => {
    // The refused target answer leaves no attack roll to ask for.
    expect(() =>
      rolledOpportunityAttack({
        state: battleWith("tough_boss", { initiative: 5 }),
        attackName: "Warhammer",
        facts: [pushed(15)],
      }),
    ).toThrow("The attack moves its target at most 10 feet.");
  });

  test("it refuses a statement for an attack that moves no target", () => {
    expect(() =>
      rolledReadiedAttack(
        battleWith("goblin_warrior", { initiative: 5 }),
        "Scimitar",
        [pushed(5)],
      ),
    ).toThrow("Only an attack that pushes or pulls its target");
  });

  test("a readied attack does", () => {
    const state = battleWith("shambling_mound", { initiative: 5 });
    const result = rolledReadiedAttack(state, "Charged Tendril", [pulled(5)]);

    expect(movementsOf(result)).toEqual(outcomeOf(pulled(5)));
  });
});

describe("battle runtime: a Reaction to the hit keeps its push", () => {
  /** A wizard that can answer damage with Hellish Rebuke. */
  const rebukingBattle = (initiative: number) =>
    startBattleSessionRight({
      battleId: battleId("forced-movement-hellish-rebuke"),
      combatants: [
        monster("tough_boss", goblinId, initiative),
        characterSeed({
          initiative: 10,
          currentHp: 60,
          maxHp: 60,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("hellish_rebuke")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
      ],
    });
  /** A bard that can cut the damage roll with Cutting Words. */
  const cuttingBattle = (initiative: number) => {
    const cuttingWords = cuttingWordsDamageOnlyUnit();
    return startBattleRight({
      battleId: battleId("forced-movement-cutting-words"),
      combatants: [
        monster("tough_boss", goblinId, initiative),
        characterSeed({
          initiative: 10,
          currentHp: 60,
          maxHp: 60,
          classLevels: [{ className: "bard", level: 3 }],
          attack: null,
          resources: [cuttingWordsResource({ unit: cuttingWords })],
          characterUnitRefs: [
            {
              unit: cuttingWords,
              supportProfiles: ["reactionRollOrDamageReduction"],
            },
          ],
        }),
      ],
    });
  };
  const inReactionRange = (
    session: Parameters<typeof requireCharacterSpellProcedureRefForTest>[0],
  ): TargetFact => ({
    kind: "damageSourceWithinReactionRange",
    reactorId: fighterId,
    damageSourceId: goblinId,
    sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      fighterId,
      spellSlotInvocationRef("hellish_rebuke", 2, "saveGatedDamage"),
    ),
    rangeFeet: movementFeet(60),
    reactorCanSeeSource: true,
  });
  const warhammerDamage = (result: BattleResolutionResult) =>
    damageRollFillWithGroups(requireHole(result, "rolledDice"), [[4, 5]]);
  const declined = (result: BattleResolutionResult) => {
    if (result.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    const decision = battleFrontierInterruptDecisionForState(result.state);
    if (decision === null) throw new Error("Expected the decision.");
    return resolveBattleInterrupt({
      state: result.state,
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "decline",
        responderId: fighterId,
      }),
    });
  };

  test("on the attacker's turn", () => {
    const session = rebukingBattle(20);
    const { result } = rolledAttack({
      state: session.state,
      attackName: "Warhammer",
      notation: "static",
      facts: [pushed(10), inReactionRange(session)],
    });

    expect(movementsOf(declined(result))).toEqual(outcomeOf(pushed(10)));
  });

  test("for an Opportunity Attack", () => {
    const session = rebukingBattle(5);
    const result = rolledOpportunityAttack({
      state: session.state,
      attackName: "Warhammer",
      facts: [pushed(10), inReactionRange(session)],
    });

    expect(movementsOf(declined(result))).toEqual(outcomeOf(pushed(10)));
  });

  test("between the damage roll and the damage", () => {
    const state = cuttingBattle(20);
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Warhammer",
      facts: [pushed(10)],
    });
    const damaged = resolveBattleSubject({
      state,
      subject,
      fills: [...fills, warhammerDamage(result)],
    });

    expect(movementsOf(declined(damaged))).toEqual(outcomeOf(pushed(10)));
  });

  test("between an Opportunity Attack's damage roll and its damage", () => {
    const result = rolledOpportunityAttack({
      state: cuttingBattle(5),
      attackName: "Warhammer",
      facts: [pushed(10)],
      damageRoll: warhammerDamage,
    });

    expect(movementsOf(declined(result))).toEqual(outcomeOf(pushed(10)));
  });
});

describe("battle runtime: Multiattacks whose attacks now run", () => {
  test.each([
    ["tough_boss", ["Warhammer", "Heavy Crossbow"]],
    ["fire_giant", ["Hammer Throw", "Flame Sword"]],
    ["merrow", ["Harpoon", "Bite"]],
    ["ettin", ["Morningstar", "Battleaxe"]],
  ])("%s", (attacker, attackNames) => {
    const start = battleWith(attacker);
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;
    const after = attackNames.reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      activated,
    );

    expect(hpLost(start, after)).toBeGreaterThan(hpLost(start, activated));
  });
});
