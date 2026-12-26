// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_font_of_magic doProjectSorcererFontAndMetamagic
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 sorcerer_metamagic doProjectSorcererFontAndMetamagic
// KERNEL-COVERAGE: parity-witness CREATION.CLASS_FEATURE_RESOURCE.PROJECTION CREATION.CLASS_FEATURE_SOURCE_FACT.PROJECTION
import { stateCheck } from "@firfi/quint-connect";
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  classFeatureProjectionScenarios,
  type ClassFeatureProjection,
  createClassFeatureProjectionDriver,
} from "./class-feature-projections.test-support.ts";

const classFeatureProjectionReplayStepCount =
  classFeatureProjectionScenarios.length - 1;

const classFeatureProjectionStateCheck = stateCheck(
  normalizeClassFeatureProjectionQuintState,
  compareClassFeatureProjectionState,
);

describe("Character Creation class-feature resource and source fact deterministic QNT replay", () => {
  it(
    "replays class-feature resource and source fact projections",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-creation-class-feature-projections.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createClassFeatureProjectionDriver(),
        maxSteps: classFeatureProjectionReplayStepCount,
        stateCheck: classFeatureProjectionStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function normalizeClassFeatureProjectionQuintState(
  raw: unknown,
): ClassFeatureProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    resourceUnitId: stringField(
      state["resourceUnitId"],
      "qState.resourceUnitId",
    ),
    resourceKind: stringField(state["resourceKind"], "qState.resourceKind"),
    resourceMaximum: numberFromQuintInt(
      state["resourceMaximum"],
      "qState.resourceMaximum",
    ),
    shortRestRefillsAll: booleanField(
      state["shortRestRefillsAll"],
      "qState.shortRestRefillsAll",
    ),
    longRestRefillsAll: booleanField(
      state["longRestRefillsAll"],
      "qState.longRestRefillsAll",
    ),
    sourceFactKind: stringField(
      state["sourceFactKind"],
      "qState.sourceFactKind",
    ),
    linkedResourceUnitId: stringField(
      state["linkedResourceUnitId"],
      "qState.linkedResourceUnitId",
    ),
    knownOptionCount: numberFromQuintInt(
      state["knownOptionCount"],
      "qState.knownOptionCount",
    ),
    spellUseLimit: stringField(state["spellUseLimit"], "qState.spellUseLimit"),
    martialArtsDieSourceUnitId: stringField(
      state["martialArtsDieSourceUnitId"],
      "qState.martialArtsDieSourceUnitId",
    ),
    martialArtsDieDice: numberFromQuintInt(
      state["martialArtsDieDice"],
      "qState.martialArtsDieDice",
    ),
    martialArtsDieSize: numberFromQuintInt(
      state["martialArtsDieSize"],
      "qState.martialArtsDieSize",
    ),
    monkLevelBonus: numberFromQuintInt(
      state["monkLevelBonus"],
      "qState.monkLevelBonus",
    ),
    metamagicOwnerClassLevel: numberFromQuintInt(
      state["metamagicOwnerClassLevel"],
      "qState.metamagicOwnerClassLevel",
    ),
    metamagicChoiceCount: numberFromQuintInt(
      state["metamagicChoiceCount"],
      "qState.metamagicChoiceCount",
    ),
    metamagicSelectionRepeatability: stringField(
      state["metamagicSelectionRepeatability"],
      "qState.metamagicSelectionRepeatability",
    ),
    metamagicSorceryPointPoolId: stringField(
      state["metamagicSorceryPointPoolId"],
      "qState.metamagicSorceryPointPoolId",
    ),
    firstMetamagicOptionId: stringField(
      state["firstMetamagicOptionId"],
      "qState.firstMetamagicOptionId",
    ),
    firstMetamagicSorceryPointCost: numberFromQuintInt(
      state["firstMetamagicSorceryPointCost"],
      "qState.firstMetamagicSorceryPointCost",
    ),
    firstMetamagicStackingMode: stringField(
      state["firstMetamagicStackingMode"],
      "qState.firstMetamagicStackingMode",
    ),
    firstMetamagicEffectKind: stringField(
      state["firstMetamagicEffectKind"],
      "qState.firstMetamagicEffectKind",
    ),
    secondMetamagicOptionId: stringField(
      state["secondMetamagicOptionId"],
      "qState.secondMetamagicOptionId",
    ),
    secondMetamagicSorceryPointCost: numberFromQuintInt(
      state["secondMetamagicSorceryPointCost"],
      "qState.secondMetamagicSorceryPointCost",
    ),
    secondMetamagicStackingMode: stringField(
      state["secondMetamagicStackingMode"],
      "qState.secondMetamagicStackingMode",
    ),
    secondMetamagicEffectKind: stringField(
      state["secondMetamagicEffectKind"],
      "qState.secondMetamagicEffectKind",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareClassFeatureProjectionState(
  runtime: ClassFeatureProjection,
  quint: ClassFeatureProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) throw new Error(error.message);
    throw error;
  }
  return true;
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint class-feature projection state.");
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

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected string field ${field}.`);
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected boolean field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterCreationClassFeatureProjectionsInit: "init",
  CharacterCreationClassFeatureProjectionsMonkFocusUncannyMetabolism:
    "monk-focus-uncanny-metabolism",
  CharacterCreationClassFeatureProjectionsSorcererFontMetamagic:
    "sorcerer-font-metamagic",
} as const;

function outcomeField(
  raw: unknown,
): (typeof qntOutcomeByVariant)[keyof typeof qntOutcomeByVariant] {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const outcome = Object.entries(qntOutcomeByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (outcome !== undefined) return outcome;
  throw new Error(`Unknown Quint outcome variant ${tag}.`);
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag === "string") return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}
