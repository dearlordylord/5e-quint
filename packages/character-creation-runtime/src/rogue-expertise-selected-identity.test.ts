// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-ROGUE-EXPERTISE rogue_expertise
// UNIT-IDENTITY-REPLAY: L1D2-ROGUE-EXPERTISE rogue_expertise doSelectLevelOneOwnedSkillExpertise doSelectLevelSixAdditionalOwnedSkillExpertise
// KERNEL-COVERAGE: parity-witness CREATION.SKILL_EXPERTISE.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.skill-expertise-choice
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  SKILLS,
  type Skill,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import { parseCharacterProgressionShape } from "./character-progression-algebra.ts";
import {
  abilityScoreAssignment,
  characterBuildProficiencies,
  characterBuildUnitRefs,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitIdFromUnitId,
  computeTotalLevel,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  type AbilityScoreAssignment,
  type CharacterBuild,
  type CharacterDraft,
  type CharacterProgression,
  type CreationBatchFillResult,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionClassPath } from "./character-progression-types.ts";
import { progressionFill } from "./supported-progression-fill.test-support.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  SRD_ROGUE_CLASS_UNIT_ID,
} from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";

const ROGUE_EXPERTISE_UNIT_ID = "rogue_expertise";
const LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES = [
  "acrobatics",
  "perception",
  "sleight_of_hand",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;
const LEVEL_ONE_EXPERTISE_SKILLS = [
  "sleight_of_hand",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;
const LEVEL_SIX_EXPERTISE_SKILLS = [
  "acrobatics",
  "perception",
  "sleight_of_hand",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;

type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type RogueExpertiseResult = "levelOne" | "levelSix";
type RogueExpertiseProjectionInput = {
  readonly draftId: string;
  readonly totalLevel: 1 | 6;
  readonly selectedSkillProficiencies: readonly Skill[];
  readonly selectedExpertiseSkills: readonly Skill[];
  readonly outcome: RogueExpertiseResult;
};
type RogueExpertiseFacts = {
  readonly selectedExpertiseChoiceCount: number;
  readonly buildExpertise: readonly Skill[];
  readonly ownedSkillProficiencyCount: number;
  readonly rogueExpertiseUnitRefPresent: boolean;
  readonly totalLevel: number;
};
type PreferredOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;
type RogueExpertiseSelectedIdentityAction =
  keyof typeof rogueExpertiseSelectedIdentityActions;
type RogueExpertiseSelectedIdentityProjection = {
  readonly outcome: RogueExpertiseResult;
  readonly selectedExpertiseChoiceCount: number;
  readonly buildExpertiseCount: number;
  readonly ownedSkillProficiencyCount: number;
  readonly rogueExpertiseUnitRefPresent: boolean;
  readonly acrobaticsExpertisePresent: boolean;
  readonly perceptionExpertisePresent: boolean;
  readonly sleightOfHandExpertisePresent: boolean;
  readonly stealthExpertisePresent: boolean;
  readonly totalLevel: number;
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly RogueExpertiseSelectedIdentityAction[];
  readonly expected: RogueExpertiseSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L1D2-ROGUE-EXPERTISE";
  readonly unitId: typeof ROGUE_EXPERTISE_UNIT_ID;
  readonly actions: readonly RogueExpertiseSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const rogueExpertiseSelectedIdentityActions = {
  doSelectLevelOneOwnedSkillExpertise: levelOneExpertiseProjection,
  doSelectLevelSixAdditionalOwnedSkillExpertise: levelSixExpertiseProjection,
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Rogue Expertise selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-ROGUE-EXPERTISE",
    unitId: "rogue_expertise",
    actions: [
      "doSelectLevelOneOwnedSkillExpertise",
      "doSelectLevelSixAdditionalOwnedSkillExpertise",
    ],
    sequences: [
      {
        name: "rogue-one-finalizes-two-owned-skill-expertise-choices",
        actions: ["doSelectLevelOneOwnedSkillExpertise"],
        expected: {
          outcome: "levelOne",
          selectedExpertiseChoiceCount: 2,
          buildExpertiseCount: 2,
          ownedSkillProficiencyCount: 6,
          rogueExpertiseUnitRefPresent: true,
          acrobaticsExpertisePresent: false,
          perceptionExpertisePresent: false,
          sleightOfHandExpertisePresent: true,
          stealthExpertisePresent: true,
          totalLevel: 1,
        },
      },
      {
        name: "rogue-six-finalizes-four-owned-skill-expertise-choices",
        actions: ["doSelectLevelSixAdditionalOwnedSkillExpertise"],
        expected: {
          outcome: "levelSix",
          selectedExpertiseChoiceCount: 4,
          buildExpertiseCount: 4,
          ownedSkillProficiencyCount: 6,
          rogueExpertiseUnitRefPresent: true,
          acrobaticsExpertisePresent: true,
          perceptionExpertisePresent: true,
          sleightOfHandExpertisePresent: true,
          stealthExpertisePresent: true,
          totalLevel: 6,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation Rogue Expertise selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<RogueExpertiseSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime: RogueExpertiseSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = rogueExpertiseSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function levelOneExpertiseProjection(): RogueExpertiseSelectedIdentityProjection {
  return rogueExpertiseProjection({
    draftId: "rogue-expertise-selected-identity-level-one",
    totalLevel: 1,
    selectedSkillProficiencies: LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES,
    selectedExpertiseSkills: LEVEL_ONE_EXPERTISE_SKILLS,
    outcome: "levelOne",
  });
}

function levelSixExpertiseProjection(): RogueExpertiseSelectedIdentityProjection {
  return rogueExpertiseProjection({
    draftId: "rogue-expertise-selected-identity-level-six",
    totalLevel: 6,
    selectedSkillProficiencies: LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES,
    selectedExpertiseSkills: LEVEL_SIX_EXPERTISE_SKILLS,
    outcome: "levelSix",
  });
}

function rogueExpertiseProjection(
  input: RogueExpertiseProjectionInput,
): RogueExpertiseSelectedIdentityProjection {
  const draft = completeRogueDraft(input);
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected Rogue Expertise selected identity draft to finalize, received ${JSON.stringify(finalized)}.`,
    );
  }

  const facts = rogueExpertiseFacts({
    draft,
    build: finalized.build,
    input,
  });
  return {
    outcome: input.outcome,
    selectedExpertiseChoiceCount: facts.selectedExpertiseChoiceCount,
    buildExpertiseCount: facts.buildExpertise.length,
    ownedSkillProficiencyCount: facts.ownedSkillProficiencyCount,
    rogueExpertiseUnitRefPresent: facts.rogueExpertiseUnitRefPresent,
    acrobaticsExpertisePresent: facts.buildExpertise.includes("acrobatics"),
    perceptionExpertisePresent: facts.buildExpertise.includes("perception"),
    sleightOfHandExpertisePresent:
      facts.buildExpertise.includes("sleight_of_hand"),
    stealthExpertisePresent: facts.buildExpertise.includes("stealth"),
    totalLevel: facts.totalLevel,
  };
}

function completeRogueDraft(
  input: RogueExpertiseProjectionInput,
): CharacterDraft {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(input.draftId),
  });
  const progression = rogueProgression(input.totalLevel);
  const preferredOptionIdsBySource = preferredRogueOptionIdsBySource(input);

  draft = acceptedBatch(
    fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: discoverCreationHoles({ draft, unitLibrary }).map((hole) =>
        supportProfileFillForHole({
          hole,
          progression,
          preferredOptionIdsBySource,
        }),
      ),
    }),
  ).draft;

  draft = acceptedBatch(
    fillCreationHoles({
      draft,
      unitLibrary,
      expectedRevision: draft.revision,
      fills: [
        choiceFill(
          choiceHoleByUnit(
            discoverCreationHoles({ draft, unitLibrary }),
            SRD_ROGUE_CLASS_UNIT_ID,
            CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          ),
          input.selectedSkillProficiencies.map(creationChoiceOptionId),
        ),
      ],
    }),
  ).draft;

  for (let pass = 0; pass < 8; pass += 1) {
    const holes = discoverCreationHoles({ draft, unitLibrary });
    if (holes.length === 0) {
      return draft;
    }

    draft = acceptedBatch(
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: holes.map((hole) =>
          supportProfileFillForHole({
            hole,
            progression,
            preferredOptionIdsBySource,
          }),
        ),
      }),
    ).draft;
  }

  throw new Error(
    `Rogue Expertise selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function rogueProgression(totalLevel: 1 | 6): CharacterProgression {
  const parsedClassUnitId = classUnitIdFromUnitId({
    unitLibrary,
    classUnitId: authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID),
  });
  if (Result.isFailure(parsedClassUnitId)) {
    throw new Error(
      `Invalid Rogue class Unit id: ${JSON.stringify(parsedClassUnitId.failure)}`,
    );
  }
  const parsedProgression = parseCharacterProgressionShape({
    startingClass: parsedClassUnitId.success,
    advancements: Array.from({ length: totalLevel - 1 }, () => ({
      classUnitId: parsedClassUnitId.success,
      hitPointRule: { tag: "fixedHigherLevelGain" as const },
    })),
  });
  if (Result.isFailure(parsedProgression)) {
    throw new Error(
      `Invalid Rogue Expertise selected identity progression: ${JSON.stringify(parsedProgression.failure)}`,
    );
  }

  return parsedProgression.success;
}

function preferredRogueOptionIdsBySource(
  input: RogueExpertiseProjectionInput,
): PreferredOptionIdsBySource {
  return {
    [choiceSourceKey(
      SRD_ROGUE_CLASS_UNIT_ID,
      CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    )]: input.selectedSkillProficiencies.map(creationChoiceOptionId),
    [choiceSourceKey(
      ROGUE_EXPERTISE_UNIT_ID,
      CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
    )]: input.selectedExpertiseSkills.map(creationChoiceOptionId),
  };
}

function supportProfileFillForHole(input: {
  readonly hole: CreationHole;
  readonly progression: CharacterProgression;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): CreationFill {
  const hole = input.hole;
  if (hole.kind === "progression") {
    return progressionFill(progressionClassPath(input.progression));
  }
  if (hole.kind === "abilityScores") {
    return {
      kind: "abilityScores",
      holeId: hole.holeId,
      method: "standardArray",
      value: testAbilityScoreAssignment({
        str: 15,
        dex: 14,
        con: 13,
        int: 8,
        wis: 10,
        cha: 12,
      }),
    };
  }

  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for Rogue Expertise selected identity hole ${hole.holeId}.`,
    );
  }
  const holeOptionIdSet = new Set(
    hole.options.map((option) => option.optionId),
  );
  const supportedOptionIdSet = new Set(supportedOptionIds);
  const preferredOptionIds = preferredOptionIdsForHole({
    hole,
    preferredOptionIdsBySource: input.preferredOptionIdsBySource,
  });
  const defaultOptionIds = hole.options.map((option) => option.optionId);
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === "equipment_purchase"
  ) {
    return {
      kind: "choice",
      holeId: hole.holeId,
      optionIds: [creationChoiceOptionId("weapon_quarterstaff")],
    };
  }
  const selectedOptionIds = (preferredOptionIds ?? defaultOptionIds)
    .filter((optionId) => holeOptionIdSet.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (
    selectedOptionIds.length < choiceCardinalityBounds(hole.cardinality).max
  ) {
    throw new Error(
      `Not enough support-profile options for Rogue Expertise selected identity hole ${hole.holeId}.`,
    );
  }

  return choiceFill(hole, selectedOptionIds);
}

function preferredOptionIdsForHole(input: {
  readonly hole: ChoiceCreationHole;
  readonly preferredOptionIdsBySource: PreferredOptionIdsBySource;
}): readonly CreationChoiceOptionId[] | undefined {
  const source = input.hole.source;
  if (source.tag === "draft" && source.path === "draft.background") {
    return [creationChoiceOptionId("background_soldier")];
  }
  if (source.tag === "draft" && source.path === "draft.species") {
    return [creationChoiceOptionId("species_orc")];
  }
  if (source.tag !== "unitChoice") {
    return undefined;
  }

  return (
    input.preferredOptionIdsBySource[
      choiceSourceKey(source.unitId, source.choiceKey)
    ] ?? soldierBackgroundFixtureOptionIds(source)
  );
}

function rogueExpertiseFacts(input: {
  readonly draft: CharacterDraft;
  readonly build: CharacterBuild;
  readonly input: RogueExpertiseProjectionInput;
}): RogueExpertiseFacts {
  const selectedClassSkills = selectedSkillsFromChoice(
    input.draft,
    authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID),
    CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  );
  if (
    !sameSkillList(selectedClassSkills, input.input.selectedSkillProficiencies)
  ) {
    throw new Error(
      `Expected Rogue skill proficiency choices ${input.input.selectedSkillProficiencies.join(",")}, received ${selectedClassSkills.join(",")}.`,
    );
  }

  const selectedExpertiseSkills = selectedSkillsFromChoice(
    input.draft,
    authoredUnitId(ROGUE_EXPERTISE_UNIT_ID),
    CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  );
  if (
    !sameSkillList(selectedExpertiseSkills, input.input.selectedExpertiseSkills)
  ) {
    throw new Error(
      `Expected Rogue Expertise choices ${input.input.selectedExpertiseSkills.join(",")}, received ${selectedExpertiseSkills.join(",")}.`,
    );
  }

  const proficiencies = expectRight(
    characterBuildProficiencies(input.build, unitLibrary),
  );
  if (!sameSkillList(proficiencies.expertise, selectedExpertiseSkills)) {
    throw new Error(
      `Expected CharacterBuild Expertise projection ${selectedExpertiseSkills.join(",")}, received ${proficiencies.expertise.join(",")}.`,
    );
  }
  for (const skill of selectedExpertiseSkills) {
    if (!proficiencies.skills.includes(skill)) {
      throw new Error(
        `Expected selected Expertise skill ${skill} to be an owned skill proficiency.`,
      );
    }
  }

  const unitRefIds = characterBuildUnitRefs(input.build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  return {
    selectedExpertiseChoiceCount: selectedExpertiseSkills.length,
    buildExpertise: proficiencies.expertise,
    ownedSkillProficiencyCount: proficiencies.skills.length,
    rogueExpertiseUnitRefPresent: unitRefIds.includes(
      authoredUnitId(ROGUE_EXPERTISE_UNIT_ID),
    ),
    totalLevel: computeTotalLevel(input.build.progression),
  };
}

function choiceHoleByUnit(
  holes: readonly CreationHole[],
  unitId: string,
  choiceKey: UnitChoiceKey,
): ChoiceCreationHole {
  const hole = holes.find(
    (candidate): candidate is ChoiceCreationHole =>
      candidate.kind === "choice" &&
      candidate.source.tag === "unitChoice" &&
      candidate.source.unitId === unitId &&
      candidate.source.choiceKey === choiceKey,
  );
  if (hole === undefined) {
    throw new Error(
      `Expected Rogue Expertise selected identity choice hole for ${unitId}/${choiceKey}.`,
    );
  }

  return hole;
}

function selectedSkillsFromChoice(
  draft: CharacterDraft,
  unitId: UnitRecord["id"],
  choiceKey: UnitChoiceKey,
): readonly Skill[] {
  return draft.selections.choices.flatMap((selection) =>
    selection.kind === "unitChoice" &&
    selection.source.unitId === unitId &&
    selection.source.choiceKey === choiceKey
      ? selection.options.flatMap((option) =>
          skillFromOptionId(option.optionId),
        )
      : [],
  );
}

function skillFromOptionId(optionId: CreationChoiceOptionId): readonly Skill[] {
  const skill = SKILLS.find((candidate) => candidate === optionId);
  return skill === undefined ? [] : [skill];
}

function sameSkillList(
  left: readonly Skill[],
  right: readonly Skill[],
): boolean {
  return (
    left.length === right.length &&
    left.every((skill, index) => skill === right[index])
  );
}

function choiceSourceKey(unitId: string, choiceKey: UnitChoiceKey): string {
  return `${unitId}/${choiceKey}`;
}

function choiceFill(
  hole: ChoiceCreationHole,
  optionIds: readonly CreationChoiceOptionId[],
): CreationFill {
  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds,
  };
}

function acceptedBatch(
  result: CreationBatchFillResult,
): Extract<CreationBatchFillResult, { readonly tag: "accepted" }> {
  if (result.tag !== "accepted") {
    throw new Error(
      `Expected Rogue Expertise selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
    );
  }

  return result;
}

function testAbilityScoreAssignment(
  scores: RawAbilityScoreAssignment,
): AbilityScoreAssignment {
  const parsed = abilityScoreAssignment(scores);
  if (Result.isFailure(parsed)) {
    throw new Error(
      "Rogue Expertise selected identity Standard Array fixture must parse.",
    );
  }

  return parsed.success;
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(
      `Expected Result.succeed, received ${JSON.stringify(result.failure)}.`,
    );
  }

  return result.success;
}
