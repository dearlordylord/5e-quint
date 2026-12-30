import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { existsSync, readFileSync } from "node:fs";

import { Result, Option, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { type UnitId, UnitId as UnitIdSchema } from "@dnd/shared/game-facts";

import spawnedCompanionInput from "../../content/find_familiar.json";
import flyInput from "../../content/fly.json";
import glyphOfWardingInput from "../../content/glyph_of_warding.json";
import hasteInput from "../../content/haste.json";
import hypnoticPatternInput from "../../content/hypnotic_pattern.json";
import magicCircleInput from "../../content/magic_circle.json";
import magicWeaponInput from "../../content/magic_weapon.json";
import meldIntoStoneInput from "../../content/meld_into_stone.json";
import moonbeamInput from "../../content/moonbeam.json";
import phantomSteedInput from "../../content/phantom_steed.json";
import majorImageInput from "../../content/major_image.json";
import phantasmalForceInput from "../../content/phantasmal_force.json";
import shieldOfFaithInput from "../../content/shield_of_faith.json";
import spikeGrowthInput from "../../content/spike_growth.json";
import conjureAnimalsInput from "../../content/conjure_animals.json";
import guardianOfFaithInput from "../../content/guardian_of_faith.json";
import sorcererFontOfMagicInput from "../../content/sorcerer_font_of_magic.json";
import sorcererMetamagicInput from "../../content/sorcerer_metamagic.json";
import magicalCunningInput from "../../content/warlock_magical_cunning.json";
import {
  ActivationPhaseSchema,
  AudibleEffectSchema,
  ClassFeatureRecordSchema,
  ComponentsSchema,
  decodeUnitRecordResult,
  decodeUnitRecordSync,
  EffectAtomSchema,
  FeatherFallMitigationSchema,
  GlyphWardingMechanicsSchema,
  JumpMovementReplacementSchema,
  MagicCircleWardMechanicsSchema,
  OngoingTriggerSchema,
  GrazeMasteryMechanicsSchema,
  OnHitTriggerMechanicsSchema,
  PublishedSrdSurfaceSchema,
  StoneMergeMechanicsSchema,
  TargetSelectionSchema,
} from "./schema.ts";
import {
  allCantripsFromAnyClassSpellList,
  allCantripsFromClassSpellList,
  allLeveledSpellsFromAnyClassSpellList,
  assertSrd521Unit,
  buildUnitCatalog,
  classSpellListForClassName,
  classSpellListForSpellcastingClassRecord,
  classSpellListPreparedSpellLevel,
  defineSrdUnitCollection,
  inspectWeaponMasteryReferenceGraph,
  resolveWeaponMasteryReference,
  srdUnitCollection,
  spellcastingClassRecordForClassName,
} from "./unit-catalog.ts";
import { CREATURE_TYPES } from "./types.ts";
import type { Srd521Unit, SrdUnitCollection } from "./unit-catalog.ts";
import type { StartingEquipmentItemRef, WeaponRecord } from "./types.ts";

const publication = Schema.decodeUnknownSync(
  Schema.toType(PublishedSrdSurfaceSchema),
  STRICT_OBJECT_PARSE_OPTIONS,
)(
  JSON.parse(
    readFileSync(
      new URL("../../publication/srd-surface.json", import.meta.url),
      "utf8",
    ),
  ),
);
const rulesExcerptByUnitId = new Map(
  publication.units.map((unit) => [unit.id, unit.rulesExcerpt]),
);
const publishedRulesExcerpt = (unitId: UnitId): string => {
  const excerpt = rulesExcerptByUnitId.get(unitId);
  expect(excerpt, `Missing published rules excerpt for ${unitId}`).toEqual(
    expect.any(String),
  );
  return excerpt ?? "";
};

const task183ClassFeatureUnitIds = [
  "bard_bardic_inspiration",
  "cleric_divine_order",
  "druid_druidic",
  "druid_primal_order",
  "monk_martial_arts",
  "ranger_favored_enemy",
  "rogue_expertise",
  "rogue_thieves_cant",
  "sorcerer_innate_sorcery",
  "warlock_eldritch_invocations",
  "warlock_pact_magic",
] as const;

const task184WeaponMasteryUnitIds = [
  "barbarian_weapon_mastery",
  "paladin_weapon_mastery",
  "ranger_weapon_mastery",
  "rogue_weapon_mastery",
] as const;

const levelThreeSubclassChoiceUnitIds = [
  "subclass_barbarian_path_of_the_berserker",
  "subclass_bard_college_of_lore",
  "subclass_cleric_life_domain",
  "subclass_druid_circle_of_the_land",
  "subclass_fighter_champion",
  "subclass_monk_warrior_of_the_open_hand",
  "subclass_paladin_oath_of_devotion",
  "subclass_ranger_hunter",
  "subclass_rogue_thief",
  "subclass_sorcerer_draconic_sorcery",
  "subclass_warlock_fiend_patron",
  "subclass_wizard_evoker",
] as const;

const levelThreeClassSpecificMechanicMismatches = [
  {
    unitId: "fighter_remarkable_athlete",
    wrongClassName: "rogue",
  },
  {
    unitId: "monk_open_hand_technique",
    wrongClassName: "paladin",
  },
  {
    unitId: "paladin_sacred_weapon",
    wrongClassName: "rogue",
  },
  {
    unitId: "ranger_hunters_prey",
    wrongClassName: "paladin",
  },
  {
    unitId: "rogue_steady_aim",
    wrongClassName: "wizard",
  },
  {
    unitId: "wizard_potent_cantrip",
    wrongClassName: "paladin",
  },
] as const;

const alterSelfNaturalWeaponGrowthDamageType = {
  kind: "choice_table",
  holeId: "alter_self_natural_weapon_growth",
  label: "natural weapon growth",
  options: [
    { id: "claws", displayName: "claws", damageType: "slashing" },
    { id: "fangs", displayName: "fangs", damageType: "piercing" },
    { id: "horns", displayName: "horns", damageType: "piercing" },
    { id: "hooves", displayName: "hooves", damageType: "bludgeoning" },
  ],
} as const;

const requiredFirstVerticalUnitIds = [
  "class_barbarian",
  "class_bard",
  "class_cleric",
  "class_druid",
  "class_fighter",
  "class_monk",
  "class_paladin",
  "class_ranger",
  "class_rogue",
  "class_sorcerer",
  "class_warlock",
  "class_wizard",
  "background_acolyte",
  "background_criminal",
  "background_sage",
  "background_soldier",
  "species_dragonborn",
  "species_dwarf",
  "species_elf",
  "species_gnome",
  "species_halfling",
  "species_human",
  "species_goliath",
  "species_orc",
  "species_tiefling",
  "fighter_fighting_style",
  "fighter_second_wind",
  "fighter_weapon_mastery",
  "fighter_action_surge",
  "fighter_tactical_mind",
  "fighter_improved_critical",
  "barbarian_danger_sense",
  "barbarian_fast_movement",
  "bard_expertise",
  "bard_jack_of_all_trades",
  ...task183ClassFeatureUnitIds,
  ...task184WeaponMasteryUnitIds,
  "paladin_fighting_style",
  "paladin_paladins_smite",
  "ranger_fighting_style",
  ...levelThreeSubclassChoiceUnitIds,
  "monk_evasion",
  "rogue_evasion",
  "wizard_ritual_adept",
  "wizard_arcane_recovery",
  "wizard_scholar",
  "wizard_ability_score_improvement_l4",
  "wizard_evocation_savant",
  "feat_ability_score_improvement",
  "feat_archery",
  "feat_boon_of_combat_prowess",
  "defense",
  "feat_great_weapon_fighting",
  "feat_grappler",
  "feat_magic_initiate_cleric",
  "feat_magic_initiate_druid",
  "feat_magic_initiate_wizard",
  "feat_savage_attacker",
  "feat_skilled",
  "feat_two_weapon_fighting",
  "mastery_cleave",
  "mastery_sap",
  "orc_adrenaline_rush",
  "orc_darkvision",
  "orc_relentless_endurance",
  "elf_darkvision",
  "species_dragonborn_breath_weapon",
  "species_dragonborn_damage_resistance",
  "species_dragonborn_darkvision",
  "dwarf_darkvision",
  "dwarf_dwarven_resilience",
  "dwarf_dwarven_toughness",
  "species_gnome_darkvision",
  "species_gnome_gnomish_cunning",
  "species_gnome_gnomish_lineage",
  "species_halfling_brave",
  "species_halfling_nimbleness",
  "species_halfling_luck",
  "species_halfling_naturally_stealthy",
  "species_human_resourceful",
  "species_human_skillful",
  "species_human_versatile",
  "species_goliath_powerful_build",
  "species_tiefling_darkvision",
  "fire_bolt",
  "fireball",
  "light",
  "animal_messenger",
  "arcanists_magic_aura",
  "augury",
  "ray_of_frost",
  "detect_evil_and_good",
  "detect_magic",
  "detect_poison_and_disease",
  "detect_thoughts",
  "mage_armor",
  "magic_missile",
  "message",
  "magic_mouth",
  "nondetection",
  "mind_spike",
  "mass_cure_wounds",
  "healing_word",
  "prayer_of_healing",
  "protection_from_energy",
  "protection_from_poison",
  "shield",
  "shatter",
  "silence",
  "shining_smite",
  "see_invisibility",
  "sleep",
  "gaseous_form",
  "spider_climb",
  "suggestion",
  "zone_of_truth",
  "thunderwave",
  "speak_with_dead",
  "eldritch_blast",
  "minor_illusion",
  "sorcerous_burst",
  "calm_emotions",
  "charm_person",
  "command",
  "dissonant_whispers",
  "divination",
  "darkness",
  "darkvision",
  "enhance_ability",
  "enlarge_reduce",
  "enthrall",
  "find_traps",
  "gust_of_wind",
  "haste",
  "expeditious_retreat",
  "feather_fall",
  "jump",
  "knock",
  "levitate",
  "lightning_bolt",
  "locate_animals_or_plants",
  "locate_creature",
  "stone_shape",
  "locate_object",
  "hellish_rebuke",
  "hold_person",
  "invisibility",
  "rope_trick",
  "armor_chain_mail",
  "armor_ring_mail",
  "armor_splint_armor",
  "armor_plate",
  "armor_chain_shirt",
  "armor_hide_armor",
  "armor_scale_mail",
  "armor_padded_armor",
  "armor_half_plate_armor",
  "armor_leather",
  "equipment_shield",
  "weapon_dagger",
  "weapon_greataxe",
  "weapon_light_crossbow",
  "weapon_longsword",
  "weapon_sickle",
  "weapon_spear",
  "weapon_flail",
  "weapon_shortbow",
] as const;

describe("SRD Unit catalog boundary", () => {
  test("projects class spell-list membership through the public catalog readers", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const unitLibrary = result.catalog;
    const fireBolt = UnitIdSchema.make("fire_bolt");
    const acidArrow = UnitIdSchema.make("acid_arrow");
    const fireball = UnitIdSchema.make("fireball");
    const healingWord = UnitIdSchema.make("healing_word");
    const unknownSpell = UnitIdSchema.make("synthetic_unknown_spell");
    const wizardClass = spellcastingClassRecordForClassName({
      unitLibrary,
      className: "wizard",
    });
    expect(wizardClass).toBeDefined();
    if (wizardClass === undefined) return;
    expect(classSpellListForSpellcastingClassRecord(wizardClass)).toEqual(
      classSpellListForClassName({ unitLibrary, className: "wizard" }),
    );

    expect(
      classSpellListPreparedSpellLevel({
        unitLibrary,
        className: "wizard",
        spellId: fireball,
      }),
    ).toBe(3);
    expect(
      classSpellListPreparedSpellLevel({
        unitLibrary,
        className: "fighter",
        spellId: fireball,
      }),
    ).toBeUndefined();
    expect(
      allCantripsFromClassSpellList({
        unitLibrary,
        className: "wizard",
        spellIds: [fireBolt],
      }),
    ).toBe(true);
    expect(
      allCantripsFromClassSpellList({
        unitLibrary,
        className: "wizard",
        spellIds: [acidArrow],
      }),
    ).toBe(false);
    expect(
      allCantripsFromClassSpellList({
        unitLibrary,
        className: "fighter",
        spellIds: [fireBolt],
      }),
    ).toBe(false);
    expect(
      allCantripsFromAnyClassSpellList({
        unitLibrary,
        spellIds: [fireBolt],
      }),
    ).toBe(true);
    expect(
      allCantripsFromAnyClassSpellList({
        unitLibrary,
        spellIds: [unknownSpell],
      }),
    ).toBe(false);
    expect(
      allLeveledSpellsFromAnyClassSpellList({
        unitLibrary,
        spells: [
          { spellId: fireball, spellLevel: 3 },
          { spellId: healingWord, spellLevel: 1 },
        ],
      }),
    ).toBe(true);
    expect(
      allLeveledSpellsFromAnyClassSpellList({
        unitLibrary,
        spells: [{ spellId: fireball, spellLevel: 2 }],
      }),
    ).toBe(false);
  });

  // SRD 5.2.1's lists of level 4 and 5 spells for each class. They leave out
  // the spells with no Surface record yet: Hallucinatory
  // Terrain, Private Sanctum and Secret Chest.
  // A list goes up to the highest Spell Slot of its class's progression, so
  // the Ranger's stops at level 4.
  test.each([
    {
      className: "bard",
      levelFour: [
        "charm_monster",
        "compulsion",
        "confusion",
        "dimension_door",
        "freedom_of_movement",
        "greater_invisibility",
        "locate_creature",
        "phantasmal_killer",
        "polymorph",
      ],
      levelFive: [
        "animate_objects",
        "awaken",
        "dominate_person",
        "dream",
        "geas",
        "greater_restoration",
        "hold_monster",
        "legend_lore",
        "mass_cure_wounds",
        "mislead",
        "modify_memory",
        "planar_binding",
        "raise_dead",
        "scrying",
        "seeming",
        "telepathic_bond",
        "teleportation_circle",
      ],
    },
    {
      className: "druid",
      levelFour: [
        "blight",
        "charm_monster",
        "confusion",
        "conjure_minor_elementals",
        "conjure_woodland_beings",
        "control_water",
        "divination",
        "dominate_beast",
        "fire_shield",
        "freedom_of_movement",
        "giant_insect",
        "ice_storm",
        "locate_creature",
        "polymorph",
        "stone_shape",
        "stoneskin",
        "wall_of_fire",
      ],
      levelFive: [
        "antilife_shell",
        "awaken",
        "commune_with_nature",
        "cone_of_cold",
        "conjure_elemental",
        "contagion",
        "geas",
        "greater_restoration",
        "insect_plague",
        "mass_cure_wounds",
        "planar_binding",
        "reincarnate",
        "scrying",
        "tree_stride",
        "wall_of_stone",
      ],
    },
    {
      className: "ranger",
      levelFour: [
        "conjure_woodland_beings",
        "dominate_beast",
        "freedom_of_movement",
        "locate_creature",
        "stoneskin",
      ],
      levelFive: [],
    },
    {
      className: "sorcerer",
      levelFour: [
        "banishment",
        "blight",
        "charm_monster",
        "confusion",
        "dimension_door",
        "dominate_beast",
        "fire_shield",
        "greater_invisibility",
        "ice_storm",
        "polymorph",
        "stoneskin",
        "vitriolic_sphere",
        "wall_of_fire",
      ],
      levelFive: [
        "animate_objects",
        "arcane_hand",
        "cloudkill",
        "cone_of_cold",
        "creation",
        "dominate_person",
        "hold_monster",
        "insect_plague",
        "seeming",
        "telekinesis",
        "teleportation_circle",
        "wall_of_stone",
      ],
    },
    {
      className: "warlock",
      levelFour: ["banishment", "blight", "charm_monster", "dimension_door"],
      levelFive: [
        "contact_other_plane",
        "dream",
        "hold_monster",
        "mislead",
        "planar_binding",
        "scrying",
        "teleportation_circle",
      ],
    },
    {
      className: "wizard",
      levelFour: [
        "arcane_eye",
        "banishment",
        "black_tentacles",
        "blight",
        "charm_monster",
        "confusion",
        "conjure_minor_elementals",
        "control_water",
        "dimension_door",
        "divination",
        "fabricate",
        "faithful_hound",
        "fire_shield",
        "greater_invisibility",
        "ice_storm",
        "locate_creature",
        "phantasmal_killer",
        "polymorph",
        "resilient_sphere",
        "stone_shape",
        "stoneskin",
        "vitriolic_sphere",
        "wall_of_fire",
      ],
      levelFive: [
        "animate_objects",
        "arcane_hand",
        "cloudkill",
        "cone_of_cold",
        "conjure_elemental",
        "contact_other_plane",
        "creation",
        "dominate_person",
        "dream",
        "geas",
        "hold_monster",
        "legend_lore",
        "mislead",
        "modify_memory",
        "passwall",
        "planar_binding",
        "scrying",
        "seeming",
        "summon_dragon",
        "telekinesis",
        "telepathic_bond",
        "teleportation_circle",
        "wall_of_force",
        "wall_of_stone",
      ],
    },
  ] as const)(
    "gives the $className its level 4 and 5 spells, each one installed",
    ({ className, levelFour, levelFive }) => {
      const result = buildUnitCatalog({ collections: [srdUnitCollection] });
      if (result.tag !== "ok") throw new Error("SRD catalog must compose.");
      const unitLibrary = result.catalog;
      const leveled =
        classSpellListForClassName({ unitLibrary, className })?.leveled ?? [];
      const spellIdsAtLevel = (level: number) =>
        leveled.flatMap(({ spellId, spellLevel }) =>
          spellLevel === level ? [spellId] : [],
        );

      expect(spellIdsAtLevel(4)).toEqual(levelFour);
      expect(spellIdsAtLevel(5)).toEqual(levelFive);
      for (const spellId of [...levelFour, ...levelFive]) {
        expect(unitLibrary.requireUnit(spellId)).toMatchObject({
          kind: "spell",
          id: spellId,
          mechanics: {
            level: leveled.find((spell) => spell.spellId === spellId)
              ?.spellLevel,
          },
        });
      }
    },
  );

  test("installs first-vertical SRD Units into a real catalog", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      for (const unitId of requiredFirstVerticalUnitIds) {
        expect(result.catalog.requireUnit(unitId).id).toBe(unitId);
      }
    }
  });

  test("keeps Haste's restricted extra action and spell-end lethargy explicit", () => {
    const decoded = decodeUnitRecordSync(hasteInput);
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    expect(result.catalog.requireUnit("haste")).toEqual(decoded);

    expect(decoded).toMatchObject({
      id: "haste",
      kind: "spell",
      mechanics: {
        castingTime: { kind: "action" },
        duration: {
          kind: "concentration",
          upTo: { amount: 1, unit: "minute" },
        },
        family: "activation",
        level: 3,
        phases: [
          {
            attachment: {
              value: {
                kind: "target",
                selection: {
                  disposition: "willing",
                  mode: "one",
                  targetKinds: ["creature"],
                  visibility: "caster_can_see",
                },
              },
            },
            effects: [
              {
                denominator: 1,
                kind: "set_speed_ratio",
                numerator: 2,
              },
              {
                delta: { amount: 2, kind: "fixed_number", sign: "+" },
                kind: "modify_ac",
              },
              {
                kind: "modify_roll_advantage",
                mode: "advantage",
                on: ["saving_throw"],
                saveAbilityFilter: ["dex"],
              },
              {
                kind: "grant_extra_action",
                restriction: {
                  actions: [
                    {
                      action: "attack",
                      attackLimit: { count: 1, kind: "attack_count" },
                    },
                    { action: "dash" },
                    { action: "disengage" },
                    { action: "hide" },
                    { action: "utilize" },
                  ],
                  kind: "allow_only",
                },
              },
              {
                condition: "incapacitated",
                duration: "end_of_target_next_turn",
                kind: "effect_end_target_state",
                speed: { feet: 0, kind: "set_speed" },
              },
            ],
            kind: "direct",
          },
        ],
        range: { feet: 30, kind: "point" },
        school: "transmutation",
      },
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Haste",
      },
    });
  });

  test("installs Phantasmal Force with its target, save, illusion, and Study facts", () => {
    const decoded = decodeUnitRecordSync(phantasmalForceInput);
    if (decoded.kind !== "spell") {
      throw new Error("Expected Phantasmal Force to decode as a spell.");
    }
    if (decoded.mechanics.family !== "ongoing_effect") {
      throw new Error("Expected Phantasmal Force to decode as ongoing effect.");
    }
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    expect(result.catalog.requireUnit("phantasmal_force")).toEqual(decoded);

    expect(decoded).toMatchObject({
      id: "phantasmal_force",
      kind: "spell",
      mechanics: {
        attachment: {
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature"],
              visibility: "caster_can_see",
            },
          },
        },
        castingTime: { kind: "action" },
        duration: {
          kind: "concentration",
          upTo: { amount: 1, unit: "minute" },
        },
        family: "ongoing_effect",
        initialPhase: {
          ability: "int",
          kind: "save_gate",
          onFail: {
            channels: ["visual", "sound", "temperature"],
            kind: "create_phantasmal_illusion",
            maxCubeSideFeet: 10,
            perception: "target_only",
            rationalization: "treat_illogical_outcomes_as_real",
          },
        },
        level: 2,
        authoredConditionalMechanics: [
          {
            amount: {
              expr: { dice: 2, dieSize: 8, flat: 0 },
              kind: "fixed",
            },
            choice: "caster_may_deal",
            damageType: "psychic",
            eligibility: {
              feet: 5,
              kind: "target_in_phantasm_area_or_within_feet_of_phantasm",
            },
            kind: "phantasm_damage",
            perceivedAs: "illusion_appropriate",
            source: "dangerous_creature_or_hazard",
            timing: "each_caster_turn",
          },
        ],
        operations: [
          {
            effect: {
              ability: "int",
              kind: "ability_check_gate",
              skill: "investigation",
              onPass: { kind: "end_current_effect" },
            },
            trigger: { kind: "on_creature_studies" },
          },
        ],
        range: { feet: 60, kind: "point" },
        school: "illusion",
      },
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Phantasmal Force",
      },
    });
    expect(decoded.mechanics.operations).toHaveLength(1);
    expect(decoded.mechanics.authoredConditionalMechanics).toHaveLength(1);
    expect(publishedRulesExcerpt(decoded.id)).toContain(
      "While affected by the spell, the target treats the phantasm as if it were real and rationalizes any illogical outcomes",
    );
    expect(publishedRulesExcerpt(decoded.id)).toContain(
      "On each of your turns, such a phantasm can deal 2d8 Psychic damage",
    );
  });

  test("rejects contradictory illusion shapes without dropping Phantasmal Force facts", () => {
    const contradictory: unknown = {
      ...phantasmalForceInput,
      mechanics: {
        ...phantasmalForceInput.mechanics,
        initialPhase: {
          ...phantasmalForceInput.mechanics.initialPhase,
          onFail: {
            ...phantasmalForceInput.mechanics.initialPhase.onFail,
            kind: "create_illusion",
            maxSize: "large",
          },
        },
      },
    };

    expect(Result.isFailure(decodeUnitRecordResult(contradictory))).toBe(true);
  });

  test("installs Major Image with its spot, slot durations, move, and both ways to see through it", () => {
    const decoded = decodeUnitRecordSync(majorImageInput);
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });
    if (result.tag !== "ok") throw new Error("Expected a catalog.");
    expect(result.catalog.requireUnit("major_image")).toEqual(decoded);
    expect(decoded).toMatchObject({
      mechanics: {
        attachment: {
          value: {
            origin: { kind: "visible_point_within_range" },
            shape: { kind: "cube", sideFeet: 20 },
          },
        },
        duration: {
          kind: "slot_tiered",
          base: {
            kind: "concentration",
            upTo: { amount: 10, unit: "minute" },
          },
          tiers: [
            { atSlot: 4, duration: { kind: "permanent", endsOn: ["dispel"] } },
          ],
        },
        operations: [
          { effect: { kind: "create_illusion" } },
          {
            effect: {
              kind: "reposition_attachment",
              destination: { kind: "spot_within_spell_range" },
            },
          },
          {
            trigger: { kind: "on_creature_studies" },
            effect: { onPass: { kind: "creature_discerns_illusion" } },
          },
          {
            trigger: { kind: "on_physical_interaction" },
            effect: { kind: "creature_discerns_illusion" },
          },
        ],
        range: { feet: 120, kind: "point" },
      },
    });
    const excerpt = publishedRulesExcerpt(decoded.id);
    for (const sentence of [
      "The image appears at a spot that you can see within range",
      "Physical interaction with the image reveals it to be an illusion",
      "The spell lasts until dispelled, without requiring Concentration",
    ])
      expect(excerpt).toContain(sentence);
  });

  test("decodes camouflaged-area recognition as table-owned authored facts", () => {
    const decoded = decodeUnitRecordSync(spikeGrowthInput);

    expect(decoded).toMatchObject({
      id: "spike_growth",
      kind: "spell",
      mechanics: {
        family: "ongoing_effect",
        authoredConditionalMechanics: [
          {
            kind: "camouflaged_area_recognition",
            camouflage: "looks_natural",
            eligibility: {
              kind: "unable_to_see_area_when_spell_cast",
            },
            attempt: {
              action: "search",
              check: {
                ability: "wis",
                skillOptions: ["perception", "survival"],
                dc: { kind: "caster_spell_save_dc" },
                onSuccess: {
                  kind: "recognize_hazardous_terrain",
                  timing: "before_entering_area",
                },
              },
            },
          },
        ],
      },
    });
  });

  test("accepts camouflaged-area recognition skills in either authored order", () => {
    const reversed: unknown = {
      ...spikeGrowthInput,
      mechanics: {
        ...spikeGrowthInput.mechanics,
        authoredConditionalMechanics: [
          {
            ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0],
            attempt: {
              ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                .attempt,
              check: {
                ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                  .attempt.check,
                skillOptions: ["survival", "perception"],
              },
            },
          },
        ],
      },
    };

    expect(Result.isSuccess(decodeUnitRecordResult(reversed))).toBe(true);
  });

  test("rejects empty and duplicate camouflaged-area recognition skills", () => {
    const withSkillOptions = (skillOptions: readonly string[]): unknown => ({
      ...spikeGrowthInput,
      mechanics: {
        ...spikeGrowthInput.mechanics,
        authoredConditionalMechanics: [
          {
            ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0],
            attempt: {
              ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                .attempt,
              check: {
                ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                  .attempt.check,
                skillOptions,
              },
            },
          },
        ],
      },
    });

    expect(Result.isFailure(decodeUnitRecordResult(withSkillOptions([])))).toBe(
      true,
    );
    expect(
      Result.isFailure(
        decodeUnitRecordResult(
          withSkillOptions(["perception", "survival", "perception"]),
        ),
      ),
    ).toBe(true);
  });

  test("strictly rejects incomplete or mixed camouflaged-area recognition shapes", () => {
    const incomplete: unknown = {
      ...spikeGrowthInput,
      mechanics: {
        ...spikeGrowthInput.mechanics,
        authoredConditionalMechanics: [
          {
            ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0],
            attempt: {
              ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                .attempt,
              check: {
                ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                  .attempt.check,
                skillOptions: ["perception"],
              },
            },
          },
        ],
      },
    };

    const mixed: unknown = {
      ...spikeGrowthInput,
      mechanics: {
        ...spikeGrowthInput.mechanics,
        authoredConditionalMechanics: [
          {
            ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0],
            source: "dangerous_creature_or_hazard",
          },
        ],
      },
    };

    const missingSuccessfulOutcome: unknown = {
      ...spikeGrowthInput,
      mechanics: {
        ...spikeGrowthInput.mechanics,
        authoredConditionalMechanics: [
          {
            ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0],
            attempt: {
              ...spikeGrowthInput.mechanics.authoredConditionalMechanics[0]
                .attempt,
              check: {
                ability: "wis",
                skillOptions: ["perception", "survival"],
                dc: { kind: "caster_spell_save_dc" },
              },
            },
          },
        ],
      },
    };

    expect(Result.isFailure(decodeUnitRecordResult(incomplete))).toBe(true);
    expect(Result.isFailure(decodeUnitRecordResult(mixed))).toBe(true);
    expect(
      Result.isFailure(decodeUnitRecordResult(missingSuccessfulOutcome)),
    ).toBe(true);
  });

  test("keeps Shield of Faith's creature target and Armor Class bonus explicit", () => {
    const decoded = decodeUnitRecordSync(shieldOfFaithInput);
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    expect(result.catalog.requireUnit("shield_of_faith")).toEqual(decoded);

    expect(decoded).toMatchObject({
      id: "shield_of_faith",
      kind: "spell",
      mechanics: {
        castingTime: { kind: "bonus_action" },
        duration: {
          kind: "concentration",
          upTo: { amount: 10, unit: "minute" },
        },
        family: "activation",
        level: 1,
        phases: [
          {
            attachment: {
              value: {
                kind: "target",
                selection: {
                  mode: "one",
                  targetKinds: ["creature"],
                },
              },
            },
            effects: [
              {
                delta: { dice: 2, dieSize: 1, kind: "fixed_dice", sign: "+" },
                kind: "modify_ac",
              },
            ],
            kind: "direct",
          },
        ],
        range: { feet: 60, kind: "point" },
        school: "abjuration",
      },
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Shield of Faith",
      },
    });
  });

  test("keeps Fireball's SRD object-ignition clause in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const fireball = result.catalog.requireUnit("fireball");

      expect(fireball.kind).toBe("spell");
      if (
        fireball.kind !== "spell" ||
        fireball.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Fireball to be an activation spell.");
      }
      expect(publishedRulesExcerpt(fireball.id)).toContain(
        "Flammable objects in the area that aren't being worn or carried start burning.",
      );
      expect(fireball.mechanics.phases).toMatchObject([
        {
          kind: "save_gate",
          attachment: {
            value: {
              kind: "area",
              origin: { kind: "point_within_range" },
              shape: { kind: "sphere", radiusFeet: 20 },
            },
          },
          ability: "dex",
          onFail: {
            kind: "damage",
            damageType: "fire",
            amount: {
              kind: "linear_per_level",
              axis: "slot",
              base: { dice: 8, dieSize: 6 },
              perLevel: { dice: 1 },
              startingAtLevel: 3,
            },
          },
          onSuccess: { kind: "half_damage" },
        },
        {
          kind: "direct",
          attachment: {
            value: {
              kind: "area",
              origin: { kind: "point_within_range" },
              shape: { kind: "sphere", radiusFeet: 20 },
            },
          },
          effects: [
            {
              kind: "ignite_objects",
              filter: {
                material: "flammable",
                targetRelation: "not_worn_or_carried",
              },
            },
          ],
        },
      ]);
    }
  });

  test("keeps Silence's coupled sound-area Surface atom in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const silence = result.catalog.requireUnit("silence");

      expect(silence.kind).toBe("spell");
      if (
        silence.kind !== "spell" ||
        silence.mechanics.family !== "ongoing_effect"
      ) {
        throw new Error("Expected Silence to be an ongoing-effect spell.");
      }
      expect(silence.mechanics).toMatchObject({
        level: 2,
        school: "illusion",
        castingTime: { kind: "action", ritual: true },
        range: { kind: "point", feet: 120 },
        components: { v: true, s: true, m: false },
        duration: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 10 },
        },
        attachment: {
          value: {
            kind: "area",
            origin: { kind: "point_within_range" },
            shape: { kind: "sphere", radiusFeet: 20 },
          },
        },
        operations: [
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "area_of_silence",
              soundBoundary: "blocks_creation_and_passage",
              appliesWhen: "entirely_inside_area",
              grantsDamageImmunity: "thunder",
              imposesCondition: "deafened",
              preventsSpellComponent: "verbal",
            },
          },
        ],
      });
    }
  });

  test("keeps Suggestion's table-choice Surface facts in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const suggestion = result.catalog.requireUnit("suggestion");

      expect(suggestion.kind).toBe("spell");
      if (
        suggestion.kind !== "spell" ||
        suggestion.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Suggestion to be an activation spell.");
      }
      expect(suggestion.mechanics).toMatchObject({
        level: 2,
        school: "enchantment",
        castingTime: { kind: "action" },
        range: { kind: "point", feet: 30 },
        components: { v: true, s: false, m: "a drop of honey" },
        duration: {
          kind: "concentration",
          upTo: { unit: "hour", amount: 8 },
          earlyEnd: [
            { kind: "target_damaged_by_caster_or_ally" },
            { kind: "target_completes_suggested_activity" },
          ],
        },
        phases: [
          {
            kind: "save_gate",
            attachment: {
              holeId: "suggestion_target",
              label: "target",
              value: {
                kind: "target",
                selection: {
                  mode: "one",
                  targetKinds: ["creature"],
                  visibility: "caster_can_see",
                  comprehension: "hears_and_understands_caster",
                },
              },
            },
            ability: "wis",
            dc: { kind: "caster_spell_save_dc" },
            onFail: {
              kind: "apply_condition",
              condition: "charmed",
              duration: "spell_duration",
            },
            onSuccess: { kind: "none" },
          },
        ],
      });
    }
  });

  test("keeps Zone of Truth's truthfulness Surface facts in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const zoneOfTruth = result.catalog.requireUnit("zone_of_truth");

      expect(zoneOfTruth.kind).toBe("spell");
      if (
        zoneOfTruth.kind !== "spell" ||
        zoneOfTruth.mechanics.family !== "ongoing_effect"
      ) {
        throw new Error(
          "Expected Zone of Truth to be an ongoing-effect spell.",
        );
      }
      expect(zoneOfTruth.mechanics).toMatchObject({
        level: 2,
        school: "enchantment",
        castingTime: { kind: "action" },
        range: { kind: "point", feet: 60 },
        components: { v: true, s: true, m: false },
        duration: {
          kind: "timed",
          value: { unit: "minute", amount: 10 },
        },
        attachment: {
          holeId: "zone_of_truth_sphere",
          value: {
            kind: "area",
            origin: { kind: "point_within_range" },
            shape: { kind: "sphere", radiusFeet: 15 },
          },
        },
        operations: [
          {
            trigger: { kind: "on_creature_starts_turn_in_area" },
            effect: {
              kind: "save_gate",
              ability: "cha",
              dc: { kind: "caster_spell_save_dc" },
              onFail: {
                kind: "composite",
                effects: [
                  {
                    kind: "truthfulness_constraint",
                    prohibitedCommunication: "deliberate_lie",
                    appliesWhile: "in_spell_area",
                    targetAwareness: "aware_of_spell",
                    allowedResponse: "evasive_or_silent_truthful",
                  },
                  { kind: "reveal_save_outcome_to_caster" },
                ],
              },
              onSuccess: { kind: "reveal_save_outcome_to_caster" },
            },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "zone_of_truth_save_per_turn",
            },
          },
          {
            trigger: { kind: "on_creature_enters_area" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "zone_of_truth_save_per_turn",
            },
          },
        ],
      });
    }
  });

  test("installs Acid Arrow with immediate, later, and miss-only damage authored from SRD", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const acidArrow = result.catalog.requireUnit("acid_arrow");
    expect(acidArrow).toMatchObject({
      id: "acid_arrow",
      kind: "spell",
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Acid Arrow",
      },
    });
    if (acidArrow.kind !== "spell") return;
    expect(publishedRulesExcerpt(acidArrow.id)).toContain(
      "4d4 Acid damage and 2d4 Acid damage at the end of its next turn",
    );
    expect(acidArrow.mechanics).toMatchObject({
      family: "activation",
      level: 2,
      school: "evocation",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 90 },
      duration: { kind: "instantaneous" },
    });
    if (acidArrow.mechanics.family !== "activation") return;
    const phase = acidArrow.mechanics.phases[0];
    expect(phase).toMatchObject({
      kind: "attack_roll",
      attackKind: "ranged_spell_attack",
      onHit: [
        {
          kind: "damage",
          damageType: "acid",
          amount: {
            kind: "linear_per_level",
            axis: "slot",
            base: { dice: 4, dieSize: 4 },
            perLevel: { dice: 1 },
            startingAtLevel: 2,
          },
        },
        {
          kind: "damage",
          damageType: "acid",
          amount: {
            kind: "linear_per_level",
            axis: "slot",
            base: { dice: 2, dieSize: 4 },
            perLevel: { dice: 1 },
            startingAtLevel: 2,
          },
          timing: "end_of_next_turn",
        },
      ],
      onMiss: [{ kind: "half_initial_damage_only" }],
    });
  });

  test("installs Dragon's Breath with authored SRD spell facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const dragonsBreath = result.catalog.requireUnit("dragons_breath");

    expect(dragonsBreath).toMatchObject({
      id: "dragons_breath",
      kind: "spell",
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Dragon's Breath",
      },
    });
    expect("evidence" in dragonsBreath).toBe(false);
    if (dragonsBreath.kind !== "spell") return;
    expect(dragonsBreath.mechanics).toMatchObject({
      family: "ongoing_effect",
      level: 2,
      school: "transmutation",
      castingTime: { kind: "bonus_action" },
      range: { kind: "touch" },
      duration: { kind: "concentration", upTo: { amount: 1, unit: "minute" } },
      attachment: {
        kind: "hole",
        holeId: "dragons_breath_target",
        value: {
          kind: "target",
          selection: {
            disposition: "willing",
            mode: "one",
            targetKinds: ["creature"],
          },
        },
      },
      operations: [
        {
          trigger: {
            kind: "on_attached_spends_action",
            cost: { kind: "standard_action", action: "magic" },
          },
          effect: {
            kind: "save_gate",
            attachment: {
              kind: "area",
              origin: { kind: "on_attached_creature" },
              shape: { kind: "cone", lengthFeet: 15 },
            },
            ability: "dex",
            dc: { kind: "caster_spell_save_dc" },
            onFail: {
              kind: "damage",
              damageType: {
                kind: "hole",
                holeId: "dragons_breath_damage_type",
                value: {
                  kind: "choice",
                  options: ["acid", "cold", "fire", "lightning", "poison"],
                },
              },
              amount: {
                kind: "linear_per_level",
                axis: "slot",
                base: { dice: 3, dieSize: 6 },
                perLevel: { dice: 1 },
                startingAtLevel: 2,
              },
            },
            onSuccess: { kind: "half_damage" },
          },
        },
      ],
    });
  });

  test("installs Protection from Energy with chosen Resistance spell facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const protectionFromEnergy = result.catalog.requireUnit(
      "protection_from_energy",
    );

    expect(protectionFromEnergy).toMatchObject({
      id: "protection_from_energy",
      kind: "spell",
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Protection from Energy",
      },
    });
    expect("evidence" in protectionFromEnergy).toBe(false);
    if (protectionFromEnergy.kind !== "spell") return;
    expect(protectionFromEnergy.mechanics).toMatchObject({
      family: "activation",
      level: 3,
      school: "abjuration",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: { v: true, s: true, m: false },
      duration: { kind: "concentration", upTo: { amount: 1, unit: "hour" } },
      phases: [
        {
          kind: "direct",
          attachment: {
            kind: "hole",
            holeId: "protection_from_energy_target",
            value: {
              kind: "target",
              selection: {
                disposition: "willing",
                mode: "one",
                targetKinds: ["creature"],
              },
            },
          },
          effects: [
            {
              kind: "grant_resistance",
              damageType: {
                kind: "hole",
                holeId: "protection_from_energy_damage_type",
                value: {
                  kind: "choice",
                  options: ["acid", "cold", "fire", "lightning", "thunder"],
                },
              },
            },
          ],
        },
      ],
    });
  });

  test("installs Ray of Enfeeblement with authored SRD spell facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const rayOfEnfeeblement = result.catalog.requireUnit("ray_of_enfeeblement");

    expect(rayOfEnfeeblement).toMatchObject({
      id: "ray_of_enfeeblement",
      kind: "spell",
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Ray of Enfeeblement",
      },
    });
    expect("evidence" in rayOfEnfeeblement).toBe(false);
    if (rayOfEnfeeblement.kind !== "spell") return;
    expect(rayOfEnfeeblement.mechanics).toMatchObject({
      family: "activation",
      level: 2,
      school: "necromancy",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 60 },
      duration: { kind: "concentration", upTo: { amount: 1, unit: "minute" } },
      phases: [
        {
          kind: "save_gate",
          ability: "con",
          dc: { kind: "caster_spell_save_dc" },
          attachment: {
            kind: "hole",
            holeId: "ray_of_enfeeblement_target",
            value: {
              kind: "target",
              selection: { mode: "one" },
            },
          },
          onSuccess: {
            kind: "modify_roll_advantage",
            mode: "disadvantage",
            on: ["attack_roll"],
            count: 1,
            expiresOn: { kind: "caster_turn_start" },
          },
          onFail: {
            kind: "composite",
            effects: [
              {
                kind: "modify_roll_advantage",
                mode: "disadvantage",
                on: ["attack_roll", "ability_check", "saving_throw"],
                abilityFilter: ["str"],
              },
              {
                kind: "modify_damage_numeric",
                delta: {
                  kind: "fixed_dice",
                  sign: "-",
                  dice: 1,
                  dieSize: 8,
                },
              },
            ],
          },
          repeatSaves: [
            {
              cadence: "end_of_target_turn",
              onSuccess: "ends_on_target",
            },
          ],
        },
      ],
    });
  });

  test("decodes Alter Self as a self option mode with lossless natural weapon growth facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const alterSelf = result.catalog.requireUnit("alter_self");

    expect(alterSelf.kind).toBe("spell");
    if (alterSelf.kind !== "spell") return;
    expect(alterSelf.mechanics.family).toBe("activation");
    if (alterSelf.mechanics.family !== "activation") return;

    expect(alterSelf.mechanics).toMatchObject({
      level: 2,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "self" },
      components: { v: true, s: true, m: false },
      duration: { kind: "concentration", upTo: { unit: "hour", amount: 1 } },
    });

    expect(alterSelf.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: { kind: "self" },
        mode: {
          label: "Choose an alteration",
          allowsMidDurationSwitchAs: "magic_action",
          options: [
            {
              id: "aquatic_adaptation",
              displayName: "Aquatic Adaptation",
              effects: [
                { kind: "water_breathing" },
                {
                  kind: "grant_speed",
                  speedKind: "swim",
                  feet: { kind: "walk_speed" },
                },
              ],
            },
            {
              id: "change_appearance",
              displayName: "Change Appearance",
            },
            {
              id: "natural_weapons",
              displayName: "Natural Weapons",
              effects: [
                {
                  kind: "natural_weapons",
                  damageType: alterSelfNaturalWeaponGrowthDamageType,
                  damageDie: 6,
                  replacesAbility: "str",
                  attackRollAbility: "spellcasting",
                  damageRollAbility: "spellcasting",
                },
              ],
            },
          ],
        },
      },
    ]);
  });

  test("rejects lossy Alter Self Natural Weapons placeholders", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const completeNaturalWeapons = {
      kind: "natural_weapons",
      damageType: alterSelfNaturalWeaponGrowthDamageType,
      damageDie: 6,
      replacesAbility: "str",
      attackRollAbility: "spellcasting",
      damageRollAbility: "spellcasting",
    };

    expect(
      Result.isFailure(
        decode({
          ...completeNaturalWeapons,
          damageType: "slashing",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...completeNaturalWeapons,
          damageDie: 8,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...completeNaturalWeapons,
          damageType: {
            ...alterSelfNaturalWeaponGrowthDamageType,
            holeId: "natural_weapon_damage_type",
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "natural_weapons",
          damageType: alterSelfNaturalWeaponGrowthDamageType,
          damageDie: 6,
        }),
      ),
    ).toBe(true);
  });

  test("keeps Prayer of Healing's SRD 5.2.1 rest-healing shell in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const prayerOfHealing = result.catalog.requireUnit("prayer_of_healing");

    expect(prayerOfHealing).toMatchObject({
      kind: "spell",
      mechanics: {
        castingTime: { amount: 10, kind: "minutes", ritual: false },
        duration: { kind: "instantaneous" },
        range: { feet: 30, kind: "point" },
        phases: [
          {
            attachment: {
              value: {
                kind: "target",
                selection: {
                  castingRequirement: {
                    kind: "remain_within_spell_range_for_entire_casting",
                  },
                  count: 5,
                  mode: "choose_up_to",
                  targetKinds: ["creature"],
                },
              },
            },
            effects: [
              {
                amount: {
                  base: { dice: 2, dieSize: 8 },
                  kind: "linear_per_level",
                  perLevel: { dice: 1 },
                  startingAtLevel: 2,
                },
                kind: "heal_hp",
              },
              {
                benefit: "short_rest",
                kind: "grant_rest_benefit",
                target: "target_creature",
              },
              {
                kind: "spell_recipient_rest_lockout",
                resetBy: "target_finishes_long_rest",
                target: "target_creature",
              },
            ],
          },
        ],
      },
    });
    expect(publishedRulesExcerpt(prayerOfHealing.id)).toContain(
      "gain the benefits of a Short Rest",
    );
  });

  test("keeps Levitate's SRD suspension and altitude-control shell in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const levitate = result.catalog.requireUnit("levitate");

    expect(levitate).toMatchObject({
      kind: "spell",
      mechanics: {
        duration: {
          kind: "concentration",
          upTo: { amount: 10, unit: "minute" },
        },
        level: 2,
        phases: [
          {
            ability: "con",
            attachment: {
              value: {
                kind: "target",
                selection: {
                  mode: "one",
                  objectFilter: {
                    targetRelation: "loose",
                    maxWeightPounds: 500,
                  },
                  targetKinds: ["creature", "object"],
                },
              },
            },
            kind: "save_gate",
            onFail: {
              casterAltitudeControl: {
                cost: "magic_action_on_caster_turn",
                maxDistanceFeet: 20,
                targetMustRemainWithinSpellRange: true,
              },
              ending: "float_gently_to_ground_if_aloft",
              initialRiseMaxFeet: 20,
              kind: "levitate_target",
              selfAltitudeControl: { cost: "part_of_move" },
              suspension: "spell_duration",
              targetMovement: {
                allowedBy: "push_or_pull_fixed_object_or_surface_within_reach",
                movementMode: "as_if_climbing",
              },
            },
            saveAppliesIf: "unwilling_creature_target",
          },
        ],
      },
    });
  });

  test("keeps Shatter's SRD save-damage clause in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const shatter = result.catalog.requireUnit("shatter");

      expect(shatter.kind).toBe("spell");
      if (
        shatter.kind !== "spell" ||
        shatter.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Shatter to be an activation spell.");
      }
      expect(publishedRulesExcerpt(shatter.id)).toContain(
        "Each creature in a 10-foot-radius Sphere centered there makes a Constitution saving throw",
      );
      expect(shatter.mechanics.phases).toMatchObject([
        {
          kind: "save_gate",
          attachment: {
            value: {
              kind: "area",
              origin: { kind: "point_within_range" },
              shape: { kind: "sphere", radiusFeet: 10 },
            },
          },
          ability: "con",
          onFail: {
            kind: "damage",
            damageType: "thunder",
            amount: {
              kind: "linear_per_level",
              axis: "slot",
              base: { dice: 3, dieSize: 8 },
              perLevel: { dice: 1 },
              startingAtLevel: 2,
            },
          },
          onSuccess: { kind: "half_damage" },
        },
      ]);
    }
  });

  test("keeps Lightning Bolt's SRD Line save-damage clause in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const lightningBolt = result.catalog.requireUnit("lightning_bolt");

      expect(lightningBolt.kind).toBe("spell");
      if (
        lightningBolt.kind !== "spell" ||
        lightningBolt.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Lightning Bolt to be an activation spell.");
      }
      expect(publishedRulesExcerpt(lightningBolt.id)).toContain(
        "100-foot-long, 5-foot-wide Line",
      );
      expect(lightningBolt.mechanics.phases).toMatchObject([
        {
          kind: "save_gate",
          attachment: {
            kind: "area",
            origin: { kind: "self" },
            shape: { kind: "line", lengthFeet: 100, widthFeet: 5 },
          },
          ability: "dex",
          onFail: {
            kind: "damage",
            damageType: "lightning",
            amount: {
              kind: "linear_per_level",
              axis: "slot",
              base: { dice: 8, dieSize: 6 },
              perLevel: { dice: 1 },
              startingAtLevel: 3,
            },
          },
          onSuccess: { kind: "half_damage" },
        },
      ]);
    }
  });

  test("keeps Shining Smite as an after-hit Radiant damage and illumination spell", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const shiningSmite = result.catalog.requireUnit("shining_smite");

      expect(shiningSmite.kind).toBe("spell");
      if (
        shiningSmite.kind !== "spell" ||
        shiningSmite.mechanics.family !== "ongoing_effect"
      ) {
        throw new Error("Expected Shining Smite to be an ongoing spell.");
      }
      expect(publishedRulesExcerpt(shiningSmite.id)).toContain(
        "Bonus Action, which you take immediately after hitting a creature with a Melee weapon or an Unarmed Strike",
      );
      expect(shiningSmite.mechanics).toMatchObject({
        level: 2,
        castingTime: {
          kind: "bonus_action",
          trigger: {
            kind: "attack_outcome",
            on: "attack_hit",
            filter: {
              anyOf: [
                {
                  attackSource: "weapon",
                  weaponUsage: "melee",
                  target: "creature",
                },
                { attackSource: "unarmed_strike", target: "creature" },
              ],
            },
          },
        },
        range: { kind: "self" },
        duration: {
          kind: "concentration",
          upTo: { amount: 1, unit: "minute" },
        },
        initialPhase: {
          kind: "direct",
          effects: [
            {
              kind: "damage",
              damageType: "radiant",
              amount: {
                kind: "linear_per_level",
                axis: "slot",
                base: { dice: 2, dieSize: 6 },
                perLevel: { dice: 1, dieSize: 6 },
                startingAtLevel: 2,
              },
            },
          ],
        },
        operations: [
          {
            trigger: { kind: "passive" },
            effect: { kind: "emit_bright_illumination", radiusFeet: 5 },
          },
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "modify_roll_advantage",
              mode: "advantage",
              affects: "rolls_against_self",
              on: ["attack_roll"],
            },
          },
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "suppress_condition_benefit",
              condition: "invisible",
            },
          },
        ],
      });
    }
  });

  test("keeps combined, bright-only, and dim-only illumination states distinct", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isSuccess(
        decode({
          kind: "emit_bright_and_dim_illumination",
          brightRadiusFeet: 20,
          dimAdditionalFeet: 20,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "emit_bright_and_dim_illumination",
          brightRadiusFeet: 0,
          dimAdditionalFeet: 10,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "emit_bright_and_dim_illumination",
          brightRadiusFeet: 10,
          dimAdditionalFeet: 0,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isSuccess(
        decode({ kind: "emit_dim_illumination", radiusFeet: 10 }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({ kind: "emit_dim_illumination", radiusFeet: 0 }),
      ),
    ).toBe(true);
    expect(
      Result.isSuccess(
        decode({
          kind: "emit_dim_illumination_until_end_of_caster_next_turn",
          radiusFeet: 10,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "emit_light",
          brightRadiusFeet: 20,
          dimAdditionalFeet: 20,
        }),
      ),
    ).toBe(true);
  });

  test("keeps See Invisibility as a narrow sight override, not Truesight", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const seeInvisibility = result.catalog.requireUnit("see_invisibility");

      expect(seeInvisibility.kind).toBe("spell");
      if (
        seeInvisibility.kind !== "spell" ||
        seeInvisibility.mechanics.family !== "activation"
      ) {
        throw new Error("Expected See Invisibility to be an activation spell.");
      }
      expect(seeInvisibility.mechanics.phases).toMatchObject([
        {
          kind: "direct",
          attachment: { kind: "self" },
          effects: [{ kind: "see_invisible_and_ethereal" }],
        },
      ]);
    }
  });

  test("decodes Darkvision as a timed willing-target sense grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const darkvision = result.catalog.requireUnit("darkvision");

      expect(darkvision.kind).toBe("spell");
      if (
        darkvision.kind !== "spell" ||
        darkvision.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Darkvision to be an activation spell.");
      }
      expect(darkvision.mechanics.level).toBe(2);
      expect(darkvision.mechanics.school).toBe("transmutation");
      expect(darkvision.mechanics.castingTime).toEqual({ kind: "action" });
      expect(darkvision.mechanics.range).toEqual({ kind: "touch" });
      expect(darkvision.mechanics.components).toEqual({
        v: true,
        s: true,
        m: "a dried carrot",
      });
      expect(darkvision.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "hour", amount: 8 },
      });
      expect(darkvision.mechanics.phases).toMatchObject([
        {
          kind: "direct",
          attachment: {
            kind: "hole",
            holeId: "darkvision_target",
            label: "willing target",
            value: {
              kind: "target",
              selection: {
                mode: "one",
                targetKinds: ["creature"],
                disposition: "willing",
              },
            },
          },
          effects: [
            { kind: "grant_sense", sense: "darkvision", rangeFeet: 150 },
          ],
        },
      ]);
    }
  });

  test("keeps Gaseous Form's mist-cloud form facts in the catalog projection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const gaseousForm = result.catalog.requireUnit("gaseous_form");
    expect(gaseousForm.kind).toBe("spell");
    if (
      gaseousForm.kind !== "spell" ||
      gaseousForm.mechanics.family !== "ongoing_effect"
    ) {
      throw new Error("Expected Gaseous Form to be an ongoing-effect spell.");
    }

    expect(gaseousForm.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Gaseous Form",
    });
    expect(gaseousForm.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: { v: true, s: true, m: "a bit of gauze" },
      duration: {
        kind: "concentration",
        upTo: { unit: "hour", amount: 1 },
      },
      attachment: {
        kind: "hole",
        holeId: "gaseous_form_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: {
              kind: "linear",
              base: 1,
              perSlotAboveBase: 1,
              baseLevel: 3,
            },
            targetKinds: ["creature"],
            disposition: "willing",
          },
        },
      },
      operations: [
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "transform_target",
            newForm: {
              kind: "spell_effect_mist_cloud",
              transformedObjects: "worn_and_carried",
              movement: {
                kind: "replace_all_movement_methods",
                speedKind: "fly",
                feet: 10,
                hover: true,
              },
              tableSpatial: {
                creatureSpace: "can_enter_and_occupy_other_creature_space",
                narrowOpenings: "can_pass_through",
                liquids: "treat_as_solid_surfaces",
              },
              passive: {
                damageResistances: ["bludgeoning", "piercing", "slashing"],
                conditionImmunities: ["prone"],
                savingThrowAdvantage: ["str", "dex", "con"],
              },
              activityLimits: {
                communication: "cannot_talk",
                objectManipulation: "cannot_manipulate_objects",
                carriedOrHeldObjects:
                  "cannot_be_dropped_used_or_interacted_with",
                prohibitedActivities: ["attack", "spellcasting"],
              },
            },
            revertTriggers: [
              { kind: "zero_hp" },
              { kind: "dismissed_by_target", action: "magic_action" },
              { kind: "spell_ends" },
            ],
          },
        },
      ],
    });
  });

  test("decodes Glyph of Warding with durable inscription, trigger refinement, and both release branches", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const glyph = result.catalog.requireUnit("glyph_of_warding");
    expect(glyph.kind).toBe("spell");
    if (glyph.kind !== "spell") return;
    expect(glyph.mechanics.family).toBe("glyph_warding");
    if (glyph.mechanics.family !== "glyph_warding") return;

    expect(glyph.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Glyph of Warding",
    });
    expect(glyph.mechanics).toMatchObject({
      level: 3,
      school: "abjuration",
      castingTime: { kind: "hours", amount: 1, ritual: false },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "powdered diamond worth 200+ GP, which the spell consumes",
        materialCostGp: 200,
        materialConsumed: true,
      },
      duration: { kind: "permanent", endsOn: ["dispel"] },
    });

    expect(glyph.mechanics.occurrence).toEqual({
      kind: "durable_glyph_occurrence",
      inscriptionAnchor: {
        chooser: "caster",
        surface: { kind: "surface", inscriptionSite: "on_surface" },
        closeableObject: {
          kind: "closeable_object",
          inscriptionSite: "within_object",
          concealmentMethod: "object_can_be_closed",
        },
      },
      coverage: {
        maxDiameterFeet: 10,
        placement: {
          kind: "table_witnessed_covered_area_on_inscribed_anchor",
          constraint: "within_max_diameter",
        },
      },
      castLocation: { kind: "table_witnessed_cast_location" },
      movementInvalidation: {
        movedSubject: "inscribed_surface_or_object",
        distanceFrom: "cast_location",
        moreThanFeet: 10,
        outcome: "glyph_breaks_spell_ends_without_triggering",
      },
      concealment: {
        visibility: "nearly_imperceptible",
        notice: {
          kind: "wisdom_perception_check",
          ability: "wis",
          skill: "perception",
          dc: { kind: "caster_spell_save_dc" },
          owner: "table_witnessed_glyph_notice",
        },
      },
    });

    expect(glyph.mechanics.trigger).toMatchObject({
      kind: "caster_defined_glyph_trigger",
      setWhen: "glyph_inscribed",
      triggerOccurrence: { kind: "table_witnessed_trigger_occurrence" },
      commonEvents: {
        surface: [
          "touching_glyph",
          "stepping_on_glyph",
          "removing_covering_object",
          "approaching_within_caster_set_distance",
        ],
        closeableObject: ["opening_object", "seeing_glyph"],
      },
      refinement: {
        activationFilter: {
          kind: "creature_type",
          chooser: "caster",
          typeChoice: {
            kind: "choice",
            label: "triggering creature types",
            options: CREATURE_TYPES,
          },
        },
        nonTriggerExclusion: {
          kind: "password_or_other_condition",
          chooser: "caster",
        },
      },
      onTriggered: "spell_ends",
    });

    expect(glyph.mechanics.release.explosiveRune).toEqual({
      kind: "explosive_rune",
      area: { kind: "sphere", radiusFeet: 20, origin: "glyph" },
      save: {
        ability: "dex",
        dc: { kind: "caster_spell_save_dc" },
        onSuccess: { kind: "half_damage" },
      },
      damage: {
        damageType: {
          kind: "hole",
          holeId: "glyph_of_warding_explosive_rune_damage_type",
          label: "explosive rune damage type",
          value: {
            kind: "choice",
            label: "explosive rune damage type",
            options: ["acid", "cold", "fire", "lightning", "thunder"],
          },
        },
        amount: {
          kind: "linear_per_level",
          axis: "slot",
          base: { dice: 5, dieSize: 8 },
          perLevel: { dice: 1 },
          startingAtLevel: 3,
        },
      },
    });
    expect(glyph.mechanics.release.spellGlyph).toEqual({
      kind: "spell_glyph",
      storage: {
        spellAccess: "prepared_spell",
        castAsPartOfCreatingGlyph: true,
        immediateEffect: "none",
        maxStoredSpellLevel: {
          baseMaxLevel: 3,
          upcastMaxLevel: "same_as_cast_slot_level",
        },
        targetShape: [
          { kind: "single_creature_target" },
          { kind: "area_target" },
        ],
      },
      release: {
        when: "glyph_triggered",
        retargeting: {
          singleCreatureSpellTarget: "triggering_creature",
          areaSpellOrigin: "centered_on_triggering_creature",
        },
        hostilePlacement: {
          appliesTo: ["summoned_hostile_creatures", "harmful_objects", "traps"],
          placement: "as_close_as_possible_to_triggering_creature",
          attackTarget: "triggering_creature",
        },
        concentration: {
          ifStoredSpellRequiresConcentration: "lasts_full_duration",
        },
      },
    });
  });

  test("decodes Magic Circle with warded Cylinder, direction choice, crossing gates, and protected-target facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const magicCircle = result.catalog.requireUnit("magic_circle");
    expect(magicCircle.kind).toBe("spell");
    if (magicCircle.kind !== "spell") return;
    expect(magicCircle.mechanics.family).toBe("magic_circle_ward");
    if (magicCircle.mechanics.family !== "magic_circle_ward") return;

    expect(magicCircle.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Magic Circle",
    });
    expect(magicCircle.mechanics).toMatchObject({
      level: 3,
      school: "abjuration",
      castingTime: { kind: "minutes", amount: 1, ritual: false },
      range: { kind: "point", feet: 10 },
      components: {
        v: true,
        s: true,
        m: "salt and powdered silver worth 100+ GP, which the spell consumes",
        materialCostGp: 100,
        materialConsumed: true,
      },
      duration: {
        kind: "timed",
        value: {
          unit: "hour",
          amount: 1,
          upcastTiers: [
            { atSlot: 4, amount: 2 },
            { atSlot: 5, amount: 3 },
            { atSlot: 6, amount: 4 },
            { atSlot: 7, amount: 5 },
            { atSlot: 8, amount: 6 },
            { atSlot: 9, amount: 7 },
          ],
        },
      },
    });

    expect(magicCircle.mechanics.occurrence).toEqual({
      kind: "warded_cylinder_occurrence",
      area: {
        shape: { kind: "cylinder", radiusFeet: 10, heightFeet: 20 },
        origin: {
          kind: "visible_point_on_ground_within_spell_range",
          chooser: "caster",
        },
      },
      runes: {
        appearWhere: "cylinder_intersects_floor_or_other_surface",
      },
      tableSpatial: {
        placement: "table_witnessed_visible_ground_point",
        cylinderMembership: "table_witnessed_cylinder_membership",
        insideProtectedTargets: "table_witnessed_targets_inside_cylinder",
        outsideProtectedTargets: "table_witnessed_targets_outside_cylinder",
        willingNonmagicalEntryAttempt:
          "table_witnessed_willing_nonmagical_entry_attempt",
        nonmagicalExitAttempt: "table_witnessed_nonmagical_exit_attempt",
        teleportationCrossing: "table_witnessed_teleportation_crossing",
        interplanarTravelCrossing:
          "table_witnessed_interplanar_travel_crossing",
      },
    });
    expect(magicCircle.mechanics.affectedCreatureTypes).toEqual({
      kind: "one_or_more_creature_type_choice",
      chooser: "caster",
      label: "affected creature types",
      selection: "one_or_more",
      options: ["celestial", "elemental", "fey", "fiend", "undead"],
    });
    expect(magicCircle.mechanics.direction).toEqual({
      chooser: "caster",
      defaultDirection: {
        kind: "normal",
        affectedCreatureCrossing: {
          blockedCrossing: "willingly_enter_cylinder",
          nonmagicalMeans: "prevented",
          magicalMeans: {
            methods: ["teleportation", "interplanar_travel"],
            ability: "cha",
            dc: { kind: "caster_spell_save_dc" },
          },
        },
        protectedTargets: {
          location: "inside_cylinder",
          effects: {
            attackRollDisadvantage: {
              attacker: "affected_creature",
              target: "protected_target",
              on: ["attack_roll"],
            },
            sourceScopedPrevention: {
              source: "affected_creature",
              possession: "prevented",
              conditions: ["charmed", "frightened"],
            },
          },
        },
      },
      reversedDirection: {
        kind: "reversed",
        affectedCreatureCrossing: {
          blockedCrossing: "leave_cylinder",
          nonmagicalMeans: "prevented",
          magicalMeans: {
            methods: ["teleportation", "interplanar_travel"],
            ability: "cha",
            dc: { kind: "caster_spell_save_dc" },
          },
        },
        protectedTargets: {
          location: "outside_cylinder",
          effects: {
            attackRollDisadvantage: {
              attacker: "affected_creature",
              target: "protected_target",
              on: ["attack_roll"],
            },
            sourceScopedPrevention: {
              source: "affected_creature",
              possession: "prevented",
              conditions: ["charmed", "frightened"],
            },
          },
        },
      },
    });
  });

  test("rejects Magic Circle shapes that lose fixed SRD ward facts", () => {
    const magicCircle = decodeUnitRecordSync(magicCircleInput);
    expect(magicCircle.kind).toBe("spell");
    if (magicCircle.kind !== "spell") return;
    expect(magicCircle.mechanics.family).toBe("magic_circle_ward");
    if (magicCircle.mechanics.family !== "magic_circle_ward") return;

    const decode = Schema.decodeUnknownResult(
      Schema.toType(MagicCircleWardMechanicsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const mechanics = magicCircle.mechanics;

    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          affectedCreatureTypes: {
            ...mechanics.affectedCreatureTypes,
            options: ["fiend"],
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          affectedCreatureTypes: {
            ...mechanics.affectedCreatureTypes,
            options: ["celestial", "elemental", "fey", "fiend", "fiend"],
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          occurrence: {
            ...mechanics.occurrence,
            area: {
              ...mechanics.occurrence.area,
              shape: {
                ...mechanics.occurrence.area.shape,
                heightFeet: 10,
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          direction: {
            ...mechanics.direction,
            defaultDirection: {
              ...mechanics.direction.defaultDirection,
              affectedCreatureCrossing: {
                ...mechanics.direction.defaultDirection
                  .affectedCreatureCrossing,
                blockedCrossing: "enter_cylinder",
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          direction: {
            ...mechanics.direction,
            defaultDirection: {
              ...mechanics.direction.defaultDirection,
              protectedTargets: {
                ...mechanics.direction.defaultDirection.protectedTargets,
                location: "outside_cylinder",
              },
            },
          },
        }),
      ),
    ).toBe(true);
  });

  test("publishes Stone Shape as an instantaneous touch spell with one stone subject", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const stoneShape = result.catalog.requireUnit("stone_shape");

    expect(stoneShape).toMatchObject({
      kind: "spell",
      name: "Stone Shape",
      provenance: { kind: "srd-5.2.1", section: "spells.md#Stone Shape" },
      mechanics: {
        family: "activation",
        level: 4,
        school: "transmutation",
        castingTime: { kind: "action" },
        range: { kind: "touch" },
        components: { v: true, s: true, m: "soft clay" },
        duration: { kind: "instantaneous" },
        phases: [
          {
            kind: "direct",
            attachment: {
              kind: "hole",
              value: {
                kind: "target",
                selection: { mode: "one", targetKinds: ["object", "location"] },
              },
            },
          },
        ],
      },
    });
    expect(publishedRulesExcerpt(stoneShape.id)).toContain(
      "The object you create can have up to two hinges and a latch",
    );
  });

  test("decodes Meld into Stone with stone containment, hidden occupancy, and expulsion facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const meldIntoStone = result.catalog.requireUnit("meld_into_stone");
    expect(meldIntoStone.kind).toBe("spell");
    if (meldIntoStone.kind !== "spell") return;
    expect(meldIntoStone.mechanics.family).toBe("stone_merge");
    if (meldIntoStone.mechanics.family !== "stone_merge") return;

    expect(meldIntoStone.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Meld into Stone",
    });
    expect(meldIntoStone.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action", ritual: true },
      range: { kind: "touch" },
      components: { v: true, s: true, m: false },
      duration: {
        kind: "timed",
        value: { unit: "hour", amount: 8 },
      },
    });
    expect(meldIntoStone.mechanics.target).toEqual({
      kind: "stone_object_or_surface",
      anchor: {
        chooser: "caster",
        object: { kind: "stone_object", material: "stone" },
        surface: { kind: "stone_surface", material: "stone" },
      },
      contact: "caster_must_touch_stone",
      containment: {
        subject: "caster_body_and_equipment",
        requirement: "large_enough_to_fully_contain_subject",
      },
      tableTerrainObject: {
        stoneSize: "table_witnessed_stone_size",
        stoneShape: "table_witnessed_stone_shape",
        stoneMaterial: "table_witnessed_stone_material",
        entryLocation: "table_witnessed_entry_location",
      },
    });
    expect(meldIntoStone.mechanics.occupancy).toEqual({
      kind: "hidden_merged_occupancy",
      subject: "caster_and_equipment",
      state: "merged_with_stone",
      detection: {
        visiblePresence: "none",
        nonmagicalSenses: "not_detectable",
      },
      outsidePerception: {
        sight: "cannot_see_outside_stone",
        hearing: {
          kind: "wisdom_perception_check_disadvantage",
          ability: "wis",
          skill: "perception",
          stimulus: "sounds_outside_stone",
          mode: "disadvantage",
        },
      },
      timeAwareness: "aware_of_passage_of_time",
      selfSpellcasting: {
        target: "self",
        permission: "can_cast_spells_on_self",
      },
      movement: {
        voluntaryExit: {
          cost: { kind: "movement", feet: 5 },
          location: "entry_location",
          outcome: "spell_ends",
        },
        otherwise: "cannot_move",
      },
    });
    expect(meldIntoStone.mechanics.stoneEventResponses).toEqual({
      tableTerrainObject: {
        stoneDamageEvents:
          "table_witnessed_stone_damage_destruction_transmutation_events",
        fitAfterShapeChange: "table_witnessed_fit_after_shape_change",
        closestUnoccupiedSpace:
          "table_witnessed_closest_unoccupied_space_to_entry_location",
      },
      minorPhysicalDamage: {
        trigger: "minor_physical_damage",
        outcome: "no_harm_to_merged_creature",
      },
      partialDestructionOrShapeChange: {
        triggers: ["partial_destruction", "shape_change_no_longer_fits"],
        damage: {
          damageType: "force",
          amount: { kind: "fixed", expr: { dice: 6, dieSize: 6 } },
        },
        expulsion: {
          kind: "stone_merge_expulsion",
          placement: {
            kind: "closest_unoccupied_space_to_entry_location",
            owner: "table_witnessed_closest_unoccupied_space",
          },
          condition: "prone",
        },
      },
      completeDestructionOrTransmutation: {
        triggers: [
          "complete_destruction",
          "transmutation_to_different_substance",
        ],
        damage: {
          damageType: "force",
          amount: {
            kind: "fixed",
            expr: { dice: 0, dieSize: 1, flat: 50 },
          },
        },
        expulsion: {
          kind: "stone_merge_expulsion",
          placement: {
            kind: "closest_unoccupied_space_to_entry_location",
            owner: "table_witnessed_closest_unoccupied_space",
          },
          condition: "prone",
        },
      },
    });
  });

  test("rejects Meld into Stone shapes that lose fixed SRD stone-merge facts", () => {
    const meldIntoStone = decodeUnitRecordSync(meldIntoStoneInput);
    expect(meldIntoStone.kind).toBe("spell");
    if (meldIntoStone.kind !== "spell") return;
    expect(meldIntoStone.mechanics.family).toBe("stone_merge");
    if (meldIntoStone.mechanics.family !== "stone_merge") return;

    const decode = Schema.decodeUnknownResult(
      Schema.toType(StoneMergeMechanicsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const mechanics = meldIntoStone.mechanics;

    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          target: {
            ...mechanics.target,
            containment: {
              ...mechanics.target.containment,
              requirement: "large_enough_to_contain_creature",
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          occupancy: {
            ...mechanics.occupancy,
            outsidePerception: {
              ...mechanics.occupancy.outsidePerception,
              hearing: {
                ...mechanics.occupancy.outsidePerception.hearing,
                mode: "advantage",
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          occupancy: {
            ...mechanics.occupancy,
            movement: {
              ...mechanics.occupancy.movement,
              voluntaryExit: {
                ...mechanics.occupancy.movement.voluntaryExit,
                cost: {
                  ...mechanics.occupancy.movement.voluntaryExit.cost,
                  feet: 10,
                },
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          stoneEventResponses: {
            ...mechanics.stoneEventResponses,
            partialDestructionOrShapeChange: {
              ...mechanics.stoneEventResponses.partialDestructionOrShapeChange,
              damage: {
                ...mechanics.stoneEventResponses.partialDestructionOrShapeChange
                  .damage,
                amount: {
                  ...mechanics.stoneEventResponses
                    .partialDestructionOrShapeChange.damage.amount,
                  expr: {
                    ...mechanics.stoneEventResponses
                      .partialDestructionOrShapeChange.damage.amount.expr,
                    dieSize: 8,
                  },
                },
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          stoneEventResponses: {
            ...mechanics.stoneEventResponses,
            completeDestructionOrTransmutation: {
              ...mechanics.stoneEventResponses
                .completeDestructionOrTransmutation,
              expulsion: {
                ...mechanics.stoneEventResponses
                  .completeDestructionOrTransmutation.expulsion,
                condition: "restrained",
              },
            },
          },
        }),
      ),
    ).toBe(true);
  });

  test("rejects Glyph of Warding shapes that lose fixed SRD branch facts", () => {
    const glyph = decodeUnitRecordSync(glyphOfWardingInput);
    expect(glyph.kind).toBe("spell");
    if (glyph.kind !== "spell") return;
    expect(glyph.mechanics.family).toBe("glyph_warding");
    if (glyph.mechanics.family !== "glyph_warding") return;

    const decode = Schema.decodeUnknownResult(
      Schema.toType(GlyphWardingMechanicsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const mechanics = glyph.mechanics;

    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          occurrence: {
            ...mechanics.occurrence,
            coverage: {
              ...mechanics.occurrence.coverage,
              maxDiameterFeet: 20,
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          release: {
            ...mechanics.release,
            explosiveRune: {
              ...mechanics.release.explosiveRune,
              damage: {
                ...mechanics.release.explosiveRune.damage,
                damageType: {
                  kind: "choice",
                  label: "explosive rune damage type",
                  options: ["acid", "cold", "fire", "lightning", "thunder"],
                },
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          release: {
            ...mechanics.release,
            explosiveRune: {
              ...mechanics.release.explosiveRune,
              damage: {
                ...mechanics.release.explosiveRune.damage,
                damageType: {
                  ...mechanics.release.explosiveRune.damage.damageType,
                  value: {
                    ...mechanics.release.explosiveRune.damage.damageType.value,
                    options: ["fire"],
                  },
                },
              },
            },
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...mechanics,
          release: {
            ...mechanics.release,
            spellGlyph: {
              ...mechanics.release.spellGlyph,
              storage: {
                ...mechanics.release.spellGlyph.storage,
                immediateEffect: "stored_spell_takes_effect_now",
              },
            },
          },
        }),
      ),
    ).toBe(true);
  });

  test("keeps Druid Wild Shape as catalog-only shape-shifting metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const wildShape = result.catalog.requireUnit("druid_wild_shape");

      expect(wildShape.kind).toBe("class_feature");
      if (
        wildShape.kind !== "class_feature" ||
        wildShape.mechanics.family !== "activation"
      ) {
        throw new Error("Expected Wild Shape to be an activation feature.");
      }
      expect(wildShape.className).toBe("druid");
      expect(wildShape.acquiredAtLevel).toBe(2);
      expect(wildShape.mechanics.activationCost).toEqual({
        kind: "bonus_action",
      });
      expect(wildShape.mechanics.resource).toEqual({
        kind: "use_count",
        cap: {
          kind: "threshold_tiers",
          axis: "class",
          base: 2,
          tiers: [
            { atLevel: 6, value: 3 },
            { atLevel: 17, value: 4 },
          ],
        },
      });
      expect(wildShape.mechanics.resetCadence).toEqual({
        kind: "partial_short_full_long",
        shortRestRefill: 1,
      });
      expect(wildShape.mechanics.duration).toEqual({
        kind: "timed",
        value: { kind: "half_class_level_rounded_down_hours" },
      });
      expect(wildShape.mechanics.phases).toMatchObject([
        {
          kind: "direct",
          attachment: { kind: "self" },
          effects: [
            {
              kind: "transform_target",
              actionRestriction: "no_spellcasting",
              newForm: {
                kind: "known_forms_roster",
                creatureType: "beast",
                knownForms: {
                  kind: "class_level_total_choices",
                  levels: [
                    { atLevel: 2, total: 4 },
                    { atLevel: 4, total: 6 },
                    { atLevel: 8, total: 8 },
                  ],
                },
                recommendedFormStatBlockIds: [
                  "stat_block_rat",
                  "stat_block_riding_horse",
                  "stat_block_spider",
                  "stat_block_wolf",
                ],
                knownFormChange: { kind: "long_rest", replacementCount: 1 },
                maxChallengeRating: {
                  kind: "threshold_tiers",
                  axis: "class",
                  base: 0.25,
                  tiers: [
                    { atLevel: 4, value: 0.5 },
                    { atLevel: 8, value: 1 },
                  ],
                },
                flySpeed: { kind: "allowed_at_class_level", atLevel: 8 },
              },
              revertTriggers: [
                { kind: "duration_expires" },
                { kind: "source_used_again" },
                { kind: "condition_active", condition: "incapacitated" },
                { kind: "death" },
                { kind: "dismissed_by_target", action: "bonus_action" },
              ],
            },
            {
              kind: "grant_temp_hp",
              amount: {
                kind: "linear_per_level",
                axis: "class",
                base: { dice: 0, dieSize: 1, flat: 1 },
                perLevel: { flat: 1 },
                startingAtLevel: 1,
              },
            },
          ],
        },
      ]);
    }
  });

  test("keeps Druid Wild Companion as a Find Familiar casting boundary", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const druid = result.catalog.requireUnit("class_druid");
      const wildCompanion = result.catalog.requireUnit("druid_wild_companion");

      expect(druid.kind).toBe("class");
      if (druid.kind !== "class") {
        throw new Error("Expected Druid to be a class record.");
      }
      expect(druid.featureGrants).toEqual(
        expect.arrayContaining([
          { level: 2, unitId: "druid_wild_shape" },
          { level: 2, unitId: "druid_wild_companion" },
        ]),
      );
      expect(druid.spellcasting?.kind).toBe(
        "list_prepared_spellcasting_progression_creation",
      );
      if (
        druid.spellcasting?.kind !==
        "list_prepared_spellcasting_progression_creation"
      ) {
        throw new Error("Expected Druid level-scaled spellcasting facts.");
      }
      expect(druid.spellcasting.spellcastingProgression).toEqual(
        expect.arrayContaining([
          {
            atLevel: 2,
            cantripCount: 2,
            preparedSpellCount: 5,
            spellSlots: [{ spellLevel: 1, count: 3 }],
          },
        ]),
      );

      expect(wildCompanion.kind).toBe("class_feature");
      if (
        wildCompanion.kind !== "class_feature" ||
        wildCompanion.mechanics.family !== "druid_wild_companion_spell_cast"
      ) {
        throw new Error(
          "Expected Wild Companion to be a Druid spell-casting feature.",
        );
      }
      expect(wildCompanion.className).toBe("druid");
      expect(wildCompanion.acquiredAtLevel).toBe(2);
      expect(wildCompanion.mechanics).toEqual({
        family: "druid_wild_companion_spell_cast",
        activationCost: { kind: "standard_action", action: "magic" },
        spellId: "find_familiar",
        spendOptions: [
          { kind: "spell_slot" },
          {
            kind: "one_class_feature_use",
            resourceUnitId: "druid_wild_shape",
          },
        ],
        componentOverride: { material: "not_required" },
        spellModeOverride: {
          kind: "fixed_creature_type_mode_option",
          optionId: "fey",
        },
        familiarDismissal: { kind: "caster_finishes_long_rest" },
      });
    }
  });

  test("keeps first-slice weapon mastery choices on Sap, not Vex", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const selectedWeapons = [
        result.catalog.requireUnit("weapon_longsword"),
        result.catalog.requireUnit("weapon_spear"),
        result.catalog.requireUnit("weapon_flail"),
      ] as readonly WeaponRecord[];

      expect(selectedWeapons.map((weapon) => weapon.masteryUnitId)).toEqual([
        "mastery_sap",
        "mastery_sap",
        "mastery_sap",
      ]);
    }
  });

  test("reports the canonical weapon mastery reference closure", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const weaponRoots = result.catalog
      .listUnits()
      .filter((unit): unit is WeaponRecord => unit.kind === "weapon");

    const graph = inspectWeaponMasteryReferenceGraph({
      weaponRoots,
      unitCatalog: result.catalog,
    });

    expect(weaponRoots).toHaveLength(38);
    expect(
      graph.resolved.map(({ weapon, mastery }) => ({
        weaponUnitId: weapon.id,
        masteryUnitId: mastery.id,
      })),
    ).toEqual([
      { weaponUnitId: "weapon_club", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_dagger", masteryUnitId: "mastery_nick" },
      { weaponUnitId: "weapon_greataxe", masteryUnitId: "mastery_cleave" },
      { weaponUnitId: "weapon_light_crossbow", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_longsword", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_sickle", masteryUnitId: "mastery_nick" },
      { weaponUnitId: "weapon_spear", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_flail", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_shortbow", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_shortsword", masteryUnitId: "mastery_vex" },
      {
        weaponUnitId: "weapon_quarterstaff",
        masteryUnitId: "mastery_topple",
      },
      { weaponUnitId: "weapon_mace", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_morningstar", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_whip", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_sling", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_handaxe", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_rapier", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_javelin", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_dart", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_greatclub", masteryUnitId: "mastery_push" },
      { weaponUnitId: "weapon_trident", masteryUnitId: "mastery_topple" },
      { weaponUnitId: "weapon_war_pick", masteryUnitId: "mastery_sap" },
      { weaponUnitId: "weapon_battleaxe", masteryUnitId: "mastery_topple" },
      { weaponUnitId: "weapon_warhammer", masteryUnitId: "mastery_push" },
      { weaponUnitId: "weapon_light_hammer", masteryUnitId: "mastery_nick" },
      { weaponUnitId: "weapon_glaive", masteryUnitId: "mastery_graze" },
      { weaponUnitId: "weapon_greatsword", masteryUnitId: "mastery_graze" },
      { weaponUnitId: "weapon_halberd", masteryUnitId: "mastery_cleave" },
      { weaponUnitId: "weapon_lance", masteryUnitId: "mastery_topple" },
      { weaponUnitId: "weapon_maul", masteryUnitId: "mastery_topple" },
      { weaponUnitId: "weapon_pike", masteryUnitId: "mastery_push" },
      { weaponUnitId: "weapon_scimitar", masteryUnitId: "mastery_nick" },
      { weaponUnitId: "weapon_hand_crossbow", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_heavy_crossbow", masteryUnitId: "mastery_push" },
      { weaponUnitId: "weapon_longbow", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_musket", masteryUnitId: "mastery_slow" },
      { weaponUnitId: "weapon_pistol", masteryUnitId: "mastery_vex" },
      { weaponUnitId: "weapon_blowgun", masteryUnitId: "mastery_vex" },
    ]);
    expect(graph.issues).toEqual([]);
  });

  test("returns the matched weapon with its narrowed mastery record", () => {
    const catalogResult = buildUnitCatalog({
      collections: [srdUnitCollection],
    });

    expect(catalogResult.tag).toBe("ok");
    if (catalogResult.tag !== "ok") return;
    const weapon = catalogResult.catalog.requireUnit("weapon_longsword");
    if (weapon.kind !== "weapon") {
      throw new Error("Expected canonical weapon fixture.");
    }
    const result = resolveWeaponMasteryReference(weapon, catalogResult.catalog);

    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isFailure(result)) return;
    expect(result.success).toEqual({
      weapon,
      mastery: catalogResult.catalog.requireUnit("mastery_sap"),
    });
  });

  test("reports a wrong-kind weapon mastery target at its rooted mechanics path", () => {
    const weapon = srdUnitCollection.units.find(
      (unit) => unit.id === "weapon_longsword",
    );
    const armor = srdUnitCollection.units.find(
      (unit) => unit.id === "armor_chain_mail",
    );
    if (weapon === undefined || armor === undefined) {
      throw new Error("Expected canonical weapon and armor fixtures.");
    }

    const wrongKindWeapon = assertSrd521Unit(
      decodeUnitRecordSync({ ...weapon, masteryUnitId: armor.id }),
    );
    const catalogResult = buildUnitCatalog({
      collections: [
        defineSrdUnitCollection({ units: [wrongKindWeapon, armor] }),
      ],
    });

    expect(catalogResult.tag).toBe("ok");
    if (catalogResult.tag !== "ok" || wrongKindWeapon.kind !== "weapon") {
      return;
    }
    const result = resolveWeaponMasteryReference(
      wrongKindWeapon,
      catalogResult.catalog,
    );

    expect(Result.isFailure(result)).toBe(true);
    if (Result.isSuccess(result)) return;
    expect(result.failure).toEqual({
      tag: "wrongKind",
      root: { kind: "unit", id: "weapon_longsword" },
      mechanicsPath: {
        family: "unit",
        nodes: [
          { kind: "singleton", role: "recordMechanics" },
          { kind: "singleton", role: "reference" },
        ],
      },
      fieldPath: "masteryUnitId",
      masteryUnitId: "armor_chain_mail",
      actualKind: "armor",
    });
  });

  test("decodes Command as a closed next-turn option surface", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const command = result.catalog.requireUnit("command");
      expect(command.kind).toBe("spell");
      if (command.kind !== "spell") return;
      expect(command.mechanics.family).toBe("activation");
      if (command.mechanics.family !== "activation") return;

      const phase = command.mechanics.phases[0];
      expect(phase?.kind).toBe("save_gate");
      if (phase?.kind !== "save_gate") return;

      expect(phase.onFail).toEqual({
        kind: "compelled_target_next_turn",
        execution: "target_next_turn",
        options: {
          approach: {
            route: "shortest_direct_to_caster",
            endsTurnWhenWithinFeet: 5,
          },
          drop: { objectSet: "held_objects", afterward: "end_turn" },
          flee: {
            direction: "away_from_caster",
            means: "fastest_available",
            duration: "target_turn",
          },
          grovel: { condition: "prone", afterward: "end_turn" },
          halt: {
            movement: "none",
            action: "none",
            bonusAction: "none",
            duration: "target_turn",
          },
        },
      });
      expect(phase.attachment.kind).toBe("hole");
      if (phase.attachment.kind !== "hole") return;
      expect(phase.attachment.value.kind).toBe("target");
      if (phase.attachment.value.kind !== "target") return;

      expect(phase.attachment.value).toEqual({
        kind: "target",
        selection: {
          mode: "choose_up_to",
          count: {
            kind: "linear",
            base: 1,
            perSlotAboveBase: 1,
            baseLevel: 1,
          },
          targetKinds: ["creature"],
          visibility: "caster_can_see",
        },
      });
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(
            Schema.toType(TargetSelectionSchema),
            STRICT_OBJECT_PARSE_OPTIONS,
          )({
            ...phase.attachment.value.selection,
            visibility: "target_can_see",
          }),
        ),
      ).toBe(true);
    }
  });

  test("decodes Fog Cloud as a slot-scaled Heavily Obscured fog Sphere", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const fogCloud = result.catalog.requireUnit("fog_cloud");
      expect(fogCloud.kind).toBe("spell");
      if (fogCloud.kind !== "spell") return;
      expect(fogCloud.mechanics.family).toBe("ongoing_effect");
      if (fogCloud.mechanics.family !== "ongoing_effect") return;

      expect(fogCloud.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "hour", amount: 1 },
        earlyEnd: [{ kind: "area_dispersed_by_strong_wind" }],
      });
      expect(fogCloud.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "fog_cloud_point",
        label: "fog origin point",
        value: {
          kind: "area",
          shape: {
            kind: "sphere",
            radiusFeet: {
              kind: "linear_per_level",
              axis: "slot",
              base: 20,
              perLevel: 20,
              startingAtLevel: 1,
            },
          },
          origin: { kind: "point_within_range" },
        },
      });
      expect(fogCloud.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: { kind: "area_is_heavily_obscured" },
        },
      ]);
    }
  });

  test("keeps Web's SRD area hazard shape as executable Surface facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const web = result.catalog.requireUnit("web");

    expect(web.kind).toBe("spell");
    if (web.kind !== "spell") return;
    expect(web.mechanics.family).toBe("ongoing_effect");
    if (web.mechanics.family !== "ongoing_effect") return;

    expect(web.mechanics).toMatchObject({
      level: 2,
      school: "conjuration",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 60 },
      components: { v: true, s: true, m: "a bit of spiderweb" },
      duration: { kind: "concentration", upTo: { unit: "hour", amount: 1 } },
      attachment: {
        kind: "hole",
        holeId: "web_point",
        label: "spell origin point",
        value: {
          kind: "area",
          shape: { kind: "cube", sideFeet: 20 },
          origin: { kind: "point_within_range" },
        },
      },
    });
    expect(web.mechanics.operations).toEqual([
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_difficult_terrain" },
      },
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_lightly_obscured" },
      },
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "area_anchor_or_layering_requirement",
          anchor: { kind: "between_solid_masses", count: 2 },
          layering: {
            kind: "across_surface",
            surfaces: ["floor", "wall", "ceiling"],
            flatSurfaceDepthFeet: 5,
          },
          unmetOutcome: {
            kind: "collapse_and_end_effect",
            timing: "start_of_caster_next_turn",
          },
        },
      },
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "area_section_burns_away",
          section: { kind: "cube", sideFeet: 5 },
          exposure: "fire",
          burnsAwayAfter: { unit: "round", amount: 1 },
          creatureStartsTurnInFireDamage: {
            damageType: "fire",
            amount: { kind: "fixed", expr: { dice: 2, dieSize: 4 } },
          },
        },
      },
      {
        trigger: { kind: "on_creature_enters_area" },
        usageLimit: { kind: "once_per_turn" },
        effect: {
          kind: "save_gate",
          ability: "dex",
          dc: { kind: "caster_spell_save_dc" },
          onFail: {
            kind: "apply_condition_while_in_area_or_until_escape",
            condition: "restrained",
          },
          onSuccess: { kind: "none" },
        },
      },
      {
        trigger: { kind: "on_creature_starts_turn_in_area" },
        effect: {
          kind: "save_gate",
          ability: "dex",
          dc: { kind: "caster_spell_save_dc" },
          onFail: {
            kind: "apply_condition_while_in_area_or_until_escape",
            condition: "restrained",
          },
          onSuccess: { kind: "none" },
        },
      },
      {
        trigger: {
          kind: "on_affected_creature_spends_action",
          cost: { kind: "action" },
        },
        predicate: { kind: "has_condition", condition: "restrained" },
        effect: {
          kind: "ability_check_gate",
          ability: "str",
          skill: "athletics",
          dc: { kind: "caster_spell_save_dc" },
          onPass: { kind: "remove_condition", condition: "restrained" },
        },
      },
    ]);
  });

  test("decodes Darkness as a Concentration point-origin magical Darkness Sphere", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const darkness = result.catalog.requireUnit("darkness");
      expect(darkness.kind).toBe("spell");
      if (darkness.kind !== "spell") return;
      expect(darkness.mechanics.family).toBe("ongoing_effect");
      if (darkness.mechanics.family !== "ongoing_effect") return;

      expect(darkness.mechanics.level).toBe(2);
      expect(darkness.mechanics.castingTime).toEqual({ kind: "action" });
      expect(darkness.mechanics.range).toEqual({
        kind: "point",
        feet: 60,
      });
      expect(darkness.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      });
      expect(darkness.mechanics.components).toEqual({
        v: true,
        s: false,
        m: "bat fur and a piece of coal",
      });
      expect(darkness.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "darkness_point",
        label: "spell origin point",
        value: {
          kind: "area",
          shape: { kind: "sphere", radiusFeet: 15 },
          origin: { kind: "point_within_range" },
        },
      });
      expect(darkness.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: { kind: "area_is_magical_darkness" },
        },
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "end_overlapping_spell_created_bright_or_dim_light",
            maxSpellLevel: 2,
          },
        },
      ]);
    }
  });

  test("decodes Daylight as sunlight from a point or an object", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    expect(result.catalog.requireUnit("daylight")).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "ongoing_effect",
        level: 3,
        castingTime: { kind: "action" },
        range: { kind: "point", feet: 60 },
        duration: { kind: "timed", value: { unit: "hour", amount: 1 } },
        components: { v: true, s: true, m: false },
        attachment: {
          kind: "hole",
          value: {
            kind: "area",
            shape: { kind: "sphere", radiusFeet: 60 },
            origin: {
              kind: "point_or_object_within_range",
              objectTargetRelation: "not_worn_or_carried",
            },
          },
        },
        operations: [
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "emit_bright_and_dim_illumination",
              brightRadiusFeet: 60,
              dimAdditionalFeet: 60,
              sunlight: true,
            },
          },
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "end_overlapping_spell_created_darkness",
              maxSpellLevel: 3,
            },
          },
        ],
      },
    });
  });

  test("decodes Moonbeam with lossless Dim Light source fact, shared per-turn save limiter, and conditional shape-shift rider", () => {
    const moonbeam = decodeUnitRecordSync(moonbeamInput);
    expect(moonbeam.kind).toBe("spell");
    if (moonbeam.kind !== "spell") return;
    expect(moonbeam.mechanics.family).toBe("ongoing_effect");
    if (moonbeam.mechanics.family !== "ongoing_effect") return;

    // Dim Light is the source-level illumination fact (not derived area_is_lightly_obscured).
    // Consumers derive Lightly Obscured from it per UBIQUITOUS_LANGUAGE.
    expect(moonbeam.mechanics.operations[0]).toEqual({
      trigger: { kind: "passive" },
      effect: { kind: "area_emits_dim_light" },
    });

    // Movement is only available on later turns.
    // RAW: "you can take a Magic action on later turns to move the Cylinder up to 60 feet."
    expect(moonbeam.mechanics.operations[1]).toMatchObject({
      trigger: {
        kind: "on_caster_spends_action",
        laterTurnsOnly: true,
      },
      effect: { kind: "reposition_attachment", maxMoveFeet: 60 },
    });

    // All four save triggers (appearance + 3 recurring) share one per-turn window per creature.
    // RAW: "A creature makes this save only once per turn" spans all four triggers.
    const saveOps = moonbeam.mechanics.operations.filter(
      (op) => op.usageLimit !== undefined,
    );
    expect(saveOps).toHaveLength(3);
    for (const op of saveOps) {
      expect(op.usageLimit).toEqual({
        kind: "once_per_turn",
        limitGroup: "moonbeam_save_per_turn",
      });
    }

    // Shape-shift rider is gated on the target being shape-shifted.
    // RAW: "if the creature is shape-shifted … it reverts to its true form
    //  and can't shape-shift until it leaves the Cylinder."
    const shapeShiftOnFail = {
      kind: "composite",
      effects: expect.arrayContaining([
        {
          kind: "revert_shape_shift_to_true_form",
          onlyIfTargetIsShapeShifted: true,
        },
        {
          kind: "suppress_shape_shifting_while_in_area",
          onlyIfTargetIsShapeShifted: true,
        },
      ]),
    };

    // Initial save (when the Cylinder appears) participates in the same once-per-turn
    // limiter group so a creature already in the area on cast turn cannot save again
    // via a recurring trigger on the same turn.
    // RAW: "When the Cylinder appears, each creature in it makes a Constitution saving throw"
    // and "A creature makes this save only once per turn."
    expect(moonbeam.mechanics.initialPhase).toMatchObject({
      kind: "save_gate",
      onFail: shapeShiftOnFail,
      usageLimit: {
        kind: "once_per_turn",
        limitGroup: "moonbeam_save_per_turn",
      },
    });

    // All three recurring save triggers (creature-ends-turn-in-area, creature-entry,
    // area-moves-into-creature-space) also carry the shape-shift rider.
    for (const op of saveOps) {
      expect(op.effect).toMatchObject({
        kind: "save_gate",
        onFail: shapeShiftOnFail,
      });
    }
  });

  test("decodes Guardian of Faith with its guardian, enemy triggers, shared limiter, fixed damage and total", () => {
    const guardianOfFaith = decodeUnitRecordSync(guardianOfFaithInput);
    expect(guardianOfFaith.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Guardian of Faith",
    });
    const save = {
      effect: {
        kind: "save_gate",
        ability: "dex",
        dc: { kind: "caster_spell_save_dc" },
        onFail: {
          kind: "damage",
          damageType: "radiant",
          amount: { kind: "fixed", expr: { dice: 0, dieSize: 1, flat: 20 } },
        },
        onSuccess: { kind: "half_damage" },
      },
      usageLimit: {
        kind: "once_per_turn",
        limitGroup: "guardian_of_faith_save",
      },
    };
    expect(guardianOfFaith).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "ongoing_effect",
        level: 4,
        school: "conjuration",
        castingTime: { kind: "action" },
        range: { kind: "point", feet: 30 },
        components: { v: true, s: false, m: false },
        duration: {
          kind: "timed",
          value: { unit: "hour", amount: 8 },
          earlyEnd: [{ kind: "spell_has_dealt_total_damage", amount: 60 }],
        },
        attachment: {
          kind: "hole",
          value: {
            kind: "spell_spatial_manifestation",
            manifestation: {
              creatureSize: "large",
              appearance: "spectral_guardian",
              form: "appropriate_for_caster_deity_or_pantheon",
              occupancy: "occupies_its_space",
              durability: "invulnerable",
              motion: "hovers",
            },
            placement: {
              kind: "visible_unoccupied_space_within_range",
              chooser: "caster",
            },
          },
        },
        operations: [
          {
            trigger: {
              kind: "on_creature_enters_distance_of_spatial_manifestation",
              distanceFeet: 10,
              creatureDispositionFilter: "hostile_to_source",
            },
            ...save,
          },
          {
            trigger: {
              kind: "on_creature_starts_turn_within_distance_of_spatial_manifestation",
              distanceFeet: 10,
              creatureDispositionFilter: "hostile_to_source",
            },
            ...save,
          },
        ],
      },
    });
  });

  test("decodes Conjure Animals with pack occurrence, movement, proximity, optional save, shared limiter, and slot scaling", () => {
    const conjureAnimals = decodeUnitRecordSync(conjureAnimalsInput);
    expect(conjureAnimals.kind).toBe("spell");
    if (conjureAnimals.kind !== "spell") return;
    expect(conjureAnimals.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Conjure Animals",
    });
    expect(conjureAnimals.mechanics.family).toBe("ongoing_effect");
    if (conjureAnimals.mechanics.family !== "ongoing_effect") return;

    expect(conjureAnimals.mechanics.attachment).toEqual({
      kind: "hole",
      holeId: "conjure_animals_pack",
      label: "Large spectral intangible animal pack",
      value: {
        kind: "spell_spatial_manifestation",
        manifestation: {
          creatureSize: "large",
          appearance: "spectral_animals_pack",
          tangibility: "intangible",
          formChoice: { chooser: "caster", domain: "animal_form" },
        },
        placement: {
          kind: "visible_unoccupied_space_within_range",
          chooser: "caster",
        },
      },
    });

    const [strengthAdvantage, reposition, ...saveOps] =
      conjureAnimals.mechanics.operations;
    expect(strengthAdvantage).toEqual({
      trigger: { kind: "passive" },
      predicate: { kind: "caster_within_feet_of_attachment", feet: 5 },
      effect: {
        kind: "modify_roll_advantage",
        mode: "advantage",
        affects: "self_roll",
        on: ["saving_throw"],
        saveAbilityFilter: ["str"],
      },
    });
    expect(reposition).toEqual({
      trigger: { kind: "on_caster_moves_on_turn" },
      effect: {
        kind: "reposition_attachment",
        maxMoveFeet: 30,
        destination: { kind: "visible_unoccupied_space", chooser: "caster" },
      },
    });

    expect(saveOps.map((op) => op.trigger)).toEqual([
      {
        kind: "on_spatial_manifestation_moves_within_distance_of_creature",
        distanceFeet: 10,
        requiresVisibleCreature: true,
      },
      {
        kind: "on_creature_enters_distance_of_spatial_manifestation",
        distanceFeet: 10,
        requiresVisibleCreature: true,
      },
      {
        kind: "on_creature_ends_turn_within_distance_of_spatial_manifestation",
        distanceFeet: 10,
        requiresVisibleCreature: true,
      },
    ]);

    for (const op of saveOps) {
      expect(op.usageLimit).toEqual({
        kind: "once_per_turn",
        limitGroup: "conjure_animals_save_per_turn",
      });
      expect(op.effect).toMatchObject({
        kind: "save_gate",
        ability: "dex",
        dc: { kind: "caster_spell_save_dc" },
        onSuccess: { kind: "none" },
        saveApplication: { kind: "caster_may_force_target_save" },
        onFail: {
          kind: "damage",
          damageType: "slashing",
          amount: {
            kind: "linear_per_level",
            axis: "slot",
            base: { dice: 3, dieSize: 10 },
            perLevel: { dice: 1 },
            startingAtLevel: 3,
          },
        },
      });
    }
  });

  test("decodes Gust of Wind as a line with push and directional movement cost", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const gustOfWind = result.catalog.requireUnit("gust_of_wind");
      expect(gustOfWind.kind).toBe("spell");
      if (gustOfWind.kind !== "spell") return;
      expect(gustOfWind.mechanics.family).toBe("ongoing_effect");
      if (gustOfWind.mechanics.family !== "ongoing_effect") return;

      expect(gustOfWind.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "gust_of_wind_line",
        label: "gust line",
        value: {
          kind: "area",
          shape: { kind: "line", lengthFeet: 60, widthFeet: 10 },
          origin: { kind: "self" },
        },
      });
      expect(gustOfWind.mechanics.initialPhase).toMatchObject({
        kind: "save_gate",
        ability: "str",
        dc: { kind: "caster_spell_save_dc" },
        onFail: {
          kind: "force_move",
          movementKind: "push",
          originDirection: "away_from_caster",
          distanceFeet: 15,
        },
        onSuccess: { kind: "none" },
      });
      expect(gustOfWind.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: { kind: "area_has_strong_wind" },
        },
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "area_movement_cost_multiplier",
            multiplier: 2,
            appliesTo: "toward_source",
          },
        },
        {
          trigger: { kind: "on_creature_ends_turn_in_area" },
          effect: expect.objectContaining({
            kind: "save_gate",
            ability: "str",
            onFail: expect.objectContaining({
              kind: "force_move",
              distanceFeet: 15,
            }),
          }),
        },
        {
          trigger: {
            kind: "on_caster_spends_action",
            cost: { kind: "bonus_action" },
            laterTurnsOnly: true,
          },
          effect: { kind: "reposition_attachment" },
        },
      ]);
      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(
            Schema.toType(OngoingTriggerSchema),
            STRICT_OBJECT_PARSE_OPTIONS,
          )({
            kind: "on_caster_spends_action",
            cost: { kind: "bonus_action" },
            laterTurnsOnly: false,
          }),
        ),
      ).toBe(true);
    }
  });

  test("decodes Flaming Sphere as a movable fire sphere hazard", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const flamingSphere = result.catalog.requireUnit("flaming_sphere");
      expect(flamingSphere.kind).toBe("spell");
      if (flamingSphere.kind !== "spell") return;
      expect(flamingSphere.mechanics.family).toBe("ongoing_effect");
      if (flamingSphere.mechanics.family !== "ongoing_effect") return;

      expect(flamingSphere.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      });
      expect(flamingSphere.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "flaming_sphere_area",
        label: "sphere area",
        value: {
          kind: "area",
          shape: { kind: "sphere", radiusFeet: 2.5 },
          origin: { kind: "point_within_range" },
        },
      });
      expect(flamingSphere.mechanics.operations).toEqual([
        {
          trigger: {
            kind: "on_creature_ends_turn_within_distance_of_area",
            distanceFeet: 5,
          },
          effect: expect.objectContaining({
            kind: "save_gate",
            ability: "dex",
            dc: { kind: "caster_spell_save_dc" },
            onSuccess: { kind: "half_damage" },
          }),
        },
        {
          trigger: {
            kind: "on_caster_spends_action",
            cost: { kind: "bonus_action" },
          },
          effect: { kind: "reposition_attachment", maxMoveFeet: 30 },
        },
        {
          trigger: { kind: "on_area_moves_into_creature_space" },
          effect: expect.objectContaining({
            kind: "save_gate",
            ability: "dex",
            dc: { kind: "caster_spell_save_dc" },
            onSuccess: { kind: "half_damage" },
          }),
        },
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "ignite_objects",
            filter: {
              material: "flammable",
              targetRelation: "not_worn_or_carried",
            },
          },
        },
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "emit_bright_and_dim_illumination",
            brightRadiusFeet: 20,
            dimAdditionalFeet: 20,
          },
        },
      ]);
    }
  });

  test("decodes Spare the Dying as zero-HP not-dead Stable lifecycle application", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const spareTheDying = result.catalog.requireUnit("spare_the_dying");
      expect(spareTheDying.kind).toBe("spell");
      if (spareTheDying.kind !== "spell") return;
      expect(spareTheDying.mechanics.family).toBe("activation");
      if (spareTheDying.mechanics.family !== "activation") return;

      expect(spareTheDying.mechanics.range).toEqual({
        kind: "point",
        feet: {
          kind: "threshold_tiers",
          axis: "character",
          base: 15,
          tiers: [
            { atLevel: 5, value: 30 },
            { atLevel: 11, value: 60 },
            { atLevel: 17, value: 120 },
          ],
        },
      });

      const phase = spareTheDying.mechanics.phases[0];
      expect(phase?.kind).toBe("direct");
      if (phase?.kind !== "direct") return;

      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "spare_the_dying_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature"],
            stateFilter: ["zero_hp_not_dead"],
          },
        },
      });
      expect(phase.effects).toEqual([{ kind: "make_stable" }]);
    }
  });

  test("decodes Sanctuary as warded-target targeting interdiction", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const sanctuary = result.catalog.requireUnit("sanctuary");
      expect(sanctuary.kind).toBe("spell");
      if (sanctuary.kind !== "spell") return;
      expect(sanctuary.mechanics.family).toBe("ongoing_effect");
      if (sanctuary.mechanics.family !== "ongoing_effect") return;

      expect(sanctuary.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "minute", amount: 1 },
        earlyEnd: [
          { kind: "target_makes_attack_roll" },
          { kind: "target_casts_spell" },
          { kind: "target_deals_damage" },
        ],
      });
      expect(sanctuary.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "sanctuary_warded_creature",
        label: "warded creature",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature"],
          },
        },
      });
      expect(sanctuary.mechanics.operations).toEqual([
        {
          trigger: {
            kind: "on_attached_targeted",
            targeting: ["attack_roll", "damaging_spell"],
            excludes: "area_of_effect",
          },
          effect: {
            kind: "save_gate",
            ability: "wis",
            dc: { kind: "caster_spell_save_dc" },
            onFail: {
              kind: "choose_new_target_or_lose",
              subject: "triggering_attack_or_spell",
            },
            onSuccess: { kind: "none" },
          },
        },
      ]);
    }
  });

  test("decodes Flame Blade as a spell-created held blade lifecycle", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const flameBlade = result.catalog.requireUnit("flame_blade");
      expect(flameBlade.kind).toBe("spell");
      if (flameBlade.kind !== "spell") return;
      expect(flameBlade.mechanics.family).toBe("ongoing_effect");
      if (flameBlade.mechanics.family !== "ongoing_effect") return;

      expect(flameBlade.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      });
      expect(flameBlade.mechanics.initialPhase).toEqual({
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "spell_created_held_object",
            heldBy: "caster",
            requirements: ["free_hand"],
            disappearsWhen: ["caster_lets_go"],
            reEvoke: {
              cost: { kind: "bonus_action" },
              requirements: ["free_hand"],
            },
          },
        ],
      });
      expect(flameBlade.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          predicate: { kind: "spell_created_held_object_active" },
          effect: {
            kind: "emit_bright_and_dim_illumination",
            brightRadiusFeet: 10,
            dimAdditionalFeet: 10,
          },
        },
        {
          trigger: {
            kind: "on_caster_spends_action",
            cost: { kind: "standard_action", action: "magic" },
          },
          predicate: { kind: "spell_created_held_object_active" },
          effect: {
            kind: "attack_roll",
            attackKind: "melee_spell_attack",
            onHit: [
              {
                kind: "damage",
                damageType: "fire",
                amount: {
                  kind: "linear_per_level",
                  axis: "slot",
                  base: {
                    dice: 3,
                    dieSize: 6,
                    spellcastingMod: true,
                  },
                  perLevel: { dice: 1, dieSize: 6 },
                  startingAtLevel: 2,
                },
              },
            ],
            onMiss: [{ kind: "none" }],
          },
        },
      ]);
    }
  });

  test("decodes Heat Metal as object-contact damage with a drop-or-fallback save", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const heatMetal = result.catalog.requireUnit("heat_metal");
      expect(heatMetal.kind).toBe("spell");
      if (heatMetal.kind !== "spell") return;
      expect(heatMetal.mechanics.family).toBe("ongoing_effect");
      if (heatMetal.mechanics.family !== "ongoing_effect") return;

      const metalObjectAttachment = {
        kind: "hole",
        holeId: "heat_metal_object",
        label: "target object",
        value: {
          kind: "object",
          count: 1,
          filter: {
            material: "metal",
            visibility: "caster_can_see",
            manufactured: true,
          },
        },
      };
      const contactDamage = {
        kind: "object_contact_damage",
        contact: {
          kind: "table_witnessed_physical_contact_with_spell_object",
        },
        damageType: "fire",
        amount: {
          kind: "linear_per_level",
          axis: "slot",
          base: { dice: 2, dieSize: 8 },
          perLevel: { dice: 1 },
          startingAtLevel: 3,
        },
        holdingOrWearingSave: {
          appliesIf: {
            kind: "table_witnessed_holding_or_wearing_spell_object",
          },
          ability: "con",
          dc: { kind: "caster_spell_save_dc" },
          onSuccess: { kind: "none" },
          onFailure: {
            kind: "drop_if_possible_else_disadvantage",
            dropCapabilityWitness: {
              kind: "table_witnessed_drop_capability",
              subject: "damaged_creature",
              object: "spell_object",
            },
            dropResultWitness: {
              kind: "table_witnessed_drop_result",
              subject: "damaged_creature",
              object: "spell_object",
            },
            fallbackWhen: "object_not_dropped",
            fallback: {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              on: ["attack_roll", "ability_check"],
              expiresOn: { kind: "caster_turn_start" },
            },
          },
        },
      };

      expect(heatMetal.mechanics.attachment).toEqual(metalObjectAttachment);
      expect(heatMetal.mechanics.initialPhase).toEqual({
        kind: "direct",
        attachment: metalObjectAttachment,
        effects: [contactDamage],
      });
      expect(heatMetal.mechanics.operations).toEqual([
        {
          trigger: {
            kind: "on_caster_spends_action",
            cost: { kind: "bonus_action" },
            laterTurnsOnly: true,
          },
          predicate: {
            kind: "table_witnessed_attachment_within_spell_range",
          },
          effect: contactDamage,
        },
      ]);
    }
  });

  test("decodes Spiritual Weapon as one later-turn move-and-attack Bonus Action", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const spiritualWeapon = result.catalog.requireUnit("spiritual_weapon");
      expect(spiritualWeapon.kind).toBe("spell");
      if (spiritualWeapon.kind !== "spell") return;
      expect(spiritualWeapon.mechanics.family).toBe("ongoing_effect");
      if (spiritualWeapon.mechanics.family !== "ongoing_effect") return;

      const forceDamage = {
        kind: "damage",
        damageType: "force",
        amount: {
          kind: "linear_per_level",
          axis: "slot",
          base: { dice: 1, dieSize: 8, spellcastingMod: true },
          perLevel: { dice: 1, dieSize: 8 },
          startingAtLevel: 2,
        },
      };
      const targetWithinForceReach = {
        kind: "within_feet_of_attachment",
        attachmentHoleId: "spiritual_weapon_force",
        feet: 5,
      };
      const forceAttackTarget = {
        kind: "hole",
        holeId: "spiritual_weapon_attack_target",
        label: "creature within 5 feet of the force",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature"],
            relativePosition: targetWithinForceReach,
          },
        },
      };

      expect(spiritualWeapon.mechanics.castingTime).toEqual({
        kind: "bonus_action",
      });
      expect(spiritualWeapon.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      });
      expect(spiritualWeapon.mechanics.range).toEqual({
        kind: "point",
        feet: 60,
      });
      expect(spiritualWeapon.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "spiritual_weapon_force",
        label: "spectral force",
        value: {
          kind: "location",
          description: "space within range",
        },
      });
      expect(spiritualWeapon.mechanics.initialPhase).toEqual({
        kind: "attack_roll",
        attachment: forceAttackTarget,
        attackKind: "melee_spell_attack",
        onHit: [forceDamage],
        onMiss: [{ kind: "none" }],
      });
      expect(spiritualWeapon.mechanics.operations).toEqual([
        {
          trigger: {
            kind: "on_caster_spends_action",
            cost: { kind: "bonus_action" },
            laterTurnsOnly: true,
          },
          effect: {
            kind: "composite_ongoing",
            effects: [
              { kind: "reposition_attachment", maxMoveFeet: 20 },
              {
                kind: "attack_roll",
                attachment: forceAttackTarget,
                attackKind: "melee_spell_attack",
                onHit: [forceDamage],
                onMiss: [{ kind: "none" }],
              },
            ],
          },
        },
      ]);
    }
  });

  test("decodes Shillelagh as a held-weapon attack override", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const shillelagh = result.catalog.requireUnit("shillelagh");
      expect(shillelagh.kind).toBe("spell");
      if (shillelagh.kind !== "spell") return;
      expect(shillelagh.mechanics.family).toBe("ongoing_effect");
      if (shillelagh.mechanics.family !== "ongoing_effect") return;

      expect(shillelagh.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "minute", amount: 1 },
        earlyEnd: [
          { kind: "caster_recasts_spell" },
          { kind: "caster_lets_go_of_attached_weapon" },
        ],
      });
      expect(shillelagh.mechanics.attachment).toEqual({
        kind: "held_weapon",
        heldBy: "caster",
        count: 1,
        weaponIds: ["weapon_club", "weapon_quarterstaff"],
      });
      expect(shillelagh.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "override_attached_weapon_attack",
            replacesAbility: "str",
            attackRollAbility: "spellcasting",
            damageRollAbility: "spellcasting",
            attackScope: "melee_attacks_using_attached_weapon",
            damageDie: {
              kind: "threshold_tiers",
              axis: "character",
              base: { dice: 1, dieSize: 8 },
              tiers: [
                { atLevel: 5, override: { dieSize: 10 } },
                { atLevel: 11, override: { dieSize: 12 } },
                { atLevel: 17, override: { dice: 2, dieSize: 6 } },
              ],
            },
            damageTypeChoice: ["force", "weapon_normal"],
          },
        },
      ]);
    }
  });

  test("decodes creature-or-object spell attack targets for Chill Touch, Fire Bolt, and Sorcerous Burst", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const chillTouch = result.catalog.requireUnit("chill_touch");
      expect(chillTouch.kind).toBe("spell");
      if (chillTouch.kind !== "spell") return;
      expect(chillTouch.mechanics.family).toBe("activation");
      if (chillTouch.mechanics.family !== "activation") return;

      const chillTouchPhase = chillTouch.mechanics.phases[0];
      expect(chillTouchPhase?.kind).toBe("attack_roll");
      if (chillTouchPhase?.kind !== "attack_roll") return;

      expect(chillTouchPhase.attachment).toEqual({
        kind: "hole",
        holeId: "chill_touch_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature", "object"],
          },
        },
      });

      const fireBolt = result.catalog.requireUnit("fire_bolt");
      expect(fireBolt.kind).toBe("spell");
      if (fireBolt.kind !== "spell") return;
      expect(fireBolt.mechanics.family).toBe("activation");
      if (fireBolt.mechanics.family !== "activation") return;

      const fireBoltPhase = fireBolt.mechanics.phases[0];
      expect(fireBoltPhase?.kind).toBe("attack_roll");
      if (fireBoltPhase?.kind !== "attack_roll") return;

      expect(fireBoltPhase.attachment).toEqual({
        kind: "hole",
        holeId: "fire_bolt_target",
        label: "fire bolt target",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature", "object"],
          },
        },
      });
      expect(fireBoltPhase.onHit).toEqual([
        {
          kind: "damage",
          damageType: "fire",
          amount: {
            kind: "threshold_tiers",
            axis: "character",
            base: { dice: 1, dieSize: 10 },
            tiers: [
              { atLevel: 5, override: { dice: 2 } },
              { atLevel: 11, override: { dice: 3 } },
              { atLevel: 17, override: { dice: 4 } },
            ],
          },
        },
        {
          kind: "ignite_objects",
          filter: {
            material: "flammable",
            targetRelation: "not_worn_or_carried",
          },
        },
      ]);

      const sorcerousBurst = result.catalog.requireUnit("sorcerous_burst");
      expect(sorcerousBurst.kind).toBe("spell");
      if (sorcerousBurst.kind !== "spell") return;
      expect(sorcerousBurst.mechanics.family).toBe("activation");
      if (sorcerousBurst.mechanics.family !== "activation") return;

      const burstPhase = sorcerousBurst.mechanics.phases[0];
      expect(burstPhase?.kind).toBe("attack_roll");
      if (burstPhase?.kind !== "attack_roll") return;

      expect(burstPhase.attachment).toEqual({
        kind: "hole",
        holeId: "sorcerous_burst_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature", "object"],
          },
        },
      });
      expect(burstPhase.onHit).toEqual([
        {
          kind: "damage",
          damageType: {
            kind: "hole",
            holeId: "sorcerous_burst_damage_type",
            label: "sorcerous damage type",
            value: {
              kind: "choice",
              label: "sorcerous damage type",
              options: [
                "acid",
                "cold",
                "fire",
                "lightning",
                "poison",
                "psychic",
                "thunder",
              ],
            },
          },
          amount: {
            kind: "threshold_tiers_exploding_max_die",
            axis: "character",
            baseDice: 1,
            dieSize: 8,
            tiers: [
              { atLevel: 5, dice: 2 },
              { atLevel: 11, dice: 3 },
              { atLevel: 17, dice: 4 },
            ],
            maxAdditionalDice: "spellcasting_ability_modifier",
          },
        },
      ]);
    }
  });

  test("decodes Hex as a curse with retargeting, attack-hit damage, and chosen-ability check Disadvantage", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const hex = result.catalog.requireUnit("hex");
      expect(hex.kind).toBe("spell");
      if (hex.kind !== "spell") return;
      expect(hex.mechanics.family).toBe("ongoing_effect");
      if (hex.mechanics.family !== "ongoing_effect") return;

      expect(hex.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: {
          unit: "hour",
          amount: 1,
          upcastTiers: [
            { atSlot: 2, amount: 4 },
            { atSlot: 3, amount: 8 },
            { atSlot: 5, amount: 24 },
          ],
        },
      });
      expect(hex.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "hex_cursed_target",
        label: "cursed target",
        value: {
          kind: "mark",
          selection: {
            mode: "one",
            targetKinds: ["creature"],
          },
          isCurse: true,
          transfer: {
            onEvent: { kind: "target_drops_to_0_hp" },
            availability: { kind: "later_turn_after_trigger" },
            cost: { kind: "bonus_action" },
          },
        },
      });
      expect(hex.mechanics.operations).toEqual([
        {
          trigger: { kind: "attack_outcome", on: "attack_hit" },
          effect: {
            kind: "damage",
            damageType: "necrotic",
            amount: {
              kind: "fixed",
              expr: { dice: 1, dieSize: 6 },
            },
          },
        },
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "modify_roll_advantage",
            mode: "disadvantage",
            affects: "self_roll",
            on: ["ability_check"],
            abilityFilter: {
              kind: "hole",
              holeId: "hex_cursed_ability",
              label: "cursed ability",
              value: {
                kind: "choice",
                label: "cursed ability",
                options: ["str", "dex", "con", "int", "wis", "cha"],
              },
            },
          },
        },
      ]);
    }
  });

  test("decodes Bestow Curse as one chosen curse occurrence with slot-tiered duration", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const bestowCurse = result.catalog.requireUnit("bestow_curse");

    expect(bestowCurse.kind).toBe("spell");
    if (bestowCurse.kind !== "spell") return;
    expect(bestowCurse.mechanics.family).toBe("activation");
    if (bestowCurse.mechanics.family !== "activation") return;

    expect(bestowCurse.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Bestow Curse",
    });
    expect(bestowCurse.mechanics).toMatchObject({
      level: 3,
      school: "necromancy",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: { v: true, s: true, m: false },
      duration: {
        kind: "slot_tiered",
        base: {
          kind: "concentration",
          upTo: { unit: "minute", amount: 1 },
        },
        tiers: [
          {
            atSlot: 4,
            duration: {
              kind: "concentration",
              upTo: { unit: "minute", amount: 10 },
            },
          },
          {
            atSlot: 5,
            duration: { kind: "timed", value: { unit: "hour", amount: 8 } },
          },
          {
            atSlot: 7,
            duration: { kind: "timed", value: { unit: "hour", amount: 24 } },
          },
          {
            atSlot: 9,
            duration: { kind: "permanent", endsOn: ["dispel"] },
          },
        ],
      },
    });

    expect(bestowCurse.mechanics.phases).toHaveLength(1);
    const phase = bestowCurse.mechanics.phases[0];
    expect(phase).toMatchObject({
      kind: "save_gate",
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
      attachment: {
        kind: "hole",
        holeId: "bestow_curse_target",
        label: "target",
        value: {
          kind: "target",
          selection: { mode: "one", targetKinds: ["creature"] },
        },
      },
      onSuccess: { kind: "none" },
    });
    if (phase?.kind !== "save_gate") return;
    expect(phase.onFail.kind).toBe("curse_occurrence");
    if (phase.onFail.kind !== "curse_occurrence") return;

    expect(phase.onFail.removal).toEqual({
      kind: "all_curses_affecting_target_end",
      target: "attached_target",
    });
    expect(phase.onFail.options.map((option) => option.id)).toEqual([
      "chosen_ability_disadvantage",
      "caster_targeted_attack_disadvantage",
      "turn_start_wisdom_save_or_dodge",
      "caster_damage_necrotic_rider",
    ]);
    expect(phase.onFail.options).toEqual([
      {
        id: "chosen_ability_disadvantage",
        displayName: "Chosen ability checks and saving throws",
        operations: [
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              affects: "self_roll",
              on: ["ability_check", "saving_throw"],
              abilityFilter: {
                kind: "hole",
                holeId: "bestow_curse_ability",
                label: "cursed ability",
                value: {
                  kind: "choice",
                  label: "cursed ability",
                  options: ["str", "dex", "con", "int", "wis", "cha"],
                },
              },
              saveAbilityFilter: {
                kind: "same_choice_as",
                holeId: "bestow_curse_ability",
              },
            },
          },
        ],
      },
      {
        id: "caster_targeted_attack_disadvantage",
        displayName: "Attack rolls against caster",
        operations: [
          {
            trigger: { kind: "passive" },
            effect: {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              affects: "self_roll",
              on: ["attack_roll"],
              attackRollTarget: "caster",
            },
          },
        ],
      },
      {
        id: "turn_start_wisdom_save_or_dodge",
        displayName: "Start-of-turn Wisdom save or Dodge",
        operations: [
          {
            trigger: { kind: "on_attached_turn_start" },
            effect: {
              kind: "save_gate",
              ability: "wis",
              dc: { kind: "caster_spell_save_dc" },
              onFail: {
                kind: "take_standard_action",
                action: "dodge",
                cost: "included_in_effect",
              },
              onSuccess: { kind: "none" },
            },
          },
        ],
      },
      {
        id: "caster_damage_necrotic_rider",
        displayName: "Caster attack-roll or spell damage rider",
        operations: [
          {
            trigger: {
              kind: "on_caster_deals_damage_to_attachment",
              damageSource: ["attack_roll", "spell"],
            },
            effect: {
              kind: "damage",
              damageType: "necrotic",
              amount: { kind: "fixed", expr: { dice: 1, dieSize: 8 } },
            },
          },
        ],
      },
    ]);
  });

  test("decodes Enhance Ability as chosen-ability Ability Check Advantage with slot-scaled touched targets", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const enhanceAbility = result.catalog.requireUnit("enhance_ability");
      expect(enhanceAbility.kind).toBe("spell");
      if (enhanceAbility.kind !== "spell") return;
      expect(enhanceAbility.mechanics.family).toBe("ongoing_effect");
      if (enhanceAbility.mechanics.family !== "ongoing_effect") return;

      expect(enhanceAbility.mechanics.level).toBe(2);
      expect(enhanceAbility.mechanics.castingTime).toEqual({
        kind: "action",
      });
      expect(enhanceAbility.mechanics.range).toEqual({ kind: "touch" });
      expect(enhanceAbility.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "hour", amount: 1 },
      });
      expect(enhanceAbility.mechanics.attachment).toEqual({
        kind: "hole",
        holeId: "enhance_ability_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: {
              kind: "linear",
              base: 1,
              perSlotAboveBase: 1,
              baseLevel: 2,
            },
            targetKinds: ["creature"],
          },
        },
      });
      expect(enhanceAbility.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "modify_roll_advantage",
            mode: "advantage",
            affects: "self_roll",
            on: ["ability_check"],
            abilityFilter: {
              kind: "per_target_hole",
              holeId: "enhance_ability_chosen_ability",
              label: "chosen ability",
              value: {
                kind: "choice",
                label: "chosen ability",
                options: ["str", "dex", "int", "wis", "cha"],
              },
            },
          },
        },
      ]);
    }
  });

  test("decodes Pass without Trace with its Stealth bonus and movement-trace suppression", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const passWithoutTrace = result.catalog.requireUnit("pass_without_trace");

    expect(passWithoutTrace.kind).toBe("spell");
    if (
      passWithoutTrace.kind !== "spell" ||
      passWithoutTrace.mechanics.family !== "ongoing_effect"
    ) {
      throw new Error("Expected Pass without Trace ongoing-effect mechanics.");
    }
    expect(passWithoutTrace.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Pass without Trace",
    });
    expect(passWithoutTrace.mechanics.attachment).toEqual({
      kind: "area",
      shape: { kind: "emanation", radiusFeet: 30 },
      origin: { kind: "self" },
    });
    expect(passWithoutTrace.mechanics.operations).toEqual([
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "modify_roll_numeric",
          on: ["ability_check"],
          delta: { kind: "fixed_dice", dice: 10, dieSize: 1, sign: "+" },
          skillFilter: { kind: "fixed", skills: ["stealth"] },
        },
      },
      {
        trigger: { kind: "passive" },
        effect: { kind: "suppress_movement_trace" },
      },
    ]);
    expect(publishedRulesExcerpt(passWithoutTrace.id)).toContain(
      "leave no tracks",
    );
  });

  test("decodes Warding Bond as a linked caster-target bond with range-gated benefits and damage sharing", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const wardingBond = result.catalog.requireUnit("warding_bond");
      expect(wardingBond.kind).toBe("spell");
      if (wardingBond.kind !== "spell") return;
      expect(wardingBond.mechanics.family).toBe("ongoing_effect");
      if (wardingBond.mechanics.family !== "ongoing_effect") return;

      expect(wardingBond.mechanics.level).toBe(2);
      expect(wardingBond.mechanics.castingTime).toEqual({
        kind: "action",
      });
      expect(wardingBond.mechanics.range).toEqual({ kind: "touch" });
      expect(wardingBond.mechanics.components.m).toEqual({
        kind: "paired_worn_items",
        itemKind: "ring",
        material: "platinum",
        minimumValueGpEach: 50,
        wornBy: ["caster", "target"],
        requiredFor: "spell_duration",
      });
      expect(wardingBond.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "hour", amount: 1 },
        earlyEnd: [
          { kind: "caster_drops_to_0_hp" },
          { kind: "attached_bond_exceeds_range" },
          { kind: "spell_cast_again_on_connected_creature" },
        ],
      });
      expect(wardingBond.mechanics.attachment).toEqual({
        kind: "caster_target_bond",
        target: {
          kind: "hole",
          holeId: "warding_bond_target",
          label: "willing creature",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature"],
              disposition: "willing",
            },
          },
        },
        range: { kind: "within_feet", feet: 60 },
      });
      expect(wardingBond.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          predicate: { kind: "attached_bond_within_range" },
          effect: {
            kind: "modify_ac",
            delta: { kind: "fixed_dice", dice: 1, dieSize: 1, sign: "+" },
          },
        },
        {
          trigger: { kind: "passive" },
          predicate: { kind: "attached_bond_within_range" },
          effect: {
            kind: "modify_roll_numeric",
            on: ["saving_throw"],
            delta: { kind: "fixed_dice", dice: 1, dieSize: 1, sign: "+" },
          },
        },
        {
          trigger: { kind: "passive" },
          predicate: { kind: "attached_bond_within_range" },
          effect: {
            kind: "grant_resistance",
            damageType: { kind: "all_damage_types" },
          },
        },
        {
          trigger: { kind: "on_attached_damaged" },
          effect: {
            kind: "share_damage_to_caster",
            amount: "same_as_attached_damage_taken",
          },
        },
      ]);
    }
  });

  test("decodes Magic Weapon as an item-attached weapon enhancement", () => {
    const magicWeapon = decodeUnitRecordSync(magicWeaponInput);

    expect(magicWeapon.kind).toBe("spell");
    if (
      magicWeapon.kind !== "spell" ||
      magicWeapon.mechanics.family !== "ongoing_effect"
    ) {
      throw new Error("Expected Magic Weapon to be an ongoing-effect spell.");
    }

    expect(magicWeapon.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Magic Weapon",
    });
    expect(magicWeapon.mechanics.castingTime).toEqual({
      kind: "bonus_action",
    });
    expect(magicWeapon.mechanics.range).toEqual({ kind: "touch" });
    expect(magicWeapon.mechanics.duration).toEqual({
      kind: "timed",
      value: { unit: "hour", amount: 1 },
      earlyEnd: [{ kind: "caster_recasts_spell" }],
    });
    expect(magicWeapon.mechanics.attachment).toEqual({
      kind: "hole",
      holeId: "magic_weapon_object",
      label: "nonmagical weapon",
      value: {
        kind: "object",
        count: 1,
        filter: { objectKind: "weapon", magicality: "nonmagical" },
      },
    });
    expect(magicWeapon.mechanics.operations).toEqual([
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "grant_weapon_attack_enhancement",
          bonus: {
            kind: "threshold_tiers",
            axis: "slot",
            base: 1,
            tiers: [
              { atLevel: 3, value: 2 },
              { atLevel: 6, value: 3 },
            ],
            sign: "+",
          },
        },
      },
    ]);
  });

  test("rejects Magic Weapon enhancement bonuses outside the SRD slot tiers", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const invalidBonuses = [
      { kind: "fixed_number", amount: 1, sign: "+" },
      { kind: "fixed_dice", dice: 1, dieSize: 4, sign: "+" },
      {
        kind: "threshold_tiers",
        axis: "character",
        base: 1,
        tiers: [
          { atLevel: 3, value: 2 },
          { atLevel: 6, value: 3 },
        ],
        sign: "+",
      },
      {
        kind: "threshold_tiers",
        axis: "slot",
        base: 1,
        tiers: [
          { atLevel: 3, value: 2 },
          { atLevel: 5, value: 3 },
        ],
        sign: "+",
      },
      {
        kind: "threshold_tiers",
        axis: "slot",
        base: 1,
        tiers: [
          { atLevel: 3, value: 2 },
          { atLevel: 6, value: 3 },
        ],
        sign: "-",
      },
    ] as const;

    for (const bonus of invalidBonuses) {
      expect(
        Result.isFailure(
          decode({
            kind: "grant_weapon_attack_enhancement",
            bonus,
          }),
        ),
      ).toBe(true);
    }
  });

  test("rejects paired worn material components with duplicated generic material-cost metadata", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(ComponentsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const pairedWornRings = {
      kind: "paired_worn_items",
      itemKind: "ring",
      material: "platinum",
      minimumValueGpEach: 50,
      wornBy: ["caster", "target"],
      requiredFor: "spell_duration",
    };

    expect(
      Result.isSuccess(
        decode({
          v: true,
          s: true,
          m: pairedWornRings,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          v: true,
          s: true,
          m: pairedWornRings,
          materialCostGp: 100,
        }),
      ),
    ).toBe(true);
  });

  test("decodes Enthrall as save-gated Perception penalty over any-number creature targets", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const enthrall = result.catalog.requireUnit("enthrall");
      expect(enthrall.kind).toBe("spell");
      if (enthrall.kind !== "spell") return;
      expect(enthrall.mechanics.family).toBe("activation");
      if (enthrall.mechanics.family !== "activation") return;

      expect(enthrall.mechanics.level).toBe(2);
      expect(enthrall.mechanics.castingTime).toEqual({
        kind: "action",
      });
      expect(enthrall.mechanics.range).toEqual({
        kind: "point",
        feet: 60,
      });
      expect(enthrall.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      });
      expect(enthrall.mechanics.phases).toEqual([
        {
          kind: "save_gate",
          attachment: {
            kind: "hole",
            holeId: "enthrall_targets",
            label: "targets",
            value: {
              kind: "target",
              selection: {
                mode: "any_number",
                targetKinds: ["creature"],
              },
            },
          },
          ability: "wis",
          dc: { kind: "caster_spell_save_dc" },
          onFail: {
            kind: "modify_roll_numeric",
            on: ["ability_check"],
            delta: { kind: "fixed_number", amount: 10, sign: "-" },
            skillFilter: { kind: "fixed", skills: ["perception"] },
          },
          onSuccess: { kind: "none" },
        },
      ]);
    }
  });

  test("decodes Calm Emotions condition branch as Humanoid Sphere condition immunities", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const calmEmotions = result.catalog.requireUnit("calm_emotions");
      expect(calmEmotions.kind).toBe("spell");
      if (calmEmotions.kind !== "spell") return;
      expect(calmEmotions.mechanics.family).toBe("activation");
      if (calmEmotions.mechanics.family !== "activation") return;

      expect(calmEmotions.mechanics.level).toBe(2);
      expect(calmEmotions.mechanics.castingTime).toEqual({ kind: "action" });
      expect(calmEmotions.mechanics.range).toEqual({
        kind: "point",
        feet: 60,
      });
      expect(calmEmotions.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      });
      expect(calmEmotions.mechanics.phases).toEqual([
        {
          kind: "save_gate",
          attachment: {
            kind: "hole",
            holeId: "calm_emotions_sphere",
            label: "spell origin point",
            value: {
              kind: "area",
              shape: { kind: "sphere", radiusFeet: 20 },
              origin: { kind: "point_within_range" },
              selection: {
                mode: "any_number",
                targetKinds: ["creature"],
                typeFilter: ["humanoid"],
              },
            },
          },
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          onFail: {
            kind: "composite",
            effects: [
              {
                kind: "grant_condition_immunity",
                condition: "charmed",
              },
              {
                kind: "grant_condition_immunity",
                condition: "frightened",
              },
            ],
          },
          onSuccess: { kind: "none" },
        },
      ]);
    }
  });

  test("decodes Find Traps as instantaneous trap detection without a target save", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const findTraps = result.catalog.requireUnit("find_traps");
      expect(findTraps.kind).toBe("spell");
      if (findTraps.kind !== "spell") return;
      expect(findTraps.mechanics.family).toBe("activation");
      if (findTraps.mechanics.family !== "activation") return;

      expect(findTraps.mechanics.level).toBe(2);
      expect(findTraps.mechanics.castingTime).toEqual({
        kind: "action",
      });
      expect(findTraps.mechanics.range).toEqual({
        kind: "point",
        feet: 120,
      });
      expect(findTraps.mechanics.duration).toEqual({
        kind: "instantaneous",
      });
      expect(findTraps.mechanics.phases).toEqual([
        {
          kind: "direct",
          attachment: {
            kind: "self",
          },
          effects: [
            {
              kind: "detect",
              property: "traps",
              radiusFeet: 120,
            },
          ],
        },
      ]);
      expect(publishedRulesExcerpt(findTraps.id)).toContain(
        "reveals that a trap is present but not its location",
      );
    }
  });

  test("decodes Detect Thoughts as concentration thought detection", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const detectThoughts = result.catalog.requireUnit("detect_thoughts");

    expect(detectThoughts.kind).toBe("spell");
    if (detectThoughts.kind !== "spell") return;
    expect(detectThoughts.mechanics.family).toBe("activation");
    if (detectThoughts.mechanics.family !== "activation") return;

    expect(detectThoughts.mechanics).toMatchObject({
      level: 2,
      school: "divination",
      castingTime: { kind: "action" },
      range: { kind: "self" },
      components: { v: true, s: true, m: "1 Copper Piece" },
      duration: {
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      },
    });
    expect(detectThoughts.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "detect",
            property: "thoughts",
            radiusFeet: 30,
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(detectThoughts.id)).toContain(
      "the target can take an action on its turn to make an Intelligence (Arcana) check",
    );
  });

  test("decodes Animal Messenger as a CR-gated Tiny Beast courier task", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const animalMessenger = result.catalog.requireUnit("animal_messenger");

    expect(animalMessenger.kind).toBe("spell");
    if (animalMessenger.kind !== "spell") return;
    expect(animalMessenger.mechanics.family).toBe("activation");
    if (animalMessenger.mechanics.family !== "activation") return;

    expect(animalMessenger.mechanics).toMatchObject({
      level: 2,
      school: "enchantment",
      castingTime: { kind: "action", ritual: true },
      range: { kind: "point", feet: 30 },
      components: {
        v: true,
        s: true,
        m: "a morsel of food",
      },
      duration: {
        kind: "timed",
        value: {
          unit: "hour",
          amount: 24,
          upcastTiers: [
            { atSlot: 3, amount: 72 },
            { atSlot: 4, amount: 120 },
            { atSlot: 5, amount: 168 },
            { atSlot: 6, amount: 216 },
            { atSlot: 7, amount: 264 },
            { atSlot: 8, amount: 312 },
            { atSlot: 9, amount: 360 },
          ],
        },
      },
    });
    expect(animalMessenger.mechanics.phases).toEqual([
      {
        kind: "save_gate",
        attachment: {
          kind: "hole",
          holeId: "animal_messenger_target",
          label: "target Tiny Beast",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature"],
              typeFilter: ["beast"],
              creatureSizeFilter: {
                kind: "exact",
                creatureSize: "tiny",
              },
            },
          },
        },
        ability: "cha",
        dc: { kind: "caster_spell_save_dc" },
        autoSuccessIfTarget: {
          kind: "challenge_rating_not_equal",
          challengeRating: 0,
        },
        onFail: {
          kind: "assign_courier_task",
          messenger: "target_beast",
          destination: "caster_specified_visited_location",
          recipient: "caster_specified_general_description",
          message: {
            maxWords: 25,
            delivery: "mimic_caster_communication",
          },
          travel: {
            direction: "toward_destination_for_duration",
            groundMilesPer24Hours: 25,
            flyingMilesPer24Hours: 50,
          },
          onArrival: "deliver_to_described_creature",
          onExpiryBeforeArrival:
            "message_lost_and_beast_returns_to_casting_location",
        },
        onSuccess: { kind: "none" },
      },
    ]);
    expect(publishedRulesExcerpt(animalMessenger.id)).toContain(
      "message is lost, and the Beast returns to where you cast the spell",
    );
  });

  test("decodes Arcanist's Magic Aura as a magical identity mask", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const magicAura = result.catalog.requireUnit("arcanists_magic_aura");

    expect(magicAura.kind).toBe("spell");
    if (magicAura.kind !== "spell") return;
    expect(magicAura.mechanics.family).toBe("activation");
    if (magicAura.mechanics.family !== "activation") return;

    expect(magicAura.mechanics).toMatchObject({
      level: 2,
      school: "illusion",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "a small square of silk",
      },
      duration: {
        kind: "timed",
        value: { unit: "hour", amount: 24 },
        permanentAfter: {
          kind: "repeated_casts",
          cadence: "daily",
          count: 30,
          target: "same_target",
          endsOn: ["dispel"],
        },
      },
    });
    expect(magicAura.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "arcanists_magic_aura_target",
          label: "willing creature or object",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature", "object"],
              creatureDisposition: "willing",
              objectFilter: {
                targetRelation: "not_worn_or_carried",
              },
            },
          },
        },
        effects: [
          {
            kind: "magical_identity_mask",
            creatureBranch: {
              chosenCreatureType: "other_than_actual_type",
              treatedAsBy: "spells_and_magical_effects",
            },
            objectBranch: {
              auraAppearance: "nonmagical_magical_or_chosen_school",
              observedBy: "spells_and_magical_effects_detecting_magical_auras",
            },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(magicAura.id)).toContain(
      "Spells and other magical effects treat the target",
    );
  });

  test("decodes Nondetection as a divination targeting and scrying ward", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const nondetection = result.catalog.requireUnit("nondetection");

    expect(nondetection.kind).toBe("spell");
    if (nondetection.kind !== "spell") return;
    expect(nondetection.mechanics.family).toBe("activation");
    if (nondetection.mechanics.family !== "activation") return;

    expect(nondetection.mechanics).toMatchObject({
      level: 3,
      school: "abjuration",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "a pinch of diamond dust worth 25+ GP, which the spell consumes",
        materialCostGp: 25,
        materialConsumed: true,
      },
      duration: {
        kind: "timed",
        value: { unit: "hour", amount: 8 },
      },
    });
    expect(nondetection.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "nondetection_target",
          label: "willing creature, place, or object",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature", "object", "location"],
              creatureDisposition: "willing",
              objectOrLocationMaxDimensionFeet: 10,
            },
          },
        },
        effects: [
          {
            kind: "block_divination_targeting_and_scrying_perception",
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(nondetection.id)).toContain(
      "can't be targeted by any Divination spell",
    );
  });

  test("publishes Divination as an Action or Ritual that consumes incense", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const divination = result.catalog.requireUnit("divination");

    expect(divination).toMatchObject({
      kind: "spell",
      name: "Divination",
      provenance: { kind: "srd-5.2.1", section: "spells.md#Divination" },
      mechanics: {
        family: "activation",
        level: 4,
        school: "divination",
        castingTime: { kind: "action", ritual: true },
        range: { kind: "self" },
        components: {
          v: true,
          s: true,
          m: "incense worth 25+ GP",
          materialCostGp: 25,
          materialConsumed: true,
        },
        duration: { kind: "instantaneous" },
      },
    });
    expect(publishedRulesExcerpt(divination.id)).toContain(
      "cumulative 25 percent chance for each casting after the first",
    );
  });

  test("decodes Augury as a GM-chosen divination omen table", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const augury = result.catalog.requireUnit("augury");

    expect(augury.kind).toBe("spell");
    if (augury.kind !== "spell") return;
    expect(augury.mechanics.family).toBe("activation");
    if (augury.mechanics.family !== "activation") return;

    expect(augury.mechanics).toMatchObject({
      level: 2,
      school: "divination",
      castingTime: { kind: "minutes", amount: 1, ritual: true },
      range: { kind: "self" },
      components: {
        v: true,
        s: true,
        m: "specially marked sticks, bones, cards, or other divinatory tokens worth 25+ GP",
        materialCostGp: 25,
      },
      duration: { kind: "instantaneous" },
    });
    expect(augury.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "divination_omen",
            source: "otherworldly_entity",
            subject: {
              kind: "planned_course_of_action",
              plannedWithinMinutes: 30,
            },
            adjudication: {
              kind: "gm_chosen_omen_table",
              table: {
                good: "weal",
                bad: "woe",
                goodAndBad: "weal_and_woe",
                neitherGoodNorBad: "indifference",
              },
            },
            changedCircumstances: "not_accounted_for",
            repeatCasting: {
              resetBy: "long_rest",
              noAnswerChance: {
                kind: "cumulative_percent_per_cast_after_first",
                percent: 25,
                result: "no_answer",
              },
            },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(augury.id)).toContain(
      "cumulative 25 percent chance",
    );
  });

  test("decodes Locate Animals or Plants as ritual nearest-kind location disclosure", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const locate = result.catalog.requireUnit("locate_animals_or_plants");

    expect(locate.kind).toBe("spell");
    if (locate.kind !== "spell") return;
    expect(locate.mechanics.family).toBe("activation");
    if (locate.mechanics.family !== "activation") return;

    expect(locate.mechanics).toMatchObject({
      level: 2,
      school: "divination",
      castingTime: { kind: "action", ritual: true },
      range: { kind: "self" },
      components: {
        v: true,
        s: true,
        m: "fur from a bloodhound",
      },
      duration: { kind: "instantaneous" },
    });
    expect(locate.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "locate_kind",
            subjectKinds: ["beast", "plant_creature", "nonmagical_plant"],
            maxDistanceFeet: 26400,
            match: "closest",
            query: "described_or_named_specific_kind",
            result: "direction_and_distance",
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(locate.id)).toContain(
      "direction and distance to the closest creature or plant",
    );
  });

  test("decodes Plant Growth as Overgrowth or Enrichment modal casting", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const plantGrowth = result.catalog.requireUnit("plant_growth");

    expect(plantGrowth.kind).toBe("spell");
    if (plantGrowth.kind !== "spell") return;
    expect(plantGrowth.mechanics.family).toBe("modal_activation");
    if (plantGrowth.mechanics.family !== "modal_activation") return;

    expect(plantGrowth.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      range: { kind: "point", feet: 150 },
      components: { v: true, s: true, m: false },
      duration: { kind: "instantaneous" },
      mode: {
        label: "Plant Growth casting mode",
        options: [
          {
            id: "overgrowth",
            displayName: "Overgrowth",
            castingTime: { kind: "action" },
            attachment: {
              kind: "area",
              origin: { kind: "point_within_range" },
              shape: { kind: "sphere", radiusFeet: 100 },
              excludedAreas: {
                chooser: "caster",
                count: "one_or_more",
                size: "any",
              },
            },
            effects: [
              {
                kind: "area_movement_cost_multiplier",
                multiplier: 4,
                appliesTo: "any_movement",
              },
            ],
          },
          {
            id: "enrichment",
            displayName: "Enrichment",
            castingTime: { kind: "hours", amount: 8, ritual: false },
            attachment: {
              kind: "area",
              origin: { kind: "point_within_range" },
              shape: { kind: "sphere", radiusFeet: 2640 },
            },
            effects: [
              {
                kind: "plant_enrichment",
                duration: { unit: "day", amount: 365 },
                harvestYieldMultiplier: 2,
                benefitLimit: { kind: "one_application_per_year" },
              },
            ],
          },
        ],
      },
    });
    expect(publishedRulesExcerpt(plantGrowth.id)).toContain(
      "4 feet of movement for every 1 foot",
    );
    expect(publishedRulesExcerpt(plantGrowth.id)).toContain(
      "yield twice the normal amount of food",
    );
  });

  test("decodes Remove Curse as a touch that ends all curses on one creature or object", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const removeCurse = result.catalog.requireUnit("remove_curse");

    expect(removeCurse.kind).toBe("spell");
    if (removeCurse.kind !== "spell") return;
    expect(removeCurse.mechanics.family).toBe("activation");
    if (removeCurse.mechanics.family !== "activation") return;

    expect(removeCurse.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Remove Curse",
    });
    expect(removeCurse.mechanics).toMatchObject({
      level: 3,
      school: "abjuration",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: { v: true, s: true, m: false },
      duration: { kind: "instantaneous" },
    });
    expect(removeCurse.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "remove_curse_target",
          label: "creature or object",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature", "object"],
            },
          },
        },
        effects: [
          {
            kind: "end_all_curses",
            cursedMagicItem: "curse_remains_attunement_ends",
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(removeCurse.id)).toContain(
      "breaks its owner's Attunement",
    );
  });

  test("decodes Revivify as a death-window revival Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const revivify = result.catalog.requireUnit("revivify");

    expect(revivify.kind).toBe("spell");
    if (revivify.kind !== "spell") return;
    expect(revivify.mechanics.family).toBe("activation");
    if (revivify.mechanics.family !== "activation") return;

    expect(revivify.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Revivify",
    });
    expect(revivify.mechanics).toMatchObject({
      level: 3,
      school: "necromancy",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "a diamond worth 300+ GP, which the spell consumes",
        materialCostGp: 300,
        materialConsumed: true,
      },
      duration: { kind: "instantaneous" },
    });
    expect(revivify.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "revivify_target",
          label: "dead creature",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature"],
              stateFilter: ["dead"],
            },
          },
        },
        effects: [
          {
            kind: "revive_dead_creature",
            deathWindow: { unit: "minute", amount: 1 },
            hitPoints: 1,
            spiritConsent: "can_refuse",
            excludedDeathCauses: ["old_age"],
            missingBodyParts: "not_restored",
            returningOngoingEffects: {
              conditions: "preserve_if_duration_ongoing",
              magicalContagions: "preserve_if_duration_ongoing",
              curses: "preserve_if_duration_ongoing",
              exhaustion: { kind: "reduce_by", amount: 1 },
              attunement: "ends",
            },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(revivify.id)).toContain("died of old age");
    expect(publishedRulesExcerpt(revivify.id)).not.toContain(
      "magical contagions",
    );
  });

  test("decodes Sending as table-owned mental message delivery", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const sending = result.catalog.requireUnit("sending");

    expect(sending.kind).toBe("spell");
    if (sending.kind !== "spell") return;
    expect(sending.mechanics.family).toBe("activation");
    if (sending.mechanics.family !== "activation") return;

    expect(sending.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Sending",
    });
    expect(sending.mechanics).toMatchObject({
      level: 3,
      school: "divination",
      castingTime: { kind: "action" },
      range: { kind: "unlimited" },
      components: { v: true, s: true, m: "a copper wire" },
      duration: { kind: "instantaneous" },
    });
    expect(sending.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "sending_recipient",
          label: "met or described creature",
          value: {
            kind: "target",
            selection: {
              mode: "one",
              targetKinds: ["creature"],
            },
          },
        },
        effects: [
          {
            kind: "deliver_mental_message",
            recipient: "met_by_caster_or_described_by_someone_who_met_it",
            message: {
              maxWords: 25,
              delivery: "target_hears_in_mind",
              understanding: "meaning_enabled",
            },
            senderRecognition: "if_target_knows_sender",
            response: {
              manner: "like_message",
              timing: "immediate",
            },
            planarDelivery: {
              reach: "any_distance_and_other_planes",
              failureChance: {
                kind: "percent_if_different_plane",
                percent: 5,
                result: "message_does_not_arrive",
                casterKnowsFailure: true,
              },
            },
            recipientBlock: {
              duration: { unit: "hour", amount: 8 },
              retryResult: "caster_learns_blocked_and_spell_fails",
            },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(sending.id)).toContain(
      "can answer in a like manner immediately",
    );
    expect(publishedRulesExcerpt(sending.id)).toContain("5 percent chance");
  });

  test("decodes Message as table-owned whispered communication", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const message = result.catalog.requireUnit("message");
    expect(message).toEqual({
      kind: "spell",
      id: "message",
      name: "Message",
      provenance: {
        kind: "srd-5.2.1",
        section: "spells.md#Message",
      },
      mechanics: {
        family: "activation",
        level: 0,
        school: "transmutation",
        castingTime: { kind: "action" },
        range: { kind: "point", feet: 120 },
        components: { v: false, s: true, m: "a copper wire" },
        duration: { kind: "timed", value: { unit: "round", amount: 1 } },
        phases: [
          {
            kind: "direct",
            attachment: {
              kind: "hole",
              holeId: "message_target",
              label: "target",
              value: {
                kind: "target",
                selection: { mode: "one", targetKinds: ["creature"] },
              },
            },
            effects: [
              {
                kind: "deliver_whispered_message",
                delivery: {
                  message: "caster_whisper_to_target",
                  targetPerception: "target_alone_hears",
                  reply: "target_whisper_to_caster_alone",
                },
                solidObjectPassage:
                  "if_familiar_with_target_and_know_target_beyond_barrier",
                blockedBy: {
                  magicalSilence: true,
                  stoneFeet: 1,
                  metalFeet: 1,
                  woodFeet: 1,
                  thinLead: true,
                },
              },
            ],
          },
        ],
      },
    });
    expect(publishedRulesExcerpt(message.id)).toContain(
      "can reply in a whisper",
    );
    expect(publishedRulesExcerpt(message.id)).toContain("thin sheet of lead");
  });

  test("rejects Sending mental message block durations other than 8 hours", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const sendingMentalMessageEffect = {
      kind: "deliver_mental_message",
      recipient: "met_by_caster_or_described_by_someone_who_met_it",
      message: {
        maxWords: 25,
        delivery: "target_hears_in_mind",
        understanding: "meaning_enabled",
      },
      senderRecognition: "if_target_knows_sender",
      response: {
        manner: "like_message",
        timing: "immediate",
      },
      planarDelivery: {
        reach: "any_distance_and_other_planes",
        failureChance: {
          kind: "percent_if_different_plane",
          percent: 5,
          result: "message_does_not_arrive",
          casterKnowsFailure: true,
        },
      },
      recipientBlock: {
        duration: { unit: "hour", amount: 8 },
        retryResult: "caster_learns_blocked_and_spell_fails",
      },
    };

    expect(Result.isSuccess(decode(sendingMentalMessageEffect))).toBe(true);
    for (const duration of [
      { unit: "hour", amount: 1 },
      { unit: "minute", amount: 8 },
      { unit: "day", amount: 1 },
    ] as const) {
      expect(
        Result.isFailure(
          decode({
            ...sendingMentalMessageEffect,
            recipientBlock: {
              ...sendingMentalMessageEffect.recipientBlock,
              duration,
            },
          }),
        ),
      ).toBe(true);
    }
  });

  test("decodes Speak with Dead as a table-owned corpse communication Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const speakWithDead = result.catalog.requireUnit("speak_with_dead");

    expect(speakWithDead.kind).toBe("spell");
    if (speakWithDead.kind !== "spell") return;
    expect(speakWithDead.mechanics.family).toBe("activation");
    if (speakWithDead.mechanics.family !== "activation") return;

    expect(speakWithDead.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Speak with Dead",
    });
    expect(speakWithDead.mechanics).toMatchObject({
      level: 3,
      school: "necromancy",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 10 },
      components: { v: true, s: true, m: "burning incense" },
      duration: { kind: "timed", value: { unit: "minute", amount: 10 } },
    });
    expect(speakWithDead.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "speak_with_dead_corpse",
          label: "corpse with a mouth",
          value: {
            kind: "object",
            count: 1,
          },
        },
        effects: [{ kind: "none" }],
      },
    ]);
    expect(publishedRulesExcerpt(speakWithDead.id)).toContain(
      "up to five questions",
    );
    expect(publishedRulesExcerpt(speakWithDead.id)).toContain(
      "target of this spell within",
    );
    expect(publishedRulesExcerpt(speakWithDead.id)).toContain(
      "can't speculate about future",
    );
  });

  test("decodes Speak with Plants as a table-owned plant communication Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const speakWithPlants = result.catalog.requireUnit("speak_with_plants");

    expect(speakWithPlants.kind).toBe("spell");
    if (speakWithPlants.kind !== "spell") return;
    expect(speakWithPlants.mechanics.family).toBe("activation");
    if (speakWithPlants.mechanics.family !== "activation") return;

    expect(speakWithPlants.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Speak with Plants",
    });
    expect(speakWithPlants.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "self" },
      components: { v: true, s: true, m: false },
      duration: { kind: "timed", value: { unit: "minute", amount: 10 } },
    });
    expect(speakWithPlants.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "speak_with_plants_area",
          label: "immobile 30-foot Emanation with plants",
          value: {
            kind: "area",
            shape: { kind: "emanation", radiusFeet: 30 },
            origin: { kind: "self" },
          },
        },
        effects: [
          {
            kind: "grant_creature_communication",
            creatureType: "plant",
            includesInfluenceActionOptions: false,
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(speakWithPlants.id)).toContain(
      "events in the spell's area within the past day",
    );
    expect(publishedRulesExcerpt(speakWithPlants.id)).toContain(
      "turn Difficult Terrain caused by plant growth (such as thickets and undergrowth) into ordinary terrain",
    );
    expect(publishedRulesExcerpt(speakWithPlants.id)).toContain(
      "shared a common language",
    );
  });

  test("decodes Tiny Hut as a runtime-detached shelter boundary Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const tinyHut = result.catalog.requireUnit("tiny_hut");

    expect(tinyHut.kind).toBe("spell");
    if (tinyHut.kind !== "spell") return;
    expect(tinyHut.mechanics.family).toBe("ongoing_effect");
    if (tinyHut.mechanics.family !== "ongoing_effect") return;

    expect(tinyHut.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Tiny Hut",
    });
    expect(tinyHut.mechanics).toMatchObject({
      level: 3,
      school: "evocation",
      castingTime: { kind: "minutes", amount: 1, ritual: true },
      range: { kind: "self" },
      components: { v: true, s: true, m: "a crystal bead" },
      duration: {
        kind: "timed",
        value: { unit: "hour", amount: 8 },
        earlyEnd: [{ kind: "caster_recasts_spell" }],
      },
      attachment: {
        kind: "hole",
        holeId: "tiny_hut_emanation",
        label: "stationary 10-foot Emanation",
        value: {
          kind: "area",
          shape: { kind: "emanation", radiusFeet: 10 },
          origin: { kind: "self" },
        },
      },
    });
    expect(tinyHut.mechanics.operations).toEqual([
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "block_travel",
          scope: "non_initial_creatures_and_objects_through_emanation",
        },
      },
      {
        trigger: { kind: "passive" },
        effect: {
          kind: "block_travel",
          scope:
            "level_3_or_lower_spell_casting_through_or_effects_extending_into_emanation",
        },
      },
    ]);
    expect(publishedRulesExcerpt(tinyHut.id)).toContain(
      "fully encapsulate all creatures in its area",
    );
    expect(publishedRulesExcerpt(tinyHut.id)).toContain("comfortable and dry");
    expect(publishedRulesExcerpt(tinyHut.id)).toContain(
      "regardless of the weather outside",
    );
    expect(publishedRulesExcerpt(tinyHut.id)).toContain(
      "Dim Light or Darkness",
    );
    expect(publishedRulesExcerpt(tinyHut.id)).toContain(
      "opaque from the outside",
    );
    expect(publishedRulesExcerpt(tinyHut.id)).toContain(
      "transparent from the inside",
    );
    expect(publishedRulesExcerpt(tinyHut.id)).toContain("leave the Emanation");
  });

  test("decodes Water Walk as a willing-target liquid traversal Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const waterWalk = result.catalog.requireUnit("water_walk");

    expect(waterWalk.kind).toBe("spell");
    if (waterWalk.kind !== "spell") return;
    expect(waterWalk.mechanics.family).toBe("activation");
    if (waterWalk.mechanics.family !== "activation") return;

    expect(waterWalk.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Water Walk",
    });
    expect(waterWalk.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action", ritual: true },
      range: { kind: "point", feet: 30 },
      components: { v: true, s: true, m: "a piece of cork" },
      duration: {
        kind: "timed",
        value: { unit: "hour", amount: 1 },
      },
    });
    expect(waterWalk.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "water_walk_targets",
          label: "up to ten willing creatures",
          value: {
            kind: "target",
            selection: {
              mode: "choose_up_to",
              count: 10,
              targetKinds: ["creature"],
              disposition: "willing",
            },
          },
        },
        effects: [
          {
            kind: "grant_liquid_surface_traversal",
            surfaceScope: {
              kind: "any_liquid_surface",
              examples: ["water", "acid", "mud", "snow", "quicksand", "lava"],
            },
            traversal: {
              path: "across_surface",
              treatedAs: "harmless_solid_ground",
            },
            surfaceHazardException: {
              surface: "lava",
              hazard: "heat",
              outcome: "still_applies",
            },
            surfaceLiquidTransition: {
              deliberateCost: "bonus_action",
              directions: ["surface_to_liquid", "liquid_to_surface"],
              fallingIntoLiquid: "passes_through_surface_into_liquid_below",
            },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(waterWalk.id)).toContain("any liquid surface");
    expect(publishedRulesExcerpt(waterWalk.id)).toContain("molten lava");
    expect(publishedRulesExcerpt(waterWalk.id)).toContain("Bonus Action");
    expect(publishedRulesExcerpt(waterWalk.id)).toContain(
      "falls into the liquid",
    );
  });

  test("rejects Water Walk traversal facts with non-RAW surface example sequences", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const baseEffect = {
      kind: "grant_liquid_surface_traversal",
      surfaceScope: {
        kind: "any_liquid_surface",
        examples: ["water", "acid", "mud", "snow", "quicksand", "lava"],
      },
      traversal: {
        path: "across_surface",
        treatedAs: "harmless_solid_ground",
      },
      surfaceHazardException: {
        surface: "lava",
        hazard: "heat",
        outcome: "still_applies",
      },
      surfaceLiquidTransition: {
        deliberateCost: "bonus_action",
        directions: ["surface_to_liquid", "liquid_to_surface"],
        fallingIntoLiquid: "passes_through_surface_into_liquid_below",
      },
    };

    for (const examples of [
      ["water"],
      ["water", "water", "mud", "snow", "quicksand", "lava"],
      ["acid", "water", "mud", "snow", "quicksand", "lava"],
    ]) {
      expect(
        Result.isFailure(
          decode({
            ...baseEffect,
            surfaceScope: { ...baseEffect.surfaceScope, examples },
          }),
        ),
      ).toBe(true);
    }
  });

  test("decodes Sleet Storm as an authored Cylinder hazard Spell Definition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const sleetStorm = result.catalog.requireUnit("sleet_storm");

    expect(sleetStorm.kind).toBe("spell");
    if (sleetStorm.kind !== "spell") return;
    expect(sleetStorm.mechanics.family).toBe("ongoing_effect");
    if (sleetStorm.mechanics.family !== "ongoing_effect") return;

    expect(sleetStorm.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Sleet Storm",
    });
    expect(sleetStorm.mechanics).toMatchObject({
      level: 3,
      school: "conjuration",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 150 },
      components: { v: true, s: true, m: "a miniature umbrella" },
      duration: { kind: "concentration", upTo: { unit: "minute", amount: 1 } },
      attachment: {
        kind: "hole",
        holeId: "sleet_storm_cylinder",
        label: "storm cylinder",
        value: {
          kind: "area",
          shape: { kind: "cylinder", radiusFeet: 20, heightFeet: 40 },
          origin: { kind: "point_within_range" },
        },
      },
    });

    const failedSave = {
      kind: "composite",
      effects: [
        { kind: "apply_condition", condition: "prone" },
        { kind: "break_concentration" },
      ],
    } as const;
    const dexteritySave = {
      kind: "save_gate",
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
      onFail: failedSave,
      onSuccess: { kind: "none" },
    } as const;

    expect(sleetStorm.mechanics.operations).toEqual([
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_heavily_obscured" },
      },
      {
        trigger: { kind: "passive" },
        effect: { kind: "douse_exposed_flames" },
      },
      {
        trigger: { kind: "passive" },
        effect: { kind: "area_is_difficult_terrain" },
      },
      {
        trigger: { kind: "on_creature_enters_area" },
        effect: dexteritySave,
        usageLimit: {
          kind: "once_per_turn",
          limitGroup: "sleet_storm_save_per_turn",
        },
      },
      {
        trigger: { kind: "on_creature_starts_turn_in_area" },
        effect: dexteritySave,
        usageLimit: {
          kind: "once_per_turn",
          limitGroup: "sleet_storm_save_per_turn",
        },
      },
    ]);
    expect(publishedRulesExcerpt(sleetStorm.id)).toContain("Heavily Obscured");
    expect(publishedRulesExcerpt(sleetStorm.id)).toContain(
      "lose Concentration",
    );
  });

  test("decodes Slow as save-gated active penalties", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const slow = result.catalog.requireUnit("slow");

    expect(slow.kind).toBe("spell");
    if (slow.kind !== "spell") return;
    expect(slow.mechanics.family).toBe("activation");
    if (slow.mechanics.family !== "activation") return;

    expect(slow.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Slow",
    });
    expect(slow.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 120 },
      components: { v: true, s: true, m: "a drop of molasses" },
      duration: { kind: "concentration", upTo: { unit: "minute", amount: 1 } },
    });

    const minusTwo = {
      kind: "fixed_number",
      amount: 2,
      sign: "-",
    } as const;
    expect(slow.mechanics.phases).toEqual([
      {
        kind: "save_gate",
        attachment: {
          kind: "hole",
          holeId: "slow_cube",
          label: "spell cube",
          value: {
            kind: "area",
            shape: { kind: "cube", sideFeet: 40 },
            origin: { kind: "point_within_range" },
            selection: {
              mode: "choose_up_to",
              count: 6,
              targetKinds: ["creature"],
            },
          },
        },
        ability: "wis",
        dc: { kind: "caster_spell_save_dc" },
        onFail: {
          kind: "composite",
          effects: [
            { kind: "set_speed_ratio", numerator: 1, denominator: 2 },
            { kind: "modify_ac", delta: minusTwo },
            {
              kind: "modify_roll_numeric",
              on: ["saving_throw"],
              abilityFilter: ["dex"],
              delta: minusTwo,
            },
            { kind: "restrict_action_usage", actions: ["reaction"] },
            { kind: "choose_action_or_bonus_action_each_turn" },
            { kind: "cap_attack_action_attacks", maxAttacks: 1 },
            { kind: "somatic_spell_failure_chance", percent: 25 },
          ],
        },
        onSuccess: { kind: "none" },
        repeatSaves: [
          { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(slow.id)).toContain("Dexterity saving throws");
    expect(publishedRulesExcerpt(slow.id)).toContain("25 percent chance");
  });

  test("decodes Confusion as a save-gated turn behavior roll", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const confusion = result.catalog.requireUnit("confusion");

    expect(confusion.kind).toBe("spell");
    if (confusion.kind !== "spell") return;
    expect(confusion.mechanics.family).toBe("activation");
    if (confusion.mechanics.family !== "activation") return;

    expect(confusion.provenance).toEqual({
      kind: "srd-5.2.1",
      section: "spells.md#Confusion",
    });
    expect(confusion.mechanics).toMatchObject({
      level: 4,
      school: "enchantment",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 90 },
      components: { v: true, s: true, m: "three nut shells" },
      duration: { kind: "concentration", upTo: { unit: "minute", amount: 1 } },
    });
    expect(confusion.mechanics.phases).toEqual([
      {
        kind: "save_gate",
        attachment: {
          kind: "hole",
          holeId: "confusion_sphere",
          label: "spell sphere",
          value: {
            kind: "area",
            shape: {
              kind: "sphere",
              radiusFeet: {
                kind: "linear_per_level",
                axis: "slot",
                base: 10,
                perLevel: 5,
                startingAtLevel: 4,
              },
            },
            origin: { kind: "point_within_range" },
          },
        },
        ability: "wis",
        dc: { kind: "caster_spell_save_dc" },
        onFail: {
          kind: "composite",
          effects: [
            {
              kind: "restrict_action_usage",
              actions: ["bonus_action", "reaction"],
            },
            {
              kind: "roll_turn_behavior",
              timing: "start_of_target_turn",
              roll: { dice: 1, dieSize: 10 },
              behaviors: [
                {
                  fromRoll: 1,
                  behavior: "move_in_rolled_direction",
                  directionRoll: { dice: 1, dieSize: 4 },
                  directions: ["north", "east", "south", "west"],
                },
                { fromRoll: 2, behavior: "no_movement_or_action" },
                {
                  fromRoll: 7,
                  behavior: "one_melee_attack_against_random_creature",
                },
                { fromRoll: 9, behavior: "target_chooses" },
              ],
            },
          ],
        },
        onSuccess: { kind: "none" },
        repeatSaves: [
          { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(confusion.id)).toContain(
      "can't take Bonus Actions or Reactions",
    );
  });

  test("rejects contradictory Revivify death target-state filters", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(TargetSelectionSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isSuccess(
        decode({
          mode: "one",
          targetKinds: ["creature"],
          stateFilter: ["dead"],
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "one",
          targetKinds: ["creature"],
          stateFilter: ["dead_within_last_minute"],
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "one",
          targetKinds: ["creature"],
          stateFilter: ["dead", "zero_hp_not_dead"],
        }),
      ),
    ).toBe(true);
  });

  test("publishes Locate Creature with its casting requirements and SRD excerpt", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const locate = result.catalog.requireUnit("locate_creature");

    expect(locate).toMatchObject({
      kind: "spell",
      name: "Locate Creature",
      provenance: { kind: "srd-5.2.1", section: "spells.md#Locate Creature" },
      mechanics: {
        family: "activation",
        level: 4,
        school: "divination",
        castingTime: { kind: "action" },
        range: { kind: "self" },
        components: { v: true, s: true, m: "fur from a bloodhound" },
        duration: {
          kind: "concentration",
          upTo: { unit: "hour", amount: 1 },
        },
      },
    });
    expect(publishedRulesExcerpt(locate.id)).toContain(
      "if any thickness of lead blocks a direct path",
    );
  });

  test("decodes Locate Object as object location and motion disclosure", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const locate = result.catalog.requireUnit("locate_object");

    expect(locate.kind).toBe("spell");
    if (locate.kind !== "spell") return;
    expect(locate.mechanics.family).toBe("activation");
    if (locate.mechanics.family !== "activation") return;

    expect(locate.mechanics).toMatchObject({
      level: 2,
      school: "divination",
      castingTime: { kind: "action" },
      range: { kind: "self" },
      components: {
        v: true,
        s: true,
        m: "a forked twig",
      },
      duration: {
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      },
    });
    expect(locate.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "object_location_sense",
            searchModes: {
              specificKnownObject: { seenUpCloseWithinFeet: 30 },
              nearestObjectKind: "particular_kind",
            },
            maxDistanceFeet: 1000,
            result: "direction_to_location_and_movement",
            blockedBy: "any_thickness_of_lead_direct_path",
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(locate.id)).toContain(
      "you know the direction of its movement",
    );
  });

  test("decodes Magic Mouth as an object-anchored spoken-message trigger", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const magicMouth = result.catalog.requireUnit("magic_mouth");

    expect(magicMouth.kind).toBe("spell");
    if (magicMouth.kind !== "spell") return;
    expect(magicMouth.mechanics.family).toBe("anchored_trigger");
    if (magicMouth.mechanics.family !== "anchored_trigger") return;

    expect(magicMouth.mechanics).toMatchObject({
      level: 2,
      school: "illusion",
      castingTime: { kind: "minutes", amount: 1, ritual: true },
      range: { kind: "point", feet: 30 },
      components: {
        v: true,
        s: true,
        m: "jade dust worth 10+ GP, which the spell consumes",
        materialCostGp: 10,
        materialConsumed: true,
      },
      duration: { kind: "permanent", endsOn: ["dispel"] },
    });
    expect(magicMouth.mechanics.anchor).toEqual({
      kind: "object",
      visibility: "caster_can_see",
      wornOrCarried: "not_worn_or_carried_by_another_creature",
    });
    expect(magicMouth.mechanics.events).toEqual([
      {
        kind: "caster_defined_visual_or_audible_condition",
        maxDistanceFeet: 30,
      },
    ]);
    expect(magicMouth.mechanics.filters).toEqual([]);
    expect(magicMouth.mechanics.signals).toEqual([
      {
        kind: "spoken_message",
        voice: "caster_voice",
        volume: "same_as_spoken",
        maxWords: 25,
        maxDeliveryMinutes: 10,
        mouthPlacement: "object_mouth_if_present",
        repetition: "caster_choice_once_or_repeating",
      },
    ]);
    expect(publishedRulesExcerpt(magicMouth.id)).toContain(
      "visual or audible conditions that occur within 30 feet",
    );
  });

  test("decodes Rope Trick as a spell-created extradimensional refuge", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const ropeTrick = result.catalog.requireUnit("rope_trick");

    expect(ropeTrick.kind).toBe("spell");
    if (ropeTrick.kind !== "spell") return;
    expect(ropeTrick.mechanics.family).toBe("activation");
    if (ropeTrick.mechanics.family !== "activation") return;

    expect(ropeTrick.mechanics).toMatchObject({
      level: 2,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "a segment of rope",
      },
      duration: {
        kind: "timed",
        value: { amount: 1, unit: "hour" },
      },
    });
    expect(ropeTrick.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "rope_trick_rope",
          label: "touched rope",
          value: {
            kind: "object",
            count: 1,
          },
        },
        effects: [
          {
            kind: "create_extradimensional_space",
            anchor: {
              kind: "touched_rope",
              topEndMotion: "hovers_until_perpendicular_or_ceiling",
            },
            entry: {
              visibility: "invisible",
              widthFeet: 3,
              heightFeet: 5,
              location: "anchor_upper_end",
            },
            access: {
              kind: "climb_anchor",
              anchorMovement: "can_be_pulled_into_or_dropped_out",
            },
            capacity: {
              creatureCount: 8,
              maxCreatureSize: "medium",
            },
            boundary: {
              attacksSpellsAndEffects: "blocked_bidirectionally",
              occupantPerception: "can_see_out_through_portal",
            },
            onEnd: { kind: "drop_contents_out" },
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(ropeTrick.id)).toContain(
      "Attacks, spells, and other effects can't pass into or out of the space",
    );
  });

  test("decodes Blink as an end-turn Ethereal phase random table", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const blink = result.catalog.requireUnit("blink");

    expect(blink.kind).toBe("spell");
    if (blink.kind !== "spell") return;
    expect(blink.mechanics.family).toBe("ongoing_effect");
    if (blink.mechanics.family !== "ongoing_effect") return;

    expect(blink.mechanics).toMatchObject({
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "self" },
      components: { v: true, s: true, m: false },
      duration: {
        kind: "timed",
        value: { amount: 1, unit: "minute" },
      },
      attachment: { kind: "self" },
    });
    expect(blink.mechanics.operations).toEqual([
      {
        trigger: { kind: "on_caster_turn_end" },
        effect: {
          kind: "random_table",
          roll: { die: 6 },
          outcomes: [
            {
              min: 1,
              max: 3,
              label: "remain on origin plane",
            },
            {
              min: 4,
              max: 6,
              label: "vanish to the Ethereal Plane or end if already there",
              effects: [
                {
                  kind: "ethereal_phase",
                  destination: "ethereal_plane",
                  alreadyAtDestination: { kind: "end_current_effect" },
                  originSpace: "space_left",
                  perception: {
                    originPlaneAppearance: "shades_of_gray",
                    maxOriginPlaneSightFeet: 60,
                    originPlaneCreaturesPerceiveSubject:
                      "only_with_special_ethereal_perception",
                  },
                  interaction: "ethereal_plane_creatures_only",
                  returnPlan: {
                    timings: [
                      "start_of_next_caster_turn",
                      "effect_end_if_on_destination",
                    ],
                    placement: {
                      kind: "visible_unoccupied_space_within_feet_of_origin_space",
                      chooser: "caster",
                      maxFeet: 10,
                      unavailableFallback: "nearest_unoccupied_space",
                    },
                  },
                },
              ],
            },
          ],
        },
      },
    ]);
    expect(publishedRulesExcerpt(blink.id)).toContain("On a roll of 4–6");
  });

  test("rejects non-RAW Locate Object subject variants", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          kind: "object_location_sense",
          searchModes: {
            specificKnownObject: { seenUpCloseWithinFeet: 31 },
            nearestObjectKind: "particular_kind",
          },
          maxDistanceFeet: 1000,
          result: "direction_to_location_and_movement",
          blockedBy: "any_thickness_of_lead_direct_path",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "object_location_sense",
          searchModes: {
            specificKnownObject: { seenUpCloseWithinFeet: 30 },
            nearestObjectKind: "any_kind",
          },
          maxDistanceFeet: 1000,
          result: "direction_to_location_and_movement",
          blockedBy: "any_thickness_of_lead_direct_path",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "object_location_sense",
          searchModes: {
            specificKnownObject: { seenUpCloseWithinFeet: 30 },
            nearestObjectKind: "particular_kind",
          },
          maxDistanceFeet: 1000,
          result: "direction_to_location",
          blockedBy: "any_thickness_of_lead_direct_path",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "object_location_sense",
          searchModes: {
            specificKnownObject: { seenUpCloseWithinFeet: 30 },
            nearestObjectKind: "particular_kind",
          },
          maxDistanceFeet: 1000,
          result: "direction_to_location_and_movement",
          blockedBy: "lead",
        }),
      ),
    ).toBe(true);
  });

  test("rejects non-RAW Animal Messenger courier task variants", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const decodePhase = Schema.decodeUnknownResult(
      Schema.toType(ActivationPhaseSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const courierTask = {
      kind: "assign_courier_task",
      messenger: "target_beast",
      destination: "caster_specified_visited_location",
      recipient: "caster_specified_general_description",
      message: {
        maxWords: 25,
        delivery: "mimic_caster_communication",
      },
      travel: {
        direction: "toward_destination_for_duration",
        groundMilesPer24Hours: 25,
        flyingMilesPer24Hours: 50,
      },
      onArrival: "deliver_to_described_creature",
      onExpiryBeforeArrival:
        "message_lost_and_beast_returns_to_casting_location",
    };
    const tinyBeastTargetAttachment = {
      kind: "target",
      selection: {
        mode: "one",
        targetKinds: ["creature"],
        typeFilter: ["beast"],
        creatureSizeFilter: {
          kind: "exact",
          creatureSize: "tiny",
        },
      },
    };
    const objectTargetAttachment = {
      kind: "target",
      selection: {
        mode: "one",
        targetKinds: ["object"],
      },
    };
    const creatureOrObjectTargetAttachment = {
      kind: "target",
      selection: {
        mode: "one",
        targetKinds: ["creature", "object"],
        objectFilter: {
          material: "metal",
        },
      },
    };

    expect(Result.isSuccess(decode(courierTask))).toBe(true);
    expect(
      Result.isSuccess(
        decodePhase({
          kind: "save_gate",
          attachment: tinyBeastTargetAttachment,
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          autoSuccessIfTarget: {
            kind: "challenge_rating_not_equal",
            challengeRating: 0,
          },
          onFail: courierTask,
          onSuccess: { kind: "none" },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...courierTask,
          message: {
            maxWords: 26,
            delivery: "mimic_caster_communication",
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...courierTask,
          travel: {
            direction: "toward_destination_for_duration",
            groundMilesPer24Hours: 30,
            flyingMilesPer24Hours: 50,
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...courierTask,
          onExpiryBeforeArrival: "message_lost",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePhase({
          kind: "save_gate",
          attachment: { kind: "self" },
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          autoSuccessIfTarget: {
            kind: "challenge_rating_not_equal",
            challengeRating: 1,
          },
          onFail: courierTask,
          onSuccess: { kind: "none" },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePhase({
          kind: "save_gate",
          attachment: { kind: "self" },
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          autoSuccessIfTarget: {
            kind: "challenge_rating_not_equal",
            challengeRating: 0,
          },
          onFail: courierTask,
          onSuccess: { kind: "none" },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePhase({
          kind: "save_gate",
          attachment: objectTargetAttachment,
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          autoSuccessIfTarget: {
            kind: "challenge_rating_not_equal",
            challengeRating: 0,
          },
          onFail: courierTask,
          onSuccess: { kind: "none" },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePhase({
          kind: "save_gate",
          attachment: creatureOrObjectTargetAttachment,
          ability: "cha",
          dc: { kind: "caster_spell_save_dc" },
          autoSuccessIfTarget: {
            kind: "challenge_rating_not_equal",
            challengeRating: 0,
          },
          onFail: courierTask,
          onSuccess: { kind: "none" },
        }),
      ),
    ).toBe(true);
  });

  test("decodes Knock as object access release plus Arcane Lock suppression", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;
    const knock = result.catalog.requireUnit("knock");

    expect(knock.kind).toBe("spell");
    if (knock.kind !== "spell") return;
    expect(knock.mechanics.family).toBe("activation");
    if (knock.mechanics.family !== "activation") return;

    expect(knock.mechanics).toMatchObject({
      level: 2,
      school: "transmutation",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 60 },
      components: { v: true, s: false, m: false },
      duration: { kind: "instantaneous" },
    });

    expect(knock.mechanics.phases).toEqual([
      {
        kind: "direct",
        attachment: {
          kind: "hole",
          holeId: "knock_target_object",
          label: "target object",
          value: {
            kind: "object",
            count: 1,
            filter: { accessPreventionMeans: "mundane_or_magical" },
          },
        },
        effects: [
          { kind: "release_object_access", mundaneLockLimit: 1 },
          {
            kind: "suppress_arcane_lock",
            duration: { unit: "minute", amount: 10 },
            allowsOpenClose: true,
          },
          {
            kind: "audible",
            sound: "loud knock",
            audibleRadiusFeet: 300,
          },
        ],
      },
    ]);
    expect(publishedRulesExcerpt(knock.id)).toContain(
      "a loud knock, audible up to 300 feet away",
    );
  });

  test("rejects non-RAW Knock Arcane Lock suppression variants", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          kind: "suppress_arcane_lock",
          duration: { unit: "minute", amount: 9 },
          allowsOpenClose: true,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "suppress_arcane_lock",
          duration: { unit: "hour", amount: 10 },
          allowsOpenClose: true,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "suppress_object_access_spell",
          spellId: "arcane_lock",
          duration: { unit: "minute", amount: 10 },
          allowsOpenClose: true,
        }),
      ),
    ).toBe(true);
  });

  test("decodes Enlarge/Reduce as a creature-or-object target with creature-branch size and Strength-mode facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const enlargeReduce = result.catalog.requireUnit("enlarge_reduce");
      expect(enlargeReduce.kind).toBe("spell");
      if (enlargeReduce.kind !== "spell") return;
      expect(enlargeReduce.mechanics.family).toBe("activation");
      if (enlargeReduce.mechanics.family !== "activation") return;

      expect(enlargeReduce.mechanics.level).toBe(2);
      expect(enlargeReduce.mechanics.castingTime).toEqual({
        kind: "action",
      });
      expect(enlargeReduce.mechanics.range).toEqual({
        kind: "point",
        feet: 30,
      });
      expect(enlargeReduce.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
      });

      const phase = enlargeReduce.mechanics.phases[0];
      expect(phase?.kind).toBe("save_gate");
      if (phase?.kind !== "save_gate") return;
      expect(phase.ability).toBe("con");
      expect(phase.saveAppliesIf).toBe("unwilling_creature_target");
      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "enlarge_reduce_target",
        label: "creature or object target",
        value: {
          kind: "target",
          selection: {
            mode: "one",
            targetKinds: ["creature", "object"],
            objectFilter: {
              visibility: "caster_can_see",
              targetRelation: "not_worn_or_carried",
            },
          },
        },
      });
      expect(phase.onSuccess).toEqual({ kind: "none" });

      const modeChoice = phase.onFail;
      expect(modeChoice.kind).toBe("choose_effect_mode");
      if (modeChoice.kind !== "choose_effect_mode") return;
      expect(modeChoice.label).toBe("Enlarge/Reduce effect");
      expect(modeChoice.options).toEqual([
        {
          id: "enlarge",
          displayName: "Enlarge",
          effects: [
            {
              kind: "modify_size_category",
              direction: "increase",
              steps: 1,
            },
            {
              kind: "modify_roll_advantage",
              mode: "advantage",
              on: ["ability_check"],
              abilityFilter: ["str"],
            },
            {
              kind: "modify_roll_advantage",
              mode: "advantage",
              on: ["saving_throw"],
              saveAbilityFilter: ["str"],
            },
            {
              kind: "modify_damage_numeric",
              delta: {
                kind: "fixed_dice",
                dice: 1,
                dieSize: 4,
                sign: "+",
              },
              damageSourceFilter: {
                kind: "attack_hit",
                attackRollFilter: "weapon_or_unarmed_strike",
              },
            },
          ],
        },
        {
          id: "reduce",
          displayName: "Reduce",
          effects: [
            {
              kind: "modify_size_category",
              direction: "decrease",
              steps: 1,
            },
            {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              on: ["ability_check"],
              abilityFilter: ["str"],
            },
            {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              on: ["saving_throw"],
              saveAbilityFilter: ["str"],
            },
            {
              kind: "modify_damage_numeric",
              delta: {
                kind: "fixed_dice",
                dice: 1,
                dieSize: 4,
                sign: "-",
              },
              damageSourceFilter: {
                kind: "attack_hit",
                attackRollFilter: "weapon_or_unarmed_strike",
              },
              minimumDamageTotal: 1,
            },
          ],
        },
      ]);
    }
  });

  test("distinguishes Hex's later-turn retargeting from Hunter's Mark transfer timing", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const huntersMark = result.catalog.requireUnit("hunters_mark");
      const hex = result.catalog.requireUnit("hex");
      expect(huntersMark.kind).toBe("spell");
      expect(hex.kind).toBe("spell");
      if (huntersMark.kind !== "spell" || hex.kind !== "spell") return;
      expect(huntersMark.mechanics.family).toBe("ongoing_effect");
      expect(hex.mechanics.family).toBe("ongoing_effect");
      if (
        huntersMark.mechanics.family !== "ongoing_effect" ||
        hex.mechanics.family !== "ongoing_effect" ||
        huntersMark.mechanics.attachment.kind !== "hole" ||
        hex.mechanics.attachment.kind !== "hole" ||
        huntersMark.mechanics.attachment.value.kind !== "mark" ||
        hex.mechanics.attachment.value.kind !== "mark"
      ) {
        return;
      }

      expect(
        huntersMark.mechanics.attachment.value.transfer?.availability,
      ).toEqual({ kind: "after_trigger" });
      expect(hex.mechanics.attachment.value.transfer?.availability).toEqual({
        kind: "later_turn_after_trigger",
      });
    }
  });

  test("decodes Dissonant Whispers as damage plus forced Reaction movement", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const dissonantWhispers =
        result.catalog.requireUnit("dissonant_whispers");
      expect(dissonantWhispers.kind).toBe("spell");
      if (dissonantWhispers.kind !== "spell") return;
      expect(dissonantWhispers.mechanics.family).toBe("activation");
      if (dissonantWhispers.mechanics.family !== "activation") return;

      const phase = dissonantWhispers.mechanics.phases[0];
      expect(phase?.kind).toBe("save_gate");
      if (phase?.kind !== "save_gate") return;

      expect(phase.ability).toBe("wis");
      expect(phase.onSuccess).toEqual({ kind: "half_damage" });
      expect(phase.onFail).toEqual({
        kind: "composite",
        effects: [
          {
            kind: "damage",
            damageType: "psychic",
            amount: {
              kind: "linear_per_level",
              axis: "slot",
              base: { dice: 3, dieSize: 6 },
              perLevel: { dice: 1 },
              startingAtLevel: 1,
            },
          },
          {
            kind: "forced_reaction_movement",
            cost: "target_reaction_if_available",
            unavailable: "no_movement",
            distance: "as_far_as_possible",
            direction: "away_from_caster",
            route: "safest_available",
          },
        ],
      });
    }
  });

  test("decodes Thunderwave as save damage plus push and boom facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const thunderwave = result.catalog.requireUnit("thunderwave");
      expect(thunderwave.kind).toBe("spell");
      if (thunderwave.kind !== "spell") return;
      expect(thunderwave.mechanics.family).toBe("activation");
      if (thunderwave.mechanics.family !== "activation") return;

      const savePhase = thunderwave.mechanics.phases[0];
      expect(savePhase?.kind).toBe("save_gate");
      if (savePhase?.kind !== "save_gate") return;

      const thunderwaveArea = {
        kind: "area",
        shape: { kind: "cube", sideFeet: 15 },
        origin: { kind: "self" },
      };
      expect(savePhase.attachment).toEqual(thunderwaveArea);
      expect(savePhase.ability).toBe("con");
      expect(savePhase.onSuccess).toEqual({ kind: "half_damage" });
      expect(savePhase.onFail).toEqual({
        kind: "composite",
        effects: [
          {
            kind: "damage",
            damageType: "thunder",
            amount: {
              kind: "linear_per_level",
              axis: "slot",
              base: { dice: 2, dieSize: 8 },
              perLevel: { dice: 1 },
              startingAtLevel: 1,
            },
          },
          {
            kind: "force_move",
            movementKind: "push",
            originDirection: "away_from_caster",
            distanceFeet: 10,
          },
        ],
      });

      const objectAndBoomPhase = thunderwave.mechanics.phases[1];
      expect(objectAndBoomPhase?.kind).toBe("direct");
      if (objectAndBoomPhase?.kind !== "direct") return;

      expect(objectAndBoomPhase.attachment).toEqual(thunderwaveArea);
      expect(objectAndBoomPhase.effects).toEqual([
        {
          kind: "push_unsecured_objects",
          objectLocation: "entirely_within_area",
          originDirection: "away_from_caster",
          distanceFeet: 10,
        },
        {
          kind: "audible",
          sound: "thunderous boom",
          audibleRadiusFeet: 300,
        },
      ]);
    }
  });

  test("decodes Hideous Laughter as multi-trigger repeat saves plus Prone self-end suppression", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const hideousLaughter = result.catalog.requireUnit("hideous_laughter");
      expect(hideousLaughter.kind).toBe("spell");
      if (hideousLaughter.kind !== "spell") return;
      expect(hideousLaughter.mechanics.family).toBe("activation");
      if (hideousLaughter.mechanics.family !== "activation") return;

      const phase = hideousLaughter.mechanics.phases[0];
      expect(phase?.kind).toBe("save_gate");
      if (phase?.kind !== "save_gate") return;

      expect(phase.ability).toBe("wis");
      expect(phase.attachment.kind).toBe("hole");
      expect(phase.onFail).toEqual({
        kind: "composite",
        effects: [
          { kind: "apply_condition", condition: "prone" },
          { kind: "apply_condition", condition: "incapacitated" },
          { kind: "suppress_condition_self_end", condition: "prone" },
        ],
      });
      expect(phase.repeatSaves).toEqual([
        {
          cadence: "end_of_target_turn",
          onSuccess: "ends_on_target",
        },
        {
          cadence: "on_target_takes_damage",
          rollMode: "advantage",
          onSuccess: "ends_on_target",
        },
      ]);
    }
  });

  test("decodes Hypnotic Pattern as sight-gated Cube control with typed target escapes", () => {
    const hypnoticPatternCollection = defineSrdUnitCollection({
      units: [assertSrd521Unit(decodeUnitRecordSync(hypnoticPatternInput))],
    });
    const result = buildUnitCatalog({
      collections: [hypnoticPatternCollection],
    });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const hypnoticPattern = result.catalog.requireUnit("hypnotic_pattern");
      expect(hypnoticPattern.kind).toBe("spell");
      if (hypnoticPattern.kind !== "spell") return;
      expect(hypnoticPattern.mechanics.family).toBe("activation");
      if (hypnoticPattern.mechanics.family !== "activation") return;

      expect(hypnoticPattern.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 1 },
        earlyEnd: [{ kind: "target_takes_damage" }],
      });

      const phase = hypnoticPattern.mechanics.phases[0];
      expect(phase?.kind).toBe("save_gate");
      if (phase?.kind !== "save_gate") return;

      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "hypnotic_pattern_point",
        label: "spell origin point",
        value: {
          kind: "area",
          shape: { kind: "cube", sideFeet: 30 },
          origin: { kind: "point_within_range" },
          occupantPerceptionFilter: "can_see_area_effect",
        },
      });
      expect(phase.ability).toBe("wis");
      expect(phase.onSuccess).toEqual({ kind: "none" });
      expect(phase.onFail).toEqual({
        kind: "composite",
        effects: [
          { kind: "apply_condition", condition: "charmed" },
          { kind: "apply_condition", condition: "incapacitated" },
          { kind: "set_speed", feet: 0 },
          {
            kind: "target_effect_escape_action",
            actor: "another_creature",
            cost: "action",
            method: "shake_awake",
            outcome: "end_current_effect",
          },
        ],
      });
    }
  });

  test("rejects Thunderwave area-only push facts outside area attachments", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(ActivationPhaseSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          kind: "direct",
          attachment: { kind: "self" },
          effects: [
            {
              kind: "push_unsecured_objects",
              objectLocation: "entirely_within_area",
              originDirection: "away_from_caster",
              distanceFeet: 10,
            },
          ],
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "direct",
          attachment: {
            kind: "area",
            shape: { kind: "cube", sideFeet: 15 },
            origin: { kind: "self" },
          },
          effects: [
            {
              kind: "push_unsecured_objects",
              objectLocation: "entirely_within_area",
              originDirection: "away_from_caster",
              distanceFeet: 0,
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  test("rejects non-positive or fractional Thunderwave feet facts", () => {
    const decodeAudible = Schema.decodeUnknownResult(
      Schema.toType(AudibleEffectSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const decodeEffectAtom = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decodeAudible({
          kind: "audible",
          sound: "thunderous boom",
          audibleRadiusFeet: 0,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeAudible({
          kind: "audible",
          sound: "thunderous boom",
          audibleRadiusFeet: 300.5,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeEffectAtom({
          kind: "force_move",
          movementKind: "push",
          originDirection: "away_from_caster",
          distanceFeet: 10.5,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeEffectAtom({
          kind: "force_move",
          direction: "away_from_caster",
          distanceFeet: 10,
        }),
      ),
    ).toBe(true);
  });

  test("decodes Expeditious Retreat as immediate and ongoing Dash facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const expeditiousRetreat = result.catalog.requireUnit(
        "expeditious_retreat",
      );
      expect(expeditiousRetreat.kind).toBe("spell");
      if (expeditiousRetreat.kind !== "spell") return;
      expect(expeditiousRetreat.mechanics.family).toBe("ongoing_effect");
      if (expeditiousRetreat.mechanics.family !== "ongoing_effect") return;

      expect(expeditiousRetreat.mechanics.castingTime).toEqual({
        kind: "bonus_action",
      });
      expect(expeditiousRetreat.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      });
      expect(expeditiousRetreat.mechanics.initialPhase).toEqual({
        kind: "direct",
        attachment: { kind: "self" },
        effects: [
          {
            kind: "take_standard_action",
            action: "dash",
            cost: "included_in_effect",
          },
        ],
      });
      expect(expeditiousRetreat.mechanics.operations).toEqual([
        {
          trigger: { kind: "passive" },
          effect: {
            kind: "grant_alternate_action_cost",
            from: { kind: "standard_action", actions: ["dash"] },
            to: { kind: "bonus_action" },
          },
        },
      ]);
    }
  });

  test("rejects malformed Expeditious Retreat action economy facts", () => {
    const decodeEffectAtom = Schema.decodeUnknownResult(
      Schema.toType(EffectAtomSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decodeEffectAtom({
          kind: "take_standard_action",
          action: "dash",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeEffectAtom({
          kind: "take_standard_action",
          action: "dash",
          cost: "action_resource",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeEffectAtom({
          kind: "grant_alternate_action_cost",
          from: { kind: "standard_action", actions: ["dash"] },
          to: { kind: "action" },
        }),
      ),
    ).toBe(true);
  });

  test("decodes Jump as timed willing-target jump movement replacement", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const jump = result.catalog.requireUnit("jump");
      expect(jump.kind).toBe("spell");
      if (jump.kind !== "spell") return;
      expect(jump.mechanics.family).toBe("activation");
      if (jump.mechanics.family !== "activation") return;

      expect(jump.mechanics.castingTime).toEqual({ kind: "bonus_action" });
      expect(jump.mechanics.range).toEqual({ kind: "touch" });
      expect(jump.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "minute", amount: 1 },
      });

      const phase = jump.mechanics.phases[0];
      expect(phase?.kind).toBe("direct");
      if (phase?.kind !== "direct") return;

      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "jump_target",
        label: "willing target",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: {
              kind: "linear",
              base: 1,
              perSlotAboveBase: 1,
              baseLevel: 1,
            },
            targetKinds: ["creature"],
            disposition: "willing",
          },
        },
      });
      expect(phase.effects).toEqual([
        {
          kind: "jump_movement_replacement",
          frequency: "once_on_each_target_turn",
          maxJumpDistanceFeet: 30,
          movementCostFeet: 10,
        },
      ]);
    }
  });

  test("round-trips Fly as a touched willing creature target before runtime admission", () => {
    const flyCollection = defineSrdUnitCollection({
      units: [assertSrd521Unit(decodeUnitRecordSync(flyInput))],
    });
    const result = buildUnitCatalog({ collections: [flyCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const fly = result.catalog.requireUnit("fly");
      expect(fly.kind).toBe("spell");
      if (fly.kind !== "spell") return;
      expect(fly.mechanics.family).toBe("activation");
      if (fly.mechanics.family !== "activation") return;

      expect(fly.mechanics.castingTime).toEqual({ kind: "action" });
      expect(fly.mechanics.range).toEqual({ kind: "touch" });
      expect(fly.mechanics.duration).toEqual({
        kind: "concentration",
        upTo: { unit: "minute", amount: 10 },
      });

      const phase = fly.mechanics.phases[0];
      expect(phase?.kind).toBe("direct");
      if (phase?.kind !== "direct") return;

      expect(phase.attachment.kind).toBe("hole");
      if (phase.attachment.kind !== "hole") return;
      expect(phase.attachment.value.kind).toBe("target");
      if (phase.attachment.value.kind !== "target") return;
      expect(
        Result.isSuccess(
          Schema.decodeUnknownResult(
            Schema.toType(TargetSelectionSchema),
            STRICT_OBJECT_PARSE_OPTIONS,
          )(phase.attachment.value.selection),
        ),
      ).toBe(true);
      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "fly_target",
        label: "target",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: {
              kind: "linear",
              base: 1,
              perSlotAboveBase: 1,
              baseLevel: 3,
            },
            targetKinds: ["creature"],
            disposition: "willing",
          },
        },
      });
      expect(phase.effects).toEqual([
        {
          kind: "grant_speed",
          speedKind: "fly",
          feet: 60,
          hover: true,
        },
      ]);
    }
  });

  test("decodes Feather Fall as a falling-trigger Reaction mitigation", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const featherFall = result.catalog.requireUnit("feather_fall");
      expect(featherFall.kind).toBe("spell");
      if (featherFall.kind !== "spell") return;
      expect(featherFall.mechanics.family).toBe("triggered_reaction");
      if (featherFall.mechanics.family !== "triggered_reaction") return;

      expect(featherFall.mechanics.castingTime).toEqual({
        kind: "reaction",
        trigger: { kind: "self_or_visible_creature_falls", rangeFeet: 60 },
      });
      expect(featherFall.mechanics.range).toEqual({ kind: "point", feet: 60 });
      expect(featherFall.mechanics.duration).toEqual({
        kind: "timed",
        value: { unit: "minute", amount: 1 },
      });
      expect(featherFall.mechanics.interruptsTrigger).toBe(true);

      const phase = featherFall.mechanics.phases[0];
      expect(phase?.kind).toBe("direct");
      if (phase?.kind !== "direct") return;

      expect(phase.attachment).toEqual({
        kind: "hole",
        holeId: "feather_fall_targets",
        label: "falling targets",
        value: {
          kind: "target",
          selection: {
            mode: "choose_up_to",
            count: 5,
            targetKinds: ["creature"],
            stateFilter: ["falling"],
          },
        },
      });
      expect(phase.effects).toEqual([
        {
          kind: "feather_fall_mitigation",
          descentRateCapFeetPerRound: 60,
          landingOutcome: "no_fall_damage_and_end_for_target",
        },
      ]);
    }
  });

  test("rejects malformed Feather Fall mitigation facts", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(FeatherFallMitigationSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          kind: "feather_fall_mitigation",
          descentRateCapFeetPerRound: 30,
          landingOutcome: "no_fall_damage_and_end_for_target",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "feather_fall_mitigation",
          descentRateCapFeetPerRound: 60,
          landingOutcome: "no_fall_damage",
        }),
      ),
    ).toBe(true);
  });

  test("rejects falling target state without creature targets", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(TargetSelectionSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          mode: "choose_up_to",
          count: 5,
          stateFilter: ["falling"],
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "choose_up_to",
          count: 5,
          targetKinds: ["object"],
          stateFilter: ["falling"],
        }),
      ),
    ).toBe(true);
  });

  test("rejects creature size filters without creature target selections", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(TargetSelectionSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isSuccess(
        decode({
          mode: "one",
          targetKinds: ["creature"],
          typeFilter: ["beast"],
          creatureSizeFilter: {
            kind: "exact",
            creatureSize: "tiny",
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "one",
          targetKinds: ["object"],
          creatureSizeFilter: {
            kind: "exact",
            creatureSize: "tiny",
          },
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "one",
          creatureSizeFilter: {
            kind: "exact",
            creatureSize: "tiny",
          },
        }),
      ),
    ).toBe(true);
  });

  test("rejects malformed Jump movement replacement facts", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(JumpMovementReplacementSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isFailure(
        decode({
          kind: "jump_movement_replacement",
          frequency: "once_per_turn",
          maxJumpDistanceFeet: 30,
          movementCostFeet: 10,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "jump_movement_replacement",
          frequency: "each_turn",
          maxJumpDistanceFeet: 30,
          movementCostFeet: 10,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "jump_movement_replacement",
          frequency: "once_on_each_target_turn",
          maxJumpDistanceFeet: 0,
          movementCostFeet: 10,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          kind: "jump_movement_replacement",
          frequency: "once_on_each_target_turn",
          maxJumpDistanceFeet: 30,
          movementCostFeet: 10.5,
        }),
      ),
    ).toBe(true);
  });

  test("rejects willing target disposition for non-creature target selections", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(TargetSelectionSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );

    expect(
      Result.isSuccess(
        decode({
          mode: "one",
          targetKinds: ["creature"],
          disposition: "willing",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "one",
          targetKinds: ["object"],
          disposition: "willing",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "choose_up_to",
          count: 2,
          targetKinds: ["creature", "object"],
          disposition: "willing",
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          mode: "any_number",
          disposition: "willing",
        }),
      ),
    ).toBe(true);
  });

  test("installs expressible SRD level-1 class containers", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(
        [
          "class_barbarian",
          "class_bard",
          "class_cleric",
          "class_druid",
          "class_fighter",
          "class_monk",
          "class_paladin",
          "class_ranger",
          "class_rogue",
          "class_sorcerer",
          "class_warlock",
          "class_wizard",
        ].map((unitId) => result.catalog.requireUnit(unitId)),
      ).toEqual([
        expect.objectContaining({
          className: "barbarian",
          hitPointDie: 12,
          primaryAbilities: { abilities: ["str"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "bard",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["cha"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "cleric",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["wis"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "druid",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["wis"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "fighter",
          hitPointDie: 10,
          primaryAbilities: { abilities: ["str", "dex"], kind: "any_of" },
        }),
        expect.objectContaining({
          className: "monk",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["dex", "wis"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "paladin",
          hitPointDie: 10,
          primaryAbilities: { abilities: ["str", "cha"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "ranger",
          hitPointDie: 10,
          primaryAbilities: { abilities: ["dex", "wis"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "rogue",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["dex"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "sorcerer",
          hitPointDie: 6,
          primaryAbilities: { abilities: ["cha"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "warlock",
          hitPointDie: 8,
          primaryAbilities: { abilities: ["cha"], kind: "all_of" },
        }),
        expect.objectContaining({
          className: "wizard",
          hitPointDie: 6,
          primaryAbilities: { abilities: ["int"], kind: "all_of" },
        }),
      ]);
    }
  });

  test("authors level-1 Weapon Mastery as feature-owned choice grants", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const weaponMasteryCases = [
        {
          classUnitId: "class_fighter",
          unitId: "fighter_weapon_mastery",
          className: "fighter",
          choose: {
            kind: "class_level_total_choices",
            levels: [
              { atLevel: 1, total: 3 },
              { atLevel: 4, total: 4 },
              { atLevel: 10, total: 5 },
              { atLevel: 16, total: 6 },
            ],
          },
          changeOn: { count: 1, kind: "long_rest" },
          eligibleWeapons: { kind: "class_proficient_weapons" },
        },
        {
          classUnitId: "class_barbarian",
          unitId: "barbarian_weapon_mastery",
          className: "barbarian",
          choose: {
            kind: "class_level_total_choices",
            levels: [
              { atLevel: 1, total: 2 },
              { atLevel: 4, total: 3 },
              { atLevel: 10, total: 4 },
            ],
          },
          changeOn: { count: 1, kind: "long_rest" },
          eligibleWeapons: {
            kind: "class_proficient_weapons",
            usage: "melee",
          },
        },
        {
          classUnitId: "class_paladin",
          unitId: "paladin_weapon_mastery",
          className: "paladin",
          choose: 2,
          changeOn: { count: 2, kind: "long_rest" },
          eligibleWeapons: { kind: "class_proficient_weapons" },
        },
        {
          classUnitId: "class_ranger",
          unitId: "ranger_weapon_mastery",
          className: "ranger",
          choose: 2,
          changeOn: { count: 2, kind: "long_rest" },
          eligibleWeapons: { kind: "class_proficient_weapons" },
        },
        {
          classUnitId: "class_rogue",
          unitId: "rogue_weapon_mastery",
          className: "rogue",
          choose: 2,
          changeOn: { count: 2, kind: "long_rest" },
          eligibleWeapons: { kind: "class_proficient_weapons" },
        },
      ] as const;

      for (const expected of weaponMasteryCases) {
        const classRecord = result.catalog.requireUnit(expected.classUnitId);
        const weaponMastery = result.catalog.requireUnit(expected.unitId);

        expect(classRecord).toMatchObject({
          kind: "class",
          featureGrants: expect.arrayContaining([
            { level: 1, unitId: expected.unitId },
          ]),
        });
        expect(classRecord).not.toHaveProperty("weaponMastery");
        expect(weaponMastery).toMatchObject({
          className: expected.className,
          kind: "class_feature",
          mechanics: {
            changeOn: expected.changeOn,
            choose: expected.choose,
            eligibleWeapons: expected.eligibleWeapons,
            family: "weapon_mastery_choice",
          },
        });
      }
    }
  });

  test("keeps Monk's Focus as catalog Focus Point metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_monk")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 2, unitId: "monk_monks_focus" },
        { level: 2, unitId: "monk_unarmored_movement" },
        { level: 2, unitId: "monk_uncanny_metabolism" },
      ]),
      kind: "class",
    });
    expect(result.catalog.requireUnit("monk_monks_focus")).toMatchObject({
      acquiredAtLevel: 2,
      className: "monk",
      kind: "class_feature",
      mechanics: {
        effectSaveDc: {
          ability: "wis",
          base: 8,
          kind: "class_feature_ability_save_dc",
        },
        family: "resource_container",
        optionSet: {
          choiceKey: "monk_focus_point_feature",
          initialOptions: [
            {
              battleExecution: {
                focusPointCost: 1,
                kind: "bonus_action_unarmed_strike_sequence",
                strikeCount: 2,
              },
              id: "monk_flurry_of_blows",
              displayName: "Flurry of Blows",
            },
            {
              battleExecution: {
                focusActions: ["disengage", "dodge"],
                focusPointCost: 1,
                freeAction: "disengage",
                kind: "bonus_action_defensive_modes",
              },
              id: "monk_patient_defense",
              displayName: "Patient Defense",
            },
            {
              battleExecution: {
                focusActions: ["disengage", "dash"],
                focusPointCost: 1,
                freeAction: "dash",
                jumpDistanceMultiplier: {
                  expires: "end_of_turn",
                  multiplier: 2,
                },
                kind: "bonus_action_mobility_modes",
              },
              id: "monk_step_of_the_wind",
              displayName: "Step of the Wind",
            },
          ],
          timing: "resource_use",
        },
        resetCadence: { kind: "short_or_long_rest" },
        resource: {
          cap: {
            axis: "class",
            base: 2,
            kind: "linear_per_level",
            perLevel: 1,
            startingAtLevel: 2,
          },
          kind: "use_count",
        },
      },
      provenance: {
        kind: "srd-5.2.1",
        section: "classes.md#Level 2: Monk's Focus",
      },
    });
  });

  test("keeps Sorcerer Font of Magic as a point pool with two resource exchanges", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("sorcerer_font_of_magic")).toMatchObject({
      acquiredAtLevel: 2,
      className: "sorcerer",
      kind: "class_feature",
      mechanics: {
        family: "resource_pool",
        exchanges: [
          {
            actionCost: "none",
            spend: { kind: "spell_slot" },
            gain: {
              kind: "class_feature_points",
              resourceUnitId: "sorcerer_font_of_magic",
              points: { kind: "equal_to_spent_spell_slot_level" },
            },
          },
          {
            actionCost: "bonus_action",
            spend: {
              kind: "class_feature_points",
              resourceUnitId: "sorcerer_font_of_magic",
            },
            gain: {
              kind: "created_spell_slot_by_point_cost",
              createdSlotExpiry: { kind: "long_rest" },
              costs: [
                { minimumClassLevel: 2, pointCost: 2, spellSlotLevel: 1 },
                { minimumClassLevel: 3, pointCost: 3, spellSlotLevel: 2 },
                { minimumClassLevel: 5, pointCost: 5, spellSlotLevel: 3 },
                { minimumClassLevel: 7, pointCost: 6, spellSlotLevel: 4 },
                { minimumClassLevel: 9, pointCost: 7, spellSlotLevel: 5 },
              ],
            },
          },
        ],
        resetCadence: { kind: "long_rest" },
        resource: {
          cap: {
            axis: "class",
            base: 2,
            kind: "linear_per_level",
            perLevel: 1,
            startingAtLevel: 2,
          },
          kind: "point_pool",
          poolId: "sorcery_points",
        },
      },
      provenance: {
        kind: "srd-5.2.1",
        section: "classes.md:7224-7603; classes.md#Level 2: Font of Magic",
      },
    });
  });

  test("installs Warlock Magical Cunning as Pact Slot recovery metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_warlock")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 2, unitId: "warlock_magical_cunning" },
      ]),
      kind: "class",
      spellcasting: expect.objectContaining({
        kind: "pact_magic_spellcasting_creation",
      }),
    });
    expect(result.catalog.requireUnit("warlock_magical_cunning")).toMatchObject(
      {
        acquiredAtLevel: 2,
        className: "warlock",
        kind: "class_feature",
        mechanics: {
          family: "resource_recovery",
          recovery: {
            when: {
              kind: "activation",
              activationCost: { kind: "one_minute_rite" },
            },
            optional: true,
            recovers: {
              kind: "expended_pact_slots_up_to",
              cap: { kind: "half_maximum_rounded_up" },
              recoverAllAtClassLevel: 20,
            },
            limit: { kind: "once_until_rest_finished", rest: "long" },
          },
        },
        provenance: {
          kind: "srd-5.2.1",
          section:
            "classes.md#Level 2: Magical Cunning; classes.md#Level 20: Eldritch Master",
        },
      },
    );
  });

  test.each([
    { acquiredAtLevel: 2, recoverAllAtClassLevel: 1 },
    { acquiredAtLevel: 2, recoverAllAtClassLevel: 2 },
    { acquiredAtLevel: 2, recoverAllAtClassLevel: 21 },
    { acquiredAtLevel: 20, recoverAllAtClassLevel: 19 },
  ])(
    "rejects Pact Slot recovery upgrade at $recoverAllAtClassLevel with acquisition at $acquiredAtLevel",
    ({ acquiredAtLevel, recoverAllAtClassLevel }) => {
      const result = Schema.decodeUnknownResult(ClassFeatureRecordSchema)({
        ...magicalCunningInput,
        acquiredAtLevel,
        mechanics: {
          ...magicalCunningInput.mechanics,
          recovery: {
            ...magicalCunningInput.mechanics.recovery,
            recovers: {
              ...magicalCunningInput.mechanics.recovery.recovers,
              recoverAllAtClassLevel,
            },
          },
        },
      });
      expect(Result.isFailure(result)).toBe(true);
    },
  );

  test("installs Sorcerer Metamagic as shared Sorcery Point option metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_sorcerer")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 2, unitId: "sorcerer_font_of_magic" },
        { level: 2, unitId: "sorcerer_metamagic" },
      ]),
      kind: "class",
      spellcasting: expect.objectContaining({
        kind: "list_prepared_spellcasting_progression_creation",
        spellcastingProgression: expect.arrayContaining([
          expect.objectContaining({
            atLevel: 2,
            cantripCount: 4,
            preparedSpellCount: 4,
            spellSlots: [{ spellLevel: 1, count: 3 }],
          }),
        ]),
      }),
    });
    expect(result.catalog.requireUnit("sorcerer_metamagic")).toMatchObject({
      acquiredAtLevel: 2,
      className: "sorcerer",
      kind: "class_feature",
      mechanics: {
        changeOn: {
          count: 1,
          kind: "class_level",
          replacement: "one_known_option_with_one_unknown_option",
        },
        choiceCount: {
          kind: "class_level_total_choices",
          levels: [
            { atLevel: 2, total: 2 },
            { atLevel: 10, total: 4 },
            { atLevel: 17, total: 6 },
          ],
        },
        choiceKey: "sorcerer_metamagic_options",
        family: "metamagic_options",
        options: expect.arrayContaining([
          expect.objectContaining({
            displayName: "Careful Spell",
            id: "sorcerer_careful_spell",
            sorceryPointCost: 1,
            stackingMode: "one_per_spell",
          }),
          expect.objectContaining({
            displayName: "Heightened Spell",
            id: "sorcerer_heightened_spell",
            sorceryPointCost: 2,
            stackingMode: "one_per_spell",
          }),
          expect.objectContaining({
            displayName: "Empowered Spell",
            id: "sorcerer_empowered_spell",
            sorceryPointCost: 1,
            stackingMode: "can_combine_with_different_metamagic",
          }),
          expect.objectContaining({
            displayName: "Seeking Spell",
            id: "sorcerer_seeking_spell",
            sorceryPointCost: 1,
            stackingMode: "can_combine_with_different_metamagic",
          }),
        ]),
        selectionRepeatability: { kind: "unique" },
        spends: {
          kind: "class_feature_point_pool",
          resourceUnitId: "sorcerer_font_of_magic",
        },
        spellUseLimit: {
          kind: "one_per_spell_unless_option_allows_stacking",
        },
        timing: "class_feature_acquisition",
      },
      provenance: {
        kind: "srd-5.2.1",
        section:
          "classes.md#Level 2: Metamagic; classes.md#Metamagic Options; classes.md#Level 2: Font of Magic",
      },
    });
  });

  test("installs Sorcerer Sorcerous Restoration as Short Rest Sorcery Point recovery metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_sorcerer")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 5, unitId: "sorcerer_sorcerous_restoration" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("sorcerer_sorcerous_restoration"),
    ).toMatchObject({
      acquiredAtLevel: 5,
      className: "sorcerer",
      kind: "class_feature",
      mechanics: {
        family: "resource_recovery",
        recovery: {
          when: { kind: "finish_rest", rest: "short" },
          optional: true,
          recovers: {
            kind: "expended_points_up_to",
            resourceUnitId: "sorcerer_font_of_magic",
            cap: { kind: "half_class_level_rounded_down" },
          },
          limit: { kind: "once_until_rest_finished", rest: "long" },
        },
      },
      provenance: {
        kind: "srd-5.2.1",
        section:
          "classes.md#Level 5: Sorcerous Restoration; classes.md#Level 2: Font of Magic",
      },
    });
  });

  test("rejects incomplete or duplicated Sorcerer Metamagic option sets", () => {
    const metamagic = decodeUnitRecordSync(sorcererMetamagicInput);
    if (
      metamagic.kind !== "class_feature" ||
      metamagic.mechanics.family !== "metamagic_options"
    ) {
      throw new Error("Expected Metamagic option metadata fixture.");
    }

    const malformedMetamagic = {
      ...metamagic,
      mechanics: {
        ...metamagic.mechanics,
        options: metamagic.mechanics.options.filter(
          (option) => option.id !== "sorcerer_twinned_spell",
        ),
      },
    };
    const firstMetamagicOption = metamagic.mechanics.options.find(
      (option) => option.id === "sorcerer_careful_spell",
    );
    if (firstMetamagicOption === undefined) {
      throw new Error("Expected Careful Spell option metadata fixture.");
    }

    const duplicatedMetamagic = {
      ...metamagic,
      mechanics: {
        ...metamagic.mechanics,
        options: [...metamagic.mechanics.options, firstMetamagicOption],
      },
    };

    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(
          Schema.toType(ClassFeatureRecordSchema),
          STRICT_OBJECT_PARSE_OPTIONS,
        )(malformedMetamagic),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(
          Schema.toType(ClassFeatureRecordSchema),
          STRICT_OBJECT_PARSE_OPTIONS,
        )(duplicatedMetamagic),
      ),
    ).toBe(true);
  });

  test("rejects Font of Magic created Spell Slot options above level 5", () => {
    const fontOfMagic = decodeUnitRecordSync(sorcererFontOfMagicInput);
    if (
      fontOfMagic.kind !== "class_feature" ||
      fontOfMagic.mechanics.family !== "resource_pool"
    ) {
      throw new Error("Expected Font of Magic resource-pool fixture.");
    }

    const malformedFontOfMagic = {
      ...fontOfMagic,
      mechanics: {
        ...fontOfMagic.mechanics,
        exchanges: fontOfMagic.mechanics.exchanges.map((exchange) =>
          exchange.gain.kind === "created_spell_slot_by_point_cost"
            ? {
                ...exchange,
                gain: {
                  ...exchange.gain,
                  costs: [
                    ...exchange.gain.costs,
                    {
                      minimumClassLevel: 11,
                      pointCost: 9,
                      spellSlotLevel: 6,
                    },
                  ],
                },
              }
            : exchange,
        ),
      },
    };

    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(
          Schema.toType(ClassFeatureRecordSchema),
          STRICT_OBJECT_PARSE_OPTIONS,
        )(malformedFontOfMagic),
      ),
    ).toBe(true);
  });

  test("keeps Monk Unarmored Movement as catalog Speed metadata with its Monk level tiers", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("monk_unarmored_movement")).toMatchObject(
      {
        acquiredAtLevel: 2,
        className: "monk",
        kind: "class_feature",
        mechanics: {
          condition: {
            kind: "all_of",
            predicates: [
              {
                categories: ["light", "medium", "heavy"],
                kind: "not_wearing_armor",
              },
              { kind: "not_wielding_shield" },
            ],
          },
          family: "passive",
          grants: [
            {
              delta: 10,
              kind: "modify_speed",
              scaling: {
                axis: "class",
                tiers: [
                  { atLevel: 6, delta: 15 },
                  { atLevel: 10, delta: 20 },
                  { atLevel: 14, delta: 25 },
                  { atLevel: 18, delta: 30 },
                ],
              },
              unit: "feet",
            },
          ],
        },
        provenance: {
          kind: "srd-5.2.1",
          section: "classes.md#Level 2: Unarmored Movement",
        },
      },
    );
  });

  test("keeps Monk Uncanny Metabolism as catalog initiative recovery metadata", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("monk_uncanny_metabolism")).toMatchObject(
      {
        acquiredAtLevel: 2,
        className: "monk",
        kind: "class_feature",
        mechanics: {
          family: "initiative_focus_recovery",
          healing: {
            amount: {
              kind: "monk_martial_arts_die_plus_monk_level",
              martialArtsUnitId: "monk_martial_arts",
            },
            kind: "heal_hp",
            target: "self",
          },
          recovery: {
            when: { kind: "roll_initiative" },
            optional: true,
            recovers: {
              kind: "all_expended_uses",
              resourceUnitId: "monk_monks_focus",
            },
            limit: { kind: "once_until_rest_finished", rest: "long" },
          },
        },
        provenance: {
          kind: "srd-5.2.1",
          section: "classes.md#Level 2: Uncanny Metabolism",
        },
      },
    );
  });

  test("installs expressible SRD level-1 class feature records", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(
        task183ClassFeatureUnitIds.map((unitId) =>
          result.catalog.requireUnit(unitId),
        ),
      ).toEqual([
        expect.objectContaining({
          className: "bard",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "activation",
            resource: {
              cap: { ability: "cha", kind: "ability_modifier", minimum: 1 },
              kind: "use_count",
            },
          }),
        }),
        expect.objectContaining({
          className: "cleric",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            choiceKey: "divine_order",
            family: "class_feature_acquisition_choice",
          }),
        }),
        expect.objectContaining({
          className: "druid",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "passive",
            grants: expect.arrayContaining([
              { kind: "grant_language", languageId: "druidic" },
            ]),
          }),
        }),
        expect.objectContaining({
          className: "druid",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            choiceKey: "primal_order",
            family: "class_feature_acquisition_choice",
          }),
        }),
        expect.objectContaining({
          className: "monk",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "passive",
            grants: expect.arrayContaining([
              { attack: "unarmed_strike", kind: "grant_bonus_action_attack" },
            ]),
          }),
        }),
        expect.objectContaining({
          className: "ranger",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "passive",
            grants: expect.arrayContaining([
              {
                kind: "grant_spell_access",
                mode: "prepared",
                spellId: "hunters_mark",
              },
            ]),
          }),
        }),
        expect.objectContaining({
          className: "rogue",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "passive",
            grants: expect.arrayContaining([
              expect.objectContaining({ kind: "grant_expertise" }),
            ]),
          }),
        }),
        expect.objectContaining({
          className: "rogue",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "passive",
            grants: expect.arrayContaining([
              { kind: "grant_language", languageId: "thieves_cant" },
            ]),
          }),
        }),
        expect.objectContaining({
          className: "sorcerer",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            family: "activation",
            resource: { cap: { kind: "fixed", uses: 2 }, kind: "use_count" },
          }),
        }),
        expect.objectContaining({
          className: "warlock",
          kind: "class_feature",
          mechanics: expect.objectContaining({
            choiceKey: "eldritch_invocations",
            constraints: expect.objectContaining({
              selectionRepeatability: {
                default: "once",
                kind: "per_option",
                repeatableWhen: {
                  kind: "option_description_repeatable_clause",
                },
              },
            }),
            family: "feature_choice",
          }),
        }),
        expect.objectContaining({
          className: "warlock",
          kind: "class_feature",
          mechanics: {
            family: "class_spellcasting_projection",
            source: "class_record_spellcasting",
            spellcastingKind: "pact_magic_spellcasting_creation",
          },
        }),
      ]);
    }
  });

  test("installs Cleric Channel Divinity as a level-2 resource container", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_cleric")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 2, unitId: "cleric_channel_divinity" },
      ]),
      kind: "class",
      spellcasting: expect.objectContaining({
        kind: "list_prepared_spellcasting_progression_creation",
        spellcastingProgression: expect.arrayContaining([
          expect.objectContaining({
            atLevel: 2,
            cantripCount: 3,
            preparedSpellCount: 5,
            spellSlots: [{ spellLevel: 1, count: 3 }],
          }),
        ]),
      }),
    });
    expect(result.catalog.requireUnit("cleric_channel_divinity")).toMatchObject(
      {
        acquiredAtLevel: 2,
        className: "cleric",
        kind: "class_feature",
        mechanics: {
          effectSaveDc: { kind: "class_spellcasting_spell_save_dc" },
          family: "resource_container",
          optionSet: {
            choiceKey: "cleric_channel_divinity_effect",
            initialOptions: [
              { id: "cleric_divine_spark", displayName: "Divine Spark" },
              { id: "cleric_turn_undead", displayName: "Turn Undead" },
            ],
            timing: "resource_use",
          },
          resetCadence: {
            kind: "partial_short_full_long",
            shortRestRefill: 1,
          },
          resource: {
            cap: {
              axis: "class",
              base: 2,
              kind: "threshold_tiers",
              tiers: [
                { atLevel: 6, value: 3 },
                { atLevel: 18, value: 4 },
              ],
            },
            kind: "use_count",
          },
        },
      },
    );
  });

  test("installs Paladin Channel Divinity as a level-3 resource container", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_paladin")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: "paladin_channel_divinity" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("paladin_channel_divinity"),
    ).toMatchObject({
      acquiredAtLevel: 3,
      className: "paladin",
      kind: "class_feature",
      mechanics: {
        effectSaveDc: { kind: "class_spellcasting_spell_save_dc" },
        family: "resource_container",
        optionSet: {
          choiceKey: "paladin_channel_divinity_effect",
          initialOptions: [
            { id: "paladin_divine_sense", displayName: "Divine Sense" },
          ],
          timing: "resource_use",
        },
        resetCadence: {
          kind: "partial_short_full_long",
          shortRestRefill: 1,
        },
        resource: {
          cap: {
            kind: "threshold_tiers",
            axis: "class",
            base: 2,
            tiers: [{ atLevel: 11, value: 3 }],
          },
          kind: "use_count",
        },
      },
    });
  });

  test("installs Paladin Extra Attack as a level-5 class feature grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_paladin")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 5, unitId: "paladin_extra_attack" },
      ]),
      kind: "class",
    });
    expect(result.catalog.requireUnit("paladin_extra_attack")).toMatchObject({
      acquiredAtLevel: 5,
      className: "paladin",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [{ additional: 1, kind: "scale_attack_count" }],
      },
    });
  });

  test("installs Paladin Faithful Steed as prepared Find Steed with one Long Rest free cast", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_paladin")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 5, unitId: "paladin_faithful_steed" },
      ]),
    });
    expect(result.catalog.requireUnit("paladin_faithful_steed")).toEqual({
      acquiredAtLevel: 5,
      className: "paladin",
      id: "paladin_faithful_steed",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            kind: "grant_spell_access",
            mode: "prepared",
            spellId: "find_steed",
          },
          {
            count: 1,
            kind: "grant_spell_free_casts",
            resetCadence: "long_rest",
            spellId: "find_steed",
          },
        ],
      },
      name: "Faithful Steed",
      provenance: {
        kind: "srd-5.2.1",
        section: "classes.md#Level 5: Faithful Steed",
      },
    });
    expect(result.catalog.requireUnit("find_steed")).toMatchObject({
      kind: "spell",
      name: "Find Steed",
    });
  });

  test("publishes only Find Steed facts that the SRD states without a condition", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const slamDealing = (damageType: string) => ({
      attacks: [
        expect.objectContaining({
          name: "Otherworldly Slam",
          onHit: [
            {
              kind: "damage",
              damageType,
              // 1d8 plus the spell's level
              amount: {
                kind: "linear_per_level",
                axis: "slot",
                base: { dice: 1, dieSize: 8, flat: 2 },
                perLevel: { flat: 1 },
                startingAtLevel: 2,
              },
            },
          ],
        }),
      ],
    });
    const findSteed = result.catalog.requireUnit("find_steed");
    expect(findSteed).toMatchObject({
      mechanics: {
        creature: {
          statBlock: {
            // AC 10 + 1 per spell level, HP 5 + 10 per spell level
            ac: { base: 12, perLevel: 1, startingAtLevel: 2 },
            hp: { base: 25, perLevel: 10, startingAtLevel: 2 },
          },
        },
        mode: {
          options: [
            { id: "celestial", overrides: { actions: slamDealing("radiant") } },
            { id: "fey", overrides: { actions: slamDealing("psychic") } },
            { id: "fiend", overrides: { actions: slamDealing("necrotic") } },
          ],
        },
      },
    });
    // Taking its turn after the caster's and acting on its own hold only while
    // the caster is Incapacitated.
    expect(findSteed).toHaveProperty("mechanics.control", {
      initiative: "shared_with_caster",
      commandCost: { kind: "no_action_required" },
      telepathy: { rangeFeet: 5280 },
      oneAtATime: true,
    });
    expect(findSteed).toHaveProperty("mechanics.dismissal", {
      onZeroHp: "disappears",
      casterDies: "disappears",
      onSpellEnd: "persists",
      leavesBehind: "equipment",
    });
  });

  test("scales Summon Dragon's Draconic Spirit from its values at spell level 5", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("summon_dragon")).toMatchObject({
      mechanics: {
        creature: {
          statBlock: {
            // AC 14 + the spell's level, HP 50 + 10 per level above 5
            ac: { base: 19, perLevel: 1, startingAtLevel: 5 },
            hp: { base: 50, perLevel: 10, startingAtLevel: 5 },
            actions: {
              attacks: [
                {
                  name: "Rend",
                  onHit: [
                    {
                      // 1d6 + 4 + the spell's level
                      amount: {
                        base: { dice: 1, dieSize: 6, flat: 9 },
                        perLevel: { flat: 1 },
                        startingAtLevel: 5,
                      },
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    });
  });

  test("installs Rogue Fast Hands as delegated Bonus Action options", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("subclass_rogue_thief")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 3, unitId: "rogue_fast_hands" },
      ]),
      kind: "subclass",
    });
    expect(result.catalog.requireUnit("rogue_fast_hands")).toMatchObject({
      acquiredAtLevel: 3,
      className: "rogue",
      kind: "class_feature",
      mechanics: {
        activationCost: { kind: "bonus_action" },
        family: "bonus_action_delegated_standard_actions",
        objectUse: {
          actions: [
            { action: "utilize" },
            {
              action: "magic",
              restrictedTo: "magic_item_requires_magic_action",
            },
          ],
        },
        sleightOfHand: {
          abilityCheck: { ability: "dex", skill: "sleight_of_hand" },
          operations: [
            "pick_lock_with_thieves_tools",
            "disarm_trap_with_thieves_tools",
            "pick_pocket",
          ],
        },
      },
    });
  });

  test("installs Ranger Deft Explorer as level-2 Expertise and language choices", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("ranger_deft_explorer")).toMatchObject({
      acquiredAtLevel: 2,
      className: "ranger",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            choiceCount: {
              kind: "class_level_total_choices",
              levels: [{ atLevel: 2, total: 1 }],
            },
            kind: "grant_expertise",
            skills: { kind: "owned_skill_proficiencies_without_expertise" },
          },
          {
            count: 2,
            kind: "grant_language_choice",
            source: "character_creation_language_tables",
          },
        ],
      },
    });
  });

  test("installs Ranger Fighting Style as a feat or Druidic Warrior acquisition choice", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("ranger_fighting_style")).toMatchObject({
      acquiredAtLevel: 2,
      className: "ranger",
      kind: "class_feature",
      mechanics: {
        choiceKey: "ranger_fighting_style",
        family: "class_feature_acquisition_choice",
        options: [
          {
            id: "fighting_style_feat",
            mechanics: {
              grants: [
                {
                  category: "fighting_style",
                  kind: "grant_feat",
                },
              ],
            },
          },
          {
            id: "druidic_warrior",
            mechanics: {
              grants: [
                {
                  count: 2,
                  kind: "grant_spell_access_choice",
                  mode: "known",
                  replacement: {
                    replacementCount: 1,
                    trigger: "class_level_gain",
                  },
                  spellLevel: 0,
                  spellList: "druid",
                },
              ],
            },
          },
        ],
      },
    });
  });

  test("installs Ranger Extra Attack as a level-5 class feature grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_ranger")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 5, unitId: "ranger_extra_attack" },
      ]),
      kind: "class",
    });
    expect(result.catalog.requireUnit("ranger_extra_attack")).toMatchObject({
      acquiredAtLevel: 5,
      className: "ranger",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [{ additional: 1, kind: "scale_attack_count" }],
      },
    });
  });

  test("installs Find Familiar with catalog-backed familiar form references", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const spawnedCompanion = result.catalog.requireUnit("find_familiar");

      expect(spawnedCompanion.kind).toBe("spell");
      if (spawnedCompanion.kind !== "spell") {
        throw new Error("Expected Find Familiar spell record.");
      }
      expect(spawnedCompanion.mechanics.family).toBe("spawned_creature");
      if (spawnedCompanion.mechanics.family !== "spawned_creature") {
        throw new Error("Expected spawned creature mechanics.");
      }
      expect(spawnedCompanion.mechanics.creature).toEqual({
        kind: "familiar_form_catalog",
        normalForms: [
          { displayName: "Bat", formId: "bat", statBlockId: "stat_block_bat" },
          { displayName: "Cat", formId: "cat", statBlockId: "stat_block_cat" },
          {
            displayName: "Frog",
            formId: "frog",
            statBlockId: "stat_block_frog",
          },
          {
            displayName: "Hawk",
            formId: "hawk",
            statBlockId: "stat_block_hawk",
          },
          {
            displayName: "Lizard",
            formId: "lizard",
            statBlockId: "stat_block_lizard",
          },
          {
            displayName: "Octopus",
            formId: "octopus",
            statBlockId: "stat_block_octopus",
          },
          { displayName: "Owl", formId: "owl", statBlockId: "stat_block_owl" },
          { displayName: "Rat", formId: "rat", statBlockId: "stat_block_rat" },
          {
            displayName: "Raven",
            formId: "raven",
            statBlockId: "stat_block_raven",
          },
          {
            displayName: "Spider",
            formId: "spider",
            statBlockId: "stat_block_spider",
          },
          {
            displayName: "Weasel",
            formId: "weasel",
            statBlockId: "stat_block_weasel",
          },
        ],
        additionalNormalFormEligibility: {
          kind: "challengeRatingZeroBeast",
        },
      });
    }
  });

  test("decodes Phantom Steed as a catalog-backed mount with a speed override", () => {
    const phantomSteed = decodeUnitRecordSync(phantomSteedInput);

    expect(phantomSteed.kind).toBe("spell");
    if (phantomSteed.kind !== "spell") {
      throw new Error("Expected Phantom Steed spell record.");
    }
    expect(phantomSteed.mechanics.family).toBe("spawned_creature");
    if (phantomSteed.mechanics.family !== "spawned_creature") {
      throw new Error("Expected spawned creature mechanics.");
    }

    expect(phantomSteed.mechanics.duration).toEqual({
      kind: "timed",
      value: { unit: "hour", amount: 1 },
    });
    expect(phantomSteed.mechanics.creature).toEqual({
      kind: "catalog_ref",
      monsterId: "stat_block_riding_horse",
      displayName: "Riding Horse",
      overrides: {
        speeds: [
          {
            kind: "walk",
            feet: { kind: "literal", value: 100 },
          },
        ],
      },
    });
    expect(phantomSteed.mechanics.control).toBeUndefined();
    expect(phantomSteed.mechanics.mount).toEqual({
      riderPermission: "caster_or_chosen_creature",
      hourlyTravelMiles: 13,
      createdEquipment: {
        items: ["saddle", "bit", "bridle"],
        vanishesIfCarriedMoreThanFeetFromCreature: 10,
      },
    });
    expect(phantomSteed.mechanics.dismissal).toEqual({
      onSpawnedCreatureDamage: "spell_ends",
      onSpellEnd: {
        kind: "gradual_fade",
        riderDismountGrace: { unit: "minute", amount: 1 },
      },
    });
  });

  test("rejects blank Find Familiar form catalog references", () => {
    expect(
      Result.isFailure(
        decodeUnitRecordResult({
          ...spawnedCompanionInput,
          mechanics: {
            ...spawnedCompanionInput.mechanics,
            creature: {
              kind: "familiar_form_catalog",
              normalForms: [
                {
                  displayName: " ",
                  formId: "",
                  statBlockId: "\t",
                },
              ],
              additionalNormalFormEligibility: {
                kind: "challengeRatingZeroBeast",
              },
            },
          },
        }),
      ),
    ).toBe(true);
  });

  test("authors Fighter 2 grants through canonical feature Unit ids", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const fighter = result.catalog.requireUnit("class_fighter");
      const actionSurge = result.catalog.requireUnit("fighter_action_surge");
      const tacticalMind = result.catalog.requireUnit("fighter_tactical_mind");

      expect(fighter).toMatchObject({
        kind: "class",
        featureGrants: expect.arrayContaining([
          { level: 2, unitId: "fighter_action_surge" },
          { level: 2, unitId: "fighter_tactical_mind" },
        ]),
      });
      expect(
        result.catalog
          .listUnits()
          .some((unit) => unit.id === "fighter_action_surge_l2"),
      ).toBe(false);
      expect(actionSurge).toMatchObject({
        acquiredAtLevel: 2,
        kind: "class_feature",
        mechanics: {
          family: "activation",
          resource: {
            cap: {
              axis: "class",
              base: 1,
              kind: "threshold_tiers",
              tiers: [{ atLevel: 17, value: 2 }],
            },
            kind: "use_count",
          },
          usageLimit: { kind: "once_per_turn" },
        },
      });
      expect(tacticalMind).toMatchObject({
        acquiredAtLevel: 2,
        kind: "class_feature",
        mechanics: {
          family: "failed_ability_check_resource_boost",
          spends: { resourceUnitId: "fighter_second_wind" },
        },
      });
    }
  });

  test("installs Bard level 4 Ability Score Improvement as a feat-selection grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_bard")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 4, unitId: "bard_ability_score_improvement_l4" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("bard_ability_score_improvement_l4"),
    ).toMatchObject({
      acquiredAtLevel: 4,
      className: "bard",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            category: "general",
            kind: "grant_feat",
            openFallback: "any_qualifying_feat",
          },
        ],
      },
    });
  });

  test("installs Druid level 4 Ability Score Improvement as a feat-selection grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_druid")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 4, unitId: "druid_ability_score_improvement_l4" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("druid_ability_score_improvement_l4"),
    ).toMatchObject({
      acquiredAtLevel: 4,
      className: "druid",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            category: "general",
            kind: "grant_feat",
            openFallback: "any_qualifying_feat",
          },
        ],
      },
    });
  });

  test("installs Monk level 4 Ability Score Improvement beside Slow Fall", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_monk")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 4, unitId: "monk_ability_score_improvement_l4" },
        { level: 4, unitId: "monk_slow_fall" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("monk_ability_score_improvement_l4"),
    ).toMatchObject({
      acquiredAtLevel: 4,
      className: "monk",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            category: "general",
            kind: "grant_feat",
            openFallback: "any_qualifying_feat",
          },
        ],
      },
    });
  });

  test("installs Ranger level 4 Ability Score Improvement as a feat-selection grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_ranger")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 4, unitId: "ranger_ability_score_improvement_l4" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("ranger_ability_score_improvement_l4"),
    ).toMatchObject({
      acquiredAtLevel: 4,
      className: "ranger",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            category: "general",
            kind: "grant_feat",
            openFallback: "any_qualifying_feat",
          },
        ],
      },
    });
  });

  test("installs Sorcerer level 4 Ability Score Improvement as a feat-selection grant", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("class_sorcerer")).toMatchObject({
      featureGrants: expect.arrayContaining([
        { level: 4, unitId: "sorcerer_ability_score_improvement_l4" },
      ]),
      kind: "class",
    });
    expect(
      result.catalog.requireUnit("sorcerer_ability_score_improvement_l4"),
    ).toMatchObject({
      acquiredAtLevel: 4,
      className: "sorcerer",
      kind: "class_feature",
      mechanics: {
        family: "passive",
        grants: [
          {
            category: "general",
            kind: "grant_feat",
            openFallback: "any_qualifying_feat",
          },
        ],
      },
    });
  });

  test("authors Fighter Champion feature grants through canonical Unit ids", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const champion = result.catalog.requireUnit("subclass_fighter_champion");

      expect(champion).toMatchObject({
        kind: "subclass",
        className: "fighter",
        featureGrants: expect.arrayContaining([
          { level: 3, unitId: "fighter_improved_critical" },
          { level: 3, unitId: "fighter_remarkable_athlete" },
        ]),
      });
    }
  });

  test.each(levelThreeClassSpecificMechanicMismatches)(
    "rejects $unitId mechanics when authored under $wrongClassName",
    ({ unitId, wrongClassName }) => {
      const result = buildUnitCatalog({ collections: [srdUnitCollection] });

      expect(result.tag).toBe("ok");
      if (result.tag !== "ok") return;

      const unit = result.catalog.requireUnit(unitId);
      if (unit.kind !== "class_feature") {
        throw new Error(`Expected ${unitId} to be a class feature.`);
      }

      expect(
        Result.isFailure(
          Schema.decodeUnknownResult(
            Schema.toType(ClassFeatureRecordSchema),
            STRICT_OBJECT_PARSE_OPTIONS,
          )({
            ...unit,
            className: wrongClassName,
          }),
        ),
      ).toBe(true);
    },
  );

  test("keeps Action Surge authored through one canonical content record", () => {
    expect(
      existsSync(
        new URL("../../content/fighter_action_surge.dhall", import.meta.url),
      ),
    ).toBe(true);
    expect(
      existsSync(
        new URL("../../content/fighter_action_surge.json", import.meta.url),
      ),
    ).toBe(true);
    expect(
      existsSync(new URL("../../content/action_surge.dhall", import.meta.url)),
    ).toBe(false);
    expect(
      existsSync(
        new URL("../../content/fighter_action_surge_l2.dhall", import.meta.url),
      ),
    ).toBe(false);
  });

  test.each([
    {
      coinsGp: 8,
      expectedItems: [
        { kind: "selected_tool_proficiency" },
        { itemName: "Book (prayers)", kind: "draft_owned_item" },
        { itemName: "Holy Symbol", kind: "draft_owned_item" },
        { itemName: "Parchment", kind: "draft_owned_item", quantity: 10 },
        { itemName: "Robe", kind: "draft_owned_item" },
      ],
      unitId: "background_acolyte",
    },
    {
      coinsGp: 16,
      expectedItems: [
        {
          kind: "unit_ref",
          unitId: UnitIdSchema.make("weapon_dagger"),
          quantity: 2,
        },
        { kind: "selected_tool_proficiency" },
        { itemName: "Crowbar", kind: "draft_owned_item" },
        { itemName: "Pouches", kind: "draft_owned_item", quantity: 2 },
        { itemName: "Traveler's Clothes", kind: "draft_owned_item" },
      ],
      unitId: "background_criminal",
    },
    {
      coinsGp: 8,
      expectedItems: [
        {
          kind: "unit_ref",
          unitId: UnitIdSchema.make("weapon_quarterstaff"),
        },
        { kind: "selected_tool_proficiency" },
        { itemName: "Book (history)", kind: "draft_owned_item" },
        { itemName: "Parchment", kind: "draft_owned_item", quantity: 8 },
        { itemName: "Robe", kind: "draft_owned_item" },
      ],
      unitId: "background_sage",
    },
    {
      coinsGp: 14,
      expectedItems: [
        { kind: "unit_ref", unitId: UnitIdSchema.make("weapon_spear") },
        { kind: "unit_ref", unitId: UnitIdSchema.make("weapon_shortbow") },
        { itemName: "Arrows", kind: "draft_owned_item", quantity: 20 },
        { itemName: "Healer's Kit", kind: "draft_owned_item" },
        { itemName: "Quiver", kind: "draft_owned_item" },
        { itemName: "Traveler's Clothes", kind: "draft_owned_item" },
      ],
      unitId: "background_soldier",
    },
  ] satisfies ReadonlyArray<{
    readonly coinsGp: number;
    readonly expectedItems: Array<StartingEquipmentItemRef>;
    readonly unitId: string;
  }>)(
    "keeps $unitId option A free of unresolved Unit refs",
    ({ coinsGp, expectedItems, unitId }) => {
      const result = buildUnitCatalog({ collections: [srdUnitCollection] });
      const expectedItemMatchers: Array<unknown> = expectedItems;

      expect(result.tag).toBe("ok");
      if (result.tag === "ok") {
        const background = result.catalog.requireUnit(unitId);
        const optionA =
          background.kind === "background"
            ? background.startingEquipment.find(
                (choice) => choice.id === "option_a",
              )
            : undefined;

        expect(background).toMatchObject({
          kind: "background",
          startingEquipment: expect.arrayContaining([
            {
              coinsGp,
              id: "option_a",
              items: expect.arrayContaining(expectedItemMatchers),
              kind: "item_bundle",
            },
          ]),
        });

        expect(optionA?.kind).toBe("item_bundle");
        if (optionA?.kind === "item_bundle") {
          for (const item of optionA.items) {
            if (item.kind === "unit_ref") {
              expect(Option.isSome(result.catalog.getUnit(item.unitId))).toBe(
                true,
              );
            }
          }
        }
      }
    },
  );

  test("authors Savage Attacker as an optional weapon-hit damage-dice reroll", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const savageAttacker = result.catalog.requireUnit("feat_savage_attacker");

      expect(savageAttacker).toMatchObject({
        kind: "feat",
        mechanics: {
          effect: {
            choose: "either_roll",
            diceScope: "weapon_damage_dice",
            kind: "reroll_weapon_damage_dice",
          },
          family: "on_hit_trigger",
          optional: true,
          // "when you hit a target with a weapon"
          trigger: {
            kind: "attack_outcome",
            on: "attack_hit",
            filter: { anyOf: [{ attackSource: "weapon" }] },
          },
          usageLimit: { kind: "once_per_turn" },
        },
      });
    }
  });

  test("authors SRD Magic Initiate background feat specializations", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("background_acolyte")).toMatchObject({
      kind: "background",
      originFeatId: "feat_magic_initiate_cleric",
    });
    expect(result.catalog.requireUnit("feat_magic_initiate_cleric")).toEqual(
      expect.objectContaining({
        category: "origin",
        id: "feat_magic_initiate_cleric",
        kind: "feat",
        mechanics: {
          family: "magic_initiate",
          spellList: "cleric",
        },
        name: "Magic Initiate (Cleric)",
      }),
    );

    expect(result.catalog.requireUnit("feat_magic_initiate_druid")).toEqual(
      expect.objectContaining({
        category: "origin",
        id: "feat_magic_initiate_druid",
        kind: "feat",
        mechanics: {
          family: "magic_initiate",
          spellList: "druid",
        },
        name: "Magic Initiate (Druid)",
      }),
    );

    expect(result.catalog.requireUnit("background_sage")).toMatchObject({
      kind: "background",
      originFeatId: "feat_magic_initiate_wizard",
    });
    expect(result.catalog.requireUnit("feat_magic_initiate_wizard")).toEqual(
      expect.objectContaining({
        category: "origin",
        id: "feat_magic_initiate_wizard",
        kind: "feat",
        mechanics: {
          family: "magic_initiate",
          spellList: "wizard",
        },
        name: "Magic Initiate (Wizard)",
      }),
    );
  });

  test("authors Skilled as an Origin feat with three skill-or-tool proficiency choices", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const skilled = result.catalog.requireUnit("feat_skilled");

    expect(skilled).toMatchObject({
      category: "origin",
      id: "feat_skilled",
      kind: "feat",
      mechanics: {
        family: "passive",
        grants: [
          {
            kind: "grant_proficiency",
            proficiency: {
              count: 3,
              kind: "choice",
              options: expect.arrayContaining([
                { kind: "skill", skill: "perception" },
                { kind: "tool", toolId: "alchemists_supplies" },
                { kind: "tool", toolId: "thieves_tools" },
                { kind: "tool", toolId: "tool_lute" },
              ]),
            },
          },
        ],
      },
      name: "Skilled",
      provenance: {
        kind: "srd-5.2.1",
        section: "feats.md:51-57",
      },
    });
  });

  test("authors Grappler as a General feat with typed grapple benefit boundaries", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const grappler = result.catalog.requireUnit("feat_grappler");

    expect(grappler).toMatchObject({
      abilityScoreIncreaseChoice: {
        abilityScope: {
          abilities: ["str", "dex"],
          kind: "specific_abilities",
        },
        maxScore: 20,
        methods: [{ kind: "one_score", increase: 1 }],
      },
      category: "general",
      id: "feat_grappler",
      kind: "feat",
      mechanics: {
        attackAdvantage: {
          mode: "advantage",
          on: ["attack_roll"],
          target: "creature_grappled_by_you",
        },
        family: "grappler",
        fastWrestler: {
          movementCost: "no_extra_grapple_drag_cost",
          targetSize: "your_size_or_smaller",
        },
        punchAndGrab: {
          options: ["damage", "grapple"],
          trigger: "attack_action_unarmed_strike_hit_on_turn",
          usageLimit: { kind: "once_per_turn" },
        },
      },
      name: "Grappler",
      provenance: {
        kind: "srd-5.2.1",
        section: "feats.md:69-81",
      },
    });
  });

  test("authors Great Weapon Fighting as a Fighting Style feat with a typed damage die floor", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const greatWeaponFighting = result.catalog.requireUnit(
      "feat_great_weapon_fighting",
    );

    expect(greatWeaponFighting).toMatchObject({
      category: "fighting_style",
      id: "feat_great_weapon_fighting",
      kind: "feat",
      mechanics: {
        effect: {
          dieScope: "attack_damage_dice",
          kind: "floor_damage_die_results",
          minimumResult: 3,
        },
        family: "damage_die_floor",
        optional: true,
        trigger: {
          attackWeapon: {
            kind: "melee_weapon_held_with_two_hands",
            propertyGate: "two_handed_or_versatile",
          },
          kind: "attack_damage_roll",
        },
      },
      name: "Great Weapon Fighting",
      provenance: {
        kind: "srd-5.2.1",
        section: "feats.md:97-101",
      },
    });
  });

  test("authors Two-Weapon Fighting as a Fighting Style feat with a typed Light extra attack damage modifier fact", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const twoWeaponFighting = result.catalog.requireUnit(
      "feat_two_weapon_fighting",
    );

    expect(twoWeaponFighting).toMatchObject({
      category: "fighting_style",
      id: "feat_two_weapon_fighting",
      kind: "feat",
      mechanics: {
        effect: {
          appliesWhen: "not_already_adding_ability_modifier",
          kind: "permit_attack_damage_ability_modifier",
          modifierSource: "attack_ability_modifier",
        },
        family: "light_extra_attack_damage_ability_modifier",
        optional: true,
        trigger: {
          attackWeapon: {
            kind: "weapon_with_light_property",
          },
          kind: "light_property_extra_attack_damage_roll",
        },
      },
      name: "Two-Weapon Fighting",
      provenance: {
        kind: "srd-5.2.1",
        section: "feats.md:103-107",
      },
    });
  });

  test("authors Criminal's SRD Alert origin feat as one catalog identity", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("background_criminal")).toMatchObject({
      kind: "background",
      originFeatId: "alert",
    });
    expect(result.catalog.requireUnit("alert")).toEqual(
      expect.objectContaining({
        category: "origin",
        id: "alert",
        kind: "feat",
        mechanics: {
          family: "passive",
          grants: [
            {
              delta: {
                kind: "proficiency_bonus",
                sign: "+",
              },
              kind: "modify_roll_numeric",
              on: ["initiative"],
            },
            {
              ally: "willing_ally_same_combat",
              kind: "initiative_swap",
              prohibitedByCondition: "incapacitated",
              timing: "immediately_after_initiative_roll",
            },
          ],
        },
        name: "Alert",
      }),
    );
    expect(
      result.catalog.listUnits().filter((unit) => unit.id === "alert"),
    ).toHaveLength(1);
  });

  test("rejects mismatched on-hit trigger and effect families", () => {
    const decode = Schema.decodeUnknownResult(
      Schema.toType(OnHitTriggerMechanicsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const addSneakAttackDice = {
      kind: "add_attack_damage_dice",
      damageType: "same_as_attack",
      dice: {
        kind: "class_level_table",
        dieSize: 6,
        dice: [{ atLevel: 1, count: 1 }],
      },
    };
    const sapEffect = {
      kind: "modify_roll_advantage",
      mode: "disadvantage",
      on: ["attack_roll"],
      count: 1,
      expiresOn: { kind: "target_uses_or_turn_start" },
    };
    const vexLikeEffect = {
      kind: "modify_roll_advantage",
      mode: "advantage",
      on: ["attack_roll"],
      count: 1,
      expiresOn: { kind: "end_of_next_turn" },
    };
    const rerollWeaponDamageDice = {
      kind: "reroll_weapon_damage_dice",
      diceScope: "weapon_damage_dice",
      choose: "either_roll",
    };
    const cleaveEffect = {
      kind: "follow_up_attack",
      weapon: "same_weapon",
      attackRange: "melee",
      target: {
        kind: "different_creature_near_first_target",
        withinFeetOfFirstTarget: 5,
        alsoWithin: "your_reach",
        notAttackedThisTurn: false,
      },
      damageAbilityModifier: "negative_only",
    };

    const weaponHit = {
      kind: "attack_outcome",
      on: "attack_hit",
      filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
    };
    const damagingWeaponHit = { ...weaponHit, on: "attack_damage_dealt" };
    const invalidMechanics = [
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: addSneakAttackDice,
      },
      // The retired trigger kind that named Sneak Attack's filter.
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: {
          kind: "hit_with_attack_roll",
          weaponFilter: "finesse_or_ranged",
          eligibility:
            "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
        },
        usageLimit: { kind: "once_per_turn" },
        effect: addSneakAttackDice,
      },
      // A roll requirement on a mandatory rider.
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        eligibility:
          "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
        usageLimit: { kind: "once_per_turn" },
        effect: addSneakAttackDice,
      },
      // A first-target rider needs its prerequisite and its limit.
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        prerequisite: "rage_active_and_reckless_attack_used_this_turn",
        usageLimit: { kind: "once_per_turn" },
        effect: {
          kind: "add_attack_damage_dice",
          damageType: "same_as_attack",
          dice: { kind: "rage_damage_bonus", dieSize: 6 },
        },
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        eligibility:
          "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        eligibility:
          "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
        effect: rerollWeaponDamageDice,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: rerollWeaponDamageDice,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        effect: cleaveEffect,
        usageLimit: { kind: "once_per_turn" },
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: damagingWeaponHit,
        effect: vexLikeEffect,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: sapEffect,
        usageLimit: { kind: "once_per_turn" },
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: cleaveEffect,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        eligibility:
          "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
        effect: addSneakAttackDice,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: weaponHit,
        effect: rerollWeaponDamageDice,
        usageLimit: { kind: "once_per_round" },
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        prerequisite: "rage_active_and_reckless_attack_used_this_turn",
        hitLimit: "first_target_hit_this_turn",
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        effect: sapEffect,
        usageLimit: { kind: "once_per_turn" },
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: { ...weaponHit, filter: { anyOf: [] } },
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        // An alternative names at least one facet; a trigger for every attack
        // leaves out its filter.
        trigger: { ...weaponHit, filter: { anyOf: [{}] } },
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: { ...weaponHit, on: "attack_rolled" },
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: { ...weaponHit, on: "attack_missed" },
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: weaponHit,
        effect: vexLikeEffect,
      },
      {
        family: "on_hit_trigger",
        optional: true,
        trigger: damagingWeaponHit,
        effect: cleaveEffect,
        usageLimit: { kind: "once_per_turn" },
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: { on: "attack_hit", filter: weaponHit.filter },
        effect: sapEffect,
      },
      {
        family: "on_hit_trigger",
        optional: false,
        trigger: { ...weaponHit, filter: { anyOf: [{ target: "space" }] } },
        effect: sapEffect,
      },
    ];

    for (const mechanics of invalidMechanics) {
      expect(Result.isFailure(decode(mechanics))).toBe(true);
    }

    expect(
      Result.isSuccess(
        decode({
          family: "on_hit_trigger",
          optional: false,
          trigger: damagingWeaponHit,
          effect: vexLikeEffect,
        }),
      ),
    ).toBe(true);
    expect(
      Result.isSuccess(
        decode({
          family: "on_hit_trigger",
          optional: false,
          trigger: { kind: "attack_outcome", on: "attack_damage_dealt" },
          effect: vexLikeEffect,
        }),
      ),
    ).toBe(true);

    // Graze: "If your attack roll with this weapon misses a creature".
    const decodeGraze = Schema.decodeUnknownResult(
      Schema.toType(GrazeMasteryMechanicsSchema),
      STRICT_OBJECT_PARSE_OPTIONS,
    );
    const graze = {
      family: "weapon_attack_miss_damage",
      optional: true,
      trigger: { ...weaponHit, on: "attack_missed" },
      effect: {
        kind: "deal_weapon_damage",
        amount: { kind: "attack_ability_modifier" },
        damageType: { kind: "weapon_damage_type" },
        increaseLimit: "attack_ability_modifier_only",
      },
    };
    expect(Result.isSuccess(decodeGraze(graze))).toBe(true);
    expect(
      Result.isFailure(decodeGraze({ ...graze, trigger: weaponHit })),
    ).toBe(true);

    expect(
      Result.isFailure(
        decodeUnitRecordResult({
          category: "origin",
          description: "Invalid class-level damage dice without a class owner.",
          id: "invalid_class_level_damage_feat",
          kind: "feat",
          mechanics: {
            family: "on_hit_trigger",
            optional: true,
            trigger: {
              kind: "attack_outcome",
              on: "attack_hit",
              filter: {
                anyOf: [{ attackSource: "weapon", target: "creature" }],
              },
            },
            eligibility:
              "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
            usageLimit: { kind: "once_per_turn" },
            effect: addSneakAttackDice,
          },
          name: "Invalid Class-Level Damage Feat",
          provenance: { kind: "srd-5.2.1", section: "test" },
        }),
      ),
    ).toBe(true);

    expect(
      Result.isFailure(
        decodeUnitRecordResult({
          acquiredAtLevel: 1,
          className: "rogue",
          description: "Invalid redundant class ownership on damage dice.",
          id: "invalid_sneak_attack",
          kind: "class_feature",
          mechanics: {
            family: "on_hit_trigger",
            optional: true,
            trigger: {
              kind: "attack_outcome",
              on: "attack_hit",
              filter: {
                anyOf: [{ attackSource: "weapon", target: "creature" }],
              },
            },
            eligibility:
              "advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage",
            usageLimit: { kind: "once_per_turn" },
            effect: {
              ...addSneakAttackDice,
              dice: {
                ...addSneakAttackDice.dice,
                className: "fighter",
              },
            },
          },
          name: "Invalid Sneak Attack",
          provenance: { kind: "srd-5.2.1", section: "test" },
        }),
      ),
    ).toBe(true);
  });

  test("authors Orc traits with their SRD action costs and rest resets", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(result.catalog.requireUnit("orc_adrenaline_rush")).toMatchObject({
        kind: "species_trait",
        mechanics: {
          activationCost: { action: "dash", kind: "bonus_action" },
          family: "activation",
          resetCadence: { kind: "short_or_long_rest" },
        },
      });
      expect(
        result.catalog.requireUnit("orc_relentless_endurance"),
      ).toMatchObject({
        kind: "species_trait",
        mechanics: {
          effect: { kind: "prevent_drop_to_0_hp", replacementHp: 1 },
          family: "triggered_replacement",
          optional: true,
          resetCadence: { kind: "long_rest" },
          trigger: { kind: "reduced_to_0_hp_not_killed_outright" },
        },
      });
    }
  });

  test("authors Gnome species and trait source facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(result.catalog.requireUnit("species_gnome")).toMatchObject({
        kind: "species",
        species: "gnome",
        size: { kind: "fixed", size: "small" },
        speed: { walkFeet: 30 },
        traits: {
          darkvision: "species_gnome_darkvision",
          gnomishCunning: "species_gnome_gnomish_cunning",
          gnomishLineage: "species_gnome_gnomish_lineage",
        },
      });
      expect(
        result.catalog.requireUnit("species_gnome_darkvision"),
      ).toMatchObject({
        kind: "species_trait",
        species: "gnome",
        mechanics: {
          family: "passive",
          grants: [{ kind: "grant_sense", rangeFeet: 60, sense: "darkvision" }],
        },
      });
      expect(
        result.catalog.requireUnit("species_gnome_gnomish_cunning"),
      ).toMatchObject({
        kind: "species_trait",
        species: "gnome",
        mechanics: {
          family: "passive",
          grants: [
            {
              kind: "modify_roll_advantage",
              mode: "advantage",
              on: ["saving_throw"],
              saveAbilityFilter: ["int", "wis", "cha"],
            },
          ],
        },
      });
      expect(
        result.catalog.requireUnit("species_gnome_gnomish_lineage"),
      ).toMatchObject({
        kind: "species_trait",
        species: "gnome",
        mechanics: {
          choiceKey: "gnome_lineage",
          family: "species_lineage_choice",
          options: [
            {
              id: "forest_gnome",
              mechanics: {
                grants: [
                  {
                    kind: "grant_spell_access",
                    mode: "known",
                    spellId: "minor_illusion",
                  },
                  {
                    kind: "grant_spell_access",
                    mode: "prepared",
                    spellId: "speak_with_animals",
                  },
                  {
                    count: { kind: "proficiency_bonus" },
                    kind: "grant_spell_free_casts",
                    resetCadence: "long_rest",
                    spellId: "speak_with_animals",
                  },
                ],
              },
            },
            {
              clockworkDevice: {
                concurrentLimit: 3,
                creation: {
                  object: {
                    armorClass: 5,
                    hitPoints: 1,
                    kind: "clockwork_device",
                    size: "tiny",
                  },
                },
              },
              id: "rock_gnome",
              mechanics: {
                grants: [
                  {
                    kind: "grant_spell_access",
                    mode: "known",
                    spellId: "mending",
                  },
                  {
                    kind: "grant_spell_access",
                    mode: "known",
                    spellId: "prestidigitation",
                  },
                ],
              },
            },
          ],
          spellcastingAbilityChoice: {
            abilities: ["int", "wis", "cha"],
            kind: "spellcasting_ability_choice",
          },
          timing: "species_selection",
        },
      });
    }
  });

  test("authors Halfling species and trait source facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(result.catalog.requireUnit("species_halfling")).toMatchObject({
        kind: "species",
        species: "halfling",
        size: { kind: "fixed", size: "small" },
        speed: { walkFeet: 30 },
        traits: {
          brave: "species_halfling_brave",
          halflingNimbleness: "species_halfling_nimbleness",
          luck: "species_halfling_luck",
          naturallyStealthy: "species_halfling_naturally_stealthy",
        },
      });
      expect(
        result.catalog.requireUnit("species_halfling_brave"),
      ).toMatchObject({
        kind: "species_trait",
        species: "halfling",
        mechanics: {
          family: "passive",
          grants: [
            {
              conditionFilter: ["frightened"],
              kind: "modify_roll_advantage",
              mode: "advantage",
              on: ["saving_throw"],
            },
          ],
        },
      });
      expect(
        result.catalog.requireUnit("species_halfling_nimbleness"),
      ).toMatchObject({
        kind: "species_trait",
        species: "halfling",
        mechanics: {
          canStopInOccupiedSpace: false,
          family: "creature_space_movement_permission",
          moveThrough: {
            creatureSizeRelationToSelf: "larger",
            kind: "occupied_creature_space",
          },
        },
      });
      expect(result.catalog.requireUnit("species_halfling_luck")).toMatchObject(
        {
          kind: "species_trait",
          species: "halfling",
          mechanics: {
            family: "d20_test_natural_one_reroll",
            optional: true,
            reroll: {
              kind: "reroll_triggering_d20",
              use: "new_roll",
            },
            trigger: {
              dieFace: 1,
              kind: "d20_test_roll_is",
            },
          },
        },
      );
      expect(
        result.catalog.requireUnit("species_halfling_naturally_stealthy"),
      ).toMatchObject({
        kind: "species_trait",
        species: "halfling",
        mechanics: {
          action: "hide",
          allowedObscurement: {
            creatureSizeRelationToSelf: "at_least_one_size_larger",
            kind: "obscured_only_by_creature",
          },
          family: "hide_action_obscurement_permission",
        },
      });
    }
  });

  test("authors Human species and trait source facts", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(result.catalog.requireUnit("species_human")).toMatchObject({
        kind: "species",
        species: "human",
        size: { kind: "choice", options: ["medium", "small"] },
        speed: { walkFeet: 30 },
        traits: {
          resourceful: "species_human_resourceful",
          skillful: "species_human_skillful",
          versatile: "species_human_versatile",
        },
      });
      expect(
        result.catalog.requireUnit("species_human_resourceful"),
      ).toMatchObject({
        kind: "species_trait",
        species: "human",
        mechanics: {
          family: "rest_triggered_heroic_inspiration",
          grant: { kind: "heroic_inspiration" },
          trigger: { kind: "finish_rest", rest: "long" },
        },
      });
      expect(
        result.catalog.requireUnit("species_human_skillful"),
      ).toMatchObject({
        kind: "species_trait",
        species: "human",
        mechanics: {
          family: "passive",
          grants: [
            {
              kind: "grant_proficiency",
              proficiency: {
                count: 1,
                kind: "choice",
                options: expect.arrayContaining([
                  { kind: "skill", skill: "perception" },
                  { kind: "skill", skill: "stealth" },
                  { kind: "skill", skill: "survival" },
                ]),
              },
            },
          ],
        },
      });
      expect(
        result.catalog.requireUnit("species_human_versatile"),
      ).toMatchObject({
        kind: "species_trait",
        species: "human",
        mechanics: {
          family: "passive",
          grants: [{ category: "origin", kind: "grant_feat" }],
        },
      });
    }
  });

  test("validates installed species trait refs against the species aggregate", () => {
    const missingTraitCollection = {
      ...srdUnitCollection,
      units: srdUnitCollection.units.filter(
        (unit) => unit.id !== "species_tiefling_darkvision",
      ),
    } satisfies SrdUnitCollection;
    const missingTrait = buildUnitCatalog({
      collections: [missingTraitCollection],
    });

    expect(missingTrait).toMatchObject({
      tag: "invalid",
      issues: [
        {
          code: "unknownUnitReference",
          referringUnitId: "species_tiefling",
          referencedUnitId: "species_tiefling_darkvision",
        },
      ],
    });

    const mismatchedTraitCollection = {
      ...srdUnitCollection,
      units: srdUnitCollection.units.map((unit) =>
        unit.id === "species_tiefling_darkvision"
          ? ({ ...unit, species: "dwarf" } as Srd521Unit)
          : unit,
      ),
    } satisfies SrdUnitCollection;
    const mismatchedTrait = buildUnitCatalog({
      collections: [mismatchedTraitCollection],
    });

    expect(mismatchedTrait).toMatchObject({
      tag: "invalid",
      issues: [
        {
          code: "invalidSpeciesTraitReference",
          speciesUnitId: "species_tiefling",
          traitUnitId: "species_tiefling_darkvision",
          expectedSpecies: "tiefling",
          actualKind: "species_trait",
          actualSpecies: "dwarf",
        },
      ],
    });
  });

  test("rejects duplicate Unit ids across SRD collections", () => {
    const duplicate = buildUnitCatalog({
      collections: [srdUnitCollection, srdUnitCollection],
    });

    expect(duplicate.tag).toBe("invalid");
    if (duplicate.tag === "invalid") {
      expect(duplicate.issues).toContainEqual({
        code: "duplicateUnitId",
        unitId: "class_fighter",
      });
    }
  });

  test("rejects duplicate spellcasting class ownership", () => {
    const bard = srdUnitCollection.units.find(
      (unit) => unit.id === "class_bard",
    );
    if (bard === undefined) {
      throw new Error("class_bard fixture missing from SRD collection");
    }
    const duplicateBard = {
      ...bard,
      id: UnitIdSchema.make("class_bard_duplicate"),
    } satisfies Srd521Unit;
    const duplicate = buildUnitCatalog({
      collections: [
        defineSrdUnitCollection({
          units: [...srdUnitCollection.units, duplicateBard],
        }),
      ],
    });

    expect(duplicate).toMatchObject({
      tag: "invalid",
      issues: [
        {
          className: "bard",
          code: "duplicateSpellcastingClassName",
          unitIds: ["class_bard", "class_bard_duplicate"],
        },
      ],
    });
  });

  test("rejects malformed SRD collections with mixed provenance", () => {
    const privateRecord = decodeUnitRecordSync({
      ...srdUnitCollection.units[0],
      provenance: {
        kind: "xphb",
        section: "structured-input-only",
      },
    });
    const malformedCollection: SrdUnitCollection = {
      kind: "srdUnitCollection",
      provenance: { kind: "srd-5.2.1" },
      units: srdUnitCollection.units.map((unit) =>
        // Cast justification: this test simulates a corrupted SRD collection
        // after generic Unit decoding accepted a non-SRD provenance.
        unit.id === privateRecord.id ? (privateRecord as Srd521Unit) : unit,
      ),
    };

    expect(buildUnitCatalog({ collections: [malformedCollection] })).toEqual({
      tag: "invalid",
      issues: [
        {
          actual: privateRecord.provenance,
          code: "mixedProvenance",
          collectionKind: "srdUnitCollection",
          expected: { kind: "srd-5.2.1" },
          unitId: privateRecord.id,
        },
      ],
    });
  });

  test("rejects SRD collections with unresolved starting-equipment Unit refs", () => {
    const soldierInput = srdUnitCollection.units.find(
      (unit) => unit.id === "background_soldier",
    );
    if (soldierInput === undefined) {
      throw new Error("background_soldier fixture missing from SRD collection");
    }

    const brokenSoldier = decodeUnitRecordSync({
      ...soldierInput,
      startingEquipment: [
        {
          id: "option_a",
          items: [{ kind: "unit_ref", unitId: "missing_equipment" }],
          kind: "item_bundle",
        },
      ],
    }) as Srd521Unit;
    const malformedCollection = defineSrdUnitCollection({
      units: [brokenSoldier],
    });

    expect(buildUnitCatalog({ collections: [malformedCollection] })).toEqual({
      tag: "invalid",
      issues: [
        {
          code: "unknownUnitReference",
          referringUnitId: "background_soldier",
          referencedUnitId: "missing_equipment",
        },
      ],
    });
  });

  test("allows class spell access without admitting selected Spell Units", () => {
    const collectionWithoutRayOfFrost = defineSrdUnitCollection({
      units: srdUnitCollection.units.filter(
        (unit) => unit.id !== "ray_of_frost",
      ),
    });
    const result = buildUnitCatalog({
      collections: [collectionWithoutRayOfFrost],
    });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(
        result.catalog.listUnits().some((unit) => unit.id === "ray_of_frost"),
      ).toBe(false);
    }
  });

  test("installs Insect Plague as a level-5 ongoing area spell", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      const insectPlague = result.catalog.requireUnit("insect_plague");

      expect(insectPlague).toMatchObject({
        id: "insect_plague",
        kind: "spell",
        mechanics: {
          family: "ongoing_effect",
          level: 5,
          school: "conjuration",
          range: { kind: "point", feet: 300 },
          duration: {
            kind: "concentration",
            upTo: { amount: 10, unit: "minute" },
          },
        },
      });
      if (
        insectPlague.kind !== "spell" ||
        insectPlague.mechanics.family !== "ongoing_effect"
      ) {
        throw new Error("Expected Insect Plague ongoing spell record.");
      }
      expect(insectPlague.mechanics.initialPhase).toMatchObject({
        kind: "save_gate",
        ability: "con",
        onFail: {
          kind: "damage",
          amount: {
            kind: "linear_per_level",
            axis: "slot",
            startingAtLevel: 5,
            base: { dice: 4, dieSize: 10 },
            perLevel: { dice: 1 },
          },
          damageType: "piercing",
        },
        onSuccess: { kind: "half_damage" },
      });
      expect(insectPlague.mechanics.operations).toHaveLength(3);
    }
  });

  test("retains authored execution facts for persistent and modal spell procedures", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    expect(result.catalog.requireUnit("cloudkill")).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "ongoing_effect",
        initialPhase: {
          usageLimit: {
            kind: "once_per_turn",
            limitGroup: "cloudkill_save_per_turn",
          },
        },
        operations: [
          { trigger: { kind: "passive" } },
          {
            trigger: { kind: "on_caster_turn_start" },
            effect: {
              kind: "move_area",
              distanceFeet: 10,
              direction: "away_from_caster",
            },
          },
          {
            trigger: { kind: "on_area_moves_into_creature_space" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "cloudkill_save_per_turn",
            },
          },
          {
            trigger: { kind: "on_creature_enters_area" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "cloudkill_save_per_turn",
            },
          },
          {
            trigger: { kind: "on_creature_ends_turn_in_area" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "cloudkill_save_per_turn",
            },
          },
        ],
      },
    });
    expect(result.catalog.requireUnit("insect_plague")).toMatchObject({
      kind: "spell",
      mechanics: {
        initialPhase: {
          usageLimit: {
            kind: "once_per_turn",
            limitGroup: "insect_plague_save_per_turn",
          },
        },
        operations: [
          { trigger: { kind: "passive" } },
          {
            trigger: { kind: "on_creature_enters_area" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "insect_plague_save_per_turn",
            },
          },
          {
            trigger: { kind: "on_creature_ends_turn_in_area" },
            usageLimit: {
              kind: "once_per_turn",
              limitGroup: "insect_plague_save_per_turn",
            },
          },
        ],
      },
    });
    expect(result.catalog.requireUnit("grease")).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "ongoing_effect",
        attachment: {
          value: { shape: { kind: "ground_square", sideFeet: 10 } },
        },
        operations: [
          {
            trigger: { kind: "passive" },
            effect: { kind: "area_is_difficult_terrain" },
          },
          { trigger: { kind: "on_creature_enters_area" } },
          { trigger: { kind: "on_creature_ends_turn_in_area" } },
        ],
      },
    });
    expect(result.catalog.requireUnit("find_familiar")).toMatchObject({
      kind: "spell",
      mechanics: {
        companionLifecycle: {
          kind: "bound_companion",
          touchSpellDelivery: {
            spellRange: "touch",
            companionWithinFeetOfCaster: 100,
            companionCost: "reaction",
          },
          temporaryDismissal: {
            recall: {
              cost: "magic_action",
              placement: {
                kind: "unoccupied_space_within_feet_of_caster",
                maxDistanceFeet: 30,
              },
            },
          },
          recast: {
            existingCompanion: "adopt_new_eligible_form",
            zeroHitPointDisappearance: "reappear",
          },
        },
      },
    });
    expect(result.catalog.requireUnit("sleep")).toMatchObject({
      kind: "spell",
      mechanics: {
        phases: [
          {
            autoSuccessIfTarget: {
              kind: "any",
              predicates: [
                { kind: "does_not_sleep" },
                {
                  kind: "has_condition_immunity",
                  condition: "exhaustion",
                },
              ],
            },
            onFail: {
              kind: "composite",
              effects: [
                { kind: "apply_condition", condition: "incapacitated" },
                {
                  kind: "target_effect_escape_action",
                  actor: "another_creature",
                  cost: "action",
                  method: "shake_awake",
                  outcome: "end_current_effect",
                },
              ],
            },
          },
        ],
      },
    });
    expect(result.catalog.requireUnit("ensnaring_strike")).toMatchObject({
      kind: "spell",
      mechanics: {
        initialPhase: {
          onFail: {
            kind: "composite",
            effects: [
              { kind: "apply_condition", condition: "restrained" },
              {
                kind: "target_effect_escape_action",
                actor: "target_or_creature_within_reach",
                cost: "action",
                method: "strength_athletics_against_spell_save_dc",
                outcome: "end_current_spell",
              },
            ],
          },
        },
      },
    });
    expect(result.catalog.requireUnit("thaumaturgy")).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "modal_ongoing_effect",
        concurrentEffectLimit: {
          maximumActive: 3,
          appliesTo: "spell_duration_modes",
        },
        mode: {
          options: [
            { id: "altered_eyes", effectDuration: "spell_duration" },
            {
              id: "booming_voice",
              effectDuration: "spell_duration",
              effects: [{ kind: "modify_roll_advantage" }],
            },
            { id: "fire_play", effectDuration: "spell_duration" },
            { id: "invisible_hand", effectDuration: "instantaneous" },
            { id: "phantom_sound", effectDuration: "instantaneous" },
            { id: "tremors", effectDuration: "spell_duration" },
          ],
        },
      },
    });
  });

  test("rejects class subclass choices that point at a different class subclass", () => {
    const fighter = srdUnitCollection.units.find(
      (unit) => unit.id === "class_fighter",
    );
    if (fighter?.kind !== "class") {
      throw new Error("class_fighter fixture missing from SRD collection");
    }
    const brokenFighter = decodeUnitRecordSync({
      ...fighter,
      subclassChoices: [
        {
          level: 3,
          options: ["subclass_wizard_evoker"],
        },
      ],
    }) as Srd521Unit;
    const malformedCollection = defineSrdUnitCollection({
      units: srdUnitCollection.units.map((unit) =>
        unit.id === "class_fighter" ? brokenFighter : unit,
      ),
    });

    expect(buildUnitCatalog({ collections: [malformedCollection] })).toEqual({
      tag: "invalid",
      issues: [
        {
          actualClassName: "wizard",
          actualKind: "subclass",
          classUnitId: "class_fighter",
          code: "invalidSubclassChoiceReference",
          expectedClassName: "fighter",
          subclassUnitId: "subclass_wizard_evoker",
        },
      ],
    });
  });

  test("defineSrdUnitCollection rejects non-SRD Units", () => {
    const privateRecord = decodeUnitRecordSync({
      ...srdUnitCollection.units[0],
      provenance: {
        kind: "xphb",
        section: "structured-input-only",
      },
    });

    expect(() =>
      defineSrdUnitCollection({
        units: [privateRecord as Srd521Unit],
      }),
    ).toThrow("SRD Unit collection contains non-SRD provenance");
  });

  test("allows non-Wizard class spell access without admitting selected Spell Units", () => {
    const collectionWithoutHellishRebuke = defineSrdUnitCollection({
      units: srdUnitCollection.units.filter(
        (unit) => unit.id !== "hellish_rebuke",
      ),
    });
    const result = buildUnitCatalog({
      collections: [collectionWithoutHellishRebuke],
    });

    expect(result.tag).toBe("ok");
    if (result.tag === "ok") {
      expect(
        result.catalog.listUnits().some((unit) => unit.id === "hellish_rebuke"),
      ).toBe(false);
    }
  });

  test("installs the spell dependencies required by Gnomish Lineage", () => {
    const result = buildUnitCatalog({ collections: [srdUnitCollection] });

    expect(result.tag).toBe("ok");
    if (result.tag !== "ok") return;

    const mending = result.catalog.requireUnit("mending");
    const prestidigitation = result.catalog.requireUnit("prestidigitation");
    const speakWithAnimals = result.catalog.requireUnit("speak_with_animals");

    expect(mending).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "object_repair",
        effect: {
          kind: "repair_object_break_or_tear",
          leavesNoTrace: true,
          maxDimensionFeet: 1,
          restoresMagic: false,
        },
      },
    });
    expect(prestidigitation).toMatchObject({
      kind: "spell",
      mechanics: {
        family: "minor_magic_effect_menu",
        nonInstantaneousEffectLimit: 3,
      },
    });
    if (
      prestidigitation.kind !== "spell" ||
      prestidigitation.mechanics.family !== "minor_magic_effect_menu"
    ) {
      throw new Error("Expected Prestidigitation minor magic effect menu.");
    }
    expect(Object.keys(prestidigitation.mechanics.effects)).toHaveLength(6);
    expect(speakWithAnimals).toMatchObject({
      kind: "spell",
      mechanics: { family: "activation" },
    });
  });
});
