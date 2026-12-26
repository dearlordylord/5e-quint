// KERNEL-COVERAGE: parity-witness SHEET.ABILITY_CHECK.PROFICIENCY_BONUS
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import { defineDriver, stateCheck } from "@firfi/quint-connect";
import {
  abilityScoreAssignment,
  classUnitId,
  copperPieceAmount,
  type CharacterBuildProjection,
} from "@dnd/character-creation-runtime";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { Skill } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  CHARACTER_SHEET_OTHER_PROFICIENCY_BONUS_APPLIES,
  characterSheetAbilityCheckProficiencyBonus,
  type CharacterSheetAbilityCheckProficiencyBonus,
  type CharacterSheetAbilityCheckOtherProficiencyBonusState,
} from "./index.ts";

const abilityCheckProficiencyBonusScenarios = [
  "init",
  "jack-of-all-trades-level-two",
  "jack-of-all-trades-rounded-down",
  "skill-proficiency",
  "expertise",
  "other-proficiency-bonus-applies",
  "missing-bard-level-two",
] as const;
type AbilityCheckProficiencyBonusScenario =
  (typeof abilityCheckProficiencyBonusScenarios)[number];
const abilityCheckScenarioByVariant = {
  AbilityCheckInit: "init",
  AbilityCheckJackOfAllTradesLevelTwo: "jack-of-all-trades-level-two",
  AbilityCheckJackOfAllTradesRoundedDown: "jack-of-all-trades-rounded-down",
  AbilityCheckSkillProficiency: "skill-proficiency",
  AbilityCheckExpertise: "expertise",
  AbilityCheckOtherProficiencyBonusApplies: "other-proficiency-bonus-applies",
  AbilityCheckMissingBardLevelTwo: "missing-bard-level-two",
} as const satisfies Readonly<
  Record<string, AbilityCheckProficiencyBonusScenario>
>;
const abilityCheckProficiencyBonusReplayStepCount =
  abilityCheckProficiencyBonusScenarios.length - 1;

type AbilityCheckProficiencyBonusProjection = {
  readonly outcome: AbilityCheckProficiencyBonusScenario;
  readonly projectionTag: CharacterSheetAbilityCheckProficiencyBonus["tag"];
  readonly sourceUnitId: string;
  readonly skill: Skill | "none";
  readonly bonus: number;
  readonly replayIndex: number;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Ability Check Proficiency Bonus Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const driverSchema = {
  init: {},
  doProjectJackOfAllTradesLevelTwo: {},
  doProjectJackOfAllTradesRoundedDown: {},
  doProjectSkillProficiency: {},
  doProjectExpertise: {},
  doRejectOtherProficiencyBonus: {},
  doRejectMissingBardLevelTwo: {},
  step: {},
} as const;

function createAbilityCheckProficiencyBonusDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doProjectJackOfAllTradesLevelTwo: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "jack-of-all-trades-level-two",
          build: bardAbilityCheckBuild({ totalLevel: 2 }),
          replayIndex: 1,
        });
      },
      doProjectJackOfAllTradesRoundedDown: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "jack-of-all-trades-rounded-down",
          build: bardAbilityCheckBuild({ totalLevel: 5 }),
          replayIndex: 2,
        });
      },
      doProjectSkillProficiency: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "skill-proficiency",
          build: bardAbilityCheckBuild({
            totalLevel: 5,
            proficiencyChoices: [{ kind: "skill", skill: "performance" }],
          }),
          replayIndex: 3,
        });
      },
      doProjectExpertise: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "expertise",
          build: bardAbilityCheckBuild({
            totalLevel: 5,
            proficiencyChoices: [
              { kind: "skill_expertise", skill: "performance" },
            ],
          }),
          replayIndex: 4,
        });
      },
      doRejectOtherProficiencyBonus: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "other-proficiency-bonus-applies",
          build: bardAbilityCheckBuild({ totalLevel: 5 }),
          otherProficiencyBonus:
            CHARACTER_SHEET_OTHER_PROFICIENCY_BONUS_APPLIES,
          replayIndex: 5,
        });
      },
      doRejectMissingBardLevelTwo: () => {
        projection = projectAbilityCheckProficiencyBonus({
          outcome: "missing-bard-level-two",
          build: bardAbilityCheckBuild({ totalLevel: 1 }),
          replayIndex: 6,
        });
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

const abilityCheckProficiencyBonusStateCheck = stateCheck(
  normalizeAbilityCheckProficiencyBonusQuintState,
  compareAbilityCheckProficiencyBonusState,
);

describe("Character Sheet Ability Check Proficiency Bonus deterministic QNT replay", () => {
  it(
    "replays skill proficiency, Expertise, Jack of All Trades, and exclusion projections",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-sheet-ability-check-proficiency-bonus.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createAbilityCheckProficiencyBonusDriver(),
        maxSteps: abilityCheckProficiencyBonusReplayStepCount,
        stateCheck: abilityCheckProficiencyBonusStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function initialProjection(): AbilityCheckProficiencyBonusProjection {
  return {
    outcome: "init",
    projectionTag: "none",
    sourceUnitId: authoredUnitId("none"),
    skill: "none",
    bonus: 0,
    replayIndex: 0,
  };
}

function projectAbilityCheckProficiencyBonus(input: {
  readonly outcome: Exclude<AbilityCheckProficiencyBonusScenario, "init">;
  readonly build: CharacterBuildProjection;
  readonly otherProficiencyBonus?: CharacterSheetAbilityCheckOtherProficiencyBonusState;
  readonly replayIndex: number;
}): AbilityCheckProficiencyBonusProjection {
  const skill = "performance";
  const result = requireSuccess(
    characterSheetAbilityCheckProficiencyBonus({
      build: input.build,
      unitLibrary,
      skill,
      otherProficiencyBonus:
        input.otherProficiencyBonus ??
        CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
    }),
  );

  return {
    outcome: input.outcome,
    projectionTag: result.tag,
    sourceUnitId:
      result.tag === "jackOfAllTrades" ? result.sourceUnitId : "none",
    skill: result.tag === "none" ? skill : result.skill,
    bonus: result.bonus,
    replayIndex: input.replayIndex,
  };
}

function bardAbilityCheckBuild(input: {
  readonly totalLevel: 1 | 2 | 5;
  readonly proficiencyChoices?: CharacterBuildProjection["proficiencyChoices"];
}): CharacterBuildProjection {
  return {
    ...baseBuild({
      startingClass: "class_bard",
      advancements: Array.from(
        { length: input.totalLevel - 1 },
        () => "class_bard",
      ),
    }),
    proficiencyChoices: input.proficiencyChoices ?? [],
  };
}

function baseBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
}): CharacterBuildProjection {
  return {
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: (input.advancements ?? []).map((classId) => ({
        classUnitId: classUnitId(authoredUnitId(classId)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 13,
        dex: 14,
        con: 13,
        int: 8,
        wis: 16,
        cha: 10,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function normalizeAbilityCheckProficiencyBonusQuintState(
  raw: unknown,
): AbilityCheckProficiencyBonusProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: scenarioVariantField(state["outcome"]),
    projectionTag: projectionTagField(state["projectionTag"]),
    sourceUnitId: stringField(state["sourceUnitId"], "qState.sourceUnitId"),
    skill: skillField(state["skill"]),
    bonus: numberFromQuintInt(state["bonus"], "qState.bonus"),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareAbilityCheckProficiencyBonusState(
  runtime: AbilityCheckProficiencyBonusProjection,
  quint: AbilityCheckProficiencyBonusProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function scenarioVariantField(
  raw: unknown,
): AbilityCheckProficiencyBonusScenario {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const scenario = Object.entries(abilityCheckScenarioByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (scenario !== undefined) return scenario;
  throw new Error(
    `Unknown Ability Check Proficiency Bonus outcome variant ${tag}.`,
  );
}

function projectionTagField(
  raw: unknown,
): CharacterSheetAbilityCheckProficiencyBonus["tag"] {
  if (
    raw === "none" ||
    raw === "skillProficiency" ||
    raw === "expertise" ||
    raw === "jackOfAllTrades"
  ) {
    return raw;
  }
  throw new Error(
    `Unknown Ability Check proficiency projection tag ${String(raw)}.`,
  );
}

function skillField(raw: unknown): Skill | "none" {
  if (raw === "none" || raw === "performance") return raw;
  throw new Error(`Unknown Ability Check skill ${String(raw)}.`);
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Ability Check Proficiency Bonus state.");
  }
  return Object.fromEntries(Object.entries(raw));
}

function recordField(
  raw: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = raw[field];
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected Quint record field ${field}.`);
  }
  return Object.fromEntries(Object.entries(value));
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag !== "string") {
      throw new Error(`Expected string tag for Quint variant field ${field}.`);
    }
    return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected string field ${field}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}
