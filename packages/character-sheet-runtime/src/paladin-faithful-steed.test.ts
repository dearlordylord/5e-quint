// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-prepared-spell-access
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-spell-free-cast-resource
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH561-PALADIN-FAITHFUL-STEED paladin_faithful_steed
import {
  advanceCharacterBuildClassLevel,
  characterBuildHitPoints,
  characterBuildUnitRefs,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog-core";
import { describe, expect, test } from "vitest";
import { characterSheetSpellAccessesForBuild } from "./class-feature-spells.ts";
import { spendCharacterSheetSpellAccessFreeCast } from "./resources.ts";
import {
  Hp,
  characterSheetId,
  characterSheetResources,
  completeLongRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  resourceCount,
  unitLibrary,
} from "./test-support.test-support.ts";

const faithfulSteed = {
  sourceUnitId: authoredUnitId("paladin_faithful_steed"),
  spellId: authoredUnitId("find_steed"),
};

function finalizedPaladin(level: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:paladin-${level}-faithful-steed`,
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId("class_paladin"),
      level,
    ),
    standardArrayAssignment: {
      str: 15,
      dex: 10,
      con: 13,
      int: 8,
      wis: 12,
      cha: 14,
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return finalized.build;
}

describe("Character Sheet runtime / Paladin Faithful Steed", () => {
  test("a Paladin advances from level 4 to 5 and uses the Faithful Steed free cast once per Long Rest", () => {
    const paladinFour = finalizedPaladin(4);
    const preparedAtFour =
      paladinFour.spellcasting?.sources.find(
        (source) => source.sourceUnitId === "class_paladin",
      )?.preparedSpells ?? [];
    const gainedSpell = classSpellListForClassName({
      unitLibrary,
      className: "paladin",
    })?.leveled.find(
      (spell) =>
        spell.spellLevel <= 2 &&
        spell.spellId !== "find_steed" &&
        !preparedAtFour.includes(spell.spellId),
    );
    if (gainedSpell === undefined) {
      throw new Error("Expected an unprepared Paladin spell to gain.");
    }

    const paladinFive = requireSuccess(
      advanceCharacterBuildClassLevel({
        build: paladinFour,
        unitLibrary,
        levelGain: {
          tag: "classLevelGainWithListPreparedSpellcasting",
          classUnitId: paladinFour.progression.startingClass,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          preparedSpellcasting: {
            gainedPreparedSpells: [authoredUnitId(gainedSpell.spellId)],
          },
        },
      }),
    );

    const refs = (build: typeof paladinFour) =>
      characterBuildUnitRefs(build, unitLibrary).filter(
        (ref) => ref.unitId === faithfulSteed.sourceUnitId,
      );
    expect(refs(paladinFour)).toHaveLength(0);
    expect(refs(paladinFive)).toHaveLength(1);
    expect(
      paladinFive.spellcasting?.sources.find(
        (source) => source.sourceUnitId === "class_paladin",
      )?.preparedSpells,
    ).not.toContain("find_steed");

    const hp = requireSuccess(
      characterBuildHitPoints(paladinFive, unitLibrary),
    );
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:paladin-faithful-steed"),
        build: paladinFive,
        unitLibrary,
        currentHp: Hp(hp.maximum),
        tempHp: Hp(0),
      }),
    );
    expect(
      requireSuccess(
        characterSheetSpellAccessesForBuild({
          build: sheet.build,
          unitLibrary,
        }),
      ).filter((access) => access.spellId === "find_steed"),
    ).toEqual([
      {
        source: "classFeature",
        sourceUnitId: "paladin_faithful_steed",
        spellId: "find_steed",
        spellcastingAbility: "cha",
        preparation: "alwaysPrepared",
      },
    ]);
    expect(requireSuccess(characterSheetResources(sheet, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ...faithfulSteed, count: 1, expended: 0 }),
      ]),
    );

    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource: faithfulSteed,
      }),
    );
    expect(spent).toEqual({
      ...sheet,
      resourceExpenditures: [
        {
          tag: "spellAccessFreeCast",
          ...faithfulSteed,
          expended: resourceCount(1),
        },
      ],
    });
    expect(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: spent,
        unitLibrary,
        resource: faithfulSteed,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Spell Access free cast is exhausted." },
    });

    const rested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );
    expect(rested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(
        spendCharacterSheetSpellAccessFreeCast({
          sheet: rested,
          unitLibrary,
          resource: faithfulSteed,
        }),
      ).resourceExpenditures,
    ).toEqual(spent.resourceExpenditures);
  });
});
