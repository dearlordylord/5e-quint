// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
import {
  characterId,
  initiativeScore,
  settleBattleRuntimeTransaction,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { DieRollResult } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { attackActionOptionsForActor } from "../../battle-runtime/src/battle-reducer/attack-damage-apply.ts";
import { combatantConditions } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { combatantHasDamageResistance } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  battleCreatureInitFromCharacterBuild,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import {
  allyId,
  anHourLater,
  holderBuild,
  holderId,
  potionBattle,
  settle,
  settledHolderSheet,
  usePotion,
} from "./potion-sdk.test-support.ts";
import {
  attackSubject,
  attackTargetFill,
  requireCharacterCombatant,
  requireHoleFromList,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const rolledHours =
  (hours: number) =>
  (holes: readonly BattleHole[]): BattleFill => ({
    kind: "rolledDice",
    holeId: requireHoleFromList(holes, "rolledDice").holeId,
    value: [{ results: [DieRollResult(hours)] }],
  });

describe("potions with lasting effects", () => {
  test.each([
    ["magic_item_potion_of_heroism", undefined],
    ["magic_item_potion_of_invisibility", undefined],
    ["magic_item_potion_of_invulnerability", undefined],
    ["magic_item_potion_of_resistance", "cold"],
    ["magic_item_potion_of_climbing", undefined],
    ["magic_item_potion_of_flying", undefined],
    ["magic_item_potion_of_giant_strength_hill", undefined],
    ["magic_item_potion_of_giant_strength_frost_or_stone", undefined],
    ["magic_item_potion_of_giant_strength_fire", undefined],
    ["magic_item_potion_of_giant_strength_cloud", undefined],
    ["magic_item_potion_of_giant_strength_storm", undefined],
    ["magic_item_potion_of_growth", undefined],
    ["magic_item_potion_of_diminution", undefined],
    ["magic_item_potion_of_speed", undefined],
    ["magic_item_potion_of_gaseous_form", undefined],
  ] as const)(
    "%s goes from the sheet to the battle and is used up",
    (definitionId, damageType) => {
      const { sheet, session } = potionBattle(definitionId, damageType);
      const answers =
        definitionId === "magic_item_potion_of_diminution"
          ? [rolledHours(1)]
          : [];
      for (const method of ["drink", "administer"] as const) {
        const { state } = usePotion(session, method, answers);
        const holder = requireCharacterCombatant(state, holderId);
        const ally = requireCharacterCombatant(state, allyId);
        const [drinker, other] =
          method === "drink" ? [holder, ally] : [ally, holder];
        expect(drinker.activeEffects.length).toBeGreaterThan(0);
        expect(other.activeEffects).toEqual([]);
        expect(Number(drinker.tempHp)).toBe(
          definitionId === "magic_item_potion_of_heroism" ? 10 : 0,
        );
        expect(
          hasCondition(combatantConditions(state, drinker), "invisible"),
        ).toBe(definitionId === "magic_item_potion_of_invisibility");
        expect(combatantHasDamageResistance(state, drinker, "cold")).toBe(
          definitionId === "magic_item_potion_of_invulnerability" ||
            damageType === "cold",
        );
      }

      const used = anHourLater(usePotion(session, "drink", answers));
      const settled = settledHolderSheet({ sheet }, used);
      expect(settled.build.equipment.owned).toEqual([]);
      expect(settled.build.equipment.loadout.heldItem).toBeUndefined();
      const untouched = settledHolderSheet({ sheet }, session);
      expect(untouched.build.equipment).toEqual(sheet.build.equipment);
    },
  );

  test("a Potion of Heroism and the Bless spell give an attack one d4", () => {
    const { session } = potionBattle("magic_item_potion_of_heroism");
    const attackModifiers = (battle: BattleRuntimeSession) => {
      const allyTurn = settle(
        battle,
        { tag: "runtimeCommand", command: "endTurn", actorId: holderId },
        [],
      );
      const subject = attackSubject(allyTurn, allyId, "Longsword");
      const targeted = settleBattleRuntimeTransaction({
        session: allyTurn,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      });
      if (
        targeted.tag !== "needsHoles" ||
        targeted.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected the attack's target.");
      const target = requireHoleFromList(
        targeted.resolution.envelope.frontier.holes,
        "targetChoice",
      );
      const rolling = settleBattleRuntimeTransaction({
        session: targeted.resolution.session,
        transaction: targeted.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [attackTargetFill(target, allyId, holderId, "Longsword")],
        },
      });
      if (
        rolling.tag !== "needsHoles" ||
        rolling.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected the attack roll.");
      return (
        requireHoleFromList(
          rolling.resolution.envelope.frontier.holes,
          "attackRoll",
        ).d20RollModifiers ?? []
      );
    };
    const castBless = (battle: BattleRuntimeSession) =>
      settle(
        battle,
        spellSlotActForProcedure(battle, "bless", 1, "rollModifier").subject,
        [
          (holes) =>
            spellTargetListFill(
              requireHoleFromList(holes, "spellTargetList"),
              holderId,
              "bless",
              [allyId],
            ),
        ],
      );

    const oneDie = [
      expect.objectContaining({ delta: { dice: 1, dieSize: 4, sign: "+" } }),
    ];
    expect(attackModifiers(session)).toEqual([]);
    const potion = usePotion(session, "administer");
    expect(attackModifiers(potion)).toEqual(oneDie);
    expect(attackModifiers(castBless(session))).toEqual(oneDie);
    expect(attackModifiers(castBless(potion))).toEqual(oneDie);
  });

  test("a Fighter given a Potion of Giant Strength hits harder for an hour", () => {
    const { session } = potionBattle(
      "magic_item_potion_of_giant_strength_fire",
    );
    const attacks = ({ state }: BattleRuntimeSession) =>
      attackActionOptionsForActor(state, allyId).flatMap((attack) =>
        attack.kind === "weapon" || attack.kind === "unarmedStrike"
          ? [
              {
                kind: attack.kind,
                attackBonus: Number(attack.attackBonus),
                damage: Number(attack.damageAbilityModifier),
              },
            ]
          : [],
      );
    const { str } = requireCharacterCombatant(session.state, allyId).origin
      .d20Statistics.abilityScores;
    const gained = 7 - Math.floor((str - 10) / 2);
    expect(gained).toBeGreaterThan(0);
    const potion = usePotion(session, "administer");
    const plain = attacks(session);
    expect(plain.length).toBeGreaterThan(1);
    expect(attacks(potion)).toEqual(
      plain.map(({ kind, attackBonus, damage }) => ({
        kind,
        attackBonus: attackBonus + gained,
        damage: damage + gained,
      })),
    );
    expect(attacks(anHourLater(potion))).toEqual(plain);
  });

  test("a Potion of Resistance without its damage type can't start a battle", () => {
    const init = battleCreatureInitFromCharacterBuild({
      build: holderBuild("magic_item_potion_of_resistance"),
      combatantId: holderId,
      characterId: characterId("character:potion-holder"),
      displayName: "Potion holder",
      initiative: initiativeScore(20),
      ammunitionStocks: [],
      resourceExpenditures: [],
      unitLibrary,
    });
    expect(init).toEqual(
      Result.fail(
        expect.objectContaining({
          message:
            "Held consumable potion:held cannot be used in Battle: this copy needs one of its damage types.",
        }),
      ),
    );
  });

  test("a battle that ran another damage type doesn't settle", () => {
    const { session } = potionBattle("magic_item_potion_of_resistance", "cold");
    const { sheet } = potionBattle("magic_item_potion_of_resistance", "fire");
    expect(
      Result.mapError(
        settleCharacterSheetFromBattle({
          sheet,
          battleSession: anHourLater(usePotion(session, "drink")),
          combatantId: holderId,
          statBlockCatalog: srdStatBlockCatalog,
          unitLibrary,
        }),
        ({ message }) => message,
      ),
    ).toEqual(
      Result.fail(
        "Battle held consumable does not match the opening owned item instance.",
      ),
    );
  });
});
