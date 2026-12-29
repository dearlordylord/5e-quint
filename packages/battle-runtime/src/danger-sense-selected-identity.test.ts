import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  barbarianDangerSenseUnitId,
  type BattleState,
} from "./unit-profile-admission.test-support.ts";
import {
  dangerSenseBattle,
  incapacitatedDangerSenseBattle,
} from "./danger-sense.test-support.ts";

// UNIT-IDENTITY-EVIDENCE: selected-identity-replay CRPI-BLOCK-007 barbarian_danger_sense
// UNIT-IDENTITY-REPLAY: CRPI-BLOCK-007 barbarian_danger_sense doProjectDangerSenseDexterityAdvantage doSuppressDangerSenseWhileIncapacitated

const BARBARIAN_DANGER_SENSE_UNIT_ID = "barbarian_danger_sense";

type DangerSenseProjection = {
  readonly lastResult:
    | "init"
    | "danger-sense-dexterity-advantage"
    | "danger-sense-incapacitated-suppressed";
  readonly sourceUnitId: typeof BARBARIAN_DANGER_SENSE_UNIT_ID | "none";
  readonly dexterityRollModeCount: number;
  readonly constitutionRollModeCount: number;
  readonly suppressed: boolean;
  readonly accepted: boolean;
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Battle Runtime Danger Sense selected identity replay",
  taskId: "CRPI-BLOCK-007",
  initialProjection: dangerSenseProjection(dangerSenseBattle(1), {
    lastResult: "init",
    sourceUnitId: "none",
    suppressed: false,
    accepted: false,
  }),
  expectedInitialProjection: {
    lastResult: "init",
    sourceUnitId: "none",
    dexterityRollModeCount: 0,
    constitutionRollModeCount: 0,
    suppressed: false,
    accepted: false,
  },
  units: [
    {
      unitId: barbarianDangerSenseUnitId,
      procedures: [
        {
          projectionAfter: {
            lastResult: "danger-sense-dexterity-advantage",
            sourceUnitId: "barbarian_danger_sense",
            dexterityRollModeCount: 1,
            constitutionRollModeCount: 0,
            suppressed: false,
            accepted: true,
          },
          actionName: "doProjectDangerSenseDexterityAdvantage",
          discover: () =>
            dangerSenseProjection(dangerSenseBattle(), {
              lastResult: "danger-sense-dexterity-advantage",
              sourceUnitId: BARBARIAN_DANGER_SENSE_UNIT_ID,
              suppressed: false,
              accepted: true,
            }),
        },
        {
          projectionAfter: {
            lastResult: "danger-sense-incapacitated-suppressed",
            sourceUnitId: "barbarian_danger_sense",
            dexterityRollModeCount: 0,
            constitutionRollModeCount: 0,
            suppressed: true,
            accepted: true,
          },
          actionName: "doSuppressDangerSenseWhileIncapacitated",
          discover: () =>
            dangerSenseProjection(incapacitatedDangerSenseBattle(), {
              lastResult: "danger-sense-incapacitated-suppressed",
              sourceUnitId: BARBARIAN_DANGER_SENSE_UNIT_ID,
              suppressed: true,
              accepted: true,
            }),
        },
      ],
    },
  ],
});

function dangerSenseProjection(
  state: BattleState,
  scenario: Omit<
    DangerSenseProjection,
    "dexterityRollModeCount" | "constitutionRollModeCount"
  >,
): DangerSenseProjection {
  const rollModeCount = (ability: "dex" | "con") => {
    const { targetRollModes } = savingThrowTargetModifiers(
      state,
      { ability, against: AGAINST_NONMAGICAL_EFFECT },
      "everyCombatant",
    );
    // Danger Sense gives Advantage (classes.md), never another roll mode.
    if (targetRollModes.some(({ rollMode }) => rollMode !== "advantage")) {
      throw new Error(`Expected only Advantage on the ${ability} save.`);
    }
    return targetRollModes.length;
  };
  return {
    ...scenario,
    dexterityRollModeCount: rollModeCount("dex"),
    constitutionRollModeCount: rollModeCount("con"),
  };
}
