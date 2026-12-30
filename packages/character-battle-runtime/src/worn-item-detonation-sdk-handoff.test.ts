// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
import {
  type BattleFill,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  heldItemBattleObjectId,
  type BattleHole,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { resourceCount } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleStateWithGroundObjects } from "../../battle-runtime/src/battle-reducer/battle-object-lifecycle.ts";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { ownedWornItem } from "../../character-creation-runtime/src/worn-item.test-support.ts";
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

const wearerId = combatantId("necklace-wearer");
const enemyId = combatantId("necklace-enemy");
const necklace = ownedWornItem(
  "necklace:one",
  "magic_item_necklace_of_fireballs",
);

/** A wearer of the necklace, and an enemy whose turn comes next. */
function necklaceBattle(
  beads: number,
  build: FixtureBuild = levelFiveLegalFighterBuild(),
  opening: Partial<
    Pick<
      Parameters<typeof characterSheet>[0],
      "druidWildShapeKnownFormStatBlockIds"
    >
  > = {},
) {
  const wearer = characterSheet({
    characterIdText: "character:necklace-wearer",
    combatantId: wearerId,
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [
          ...build.equipment.owned,
          { ...necklace, remaining: resourceCount(beads) },
        ],
        loadout: { wornItems: [necklace.instanceId] },
      },
    },
    initiative: 20,
    ...opening,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:necklace-of-fireballs",
    characters: [
      wearer,
      characterSheet({
        characterIdText: "character:necklace-enemy",
        combatantId: enemyId,
        build: levelFiveLegalFighterBuild(),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
  return { sheet: wearer.sheet, session };
}

function throws(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "throwWornItemCharges"
      ? [subject]
      : [],
  );
}

function throwBeads(session: BattleRuntimeSession, beads: number) {
  const subject = throws(session).find(
    ({ charges }) => Number(charges) === beads,
  );
  if (subject === undefined) throw new Error("Expected the throw.");
  return settle(session, subject, [
    (holes) => {
      const { value, ...fill } = savingThrowOutcomeFill(
        requireHoleFromList(holes, "savingThrowOutcome"),
        [{ targetId: enemyId, succeeded: true, withoutRoll: true }],
      );
      return {
        ...fill,
        value: {
          area: {
            kind: "pointOriginSphereSaveDamageArea",
            originAnchor: { kind: "tableSelectedPoint" },
            affectedTargetIds: [enemyId],
            objectIgnitionFacts: [],
          },
          outcomes: value.outcomes,
        },
      };
    },
    (holes: readonly BattleHole[]) =>
      damageRollFillWithGroups(requireHoleFromList(holes, "rolledDice"), [
        Array.from({ length: 7 + beads }, () => 2),
      ]),
  ]);
}

function settledSheet(
  { sheet }: Pick<ReturnType<typeof necklaceBattle>, "sheet">,
  battleSession: BattleRuntimeSession,
) {
  return settleCharacterSheetFromBattle({
    sheet,
    battleSession,
    combatantId: wearerId,
    statBlockCatalog: srdStatBlockCatalog,
    unitLibrary,
  });
}

type EquipmentFill = Extract<
  BattleFill,
  { readonly kind: "wildShapeEquipmentDisposition" }
>;
type FormEquipment = EquipmentFill["value"]["choices"][number] extends infer C
  ? C extends unknown
    ? Omit<C, "item">
    : never
  : never;

const FALLS: FormEquipment = {
  disposition: "falls",
  fallInActorSpace: {
    kind: "actorSpace",
    positionId: battleTablePositionId("necklace:wearer-space"),
  },
};
const MERGES: FormEquipment = { disposition: "merges" };
const WORN: FormEquipment = {
  disposition: "worn",
  practicality: { kind: "practicalToWear" },
};

/** The wearer takes a form with these limbs, and all its equipment does this. */
function wildShape(
  session: BattleRuntimeSession,
  limbs: EquipmentFill["value"]["formLimbs"]["kind"],
  equipment: FormEquipment,
) {
  const shape = discoverBattleActs(session).find(({ initialHoles }) =>
    initialHoles.some(({ kind }) => kind === "wildShapeEquipmentDisposition"),
  );
  if (shape === undefined) throw new Error("Expected Wild Shape.");
  return settle(session, shape.subject, [
    (holes) => {
      const hole = requireHoleFromList(holes, "wildShapeEquipmentDisposition");
      return {
        kind: "wildShapeEquipmentDisposition",
        holeId: hole.holeId,
        value: {
          formLimbs: { kind: limbs },
          choices: hole.candidates.map((item) => ({ item, ...equipment })),
        },
      };
    },
  ]);
}

describe("a Necklace of Fireballs in Battle", () => {
  test("the sheet keeps wearing the necklace with the beads it has left", () => {
    const battle = necklaceBattle(6);
    expect(throws(battle.session)).toHaveLength(6);
    const after = throwBeads(battle.session, 2);
    // 9d6 of 2 is 18, half on a save.
    expect(
      requireCombatant(battle.session.state, enemyId).hp -
        requireCombatant(after.state, enemyId).hp,
    ).toBe(9);
    const { equipment } = battle.sheet.build;
    expect(requireSuccess(settledSheet(battle, after)).build.equipment).toEqual(
      {
        ...equipment,
        owned: equipment.owned.map((item) =>
          item.kind === "itemInstance" ? { ...item, remaining: 4 } : item,
        ),
      },
    );
  });

  test("a necklace without beads stays worn", () => {
    const battle = necklaceBattle(1);
    const { equipment } = requireSuccess(
      settledSheet(battle, throwBeads(battle.session, 1)),
    ).build;
    expect(equipment.owned).toContainEqual({
      ...necklace,
      remaining: 0,
    });
    expect(equipment.loadout).toEqual({ wornItems: [necklace.instanceId] });
    expect(throws(necklaceBattle(0).session)).toEqual([]);
  });

  test("a necklace that fell in the battle is owned with its beads, not worn", () => {
    const battle = necklaceBattle(3);
    const after = throwBeads(battle.session, 1);
    const { origin } = requireCharacterCombatant(after.state, wearerId);
    const placed = battleStateWithGroundObjects(after.state, [
      {
        actorId: wearerId,
        objectId: heldItemBattleObjectId(
          origin.execution.scopeRef,
          necklace.instanceId,
        ),
        positionId: battleTablePositionId("necklace:ground"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    if (placed.tag !== "applied") throw new Error("Expected it to fall.");
    const { equipment } = requireSuccess(
      settledSheet(battle, battleRuntimeSessionWithState(after, placed.state)),
    ).build;
    expect(equipment.owned).toContainEqual({ ...necklace, remaining: 2 });
    expect(equipment.loadout).toEqual({});
  });

  // classes.md, "Wild Shape": "Your ability to handle objects is determined by
  // the form's limbs rather than your own." "Worn equipment functions as normal".
  test("a Wild Shape form throws beads if it wears the necklace and can handle them", () => {
    const { session } = necklaceBattle(
      3,
      levelFiveDruidBuild({ preparedSpells: [] }),
      {
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
      },
    );
    expect(throws(session)).toHaveLength(3);
    expect(throws(wildShape(session, "canHandleObjects", WORN))).toHaveLength(
      3,
    );
    for (const [limbs, equipment] of [
      ["cannotHandleObjects", WORN],
      ["canHandleObjects", MERGES],
      ["canHandleObjects", FALLS],
    ] as const)
      expect(throws(wildShape(session, limbs, equipment))).toEqual([]);
  });

  test("a sheet with fewer beads than its battle can't be settled", () => {
    const { session } = necklaceBattle(3);
    expect(settledSheet(necklaceBattle(2), session)).toMatchObject(
      Result.fail({ check: "wornItemOwnershipMismatch" }),
    );
  });
});
