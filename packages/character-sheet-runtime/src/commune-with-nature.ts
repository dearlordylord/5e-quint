// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.commune-with-nature-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.nature-exploration-facts
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { PositiveInteger, spellSlotLevel } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import type { CharacterSheetSpellSource } from "./character-spell-projection.ts";
import { Result } from "effect";

import {
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetCommuneWithNatureInvocation,
  type CharacterSheetCommuneWithNatureResult,
  type CharacterSheetIssue,
} from "./sheet-types.ts";
import { hasSingleDirectSelfNoEffectPhase } from "./spell-profile-shape.ts";

import { castPreparedSpell } from "./prepared-spell-cast.ts";

const COMMUNE_WITH_NATURE_SPELL_ID = "commune_with_nature" as const;
const COMMUNE_WITH_NATURE_SPELL_LEVEL = spellSlotLevel(5);

export function castCommuneWithNature<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetCommuneWithNatureResult<History>,
  CharacterSheetIssue
> {
  return castPreparedSpell({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    spellId: authoredUnitId(COMMUNE_WITH_NATURE_SPELL_ID),
    spellLevel: COMMUNE_WITH_NATURE_SPELL_LEVEL,
    spellName: "Commune with Nature",
    invocation: (spell) => {
      return communeWithNatureInvocationFromSpell(spell);
    },
  });
}

function communeWithNatureInvocationFromSpell(
  spell: CharacterSheetSpellSource,
): Result.Result<
  CharacterSheetCommuneWithNatureInvocation,
  CharacterSheetIssue
> {
  /* v8 ignore start -- @preserve -- The catalog record failed the exact authored level-5 Commune with Nature support profile required by this projector. */
  if (
    spell.mechanics.family !== "activation" ||
    spell.mechanics.level !== 5 ||
    spell.mechanics.range.kind !== "self" ||
    spell.mechanics.castingTime.kind !== "minutes" ||
    spell.mechanics.duration.kind !== "instantaneous"
  ) {
    return characterSheetIssue(
      "Commune with Nature requires the supported self-range level-5 Divination profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The catalog record has Commune with Nature facts but no supported direct self phase. */
  if (!hasSingleDirectSelfNoEffectPhase(spell)) {
    return characterSheetIssue(
      "Commune with Nature requires the supported direct self exploration-query profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    tag: "communeWithNature",
    spellId: spell.unitId,
    spellLevel: spell.mechanics.level,
    spellSlotCost: {
      kind: "ordinary",
      spellLevel: COMMUNE_WITH_NATURE_SPELL_LEVEL,
    },
    preparationRequirement: "prepared",
    requiredSpellAccess: "class_prepared",
    facts: {
      count: PositiveInteger(3),
      answerOwner: "gm",
      scope: {
        outdoorsRadiusMiles: 3,
        naturalUndergroundRadiusFeet: 300,
        blockedWhenNatureReplacedByConstruction: true,
      },
      categories: [
        "settlements",
        "planar_portals",
        "powerful_creatures",
        "plants_minerals_beasts",
        "bodies_of_water",
      ],
    },
  });
}
