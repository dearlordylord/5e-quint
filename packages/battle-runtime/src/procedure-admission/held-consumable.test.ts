import { ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION } from "@dnd/shared-algebras/action-economy-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { DAMAGE_TYPES, type DamageType } from "@dnd/shared/types";
import {
  decodeUnitRecordSync,
  isConsumableMagicItemMechanics,
} from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  admitHeldConsumable,
  heldConsumableAdmissionIssueMessage,
} from "./held-consumable.ts";

const units = buildUnitCatalog({ collections: [srdUnitCollection] });
if (units.tag !== "ok") throw new Error("Expected the published Unit catalog.");
const { catalog } = units;

function admitRecord(record: UnitRecord, damageType?: DamageType) {
  if (
    record.kind !== "magic_item" ||
    !("mechanics" in record) ||
    !isConsumableMagicItemMechanics(record.mechanics)
  )
    throw new Error(`Expected ${record.id} to be used up.`);
  return admitHeldConsumable(
    { definitionId: record.id, mechanics: record.mechanics, damageType },
    catalog,
  );
}

const admit = (id: string, damageType?: DamageType) =>
  Result.getOrThrow(admitRecord(catalog.requireUnit(id), damageType));

/** The Potion of Invisibility or Heroism with other mechanics. */
function changed(id: string, mechanics: object) {
  const record = catalog.requireUnit(id);
  if (record.kind !== "magic_item" || !("mechanics" in record))
    throw new Error(`Expected ${id} mechanics.`);
  return decodeUnitRecordSync({
    ...record,
    id: "synthetic_potion",
    provenance: { kind: "synthetic-test", section: "held consumable" },
    mechanics: { ...record.mechanics, ...mechanics },
  });
}

describe("held consumable admission", () => {
  test("a Potion of Healing asks for its healing roll", () => {
    expect(admit("potion_of_healing")).toEqual({
      definitionId: "potion_of_healing",
      administerRangeFeet: 5,
      outcome: {
        kind: "healing",
        amount: { dice: 2, dieSize: 4, flat: 2 },
      },
    });
  });

  test.each([
    ["greater", { dice: 4, dieSize: 4, flat: 4 }],
    ["superior", { dice: 8, dieSize: 4, flat: 8 }],
    ["supreme", { dice: 10, dieSize: 4, flat: 20 }],
  ])("a Potion of Healing (%s) asks for more dice", (tier, amount) => {
    expect(admit(`magic_item_potion_of_healing_${tier}`).outcome).toEqual({
      kind: "healing",
      amount,
    });
  });

  test("an Elixir of Health ends four conditions", () => {
    expect(admit("magic_item_elixir_of_health").outcome).toEqual({
      kind: "restoration",
      conditions: ["blinded", "deafened", "paralyzed", "poisoned"],
      allExhaustion: false,
    });
  });

  test("a Potion of Vitality ends Exhaustion and Poisoned", () => {
    expect(admit("magic_item_potion_of_vitality").outcome).toEqual({
      kind: "restoration",
      conditions: ["poisoned"],
      allExhaustion: true,
    });
  });

  test("a Potion of Poison deals damage and asks for a save", () => {
    expect(admit("magic_item_potion_of_poison").outcome).toEqual({
      kind: "poison",
      damage: { amount: { dice: 4, dieSize: 6 }, damageType: "poison" },
      savingThrow: { ability: "con", dc: 13 },
      condition: "poisoned",
      durationTicks: 600,
    });
  });

  test("a Potion of Heroism gives Temporary Hit Points and Bless for an hour", () => {
    expect(admit("magic_item_potion_of_heroism").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 600 },
      effects: [
        { kind: "temporaryHitPoints", amount: 10 },
        {
          kind: "d20RollModifier",
          spellCombiningKey: "bless",
          on: ["attack_roll", "saving_throw"],
          delta: { dice: 1, dieSize: 4, sign: "+" },
        },
      ],
    });
  });

  test("a Potion of Invisibility ends with its target's action", () => {
    expect(admit("magic_item_potion_of_invisibility").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 600 },
      effects: [{ kind: "invisibleUntilTargetAction" }],
    });
  });

  test("a Potion of Invulnerability resists every damage type for a minute", () => {
    expect(admit("magic_item_potion_of_invulnerability").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 10 },
      effects: DAMAGE_TYPES.map((damageType) => ({
        kind: "damageResistance",
        damageType,
      })),
    });
  });

  test.each([
    [
      "climbing",
      [
        { kind: "speedEqualToSpeed", speedKind: "climb" },
        { kind: "climbingCheckAdvantage" },
      ],
    ],
    ["flying", [{ kind: "speedEqualToSpeed", speedKind: "fly" }]],
    ...(
      [
        ["hill", 21],
        ["frost_or_stone", 23],
        ["fire", 25],
        ["cloud", 27],
        ["storm", 29],
      ] as const
    ).map(
      ([giant, score]) =>
        [
          `giant_strength_${giant}`,
          [{ kind: "abilityScoreFloor", ability: "str", score }],
        ] as const,
    ),
  ] as const)("a Potion of %s works for an hour", (potion, effects) => {
    expect(admit(`magic_item_potion_of_${potion}`).outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 600 },
      effects,
    });
  });

  test.each([
    ["growth", { kind: "fixed", ticks: 100 }, "increase"],
    [
      "diminution",
      { kind: "rolled", amount: { dice: 1, dieSize: 4 }, unit: "hour" },
      "decrease",
    ],
  ])(
    "a Potion of %s changes its drinker's size",
    (potion, duration, direction) => {
      expect(admit(`magic_item_potion_of_${potion}`).outcome).toEqual({
        kind: "timedEffects",
        duration,
        effects: [{ kind: "creatureSizeChange", direction }],
      });
    },
  );

  test("a Potion of Speed gives Haste for a minute without its aftermath", () => {
    expect(admit("magic_item_potion_of_speed").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 10 },
      effects: [
        {
          kind: "compositeTargetBuff",
          spellCombiningKey: "haste",
          speedRatio: { numerator: 2, denominator: 1 },
          armorClassBonus: 2,
          savingThrowAdvantage: { ability: "dex", mode: "advantage" },
          actionRestriction:
            ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION,
        },
      ],
    });
  });

  test("a Potion of Gaseous Form gives the spell's form for an hour", () => {
    expect(admit("magic_item_potion_of_gaseous_form").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 600 },
      effects: [
        {
          kind: "mistCloudForm",
          hoverSpeedFeet: 10,
          damageResistances: ["bludgeoning", "piercing", "slashing"],
          conditionImmunities: ["prone"],
          savingThrowAdvantages: ["str", "dex", "con"],
        },
      ],
    });
  });

  test.each([
    ["Enlarge/Reduce without a mode", { spellId: "enlarge_reduce" }],
    [
      "Enlarge/Reduce with a mode it doesn't have",
      { spellId: "enlarge_reduce", modeId: "vanish" },
    ],
    [
      "Enlarge/Reduce without an aftermath it doesn't have",
      { spellId: "enlarge_reduce", modeId: "enlarge", aftermath: "none" },
    ],
    ["Haste with its aftermath", { spellId: "haste" }],
    ["Haste with a mode", { spellId: "haste", modeId: "enlarge" }],
    ["Bless with a mode", { spellId: "bless", modeId: "enlarge" }],
    ["Bless without an aftermath", { spellId: "bless", aftermath: "none" }],
    ["Gaseous Form with a mode", { spellId: "gaseous_form", modeId: "mist" }],
  ])("%s is refused", (_, grant) => {
    expect(
      admitRecord(
        changed("magic_item_potion_of_heroism", {
          effects: [{ kind: "effect_of_spell", ...grant }],
        }),
      ),
    ).toEqual(
      Result.fail({ tag: "spellEffectUnsupported", spellId: grant.spellId }),
    );
  });

  test("a Potion of Resistance resists the damage type of its copy", () => {
    expect(admit("magic_item_potion_of_resistance", "fire").outcome).toEqual({
      kind: "timedEffects",
      duration: { kind: "fixed", ticks: 600 },
      effects: [{ kind: "damageResistance", damageType: "fire" }],
    });
  });

  test.each([undefined, "slashing"] as const)(
    "a Potion of Resistance without one of its damage types is refused (%s)",
    (damageType) => {
      expect(
        admitRecord(
          catalog.requireUnit("magic_item_potion_of_resistance"),
          damageType,
        ),
      ).toEqual(Result.fail({ tag: "copyDamageTypeUnsettled" }));
    },
  );

  test.each([
    ["fireball", "a spell with an instantaneous effect"],
    ["guidance", "a spell whose caster chooses a skill"],
    ["magic_item_ring_of_protection", "not a spell"],
    ["no_such_spell", "unknown"],
  ])("the effect of %s is refused: %s", (spellId) => {
    expect(
      admitRecord(
        changed("magic_item_potion_of_heroism", {
          effects: [{ kind: "effect_of_spell", spellId }],
        }),
      ),
    ).toEqual(Result.fail({ tag: "spellEffectUnsupported", spellId }));
  });

  const durationOf = (potion: string) => {
    const { mechanics } = {
      mechanics: {},
      ...catalog.requireUnit(`magic_item_potion_of_${potion}`),
    };
    return { duration: {}, ...mechanics }.duration;
  };

  test.each([
    ["heroism", "invisibility"],
    ["heroism", "gaseous_form"],
    ["invisibility", "heroism"],
    ["invisibility", "gaseous_form"],
    ["gaseous_form", "heroism"],
    ["gaseous_form", "invisibility"],
  ])("a Potion of %s doesn't end early as one of %s does", (potion, other) => {
    expect(
      admitRecord(
        changed(`magic_item_potion_of_${potion}`, {
          duration: durationOf(other),
        }),
      ),
    ).toEqual(Result.fail({ tag: "earlyEndUnsupported" }));
  });

  test("a duration that is not a whole number of rounds is refused", () => {
    const halfAMinute = {
      kind: "timed",
      value: { amount: 0.5, unit: "minute" },
    } as const;
    const mechanicsOf = (id: string) => {
      const potion = catalog.requireUnit(id);
      if (
        potion.kind !== "magic_item" ||
        !("mechanics" in potion) ||
        !isConsumableMagicItemMechanics(potion.mechanics)
      )
        throw new Error(`Expected ${id} to be used up.`);
      return potion.mechanics;
    };
    const lasting = mechanicsOf("magic_item_potion_of_invulnerability");
    const poison = mechanicsOf("magic_item_potion_of_poison");
    if (
      lasting.family !== "consumable_effects" ||
      poison.family !== "consumable_poison"
    )
      throw new Error("Expected a potion that lasts and one that poisons.");
    const { savingThrow } = poison;
    for (const mechanics of [
      { ...lasting, duration: halfAMinute },
      {
        ...poison,
        savingThrow: {
          ...savingThrow,
          onFail: { ...savingThrow.onFail, duration: halfAMinute },
        },
      },
    ])
      expect(
        admitHeldConsumable(
          { definitionId: unitId("synthetic_potion"), mechanics },
          catalog,
        ),
      ).toEqual(Result.fail({ tag: "durationUnsupported" }));
  });

  test("each refusal says what is wrong", () => {
    const messages = (
      [
        { tag: "copyDamageTypeUnsettled" },
        { tag: "durationUnsupported" },
        { tag: "earlyEndUnsupported" },
        { tag: "spellEffectUnsupported", spellId: "bless" },
      ] as const
    ).map(heldConsumableAdmissionIssueMessage);
    expect(messages).toEqual([
      "this copy needs one of its damage types",
      "its duration is not a whole number of rounds",
      "its effects do not end early in the way it says",
      "Battle cannot give the effect of the spell bless without a casting",
    ]);
  });
});
