import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import { defineDriver, stateCheck } from "@firfi/quint-connect";
import type { SimpleActionMap, SimpleDriver } from "@firfi/quint-connect";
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
  BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  BACKGROUND_TOOL_CHOICE_KEY,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  LOADOUT_ARMOR_SLOT,
  LOADOUT_SHIELD_SLOT,
  LOADOUT_WEAPON_SLOT,
  PHASE1_ALIGNMENT_OPTION_ID,
  PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
  PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID,
  PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID,
  PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
  PHASE1_BACKGROUND_TOOL_OPTION_ID,
  PHASE1_CLASS_EQUIPMENT_OPTION_ID,
  PHASE1_CLASS_FIGHTER_UNIT_ID,
  PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
  PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
  PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID,
  PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID,
  PHASE1_LOADOUT_ARMOR_OPTION_ID,
  PHASE1_LOADOUT_SHIELD_OPTION_ID,
  PHASE1_LOADOUT_WEAPON_OPTION_ID,
  PHASE1_SHIELD_UNIT_ID,
  PHASE1_SPECIES_ORC_UNIT_ID,
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  advanceCharacterBuildFightingStyleReplacementWithRoute,
  applyCharacterBuildWarlockLevelGainWithRoute,
  abilityScoreAssignment,
  characterBuildProficiencies,
  characterBuildClassFeatureFactsProjectionWithRoute,
  characterBuildProjectionWithRoute,
  characterBuildSelectedReferenceCount,
  characterBuildSelectedReferencesWithRoute,
  characterBuildUnitRefs,
  characterClassLevel,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitId,
  createCharacterDraft as createRuntimeCharacterDraft,
  creationChoiceOptionId,
  eldritchInvocationId,
  creationHoleId,
  copperPieceAmount,
  discoverCreationHoles as discoverRuntimeCreationHoles,
  draftRevision,
  fighterLevelGainWithFightingStyleReplacement,
  fillCreationHoles,
  finalizeCharacterDraft as finalizeRuntimeCharacterDraft,
  loadoutEquipmentUnitId,
  loadoutSourceHoleIdText,
  recordCharacterBuildSelectedReferenceRetentionWithRoute,
  sorcererMetamagicOptionId,
  warlockLevelGain,
  type CharacterBuild,
  type CharacterBuildEldritchInvocationRepeatableChoice,
  type CharacterBuildWarlockEldritchInvocationSelectionInput,
  type CharacterBuildWarlockLevelGain,
  type CharacterBuildClassLevelGain,
  type CharacterBuildSelectedReferenceRoute,
  type CharacterBuildClassFeatureFactsProjectionRoute,
  type CharacterBuildResource,
  type CharacterBuildSorcererMetamagicFacts,
  type CharacterDraft,
  type CreationBatchFillResult,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type DraftRevision,
  type LoadoutSlot,
  type UnitChoiceKey,
} from "./index.ts";
import {
  completeSupportedProgressionDraft,
  progressionFill,
  testProgression,
} from "./supported-progression-fill.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import type { CharacterBuildProjection } from "./types.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  PHASE1_WEAPON_FLAIL_UNIT_ID,
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  SRD_ROGUE_CLASS_UNIT_ID,
} from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog route MBT fixture must build.");
}
const unitLibrary = unitCatalogResult.catalog;

const SUBJECT_BY_TAG = {
  CreationDraftStateRouteSubject: "draftState",
  CreationOptionDiscoveryRouteSubject: "optionDiscovery",
  CreationFillBatchRouteSubject: "fillBatch",
  CreationSelectedReferenceRouteSubject: "selectedReference",
  CreationBuildProjectionRouteSubject: "buildProjection",
  CreationFinalizationRouteSubject: "finalization",
} as const;
type CharacterCreationRouteSubject =
  (typeof SUBJECT_BY_TAG)[keyof typeof SUBJECT_BY_TAG];
type SelectedClassChoiceFeature = Extract<
  CharacterBuild["features"][number],
  { readonly kind: "selectedClassChoice" }
>;

const FIGHTER_FIGHTING_STYLE_UNIT_ID = "fighter_fighting_style";
const FIGHTER_WEAPON_MASTERY_UNIT_ID = "fighter_weapon_mastery";
const FIGHTER_FIGHTING_STYLE_SELECTION_COUNT = 1;
const FIGHTER_LEVEL_ONE_WEAPON_MASTERY_UNIT_IDS = [
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  PHASE1_WEAPON_FLAIL_UNIT_ID,
] as const;
const FIGHTER_LEVEL_ONE_WEAPON_MASTERY_SELECTION_COUNT =
  FIGHTER_LEVEL_ONE_WEAPON_MASTERY_UNIT_IDS.length;
const FIGHTER_LEVEL_ONE_SELECTED_REFERENCE_COUNT =
  FIGHTER_FIGHTING_STYLE_SELECTION_COUNT +
  FIGHTER_LEVEL_ONE_WEAPON_MASTERY_SELECTION_COUNT;
const ROGUE_EXPERTISE_UNIT_ID = "rogue_expertise";
const ROGUE_WEAPON_MASTERY_UNIT_ID = "rogue_weapon_mastery";
const LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES = [
  "acrobatics",
  "perception",
  "sleight_of_hand",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;
const LEVEL_ONE_ROGUE_EXPERTISE_SKILLS = [
  "sleight_of_hand",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;
const LEVEL_ONE_ROGUE_WEAPON_MASTERY_UNIT_IDS = [
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
] as const;
const LEVEL_ONE_ROGUE_SELECTED_REFERENCE_COUNT =
  LEVEL_ONE_ROGUE_EXPERTISE_SKILLS.length +
  LEVEL_ONE_ROGUE_WEAPON_MASTERY_UNIT_IDS.length;
const WARLOCK_CLASS_UNIT_ID = "class_warlock";
const WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID = "warlock_eldritch_invocations";
const ARMOR_OF_SHADOWS_INVOCATION_ID = eldritchInvocationId("armor_of_shadows");
const PACT_OF_THE_BLADE_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_blade");
const PACT_OF_THE_CHAIN_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_chain");
const DEVILS_SIGHT_INVOCATION_ID = eldritchInvocationId("devils_sight");
const ELDRITCH_MIND_INVOCATION_ID = eldritchInvocationId("eldritch_mind");
const THIRSTING_BLADE_INVOCATION_ID = eldritchInvocationId("thirsting_blade");
const REPELLING_BLAST_INVOCATION_ID = eldritchInvocationId("repelling_blast");
const ELDRITCH_BLAST_CANTRIP_UNIT_ID = "eldritch_blast";
const POISON_SPRAY_CANTRIP_UNIT_ID = "poison_spray";
const ELDRITCH_BLAST_CHOICE = {
  kind: "knownWarlockCantrip",
  cantripId: authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
} as const satisfies CharacterBuildEldritchInvocationRepeatableChoice;
const POISON_SPRAY_CHOICE = {
  kind: "knownWarlockCantrip",
  cantripId: authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
} as const satisfies CharacterBuildEldritchInvocationRepeatableChoice;

const HOLE_BY_TAG = {
  CreationDraftStructureHoleFamily: "draftStructure",
  CreationProgressionHoleFamily: "progression",
  CreationUnitChoiceHoleFamily: "unitChoice",
  CreationAbilityScoreHoleFamily: "abilityScore",
  CreationEquipmentSelectionHoleFamily: "equipmentSelection",
  CreationLoadoutHoleFamily: "loadout",
} as const;
type CharacterCreationRouteHole =
  (typeof HOLE_BY_TAG)[keyof typeof HOLE_BY_TAG];

const FILL_BY_TAG = {
  CreationChoiceSetFill: "choiceSet",
  CreationProgressionFill: "progression",
  CreationAbilityScoreAssignmentFill: "abilityScoreAssignment",
  CreationEquipmentSelectionFill: "equipmentSelection",
  CreationLoadoutSelectionFill: "loadoutSelection",
} as const;
type CharacterCreationRouteFill =
  (typeof FILL_BY_TAG)[keyof typeof FILL_BY_TAG];

const OWNER_BY_TAG = {
  CharacterDraftOwner: "characterDraft",
  CharacterBuildOwner: "characterBuild",
  CreationHoleFrontierOwner: "creationHoleFrontier",
  CreationSupportProfileAdmissionOwner: "creationSupportProfileAdmission",
  CreationSelectedReferenceOwner: "creationSelectedReference",
} as const;
type CharacterCreationRouteOwner =
  (typeof OWNER_BY_TAG)[keyof typeof OWNER_BY_TAG];

const FACT_BY_TAG = {
  CreationPartialFillDraftFact: "partialFillDraft",
  CreationStaleFillRejectionFact: "staleFillRejection",
  CreationSelectedReferenceRetentionFact: "selectedReferenceRetention",
  CreationBuildProjectionInputFact: "buildProjectionInput",
  CreationHitPointMaximumBuildInputFact: "hitPointMaximumBuildInput",
} as const;
type CharacterCreationRouteFact =
  (typeof FACT_BY_TAG)[keyof typeof FACT_BY_TAG];

type CharacterCreationRouteEvent =
  | {
      readonly kind: "createCharacterDraft";
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "discoverCreationHoles";
      readonly subject: CharacterCreationRouteSubject;
      readonly holes: readonly CharacterCreationRouteHole[];
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "applyCreationFillBatch";
      readonly subject: CharacterCreationRouteSubject;
      readonly fills: readonly CharacterCreationRouteFill[];
      readonly holes: readonly CharacterCreationRouteHole[];
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "retainCreationSelectedReferences";
      readonly subject: CharacterCreationRouteSubject;
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "projectCharacterBuildFacts";
      readonly subject: CharacterCreationRouteSubject;
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "recordCreationFacts";
      readonly subject: CharacterCreationRouteSubject;
      readonly facts: readonly CharacterCreationRouteFact[];
      readonly owner: CharacterCreationRouteOwner;
    }
  | {
      readonly kind: "finalizeCharacterDraft";
      readonly subject: CharacterCreationRouteSubject;
      readonly owner: CharacterCreationRouteOwner;
    };

type RouteProjection = {
  readonly route: readonly CharacterCreationRouteEvent[];
};

type RouteDriverSchema = Record<string, Record<string, never>>;
type RouteActionMap<Schema extends RouteDriverSchema> = Partial<
  Record<
    keyof Schema,
    (
      route: readonly CharacterCreationRouteEvent[],
    ) => readonly CharacterCreationRouteEvent[]
  >
>;
type RouteReducerSession = {
  draft: CharacterDraft;
  holes: readonly CreationHole[];
  route: readonly CharacterCreationRouteEvent[];
};

const runtimeRouteDriverSchema = {
  init: {},
  doFillInitialManifest: {},
  doFillInitialChoicesOnly: {},
  doFillAbilityScoresOnly: {},
  doFillManifestChoices: {},
  doFillManifestPurchase: {},
  doFillManifestLoadout: {},
  doRejectStaleInitialManifest: {},
  doRejectDuplicateLanguage: {},
  doRejectDuplicateFill: {},
  doRejectTooFewLanguages: {},
  doRejectWrongKindPrimaryClass: {},
  doRejectClosedInitialProgressionHole: {},
  doRejectUnknownLoadoutArmor: {},
  doStartNextDraft: {},
} as const;

const classFeatureProjectionRouteDriverSchema = {
  init: {},
  doProjectMonkFocusAndUncannyMetabolism: {},
  doProjectSorcererFontAndMetamagic: {},
} as const;

const classFeatureSelectedIdentityRouteDriverSchema = {
  init: {},
  doSelectBardExpertise: {},
  doProjectClericChannelDivinity: {},
  doProjectDruidWildShape: {},
  doProjectDruidWildCompanion: {},
  doProjectMonksFocus: {},
  doProjectMonkUncannyMetabolism: {},
  doSelectPaladinFightingStyle: {},
  doSelectRangerDeftExplorer: {},
  doSelectRangerFightingStyle: {},
  doProjectWarlockPactMagic: {},
  doSelectWizardScholar: {},
  doSelectWizardEvocationSavant: {},
} as const;

const clericDruidOrderRouteDriverSchema = {
  init: {},
  doSelectClericProtectorOrder: {},
  doSelectClericThaumaturgeOrder: {},
  doSelectDruidMagicianOrder: {},
  doSelectDruidWardenOrder: {},
} as const;

const fighterFightingStyleRouteDriverSchema = {
  init: {},
  doSelectDefenseFightingStyle: {},
  doSelectArcheryFightingStyle: {},
  doSelectGreatWeaponFightingStyle: {},
  doSelectTwoWeaponFightingStyle: {},
  doReplaceArcheryWithDefenseOnFighterLevelGain: {},
  doReplaceDefenseWithArcheryOnFighterLevelGain: {},
  doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain: {},
  doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain: {},
} as const;

const rogueExpertiseRouteDriverSchema = {
  init: {},
  doSelectLevelOneOwnedSkillExpertise: {},
} as const;

const warlockInvocationRouteDriverSchema = {
  init: {},
  doSelectLevelOneArmorOfShadows: {},
  doGainLevelTwoInvocations: {},
  doReplaceArmorWithEldritchMindOnWarlockLevelGain: {},
  doReplaceRepeatableInvocationByChoice: {},
  doRejectPrerequisiteRetainedInvocationReplacement: {},
  doRejectDuplicateInvocationSelections: {},
} as const;

const weaponMasteryRouteDriverSchema = {
  init: {},
  doFinalizeFighterWeaponMastery: {},
  doFinalizeBarbarianWeaponMastery: {},
  doFinalizePaladinWeaponMastery: {},
  doFinalizeRangerWeaponMastery: {},
  doFinalizeRogueWeaponMastery: {},
} as const;

const routeStateCheck = stateCheck(
  normalizeCharacterCreationRouteQuintState,
  (spec: RouteProjection, impl: RouteProjection) => {
    expect(impl.route).toEqual(spec.route);
    return true;
  },
);

describe("character creation reducer route connector MBT", () => {
  it(
    "routes draft fill batches through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName: "character-creation-runtime.route.mbt.qnt",
        driver: createRuntimeRouteDriver(),
        maxSteps: 6,
        // About 1 sample in 162 reaches doFillManifestLoadout.
        minimumSamples: 2000,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes the four fills of the manifest path in order",
    async () => {
      await runRouteMbt({
        specFileName: "character-creation-runtime.route.mbt.qnt",
        step: "manifestPathStep",
        driver: createRuntimeRouteDriver(),
        maxSteps: 4,
        everyTraceTakesAllSteps: true,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes the branches that leave an open draft, one draft for each",
    async () => {
      await runRouteMbt({
        specFileName: "character-creation-runtime.route.mbt.qnt",
        step: "openDraftStep",
        driver: createRuntimeRouteDriver(),
        // Nine actions, and a new draft between two of the seven drafts.
        maxSteps: 15,
        everyTraceTakesAllSteps: true,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it("routes draft fill rejections to their draft owner", () => {
    const rejectedLanguageRouteCases = [
      {
        name: "doRejectDuplicateLanguage",
        optionIds: ["Dwarvish", "Dwarvish"],
        owner: "characterDraft",
        issueCodes: ["invalidChoice"],
      },
      {
        name: "doRejectTooFewLanguages",
        optionIds: ["Dwarvish"],
        owner: "characterDraft",
        issueCodes: ["tooFewChoices"],
      },
    ] as const satisfies ReadonlyArray<{
      readonly name: string;
      readonly optionIds: readonly string[];
      readonly owner: CharacterCreationRouteOwner;
      readonly issueCodes: readonly string[];
    }>;

    for (const routeCase of rejectedLanguageRouteCases) {
      const session = createRouteReducerSession(`cc:route-${routeCase.name}`);
      const result = submitCreationFillBatch(session, {
        fills: [
          choiceFill(
            choiceHoleByDraftPath(session.holes, "draft.languages"),
            routeCase.optionIds,
          ),
        ],
        owner: routeCase.owner,
      });
      const applyEvent = lastRouteEventOfKind(
        session.route,
        "applyCreationFillBatch",
      );
      const discoveryEvent = lastRouteEventOfKind(
        session.route,
        "discoverCreationHoles",
      );

      expect(result.tag, routeCase.name).toBe("rejected");
      if (result.tag !== "rejected") {
        throw new Error(`${routeCase.name} should be rejected.`);
      }
      expect(
        result.issues
          .filter((issue) => issue.tag === "illegalFill")
          .map((issue) => issue.code)
          .sort(),
        routeCase.name,
      ).toEqual([...routeCase.issueCodes].sort());
      expect(result.draft, routeCase.name).toEqual(
        createRuntimeCharacterDraft({
          draftId: characterDraftId(`cc:route-${routeCase.name}`),
        }),
      );
      expect(applyEvent, routeCase.name).toEqual(
        applyCreationFillBatch({
          subject: "fillBatch",
          fills: ["choiceSet"],
          holes: ["abilityScore", "draftStructure", "progression"],
          owner: routeCase.owner,
        }),
      );
      expect(discoveryEvent, routeCase.name).toEqual(
        discoverCreationHoles({
          subject: "optionDiscovery",
          holes: ["abilityScore", "draftStructure", "progression"],
          owner: "creationHoleFrontier",
        }),
      );
    }
  });

  it(
    "routes class-feature build projections through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-class-feature-projections.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          classFeatureProjectionRouteDriverSchema,
          "cc:route-class-feature-projection",
          {
            doProjectMonkFocusAndUncannyMetabolism:
              projectMonkFocusAndUncannyMetabolismBuildFactsRoute,
            doProjectSorcererFontAndMetamagic:
              projectSorcererFontAndMetamagicBuildFactsRoute,
          },
        ),
        maxSteps: 2,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes class-feature selected references through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-class-feature-selected-identity.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          classFeatureSelectedIdentityRouteDriverSchema,
          "cc:route-class-feature-selected-identity",
          {
            doSelectBardExpertise: retainSelectedReferenceWithFactsRoute,
            doProjectClericChannelDivinity:
              projectSelectedReferenceWithFactsRoute,
            doProjectDruidWildShape: projectSelectedReferenceWithFactsRoute,
            doProjectDruidWildCompanion: projectSelectedReferenceWithFactsRoute,
            doProjectMonksFocus: projectSelectedReferenceWithFactsRoute,
            doProjectMonkUncannyMetabolism:
              projectSelectedReferenceWithFactsRoute,
            doSelectPaladinFightingStyle: retainSelectedReferenceWithFactsRoute,
            doSelectRangerDeftExplorer: retainSelectedReferenceWithFactsRoute,
            doSelectRangerFightingStyle: retainSelectedReferenceWithFactsRoute,
            doProjectWarlockPactMagic: projectSelectedReferenceWithFactsRoute,
            doSelectWizardScholar: retainSelectedReferenceWithFactsRoute,
            doSelectWizardEvocationSavant:
              retainSelectedReferenceWithFactsRoute,
          },
        ),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Cleric and Druid order selections through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-cleric-druid-order-selected-identity.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          clericDruidOrderRouteDriverSchema,
          "cc:route-cleric-druid-order",
          {
            doSelectClericProtectorOrder:
              retainAndProjectSelectedReferenceRoute,
            doSelectClericThaumaturgeOrder:
              retainAndProjectSelectedReferenceRoute,
            doSelectDruidMagicianOrder: retainAndProjectSelectedReferenceRoute,
            doSelectDruidWardenOrder: retainAndProjectSelectedReferenceRoute,
          },
        ),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Fighter Fighting Style selections through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-fighter-fighting-style-selected-identity.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          fighterFightingStyleRouteDriverSchema,
          "cc:route-fighter-fighting-style",
          {
            doSelectDefenseFightingStyle: retainSelectedReferenceRoute,
            doSelectArcheryFightingStyle: retainSelectedReferenceRoute,
            doSelectGreatWeaponFightingStyle: retainSelectedReferenceRoute,
            doSelectTwoWeaponFightingStyle: retainSelectedReferenceRoute,
            doReplaceArcheryWithDefenseOnFighterLevelGain:
              replaceFighterFightingStyleSelectedReferenceRoute({
                initialFeatUnitId: PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
                selectedFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
              }),
            doReplaceDefenseWithArcheryOnFighterLevelGain:
              replaceFighterFightingStyleSelectedReferenceRoute({
                initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
                selectedFeatUnitId: PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID,
              }),
            doReplaceDefenseWithGreatWeaponFightingOnFighterLevelGain:
              replaceFighterFightingStyleSelectedReferenceRoute({
                initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
                selectedFeatUnitId:
                  PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID,
              }),
            doReplaceDefenseWithTwoWeaponFightingOnFighterLevelGain:
              replaceFighterFightingStyleSelectedReferenceRoute({
                initialFeatUnitId: PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
                selectedFeatUnitId:
                  PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID,
              }),
          },
        ),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Rogue Expertise selections through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-rogue-expertise-selected-identity.route.mbt.qnt",
        driver: createRogueExpertiseReducerRouteDriver(),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Warlock invocation selections through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-warlock-eldritch-invocations-selected-identity.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          warlockInvocationRouteDriverSchema,
          "cc:route-warlock-invocations",
          {
            doSelectLevelOneArmorOfShadows:
              retainAndProjectWarlockLevelOneInvocationRoute,
            doGainLevelTwoInvocations: warlockLevelGainSelectedReferenceRoute(
              levelTwoInvocationGain(),
            ),
            doReplaceArmorWithEldritchMindOnWarlockLevelGain:
              warlockLevelGainSelectedReferenceRoute(
                levelThreeNonRepeatableInvocationReplacement(),
                levelTwoNonRepeatableInvocationBuild(),
              ),
            doReplaceRepeatableInvocationByChoice:
              warlockLevelGainSelectedReferenceRoute(
                levelThreeRepeatableInvocationReplacement(),
                levelTwoRepeatableInvocationBuild(),
              ),
            doRejectPrerequisiteRetainedInvocationReplacement:
              rejectedPrerequisiteRetainedInvocationReplacementRoute,
            doRejectDuplicateInvocationSelections:
              rejectedDuplicateInvocationSelectionsRoute,
          },
        ),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Weapon Mastery selected weapon refs through the creation reducer surface",
    async () => {
      await runRouteMbt({
        specFileName:
          "character-creation-weapon-mastery-containers-selected-identity.route.mbt.qnt",
        driver: createCompletedReducerRouteDriver(
          weaponMasteryRouteDriverSchema,
          "cc:route-weapon-mastery",
          {
            doFinalizeFighterWeaponMastery: retainSelectedReferenceRoute,
            doFinalizeBarbarianWeaponMastery: retainSelectedReferenceRoute,
            doFinalizePaladinWeaponMastery: retainSelectedReferenceRoute,
            doFinalizeRangerWeaponMastery: retainSelectedReferenceRoute,
            doFinalizeRogueWeaponMastery: retainSelectedReferenceRoute,
          },
        ),
        maxSteps: 1,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createRuntimeRouteDriver() {
  return defineDriver(runtimeRouteDriverSchema, () => {
    let session = createRouteReducerSession("cc:route-runtime");

    function reset(): void {
      session = createRouteReducerSession("cc:route-runtime");
    }

    return {
      init: reset,
      doFillInitialManifest: () => {
        submitCreationFillBatch(session, {
          fills: initialManifestFills(session.holes),
          owner: "characterDraft",
        });
      },
      doFillInitialChoicesOnly: () => {
        submitCreationFillBatch(session, {
          fills: initialChoicesOnlyFills(session.holes),
          owner: "characterDraft",
        });
        appendCreationFactRoute(session, {
          subject: "draftState",
          facts: ["partialFillDraft"],
          owner: "characterDraft",
        });
      },
      doFillAbilityScoresOnly: () => {
        submitCreationFillBatch(session, {
          fills: abilityScoresOnlyFills(session.holes),
          owner: "characterDraft",
        });
        appendCreationFactRoute(session, {
          subject: "draftState",
          facts: ["partialFillDraft"],
          owner: "characterDraft",
        });
      },
      doFillManifestChoices: () => {
        submitCreationFillBatch(session, {
          fills: manifestChoiceFills(session.holes),
          owner: "creationSupportProfileAdmission",
        });
      },
      doFillManifestPurchase: () => {
        submitCreationFillBatch(session, {
          fills: manifestPurchaseFills(session.holes),
          owner: "creationSupportProfileAdmission",
        });
      },
      doFillManifestLoadout: () => {
        submitCreationFillBatch(session, {
          fills: manifestLoadoutFills(session.holes),
          owner: "characterDraft",
        });
        appendFinalizationRoute(session);
      },
      doRejectStaleInitialManifest: () => {
        submitRejectedFillBatch(session, "staleRevision", {
          fills: initialManifestFills(session.holes),
          owner: "characterDraft",
          expectedRevision: draftRevision(999),
        });
        appendCreationFactRoute(session, {
          subject: "fillBatch",
          facts: ["staleFillRejection"],
          owner: "characterDraft",
        });
      },
      doRejectDuplicateLanguage: () => {
        submitRejectedFillBatch(session, "invalidChoice", {
          fills: [
            choiceFill(
              choiceHoleByDraftPath(session.holes, "draft.languages"),
              ["Dwarvish", "Dwarvish"],
            ),
          ],
          owner: "characterDraft",
        });
      },
      doRejectDuplicateFill: () => {
        submitRejectedFillBatch(session, "duplicateFill", {
          fills: duplicateLanguageHoleFills(session.holes),
          owner: "characterDraft",
        });
      },
      doRejectTooFewLanguages: () => {
        submitRejectedFillBatch(session, "tooFewChoices", {
          fills: [
            choiceFill(
              choiceHoleByDraftPath(session.holes, "draft.languages"),
              ["Dwarvish"],
            ),
          ],
          owner: "characterDraft",
        });
      },
      doRejectWrongKindPrimaryClass: () => {
        submitRejectedFillBatch(session, "wrongFillKind", {
          fills: [wrongKindAbilityScoreFill()],
          owner: "characterDraft",
        });
      },
      doRejectClosedInitialProgressionHole: () => {
        submitRejectedFillBatch(session, "unknownHole", {
          fills: closedInitialProgressionHoleFills(),
          owner: "creationHoleFrontier",
        });
      },
      doRejectUnknownLoadoutArmor: () => {
        submitRejectedFillBatch(session, "unknownHole", {
          fills: [choiceFillForKnownProtocolLoadoutArmor(["worn"])],
          owner: "creationHoleFrontier",
        });
      },
      doStartNextDraft: reset,
      getState: (): RouteProjection => ({ route: session.route }),
    };
  });
}

function submitRejectedFillBatch(
  session: RouteReducerSession,
  code: string,
  batch: Parameters<typeof submitCreationFillBatch>[1],
): void {
  const { draft } = session;
  const result = submitCreationFillBatch(session, batch);
  if (result.tag !== "rejected") {
    throw new Error(`Expected a rejection with ${code}, got ${result.tag}.`);
  }
  expect(result.issues.map((issue) => issue.code)).toEqual([code]);
  expect(result.draft).toEqual(draft);
}

function createCompletedReducerRouteDriver<
  const Schema extends RouteDriverSchema,
>(schema: Schema, draftId: string, actionRoutes: RouteActionMap<Schema>) {
  return defineDriver(schema, () => {
    let route = completedReducerSurfaceRoute(draftId);
    const handlers: Partial<Record<keyof Schema, () => void>> = {};

    // Object.keys returns string[], but this loop only replays keys from the
    // schema object that also defines the driver action type.
    for (const actionName of Object.keys(schema) as Array<keyof Schema>) {
      if (actionName === "init") {
        handlers[actionName] = () => {
          route = completedReducerSurfaceRoute(draftId);
        };
        continue;
      }
      const routeForAction = actionRoutes[actionName];
      handlers[actionName] =
        routeForAction === undefined
          ? () => {}
          : () => {
              route = routeForAction(route);
            };
    }

    // Every schema key receives a handler in the loop above, including
    // init, so the partial builder is complete at the driver boundary.
    return {
      ...(handlers as Record<keyof Schema, () => void>),
      getState: (): RouteProjection => ({ route }),
    };
  });
}

function completedReducerSurfaceRoute(
  draftId: string,
): readonly CharacterCreationRouteEvent[] {
  const session = createRouteReducerSession(draftId);
  submitCreationFillBatch(session, {
    fills: initialManifestFills(session.holes),
    owner: "characterDraft",
  });
  submitCreationFillBatch(session, {
    fills: manifestChoiceFills(session.holes),
    owner: "creationSupportProfileAdmission",
  });
  submitCreationFillBatch(session, {
    fills: manifestPurchaseFills(session.holes),
    owner: "creationSupportProfileAdmission",
  });
  submitCreationFillBatch(session, {
    fills: manifestLoadoutFills(session.holes),
    owner: "characterDraft",
  });
  appendFinalizationRoute(session);
  return session.route;
}

function createRouteReducerSession(draftId: string): RouteReducerSession {
  const draft = createRuntimeCharacterDraft({
    draftId: characterDraftId(draftId),
  });
  const holes = discoverRuntimeCreationHoles({ draft, unitLibrary });
  return {
    draft,
    holes,
    route: [
      createCharacterDraft("characterDraft"),
      discoverCreationHoles({
        subject: "draftState",
        holes: routeHoleFamilies(holes),
        owner: "creationHoleFrontier",
      }),
    ],
  };
}

function submitCreationFillBatch(
  session: RouteReducerSession,
  input: {
    readonly fills: readonly CreationFill[];
    readonly owner: CharacterCreationRouteOwner;
    readonly expectedRevision?: DraftRevision;
  },
): CreationBatchFillResult {
  const result = fillCreationHoles({
    draft: session.draft,
    fills: input.fills,
    expectedRevision: input.expectedRevision ?? session.draft.revision,
    unitLibrary,
  });
  const fillFamilies = routeFillFamilies(input.fills, session.holes);
  session.draft = result.draft;
  session.holes = result.holes;
  session.route = [
    ...session.route,
    applyCreationFillBatch({
      subject: "fillBatch",
      fills: fillFamilies,
      holes: routeHoleFamilies(result.holes),
      owner: input.owner,
    }),
    discoverCreationHoles({
      subject: "optionDiscovery",
      holes: routeHoleFamilies(result.holes),
      owner: "creationHoleFrontier",
    }),
  ];
  return result;
}

function appendFinalizationRoute(session: RouteReducerSession): void {
  const finalization = finalizeRuntimeCharacterDraft({
    draft: session.draft,
    unitLibrary,
  });
  if (finalization.tag !== "ready") {
    throw new Error(
      `Expected reducer-backed creation route draft to finalize, received ${finalization.tag}.`,
    );
  }
  session.route = [
    ...session.route,
    projectCharacterBuildFacts({
      subject: "buildProjection",
      owner: "characterBuild",
    }),
    recordCreationFacts({
      subject: "buildProjection",
      facts: ["buildProjectionInput", "hitPointMaximumBuildInput"],
      owner: "characterBuild",
    }),
    finalizeCharacterDraft({
      subject: "finalization",
      owner: "characterBuild",
    }),
  ];
}

function appendCreationFactRoute(
  session: RouteReducerSession,
  input: {
    readonly subject: CharacterCreationRouteSubject;
    readonly facts: readonly CharacterCreationRouteFact[];
    readonly owner: CharacterCreationRouteOwner;
  },
): void {
  session.route = [...session.route, recordCreationFacts(input)];
}

function lastRouteEventOfKind<Kind extends CharacterCreationRouteEvent["kind"]>(
  route: readonly CharacterCreationRouteEvent[],
  kind: Kind,
): Extract<CharacterCreationRouteEvent, { readonly kind: Kind }> | undefined {
  for (
    let routePosition = route.length - 1;
    routePosition >= 0;
    routePosition -= 1
  ) {
    const event = route[routePosition];
    if (isRouteEventOfKind(event, kind)) {
      return event;
    }
  }
  return undefined;
}

function isRouteEventOfKind<Kind extends CharacterCreationRouteEvent["kind"]>(
  event: CharacterCreationRouteEvent | undefined,
  kind: Kind,
): event is Extract<CharacterCreationRouteEvent, { readonly kind: Kind }> {
  return event?.kind === kind;
}

function routeHoleFamilies(
  holes: readonly CreationHole[],
): readonly CharacterCreationRouteHole[] {
  return uniqueSorted(holes.map(routeHoleFamily));
}

function routeHoleFamily(hole: CreationHole): CharacterCreationRouteHole {
  if (hole.kind === "abilityScores") return "abilityScore";
  if (hole.kind === "progression") return "progression";
  if (hole.source.tag === "draft") return "draftStructure";
  if (hole.source.tag === "loadout") return "loadout";
  return equipmentChoiceKey(hole.source.choiceKey)
    ? "equipmentSelection"
    : "unitChoice";
}

function routeFillFamilies(
  fills: readonly CreationFill[],
  openHoles: readonly CreationHole[],
): readonly CharacterCreationRouteFill[] {
  return uniqueSorted(
    fills.map((fill) => {
      if (fill.kind === "abilityScores") return "abilityScoreAssignment";
      if (fill.kind === "progression") return "progression";
      const hole = openHoles.find(
        (candidate) => candidate.holeId === fill.holeId,
      );
      if (hole?.kind === "choice") {
        if (hole.source.tag === "loadout") return "loadoutSelection";
        if (
          hole.source.tag === "unitChoice" &&
          equipmentChoiceKey(hole.source.choiceKey)
        ) {
          return "equipmentSelection";
        }
      }
      return String(fill.holeId).startsWith("cc:loadout-source:")
        ? "loadoutSelection"
        : "choiceSet";
    }),
  );
}

function equipmentChoiceKey(choiceKey: UnitChoiceKey): boolean {
  return (
    choiceKey === CLASS_EQUIPMENT_CHOICE_KEY ||
    choiceKey === BACKGROUND_EQUIPMENT_CHOICE_KEY ||
    choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY
  );
}

function initialManifestFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.background"), [
      PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.species"), [
      PHASE1_SPECIES_ORC_UNIT_ID,
    ]),
    standardArrayFill(holes, "draft.abilityScoreGeneration"),
    choiceFill(choiceHoleByDraftPath(holes, "draft.languages"), [
      "Dwarvish",
      "Goblin",
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.alignment"), [
      PHASE1_ALIGNMENT_OPTION_ID,
    ]),
  ];
}

function initialChoicesOnlyFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.background"), [
      PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.species"), [
      PHASE1_SPECIES_ORC_UNIT_ID,
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.languages"), [
      "Dwarvish",
      "Goblin",
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.alignment"), [
      PHASE1_ALIGNMENT_OPTION_ID,
    ]),
  ];
}

function abilityScoresOnlyFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [standardArrayFill(holes, "draft.abilityScoreGeneration")];
}

function duplicateLanguageHoleFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  const languageHole = choiceHoleByDraftPath(holes, "draft.languages");
  return [
    choiceFill(languageHole, ["Dwarvish", "Goblin"]),
    choiceFill(languageHole, ["Dwarvish", "Goblin"]),
  ];
}

function closedInitialProgressionHoleFills(): readonly CreationFill[] {
  return [progressionFill([authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)])];
}

function manifestChoiceFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
      ),
      ["perception", "survival"],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        "fighter_fighting_style",
        CLASS_FEATURE_FEAT_CHOICE_KEY,
      ),
      [PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        "fighter_weapon_mastery",
        WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
      ),
      FIGHTER_LEVEL_ONE_WEAPON_MASTERY_UNIT_IDS,
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_TOOL_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_TOOL_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        CLASS_EQUIPMENT_CHOICE_KEY,
      ),
      [PHASE1_CLASS_EQUIPMENT_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
        BACKGROUND_EQUIPMENT_CHOICE_KEY,
      ),
      [PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID],
    ),
  ];
}

function manifestPurchaseFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByUnit(
        holes,
        PHASE1_CLASS_FIGHTER_UNIT_ID,
        EQUIPMENT_PURCHASE_CHOICE_KEY,
      ),
      [
        PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        PHASE1_SHIELD_UNIT_ID,
      ],
    ),
  ];
}

function manifestLoadoutFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    choiceFill(
      choiceHoleByLoadout(
        holes,
        PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
        LOADOUT_ARMOR_SLOT,
      ),
      [PHASE1_LOADOUT_ARMOR_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByLoadout(holes, PHASE1_SHIELD_UNIT_ID, LOADOUT_SHIELD_SLOT),
      [PHASE1_LOADOUT_SHIELD_OPTION_ID],
    ),
    choiceFill(
      choiceHoleByLoadout(
        holes,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
        LOADOUT_WEAPON_SLOT,
      ),
      [PHASE1_LOADOUT_WEAPON_OPTION_ID],
    ),
  ];
}

function levelOneRogueExpertiseInitialManifestFills(
  holes: readonly CreationHole[],
): readonly CreationFill[] {
  return [
    progressionFill([authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID)]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.background"), [
      PHASE1_BACKGROUND_SOLDIER_UNIT_ID,
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.species"), [
      PHASE1_SPECIES_ORC_UNIT_ID,
    ]),
    standardArrayFill(holes, "draft.abilityScoreGeneration"),
    choiceFill(choiceHoleByDraftPath(holes, "draft.languages"), [
      "Dwarvish",
      "Goblin",
    ]),
    choiceFill(choiceHoleByDraftPath(holes, "draft.alignment"), [
      PHASE1_ALIGNMENT_OPTION_ID,
    ]),
  ];
}

function supportedRogueExpertiseFillForHole(hole: CreationHole): CreationFill {
  if (hole.kind === "progression") {
    return progressionFill([authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID)]);
  }
  if (hole.kind === "abilityScores") {
    return standardArrayFill([hole], "draft.abilityScoreGeneration");
  }
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY
  ) {
    // Item-bundle currency now opens this hole for Rogue. The first three
    // purchasable options exceed the 22 GP in the selected bundles, while a
    // quarterstaff is affordable and exercises the supported loadout route.
    return choiceFill(hole, [PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID]);
  }
  const preferredOptionIds = preferredRogueExpertiseOptionIds(hole);
  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for Rogue Expertise route hole ${hole.holeId}.`,
    );
  }
  const holeOptionIds = new Set(hole.options.map((option) => option.optionId));
  const supportedOptionIdSet = new Set(supportedOptionIds);
  const optionIds = (
    preferredOptionIds ?? hole.options.map((option) => option.optionId)
  )
    .filter((optionId) => holeOptionIds.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (optionIds.length < choiceCardinalityBounds(hole.cardinality).max) {
    throw new Error(
      `Not enough supported options for Rogue Expertise route hole ${hole.holeId}.`,
    );
  }
  return choiceFill(hole, optionIds);
}

function preferredRogueExpertiseOptionIds(
  hole: Extract<CreationHole, { readonly kind: "choice" }>,
): readonly CreationChoiceOptionId[] | undefined {
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.unitId === SRD_ROGUE_CLASS_UNIT_ID &&
    hole.source.choiceKey === CLASS_SKILL_PROFICIENCY_CHOICE_KEY
  ) {
    return LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES.map(creationChoiceOptionId);
  }
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.unitId === ROGUE_EXPERTISE_UNIT_ID &&
    hole.source.choiceKey === CLASS_FEATURE_PROFICIENCY_CHOICE_KEY
  ) {
    return LEVEL_ONE_ROGUE_EXPERTISE_SKILLS.map(creationChoiceOptionId);
  }
  if (
    hole.source.tag === "unitChoice" &&
    hole.source.unitId === ROGUE_WEAPON_MASTERY_UNIT_ID &&
    hole.source.choiceKey === WEAPON_MASTERY_OPTIONS_CHOICE_KEY
  ) {
    return LEVEL_ONE_ROGUE_WEAPON_MASTERY_UNIT_IDS.map(creationChoiceOptionId);
  }
  return undefined;
}

function levelOneRogueSkillProficiencyFill(
  holes: readonly CreationHole[],
): CreationFill {
  return choiceFill(
    choiceHoleByUnit(
      holes,
      SRD_ROGUE_CLASS_UNIT_ID,
      CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
    ),
    LEVEL_ONE_ROGUE_SKILL_PROFICIENCIES.map(creationChoiceOptionId),
  );
}

function choiceHoleByDraftPath(
  holes: readonly CreationHole[],
  path: Extract<CreationHole["source"], { readonly tag: "draft" }>["path"],
): Extract<CreationHole, { readonly kind: "choice" }> {
  return choiceHoleByPredicate(
    holes,
    (hole) => hole.source.tag === "draft" && hole.source.path === path,
    `draft path ${path}`,
  );
}

function choiceHoleByUnit(
  holes: readonly CreationHole[],
  unitId: string,
  choiceKey: UnitChoiceKey,
): Extract<CreationHole, { readonly kind: "choice" }> {
  return choiceHoleByPredicate(
    holes,
    (hole) =>
      hole.source.tag === "unitChoice" &&
      hole.source.unitId === unitId &&
      hole.source.choiceKey === choiceKey,
    `${unitId}/${choiceKey}`,
  );
}

function choiceHoleByLoadout(
  holes: readonly CreationHole[],
  equipmentUnitId: string,
  slot: LoadoutSlot,
): Extract<CreationHole, { readonly kind: "choice" }> {
  return choiceHoleByPredicate(
    holes,
    (hole) =>
      hole.source.tag === "loadout" &&
      hole.source.equipmentUnitId === equipmentUnitId &&
      hole.source.slot === slot,
    `${equipmentUnitId}/${slot}`,
  );
}

function choiceHoleByPredicate(
  holes: readonly CreationHole[],
  predicate: (
    hole: Extract<CreationHole, { readonly kind: "choice" }>,
  ) => boolean,
  label: string,
): Extract<CreationHole, { readonly kind: "choice" }> {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<CreationHole, { readonly kind: "choice" }> =>
      candidate.kind === "choice" && predicate(candidate),
  );
  if (hole === undefined) {
    throw new Error(
      `Expected reducer-discovered creation choice hole ${label}.`,
    );
  }
  return hole;
}

function choiceFill(
  hole: Extract<CreationHole, { readonly kind: "choice" }>,
  optionIds: readonly string[],
): CreationFill {
  return {
    kind: "choice",
    holeId: hole.holeId,
    optionIds: optionIds.map((optionId) =>
      creationChoiceOptionId(String(optionId)),
    ),
  };
}

function standardArrayFill(
  holes: readonly CreationHole[],
  path: Extract<CreationHole["source"], { readonly tag: "draft" }>["path"],
): CreationFill {
  const hole = holes.find(
    (
      candidate,
    ): candidate is Extract<CreationHole, { readonly kind: "abilityScores" }> =>
      candidate.kind === "abilityScores" &&
      candidate.source.tag === "draft" &&
      candidate.source.path === path,
  );
  if (hole === undefined) {
    throw new Error(`Expected reducer-discovered ability score hole ${path}.`);
  }
  const scores = abilityScoreAssignment({
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  });
  if (Result.isFailure(scores)) {
    throw new Error("Standard Array route MBT fixture must parse.");
  }
  return {
    kind: "abilityScores",
    holeId: hole.holeId,
    method: "standardArray",
    value: scores.success,
  };
}

function wrongKindAbilityScoreFill(): CreationFill {
  const scores = abilityScoreAssignment({
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  });
  if (Result.isFailure(scores)) {
    throw new Error("Wrong-kind ability score route MBT fixture must parse.");
  }
  return {
    kind: "abilityScores",
    holeId: creationHoleId("cc:draft:draft.progression.initial"),
    method: "standardArray",
    value: scores.success,
  };
}

function choiceFillForKnownProtocolLoadoutArmor(
  optionIds: readonly string[],
): CreationFill {
  const equipmentUnitId = loadoutEquipmentUnitId(
    authoredUnitId(PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID),
  );
  if (Result.isFailure(equipmentUnitId)) {
    throw new Error("Known route MBT loadout armor Unit id must parse.");
  }
  return {
    kind: "choice",
    holeId: creationHoleId(
      loadoutSourceHoleIdText({
        tag: "loadout",
        equipmentUnitId: equipmentUnitId.success,
        slot: "armor",
      }),
    ),
    optionIds: optionIds.map(creationChoiceOptionId),
  };
}

function projectMonkFocusAndUncannyMetabolismBuildFactsRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const projection = requireRight(
    characterBuildClassFeatureFactsProjectionWithRoute({
      build: classFeatureProjectionBuild({
        startingClass: "class_monk",
        totalLevel: 2,
      }),
      unitLibrary,
      route,
    }),
  );
  observeMonkFocusAndUncannyMetabolismBuildFacts(projection);
  return projection.route;
}

function projectSorcererFontAndMetamagicBuildFactsRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const projection = requireRight(
    characterBuildClassFeatureFactsProjectionWithRoute({
      build: classFeatureProjectionBuild({
        startingClass: "class_sorcerer",
        totalLevel: 2,
        features: [
          {
            kind: "selectedSorcererMetamagicOption",
            selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
            optionId: requireRight(
              sorcererMetamagicOptionId("sorcerer_empowered_spell"),
            ),
          },
          {
            kind: "selectedSorcererMetamagicOption",
            selectedFromUnitId: authoredUnitId("sorcerer_metamagic"),
            optionId: requireRight(
              sorcererMetamagicOptionId("sorcerer_heightened_spell"),
            ),
          },
        ],
      }),
      unitLibrary,
      route,
    }),
  );
  observeSorcererFontAndMetamagicBuildFacts(projection);
  return projection.route;
}

function observeMonkFocusAndUncannyMetabolismBuildFacts(
  projection: CharacterBuildClassFeatureFactsProjectionRoute<CharacterCreationRouteEvent>,
): void {
  const build = projection.build;
  const resource = requiredBuildResource(
    projection.facts.resources,
    "monk_monks_focus",
  );
  const focusFacts = requireDefined(
    projection.facts.monksFocus,
    "Expected Monk 2 build to project Monk's Focus facts.",
  );
  const uncannyFacts = requireDefined(
    projection.facts.monkUncannyMetabolism,
    "Expected Monk 2 build to project Uncanny Metabolism facts.",
  );

  expect(build.progression.startingClass).toBe(
    classUnitId(authoredUnitId("class_monk")),
  );
  expect(build.progression.advancements).toEqual([
    {
      classUnitId: classUnitId(authoredUnitId("class_monk")),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      constitutionModifierAtGain: 1,
    },
  ]);
  expect(resource.resource.kind).toBe("use_count");
  expect(focusFacts.focusPointUseCount).toMatchObject({
    maximum: 2,
    shortRestRefillsAll: true,
    longRestRefillsAll: true,
  });
  expect(uncannyFacts.focusRecovery.resourceUnitId).toBe(resource.unitId);
  expect(uncannyFacts.healing).toMatchObject({
    martialArtsDieSourceUnitId: "monk_martial_arts",
    martialArtsDie: { dice: 1, dieSize: 6 },
    monkLevelBonus: 2,
  });
}

function observeSorcererFontAndMetamagicBuildFacts(
  projection: CharacterBuildClassFeatureFactsProjectionRoute<CharacterCreationRouteEvent>,
): void {
  const build = projection.build;
  const resource = requiredBuildResource(
    projection.facts.resources,
    "sorcerer_font_of_magic",
  );
  const fontFacts = requireDefined(
    projection.facts.sorcererFontOfMagic,
    "Expected Sorcerer 2 build to project Font of Magic facts.",
  );
  const metamagicFacts = requireDefined(
    projection.facts.sorcererMetamagic,
    "Expected Sorcerer 2 build to project Metamagic facts.",
  );
  const empoweredSpell = requiredKnownMetamagicOption(
    metamagicFacts,
    "sorcerer_empowered_spell",
  );
  const heightenedSpell = requiredKnownMetamagicOption(
    metamagicFacts,
    "sorcerer_heightened_spell",
  );

  expect(build.progression.startingClass).toBe(
    classUnitId(authoredUnitId("class_sorcerer")),
  );
  expect(build.progression.advancements).toEqual([
    {
      classUnitId: classUnitId(authoredUnitId("class_sorcerer")),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      constitutionModifierAtGain: 1,
    },
  ]);
  expect(build.features).toHaveLength(2);
  expect(resource.resource.kind).toBe("point_pool");
  expect(fontFacts.sorceryPointPool).toMatchObject({
    maximum: 2,
    longRestRefillsAll: true,
  });
  expect(metamagicFacts.sorceryPointResource).toMatchObject({
    resourceUnitId: resource.unitId,
    poolId: "sorcery_points",
  });
  expect(metamagicFacts.choiceCount).toBe(2);
  expect(metamagicFacts.ownerClassLevel).toBe(2);
  expect(metamagicFacts.selectionRepeatability).toBe("unique");
  expect(metamagicFacts.spellUseLimit).toBe(
    "one_per_spell_unless_option_allows_stacking",
  );
  expect(metamagicFacts.knownOptions).toHaveLength(2);
  expect(empoweredSpell).toMatchObject({
    optionId: "sorcerer_empowered_spell",
    sorceryPointCost: 1,
    stackingMode: "can_combine_with_different_metamagic",
    effectKind: "damage_dice_reroll",
  });
  expect(heightenedSpell).toMatchObject({
    optionId: "sorcerer_heightened_spell",
    sorceryPointCost: 2,
    stackingMode: "one_per_spell",
    effectKind: "saving_throw_disadvantage",
  });
}

function classFeatureProjectionBuild(input: {
  readonly startingClass: string;
  readonly totalLevel: 1 | 2;
  readonly features?: CharacterBuild["features"];
}): CharacterBuildProjection {
  return {
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: Array.from({ length: input.totalLevel - 1 }, () => ({
        classUnitId: classUnitId(authoredUnitId(input.startingClass)),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireRight(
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
    features: input.features ?? [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function requiredBuildResource(
  resources: readonly CharacterBuildResource[],
  unitId: string,
): CharacterBuildResource {
  const resource = resources.find((candidate) => candidate.unitId === unitId);
  if (resource !== undefined) return resource;
  throw new Error(`Expected CharacterBuild resource ${unitId}.`);
}

function requireRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const left = result.failure;
  if (
    left !== null &&
    typeof left === "object" &&
    "message" in left &&
    typeof left.message === "string"
  ) {
    throw new Error(left.message);
  }
  throw new Error(JSON.stringify(left));
}

function requireDefined<T>(value: T | undefined, message: string): T {
  if (value !== undefined) return value;
  throw new Error(message);
}

function requiredKnownMetamagicOption(
  facts: CharacterBuildSorcererMetamagicFacts,
  optionId: string,
): CharacterBuildSorcererMetamagicFacts["knownOptions"][number] {
  const option = facts.knownOptions.find(
    (candidate) => candidate.optionId === optionId,
  );
  if (option !== undefined) return option;
  throw new Error(`Expected Metamagic option fact ${optionId}.`);
}

function retainSelectedReferenceRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  return selectedReferenceRetentionRoute(route).route;
}

function retainSelectedReferenceWithFactsRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  return selectedReferenceRetentionRoute(route, {
    recordRetentionFact: true,
  }).route;
}

function retainAndProjectSelectedReferenceRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const retained = selectedReferenceRetentionRoute(route);
  return characterBuildProjectionWithRoute(retained).route;
}

function projectSelectedReferenceRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const projection = requireRight(
    characterBuildClassFeatureFactsProjectionWithRoute({
      build: selectedReferenceFixtureBuild(),
      unitLibrary,
      route: retainSelectedReferenceRoute(route),
    }),
  );
  return projection.route;
}

function selectedReferenceRetentionRoute(
  route: readonly CharacterCreationRouteEvent[],
  options: { readonly recordRetentionFact: boolean } = {
    recordRetentionFact: false,
  },
): CharacterBuildSelectedReferenceRoute<CharacterCreationRouteEvent> {
  const build = selectedReferenceFixtureBuild();
  expect(characterBuildSelectedReferenceCount(build)).toBe(1);
  const retained = requireRight(
    characterBuildSelectedReferencesWithRoute({
      build,
      route,
    }),
  );
  if (!options.recordRetentionFact) return retained;
  return recordCharacterBuildSelectedReferenceRetentionWithRoute(retained);
}

function retainLevelOneRogueExpertiseSelectedReferenceRoute(): readonly CharacterCreationRouteEvent[] {
  const replay = levelOneRogueExpertisePublicCreationReplay();
  const proficiencies = requireRight(
    characterBuildProficiencies(replay.build, unitLibrary),
  );
  const unitRefIds = characterBuildUnitRefs(replay.build, unitLibrary).map(
    (ref) => ref.unitId,
  );

  expect(replay.build.progression).toEqual({
    startingClass: classUnitId(authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID)),
    advancements: [],
  });
  expect(proficiencies.expertise).toEqual(LEVEL_ONE_ROGUE_EXPERTISE_SKILLS);
  for (const skill of LEVEL_ONE_ROGUE_EXPERTISE_SKILLS) {
    expect(proficiencies.skills).toContain(skill);
  }
  expect(unitRefIds).toContain(ROGUE_EXPERTISE_UNIT_ID);
  expect(characterBuildSelectedReferenceCount(replay.build)).toBe(
    LEVEL_ONE_ROGUE_SELECTED_REFERENCE_COUNT,
  );

  return requireRight(
    characterBuildSelectedReferencesWithRoute({
      build: replay.build,
      route: replay.route,
    }),
  ).route;
}

function createRogueExpertiseReducerRouteDriver() {
  return defineDriver(rogueExpertiseRouteDriverSchema, () => {
    let route = levelOneRogueExpertisePublicCreationReplay().route;
    return {
      init: () => {
        route = levelOneRogueExpertisePublicCreationReplay().route;
      },
      doSelectLevelOneOwnedSkillExpertise: () => {
        route = retainLevelOneRogueExpertiseSelectedReferenceRoute();
      },
      getState: (): RouteProjection => ({ route }),
    };
  });
}

function levelOneRogueExpertisePublicCreationReplay(): {
  readonly build: CharacterBuild;
  readonly route: readonly CharacterCreationRouteEvent[];
} {
  const session = createRouteReducerSession("cc:route-rogue-expertise");
  submitCreationFillBatch(session, {
    fills: levelOneRogueExpertiseInitialManifestFills(session.holes),
    owner: "characterDraft",
  });
  submitCreationFillBatch(session, {
    fills: [levelOneRogueSkillProficiencyFill(session.holes)],
    owner: "characterDraft",
  });

  for (const owner of [
    "creationSupportProfileAdmission",
    "creationSupportProfileAdmission",
    "characterDraft",
  ] as const satisfies readonly CharacterCreationRouteOwner[]) {
    submitCreationFillBatch(session, {
      fills: session.holes.map(supportedRogueExpertiseFillForHole),
      owner,
    });
  }

  const finalization = finalizeRuntimeCharacterDraft({
    draft: session.draft,
    unitLibrary,
  });
  if (finalization.tag !== "ready") {
    throw new Error(
      `Expected Rogue Expertise route draft to finalize, received ${finalization.tag}.`,
    );
  }
  session.route = [
    ...session.route,
    projectCharacterBuildFacts({
      subject: "buildProjection",
      owner: "characterBuild",
    }),
    recordCreationFacts({
      subject: "buildProjection",
      facts: ["buildProjectionInput", "hitPointMaximumBuildInput"],
      owner: "characterBuild",
    }),
    finalizeCharacterDraft({
      subject: "finalization",
      owner: "characterBuild",
    }),
  ];
  return {
    build: finalization.build,
    route: session.route,
  };
}

function selectedReferenceFixtureBuild(): CharacterBuildProjection {
  return fightingStyleSelectedReferenceFixtureBuild(
    PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID,
  );
}

function fightingStyleSelectedReferenceFixtureBuild(
  selectedFeatUnitId: string,
): CharacterBuildProjection {
  return classFeatureProjectionBuild({
    startingClass: "class_fighter",
    totalLevel: 1,
    features: [fightingStyleSelectedReferenceFeature(selectedFeatUnitId)],
  });
}

function projectSelectedReferenceWithFactsRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  return projectSelectedReferenceRoute(route);
}

function fighterLevelOneFightingStyleReplacementFixtureBuild(
  selectedFeatUnitId: string,
): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: "cc:route-fighter-style-replacement",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID),
      1,
    ),
    fixtureOptionIds: (source) => {
      if (source.unitId === FIGHTER_FIGHTING_STYLE_UNIT_ID) {
        return [creationChoiceOptionId(selectedFeatUnitId)];
      }
      if (source.unitId === FIGHTER_WEAPON_MASTERY_UNIT_ID) {
        return FIGHTER_LEVEL_ONE_WEAPON_MASTERY_UNIT_IDS.map(
          creationChoiceOptionId,
        );
      }
      return undefined;
    },
  });
  return requireReadyFixtureBuild(draft);
}

function fightingStyleSelectedReferenceFeature(
  selectedFeatUnitId: string,
): SelectedClassChoiceFeature {
  return {
    kind: "selectedClassChoice",
    selectedFromUnitId: authoredUnitId(FIGHTER_FIGHTING_STYLE_UNIT_ID),
    unitId: authoredUnitId(selectedFeatUnitId),
  };
}

function selectedClassChoiceFeaturesFor(
  build: CharacterBuild,
  selectedFromUnitId: string,
): readonly SelectedClassChoiceFeature[] {
  return build.features.filter(
    (feature): feature is SelectedClassChoiceFeature =>
      feature.kind === "selectedClassChoice" &&
      feature.selectedFromUnitId === selectedFromUnitId,
  );
}

function replaceFighterFightingStyleSelectedReferenceRoute(input: {
  readonly initialFeatUnitId: string;
  readonly selectedFeatUnitId: string;
}): (
  route: readonly CharacterCreationRouteEvent[],
) => readonly CharacterCreationRouteEvent[] {
  return (route) => {
    const levelGain = requireRight(
      fighterLevelGainWithFightingStyleReplacement({
        unitLibrary,
        classUnitId: classUnitId(authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        selectedFeatUnitId: authoredUnitId(input.selectedFeatUnitId),
      }),
    );
    const replacement = requireRight(
      advanceCharacterBuildFightingStyleReplacementWithRoute({
        build: fighterLevelOneFightingStyleReplacementFixtureBuild(
          input.initialFeatUnitId,
        ),
        unitLibrary,
        levelGain,
        route,
      }),
    );
    const retained = requireRight(
      characterBuildSelectedReferencesWithRoute({
        build: replacement.build,
        route: replacement.route,
      }),
    );
    expect(
      selectedClassChoiceFeaturesFor(
        replacement.build,
        FIGHTER_FIGHTING_STYLE_UNIT_ID,
      ),
    ).toEqual([
      fightingStyleSelectedReferenceFeature(input.selectedFeatUnitId),
    ]);
    expect(
      selectedClassChoiceFeaturesFor(
        replacement.build,
        FIGHTER_WEAPON_MASTERY_UNIT_ID,
      ).map((feature) => feature.unitId),
    ).toEqual(FIGHTER_LEVEL_ONE_WEAPON_MASTERY_UNIT_IDS);
    expect(replacement.build.progression.advancements).toEqual([
      {
        classUnitId: classUnitId(authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      },
    ]);
    expect(characterBuildSelectedReferenceCount(replacement.build)).toBe(
      FIGHTER_LEVEL_ONE_SELECTED_REFERENCE_COUNT,
    );
    return characterBuildProjectionWithRoute(retained).route;
  };
}

function retainAndProjectWarlockLevelOneInvocationRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const build = warlockLevelOneInvocationBuild();
  expect(selectedWarlockInvocationCount(build)).toBe(1);
  expect(characterBuildSelectedReferenceCount(build)).toBe(5);
  const retained = requireRight(
    characterBuildSelectedReferencesWithRoute({
      build,
      route,
    }),
  );
  return characterBuildProjectionWithRoute(retained).route;
}

function warlockLevelGainSelectedReferenceRoute(
  levelGain: CharacterBuildWarlockLevelGain,
  build: CharacterBuild = warlockLevelOneInvocationBuild(),
): (
  route: readonly CharacterCreationRouteEvent[],
) => readonly CharacterCreationRouteEvent[] {
  return (route) => {
    const advanced = requireRight(
      applyCharacterBuildWarlockLevelGainWithRoute({
        build,
        unitLibrary,
        levelGain,
        route,
      }),
    );
    if (advanced.tag !== "accepted") {
      throw new Error(
        `Expected accepted Warlock level gain route, received ${advanced.issue.code}.`,
      );
    }
    const retained = requireRight(
      characterBuildSelectedReferencesWithRoute({
        build: advanced.build,
        route: advanced.route,
      }),
    );
    expect(selectedWarlockInvocationCount(advanced.build)).toBe(3);
    return characterBuildProjectionWithRoute(retained).route;
  };
}

function rejectedPrerequisiteRetainedInvocationReplacementRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const rejected = requireRight(
    applyCharacterBuildWarlockLevelGainWithRoute({
      build: warlockLevelFiveThirstingBladeBuild(),
      unitLibrary,
      levelGain: levelSixLockedInvocationReplacement(),
      route,
    }),
  );
  if (rejected.tag !== "rejected") {
    throw new Error(
      "Expected locked Eldritch Invocation replacement rejection.",
    );
  }
  expect(rejected.issue.code).toBe("lockedEldritchInvocationReplacement");
  expect(selectedWarlockInvocationCount(rejected.build)).toBe(5);
  return rejected.route;
}

function rejectedDuplicateInvocationSelectionsRoute(
  route: readonly CharacterCreationRouteEvent[],
): readonly CharacterCreationRouteEvent[] {
  const build = warlockLevelOneInvocationBuild({
    cantrips: [ELDRITCH_BLAST_CANTRIP_UNIT_ID, POISON_SPRAY_CANTRIP_UNIT_ID],
  });
  const duplicateNonRepeatable = requireRight(
    applyCharacterBuildWarlockLevelGainWithRoute({
      build,
      unitLibrary,
      levelGain: levelTwoDuplicateNonRepeatableInvocations(),
      route,
    }),
  );
  if (duplicateNonRepeatable.tag !== "rejected") {
    throw new Error("Expected duplicate non-repeatable invocation rejection.");
  }
  expect(duplicateNonRepeatable.issue.code).toBe(
    "duplicateEldritchInvocationSelection",
  );

  const duplicateRepeatable = requireRight(
    applyCharacterBuildWarlockLevelGainWithRoute({
      build,
      unitLibrary,
      levelGain: levelTwoDuplicateRepeatableInvocations(),
      route,
    }),
  );
  if (duplicateRepeatable.tag !== "rejected") {
    throw new Error("Expected duplicate repeatable invocation rejection.");
  }
  expect(duplicateRepeatable.issue.code).toBe(
    "duplicateEldritchInvocationSelection",
  );
  expect(selectedWarlockInvocationCount(duplicateRepeatable.build)).toBe(1);
  return duplicateRepeatable.route;
}

function warlockLevelOneInvocationBuild(
  input: {
    readonly cantrips?: readonly string[];
    readonly preparedSpells?: readonly string[];
  } = {},
): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: "cc:route-warlock-invocations",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId(WARLOCK_CLASS_UNIT_ID),
      1,
    ),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === CLASS_CANTRIP_CHOICE_KEY) {
        return (
          input.cantrips ?? [ELDRITCH_BLAST_CANTRIP_UNIT_ID, "prestidigitation"]
        ).map(creationChoiceOptionId);
      }
      if (source.choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY) {
        return (input.preparedSpells ?? ["charm_person", "hex"]).map(
          creationChoiceOptionId,
        );
      }
      if (source.choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY) {
        return [creationChoiceOptionId(ARMOR_OF_SHADOWS_INVOCATION_ID)];
      }
      return undefined;
    },
  });
  return requireReadyFixtureBuild(draft);
}

function levelTwoNonRepeatableInvocationBuild(): CharacterBuild {
  return acceptedWarlockLevelGainBuild({
    build: warlockLevelOneInvocationBuild(),
    levelGain: levelTwoInvocationGain(),
  });
}

function levelTwoRepeatableInvocationBuild(): CharacterBuild {
  return acceptedWarlockLevelGainBuild({
    build: warlockLevelOneInvocationBuild({
      cantrips: [ELDRITCH_BLAST_CANTRIP_UNIT_ID, POISON_SPRAY_CANTRIP_UNIT_ID],
    }),
    levelGain: levelTwoRepeatableInvocationGain(),
  });
}

function warlockLevelFiveThirstingBladeBuild(): CharacterBuild {
  const levelGains = [
    parsedWarlockLevelGain({
      gainedPreparedSpells: ["bane"],
      gainedChoices: warlockFiendPatronGain,
      gainedInvocations: [],
    }),
    parsedWarlockLevelGain({
      gainedCantrips: [POISON_SPRAY_CANTRIP_UNIT_ID],
      gainedPreparedSpells: ["detect_magic"],
      gainedChoices: [
        {
          kind: "feat",
          featureUnitId: authoredUnitId("warlock_ability_score_improvement_l4"),
          grantLevel: characterClassLevel(4),
          selectedFeatUnitId: authoredUnitId("feat_ability_score_improvement"),
          abilityScoreIncreaseOptionId: creationChoiceOptionId(
            "ability_score:con:+2:max20",
          ),
        },
      ],
      gainedInvocations: [],
    }),
    parsedWarlockLevelGain({
      gainedPreparedSpells: ["expeditious_retreat"],
      gainedInvocations: [
        nonRepeatableInvocation(THIRSTING_BLADE_INVOCATION_ID),
        nonRepeatableInvocation(ELDRITCH_MIND_INVOCATION_ID),
      ],
    }),
  ];
  return levelGains.reduce(
    (build, levelGain) => acceptedWarlockLevelGainBuild({ build, levelGain }),
    levelTwoNonRepeatableInvocationBuild(),
  );
}

function acceptedWarlockLevelGainBuild(input: {
  readonly build: CharacterBuild;
  readonly levelGain: CharacterBuildWarlockLevelGain;
}): CharacterBuild {
  const advanced = requireRight(
    applyCharacterBuildWarlockLevelGainWithRoute({
      build: input.build,
      unitLibrary,
      levelGain: input.levelGain,
      route: [],
    }),
  );
  if (advanced.tag !== "accepted") {
    throw new Error(
      `Expected accepted Warlock level gain fixture, received ${advanced.issue.code}.`,
    );
  }
  return advanced.build;
}

function requireReadyFixtureBuild(draft: CharacterDraft): CharacterBuild {
  const finalized = finalizeRuntimeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected route fixture to finalize: ${JSON.stringify(finalized)}`,
    );
  }
  return finalized.build;
}

function levelTwoInvocationGain(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["hellish_rebuke"],
    gainedInvocations: [
      nonRepeatableInvocation(PACT_OF_THE_BLADE_INVOCATION_ID),
      nonRepeatableInvocation(DEVILS_SIGHT_INVOCATION_ID),
    ],
  });
}

function levelTwoRepeatableInvocationGain(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["hellish_rebuke"],
    gainedInvocations: [
      repeatableInvocation(
        REPELLING_BLAST_INVOCATION_ID,
        ELDRITCH_BLAST_CHOICE,
      ),
      repeatableInvocation(REPELLING_BLAST_INVOCATION_ID, POISON_SPRAY_CHOICE),
    ],
  });
}

const warlockFiendPatronGain = [
  {
    kind: "unitChoice",
    featureUnitId: authoredUnitId(WARLOCK_CLASS_UNIT_ID),
    choiceKey: "class_subclass_choice",
    optionIds: [creationChoiceOptionId("subclass_warlock_fiend_patron")],
  },
] as const satisfies NonNullable<CharacterBuildClassLevelGain["gainedChoices"]>;

function levelThreeNonRepeatableInvocationReplacement(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["mirror_image"],
    gainedChoices: warlockFiendPatronGain,
    gainedInvocations: [],
    replacement: {
      replaceInvocation: nonRepeatableInvocation(
        ARMOR_OF_SHADOWS_INVOCATION_ID,
      ),
      selectedInvocation: nonRepeatableInvocation(ELDRITCH_MIND_INVOCATION_ID),
    },
  });
}

function levelThreeRepeatableInvocationReplacement(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["mirror_image"],
    gainedChoices: warlockFiendPatronGain,
    gainedInvocations: [],
    replacement: {
      replaceInvocation: repeatableInvocation(
        REPELLING_BLAST_INVOCATION_ID,
        ELDRITCH_BLAST_CHOICE,
      ),
      selectedInvocation: nonRepeatableInvocation(DEVILS_SIGHT_INVOCATION_ID),
    },
  });
}

function levelSixLockedInvocationReplacement(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["hideous_laughter"],
    gainedInvocations: [],
    replacement: {
      replaceInvocation: nonRepeatableInvocation(
        PACT_OF_THE_BLADE_INVOCATION_ID,
      ),
      selectedInvocation: nonRepeatableInvocation(
        PACT_OF_THE_CHAIN_INVOCATION_ID,
      ),
    },
  });
}

function levelTwoDuplicateNonRepeatableInvocations(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["hellish_rebuke"],
    gainedInvocations: [
      nonRepeatableInvocation(ARMOR_OF_SHADOWS_INVOCATION_ID),
      nonRepeatableInvocation(DEVILS_SIGHT_INVOCATION_ID),
    ],
  });
}

function levelTwoDuplicateRepeatableInvocations(): CharacterBuildWarlockLevelGain {
  return parsedWarlockLevelGain({
    gainedPreparedSpells: ["hellish_rebuke"],
    gainedInvocations: [
      repeatableInvocation(
        REPELLING_BLAST_INVOCATION_ID,
        ELDRITCH_BLAST_CHOICE,
      ),
      repeatableInvocation(
        REPELLING_BLAST_INVOCATION_ID,
        ELDRITCH_BLAST_CHOICE,
      ),
    ],
  });
}

function parsedWarlockLevelGain(input: {
  readonly gainedChoices?: CharacterBuildClassLevelGain["gainedChoices"];
  readonly gainedCantrips?: readonly string[];
  readonly gainedPreparedSpells: readonly string[];
  readonly gainedInvocations: readonly CharacterBuildWarlockEldritchInvocationSelectionInput[];
  readonly replacement?: {
    readonly replaceInvocation: CharacterBuildWarlockEldritchInvocationSelectionInput;
    readonly selectedInvocation: CharacterBuildWarlockEldritchInvocationSelectionInput;
  };
}): Extract<CharacterBuildClassLevelGain, { tag: "warlockLevelGain" }> {
  const gain = requireRight(
    warlockLevelGain({
      unitLibrary,
      classUnitId: classUnitId(authoredUnitId(WARLOCK_CLASS_UNIT_ID)),
      hitPointRule: { tag: "fixedHigherLevelGain" },
      pactMagic: {
        gainedCantrips: (input.gainedCantrips ?? []).map(authoredUnitId),
        gainedPreparedSpells: input.gainedPreparedSpells.map(authoredUnitId),
      },
      gainedInvocations: input.gainedInvocations,
      ...(input.replacement === undefined
        ? {}
        : { replacement: input.replacement }),
    }),
  );
  return input.gainedChoices === undefined
    ? gain
    : { ...gain, gainedChoices: input.gainedChoices };
}

function nonRepeatableInvocation(
  invocationId: ReturnType<typeof eldritchInvocationId>,
): CharacterBuildWarlockEldritchInvocationSelectionInput {
  return {
    kind: "nonRepeatable",
    invocationId,
  };
}

function repeatableInvocation(
  invocationId: ReturnType<typeof eldritchInvocationId>,
  repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice,
): CharacterBuildWarlockEldritchInvocationSelectionInput {
  return {
    kind: "repeatable",
    invocationId,
    repeatableChoice,
  };
}

function selectedWarlockInvocationCount(build: CharacterBuild): number {
  return build.features.filter(
    (feature) =>
      feature.kind === "selectedEldritchInvocation" &&
      feature.selectedFromUnitId === WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID,
  ).length;
}

function createCharacterDraft(
  owner: CharacterCreationRouteOwner,
): CharacterCreationRouteEvent {
  return { kind: "createCharacterDraft", owner };
}

function discoverCreationHoles(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly holes: readonly CharacterCreationRouteHole[];
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "discoverCreationHoles",
    subject: input.subject,
    holes: uniqueSorted(input.holes),
    owner: input.owner,
  };
}

function applyCreationFillBatch(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly fills: readonly CharacterCreationRouteFill[];
  readonly holes: readonly CharacterCreationRouteHole[];
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "applyCreationFillBatch",
    subject: input.subject,
    fills: uniqueSorted(input.fills),
    holes: uniqueSorted(input.holes),
    owner: input.owner,
  };
}

function retainCreationSelectedReferences(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "retainCreationSelectedReferences",
    subject: input.subject,
    owner: input.owner,
  };
}

function projectCharacterBuildFacts(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "projectCharacterBuildFacts",
    subject: input.subject,
    owner: input.owner,
  };
}

function recordCreationFacts(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly facts: readonly CharacterCreationRouteFact[];
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "recordCreationFacts",
    subject: input.subject,
    facts: uniqueSorted(input.facts),
    owner: input.owner,
  };
}

function finalizeCharacterDraft(input: {
  readonly subject: CharacterCreationRouteSubject;
  readonly owner: CharacterCreationRouteOwner;
}): CharacterCreationRouteEvent {
  return {
    kind: "finalizeCharacterDraft",
    subject: input.subject,
    owner: input.owner,
  };
}

async function runRouteMbt<Actions extends SimpleActionMap>(input: {
  readonly specFileName: string;
  readonly step?: string;
  readonly driver: () => SimpleDriver<RouteProjection, Actions>;
  readonly maxSteps: number;
  readonly minimumSamples?: number;
  readonly everyTraceTakesAllSteps?: boolean;
}): Promise<void> {
  await runMbt({
    spec: mbtSpecPath(import.meta.dirname, input.specFileName),
    init: "init",
    step: input.step ?? "step",
    driver: input.driver,
    maxSteps: input.maxSteps,
    minimumSamples: input.minimumSamples,
    everyTraceTakesAllSteps: input.everyTraceTakesAllSteps ?? false,
    stateCheck: routeStateCheck,
  });
}

function normalizeCharacterCreationRouteQuintState(
  raw: unknown,
): RouteProjection {
  const root = quintStateRecord(raw);
  const state = Object.hasOwn(root, "qState")
    ? quintRecordField(root, "qState")
    : root;
  return {
    route: decodeCharacterCreationRoute(quintField(state, "qRoute")),
  };
}

function decodeCharacterCreationRoute(
  raw: unknown,
): readonly CharacterCreationRouteEvent[] {
  return quintList(raw, "qRoute").map(decodeCharacterCreationRouteEvent);
}

function decodeCharacterCreationRouteEvent(
  raw: unknown,
): CharacterCreationRouteEvent {
  const tag = quintVariantTag(raw, "qRoute[]");
  if (tag === "RouteCreateCharacterDraft") {
    const payload = routePayload(raw, tag);
    return createCharacterDraft(routeOwner(quintField(payload, "owner")));
  }
  if (tag === "RouteDiscoverCreationHoles") {
    const payload = routePayload(raw, tag);
    return discoverCreationHoles({
      subject: routeSubject(quintField(payload, "subject")),
      holes: routeHoles(quintField(payload, "holes")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  if (tag === "RouteApplyCreationFillBatch") {
    const payload = routePayload(raw, tag);
    return applyCreationFillBatch({
      subject: routeSubject(quintField(payload, "subject")),
      fills: routeFills(quintField(payload, "fills")),
      holes: routeHoles(quintField(payload, "holes")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  if (tag === "RouteRetainCreationSelectedReferences") {
    const payload = routePayload(raw, tag);
    return retainCreationSelectedReferences({
      subject: routeSubject(quintField(payload, "subject")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  if (tag === "RouteProjectCharacterBuildFacts") {
    const payload = routePayload(raw, tag);
    return projectCharacterBuildFacts({
      subject: routeSubject(quintField(payload, "subject")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  if (tag === "RouteRecordCreationFacts") {
    const payload = routePayload(raw, tag);
    return recordCreationFacts({
      subject: routeSubject(quintField(payload, "subject")),
      facts: routeFacts(quintField(payload, "facts")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  if (tag === "RouteFinalizeCharacterDraft") {
    const payload = routePayload(raw, tag);
    return finalizeCharacterDraft({
      subject: routeSubject(quintField(payload, "subject")),
      owner: routeOwner(quintField(payload, "owner")),
    });
  }
  throw new Error(`Unknown character-creation route event: ${tag}.`);
}

function routePayload(
  raw: unknown,
  expectedTag: string,
): Readonly<Record<string, unknown>> {
  const value = quintVariantValue(raw, expectedTag, "qRoute[]");
  if (isRecord(value)) return value;
  throw new Error(`Expected character-creation route ${expectedTag} payload.`);
}

function routeSubject(raw: unknown): CharacterCreationRouteSubject {
  return mappedVariant(raw, SUBJECT_BY_TAG, "character-creation route subject");
}

function routeOwner(raw: unknown): CharacterCreationRouteOwner {
  return mappedVariant(raw, OWNER_BY_TAG, "character-creation route owner");
}

function routeFact(raw: unknown): CharacterCreationRouteFact {
  return mappedVariant(raw, FACT_BY_TAG, "character-creation route fact");
}

function routeFacts(raw: unknown): readonly CharacterCreationRouteFact[] {
  return uniqueSorted(quintSet(raw, "qRoute[].facts").map(routeFact));
}

function routeHole(raw: unknown): CharacterCreationRouteHole {
  return mappedVariant(raw, HOLE_BY_TAG, "character-creation route hole");
}

function routeHoles(raw: unknown): readonly CharacterCreationRouteHole[] {
  return uniqueSorted(quintSet(raw, "qRoute[].holes").map(routeHole));
}

function routeFill(raw: unknown): CharacterCreationRouteFill {
  return mappedVariant(raw, FILL_BY_TAG, "character-creation route fill");
}

function routeFills(raw: unknown): readonly CharacterCreationRouteFill[] {
  return uniqueSorted(quintSet(raw, "qRoute[].fills").map(routeFill));
}

function mappedVariant<
  const Value extends string,
  const Mapping extends Readonly<Record<string, Value>>,
>(raw: unknown, mapping: Mapping, label: string): Value {
  const tag = quintVariantTag(raw, label);
  if (hasOwnKey(mapping, tag)) {
    return mapping[tag];
  }
  throw new Error(`Unknown ${label}: ${tag}.`);
}

function hasOwnKey<T extends object>(
  value: T,
  key: PropertyKey,
): key is keyof T {
  return Object.hasOwn(value, key);
}

function quintStateRecord(raw: unknown): Readonly<Record<string, unknown>> {
  if (isRecord(raw)) return raw;
  throw new Error("Expected Quint state to be an object.");
}

function quintField(
  state: Readonly<Record<string, unknown>>,
  field: string,
): unknown {
  if (Object.hasOwn(state, field)) return state[field];
  throw new Error(`Expected Quint state field ${field}.`);
}

function quintRecordField(
  state: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = quintField(state, field);
  if (isRecord(value)) return value;
  throw new Error(`Expected Quint state field ${field} to be a record.`);
}

function quintList(raw: unknown, field: string): readonly unknown[] {
  if (Array.isArray(raw)) return raw;
  throw new Error(`Expected Quint list field ${field}.`);
}

function quintSet(raw: unknown, field: string): readonly unknown[] {
  if (raw instanceof Set) return [...raw];
  throw new Error(`Expected Quint set field ${field}.`);
}

function quintVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (isRecord(raw) && typeof raw["tag"] === "string") return raw["tag"];
  throw new Error(`Expected Quint variant tag field ${field}.`);
}

function quintVariantValue(
  raw: unknown,
  expectedTag: string,
  field: string,
): unknown {
  if (
    isRecord(raw) &&
    raw["tag"] === expectedTag &&
    Object.hasOwn(raw, "value")
  ) {
    return raw["value"];
  }
  throw new Error(
    `Expected Quint ${expectedTag} variant value field ${field}.`,
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function uniqueSorted<const Value extends string>(
  values: readonly Value[],
): readonly Value[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}
