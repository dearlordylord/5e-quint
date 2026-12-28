// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.SPEED_COLLECTOR
import { abilityScore, Round } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type { FeatureSpeedModifier } from "./active-effect/speed-modifier.ts";
import {
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  fighterGrapplesGoblin,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  heavyArmorClassState,
  longswordWeaponMasterySelections,
  movementDeltaFeet,
  startBattleRight,
  statBlockCreatureInit,
  tacticalMasterReplacementUnitRefs,
  testCharacterD20Statistics,
  testDaggerAttack,
  wizardId,
  type BattleState,
  type CombatantId,
} from "./battle-runtime.test-support.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { speedContributions } from "./battle-reducer/speed-collector.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import type { BattleCreatureState } from "./battle-state-execution.ts";

function requireCreature(
  state: BattleState,
  combatantId: CombatantId,
): BattleCreatureState {
  const creature = state.combatants.get(combatantId);
  if (creature === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return creature;
}

function fighterSlowProcedureRef(state: BattleState) {
  const fighter = requireCreature(state, fighterId);
  if (fighter.origin.kind !== "character") {
    throw new Error("Expected the fighter character.");
  }
  const binding = fighter.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitSupportProfile" &&
      typeof candidate.procedure.execution === "object" &&
      candidate.procedure.execution.kind === "weaponMasterySlow",
  );
  if (binding === undefined) {
    throw new Error("Expected the fighter's Slow procedure.");
  }
  return binding.procedureRef;
}

function slowCapableBattle(): BattleState {
  return fighterVsGoblinBattle({
    characterUnitRefs: tacticalMasterReplacementUnitRefs(),
    weaponMasteries: longswordWeaponMasterySelections(),
  });
}

/** Slow from one attacker: -10 ft until the start of that attacker's turn. */
function withSlowFrom(
  state: BattleState,
  targetId: CombatantId,
  attackerId: CombatantId,
): BattleState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: requireCreature(state, targetId),
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: fighterSlowProcedureRef(state),
      sourceCombatantId: attackerId,
      change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
      overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
      expiresAt: { kind: "startOfTurn", combatantId: attackerId },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
  };
}

function armoredFighterBattle(strength: number): BattleState {
  return startBattleRight({
    battleId: battleId(`speed-collector-heavy-armor-str-${strength}`),
    combatants: [
      characterSeed({
        initiative: 20,
        armorClass: heavyArmorClassState(),
        d20Statistics: testCharacterD20Statistics({ str: strength }),
        selectedLoadout: {
          armor: {
            itemId: battleObjectId("armor:equipment_chain_mail"),
            unitId: parseSharedUnitId("equipment_chain_mail"),
            strengthRequirement: abilityScore(13),
          },
          weapon: {
            itemId: battleObjectId("main:weapon_dagger"),
            unitId: parseSharedUnitId("weapon_dagger"),
            grip: "one_handed",
          },
        },
        attack: testDaggerAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

describe("Speed collector", () => {
  test("Slow from two attackers reduces Speed by 10 feet, not 20", () => {
    const base = slowCapableBattle();
    const oneSlow = withSlowFrom(base, goblinId, fighterId);
    const twoSlows = withSlowFrom(oneSlow, goblinId, wizardId);
    const goblin = requireCreature(twoSlows, goblinId);

    expect(
      goblin.activeEffects.filter((effect) => effect.kind === "speedModifier"),
    ).toHaveLength(2);
    expect(
      effectiveWalkSpeed(oneSlow, requireCreature(oneSlow, goblinId)),
    ).toBe(20);
    expect(effectiveWalkSpeed(twoSlows, goblin)).toBe(20);
    expect(speedContributions(twoSlows, goblin)).toEqual([
      {
        role: "delta",
        source: "weaponMasterySlow",
        deltaFeet: movementDeltaFeet(-10),
      },
    ]);
  });

  test("heavy armor reduces Speed by 10 feet below its Strength requirement", () => {
    const weak = armoredFighterBattle(10);
    const weakFighter = requireCreature(weak, fighterId);
    expect(effectiveWalkSpeed(weak, weakFighter)).toBe(20);
    expect(speedContributions(weak, weakFighter)).toEqual([
      {
        role: "delta",
        source: "heavyArmorStrength",
        deltaFeet: movementDeltaFeet(-10),
      },
    ]);

    const strong = armoredFighterBattle(13);
    const strongFighter = requireCreature(strong, fighterId);
    expect(effectiveWalkSpeed(strong, strongFighter)).toBe(30);
    expect(speedContributions(strong, strongFighter)).toEqual([]);
  });

  test("heavy armor doesn't slow a creature in the form of a misty cloud", () => {
    const misty = withMistCloudForm(armoredFighterBattle(10), fighterId);
    expect(effectiveWalkSpeed(misty, requireCreature(misty, fighterId))).toBe(
      10,
    );
  });

  test("a grapple link holds the target's Speed at 0", () => {
    const grappled = fighterGrapplesGoblin(fighterVsGoblinBattle());
    const goblin = requireCreature(grappled.state, goblinId);

    expect(effectiveWalkSpeed(grappled.state, goblin)).toBe(0);
    expect(speedContributions(grappled.state, goblin)).toEqual([
      { role: "zero", source: "grappleLink" },
    ]);
  });
});

// Speed modifiers of features, on the goblin in the order they began.
function goblinWithFeatureModifiers(
  modifiers: readonly {
    readonly casterId: CombatantId;
    readonly modifier: FeatureSpeedModifier;
  }[],
): BattleState {
  return battleStateWithAllocatedEffectOccurrencesForTest({
    state: fighterVsGoblinBattle(),
    occurrences: modifiers.map(({ casterId, modifier }, index) => ({
      kind: "activeEffect" as const,
      ownerId: goblinId,
      effect: {
        kind: "speedModifier" as const,
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          `${modifier.overlap.feature}-${index}`,
        ),
        sourceCombatantId: casterId,
        ...modifier,
      },
    })),
  }).state;
}

describe("Speed modifiers of features", () => {
  const goblinSpeed = (state: BattleState) =>
    Number(effectiveWalkSpeed(state, requireCreature(state, goblinId)));
  const baseSpeed = goblinSpeed(fighterVsGoblinBattle());
  const hamstring = (casterId: CombatantId, feet: number) => ({
    casterId,
    modifier: {
      change: { kind: "delta" as const, deltaFeet: movementDeltaFeet(-feet) },
      overlap: {
        kind: "mostRecentOnly" as const,
        feature: "hamstringBlow" as const,
      },
      expiresAt: { kind: "startOfSourceTurn" as const },
    },
  });
  const stunningStrikeHalving = (casterId: CombatantId) => ({
    casterId,
    modifier: {
      change: { kind: "ratio" as const, numerator: 1, denominator: 2 },
      overlap: {
        kind: "eachApplies" as const,
        feature: "stunningStrike" as const,
      },
      expiresAt: { kind: "startOfTurn" as const, combatantId: casterId },
    },
  });

  test("of two Hamstring Blows, only the most recent reduces Speed", () => {
    expect(
      goblinSpeed(
        goblinWithFeatureModifiers([
          hamstring(fighterId, 15),
          hamstring(wizardId, 5),
        ]),
      ),
    ).toBe(baseSpeed - 5);
    expect(
      goblinSpeed(
        goblinWithFeatureModifiers([
          hamstring(wizardId, 5),
          hamstring(fighterId, 15),
        ]),
      ),
    ).toBe(baseSpeed - 15);
  });

  test("two Stat Block attacks each decrease Speed", () => {
    const decrease = (casterId: CombatantId) => ({
      casterId,
      modifier: {
        change: { kind: "delta" as const, deltaFeet: movementDeltaFeet(-10) },
        overlap: {
          kind: "eachApplies" as const,
          feature: "statBlockAttack" as const,
        },
        expiresAt: {
          kind: "endOfTurn" as const,
          combatantId: goblinId,
          round: Round(1),
        },
      },
    });
    const state = goblinWithFeatureModifiers([
      decrease(fighterId),
      decrease(wizardId),
    ]);

    expect(speedContributions(state, requireCreature(state, goblinId))).toEqual(
      [
        {
          role: "delta",
          source: "statBlockAttack",
          deltaFeet: movementDeltaFeet(-10),
        },
        {
          role: "delta",
          source: "statBlockAttack",
          deltaFeet: movementDeltaFeet(-10),
        },
      ],
    );
    expect(goblinSpeed(state)).toBe(baseSpeed - 20);
  });

  test("two Stunning Strikes each halve Speed, and a Hamstring Blow still applies", () => {
    const state = goblinWithFeatureModifiers([
      stunningStrikeHalving(fighterId),
      stunningStrikeHalving(wizardId),
      hamstring(fighterId, 10),
    ]);

    expect(speedContributions(state, requireCreature(state, goblinId))).toEqual(
      [
        {
          role: "delta",
          source: "hamstringBlow",
          deltaFeet: movementDeltaFeet(-10),
        },
        {
          role: "ratio",
          source: "stunningStrike",
          numerator: 1,
          denominator: 2,
        },
        {
          role: "ratio",
          source: "stunningStrike",
          numerator: 1,
          denominator: 2,
        },
      ],
    );
    expect(goblinSpeed(state)).toBe(Math.floor((baseSpeed - 10) / 4));
  });
});
