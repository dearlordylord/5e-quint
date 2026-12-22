// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-saving-throw-advantage-and-maximized-healing
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MAXIMIZED_HEALING
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L3-BEACON-OF-HOPE beacon_of_hope
// UNIT-IDENTITY-REPLAY: SPELLS-L3-BEACON-OF-HOPE beacon_of_hope doOrdinaryHealing doLowestRoll doHighestRoll doZeroHitPoints doNearMaximum

import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  beaconAllyId,
  beaconBattle,
  castBeaconOfHope,
  deathSaveRollMode,
  healWithMassHealingWord,
  saveRollMode,
  withFreshTurn,
} from "./beacon-of-hope.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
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

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Beacon of Hope's healing and saves agree with the Quint core",
  taskId: "SPELLS-L3-BEACON-OF-HOPE",
  specFile: mbtSpecPath(import.meta.dirname, "spell-maximized-healing.mbt.qnt"),
  qntStepActions: [
    {
      stepAction: "replayOrdinaryHealing",
      observedAction: "doOrdinaryHealing",
    },
    { stepAction: "replayLowestRoll", observedAction: "doLowestRoll" },
    { stepAction: "replayHighestRoll", observedAction: "doHighestRoll" },
    { stepAction: "replayZeroHitPoints", observedAction: "doZeroHitPoints" },
    { stepAction: "replayNearMaximum", observedAction: "doNearMaximum" },
  ],
  quintStateFieldPrefix: "q",
  projectionSchema: {
    index: "int",
    targetHp: "int",
    otherHp: "int",
    wisdomSaveAdvantage: "bool",
    constitutionSaveAdvantage: "bool",
    deathSaveAdvantage: "bool",
  },
  initialProjection: initial,
  units: [
    {
      unitId: "beacon_of_hope",
      procedures: [
        {
          actionName: "doOrdinaryHealing",
          discover: () => observeHealing(1, 1, [1, 1], false),
        },
        {
          actionName: "doLowestRoll",
          discover: () => observeHealing(2, 1, [1, 1]),
        },
        {
          actionName: "doHighestRoll",
          discover: () => observeHealing(3, 1, [4, 4]),
        },
        {
          actionName: "doZeroHitPoints",
          discover: () => observeHealing(4, 0, [1, 2]),
        },
        {
          actionName: "doNearMaximum",
          discover: () => observeHealing(5, 12, [1, 1]),
        },
      ],
    },
  ],
});
