import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";

import type { CharacterCreationDecisions } from "./character-development-types.ts";
import { finalizeCharacterDecisions } from "./finalization.ts";
import { loadoutSource } from "./hole-factories.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";
import { creationChoiceOptionId } from "./types.ts";

type CreationDecisionChoice = CharacterCreationDecisions["choices"][number];

function finalize(decisions: CharacterCreationDecisions) {
  return finalizeCharacterDecisions({ decisions, unitLibrary });
}

test("initial creation replay rejects two decisions for the same loadout slot", () => {
  const { creation } = buildFor("fighter", 1).development;
  const weapon: CreationDecisionChoice = {
    source: loadoutSource("weapon"),
    optionIds: [creationChoiceOptionId("weapon_longsword:one_handed")],
  };
  const choices: CharacterCreationDecisions["choices"] = [
    ...creation.choices.filter(
      ({ source }) => source.tag !== "loadout" || source.slot === "armor",
    ),
    weapon,
  ];

  expect(Result.isSuccess(finalize({ ...creation, choices }))).toBe(true);
  expect(finalize({ ...creation, choices: [...choices, weapon] })).toEqual(
    Result.fail({ tag: "invalidCreationChoices", choices: [weapon, weapon] }),
  );
});

// equipment.md: "Versatile. A Versatile weapon can be used with one or two
// hands." A Quarterstaff used with two hands leaves no hand for the Shield.
test("initial creation replay rejects a Shield beside a weapon held two-handed", () => {
  const { creation } = buildFor("fighter", 1).development;
  const withShield = (grip: string): CharacterCreationDecisions => ({
    ...creation,
    equipment: {
      selectedUnitIds: [
        unitId("weapon_quarterstaff"),
        unitId("equipment_shield"),
      ],
    },
    choices: [
      ...creation.choices.filter(
        ({ source }) => source.tag !== "loadout" || source.slot === "armor",
      ),
      {
        source: loadoutSource("shield"),
        optionIds: [creationChoiceOptionId("equipment_shield")],
      },
      {
        source: loadoutSource("weapon"),
        optionIds: [creationChoiceOptionId(`weapon_quarterstaff:${grip}`)],
      },
    ],
  });

  expect(finalize(withShield("one_handed"))).toMatchObject({
    _tag: "Success",
  });
  expect(finalize(withShield("two_handed"))).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCreation",
      issues: [
        {
          tag: "unsupportedFinalization",
          cause: { tag: "unsupportedChoices" },
        },
      ],
    },
  });
});

test("initial creation replay rejects a class path past the supported frontier or character limit", () => {
  const { creation } = buildFor("fighter", 1).development;
  const { startingClass } = creation.progression;
  const gain = {
    classUnitId: startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const;

  for (const gains of [11, 20]) {
    expect(
      finalize({
        ...creation,
        progression: {
          startingClass,
          advancements: Array.from({ length: gains }, () => gain),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidCreation",
        issues: expect.arrayContaining([
          {
            tag: "unsupportedFinalization",
            cause: { tag: "unsupportedProgression" },
          },
        ]),
      },
    });
  }
});

test("initial creation replay names the missing background before resolving its choices", () => {
  const { creation } = buildFor("fighter", 1).development;
  const background = unitId("synthetic_uninstalled_background");

  expect(finalize({ ...creation, background })).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCreation",
      issues: expect.arrayContaining([
        {
          tag: "characterBuildProjection",
          cause: { tag: "unknownUnit", role: "background", unitId: background },
        },
      ]),
    },
  });
});

test("initial creation replay rechecks the retained ability score generation method", () => {
  const { creation } = buildFor("fighter", 1).development;
  const { assignedScores } = creation.abilityScoreGeneration;

  expect(
    finalize({
      ...creation,
      abilityScoreGeneration: {
        method: "standardArray",
        assignedScores: { ...assignedScores, str: assignedScores.dex },
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCreation",
      issues: expect.arrayContaining([
        {
          tag: "unsupportedFinalization",
          cause: { tag: "unsupportedAbilityScoreGeneration" },
        },
      ]),
    },
  });
});
