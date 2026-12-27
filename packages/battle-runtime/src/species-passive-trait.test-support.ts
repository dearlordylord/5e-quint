// The species trait battles shared by the identity table and the route replay.
import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
import { decodeSpeciesRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import speciesDragonbornInput from "../../surface/content/species_dragonborn.json";
import {
  battleId,
  combatantId,
  startBattle,
  type BattleState,
} from "./index.ts";
import {
  dwarfDwarvenResilienceUnitId,
  speciesDragonbornDamageResistanceUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { characterCreature } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-profile-admission.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  characterSeed,
  spellRecord,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

export const speciesGoliathPowerfulBuildUnitId =
  "species_goliath_powerful_build";

export const dragonbornDamageResistanceTargetId = combatantId(
  "species-passive-dragonborn-target",
);

export const dwarvenResilienceTargetId = combatantId(
  "species-passive-dwarf-target",
);

const dragonbornSpeciesRecord = decodeSpeciesRecordSync(speciesDragonbornInput);

if (dragonbornSpeciesRecord.species !== "dragonborn") {
  throw new Error("Expected Dragonborn species source record.");
}

const selectedDraconicAncestry =
  dragonbornSpeciesRecord.draconicAncestry.damageType.options.find(
    (option) => option.id === "red",
  );

if (selectedDraconicAncestry === undefined) {
  throw new Error("Expected Red Draconic Ancestry source option.");
}

const draconicAncestrySourceFacts = {
  draconicAncestryDamageType: selectedDraconicAncestry.damageType,
} as const;

export function dragonbornDamageResistanceBattle(): BattleState {
  const unit = unitLibrary.requireUnit(speciesDragonbornDamageResistanceUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
    sourceFacts: draconicAncestrySourceFacts,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const result = startBattle({
    battleId: battleId("species-passive-dragonborn-resistance"),
    combatants: [
      characterCreature({
        combatantId: dragonbornDamageResistanceTargetId,
        displayName: "Dragonborn Target",
        initiative: 10,
        characterUnitRefs: [unitRef.success],
      }),
      characterCreature({
        combatantId: combatantId("species-passive-dragonborn-attacker"),
        displayName: "Attacker",
        initiative: 5,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function dwarvenResilienceBattle(): BattleState {
  const unit = unitLibrary.requireUnit(dwarfDwarvenResilienceUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const result = startBattle({
    battleId: battleId("species-passive-dwarven-resilience"),
    combatants: [
      characterCreature({
        combatantId: dwarvenResilienceTargetId,
        displayName: "Dwarf Target",
        initiative: 10,
        unitFeatures: [characterBattleFeatureInitForTest(unit)],
        characterUnitRefs: [unitRef.success],
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Attacker",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("ray_of_sickness")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}
