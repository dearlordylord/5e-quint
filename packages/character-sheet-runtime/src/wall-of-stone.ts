// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.wall-of-stone-session-invocation
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.wall-of-stone-object-barrier-contract
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { timeSpanDuration } from "@dnd/shared/elapsed-time";
import { spellSlotLevel } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/character-creation-runtime";
import type { CharacterSheetSpellSource } from "./character-spell-projection.ts";
import { Result } from "effect";

import {
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetWallOfStoneInvocation,
  type CharacterSheetWallOfStonePlacement,
  type CharacterSheetWallOfStoneResult,
  type CharacterSheetWallOfStoneShape,
} from "./sheet-types.ts";

import { castPreparedSpell } from "./prepared-spell-cast.ts";

const WALL_OF_STONE_SPELL_ID = "wall_of_stone" as const;
const WALL_OF_STONE_SPELL_LEVEL = spellSlotLevel(5);
const WALL_OF_STONE_RANGE_FEET = 120;
const WALL_OF_STONE_DURATION_MINUTES = 10;
const WALL_OF_STONE_PANEL_COUNT = 10;
const WALL_OF_STONE_PANEL_WIDTH_FEET = 10;
const WALL_OF_STONE_STANDARD_PANEL_HEIGHT_FEET = 10;
const WALL_OF_STONE_THIN_PANEL_HEIGHT_FEET = 20;
const WALL_OF_STONE_STANDARD_THICKNESS_INCHES = 6;
const WALL_OF_STONE_THIN_THICKNESS_INCHES = 3;
const WALL_OF_STONE_PUSH_FEET = 5;
const WALL_OF_STONE_PANEL_AC = 15;
const WALL_OF_STONE_HP_PER_INCH = 30;
const WALL_OF_STONE_DAMAGE_IMMUNITIES = ["poison", "psychic"] as const;

export function castWallOfStone<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly placement: CharacterSheetWallOfStonePlacement;
  readonly shape: CharacterSheetWallOfStoneShape;
}): Result.Result<
  CharacterSheetWallOfStoneResult<History>,
  CharacterSheetIssue
> {
  return castPreparedSpell({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    spellId: authoredUnitId(WALL_OF_STONE_SPELL_ID),
    spellLevel: WALL_OF_STONE_SPELL_LEVEL,
    spellName: "Wall of Stone",
    invocation: (spell) => {
      const shapeIssue = wallOfStoneShapeIssue(input.shape);
      if (shapeIssue !== null) return characterSheetIssue(shapeIssue);
      return wallOfStoneInvocationFromSpell({
        spell: spell,
        placement: input.placement,
        shape: input.shape,
      });
    },
  });
}

function wallOfStoneShapeIssue(
  shape: CharacterSheetWallOfStoneShape,
): string | null {
  /* v8 ignore start -- @preserve -- These branches reject malformed panel count, contiguity, or dimensions outside the narrowed Wall of Stone shape contract. */
  if (shape.panelCount !== WALL_OF_STONE_PANEL_COUNT) {
    return "Wall of Stone requires ten panels.";
  }
  if (
    shape.panelWidthFeet !== WALL_OF_STONE_PANEL_WIDTH_FEET ||
    shape.panelContiguity !== "table_witnessed"
  ) {
    return "Wall of Stone requires contiguous 10-foot-wide panels.";
  }
  const standardPanels =
    shape.panelHeightFeet === WALL_OF_STONE_STANDARD_PANEL_HEIGHT_FEET &&
    shape.thicknessInches === WALL_OF_STONE_STANDARD_THICKNESS_INCHES;
  const thinPanels =
    shape.panelHeightFeet === WALL_OF_STONE_THIN_PANEL_HEIGHT_FEET &&
    shape.thicknessInches === WALL_OF_STONE_THIN_THICKNESS_INCHES;
  if (!standardPanels && !thinPanels) {
    return "Wall of Stone panels must be either 10-by-10 feet and 6 inches thick or 10-by-20 feet and 3 inches thick.";
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function wallOfStoneInvocationFromSpell(input: {
  readonly spell: CharacterSheetSpellSource;
  readonly placement: CharacterSheetWallOfStonePlacement;
  readonly shape: CharacterSheetWallOfStoneShape;
}): Result.Result<CharacterSheetWallOfStoneInvocation, CharacterSheetIssue> {
  const spell = input.spell;
  /* v8 ignore start -- @preserve -- The catalog record failed the exact authored level-5 Wall of Stone support profile required by this projector. */
  if (
    spell.mechanics.family !== "activation" ||
    spell.mechanics.level !== 5 ||
    spell.mechanics.school !== "evocation" ||
    spell.mechanics.range.kind !== "point" ||
    spell.mechanics.range.feet !== WALL_OF_STONE_RANGE_FEET ||
    spell.mechanics.castingTime.kind !== "action" ||
    spell.mechanics.duration.kind !== "concentration" ||
    spell.mechanics.duration.upTo.unit !== "minute" ||
    spell.mechanics.duration.upTo.amount !== WALL_OF_STONE_DURATION_MINUTES ||
    spell.mechanics.duration.permanentIfMaintainedFull !== true ||
    spell.mechanics.components.v !== true ||
    spell.mechanics.components.s !== true ||
    spell.mechanics.components.material.kind !== "present"
  ) {
    return characterSheetIssue(
      "Wall of Stone requires the supported level-5 stone wall profile.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- The catalog record has Wall of Stone spell facts but no supported created-wall phase. */
  if (!hasSupportedWallOfStonePhase(spell)) {
    return characterSheetIssue(
      "Wall of Stone requires the supported created wall object profile.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const duration = timeSpanDuration(spell.mechanics.duration.upTo);
  /* v8 ignore start -- @preserve -- The exact ten-minute duration admitted above is always accepted by the elapsed-time parser. */
  if (Result.isFailure(duration)) {
    return characterSheetIssue("Wall of Stone requires a supported duration.");
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    tag: "wallOfStone",
    spellId: spell.unitId,
    spellLevel: spell.mechanics.level,
    spellSlotCost: {
      kind: "ordinary",
      spellLevel: WALL_OF_STONE_SPELL_LEVEL,
    },
    preparationRequirement: "prepared",
    requiredSpellAccess: "class_prepared",
    castingTime: { kind: "action" },
    rangeFeet: WALL_OF_STONE_RANGE_FEET,
    duration: duration.success,
    concentrationRequired: true,
    permanentIfMaintainedFullDuration: true,
    placement: input.placement,
    shape: input.shape,
    wall: {
      material: "nonmagical_solid_stone",
      anyShapeDesiredOwner: "table",
      initialCreaturePush: {
        trigger: "wall_cuts_through_creature_space",
        distanceFeet: WALL_OF_STONE_PUSH_FEET,
        sideChoiceOwner: "caster_and_table",
      },
      enclosureEscape: {
        savingThrowAbility: "dex",
        onSuccess: "may_use_reaction_move_up_to_speed",
        owner: "table",
      },
      durability: {
        ac: WALL_OF_STONE_PANEL_AC,
        hitPointsPerInchOfThickness: WALL_OF_STONE_HP_PER_INCH,
        damageImmunities: [...WALL_OF_STONE_DAMAGE_IMMUNITIES],
        panelDamageOwner: "table_object_state",
        connectedPanelCollapseOwner: "dm_table",
      },
      permanence: {
        ifConcentrationMaintainedFullDuration: true,
        cannotBeDispelled: true,
      },
      disappearsWhenSpellEndsBeforePermanence: true,
    },
  });
}

function hasSupportedWallOfStonePhase(
  spell: CharacterSheetSpellSource,
): boolean {
  /* v8 ignore next -- @preserve -- Unsupported authored Wall of Stone data: admission requires activation mechanics before phase projection. */
  if (spell.mechanics.family !== "activation") return false;
  return spell.mechanics.phases.some((phase) => {
    /* v8 ignore start -- @preserve -- Unsupported authored Wall of Stone data: every admitted phase must carry the required direct point-origin wall attachment. */
    if (
      phase.kind !== "direct" ||
      phase.attachment.kind !== "hole" ||
      phase.attachment.value.kind !== "area" ||
      phase.attachment.value.origin.kind !== "point_within_range" ||
      !isSupportedWallOfStoneLine(phase.attachment.value.shape)
    ) {
      return false;
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore next -- @preserve -- Unsupported authored Wall of Stone data: the admitted wall phase requires an explicit composite effect list. */
    return (phase.effects ?? []).some(
      (effect) =>
        isRecord(effect) &&
        effect.kind === "composite" &&
        Array.isArray(effect.effects) &&
        hasCreateStoneWallEffect(effect.effects) &&
        hasWallPushEffect(effect.effects),
    );
  });
}

function hasCreateStoneWallEffect(effects: readonly unknown[]): boolean {
  return effects.some(
    (effect) =>
      isRecord(effect) &&
      effect.kind === "create_object" &&
      effect.maxSize === "gargantuan" &&
      isSupportedWallOfStoneLine(effect.shape) &&
      isSupportedWallDurability(effect.durability),
  );
}

function hasWallPushEffect(effects: readonly unknown[]): boolean {
  return effects.some(
    (effect) =>
      isRecord(effect) &&
      effect.kind === "force_move" &&
      effect.movementKind === "push" &&
      effect.distanceFeet === WALL_OF_STONE_PUSH_FEET,
  );
}

function isSupportedWallOfStoneLine(shape: unknown): boolean {
  return (
    isRecord(shape) &&
    shape.kind === "line" &&
    shape.lengthFeet ===
      WALL_OF_STONE_PANEL_COUNT * WALL_OF_STONE_PANEL_WIDTH_FEET &&
    shape.widthFeet === WALL_OF_STONE_PANEL_WIDTH_FEET
  );
}

function isSupportedWallDurability(durability: unknown): boolean {
  return (
    isRecord(durability) &&
    durability.acValue === WALL_OF_STONE_PANEL_AC &&
    durability.hpPerSection === WALL_OF_STONE_HP_PER_INCH &&
    Array.isArray(durability.damageImmunities) &&
    sameStringSet(
      durability.damageImmunities.filter(
        (damageType): damageType is string => typeof damageType === "string",
      ),
      WALL_OF_STONE_DAMAGE_IMMUNITIES,
    )
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === "object";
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
