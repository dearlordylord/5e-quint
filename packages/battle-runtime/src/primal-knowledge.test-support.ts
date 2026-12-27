// A Barbarian with Primal Knowledge who can Hide (SRD 5.2.1 classes.md,
// "Level 3: Primal Knowledge").
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import {
  battleId,
  characterSeed,
  goblinId,
  hidePrerequisites,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  type BattleRuntimeSession,
} from "./battle-runtime.test-support.ts";
import { barbarianId } from "./rage-strength-advantage.test-support.ts";

const primalKnowledge = unitLibrary.requireUnit("barbarian_primal_knowledge");

/** A Barbarian 3 (20), a caster (15) and a Goblin (10). */
export function barbarianBattle(
  input: {
    readonly primalKnowledge?: boolean;
    readonly level?: number;
    readonly conditions?: readonly "poisoned"[];
  } = {},
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle-primal-knowledge-checks"),
    combatants: [
      characterSeed({
        combatantId: barbarianId,
        displayName: "Barbarian",
        initiative: 20,
        classLevels: [{ className: "barbarian", level: input.level ?? 3 }],
        resources: [{ unit: unitLibrary.requireUnit("barbarian_rage") }],
        characterUnitRefs:
          input.primalKnowledge === false
            ? []
            : [supportedBattleUnitRef(primalKnowledge)],
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        conditions: input.conditions ?? [],
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Caster",
        initiative: 15,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("entangle")],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
    hidePrerequisites: hidePrerequisites([
      [barbarianId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
}
