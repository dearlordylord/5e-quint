// KERNEL-COVERAGE: runtime-owner CREATION.MULTICLASS.SPELL_SLOTS
import { Result } from "effect";
import { multiclassSpellSlots } from "@dnd/shared-algebras/multiclass-spell-slots-algebra";
import { classUnitRecordFromUnitId } from "./character-progression-algebra.ts";
import {
  progressionClassLevels,
  type CharacterProgression,
} from "./character-progression-types.ts";
import { projectClassDefinitionFacts } from "./character-definition-projection.ts";
import {
  classSpellcastingCreationAtLevel,
  isPactMagicSpellcastingCreation,
} from "./class-spellcasting.ts";
import type {
  CharacterBuildSpellSlotPools,
  CreationUnitCatalog,
} from "./types.ts";

/**
 * RAW: SRD 5.2.1 character-creation.md Multiclassing > Spellcasting: a character
 * with the Spellcasting feature from one class has that class's Spell Slots, and
 * one with it from more than one class has the slots of the Multiclass
 * Spellcaster table. Pact Magic is another feature with its own slots, so it
 * never counts here.
 */
export function spellcastingSlotPoolForProgression(input: {
  readonly progression: CharacterProgression;
  readonly unitLibrary: CreationUnitCatalog;
}): Pick<CharacterBuildSpellSlotPools, "spellcasting"> {
  const spellcastingClasses = progressionClassLevels(input.progression).flatMap(
    ({ classUnitId, classLevel }) => {
      const classUnit = classUnitRecordFromUnitId({
        unitLibrary: input.unitLibrary,
        classUnitId,
      });
      /* v8 ignore next -- @preserve -- Callers have already read every class of the progression from this catalog. */
      if (Result.isFailure(classUnit)) return [];
      const facts = projectClassDefinitionFacts(classUnit.success);
      const spellcasting = classSpellcastingCreationAtLevel(
        "spellcasting" in facts ? facts.spellcasting : undefined,
        classLevel,
      );
      return spellcasting === undefined ||
        isPactMagicSpellcastingCreation(spellcasting)
        ? []
        : [
            {
              className: facts.className,
              classLevel,
              ownSlots: spellcasting.spellSlotProjection.slots,
            },
          ];
    },
  );
  const [first, ...others] = spellcastingClasses;
  if (first === undefined) return {};
  return {
    spellcasting: {
      kind: "spellcasting",
      slots:
        others.length === 0
          ? first.ownSlots
          : multiclassSpellSlots(spellcastingClasses),
    },
  };
}
