import { spellSlotLevel } from "@dnd/shared/types";
import type { DiceAmount } from "@dnd/surface/surface/types";
import { expect, test } from "vitest";
import falseLifeInput from "../../surface/content/false_life.json";
import heatMetalInput from "../../surface/content/heat_metal.json";
import woodlandInput from "../../surface/content/conjure_woodland_beings.json";
import { decodeSpellRecordForTest } from "./unit-profile-admission-spell-record.test-support.ts";
import { supportedTemporaryHitPointsAmountExpr } from "./battle-reducer/spells-profiles-support.ts";
import { supportedDamageAmountExpr } from "./battle-reducer/spells-execution-facts.ts";
import { supportedSpellSlotDamageFacts } from "./procedure-admission/spell-slot-damage-facts.ts";
import { isSlotScaledWholeDice } from "./battle-reducer/spell-procedure-profiles/slot-scaled-whole-dice.ts";

import {
  heatMetalUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleObjectId,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

function falseLifeAmount() {
  const spell = decodeSpellRecordForTest(falseLifeInput);
  if (spell.mechanics.family !== "activation")
    throw new Error("False Life activation expected");
  const phase = spell.mechanics.phases[0];
  if (phase?.kind !== "direct")
    throw new Error("False Life direct phase expected");
  const effect = phase.effects?.find(
    (effect) => effect.kind === "grant_temp_hp",
  );
  if (effect?.kind !== "grant_temp_hp")
    throw new Error("False Life temp HP expected");
  return { amount: effect.amount, level: spell.mechanics.level };
}
function heatAmount() {
  const spell = decodeSpellRecordForTest(heatMetalInput);
  if (spell.mechanics.family !== "ongoing_effect")
    throw new Error("Heat Metal ongoing expected");
  const phase = spell.mechanics.initialPhase;
  if (phase?.kind !== "direct")
    throw new Error("Heat Metal initial direct phase expected");
  const effect = phase.effects?.find(
    (effect) => effect.kind === "object_contact_damage",
  );
  if (effect?.kind !== "object_contact_damage")
    throw new Error("Heat Metal contact damage expected");
  return { amount: effect.amount, level: spell.mechanics.level };
}
function woodlandAmount() {
  const spell = decodeSpellRecordForTest(woodlandInput);
  if (spell.mechanics.family !== "ongoing_effect")
    throw new Error("Woodland ongoing expected");
  const effect = spell.mechanics.operations[0]?.effect;
  if (effect?.kind !== "save_gate" || effect.onFail.kind !== "damage")
    throw new Error("Woodland save damage expected");
  return { amount: effect.onFail.amount, level: spell.mechanics.level };
}
function requireCanonical(amount: DiceAmount, level: number) {
  if (amount.kind !== "linear_per_level" || amount.axis !== "slot")
    throw new Error("Slot linear amount expected");
  expect(amount.startingAtLevel).toBe(level);
  return amount;
}

for (const [slot, flat] of [
  [1, 4],
  [2, 9],
  [3, 14],
  [4, 19],
  [5, 24],
  [6, 29],
  [7, 34],
  [8, 39],
  [9, 44],
] as const) {
  test(`False Life slot ${slot} uses the authored base and real temp-HP reader`, () => {
    const { amount, level } = falseLifeAmount();
    expect(level).toBe(1);
    requireCanonical(amount, level);
    expect(
      supportedTemporaryHitPointsAmountExpr(
        amount,
        level,
        spellSlotLevel(slot),
      ),
    ).toEqual({ dice: 2, dieSize: 4, flat });
  });
}
for (const [name, read, rows] of [
  [
    "Heat Metal",
    heatAmount,
    [
      [2, 2],
      [3, 3],
      [4, 4],
      [5, 5],
      [6, 6],
      [7, 7],
      [8, 8],
      [9, 9],
    ],
  ],
  [
    "Conjure Woodland Beings",
    woodlandAmount,
    [
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 9],
      [9, 10],
    ],
  ],
] as const) {
  for (const [slot, dice] of rows) {
    test(`${name} slot ${slot} projects through actual damage admission`, () => {
      const { amount, level } = read();
      requireCanonical(amount, level);
      expect(isSlotScaledWholeDice(amount, level)).toBe(true);
      expect(
        supportedDamageAmountExpr({
          amount,
          spellLevel: level,
          slotLevel: spellSlotLevel(slot),
        }),
      ).toEqual({ dice, dieSize: 8 });
      expect(
        supportedSpellSlotDamageFacts({
          amount,
          spellLevel: level,
          slots: [
            {
              spellLevel: spellSlotLevel(slot),
              payment: { tag: "slot", slotPool: "spellcasting" },
            },
          ],
        }),
      ).toEqual([
        {
          slotLevel: spellSlotLevel(slot),
          damageExpr: { dice, dieSize: 8 },
          payment: { tag: "slot", slotPool: "spellcasting" },
        },
      ]);
    });
  }
}
for (const read of [falseLifeAmount, heatAmount, woodlandAmount]) {
  test(`first-higher-slot origin is refused by ${read.name} even with a legal slot`, () => {
    const { amount, level } = read();
    const canonical = requireCanonical(amount, level);
    const legacy = { ...canonical, startingAtLevel: level + 1 };
    expect(
      supportedDamageAmountExpr({
        amount: legacy,
        spellLevel: level,
        slotLevel: spellSlotLevel(9),
      }),
    ).toBeNull();
    expect(
      supportedTemporaryHitPointsAmountExpr(legacy, level, spellSlotLevel(9)),
    ).toBeNull();
    expect(isSlotScaledWholeDice(legacy, level)).toBe(false);
    expect(
      supportedSpellSlotDamageFacts({
        amount: legacy,
        spellLevel: level,
        slots: [
          {
            spellLevel: spellSlotLevel(9),
            payment: { tag: "slot", slotPool: "spellcasting" },
          },
        ],
      }),
    ).toEqual([]);
  });
}
test("already canonical and non-slot readers preserve their existing domains", () => {
  const canonical: DiceAmount = {
    kind: "linear_per_level",
    axis: "slot",
    startingAtLevel: 2,
    base: { dice: 1, dieSize: 8 },
    perLevel: { dice: 1 },
  };
  expect(
    supportedDamageAmountExpr({
      amount: canonical,
      spellLevel: 2,
      slotLevel: spellSlotLevel(4),
    }),
  ).toEqual({ dice: 3, dieSize: 8 });
  const character: DiceAmount = {
    kind: "threshold_tiers",
    axis: "character",
    base: { dice: 1, dieSize: 6 },
    tiers: [{ atLevel: 5, override: { dice: 2 } }],
  };
  expect(
    supportedDamageAmountExpr({ amount: character, characterLevel: 4 }),
  ).toEqual({ dice: 1, dieSize: 6 });
  expect(
    supportedDamageAmountExpr({ amount: character, characterLevel: 5 }),
  ).toEqual({ dice: 2, dieSize: 6 });
  expect(
    supportedTemporaryHitPointsAmountExpr(
      { kind: "fixed", expr: { dice: 0, dieSize: 1, flat: 5 } },
      1,
      spellSlotLevel(9),
    ),
  ).toEqual({ dice: 0, dieSize: 1, flat: 5 });
  expect(
    supportedTemporaryHitPointsAmountExpr(
      {
        kind: "linear_per_level",
        axis: "character",
        startingAtLevel: 2,
        base: { dice: 1, dieSize: 6 },
        perLevel: { dice: 1 },
      },
      1,
      spellSlotLevel(9),
    ),
  ).toBeNull();
});

for (const [slot, damageLabel] of [
  [2, "Spell damage (2d8-fire)"],
  [9, "Spell damage (9d8-fire)"],
] as const) {
  test(`Heat Metal object-contact profile admits canonical slot ${slot} and asks ${damageLabel}`, () => {
    const spell = decodeSpellRecordForTest(heatMetalInput);
    const { amount, level } = heatAmount();
    requireCanonical(amount, level);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: slot, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: heatMetalUnitId,
      slotLevel: slot,
    });
    const objectFill = spellManufacturedMetalObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId: battleObjectId("slot-origin-metal-object"),
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    });
    const contact = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [objectFill],
    });
    const contactHole = requireResultHole(contact, "objectContactTargets");
    const damage = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          objectFill,
          spellObjectContactTargetsFill({
            hole: contactHole,
            targetIds: [spellTargetId],
          }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({ label: damageLabel });
  });
}
