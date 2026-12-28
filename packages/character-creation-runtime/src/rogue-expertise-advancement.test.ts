import { unitId } from "@dnd/shared/game-facts";
import { SKILLS } from "@dnd/surface/surface/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import { applyCharacterBuildClassLevel } from "./character-build-advancement.ts";
import { createCharacterDraft } from "./draft.ts";
import { discoverCreationHoles } from "./discovery.ts";
import { fillCreationHoles } from "./fill-reducer.ts";
import {
  classUnitIdFromUnitId,
  parseCharacterProgressionShape,
} from "./character-progression-algebra.ts";
import {
  characterBuildProficiencies,
  finalizeCharacterDraft,
} from "./finalization.ts";
import {
  completeSupportedProgressionDraft,
  DEFAULT_MAX_FILL_PASSES,
  progressionFillClassPath,
  supportedFillForHole,
  testProgression,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";
import {
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  BARD_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  RANGER_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  characterDraftId,
  creationChoiceOptionId,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "./types.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok") throw new Error("SRD catalog required");
const unitLibrary = catalog.catalog;
const classId = Result.getOrThrow(
  classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_rogue") }),
);
const finalized = finalizeCharacterDraft({
  unitLibrary,
  draft: completeSupportedProgressionDraft({
    draftId: "draft:rogue-expertise-advancement",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_rogue"), 5),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("class_rogue"),
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      )]: ["acrobatics", "deception", "insight", "investigation"].map(
        creationChoiceOptionId,
      ),
    },
  }),
});
if (finalized.tag !== "ready") throw new Error("Rogue5 fixture must finalize");
const build = finalized.build;
const proficiencies = Result.getOrThrow(
  characterBuildProficiencies(build, unitLibrary),
);
const eligible = proficiencies.skills.filter(
  (skill) => !proficiencies.expertise.includes(skill),
);
const chosen = eligible.slice(0, 2);
const unproficient = SKILLS.find(
  (skill) => !proficiencies.skills.includes(skill),
);
function advance(
  optionIds: readonly string[],
  featureUnitId = "rogue_expertise",
  inputBuild: CharacterBuildProjection = build,
  library: UnitCatalog = unitLibrary,
) {
  return applyCharacterBuildClassLevel({
    build: inputBuild,
    unitLibrary: library,
    levelGain: {
      tag: "classLevelGain",
      classUnitId: classId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      gainedChoices: [
        {
          kind: "unitChoice",
          featureUnitId: unitId(featureUnitId),
          choiceKey: "class_feature_proficiency_choice",
          optionIds: optionIds.map(creationChoiceOptionId),
        },
      ],
    },
  });
}
test("Rogue5→6 adds two eligible Expertise skills while retaining both earlier choices", () => {
  expect(chosen).toHaveLength(2);
  expect(proficiencies.expertise).toHaveLength(2);
  const result = advance(chosen);
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  const advanced = result.success;
  const after = Result.getOrThrow(
    characterBuildProficiencies(advanced, unitLibrary),
  );
  expect([...after.expertise].sort()).toEqual(
    [...proficiencies.expertise, ...chosen].sort(),
  );
  expect(new Set(after.expertise).size).toBe(4);
});
test("a level without an Expertise increase accepts no new choice and rejects an unearned pair", () => {
  const six = Result.getOrThrow(advance(chosen));
  const before = JSON.stringify(six);
  const seven = Result.getOrThrow(
    applyCharacterBuildClassLevel({
      build: six,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: classId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    }),
  );
  expect(seven.proficiencyChoices).toEqual(six.proficiencyChoices);
  const atSix = Result.getOrThrow(
    characterBuildProficiencies(six, unitLibrary),
  );
  const unearned = atSix.skills
    .filter((skill) => !atSix.expertise.includes(skill))
    .slice(0, 2);
  expect(unearned).toHaveLength(2);
  expect(Result.isFailure(advance(unearned, "rogue_expertise", six))).toBe(
    true,
  );
  expect(JSON.stringify(six)).toBe(before);
});
test("Bard's current-level repeated Expertise grant is applied once, retaining its existing choices", () => {
  const bardClass = Result.getOrThrow(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_bard") }),
  );
  const create = (level: 8 | 9) => {
    const finalized = finalizeCharacterDraft({
      unitLibrary,
      draft: completeSupportedProgressionDraft({
        draftId: `draft:expertise-bard-${level}`,
        unitLibrary,
        progression: testProgression(unitLibrary, unitId("class_bard"), level),
        standardArrayAssignment: {
          str: 8,
          dex: 14,
          con: 13,
          int: 10,
          wis: 12,
          cha: 15,
        },
        fixtureOptionIds: (source) =>
          source.choiceKey === "equipment_purchase"
            ? [creationChoiceOptionId("weapon_longsword")]
            : undefined,
      }),
    });
    if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
    return finalized.build;
  };
  const bard = create(8);
  const directNine = create(9);
  const before = Result.getOrThrow(
    characterBuildProficiencies(bard, unitLibrary),
  );
  const pair = before.skills
    .filter((skill) => !before.expertise.includes(skill))
    .slice(0, 2);
  expect(pair).toHaveLength(2);
  const beforeSpells =
    bard.spellcasting?.sources.find(
      (source) => source.sourceUnitId === bardClass,
    )?.preparedSpells ?? [];
  const afterSpells =
    directNine.spellcasting?.sources.find(
      (source) => source.sourceUnitId === bardClass,
    )?.preparedSpells ?? [];
  const spellGains = afterSpells
    .filter((spell) => !beforeSpells.includes(spell))
    .slice(0, afterSpells.length - beforeSpells.length);
  expect(spellGains).toHaveLength(afterSpells.length - beforeSpells.length);
  const result = applyCharacterBuildClassLevel({
    build: bard,
    unitLibrary,
    levelGain: {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId: bardClass,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: {
        gainedPreparedSpells: spellGains,
      },
      gainedChoices: [
        {
          kind: "unitChoice",
          featureUnitId: unitId("bard_expertise"),
          choiceKey: "class_feature_proficiency_choice",
          optionIds: pair.map(creationChoiceOptionId),
        },
      ],
    },
  });
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  const after = Result.getOrThrow(
    characterBuildProficiencies(result.success, unitLibrary),
  );
  expect([...after.expertise].sort()).toEqual(
    [...before.expertise, ...pair].sort(),
  );
  expect(new Set(after.expertise).size).toBe(4);
});
test("an earlier mixed passive feature does not re-ask its already earned proficiency choice", () => {
  const original = unitLibrary.requireUnit("rogue_expertise");
  if (
    original.kind !== "class_feature" ||
    original.mechanics.family !== "passive"
  )
    throw new Error("Passive Expertise fixture required");
  const replacement: typeof original = {
    ...original,
    mechanics: {
      ...original.mechanics,
      grants: [
        ...original.mechanics.grants,
        {
          kind: "grant_proficiency" as const,
          proficiency: {
            kind: "choice" as const,
            count: 1,
            options: [
              { kind: "skill" as const, skill: "arcana" as const },
              { kind: "skill" as const, skill: "religion" as const },
            ],
          },
        },
      ],
    },
  };
  const mixed: UnitCatalog = {
    getUnit: (id) =>
      id === replacement.id
        ? Option.some(replacement)
        : unitLibrary.getUnit(id),
    requireUnit: (id) =>
      id === replacement.id ? replacement : unitLibrary.requireUnit(id),
    listUnits: () =>
      unitLibrary
        .listUnits()
        .map((unit) => (unit.id === replacement.id ? replacement : unit)),
  };
  const owningBuild: CharacterBuildProjection = {
    ...build,
    proficiencyChoices: [
      ...build.proficiencyChoices,
      { kind: "skill", skill: "arcana" },
    ],
  };
  const result = advance(chosen, "rogue_expertise", owningBuild, mixed);
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  const after = Result.getOrThrow(
    characterBuildProficiencies(result.success, mixed),
  );
  expect([...after.expertise].sort()).toEqual(
    [...proficiencies.expertise, ...chosen].sort(),
  );
  expect(after.skills).toContain("arcana");
  expect(after.skills).not.toContain("religion");
});
test("invalid additional choices leave the input build unchanged", () => {
  const before = JSON.stringify(build);
  expect(unproficient).toBeDefined();
  for (const invalid of [
    [],
    [chosen[0]!],
    [...chosen, proficiencies.expertise[0]!],
    [chosen[0]!, chosen[0]!],
    [chosen[0]!, proficiencies.expertise[0]!],
    [chosen[0]!, unproficient!],
    [chosen[0]!, "not-a-skill"],
  ])
    expect(Result.isFailure(advance(invalid))).toBe(true);
  expect(Result.isFailure(advance(chosen, "bard_expertise"))).toBe(true);
  expect(JSON.stringify(build)).toBe(before);
});
test("the level-six threshold cannot silently omit its additional Expertise choices", () => {
  const result = applyCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: {
      tag: "classLevelGain",
      classUnitId: classId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
    },
  });
  expect(Result.isFailure(result)).toBe(true);
});
test("a lawful insufficient-eligibility threshold retains its owed Expertise choices", () => {
  const ranger = Result.getOrThrow(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_ranger") }),
  );
  const bard = Result.getOrThrow(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_bard") }),
  );
  const progression = Result.getOrThrow(
    parseCharacterProgressionShape({
      startingClass: classId,
      advancements: [
        ...Array.from({ length: 4 }, () => ({
          classUnitId: classId,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
        ...Array.from({ length: 9 }, () => ({
          classUnitId: ranger,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
        ...Array.from({ length: 2 }, () => ({
          classUnitId: bard,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      ],
    }),
  );
  const preferences: Record<string, readonly string[]> = {
    [testUnitChoiceSourceKey(
      unitId("rogue_thieves_cant"),
      CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
    )]: ["Elvish"],
    [testUnitChoiceSourceKey(
      unitId("ranger_deft_explorer"),
      CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
    )]: ["Draconic", "Giant"],
    [testUnitChoiceSourceKey(
      unitId("class_rogue"),
      CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    )]: ["acrobatics", "deception", "insight", "investigation"],
    [testUnitChoiceSourceKey(
      unitId("class_ranger"),
      RANGER_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    )]: ["perception"],
    [testUnitChoiceSourceKey(
      unitId("class_bard"),
      BARD_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    )]: ["religion"],
    [testUnitChoiceSourceKey(
      unitId("rogue_expertise"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: ["athletics", "intimidation"],
    [testUnitChoiceSourceKey(
      unitId("ranger_deft_explorer"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: ["acrobatics"],
    [testUnitChoiceSourceKey(
      unitId("ranger_expertise"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: ["deception", "insight"],
    [testUnitChoiceSourceKey(
      unitId("bard_expertise"),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: ["investigation", "perception"],
  };
  const preferredOptionIdsBySource = Object.fromEntries(
    Object.entries(preferences).map(([key, ids]) => [
      key,
      ids.map(creationChoiceOptionId),
    ]),
  );
  const expertiseOwners = new Set([
    "rogue_expertise",
    "ranger_deft_explorer",
    "ranger_expertise",
    "bard_expertise",
  ]);
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId("draft:expertise-debt-rogue5-ranger9-bard2"),
  });
  for (let pass = 0; pass < DEFAULT_MAX_FILL_PASSES; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    if (holes.length === 0) break;
    const ordinary = holes.filter(
      (hole) =>
        !(
          hole.source.tag === "unitChoice" &&
          hole.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY &&
          expertiseOwners.has(hole.source.unitId)
        ),
    );
    const claimedSlots = new Set<string>();
    const fills = (ordinary.length > 0 ? ordinary : holes)
      .filter((hole) => {
        if (hole.source.tag !== "loadout") return true;
        if (claimedSlots.has(hole.source.slot)) return false;
        claimedSlots.add(hole.source.slot);
        return true;
      })
      .map((hole) =>
        supportedFillForHole({
          hole,
          classPath: progressionFillClassPath(progression),
          preferredOptionIdsBySource,
          speciesOptionId: creationChoiceOptionId("species_dwarf"),
          backgroundOptionId: creationChoiceOptionId("background_soldier"),
          standardArrayAssignment: {
            str: 8,
            dex: 14,
            con: 12,
            int: 10,
            wis: 13,
            cha: 15,
          },
          fixtureOptionIds: (source) =>
            source.choiceKey === "equipment_purchase"
              ? [creationChoiceOptionId("weapon_longsword")]
              : undefined,
        }),
      );
    const batch = fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills,
    });
    console.info(
      "EXPERTISE_DEBT_CREATION_STEP",
      JSON.stringify({ pass, fills, result: batch.tag }),
    );
    if (batch.tag === "rejected")
      throw new Error(`SETUP_REFUSED: ${JSON.stringify(batch.issues)}`);
    draft = batch.draft;
  }
  const finalized = finalizeCharacterDraft({ unitLibrary, draft });
  if (finalized.tag !== "ready")
    throw new Error(`SETUP_REFUSED: ${JSON.stringify(finalized)}`);
  const owningBuild = finalized.build;
  const owned = Result.getOrThrow(
    characterBuildProficiencies(owningBuild, unitLibrary),
  );
  const eligible = owned.skills.filter(
    (skill) => !owned.expertise.includes(skill),
  );
  console.info(
    "EXPERTISE_DEBT_SETUP",
    JSON.stringify({
      skills: owned.skills,
      expertise: owned.expertise,
      eligible,
    }),
  );
  expect(owned.skills).toHaveLength(8);
  expect(owned.expertise).toHaveLength(7);
  expect(eligible).toHaveLength(1);
  const before = JSON.stringify(owningBuild);
  const omitted = applyCharacterBuildClassLevel({
    build: owningBuild,
    unitLibrary,
    levelGain: {
      tag: "classLevelGain",
      classUnitId: classId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
    },
  });
  const one = advance(eligible, "rogue_expertise", owningBuild);
  const stale = advance(
    owned.expertise.slice(0, 2),
    "rogue_expertise",
    owningBuild,
  );
  console.info(
    "EXPERTISE_DEBT_OUTCOMES",
    JSON.stringify({
      omitted: Result.isFailure(omitted)
        ? omitted.failure
        : { accepted: true, progression: omitted.success.progression },
      one: Result.isFailure(one) ? one.failure : { accepted: true },
      stale: Result.isFailure(stale) ? stale.failure : { accepted: true },
    }),
  );
  expect(JSON.stringify(owningBuild)).toBe(before);
  for (const result of [omitted, one, stale]) {
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result))
      expect(result.failure.code).toBe("invalidClassLevelChoices");
  }
});
