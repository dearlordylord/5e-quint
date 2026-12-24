// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SPELLCASTING
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-spellcasting
import { unitId } from "@dnd/shared/game-facts";
import { resourceCount, spellSlotLevel } from "@dnd/shared/types";
import type { ItemChargeSpellCasting } from "@dnd/surface/surface/schema";
import { expect, test } from "vitest";

import { unitLibrary } from "./battle-runtime.test-support.ts";
import type { HeldItemChargePoolInit } from "./held-item-charge-pool.ts";
import {
  heldItemCastOptions,
  heldItemSpellAccessInitIssue,
  type CharacterBattleHeldItemSpellAccessInit,
} from "./held-item-spell-access.ts";

function wand(id: string) {
  const record = unitLibrary.requireUnit(id);
  if (
    record.kind !== "magic_item" ||
    !("mechanics" in record) ||
    record.mechanics.family !== "spellcasting_charge_pool"
  )
    throw new Error(`${id} casts no spells.`);
  return { id: record.id, mechanics: record.mechanics };
}

function spell(id: string) {
  const record = unitLibrary.requireUnit(id);
  if (record.kind !== "spell") throw new Error(`${id} is not a spell.`);
  return record;
}

const fireballs = wand("magic_item_wand_of_fireballs");
const lightningBolts = wand("magic_item_wand_of_lightning_bolts");

const pool = ({
  id,
  mechanics,
}: ReturnType<typeof wand>): HeldItemChargePoolInit => ({
  definitionId: id,
  mechanics,
  remaining: resourceCount(7),
});

const access = (
  sourceUnit: ReturnType<typeof wand>,
  ...spellIds: readonly string[]
): CharacterBattleHeldItemSpellAccessInit => ({
  source: { tag: "heldItem", sourceUnit },
  spellcastingAbilityModifier: 0,
  spells: spellIds.map(spell),
});

test("a wand costs one more charge for each level above its lowest", () => {
  expect(fireballs.mechanics.castings.map(heldItemCastOptions)).toEqual([
    [3, 4, 5].map((castLevel) => ({
      castLevel: spellSlotLevel(castLevel),
      chargeCost: resourceCount(castLevel - 2),
    })),
  ]);
});

test("a battle takes the spells of the item in hand, and no others", () => {
  const issue = (
    ...accesses: Parameters<typeof heldItemSpellAccessInitIssue>[1]
  ) => heldItemSpellAccessInitIssue(pool(fireballs), accesses);
  const fromWand = access(fireballs, "fireball");
  expect(issue(fromWand)).toBeNull();
  expect(heldItemSpellAccessInitIssue(undefined, [])).toBeNull();

  const exactlyOne =
    "A held item that casts spells needs exactly one Spell Access, and no other item has one.";
  expect(issue()).toBe(exactlyOne);
  expect(issue(fromWand, fromWand)).toBe(exactlyOne);
  expect(heldItemSpellAccessInitIssue(undefined, [fromWand])).toBe(exactlyOne);

  const itemInHand = "Held item Spell Access must come from the item in hand.";
  expect(issue(access(lightningBolts, "fireball"))).toBe(itemInHand);
  expect(
    issue(
      access({ ...fireballs, mechanics: lightningBolts.mechanics }, "fireball"),
    ),
  ).toBe(itemInHand);

  const exactSpells =
    "Held item Spell Access must contain exactly the spells its item casts.";
  expect(issue(access(fireballs))).toBe(exactSpells);
  expect(issue(access(fireballs, "lightning_bolt"))).toBe(exactSpells);
  expect(issue(access(fireballs, "fireball", "lightning_bolt"))).toBe(
    exactSpells,
  );
});

test("an item can't cast a spell below the spell's own level", () => {
  const [casting] = fireballs.mechanics.castings;
  const tooLow = {
    ...fireballs,
    mechanics: {
      ...fireballs.mechanics,
      castings: [
        {
          ...casting,
          castLevels: { ...casting.castLevels, minimum: spellSlotLevel(2) },
        },
      ] as const,
    },
  };
  expect(
    heldItemSpellAccessInitIssue(pool(tooLow), [access(tooLow, "fireball")]),
  ).toBe("A held item can't cast a spell below the spell's own level.");
});

test("an item only changes a Cone or options that its spell has", () => {
  const fear = wand("magic_item_wand_of_fear");
  expect(
    heldItemSpellAccessInitIssue(pool(fear), [access(fear, "fear", "command")]),
  ).toBeNull();

  const [{ spellId, castLevels, chargeCost }] = fireballs.mechanics.castings;
  for (const changing of fear.mechanics.castings) {
    const changed = {
      ...fireballs,
      mechanics: {
        ...fireballs.mechanics,
        castings: [{ ...changing, spellId, castLevels, chargeCost }] as const,
      },
    };
    expect(
      heldItemSpellAccessInitIssue(pool(changed), [
        access(changed, "fireball"),
      ]),
    ).toBe(
      "A held item can only change the Cone or the options that its spell has.",
    );
  }
});

test.each([
  { spellId: "fireball", supported: true },
  { spellId: "command", supported: true },
  { spellId: "fear", supported: true },
  { spellId: "hold_person", supported: true },
  // Battle doesn't cast it, so nothing asks for its save.
  { spellId: "polymorph", supported: true },
  // Their later saves would use the caster's own DC.
  { spellId: "slow", supported: false },
  { spellId: "hideous_laughter", supported: false },
  { spellId: "phantasmal_killer", supported: false },
  { spellId: "contagion", supported: false },
  { spellId: "web", supported: false },
])(
  "supports a save DC an item prints for $spellId: $supported",
  ({ spellId, supported }) => {
    const [{ saveDc, chargeCost, condition }] = fireballs.mechanics.castings;
    const level = spellSlotLevel(9);
    const casting = {
      spellId: unitId(spellId),
      condition,
      chargeCost,
      castLevels: { minimum: level, maximum: level },
    };
    const issue = (itemCasting: ItemChargeSpellCasting) => {
      const item = {
        ...fireballs,
        mechanics: {
          ...fireballs.mechanics,
          castings: [itemCasting] as const,
        },
      };
      return heldItemSpellAccessInitIssue(pool(item), [access(item, spellId)]);
    };
    if (saveDc === undefined) throw new Error("Expected a printed save DC.");
    expect(issue(casting)).toBeNull();
    expect(issue({ ...casting, saveDc })).toBe(
      supported
        ? null
        : "Battle doesn't support a save DC that an item prints for this spell.",
    );
  },
);
