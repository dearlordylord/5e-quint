import { appendFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import animate from "../../content/animate_objects.json";
import wall from "../../content/wall_of_force.json";
import undead from "../../content/create_undead.json";
import food from "../../content/create_food_and_water.json";
import bless from "../../content/bless.json";
import image from "../../content/project_image.json";
import dragon from "../../content/summon_dragon.json";
import unicorn from "../../content/stat_block_unicorn.json";
import owl from "../../content/stat_block_giant_owl.json";
import { decodeSpellRecordSync, decodeStatBlockRecordSync } from "./schema.ts";
import {
  ReanimationReassertWindowSchema,
  TemplatedCapacitySchema,
} from "./schema-spell.ts";
import {
  traceReanimatedCreature,
  traceTemplatedMultiSpawn,
} from "../interpreter/tracer-spell-spawned-creatures.ts";
import { idGen } from "../interpreter/tracer-rule-labels.ts";
import type { TraceNode, TraceEdge } from "../interpreter/tracer-model.ts";

// Independent expectations authored from the cited SRD passages. No expected
// mechanics are imported from the catalog, generated schema, or record under test.
const literal = (value: number) => ({ kind: "literal", value });
const point = (feet: number) => ({ kind: "point", feet });
const concentration = (amount: number, unit = "minute") => ({
  kind: "concentration",
  upTo: { amount, unit },
});
const linear = (base: unknown, perLevel: unknown, startingAtLevel = 5) => ({
  kind: "linear_per_level",
  axis: "slot",
  base,
  perLevel,
  startingAtLevel,
});
const header = (
  family: string,
  level: number,
  school: string,
  feet: number,
  components: object,
  duration: object,
) => ({
  family,
  level,
  school,
  castingTime: { kind: "action" },
  range: point(feet),
  components,
  duration,
});
const command = (range: number) => ({
  initiative: "own_roll",
  commandCost: { kind: "bonus_action" },
  commandRangeFeet: range,
  defaultBehavior: "dodge_and_avoid",
});
const casterTurn = {
  initiative: "shared_with_caster",
  turnOrder: "immediately_after_caster",
};
const wallShape = {
  kind: "choice",
  options: [
    {
      kind: "wall_volume",
      maxLengthFeet: 100,
      maxHeightFeet: 10,
      thicknessFeet: 0.0208333,
    },
    { kind: "sphere", radiusFeet: 10 },
  ],
};
const wallAttachment = {
  kind: "hole",
  holeId: "wall_of_force_area",
  label: "force wall",
  value: {
    kind: "area",
    shape: wallShape,
    origin: { kind: "point_within_range" },
  },
};
const passive = (effect: object) => ({ trigger: { kind: "passive" }, effect });
const dragonDamageTypes = ["acid", "cold", "fire", "lightning", "poison"];
const dragonDamageLabel =
  "breath-weapon damage type (shared with Shared Resistances)";
const spellRef = (spellId: string) => ({ spellId });
const noneRefs = { kind: "none" };
const someRefs = (ordinal: number) => ({ kind: "some", ordinals: [ordinal] });
const casting = (
  ability: string,
  atWill: string[],
  limited: string[],
  resourceOrdinal: number,
  dc?: number,
) => ({
  kind: "spellcasting",
  name: "Spellcasting",
  ability,
  ...(dc === undefined ? {} : { spellSaveDc: { kind: "fixed", dc } }),
  components: { v: false, s: false, m: false },
  groups: [
    { kind: "at_will", resourceRefs: noneRefs, spells: atWill.map(spellRef) },
    {
      kind: "limited",
      resourceRefs: someRefs(resourceOrdinal),
      spells: limited.map(spellRef),
    },
  ],
});

// Stat Block facts: monsters-A-Z.md:17343–17442 and animals.md:2888–2965.
// Procedure/resource ordinals are stable authored bindings, not SRD numbers.
const executable = (procedureOrdinal: number, procedure: object) => ({
  kind: "executable",
  procedureOrdinal,
  procedure,
  resourceRefs: noneRefs,
});
const melee = (
  name: string,
  attackAbility: string,
  bonus: number,
  dice: number,
  dieSize: number,
  flat: number,
  damageType: string,
  average: number,
) => ({
  kind: "attack_roll",
  name,
  attackAbility,
  attackBonus: literal(bonus),
  attackType: "melee",
  reachFeet: 5,
  onHit: [
    {
      kind: "damage",
      damageType,
      amount: { kind: "fixed", expr: { dice, dieSize, flat }, static: average },
    },
  ],
});
const text = (
  procedureOrdinal: number,
  name: string,
  description: string,
  reason: string,
  resourceRefs: object = noneRefs,
) => ({
  kind: "textOnly",
  procedureOrdinal,
  name,
  description,
  reason,
  resourceRefs,
});
const unicornCasting = casting(
  "cha",
  ["detect_evil_and_good", "druidcraft"],
  [
    "calm_emotions",
    "dispel_evil_and_good",
    "entangle",
    "pass_without_trace",
    "word_of_recall",
  ],
  2,
  14,
);
const owlCasting = casting(
  "wis",
  ["detect_evil_and_good", "detect_magic"],
  ["clairvoyance"],
  1,
);
const statExpectations = [
  [
    unicorn,
    "monsters-A-Z.md:17343–17442",
    {
      abilityScores: { str: 18, dex: 14, con: 15, int: 11, wis: 17, cha: 16 },
      ac: { value: literal(12) },
      hp: literal(97),
      alignment: { morality: "good", order: "lawful" },
      size: "large",
      creatureType: "celestial",
      initiative: { modifier: 8, score: 18 },
      passivePerception: 13,
      speeds: [{ kind: "walk", feet: literal(50) }],
      senses: [{ kind: "darkvision", rangeFeet: 60 }],
      communication: {
        kind: "spoken_and_understood",
        languages: {
          kind: "named",
          languages: ["Celestial", "Elvish", "Sylvan"],
        },
        telepathy: { rangeFeet: 120 },
      },
      immunities: {
        conditions: ["charmed", "paralyzed", "poisoned"],
        damageTypes: ["poison"],
      },
      savingThrowModifiers: [
        { ability: "cha", modifier: 3 },
        { ability: "con", modifier: 2 },
        { ability: "dex", modifier: 2 },
        { ability: "int", modifier: 0 },
        { ability: "str", modifier: 4 },
        { ability: "wis", modifier: 3 },
      ],
      actions: [
        executable(1, {
          kind: "multiattack",
          name: "Multiattack",
          dispatches: [
            { procedureOrdinal: 2, count: literal(1) },
            { procedureOrdinal: 3, count: literal(1) },
          ],
        }),
        executable(2, melee("Hooves", "str", 7, 2, 6, 4, "bludgeoning", 11)),
        executable(3, melee("Radiant Horn", "str", 7, 1, 10, 4, "radiant", 9)),
        executable(4, unicornCasting),
      ],
      bonusActions: [
        text(
          1,
          "Unicorn's Blessing",
          "The unicorn touches another creature with its horn and casts Cure Wounds or Lesser Restoration on that creature, using the same spellcasting ability as Spellcasting.",
          "unsupported_procedure_family",
          someRefs(1),
        ),
      ],
      resources: [
        { ordinal: 1, ownership: "shared", limit: { kind: "daily", uses: 3 } },
        { ordinal: 2, ownership: "each", limit: { kind: "daily", uses: 1 } },
      ],
      legendaryActions: {
        uses: { kind: "fixed", uses: 3 },
        entries: [
          text(
            1,
            "Charging Horn",
            "The unicorn moves up to half its Speed without provoking Opportunity Attacks, and it makes one Radiant Horn attack.",
            "unsupported_action_shape",
          ),
          text(
            2,
            "Shimmering Shield",
            "The unicorn targets itself or one creature it can see within 60 feet of itself. The target gains 10 (3d6) Temporary Hit Points, and its AC increases by 2 until the end of the unicorn's next turn. The unicorn can't take this action again until the start of its next turn.",
            "unsupported_action_shape",
          ),
        ],
      },
      traits: [
        {
          name: "Legendary Resistance (3/Day)",
          description:
            "If the unicorn fails a saving throw, it can choose to succeed instead.",
          effect: {
            kind: "choose_success_on_failed_saving_throw",
            uses: { kind: "fixed", uses: 3 },
          },
        },
        {
          name: "Magic Resistance",
          description:
            "The unicorn has Advantage on saving throws against spells and other magical effects.",
          effect: {
            kind: "saving_throw_advantage_against_spell_or_other_magical_effect",
          },
        },
      ],
    },
  ],
  [
    owl,
    "animals.md:2888–2965",
    {
      abilityScores: { str: 13, dex: 15, con: 12, int: 10, wis: 14, cha: 10 },
      ac: { value: literal(12) },
      hp: literal(19),
      alignment: { morality: "neutral", order: "neutral" },
      size: "large",
      creatureType: "celestial",
      initiative: { modifier: 2, score: 12 },
      passivePerception: 16,
      speeds: [
        { kind: "walk", feet: literal(5) },
        { kind: "fly", feet: literal(60) },
      ],
      senses: [{ kind: "darkvision", rangeFeet: 120 }],
      communication: {
        kind: "spoken_and_understood",
        languages: { kind: "named", languages: ["Celestial"] },
        additionallyUnderstoodButCannotSpeak: {
          kind: "named",
          languages: ["Common", "Elvish", "Sylvan"],
        },
      },
      resistances: { kind: "fixed", damageTypes: ["necrotic", "radiant"] },
      savingThrowModifiers: [
        { ability: "str", modifier: 1 },
        { ability: "dex", modifier: 2 },
        { ability: "con", modifier: 1 },
        { ability: "int", modifier: 0 },
        { ability: "wis", modifier: 4 },
        { ability: "cha", modifier: 0 },
      ],
      skillModifiers: [
        { skill: "perception", modifier: 6 },
        { skill: "stealth", modifier: 6 },
      ],
      actions: [
        executable(1, melee("Talons", "dex", 4, 1, 10, 2, "slashing", 7)),
        executable(2, owlCasting),
      ],
      resources: [
        { ordinal: 1, ownership: "shared", limit: { kind: "daily", uses: 1 } },
      ],
      traits: [
        {
          name: "Flyby",
          description:
            "The owl doesn't provoke an Opportunity Attack when it flies out of an enemy's reach.",
          effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
        },
      ],
    },
  ],
] as const;

test.each(statExpectations)(
  "$0.id: full authored Stat Block ($1)",
  (record, _source, expected) => {
    expect(record.statBlock).toEqual(expected);
    expect(decodeStatBlockRecordSync(record).statBlock).toEqual(expected);
  },
);

// Citations support rule facts; author bindings and disclosed approximations
// remain distinct from SRD rules. Summon Dragon retains the named baseline defects.
const expectations = [
  [
    animate,
    "spells.md:396–471",
    {
      ...header(
        "templated_multi_spawn",
        5,
        "transmutation",
        120,
        { v: true, s: true, m: false },
        concentration(1),
      ),
      capacity: {
        kind: "caster_ability_modifier",
        ability: "caster_spellcasting_ability",
      },
      baseStatBlock: {
        displayName: "Animated Object",
        size: "medium",
        creatureType: "construct",
        ac: literal(15),
        hp: literal(10),
        speeds: [{ kind: "walk", feet: literal(30) }],
        abilityScores: { str: 16, dex: 10, con: 10, int: 3, wis: 3, cha: 1 },
        immunities: {
          damageTypes: ["poison", "psychic"],
          conditions: [
            "charmed",
            "exhaustion",
            "frightened",
            "paralyzed",
            "poisoned",
          ],
        },
        senses: [{ kind: "blindsight", rangeFeet: 30 }],
        languages: "caster_languages",
        actions: {
          attacks: [
            {
              name: "Slam",
              attackAbility: "spellcasting",
              attackType: "melee",
              attackBonus: {
                kind: "caster_derived",
                source: "spell_attack_mod",
              },
              reachFeet: 5,
              onHit: [
                {
                  kind: "damage",
                  damageType: "force",
                  amount: {
                    kind: "fixed",
                    expr: { dice: 1, dieSize: 4, flat: 3 },
                  },
                },
              ],
            },
          ],
        },
      },
      sizeTiers: [
        {
          size: "medium",
          weight: 1,
          hp: literal(10),
          slamDamage: linear({ dice: 1, dieSize: 4, flat: 3 }, { dice: 1 }),
        },
        {
          size: "large",
          weight: 2,
          hp: literal(20),
          slamDamage: linear(
            { dice: 2, dieSize: 6, flat: 3, spellcastingMod: true },
            { dice: 1 },
          ),
        },
        {
          size: "huge",
          weight: 3,
          hp: literal(40),
          slamDamage: linear(
            { dice: 2, dieSize: 12, flat: 3, spellcastingMod: true },
            { dice: 1 },
          ),
        },
      ],
      control: { ...command(500), ...casterTurn },
      revertOnZeroHp: true,
    },
  ],
  [
    wall,
    "spells.md:5804–5813; panel envelope approximation disclosed in Dhall",
    {
      ...header(
        "ongoing_effect",
        5,
        "evocation",
        120,
        { v: true, s: true, m: "a shard of glass" },
        concentration(10),
      ),
      attachment: wallAttachment,
      initialPhase: {
        kind: "direct",
        attachment: wallAttachment,
        effects: [
          {
            kind: "composite",
            effects: [
              {
                kind: "create_object",
                maxSize: "gargantuan",
                shape: wallShape,
              },
            ],
          },
        ],
      },
      operations: [
        passive({ kind: "block_travel", scope: "physical_passage" }),
        passive({ kind: "object_immune_to_all_damage" }),
        passive({
          kind: "cannot_be_dispelled_by_spell",
          spellId: "dispel_magic",
        }),
        passive({ kind: "object_destroyed_by_spell", spellId: "disintegrate" }),
        passive({ kind: "block_ethereal_travel" }),
      ],
    },
  ],
  [
    undead,
    "spells.md:1529–1542",
    {
      ...header(
        "reanimated_creature",
        6,
        "necromancy",
        10,
        {
          v: true,
          s: true,
          m: "one 150+ GP black onyx stone for each corpse",
          materialCostGp: 150,
        },
        { kind: "instantaneous" },
      ),
      castingTime: { kind: "minutes", amount: 1, ritual: false },
      targetKind: "corpse_of_small_or_medium_humanoid",
      nightOnly: true,
      menu: [
        {
          slotLevel: 6,
          options: [
            { monsterId: "stat_block_ghoul", count: 3, remains: "corpse" },
          ],
        },
        {
          slotLevel: 7,
          options: [
            { monsterId: "stat_block_ghoul", count: 4, remains: "corpse" },
          ],
        },
        {
          slotLevel: 8,
          options: [
            { monsterId: "stat_block_ghoul", count: 5, remains: "corpse" },
            { monsterId: "stat_block_ghast", count: 2, remains: "corpse" },
            { monsterId: "stat_block_wight", count: 2, remains: "corpse" },
          ],
        },
        {
          slotLevel: 9,
          options: [
            { monsterId: "stat_block_ghoul", count: 6, remains: "corpse" },
            { monsterId: "stat_block_ghast", count: 3, remains: "corpse" },
            { monsterId: "stat_block_wight", count: 3, remains: "corpse" },
            { monsterId: "stat_block_mummy", count: 2, remains: "corpse" },
          ],
        },
      ],
      control: command(120),
      reassertWindow: {
        hours: 24,
        maxReassertPerCast: { kind: "creation_menu" },
      },
    },
  ],
  [
    food,
    "spells.md:1501–1508; quantity, spoilage, and placement explicitly omitted",
    {
      ...header(
        "activation",
        3,
        "conjuration",
        30,
        { v: true, s: true, m: false },
        { kind: "instantaneous" },
      ),
      phases: [
        {
          kind: "direct",
          attachment: { kind: "self" },
          effects: [{ kind: "none" }],
        },
      ],
    },
  ],
  [
    bless,
    "spells.md:802–812",
    {
      ...header(
        "ongoing_effect",
        1,
        "enchantment",
        30,
        { v: true, s: true, m: "a Holy Symbol worth 5+ GP", materialCostGp: 5 },
        concentration(1),
      ),
      attachment: {
        kind: "hole",
        holeId: "bless_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: {
              kind: "linear",
              base: 3,
              perSlotAboveBase: 1,
              baseLevel: 1,
            },
            targetKinds: ["creature"],
          },
        },
      },
      operations: [
        passive({
          kind: "modify_roll_numeric",
          on: ["attack_roll", "saving_throw"],
          delta: { kind: "fixed_dice", dice: 1, dieSize: 4, sign: "+" },
        }),
      ],
    },
  ],
  [
    image,
    "spells.md:4412–4419; remote senses/movement/termination remain omitted",
    {
      ...header(
        "activation",
        7,
        "illusion",
        2640000,
        {
          v: true,
          s: true,
          m: "a statuette of yourself worth 5+ GP",
          materialCostGp: 5,
        },
        concentration(1, "day"),
      ),
      phases: [
        {
          kind: "direct",
          attachment: {
            kind: "location",
            description: "a location you have seen before within range",
          },
          effects: [{ kind: "none" }],
        },
      ],
    },
  ],
  [
    dragon,
    "spells.md:5262–5343; KNOWN-INCORRECT BASELINE Rend scaling, Resistances, and missing Draconic retained",
    {
      ...header(
        "spawned_creature",
        5,
        "conjuration",
        60,
        {
          v: true,
          s: true,
          m: "an object with the image of a dragon engraved on it worth 500+ GP",
          materialCostGp: 500,
        },
        concentration(1, "hour"),
      ),
      control: {
        ...casterTurn,
        commandCost: { kind: "no_action_required" },
        defaultBehavior: "dodge_and_avoid",
      },
      dismissal: { onZeroHp: "disappears", onSpellEnd: "disappears" },
      creature: {
        kind: "inline",
        statBlock: {
          displayName: "Draconic Spirit",
          size: "large",
          creatureType: "dragon",
          ac: linear(19, 1),
          hp: linear(50, 10),
          speeds: [
            { kind: "walk", feet: literal(30) },
            { kind: "fly", feet: literal(60) },
            { kind: "swim", feet: literal(30) },
          ],
          abilityScores: {
            str: 19,
            dex: 14,
            con: 17,
            int: 10,
            wis: 14,
            cha: 14,
          },
          resistances: { kind: "choose_one_from", options: dragonDamageTypes },
          immunities: { conditions: ["charmed", "frightened", "poisoned"] },
          senses: [
            { kind: "blindsight", rangeFeet: 30 },
            { kind: "darkvision", rangeFeet: 60 },
          ],
          // KNOWN-INCORRECT BASELINE: :5330 also prints Draconic. This is
          // containment of an existing omission, not SRD fidelity qualification.
          languages: "caster_languages",
          traits: [
            {
              name: "Shared Resistances",
              description:
                "When you summon the spirit, choose one of its Resistances. You have Resistance to the chosen damage type until the spell ends.",
              effect: {
                kind: "caster_shared_resistance",
                chosenFrom: "resistances_list",
              },
            },
          ],
          actions: {
            attacks: [
              {
                name: "Rend",
                attackAbility: "spellcasting",
                attackType: "melee",
                attackBonus: {
                  kind: "caster_derived",
                  source: "spell_attack_mod",
                },
                reachFeet: 10,
                onHit: [
                  {
                    kind: "damage",
                    damageType: "piercing",
                    amount: linear(
                      { dice: 1, dieSize: 6, flat: 9 },
                      { flat: 1 },
                    ),
                  },
                ],
              },
            ],
            multiattacks: [
              {
                name: "Multiattack",
                dispatches: [
                  // KNOWN-INCORRECT BASELINE: :5339 requires floor(slot / 2).
                  // The retained linear formula is wrong at slot 7 and above.
                  { name: "Rend", count: linear(2, 1) },
                  { name: "Breath Weapon", count: linear(1, 0) },
                ],
              },
            ],
            saves: [
              {
                name: "Breath Weapon",
                ability: "dex",
                dc: { kind: "caster_spell_save_dc" },
                area: { kind: "cone", lengthFeet: 30 },
                onFail: {
                  kind: "damage",
                  amount: { kind: "fixed", expr: { dice: 2, dieSize: 6 } },
                  damageType: {
                    kind: "hole",
                    holeId: "summon_dragon_damage_type",
                    label: dragonDamageLabel,
                    value: {
                      kind: "choice",
                      label: dragonDamageLabel,
                      options: dragonDamageTypes,
                    },
                  },
                },
                onSuccess: { kind: "half_damage" },
              },
            ],
          },
        },
      },
    },
  ],
] as const;

// Complete mechanics assertions reject optional additions as well as changes.
describe("SRD records #1390", () => {
  test.each(expectations)(
    "$0.id: complete intended mechanics ($1)",
    (record, _source, expected) => {
      expect(record.mechanics).toEqual(expected);
      expect(decodeSpellRecordSync(record).mechanics).toEqual(expected);
    },
  );

  test("Summon Dragon material value, spells.md:5266", () => {
    expect(dragon.mechanics.components).toEqual({
      v: true,
      s: true,
      m: "an object with the image of a dragon engraved on it worth 500+ GP",
      materialCostGp: 500,
    });
  });
});

describe("SRD Spellcasting #1236", () => {
  const cases = [
    [
      unicorn,
      4,
      casting(
        "cha",
        ["detect_evil_and_good", "druidcraft"],
        [
          "calm_emotions",
          "dispel_evil_and_good",
          "entangle",
          "pass_without_trace",
          "word_of_recall",
        ],
        2,
        14,
      ),
      [
        { ordinal: 1, ownership: "shared", limit: { kind: "daily", uses: 3 } },
        { ordinal: 2, ownership: "each", limit: { kind: "daily", uses: 1 } },
      ],
      "monsters-A-Z.md:17423–17425;17431",
    ],
    [
      owl,
      2,
      casting(
        "wis",
        ["detect_evil_and_good", "detect_magic"],
        ["clairvoyance"],
        1,
      ),
      [{ ordinal: 1, ownership: "shared", limit: { kind: "daily", uses: 1 } }],
      "animals.md:2963–2965",
    ],
  ] as const;
  test.each(cases)(
    "$0.id: exact spell groups and resource binding ($4)",
    (record, ordinal, expected, resources) => {
      const decoded = decodeStatBlockRecordSync(record);
      expect(
        decoded.statBlock.actions?.find(
          (entry) => entry.procedureOrdinal === ordinal,
        ),
      ).toEqual({
        kind: "executable",
        procedureOrdinal: ordinal,
        procedure: expected,
        resourceRefs: noneRefs,
      });
      expect(decoded.statBlock.resources).toEqual(resources);
    },
  );
});

describe("reused capacity and reassert selectors", () => {
  test("traces casting ability and fixed ability without exposing selector literals", () => {
    const mechanics = decodeSpellRecordSync(animate).mechanics;
    if (mechanics.family !== "templated_multi_spawn")
      throw new Error("Expected templated spawn");
    for (const [ability, label] of [
      ["caster_spellcasting_ability", "SPELLCASTING"],
      ["int", "INT"],
    ] as const) {
      const nodes: TraceNode[] = [];
      const edges: TraceEdge[] = [];
      const ids = idGen();
      traceTemplatedMultiSpawn(
        {
          ...mechanics,
          capacity: { kind: "caster_ability_modifier", ability },
        },
        { procId: ids("proc"), slotId: null, range: mechanics.range },
        nodes,
        edges,
        ids,
      );
      expect(
        nodes.some((node) =>
          node.label.startsWith(`choose (capacity = ${label} mod)`),
        ),
      ).toBe(true);
      expect(
        nodes.some((node) =>
          node.label.includes("caster_spellcasting_ability"),
        ),
      ).toBe(false);
    }
  });
  test("traces numeric and current-slot-menu reassertion with unrestricted base count", () => {
    const mechanics = decodeSpellRecordSync(undead).mechanics;
    if (mechanics.family !== "reanimated_creature")
      throw new Error("Expected reanimated creature");
    for (const limit of [4, { kind: "creation_menu" }] as const) {
      const nodes: TraceNode[] = [];
      const edges: TraceEdge[] = [];
      const ids = idGen();
      traceReanimatedCreature(
        {
          ...mechanics,
          reassertWindow: { hours: 24, maxReassertPerCast: limit },
        },
        { procId: ids("proc"), slotId: null, range: mechanics.range },
        nodes,
        edges,
        ids,
      );
      const label = nodes.find(
        (node) => node.atomKind === "command_companion",
      )?.label;
      expect(label).toContain(
        typeof limit === "number"
          ? "up to 4"
          : "base slot up to 3 previously animated creatures; higher slots use the named creature/count alternatives above",
      );
      expect(label).not.toContain("[object Object]");
      expect(
        nodes.some(
          (node) =>
            node.label.includes("6× stat_block_ghoul") &&
            node.label.includes("2× stat_block_mummy"),
        ),
      ).toBe(true);
    }
  });
  test("fixed abilities and both reassert forms remain expressible", () => {
    const capacity = Schema.decodeUnknownSync(TemplatedCapacitySchema);
    for (const ability of [
      "int",
      "wis",
      "cha",
      "caster_spellcasting_ability",
    ]) {
      expect(
        capacity({ kind: "caster_ability_modifier", ability }).ability,
      ).toBe(ability);
    }
    const window = Schema.decodeUnknownSync(ReanimationReassertWindowSchema);
    expect(window({ hours: 24, maxReassertPerCast: 4 })).toEqual({
      hours: 24,
      maxReassertPerCast: 4,
    });
    expect(
      window({ hours: 24, maxReassertPerCast: { kind: "creation_menu" } }),
    ).toEqual({ hours: 24, maxReassertPerCast: { kind: "creation_menu" } });
    expect(() =>
      window({ maxReassertPerCast: { kind: "creation_menu" } }),
    ).toThrow();
  });
});

// The same complete mechanics comparison is used for canonical and mutant
// records. Codec rejection is recorded separately from fidelity assertion red.
function* leaves(
  value: unknown,
  path: (string | number)[] = [],
): Generator<(string | number)[]> {
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value))
      yield* leaves(child, [...path, Array.isArray(value) ? Number(key) : key]);
  } else yield path;
}
const objectAt = (value: unknown): Record<string | number, unknown> =>
  value as Record<string | number, unknown>;

type MutationRow = {
  operation: string;
  path: string;
  source: string;
  mutantValue: unknown;
  classification: string;
  result:
    | "codec-rejected"
    | "fidelity-assertion-red"
    | "baseline-retention-red"
    | "SURVIVED";
};

function classification(id: string, path: string): string {
  if (
    id === "summon_dragon" &&
    (path === "creature.statBlock.languages" ||
      path.startsWith("creature.statBlock.resistances.") ||
      path.startsWith(
        "creature.statBlock.actions.multiattacks.0.dispatches.0.count.",
      ))
  )
    return "known-incorrect-baseline-1215-1556";
  if (/holeId|label|procedureOrdinal|resourceRefs|ordinal/.test(path))
    return "authored-binding";
  if (
    id === "wall_of_force" &&
    /maxSize|maxLengthFeet|maxHeightFeet|sphere/.test(path)
  )
    return "disclosed-geometry-approximation";
  if (id === "create_food_and_water" && /phases/.test(path))
    return "disclosed-empty-phase-placeholder";
  return "SRD-rule";
}

function changedValue(value: unknown): unknown {
  if (typeof value === "number") return value + 1;
  if (typeof value === "boolean") return !value;
  const alternatives: Record<string, string> = {
    cha: "int",
    int: "wis",
    wis: "cha",
    str: "dex",
    dex: "con",
    con: "str",
    acid: "cold",
    cold: "fire",
    fire: "poison",
    radiant: "necrotic",
    poison: "psychic",
    shared: "each",
    each: "shared",
  };
  return alternatives[String(value)] ?? `${String(value)}_mutant`;
}

function audit(
  record: unknown,
  section: "mechanics" | "statBlock",
  expected: unknown,
  source: string,
): void {
  const root = objectAt(record);
  expect(root[section]).toEqual(expected);
  const id = String(root.id);
  const rows: MutationRow[] = [];
  const decode =
    section === "mechanics" ? decodeSpellRecordSync : decodeStatBlockRecordSync;
  const mutations = [...leaves(expected)].flatMap((path) => [
    { operation: "change", path, source, value: undefined as unknown },
    { operation: "delete", path, source, value: undefined as unknown },
  ]);
  const absent = (
    path: (string | number)[],
    value: unknown,
    citation: string,
  ) =>
    mutations.push({ operation: "add-absent", path, value, source: citation });
  if (section === "mechanics")
    absent(
      ["components", "materialConsumed"],
      true,
      `${source}; components do not state consumption`,
    );
  if (id === "wall_of_force")
    absent(
      ["initialPhase", "effects", 0, "effects", 1],
      { kind: "force_move", movementKind: "push", distanceFeet: 5 },
      "spells.md:5811 has no fixed distance",
    );
  if (id === "create_food_and_water") {
    absent(
      ["phases", 0, "effects", 1],
      { kind: "create_object", maxSize: "medium", consumable: true },
      "spells.md:1508 mass is not Medium size",
    );
    absent(
      ["phases", 0, "effects", 1],
      { kind: "create_object", maxSize: "large" },
      "spells.md:1508 volume is not Large size",
    );
  }
  if (section === "statBlock") {
    const index = id === "stat_block_unicorn" ? 3 : 1;
    absent(
      ["actions", index, "procedure", "spellAttackBonus"],
      { kind: "literal", value: 4 },
      source,
    );
    if (id === "stat_block_giant_owl")
      absent(
        ["actions", index, "procedure", "spellSaveDc"],
        { kind: "fixed", dc: 14 },
        "animals.md:2963 prints no DC",
      );
  }
  for (const mutation of mutations) {
    const mutant = structuredClone(root);
    let parent = objectAt(mutant[section]);
    for (const key of mutation.path.slice(0, -1))
      parent = objectAt(parent[key]);
    const key = mutation.path.at(-1)!;
    if (mutation.operation === "add-absent") {
      expect(parent[key]).toBeUndefined();
      parent[key] = mutation.value;
    } else if (mutation.operation === "delete") delete parent[key];
    else parent[key] = changedValue(parent[key]);
    const kind = classification(id, mutation.path.join("."));
    const row: MutationRow = {
      operation: mutation.operation,
      path: `${section}.${mutation.path.join(".")}`,
      source: mutation.source,
      mutantValue: mutation.operation === "delete" ? "<deleted>" : parent[key],
      classification: kind,
      result: "SURVIVED",
    };
    try {
      decode(mutant);
    } catch {
      row.result = "codec-rejected";
      rows.push(row);
      continue;
    }
    if (!isDeepStrictEqual(mutant[section], expected))
      row.result = kind.startsWith("known-incorrect")
        ? "baseline-retention-red"
        : "fidelity-assertion-red";
    rows.push(row);
  }
  const receipt = JSON.stringify({ record: id, rows });
  console.info(receipt);
  const receiptFile = process.env.DND_RECORD_MUTATION_RECEIPT_FILE;
  if (receiptFile !== undefined)
    appendFileSync(
      receiptFile,
      `${receipt}
`,
    );
  expect(rows.filter(({ result }) => result === "SURVIVED")).toEqual([]);
  expect(rows).toHaveLength(mutations.length);
}

test.each(statExpectations)(
  "$0.id: per-path Stat Block mutation receipt ($1)",
  (record, source, expected) => audit(record, "statBlock", expected, source),
);
test.each(expectations)(
  "$0.id: per-path mechanics mutation receipt ($1)",
  (record, source, expected) => audit(record, "mechanics", expected, source),
);
