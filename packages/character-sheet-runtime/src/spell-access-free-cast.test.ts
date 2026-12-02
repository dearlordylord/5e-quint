import type { CharacterSheetInput } from "./sheet-types.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE
import {
  finalizeCharacterDraft,
  parseCharacterBuildMagicInitiateSpellAccesses,
} from "@dnd/character-creation-runtime";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { Hp, resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  characterSheetResources,
  characterSheetSpellAccessesForBuild,
  characterSheetSpellSlotSourceState,
  parseCharacterSheet,
  spendCharacterSheetSpellAccessFreeCast,
} from "./index.ts";
import {
  characterSheetId,
  armorClassBuild,
  completeLongRest,
  completeShortRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  unitLibrary,
  wizardBuild,
} from "./test-support.test-support.ts";

type FixtureBuild = CharacterSheetInput<undefined>["build"];

const magicInitiateSourceUnitId = authoredUnitId("feat_magic_initiate_wizard");
const magicInitiateLevelOneSpellId = authoredUnitId("mage_armor");

function magicInitiateWizardBuild(): FixtureBuild {
  return {
    ...wizardBuild({ wizardAdvancements: 0 }),
    background: authoredUnitId("background_sage"),
    magicInitiateSpellAccesses: [
      {
        featUnitId: magicInitiateSourceUnitId,
        spellcastingAbility: "cha",
        cantrips: [authoredUnitId("fire_bolt"), authoredUnitId("light")],
        levelOneSpell: magicInitiateLevelOneSpellId,
      },
    ],
  };
}

function magicInitiateSheet() {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:synthetic-magic-initiate"),
      build: magicInitiateWizardBuild(),
      currentHp: Hp(7),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
}

describe("Character Sheet Spell Access free casts", () => {
  test("projects class-feature and Magic Initiate access from their canonical build sources", () => {
    const accesses = requireSuccess(
      characterSheetSpellAccessesForBuild({
        build: magicInitiateWizardBuild(),
        unitLibrary,
      }),
    );

    expect(accesses).toEqual(
      expect.arrayContaining([
        {
          source: "magicInitiate",
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: authoredUnitId("fire_bolt"),
          spellcastingAbility: "cha",
          preparation: "learnedCantrip",
        },
        {
          source: "magicInitiate",
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: magicInitiateLevelOneSpellId,
          spellcastingAbility: "cha",
          preparation: "alwaysPrepared",
        },
      ]),
    );

    const clericBuild: FixtureBuild = {
      ...armorClassBuild({
        startingClass: "class_cleric",
        advancements: ["class_cleric", "class_cleric"],
        features: [
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: authoredUnitId("class_cleric"),
            unitId: authoredUnitId("subclass_cleric_life_domain"),
          },
        ],
      }),
      spellcasting: {
        sources: [
          {
            sourceUnitId: authoredUnitId("class_cleric"),
            spellcastingAbility: "wis",
            cantrips: [],
            spellbook: [],
            preparedSpells: [],
            spellcastingFocuses: ["holy_symbol"],
          },
        ],
        slotPools: {
          spellcasting: {
            kind: "spellcasting",
            slots: [{ spellLevel: 1, count: resourceCount(4) }],
          },
        },
      },
    };
    const classFeatureAccesses = requireSuccess(
      characterSheetSpellAccessesForBuild({
        build: clericBuild,
        unitLibrary,
      }),
    );
    expect(classFeatureAccesses).toContainEqual({
      source: "classFeature",
      sourceUnitId: authoredUnitId("cleric_life_domain_spells"),
      spellId: authoredUnitId("bless"),
      spellcastingAbility: "wis",
      preparation: "alwaysPrepared",
    });
  });

  test("spends exactly one source-and-spell free cast without spending a Spell Slot", () => {
    const sheet = magicInitiateSheet();
    const slotsBefore = characterSheetSpellSlotSourceState(sheet);
    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource: {
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: magicInitiateLevelOneSpellId,
        },
      }),
    );

    expect(spent.resourceExpenditures).toContainEqual({
      tag: "spellAccessFreeCast",
      sourceUnitId: magicInitiateSourceUnitId,
      spellId: magicInitiateLevelOneSpellId,
      expended: resourceCount(1),
    });
    expect(characterSheetSpellSlotSourceState(spent)).toEqual(slotsBefore);
    expect(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: spent,
        unitLibrary,
        resource: {
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: magicInitiateLevelOneSpellId,
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Spell Access free cast is exhausted." },
    });
  });

  test("Short Rest preserves and Long Rest restores a spent free cast", () => {
    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: magicInitiateSheet(),
        unitLibrary,
        resource: {
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: magicInitiateLevelOneSpellId,
        },
      }),
    );
    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );
    expect(shortRested.resourceExpenditures).toEqual(
      spent.resourceExpenditures,
    );
    const longRested = requireSuccess(
      completeLongRest({ sheet: shortRested, unitLibrary }),
    );
    expect(longRested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(longRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "spellAccessFreeCast",
          sourceUnitId: magicInitiateSourceUnitId,
          spellId: magicInitiateLevelOneSpellId,
          count: 1,
          expended: 0,
        }),
      ]),
    );
  });

  test("restores derived Spell Access and validates retained free-cast expenditure keys", () => {
    const created = finalizeCharacterDraft({
      draft: completeSupportedProgressionDraft({
        draftId: "draft:retained-magic-initiate",
        unitLibrary,
        progression: testProgression(
          unitLibrary,
          authoredUnitId("class_fighter"),
          1,
        ),
        backgroundUnitId: authoredUnitId("background_sage"),
      }),
      unitLibrary,
    });
    if (created.tag !== "ready") throw new Error(JSON.stringify(created));
    const [access] = created.build.magicInitiateSpellAccesses;
    if (access === undefined)
      throw new Error("Expected the Sage Magic Initiate grant.");
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:retained-magic-initiate"),
        build: created.build,
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource: {
          sourceUnitId: access.featUnitId,
          spellId: access.levelOneSpell,
        },
      }),
    );
    const save = requireSuccess(
      retainCharacterSheet({ sheet: spent, unitLibrary }),
    );
    expect(save.sheet.build).not.toHaveProperty("magicInitiateSpellAccesses");
    expect(
      requireSuccess(
        parseCharacterSheet(JSON.parse(JSON.stringify(save)), unitLibrary),
      ),
    ).toEqual(spent);
    const [expenditure] = save.sheet.resourceExpenditures;
    if (expenditure?.tag !== "spellAccessFreeCast") {
      throw new Error("Expected a retained free-cast expenditure.");
    }
    const { build } = save.sheet;
    const { creation } = build.development;
    const missingChoice = {
      ...save,
      sheet: {
        ...save.sheet,
        build: {
          ...build,
          development: {
            ...build.development,
            creation: {
              ...creation,
              choices: creation.choices.filter(
                ({ source }) =>
                  source.tag !== "unitChoice" ||
                  source.unitId !== access.featUnitId,
              ),
            },
          },
        },
      },
    };
    expect(parseCharacterSheet(missingChoice, unitLibrary)).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidCharacterSheetDevelopment",
        cause: { tag: "missingCreationChoices" },
      },
    });
    for (const resourceExpenditures of [
      [{ ...expenditure, spellId: "synthetic_other_spell" }],
      [expenditure, expenditure],
    ]) {
      expect(
        parseCharacterSheet(
          {
            ...save,
            sheet: { ...save.sheet, resourceExpenditures },
          },
          unitLibrary,
        ),
      ).toMatchObject({
        _tag: "Failure",
        failure: { tag: "characterSheetIssue" },
      });
    }
  });

  test("creation-owned parsing accumulates independent invalid access entries", () => {
    const build = magicInitiateWizardBuild();
    const parsed = parseCharacterBuildMagicInitiateSpellAccesses({
      value: [
        {
          ...build.magicInitiateSpellAccesses[0],
          cantrips: ["synthetic_not_a_cantrip", "light"],
        },
        null,
      ],
      build,
      unitLibrary,
    });

    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.map((issue) => issue.index)).toEqual(
        expect.arrayContaining([0, 1]),
      );
    }
  });
});
