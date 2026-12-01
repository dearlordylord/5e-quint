// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.ROLL_MODIFIER_TERMS BATTLE.MOVEMENT.SPEED_COLLECTOR
// RAW: .references/srd-5.2.1/rules-glossary.md, "Exhaustion [Condition]":
// "When you make a D20 Test, the roll is reduced by 2 times your Exhaustion
// level." "Your Speed is reduced by a number of feet equal to 5 times your
// Exhaustion level."
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  battleId,
  characterSeed,
  fighterId,
  goblinId,
  movementDeltaFeet,
  startBattleRight,
  statBlockCatalog,
  statBlockCreatureInit,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import { startBattle } from "./battle-start.ts";
import { d20RollModifierTerms } from "./battle-reducer/d20-roll-modifier-terms.ts";
import type { BattleExhaustionConditionLevel } from "./battle-reducer/exhaustion.ts";
import { passivePerceptionModifierDelta } from "./battle-reducer/hole-helpers.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { speedContributions } from "./battle-reducer/speed-collector.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

function exhaustedBattle(input: {
  readonly fighter?: BattleExhaustionConditionLevel;
  readonly goblin?: BattleExhaustionConditionLevel;
}): BattleState {
  const fighter = characterSeed({ initiative: 20 });
  const goblin = statBlockCreatureInit({ initiative: 10 });
  return startBattleRight({
    battleId: battleId("battle-exhaustion"),
    combatants: [
      input.fighter === undefined
        ? fighter
        : {
            ...fighter,
            creatureInit: {
              ...fighter.creatureInit,
              exhaustionLevel: input.fighter,
            },
          },
      input.goblin === undefined
        ? goblin
        : { ...goblin, exhaustionLevel: input.goblin },
    ],
  });
}

describe("Exhaustion in a battle", () => {
  test("a creature keeps the level it starts with, and none means level 0", () => {
    const state = exhaustedBattle({ fighter: 3 });

    expect(requireCombatant(state, fighterId).exhaustionLevel).toBe(3);
    expect(requireCombatant(state, goblinId).exhaustionLevel).toBe(0);
  });

  test("every D20 Test of an exhausted creature is reduced by 2 per level", () => {
    const state = exhaustedBattle({ fighter: 3, goblin: 5 });
    const fighter = requireCombatant(state, fighterId);
    const exhaustionThree = [
      {
        source: "exhaustion",
        delta: { kind: "fixedNumber", sign: "-", amount: 6 },
      },
    ];

    expect(d20RollModifierTerms(fighter, { kind: "attack_roll" })).toEqual(
      exhaustionThree,
    );
    expect(d20RollModifierTerms(fighter, { kind: "saving_throw" })).toEqual(
      exhaustionThree,
    );
    expect(
      d20RollModifierTerms(fighter, {
        kind: "ability_check",
        skill: "stealth",
      }),
    ).toEqual(exhaustionThree);
    expect(d20RollModifierTerms(fighter, { kind: "ability_check" })).toEqual(
      exhaustionThree,
    );
    expect(
      d20RollModifierTerms(requireCombatant(state, goblinId), {
        kind: "saving_throw",
      }),
    ).toEqual([
      {
        source: "exhaustion",
        delta: { kind: "fixedNumber", sign: "-", amount: 10 },
      },
    ]);
  });

  test("a creature without Exhaustion gets no Exhaustion term", () => {
    const fighter = requireCombatant(exhaustedBattle({}), fighterId);

    expect(d20RollModifierTerms(fighter, { kind: "attack_roll" })).toEqual([]);
  });

  // ASSUMPTIONS A80: Passive Perception is a score, not a roll.
  test("Exhaustion leaves Passive Perception unchanged", () => {
    const state = exhaustedBattle({ fighter: 3 });

    expect(passivePerceptionModifierDelta(state, fighterId)).toBe(0);
  });

  test("Speed is reduced by 5 feet per level", () => {
    const state = exhaustedBattle({ fighter: 3 });
    const fighter = requireCombatant(state, fighterId);

    expect(effectiveWalkSpeed(state, fighter)).toBe(15);
    expect(speedContributions(state, fighter)).toEqual([
      {
        role: "delta",
        source: "exhaustion",
        deltaFeet: movementDeltaFeet(-15),
      },
    ]);
    const rested = requireCombatant(exhaustedBattle({}), fighterId);
    expect(speedContributions(state, rested)).toEqual([]);
  });

  test("a Stat Block creature immune to Exhaustion can't start the battle with it", () => {
    const skeletonId = goblinId;
    const started = startBattle({
      battleId: battleId("battle-exhaustion-immune"),
      combatants: [
        characterSeed({ initiative: 20 }),
        {
          ...statBlockCreatureInit({
            initiative: 10,
            statBlock: assertStatBlockForTest(
              statBlockCatalog,
              statBlockId("stat_block_skeleton"),
            ),
          }),
          exhaustionLevel: 1 as const,
        },
      ],
    });

    expect(Result.isFailure(started)).toBe(true);
    if (Result.isFailure(started)) {
      expect(started.failure).toMatchObject({
        kind: "initialConditionImmune",
        combatantId: skeletonId,
        condition: "exhaustion",
      });
    }
  });
});
