// KERNEL-COVERAGE: parity-witness CREATION.MULTICLASS.SPELL_SLOTS
import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Array, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  classLevelGainWithFightingStyleCantripReplacement,
  creationChoiceOptionId,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { advanceWithRequiredClassChoices } from "./class-level-gain-required-choices.test-support.ts";
import { WIZARD_SPELLBOOK_CHOICE_KEY } from "./phase1-manifest.ts";
import {
  advancedTwoCasterBuild,
  casterClassId,
  casterPairs,
  twoCasterBuild,
  twoCasterSupportProfile,
  wizardLevelGain,
  withWizardLevel,
} from "./two-caster-build.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

const spellcastingPool = (...counts: readonly number[]) => ({
  kind: "spellcasting",
  slots: counts.map((count, index) => ({ spellLevel: index + 1, count })),
});
const LEVEL_ONE_PACT_MAGIC = { kind: "pactMagic", slotLevel: 1, count: 1 };

function withPaladinCantrips(
  build: CharacterBuild,
  cantrips: readonly UnitRecord["id"][],
): CharacterBuild {
  if (build.spellcasting === undefined) {
    throw new Error("Expected a build with spellcasting.");
  }
  const [first, ...rest] = build.spellcasting.sources;
  return {
    ...build,
    spellcasting: {
      ...build.spellcasting,
      sources: [{ ...first, cantrips }, ...rest],
    },
  };
}

describe("spell slots of a character with two casting classes", () => {
  test.each(casterPairs)(
    "$starting 1 / $gained 1 at creation",
    ({ starting, gained }) => {
      const { spellcasting } = twoCasterBuild(starting, gained);

      expect(
        spellcasting?.sources.map(({ sourceUnitId }) => sourceUnitId),
      ).toEqual([casterClassId(starting), casterClassId(gained)]);
      expect(spellcasting?.slotPools).toEqual(
        starting === "warlock" || gained === "warlock"
          ? {
              spellcasting: spellcastingPool(2),
              pactMagic: LEVEL_ONE_PACT_MAGIC,
            }
          : { spellcasting: spellcastingPool(3) },
      );
    },
  );

  test("each class prepares as if it were the only one", () => {
    const { spellcasting } = twoCasterBuild("cleric", "wizard");
    const [cleric, wizard] = spellcasting?.sources ?? [];

    expect(cleric?.spellcastingAbility).toBe("wis");
    expect(cleric?.cantrips).toHaveLength(3);
    expect(cleric?.preparedSpells).toHaveLength(4);
    expect(wizard?.spellcastingAbility).toBe("int");
    expect(wizard?.cantrips).toHaveLength(3);
    expect(wizard?.spellbook).toHaveLength(6);
    expect(wizard?.preparedSpells).toHaveLength(4);
  });

  test("a level in Wizard raises the shared slots, not the level of its spells", () => {
    const build = twoCasterBuild("cleric", "wizard");
    const third = withWizardLevel(build);
    const wizard = third.spellcasting?.sources[1];

    // Level 3 of the shared table has level 2 slots; a level 2 Wizard prepares
    // level 1 spells only.
    expect(third.spellcasting?.slotPools).toEqual({
      spellcasting: spellcastingPool(4, 2),
    });
    expect(third.spellcasting?.sources[0]).toEqual(
      build.spellcasting?.sources[0],
    );
    expect(wizard?.spellbook).toHaveLength(8);
  });

  test("the shared level 2 slots don't let a level 2 Wizard learn a level 2 spell", () => {
    const build = twoCasterBuild("cleric", "wizard");
    const gain = wizardLevelGain(build);

    expect(
      advanceCharacterBuildClassLevel({
        build,
        unitLibrary,
        supportProfile: twoCasterSupportProfile,
        levelGain: {
          ...gain,
          gainedChoices: Array.map(gain.gainedChoices, (choice) =>
            choice.kind === "unitChoice" &&
            choice.choiceKey === WIZARD_SPELLBOOK_CHOICE_KEY
              ? {
                  ...choice,
                  optionIds: ["misty_step", "web"].map(creationChoiceOptionId),
                }
              : choice,
          ),
        },
      }),
    ).toMatchObject(
      Result.fail({
        code: "invalidWizardSpellcastingGains",
        message:
          "Wizard Spellbook additions must be distinct eligible spells not already in the book.",
      }),
    );
  });

  test("a level in Cleric raises the shared slots", () => {
    const build = twoCasterBuild("cleric", "wizard");

    expect(
      advancedTwoCasterBuild(build, {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: casterClassId("cleric"),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: {
          gainedPreparedSpells: [unitId("sanctuary")],
        },
      }).spellcasting?.slotPools,
    ).toEqual({ spellcasting: spellcastingPool(4, 2) });
  });

  test("a Paladin level that swaps a Blessed Warrior cantrip raises the shared slots", () => {
    const paladin = casterClassId("paladin");
    const build = twoCasterBuild("paladin", "cleric");
    const prepared = build.spellcasting?.sources[0]?.preparedSpells ?? [];
    const [secondLevelSpell, thirdLevelSpell] = [
      "bless",
      "command",
      "cure_wounds",
      "heroism",
    ]
      .map(unitId)
      .filter((spell) => !prepared.includes(spell));
    if (secondLevelSpell === undefined || thirdLevelSpell === undefined) {
      throw new Error("Expected two Paladin spells the build lacks.");
    }

    const paladinTwo = advancedTwoCasterBuild(build, {
      tag: "classLevelGainWithListPreparedSpellcasting",
      classUnitId: paladin,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      preparedSpellcasting: { gainedPreparedSpells: [secondLevelSpell] },
    });
    // A level gain doesn't offer the Fighting Style choice, so the cantrips of
    // Blessed Warrior go in by hand.
    const blessedWarrior = withPaladinCantrips(
      paladinTwo,
      ["guidance", "sacred_flame"].map(unitId),
    );
    const paladinThree = Result.getOrThrow(
      advanceWithRequiredClassChoices({
        build: blessedWarrior,
        unitLibrary,
        supportProfile: twoCasterSupportProfile,
        levelGain: Result.getOrThrow(
          classLevelGainWithFightingStyleCantripReplacement({
            unitLibrary,
            classUnitId: paladin,
            hitPointRule: { tag: "fixedHigherLevelGain" },
            replaceCantripId: unitId("guidance"),
            selectedCantripId: unitId("thaumaturgy"),
            preparedSpellcasting: { gainedPreparedSpells: [thirdLevelSpell] },
          }),
        ),
      }),
    );

    // Paladin 2 counts one level and Paladin 3 two; a Paladin's own table gives
    // two and three level 1 slots.
    expect(paladinTwo.spellcasting?.slotPools).toEqual({
      spellcasting: spellcastingPool(3),
    });
    expect(paladinThree.spellcasting?.sources[0]?.cantrips).toEqual([
      "thaumaturgy",
      "sacred_flame",
    ]);
    expect(paladinThree.spellcasting?.slotPools).toEqual({
      spellcasting: spellcastingPool(4, 2),
    });
  });

  test("a level in Wizard keeps the Warlock's Pact Magic slot apart", () => {
    expect(
      withWizardLevel(twoCasterBuild("warlock", "wizard")).spellcasting
        ?.slotPools,
    ).toEqual({
      spellcasting: spellcastingPool(3),
      pactMagic: LEVEL_ONE_PACT_MAGIC,
    });
  });

  test("a saved character keeps its shared slots through a level gain", () => {
    const build = withWizardLevel(twoCasterBuild("cleric", "wizard"));
    const retained = Result.getOrThrow(
      retainCharacterBuild({
        build,
        unitLibrary,
        supportProfile: twoCasterSupportProfile,
      }),
    );

    expect(
      restoreCharacterBuild({
        retained,
        unitLibrary,
        supportProfile: twoCasterSupportProfile,
      }),
    ).toEqual(Result.succeed(build));
  });
});
