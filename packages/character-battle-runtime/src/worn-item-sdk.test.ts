// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-condition-immunity
import assert from "node:assert/strict";
import {
  battleTablePositionId,
  combatantId,
  heldItemBattleObjectId,
  snapshotBattle,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import type { OwnedItemInstanceId } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithGroundObjects } from "../../battle-runtime/src/battle-reducer/battle-object-lifecycle.ts";
import { combatantConditions } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { damageAmountAfterTargetAdjustments } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import {
  attunedWornItem,
  ownedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  requireSuccess,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wearerId = combatantId("worn-item-wearer");

const cloak = ownedWornItem("cloak:one", "magic_item_cloak_of_protection");
const ring = ownedWornItem("ring:one", "magic_item_ring_of_protection");
const bracers = ownedWornItem("bracers:one", "magic_item_bracers_of_defense");
const allThree = [cloak, ring, bracers] as const;
const fireRing = ownedWornItem(
  "resistance-ring:one",
  "magic_item_ring_of_resistance",
  "fire",
);
const periapt = ownedWornItem(
  "periapt:one",
  "magic_item_periapt_of_proof_against_poison",
);
const brooch = ownedWornItem("brooch:one", "magic_item_brooch_of_shielding");

/** A Wizard who owns every item, wears these and is attuned to `attuned`. */
function wearing(
  worn: readonly (typeof cloak)[],
  attuned: readonly (typeof cloak)[] = allThree,
  conditions: readonly "poisoned"[] = [],
) {
  const build = levelFiveWizardBuild({
    preparedSpells: [unitId("burning_hands")],
  });
  const [first, ...rest] = worn.map(({ instanceId }) => instanceId);
  const [firstAttuned, ...restAttuned] = attuned.map(({ instanceId }) =>
    attunedWornItem(instanceId),
  );
  const { sheet: unconditioned } = characterSheet({
    characterIdText: "character:worn-item-wearer",
    combatantId: wearerId,
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [
          ...build.equipment.owned,
          ...allThree,
          fireRing,
          periapt,
          brooch,
        ],
        loadout: first === undefined ? {} : { wornItems: [first, ...rest] },
        ...(firstAttuned === undefined
          ? {}
          : { attunements: [firstAttuned, ...restAttuned] }),
      },
    },
    initiative: 20,
  });
  const sheet = { ...unconditioned, conditions };
  const session = battleSessionFromSheets({
    battleIdText: "battle:worn-item-wearer",
    characters: [{ sheet, combatantId: wearerId, initiative: 20 }],
    monsters: [],
  });
  return { sheet, session };
}

function armorClassOf(session: BattleRuntimeSession) {
  const wearer = snapshotBattle(session.state).combatants.find(
    ({ combatantId: id }) => id === wearerId,
  );
  assert(wearer !== undefined);
  return Number(wearer.armorClass);
}

/** The worn items whose bonus shows on the wearer's save against Burning Hands. */
function saveBonusSources(session: BattleRuntimeSession) {
  const { targetBonuses = [] } = requireHoleFromList(
    spellSlotActForProcedure(session, "burning_hands", 1, "saveGatedDamage")
      .initialHoles,
    "savingThrowOutcome",
  );
  return targetBonuses.flatMap((bonus) =>
    bonus.kind === "rollModifier" && bonus.source === "wornItem"
      ? [[bonus.sourceUnitId, bonus.delta.amount]]
      : [],
  );
}

function withFallen(
  session: BattleRuntimeSession,
  instanceId: OwnedItemInstanceId,
) {
  const { origin } = requireCharacterCombatant(session.state, wearerId);
  assert(origin.kind === "character");
  const placed = battleStateWithGroundObjects(session.state, [
    {
      actorId: wearerId,
      objectId: heldItemBattleObjectId(origin.execution.scopeRef, instanceId),
      positionId: battleTablePositionId("worn-item-ground"),
      source: { kind: "attackWeaponChange" },
    },
  ]);
  assert(placed.tag === "applied");
  return battleRuntimeSessionWithState(session, placed.state);
}

const settled = (
  sheet: ReturnType<typeof wearing>["sheet"],
  battleSession: BattleRuntimeSession,
) =>
  settleCharacterSheetFromBattle({
    sheet,
    battleSession,
    combatantId: wearerId,
    unitLibrary,
    statBlockCatalog: srdStatBlockCatalog,
  });

describe("a character's worn magic items in Battle", () => {
  test("the published Cloak, Ring and Bracers reach the wearer's Armor Class and saves", () => {
    const plain = armorClassOf(wearing([]).session);
    const { session } = wearing(allThree);
    expect(armorClassOf(session)).toBe(plain + 1 + 1 + 2);
    expect(saveBonusSources(session)).toEqual([
      ["magic_item_cloak_of_protection", 1],
      ["magic_item_ring_of_protection", 1],
    ]);
  });

  test("an item its wearer isn't attuned to gives neither bonus", () => {
    const plain = armorClassOf(wearing([]).session);
    const { session } = wearing(allThree, [ring]);
    expect(armorClassOf(session)).toBe(plain + 1);
    expect(saveBonusSources(session)).toEqual([
      ["magic_item_ring_of_protection", 1],
    ]);
  });

  test("the published Ring of Resistance, Periapt and Brooch defend their wearer", () => {
    const damageTaken = ({ session: { state } }: ReturnType<typeof wearing>) =>
      (["fire", "poison", "force", "cold"] as const).map((damageType) =>
        damageAmountAfterTargetAdjustments(
          state,
          requireCharacterCombatant(state, wearerId),
          9,
          damageType,
        ),
      );
    const worn = [fireRing, periapt, brooch];
    expect(damageTaken(wearing(worn, [periapt, brooch]))).toEqual([4, 0, 4, 9]);
    // The Ring of Resistance is the one that asks for no Attunement.
    expect(damageTaken(wearing(worn, []))).toEqual([4, 9, 9, 9]);
  });

  test("a condition the Periapt holds off comes back to the sheet", () => {
    const { sheet, session } = wearing([periapt], [periapt], ["poisoned"]);
    const wearer = requireCharacterCombatant(session.state, wearerId);
    expect(combatantConditions(session.state, wearer).poisoned).toBe(false);
    expect(requireSuccess(settled(sheet, session)).conditions).toEqual([
      "poisoned",
    ]);
  });

  test("the sheet keeps wearing the items after the battle", () => {
    const { sheet, session } = wearing(allThree);
    expect(requireSuccess(settled(sheet, session)).build.equipment).toEqual(
      sheet.build.equipment,
    );
  });

  test("an item that fell in the battle is owned and attuned, but not worn", () => {
    const { sheet, session } = wearing([cloak, ring]);
    const { equipment } = sheet.build;
    const afterOne = withFallen(session, cloak.instanceId);
    expect(requireSuccess(settled(sheet, afterOne)).build.equipment).toEqual({
      ...equipment,
      loadout: { wornItems: [ring.instanceId] },
    });
    const afterBoth = withFallen(afterOne, ring.instanceId);
    expect(requireSuccess(settled(sheet, afterBoth)).build.equipment).toEqual({
      ...equipment,
      loadout: {},
    });
  });

  test("a sheet that wears other items than its battle can't be settled", () => {
    const { session } = wearing([cloak]);
    for (const other of [wearing([]), wearing([ring]), wearing([cloak, ring])])
      expect(settled(other.sheet, session)).toMatchObject(
        Result.fail({ check: "wornItemOwnershipMismatch" }),
      );
  });
});
