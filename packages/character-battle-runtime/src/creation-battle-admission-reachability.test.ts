import { describe, expect, test } from "vitest";
import { Option, Result } from "effect";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  battleUnitRefWithSupportProfiles,
  type CharacterBattleClassLevelInits,
} from "@dnd/battle-runtime";
import {
  characterBuildUnitRefs,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  ELVEN_LINEAGE_CHOICE_KEY,
  FIENDISH_LEGACY_CHOICE_KEY,
  GIANT_ANCESTRY_CHOICE_KEY,
  GNOMISH_LINEAGE_CHOICE_KEY,
  SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
  PHASE1_CLASS_FIGHTER_UNIT_ID,
  PHASE1_WEAPON_MASTERY_UNIT_IDS,
  SPECIES_ORIGIN_FEAT_CHOICE_KEY,
  SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
  SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
  SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  type CharacterDraftPath,
  type CreationChoiceOptionId,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
  type PreferredSupportedFillOptionIdsBySource,
} from "@dnd/character-creation-runtime/test-support";

import { admitWeaponDefinition } from "@dnd/battle-runtime/weapon-definition-admission";

import { characterBattleSupportAdmission } from "./battle-support-profiles.ts";

/**
 * Creation → battle admission reachability join (issue #528, Step 2): the
 * species axis is enumerated from `SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS`
 * itself, so a manifest addition auto-extends coverage — a newly admitted
 * species that battle rejects breaks CI with no test edit. Per species, one
 * minimal finalized Fighter 1 build goes through the real creation path and
 * then through `characterBattleSupportAdmission`; every emitted Unit ref is
 * additionally re-admitted through `battleUnitRefWithSupportProfiles` with the
 * admission's own `sourceFacts` and classLevels threaded in, so the record
 * names the exact failing trait Unit rather than only the build. A species
 * with new mandatory creation choices fails loudly in
 * `SPECIES_REACHABILITY_OPTIONS` until its entry is added — also the gate
 * working.
 */
const catalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (catalogResult.tag !== "ok") {
  throw new Error("Reachability join test catalog must build.");
}
const unitLibrary = catalogResult.catalog;

const FIGHTER_ONE_CLASS_LEVELS = [
  { className: "fighter", level: 1 },
] as const satisfies CharacterBattleClassLevelInits;

type SpeciesReachabilityChoiceOptions = {
  readonly preferredOptionIdsBySource?: PreferredSupportedFillOptionIdsBySource;
  readonly draftPathOptionIds?: Partial<
    Record<CharacterDraftPath, readonly CreationChoiceOptionId[]>
  >;
};

const SPECIES_REACHABILITY_OPTIONS = {
  species_dragonborn: {
    // Draconic Ancestry feeds battle sourceFacts; without a selection the
    // breath-weapon and damage-resistance refs are rejected.
    draftPathOptionIds: {
      "draft.draconicAncestry": [creationChoiceOptionId("red")],
    },
  },
  species_gnome: {
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        authoredUnitId("species_gnome_gnomish_lineage"),
        GNOMISH_LINEAGE_CHOICE_KEY,
      )]: [creationChoiceOptionId("forest_gnome")],
      [testUnitChoiceSourceKey(
        authoredUnitId("species_gnome_gnomish_lineage"),
        SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
      )]: [creationChoiceOptionId("int")],
    },
  },
  species_human: {
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        authoredUnitId("species_human_skillful"),
        SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("arcana")],
      [testUnitChoiceSourceKey(
        authoredUnitId("species_human_versatile"),
        SPECIES_ORIGIN_FEAT_CHOICE_KEY,
      )]: [creationChoiceOptionId("feat_skilled")],
      // Skilled via Versatile excludes proficiencies the build already owns;
      // pin the known-good triple from the index.test.ts human witness.
      [testUnitChoiceSourceKey(
        authoredUnitId("feat_skilled"),
        SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY,
      )]: [
        creationChoiceOptionId("history"),
        creationChoiceOptionId("tool:alchemists_supplies"),
        creationChoiceOptionId("tool:thieves_tools"),
      ],
    },
  },
  species_dwarf: {},
  species_elf: {
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        authoredUnitId("species_elf_keen_senses"),
        SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY,
      )]: [creationChoiceOptionId("insight")],
      [testUnitChoiceSourceKey(
        authoredUnitId("species_elf_elven_lineage"),
        ELVEN_LINEAGE_CHOICE_KEY,
      )]: [creationChoiceOptionId("wood_elf")],
      [testUnitChoiceSourceKey(
        authoredUnitId("species_elf_elven_lineage"),
        SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
      )]: [creationChoiceOptionId("wis")],
    },
  },
  species_halfling: {},
  species_goliath: {
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        authoredUnitId("species_goliath_giant_ancestry"),
        GIANT_ANCESTRY_CHOICE_KEY,
      )]: [creationChoiceOptionId("stones_endurance")],
    },
  },
  species_orc: {},
  species_tiefling: {
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        authoredUnitId("species_tiefling_fiendish_legacy"),
        FIENDISH_LEGACY_CHOICE_KEY,
      )]: [creationChoiceOptionId("infernal")],
      [testUnitChoiceSourceKey(
        authoredUnitId("species_tiefling_fiendish_legacy"),
        SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY,
      )]: [creationChoiceOptionId("cha")],
    },
  },
} satisfies Readonly<Record<string, SpeciesReachabilityChoiceOptions>>;

const speciesReachabilityOptions: Readonly<
  Record<string, SpeciesReachabilityChoiceOptions>
> = SPECIES_REACHABILITY_OPTIONS;

type ReachabilityFailure = {
  readonly speciesUnitId: UnitRecord["id"];
  readonly failingUnitId: UnitRecord["id"];
  readonly message: string;
};
describe("creation → battle admission reachability join", () => {
  test.each(PHASE1_WEAPON_MASTERY_UNIT_IDS)(
    "creation mastery %s reaches Battle admission",
    (weaponUnitId) => {
      const selectedWeapons = [
        weaponUnitId,
        ...PHASE1_WEAPON_MASTERY_UNIT_IDS.filter((id) => id !== weaponUnitId),
      ].slice(0, 3);
      const draft = completeSupportedProgressionDraft({
        draftId: `draft:mastery-reachability-${weaponUnitId}`,
        unitLibrary,
        progression: testProgression(
          unitLibrary,
          PHASE1_CLASS_FIGHTER_UNIT_ID,
          1,
        ),
        fixtureOptionIds: manifestFixtureOptionIds,
        preferredOptionIdsBySource: {
          [testUnitChoiceSourceKey(
            authoredUnitId("fighter_weapon_mastery"),
            WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
          )]: selectedWeapons.map(creationChoiceOptionId),
        },
      });
      const finalized = finalizeCharacterDraft({ draft, unitLibrary });
      if (finalized.tag !== "ready") {
        throw new Error(
          `Mastery build must finalize: ${JSON.stringify(finalized)}`,
        );
      }
      expect(
        characterBattleSupportAdmission(
          finalized.build,
          unitLibrary,
          undefined,
          FIGHTER_ONE_CLASS_LEVELS,
        ),
      ).toMatchObject({ _tag: "Success" });
    },
  );

  test("creation offers the mastery of every published weapon whose mastery Battle runs", () => {
    const battleMasteryWeaponUnitIds = unitLibrary
      .listUnits()
      .flatMap((unit) => {
        if (unit.kind !== "weapon") return [];
        const admission = admitWeaponDefinition({
          weapon: unit,
          unitCatalog: unitLibrary,
        });
        return admission.tag === "admitted" &&
          admission.masterySupport === "supported"
          ? [unit.id]
          : [];
      });
    expect([...PHASE1_WEAPON_MASTERY_UNIT_IDS].sort()).toEqual(
      [...battleMasteryWeaponUnitIds].sort(),
    );
  });

  test("every manifest species finalizes to a build battle admission accepts", () => {
    const failures: ReachabilityFailure[] = [];

    for (const speciesUnitId of SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS) {
      const options = speciesReachabilityOptions[speciesUnitId];
      if (options === undefined) {
        throw new Error(
          `Reachability join requires an explicit options entry for manifest species ${speciesUnitId}.`,
        );
      }
      const draft = completeSupportedProgressionDraft({
        draftId: `draft:creation-battle-reachability-${speciesUnitId}`,
        unitLibrary,
        progression: testProgression(
          unitLibrary,
          PHASE1_CLASS_FIGHTER_UNIT_ID,
          1,
        ),
        speciesUnitId,
        fixtureOptionIds: manifestFixtureOptionIds,
        preferredOptionIdsBySource: {
          ...options.preferredOptionIdsBySource,
        },
        requirePreferredOptionForSource: (source) =>
          source.unitId.startsWith("species_"),
        ...(options.draftPathOptionIds === undefined
          ? {}
          : { draftPathOptionIds: options.draftPathOptionIds }),
      });
      const finalized = finalizeCharacterDraft({ draft, unitLibrary });
      if (finalized.tag !== "ready") {
        throw new Error(
          `Reachability join build must finalize for ${speciesUnitId}: ${JSON.stringify(finalized)}`,
        );
      }
      const build = finalized.build;
      const emittedUnitRefs = characterBuildUnitRefs(build, unitLibrary);

      const admission = characterBattleSupportAdmission(
        build,
        unitLibrary,
        undefined,
        FIGHTER_ONE_CLASS_LEVELS,
      );
      if (Result.isFailure(admission)) {
        for (const issue of admission.failure) {
          failures.push({
            speciesUnitId,
            failingUnitId: failingUnitIdFromIssueMessage(
              issue.message,
              emittedUnitRefs.map(({ unitId }) => unitId),
            ),
            message: issue.message,
          });
        }
      }

      const sourceFacts = Result.isSuccess(admission)
        ? admission.success.sourceFacts
        : undefined;

      for (const unitRef of emittedUnitRefs) {
        const unit = unitLibrary.getUnit(unitRef.unitId);
        if (Option.isNone(unit)) {
          throw new Error(
            `Reachability join build references unknown Unit ${unitRef.unitId} for ${speciesUnitId}.`,
          );
        }
        const refAdmission = battleUnitRefWithSupportProfiles({
          unitRef,
          unit: unit.value,
          classLevels: FIGHTER_ONE_CLASS_LEVELS,
          ...(sourceFacts === undefined ? {} : { sourceFacts }),
        });
        if (Result.isFailure(refAdmission)) {
          failures.push({
            speciesUnitId,
            failingUnitId: unitRef.unitId,
            message: refAdmission.failure.message,
          });
        }
      }
    }

    expect(failures).toEqual([]);
  });
});

// Assumes admission issue messages name exactly one emitted Unit ref, so the
// first substring match attributes the failure. Longest-id-first ordering only
// guards against one emitted id prefixing another; a message naming several
// units would need structured issue facts instead of substring attribution.
function failingUnitIdFromIssueMessage(
  message: string,
  emittedUnitIds: readonly UnitRecord["id"][],
): UnitRecord["id"] {
  const matchingUnitId = [...emittedUnitIds]
    .sort((left, right) => right.length - left.length)
    .find((unitId) => message.includes(unitId));
  if (matchingUnitId !== undefined) {
    return matchingUnitId;
  }
  throw new Error(
    `Battle admission issue did not identify an emitted Unit ref: ${message}`,
  );
}
