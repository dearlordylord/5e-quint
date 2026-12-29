// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1D2-WARLOCK-ELDRITCH-INVOCATIONS warlock_eldritch_invocations
// UNIT-IDENTITY-REPLAY: L1D2-WARLOCK-ELDRITCH-INVOCATIONS warlock_eldritch_invocations doSelectLevelOneArmorOfShadows doCreateLevelTwoWithRepeatableInvocations doGainLevelTwoInvocations doReplaceArmorWithEldritchMindOnWarlockLevelGain doReplaceRepeatableInvocationByChoice doRejectPrerequisiteRetainedInvocationReplacement doRejectDuplicateInvocationSelections
// KERNEL-COVERAGE: parity-witness CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION CREATION.ELDRITCH_INVOCATION.CHOICE_LIFECYCLE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.warlock-pact-magic-advancement character-creation.eldritch-invocation-choice
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { AbilityScoreAssignment as RawAbilityScoreAssignment } from "@dnd/shared-algebras/ability-score-algebra";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  abilityScoreAssignment,
  advanceCharacterBuildClassLevel,
  characterBuildUnitRefs,
  characterClassLevel,
  characterDraftId,
  choiceCardinalityBounds,
  classUnitIdFromUnitId,
  computeTotalLevel,
  createCharacterDraft,
  creationChoiceOptionId,
  discoverCreationHoles,
  eldritchInvocationId,
  fillCreationHoles,
  finalizeCharacterDraft,
  warlockLevelGain,
  type AbilityScoreAssignment,
  type CharacterBuild,
  type CharacterBuildEldritchInvocationRepeatableChoice,
  type CharacterBuildWarlockEldritchInvocationSelectionInput,
  type CharacterBuildWarlockPactMagicLevelGain,
  type CharacterDraft,
  type CharacterProgression,
  type CreationBatchFillResult,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationHole,
  type EldritchInvocationId,
  type UnitChoiceKey,
} from "./index.ts";
import { progressionClassPath } from "./character-progression-types.ts";
import {
  progressionFill,
  testProgression,
} from "./supported-progression-fill.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { supportedHoleOptionIds } from "./support-gates.ts";
import { soldierBackgroundFixtureOptionIds } from "./background-fixture.test-support.ts";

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
const LEVEL_ONE_CANTRIP_UNIT_IDS = [
  authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
  authoredUnitId("minor_illusion"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const LEVEL_ONE_PREPARED_SPELL_UNIT_IDS = [
  authoredUnitId("charm_person"),
  authoredUnitId("hellish_rebuke"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
type WarlockCreation = {
  readonly level: number;
  readonly cantripIds: readonly UnitRecord["id"][];
  readonly preparedSpellIds: readonly UnitRecord["id"][];
  readonly invocationOptionIds: readonly string[];
};
const LEVEL_ONE_CREATION: WarlockCreation = {
  level: 1,
  cantripIds: LEVEL_ONE_CANTRIP_UNIT_IDS,
  preparedSpellIds: LEVEL_ONE_PREPARED_SPELL_UNIT_IDS,
  invocationOptionIds: [ARMOR_OF_SHADOWS_INVOCATION_ID],
};
const WARLOCK_FIXTURE_PURCHASE_UNIT_IDS = [
  authoredUnitId("weapon_quarterstaff"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
const ELDRITCH_BLAST_CHOICE = {
  kind: "knownWarlockCantrip",
  cantripId: authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
} as const satisfies CharacterBuildEldritchInvocationRepeatableChoice;
const POISON_SPRAY_CHOICE = {
  kind: "knownWarlockCantrip",
  cantripId: authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
} as const satisfies CharacterBuildEldritchInvocationRepeatableChoice;

type WarlockInvocationSelectedIdentityResult =
  | "init"
  | "levelOneSelected"
  | "levelTwoCreated"
  | "levelTwoGained"
  | "nonRepeatableReplaced"
  | "repeatableReplaced"
  | "lockedReplacementRejected"
  | "duplicateSelectionRejected";
type ChoiceCreationHole = Extract<CreationHole, { readonly kind: "choice" }>;
type SelectedEldritchInvocationFeature = Extract<
  CharacterBuild["features"][number],
  { readonly kind: "selectedEldritchInvocation" }
>;
type PreferredOptionIdsBySource = Readonly<
  Record<string, readonly CreationChoiceOptionId[]>
>;
type WarlockInvocationFacts = {
  readonly selectedInvocationCount: number;
  readonly selectedClassChoiceFeatureRefCount: number;
  readonly warlockInvocationsUnitRefPresent: boolean;
  readonly armorOfShadowsInvocationPresent: boolean;
  readonly pactBladeInvocationPresent: boolean;
  readonly devilsSightInvocationPresent: boolean;
  readonly eldritchMindInvocationPresent: boolean;
  readonly thirstingBladeInvocationPresent: boolean;
  readonly repellingBlastEldritchBlastPresent: boolean;
  readonly repellingBlastPoisonSprayPresent: boolean;
  readonly armorOfShadowsUnitRefPresent: boolean;
  readonly pactMagicCantripCount: number;
  readonly pactMagicPreparedSpellCount: number;
  readonly pactMagicSlotCount: number;
  readonly pactMagicSlotLevel: number;
  readonly totalLevel: number;
};
type WarlockInvocationIssueFlags = {
  readonly lockedReplacementRejected: boolean;
  readonly duplicateNonRepeatableRejected: boolean;
  readonly duplicateRepeatableChoiceRejected: boolean;
};
type WarlockEldritchInvocationsSelectedIdentityAction =
  keyof typeof warlockEldritchInvocationsSelectedIdentityActions;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly WarlockEldritchInvocationsSelectedIdentityAction[];
  readonly expected: WarlockEldritchInvocationsSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "L1D2-WARLOCK-ELDRITCH-INVOCATIONS";
  readonly unitId: typeof WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID;
  readonly actions: readonly WarlockEldritchInvocationsSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const warlockEldritchInvocationsSelectedIdentityActions = {
  doSelectLevelOneArmorOfShadows: levelOneArmorOfShadowsProjection,
  doCreateLevelTwoWithRepeatableInvocations: levelTwoCreationProjection,
  doGainLevelTwoInvocations: levelTwoInvocationGainProjection,
  doReplaceArmorWithEldritchMindOnWarlockLevelGain:
    nonRepeatableReplacementProjection,
  doReplaceRepeatableInvocationByChoice: repeatableReplacementProjection,
  doRejectPrerequisiteRetainedInvocationReplacement:
    lockedReplacementRejectedProjection,
  doRejectDuplicateInvocationSelections: duplicateSelectionRejectedProjection,
};

const NO_REJECTED_INVOCATION_LIFECYCLE = {
  lockedReplacementRejected: false,
  duplicateNonRepeatableRejected: false,
  duplicateRepeatableChoiceRejected: false,
} as const satisfies WarlockInvocationIssueFlags;
type WarlockEldritchInvocationsSelectedIdentityProjection = {
  readonly outcome: string;
  readonly selectedFromUnitId: string;
  readonly selectedClassChoiceFeatureRefCount: number;
  readonly warlockInvocationsUnitRefPresent: boolean;
  readonly armorOfShadowsUnitRefPresent: boolean;
  readonly selectedInvocationCount: number;
  readonly armorOfShadowsInvocationPresent: boolean;
  readonly pactBladeInvocationPresent: boolean;
  readonly thirstingBladeInvocationPresent: boolean;
  readonly devilsSightInvocationPresent: boolean;
  readonly eldritchMindInvocationPresent: boolean;
  readonly repellingBlastEldritchBlastPresent: boolean;
  readonly repellingBlastPoisonSprayPresent: boolean;
  readonly pactMagicCantripCount: number;
  readonly pactMagicPreparedSpellCount: number;
  readonly pactMagicSlotCount: number;
  readonly pactMagicSlotLevel: number;
  readonly totalLevel: number;
  readonly lockedReplacementRejected: boolean;
  readonly duplicateNonRepeatableRejected: boolean;
  readonly duplicateRepeatableChoiceRejected: boolean;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Creation Warlock Eldritch Invocations selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1D2-WARLOCK-ELDRITCH-INVOCATIONS",
    unitId: "warlock_eldritch_invocations",
    actions: [
      "doSelectLevelOneArmorOfShadows",
      "doCreateLevelTwoWithRepeatableInvocations",
      "doGainLevelTwoInvocations",
      "doReplaceArmorWithEldritchMindOnWarlockLevelGain",
      "doReplaceRepeatableInvocationByChoice",
      "doRejectPrerequisiteRetainedInvocationReplacement",
      "doRejectDuplicateInvocationSelections",
    ],
    sequences: [
      {
        name: "warlock-one-finalizes-selected-armor-of-shadows",
        actions: ["doSelectLevelOneArmorOfShadows"],
        expected: {
          outcome: "levelOneSelected",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 1,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: false,
          thirstingBladeInvocationPresent: false,
          devilsSightInvocationPresent: false,
          eldritchMindInvocationPresent: false,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: false,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 2,
          pactMagicSlotCount: 1,
          pactMagicSlotLevel: 1,
          totalLevel: 1,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-created-at-two-ties-one-repeatable-invocation-to-two-cantrips",
        actions: ["doCreateLevelTwoWithRepeatableInvocations"],
        expected: {
          outcome: "levelTwoCreated",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 3,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: false,
          thirstingBladeInvocationPresent: false,
          devilsSightInvocationPresent: false,
          eldritchMindInvocationPresent: false,
          repellingBlastEldritchBlastPresent: true,
          repellingBlastPoisonSprayPresent: true,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 3,
          pactMagicSlotCount: 2,
          pactMagicSlotLevel: 1,
          totalLevel: 2,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-two-gains-two-invocations-from-the-warlock-table",
        actions: ["doGainLevelTwoInvocations"],
        expected: {
          outcome: "levelTwoGained",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 3,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: true,
          devilsSightInvocationPresent: true,
          eldritchMindInvocationPresent: false,
          thirstingBladeInvocationPresent: false,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: false,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 3,
          pactMagicSlotCount: 2,
          pactMagicSlotLevel: 1,
          totalLevel: 2,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-level-gain-replaces-armor-with-eldritch-mind",
        actions: ["doReplaceArmorWithEldritchMindOnWarlockLevelGain"],
        expected: {
          outcome: "nonRepeatableReplaced",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 3,
          armorOfShadowsInvocationPresent: false,
          pactBladeInvocationPresent: true,
          devilsSightInvocationPresent: true,
          eldritchMindInvocationPresent: true,
          thirstingBladeInvocationPresent: false,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: false,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 4,
          pactMagicSlotCount: 2,
          pactMagicSlotLevel: 2,
          totalLevel: 3,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-level-gain-replaces-one-repeatable-invocation-choice",
        actions: ["doReplaceRepeatableInvocationByChoice"],
        expected: {
          outcome: "repeatableReplaced",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 3,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: false,
          thirstingBladeInvocationPresent: false,
          devilsSightInvocationPresent: true,
          eldritchMindInvocationPresent: false,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: true,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 4,
          pactMagicSlotCount: 2,
          pactMagicSlotLevel: 2,
          totalLevel: 3,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-level-gain-rejects-replacing-prerequisite-retained-invocation",
        actions: ["doRejectPrerequisiteRetainedInvocationReplacement"],
        expected: {
          outcome: "lockedReplacementRejected",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 5,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: true,
          devilsSightInvocationPresent: true,
          eldritchMindInvocationPresent: true,
          thirstingBladeInvocationPresent: true,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: false,
          pactMagicCantripCount: 3,
          pactMagicPreparedSpellCount: 6,
          pactMagicSlotCount: 2,
          pactMagicSlotLevel: 3,
          totalLevel: 5,
          lockedReplacementRejected: true,
          duplicateNonRepeatableRejected: false,
          duplicateRepeatableChoiceRejected: false,
        },
      },
      {
        name: "warlock-level-gain-rejects-duplicate-invocation-selection-identity",
        actions: ["doRejectDuplicateInvocationSelections"],
        expected: {
          outcome: "duplicateSelectionRejected",
          selectedFromUnitId: "warlock_eldritch_invocations",
          selectedClassChoiceFeatureRefCount: 0,
          warlockInvocationsUnitRefPresent: true,
          armorOfShadowsUnitRefPresent: false,
          selectedInvocationCount: 1,
          armorOfShadowsInvocationPresent: true,
          pactBladeInvocationPresent: false,
          thirstingBladeInvocationPresent: false,
          devilsSightInvocationPresent: false,
          eldritchMindInvocationPresent: false,
          repellingBlastEldritchBlastPresent: false,
          repellingBlastPoisonSprayPresent: false,
          pactMagicCantripCount: 2,
          pactMagicPreparedSpellCount: 2,
          pactMagicSlotCount: 1,
          pactMagicSlotLevel: 1,
          totalLevel: 1,
          lockedReplacementRejected: false,
          duplicateNonRepeatableRejected: true,
          duplicateRepeatableChoiceRejected: true,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Creation Warlock Eldritch Invocations selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<WarlockEldritchInvocationsSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime:
          | WarlockEldritchInvocationsSelectedIdentityProjection
          | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime =
            warlockEldritchInvocationsSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function levelOneArmorOfShadowsProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  return projectionFromBuild({
    outcome: "levelOneSelected",
    build: finalizedWarlockBuild("warlock-eldritch-invocations-level-one"),
    issueFlags: NO_REJECTED_INVOCATION_LIFECYCLE,
  });
}

function levelTwoCreationProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  return projectionFromBuild({
    outcome: "levelTwoCreated",
    build: finalizedWarlockBuild("warlock-eldritch-invocations-created-two", {
      level: 2,
      cantripIds: [
        authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
        authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
      ],
      preparedSpellIds: [
        ...LEVEL_ONE_PREPARED_SPELL_UNIT_IDS,
        authoredUnitId("hex"),
      ],
      invocationOptionIds: [
        ARMOR_OF_SHADOWS_INVOCATION_ID,
        `${REPELLING_BLAST_INVOCATION_ID}:${ELDRITCH_BLAST_CANTRIP_UNIT_ID}`,
        `${REPELLING_BLAST_INVOCATION_ID}:${POISON_SPRAY_CANTRIP_UNIT_ID}`,
      ],
    }),
    issueFlags: NO_REJECTED_INVOCATION_LIFECYCLE,
  });
}

function levelTwoInvocationGainProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  return projectionFromBuild({
    outcome: "levelTwoGained",
    build: levelTwoNonRepeatableInvocationBuild(),
    issueFlags: NO_REJECTED_INVOCATION_LIFECYCLE,
  });
}

function nonRepeatableReplacementProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  return projectionFromBuild({
    outcome: "nonRepeatableReplaced",
    build: nonRepeatableReplacementBuild(),
    issueFlags: NO_REJECTED_INVOCATION_LIFECYCLE,
  });
}

function repeatableReplacementProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  return projectionFromBuild({
    outcome: "repeatableReplaced",
    build: repeatableReplacementBuild(),
    issueFlags: NO_REJECTED_INVOCATION_LIFECYCLE,
  });
}

function lockedReplacementRejectedProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  const build = warlockLevelFiveBuildWithThirstingBlade();
  const result = advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: expectRight(
      warlockLevelGain({
        unitLibrary,
        classUnitId: warlockClassUnitId(),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        pactMagic: warlockPactMagicLevelGain({
          gainedPreparedSpells: [authoredUnitId("hideous_laughter")],
        }),
        gainedInvocations: [],
        replacement: {
          replaceInvocation: nonRepeatableEldritchInvocation(
            PACT_OF_THE_BLADE_INVOCATION_ID,
          ),
          selectedInvocation: nonRepeatableEldritchInvocation(
            PACT_OF_THE_CHAIN_INVOCATION_ID,
          ),
        },
      }),
    ),
  });
  expectRefusal(result, {
    code: "lockedEldritchInvocationReplacement",
    replaceInvocationId: "pact_of_the_blade",
    dependentInvocationId: "thirsting_blade",
    message:
      "An Eldritch Invocation cannot be replaced while another selected invocation has it as a prerequisite.",
  });

  return projectionFromBuild({
    outcome: "lockedReplacementRejected",
    build,
    issueFlags: {
      lockedReplacementRejected: true,
      duplicateNonRepeatableRejected: false,
      duplicateRepeatableChoiceRejected: false,
    },
  });
}

function duplicateSelectionRejectedProjection(): WarlockEldritchInvocationsSelectedIdentityProjection {
  const build = warlockBuildWithKnownWarlockCantrips(
    finalizedWarlockBuild("warlock-eldritch-invocations-duplicates"),
    [
      authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
      authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
    ],
  );
  const duplicateNonRepeatable = advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: expectRight(
      warlockLevelGain({
        unitLibrary,
        classUnitId: warlockClassUnitId(),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        pactMagic: warlockPactMagicLevelGain({
          gainedPreparedSpells: [authoredUnitId("hex")],
        }),
        gainedInvocations: [
          nonRepeatableEldritchInvocation(ARMOR_OF_SHADOWS_INVOCATION_ID),
          nonRepeatableEldritchInvocation(DEVILS_SIGHT_INVOCATION_ID),
        ],
      }),
    ),
  });
  expectRefusal(duplicateNonRepeatable, {
    code: "duplicateEldritchInvocationSelection",
    invocationId: "armor_of_shadows",
    message:
      "The same Eldritch Invocation selection cannot be selected more than once.",
  });

  const duplicateRepeatable = advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: expectRight(
      warlockLevelGain({
        unitLibrary,
        classUnitId: warlockClassUnitId(),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        pactMagic: warlockPactMagicLevelGain({
          gainedPreparedSpells: [authoredUnitId("hex")],
        }),
        gainedInvocations: [
          repeatableEldritchInvocation(
            REPELLING_BLAST_INVOCATION_ID,
            ELDRITCH_BLAST_CHOICE,
          ),
          repeatableEldritchInvocation(
            REPELLING_BLAST_INVOCATION_ID,
            ELDRITCH_BLAST_CHOICE,
          ),
        ],
      }),
    ),
  });
  expectRefusal(duplicateRepeatable, {
    code: "duplicateEldritchInvocationSelection",
    invocationId: "repelling_blast",
    message:
      "The same Eldritch Invocation selection cannot be selected more than once.",
  });

  return projectionFromBuild({
    outcome: "duplicateSelectionRejected",
    build,
    issueFlags: {
      lockedReplacementRejected: false,
      duplicateNonRepeatableRejected: true,
      duplicateRepeatableChoiceRejected: true,
    },
  });
}

function projectionFromBuild(input: {
  readonly outcome: WarlockInvocationSelectedIdentityResult;
  readonly build: CharacterBuild;
  readonly issueFlags: WarlockInvocationIssueFlags;
}): WarlockEldritchInvocationsSelectedIdentityProjection {
  const facts = warlockInvocationFacts(input.build);
  return {
    outcome: input.outcome,
    selectedFromUnitId: WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID,
    selectedInvocationCount: facts.selectedInvocationCount,
    selectedClassChoiceFeatureRefCount:
      facts.selectedClassChoiceFeatureRefCount,
    warlockInvocationsUnitRefPresent: facts.warlockInvocationsUnitRefPresent,
    armorOfShadowsInvocationPresent: facts.armorOfShadowsInvocationPresent,
    pactBladeInvocationPresent: facts.pactBladeInvocationPresent,
    devilsSightInvocationPresent: facts.devilsSightInvocationPresent,
    eldritchMindInvocationPresent: facts.eldritchMindInvocationPresent,
    thirstingBladeInvocationPresent: facts.thirstingBladeInvocationPresent,
    repellingBlastEldritchBlastPresent:
      facts.repellingBlastEldritchBlastPresent,
    repellingBlastPoisonSprayPresent: facts.repellingBlastPoisonSprayPresent,
    armorOfShadowsUnitRefPresent: facts.armorOfShadowsUnitRefPresent,
    pactMagicCantripCount: facts.pactMagicCantripCount,
    pactMagicPreparedSpellCount: facts.pactMagicPreparedSpellCount,
    pactMagicSlotCount: facts.pactMagicSlotCount,
    pactMagicSlotLevel: facts.pactMagicSlotLevel,
    totalLevel: facts.totalLevel,
    lockedReplacementRejected: input.issueFlags.lockedReplacementRejected,
    duplicateNonRepeatableRejected:
      input.issueFlags.duplicateNonRepeatableRejected,
    duplicateRepeatableChoiceRejected:
      input.issueFlags.duplicateRepeatableChoiceRejected,
  };
}

function finalizedWarlockBuild(
  draftId: string,
  creation = LEVEL_ONE_CREATION,
): CharacterBuild {
  const result = finalizeCharacterDraft({
    draft: completeWarlockDraft(draftId, creation),
    unitLibrary,
  });
  if (result.tag !== "ready") {
    throw new Error(
      `Expected Warlock Eldritch Invocations selected identity finalization to be ready, received ${JSON.stringify(result)}.`,
    );
  }

  return result.build;
}

function levelTwoNonRepeatableInvocationBuild(): CharacterBuild {
  return expectRight(
    advanceCharacterBuildClassLevel({
      build: finalizedWarlockBuild("warlock-eldritch-invocations-level-two"),
      unitLibrary,
      levelGain: expectRight(
        warlockLevelGain({
          unitLibrary,
          classUnitId: warlockClassUnitId(),
          hitPointRule: { tag: "fixedHigherLevelGain" },
          pactMagic: warlockPactMagicLevelGain({
            gainedPreparedSpells: [authoredUnitId("hex")],
          }),
          gainedInvocations: [
            nonRepeatableEldritchInvocation(PACT_OF_THE_BLADE_INVOCATION_ID),
            nonRepeatableEldritchInvocation(DEVILS_SIGHT_INVOCATION_ID),
          ],
        }),
      ),
    }),
  );
}

function nonRepeatableReplacementBuild(): CharacterBuild {
  return expectRight(
    advanceCharacterBuildClassLevel({
      build: levelTwoNonRepeatableInvocationBuild(),
      unitLibrary,
      levelGain: {
        ...expectRight(
          warlockLevelGain({
            unitLibrary,
            classUnitId: warlockClassUnitId(),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            pactMagic: warlockPactMagicLevelGain({
              gainedPreparedSpells: [authoredUnitId("bane")],
            }),
            gainedInvocations: [],
            replacement: {
              replaceInvocation: nonRepeatableEldritchInvocation(
                ARMOR_OF_SHADOWS_INVOCATION_ID,
              ),
              selectedInvocation: nonRepeatableEldritchInvocation(
                ELDRITCH_MIND_INVOCATION_ID,
              ),
            },
          }),
        ),
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: authoredUnitId(WARLOCK_CLASS_UNIT_ID),
            choiceKey: "class_subclass_choice",
            optionIds: [
              creationChoiceOptionId("subclass_warlock_fiend_patron"),
            ],
          },
        ],
      },
    }),
  );
}

function repeatableReplacementBuild(): CharacterBuild {
  const levelTwo = expectRight(
    advanceCharacterBuildClassLevel({
      build: warlockBuildWithKnownWarlockCantrips(
        finalizedWarlockBuild("warlock-eldritch-invocations-repeatable"),
        [
          authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
          authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
        ],
      ),
      unitLibrary,
      levelGain: expectRight(
        warlockLevelGain({
          unitLibrary,
          classUnitId: warlockClassUnitId(),
          hitPointRule: { tag: "fixedHigherLevelGain" },
          pactMagic: warlockPactMagicLevelGain({
            gainedPreparedSpells: [authoredUnitId("hex")],
          }),
          gainedInvocations: [
            repeatableEldritchInvocation(
              REPELLING_BLAST_INVOCATION_ID,
              ELDRITCH_BLAST_CHOICE,
            ),
            repeatableEldritchInvocation(
              REPELLING_BLAST_INVOCATION_ID,
              POISON_SPRAY_CHOICE,
            ),
          ],
        }),
      ),
    }),
  );

  return expectRight(
    advanceCharacterBuildClassLevel({
      build: levelTwo,
      unitLibrary,
      levelGain: {
        ...expectRight(
          warlockLevelGain({
            unitLibrary,
            classUnitId: warlockClassUnitId(),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            pactMagic: warlockPactMagicLevelGain({
              gainedPreparedSpells: [authoredUnitId("bane")],
            }),
            gainedInvocations: [],
            replacement: {
              replaceInvocation: repeatableEldritchInvocation(
                REPELLING_BLAST_INVOCATION_ID,
                ELDRITCH_BLAST_CHOICE,
              ),
              selectedInvocation: nonRepeatableEldritchInvocation(
                DEVILS_SIGHT_INVOCATION_ID,
              ),
            },
          }),
        ),
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: authoredUnitId(WARLOCK_CLASS_UNIT_ID),
            choiceKey: "class_subclass_choice",
            optionIds: [
              creationChoiceOptionId("subclass_warlock_fiend_patron"),
            ],
          },
        ],
      },
    }),
  );
}

function warlockLevelFiveBuildWithThirstingBlade(): CharacterBuild {
  const levelTwo = levelTwoNonRepeatableInvocationBuild();
  const levelThree = expectRight(
    advanceCharacterBuildClassLevel({
      build: levelTwo,
      unitLibrary,
      levelGain: {
        ...expectRight(
          warlockLevelGain({
            unitLibrary,
            classUnitId: warlockClassUnitId(),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            pactMagic: warlockPactMagicLevelGain({
              gainedPreparedSpells: [authoredUnitId("bane")],
            }),
            gainedInvocations: [],
          }),
        ),
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: authoredUnitId(WARLOCK_CLASS_UNIT_ID),
            choiceKey: "class_subclass_choice",
            optionIds: [
              creationChoiceOptionId("subclass_warlock_fiend_patron"),
            ],
          },
        ],
      },
    }),
  );
  const levelFour = expectRight(
    advanceCharacterBuildClassLevel({
      build: levelThree,
      unitLibrary,
      levelGain: {
        ...expectRight(
          warlockLevelGain({
            unitLibrary,
            classUnitId: warlockClassUnitId(),
            hitPointRule: { tag: "fixedHigherLevelGain" },
            pactMagic: warlockPactMagicLevelGain({
              gainedCantrips: [authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID)],
              gainedPreparedSpells: [authoredUnitId("detect_magic")],
            }),
            gainedInvocations: [],
          }),
        ),
        gainedChoices: [
          {
            kind: "feat",
            featureUnitId: authoredUnitId(
              "warlock_ability_score_improvement_l4",
            ),
            grantLevel: characterClassLevel(4),
            selectedFeatUnitId: authoredUnitId(
              "feat_ability_score_improvement",
            ),
            abilityScoreIncreaseOptionId: creationChoiceOptionId(
              "ability_score:con:+2:max20",
            ),
          },
        ],
      },
    }),
  );

  return expectRight(
    advanceCharacterBuildClassLevel({
      build: levelFour,
      unitLibrary,
      levelGain: expectRight(
        warlockLevelGain({
          unitLibrary,
          classUnitId: warlockClassUnitId(),
          hitPointRule: { tag: "fixedHigherLevelGain" },
          pactMagic: warlockPactMagicLevelGain({
            gainedPreparedSpells: [authoredUnitId("expeditious_retreat")],
          }),
          gainedInvocations: [
            nonRepeatableEldritchInvocation(THIRSTING_BLADE_INVOCATION_ID),
            nonRepeatableEldritchInvocation(ELDRITCH_MIND_INVOCATION_ID),
          ],
        }),
      ),
    }),
  );
}

function completeWarlockDraft(
  draftId: string,
  creation: WarlockCreation,
): CharacterDraft {
  let draft = createCharacterDraft({
    unitLibrary,
    draftId: characterDraftId(draftId),
  });
  const progression = testProgression(
    unitLibrary,
    authoredUnitId(WARLOCK_CLASS_UNIT_ID),
    creation.level,
  );
  const preferredOptionIdsBySource =
    preferredWarlockOptionIdsBySource(creation);

  for (let pass = 0; pass < 8; pass += 1) {
    const holes = fillableHolesForPass(
      discoverCreationHoles({ draft, unitLibrary }),
    );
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
    `Warlock Eldritch Invocations selected identity fixture still has holes after iterative fills: ${JSON.stringify(
      discoverCreationHoles({ draft, unitLibrary }).map((hole) => hole.holeId),
    )}`,
  );
}

function fillableHolesForPass(
  holes: readonly CreationHole[],
): readonly CreationHole[] {
  const seenHoleIds = new Set<string>();
  const seenLoadoutSlots = new Set<string>();
  return holes.filter((hole) => {
    const key = String(hole.holeId);
    if (seenHoleIds.has(key)) {
      return false;
    }
    seenHoleIds.add(key);
    if (hole.source.tag === "loadout") {
      const slot = String(hole.source.slot);
      if (seenLoadoutSlots.has(slot)) {
        return false;
      }
      seenLoadoutSlots.add(slot);
    }
    return true;
  });
}

function preferredWarlockOptionIdsBySource(
  creation: WarlockCreation,
): PreferredOptionIdsBySource {
  return {
    [choiceSourceKey(WARLOCK_CLASS_UNIT_ID, CLASS_CANTRIP_CHOICE_KEY)]:
      creation.cantripIds.map(creationChoiceOptionId),
    [choiceSourceKey(WARLOCK_CLASS_UNIT_ID, CLASS_PREPARED_SPELL_CHOICE_KEY)]:
      creation.preparedSpellIds.map(creationChoiceOptionId),
    [choiceSourceKey(
      WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID,
      ELDRITCH_INVOCATIONS_CHOICE_KEY,
    )]: creation.invocationOptionIds.map(creationChoiceOptionId),
    [choiceSourceKey(WARLOCK_CLASS_UNIT_ID, EQUIPMENT_PURCHASE_CHOICE_KEY)]:
      WARLOCK_FIXTURE_PURCHASE_UNIT_IDS.map(creationChoiceOptionId),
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
        str: 8,
        dex: 14,
        con: 13,
        int: 10,
        wis: 12,
        cha: 15,
      }),
    };
  }

  const supportedOptionIds = supportedHoleOptionIds(hole);
  if (supportedOptionIds === undefined) {
    throw new Error(
      `No support-profile options for Warlock Eldritch Invocations selected identity hole ${hole.holeId}.`,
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
  const selectedOptionIds = (preferredOptionIds ?? defaultOptionIds)
    .filter((optionId) => holeOptionIdSet.has(optionId))
    .filter((optionId) => supportedOptionIdSet.has(optionId))
    .slice(0, choiceCardinalityBounds(hole.cardinality).max);
  if (
    selectedOptionIds.length <
    (hole.source.tag === "unitChoice" &&
    hole.source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY
      ? choiceCardinalityBounds(hole.cardinality).min
      : choiceCardinalityBounds(hole.cardinality).max)
  ) {
    throw new Error(
      `Not enough support-profile options for Warlock Eldritch Invocations selected identity hole ${hole.holeId}.`,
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

function warlockClassUnitId() {
  return expectRight(
    classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: authoredUnitId(WARLOCK_CLASS_UNIT_ID),
    }),
  );
}

function warlockBuildWithKnownWarlockCantrips(
  build: CharacterBuild,
  cantripIds: readonly UnitRecord["id"][],
): CharacterBuild {
  const spellcasting = build.spellcasting;
  if (spellcasting === undefined) {
    throw new Error("Warlock selected identity build must have spellcasting.");
  }
  const firstSource = spellcasting.sources[0];
  if (firstSource === undefined) {
    throw new Error(
      "Warlock selected identity build must have a spellcasting source.",
    );
  }
  const withCantrips = (
    source: (typeof spellcasting.sources)[number],
  ): (typeof spellcasting.sources)[number] => {
    if (source.sourceUnitId !== WARLOCK_CLASS_UNIT_ID) return source;

    const nextCantrips = [
      ...cantripIds,
      ...source.cantrips.filter((cantripId) => !cantripIds.includes(cantripId)),
    ].slice(0, source.cantrips.length);
    return { ...source, cantrips: nextCantrips };
  };

  return {
    ...build,
    spellcasting: {
      ...spellcasting,
      sources: [
        withCantrips(firstSource),
        ...spellcasting.sources.slice(1).map(withCantrips),
      ],
    },
  };
}

function warlockPactMagicLevelGain(
  input: Partial<CharacterBuildWarlockPactMagicLevelGain> = {},
): CharacterBuildWarlockPactMagicLevelGain {
  return {
    gainedCantrips: input.gainedCantrips ?? [],
    ...(input.cantripReplacement === undefined
      ? {}
      : { cantripReplacement: input.cantripReplacement }),
    gainedPreparedSpells: input.gainedPreparedSpells ?? [],
    ...(input.preparedSpellReplacement === undefined
      ? {}
      : { preparedSpellReplacement: input.preparedSpellReplacement }),
  };
}

function nonRepeatableEldritchInvocation(
  invocationId: EldritchInvocationId,
): CharacterBuildWarlockEldritchInvocationSelectionInput {
  return {
    kind: "nonRepeatable",
    invocationId,
  };
}

function repeatableEldritchInvocation(
  invocationId: EldritchInvocationId,
  repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice,
): CharacterBuildWarlockEldritchInvocationSelectionInput {
  return {
    kind: "repeatable",
    invocationId,
    repeatableChoice,
  };
}

function warlockInvocationFacts(build: CharacterBuild): WarlockInvocationFacts {
  const selectedInvocationFeatures = build.features.filter(
    isWarlockEldritchInvocationFeature,
  );
  const selectedClassChoiceFeatureRefCount = build.features.filter(
    (feature) =>
      feature.kind === "selectedClassChoice" &&
      feature.selectedFromUnitId === WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID,
  ).length;
  const unitRefIds = characterBuildUnitRefs(build, unitLibrary).map(
    (ref) => ref.unitId,
  );
  const spellcasting = warlockSpellcastingFacts(build);

  return {
    selectedInvocationCount: selectedInvocationFeatures.length,
    selectedClassChoiceFeatureRefCount,
    warlockInvocationsUnitRefPresent: unitRefIds.includes(
      authoredUnitId(WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID),
    ),
    armorOfShadowsInvocationPresent: hasNonRepeatableInvocation(
      selectedInvocationFeatures,
      ARMOR_OF_SHADOWS_INVOCATION_ID,
    ),
    pactBladeInvocationPresent: hasNonRepeatableInvocation(
      selectedInvocationFeatures,
      PACT_OF_THE_BLADE_INVOCATION_ID,
    ),
    devilsSightInvocationPresent: hasNonRepeatableInvocation(
      selectedInvocationFeatures,
      DEVILS_SIGHT_INVOCATION_ID,
    ),
    eldritchMindInvocationPresent: hasNonRepeatableInvocation(
      selectedInvocationFeatures,
      ELDRITCH_MIND_INVOCATION_ID,
    ),
    thirstingBladeInvocationPresent: hasNonRepeatableInvocation(
      selectedInvocationFeatures,
      THIRSTING_BLADE_INVOCATION_ID,
    ),
    repellingBlastEldritchBlastPresent: hasRepeatableKnownCantripInvocation(
      selectedInvocationFeatures,
      REPELLING_BLAST_INVOCATION_ID,
      authoredUnitId(ELDRITCH_BLAST_CANTRIP_UNIT_ID),
    ),
    repellingBlastPoisonSprayPresent: hasRepeatableKnownCantripInvocation(
      selectedInvocationFeatures,
      REPELLING_BLAST_INVOCATION_ID,
      authoredUnitId(POISON_SPRAY_CANTRIP_UNIT_ID),
    ),
    armorOfShadowsUnitRefPresent: unitRefIds.includes(
      authoredUnitId("armor_of_shadows"),
    ),
    pactMagicCantripCount: spellcasting.cantripCount,
    pactMagicPreparedSpellCount: spellcasting.preparedSpellCount,
    pactMagicSlotCount: spellcasting.slotCount,
    pactMagicSlotLevel: spellcasting.slotLevel,
    totalLevel: computeTotalLevel(build.progression),
  };
}

function isWarlockEldritchInvocationFeature(
  feature: CharacterBuild["features"][number],
): feature is SelectedEldritchInvocationFeature {
  return (
    feature.kind === "selectedEldritchInvocation" &&
    feature.selectedFromUnitId === WARLOCK_ELDRITCH_INVOCATIONS_UNIT_ID
  );
}

function warlockSpellcastingFacts(build: CharacterBuild): {
  readonly cantripCount: number;
  readonly preparedSpellCount: number;
  readonly slotCount: number;
  readonly slotLevel: number;
} {
  const source = build.spellcasting?.sources.find(
    (candidate) => candidate.sourceUnitId === WARLOCK_CLASS_UNIT_ID,
  );
  const pactMagic = build.spellcasting?.slotPools.pactMagic;
  if (source === undefined || pactMagic === undefined) {
    throw new Error(
      "Warlock Eldritch Invocations selected identity build must have Pact Magic facts.",
    );
  }

  return {
    cantripCount: source.cantrips.length,
    preparedSpellCount: source.preparedSpells.length,
    slotCount: pactMagic.count,
    slotLevel: pactMagic.slotLevel,
  };
}

function hasNonRepeatableInvocation(
  features: readonly SelectedEldritchInvocationFeature[],
  invocationId: EldritchInvocationId,
): boolean {
  return features.some(
    (feature) =>
      feature.selection.kind === "nonRepeatable" &&
      feature.selection.invocationId === invocationId,
  );
}

function hasRepeatableKnownCantripInvocation(
  features: readonly SelectedEldritchInvocationFeature[],
  invocationId: EldritchInvocationId,
  cantripId: UnitRecord["id"],
): boolean {
  return features.some(
    (feature) =>
      feature.selection.kind === "repeatable" &&
      feature.selection.invocationId === invocationId &&
      feature.selection.repeatableChoice.kind === "knownWarlockCantrip" &&
      feature.selection.repeatableChoice.cantripId === cantripId,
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
      `Expected Warlock Eldritch Invocations selected identity fill batch to be accepted, received ${JSON.stringify(result.issues)}.`,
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
      "Warlock Eldritch Invocations selected identity Standard Array fixture must parse.",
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

function expectRefusal<T, E>(
  result: Result.Result<T, E>,
  refusal: { readonly code: string; readonly message: string } & Readonly<
    Record<string, unknown>
  >,
): void {
  if (Result.isSuccess(result)) {
    throw new Error(`Expected Result.fail(${refusal.code}).`);
  }
  expect(result.failure).toEqual(refusal);
}
