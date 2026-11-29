// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.contact-patron-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.planar-entity-answers
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import { timeSpanDuration } from "@dnd/shared/elapsed-time";
import { PositiveInteger, difficultyClass } from "@dnd/shared/types";
import {
  CONTACT_PATRON_CONTACT_OTHER_PLANE_FREE_CAST_RESOURCE_TAG,
  CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID,
  supportedClassFeatureSpellFreeCastGrantsForUnit,
  type UnitRecord,
} from "@dnd/surface/surface/types";
import { Result, Option } from "effect";

import { characterSheetClassFeaturePreparedSpellAccessesForBuild } from "./class-feature-spells.ts";
import {
  projectCharacterSheetSpellSource,
  type CharacterSheetSpellSource,
} from "./character-spell-projection.ts";
import {
  characterSheetResources,
  spendCharacterSheetSpellAccessFreeCast,
} from "./resources.ts";
import {
  characterSheetIssue,
  getRequiredUnit,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetContactPatronInvocation,
  type CharacterSheetContactPatronResult,
  type CharacterSheetIssue,
  type CharacterSheetResourceState,
} from "./sheet-types.ts";

type ContactPatronFreeCastResource = Extract<
  CharacterSheetResourceState,
  { readonly tag: "spellAccessFreeCast" }
>;

export function castContactPatron<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetContactPatronResult<History>,
  CharacterSheetIssue
> {
  const resource = contactPatronFreeCastResource(input);
  /* v8 ignore next -- @preserve -- Malformed retained support state: Contact Patron admission correlates the feature with its projected free-cast resource. */
  if (Result.isFailure(resource)) return Result.fail(resource.failure);
  if (resource.success.expended >= resource.success.count) {
    return characterSheetIssue(
      "Contact Patron cannot be used again until a Long Rest.",
    );
  }

  const feature = getRequiredUnit(
    input.unitLibrary,
    resource.success.sourceUnitId,
  );
  /* v8 ignore next -- @preserve -- Malformed sheet/catalog correlation: the projected Contact Patron resource retains its admitted feature Unit id. */
  if (Result.isFailure(feature)) return Result.fail(feature.failure);
  const grants = supportedClassFeatureSpellFreeCastGrantsForUnit(
    feature.success,
  );
  /* v8 ignore start -- @preserve -- The retained Contact Patron resource and its authored free-cast grant are one correlated support profile. */
  if (!hasContactPatronFreeCastProfile(grants)) {
    return characterSheetIssue(
      "Contact Patron requires the supported class-feature spell free-cast profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const preparedAccesses =
    characterSheetClassFeaturePreparedSpellAccessesForBuild({
      build: input.sheet.build,
      unitLibrary: input.unitLibrary,
    });
  const hasPreparedAccess = preparedAccesses.some(
    (access) =>
      access.sourceUnitId === resource.success.sourceUnitId &&
      access.spellIds.some(
        (spellId) => spellId === CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID,
      ),
  );
  /* v8 ignore start -- @preserve -- Contact Patron resource ownership and its prepared spell grant are correlated by feature projection. */
  if (!hasPreparedAccess) {
    return characterSheetIssue(
      "Contact Patron requires prepared Contact Other Plane Spell Access from the feature.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const spell = getRequiredUnit(
    input.unitLibrary,
    CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID,
  );
  /* v8 ignore next -- @preserve -- Malformed support catalog: the fixed Contact Other Plane reference is required when Contact Patron is admitted. */
  if (Result.isFailure(spell)) return Result.fail(spell.failure);
  /* v8 ignore start -- @preserve -- The fixed Contact Other Plane id must resolve to its Spell Unit in the same catalog. */
  const spellSource = projectCharacterSheetSpellSource(spell.success);
  if (Option.isNone(spellSource)) {
    return characterSheetIssue("Contact Patron requires a Spell record.");
  }
  /* v8 ignore stop -- @preserve */

  const invocation = contactPatronInvocationFromSpell({
    spell: spellSource.value,
    featureUnitId: resource.success.sourceUnitId,
  });
  /* v8 ignore next -- @preserve -- Unsupported authored data: admission verifies the exact Contact Other Plane invocation profile before this projector runs. */
  if (Result.isFailure(invocation)) return Result.fail(invocation.failure);

  const sheet = spendCharacterSheetSpellAccessFreeCast({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    resource: {
      sourceUnitId: resource.success.sourceUnitId,
      spellId: resource.success.spellId,
    },
  });
  if (Result.isFailure(sheet)) return Result.fail(sheet.failure);
  return Result.succeed({
    sheet: sheet.success,
    invocation: invocation.success,
  });
}

function hasContactPatronFreeCastProfile(
  grants: ReturnType<typeof supportedClassFeatureSpellFreeCastGrantsForUnit>,
): boolean {
  return (
    grants !== null &&
    grants.profile.resourceTag ===
      CONTACT_PATRON_CONTACT_OTHER_PLANE_FREE_CAST_RESOURCE_TAG &&
    grants.profile.spellId === CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID
  );
}

function contactPatronFreeCastResource(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<ContactPatronFreeCastResource, CharacterSheetIssue> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next -- @preserve -- Malformed build/catalog correlation: resource projection can fail only when retained admitted Units no longer resolve. */
  if (Result.isFailure(resources)) return Result.fail(resources.failure);
  const resource = resources.success.find(
    (candidate): candidate is ContactPatronFreeCastResource =>
      candidate.tag === "spellAccessFreeCast" &&
      candidate.spellId === CONTACT_PATRON_CONTACT_OTHER_PLANE_SPELL_ID,
  );
  /* v8 ignore start -- @preserve -- This operation is admitted only after locating its retained Contact Patron free-cast resource. */
  if (resource === undefined) {
    return characterSheetIssue(
      "Contact Patron requires the Warlock Contact Patron feature.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(resource);
}

function contactPatronInvocationFromSpell(input: {
  readonly spell: CharacterSheetSpellSource;
  readonly featureUnitId: UnitRecord["id"];
}): Result.Result<CharacterSheetContactPatronInvocation, CharacterSheetIssue> {
  /* v8 ignore start -- @preserve -- Unsupported authored Contact Other Plane data: Contact Patron admission requires activation mechanics before save-phase projection. */
  const phase =
    input.spell.mechanics.family === "activation"
      ? input.spell.mechanics.phases.find(
          (candidate) =>
            candidate.kind === "save_gate" &&
            candidate.ability === "int" &&
            candidate.dc.kind === "fixed" &&
            candidate.dc.dc === 15 &&
            candidate.onSuccess.kind === "planar_entity_answers",
        )
      : undefined;
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The authored Contact Other Plane record failed the exact save-and-answer profile required by Contact Patron. */
  if (
    phase === undefined ||
    phase.kind !== "save_gate" ||
    phase.dc.kind !== "fixed" ||
    phase.onSuccess.kind !== "planar_entity_answers"
  ) {
    return characterSheetIssue(
      "Contact Patron requires the Contact Other Plane save and answer profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const questionWindow = timeSpanDuration(phase.onSuccess.questionWindow);
  /* v8 ignore start -- @preserve -- The admitted authored question window is always accepted by the elapsed-time parser. */
  if (Result.isFailure(questionWindow)) {
    return characterSheetIssue(
      "Contact Patron requires a supported question window duration.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    tag: "contactPatron",
    spellId: input.spell.unitId,
    spellLevel: input.spell.mechanics.level,
    featureUnitId: input.featureUnitId,
    freeCastResource: {
      sourceUnitId: input.featureUnitId,
      spellId: input.spell.unitId,
    },
    spellSlotCost: { kind: "none" },
    preparationRequirement: "prepared",
    requiredSpellAccess: "class_feature",
    savingThrow: {
      ability: phase.ability,
      dc: difficultyClass(phase.dc.dc),
      outcome: "automatic_success",
      scope: "patron_contact",
    },
    questions: {
      count: PositiveInteger(phase.onSuccess.questionCount),
      answerOwner: "gm",
      primaryAnswer: phase.onSuccess.answer.primary,
      unknownAnswer: phase.onSuccess.answer.unknown,
      misleadingAnswerFallback: phase.onSuccess.answer.fallback,
      window: questionWindow.success,
    },
  });
}
