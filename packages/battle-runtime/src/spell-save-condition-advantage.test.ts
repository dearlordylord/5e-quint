import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleFill } from "./index.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  abilityChoiceFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

// character-origins.md:172,229,287 gives Advantage to avoid Poisoned,
// Charmed, and Frightened respectively, regardless of the spell procedure.
describe("a trait follows the condition a spell's failed save applies", () => {
  test.each([
    ["hypnotic_pattern", 3, "species_elf_fey_ancestry", "advantage"],
    ["contagion", 5, "dwarf_dwarven_resilience", "advantage"],
    ["hold_person", 2, "species_elf_fey_ancestry", "normal"],
    ["compulsion", 4, "species_elf_fey_ancestry", "advantage"],
    ["fear", 3, "species_halfling_brave", "advantage"],
  ] as const)(
    "the %s save follows its trait",
    (spellId, slotLevel, traitId, expected) => {
      const trait = unitLibrary.requireUnit(traitId);
      const unitRef = battleUnitRefWithSupportProfiles({
        unitRef: { unitId: trait.id },
        unit: trait,
      });
      if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
      const session = spellBattle({
        preparedSpells: [spellRecord(spellId)],
        spellSlots: [{ spellLevel: slotLevel, count: 1 }],
        targetUnitFeatures: [characterBattleFeatureInitForTest(trait)],
        targetUnitRefs: [unitRef.success],
      });
      const act = spellAct({ session, spellId, slotLevel });
      const fills: BattleFill[] = [];
      let result = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
      while (
        result.tag === "needsHoles" &&
        !battleResolutionHolesForTest(result).some(
          ({ kind }) => kind === "savingThrowOutcome",
        )
      ) {
        const [hole] = battleResolutionHolesForTest(result);
        if (hole?.kind === "targetChoice")
          fills.push(
            spellTargetFill(hole, spellId, spellCasterId, spellTargetId),
          );
        else if (hole?.kind === "spellTargetList")
          fills.push(
            spellTargetListFill(hole, spellCasterId, spellId, [spellTargetId]),
          );
        else if (hole?.kind === "abilityChoice")
          fills.push(abilityChoiceFill(hole, "wis"));
        else throw new Error(`Unexpected pre-save question ${hole?.kind}.`);
        result = resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills,
        });
      }
      const hole = requireResultHole(result, "savingThrowOutcome");
      const actual =
        hole.targetRollModes?.find(({ targetId }) => targetId === spellTargetId)
          ?.rollMode ?? "normal";
      expect(actual).toBe(expected);
    },
  );
});
