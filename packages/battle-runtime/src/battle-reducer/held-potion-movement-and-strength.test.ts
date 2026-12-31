// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
// RAW: .references/srd-5.2.1/magic-items.md, "Potion of Climbing" ("you gain a
// Climb Speed equal to your Speed for 1 hour. During this time, you have
// Advantage on Strength (Athletics) checks to climb"), "Potion of Flying" ("you
// gain a Fly Speed equal to your Speed for 1 hour and can hover. If you're in
// the air when the potion wears off, you fall") and "Potion of Giant Strength"
// ("your Strength score changes for 1 hour ... no effect on you if your
// Strength is equal to or greater than that score").
import { attackBonus, abilityScore, difficultyClass } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import {
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  combatantId,
  startBattleSessionRight,
  statBlockCreatureInit,
  testLibraryWeaponAttack,
  testLongswordAttack,
  testUnarmedStrikeDamageAttack,
} from "../battle-runtime.test-support.ts";
import { testCharacterD20Statistics } from "../battle-runtime-test-d20-statistics.ts";
import { battleAmmunitionStock } from "../battle-ammunition.ts";
import type { CharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { abilityCheckRoll } from "./ability-check-roll-mode-collector.ts";
import { attackActionOptionsForActor } from "./attack-damage-apply.ts";
import { breakCombatantConcentration } from "./damage-apply.ts";
import {
  combatantAbilityCheckModifier,
  combatantD20AbilityScore,
  combatantSavingThrowModifier,
} from "./druid-wild-shape.ts";
import { climbingSkillCheck } from "./hole-helpers.ts";
import {
  afterPotion,
  heldPotion,
  potionBattleFixture,
} from "./held-potion.test-support.ts";
import { unarmedStrikeSaveDc } from "./movement-speed.ts";
import {
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";

type Holder = NonNullable<Parameters<typeof potionBattleFixture>[1]>;

const drink = (id: string, holder: Holder = {}) => {
  const fixture = potionBattleFixture(heldPotion(id), holder);
  return { ...afterPotion(fixture), before: fixture.session.state };
};

function afterAnHour(state: BattleState) {
  let ticked = tickDurationEffects(state.combatants);
  for (let tick = 1; tick < ELAPSED_TIME_TICKS_PER_HOUR; tick += 1) {
    expect(ticked.grantedFlightEndFallCleanupFrames).toEqual([]);
    ticked = tickDurationEffects(ticked.value);
  }
  return {
    state: { ...state, combatants: ticked.value },
    falls: ticked.grantedFlightEndFallCleanupFrames,
  };
}

const speeds = (state: BattleState, id: ReturnType<typeof combatantId>) =>
  representedMovementSpeedKinds(state, requireCombatant(state, id)).map(
    (kind) => [
      kind,
      Number(effectiveMovementSpeed(state, requireCombatant(state, id), kind)),
    ],
  );

describe("a Potion of Climbing", () => {
  test("gives a Climb Speed equal to the drinker's Speed for an hour", () => {
    const { before, state, creature } = drink("magic_item_potion_of_climbing");
    const { combatantId: id } = creature;
    expect(speeds(before, id)).toEqual([["walk", 30]]);
    expect(speeds(state, id)).toEqual([
      ["walk", 30],
      ["climb", 30],
    ]);
    const later = afterAnHour(state);
    expect(speeds(later.state, id)).toEqual([["walk", 30]]);
    expect(later.falls).toEqual([]);
  });

  test("gives Advantage on Athletics checks to climb, and on no others", () => {
    const { before, state, creature } = drink("magic_item_potion_of_climbing");
    const { combatantId: id } = creature;
    const dc = difficultyClass(15);
    const climb = (battle: BattleState) => climbingSkillCheck(battle, id, dc);
    expect(climb(before).hole).toMatchObject({ skill: "athletics", dc: 15 });
    expect(climb(before).hole.rollMode).toBeUndefined();
    expect(climb(state).hole.rollMode).toBe("advantage");
    expect(climb(afterAnHour(state).state).hole.rollMode).toBeUndefined();
    expect(
      climbingSkillCheck(state, combatantId("potion-recipient"), dc).hole
        .rollMode,
    ).toBeUndefined();
    const { rollMode } = abilityCheckRoll(state, id, {
      ability: "str",
      skill: "athletics",
    });
    expect(rollMode).toBeUndefined();
  });
});

describe("a Potion of Flying", () => {
  test("gives a Fly Speed equal to the drinker's Speed, with hover", () => {
    const { state, creature } = drink("magic_item_potion_of_flying");
    expect(speeds(state, creature.combatantId)).toEqual([
      ["walk", 30],
      ["fly", 30],
    ]);
    expect(creature.activeEffects).toEqual([
      expect.objectContaining({
        kind: "specialSpeedGrant",
        speedKind: "fly",
        hover: true,
      }),
    ]);
  });

  test("asks the table for a fall when it wears off", () => {
    const { state, creature } = drink("magic_item_potion_of_flying");
    const { combatantId: targetId } = creature;
    const later = afterAnHour(state);
    expect(speeds(later.state, targetId)).toEqual([["walk", 30]]);
    expect(later.falls).toEqual([
      expect.objectContaining({
        kind: "grantedFlightEndFallCleanup",
        targetId,
      }),
    ]);
  });

  // The other effect is a second potion, or a Fly spell on Concentration.
  function withOtherFlySpeed(expires: "duration" | "concentration") {
    const { state, creature } = drink("magic_item_potion_of_flying");
    const { combatantId: targetId } = creature;
    const casterId = combatantId("potion-recipient");
    const sourceProcedureRef = battleProcedureExecutionRefForTest("other");
    const durationTicks = elapsedTimeTicks(2 * ELAPSED_TIME_TICKS_PER_HOUR);
    const flying = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: targetId,
      effect: {
        kind: "specialSpeedGrant",
        speedKind: "fly",
        hover: true,
        speed: { kind: "equalToSpeed" },
        sourceCombatantId: casterId,
        sourceProcedureRef,
        expiresAt:
          expires === "duration"
            ? { kind: expires, durationTicks }
            : { kind: expires, combatantId: casterId, durationTicks },
      },
    });
    const concentration = {
      sourceProcedureRef,
      effectKind: "spellEffect",
    } as const;
    return { flying, targetId, casterId, concentration };
  }

  test("asks for no fall while a second potion still lasts", () => {
    const { flying, targetId } = withOtherFlySpeed("duration");
    const later = afterAnHour(flying);
    expect(speeds(later.state, targetId)).toEqual([
      ["walk", 30],
      ["fly", 30],
    ]);
    expect(later.falls).toEqual([]);
    expect(afterAnHour(later.state).falls).toHaveLength(1);
  });

  test("asks for no fall when a Fly spell loses Concentration first", () => {
    const { flying, targetId, casterId, concentration } =
      withOtherFlySpeed("concentration");
    const broken = breakCombatantConcentration(
      flying,
      flying.combatants,
      casterId,
      concentration,
    );
    expect(broken.value.get(targetId)?.activeEffects).toHaveLength(1);
    expect(broken.grantedFlightEndFallCleanupFrames).toEqual([]);
  });
});

type WeaponAttack = ReturnType<typeof testLongswordAttack>;

/** A holder with these scores, and attacks worked out from them. */
function holderWith(
  scores: { readonly str: number; readonly dex?: number },
  weapon?: { readonly attack: WeaponAttack; readonly ability: "str" | "dex" },
): Holder {
  const { str, dex = 10 } = scores;
  const modifier = (score: number) => Math.floor((score - 10) / 2);
  const ownModifier = weapon?.ability === "dex" ? modifier(dex) : modifier(str);
  const strength = abilityModifier(modifier(str));
  return {
    d20Statistics: {
      ...testCharacterD20Statistics({ str, dex }),
      savingThrowProficiencies: ["str"],
      skillProficiencies: ["athletics"],
    },
    unarmedStrike: {
      ...testUnarmedStrikeDamageAttack(),
      attackAbilityModifier: strength,
      attackBonus: attackBonus(modifier(str) + 2),
      damageAbilityModifier: strength,
    },
    ...(weapon === undefined
      ? {}
      : {
          attack: {
            ...weapon.attack,
            ability: weapon.ability,
            abilityModifier: abilityModifier(ownModifier),
            attackBonus: attackBonus(ownModifier + 2),
            damageAbilityModifier: abilityModifier(ownModifier),
          },
          selectedLoadout: {
            weapon: {
              itemId: weapon.attack.weaponObjectId,
              unitId: weapon.attack.weapon.weaponUnitId,
              grip: "one_handed" as const,
            },
          },
        }),
  };
}

const weaponAttacks = (
  state: BattleState,
  id: ReturnType<typeof combatantId>,
) =>
  attackActionOptionsForActor(state, id)
    .filter(
      (option): option is typeof option & CharacterWeaponAttackActionOption =>
        option.kind === "weapon",
    )
    .map(
      ({ ability, attackBonus: bonus, damageAbilityModifier, ...option }) => [
        option.weaponDelivery === undefined ? "hand" : "thrown",
        ability,
        Number(bonus),
        Number(damageAbilityModifier),
      ],
    );

const unarmedAttack = (
  state: BattleState,
  id: ReturnType<typeof combatantId>,
) =>
  attackActionOptionsForActor(state, id).flatMap((option) =>
    option.kind === "unarmedStrike"
      ? [
          [
            option.attackAbility,
            Number(option.attackBonus),
            Number(option.damageAbilityModifier),
          ],
        ]
      : [],
  );

/** The battle with one more potion's Strength on a creature, for a minute. */
const withStrength = (
  state: BattleState,
  ownerId: ReturnType<typeof combatantId>,
  score: number,
) =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId,
    effect: {
      kind: "abilityScoreFloor",
      ability: "str",
      score: abilityScore(score),
      sourceCombatantId: ownerId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("another-potion"),
      outlivesSource: true,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });

describe("a Potion of Giant Strength", () => {
  test.each([
    ["hill", 21],
    ["frost_or_stone", 23],
    ["fire", 25],
    ["cloud", 27],
    ["storm", 29],
  ])("(%s) sets Strength to %i for an hour", (giant, score) => {
    const id = `magic_item_potion_of_giant_strength_${giant}`;
    const { before, state, creature } = drink(id, holderWith({ str: 12 }));
    const { combatantId: drinker } = creature;
    const strength = (battle: BattleState) => {
      const now = requireCombatant(battle, drinker);
      return {
        score: combatantD20AbilityScore(battle, now, "str"),
        dexterity: combatantD20AbilityScore(battle, now, "dex"),
        save: combatantSavingThrowModifier(battle, now, "str"),
        athletics: combatantAbilityCheckModifier(battle, now, {
          ability: "str",
          skill: "athletics",
        }),
        grappleDc: Number(unarmedStrikeSaveDc(battle, now)),
        unarmed: unarmedAttack(battle, drinker),
      };
    };
    const facts = (value: number, modifier: number) => ({
      score: value,
      dexterity: 10,
      save: modifier + 2,
      athletics: modifier + 2,
      grappleDc: 8 + modifier + 2,
      unarmed: [["str", modifier + 2, modifier]],
    });
    expect(strength(before)).toEqual(facts(12, 1));
    expect(strength(state)).toEqual(facts(score, Math.floor((score - 10) / 2)));
    expect(strength(afterAnHour(state).state)).toEqual(facts(12, 1));
  });

  const hill = "magic_item_potion_of_giant_strength_hill";
  const longsword = testLongswordAttack();
  const shortsword = testLibraryWeaponAttack("weapon_shortsword");
  const dagger = testLibraryWeaponAttack("weapon_dagger");
  const sling = testLibraryWeaponAttack("weapon_sling");

  test("raises a Strength weapon's attack and damage", () => {
    const { before, state, creature } = drink(
      hill,
      holderWith({ str: 16 }, { attack: longsword, ability: "str" }),
    );
    const { combatantId: id } = creature;
    expect(weaponAttacks(before, id)).toEqual([["hand", "str", 5, 3]]);
    expect(weaponAttacks(state, id)).toEqual([["hand", "str", 7, 5]]);
    expect(weaponAttacks(afterAnHour(state).state, id)).toEqual([
      ["hand", "str", 5, 3],
    ]);
  });

  test("lets a Finesse weapon use the raised Strength as well as Dexterity", () => {
    const attacksWith = (dex: number) => {
      const { before, state, creature } = drink(
        hill,
        holderWith({ str: 8, dex }, { attack: shortsword, ability: "dex" }),
      );
      return [before, state].map((battle) =>
        weaponAttacks(battle, creature.combatantId),
      );
    };
    expect(attacksWith(18)).toEqual([
      [["hand", "dex", 6, 4]],
      [
        ["hand", "dex", 6, 4],
        ["hand", "str", 7, 5],
      ],
    ]);
    // Dexterity that is still the better one stays the only one offered.
    expect(attacksWith(22)).toEqual([
      [["hand", "dex", 8, 6]],
      [["hand", "dex", 8, 6]],
    ]);
  });

  test("reaches a thrown weapon, and not a Ranged weapon", () => {
    const thrown = drink(
      hill,
      holderWith({ str: 8, dex: 14 }, { attack: dagger, ability: "dex" }),
    );
    expect(weaponAttacks(thrown.state, thrown.creature.combatantId)).toEqual([
      ["hand", "dex", 4, 2],
      ["hand", "str", 7, 5],
      ["thrown", "dex", 4, 2],
      ["thrown", "str", 7, 5],
    ]);
    const ranged = drink(hill, {
      ...holderWith({ str: 8, dex: 14 }, { attack: sling, ability: "dex" }),
      ammunitionStocks: [battleAmmunitionStock("sling_bullet", 20)],
    });
    expect(weaponAttacks(ranged.state, ranged.creature.combatantId)).toEqual([
      ["hand", "dex", 4, 2],
    ]);
  });

  test("does nothing for a creature that is as strong already", () => {
    for (const str of [21, 24]) {
      const { before, state, creature } = drink(
        hill,
        holderWith({ str }, { attack: longsword, ability: "str" }),
      );
      const { combatantId: id } = creature;
      expect(weaponAttacks(state, id)).toEqual(weaponAttacks(before, id));
      expect(unarmedAttack(state, id)).toEqual(unarmedAttack(before, id));
      expect(combatantD20AbilityScore(state, creature, "str")).toBe(str);
    }
  });

  test("a Monk's Unarmed Strike uses Strength once that is the better one", () => {
    const unarmedWith = (dex: number) => {
      const holder = holderWith({ str: 10, dex });
      const modifier = Math.floor((dex - 10) / 2);
      const { state, creature } = drink(hill, {
        ...holder,
        unarmedStrike: {
          ...testUnarmedStrikeDamageAttack(),
          attackAbility: "dex",
          attackAbilityModifier: abilityModifier(modifier),
          attackBonus: attackBonus(modifier + 2),
          damageAbilityModifier: abilityModifier(modifier),
        },
      });
      return [
        ...unarmedAttack(state, creature.combatantId),
        Number(unarmedStrikeSaveDc(state, creature)),
      ];
    };
    expect(unarmedWith(16)).toEqual([["str", 7, 5], 15]);
    expect(unarmedWith(20)).toEqual([["dex", 7, 5], 15]);
    expect(unarmedWith(22)).toEqual([["dex", 8, 6], 16]);
  });

  test("raises the saves and skills printed in a Stat Block, not its attacks", () => {
    const monsterId = combatantId("strong-ape");
    const { state: before } = startBattleSessionRight({
      battleId: battleId("battle:strong-ape"),
      combatants: [
        statBlockCreatureInit({
          combatantId: monsterId,
          initiative: 10,
          statBlock: assertStatBlockForTest(
            srdStatBlockCatalog,
            statBlockId("stat_block_ape"),
          ),
        }),
      ],
    });
    const state = withStrength(before, monsterId, 21);
    const facts = (battle: BattleState) => {
      const monster = requireCombatant(battle, monsterId);
      return {
        saves: (["str", "dex"] as const).map((ability) =>
          combatantSavingThrowModifier(battle, monster, ability),
        ),
        athletics: combatantAbilityCheckModifier(battle, monster, {
          ability: "str",
          skill: "athletics",
        }),
        grappleDc: Number(unarmedStrikeSaveDc(battle, monster)),
      };
    };
    // Strength 16 (+3), with a Proficiency Bonus of 2.
    expect(facts(before)).toEqual({
      saves: [3, 2],
      athletics: 5,
      grappleDc: 13,
    });
    expect(facts(state)).toEqual({
      saves: [5, 2],
      athletics: 7,
      grappleDc: 15,
    });
    expect(attackActionOptionsForActor(state, monsterId)).toEqual(
      attackActionOptionsForActor(before, monsterId),
    );
  });

  test("the strongest of two potions counts", () => {
    const { state, creature } = drink(hill, holderWith({ str: 10 }));
    const second = withStrength(state, creature.combatantId, 29);
    const score = (battle: BattleState) =>
      combatantD20AbilityScore(
        battle,
        requireCombatant(battle, creature.combatantId),
        "str",
      );
    expect(score(second)).toBe(29);
    let { combatants } = second;
    for (let tick = 0; tick < 10; tick += 1)
      combatants = tickDurationEffects(combatants).value;
    expect(score({ ...second, combatants })).toBe(21);
  });
});
