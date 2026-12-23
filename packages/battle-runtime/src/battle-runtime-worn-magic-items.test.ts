// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-score
// RAW: .references/srd-5.2.1/magic-items.md, "Cloak of Protection" ("You gain a
// +1 bonus to Armor Class and saving throws while you wear this cloak") and
// "Bracers of Defense" ("you gain a +2 bonus to Armor Class if you are wearing
// no armor and using no Shield"), "Ring of Resistance" ("You have Resistance to
// one damage type while wearing this ring"), "Periapt of Proof against Poison"
// ("While you wear it, you have Immunity to the Poisoned condition and Poison
// damage") and "Brooch of Shielding" ("you have Resistance to Force damage, and
// you have Immunity to damage from the Magic Missile spell"), "Gauntlets of Ogre
// Power" ("Your Strength is 19 while you wear these gauntlets. They have no
// effect on you if your Strength is 19 or higher without them") and "Stone of
// Good Luck (Luckstone)" ("While this polished agate is on your person, you gain
// a +1 bonus to ability checks and saving throws"); rules-glossary.md, "Passive
// Perception" ("equals 10 plus the creature's Wisdom (Perception) check bonus").
import { unitId } from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  abilityScore,
  movementFeet,
} from "@dnd/shared/types";
import {
  armorClass,
  armorClassDelta,
  defaultArmorClassState,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  wornItemArmorClassBonuses,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { combatantPerceptionCommunicationProjection } from "./creature-perception-communication.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  armorClassContributions,
  collectedArmorClass,
} from "./battle-reducer/armor-class-collector.ts";
import {
  concentrationSavingThrowHole,
  deathSavingThrowHole,
} from "./battle-reducer/damage-apply.ts";
import { battleStateWithGroundObjects } from "./battle-reducer/battle-object-lifecycle.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { damageAmountAfterTargetAdjustments } from "./battle-reducer/damage-helpers.ts";
import { combatantD20AbilityScore } from "./battle-reducer/druid-wild-shape.ts";
import { characterAbilityScores } from "./character-creature-execution-facts.ts";
import { escapeGrappleCheck } from "./battle-reducer/hole-helpers.ts";
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import type { BattleObjectId } from "./identity.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  BattleHoleSchema,
  abilityModifier,
  attackRollFill,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleTablePositionId,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  difficultyClass,
  findAct,
  heavyArmorClassState,
  hidePrerequisites,
  magicSubject,
  requireElapsedHours,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  spellTargetAllocationFill,
  startBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testBattleCreatureStateWithConditions,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const wearerId = combatantId("cloaked-wearer");

const cloak: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("cloak:one"),
  unitId: unitId("magic_item_cloak_of_protection"),
  benefits: [
    { kind: "armorClassBonus", bonus: 1 },
    { kind: "savingThrowBonus", bonus: 1 },
  ],
};
const ring: WornItem = {
  ...cloak,
  instanceId: OwnedItemInstanceIdSchema.make("ring:one"),
  unitId: unitId("magic_item_ring_of_protection"),
};
const bracers: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("bracers:one"),
  unitId: unitId("magic_item_bracers_of_defense"),
  benefits: [
    { kind: "armorClassBonus", bonus: 2, requires: "noArmorOrShield" },
  ],
};

const fireRing: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("resistance-ring:one"),
  unitId: unitId("magic_item_ring_of_resistance"),
  benefits: [{ kind: "damageResistance", damageType: "fire" }],
};
const periapt: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("periapt:one"),
  unitId: unitId("magic_item_periapt_of_proof_against_poison"),
  benefits: [
    { kind: "conditionImmunity", condition: "poisoned" },
    { kind: "damageImmunity", damageType: "poison" },
  ],
};
const brooch: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("brooch:one"),
  unitId: unitId("magic_item_brooch_of_shielding"),
  benefits: [
    { kind: "damageResistance", damageType: "force" },
    { kind: "repeatedDamageAllocationImmunity" },
  ],
};
const gauntlets: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("gauntlets:one"),
  unitId: unitId("magic_item_gauntlets_of_ogre_power"),
  benefits: [
    { kind: "abilityScoreFloor", ability: "str", score: abilityScore(19) },
  ],
};

const luckstone: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("luckstone:one"),
  unitId: unitId("magic_item_stone_of_good_luck_luckstone"),
  benefits: [
    { kind: "abilityCheckBonus", bonus: 1 },
    { kind: "savingThrowBonus", bonus: 1 },
  ],
};

const wornTerm = (item: WornItem) => ({
  source: "wornItem",
  sourceUnitId: item.unitId,
  delta: { kind: "fixedNumber", sign: "+", amount: 1 },
});

type WornItems = readonly [WornItem, ...WornItem[]];
type Loadout = NonNullable<
  Parameters<typeof characterSeed>[0]["selectedLoadout"]
>;

function wearerSeed(
  wornItems: WornItems,
  armorClass: ArmorClassState = defaultArmorClassState(),
  loadout: Loadout = {},
) {
  return characterSeed({
    combatantId: wearerId,
    displayName: "Wearer",
    initiative: 10,
    attack: null,
    armorClass: {
      ...armorClass,
      bonuses: [
        ...armorClass.bonuses,
        ...wornItems.flatMap(wornItemArmorClassBonuses),
      ],
    },
    selectedLoadout: { ...loadout, wornItems },
  });
}

/** The wearer against a Wizard whose spells save, allocate damage and poison. */
function wearerSession(...wearer: Parameters<typeof wearerSeed>) {
  return startBattleSessionRight({
    battleId: battleId("worn-magic-items"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("acid_splash")],
          preparedSpells: [
            spellRecord("magic_missile"),
            spellRecord("ray_of_sickness"),
          ],
        }),
      }),
      wearerSeed(...wearer),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  });
}

const wearerIn = (state: BattleState) => requireCombatant(state, wearerId);
/** The state after this object of the wearer's falls to the ground. */
function withFallen(state: BattleState, objectId: BattleObjectId): BattleState {
  const placed = battleStateWithGroundObjects(state, [
    {
      actorId: wearerId,
      objectId,
      positionId: battleTablePositionId("worn-item-ground"),
      source: { kind: "attackWeaponChange" },
    },
  ]);
  if (placed.tag !== "applied") throw new Error("Expected a fallen object.");
  return placed.state;
}
/** The state after this worn item of the wearer's falls to the ground. */
function withFallenItem(state: BattleState, item: WornItem): BattleState {
  const { origin } = wearerIn(state);
  if (origin.kind !== "character") throw new Error("Expected a character.");
  return withFallen(
    state,
    heldItemBattleObjectId(origin.execution.scopeRef, item.instanceId),
  );
}
const armorClassOf = (state: BattleState) =>
  Number(collectedArmorClass(state, wearerIn(state)));
const wearerArmorClass = (...wearer: Parameters<typeof wearerSeed>) =>
  armorClassOf(wearerSession(...wearer).state);

describe("a worn magic item's Armor Class bonus", () => {
  const chainMail: Loadout = {
    armor: {
      itemId: battleObjectId("armor:armor_chain_mail"),
      unitId: unitId("armor_chain_mail"),
    },
  };
  const armored: ArmorClassState = {
    ...heavyArmorClassState(),
    rightHandUse: "free",
  };

  test("a cloak and a ring each add theirs, armored or not", () => {
    expect(wearerArmorClass([cloak])).toBe(11);
    expect(wearerArmorClass([cloak, ring])).toBe(12);
    expect(wearerArmorClass([cloak, ring], armored, chainMail)).toBe(18);
  });

  test("the collector names the worn item as the source", () => {
    const { state } = wearerSession([cloak]);
    expect(
      armorClassContributions(state, wearerIn(state), null),
    ).toContainEqual(
      expect.objectContaining({
        role: "modifier",
        source: "wornItem",
        delta: 1,
      }),
    );
  });

  test("an unattuned item adds nothing", () => {
    expect(wearerArmorClass([{ ...cloak, unattuned: true }])).toBe(10);
  });

  test("Bracers of Defense add nothing beside armor, and add to Mage Armor", () => {
    expect(wearerArmorClass([bracers], armored, chainMail)).toBe(16);
    const { state } = wearerSession([bracers], {
      ...defaultArmorClassState(),
      abilityModifiers: {
        ...defaultArmorClassState().abilityModifiers,
        dex: abilityModifier(2),
      },
    });
    expect(armorClassOf(state)).toBe(14);
    expect(
      armorClassOf(
        battleStateWithAllocatedEffectForTest({
          state,
          ownerId: wearerId,
          effect: {
            kind: "spellBaseArmorClass",
            sourceProcedureRef:
              battleProcedureExecutionRefForTest("mage-armor"),
            sourceCombatantId: wizardId,
            base: armorClass(13),
            ability: "dex",
            earlyEnds: [{ kind: "targetDonsArmor" }],
            expiresAt: {
              kind: "duration",
              durationTicks: requireElapsedHours(8),
            },
          },
        }),
      ),
    ).toBe(17);
  });

  test("Bracers of Defense start to count when a Shield leaves the hand", () => {
    const shieldId = battleObjectId("shield:equipment_shield");
    const { state } = wearerSession(
      [bracers],
      {
        ...defaultArmorClassState(),
        armorTraining: new Set(["shield"]),
        leftHandUse: "shield",
        bonuses: [
          {
            kind: "shield",
            bonus: armorClassDelta(2),
            handUse: "shield",
            trainingRequired: "shield",
            sourceUnitId: "equipment_shield",
          },
        ],
      },
      { shield: { itemId: shieldId, unitId: unitId("equipment_shield") } },
    );
    expect(
      armorClassContributions(state, wearerIn(state), null).map(
        ({ source }) => source,
      ),
    ).toEqual(expect.not.arrayContaining(["wornItem"]));
    const shieldless = withFallen(state, shieldId);
    expect(
      armorClassContributions(shieldless, wearerIn(shieldless), null).map(
        ({ source }) => source,
      ),
    ).toEqual(expect.arrayContaining(["wornItem"]));
    // The bonus moves from the Shield to the bracers, 2 either way.
    expect([armorClassOf(state), armorClassOf(shieldless)]).toEqual([12, 12]);
  });
});

describe("a worn magic item's saving throw bonus", () => {
  test("reaches every ability's saving throw, once for each item", () => {
    const { state } = wearerSession([cloak, ring, bracers]);
    for (const ability of ["str", "dex", "con", "int", "wis", "cha"] as const)
      expect(
        savingThrowContributions(state, wearerIn(state), {
          ability,
          against: AGAINST_NONMAGICAL_EFFECT,
        }),
      ).toEqual(
        [cloak, ring].map((item) => ({
          role: "bonus",
          source: "wornItem",
          bonus: {
            kind: "rollModifier",
            targetId: wearerId,
            ...wornTerm(item),
          },
        })),
      );
  });

  test("shows on a spell's save, a Concentration save and a Death Saving Throw", () => {
    const session = wearerSession([cloak]);
    const targetBonuses = [
      { kind: "rollModifier", targetId: wearerId, ...wornTerm(cloak) },
    ];
    expect(
      requireHole(
        resolveBattleSubject({
          session,
          subject: magicSubject("acid_splash"),
          fills: [],
        }),
        "savingThrowOutcome",
      ).targetBonuses,
    ).toEqual(targetBonuses);
    const wearer = wearerIn(session.state);
    expect(
      concentrationSavingThrowHole(
        session.state,
        {
          ...wearer,
          concentration: {
            sourceProcedureRef:
              battleProcedureExecutionRefForTest("worn-concentration"),
            effectKind: "spellEffect",
          },
        },
        4,
      )?.targetBonuses,
    ).toEqual(targetBonuses);
    expect(
      deathSavingThrowHole(session.state, wearer).d20RollModifiers,
    ).toEqual([wornTerm(cloak)]);
  });

  test("an unattuned item gives none", () => {
    const { state } = wearerSession([{ ...cloak, unattuned: true }]);
    expect(deathSavingThrowHole(state, wearerIn(state))).not.toHaveProperty(
      "d20RollModifiers",
    );
  });

  test("an item on the ground gives neither bonus, and the other still does", () => {
    const { state } = wearerSession([cloak, ring]);
    const cloakless = withFallenItem(state, cloak);
    expect(armorClassOf(cloakless)).toBe(11);
    expect(
      deathSavingThrowHole(cloakless, wearerIn(cloakless)).d20RollModifiers,
    ).toEqual([wornTerm(ring)]);
  });
});

describe("a worn magic item's ability check bonus", () => {
  test("shows on the Hide action's check, and the hole keeps it when saved", () => {
    const { state } = startBattleSessionRight({
      battleId: battleId("worn-magic-items-hide"),
      combatants: [
        wearerSeed([cloak, luckstone]),
        statBlockCreatureInit({ initiative: 5 }),
      ],
      hidePrerequisites: hidePrerequisites([
        [wearerId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
      ]),
    });
    const hole = requireHole(
      resolveBattleSubject({
        state,
        subject: { tag: "action", actorId: wearerId, action: "hide" },
        fills: [],
      }),
      "abilityCheck",
    );
    // The cloak adds to saves only.
    expect(hole.d20RollModifiers).toEqual([wornTerm(luckstone)]);
    expect(Schema.decodeUnknownSync(BattleHoleSchema)(hole)).toEqual(hole);
  });

  /** What the wearer's items add to a check to escape a grapple. */
  const escapeTerms = (state: BattleState) => {
    const { hole } = escapeGrappleCheck(
      state,
      {
        grapplerId: wizardId,
        targetId: wearerId,
        escapeDc: difficultyClass(13),
        reachFeet: movementFeet(5),
        hand: "left",
      },
      wearerId,
      "athletics",
    );
    if (hole.mode !== "escapeCheck") throw new Error("Expected a check.");
    return hole.d20RollModifiers;
  };

  test("shows on a check to escape a grapple while the item is on its owner", () => {
    const { state } = wearerSession([luckstone]);
    expect(escapeTerms(state)).toEqual([wornTerm(luckstone)]);
    expect(escapeTerms(withFallenItem(state, luckstone))).toBeUndefined();
    expect(
      escapeTerms(wearerSession([{ ...luckstone, unattuned: true }]).state),
    ).toBeUndefined();
  });

  test("raises Passive Perception, and a bonus to saves alone doesn't", () => {
    const passivePerception = (...wornItems: WornItems) => {
      const { state, context } = wearerSession(wornItems);
      return combatantPerceptionCommunicationProjection(
        state,
        wearerIn(state),
        context,
      ).passivePerception;
    };
    const own = passivePerception({ ...luckstone, unattuned: true });
    expect(passivePerception(luckstone)).toBe(own + 1);
    expect(passivePerception(cloak)).toBe(own);
  });
});

const wearerDamage = (
  state: BattleState,
  damageType: Parameters<typeof damageAmountAfterTargetAdjustments>[3],
) => damageAmountAfterTargetAdjustments(state, wearerIn(state), 9, damageType);

describe("a worn magic item's defense against damage", () => {
  test("Resistance halves its own damage type, once however many items give it", () => {
    const { state } = wearerSession([fireRing]);
    expect(wearerDamage(state, "fire")).toBe(4);
    expect(wearerDamage(state, "cold")).toBe(9);
    const second = {
      ...fireRing,
      instanceId: OwnedItemInstanceIdSchema.make("resistance-ring:two"),
    };
    expect(wearerDamage(wearerSession([fireRing, second]).state, "fire")).toBe(
      4,
    );
  });

  test("Immunity stops all of its own damage type", () => {
    const { state } = wearerSession([periapt]);
    expect(wearerDamage(state, "poison")).toBe(0);
    expect(wearerDamage(state, "acid")).toBe(9);
  });

  test("an unattuned item and an item on the ground defend against nothing", () => {
    const unattuned = wearerSession([
      { ...periapt, unattuned: true },
      { ...brooch, unattuned: true },
    ]).state;
    const fallen = withFallenItem(wearerSession([fireRing]).state, fireRing);
    expect(wearerDamage(unattuned, "poison")).toBe(9);
    expect(wearerDamage(unattuned, "force")).toBe(9);
    expect(wearerDamage(fallen, "fire")).toBe(9);
  });
});

describe("the Brooch of Shielding against Magic Missile", () => {
  function hitPointsLostToMagicMissile(...wornItems: WornItems) {
    const session = wearerSession(wornItems);
    const { subject } = findAct(session, magicSubject("magic_missile"));
    const resolve = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });
    const allocation = spellTargetAllocationFill(
      requireHole(resolve(), "spellTargetAllocation"),
      [{ targetId: wearerId, count: 3 }],
    );
    const damage = damageRollFillWithGroups(
      requireHole(resolve(allocation), "rolledDice"),
      [[1, 1, 1]],
    );
    const { state } = requireResolved(resolve(allocation, damage));
    return Number(wearerIn(session.state).hp) - Number(wearerIn(state).hp);
  }

  test("its wearer takes no damage from the spell", () => {
    expect(hitPointsLostToMagicMissile(brooch)).toBe(0);
  });

  test("other Force damage is only halved", () => {
    expect(wearerDamage(wearerSession([brooch]).state, "force")).toBe(4);
  });

  test("Resistance to Force alone, or an unattuned brooch, doesn't stop it", () => {
    const forceRing: WornItem = {
      ...fireRing,
      benefits: [{ kind: "damageResistance", damageType: "force" }],
    };
    const resisted = hitPointsLostToMagicMissile(forceRing);
    const full = hitPointsLostToMagicMissile({ ...brooch, unattuned: true });
    expect(full).toBe(6);
    expect(resisted).toBe(3);
  });
});

describe("a worn magic item's Immunity to a condition", () => {
  function afterRayOfSickness(...wornItems: WornItems): BattleState {
    const session = wearerSession(wornItems);
    const { subject } = findAct(session, magicSubject("ray_of_sickness"));
    const resolve = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });
    const target = targetFill(requireHole(resolve(), "targetChoice"), wearerId);
    const attack = attackRollFill(requireHole(resolve(target), "attackRoll"), {
      total: 18,
      naturalD20: 12,
    });
    const damage = damageRollFillWithGroups(
      requireHole(resolve(target, attack), "rolledDice"),
      [[1, 1]],
    );
    return requireResolved(resolve(target, attack, damage)).state;
  }
  const poisoned = (state: BattleState) =>
    combatantConditions(state, wearerIn(state)).poisoned;

  test("keeps a spell from giving its wearer the condition", () => {
    const immune = afterRayOfSickness(periapt);
    expect(poisoned(immune)).toBe(false);
    // The ray gave no condition, so none is left to return.
    expect(poisoned(withFallenItem(immune, periapt))).toBe(false);
    expect(poisoned(afterRayOfSickness({ ...periapt, unattuned: true }))).toBe(
      true,
    );
  });

  test("covers its own condition only", () => {
    const { state } = wearerSession([periapt]);
    const prevented = (condition: "poisoned" | "charmed") =>
      conditionApplicationPreventedByConditionImmunity(
        state,
        wearerIn(state),
        condition,
      );
    expect(prevented("poisoned")).toBe(true);
    expect(prevented("charmed")).toBe(false);
  });

  test("a condition its wearer already had doesn't affect them until the item is off", () => {
    const { state } = wearerSession([periapt]);
    const wearer = wearerIn(state);
    const alreadyPoisoned: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(
        wearerId,
        testBattleCreatureStateWithConditions(
          wearer,
          applyCondition(wearer.standaloneConditions, "poisoned"),
        ),
      ),
    };
    expect(poisoned(alreadyPoisoned)).toBe(false);
    expect(poisoned(withFallenItem(alreadyPoisoned, periapt))).toBe(true);
  });
});

describe("a worn magic item that sets an ability score", () => {
  /** The wearer's own Strength, and what the items make of it in Battle. */
  function strengthWearing(...wornItems: WornItems) {
    const { state } = wearerSession(wornItems);
    const wearer = wearerIn(state);
    if (wearer.origin.kind !== "character")
      throw new Error("Expected a character.");
    return {
      own: wearer.origin.d20Statistics.abilityScores.str,
      d20: combatantD20AbilityScore(state, wearer, "str"),
      dexterity: combatantD20AbilityScore(state, wearer, "dex"),
      facts: characterAbilityScores(wearer.origin).str,
    };
  }

  test("sets its own score for D20 Tests and for everything else that reads one", () => {
    const plain = strengthWearing(cloak);
    expect(plain.d20).toBe(plain.own);
    expect(plain.facts).toBe(plain.own);
    expect(plain.own).toBeLessThan(19);
    expect(strengthWearing(gauntlets)).toEqual({
      ...plain,
      d20: 19,
      facts: 19,
    });
  });

  test("does nothing while its wearer isn't attuned to it", () => {
    expect(strengthWearing({ ...gauntlets, unattuned: true })).toEqual(
      strengthWearing(cloak),
    );
  });
});

test("two worn copies can't be one Battle object", () => {
  const result = startBattle({
    battleId: battleId("worn-magic-items"),
    combatants: [
      wearerSeed([cloak, cloak]),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  });
  if (Result.isSuccess(result))
    throw new Error("Expected an identity conflict.");
  expect(battleInitializationIssueMessage(result.failure)).toBe(
    "Each held or worn item instance must have a distinct Battle object identity.",
  );
});
