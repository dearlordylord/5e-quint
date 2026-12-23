import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
  type CharacterDraft,
} from "./index.ts";
import { wizardSpellcastingGainChoicesForBuild } from "./repeated-feat-grants.test-support.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;
const fighter = classUnitId(unitId("class_fighter"));
const cleric = classUnitId(unitId("class_cleric"));
const wizard = classUnitId(unitId("class_wizard"));

const CLASS_SPELL_CHOICE_KEYS: readonly string[] = [
  "class_cantrip_choices",
  "class_prepared_spell_choices",
  "wizard_cantrip_choices",
  "wizard_spellbook_choices",
  "wizard_prepared_spell_choices",
];

function draftFor(
  classPath: Parameters<typeof fixedProgressionForClassPath>[0],
): CharacterDraft {
  return completeSupportedProgressionDraft({
    draftId: "draft:multiclass-spellcasting",
    unitLibrary,
    fixtureOptionIds: manifestFixtureOptionIds,
    progression: fixedProgressionForClassPath(classPath),
    preferredOptionIdsBySource: {
      // Magician would add a cantrip to the Druid's own.
      [testUnitChoiceSourceKey(unitId("druid_primal_order"), "primal_order")]: [
        creationChoiceOptionId("warden"),
      ],
    },
  });
}

function finalizedBuild(draft: CharacterDraft): CharacterBuild {
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

function isClassSpellChoice(choice: {
  readonly source:
    | { readonly tag: "unitChoice"; readonly choiceKey: string }
    | { readonly tag: "loadout" };
}): boolean {
  return (
    choice.source.tag === "unitChoice" &&
    CLASS_SPELL_CHOICE_KEYS.includes(choice.source.choiceKey)
  );
}

function withoutClassSpellChoices(draft: CharacterDraft): CharacterDraft {
  return {
    ...draft,
    selections: {
      ...draft.selections,
      choices: draft.selections.choices.filter(
        (choice) => !isClassSpellChoice(choice),
      ),
    },
  };
}

describe("spells of a class gained as the second class", () => {
  // Counts from the level 1 row of each class's features table.
  test.each([
    { name: "bard", ability: "cha", cantrips: 2, prepared: 4 },
    { name: "cleric", ability: "wis", cantrips: 3, prepared: 4 },
    { name: "druid", ability: "wis", cantrips: 2, prepared: 4 },
    { name: "paladin", ability: "cha", cantrips: 0, prepared: 2 },
    { name: "ranger", ability: "wis", cantrips: 0, prepared: 2 },
    { name: "sorcerer", ability: "cha", cantrips: 4, prepared: 2 },
  ])("a Fighter / $name casts as a level 1 $name", (expected) => {
    const caster = classUnitId(unitId(`class_${expected.name}`));
    const build = finalizedBuild(draftFor([fighter, caster]));

    expect(build.spellcasting?.sources).toHaveLength(1);
    expect(build.spellcasting?.sources[0]).toMatchObject({
      sourceUnitId: caster,
      spellcastingAbility: expected.ability,
      spellbook: [],
    });
    expect(build.spellcasting?.sources[0].cantrips).toHaveLength(
      expected.cantrips,
    );
    expect(build.spellcasting?.sources[0].preparedSpells).toHaveLength(
      expected.prepared,
    );
    expect(build.spellcasting?.slotPools).toEqual({
      spellcasting: {
        kind: "spellcasting",
        slots: [{ spellLevel: 1, count: 2 }],
      },
    });
  });

  test("a Fighter / Wizard has the Wizard's spellbook", () => {
    const { spellcasting } = finalizedBuild(draftFor([fighter, wizard]));

    expect(spellcasting?.sources).toHaveLength(1);
    const source = spellcasting?.sources[0];
    expect(source).toMatchObject({
      sourceUnitId: wizard,
      spellcastingAbility: "int",
      spellcastingFocuses: ["arcane_focus", "spellbook"],
    });
    expect(source?.cantrips).toHaveLength(3);
    expect(source?.spellbook).toHaveLength(6);
    expect(source?.preparedSpells).toHaveLength(4);
    expect(spellcasting?.slotPools).toEqual({
      spellcasting: {
        kind: "spellcasting",
        slots: [{ spellLevel: 1, count: 2 }],
      },
    });
  });

  test("a Fighter / Warlock has the Warlock's Pact Magic slot", () => {
    const { spellcasting } = finalizedBuild(
      draftFor([fighter, classUnitId(unitId("class_warlock"))]),
    );

    expect(spellcasting?.sources).toHaveLength(1);
    expect(spellcasting?.sources[0].cantrips).toHaveLength(2);
    expect(spellcasting?.sources[0].preparedSpells).toHaveLength(2);
    expect(spellcasting?.slotPools).toEqual({
      pactMagic: { kind: "pactMagic", slotLevel: 1, count: 1 },
    });
  });

  test("a Wizard / Fighter keeps the starting class's spells", () => {
    expect(finalizedBuild(draftFor([wizard, fighter])).spellcasting).toEqual(
      finalizedBuild(draftFor([wizard])).spellcasting,
    );
  });

  test("a draft without the second class's spells is incomplete", () => {
    const result = finalizeCharacterDraft({
      draft: withoutClassSpellChoices(draftFor([fighter, wizard])),
      unitLibrary,
    });

    expect(result).toMatchObject({
      tag: "incomplete",
      holes: [
        {
          source: { unitId: wizard, choiceKey: "wizard_cantrip_choices" },
          cardinality: { tag: "exactly", count: 3 },
        },
        {
          source: { unitId: wizard, choiceKey: "wizard_spellbook_choices" },
          cardinality: { tag: "exactly", count: 6 },
        },
        {
          source: {
            unitId: wizard,
            choiceKey: "wizard_prepared_spell_choices",
          },
          cardinality: { tag: "exactly", count: 4 },
        },
      ],
    });
  });

  test("the second class's prepared spells come from its spellbook", () => {
    const draft = draftFor([fighter, wizard]);
    const invalid: CharacterDraft = {
      ...draft,
      selections: {
        ...draft.selections,
        choices: draft.selections.choices.map((choice) =>
          choice.kind === "unitChoice" &&
          choice.source.choiceKey === "wizard_prepared_spell_choices"
            ? {
                ...choice,
                options: choice.options.map((option, index) =>
                  index === 0
                    ? {
                        optionId: creationChoiceOptionId("thunderwave"),
                        unitRef: { unitId: unitId("thunderwave") },
                      }
                    : option,
                ),
              }
            : choice,
        ),
      },
    };

    expect(finalizeCharacterDraft({ draft: invalid, unitLibrary })).toEqual({
      tag: "invalid",
      issues: [
        {
          tag: "unsupportedFinalization",
          cause: { tag: "preparedSpellSelectionMismatch" },
        },
      ],
    });
  });

  test("a saved character restores with its second class's spells", () => {
    const build = finalizedBuild(draftFor([fighter, cleric]));
    const retained = Result.getOrThrow(
      retainCharacterBuild({ build, unitLibrary }),
    );

    expect(restoreCharacterBuild({ retained, unitLibrary })).toEqual(
      Result.succeed(build),
    );
  });

  test("a character saved without its second class's spells names the missing choices", () => {
    const retained = Result.getOrThrow(
      retainCharacterBuild({
        build: finalizedBuild(draftFor([fighter, cleric])),
        unitLibrary,
      }),
    );
    const { creation } = retained.development;

    expect(
      restoreCharacterBuild({
        unitLibrary,
        retained: {
          ...retained,
          development: {
            ...retained.development,
            creation: {
              ...creation,
              choices: creation.choices.filter(
                (choice) => !isClassSpellChoice(choice),
              ),
            },
          },
        },
      }),
    ).toMatchObject(
      Result.fail({
        tag: "missingCreationChoices",
        sources: [
          { unitId: cleric, choiceKey: "class_cantrip_choices" },
          { unitId: cleric, choiceKey: "class_prepared_spell_choices" },
        ],
      }),
    );
  });

  test("a level in the second class adds to its spells", () => {
    const build = finalizedBuild(draftFor([fighter, wizard]));
    const advanced = Result.getOrThrow(
      advanceCharacterBuildClassLevel({
        build,
        unitLibrary,
        levelGain: {
          tag: "classLevelGain",
          classUnitId: wizard,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          gainedChoices: wizardSpellcastingGainChoicesForBuild(build),
        },
      }),
    ).spellcasting;

    expect(advanced?.sources[0].spellbook).toHaveLength(8);
    expect(advanced?.sources[0].preparedSpells).toHaveLength(5);
    expect(advanced?.slotPools).toEqual({
      spellcasting: {
        kind: "spellcasting",
        slots: [{ spellLevel: 1, count: 3 }],
      },
    });
  });

  test("a level in the class without spells leaves them as they are", () => {
    const build = finalizedBuild(draftFor([fighter, cleric]));

    expect(
      Result.getOrThrow(
        advanceCharacterBuildClassLevel({
          build,
          unitLibrary,
          levelGain: {
            tag: "classLevelGain",
            classUnitId: fighter,
            hitPointRule: { tag: "fixedHigherLevelGain" },
          },
        }),
      ).spellcasting,
    ).toEqual(build.spellcasting);
  });
});
