// KERNEL-COVERAGE: parity-witness CREATION.DRAFT.FILL_BATCH_SLICE_REPLAY CREATION.CHOICE_DISCOVERY_CARDINALITY
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { describe, expect, it } from "vitest";
import { Result } from "effect";
import { z } from "zod";

import {
  characterDraftId,
  createCharacterDraft,
  CREATION_BATCH_ISSUE_CODES,
  CREATION_FILL_ISSUE_CODES,
  abilityScoreAssignment,
  creationChoiceOptionId,
  creationHoleId,
  discoverCreationHoles,
  draftRevision,
  fillCreationHoles,
  finalizeCharacterDraft,
  loadoutSourceHoleIdText,
  startingClassUnitId,
  type CharacterDraft,
  type CreationBatchIssueCode,
  type CreationBatchFillInput,
  type CreationBatchFillResult,
  type CreationFill,
  type CreationFillIssueCode,
  type CreationHole,
  type DraftRevision,
} from "./index.ts";
import { progressionFill } from "./supported-progression-fill.test-support.ts";
import { qntLoadoutSlot } from "./qnt-loadout-bridge.test-support.ts";

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog MBT fixture must build successfully.");
}

const unitLibrary = unitCatalogResult.catalog;
const fighter = authoredUnitId("class_fighter");
const wizard = authoredUnitId("class_wizard");

type DraftProjection = {
  readonly revision: number;
  readonly progression: ProgressionSelectionProjection;
  readonly background: boolean;
  readonly species: boolean;
  readonly abilityScores: boolean;
  readonly languages: boolean;
  readonly alignment: boolean;
  readonly classSkills: boolean;
  readonly fighterFightingStyle: boolean;
  readonly fighterWeaponMastery: boolean;
  readonly backgroundAbilityScoreIncrease: boolean;
  readonly backgroundTool: boolean;
  readonly classEquipment: ClassEquipmentSelectionProjection;
  readonly backgroundEquipment: BackgroundEquipmentSelectionProjection;
  readonly purchasedArmor: boolean;
  readonly purchasedShield: boolean;
  readonly purchasedWeapon: boolean;
  readonly loadoutArmor: boolean;
  readonly loadoutShield: boolean;
  readonly loadoutWeapon: boolean;
  readonly loadoutWeaponTwoHanded: boolean;
};
type ProgressionSelectionProjection =
  | "NoProgression"
  | "FighterLevel1"
  | "FighterLevel2"
  | "WizardLevel1";
type ClassEquipmentSelectionProjection =
  | "NoClassEquipment"
  | "ClassEquipmentCoinGrant"
  | "ClassEquipmentItemBundle"
  | "ClassEquipmentItemBundleWithCurrency"
  | "ClassEquipmentItemBundleWithWeapon"
  | "ClassEquipmentItemBundleWithWeaponAndCurrency";
type BackgroundEquipmentSelectionProjection =
  | "NoBackgroundEquipment"
  | "BackgroundEquipmentCoinGrant"
  | "BackgroundEquipmentItemBundle"
  | "BackgroundEquipmentItemBundleWithCurrency";

type RuntimeMbtState = {
  readonly draft: DraftProjection;
  readonly holes: readonly HoleVariant[];
  readonly finalization: "ready" | "incomplete" | "invalid";
  readonly outcome: "init" | "accepted" | "rejected";
  readonly batchIssueCodes: readonly CreationBatchIssueCode[];
  readonly fillIssues: readonly FillIssueProjection[];
};

type FillIssueProjection = {
  readonly fillIndex: number;
  readonly hole: HoleVariant;
  readonly code: CreationFillIssueCode;
};

type HoleVariant = keyof typeof holeIds;

const quintDraftSchema = z.object({
  revision: z.bigint(),
  progression: z.unknown().transform(normalizeProgressionSelection),
  background: z.boolean(),
  species: z.boolean(),
  abilityScores: z.boolean(),
  languages: z.boolean(),
  alignment: z.boolean(),
  classSkills: z.boolean(),
  fighterFightingStyle: z.boolean(),
  fighterWeaponMastery: z.boolean(),
  backgroundAbilityScoreIncrease: z.boolean(),
  backgroundTool: z.boolean(),
  classEquipment: z
    .unknown()
    .transform((value): ClassEquipmentSelectionProjection => {
      const tag = nullaryVariantToString(value, "class equipment selection");
      if (
        tag === "NoClassEquipment" ||
        tag === "ClassEquipmentCoinGrant" ||
        tag === "ClassEquipmentItemBundle" ||
        tag === "ClassEquipmentItemBundleWithCurrency" ||
        tag === "ClassEquipmentItemBundleWithWeapon" ||
        tag === "ClassEquipmentItemBundleWithWeaponAndCurrency"
      ) {
        return tag;
      }
      throw new Error(`Unknown class equipment selection ${tag}.`);
    }),
  backgroundEquipment: z
    .unknown()
    .transform((value): BackgroundEquipmentSelectionProjection => {
      const tag = nullaryVariantToString(
        value,
        "background equipment selection",
      );
      if (
        tag === "NoBackgroundEquipment" ||
        tag === "BackgroundEquipmentCoinGrant" ||
        tag === "BackgroundEquipmentItemBundle" ||
        tag === "BackgroundEquipmentItemBundleWithCurrency"
      ) {
        return tag;
      }
      throw new Error(`Unknown background equipment selection ${tag}.`);
    }),
  purchasedArmor: z.boolean(),
  purchasedShield: z.boolean(),
  purchasedWeapon: z.boolean(),
  loadoutArmor: z.boolean(),
  loadoutShield: z.boolean(),
  loadoutWeapon: z.boolean(),
  loadoutWeaponTwoHanded: z.boolean(),
});

const quintStateSchema = z.object({
  qState: z.object({
    draft: quintDraftSchema,
    openHoles: z.unknown(),
    finalization: z.unknown(),
    outcome: z.unknown(),
    batchIssueCodes: z.unknown(),
    fillIssues: z.unknown(),
  }),
});

function normalizeQuintState(raw: unknown): RuntimeMbtState {
  const parsed = quintStateSchema.parse(raw);
  const state = parsed.qState;
  return {
    draft: {
      ...state.draft,
      revision: Number(state.draft.revision),
    },
    holes: normalizeHoleSet(state.openHoles),
    finalization: normalizeFinalization(state.finalization),
    outcome: normalizeRuntimeOutcome(state.outcome),
    batchIssueCodes: normalizeBatchIssueCodeSet(state.batchIssueCodes),
    fillIssues: normalizeFillIssueSet(state.fillIssues),
  };
}

function normalizeRuntimeOutcome(raw: unknown): RuntimeMbtState["outcome"] {
  const tag = nullaryVariantToString(raw, "creation runtime outcome");
  if (tag === "CreationInit") return "init";
  if (tag === "CreationAccepted") return "accepted";
  if (tag === "CreationRejected") return "rejected";
  throw new Error(`Unknown creation runtime outcome ${tag}.`);
}

function normalizeHoleSet(raw: unknown): readonly HoleVariant[] {
  if (!(raw instanceof Set)) {
    throw new Error(`Expected Quint hole Set, received ${String(raw)}`);
  }

  return [...raw].map(holeVariantFromQuint).sort();
}

const creationBatchIssueCodeSchema = z.enum(CREATION_BATCH_ISSUE_CODES);
const creationFillIssueCodeSchema = z.enum(CREATION_FILL_ISSUE_CODES);

function normalizeBatchIssueCodeSet(
  raw: unknown,
): readonly CreationBatchIssueCode[] {
  if (!(raw instanceof Set)) {
    throw new Error(`Expected Quint batch issue Set, received ${String(raw)}`);
  }

  return [...raw]
    .map((code) => creationBatchIssueCodeSchema.parse(code))
    .sort();
}

const quintFillIssueProjectionSchema = z.object({
  fillIndex: z.bigint(),
  hole: z.unknown(),
  code: z.string(),
});

function normalizeFillIssueSet(raw: unknown): readonly FillIssueProjection[] {
  if (!(raw instanceof Set)) {
    throw new Error(`Expected Quint fill issue Set, received ${String(raw)}`);
  }

  return [...raw]
    .map((issue) => {
      const parsed = quintFillIssueProjectionSchema.parse(issue);
      return {
        fillIndex: Number(parsed.fillIndex),
        hole: holeVariantFromQuint(parsed.hole),
        code: creationFillIssueCodeSchema.parse(parsed.code),
      };
    })
    .sort(compareFillIssueProjections);
}

function compareFillIssueProjections(
  left: FillIssueProjection,
  right: FillIssueProjection,
): number {
  return (
    left.fillIndex - right.fillIndex ||
    left.hole.localeCompare(right.hole) ||
    left.code.localeCompare(right.code)
  );
}

function variantToString(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "object" && value !== null && "tag" in value) {
    return String(Object.fromEntries(Object.entries(value))["tag"]);
  }

  throw new Error(
    `Expected Quint variant or string, received ${String(value)}`,
  );
}

function nullaryVariantToString(value: unknown, context: string): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "object" && value !== null && "tag" in value) {
    if (Object.prototype.hasOwnProperty.call(value, "value")) {
      const payload = (value as Record<string, unknown>)["value"];
      if (!Array.isArray(payload) || payload.length !== 0) {
        throw new Error(`Expected nullary Quint ${context} variant.`);
      }
    }
    return String(Object.fromEntries(Object.entries(value))["tag"]);
  }

  throw new Error(
    `Expected nullary Quint ${context} variant, received ${String(value)}`,
  );
}

const quintLevelOneProgressionSchema = z
  .object({
    startingClass: z.unknown(),
  })
  .strict();

const quintFighterLevelTwoProgressionSchema = z
  .object({
    advancementHitPointRule: z.unknown(),
  })
  .strict();

function normalizeProgressionSelection(
  raw: unknown,
): ProgressionSelectionProjection {
  const tag = variantToString(raw);
  if (tag === "NoProgression") {
    return "NoProgression";
  }
  if (tag !== "SelectedProgression") {
    throw new Error(`Unknown Quint progression variant: ${tag}`);
  }

  const progressionShape = variantPayload(raw, tag);
  const progressionTag = variantToString(progressionShape);

  if (progressionTag === "LevelOneProgression") {
    const progression = quintLevelOneProgressionSchema.parse(
      variantPayload(progressionShape, progressionTag),
    );
    const startingClass = nullaryVariantToString(
      progression.startingClass,
      "progression class",
    );
    if (startingClass === "FighterClassUnit") {
      return "FighterLevel1";
    }
    if (startingClass === "WizardClassUnit") {
      return "WizardLevel1";
    }
    throw new Error(
      `Unsupported Quint level-one progression class: ${startingClass}`,
    );
  }

  if (progressionTag !== "FighterLevelTwoProgression") {
    throw new Error(`Unsupported Quint progression shape: ${progressionTag}`);
  }

  const progression = quintFighterLevelTwoProgressionSchema.parse(
    variantPayload(progressionShape, progressionTag),
  );
  if (
    nullaryVariantToString(
      progression.advancementHitPointRule,
      "advancement hit-point rule",
    ) === "FixedHigherLevelGain"
  ) {
    return "FighterLevel2";
  }

  throw new Error("Unsupported Quint Fighter level-two hit-point rule.");
}

function variantPayload(raw: unknown, tag: string): unknown {
  if (typeof raw === "object" && raw !== null && "value" in raw) {
    return (raw as { readonly value: unknown }).value;
  }

  throw new Error(`Expected Quint ${tag} variant payload.`);
}

function normalizeFinalization(raw: unknown): RuntimeMbtState["finalization"] {
  const tag = variantToString(raw);
  if (tag === "Ready") {
    return "ready";
  }
  if (tag === "Incomplete") {
    return "incomplete";
  }
  if (tag === "Invalid") {
    return "invalid";
  }
  throw new Error(`Unknown Quint finalization status: ${tag}`);
}

function compareState(spec: RuntimeMbtState, impl: RuntimeMbtState): boolean {
  expect(impl).toEqual(spec);
  // quint-connect expects a boolean comparator; Vitest throws before this return
  // when the projection differs, preserving the useful assertion diff.
  return true;
}

const holeIds = {
  HProgression: "cc:draft:draft.progression.initial",
  HBackground: "cc:draft:draft.background",
  HSpecies: "cc:draft:draft.species",
  HAbilityScores: "cc:draft:draft.abilityScoreGeneration",
  HLanguages: "cc:draft:draft.languages",
  HAlignment: "cc:draft:draft.alignment",
  HClassSkills:
    "cc:unit-source:u:13:class_fighter:c:class_skill_proficiency_choice",
  HFighterFightingStyle:
    "cc:unit-source:u:22:fighter_fighting_style:c:class_feature_feat_choice",
  HFighterWeaponMastery:
    "cc:unit-source:u:22:fighter_weapon_mastery:c:weapon_mastery_options",
  HBackgroundAbilityScoreIncrease:
    "cc:unit-source:u:18:background_soldier:c:background_ability_score_increase",
  HBackgroundTool:
    "cc:unit-source:u:18:background_soldier:c:background_tool_choice",
  HClassEquipment: "cc:unit-source:u:13:class_fighter:c:class_equipment_choice",
  HBackgroundEquipment:
    "cc:unit-source:u:18:background_soldier:c:background_equipment_choice",
  HEquipmentPurchase: "cc:unit-source:u:13:class_fighter:c:equipment_purchase",
  HLoadoutArmor: "cc:loadout-source:s:armor",
  HLoadoutShield: "cc:loadout-source:s:shield",
  HLoadoutWeapon: "cc:loadout-source:s:weapon",
} as const;

assertUniqueHoleIds(holeIds);

function assertUniqueHoleIds(ids: Readonly<Record<HoleVariant, string>>): void {
  const values = Object.values(ids);
  if (new Set(values).size !== values.length) {
    throw new Error("Character creation MBT hole id table must be one-to-one.");
  }
}

function holeVariantFromQuint(raw: unknown): HoleVariant {
  const tag = variantToString(raw);
  if (tag in holeIds) {
    return tag as HoleVariant;
  }

  throw new Error(`Unknown Quint creation hole variant: ${tag}`);
}

function choiceFill(
  holes: readonly CreationHole[],
  hole: keyof typeof holeIds,
  optionIds: readonly string[],
): CreationFill {
  return {
    kind: "choice",
    holeId: discoveredHoleId(holes, hole),
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

function standardArrayFill(
  holes: readonly CreationHole[],
  hole: keyof typeof holeIds,
): CreationFill {
  const scores = abilityScoreAssignment({
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  });
  if (Result.isFailure(scores)) {
    throw new Error("Standard Array MBT fixture must parse.");
  }

  return {
    kind: "abilityScores",
    holeId: discoveredHoleId(holes, hole),
    method: "standardArray",
    value: scores.success,
  };
}

function initialManifestFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([fighter]),
    choiceFill(holes, "HBackground", ["background_soldier"]),
    choiceFill(holes, "HSpecies", ["species_orc"]),
    standardArrayFill(holes, "HAbilityScores"),
    choiceFill(holes, "HLanguages", ["Dwarvish", "Goblin"]),
    choiceFill(holes, "HAlignment", ["lawful_good"]),
  ];
}

function initialChoicesOnlyFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([fighter]),
    choiceFill(holes, "HBackground", ["background_soldier"]),
    choiceFill(holes, "HSpecies", ["species_orc"]),
    choiceFill(holes, "HLanguages", ["Dwarvish", "Goblin"]),
    choiceFill(holes, "HAlignment", ["lawful_good"]),
  ];
}

function abilityScoresOnlyFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [standardArrayFill(holes, "HAbilityScores")];
}

function duplicateLanguageHoleFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HLanguages", ["Dwarvish", "Goblin"]),
    choiceFill(holes, "HLanguages", ["Dwarvish", "Goblin"]),
  ];
}

function fighterLevelTwoProgressionFills(): readonly CreationFill[] {
  return [progressionFill([fighter, fighter])];
}

function unsupportedMixedClassPathFills(): readonly CreationFill[] {
  // One Wizard level more than creation supports.
  return [
    progressionFill([fighter, ...Array.from({ length: 11 }, () => wizard)]),
  ];
}

function closedInitialProgressionHoleFills(): readonly CreationFill[] {
  return [progressionFill([fighter])];
}

function manifestChoiceFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HClassSkills", ["perception", "survival"]),
    choiceFill(holes, "HFighterFightingStyle", ["defense"]),
    choiceFill(holes, "HFighterWeaponMastery", [
      "weapon_longsword",
      "weapon_spear",
      "weapon_flail",
    ]),
    choiceFill(holes, "HBackgroundAbilityScoreIncrease", [
      "two_and_one:str:con",
    ]),
    choiceFill(holes, "HBackgroundTool", ["tool_dice_set"]),
    choiceFill(holes, "HClassEquipment", ["option_c"]),
    choiceFill(holes, "HBackgroundEquipment", ["option_b"]),
  ];
}

function mixedPositiveCurrencyManifestChoiceFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HClassSkills", ["perception", "survival"]),
    choiceFill(holes, "HFighterFightingStyle", ["defense"]),
    choiceFill(holes, "HFighterWeaponMastery", [
      "weapon_longsword",
      "weapon_spear",
      "weapon_flail",
    ]),
    choiceFill(holes, "HBackgroundAbilityScoreIncrease", [
      "two_and_one:str:con",
    ]),
    choiceFill(holes, "HBackgroundTool", ["tool_dice_set"]),
    choiceFill(holes, "HClassEquipment", ["option_a"]),
    choiceFill(holes, "HBackgroundEquipment", ["option_b"]),
  ];
}

function reverseMixedPositiveCurrencyManifestChoiceFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HClassSkills", ["perception", "survival"]),
    choiceFill(holes, "HFighterFightingStyle", ["defense"]),
    choiceFill(holes, "HFighterWeaponMastery", [
      "weapon_longsword",
      "weapon_spear",
      "weapon_flail",
    ]),
    choiceFill(holes, "HBackgroundAbilityScoreIncrease", [
      "two_and_one:str:con",
    ]),
    choiceFill(holes, "HBackgroundTool", ["tool_dice_set"]),
    choiceFill(holes, "HClassEquipment", ["option_c"]),
    choiceFill(holes, "HBackgroundEquipment", ["option_a"]),
  ];
}

function manifestPurchaseFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HEquipmentPurchase", [
      "armor_chain_mail",
      "weapon_longsword",
      "equipment_shield",
    ]),
  ];
}

function mixedPositiveCurrencyManifestPurchaseFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [choiceFill(holes, "HEquipmentPurchase", ["weapon_quarterstaff"])];
}

function manifestLoadoutFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HLoadoutArmor", ["armor_chain_mail"]),
    choiceFill(holes, "HLoadoutShield", ["equipment_shield"]),
    choiceFill(holes, "HLoadoutWeapon", ["weapon_longsword:one_handed"]),
  ];
}

function mixedPositiveCurrencyManifestLoadoutFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HLoadoutArmor", ["armor_chain_mail"]),
    choiceFill(holes, "HLoadoutWeapon", ["weapon_quarterstaff:one_handed"]),
  ];
}

function twoHandedWeaponBesideShieldFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(holes, "HLoadoutArmor", ["armor_chain_mail"]),
    choiceFill(holes, "HLoadoutShield", ["equipment_shield"]),
    choiceFill(holes, "HLoadoutWeapon", ["weapon_longsword:two_handed"]),
  ];
}

const driverSchema = {
  init: {},
  doFillInitialManifest: {},
  doFillFighterLevelTwoProgression: {},
  doFillInitialChoicesOnly: {},
  doFillAbilityScoresOnly: {},
  doFillManifestChoices: {},
  doFillMixedPositiveCurrencyManifestChoices: {},
  doFillReverseMixedPositiveCurrencyManifestChoices: {},
  doFillManifestPurchase: {},
  doFillMixedPositiveCurrencyManifestPurchase: {},
  doFillManifestLoadout: {},
  doFillMixedPositiveCurrencyManifestLoadout: {},
  doRejectTwoHandedWeaponBesideShield: {},
  doRejectStaleInitialManifest: {},
  doRejectDuplicateLanguage: {},
  doRejectDuplicateFill: {},
  doRejectTooFewLanguages: {},
  doRejectWrongKindPrimaryClass: {},
  doRejectUnsupportedMixedClassPath: {},
  doRejectClosedInitialProgressionHole: {},
  doRejectUnknownLoadoutArmor: {},
} as const;

function createCharacterCreationDriver() {
  return defineDriver(driverSchema, () => {
    let draft = newDraft();
    let holes: readonly CreationHole[] = [];
    let finalization = finalizeCharacterDraft({ draft, unitLibrary });
    let outcome: RuntimeMbtState["outcome"] = "init";
    let batchIssueCodes: readonly CreationBatchIssueCode[] = [];
    let fillIssues: readonly FillIssueProjection[] = [];

    function reset(): void {
      draft = newDraft();
      holes = discoverCreationHoles({ draft, unitLibrary });
      finalization = finalizeCharacterDraft({ draft, unitLibrary });
      outcome = "init";
      batchIssueCodes = [];
      fillIssues = [];
    }

    function submit(
      expectedRevision: DraftRevision,
      fills: readonly CreationFill[],
    ): void {
      const result = fillCreationHoles({
        draft,
        fills,
        expectedRevision,
        unitLibrary,
      });
      draft = result.draft;
      holes = result.holes;
      finalization = result.finalization;
      outcome = result.tag;
      batchIssueCodes = batchIssueCodesForResult(result);
      fillIssues = fillIssuesForResult(result);
    }

    return {
      init: reset,
      doFillInitialManifest: () =>
        submit(draft.revision, initialManifestFills(holes)),
      doFillFighterLevelTwoProgression: () =>
        submit(draft.revision, fighterLevelTwoProgressionFills()),
      doFillInitialChoicesOnly: () =>
        submit(draft.revision, initialChoicesOnlyFills(holes)),
      doFillAbilityScoresOnly: () =>
        submit(draft.revision, abilityScoresOnlyFills(holes)),
      doFillManifestChoices: () =>
        submit(draft.revision, manifestChoiceFills(holes)),
      doFillMixedPositiveCurrencyManifestChoices: () =>
        submit(draft.revision, mixedPositiveCurrencyManifestChoiceFills(holes)),
      doFillReverseMixedPositiveCurrencyManifestChoices: () =>
        submit(
          draft.revision,
          reverseMixedPositiveCurrencyManifestChoiceFills(holes),
        ),
      doFillManifestPurchase: () =>
        submit(draft.revision, manifestPurchaseFills(holes)),
      doFillMixedPositiveCurrencyManifestPurchase: () =>
        submit(
          draft.revision,
          mixedPositiveCurrencyManifestPurchaseFills(holes),
        ),
      doFillManifestLoadout: () =>
        submit(draft.revision, manifestLoadoutFills(holes)),
      doFillMixedPositiveCurrencyManifestLoadout: () =>
        submit(
          draft.revision,
          mixedPositiveCurrencyManifestLoadoutFills(holes),
        ),
      doRejectTwoHandedWeaponBesideShield: () =>
        submit(draft.revision, twoHandedWeaponBesideShieldFills(holes)),
      doRejectStaleInitialManifest: () =>
        submit(draftRevision(999), initialManifestFills(holes)),
      doRejectDuplicateLanguage: () =>
        submit(draft.revision, [
          choiceFill(holes, "HLanguages", ["Dwarvish", "Dwarvish"]),
        ]),
      doRejectDuplicateFill: () =>
        submit(draft.revision, duplicateLanguageHoleFills(holes)),
      doRejectTooFewLanguages: () =>
        submit(draft.revision, [choiceFill(holes, "HLanguages", ["Dwarvish"])]),
      doRejectWrongKindPrimaryClass: () =>
        submit(draft.revision, [standardArrayFill(holes, "HProgression")]),
      doRejectUnsupportedMixedClassPath: () =>
        submit(draft.revision, unsupportedMixedClassPathFills()),
      doRejectClosedInitialProgressionHole: () =>
        submit(draft.revision, closedInitialProgressionHoleFills()),
      doRejectUnknownLoadoutArmor: () =>
        submit(draft.revision, [
          choiceFillForKnownProtocolHole("HLoadoutArmor", ["armor_chain_mail"]),
        ]),
      getState: () => ({
        draft: projectDraft(draft),
        holes: openHoleVariants(holes),
        finalization: finalization.tag,
        outcome,
        batchIssueCodes,
        fillIssues,
      }),
    };
  });
}

function newDraft(): CharacterDraft {
  return createCharacterDraft({
    draftId: characterDraftId("cc:mbt-draft"),
  });
}

function discoveredHoleId(
  holes: readonly CreationHole[],
  hole: keyof typeof holeIds,
): CreationHole["holeId"] {
  const holeId = holeIds[hole];
  const discovered = holes.find((candidate) => candidate.holeId === holeId);
  if (discovered == null) {
    throw new Error(`Expected open creation hole ${hole} (${holeId}).`);
  }

  return discovered.holeId;
}

function choiceFillForKnownProtocolHole(
  hole: keyof typeof holeIds,
  optionIds: readonly string[],
): CreationFill {
  if (hole !== "HLoadoutArmor") {
    throw new Error(`No known-future hole constructor for ${hole}.`);
  }

  return {
    kind: "choice",
    // This rejection case intentionally targets a valid protocol hole before
    // it is open, so it cannot derive the id from current hole discovery.
    holeId: creationHoleId(
      loadoutSourceHoleIdText({ tag: "loadout", slot: "armor" }),
    ),
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

function batchIssueCodesForResult(
  result: CreationBatchFillResult,
): readonly CreationBatchIssueCode[] {
  return result.tag === "accepted"
    ? []
    : result.issues
        .filter((issue) => issue.tag === "illegalBatch")
        .map((issue) => issue.code)
        .sort();
}

function fillIssuesForResult(
  result: CreationBatchFillResult,
): readonly FillIssueProjection[] {
  return result.tag === "accepted"
    ? []
    : result.issues
        .filter((issue) => issue.tag === "illegalFill")
        .map((issue) => ({
          fillIndex: issue.fillIndex,
          hole: holeVariantForId(String(issue.holeId)),
          code: issue.code,
        }))
        .sort(compareFillIssueProjections);
}

function projectDraft(draft: CharacterDraft): DraftProjection {
  const selections = draft.selections;
  return {
    revision: draft.revision,
    progression: projectProgression(selections.progression),
    background: selections.background != null,
    species: selections.species != null,
    abilityScores: selections.abilityScoreGeneration != null,
    languages: selections.languages != null,
    alignment: selections.alignment != null,
    classSkills: hasChoice(
      selections.choices,
      "class_skill_proficiency_choice",
    ),
    fighterFightingStyle: hasChoice(
      selections.choices,
      "class_feature_feat_choice",
    ),
    fighterWeaponMastery: hasChoice(
      selections.choices,
      "weapon_mastery_options",
    ),
    backgroundAbilityScoreIncrease:
      selections.backgroundAbilityScoreIncrease != null,
    backgroundTool: hasChoice(selections.choices, "background_tool_choice"),
    classEquipment: projectClassEquipmentSelection(draft),
    backgroundEquipment: projectBackgroundEquipmentSelection(draft),
    purchasedArmor:
      selections.equipment?.selectedUnitIds.some(
        (unitId) => unitId === "armor_chain_mail",
      ) ?? false,
    purchasedShield:
      selections.equipment?.selectedUnitIds.some(
        (unitId) => unitId === "equipment_shield",
      ) ?? false,
    purchasedWeapon:
      selections.equipment?.selectedUnitIds.some((unitId) =>
        String(unitId).startsWith("weapon_"),
      ) ?? false,
    loadoutArmor: hasChoice(selections.choices, "loadout_armor"),
    loadoutShield: hasChoice(selections.choices, "loadout_shield"),
    loadoutWeapon: hasChoice(selections.choices, "loadout_weapon"),
    loadoutWeaponTwoHanded: selections.choices.some(
      (choice) =>
        choice.kind === "loadout" &&
        choice.source.slot === "weapon" &&
        String(choice.options[0].optionId).endsWith(":two_handed"),
    ),
  };
}

function projectClassEquipmentSelection(
  draft: CharacterDraft,
): ClassEquipmentSelectionProjection {
  if (!hasChoice(draft.selections.choices, "class_equipment_choice")) {
    return "NoClassEquipment";
  }
  const progression = projectProgression(draft.selections.progression);
  if (
    (progression === "WizardLevel1" &&
      hasUnitChoiceOption(
        draft.selections.choices,
        "class_equipment_choice",
        "option_b",
      )) ||
    (progression !== "WizardLevel1" &&
      hasUnitChoiceOption(
        draft.selections.choices,
        "class_equipment_choice",
        "option_c",
      ))
  ) {
    return "ClassEquipmentCoinGrant";
  }
  return progression === "WizardLevel1" &&
    hasUnitChoiceOption(
      draft.selections.choices,
      "class_equipment_choice",
      "option_a",
    )
    ? "ClassEquipmentItemBundleWithWeaponAndCurrency"
    : "ClassEquipmentItemBundleWithCurrency";
}

function projectBackgroundEquipmentSelection(
  draft: CharacterDraft,
): BackgroundEquipmentSelectionProjection {
  if (!hasChoice(draft.selections.choices, "background_equipment_choice")) {
    return "NoBackgroundEquipment";
  }
  return hasUnitChoiceOption(
    draft.selections.choices,
    "background_equipment_choice",
    "option_b",
  )
    ? "BackgroundEquipmentCoinGrant"
    : "BackgroundEquipmentItemBundleWithCurrency";
}

function projectProgression(
  progression: CharacterDraft["selections"]["progression"],
): ProgressionSelectionProjection {
  if (progression == null) {
    return "NoProgression";
  }

  const startingClass = startingClassUnitId(progression);
  if (
    startingClass === "class_wizard" &&
    progression.advancements.length === 0
  ) {
    return "WizardLevel1";
  }

  if (startingClass !== "class_fighter") {
    throw new Error(`Unsupported runtime progression class: ${startingClass}`);
  }

  if (progression.advancements.length === 0) {
    return "FighterLevel1";
  }

  if (progression.advancements.length === 1) {
    const [advancement] = progression.advancements;
    if (
      advancement != null &&
      advancement.classUnitId === "class_fighter" &&
      advancement.hitPointRule.tag === "fixedHigherLevelGain"
    ) {
      return "FighterLevel2";
    }
  }

  throw new Error("Unsupported runtime progression advancement shape.");
}

function hasChoice(
  choices: CharacterDraft["selections"]["choices"],
  choiceKey: string,
): boolean {
  const loadoutSlot = qntLoadoutSlot(choiceKey);
  return choices.some(
    (choice) =>
      (choice.kind === "unitChoice" &&
        String(choice.source.choiceKey) === choiceKey) ||
      (choice.kind === "loadout" && choice.source.slot === loadoutSlot),
  );
}

function hasUnitChoiceOption(
  choices: CharacterDraft["selections"]["choices"],
  choiceKey: string,
  optionId: string,
): boolean {
  return choices.some(
    (choice) =>
      choice.kind === "unitChoice" &&
      String(choice.source.choiceKey) === choiceKey &&
      choice.options.some((option) => String(option.optionId) === optionId),
  );
}

type AcceptedFillBatchStep = {
  readonly name: keyof Pick<
    typeof driverSchema,
    | "doFillInitialManifest"
    | "doFillFighterLevelTwoProgression"
    | "doFillInitialChoicesOnly"
    | "doFillAbilityScoresOnly"
    | "doFillManifestChoices"
    | "doFillMixedPositiveCurrencyManifestChoices"
    | "doFillReverseMixedPositiveCurrencyManifestChoices"
    | "doFillManifestPurchase"
    | "doFillMixedPositiveCurrencyManifestPurchase"
    | "doFillManifestLoadout"
    | "doFillMixedPositiveCurrencyManifestLoadout"
  >;
  readonly fills: (holes: readonly CreationHole[]) => readonly CreationFill[];
};

type RejectedFillBatchStep = {
  readonly name: keyof Pick<
    typeof driverSchema,
    | "doRejectTwoHandedWeaponBesideShield"
    | "doRejectStaleInitialManifest"
    | "doRejectDuplicateLanguage"
    | "doRejectDuplicateFill"
    | "doRejectTooFewLanguages"
    | "doRejectWrongKindPrimaryClass"
    | "doRejectUnsupportedMixedClassPath"
    | "doRejectClosedInitialProgressionHole"
    | "doRejectUnknownLoadoutArmor"
  >;
  readonly expectedRevision?: (
    draft: CharacterDraft,
  ) => CreationBatchFillInput["expectedRevision"];
  readonly fills: (holes: readonly CreationHole[]) => readonly CreationFill[];
  readonly expectedBatchIssueCodes: readonly CreationBatchIssueCode[];
  readonly expectedFillIssues: readonly FillIssueProjection[];
  readonly prepare?: () => {
    readonly draft: CharacterDraft;
    readonly holes: readonly CreationHole[];
  };
};

function holeVariantForId(holeId: string): HoleVariant {
  const entry = Object.entries(holeIds).find(([, id]) => id === holeId);
  if (entry == null) {
    throw new Error(`Unmapped creation hole id in MBT: ${holeId}`);
  }

  return entry[0] as HoleVariant;
}

function openHoleVariants(
  holes: readonly CreationHole[],
): readonly HoleVariant[] {
  const holeIdTexts = holes.map((hole) => String(hole.holeId));
  if (new Set(holeIdTexts).size !== holeIdTexts.length) {
    throw new Error("The runtime offered the same creation hole twice.");
  }
  return holeIdTexts.map(holeVariantForId).sort();
}

const standaloneAcceptedFillBatchSteps = [
  { name: "doFillInitialChoicesOnly", fills: initialChoicesOnlyFills },
  { name: "doFillAbilityScoresOnly", fills: abilityScoresOnlyFills },
] as const satisfies ReadonlyArray<AcceptedFillBatchStep>;

const manifestToFinalizationAcceptedFillBatchSteps = [
  { name: "doFillInitialManifest", fills: initialManifestFills },
  { name: "doFillManifestChoices", fills: manifestChoiceFills },
  { name: "doFillManifestPurchase", fills: manifestPurchaseFills },
  { name: "doFillManifestLoadout", fills: manifestLoadoutFills },
] as const satisfies ReadonlyArray<AcceptedFillBatchStep>;

const mixedPositiveCurrencyManifestToFinalizationAcceptedFillBatchSteps = [
  { name: "doFillInitialManifest", fills: initialManifestFills },
  {
    name: "doFillMixedPositiveCurrencyManifestChoices",
    fills: mixedPositiveCurrencyManifestChoiceFills,
  },
  {
    name: "doFillMixedPositiveCurrencyManifestPurchase",
    fills: mixedPositiveCurrencyManifestPurchaseFills,
  },
  {
    name: "doFillMixedPositiveCurrencyManifestLoadout",
    fills: mixedPositiveCurrencyManifestLoadoutFills,
  },
] as const satisfies ReadonlyArray<AcceptedFillBatchStep>;

const reverseMixedPositiveCurrencyManifestToFinalizationAcceptedFillBatchSteps =
  [
    { name: "doFillInitialManifest", fills: initialManifestFills },
    {
      name: "doFillReverseMixedPositiveCurrencyManifestChoices",
      fills: reverseMixedPositiveCurrencyManifestChoiceFills,
    },
    { name: "doFillManifestPurchase", fills: manifestPurchaseFills },
    { name: "doFillManifestLoadout", fills: manifestLoadoutFills },
  ] as const satisfies ReadonlyArray<AcceptedFillBatchStep>;

const mixedPositiveCurrencyManifestOverBudgetFillBatchSteps = [
  { name: "doFillInitialManifest", fills: initialManifestFills },
  {
    name: "doFillMixedPositiveCurrencyManifestChoices",
    fills: mixedPositiveCurrencyManifestChoiceFills,
  },
  { name: "doFillManifestPurchase", fills: manifestPurchaseFills },
  { name: "doFillManifestLoadout", fills: manifestLoadoutFills },
] as const satisfies ReadonlyArray<AcceptedFillBatchStep>;

function initialDraftState(): {
  readonly draft: CharacterDraft;
  readonly holes: readonly CreationHole[];
} {
  const draft = newDraft();
  return { draft, holes: discoverCreationHoles({ draft, unitLibrary }) };
}

function initialChoicesAcceptedState(): {
  readonly draft: CharacterDraft;
  readonly holes: readonly CreationHole[];
} {
  const state = initialDraftState();
  const result = fillCreationHoles({
    draft: state.draft,
    fills: initialChoicesOnlyFills(state.holes),
    expectedRevision: state.draft.revision,
    unitLibrary,
  });
  if (result.tag !== "accepted") {
    throw new Error("Initial choices fixture must be accepted.");
  }
  return { draft: result.draft, holes: result.holes };
}

function manifestPurchasedState(): {
  readonly draft: CharacterDraft;
  readonly holes: readonly CreationHole[];
} {
  return manifestToFinalizationAcceptedFillBatchSteps
    .slice(0, -1)
    .reduce((state, step) => {
      const result = fillCreationHoles({
        draft: state.draft,
        fills: step.fills(state.holes),
        expectedRevision: state.draft.revision,
        unitLibrary,
      });
      if (result.tag !== "accepted") {
        throw new Error(`${step.name} fixture must be accepted.`);
      }
      return { draft: result.draft, holes: result.holes };
    }, initialDraftState());
}

const rejectedFillBatchSteps: ReadonlyArray<RejectedFillBatchStep> = [
  {
    name: "doRejectTwoHandedWeaponBesideShield",
    fills: twoHandedWeaponBesideShieldFills,
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 2, hole: "HLoadoutWeapon", code: "invalidChoice" },
    ],
    prepare: manifestPurchasedState,
  },
  {
    name: "doRejectStaleInitialManifest",
    expectedRevision: () => draftRevision(999),
    fills: initialManifestFills,
    expectedBatchIssueCodes: ["staleRevision"],
    expectedFillIssues: [],
  },
  {
    name: "doRejectDuplicateLanguage",
    fills: (holes) => [
      choiceFill(holes, "HLanguages", ["Dwarvish", "Dwarvish"]),
    ],
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HLanguages", code: "invalidChoice" },
    ],
  },
  {
    name: "doRejectDuplicateFill",
    fills: duplicateLanguageHoleFills,
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 1, hole: "HLanguages", code: "duplicateFill" },
    ],
  },
  {
    name: "doRejectTooFewLanguages",
    fills: (holes) => [choiceFill(holes, "HLanguages", ["Dwarvish"])],
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HLanguages", code: "tooFewChoices" },
    ],
  },
  {
    name: "doRejectWrongKindPrimaryClass",
    fills: (holes) => [standardArrayFill(holes, "HProgression")],
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HProgression", code: "wrongFillKind" },
    ],
  },
  {
    name: "doRejectUnsupportedMixedClassPath",
    fills: unsupportedMixedClassPathFills,
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HProgression", code: "unsupportedClassPath" },
    ],
  },
  {
    name: "doRejectClosedInitialProgressionHole",
    fills: () => closedInitialProgressionHoleFills(),
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HProgression", code: "unknownHole" },
    ],
    prepare: initialChoicesAcceptedState,
  },
  {
    name: "doRejectUnknownLoadoutArmor",
    fills: () => [
      choiceFillForKnownProtocolHole("HLoadoutArmor", ["armor_chain_mail"]),
    ],
    expectedBatchIssueCodes: [],
    expectedFillIssues: [
      { fillIndex: 0, hole: "HLoadoutArmor", code: "unknownHole" },
    ],
  },
];

const runtimeStateCheck = stateCheck(normalizeQuintState, compareState);

describe("Character creation runtime MBT", () => {
  it("derives holes and finalization after each accepted creation fill batch", () => {
    function submitAcceptedStep(
      input: {
        readonly draft: CharacterDraft;
        readonly holes: readonly CreationHole[];
      },
      step: AcceptedFillBatchStep,
    ): {
      readonly draft: CharacterDraft;
      readonly holes: readonly CreationHole[];
    } {
      const expectedRevision = input.draft.revision;
      const result = fillCreationHoles({
        draft: input.draft,
        fills: step.fills(input.holes),
        expectedRevision,
        unitLibrary,
      });

      expect(result.tag).toBe("accepted");
      if (result.tag !== "accepted") {
        throw new Error(`${step.name} should be accepted.`);
      }

      expect(result.draft.revision).toBe(
        draftRevision(Number(expectedRevision) + 1),
      );
      expect("issues" in result).toBe(false);
      expect(result.holes).toEqual(
        discoverCreationHoles({ draft: result.draft, unitLibrary }),
      );
      expect(result.finalization).toEqual(
        finalizeCharacterDraft({ draft: result.draft, unitLibrary }),
      );

      return { draft: result.draft, holes: result.holes };
    }

    for (const step of standaloneAcceptedFillBatchSteps) {
      const draft = newDraft();
      const holes = discoverCreationHoles({ draft, unitLibrary });
      submitAcceptedStep({ draft, holes }, step);
    }

    const levelTwo = submitAcceptedStep(initialDraftState(), {
      name: "doFillFighterLevelTwoProgression",
      fills: fighterLevelTwoProgressionFills,
    });
    expect(projectProgression(levelTwo.draft.selections.progression)).toBe(
      "FighterLevel2",
    );
    expect(levelTwo.holes.some((hole) => hole.kind === "progression")).toBe(
      false,
    );

    const manifestDraft = newDraft();
    let acceptedState = {
      draft: manifestDraft,
      holes: discoverCreationHoles({ draft: manifestDraft, unitLibrary }),
    };

    for (const step of manifestToFinalizationAcceptedFillBatchSteps) {
      acceptedState = submitAcceptedStep(acceptedState, step);
    }

    expect(acceptedState.holes).toEqual([]);
    expect(
      finalizeCharacterDraft({ draft: acceptedState.draft, unitLibrary }).tag,
    ).toBe("ready");

    for (const steps of [
      mixedPositiveCurrencyManifestToFinalizationAcceptedFillBatchSteps,
      reverseMixedPositiveCurrencyManifestToFinalizationAcceptedFillBatchSteps,
      mixedPositiveCurrencyManifestOverBudgetFillBatchSteps,
    ]) {
      const mixedDraft = newDraft();
      let mixedAcceptedState = {
        draft: mixedDraft,
        holes: discoverCreationHoles({ draft: mixedDraft, unitLibrary }),
      };
      for (const step of steps) {
        mixedAcceptedState = submitAcceptedStep(mixedAcceptedState, step);
      }
      expect(mixedAcceptedState.holes).toEqual([]);
      expect(
        finalizeCharacterDraft({
          draft: mixedAcceptedState.draft,
          unitLibrary,
        }).tag,
      ).toBe(
        steps === mixedPositiveCurrencyManifestOverBudgetFillBatchSteps
          ? "invalid"
          : "ready",
      );
    }
  });

  it("rejects invalid creation fill batches before mutating the draft", () => {
    for (const step of rejectedFillBatchSteps) {
      const state = step.prepare?.() ?? initialDraftState();
      const expectedRevision =
        step.expectedRevision?.(state.draft) ?? state.draft.revision;
      const expectedHoles = discoverCreationHoles({
        draft: state.draft,
        unitLibrary,
      });
      const expectedFinalization = finalizeCharacterDraft({
        draft: state.draft,
        unitLibrary,
      });
      const result = fillCreationHoles({
        draft: state.draft,
        fills: step.fills(state.holes),
        expectedRevision,
        unitLibrary,
      });

      expect(result.tag, step.name).toBe("rejected");
      if (result.tag !== "rejected") {
        throw new Error(`${step.name} should be rejected.`);
      }

      expect(result.draft, step.name).toEqual(state.draft);
      expect(result.holes, step.name).toEqual(expectedHoles);
      expect(result.finalization, step.name).toEqual(expectedFinalization);
      expect(batchIssueCodesForResult(result), step.name).toEqual(
        step.expectedBatchIssueCodes,
      );
      expect(fillIssuesForResult(result), step.name).toEqual(
        step.expectedFillIssues,
      );
    }
  });

  it(
    "replays character creation fill traces against the runtime reducer",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "character-creation-runtime.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCharacterCreationDriver(),
        maxSteps: 16,
        stateCheck: runtimeStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
