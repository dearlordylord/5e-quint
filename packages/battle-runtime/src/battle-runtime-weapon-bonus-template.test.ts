// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.weapon-bonus-template
import assert from "node:assert/strict";

import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import javelinOfLightningInput from "../../surface/content/magic_item_javelin_of_lightning.json";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./index.ts";
import type {
  CharacterWeaponMagic,
  WeaponBonusTemplateMagic,
} from "./character-weapon-execution-schema.ts";
import { battleObjectId } from "./identity.ts";
import { admitWeaponMagicTemplateVariant } from "./procedure-admission/weapon-magic-template.ts";
import {
  magicWeaponUnitId,
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  weaponAttackDamageEnhancementTargetItemFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  attackBonus,
  classLevel,
  decodeUnitRecordSync,
  proficiencyBonus,
  resolveBattleSubject,
  trueStrikeInput,
} from "./unit-profile-admission.test-support.ts";

function plusWeapon(
  bonus: WeaponBonusTemplateMagic["bonus"],
): WeaponBonusTemplateMagic {
  return {
    kind: "bonusTemplate",
    templateUnitId: unitId("magic_item_weapon_1_2_or_3"),
    variantId: `magic_item_weapon_plus_${bonus}`,
    bonus,
  };
}

const unattunedWeapon: CharacterWeaponMagic = {
  kind: "unattunedTemplate",
  templateUnitId: unitId("magic_item_defender"),
  variantId: "magic_item_defender",
};

function longswordAttack(magic: CharacterWeaponMagic) {
  const attack = zeroAbilityWeaponAttack("weapon_longsword");
  return { ...attack, weapon: { ...attack.weapon, magic } };
}

function magicLongswordAttack(bonus: WeaponBonusTemplateMagic["bonus"]) {
  return longswordAttack(plusWeapon(bonus));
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

  test("a magic weapon its wielder isn't attuned to attacks as the base weapon", () => {
    const session = spellBattle({ attack: longswordAttack(unattunedWeapon) });
    const plain = spellBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    expect(attackActionOptionsForActor(session.state, spellCasterId)).toEqual(
      attackActionOptionsForActor(plain.state, spellCasterId).map((attack) =>
        attack.kind === "weapon"
          ? { ...attack, weapon: { ...attack.weapon, magic: unattunedWeapon } }
          : attack,
      ),
    );
    // Named as the plain weapon, since it gives no bonus.
    expect(weaponAttackSubject(session, "Longsword")).toMatchObject({
      tag: "action",
    });
  });

  test.each([
    ["+1", plusWeapon(1)],
    ["unattuned", unattunedWeapon],
  ])("Magic Weapon refuses a weapon that is already magic: %s", (_, magic) => {
    const session = spellBattle({
      preparedSpells: [spellRecord(magicWeaponUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      attack: longswordAttack(magic),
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

  test("True Strike can deal a Javelin of Lightning's Lightning damage", () => {
    const attack = zeroAbilityWeaponAttack("weapon_javelin");
    const template = decodeUnitRecordSync(javelinOfLightningInput);
    assert(template.kind === "weapon_template");
    const magic = Result.getOrThrow(
      admitWeaponMagicTemplateVariant({
        template,
        variant: template.variants[0],
      }),
    );
    const damageTypes = (weapon: typeof attack.weapon) => {
      const { initialHoles } = spellAct({
        session: trueStrikeBattle({ ...attack, weapon }, "simple"),
        spellId: trueStrikeUnitId,
      });
      return requireHole(initialHoles, "damageTypeChoice").choices;
    };
    expect(damageTypes(attack.weapon)).toEqual(["radiant", "piercing"]);
    expect(damageTypes({ ...attack.weapon, magic })).toEqual([
      "radiant",
      "piercing",
      "lightning",
    ]);

    const session = trueStrikeBattle(
      { ...attack, weapon: { ...attack.weapon, magic } },
      "simple",
    );
    const resistant = battleRuntimeSessionForTest({
      ...session,
      state: battleStateWithAllocatedEffectForTest({
        state: session.state,
        ownerId: spellTargetId,
        effect: {
          kind: "damageResistance",
          sourceProcedureRef: battleProcedureExecutionRefForTest("resistance"),
          sourceCombatantId: spellTargetId,
          damageType: "lightning",
          expiresAt: { kind: "untilDispelled" },
        },
      }),
    });
    // The target's Resistance halves Lightning damage, and nothing else.
    expect(trueStrikeHit(resistant, "piercing").targetHp).toBe(
      20 - (4 + 5 + 3),
    );
    expect(trueStrikeHit(resistant, "lightning").targetHp).toBe(20 - (3 + 5));
  });

  test("True Strike adds the +2 weapon's bonus to its attack and damage rolls", () => {
    expect(
      trueStrikeWithLongsword(trueStrikeBattle(magicLongswordAttack(2))),
    ).toEqual({ attackBonus: attackBonus(8), targetHp: 20 - (4 + 5 + 3 + 2) });
  });

  test("True Strike adds Magic Weapon's bonus to its attack and damage rolls", () => {
    const session = trueStrikeBattle(
      zeroAbilityWeaponAttack("weapon_longsword"),
    );
    expect(trueStrikeWithLongsword(session)).toEqual({
      attackBonus: attackBonus(6),
      targetHp: 20 - (4 + 5 + 3),
    });
    const act = bonusSpellAct({
      session,
      spellId: magicWeaponUnitId,
      slotLevel: 2,
    });
    const enchanted = resolveBattleSubject({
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
    });
    assert(enchanted.tag === "resolved");
    expect(
      trueStrikeWithLongsword(
        battleRuntimeSessionForTest({
          state: enchanted.state,
          context: session.context,
        }),
      ),
    ).toEqual({
      attackBonus: attackBonus(7),
      targetHp: 20 - (4 + 5 + 3 + 1),
    });
  });
});

/** A level 5 Wizard, spellcasting modifier +3 and Proficiency Bonus +3. */
function trueStrikeBattle(
  attack: ReturnType<typeof zeroAbilityWeaponAttack>,
  category: "simple" | "martial" = "martial",
): BattleRuntimeSession {
  const trueStrike = decodeUnitRecordSync(trueStrikeInput);
  assert(trueStrike.kind === "spell");
  return spellBattle({
    cantrips: [trueStrike],
    preparedSpells: [spellRecord(magicWeaponUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    attack,
    casterClassLevels: [{ className: "wizard", level: classLevel(5) }],
    casterProficiencyBonus: proficiencyBonus(3),
    casterWeaponProficiencies: [{ kind: "weapon_category", category }],
    targetHp: 20,
    targetMaxHp: 20,
  });
}

function trueStrikeWithLongsword(session: BattleRuntimeSession) {
  return trueStrikeHit(session, "radiant");
}

/** Rolls 4 on the weapon's die and 5 on True Strike's Radiant die. */
function trueStrikeHit(
  session: BattleRuntimeSession,
  damageType: "radiant" | "piercing" | "lightning",
) {
  const { state } = session;
  const act = spellAct({ session, spellId: trueStrikeUnitId });
  const { subject } = act;
  const damageTypeFill = {
    kind: "damageTypeChoice",
    holeId: requireHole(act.initialHoles, "damageTypeChoice").holeId,
    value: damageType,
  } as const;
  const targetFill = attackTargetFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [damageTypeFill] }),
      "targetChoice",
    ),
    spellCasterId,
    spellTargetId,
  );
  const roll = requireResultHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [damageTypeFill, targetFill],
    }),
    "attackRoll",
  );
  const fills = [
    damageTypeFill,
    targetFill,
    attackRollFill(roll, { total: 15, naturalD20: 12 }),
  ];
  const damage = requireResultHole(
    resolveBattleSubject({ state, subject, fills }),
    "rolledDice",
  );
  const resolved = resolveBattleSubject({
    state,
    subject,
    fills: [...fills, damageRollFillWithGroups(damage, [[4], [5]])],
  });
  assert(resolved.tag === "resolved");
  return {
    attackBonus: roll.attackBonus,
    targetHp: Number(requireCombatant(resolved.state, spellTargetId).hp),
  };
}
