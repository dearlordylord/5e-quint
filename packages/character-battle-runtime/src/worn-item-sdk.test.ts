// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-score
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-condition-immunity
import assert from "node:assert/strict";
import {
  battleTablePositionId,
  combatantId,
  heldItemBattleObjectId,
  snapshotBattle,
  spellSaveDcForCaster,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { Hp, abilityScore, type OwnedItemInstanceId } from "@dnd/shared/types";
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
import { wornItemAbilityCheckTerms } from "../../battle-runtime/src/battle-reducer/worn-items.ts";
import {
  characterBattleInitiativeItemBonus,
  settleCharacterSheetFromBattle,
} from "./index.ts";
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
const amulet = ownedWornItem("amulet:one", "magic_item_amulet_of_health");
const gauntlets = ownedWornItem(
  "gauntlets:one",
  "magic_item_gauntlets_of_ogre_power",
);
const headband = ownedWornItem(
  "headband:one",
  "magic_item_headband_of_intellect",
);
const luckstone = ownedWornItem(
  "luckstone:one",
  "magic_item_stone_of_good_luck_luckstone",
);
const scoreItems = [amulet, gauntlets, headband] as const;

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
      // Low enough for the Headband of Intellect to raise the modifier.
      abilityScores: { ...build.abilityScores, int: abilityScore(16) },
      equipment: {
        ...build.equipment,
        owned: [
          ...build.equipment.owned,
          ...allThree,
          fireRing,
          periapt,
          brooch,
          luckstone,
          ...scoreItems,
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

  test("the published Stone of Good Luck reaches checks, saves and Initiative", () => {
    const bonuses = ({ sheet, session }: ReturnType<typeof wearing>) => ({
      saves: saveBonusSources(session),
      checks: wornItemAbilityCheckTerms(
        session.state,
        requireCharacterCombatant(session.state, wearerId),
      ).map(({ sourceUnitId, delta }) => [sourceUnitId, delta.amount]),
      initiative: requireSuccess(
        characterBattleInitiativeItemBonus({ build: sheet.build, unitLibrary }),
      ),
    });
    const stone = [["magic_item_stone_of_good_luck_luckstone", 1]];
    expect(bonuses(wearing([luckstone], [luckstone]))).toEqual({
      saves: stone,
      checks: stone,
      initiative: 1,
    });
    const none = { saves: [], checks: [], initiative: 0 };
    expect(bonuses(wearing([luckstone], []))).toEqual(none);
    expect(bonuses(wearing([], [luckstone]))).toEqual(none);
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

  test("the published Amulet, Gauntlets and Headband reach Hit Points, attacks and spells", () => {
    const facts = ({ session: { state } }: ReturnType<typeof wearing>) => {
      const { hp, maxHp, origin } = requireCharacterCombatant(state, wearerId);
      assert(origin.unarmedStrike !== undefined);
      return {
        hp: Number(hp),
        maxHp: Number(maxHp),
        strengthAttackBonus: Number(origin.unarmedStrike.attackBonus),
        spellSaveDc: Number(spellSaveDcForCaster(state, wearerId)),
        ownScores: origin.d20Statistics.abilityScores,
      };
    };
    const plain = facts(wearing(scoreItems, []));
    const { str, con, int } = plain.ownScores;
    const gained = (score: number) => 4 - Math.floor((score - 10) / 2);
    expect(Math.min(...[str, con, int].map(gained))).toBeGreaterThan(0);
    const withItems = facts(wearing(scoreItems, scoreItems));
    expect(withItems).toEqual({
      hp: plain.hp + 5 * gained(con),
      maxHp: plain.maxHp + 5 * gained(con),
      strengthAttackBonus: plain.strengthAttackBonus + gained(str),
      spellSaveDc: plain.spellSaveDc + gained(int),
      ownScores: plain.ownScores,
    });
  });

  test("the Amulet's Hit Points last until the battle kills its wearer", () => {
    const { sheet, session } = wearing([amulet], [amulet]);
    const wearer = requireCharacterCombatant(session.state, wearerId);
    const after = requireSuccess(settled(sheet, session));
    expect(after.hitPoints).toMatchObject({ currentHp: wearer.maxHp });
    expect(after.build).toEqual(sheet.build);

    const killed = battleRuntimeSessionWithState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(wearerId, {
        ...wearer,
        hp: Hp(0),
        positiveHpUnconscious: null,
        zeroHpLifecycle: {
          policy: "usesDeathSavingThrows",
          deathSaves: { tag: "dead" },
        },
      }),
    });
    const dead = requireSuccess(settled(sheet, killed));
    expect(dead.hitPoints).toMatchObject({ lifecycle: { tag: "dead" } });
    expect(dead.build.equipment).not.toHaveProperty("attunements");
    expect(dead.build.equipment.loadout).toEqual({
      wornItems: [amulet.instanceId],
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
