import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";

import type { CharacterCreationDecisions } from "./character-development-types.ts";
import { finalizeCharacterDecisions } from "./finalization.ts";
import { loadoutSource } from "./hole-factories.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";
import { creationChoiceOptionId } from "./types.ts";

function finalize(decisions: CharacterCreationDecisions) {
  return finalizeCharacterDecisions({ decisions, unitLibrary });
}

test("initial creation replay rejects two decisions for the same loadout slot", () => {
  const { creation } = buildFor("fighter", 1).development;
  const weaponDecisions: CharacterCreationDecisions["choices"] = [
    {
      source: loadoutSource(unitId("weapon_longsword"), "weapon"),
      optionIds: [creationChoiceOptionId("explicit_choice_longsword")],
    },
    {
      source: loadoutSource(unitId("weapon_spear"), "weapon"),
      optionIds: [creationChoiceOptionId("explicit_choice_spear")],
    },
  ];

  expect(
    finalize({
      ...creation,
      choices: [
        ...creation.choices.filter(({ source }) => source.tag === "unitChoice"),
        ...weaponDecisions,
      ],
    }),
  ).toEqual(
    Result.fail({ tag: "invalidCreationChoices", choices: weaponDecisions }),
  );
});

test("initial creation replay rejects a class path past the supported frontier or character limit", () => {
  const { creation } = buildFor("fighter", 1).development;
  const { startingClass } = creation.progression;
  const gain = {
    classUnitId: startingClass,
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const;

  for (const gains of [10, 20]) {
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
