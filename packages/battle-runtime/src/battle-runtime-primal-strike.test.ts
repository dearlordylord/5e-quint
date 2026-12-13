// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-damage-rider
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { describe, expect, test } from "vitest";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import {
  attackOutcomeFactsForAttack,
  ATTACK_ACTION_GRANT,
  CREATURE_ATTACK_TARGET,
  eligibleAttackDamageRiders,
} from "./battle-reducer/statblock-attacks.ts";
import {
  fighterAttackSubject,
  fighterId,
  goblinId,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import {
  assumeRidingHorseForm,
  attackHitFills,
  currentHp,
  primalStrikeDruidBattle,
  primalStrikeHit,
  wildShapeFormAttackSubject,
} from "./elemental-fury.test-support.ts";
import type { CombatantId } from "./index.ts";
import { battleAttackDamageRiderSupportForUnit } from "./unit-feature-support.ts";

const GOBLIN_HP = 10;

function attackSourceOf(state: BattleState, attackerId: CombatantId) {
  const [attack] = attackActionOptionsForActor(state, attackerId);
  if (attack?.kind !== "statBlockAttack") {
    throw new Error("Expected a stat block attack.");
  }
  return attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    ATTACK_ACTION_GRANT,
  ).attackSource;
}

/**
 * A synthetic optional rider of the attack's own damage type whose trigger
 * names the given attacks once on its owner's turn.
 */
function sameTypeStrikeRecord(anyOf: readonly unknown[]) {
  return decodeUnitRecordSync({
    id: "synthetic_same_type_strike",
    kind: "class_feature",
    name: "Synthetic Same Type Strike",
    className: "druid",
    acquiredAtLevel: 7,
    provenance: {
      kind: "synthetic-test",
      section: "battle Wild Shape form attack rider fixture",
    },
    mechanics: {
      family: "on_hit_trigger",
      trigger: { kind: "attack_outcome", on: "attack_hit", filter: { anyOf } },
      optional: true,
      usageLimit: { kind: "once_per_turn" },
      effect: {
        kind: "add_attack_damage_dice",
        damageType: "same_as_attack",
        dice: {
          kind: "class_level_table",
          dieSize: 8,
          dice: [{ atLevel: 7, count: 1 }],
        },
      },
    },
  });
}

type HitRoll = Parameters<typeof eligibleAttackDamageRiders>[5];

/** The attack roll of a hit on the Goblin Warrior by the attack subject. */
function hitRoll(
  state: BattleState,
  subject: Parameters<typeof attackHitFills>[1],
): HitRoll {
  const roll = attackHitFills(state, subject).find(
    (fill) => fill.kind === "attackRoll",
  );
  if (roll?.kind !== "attackRoll") {
    throw new Error("Expected an attack roll fill.");
  }
  return roll.value;
}

/**
 * The optional riders offered on a hit, with the roll of the given attack
 * subject, by the Druid's first attack option of the given kind.
 */
function offeredRiders(
  state: BattleState,
  attackKind: "weapon" | "statBlockAttack" | "unarmedStrike",
  attackRoll: HitRoll,
) {
  const attack = attackActionOptionsForActor(state, fighterId).find(
    (option) => option.kind === attackKind,
  );
  if (attack === undefined) {
    throw new Error(`Expected a ${attackKind} attack option.`);
  }
  return eligibleAttackDamageRiders(
    state,
    fighterId,
    goblinId,
    attack,
    ATTACK_ACTION_GRANT,
    attackRoll,
    [],
    { tag: "notApplicable" },
  );
}

const WEAPON_HIT_ON_YOUR_TURN = {
  attackSource: "weapon",
  target: "creature",
  turn: "your_turn",
} as const;

describe("battle runtime: Primal Strike on a Wild Shape form's attack", () => {
  test("a Wild Shape form's attack is its own source; a monster's stays a stat block attack", () => {
    const formState = assumeRidingHorseForm(primalStrikeDruidBattle());
    expect(attackSourceOf(formState, fighterId)).toBe("wildShapeFormAttack");
    expect(attackSourceOf(formState, goblinId)).toBe("statBlockAttack");
  });

  test("adds 1d8 of the chosen type to the Beast form's attack", () => {
    const formState = assumeRidingHorseForm(primalStrikeDruidBattle());
    // Hooves: 1d8 + 3 rolled as 2, and Primal Strike's 1d8 Fire rolled as 4.
    const resolved = primalStrikeHit(
      formState,
      wildShapeFormAttackSubject(formState),
      "fire",
      [[2], [4]],
    );
    expect(GOBLIN_HP - currentHp(resolved, goblinId)).toBe(9);
    expect(
      resolved.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toHaveLength(1);
  });

  test("adds 1d8 of the chosen type to a weapon hit in the Druid's own form", () => {
    const state = primalStrikeDruidBattle().state;
    const resolved = primalStrikeHit(
      state,
      fighterAttackSubject(state),
      "thunder",
      [[2], [4]],
    );
    expect(GOBLIN_HP - currentHp(resolved, goblinId)).toBe(9);
  });

  test("admits a rider of the attack's own type only for weapon attacks", () => {
    expect(
      battleAttackDamageRiderSupportForUnit(
        sameTypeStrikeRecord([WEAPON_HIT_ON_YOUR_TURN]),
      ),
    ).toBe("attackDamageRider");
    expect(
      battleAttackDamageRiderSupportForUnit(
        sameTypeStrikeRecord([
          WEAPON_HIT_ON_YOUR_TURN,
          {
            ...WEAPON_HIT_ON_YOUR_TURN,
            attackSource: "wild_shape_form_attack",
          },
        ]),
      ),
    ).toBe("unsupported");
  });

  test("adds 2d8 of the chosen type from Druid level 15", () => {
    const state = primalStrikeDruidBattle([
      { className: "druid", level: 15 },
    ]).state;
    // Longsword: 1d8 + 3 rolled as 1, and Primal Strike's 2d8 Fire as 1 + 1.
    const resolved = primalStrikeHit(
      state,
      fighterAttackSubject(state),
      "fire",
      [[1], [1, 1]],
    );
    expect(GOBLIN_HP - currentHp(resolved, goblinId)).toBe(6);
  });

  test("is offered once a turn", () => {
    const formState = assumeRidingHorseForm(primalStrikeDruidBattle());
    const subject = wildShapeFormAttackSubject(formState);
    const roll = hitRoll(formState, subject);
    expect(offeredRiders(formState, "statBlockAttack", roll)).toHaveLength(1);
    const afterStrike = primalStrikeHit(formState, subject, "fire", [[2], [4]]);
    expect(offeredRiders(afterStrike, "statBlockAttack", roll)).toEqual([]);
  });

  test("is not offered on an Unarmed Strike", () => {
    const state = primalStrikeDruidBattle().state;
    const roll = hitRoll(state, fighterAttackSubject(state));
    expect(offeredRiders(state, "weapon", roll)).toHaveLength(1);
    expect(offeredRiders(state, "unarmedStrike", roll)).toEqual([]);
  });
});
