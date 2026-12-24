import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { creationChoiceOptionId } from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { spendCharacterSheetLimitedUse } from "./index.ts";
import {
  Hp,
  armorClassBuild,
  characterSheetId,
  characterSheetResources,
  rebuildCharacterSheetFixture,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";
import type { CharacterSheetCondition } from "./sheet-types.ts";

type Build = Parameters<typeof rebuildCharacterSheetFixture>[0]["build"];

function levelFiveBuild(className: string, species: string): Build {
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `limited-use-spend-${className}-${species}`,
      unitLibrary,
      speciesUnitId: unitId(species),
      progression: testProgression(
        unitLibrary,
        unitId(`class_${className}`),
        5,
      ),
      fixtureOptionIds: (source) => {
        if (source.choiceKey === "class_feature_ability_score_increase_choice")
          return [creationChoiceOptionId("ability_score:con:+2:max20")];
        if (source.choiceKey === "class_feature_feat_choice")
          return [
            creationChoiceOptionId(
              source.unitId === "fighter_fighting_style"
                ? "defense"
                : "feat_ability_score_improvement",
            ),
          ];
        return undefined;
      },
    }),
    unitLibrary,
  });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  return result.build;
}

function sheetFor(
  build: Build,
  input: {
    readonly currentHp?: number;
    readonly tempHp?: number;
    readonly conditions?: readonly CharacterSheetCondition[];
  } = {},
) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:limited-use-spend"),
      build,
      currentHp: Hp(input.currentHp ?? 10),
      tempHp: Hp(input.tempHp ?? 0),
      conditions: input.conditions ?? [],
      unitLibrary,
    }),
  );
}

type Sheet = ReturnType<typeof sheetFor>;

function spend(sheet: Sheet, featureUnitId: string) {
  return spendCharacterSheetLimitedUse({
    sheet,
    unitLibrary,
    unitId: unitId(featureUnitId),
  });
}

function pool(sheet: Sheet, featureUnitId: string) {
  return requireSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === featureUnitId,
  );
}

function failureMessage(result: ReturnType<typeof spend>): string {
  if (Result.isSuccess(result)) throw new Error("Expected a refusal.");
  return result.failure.message;
}

const barbarian = armorClassBuild({ startingClass: "class_barbarian" });

describe("Character Sheet runtime / spend a limited use outside a battle", () => {
  test("Rage spends one use and refuses a use beyond its maximum", () => {
    // SRD 5.2.1 classes.md: a level 1 Barbarian has 2 Rages.
    const fresh = sheetFor(barbarian);
    expect(pool(fresh, "barbarian_rage")).toMatchObject({
      count: 2,
      expended: 0,
    });

    const once = requireSuccess(spend(fresh, "barbarian_rage"));
    expect(pool(once, "barbarian_rage")).toMatchObject({ expended: 1 });
    expect(once.hitPoints).toEqual(fresh.hitPoints);

    const twice = requireSuccess(spend(once, "barbarian_rage"));
    expect(twice.resourceExpenditures).toEqual([
      { tag: "useCountResource", unitId: "barbarian_rage", expended: 2 },
    ]);
    expect(failureMessage(spend(twice, "barbarian_rage"))).toBe(
      "Rage has no remaining uses.",
    );
  });

  test("Rage is refused while the Barbarian wears Heavy armor", () => {
    const armored = sheetFor(
      armorClassBuild({
        startingClass: "class_barbarian",
        armor: "armor_chain_mail",
      }),
    );
    expect(failureMessage(spend(armored, "barbarian_rage"))).toBe(
      "Rage can't be used while wearing heavy armor.",
    );
  });

  test.each([
    { name: "an Incapacitated character", conditions: ["stunned"] as const },
    { name: "a character at 0 Hit Points", currentHp: 0 },
  ])("Rage is refused for $name", (input) => {
    expect(
      failureMessage(spend(sheetFor(barbarian, input), "barbarian_rage")),
    ).toBe(
      "Rage needs a Bonus Action, which an Incapacitated character can't take.",
    );
  });

  test("Adrenaline Rush grants Temporary Hit Points equal to the Proficiency Bonus", () => {
    const rushed = requireSuccess(
      spend(sheetFor(barbarian), "orc_adrenaline_rush"),
    );
    expect(rushed.hitPoints.tempHp).toBe(2);
    expect(pool(rushed, "orc_adrenaline_rush")).toMatchObject({ expended: 1 });

    const alreadyHigher = requireSuccess(
      spend(sheetFor(barbarian, { tempHp: 5 }), "orc_adrenaline_rush"),
    );
    expect(alreadyHigher.hitPoints.tempHp).toBe(5);
  });

  test.each([
    {
      feature: "species_dragonborn_draconic_flight",
      className: "fighter",
      species: "species_dragonborn",
    },
    {
      feature: "species_goliath_large_form",
      className: "fighter",
      species: "species_goliath",
    },
    {
      feature: "sorcerer_innate_sorcery",
      className: "sorcerer",
      species: "species_orc",
    },
  ])("$feature spends one of its uses", ({ feature, className, species }) => {
    const sheet = sheetFor(levelFiveBuild(className, species));
    const before = pool(sheet, feature);
    if (before === undefined) throw new Error(`No ${feature} pool.`);
    const spent = requireSuccess(spend(sheet, feature));
    expect(pool(spent, feature)).toMatchObject({
      count: before.count,
      expended: 1,
    });
    expect(spent.hitPoints).toEqual(sheet.hitPoints);
  });

  test.each([
    {
      feature: "fighter_second_wind",
      name: "Second Wind",
      sheet: () => sheetFor(levelFiveBuild("fighter", "species_orc")),
    },
    {
      feature: "druid_wild_shape",
      name: "Wild Shape",
      sheet: () =>
        requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:limited-use-druid"),
            build: armorClassBuild({
              startingClass: "class_druid",
              advancements: ["class_druid"],
            }),
            currentHp: Hp(10),
            tempHp: Hp(0),
            unitLibrary,
            druidWildShapeKnownFormStatBlockIds: [
              statBlockId("stat_block_rat"),
              statBlockId("stat_block_riding_horse"),
              statBlockId("stat_block_spider"),
              statBlockId("stat_block_wolf"),
            ],
          }),
        ),
    },
    {
      feature: "species_dragonborn_breath_weapon",
      name: "Breath Weapon",
      sheet: () => sheetFor(levelFiveBuild("fighter", "species_dragonborn")),
    },
  ])("$name is not spent on the sheet", ({ feature, name, sheet }) => {
    const built = sheet();
    expect(pool(built, feature)).toMatchObject({ expended: 0 });
    expect(failureMessage(spend(built, feature))).toBe(
      `${name} can't be used on the Character Sheet outside a battle.`,
    );
  });

  test("a feature the character does not have is refused", () => {
    expect(
      failureMessage(spend(sheetFor(barbarian), "species_goliath_large_form")),
    ).toBe("The Character Sheet has no uses of Large Form.");
  });
});
