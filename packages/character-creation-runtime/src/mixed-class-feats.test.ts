// KERNEL-COVERAGE: parity-witness CREATION.FEAT_GRANT_OCCURRENCE.CHOICE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.feat-grant-occurrences
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  executableSupportIssues,
  finalizedSelections,
} from "./finalization.ts";
import {
  advanceCharacterBuildClassLevel,
  creationChoiceOptionId,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import {
  built,
  finishedDraft,
  openFeats,
  progression,
  unitLibrary,
  withoutFeats,
} from "./mixed-class-feats.test-support.ts";
import { classId } from "./new-class-level-gain.test-support.ts";
import { CLASS_FEATURE_FEAT_CHOICE_KEY } from "./phase1-manifest.ts";

const ALL_STYLES = [
  "defense",
  "feat_archery",
  "feat_great_weapon_fighting",
  "feat_two_weapon_fighting",
];
const without = (feats: readonly string[], ...taken: readonly string[]) =>
  feats.filter((feat) => !taken.includes(feat));

// SRD 5.2.1 feats.md "Repeatable": "A feat can be taken only once unless its
// description states otherwise".
describe("a feat that another feature took", () => {
  test("a Paladin isn't offered the Fighter's Fighting Style feat", () => {
    const draft = finishedDraft(
      [
        ["fighter", 1],
        ["paladin", 2],
      ],
      {
        fighter_fighting_style: ["feat_archery"],
        paladin_fighting_style: ["defense"],
      },
    );
    built(draft);

    expect(openFeats(withoutFeats(draft, ["paladin_fighting_style"]))).toEqual([
      {
        unitId: "paladin_fighting_style",
        grantLevel: undefined,
        options: without(ALL_STYLES, "feat_archery"),
      },
    ]);
    // Neither choice comes first: the Fighter isn't offered the Paladin's feat.
    expect(openFeats(withoutFeats(draft, ["fighter_fighting_style"]))).toEqual([
      {
        unitId: "fighter_fighting_style",
        grantLevel: undefined,
        options: without(ALL_STYLES, "defense"),
      },
    ]);
  });

  test("a Fighter's Additional Fighting Style isn't the first one again", () => {
    const draft = finishedDraft([["fighter", 7]], {
      fighter_fighting_style: ["feat_archery"],
      fighter_additional_fighting_style: ["defense"],
    });

    expect(
      openFeats(withoutFeats(draft, ["fighter_additional_fighting_style"])),
    ).toEqual([
      {
        unitId: "fighter_additional_fighting_style",
        grantLevel: undefined,
        options: without(ALL_STYLES, "feat_archery"),
      },
    ]);
  });

  test("Ability Score Improvement can be taken again, Grappler can't", () => {
    const draft = finishedDraft(
      [
        ["fighter", 4],
        ["paladin", 4],
      ],
      {
        fighter_fighting_style: ["feat_archery"],
        paladin_fighting_style: ["defense"],
        fighter_ability_score_improvement_l4: [
          "feat_ability_score_improvement",
        ],
        paladin_ability_score_improvement_l4: ["feat_grappler"],
      },
    );
    const offered = (id: string) =>
      openFeats(withoutFeats(draft, [id])).map(({ options }) => options);

    expect(offered("fighter_ability_score_improvement_l4")).toEqual([
      ["feat_ability_score_improvement"],
    ]);
    expect(offered("paladin_ability_score_improvement_l4")).toEqual([
      ["feat_ability_score_improvement", "feat_grappler"],
    ]);
  });

  test("a draft with one feat twice asks for both choices again", () => {
    const draft = finishedDraft(
      [
        ["fighter", 1],
        ["paladin", 2],
      ],
      {
        fighter_fighting_style: ["feat_archery"],
        paladin_fighting_style: ["defense"],
      },
    );
    const [, archery] = [
      "paladin_fighting_style",
      "fighter_fighting_style",
    ].map((id) =>
      draft.selections.choices.find(
        (choice) =>
          choice.kind === "unitChoice" &&
          choice.source.unitId === id &&
          choice.source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY,
      ),
    );
    if (archery?.kind !== "unitChoice") throw new Error("Expected a feat.");

    expect(
      openFeats({
        ...draft,
        selections: {
          ...draft.selections,
          choices: draft.selections.choices.map((choice) =>
            choice.kind === "unitChoice" &&
            choice.source.unitId === "paladin_fighting_style" &&
            choice.source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY
              ? { ...choice, options: archery.options }
              : choice,
          ),
        },
      }).map(({ unitId: id }) => id),
    ).toEqual(["fighter_fighting_style", "paladin_fighting_style"]);
  });
});

// SRD 5.2.1 classes.md, each class's "Ability Score Improvement": "or another
// feat of your choice for which you qualify"; feats.md "Epic Boon Feats":
// "Prerequisite: Level 19+", which is the character's level.
describe("an Epic Boon from a class's Ability Score Improvement", () => {
  const BOON = "feat_boon_of_combat_prowess";
  const FIGHTER_ASI = "fighter_ability_score_improvement_l4";
  const IMPROVEMENT = "feat_ability_score_improvement";
  const styles = {
    fighter_fighting_style: ["feat_archery"],
    ranger_fighting_style: ["defense"],
  };

  test("is offered from character level 19 only", () => {
    const draft = finishedDraft(
      [
        ["ranger", 13],
        ["fighter", 6],
      ],
      { ...styles, [FIGHTER_ASI]: [IMPROVEMENT, BOON] },
    );

    expect(
      openFeats(withoutFeats(draft, [FIGHTER_ASI], [FIGHTER_ASI, 6])),
    ).toEqual([
      {
        unitId: FIGHTER_ASI,
        grantLevel: undefined,
        options: [IMPROVEMENT, "feat_grappler"],
      },
      {
        unitId: FIGHTER_ASI,
        grantLevel: 6,
        options: [IMPROVEMENT, BOON, "feat_grappler"],
      },
    ]);

    const build = built(draft);
    expect(build.features).toContainEqual({
      kind: "selectedClassChoice",
      unitId: BOON,
      selectedFromUnitId: FIGHTER_ASI,
      selectedFromGrantLevel: 6,
    });
    expect(
      restoreCharacterBuild({
        retained: Result.getOrThrow(
          retainCharacterBuild({ build, unitLibrary }),
        ),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(build));
  });

  test("is refused when the same class levels came before level 19", () => {
    const draft = finishedDraft(
      [
        ["ranger", 13],
        ["fighter", 6],
      ],
      { ...styles, [FIGHTER_ASI]: [IMPROVEMENT, BOON] },
    );
    const fighterFirst = {
      ...draft,
      selections: {
        ...draft.selections,
        progression: progression([
          ["ranger", 1],
          ["fighter", 6],
          ["ranger", 12],
        ]),
      },
    };
    const selections = finalizedSelections(fighterFirst);
    if (selections === undefined) throw new Error("Expected selections.");

    expect(openFeats(fighterFirst)).toEqual([
      {
        unitId: FIGHTER_ASI,
        grantLevel: 6,
        options: [IMPROVEMENT, "feat_grappler"],
      },
    ]);
    expect(executableSupportIssues(selections, unitLibrary)).toContainEqual({
      tag: "unsupportedFinalization",
      cause: { tag: "selectedFeatPrerequisitesNotMet" },
    });
  });

  test.each([
    { rangerLevel: 13, characterLevel: 19, accepted: true },
    { rangerLevel: 12, characterLevel: 18, accepted: false },
  ])(
    "gained at character level $characterLevel: $accepted",
    ({ rangerLevel, accepted }) => {
      const result = advanceCharacterBuildClassLevel({
        build: built(
          finishedDraft(
            [
              ["ranger", rangerLevel],
              ["fighter", 5],
            ],
            styles,
          ),
        ),
        unitLibrary,
        levelGain: {
          tag: "classLevelGain",
          classUnitId: classId("fighter"),
          hitPointRule: { tag: "fixedHigherLevelGain" },
          gainedChoices: [
            {
              kind: "feat",
              featureUnitId: unitId(FIGHTER_ASI),
              grantLevel: characterClassLevel(6),
              selectedFeatUnitId: unitId(BOON),
              abilityScoreIncreaseOptionId: creationChoiceOptionId(
                "ability_score:dex:+1:max30",
              ),
            },
          ],
        },
      });

      if (accepted) {
        expect(Result.getOrThrow(result).features).toContainEqual({
          kind: "selectedClassChoice",
          unitId: BOON,
          selectedFromUnitId: FIGHTER_ASI,
          selectedFromGrantLevel: 6,
        });
      } else {
        expect(result).toMatchObject({
          failure: {
            code: "invalidFeatChoiceGains",
            message:
              "Selected feat is not a qualifying option of its earned grant.",
          },
        });
      }
    },
  );
});
