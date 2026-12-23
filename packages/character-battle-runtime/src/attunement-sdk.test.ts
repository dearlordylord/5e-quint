// KERNEL-COVERAGE: parity-witness SHEET.ITEM.ATTUNEMENT
import assert from "node:assert/strict";
import {
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import {
  decodeStoredCharacterBuild,
  retainCharacterBuild,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime";
import { endCharacterSheetAttunement } from "@dnd/character-sheet-runtime";
import { currentArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  DieRollResult,
  Hp,
  OwnedItemInstanceIdSchema,
  PositiveInteger,
} from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import defenderInput from "../../surface/content/magic_item_defender.json";
import shieldTemplateInput from "../../surface/content/magic_item_shield_1_2_or_3.json";
import {
  attunedWeapon,
  plusOneWeaponTemplate,
  unitCatalogWith,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import { ownedChargedItemFixture } from "../../character-creation-runtime/src/owned-charged-item.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { withKilledCreature } from "../../battle-runtime/src/revivify.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { requireHole } from "../../battle-runtime/src/unit-profile-admission-creature-fixture.test-support.ts";
import { battleProcedureExecutionRefForSpellHoleForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  attackSubject,
  battleSessionFromSheets,
  characterSheet,
  equipmentItemIdForTest,
  levelFiveMartialBuild,
  levelFiveClericBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  requireSuccess,
  srdStatBlock,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const fighterId = combatantId("attuned-fighter");
const goblinId = combatantId("attuned-goblin");
const requiresAttunement = { requiresAttunement: true } as const;
const bladeVariant = "synthetic_attuned_blade";
const shieldVariant = "synthetic_attuned_shield";
const [plusOneShield] = shieldTemplateInput.variants;
const catalog = unitCatalogWith(unitLibrary, [
  decodeUnitRecordSync(defenderInput),
  plusOneWeaponTemplate(bladeVariant, requiresAttunement),
  decodeUnitRecordSync({
    ...shieldTemplateInput,
    id: shieldVariant,
    variants: [
      {
        ...plusOneShield,
        id: shieldVariant,
        magic: { ...plusOneShield?.magic, attunement: requiresAttunement },
      },
    ],
  }),
]);

type Equipment = FixtureBuild["equipment"];

function battleWith(
  owned: readonly (readonly [CharacterEquipmentItemId, number])[],
  loadout: Equipment["loadout"],
  attunements?: Equipment["attunements"],
): BattleRuntimeSession {
  const fighter = levelFiveMartialBuild({
    classUnitId: unitId("class_fighter"),
    weaponUnitId: unitId("weapon_longsword"),
    abilityScores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 },
  });
  return battleSessionFromSheets({
    battleIdText: "battle:attunement",
    characters: [
      characterSheet({
        characterIdText: "character:attuned-fighter",
        combatantId: fighterId,
        build: {
          ...fighter,
          equipment: {
            ...fighter.equipment,
            owned: owned.map(([itemId, quantity]) => ({
              kind: "catalogItem" as const,
              itemId,
              quantity: PositiveInteger(quantity),
            })),
            loadout,
            ...(attunements === undefined ? {} : { attunements }),
          },
        },
        initiative: 20,
        unitLibrary: catalog,
      }),
    ],
    monsters: [
      monsterBattleInput(
        goblinId,
        10,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });
}

function weaponMagicKinds(session: BattleRuntimeSession) {
  const { origin } = requireCharacterCombatant(session.state, fighterId);
  assert(origin.kind === "character");
  return {
    main: origin.attack?.weapon.magic?.kind,
    offHand: origin.offHandAttack?.weapon.magic?.kind,
  };
}

describe("a weapon that requires Attunement", () => {
  const defender = equipmentItemIdForTest(
    "main",
    "weapon_longsword",
    "magic_item_defender",
  );
  const wielding = (itemId: typeof defender): Equipment["loadout"] => ({
    weapon: { itemId, grip: "one_handed" },
  });

  test("unattuned, Defender fights as a Longsword that is still a magic item", () => {
    const session = battleWith([[defender, 1]], wielding(defender));
    const { origin } = requireCharacterCombatant(session.state, fighterId);
    assert(origin.kind === "character");
    expect(origin.attack?.weapon.magic).toEqual({
      kind: "unattunedTemplate",
      templateUnitId: "magic_item_defender",
      variantId: "magic_item_defender",
    });
    // Throws unless exactly one attack has this name.
    attackSubject(session, fighterId, "Longsword");
  });

  test("attuned, Defender is refused, because Battle can't run its bonus yet", () => {
    expect(() =>
      battleWith([[defender, 1]], wielding(defender), [
        attunedWeapon(defender),
      ]),
    ).toThrow(
      "Battle runs only a +1, +2 or +3 bonus to a weapon's attack and damage rolls, not the mechanics of magic_item_defender variant magic_item_defender.",
    );
  });

  test("attuned, a +1 weapon gives its bonus; unattuned, it doesn't", () => {
    const blade = equipmentItemIdForTest(
      "main",
      "weapon_longsword",
      bladeVariant,
    );
    const attuned = battleWith([[blade, 1]], wielding(blade), [
      attunedWeapon(blade),
    ]);
    expect(weaponMagicKinds(attuned).main).toBe("bonusTemplate");
    // Throws unless exactly one attack has this name.
    attackSubject(attuned, fighterId, "Longsword +1");
    expect(
      weaponMagicKinds(battleWith([[blade, 1]], wielding(blade))).main,
    ).toBe("unattunedTemplate");
  });

  test("of two copies, one in each hand, the main hand's is the attuned one", () => {
    const main = equipmentItemIdForTest(
      "main",
      "weapon_shortsword",
      bladeVariant,
    );
    const off = equipmentItemIdForTest(
      "off",
      "weapon_shortsword",
      bladeVariant,
    );
    expect(
      weaponMagicKinds(
        battleWith(
          [
            [main, 1],
            [off, 1],
          ],
          {
            weapon: { itemId: main, grip: "one_handed" },
            offHandWeapon: { itemId: off },
          },
          [attunedWeapon(main)],
        ),
      ),
    ).toEqual({ main: "bonusTemplate", offHand: "unattunedTemplate" });
  });
});

test("of two spares owned for different hands, only the first is attuned", () => {
  const main = equipmentItemIdForTest("main", "weapon_dagger", bladeVariant);
  const off = equipmentItemIdForTest("off", "weapon_dagger", bladeVariant);
  const session = battleWith(
    [
      [main, 1],
      [off, 1],
    ],
    {},
    [attunedWeapon(main)],
  );
  const { origin } = requireCharacterCombatant(session.state, fighterId);
  assert(origin.kind === "character");
  expect(
    origin.otherOwnedWeaponAttacks.map(({ weapon }) => weapon.magic?.kind),
  ).toEqual(["bonusTemplate", "unattunedTemplate"]);
});

test("death ends only the attuned weapon bonus and preserves a non-attunement magic spare", () => {
  const blade = equipmentItemIdForTest(
    "main",
    "weapon_longsword",
    bladeVariant,
  );
  const spare = equipmentItemIdForTest(
    "off",
    "weapon_dagger",
    "magic_item_weapon_plus_1",
  );
  const session = battleWith(
    [
      [blade, 1],
      [spare, 1],
    ],
    { weapon: { itemId: blade, grip: "one_handed" } },
    [attunedWeapon(blade)],
  );
  const before = requireCharacterCombatant(session.state, fighterId);
  const dead = requireCharacterCombatant(
    withKilledCreature(session, fighterId).state,
    fighterId,
  );
  expect(dead.origin.attack?.weapon.magic).toEqual({
    kind: "unattunedTemplate",
    templateUnitId: bladeVariant,
    variantId: bladeVariant,
  });
  expect(dead.origin.attack?.procedureRef).toBe(
    before.origin.attack?.procedureRef,
  );
  expect(dead.origin.otherOwnedWeaponAttacks).toEqual(
    before.origin.otherOwnedWeaponAttacks,
  );
  expect(dead.origin.otherOwnedWeaponAttacks[0]?.weapon.magic?.kind).toBe(
    "bonusTemplate",
  );
  expect(dead.origin.resources).toEqual(before.origin.resources);
});

test("a Shield that requires Attunement gives its normal +2 until its holder is attuned", () => {
  const shield = equipmentItemIdForTest(
    "shield",
    "equipment_shield",
    shieldVariant,
  );
  const armorClassWith = (attunements?: Equipment["attunements"]) => {
    const { state } = battleWith([[shield, 1]], { shield }, attunements);
    const fighter = requireCharacterCombatant(state, fighterId);
    return Number(currentArmorClass(fighter.armorClass));
  };
  // Dexterity 12, unarmored: 11, and the Shield's normal +2.
  expect(armorClassWith()).toBe(13);
  expect(armorClassWith([{ kind: "catalogItem", itemId: shield }])).toBe(14);
});

describe("a held item that requires Attunement", () => {
  const { unitCatalog, first, second } = ownedChargedItemFixture(unitLibrary, {
    attunement: requiresAttunement,
    destruction: { kind: "last_charge_roll", die: 20, destroyOn: 1 },
  });
  const heldId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema)(
    second.instanceId,
  );
  const heldCoil = { kind: "itemInstance", instanceId: heldId } as const;

  function holding(
    attunements?: Equipment["attunements"],
    includeHealer = false,
  ) {
    const build = buildFor("fighter", 1);
    const stored = requireSuccess(retainCharacterBuild({ build, unitLibrary }));
    const { equipment } = requireSuccess(
      decodeStoredCharacterBuild({
        ...stored,
        equipment: {
          ...stored.equipment,
          owned: [
            ...stored.equipment.owned,
            first,
            { ...second, remaining: 1 },
          ],
        },
      }),
    );
    const { sheet } = characterSheet({
      characterIdText: "character:attuned-holder",
      combatantId: fighterId,
      build: {
        ...build,
        equipment: {
          ...build.equipment,
          ...equipment,
          loadout: { heldItem: { instanceId: heldId, hand: "left" } },
          ...(attunements === undefined ? {} : { attunements }),
        },
      },
      initiative: 20,
      currentHp: 5,
      unitLibrary: unitCatalog,
    });
    const session = battleSessionFromSheets({
      battleIdText: "battle:attuned-holder",
      characters: [
        {
          sheet,
          combatantId: fighterId,
          initiative: 20,
          unitLibrary: unitCatalog,
        },
        ...(includeHealer
          ? [
              characterSheet({
                characterIdText: "character:healer",
                combatantId: combatantId("healer"),
                build: levelFiveClericBuild({
                  preparedSpells: [unitId("revivify")],
                }),
                initiative: 30,
                unitLibrary: unitCatalog,
              }),
            ]
          : []),
      ],
      monsters: [],
    });
    return { sheet, session };
  }

  const heldActivations = (session: BattleRuntimeSession) =>
    discoverBattleActs(session).flatMap(({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "activateHeldItemCharge"
        ? [subject]
        : [],
    );

  function settledEquipment(
    sheet: ReturnType<typeof holding>["sheet"],
    battleSession: BattleRuntimeSession,
  ) {
    return requireSuccess(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession,
        combatantId: fighterId,
        unitLibrary: unitCatalog,
        statBlockCatalog: srdStatBlockCatalog,
      }),
    ).build.equipment;
  }

  test("death ends held-item benefits through Revivify and retained JSON settlement", () => {
    const { sheet, session } = holding([heldCoil], true);
    const killed = withKilledCreature(session, fighterId);
    expect(heldActivations(killed)).toEqual([]);
    expect(
      requireCharacterCombatant(killed.state, fighterId).origin
        .heldItemChargePool,
    ).toMatchObject({
      unattuned: true,
      disposition: { kind: "live", remaining: 1 },
    });
    expect(settledEquipment(sheet, killed)).not.toHaveProperty("attunements");
    const act = spellAct({
      session: killed,
      spellId: "revivify",
      slotLevel: 3,
    });
    const hole = requireHole(act.initialHoles, "targetChoice");
    const result = settleBattleRuntimeTransaction({
      session: killed,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [
          {
            ...spellTargetFill(
              hole,
              "revivify",
              combatantId("healer"),
              fighterId,
            ),
            spatialFacts: [
              ...spellTargetFill(
                hole,
                "revivify",
                combatantId("healer"),
                fighterId,
              ).spatialFacts!,
              {
                kind: "spellTargetSpiritDecision",
                casterId: combatantId("healer"),
                targetId: fighterId,
                sourceProcedureRef:
                  battleProcedureExecutionRefForSpellHoleForTest(hole),
                decision: "returns",
              },
            ],
          },
        ],
      },
    });
    assert(result.tag === "settled");
    expect(requireCharacterCombatant(result.session.state, fighterId).hp).toBe(
      1,
    );
    const saved = requireSuccess(
      retainBattleRuntimeContinuation(result.session, null),
    );
    const decoded: typeof saved = JSON.parse(
      JSON.stringify(saved, (_key, value: unknown) =>
        value instanceof Map
          ? { testMapEntries: [...value] }
          : value instanceof Set
            ? { testSetValues: [...value] }
            : value,
      ),
      (_key, value: unknown) =>
        typeof value === "object" &&
        value !== null &&
        "testMapEntries" in value &&
        Array.isArray(value.testMapEntries)
          ? new Map(value.testMapEntries)
          : typeof value === "object" &&
              value !== null &&
              "testSetValues" in value &&
              Array.isArray(value.testSetValues)
            ? new Set(value.testSetValues)
            : value,
    );
    const restored = requireSuccess(
      restoreBattleRuntimeContinuation(decoded),
    ).session;
    expect(heldActivations(restored)).toEqual([]);
    expect(
      requireCharacterCombatant(restored.state, fighterId).origin.attunement,
    ).toEqual({ kind: "ended" });
    const equipment = settledEquipment(sheet, restored);
    expect(equipment.owned).toEqual(sheet.build.equipment.owned);
    expect(equipment).not.toHaveProperty("attunements");
  });

  test("offers its charges to an attuned holder only", () => {
    expect(heldActivations(holding([heldCoil]).session)).toHaveLength(1);

    const unattuned = holding();
    expect(heldActivations(unattuned.session)).toEqual([]);
    expect(settledEquipment(unattuned.sheet, unattuned.session)).toEqual(
      unattuned.sheet.build.equipment,
    );
    // The holder is attuned to the other copy, not to this one.
    expect(
      heldActivations(
        holding([
          {
            kind: "itemInstance",
            instanceId: Schema.decodeUnknownSync(OwnedItemInstanceIdSchema)(
              first.instanceId,
            ),
          },
        ]).session,
      ),
    ).toEqual([]);
  });

  test("settles after the sheet's Attunement ended during the battle", () => {
    const { sheet, session } = holding([heldCoil]);
    const ended = requireSuccess(
      endCharacterSheetAttunement({
        sheet,
        unitLibrary: catalog,
        item: heldCoil,
      }),
    );
    expect(settledEquipment(ended, session)).toEqual(ended.build.equipment);
  });

  test("keeps the holder's Attunement after the battle", () => {
    const { sheet, session } = holding([heldCoil]);
    expect(settledEquipment(sheet, session).attunements).toEqual([heldCoil]);
  });

  test("ends the holder's Attunement when its last charge destroys it", () => {
    const { sheet, session } = holding([heldCoil]);
    const [subject] = heldActivations(session);
    assert(subject !== undefined);
    let outcome = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    // The healing die, then the destruction roll's 1.
    for (const rolled of [2, 1]) {
      assert(
        outcome.tag === "needsHoles" &&
          outcome.resolution.envelope.frontier.kind === "holes",
      );
      const [hole] = outcome.resolution.envelope.frontier.holes;
      assert(hole.kind === "rolledDice");
      outcome = settleBattleRuntimeTransaction({
        session: outcome.resolution.session,
        transaction: outcome.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            {
              kind: "rolledDice",
              holeId: hole.holeId,
              value: [{ results: [DieRollResult(rolled)] }],
            },
          ],
        },
      });
    }
    assert(outcome.tag === "settled");
    const equipment = settledEquipment(sheet, outcome.session);
    expect(equipment.loadout).not.toHaveProperty("heldItem");
    expect(equipment).not.toHaveProperty("attunements");
  });

  test("ends the holder's Attunement when the battle kills them", () => {
    const { sheet, session } = holding([heldCoil]);
    const holder = requireCharacterCombatant(session.state, fighterId);
    const killed = battleRuntimeSessionWithState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(fighterId, {
        ...holder,
        hp: Hp(0),
        positiveHpUnconscious: null,
        zeroHpLifecycle: {
          policy: "usesDeathSavingThrows",
          deathSaves: { tag: "dead" },
        },
      }),
    });
    const equipment = settledEquipment(sheet, killed);
    expect(equipment).not.toHaveProperty("attunements");
    expect(equipment.owned).toEqual(sheet.build.equipment.owned);
  });
});
