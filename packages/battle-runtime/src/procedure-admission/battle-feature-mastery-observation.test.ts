import { unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  battleUnitSupportProfilesForUnit,
  parseSupportedUnitFeatureProfile,
} from "../unit-feature-support.ts";
import { admitAtomicClassFeatureProcedure } from "./atomic-class-feature.ts";
import { admitAtomicSpeciesTraitProcedure } from "./atomic-species-trait-procedure.ts";
import { admitResourceFeature } from "./resource-feature-admission.ts";
import { admitWeaponMasteryProcedure } from "./weapon-mastery.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("Battle feature observation catalog must build.");
}

const units = catalogResult.catalog.listUnits();
const DRACONIC_ANCESTRY_DAMAGE_TYPES = [
  "acid",
  "cold",
  "fire",
  "lightning",
  "poison",
] as const;

const EXPECTED_OBSERVED_ROOT_IDS = [
  "alert",
  "barbarian_brutal_strike",
  "barbarian_danger_sense",
  "barbarian_extra_attack",
  "barbarian_fast_movement",
  "barbarian_feral_instinct",
  "barbarian_frenzy",
  "barbarian_instinctive_pounce",
  "barbarian_mindless_rage",
  "barbarian_primal_knowledge",
  "barbarian_retaliation",
  "bard_bardic_inspiration",
  "bard_countercharm",
  "bard_cutting_words",
  "cleric_blessed_healer",
  "cleric_disciple_of_life",
  "cleric_divine_spark",
  "cleric_preserve_life",
  "cleric_sear_undead",
  "cleric_turn_undead",
  "defense",
  "druid_lands_aid",
  "druid_natures_ward",
  "druid_wild_companion",
  "druid_wild_shape",
  "dwarf_dwarven_resilience",
  "feat_archery",
  "feat_boon_of_combat_prowess",
  "feat_grappler",
  "feat_great_weapon_fighting",
  "feat_savage_attacker",
  "feat_two_weapon_fighting",
  "fighter_extra_attack",
  "fighter_heroic_warrior",
  "fighter_improved_critical",
  "fighter_indomitable",
  "fighter_remarkable_athlete",
  "fighter_tactical_master",
  "fighter_tactical_mind",
  "fighter_tactical_shift",
  "fighter_three_extra_attacks",
  "fighter_two_extra_attacks",
  "mastery_cleave",
  "mastery_graze",
  "mastery_nick",
  "mastery_push",
  "mastery_sap",
  "mastery_slow",
  "mastery_topple",
  "mastery_vex",
  "monk_acrobatic_movement",
  "monk_deflect_attacks",
  "monk_evasion",
  "monk_extra_attack",
  "monk_martial_arts",
  "monk_monks_focus",
  "monk_open_hand_technique",
  "monk_self_restoration",
  "monk_slow_fall",
  "monk_stunning_strike",
  "monk_unarmored_movement",
  "orc_adrenaline_rush",
  "orc_relentless_endurance",
  "paladin_abjure_foes",
  "paladin_aura_expansion",
  "paladin_aura_of_courage",
  "paladin_aura_of_devotion",
  "paladin_aura_of_protection",
  "paladin_divine_sense",
  "paladin_extra_attack",
  "paladin_radiant_strikes",
  "paladin_sacred_weapon",
  "ranger_extra_attack",
  "ranger_hunters_lore",
  "ranger_roving",
  "rogue_cunning_action",
  "rogue_cunning_strike",
  "rogue_evasion",
  "rogue_fast_hands",
  "rogue_reliable_talent",
  "rogue_second_story_work",
  "rogue_sneak_attack",
  "rogue_steady_aim",
  "rogue_supreme_sneak",
  "rogue_uncanny_dodge",
  "sorcerer_sorcery_incarnate",
  "species_dragonborn_breath_weapon",
  "species_dragonborn_damage_resistance",
  "species_elf_fey_ancestry",
  "species_elf_trance",
  "species_gnome_gnomish_cunning",
  "species_goliath_powerful_build",
  "species_halfling_brave",
  "species_halfling_luck",
  "species_halfling_naturally_stealthy",
  "species_halfling_nimbleness",
  "warlock_dark_ones_blessing",
  "warlock_dark_ones_own_luck",
  "wizard_empowered_evocation",
  "wizard_potent_cantrip",
  "wizard_sculpt_spells",
] as const;

const EXPECTED_SOURCE_FACT_ONLY_ROOT_IDS = [
  "species_dragonborn_breath_weapon",
  "species_dragonborn_damage_resistance",
] as const;

const EXPECTED_CONTEXTUAL_OR_SUPPORT_ONLY_ROOT_IDS = [
  "barbarian_brutal_strike",
  "barbarian_feral_instinct",
  "barbarian_instinctive_pounce",
  "barbarian_mindless_rage",
  "barbarian_primal_knowledge",
  "bard_countercharm",
  "cleric_sear_undead",
  "druid_natures_ward",
  "druid_wild_companion",
  "fighter_heroic_warrior",
  "fighter_improved_critical",
  "fighter_tactical_master",
  "fighter_tactical_shift",
  "mastery_cleave",
  "mastery_graze",
  "mastery_nick",
  "mastery_push",
  "mastery_sap",
  "mastery_slow",
  "mastery_topple",
  "mastery_vex",
  "monk_monks_focus",
  "monk_self_restoration",
  "paladin_aura_expansion",
  "paladin_aura_of_courage",
  "paladin_aura_of_devotion",
  "paladin_aura_of_protection",
  "ranger_hunters_lore",
  "rogue_cunning_action",
  "sorcerer_sorcery_incarnate",
  "species_dragonborn_damage_resistance",
  "species_elf_trance",
  "wizard_empowered_evocation",
  "wizard_sculpt_spells",
] as const;

const CANONICAL_BATTLE_VISIBLE_SUBSET_ROOT_IDS = [
  "druid_wild_shape",
  "fighter_indomitable",
  "mastery_push",
  "monk_acrobatic_movement",
  "monk_monks_focus",
  "rogue_fast_hands",
  "species_halfling_luck",
  "species_halfling_naturally_stealthy",
  "species_halfling_nimbleness",
] as const;

function hasSupportObservation(
  unit: AuthoredUnitSource,
  result: ReturnType<typeof battleUnitSupportProfilesForUnit>,
): boolean {
  return (
    (Result.isSuccess(result) && result.success.length > 0) ||
    admitResourceFeature(unit).tag !== "notBattleOwned"
  );
}

function minimumOwningClassContext(unit: AuthoredUnitSource) {
  return unit.kind === "class_feature"
    ? [
        {
          className: unit.className,
          level: classLevel(unit.acquiredAtLevel),
        },
      ]
    : [];
}

describe("Battle feature and mastery support observations", () => {
  test("reproduces the exact observed roots without double-counting source-fact variants", () => {
    const baseObserved = new Set<string>();
    const sourceFactObserved = new Set<string>();

    for (const unit of units) {
      if (
        hasSupportObservation(unit, battleUnitSupportProfilesForUnit({ unit }))
      ) {
        baseObserved.add(unit.id);
      }
      for (const draconicAncestryDamageType of DRACONIC_ANCESTRY_DAMAGE_TYPES) {
        if (
          hasSupportObservation(
            unit,
            battleUnitSupportProfilesForUnit({
              unit,
              sourceFacts: { draconicAncestryDamageType },
            }),
          )
        ) {
          sourceFactObserved.add(unit.id);
        }
      }
    }

    const observed = new Set([...baseObserved, ...sourceFactObserved]);
    expect(baseObserved.size).toBe(
      EXPECTED_OBSERVED_ROOT_IDS.length -
        EXPECTED_SOURCE_FACT_ONLY_ROOT_IDS.length,
    );
    expect(
      [...sourceFactObserved].filter((id) => !baseObserved.has(id)).sort(),
    ).toEqual([...EXPECTED_SOURCE_FACT_ONLY_ROOT_IDS]);
    expect([...observed].sort()).toEqual([...EXPECTED_OBSERVED_ROOT_IDS]);
    expect(observed.size).toBe(EXPECTED_OBSERVED_ROOT_IDS.length);
  });

  test("keeps contextual and support-only overlap separate from admission evidence", () => {
    const contextualOrSupportOnly = units.flatMap((unit) => {
      const observed = DRACONIC_ANCESTRY_DAMAGE_TYPES.some(
        (draconicAncestryDamageType) =>
          hasSupportObservation(
            unit,
            battleUnitSupportProfilesForUnit({
              unit,
              sourceFacts: { draconicAncestryDamageType },
            }),
          ),
      );
      if (!observed) return [];
      const singularProfile = parseSupportedUnitFeatureProfile(
        unit,
        minimumOwningClassContext(unit),
        { draconicAncestryDamageType: "acid" },
      );
      const resourceFeature = admitResourceFeature(unit);
      const remainsContextualResourceFeature =
        resourceFeature.tag === "admitted" &&
        resourceFeature.procedure.kind === "monkFocus";
      return singularProfile === null || remainsContextualResourceFeature
        ? [unit.id]
        : [];
    });

    expect(contextualOrSupportOnly.sort()).toEqual([
      ...EXPECTED_CONTEXTUAL_OR_SUPPORT_ONLY_ROOT_IDS,
    ]);
    const canonicalSubset = new Set(
      CANONICAL_BATTLE_VISIBLE_SUBSET_ROOT_IDS.map(unitId),
    );
    expect(
      contextualOrSupportOnly
        .filter((id) => canonicalSubset.has(unitId(id)))
        .sort(),
    ).toEqual(["mastery_push", "monk_monks_focus"]);
  });

  test("records exact consumed and unowned evidence for every canonical subset root", () => {
    const evidenceCounts = Object.fromEntries(
      CANONICAL_BATTLE_VISIBLE_SUBSET_ROOT_IDS.map((id) => {
        const unit = units.find((candidate) => candidate.id === id);
        if (unit === undefined) {
          throw new Error(`Missing canonical Unit ${id}.`);
        }
        const resourceFeature = admitResourceFeature(unit);
        if (resourceFeature.tag === "admitted") {
          if (resourceFeature.procedure.kind === "monkFocus") {
            const admitted = resourceFeature.procedure.admitted;
            return [
              id,
              {
                consumed: admitted.evidence.filter(
                  ({ disposition }) => disposition === "consumed",
                ).length,
                unowned: admitted.evidence.filter(
                  ({ disposition }) => disposition === "unowned",
                ).length,
              },
            ];
          }
          const admitted = resourceFeature.procedure.admitted;
          return [
            id,
            {
              consumed: admitted.evidence.consumed.length,
              unowned: admitted.evidence.unowned.length,
            },
          ];
        }
        const atomicClass = admitAtomicClassFeatureProcedure(unit);
        if (atomicClass.tag === "admitted") {
          return [
            id,
            {
              consumed: atomicClass.procedure.evidence.consumed.length,
              unowned: atomicClass.procedure.evidence.unowned.length,
            },
          ];
        }
        const atomicSpecies = admitAtomicSpeciesTraitProcedure(unit);
        if (atomicSpecies.tag === "admitted") {
          return [
            id,
            {
              consumed: atomicSpecies.procedure.evidence.consumed.length,
              unowned: atomicSpecies.procedure.evidence.unowned.length,
            },
          ];
        }
        const mastery = admitWeaponMasteryProcedure(unit);
        if (mastery.tag === "admitted") {
          return [
            id,
            {
              consumed: mastery.procedure.evidence.consumed.length,
              unowned: mastery.procedure.evidence.unowned.length,
            },
          ];
        }
        throw new Error(`Canonical Unit ${id} has no Battle evidence owner.`);
      }),
    );

    expect(evidenceCounts).toEqual({
      druid_wild_shape: { consumed: 7, unowned: 0 },
      fighter_indomitable: { consumed: 1, unowned: 0 },
      mastery_push: { consumed: 1, unowned: 0 },
      monk_acrobatic_movement: { consumed: 1, unowned: 0 },
      monk_monks_focus: { consumed: 6, unowned: 3 },
      rogue_fast_hands: { consumed: 1, unowned: 0 },
      species_halfling_luck: { consumed: 1, unowned: 0 },
      species_halfling_naturally_stealthy: { consumed: 1, unowned: 0 },
      species_halfling_nimbleness: { consumed: 1, unowned: 0 },
    });
  });
});
