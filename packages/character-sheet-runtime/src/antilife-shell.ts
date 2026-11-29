// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.antilife-shell-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.antilife-shell-barrier-contract
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { timeSpanDuration } from "@dnd/shared/elapsed-time";
import { spellSlotLevel } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import type { CharacterSheetSpellSource } from "./character-spell-projection.ts";
import { Result } from "effect";

import {
  ANTILIFE_SHELL_ALLOWED_BARRIER_INTERACTION_VALUES,
  ANTILIFE_SHELL_EXCEPTED_CREATURE_TYPE_VALUES,
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetAntilifeShellBarrierPlacement,
  type CharacterSheetAntilifeShellInvocation,
  type CharacterSheetAntilifeShellResult,
  type CharacterSheetIssue,
} from "./sheet-types.ts";

import { castPreparedSpell } from "./prepared-spell-cast.ts";

const ANTILIFE_SHELL_SPELL_ID = "antilife_shell" as const;
const ANTILIFE_SHELL_SPELL_LEVEL = spellSlotLevel(5);
const ANTILIFE_SHELL_DURATION_HOURS = 1;
const ANTILIFE_SHELL_RADIUS_FEET = 10;

export function castAntilifeShell<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly placement: CharacterSheetAntilifeShellBarrierPlacement;
}): Result.Result<
  CharacterSheetAntilifeShellResult<History>,
  CharacterSheetIssue
> {
  return castPreparedSpell({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    spellId: authoredUnitId(ANTILIFE_SHELL_SPELL_ID),
    spellLevel: ANTILIFE_SHELL_SPELL_LEVEL,
    spellName: "Antilife Shell",
    invocation: (spell) => {
      return antilifeShellInvocationFromSpell({
        spell: spell,
        placement: input.placement,
      });
    },
  });
}

function antilifeShellInvocationFromSpell(input: {
  readonly spell: CharacterSheetSpellSource;
  readonly placement: CharacterSheetAntilifeShellBarrierPlacement;
}): Result.Result<CharacterSheetAntilifeShellInvocation, CharacterSheetIssue> {
  const spell = input.spell;
  /* v8 ignore start -- @preserve -- The catalog record failed the exact authored level-5 Antilife Shell support profile required by this projector. */
  if (
    spell.mechanics.family !== "ongoing_effect" ||
    spell.mechanics.level !== 5 ||
    spell.mechanics.school !== "abjuration" ||
    spell.mechanics.range.kind !== "self" ||
    spell.mechanics.castingTime.kind !== "action" ||
    spell.mechanics.duration.kind !== "concentration" ||
    spell.mechanics.duration.upTo.unit !== "hour" ||
    spell.mechanics.duration.upTo.amount !== ANTILIFE_SHELL_DURATION_HOURS ||
    spell.mechanics.components.v !== true ||
    spell.mechanics.components.s !== true ||
    spell.mechanics.components.material.kind !== "absent"
  ) {
    return characterSheetIssue(
      "Antilife Shell requires the supported level-5 creature barrier profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  /* v8 ignore start -- @preserve -- The catalog record has Antilife Shell facts but no supported self-originating Emanation. */
  if (!hasSupportedAntilifeShellAttachment(spell)) {
    return characterSheetIssue(
      "Antilife Shell requires the supported self-originating Emanation profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The catalog record has Antilife Shell facts but no supported passage-prevention operation. */
  if (!hasSupportedAntilifeShellOperation(spell)) {
    return characterSheetIssue(
      "Antilife Shell requires the supported creature passage prevention profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const duration = timeSpanDuration(spell.mechanics.duration.upTo);
  /* v8 ignore start -- @preserve -- The authored Antilife Shell duration is always accepted by the elapsed-time parser. */
  if (Result.isFailure(duration)) {
    return characterSheetIssue("Antilife Shell requires a supported duration.");
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    tag: "antilifeShell",
    spellId: spell.unitId,
    spellLevel: spell.mechanics.level,
    spellSlotCost: {
      kind: "ordinary",
      spellLevel: ANTILIFE_SHELL_SPELL_LEVEL,
    },
    preparationRequirement: "prepared",
    requiredSpellAccess: "class_prepared",
    castingTime: { kind: "action" },
    range: { kind: "self" },
    duration: duration.success,
    concentrationRequired: true,
    placement: input.placement,
    barrier: {
      origin: "caster",
      shape: {
        kind: "emanation",
        radiusFeet: ANTILIFE_SHELL_RADIUS_FEET,
        movesWithCaster: true,
      },
      prevents: ["creature_passage", "creature_reach_through"],
      exceptCreatureTypes: [...ANTILIFE_SHELL_EXCEPTED_CREATURE_TYPE_VALUES],
      allowedThroughBarrier: [
        ...ANTILIFE_SHELL_ALLOWED_BARRIER_INTERACTION_VALUES,
      ],
      crossingMembershipOwner: "table",
      forcedPassageByCasterMovement: {
        endsSpell: true,
        owner: "table",
      },
    },
  });
}

function hasSupportedAntilifeShellAttachment(
  spell: CharacterSheetSpellSource,
): boolean {
  /* v8 ignore next -- @preserve -- Unsupported authored Antilife Shell data: admission requires ongoing-effect mechanics before attachment projection. */
  if (spell.mechanics.family !== "ongoing_effect") return false;
  const attachment = spell.mechanics.attachment;
  return (
    attachment.kind === "area" &&
    attachment.origin.kind === "self" &&
    attachment.shape.kind === "emanation" &&
    attachment.shape.radiusFeet === ANTILIFE_SHELL_RADIUS_FEET
  );
}

function hasSupportedAntilifeShellOperation(
  spell: CharacterSheetSpellSource,
): boolean {
  /* v8 ignore next -- @preserve -- Unsupported authored Antilife Shell data: admission requires ongoing-effect mechanics before operation projection. */
  if (spell.mechanics.family !== "ongoing_effect") return false;
  return spell.mechanics.operations.some((operation) => {
    const effect = operation.effect;
    return (
      operation.trigger.kind === "passive" &&
      effect.kind === "prevent_creature_passage" &&
      sameStringSet(
        effect.exceptCreatureTypes,
        ANTILIFE_SHELL_EXCEPTED_CREATURE_TYPE_VALUES,
      ) &&
      sameStringSet(
        effect.allowsThroughBarrier,
        ANTILIFE_SHELL_ALLOWED_BARRIER_INTERACTION_VALUES,
      )
    );
  });
}

function sameStringSet(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    right.every((value) => left.some((candidate) => candidate === value))
  );
}
