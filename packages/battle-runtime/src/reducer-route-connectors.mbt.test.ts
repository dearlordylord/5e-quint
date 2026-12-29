// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR

import { describe, expect, it } from "vitest";

import {
  createAdrenalineRushRouteDriver,
  createActiveFeatureSpellBenefitRouteDriver,
  createChainedAttackProcedureRouteDriver,
  createConcentrationBreakTeardownRouteDriver,
  createBattleRuntimeRouteDriver,
  createCommandOrderingRouteDriver,
  createDeathSavingThrowRouteDriver,
  createHitPointRestorationOrderingRouteDriver,
  createIndependentSpellAttackSequenceRouteDriver,
  createInterruptStackResumeRouteDriver,
  createMagicMissileRouteDriver,
  createScalarBuffRouteDriver,
  createSaveGatedSpellOrderingRouteDriver,
  createSpellAttackOrderingRouteDriver,
  createWeaponAttackOrderingRouteDriver,
  reducerRoutedSpellAttackOrderingStateCheck,
  reducerRoutedConcentrationBreakTeardownStateCheck,
  reducerRoutedDeathSavingThrowStateCheck,
  reducerRoutedHitPointRestorationOrderingStateCheck,
  reducerRoutedActiveFeatureSpellBenefitStateCheck,
  reducerRoutedAdrenalineRushStateCheck,
  reducerRoutedChainedAttackProcedureStateCheck,
  reducerRoutedIndependentSpellAttackSequenceStateCheck,
  reducerRoutedInterruptStackResumeStateCheck,
  reducerRoutedMagicMissileStateCheck,
  reducerRoutedCommandOrderingStateCheck,
  reducerRoutedScalarBuffStateCheck,
  reducerRoutedSaveGatedSpellOrderingStateCheck,
  reducerRoutedWeaponAttackOrderingStateCheck,
  reducerRoutedWeaponAttackSkeletonStateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

describe("battle reducer route connector MBT", () => {
  it(
    "routes Magic Missile through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-magic-missile.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMagicMissileRouteDriver(),
        maxSteps: 2,
        stateCheck: reducerRoutedMagicMissileStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it.each(["doFillDamageLow", "doFillDamageLowSneakAttack"] as const)(
    "records the Sneak Attack decision before damage for %s",
    async (damageAction) => {
      const driver = createBattleRuntimeRouteDriver()();
      await driver.actions.doFillTarget.handler({});
      await driver.actions.doFillAttackRollHit.handler({});
      expect(driver.getState?.().route.at(-1)).toMatchObject({
        subject: "weaponAttack",
        fill: "attackRoll",
        holes: ["triggeredUseDecision"],
        owner: "battleFeatureResource",
      });
      await driver.actions[damageAction].handler({});
      expect(driver.getState?.().route.slice(-2)).toEqual([
        {
          kind: "resolveBattleSubject",
          subject: "weaponAttack",
          fill: "triggeredUseDecision",
          holes: ["rolledDice"],
          owner: "battleFeatureResource",
        },
        {
          kind: "resolveBattleSubject",
          subject: "weaponAttack",
          fill: "rolledDice",
          holes: [],
          owner: "battleHitPoint",
        },
      ]);
    },
  );

  it(
    "routes weapon Attack skeleton replay through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-weapon-attack-skeleton.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBattleRuntimeRouteDriver(),
        maxSteps: 5,
        stateCheck: reducerRoutedWeaponAttackSkeletonStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes weapon Attack ordering through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-weapon-attack-ordering.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createWeaponAttackOrderingRouteDriver(),
        maxSteps: 4,
        stateCheck: reducerRoutedWeaponAttackOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes active feature spell benefits through active-effect facts",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-feature-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createActiveFeatureSpellBenefitRouteDriver(),
        maxSteps: 1,
        stateCheck: reducerRoutedActiveFeatureSpellBenefitStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes save-gated spell ordering through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-save-gated-spell-ordering.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSaveGatedSpellOrderingRouteDriver(),
        maxSteps: 5,
        stateCheck: reducerRoutedSaveGatedSpellOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes spell Attack ordering through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spell-attack-ordering.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpellAttackOrderingRouteDriver(),
        maxSteps: 5,
        stateCheck: reducerRoutedSpellAttackOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes chained spell Attack procedures through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-chained-attack-sequence.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createChainedAttackProcedureRouteDriver(),
        maxSteps: 8,
        stateCheck: reducerRoutedChainedAttackProcedureStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes independent spell Attack sequences through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-eldritch-blast.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createIndependentSpellAttackSequenceRouteDriver(),
        maxSteps: 4,
        stateCheck: reducerRoutedIndependentSpellAttackSequenceStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes interrupt stack resume through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-interrupt-stack-resume.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createInterruptStackResumeRouteDriver(),
        maxSteps: 1,
        stateCheck: reducerRoutedInterruptStackResumeStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Hit Point restoration through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-hit-point-restoration-ordering.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createHitPointRestorationOrderingRouteDriver(),
        maxSteps: 4,
        stateCheck: reducerRoutedHitPointRestorationOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Death Saving Throw through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-death-saving-throw.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDeathSavingThrowRouteDriver(),
        maxSteps: 5,
        stateCheck: reducerRoutedDeathSavingThrowStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes Concentration teardown through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-concentration-break-teardown.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createConcentrationBreakTeardownRouteDriver(),
        maxSteps: 3,
        stateCheck: reducerRoutedConcentrationBreakTeardownStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it("routes Concentration cleanup ordering deterministically", () => {
    const failedSaveDriver = createConcentrationBreakTeardownRouteDriver()();
    failedSaveDriver.actions.init.handler({});
    failedSaveDriver.actions.doCastConcentrationSpell.handler({});
    failedSaveDriver.actions.doDamageRequestsConcentrationSave.handler({
      damageDiePip: 4,
    });
    failedSaveDriver.actions.doFailConcentrationSave.handler({
      saveRollTotal: 9,
    });

    if (failedSaveDriver.getState === undefined) {
      throw new Error("Expected Concentration route driver state projection.");
    }
    expect(failedSaveDriver.getState().route[1]).toEqual({
      kind: "discoverBattleActs",
      subject: "concentrationTeardown",
      holes: [],
      owner: "battleSpellSlotAndActionEconomy",
    });
    expect(failedSaveDriver.getState().route).toEqual([
      { kind: "startBattle", owner: "battleActionEconomy" },
      {
        kind: "discoverBattleActs",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleSpellSlotAndActionEconomy",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubject",
        subject: "concentrationTeardown",
        fill: "rolledDice",
        holes: ["concentrationSavingThrow"],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubject",
        subject: "concentrationTeardown",
        fill: "concentrationSavingThrow",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);

    const voluntaryDriver = createConcentrationBreakTeardownRouteDriver()();
    voluntaryDriver.actions.init.handler({});
    voluntaryDriver.actions.doVoluntaryEndConcentration.handler({});

    if (voluntaryDriver.getState === undefined) {
      throw new Error("Expected Concentration route driver state projection.");
    }
    expect(voluntaryDriver.getState().route.slice(-3)).toEqual([
      {
        kind: "discoverBattleActs",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);

    const replacementDriver = createConcentrationBreakTeardownRouteDriver()();
    replacementDriver.actions.init.handler({});
    replacementDriver.actions.doCastReplacementConcentrationSpell.handler({});

    if (replacementDriver.getState === undefined) {
      throw new Error("Expected Concentration route driver state projection.");
    }
    expect(replacementDriver.getState().route).toEqual([
      { kind: "startBattle", owner: "battleActionEconomy" },
      {
        kind: "discoverBattleActs",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleSpellSlotAndActionEconomy",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
    ]);
  });

  it(
    "routes Command effect ordering through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-command-ordering.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCommandOrderingRouteDriver(),
        maxSteps: 5,
        stateCheck: reducerRoutedCommandOrderingStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it("routes Command Flee opportunity windows to the interrupt stack owner", () => {
    const driver = createCommandOrderingRouteDriver()();
    driver.actions.init.handler({});
    driver.actions.doFleeMovement.handler({});
    driver.actions.doFleeOpportunityAttack.handler({});

    if (driver.getState === undefined) {
      throw new Error("Expected Command route driver state projection.");
    }

    const state = driver.getState();
    expect(state).toMatchObject({
      holes: ["interruptDecision"],
      lastResult: "needsHoles",
      pendingCommandOption: "flee",
      reactionWindowOpen: true,
    });
    expect(state.route.at(-1)).toEqual({
      kind: "resolveBattleSubject",
      subject: "compelledBehaviorEffect",
      fill: "movement",
      holes: ["interruptDecision"],
      owner: "battleInterruptStack",
    });
  });

  it(
    "routes scalar buff effects through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-scalar-buff.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createScalarBuffRouteDriver(),
        maxSteps: 2,
        stateCheck: reducerRoutedScalarBuffStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "routes bonus-action feature Dash with Temporary Hit Points through the shared reducer surface",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-adrenaline-rush.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createAdrenalineRushRouteDriver(),
        maxSteps: 2,
        stateCheck: reducerRoutedAdrenalineRushStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
