// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-saving-throw-bonus
// RAW: .references/srd-5.2.1/magic-items.md, "Cloak of Protection" ("You gain a
// +1 bonus to Armor Class and saving throws while you wear this cloak") and
// "Bracers of Defense" ("you gain a +2 bonus to Armor Class if you are wearing
// no armor and using no Shield").
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import {
  armorClass,
  armorClassDelta,
  defaultArmorClassState,
  type ArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  wornItemArmorClassBonuses,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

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
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import type { BattleObjectId } from "./identity.ts";
import { savingThrowContributions } from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  abilityModifier,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleTablePositionId,
  characterSeed,
  combatantId,
  heavyArmorClassState,
  magicSubject,
  requireElapsedHours,
  requireHole,
  resolveBattleSubject,
  spellRecord,
  startBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  wizardSpellcasting,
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

/** The wearer against a Wizard with a spell that asks for a Dexterity save. */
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
        savingThrowContributions(state, wearerIn(state), { ability }),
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
    const { origin } = wearerIn(state);
    if (origin.kind !== "character") throw new Error("Expected a character.");
    const cloakless = withFallen(
      state,
      heldItemBattleObjectId(origin.execution.scopeRef, cloak.instanceId),
    );
    expect(armorClassOf(cloakless)).toBe(11);
    expect(
      deathSavingThrowHole(cloakless, wearerIn(cloakless)).d20RollModifiers,
    ).toEqual([wornTerm(ring)]);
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
