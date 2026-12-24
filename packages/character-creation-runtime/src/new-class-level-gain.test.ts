// KERNEL-COVERAGE: parity-witness CREATION.FEATURE.PROFICIENCY_CHOICE CREATION.MULTICLASS.SPELL_SLOTS
import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  characterBuildProficiencies,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
  sorcererLevelGain,
  unitChoiceSourceKey,
  type CharacterBuild,
  type CharacterBuildChoiceGain,
  type CharacterBuildClassLevelGain,
} from "./index.ts";
import {
  newClassChoices,
  newClassHoles,
  newClassLevelGain,
} from "./new-class-level-gain.test-support.ts";
import {
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { wizardSpellcastingGainChoicesForBuild } from "./repeated-feat-grants.test-support.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  multiclassStandardArrayAssignment,
  testUnitChoiceSourceKey,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

const CLASS_NAMES = [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
] as const;
type Name = (typeof CLASS_NAMES)[number];
const pairs = CLASS_NAMES.flatMap((held) =>
  CLASS_NAMES.filter((gained) => gained !== held).map(
    (gained) => [held, gained] as const,
  ),
);
const classId = (name: Name) => classUnitId(unitId(`class_${name}`));

/** Four abilities at 13 or more, for two classes that each ask for two. */
const FOUR_PRIMARY_ABILITIES = {
  str: 12,
  dex: 14,
  con: 10,
  int: 8,
  wis: 13,
  cha: 15,
};
const asksForTwo = (name: Name) =>
  name === "monk" || name === "paladin" || name === "ranger";

/** A character created with these class levels, with scores for `qualifiesFor` too. */
function created(
  path: readonly [Name, ...Name[]],
  qualifiesFor: readonly Name[] = path,
  preferredOptionIdsBySource: PreferredSupportedFillOptionIdsBySource = {},
): CharacterBuild {
  const [startingClass, ...higher] = path;
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:new-class-level-gain",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: fixedProgressionForClassPath([
        classId(startingClass),
        ...higher.map(classId),
      ]),
      standardArrayAssignment: qualifiesFor.every(asksForTwo)
        ? FOUR_PRIMARY_ABILITIES
        : multiclassStandardArrayAssignment(
            unitLibrary,
            qualifiesFor.map(classId),
          ),
      preferredOptionIdsBySource,
    }),
    unitLibrary,
  });
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

const advance = (
  build: CharacterBuild,
  levelGain: CharacterBuildClassLevelGain,
) => advanceCharacterBuildClassLevel({ build, unitLibrary, levelGain });

const advanced = (
  build: CharacterBuild,
  levelGain: CharacterBuildClassLevelGain,
) => Result.getOrThrow(advance(build, levelGain));

const choiceKeys = (holes: ReturnType<typeof newClassHoles>) =>
  Result.getOrThrow(holes).map(({ source }) =>
    source.tag === "unitChoice" ? source.choiceKey : source.tag,
  );

const optionIds = (
  holes: ReturnType<typeof newClassHoles>,
  choiceKey: string,
) =>
  Result.getOrThrow(holes)
    .filter(
      ({ source }) =>
        source.tag === "unitChoice" && source.choiceKey === choiceKey,
    )
    .flatMap(({ options }) => options.map(({ optionId }) => `${optionId}`));

const inAnyOrder = <Value>(values: readonly Value[]) =>
  values.map((value) => JSON.stringify(value)).sort();

/** What a character is, whichever way it got there. */
function comparable({
  development: _,
  equipment: __,
  ...build
}: CharacterBuild) {
  return {
    ...build,
    features: inAnyOrder(build.features),
    proficiencyChoices: inAnyOrder(build.proficiencyChoices),
    classFeatureLanguages: inAnyOrder(build.classFeatureLanguages),
  };
}

/** The choices of a created character and of its gain, to make again at creation. */
function choicesAtCreation(
  before: CharacterBuild,
  gainedChoices: readonly CharacterBuildChoiceGain[],
): PreferredSupportedFillOptionIdsBySource {
  return Object.fromEntries([
    ...before.development.creation.choices.flatMap(({ source, optionIds }) =>
      source.tag === "unitChoice"
        ? [[unitChoiceSourceKey(source), optionIds] as const]
        : [],
    ),
    ...gainedChoices.flatMap((gain) =>
      gain.kind === "unitChoice"
        ? [
            [
              testUnitChoiceSourceKey(gain.featureUnitId, gain.choiceKey),
              gain.optionIds,
            ],
          ]
        : gain.kind === "feat"
          ? [
              [
                testUnitChoiceSourceKey(
                  gain.featureUnitId,
                  CLASS_FEATURE_FEAT_CHOICE_KEY,
                ),
                [creationChoiceOptionId(gain.selectedFeatUnitId)],
              ],
            ]
          : [],
    ),
  ]);
}

/** The character after its first level in a class, checked against creation and restoration. */
function gainedLikeCreation(
  heldPath: readonly [Name, ...Name[]],
  gained: Name,
  heldChoices: PreferredSupportedFillOptionIdsBySource = {},
): CharacterBuild {
  const names = [...new Set([...heldPath, gained])];
  const before = created(heldPath, names, heldChoices);
  const gainedChoices = newClassChoices(before, gained);
  const after = advanced(before, newClassLevelGain(gained, gainedChoices));

  expect(comparable(after)).toEqual(
    comparable(
      created(
        [...heldPath, gained],
        names,
        choicesAtCreation(before, gainedChoices),
      ),
    ),
  );
  expect(
    restoreCharacterBuild({
      retained: Result.getOrThrow(
        retainCharacterBuild({ build: after, unitLibrary }),
      ),
      unitLibrary,
    }),
  ).toEqual(Result.succeed(after));
  return after;
}

// SRD 5.2.1 character-creation.md "Multiclassing".
describe("a class level gain in a class the character doesn't have", () => {
  test.each(pairs)(
    "a %s who gains a level in %s is the character created with both, and restores",
    (held, gained) => {
      gainedLikeCreation([held], gained);
    },
  );

  test("a Wizard 3 / Warlock 2 who gains a level in Cleric adds to the shared slots only", () => {
    const { spellcasting } = gainedLikeCreation(
      ["wizard", "wizard", "wizard", "warlock", "warlock"],
      "cleric",
    );

    expect(
      spellcasting?.sources.map(({ sourceUnitId }) => sourceUnitId),
    ).toEqual(["class_wizard", "class_warlock", "class_cleric"]);
    expect(spellcasting?.slotPools).toEqual({
      // Level 4 of the Multiclass Spellcaster table.
      spellcasting: {
        kind: "spellcasting",
        slots: [
          { spellLevel: 1, count: 4 },
          { spellLevel: 2, count: 3 },
        ],
      },
      // Warlock 2.
      pactMagic: { kind: "pactMagic", slotLevel: 1, count: 2 },
    });
  });

  test("a Bard 2 who gains a level in Rogue has the Expertise of both", () => {
    const bardExpertise = {
      [testUnitChoiceSourceKey(
        unitId("bard_expertise"),
        CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
      )]: ["acrobatics", "animal_handling"].map(creationChoiceOptionId),
    };
    const offered = optionIds(
      newClassHoles(
        created(["bard", "bard"], ["bard", "rogue"], bardExpertise),
        "rogue",
      ),
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    );
    const rogue = gainedLikeCreation(["bard", "bard"], "rogue", bardExpertise);

    expect(offered).toContain("athletics");
    expect(offered).not.toContain("acrobatics");
    expect(offered).not.toContain("animal_handling");
    expect(
      Result.getOrThrow(characterBuildProficiencies(rogue, unitLibrary))
        .expertise,
    ).toEqual(["acrobatics", "animal_handling", "athletics", "intimidation"]);
  });

  test("a Fighter who becomes a Wizard learns its spells and later gains Wizard 2", () => {
    const fighter = created(["fighter"], ["fighter", "wizard"]);
    const wizard = advanced(
      fighter,
      newClassLevelGain("wizard", newClassChoices(fighter, "wizard")),
    );

    expect(fighter.spellcasting).toBeUndefined();
    expect(wizard.spellcasting?.slotPools).toEqual({
      spellcasting: {
        kind: "spellcasting",
        slots: [{ spellLevel: 1, count: 2 }],
      },
    });
    expect(wizard.spellcasting?.sources).toHaveLength(1);
    const secondLevel = advanced(wizard, {
      tag: "classLevelGain",
      classUnitId: classId("wizard"),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      // Scholar asks for nothing: the Fighter has none of its skills.
      gainedChoices: wizardSpellcastingGainChoicesForBuild(wizard),
    });
    expect(secondLevel.spellcasting?.slotPools.spellcasting?.slots).toEqual([
      { spellLevel: 1, count: 3 },
    ]);
  });

  test("a Rogue's Expertise counts the skill the class gives", () => {
    const wizard = created(["wizard"], ["wizard", "rogue"]);
    const withoutSkill = optionIds(
      newClassHoles(wizard, "rogue"),
      "class_feature_proficiency_choice",
    );
    const gainedChoices = newClassChoices(wizard, "rogue", {
      rogue_multiclass_skill_proficiency: ["stealth"],
    });
    const withSkill = optionIds(
      newClassHoles(wizard, "rogue", gainedChoices),
      "class_feature_proficiency_choice",
    );

    expect(withoutSkill).not.toContain("stealth");
    expect(withSkill).toContain("stealth");
    expect(
      Result.getOrThrow(
        characterBuildProficiencies(
          advanced(wizard, newClassLevelGain("rogue", gainedChoices)),
          unitLibrary,
        ),
      ).skills,
    ).toContain("stealth");
  });

  test("an owned skill isn't offered again", () => {
    const fighter = created(["fighter"], ["fighter", "rogue"]);
    const { skills } = Result.getOrThrow(
      characterBuildProficiencies(fighter, unitLibrary),
    );
    const offered = optionIds(
      newClassHoles(fighter, "rogue"),
      "rogue_multiclass_skill_proficiency",
    );

    expect(offered.length).toBeGreaterThan(0);
    expect(offered.filter((id) => skills.some((s) => s === id))).toEqual([]);
  });

  test("a Fighting Style feat the character has isn't offered again", () => {
    const paladin = created(["paladin", "paladin"], ["paladin", "fighter"], {
      [testUnitChoiceSourceKey(
        unitId("paladin_fighting_style"),
        CLASS_FEATURE_FEAT_CHOICE_KEY,
      )]: [creationChoiceOptionId("defense")],
    });
    const offered = optionIds(
      newClassHoles(paladin, "fighter"),
      CLASS_FEATURE_FEAT_CHOICE_KEY,
    );

    expect(offered).toContain("feat_archery");
    expect(offered).not.toContain("defense");
  });

  test("a Magician asks for one more cantrip", () => {
    const fighter = created(["fighter"], ["fighter", "druid"]);
    const asked = (order: string) =>
      newClassChoices(fighter, "druid", { primal_order: [order] });

    expect(asked("magician")).toHaveLength(asked("warden").length + 1);
    expect(
      advanced(fighter, newClassLevelGain("druid", asked("magician")))
        .spellcasting?.sources[0]?.cantrips,
    ).toHaveLength(3);
  });

  test("a Wizard prepares spells from its chosen spellbook", () => {
    const fighter = created(["fighter"], ["fighter", "wizard"]);
    const gainedChoices = newClassChoices(fighter, "wizard");
    const spellbook = gainedChoices.flatMap((gain) =>
      gain.kind === "unitChoice" &&
      gain.choiceKey === "wizard_spellbook_choices"
        ? gain.optionIds
        : [],
    );

    expect(
      optionIds(
        newClassHoles(fighter, "wizard", gainedChoices),
        "wizard_prepared_spell_choices",
      ).sort(),
    ).toEqual([...spellbook].sort());
  });
});

describe("a gained class's languages", () => {
  test("a Rogue who chose Druidic learns nothing new from Druid", () => {
    const rogue = created(["rogue"], ["rogue", "druid"], {
      [testUnitChoiceSourceKey(
        unitId("rogue_thieves_cant"),
        "class_feature_language_choice",
      )]: [creationChoiceOptionId("Druidic")],
    });
    const druid = advanced(
      rogue,
      newClassLevelGain("druid", newClassChoices(rogue, "druid")),
    );

    expect(
      rogue.classFeatureLanguages.map(({ language }) => language),
    ).toContain("Druidic");
    expect(druid.classFeatureLanguages).toEqual(rogue.classFeatureLanguages);
  });

  test("a catalog with a language that isn't supported is refused", () => {
    const fighter = created(["fighter"], ["fighter", "druid"]);
    const druidic = unitLibrary.requireUnit("druid_druidic");
    if (
      druidic.kind !== "class_feature" ||
      druidic.mechanics.family !== "passive"
    )
      throw new Error("Expected Druidic to be a passive class feature.");
    const treeTalk: UnitRecord = {
      ...druidic,
      mechanics: {
        ...druidic.mechanics,
        grants: [{ kind: "grant_language", languageId: "secret_tree_talk" }],
      },
    };

    expect(
      advanceCharacterBuildClassLevel({
        build: fighter,
        unitLibrary: {
          ...unitLibrary,
          getUnit: (id) =>
            id === druidic.id ? Option.some(treeTalk) : unitLibrary.getUnit(id),
        },
        levelGain: newClassLevelGain(
          "druid",
          newClassChoices(fighter, "druid"),
        ),
      }),
    ).toMatchObject({
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining("secret_tree_talk"),
      },
    });
  });
});

// The gains that were accepted before every first-level choice was asked for.
describe("a character saved after an incomplete first level", () => {
  const restored = (gained: Name, levelGain: CharacterBuildClassLevelGain) => {
    const retained = Result.getOrThrow(
      retainCharacterBuild({
        build: created(["wizard"], ["wizard", gained]),
        unitLibrary,
      }),
    );
    return restoreCharacterBuild({
      retained: {
        ...retained,
        development: {
          ...retained.development,
          levelGains: [{ gain: levelGain }],
        },
      },
      unitLibrary,
    });
  };
  const onlyFrom = (gained: Name, sourceUnitId: string) =>
    newClassLevelGain(
      gained,
      newClassChoices(created(["wizard"], ["wizard", gained]), gained).filter(
        ({ featureUnitId }) => featureUnitId === sourceUnitId,
      ),
    );

  test.each([
    {
      gained: "barbarian",
      levelGain: newClassLevelGain("barbarian", []),
      missing: ["barbarian_weapon_mastery"],
    },
    {
      gained: "fighter",
      levelGain: onlyFrom("fighter", "fighter_fighting_style"),
      missing: ["fighter_weapon_mastery"],
    },
    {
      gained: "rogue",
      levelGain: onlyFrom("rogue", "rogue_expertise"),
      missing: [
        "rogue_multiclass_skill_proficiency",
        "rogue_thieves_cant",
        "rogue_weapon_mastery",
      ],
    },
  ] as const)(
    "does not restore with a first $gained level that lacks $missing",
    ({ gained, levelGain, missing }) => {
      const result = restored(gained, levelGain);

      expect(result).toMatchObject({
        failure: {
          tag: "invalidLevelGain",
          cause: { code: "invalidClassLevelChoices" },
        },
      });
      for (const choice of missing)
        expect(JSON.stringify(result)).toContain(choice);
    },
  );

  test("does not restore with a first Sorcerer level that lacks spells", () => {
    expect(
      restored(
        "sorcerer",
        Result.getOrThrow(
          sorcererLevelGain({
            unitLibrary,
            classUnitId: classId("sorcerer"),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            gainedOptions: [],
          }),
        ),
      ),
    ).toMatchObject({
      failure: {
        tag: "invalidLevelGain",
        cause: { code: "firstClassLevelTakesGainedChoices" },
      },
    });
  });

  test("restores with a first Monk level, which asks for nothing", () => {
    expect(
      Result.isSuccess(restored("monk", newClassLevelGain("monk", []))),
    ).toBe(true);
  });
});

describe("a refused first level in a class", () => {
  const fighter = created(["fighter"], ["fighter", "wizard"]);
  const wizardChoices = newClassChoices(fighter, "wizard");

  test("names every choice that is missing", () => {
    const result = advance(fighter, newClassLevelGain("wizard", []));

    expect(result).toMatchObject({
      failure: { code: "invalidClassLevelChoices" },
    });
    const message = Result.isFailure(result) ? result.failure.message : "";
    for (const key of choiceKeys(newClassHoles(fighter, "wizard")))
      expect(message).toContain(key);
  });

  test("names a missing Fighting Style feat", () => {
    const wizard = created(["wizard"], ["wizard", "fighter"]);
    const withoutFeat = newClassChoices(wizard, "fighter").filter(
      ({ kind }) => kind !== "feat",
    );

    expect(
      advance(wizard, newClassLevelGain("fighter", withoutFeat)),
    ).toMatchObject({
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining("fighter_fighting_style"),
      },
    });
  });

  test.each([
    ["one missing", wizardChoices.slice(1)],
    ["one made twice", [...wizardChoices, ...wizardChoices.slice(0, 1)]],
    [
      "one from another class",
      [
        ...wizardChoices,
        {
          kind: "unitChoice" as const,
          featureUnitId: unitId("class_rogue"),
          choiceKey: "rogue_multiclass_skill_proficiency" as const,
          optionIds: [creationChoiceOptionId("stealth")],
        },
      ],
    ],
    [
      "too few options",
      wizardChoices.map((gain) =>
        gain.kind === "unitChoice"
          ? { ...gain, optionIds: gain.optionIds.slice(1) }
          : gain,
      ),
    ],
  ])("has choices with %s", (_, gainedChoices) => {
    expect(
      advance(fighter, newClassLevelGain("wizard", gainedChoices)),
    ).toMatchObject({ failure: { code: "invalidClassLevelChoices" } });
  });

  test("a Barbarian's Weapon Mastery must be chosen", () => {
    expect(
      advance(
        created(["fighter"], ["fighter", "barbarian"]),
        newClassLevelGain("barbarian", []),
      ),
    ).toMatchObject({ failure: { code: "invalidClassLevelChoices" } });
  });

  test("a gain for a later Sorcerer level", () => {
    expect(
      advance(
        created(["fighter"], ["fighter", "sorcerer"]),
        Result.getOrThrow(
          sorcererLevelGain({
            unitLibrary,
            classUnitId: classId("sorcerer"),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            gainedOptions: [],
          }),
        ),
      ),
    ).toMatchObject({
      failure: { code: "firstClassLevelTakesGainedChoices" },
    });
  });

  test("the choices of a class the character has, or doesn't qualify for", () => {
    expect(newClassHoles(fighter, "fighter")).toMatchObject({
      failure: { code: "classAlreadyHeld" },
    });
    expect(newClassHoles(created(["fighter"]), "wizard")).toMatchObject({
      failure: { code: "multiclassPrerequisitesNotMet" },
    });
  });
});
