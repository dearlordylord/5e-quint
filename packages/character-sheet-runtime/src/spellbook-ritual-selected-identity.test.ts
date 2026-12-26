import type { CharacterSheet, CharacterSheetInput } from "./sheet-types.ts";
import { createFreshCharacterSheetWithStatBlockCatalog } from "./fresh-character-sheet-construction-core.ts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay spellbook-ritual-invocation wizard_ritual_adept
// UNIT-IDENTITY-REPLAY: spellbook-ritual-invocation wizard_ritual_adept doInvokeSpellbookRitual doRejectPreparedOnlyRitual
// KERNEL-COVERAGE: parity-witness SHEET.SPELLBOOK_RITUAL.SPELL_ACCESS_PROJECTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.spellbook-ritual-invocation
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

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
} from "./index.ts";

type FixtureSheet = CharacterSheet<undefined>;
type FixtureBuild = CharacterSheetInput<undefined>["build"];

const WIZARD_RITUAL_ADEPT_UNIT_ID = authoredUnitId("wizard_ritual_adept");
const DETECT_MAGIC_SPELL_ID = authoredUnitId("detect_magic");
const WIZARD_CLASS_UNIT_ID = authoredUnitId("class_wizard");

const spellbookRitualSelectedIdentityActions = {
  doInvokeSpellbookRitual: invokeSpellbookRitualProjection,
  doRejectPreparedOnlyRitual: rejectPreparedOnlyRitualProjection,
};
type SpellbookRitualSelectedIdentityAction =
  keyof typeof spellbookRitualSelectedIdentityActions;

type SpellbookRitualSelectedIdentityProjection = {
  readonly outcome: "invoked" | "prepared_only_rejected";
  readonly access: {
    readonly kind: "spellbook" | "prepared_only";
    readonly feature: {
      readonly featureUnitId: string;
      readonly spellId: string;
      readonly spellcastingSourceUnitId: string;
    };
  };
  readonly invocation: {
    readonly accepted: boolean;
    readonly spellSlotCostKind?: string;
    readonly preparationRequirement?: string;
    readonly requiredSpellAccess?: string;
    readonly additionalCastingTimeMinutes?: number;
    readonly requiresReadingSpellbook?: boolean;
    readonly refusal?: { readonly tag: string; readonly message: string };
    readonly firstLevelSpellSlotsExpended: number;
  };
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SpellbookRitualSelectedIdentityAction[];
  readonly expected: SpellbookRitualSelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "spellbook-ritual-invocation";
  readonly unitId: typeof WIZARD_RITUAL_ADEPT_UNIT_ID;
  readonly actions: readonly SpellbookRitualSelectedIdentityAction[];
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
        expected: {
          outcome: "invoked",
          access: {
            kind: "spellbook",
            feature: {
              featureUnitId: "wizard_ritual_adept",
              spellId: "detect_magic",
              spellcastingSourceUnitId: "class_wizard",
            },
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
        },
      },
      // Wrong by spells.md:97: a prepared Ritual spell needs no spellbook. The
      // refusal stays until #1524 repairs the runtime.
      {
        name: "selected-wizard-ritual-adept-rejects-prepared-only-ritual",
        actions: ["doRejectPreparedOnlyRitual"],
        expected: {
          outcome: "prepared_only_rejected",
          access: {
            kind: "prepared_only",
            feature: {
              featureUnitId: "wizard_ritual_adept",
              spellId: "detect_magic",
              spellcastingSourceUnitId: "class_wizard",
            },
          },
          invocation: {
            accepted: false,
            refusal: {
              tag: "characterSheetIssue",
              message:
                "Wizard Ritual Adept requires the spell in the spellbook.",
            },
            firstLevelSpellSlotsExpended: 0,
          },
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet spellbook ritual selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<SpellbookRitualSelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime: SpellbookRitualSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = spellbookRitualSelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function invokeSpellbookRitualProjection(): SpellbookRitualSelectedIdentityProjection {
  const sheet = spellbookRitualSheet({
    spellbook: [DETECT_MAGIC_SPELL_ID],
    preparedSpells: [],
  });
  const invocation = requireSuccess(detectMagicRitual(sheet));
  if (invocation.tag !== "spellbookRitual") {
    throw new Error(`Expected spellbook Ritual, got ${invocation.tag}.`);
  }
  return {
    outcome: "invoked",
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

function rejectPreparedOnlyRitualProjection(): SpellbookRitualSelectedIdentityProjection {
  const sheet = spellbookRitualSheet({
    spellbook: [],
    preparedSpells: [DETECT_MAGIC_SPELL_ID],
  });
  const result = detectMagicRitual(sheet);
  if (Result.isSuccess(result)) {
    throw new Error(
      "Expected prepared-only Ritual Adept invocation rejection.",
    );
  }
  const source = sheet.build.spellcasting?.sources.find((candidate) =>
    candidate.preparedSpells.includes(authoredUnitId(DETECT_MAGIC_SPELL_ID)),
  );
  return {
    outcome: "prepared_only_rejected",
    access: {
      kind: "prepared_only",
      feature: {
        featureUnitId: wizardRitualAdeptFeatureUnitId(sheet),
        spellId: source?.preparedSpells.join(",") ?? "none",
        spellcastingSourceUnitId: source?.sourceUnitId ?? "none",
      },
    },
    invocation: {
      accepted: false,
      refusal: result.failure,
      firstLevelSpellSlotsExpended: firstLevelSpellSlotsExpended(sheet),
    },
  };
}

function detectMagicRitual(sheet: FixtureSheet) {
  return characterSheetSpellInvocation({
    sheet,
    unitLibrary,
    spellId: authoredUnitId(DETECT_MAGIC_SPELL_ID),
    invocation: { kind: "ritual" },
  });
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

function firstLevelSpellSlotsExpended(sheet: FixtureSheet): number {
  const slot = characterSheetSpellSlots(sheet)?.find(
    (candidate) => candidate.spellLevel === 1,
  );
  if (slot === undefined) {
    throw new Error("Expected level 1 Spell Slot pool.");
  }
  return Number(slot.expended);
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
