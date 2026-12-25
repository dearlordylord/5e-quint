// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-saving-throw-advantage-and-maximized-healing
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MAXIMIZED_HEALING
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L3-BEACON-OF-HOPE beacon_of_hope
// UNIT-IDENTITY-REPLAY: SPELLS-L3-BEACON-OF-HOPE beacon_of_hope doOrdinaryHealing doLowestRoll doHighestRoll doZeroHitPoints doNearMaximum

import {
  beaconAllyId,
  beaconBattle,
  castBeaconOfHope,
  deathSaveRollMode,
  healWithMassHealingWord,
  saveRollMode,
  withFreshTurn,
} from "./beacon-of-hope.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const initial = {
  index: 0,
  targetHp: 0,
  otherHp: 0,
  wisdomSaveAdvantage: false,
  constitutionSaveAdvantage: false,
  deathSaveAdvantage: false,
};

function observeHealing(
  index: number,
  hitPoints: number,
  rolls: readonly [number, number],
  beacon = true,
) {
  const battle = beaconBattle({
    targetHp: hitPoints,
    targetMaxHp: 20,
    extraTargetHp: hitPoints,
    extraTargetMaxHp: 20,
  });
  const session = beacon
    ? withFreshTurn(castBeaconOfHope(battle, [beaconAllyId]))
    : battle;
  const healed = healWithMassHealingWord(
    session,
    [beaconAllyId, spellTargetId],
    rolls,
  );
  return {
    index,
    targetHp: Number(requireCombatant(healed, beaconAllyId).hp),
    otherHp: Number(requireCombatant(healed, spellTargetId).hp),
    wisdomSaveAdvantage:
      saveRollMode(healed, beaconAllyId, "wis") === "advantage",
    constitutionSaveAdvantage:
      saveRollMode(healed, beaconAllyId, "con") === "advantage",
    deathSaveAdvantage: deathSaveRollMode(healed, beaconAllyId) === "advantage",
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel: "Beacon of Hope's healing and saves agree with the Quint core",
  taskId: "SPELLS-L3-BEACON-OF-HOPE",
  initialProjection: initial,
  expectedInitialProjection: {
    index: 0,
    targetHp: 0,
    otherHp: 0,
    wisdomSaveAdvantage: false,
    constitutionSaveAdvantage: false,
    deathSaveAdvantage: false,
  },
  units: [
    {
      unitId: "beacon_of_hope",
      procedures: [
        {
          projectionAfter: {
            index: 1,
            targetHp: 6,
            otherHp: 6,
            wisdomSaveAdvantage: false,
            constitutionSaveAdvantage: false,
            deathSaveAdvantage: false,
          },
          actionName: "doOrdinaryHealing",
          discover: () => observeHealing(1, 1, [1, 1], false),
        },
        {
          projectionAfter: {
            index: 2,
            targetHp: 12,
            otherHp: 6,
            wisdomSaveAdvantage: true,
            constitutionSaveAdvantage: false,
            deathSaveAdvantage: true,
          },
          actionName: "doLowestRoll",
          discover: () => observeHealing(2, 1, [1, 1]),
        },
        {
          projectionAfter: {
            index: 3,
            targetHp: 12,
            otherHp: 12,
            wisdomSaveAdvantage: true,
            constitutionSaveAdvantage: false,
            deathSaveAdvantage: true,
          },
          actionName: "doHighestRoll",
          discover: () => observeHealing(3, 1, [4, 4]),
        },
        {
          projectionAfter: {
            index: 4,
            targetHp: 11,
            otherHp: 6,
            wisdomSaveAdvantage: true,
            constitutionSaveAdvantage: false,
            deathSaveAdvantage: true,
          },
          actionName: "doZeroHitPoints",
          discover: () => observeHealing(4, 0, [1, 2]),
        },
        {
          projectionAfter: {
            index: 5,
            targetHp: 20,
            otherHp: 17,
            wisdomSaveAdvantage: true,
            constitutionSaveAdvantage: false,
            deathSaveAdvantage: true,
          },
          actionName: "doNearMaximum",
          discover: () => observeHealing(5, 12, [1, 1]),
        },
      ],
    },
  ],
});
