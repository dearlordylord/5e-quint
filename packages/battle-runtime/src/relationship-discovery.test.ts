import { describe, expect, it } from "vitest";

import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { weaponMasteryCleaveTargetHole } from "./battle-reducer/attack-roll.ts";
import {
  battleId,
  characterSeed,
  combatantId,
  discoverBattleActCandidates,
  fighterId,
  goblinId,
  startBattleRight,
  statBlockCreatureInit,
  wizardId,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import {
  helpAttackAllyChoices,
  helpAttackTargetChoices,
} from "./battle-reducer/help-attack.ts";

const secondTargetId = combatantId("relationship-discovery-second-target");

describe("relationship discovery", () => {
  it("keeps Help candidates independent of global relationship partitions", () => {
    expect(helpDiscovery(relationshipDiscoveryBattle())).toEqual({
      actDiscovered: true,
      tableChosenAllyDiscovered: true,
      tableChosenEnemyDiscovered: true,
      helperExcluded: true,
      selectedAllyExcludedFromEnemy: true,
      terminalCandidateExcluded: true,
      insufficientParticipantsRejected: true,
    });
  });

  it("keeps Cleave candidates independent of global relationship partitions", () => {
    expect(cleaveDiscovery(relationshipDiscoveryBattle())).toEqual({
      tableChosenSecondTargetDiscovered: true,
      attackerExcluded: true,
      firstTargetExcluded: true,
    });
  });
});

function relationshipDiscoveryBattle(input?: {
  readonly secondTargetHp?: number;
}): BattleState {
  return startBattleRight({
    battleId: battleId("relationship-discovery"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 5,
      }),
      statBlockCreatureInit({
        combatantId: secondTargetId,
        statBlockName: "Second Target",
        initiative: 1,
        ...(input?.secondTargetHp === undefined
          ? {}
          : { currentHp: input.secondTargetHp }),
      }),
    ],
  });
}

function helpDiscovery(state: BattleState) {
  const allyChoices = helpAttackAllyChoices(state, fighterId);
  const enemyChoices = helpAttackTargetChoices(state, fighterId, wizardId);
  const terminalCandidateState = relationshipDiscoveryBattle({
    secondTargetHp: 0,
  });
  const insufficientParticipantsState = startBattleRight({
    battleId: battleId("relationship-discovery-insufficient-participants"),
    combatants: [
      characterSeed({ initiative: 20 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 5,
      }),
    ],
  });
  const terminalCandidateAllies = helpAttackAllyChoices(
    terminalCandidateState,
    fighterId,
  );
  const actDiscovered = discoverBattleActCandidates(state).some(
    (act) =>
      act.subject.tag === "action" && act.subject.action === "helpAttack",
  );
  return {
    actDiscovered,
    tableChosenAllyDiscovered: allyChoices.includes(wizardId),
    tableChosenEnemyDiscovered: enemyChoices.includes(goblinId),
    helperExcluded: !allyChoices.includes(fighterId),
    selectedAllyExcludedFromEnemy: !enemyChoices.includes(wizardId),
    // The living ally shows that the list the dead one is missing from isn't empty.
    terminalCandidateExcluded:
      terminalCandidateAllies.includes(wizardId) &&
      !terminalCandidateAllies.includes(secondTargetId),
    insufficientParticipantsRejected:
      helpAttackAllyChoices(insufficientParticipantsState, fighterId).length ===
        0 &&
      !discoverBattleActCandidates(insufficientParticipantsState).some(
        (act) =>
          act.subject.tag === "action" && act.subject.action === "helpAttack",
      ),
  };
}

function cleaveDiscovery(state: BattleState) {
  const longsword = attackActionOptionsForActor(state, fighterId).find(
    (attack) => attack.kind === "weapon",
  );
  if (longsword === undefined) throw new Error("Expected a weapon attack.");
  const choices = weaponMasteryCleaveTargetHole(
    state,
    fighterId,
    goblinId,
    longsword,
  ).choices;
  return {
    tableChosenSecondTargetDiscovered: choices.includes(secondTargetId),
    attackerExcluded: !choices.includes(fighterId),
    firstTargetExcluded: !choices.includes(goblinId),
  };
}
