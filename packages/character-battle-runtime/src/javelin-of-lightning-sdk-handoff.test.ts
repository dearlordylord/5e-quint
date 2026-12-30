// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.THROWN_WEAPON_BOLT SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.thrown-weapon-bolt
import {
  combatantId,
  discoverBattleActs,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { DawnOccurrenceIdSchema } from "@dnd/character-creation-runtime";
import { applyCharacterSheetWeaponDawnReset } from "@dnd/character-sheet-runtime";
import { resourceCount } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  equipmentItemIdForTest,
  ownedWeapon,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveDruidBuild,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  levelFiveLegalFighterBuild,
  requireCharacterCombatant,
  requireCombatant,
  requireHoleFromList,
  requireSuccess,
  savingThrowOutcomeFill,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const throwerId = combatantId("javelin-thrower");
const enemyId = combatantId("javelin-enemy");
const LIGHTNING = "magic_item_javelin_of_lightning";
const javelins = equipmentItemIdForTest("main", "weapon_javelin", LIGHTNING);
const offHandJavelin = equipmentItemIdForTest(
  "off",
  "weapon_javelin",
  LIGHTNING,
);

type Equipment = FixtureBuild["equipment"];

type Opening = Partial<
  Pick<
    Parameters<typeof characterSheet>[0],
    "druidWildShapeKnownFormStatBlockIds"
  >
>;

function throwerSheet(
  equipment: Partial<Equipment>,
  build: FixtureBuild,
  opening: Opening,
) {
  return characterSheet({
    characterIdText: "character:javelin-thrower",
    combatantId: throwerId,
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [ownedWeapon(javelins, 3)],
        loadout: { weapon: { itemId: javelins, grip: "one_handed" } },
        ...equipment,
      },
    },
    initiative: 20,
    ...opening,
  });
}

const spent = (copies: number) =>
  ({
    weaponDawnUses: [
      {
        itemId: javelins,
        spentCopies: resourceCount(copies),
        consumedOccurrenceIds: [],
      },
    ],
  }) as const;

function javelinBattle(
  equipment: Partial<Equipment> = {},
  build = levelFiveLegalFighterBuild(),
  opening: Opening = {},
) {
  const thrower = throwerSheet(equipment, build, opening);
  const session = battleSessionFromSheets({
    battleIdText: "battle:javelin-of-lightning",
    characters: [
      thrower,
      characterSheet({
        characterIdText: "character:javelin-enemy",
        combatantId: enemyId,
        build: levelFiveLegalFighterBuild(),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
  return { sheet: thrower.sheet, session };
}

function bolts(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" && subject.command === "throwWeaponAsBolt"
      ? [subject]
      : [],
  );
}

function throwBolt(session: BattleRuntimeSession) {
  const [subject] = bolts(session);
  if (subject === undefined) throw new Error("Expected the bolt.");
  return settle(session, subject, [
    (holes) => {
      const { value, ...fill } = savingThrowOutcomeFill(
        requireHoleFromList(holes, "savingThrowOutcome"),
        [{ targetId: enemyId, succeeded: false, withoutRoll: true }],
      );
      return {
        ...fill,
        value: {
          area: { originAnchorId: throwerId, affectedTargetIds: [enemyId] },
          outcomes: value.outcomes,
        },
      };
    },
    (holes) =>
      damageRollFillWithGroups(requireHoleFromList(holes, "rolledDice"), [
        [1, 2, 3, 4],
      ]),
  ]);
}

function settled(
  { sheet }: Pick<ReturnType<typeof javelinBattle>, "sheet">,
  battleSession: BattleRuntimeSession,
) {
  return settleCharacterSheetFromBattle({
    sheet,
    battleSession,
    combatantId: throwerId,
    statBlockCatalog: srdStatBlockCatalog,
    unitLibrary,
  });
}

/** The bolts the thrower's javelins have, in hand first. */
function boltStates({ state }: BattleRuntimeSession) {
  const { attack, offHandAttack, otherOwnedWeaponAttacks } =
    requireCharacterCombatant(state, throwerId).origin;
  return [attack, offHandAttack, ...otherOwnedWeaponAttacks].flatMap(
    (weapon) =>
      weapon?.weapon.magic?.kind === "thrownBoltTemplate"
        ? [weapon.weapon.magic.boltState]
        : [],
  );
}

describe("a Javelin of Lightning in Battle", () => {
  test("the sheet remembers each bolt until the next dawn", () => {
    const battle = javelinBattle();
    expect(boltStates(battle.session)).toEqual(["ready", "ready", "ready"]);
    // A level 5 Fighter has two attacks, and a bolt takes the place of each.
    const once = throwBolt(battle.session);
    expect(
      requireCombatant(battle.session.state, enemyId).hp -
        requireCombatant(once.state, enemyId).hp,
    ).toBe(10);
    const first = requireSuccess(settled(battle, once));
    expect(first.build.equipment).toEqual({
      ...battle.sheet.build.equipment,
      ...spent(1),
    });

    const dawn = requireSuccess(
      applyCharacterSheetWeaponDawnReset({
        sheet: first,
        unitLibrary,
        itemId: javelins,
        occurrence: {
          origin: "localDawn",
          occurrenceId: Schema.decodeUnknownSync(DawnOccurrenceIdSchema)(
            "dawn:one",
          ),
        },
      }),
    );
    expect(boltStates(javelinBattle(dawn.build.equipment).session)).toEqual([
      "ready",
      "ready",
      "ready",
    ]);
  });

  test("a spent copy is a spare, and the next battle throws one that is left", () => {
    const battle = javelinBattle(spent(2));
    expect(boltStates(battle.session)).toEqual([
      "ready",
      "spentUntilDawn",
      "spentUntilDawn",
    ]);
    const after = throwBolt(battle.session);
    expect(bolts(after)).toEqual([]);
    expect(
      requireSuccess(settled(battle, after)).build.equipment.weaponDawnUses,
    ).toEqual(spent(3).weaponDawnUses);
    expect(bolts(javelinBattle(spent(3)).session)).toEqual([]);
  });

  test("a javelin in each hand counts with the others", () => {
    const battle = javelinBattle({
      owned: [ownedWeapon(javelins), ownedWeapon(offHandJavelin)],
      loadout: {
        weapon: { itemId: javelins, grip: "one_handed" },
        offHandWeapon: { itemId: offHandJavelin },
      },
      ...spent(1),
    });
    expect(boltStates(battle.session)).toEqual(["ready", "spentUntilDawn"]);
    expect(
      requireSuccess(settled(battle, throwBolt(battle.session))).build.equipment
        .weaponDawnUses,
    ).toEqual(spent(2).weaponDawnUses);
  });

  test("a javelin in the off hand can be a copy owned under its main-hand id", () => {
    const pair = {
      owned: [ownedWeapon(javelins, 2)],
      loadout: {
        weapon: { itemId: javelins, grip: "one_handed" },
        offHandWeapon: { itemId: offHandJavelin },
      },
    } as const;
    const battle = javelinBattle(pair);
    expect(boltStates(battle.session)).toEqual(["ready", "ready"]);
    expect(
      requireSuccess(settled(battle, battle.session)).build.equipment,
    ).toEqual(battle.sheet.build.equipment);
    const after = throwBolt(throwBolt(battle.session));
    expect(
      requireSuccess(settled(battle, after)).build.equipment.weaponDawnUses,
    ).toEqual(spent(2).weaponDawnUses);
    expect(boltStates(javelinBattle({ ...pair, ...spent(1) }).session)).toEqual(
      ["ready", "spentUntilDawn"],
    );
    expect(bolts(javelinBattle({ ...pair, ...spent(2) }).session)).toEqual([]);
  });

  test("a battle without a bolt leaves the sheet as it was", () => {
    const untouched = javelinBattle();
    expect(
      requireSuccess(settled(untouched, untouched.session)).build.equipment,
    ).toEqual(untouched.sheet.build.equipment);
    const opened = javelinBattle(spent(1));
    expect(
      requireSuccess(settled(opened, opened.session)).build.equipment,
    ).toEqual(opened.sheet.build.equipment);
  });

  test("a Wild Shape form can't throw the bolt, which stays ready", () => {
    const battle = javelinBattle(
      {},
      levelFiveDruidBuild({ preparedSpells: [] }),
      {
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
      },
    );
    expect(bolts(battle.session)).not.toEqual([]);
    const shape = discoverBattleActs(battle.session).find(({ initialHoles }) =>
      initialHoles.some(({ kind }) => kind === "wildShapeEquipmentDisposition"),
    );
    if (shape === undefined) throw new Error("Expected Wild Shape.");
    const shaped = settle(battle.session, shape.subject, [
      (holes) => {
        const hole = requireHoleFromList(
          holes,
          "wildShapeEquipmentDisposition",
        );
        return {
          kind: "wildShapeEquipmentDisposition",
          holeId: hole.holeId,
          value: {
            formLimbs: { kind: "cannotHandleObjects" },
            choices: hole.candidates.map((item) => ({
              item,
              disposition: "merges" as const,
            })),
          },
        };
      },
    ]);
    expect(bolts(shaped)).toEqual([]);
    expect(boltStates(shaped)).toEqual(["ready", "ready", "ready"]);
  });

  test("a battle can't give back a use, or spend one of a weapon the sheet lacks", () => {
    const { session } = javelinBattle();
    const mismatch = Result.fail({ check: "weaponDawnUseMismatch" });
    expect(settled(javelinBattle(spent(1)), session)).toMatchObject(mismatch);
    expect(
      settled(javelinBattle({ owned: [], loadout: {} }), session),
    ).toMatchObject(mismatch);
  });
});
