import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  classSpellListForClassName,
  type UnitCatalog,
} from "@dnd/surface/surface/unit-catalog-core";
import { Match, Option } from "effect";

export const CLASS_SPELL_CHOICE_KINDS = ["cantrip", "leveledSpell"] as const;
export type ClassSpellChoiceKind = (typeof CLASS_SPELL_CHOICE_KINDS)[number];

/**
 * A chosen spell that a class spell list names and the catalog has no record
 * for, so Battle leaves it out. Any class's list counts: a feature can let a
 * class choose from other lists, as the Bard's Magical Secrets does, and
 * creation and level gain have already checked the choice.
 */
export function classSpellChoiceIsRuntimeDetached(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
  readonly choiceKind: ClassSpellChoiceKind;
}): boolean {
  if (Option.isSome(input.unitLibrary.getUnit(input.spellId))) {
    return false;
  }
  return input.unitLibrary.listUnits().some((unit) => {
    if (unit.kind !== "class") return false;
    const classSpellList = classSpellListForClassName({
      unitLibrary: input.unitLibrary,
      className: unit.className,
    });
    return (
      Match.value(input.choiceKind).pipe(
        Match.when("cantrip", () =>
          classSpellList?.cantrips.includes(input.spellId),
        ),
        Match.when("leveledSpell", () =>
          classSpellList?.leveled.some(
            (spell) => spell.spellId === input.spellId,
          ),
        ),
        Match.exhaustive,
      ) === true
    );
  });
}

export function omitRuntimeDetachedClassSpellChoices(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellIds: readonly UnitRecord["id"][];
  readonly choiceKind: ClassSpellChoiceKind;
}): readonly UnitRecord["id"][] {
  return input.spellIds.filter(
    (spellId) =>
      !classSpellChoiceIsRuntimeDetached({
        unitLibrary: input.unitLibrary,
        spellId,
        choiceKind: input.choiceKind,
      }),
  );
}
