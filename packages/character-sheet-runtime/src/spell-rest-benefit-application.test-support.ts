// KERNEL-COVERAGE: parity-witness SHEET.SPELL_REST_BENEFIT.APPLICATION
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing
// UNIT-IDENTITY-REPLAY: B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing doApplyPrayerOfHealingRestBenefit doRejectRecipientLongRestLockout
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
  type CharacterBuild,
} from "@dnd/character-creation-runtime";
import { defineDriver } from "@firfi/quint-connect";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { DieRollResult, Hp, spellSlotLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  applyCharacterSheetSpellRestBenefit,
  characterSheetCurrentHp,
  characterSheetHitDice,
  characterSheetId,
  characterSheetSpellSlots,
  rebuildCharacterSheet,
  type CharacterSheet,
} from "./index.ts";

export const spellRestBenefitScenarios = [
  "init",
  "applied",
  "recipient-lockout-rejected",
] as const;

export type SpellRestBenefitScenario =
  (typeof spellRestBenefitScenarios)[number];

export type SpellRestBenefitProjection = {
  readonly outcome: SpellRestBenefitScenario;
  readonly slotSpent: boolean;
  readonly shortRestBenefitApplied: boolean;
  readonly healingApplied: boolean;
  readonly healingDiceCount: number;
  readonly longRestLockoutStored: boolean;
  readonly replayIndex: number;
};

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Spell Rest Benefit Unit catalog must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export const driverSchema = {
  init: {},
  doApplyPrayerOfHealingRestBenefit: {},
  doRejectRecipientLongRestLockout: {},
} as const;

export function createSpellRestBenefitDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doApplyPrayerOfHealingRestBenefit: () => {
        projection = projectPrayerOfHealingApplication();
      },
      doRejectRecipientLongRestLockout: () => {
        projection = projectPrayerOfHealingRecipientLockoutRejection();
      },
      getState: () => projection,
    };
  });
}

export function initialProjection(): SpellRestBenefitProjection {
  return {
    outcome: "init",
    slotSpent: false,
    shortRestBenefitApplied: false,
    healingApplied: false,
    healingDiceCount: 0,
    longRestLockoutStored: false,
    replayIndex: 0,
  };
}

export function projectPrayerOfHealingApplication(): SpellRestBenefitProjection {
  const caster = prayerCaster();
  const recipient = woundedFighter("character:prayer-recipient");
  const healingRolls = [DieRollResult(5), DieRollResult(6)] as const;
  const result = requireSuccess(
    applyCharacterSheetSpellRestBenefit({
      caster,
      spellId: authoredUnitId("prayer_of_healing"),
      unitLibrary,
      castLevel: spellSlotLevel(2),
      recipients: [
        {
          sheet: recipient,
          eligibility: { remainedWithinRangeForEntireCasting: true },
          spendHitDice: [
            {
              classUnitId: authoredUnitId("class_fighter"),
              roll: DieRollResult(4),
            },
          ],
          healingRolls,
        },
      ],
    }),
  );
  const recipientAfter = result.recipients[0] ?? fail("Expected recipient.");

  return {
    outcome: "applied",
    slotSpent: spellSlotExpended(result.caster, 2) === 1,
    shortRestBenefitApplied:
      requireSuccess(characterSheetHitDice(recipientAfter, unitLibrary))[0]
        ?.spent === 1,
    healingApplied:
      characterSheetCurrentHp(recipientAfter) >
      characterSheetCurrentHp(recipient),
    healingDiceCount: healingRolls.length,
    longRestLockoutStored: hasPrayerOfHealingLockout(recipientAfter),
    replayIndex: 1,
  };
}

export function projectPrayerOfHealingRecipientLockoutRejection(): SpellRestBenefitProjection {
  const lockedRecipient = projectLockedRecipient();
  const rejected = applyPrayerOfHealingTo(lockedRecipient);
  if (Result.isSuccess(rejected)) {
    throw new Error("Expected Prayer of Healing recipient lockout rejection.");
  }

  return {
    outcome: "recipient-lockout-rejected",
    slotSpent: false,
    shortRestBenefitApplied: false,
    healingApplied: false,
    healingDiceCount: 0,
    longRestLockoutStored: hasPrayerOfHealingLockout(lockedRecipient),
    replayIndex: 2,
  };
}

export function applyPrayerOfHealingTo(recipient: CharacterSheet) {
  const caster = prayerCaster();
  return applyCharacterSheetSpellRestBenefit({
    caster,
    spellId: authoredUnitId("prayer_of_healing"),
    unitLibrary,
    castLevel: spellSlotLevel(2),
    recipients: [
      {
        sheet: recipient,
        eligibility: { remainedWithinRangeForEntireCasting: true },
        healingRolls: [DieRollResult(1), DieRollResult(1)],
      },
    ],
  });
}

export function projectLockedRecipient(): CharacterSheet {
  const first = requireSuccess(
    applyCharacterSheetSpellRestBenefit({
      caster: prayerCaster(),
      spellId: authoredUnitId("prayer_of_healing"),
      unitLibrary,
      castLevel: spellSlotLevel(2),
      recipients: [
        {
          sheet: woundedFighter("character:locked-recipient"),
          eligibility: { remainedWithinRangeForEntireCasting: true },
          healingRolls: [DieRollResult(2), DieRollResult(2)],
        },
      ],
    }),
  );
  return first.recipients[0] ?? fail("Expected locked recipient.");
}

export function prayerCaster(): CharacterSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      companion: { tag: "none" },
      characterId: characterSheetId("character:prayer-caster"),
      build: prayerOfHealingClericBuild(),
      hitPointMaximumReduction: Hp(0),
      currentHp: Hp(18),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
}

export function woundedFighter(characterId: string): CharacterSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      companion: { tag: "none" },
      characterId: characterSheetId(characterId),
      build: buildFor("fighter", 1),
      hitPointMaximumReduction: Hp(0),
      currentHp: Hp(3),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
}

export function prayerOfHealingClericBuild(): CharacterBuild {
  const draft = completeSupportedProgressionDraft({
    draftId: "prayer-of-healing-caster",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      authoredUnitId("class_cleric"),
      3,
    ),
    fixtureOptionIds: (source) =>
      source.choiceKey === "class_prepared_spell_choices"
        ? [
            creationChoiceOptionId("prayer_of_healing"),
            ...unitLibrary
              .listUnits()
              .filter(
                (unit) =>
                  unit.kind === "spell" && unit.id !== "prayer_of_healing",
              )
              .map((unit) => creationChoiceOptionId(unit.id)),
          ]
        : undefined,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") return fail(JSON.stringify(result));
  return result.build;
}

export function spellSlotExpended(
  sheet: CharacterSheet,
  spellLevel: number,
): number {
  return (
    characterSheetSpellSlots(sheet)?.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

export function hasPrayerOfHealingLockout(sheet: CharacterSheet): boolean {
  return sheet.restFeatureUses.some(
    (use) =>
      use.tag === "spellRecipientRestLockout" &&
      use.spellId === "prayer_of_healing" &&
      use.usedSinceLongRest,
  );
}

export function requireSuccess<T, E>(result: Result.Result<T, E>): T {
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

export function fail(message: string): never {
  throw new Error(message);
}
