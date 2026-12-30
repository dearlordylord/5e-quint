// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SPELLCASTING BATTLE.ITEM.HELD_ITEM_RESISTANCE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-spellcasting magic-item.held-damage-resistance
// RAW: .references/srd-5.2.1/magic-items.md, "Staff of Fire": "You have
// Resistance to Fire damage while you hold this staff."
import type { BattleRuntimeSession, CombatantId } from "@dnd/battle-runtime";
import { battleAreaId } from "@dnd/battle-runtime";
import { abilityScore, DAMAGE_TYPES } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { combatantHasDamageResistance } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import { withAntimagicField } from "../../battle-runtime/src/battle-reducer/worn-item-detonation.test-support.ts";
import { withKilledCreature } from "../../battle-runtime/src/revivify.test-support.ts";
import {
  chargePool,
  chargedItemBattle,
  drops,
  endTurn,
  enemyId,
  failedSaveOf,
  failsInConeOf,
  holderId,
  itemCasts,
  ownCasting,
  roll,
  runtimeCommandAct,
  takesOrdinaryDamage,
  wildShapeWithItem,
  wizard,
  type Holding,
} from "./charged-item-sdk.test-support.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  levelFiveDruidBuild,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  requireCombatant,
  requireHoleFromList,
} from "./sdk-integration.test-support.ts";

const staff = (charges = 10, attuned = true): Holding => ({
  item: "magic_item_staff_of_fire",
  charges,
  attuned,
});

function staffCast(session: BattleRuntimeSession, spellId: string) {
  const cast = itemCasts(session).find(
    ({ invocation }) => invocation.spellId === spellId,
  );
  if (cast === undefined)
    throw new Error(`Expected ${spellId} from the staff.`);
  return cast.act;
}

/** The damage types the holder has Resistance to. */
const resisted = ({ state }: BattleRuntimeSession) =>
  DAMAGE_TYPES.filter((damageType) =>
    combatantHasDamageResistance(
      state,
      requireCombatant(state, holderId),
      damageType,
    ),
  );

const lostHp = (
  before: BattleRuntimeSession,
  after: BattleRuntimeSession,
  id: CombatantId,
) =>
  requireCombatant(before.state, id).hp - requireCombatant(after.state, id).hp;

const eightOnes = roll(Array<number>(8).fill(1));

describe("a Staff of Fire", () => {
  test("casts its three spells for their charges with the holder's own DC", () => {
    const offers = (charges: number) =>
      itemCasts(chargedItemBattle(wizard(), staff(charges)).session).map(
        ({ invocation }) => [invocation.spellId, invocation.castLevel],
      );
    const burningHands = ["burning_hands", 1];
    const fireball = ["fireball", 3];
    expect(offers(4)).toEqual([burningHands, fireball, ["wall_of_fire", 4]]);
    expect(offers(3)).toEqual([burningHands, fireball]);
    expect(offers(2)).toEqual([burningHands]);
    expect(offers(0)).toEqual([]);

    const build = wizard();
    const { session } = chargedItemBattle(
      {
        ...build,
        abilityScores: { ...build.abilityScores, int: abilityScore(16) },
      },
      staff(),
    );
    for (const spellId of ["burning_hands", "fireball"])
      expect(
        requireHoleFromList(
          staffCast(session, spellId).initialHoles,
          "savingThrowOutcome",
        ).dc,
      ).toEqual({ kind: "fixed", dc: 14 });
  });

  test("Burning Hands takes 1 charge", () => {
    const { session } = chargedItemBattle(wizard(), staff());
    const cast = settle(session, staffCast(session, "burning_hands").subject, [
      failsInConeOf(holderId),
      roll([1, 1, 1]),
    ]);
    expect(lostHp(session, cast, enemyId)).toBe(3);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 9 });
  });

  test("Wall of Fire takes 4 charges and its holder's Concentration", () => {
    const { session } = chargedItemBattle(wizard(), staff());
    const { subject } = staffCast(session, "wall_of_fire");
    if (subject.tag !== "actionSpell") throw new Error("Expected a casting.");
    const cast = settle(session, subject, [
      (holes) => ({
        kind: "spellAreaChoice",
        holeId: requireHoleFromList(holes, "spellAreaChoice").holeId,
        value: {
          kind: "anchoredPointOriginWallArea",
          areaId: battleAreaId("staff:wall"),
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }),
    ]);
    const holder = requireCombatant(cast.state, holderId);
    expect(holder.concentration).toEqual({
      sourceProcedureRef: subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(holder.activeEffects.map(({ kind }) => kind)).toContain(
      "persistentAreaSaveDamage",
    );
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 6 });
  });

  test("halves Fire damage only for its holder, and only once attuned", () => {
    const damageTo = (attuned: boolean) => {
      const { session } = chargedItemBattle(
        wizard("fireball"),
        staff(10, attuned),
      );
      const cast = settle(session, ownCasting(session).subject, [
        failedSaveOf(holderId, enemyId),
        eightOnes,
      ]);
      return [holderId, enemyId].map((id) => lostHp(session, cast, id));
    };
    expect(damageTo(true)).toEqual([4, 8]);
    expect(damageTo(false)).toEqual([8, 8]);
    expect(resisted(chargedItemBattle(wizard(), staff()).session)).toEqual([
      "fire",
    ]);
    const wand = { ...staff(7), item: "magic_item_wand_of_fireballs" };
    expect(resisted(chargedItemBattle(wizard(), wand).session)).toEqual([]);
  });

  test.each([
    { face: 1, taken: 8 },
    { face: 2, taken: 4 },
  ])(
    "protects without charges, until a $face on its d20 leaves $taken of 8 damage",
    ({ face, taken }) => {
      const { session } = chargedItemBattle(wizard(), staff(3), {
        enemy: wizard("fireball"),
      });
      const spent = settle(session, staffCast(session, "fireball").subject, [
        failedSaveOf(holderId),
        eightOnes,
      ]);
      expect(lostHp(session, spent, holderId)).toBe(4);
      expect(chargePool(spent)).toEqual({ kind: "lastChargeSpent" });
      expect(resisted(spent)).toEqual(["fire"]);

      const owed = runtimeCommandAct(spent, "rollHeldItemDestruction");
      if (owed === undefined) throw new Error("Expected the staff's roll.");
      const enemyTurn = endTurn(settle(spent, owed.subject, [roll([face])]));
      const burned = settle(enemyTurn, ownCasting(enemyTurn).subject, [
        failedSaveOf(holderId),
        eightOnes,
      ]);
      expect(lostHp(enemyTurn, burned, holderId)).toBe(taken);
    },
  );

  // SRD 5.2.1 rules-glossary.md, "Unconscious": "you drop whatever you're holding."
  test("stops protecting a holder who falls Unconscious", () => {
    const { session } = chargedItemBattle(wizard(), staff(), {
      currentHp: 4,
      enemy: wizard("fireball"),
    });
    const enemyTurn = endTurn(session);
    // Half of 8 is as much as the holder has left.
    const fallen = settle(enemyTurn, ownCasting(enemyTurn).subject, [
      failedSaveOf(holderId),
      eightOnes,
      takesOrdinaryDamage,
    ]);
    expect(lostHp(enemyTurn, fallen, holderId)).toBe(4);
    expect(resisted(enemyTurn)).toEqual(["fire"]);
    expect(resisted(fallen)).toEqual([]);
  });

  // spells.md, "Antimagic Field": "Magical properties of magic items don't work
  // inside the aura or on anything inside it."
  test("neither protects nor casts inside an Antimagic Field", () => {
    const { session } = chargedItemBattle(wizard(), staff());
    const inside = withAntimagicField(session, holderId);
    expect(resisted(inside)).toEqual([]);
    expect(itemCasts(inside)).toEqual([]);
    expect(resisted(withAntimagicField(session, enemyId))).toEqual(["fire"]);
  });

  test("stops protecting a holder who drops it", () => {
    const { session } = chargedItemBattle(wizard(), staff(), {
      enemy: wizard("fear"),
    });
    const enemyTurn = endTurn(session);
    expect(resisted(enemyTurn)).toEqual(["fire"]);
    const dropped = settle(enemyTurn, ownCasting(enemyTurn).subject, [
      failsInConeOf(enemyId, holderId),
      drops,
    ]);
    expect(resisted(dropped)).toEqual([]);
  });

  test("stops protecting in a form without hands or once Attunement ends", () => {
    const { session } = chargedItemBattle(
      levelFiveDruidBuild({ preparedSpells: [] }),
      staff(),
      {
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
      },
    );
    expect(resisted(session)).toEqual(["fire"]);
    for (const disposition of ["falls", "merges"] as const)
      expect(resisted(wildShapeWithItem(session, disposition))).toEqual([]);
    expect(resisted(withKilledCreature(session, holderId))).toEqual([]);
  });
});
