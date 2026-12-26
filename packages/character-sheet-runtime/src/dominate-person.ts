// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.dominate-person-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.dominate-person-command-control
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  timeSpanDuration,
  type TimeSpanDuration,
} from "@dnd/shared/elapsed-time";
import { spellSlotLevel, type SpellSlotLevel } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import type { CharacterSheetSpellSource } from "./character-spell-projection.ts";
import { Result } from "effect";

import {
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetDominatePersonInvocation,
  type CharacterSheetDominatePersonOutcome,
  type CharacterSheetDominatePersonResult,
  type CharacterSheetDominatePersonTarget,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
import { hasWisdomSaveGatePhase } from "./spell-profile-shape.ts";

import { castPreparedSpell } from "./prepared-spell-cast.ts";

const DOMINATE_PERSON_SPELL_ID = "dominate_person" as const;
const DOMINATE_PERSON_SPELL_LEVEL = spellSlotLevel(5);
const DOMINATE_PERSON_RANGE_FEET = 60;
const DOMINATE_PERSON_DURATION_MINUTES = 1;

export function castDominatePerson<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly target: CharacterSheetDominatePersonTarget;
  readonly castLevel?: SpellSlotLevel;
}): Result.Result<
  CharacterSheetDominatePersonResult<History>,
  CharacterSheetIssue
> {
  return castPreparedSpell({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    spellId: authoredUnitId(DOMINATE_PERSON_SPELL_ID),
    spellLevel: input.castLevel ?? DOMINATE_PERSON_SPELL_LEVEL,
    spellName: "Dominate Person",
    invocation: (spell) => {
      const castLevel = input.castLevel ?? DOMINATE_PERSON_SPELL_LEVEL;
      if (castLevel < DOMINATE_PERSON_SPELL_LEVEL) {
        return characterSheetIssue(
          "Dominate Person requires a level-5 or higher spell slot.",
        );
      }
      const targetIssue = dominatePersonTargetIssue(input.target);
      /* v8 ignore next -- @preserve -- Malformed Dominate Person request: target facts are parsed by the narrowed request contract before invocation projection. */
      if (targetIssue !== null) return characterSheetIssue(targetIssue);
      return dominatePersonInvocationFromSpell({
        spell: spell,
        target: input.target,
        castLevel,
      });
    },
  });
}

function dominatePersonTargetIssue(
  target: CharacterSheetDominatePersonTarget,
): string | null {
  /* v8 ignore start -- @preserve -- These branches reject malformed visibility, creature-type, or save facts outside the narrowed Dominate Person target contract. */
  if (target.visibleByCaster !== true || target.withinRangeFeet !== 60) {
    return "Dominate Person targets must be visible Humanoids within 60 feet.";
  }
  if (target.creatureType !== "humanoid") {
    return "Dominate Person requires a Humanoid target.";
  }
  if (
    target.savingThrowOutcome.tag !== "succeeded" &&
    target.savingThrowOutcome.tag !== "failed"
  ) {
    return "Dominate Person requires a Wisdom Saving Throw outcome.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function dominatePersonInvocationFromSpell(input: {
  readonly spell: CharacterSheetSpellSource;
  readonly target: CharacterSheetDominatePersonTarget;
  readonly castLevel: SpellSlotLevel;
}): Result.Result<CharacterSheetDominatePersonInvocation, CharacterSheetIssue> {
  const spell = input.spell;
  /* v8 ignore start -- @preserve -- The catalog record failed the exact authored level-5 Dominate Person support profile required by this projector. */
  if (
    spell.mechanics.family !== "activation" ||
    spell.mechanics.level !== 5 ||
    spell.mechanics.school !== "enchantment" ||
    spell.mechanics.range.kind !== "point" ||
    spell.mechanics.range.feet !== DOMINATE_PERSON_RANGE_FEET ||
    spell.mechanics.castingTime.kind !== "action" ||
    spell.mechanics.duration.kind !== "concentration" ||
    spell.mechanics.duration.upTo.unit !== "minute" ||
    spell.mechanics.duration.upTo.amount !== DOMINATE_PERSON_DURATION_MINUTES ||
    spell.mechanics.components.v !== true ||
    spell.mechanics.components.s !== true ||
    spell.mechanics.components.material.kind !== "absent"
  ) {
    return characterSheetIssue(
      "Dominate Person requires the supported level-5 Enchantment mental-control profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const hasSaveGatePhase = hasWisdomSaveGatePhase(
    spell,
    "dominate_person_target",
    (phase, attachment) =>
      attachment.value.kind === "target" &&
      isDominatePersonTargetSelection(attachment.value.selection) &&
      phase.onFail.kind === "apply_condition" &&
      phase.onFail.condition === "charmed" &&
      phase.onSuccess.kind === "none" &&
      hasDamageTriggeredEndingRepeatSave(phase.repeatSaves),
  );
  /* v8 ignore start -- @preserve -- The catalog record has Dominate Person spell facts but no supported Wisdom save/control phase. */
  if (!hasSaveGatePhase) {
    return characterSheetIssue(
      "Dominate Person requires the supported Wisdom save Charmed control profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const duration = dominatePersonDuration(
    spell.mechanics.duration.upTo,
    input.castLevel,
  );
  /* v8 ignore start -- @preserve -- Authored positive duration tiers are accepted by the elapsed-time parser. */
  if (Result.isFailure(duration)) {
    return characterSheetIssue(
      "Dominate Person requires a supported duration.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    tag: "dominate_person",
    spellId: spell.unitId,
    spellLevel: spell.mechanics.level,
    spellSlotCost: {
      kind: "ordinary",
      spellLevel: input.castLevel,
    },
    preparationRequirement: "prepared",
    requiredSpellAccess: "class_prepared",
    castingTime: { kind: "action" },
    rangeFeet: DOMINATE_PERSON_RANGE_FEET,
    components: ["v", "s"],
    target: input.target,
    savingThrow: {
      ability: "wis",
      dc: "caster_spell_save_dc",
      advantageIfCasterOrAlliesAreFightingTarget:
        input.target.fightingCasterOrAllies,
    },
    outcome: dominatePersonOutcome({
      target: input.target,
      duration: duration.success,
    }),
  });
}

function dominatePersonDuration(
  span: Extract<
    CharacterSheetSpellSource["mechanics"]["duration"],
    { readonly kind: "concentration" }
  >["upTo"],
  castLevel: SpellSlotLevel,
) {
  return timeSpanDuration({
    unit: span.unit,
    amount: (span.upcastTiers ?? []).reduce(
      (amount, tier) => (tier.atSlot <= castLevel ? tier.amount : amount),
      span.amount,
    ),
  });
}

function isDominatePersonTargetSelection(selection: unknown): boolean {
  /* v8 ignore next -- @preserve -- Unsupported authored Dominate Person data: its target selection must be a record. */
  if (selection === null || typeof selection !== "object") return false;
  /* v8 ignore next -- @preserve -- Unsupported authored Dominate Person data: its target selection must use the one-target mode. */
  if (!("mode" in selection) || selection.mode !== "one") return false;
  /* v8 ignore start -- @preserve -- Unsupported authored Dominate Person data: the admitted target-selection record requires explicit targetKinds and typeFilter fields. */
  const targetKinds =
    "targetKinds" in selection ? selection.targetKinds : undefined;
  const typeFilter =
    "typeFilter" in selection ? selection.typeFilter : undefined;
  /* v8 ignore stop -- @preserve */
  return (
    Array.isArray(targetKinds) &&
    targetKinds.length === 1 &&
    targetKinds[0] === "creature" &&
    Array.isArray(typeFilter) &&
    typeFilter.length === 1 &&
    typeFilter[0] === "humanoid"
  );
}

function hasDamageTriggeredEndingRepeatSave(repeatSaves: unknown): boolean {
  /* v8 ignore next -- @preserve -- Unsupported authored Dominate Person data: repeat saves must be represented as an operation list. */
  if (!Array.isArray(repeatSaves)) return false;
  return repeatSaves.some(
    (repeatSave) =>
      repeatSave !== null &&
      typeof repeatSave === "object" &&
      "cadence" in repeatSave &&
      repeatSave.cadence === "on_target_takes_damage" &&
      "onSuccess" in repeatSave &&
      repeatSave.onSuccess === "ends_on_target",
  );
}

function dominatePersonOutcome(input: {
  readonly target: CharacterSheetDominatePersonTarget;
  readonly duration: TimeSpanDuration;
}): CharacterSheetDominatePersonOutcome {
  if (input.target.savingThrowOutcome.tag === "succeeded") {
    return {
      tag: "savingThrowSucceeded",
      affected: false,
    };
  }
  return {
    tag: "savingThrowFailed",
    affected: true,
    condition: "charmed",
    duration: input.duration,
    concentrationRequired: true,
    telepathicCommandLink: {
      actionCost: "none",
      commandTransmissionOwner: "character-sheet-session",
      obedienceAdjudicationOwner: "table",
    },
    repeatSave: {
      trigger: "target_takes_damage",
      ability: "wis",
      dc: "caster_spell_save_dc",
      onSuccess: "ends_on_target",
      observationOwner: "table-session",
    },
  };
}
