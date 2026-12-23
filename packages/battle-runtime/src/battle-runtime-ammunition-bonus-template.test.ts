// KERNEL-COVERAGE: parity-witness BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.ammunition-bonus-template
import assert from "node:assert/strict";

import { unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { snapshotBattle } from "./battle-execution-composition.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { skeletonCreatureInit } from "./battle-runtime.test-support.ts";
import type { WeaponBonusTemplateMagic } from "./character-weapon-execution-schema.ts";
import { battleObjectId } from "./identity.ts";
import {
  battleId,
  battleInitializationIssueMessage,
  discoverBattleActs,
  startBattle,
  type BattleRuntimeSession,
} from "./index.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  magicWeaponUnitId,
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  characterCreature,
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
  weaponAttackDamageEnhancementTargetItemFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackBonus,
  classLevel,
  decodeUnitRecordSync,
  proficiencyBonus,
  resolveBattleSubject,
  trueStrikeInput,
} from "./unit-profile-admission.test-support.ts";

type Stocks = NonNullable<
  Parameters<typeof spellBattle>[0]["casterAmmunitionStocks"]
>;

function plusAmmunition(
  bonus: WeaponBonusTemplateMagic["bonus"],
): WeaponBonusTemplateMagic {
  return {
    kind: "bonusTemplate",
    templateUnitId: unitId("magic_item_ammunition_1_2_or_3"),
    variantId: `magic_item_ammunition_plus_${bonus}`,
    bonus,
  };
}

function plusTwoWeapon(attack: ReturnType<typeof zeroAbilityWeaponAttack>) {
  return {
    ...attack,
    weapon: {
      ...attack.weapon,
      magic: {
        kind: "bonusTemplate" as const,
        templateUnitId: unitId("magic_item_weapon_1_2_or_3"),
        variantId: "magic_item_weapon_plus_2",
        bonus: 2 as const,
      },
    },
  };
}

const twentyPlainAndOnePlusOne: Stocks = [
  battleAmmunitionStock("arrow", 20),
  battleAmmunitionStock("arrow", 1, plusAmmunition(1)),
];

function longbowBattle(
  casterAmmunitionStocks: Stocks,
  input: Omit<Parameters<typeof spellBattle>[0], "casterAmmunitionStocks"> = {},
): BattleRuntimeSession {
  return spellBattle({
    attack: zeroAbilityWeaponAttack("weapon_longbow"),
    targetHp: 20,
    targetMaxHp: 20,
    ...input,
    casterAmmunitionStocks,
  });
}

function attackNames(session: BattleRuntimeSession): readonly string[] {
  return discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "action" &&
    act.subject.action === "attack" &&
    act.presentation.kind === "attack" &&
    act.presentation.name.startsWith("Longbow")
      ? [act.presentation.name]
      : [],
  );
}

function arrowsLeft(state: BattleState) {
  return requireCombatant(state, spellCasterId).ammunitionStocks.map(
    ({ magic, remaining }) => [magic?.bonus ?? 0, Number(remaining)],
  );
}

/** Shoots the target with the named attack, rolling 4 on the bow's die. */
function shoot(
  session: BattleRuntimeSession,
  attackName: string,
  roll: { readonly total: number; readonly naturalD20: number },
) {
  const { state } = session;
  const subject = weaponAttackSubject(session, attackName);
  const target = attackTargetFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    spellCasterId,
    spellTargetId,
  );
  const rollHole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  );
  const fills = [
    target,
    attackRollFill(rollHole, {
      ...roll,
      ...optionalProperty("rollMode", rollHole.rollMode),
    }),
  ];
  const rolled = resolveBattleSubject({ state, subject, fills });
  const resolved =
    rolled.tag === "needsHoles"
      ? resolveBattleSubject({
          // The host goes on from the state that asks for damage, where the
          // arrow is already spent.
          state: rolled.state,
          subject,
          fills: [
            ...fills,
            damageRollFillWithGroups(requireResultHole(rolled, "rolledDice"), [
              [4],
            ]),
          ],
        })
      : rolled;
  assert(resolved.tag === "resolved");
  return {
    attackBonus: rollHole.attackBonus,
    arrowsAtDamage:
      rolled.tag === "needsHoles" ? arrowsLeft(rolled.state) : null,
    state: resolved.state,
    targetHp: Number(requireCombatant(resolved.state, spellTargetId).hp),
  };
}

const hitRoll = { total: 15, naturalD20: 12 };
const missRoll = { total: 2, naturalD20: 1 };

describe("Ammunition, +1, +2, or +3 in Battle", () => {
  test("a bow offers one attack for each stock of its ammunition", () => {
    const session = longbowBattle([
      ...twentyPlainAndOnePlusOne,
      battleAmmunitionStock("arrow", 2, plusAmmunition(3)),
      battleAmmunitionStock("bolt", 5, plusAmmunition(2)),
    ]);
    expect(attackNames(session)).toEqual([
      "Longbow",
      "Longbow (+1 arrow)",
      "Longbow (+3 arrow)",
    ]);
  });

  test("an empty stock offers no attack, and the others stay", () => {
    expect(
      attackNames(
        longbowBattle([
          battleAmmunitionStock("arrow", 0),
          battleAmmunitionStock("arrow", 0, plusAmmunition(1)),
          battleAmmunitionStock("arrow", 1, plusAmmunition(2)),
        ]),
      ),
    ).toEqual(["Longbow (+2 arrow)"]);
    expect(
      attackNames(
        longbowBattle([battleAmmunitionStock("arrow", 1, plusAmmunition(2))]),
      ),
    ).toEqual(["Longbow (+2 arrow)"]);
  });

  test("a melee weapon never fires magic ammunition", () => {
    const session = spellBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      casterAmmunitionStocks: twentyPlainAndOnePlusOne,
    });
    expect(
      attackActionOptionsForActor(session.state, spellCasterId).filter(
        (attack) => attack.kind === "weapon",
      ),
    ).toEqual([
      expect.not.objectContaining({ ammunitionMagic: expect.anything() }),
    ]);
  });

  test("a hit adds the piece's bonus to the attack and damage and spends that piece only", () => {
    const session = longbowBattle(twentyPlainAndOnePlusOne);
    const plain = shoot(session, "Longbow", hitRoll);
    expect(plain).toMatchObject({
      attackBonus: attackBonus(0),
      arrowsAtDamage: [
        [0, 19],
        [1, 1],
      ],
      targetHp: 16,
    });
    expect(arrowsLeft(plain.state)).toEqual([
      [0, 19],
      [1, 1],
    ]);

    const magic = shoot(session, "Longbow (+1 arrow)", hitRoll);
    expect(magic).toMatchObject({
      attackBonus: attackBonus(1),
      // The last +1 arrow is spent and its damage still comes through.
      arrowsAtDamage: [
        [0, 20],
        [1, 0],
      ],
      targetHp: 15,
    });
    expect(arrowsLeft(magic.state)).toEqual([
      [0, 20],
      [1, 0],
    ]);
  });

  test("a miss spends the piece too", () => {
    const missed = shoot(
      longbowBattle(twentyPlainAndOnePlusOne),
      "Longbow (+1 arrow)",
      missRoll,
    );
    expect(missed.targetHp).toBe(20);
    expect(arrowsLeft(missed.state)).toEqual([
      [0, 20],
      [1, 0],
    ]);
  });

  test("a magic bow's bonus and a magic arrow's bonus add together", () => {
    const session = longbowBattle(twentyPlainAndOnePlusOne, {
      attack: plusTwoWeapon(zeroAbilityWeaponAttack("weapon_longbow")),
    });
    expect(attackNames(session)).toEqual([
      "Longbow +2",
      "Longbow +2 (+1 arrow)",
    ]);
    expect(shoot(session, "Longbow +2", hitRoll)).toMatchObject({
      attackBonus: attackBonus(2),
      targetHp: 20 - (4 + 2),
    });
    expect(shoot(session, "Longbow +2 (+1 arrow)", hitRoll)).toMatchObject({
      attackBonus: attackBonus(3),
      targetHp: 20 - (4 + 2 + 1),
    });
  });

  test("Magic Weapon enchants the bow whichever arrow it fires", () => {
    const session = longbowBattle(twentyPlainAndOnePlusOne, {
      preparedSpells: [spellRecord(magicWeaponUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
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
            itemId: battleObjectId("main:weapon_longbow"),
          },
        ),
      ],
    });
    assert(enchanted.tag === "resolved");
    const enchantedSession = battleRuntimeSessionForTest({
      state: enchanted.state,
      context: session.context,
    });
    expect(shoot(enchantedSession, "Longbow", hitRoll)).toMatchObject({
      attackBonus: attackBonus(1),
      targetHp: 20 - (4 + 1),
    });
    expect(
      shoot(enchantedSession, "Longbow (+1 arrow)", hitRoll),
    ).toMatchObject({
      attackBonus: attackBonus(2),
      targetHp: 20 - (4 + 1 + 1),
    });
  });

  test("True Strike fires whichever arrow the caster picks", () => {
    const trueStrike = decodeUnitRecordSync(trueStrikeInput);
    assert(trueStrike.kind === "spell");
    const session = longbowBattle(twentyPlainAndOnePlusOne, {
      cantrips: [trueStrike],
      casterClassLevels: [{ className: "wizard", level: classLevel(5) }],
      casterProficiencyBonus: proficiencyBonus(3),
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "martial" },
      ],
    });
    // Spellcasting modifier +3 and Proficiency Bonus +3, then the arrow's +1;
    // 4 on the bow's die, 5 on the Radiant die, +3, then the arrow's +1.
    expect(trueStrikeShots(session)).toEqual([
      {
        attackBonus: attackBonus(6),
        targetHp: 20 - (4 + 5 + 3),
        arrows: [
          [0, 19],
          [1, 1],
        ],
      },
      {
        attackBonus: attackBonus(7),
        targetHp: 20 - (4 + 5 + 3 + 1),
        arrows: [
          [0, 20],
          [1, 0],
        ],
      },
    ]);
  });

  test("a saved battle keeps each stock's bonus, and refuses the same stock twice", () => {
    const { state } = longbowBattle(twentyPlainAndOnePlusOne);
    const snapshot = snapshotBattle(state);
    const decode = Schema.decodeUnknownSync(BattleSnapshotSchema);
    const stocksOf = (battle: typeof snapshot) =>
      battle.combatants.find(({ combatantId }) => combatantId === spellCasterId)
        ?.ammunitionStocks;
    expect(stocksOf(decode(snapshot))).toEqual(twentyPlainAndOnePlusOne);

    const withCasterStocks = (ammunitionStocks: Stocks) => ({
      ...snapshot,
      combatants: snapshot.combatants.map((combatant) =>
        combatant.combatantId === spellCasterId
          ? { ...combatant, ammunitionStocks }
          : combatant,
      ),
    });
    const plusOne = battleAmmunitionStock("arrow", 1, plusAmmunition(1));
    expect(() => decode(withCasterStocks([plusOne]))).not.toThrow();
    expect(() => decode(withCasterStocks([plusOne, plusOne]))).toThrow(
      "must be unique and owned by their combatant",
    );
  });
});

/** True Strike with each arrow on offer, in discovery order. */
function trueStrikeShots(session: BattleRuntimeSession) {
  const { state } = session;
  return discoverBattleActs(session).flatMap((act) => {
    if (
      act.subject.tag !== "actionSpell" ||
      battleActSpellPresentation(act)?.invocation.spellId !== trueStrikeUnitId
    )
      return [];
    const { subject } = act;
    const damageType = {
      kind: "damageTypeChoice",
      holeId: requireHole(act.initialHoles, "damageTypeChoice").holeId,
      value: "radiant",
    } as const;
    const target = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [damageType] }),
        "targetChoice",
      ),
      spellCasterId,
      spellTargetId,
    );
    const roll = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [damageType, target] }),
      "attackRoll",
    );
    const fills = [
      damageType,
      target,
      attackRollFill(roll, {
        ...hitRoll,
        ...optionalProperty("rollMode", roll.rollMode),
      }),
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
    return [
      {
        attackBonus: roll.attackBonus,
        targetHp: Number(requireCombatant(resolved.state, spellTargetId).hp),
        arrows: arrowsLeft(resolved.state),
      },
    ];
  });
}

describe("starting a Battle with magic ammunition", () => {
  const plainArrows = [battleAmmunitionStock("arrow", 20)];
  const plusOneArrows = battleAmmunitionStock("arrow", 5, plusAmmunition(1));

  function startWith(archerStocks: Stocks, skeletonStocks: Stocks) {
    return startBattle({
      battleId: battleId("battle-magic-ammunition-admission"),
      combatants: [
        characterCreature({
          combatantId: spellCasterId,
          displayName: "Archer",
          initiative: 20,
          attack: zeroAbilityWeaponAttack("weapon_longbow"),
          ammunitionStocks: archerStocks,
        }),
        {
          ...skeletonCreatureInit({ initiative: 10 }),
          ammunitionStocks: skeletonStocks,
        },
      ],
    });
  }

  test("refuses two stocks of the same kind and bonus", () => {
    const refused = startWith([plusOneArrows, plusOneArrows], plainArrows);
    assert(Result.isFailure(refused));
    expect(battleInitializationIssueMessage(refused.failure)).toBe(
      "Duplicate ammunition stock for ammunition kind: arrow +1",
    );
  });

  test("refuses magic ammunition on a Stat Block creature, saved battles included", () => {
    const refused = startWith(plainArrows, [...plainArrows, plusOneArrows]);
    assert(Result.isFailure(refused));
    expect(battleInitializationIssueMessage(refused.failure)).toBe(
      "A Stat Block creature can't carry magic ammunition: arrow +1",
    );

    const snapshot = snapshotBattle(
      Result.getOrThrow(startWith([plusOneArrows], plainArrows)).state,
    );
    const withStocks = (ammunitionStocks: Stocks) =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)({
        ...snapshot,
        combatants: snapshot.combatants.map((combatant) => ({
          ...combatant,
          ammunitionStocks,
        })),
      });
    expect(() => withStocks(plainArrows)).not.toThrow();
    expect(() => withStocks([plusOneArrows])).toThrow();
  });
});
