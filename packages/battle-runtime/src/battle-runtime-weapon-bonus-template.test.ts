// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.weapon-bonus-template
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import type { CharacterWeaponMagic } from "./character-weapon-execution-schema.ts";
import { battleObjectId } from "./identity.ts";
import {
  magicWeaponUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  weaponAttackDamageEnhancementTargetItemFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  attackBonus,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

function plusWeapon(
  bonus: CharacterWeaponMagic["bonus"],
): CharacterWeaponMagic {
  return {
    kind: "bonusTemplate",
    templateUnitId: unitId("magic_item_weapon_1_2_or_3"),
    variantId: `magic_item_weapon_plus_${bonus}`,
    bonus,
  };
}

function magicLongswordAttack(bonus: CharacterWeaponMagic["bonus"]) {
  const attack = zeroAbilityWeaponAttack("weapon_longsword");
  return { ...attack, weapon: { ...attack.weapon, magic: plusWeapon(bonus) } };
}

describe("Weapon, +1, +2, or +3 in Battle", () => {
  test("a +2 weapon adds 2 to the attack roll and the damage roll made with it", () => {
    const session = spellBattle({
      attack: {
        ...magicLongswordAttack(2),
        alternateAbilityChoices: [
          {
            ability: "dex",
            abilityModifier: abilityModifier(2),
            attackBonus: attackBonus(4),
            damageAbilityModifier: abilityModifier(2),
          },
        ],
      },
    });
    expect(
      attackActionOptionsForActor(session.state, spellCasterId).find(
        (attack) => attack.kind === "weapon" && attack.ability === "dex",
      ),
    ).toMatchObject({ attackBonus: 6, damageBonus: 2 });

    const subject = weaponAttackSubject(session, "Longsword +2");
    const targetFill = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state: session.state, subject, fills: [] }),
        "targetChoice",
      ),
      spellCasterId,
      spellTargetId,
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    expect(roll.attackBonus).toBe(attackBonus(2));
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 13 });
    const damage = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [targetFill, rollFill],
      }),
      "rolledDice",
    );
    expect(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [targetFill, rollFill, damageRollFillWithGroups(damage, [[4]])],
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({ combatantId: spellTargetId, hp: 6 }),
        ],
      },
    });
  });

  test("Magic Weapon refuses a weapon that is already a magic weapon", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(magicWeaponUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      attack: magicLongswordAttack(1),
    });
    const act = bonusSpellAct({
      session,
      spellId: magicWeaponUnitId,
      slotLevel: 2,
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          weaponAttackDamageEnhancementTargetItemFill(
            requireHole(
              act.initialHoles,
              "weaponAttackDamageEnhancementTargetItem",
            ),
            {
              holderCombatantId: spellCasterId,
              itemId: battleObjectId("main:weapon_longsword"),
            },
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "weapon attack enhancement target item already carries its own magic.",
    });
  });
});
