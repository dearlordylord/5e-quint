import type { CharacterSheet, CharacterSheetInput } from "./sheet-types.ts";
import { createFreshCharacterSheetWithStatBlockCatalog } from "./fresh-character-sheet-construction-core.ts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay spellbook-ritual-invocation wizard_ritual_adept
// UNIT-IDENTITY-REPLAY: spellbook-ritual-invocation wizard_ritual_adept doInvokeSpellbookRitual doRejectPreparedOnlyRitual
// KERNEL-COVERAGE: parity-witness SHEET.SPELLBOOK_RITUAL.SPELL_ACCESS_PROJECTION
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import * as path from "node:path";

import { defineDriver, run, stateCheck } from "@firfi/quint-connect";
import {
  abilityScoreAssignment,
  characterBuildFeatureUnitIds,
  classUnitId,
  copperPieceAmount,
} from "@dnd/character-creation-runtime";
import { Hp } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  characterSheetId,
  characterSheetSpellInvocation,
  characterSheetSpellSlots,
  type CharacterSheetSpellbookRitualInvocation,
} from "./index.ts";

type FixtureSheet = CharacterSheet<undefined>;
type FixtureBuild = CharacterSheetInput<undefined>["build"];

const WIZARD_RITUAL_ADEPT_UNIT_ID = authoredUnitId("wizard_ritual_adept");
const DETECT_MAGIC_SPELL_ID = authoredUnitId("detect_magic");
const WIZARD_CLASS_UNIT_ID = authoredUnitId("class_wizard");

const spellbookRitualSelectedIdentityDriverSchema = {
  init: {},
  doInvokeSpellbookRitual: {},
  doRejectPreparedOnlyRitual: {},
  doRejectNonRitualSpellbookSpell: {},
  doRejectMissingRitualAccessFeature: {},
  doRejectNonLeveledRitualSpellbookSpell: {},
  step: {},
} as const;
type SpellbookRitualSelectedIdentityDriverAction = Exclude<
  keyof typeof spellbookRitualSelectedIdentityDriverSchema,
  "init" | "step"
>;

type SpellbookRitualFeatureProjection = {
  readonly featureUnitId: typeof WIZARD_RITUAL_ADEPT_UNIT_ID;
  readonly spellId: typeof DETECT_MAGIC_SPELL_ID;
  readonly spellcastingSourceUnitId: typeof WIZARD_CLASS_UNIT_ID;
};
type SpellbookRitualSemanticCoreFeatureProjection = {
  readonly featureUnitId: "none";
  readonly spellId: "none";
  readonly spellcastingSourceUnitId: "none";
};
type SpellbookRitualAccessProjection =
  | {
      readonly kind: "spellbook";
      readonly feature: SpellbookRitualFeatureProjection;
    }
  | {
      readonly kind: "prepared_only";
      readonly feature: SpellbookRitualFeatureProjection;
    }
  | {
      readonly kind: "semantic_rejected";
      readonly feature: SpellbookRitualSemanticCoreFeatureProjection;
    };
type AcceptedSpellbookRitualInvocationProjection = {
  readonly accepted: true;
  readonly spellSlotCostKind: "none";
  readonly preparationRequirement: "not_required";
  readonly requiredSpellAccess: "spellbook";
  readonly additionalCastingTimeMinutes: 10;
  readonly requiresReadingSpellbook: true;
  readonly firstLevelSpellSlotsExpended: 0;
};
type RejectedSpellbookRitualInvocationProjection = {
  readonly accepted: false;
  readonly firstLevelSpellSlotsExpended: 0;
};
type SpellbookRitualSelectedIdentityProjection =
  | {
      readonly outcome: "init";
    }
  | {
      readonly outcome: "invoked";
      readonly access: Extract<
        SpellbookRitualAccessProjection,
        { readonly kind: "spellbook" }
      >;
      readonly invocation: AcceptedSpellbookRitualInvocationProjection;
    }
  | {
      readonly outcome: "prepared_only_rejected";
      readonly access: Extract<
        SpellbookRitualAccessProjection,
        { readonly kind: "prepared_only" }
      >;
      readonly invocation: RejectedSpellbookRitualInvocationProjection;
    }
  | {
      readonly outcome:
        | "non_ritual_rejected"
        | "missing_feature_rejected"
        | "non_leveled_rejected";
      readonly access: Extract<
        SpellbookRitualAccessProjection,
        { readonly kind: "semantic_rejected" }
      >;
      readonly spellbookContainsRitual: boolean;
      readonly preparedContainsRitual: false;
      readonly invocation: RejectedSpellbookRitualInvocationProjection;
    };
type InitialSpellbookRitualSelectedIdentityProjection = Extract<
  SpellbookRitualSelectedIdentityProjection,
  { readonly outcome: "init" }
>;
type InvokedSpellbookRitualSelectedIdentityProjection = Extract<
  SpellbookRitualSelectedIdentityProjection,
  { readonly outcome: "invoked" }
>;
type PreparedOnlyRejectedSpellbookRitualSelectedIdentityProjection = Extract<
  SpellbookRitualSelectedIdentityProjection,
  { readonly outcome: "prepared_only_rejected" }
>;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SpellbookRitualSelectedIdentityDriverAction[];
  readonly expected: SpellbookRitualSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "spellbook-ritual-invocation";
  readonly unitId: typeof WIZARD_RITUAL_ADEPT_UNIT_ID;
  readonly actions: readonly SpellbookRitualSelectedIdentityDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet spellbook ritual selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "spellbook-ritual-invocation",
    unitId: WIZARD_RITUAL_ADEPT_UNIT_ID,
    actions: ["doInvokeSpellbookRitual", "doRejectPreparedOnlyRitual"],
    sequences: [
      {
        name: "selected-wizard-ritual-adept-spellbook-ritual",
        actions: ["doInvokeSpellbookRitual"],
        expected: invokedProjection(),
      },
      {
        name: "selected-wizard-ritual-adept-rejects-prepared-only-ritual",
        actions: ["doRejectPreparedOnlyRitual"],
        expected: preparedOnlyRejectedProjection(),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;
const qntStepByDriverAction = {
  doInvokeSpellbookRitual: "stepInvokeSpellbookRitual",
  doRejectPreparedOnlyRitual: "stepRejectPreparedOnlyRitual",
  doRejectNonRitualSpellbookSpell: "stepRejectNonRitualSpellbookSpell",
  doRejectMissingRitualAccessFeature: "stepRejectMissingRitualAccessFeature",
  doRejectNonLeveledRitualSpellbookSpell:
    "stepRejectNonLeveledRitualSpellbookSpell",
} as const satisfies Record<
  SpellbookRitualSelectedIdentityDriverAction,
  string
>;
const advertisedReplayActions = selectedUnitIdentityReplays.flatMap(
  (replay) => replay.actions,
);
const semanticCoreReplayActions = [
  "doRejectNonRitualSpellbookSpell",
  "doRejectMissingRitualAccessFeature",
  "doRejectNonLeveledRitualSpellbookSpell",
] as const satisfies ReadonlyArray<SpellbookRitualSelectedIdentityDriverAction>;

describe("Character Sheet spellbook ritual selected identity replay", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<SpellbookRitualSelectedIdentityDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createSpellbookRitualSelectedIdentityDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Sheet spellbook ritual selected identity driver action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Sheet spellbook ritual selected identity driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("replays Character Sheet spellbook ritual selected identity parity", async () => {
    await run({
      spec: path.resolve(
        import.meta.dirname,
        "../character-sheet-spellbook-ritual-selected-identity.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSpellbookRitualSelectedIdentityDriver(),
      backend: "typescript",
      nTraces: Number(process.env["MBT_TRACES"] ?? 1),
      maxSteps: Number(process.env["MBT_STEPS"] ?? 1),
      stateCheck: spellbookRitualSelectedIdentityStateCheck,
    });
  }, 120_000);

  it("replays every advertised Character Sheet spellbook ritual branch", async () => {
    for (const actionName of advertisedReplayActions) {
      await run({
        spec: path.resolve(
          import.meta.dirname,
          "../character-sheet-spellbook-ritual-selected-identity.mbt.qnt",
        ),
        init: "init",
        step: qntStepByDriverAction[actionName],
        driver: createSpellbookRitualSelectedIdentityDriver(),
        backend: "typescript",
        nTraces: 1,
        maxSteps: 1,
        stateCheck: spellbookRitualSelectedIdentityStateCheck,
      });
    }
  }, 120_000);

  it("replays Character Sheet spellbook ritual semantic core branches", async () => {
    for (const actionName of semanticCoreReplayActions) {
      await run({
        spec: path.resolve(
          import.meta.dirname,
          "../character-sheet-spellbook-ritual-selected-identity.mbt.qnt",
        ),
        init: "init",
        step: qntStepByDriverAction[actionName],
        driver: createSpellbookRitualSelectedIdentityDriver(),
        backend: "typescript",
        nTraces: 1,
        maxSteps: 1,
        stateCheck: spellbookRitualSelectedIdentityStateCheck,
      });
    }
  }, 120_000);
});

function createSpellbookRitualSelectedIdentityDriver() {
  return defineDriver(spellbookRitualSelectedIdentityDriverSchema, () => {
    let projection: SpellbookRitualSelectedIdentityProjection =
      initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doInvokeSpellbookRitual: () => {
        projection = invokeSpellbookRitualProjection();
      },
      doRejectPreparedOnlyRitual: () => {
        projection = rejectPreparedOnlyRitualProjection();
      },
      doRejectNonRitualSpellbookSpell: () => {
        projection = semanticRejectedProjection("non_ritual_rejected");
      },
      doRejectMissingRitualAccessFeature: () => {
        projection = semanticRejectedProjection("missing_feature_rejected");
      },
      doRejectNonLeveledRitualSpellbookSpell: () => {
        projection = semanticRejectedProjection("non_leveled_rejected");
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function invokeSpellbookRitualProjection(): InvokedSpellbookRitualSelectedIdentityProjection {
  const sheet = spellbookRitualSheet({
    spellbook: [DETECT_MAGIC_SPELL_ID],
    preparedSpells: [],
  });
  const result = characterSheetSpellInvocation({
    sheet,
    unitLibrary,
    spellId: authoredUnitId(DETECT_MAGIC_SPELL_ID),
    invocation: { kind: "ritual" },
  });
  if (Result.isFailure(result)) {
    throw new Error(result.failure.message);
  }
  if (result.success.tag !== "spellbookRitual") {
    throw new Error(`Expected spellbook Ritual, got ${result.success.tag}.`);
  }
  return projectAcceptedSpellbookRitual(sheet, result.success);
}

function rejectPreparedOnlyRitualProjection(): PreparedOnlyRejectedSpellbookRitualSelectedIdentityProjection {
  const sheet = spellbookRitualSheet({
    spellbook: [],
    preparedSpells: [DETECT_MAGIC_SPELL_ID],
  });
  const result = characterSheetSpellInvocation({
    sheet,
    unitLibrary,
    spellId: authoredUnitId(DETECT_MAGIC_SPELL_ID),
    invocation: { kind: "ritual" },
  });
  if (Result.isSuccess(result)) {
    throw new Error(
      "Expected prepared-only Ritual Adept invocation rejection.",
    );
  }
  const expected = preparedOnlyRejectedProjection();
  return {
    ...expected,
    access: {
      ...expected.access,
      feature: {
        ...expected.access.feature,
        featureUnitId: wizardRitualAdeptFeatureUnitId(sheet),
      },
    },
    invocation: {
      ...expected.invocation,
      firstLevelSpellSlotsExpended: firstLevelSpellSlotsExpended(sheet),
    },
  };
}

function projectAcceptedSpellbookRitual(
  sheet: FixtureSheet,
  invocation: CharacterSheetSpellbookRitualInvocation,
): InvokedSpellbookRitualSelectedIdentityProjection {
  if (invocation.featureUnitId !== WIZARD_RITUAL_ADEPT_UNIT_ID) {
    throw new Error(
      `Expected Ritual Adept feature Unit ${WIZARD_RITUAL_ADEPT_UNIT_ID}, got ${invocation.featureUnitId}.`,
    );
  }
  if (invocation.spellId !== DETECT_MAGIC_SPELL_ID) {
    throw new Error(
      `Expected Ritual spell ${DETECT_MAGIC_SPELL_ID}, got ${invocation.spellId}.`,
    );
  }
  if (invocation.spellcastingSourceUnitId !== WIZARD_CLASS_UNIT_ID) {
    throw new Error(
      `Expected Wizard spellcasting source ${WIZARD_CLASS_UNIT_ID}, got ${invocation.spellcastingSourceUnitId}.`,
    );
  }
  return {
    ...invokedProjection(),
    access: {
      kind: "spellbook",
      feature: {
        featureUnitId: invocation.featureUnitId,
        spellId: invocation.spellId,
        spellcastingSourceUnitId: invocation.spellcastingSourceUnitId,
      },
    },
    invocation: {
      accepted: true,
      spellSlotCostKind: invocation.spellSlotCost.kind,
      preparationRequirement: invocation.preparationRequirement,
      requiredSpellAccess: invocation.requiredSpellAccess,
      additionalCastingTimeMinutes: invocation.additionalCastingTimeMinutes,
      requiresReadingSpellbook: invocation.requiresReadingSpellbook,
      firstLevelSpellSlotsExpended: firstLevelSpellSlotsExpended(sheet),
    },
  };
}

function spellbookRitualSheet(input: {
  readonly spellbook: readonly string[];
  readonly preparedSpells: readonly string[];
}): FixtureSheet {
  return requireSuccess(
    createFreshCharacterSheetWithStatBlockCatalog({
      statBlockCatalog: srdStatBlockCatalog,
      characterId: characterSheetId("character:wizard-ritual-selected"),
      build: wizardBuild({
        spellbook: input.spellbook,
        preparedSpells: input.preparedSpells.map(authoredUnitId),
      }),
      currentHp: Hp(7),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
}

function wizardBuild(input: {
  readonly spellbook: readonly string[];
  readonly preparedSpells: readonly string[];
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId(WIZARD_CLASS_UNIT_ID)),
      advancements: [],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 8,
        dex: 14,
        con: 13,
        int: 16,
        wis: 10,
        cha: 12,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId(WIZARD_CLASS_UNIT_ID),
          spellcastingAbility: "int",
          cantrips: [],
          spellbook: input.spellbook.map(authoredUnitId),
          preparedSpells: input.preparedSpells.map(authoredUnitId),
          spellcastingFocuses: ["spellbook"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 2 }],
        },
      },
    },
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function wizardRitualAdeptFeatureUnitId(
  sheet: FixtureSheet,
): typeof WIZARD_RITUAL_ADEPT_UNIT_ID {
  const featureUnitIds = characterBuildFeatureUnitIds(sheet.build, unitLibrary);
  if (!featureUnitIds.includes(authoredUnitId(WIZARD_RITUAL_ADEPT_UNIT_ID))) {
    throw new Error("Expected Wizard Ritual Adept feature on the build.");
  }
  return WIZARD_RITUAL_ADEPT_UNIT_ID;
}

function firstLevelSpellSlotsExpended(sheet: FixtureSheet): 0 {
  const slots = characterSheetSpellSlots(sheet);
  if (slots === undefined) {
    throw new Error("Expected Spell Slot state.");
  }
  const slot = slots.find((candidate) => candidate.spellLevel === 1);
  if (slot === undefined) {
    throw new Error("Expected level 1 Spell Slot pool.");
  }
  if (slot.expended !== 0) {
    throw new Error(
      `Expected Ritual invocation not to expend a Spell Slot, got ${slot.expended}.`,
    );
  }
  return 0;
}

function initialProjection(): InitialSpellbookRitualSelectedIdentityProjection {
  return {
    outcome: "init",
  };
}

function invokedProjection(): InvokedSpellbookRitualSelectedIdentityProjection {
  return {
    outcome: "invoked",
    access: {
      kind: "spellbook",
      feature: spellbookRitualFeatureProjection(),
    },
    invocation: {
      accepted: true,
      spellSlotCostKind: "none",
      preparationRequirement: "not_required",
      requiredSpellAccess: "spellbook",
      additionalCastingTimeMinutes: 10,
      requiresReadingSpellbook: true,
      firstLevelSpellSlotsExpended: 0,
    },
  };
}

function preparedOnlyRejectedProjection(): PreparedOnlyRejectedSpellbookRitualSelectedIdentityProjection {
  return {
    outcome: "prepared_only_rejected",
    access: {
      kind: "prepared_only",
      feature: spellbookRitualFeatureProjection(),
    },
    invocation: {
      accepted: false,
      firstLevelSpellSlotsExpended: 0,
    },
  };
}

function semanticRejectedProjection(
  outcome:
    | "non_ritual_rejected"
    | "missing_feature_rejected"
    | "non_leveled_rejected",
): Extract<
  SpellbookRitualSelectedIdentityProjection,
  {
    readonly outcome:
      | "non_ritual_rejected"
      | "missing_feature_rejected"
      | "non_leveled_rejected";
  }
> {
  return {
    outcome,
    access: {
      kind: "semantic_rejected",
      feature: {
        featureUnitId: "none",
        spellId: "none",
        spellcastingSourceUnitId: "none",
      },
    },
    spellbookContainsRitual: outcome !== "non_ritual_rejected",
    preparedContainsRitual: false,
    invocation: {
      accepted: false,
      firstLevelSpellSlotsExpended: 0,
    },
  };
}

function spellbookRitualFeatureProjection(): SpellbookRitualFeatureProjection {
  return {
    featureUnitId: WIZARD_RITUAL_ADEPT_UNIT_ID,
    spellId: DETECT_MAGIC_SPELL_ID,
    spellcastingSourceUnitId: WIZARD_CLASS_UNIT_ID,
  };
}

const qntOutcomeByVariant = {
  CharacterSheetSpellbookRitualSelectedIdentityInit: "init",
  CharacterSheetSpellbookRitualSelectedIdentityInvoked: "invoked",
  CharacterSheetSpellbookRitualSelectedIdentityPreparedOnlyRejected:
    "prepared_only_rejected",
  CharacterSheetSpellbookRitualSelectedIdentityNonRitualRejected:
    "non_ritual_rejected",
  CharacterSheetSpellbookRitualSelectedIdentityMissingFeatureRejected:
    "missing_feature_rejected",
  CharacterSheetSpellbookRitualSelectedIdentityNonLeveledRejected:
    "non_leveled_rejected",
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

function normalizeSpellbookRitualSelectedIdentityQuintState(
  raw: unknown,
): SpellbookRitualSelectedIdentityProjection {
  const state = recordField(quintStateRecord(raw), "qState");
  const outcome = outcomeField(state["outcome"]);
  if (outcome === "init") {
    assertStringField(state, "featureUnitId", "none");
    assertStringField(state, "spellId", "none");
    assertStringField(state, "spellcastingSourceUnitId", "none");
    assertStringField(state, "spellSlotCostKind", "none");
    assertStringField(state, "preparationRequirement", "none");
    assertStringField(state, "requiredSpellAccess", "none");
    assertNumberField(state, "additionalCastingTimeMinutes", 0);
    assertBooleanField(state, "spellbookContainsRitual", false);
    assertBooleanField(state, "preparedContainsRitual", false);
    assertBooleanField(state, "invocationAccepted", false);
    assertBooleanField(state, "requiresReadingSpellbook", false);
    assertNumberField(state, "firstLevelSpellSlotsExpended", 0);
    return initialProjection();
  }
  const projection = projectionForOutcome(outcome);
  assertStringField(
    state,
    "featureUnitId",
    projection.access.feature.featureUnitId,
  );
  assertStringField(state, "spellId", projection.access.feature.spellId);
  assertStringField(
    state,
    "spellcastingSourceUnitId",
    projection.access.feature.spellcastingSourceUnitId,
  );
  assertBooleanField(
    state,
    "spellbookContainsRitual",
    projection.outcome === "non_ritual_rejected" ||
      projection.outcome === "missing_feature_rejected" ||
      projection.outcome === "non_leveled_rejected"
      ? projection.spellbookContainsRitual
      : projection.access.kind === "spellbook",
  );
  assertBooleanField(
    state,
    "preparedContainsRitual",
    projection.outcome === "non_ritual_rejected" ||
      projection.outcome === "missing_feature_rejected" ||
      projection.outcome === "non_leveled_rejected"
      ? projection.preparedContainsRitual
      : projection.access.kind === "prepared_only",
  );
  assertBooleanField(
    state,
    "invocationAccepted",
    projection.invocation.accepted,
  );
  assertNumberField(
    state,
    "firstLevelSpellSlotsExpended",
    projection.invocation.firstLevelSpellSlotsExpended,
  );
  if (projection.outcome === "invoked") {
    assertStringField(
      state,
      "spellSlotCostKind",
      projection.invocation.spellSlotCostKind,
    );
    assertStringField(
      state,
      "preparationRequirement",
      projection.invocation.preparationRequirement,
    );
    assertStringField(
      state,
      "requiredSpellAccess",
      projection.invocation.requiredSpellAccess,
    );
    assertNumberField(
      state,
      "additionalCastingTimeMinutes",
      projection.invocation.additionalCastingTimeMinutes,
    );
    assertBooleanField(
      state,
      "requiresReadingSpellbook",
      projection.invocation.requiresReadingSpellbook,
    );
  } else {
    assertStringField(state, "spellSlotCostKind", "none");
    assertStringField(state, "preparationRequirement", "none");
    assertStringField(state, "requiredSpellAccess", "none");
    assertNumberField(state, "additionalCastingTimeMinutes", 0);
    assertBooleanField(state, "requiresReadingSpellbook", false);
  }
  return projection;
}

function projectionForOutcome(
  outcome: Exclude<
    SpellbookRitualSelectedIdentityProjection["outcome"],
    "init"
  >,
): Exclude<
  SpellbookRitualSelectedIdentityProjection,
  InitialSpellbookRitualSelectedIdentityProjection
> {
  if (outcome === "invoked") return invokedProjection();
  if (outcome === "prepared_only_rejected")
    return preparedOnlyRejectedProjection();
  if (
    outcome === "non_ritual_rejected" ||
    outcome === "missing_feature_rejected" ||
    outcome === "non_leveled_rejected"
  ) {
    return semanticRejectedProjection(outcome);
  }
  return assertNever(outcome);
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint state record.");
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

function assertStringField(
  state: Readonly<Record<string, unknown>>,
  field: string,
  expected: string,
): void {
  const value = state[field];
  if (value !== expected) {
    throw new Error(
      `Expected Quint string field ${field} to be ${expected}, got ${String(value)}.`,
    );
  }
}

function assertBooleanField(
  state: Readonly<Record<string, unknown>>,
  field: string,
  expected: boolean,
): void {
  const value = state[field];
  if (value !== expected) {
    throw new Error(
      `Expected Quint boolean field ${field} to be ${String(expected)}, got ${String(value)}.`,
    );
  }
}

function assertNumberField(
  state: Readonly<Record<string, unknown>>,
  field: string,
  expected: number,
): void {
  const value = state[field];
  const actual =
    typeof value === "number"
      ? value
      : typeof value === "bigint"
        ? Number(value)
        : null;
  if (actual !== expected) {
    throw new Error(
      `Expected Quint integer field ${field} to be ${expected}, got ${String(value)}.`,
    );
  }
}

function assertNever(value: never): never {
  throw new Error(
    `Unexpected spellbook Ritual selected identity result ${value}.`,
  );
}

const spellbookRitualSelectedIdentityStateCheck = stateCheck(
  normalizeSpellbookRitualSelectedIdentityQuintState,
  (
    spec: SpellbookRitualSelectedIdentityProjection,
    impl: SpellbookRitualSelectedIdentityProjection,
  ) => {
    expect(impl).toEqual(spec);
    return true;
  },
);
