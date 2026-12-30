// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.contact-patron-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.planar-entity-answers
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import { timeSpanDuration } from "@dnd/shared/elapsed-time";
import { PositiveInteger, difficultyClass } from "@dnd/shared/types";
import {
  classFeaturePreparedSpellFreeCastGrants,
  type SpellFreeCastGrant,
  type AuthoredUnitFacts,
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

type PatronContactSavingThrow = NonNullable<
  SpellFreeCastGrant["casterSavingThrow"]
>;

type ContactPatronFreeCastResource = Extract<
  CharacterSheetResourceState,
  { readonly tag: "spellAccessFreeCast" }
>;

type ContactPatronFreeCast = {
  readonly resource: ContactPatronFreeCastResource;
  readonly savingThrow: PatronContactSavingThrow;
};

export function castContactPatron<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetContactPatronResult<History>,
  CharacterSheetIssue
> {
  const resource = contactPatronFreeCastResource(input);
  if (Result.isFailure(resource)) return Result.fail(resource.failure);
  if (resource.success.resource.expended >= resource.success.resource.count) {
    return characterSheetIssue(
      "Contact Patron cannot be used again until a Long Rest.",
    );
  }

  const preparedAccesses =
    characterSheetClassFeaturePreparedSpellAccessesForBuild({
      build: input.sheet.build,
      unitLibrary: input.unitLibrary,
    });
  const hasPreparedAccess = preparedAccesses.some(
    (access) =>
      access.sourceUnitId === resource.success.resource.sourceUnitId &&
      access.spellIds.some(
        (spellId) => spellId === resource.success.resource.spellId,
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
    resource.success.resource.spellId,
  );
  /* v8 ignore next -- @preserve -- Malformed support catalog: the authored free-cast spell reference is required when Contact Patron is admitted. */
  if (Result.isFailure(spell)) return Result.fail(spell.failure);
  /* v8 ignore start -- @preserve -- The authored free-cast spell id must resolve to its Spell Unit in the same catalog. */
  const spellSource = projectCharacterSheetSpellSource(spell.success);
  if (Option.isNone(spellSource)) {
    return characterSheetIssue("Contact Patron requires a Spell record.");
  }
  /* v8 ignore stop -- @preserve */

  const invocation = contactPatronInvocationFromSpell({
    spell: spellSource.value,
    featureUnitId: resource.success.resource.sourceUnitId,
    savingThrow: resource.success.savingThrow,
  });
  /* v8 ignore next -- @preserve -- Unsupported authored data: admission verifies the exact Contact Other Plane invocation profile before this projector runs. */
  if (Result.isFailure(invocation)) return Result.fail(invocation.failure);

  const sheet = spendCharacterSheetSpellAccessFreeCast({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    resource: {
      sourceUnitId: resource.success.resource.sourceUnitId,
      spellId: resource.success.resource.spellId,
    },
  });
  if (Result.isFailure(sheet)) return Result.fail(sheet.failure);
  return Result.succeed({
    sheet: sheet.success,
    invocation: invocation.success,
  });
}

function contactPatronFreeCastResource(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<ContactPatronFreeCast, CharacterSheetIssue> {
  const resources = characterSheetResources(input.sheet, input.unitLibrary);
  /* v8 ignore next 3 -- @preserve -- Finalized build resource projection retains its admitted owners. */
  if (Result.isFailure(resources)) {
    return characterSheetIssue(resources.failure.message);
  }
  const candidates: ContactPatronFreeCast[] = [];
  for (const resource of resources.success) {
    if (resource.tag !== "spellAccessFreeCast") continue;
    const feature = getRequiredUnit(input.unitLibrary, resource.sourceUnitId);
    /* v8 ignore next -- @preserve -- Resource projection resolves each retained feature before constructing this resource. */
    if (Result.isFailure(feature)) return Result.fail(feature.failure);
    candidates.push(
      ...contactPatronFreeCastsForResource(resource, feature.success),
    );
  }
  const candidate = candidates[0];
  return candidates.length === 1 && candidate !== undefined
    ? Result.succeed(candidate)
    : characterSheetIssue(
        "Contact Patron requires exactly one free-cast benefit that grants automatic saving throw success when contacting a patron.",
      );
}

function contactPatronFreeCastsForResource(
  resource: ContactPatronFreeCastResource,
  feature: AuthoredUnitFacts,
): readonly ContactPatronFreeCast[] {
  return classFeaturePreparedSpellFreeCastGrants(feature).flatMap(
    ({ freeCastGrant }) => {
      const savingThrow = freeCastGrant.casterSavingThrow;
      return freeCastGrant.spellId === resource.spellId &&
        freeCastGrant.resetCadence === "long_rest" &&
        typeof freeCastGrant.count === "number" &&
        savingThrow !== undefined
        ? [{ resource, savingThrow }]
        : [];
    },
  );
}

function contactPatronInvocationFromSpell(input: {
  readonly spell: CharacterSheetSpellSource;
  readonly featureUnitId: UnitRecord["id"];
  readonly savingThrow: PatronContactSavingThrow;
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
      outcome: input.savingThrow.outcome,
      scope: input.savingThrow.scope,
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
