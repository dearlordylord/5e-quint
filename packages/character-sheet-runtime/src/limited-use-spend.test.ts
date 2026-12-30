// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-use-count-resource
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  creationChoiceOptionId,
  GIANT_ANCESTRY_CHOICE_KEY,
} from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option, Result } from "effect";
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

function createdBuild(
  className: string,
  species: string,
  level: number,
  giantAncestry?: string,
): Build {
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `limited-use-spend-${className}-${species}-${level}-${giantAncestry ?? ""}`,
      unitLibrary,
      speciesUnitId: unitId(species),
      progression: testProgression(
        unitLibrary,
        unitId(`class_${className}`),
        level,
      ),
      fixtureOptionIds: (source) => {
        if (
          giantAncestry !== undefined &&
          source.choiceKey === GIANT_ANCESTRY_CHOICE_KEY
        )
          return [creationChoiceOptionId(giantAncestry)];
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

const levelFiveBuild = (className: string, species: string) =>
  createdBuild(className, species, 5);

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

  test("exactly six features of the SRD collection can be spent", () => {
    // A new feature of this shape needs a look at the rest of its rules before
    // it joins the list: what else a use costs, ends or forbids.
    const sheet = sheetFor(barbarian);
    const spendable = unitLibrary
      .listUnits()
      .filter(({ id, name }) => {
        const result = spend(sheet, id);
        return (
          Result.isSuccess(result) ||
          !result.failure.message.startsWith(
            `${name} can't be used on the Character Sheet`,
          )
        );
      })
      .map(({ id }) => id);
    expect(new Set(spendable)).toEqual(
      new Set([
        "barbarian_rage",
        "orc_adrenaline_rush",
        "sorcerer_innate_sorcery",
        "species_dragonborn_draconic_flight",
        "species_dwarf_stonecunning",
        "species_goliath_large_form",
      ]),
    );
  });

  test("Stonecunning spends a use on the sheet", () => {
    const sheet = sheetFor(levelFiveBuild("fighter", "species_dwarf"));
    const spent = Result.getOrThrow(spend(sheet, "species_dwarf_stonecunning"));
    expect(pool(spent, "species_dwarf_stonecunning")).toMatchObject({
      count: 3,
      expended: 1,
    });
  });

  test("Cloud's Jaunt spends a use on the sheet until none is left", () => {
    // SRD 5.2.1 character-origins.md, Giant Ancestry: "a number of times equal
    // to your Proficiency Bonus". A level 5 character has +3.
    const trait = "species_goliath_giant_ancestry";
    const fresh = sheetFor(
      createdBuild("fighter", "species_goliath", 5, "clouds_jaunt"),
    );
    expect(pool(fresh, trait)).toMatchObject({ count: 3, expended: 0 });
    const once = requireSuccess(spend(fresh, trait));
    expect(pool(once, trait)).toMatchObject({ expended: 1 });
    expect(once.hitPoints).toEqual(fresh.hitPoints);
    const spent = requireSuccess(
      spend(requireSuccess(spend(once, trait)), trait),
    );
    expect(pool(spent, trait)).toMatchObject({ expended: 3 });
    expect(failureMessage(spend(spent, trait))).toBe(
      "Giant Ancestry has no remaining uses.",
    );
  });

  test("Cloud's Jaunt is refused for an Incapacitated character", () => {
    const sheet = sheetFor(
      createdBuild("fighter", "species_goliath", 5, "clouds_jaunt"),
      { conditions: ["stunned"] },
    );
    expect(failureMessage(spend(sheet, "species_goliath_giant_ancestry"))).toBe(
      "Giant Ancestry needs a Bonus Action, which an Incapacitated character can't take.",
    );
  });

  test("Fire's Burn counts its uses, and the refusal says that a battle spends them", () => {
    const sheet = sheetFor(
      createdBuild("fighter", "species_goliath", 5, "fires_burn"),
    );
    const trait = "species_goliath_giant_ancestry";
    expect(pool(sheet, trait)).toMatchObject({ count: 3, expended: 0 });
    expect(failureMessage(spend(sheet, trait))).toBe(
      "Giant Ancestry is used in a battle, when the character hits with an attack roll: the Character Sheet can't spend its uses outside one.",
    );
  });

  test("Stone's Endurance counts its uses, and the refusal says that a battle spends them", () => {
    const sheet = sheetFor(
      createdBuild("fighter", "species_goliath", 5, "stones_endurance"),
    );
    const trait = "species_goliath_giant_ancestry";
    expect(pool(sheet, trait)).toMatchObject({ count: 3, expended: 0 });
    expect(failureMessage(spend(sheet, trait))).toBe(
      "Giant Ancestry is used in a battle, as a Reaction to the rolled damage of a weapon or stat block attack that hits the character: the Character Sheet can't spend its uses outside one.",
    );
  });

  test("Storm's Thunder counts its uses, and the refusal says that a battle spends them", () => {
    const sheet = sheetFor(
      createdBuild("fighter", "species_goliath", 5, "storms_thunder"),
    );
    const trait = "species_goliath_giant_ancestry";
    expect(pool(sheet, trait)).toMatchObject({ count: 3, expended: 0 });
    expect(failureMessage(spend(sheet, trait))).toBe(
      "Giant Ancestry is used in a battle, as a Reaction when a creature within 60 feet damages the character: the Character Sheet can't spend its uses outside one.",
    );
  });

  test("Innate Sorcery without uses names the cost that Sorcery Incarnate adds", () => {
    // SRD 5.2.1 classes.md, Sorcery Incarnate (Sorcerer level 7): "you can use
    // it if you spend 2 Sorcery Points". The sheet can't take them yet.
    const refusalWithoutUses = (level: number) => {
      const fresh = sheetFor(createdBuild("sorcerer", "species_orc", level));
      const spent = [1, 2].reduce(
        (sheet) => requireSuccess(spend(sheet, "sorcerer_innate_sorcery")),
        fresh,
      );
      return failureMessage(spend(spent, "sorcerer_innate_sorcery"));
    };
    expect(refusalWithoutUses(6)).toBe("Innate Sorcery has no remaining uses.");
    expect(refusalWithoutUses(7)).toBe(
      "Innate Sorcery has no remaining uses. The Character Sheet can't take its other cost yet; a Battle can.",
    );
  });

  describe("a feature of another shape is not spent on the sheet", () => {
    const rush = unitLibrary.requireUnit("orc_adrenaline_rush");
    if (rush.kind !== "species_trait") throw new Error("Expected a trait.");
    /** Adrenaline Rush with other mechanics. */
    const rushWith = (changed: object) =>
      decodeUnitRecordSync({
        ...rush,
        mechanics: { ...rush.mechanics, ...changed },
      });
    const phase = {
      kind: "direct",
      attachment: { kind: "self" },
      effects: [
        { kind: "grant_temp_hp", amount: { kind: "proficiency_bonus" } },
      ],
    };
    const spendSynthetic = (unit: UnitRecord) =>
      spendCharacterSheetLimitedUse({
        sheet: sheetFor(barbarian),
        unitLibrary: {
          ...unitLibrary,
          getUnit: (id) =>
            id === unit.id ? Option.some(unit) : unitLibrary.getUnit(id),
        },
        unitId: unit.id,
      });

    test("the unchanged trait is spent", () => {
      const unchanged = rushWith({ phases: [phase] });
      expect(unchanged).toEqual(rush);
      expect(Result.isSuccess(spendSynthetic(unchanged))).toBe(true);
    });

    test.each([
      [
        "a Magic action",
        { activationCost: { kind: "standard_action", action: "magic" } },
      ],
      [
        "a target",
        {
          phases: [
            {
              ...phase,
              attachment: { kind: "target", selection: { mode: "one" } },
            },
          ],
        },
      ],
      [
        "Temporary Hit Points of another amount",
        {
          phases: [
            {
              ...phase,
              effects: [
                {
                  kind: "grant_temp_hp",
                  amount: {
                    kind: "fixed",
                    expr: { dice: 0, dieSize: 1, flat: 9 },
                  },
                },
              ],
            },
          ],
        },
      ],
    ])("%s", (_shape, changed) => {
      expect(failureMessage(spendSynthetic(rushWith(changed)))).toBe(
        "Adrenaline Rush can't be used on the Character Sheet outside a battle.",
      );
    });

    test("a feat", () => {
      expect(failureMessage(spend(sheetFor(barbarian), "feat_archery"))).toBe(
        "Archery can't be used on the Character Sheet outside a battle.",
      );
    });
  });
});
