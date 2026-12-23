// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
import {
  characterId,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  movementFeet,
  resourceCount,
  type DamageType,
} from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared-algebras/elapsed-time-algebra";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { tickDurationEffects } from "../../battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts";
import { attackActionOptionsForActor } from "../../battle-runtime/src/battle-reducer/attack-damage-apply.ts";
import { combatantConditions } from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { combatantHasDamageResistance } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  battleCreatureInitFromCharacterBuild,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import {
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  levelFiveClericBuild,
  levelFiveLegalFighterBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  requireSuccess,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const holderId = combatantId("potion-holder");
const allyId = combatantId("potion-ally");
const instanceId = OwnedItemInstanceIdSchema.make("potion:held");

function holderBuild(definitionId: string, damageType?: DamageType) {
  const build = levelFiveClericBuild({ preparedSpells: [unitId("bless")] });
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          kind: "itemInstance" as const,
          instanceId,
          definitionId: unitId(definitionId),
          remaining: resourceCount(1),
          ...(damageType === undefined ? {} : { damageType }),
        },
      ],
      loadout: { heldItem: { instanceId, hand: "left" as const } },
    },
  };
}

/** A Cleric with the potion in hand, and an ally whose turn comes next. */
function potionBattle(definitionId: string, damageType?: DamageType) {
  const holder = characterSheet({
    characterIdText: "character:potion-holder",
    combatantId: holderId,
    build: holderBuild(definitionId, damageType),
    initiative: 20,
  });
  const ally = characterSheet({
    characterIdText: "character:potion-ally",
    combatantId: allyId,
    build: levelFiveLegalFighterBuild(),
    initiative: 10,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:potion-effects",
    characters: [holder, ally],
    monsters: [],
  });
  return { sheet: holder.sheet, session };
}

/** Answers the subject's holes in turn, saving and restoring between them. */
function settle(
  opening: BattleRuntimeSession,
  subject: BattleSubject,
  answers: readonly ((holes: readonly BattleHole[]) => BattleFill)[],
): BattleRuntimeSession {
  let result = settleBattleRuntimeTransaction({
    session: opening,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  for (const answer of answers) {
    if (
      result.tag !== "needsHoles" ||
      result.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected an unanswered hole.");
    const fill = answer(result.resolution.envelope.frontier.holes);
    const restored = requireSuccess(
      restoreBattleRuntimeContinuation(
        requireSuccess(
          retainBattleRuntimeContinuation(
            result.resolution.session,
            result.transaction,
          ),
        ),
      ),
    );
    result = settleBattleRuntimeTransaction({
      session: restored.session,
      transaction: restored.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
  }
  if (result.tag !== "settled")
    throw new Error(`Expected a settled subject, got ${result.tag}.`);
  return result.session;
}

function usePotion(
  session: BattleRuntimeSession,
  method: "drink" | "administer",
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "consumeHeldPotion",
  );
  if (act === undefined) throw new Error("Expected a held potion offer.");
  return settle(session, act.subject, [
    (holes) => ({
      kind: "consumableRecipient",
      holeId: requireHoleFromList(holes, "consumableRecipient").holeId,
      value: {
        recipient:
          method === "drink"
            ? { kind: "drink" }
            : {
                kind: "administer",
                targetId: allyId,
                distanceFeet: movementFeet(5),
              },
        swallowed: true,
      },
    }),
  ]);
}

/** The battle once an hour has passed, when every one of these potions is over. */
function anHourLater(session: BattleRuntimeSession): BattleRuntimeSession {
  let { combatants } = session.state;
  for (let tick = 0; tick < ELAPSED_TIME_TICKS_PER_HOUR; tick += 1)
    combatants = tickDurationEffects(combatants).value;
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants,
  });
}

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
  ] as const)(
    "%s goes from the sheet to the battle and is used up",
    (definitionId, damageType) => {
      const { sheet, session } = potionBattle(definitionId, damageType);
      for (const method of ["drink", "administer"] as const) {
        const { state } = usePotion(session, method);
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

      const used = anHourLater(usePotion(session, "drink"));
      const settled = requireSuccess(
        settleCharacterSheetFromBattle({
          sheet,
          battleSession: used,
          combatantId: holderId,
          statBlockCatalog: srdStatBlockCatalog,
          unitLibrary,
        }),
      );
      expect(settled.build.equipment.owned).toEqual([]);
      expect(settled.build.equipment.loadout.heldItem).toBeUndefined();
      const untouched = requireSuccess(
        settleCharacterSheetFromBattle({
          sheet,
          battleSession: session,
          combatantId: holderId,
          statBlockCatalog: srdStatBlockCatalog,
          unitLibrary,
        }),
      );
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
