import { describe, expect, test } from "vitest";

import {
  createActiveFeatureSpellBenefitRouteDriver,
  createAdrenalineRushRouteDriver,
  createBattleRuntimeDriver,
  createBattleRuntimeRouteDriver,
  createChainedAttackProcedureRouteDriver,
  createCommandOrderingDriver,
  createCommandOrderingRouteDriver,
  createConcentrationBreakTeardownRouteDriver,
  createDeathSavingThrowRouteDriver,
  createHitPointRestorationOrderingRouteDriver,
  createIndependentSpellAttackSequenceRouteDriver,
  createInterruptStackResumeRouteDriver,
  createMagicMissileRouteDriver,
  createRogueSteadyAimDriver,
  createSaveGatedSpellOrderingRouteDriver,
  createScalarBuffRouteDriver,
  createSpellAttackOrderingRouteDriver,
  createWeaponAttackOrderingRouteDriver,
  reducerRouteDiscoverBattleActs,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

describe("battle runtime deterministic driver replays", () => {
  test("table-owned area wind strength stays outside the semantic route-hole frontier", () => {
    expect(
      reducerRouteDiscoverBattleActs({
        subject: "spatialEffect",
        holes: [{ kind: "areaWindStrength" }],
        owner: "battleAreaShape",
      }),
    ).toMatchObject({ holes: [] });
  });

  test("save-gated spell route accepts either independent fill ordering", () => {
    const driver = createSaveGatedSpellOrderingRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doDiscoverAreaSaveDamage.handler({});
    driver.actions.doSubmitDamageBeforeSavingThrow.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "needsHoles" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverAreaSaveDamage.handler({});
    driver.actions.doFillAreaSaveFailed.handler({});
    driver.actions.doFillAreaDamageDice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverTargetListConditionChoice.handler({});
    driver.actions.doFillTargetListBeforeConditionChoice.handler({});
    driver.actions.doFillConditionChoiceAfterTargetList.handler({});
    driver.actions.doFillConditionSavingThrow.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverTargetListConditionChoice.handler({});
    driver.actions.doFillConditionChoiceBeforeTargetList.handler({});
    driver.actions.doFillTargetListAfterConditionChoice.handler({});
    driver.actions.doFillConditionSavingThrow.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });
  });

  test("spell-attack route retains partial fills and accepts typed choices in either order", () => {
    const driver = createSpellAttackOrderingRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doDiscoverSingleTargetSpellAttack.handler({});
    driver.actions.doSubmitAttackRollBeforeTargetChoice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "needsHoles" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverSingleTargetSpellAttack.handler({});
    driver.actions.doFillTargetChoice.handler({});
    driver.actions.doSubmitDamageBeforeAttackRoll.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "needsHoles" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverSingleTargetSpellAttack.handler({});
    driver.actions.doFillTargetChoice.handler({});
    driver.actions.doFillAttackRollHit.handler({});
    driver.actions.doFillDamageDice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverTypedSpellAttack.handler({});
    driver.actions.doFillDamageTypeBeforeTargetChoice.handler({});
    driver.actions.doFillTargetChoiceAfterDamageType.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "needsHoles" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverTypedSpellAttack.handler({});
    driver.actions.doFillTargetChoiceBeforeDamageType.handler({});
    driver.actions.doFillDamageTypeAfterTargetChoice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "needsHoles" });
  });

  test("healing routes replay single-target and target-list outcomes", () => {
    const healing = createHitPointRestorationOrderingRouteDriver()();
    healing.actions.init.handler({});
    healing.actions.doDiscoverSingleTargetSpellHealing.handler({});
    healing.actions.doSubmitHealingRollBeforeTargetChoice.handler({});
    expect(healing.getState?.()).toMatchObject({ lastResult: "needsHoles" });

    healing.actions.init.handler({});
    healing.actions.doDiscoverSingleTargetSpellHealing.handler({});
    healing.actions.doFillSpellHealingTargetChoice.handler({});
    healing.actions.doFillSpellHealingRoll.handler({});
    expect(healing.getState?.()).toMatchObject({ lastResult: "resolved" });

    healing.actions.init.handler({});
    healing.actions.doDiscoverTargetListSpellHealing.handler({});
    healing.actions.doFillSpellHealingTargetList.handler({});
    healing.actions.doFillSpellHealingRoll.handler({});
    expect(healing.getState?.()).toMatchObject({ lastResult: "resolved" });
  });

  test("concentration route projections replay", () => {
    const concentration = createConcentrationBreakTeardownRouteDriver()();
    concentration.actions.init.handler({});
    concentration.actions.doCastConcentrationSpell.handler({});
    concentration.actions.doDamageRequestsConcentrationSave.handler({
      damageDiePip: 6,
    });
    concentration.actions.doFailConcentrationSave.handler({
      saveRollTotal: 1,
    });
    expect(concentration.getState?.()).toBeDefined();

    concentration.actions.init.handler({});
    concentration.actions.doCastConcentrationSpell.handler({});
    concentration.actions.doVoluntaryEndConcentration.handler({});
    expect(concentration.getState?.()).toBeDefined();

    concentration.actions.init.handler({});
    concentration.actions.doCastConcentrationSpell.handler({});
    concentration.actions.doCastReplacementConcentrationSpell.handler({});
    expect(concentration.getState?.()).toBeDefined();
  });

  test("scalar buff route resolves and rejects its stale subject", () => {
    const scalarBuff = createScalarBuffRouteDriver()();
    scalarBuff.actions.init.handler({});
    scalarBuff.actions.doFillLongstriderTarget.handler({});
    expect(scalarBuff.getState?.()).toMatchObject({ lastResult: "resolved" });
    scalarBuff.actions.doRejectStaleAfterResolved.handler({});
    expect(scalarBuff.getState?.()).toMatchObject({ lastResult: "invalid" });
  });

  test.each([
    ["direct", createBattleRuntimeDriver],
    ["routed", createBattleRuntimeRouteDriver],
  ] as const)(
    "%s attack driver replays valid and rejected transitions",
    (_label, createDriver) => {
      const driver = createDriver()();

      driver.actions.init.handler({});
      driver.actions.doDiscoverAttack.handler({});
      driver.actions.doRejectWrongTarget.handler({});
      expect(driver.getState?.()).toMatchObject({ lastResult: "invalid" });

      driver.actions.init.handler({});
      driver.actions.doDiscoverAttack.handler({});
      driver.actions.doFillTarget.handler({});
      driver.actions.doFillAttackRollMiss.handler({});
      expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });
      driver.actions.doRejectStaleAfterResolved.handler({});
      expect(driver.getState?.()).toMatchObject({ lastResult: "invalid" });

      driver.actions.init.handler({});
      driver.actions.doDiscoverAttack.handler({});
      driver.actions.doFillTarget.handler({});
      driver.actions.doFillAttackRollHit.handler({});
      driver.actions.doFillDamageLow.handler({});
      expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });

      driver.actions.init.handler({});
      driver.actions.doStartSkeletonTurn.handler({});
      driver.actions.doResolveSkeletonMultiattack.handler({});
      driver.actions.doSpendSkeletonMultiattackDispatch.handler({});
      expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });
    },
  );

  test("magic-missile route replays allocation and exact damage", () => {
    const driver = createMagicMissileRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doFillMagicMissileAllocation.handler({});
    driver.actions.doFillMagicMissileDamage.handler({ dartRollTotal: 3 });

    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });
  });

  test("weapon-attack ordering rejects premature fills and resolves hit damage", () => {
    const driver = createWeaponAttackOrderingRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doDiscoverAttack.handler({});
    driver.actions.doRejectAttackRollBeforeTargetChoice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "invalid" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverAttack.handler({});
    driver.actions.doFillTargetChoice.handler({});
    driver.actions.doRejectDamageBeforeAttackRoll.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "invalid" });

    driver.actions.init.handler({});
    driver.actions.doDiscoverAttack.handler({});
    driver.actions.doFillTargetChoice.handler({});
    driver.actions.doFillAttackRollHit.handler({});
    driver.actions.doFillDamageDice.handler({});
    expect(driver.getState?.()).toMatchObject({ lastResult: "resolved" });
  });

  test("chained spell attacks replay terminal and continued-leap routes", () => {
    const driver = createChainedAttackProcedureRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doStartCast.handler({ slotLevel: 1 });
    driver.actions.doChooseDamageType.handler({});
    driver.actions.doChooseInitialTarget.handler({});
    driver.actions.doResolveStep0AttackHit.handler({});
    driver.actions.doResolveStep0DamageNoDuplicate.handler({});
    expect(driver.getState?.()).toBeDefined();

    driver.actions.init.handler({});
    driver.actions.doStartCast.handler({ slotLevel: 2 });
    driver.actions.doChooseDamageType.handler({});
    driver.actions.doChooseInitialTarget.handler({});
    driver.actions.doResolveStep0AttackHit.handler({});
    driver.actions.doResolveStep0DamageDuplicate.handler({});
    driver.actions.doChooseFirstLeapTarget.handler({});
    driver.actions.doResolveStep1AttackHit.handler({});
    driver.actions.doResolveStep1DuplicateDamageSlot2AllowsLeap.handler({});
    expect(driver.getState?.()).toBeDefined();
  });

  test("independent spell-attack sequence replays miss and hit routes", () => {
    const driver = createIndependentSpellAttackSequenceRouteDriver()();

    driver.actions.init.handler({});
    driver.actions.doFillTwoCreatureTargets.handler({});
    driver.actions.doFillFirstAttackMiss.handler({});
    driver.actions.doFillSecondAttackMiss.handler({});
    expect(driver.getState?.()).toBeDefined();

    driver.actions.init.handler({});
    driver.actions.doFillTwoCreatureTargets.handler({});
    driver.actions.doFillFirstAttackHit.handler({});
    driver.actions.doFillFirstDamageLow.handler({});
    driver.actions.doFillSecondAttackHit.handler({});
    driver.actions.doFillSecondDamageLow.handler({});
    driver.actions.doRejectStaleAfterResolved.handler({});
    expect(driver.getState?.()).toBeDefined();
  });

  test("interrupt continuation routes replay each public resume shape", () => {
    const driver = createInterruptStackResumeRouteDriver()();
    const independentActions = [
      driver.actions.doNestedDeclineResumesOuterInterrupt,
      driver.actions.doShieldMutationResumesInterruptedAttack,
      driver.actions.doReplayRecordedProcedureFromRoot,
    ];

    for (const action of independentActions) {
      driver.actions.init.handler({});
      action.handler({});
      expect(driver.getState?.()).toBeDefined();
    }
  });

  test("death-save and command routes replay legal ordering and typed rejections", () => {
    const deathSave = createDeathSavingThrowRouteDriver()();
    deathSave.actions.init.handler({});
    deathSave.actions.doDiscoverEndTurnDeathSavingThrow.handler({});
    deathSave.actions.doFillDeathSavingThrow.handler({ roll: 10 });
    deathSave.actions.doRejectWrongActorEndTurnAfterResolved.handler({});
    expect(deathSave.getState?.()).toBeDefined();

    const command = createCommandOrderingRouteDriver()();
    command.actions.init.handler({});
    command.actions.doDiscoverCommand.handler({});
    command.actions.doFillTargetList.handler({});
    command.actions.doFillGrovelOption.handler({});
    command.actions.doFillFailedGrovelSavingThrow.handler({});
    command.actions.doFollowGrovel.handler({});
    expect(command.getState?.()).toBeDefined();

    command.actions.init.handler({});
    command.actions.doDropNeedsHeldObjectFacts.handler({});
    command.actions.doFillDropHeldObjectFacts.handler({});
    expect(command.getState?.()).toBeDefined();

    command.actions.init.handler({});
    command.actions.doApproachMovementContinues.handler({});
    command.actions.doFillApproachMovementWithinFive.handler({});
    expect(command.getState?.()).toBeDefined();

    command.actions.init.handler({});
    command.actions.doFleeMovement.handler({});
    command.actions.doRejectFleePartialMovement.handler({});
    expect(command.getState?.()).toBeDefined();

    command.actions.init.handler({});
    command.actions.doDiscoverCommand.handler({});
    command.actions.doSubmitOptionBeforeTargetList.handler({});
    expect(command.getState?.()).toBeDefined();

    command.actions.init.handler({});
    command.actions.doDiscoverCommand.handler({});
    command.actions.doFillTargetList.handler({});
    command.actions.doSubmitSavingThrowBeforeOption.handler({});
    expect(command.getState?.()).toBeDefined();

    const independentCommandActions = [
      command.actions.doHaltSuppresses,
      command.actions.doApproachNoMovement,
      command.actions.doFleeNoMovement,
    ];
    for (const action of independentCommandActions) {
      command.actions.init.handler({});
      action.handler({});
      expect(command.getState?.()).toBeDefined();
    }

    command.actions.init.handler({});
    command.actions.doFleeMovement.handler({});
    command.actions.doFleeOpportunityAttack.handler({});
    expect(command.getState?.()).toBeDefined();
  });

  test.each([
    ["direct", createCommandOrderingDriver],
    ["routed", createCommandOrderingRouteDriver],
  ] as const)(
    "%s Command driver asks for the target list, then the option, after an early option",
    (_label, createDriver) => {
      const command = createDriver()();
      command.actions.init.handler({});
      command.actions.doDiscoverCommand.handler({});
      command.actions.doSubmitOptionBeforeTargetList.handler({});
      expect(command.getState?.()).toMatchObject({
        stage: "targetList",
        holes: ["spellTargetList"],
        orderingError: "commandTargetListRequired",
      });

      command.actions.doFillTargetList.handler({});
      expect(command.getState?.()).toMatchObject({
        stage: "optionChoice",
        holes: ["compelledBehaviorOptionChoice"],
        orderingError: "",
      });

      command.actions.doFillGrovelOption.handler({});
      expect(command.getState?.()).toMatchObject({
        stage: "savingThrowOutcome",
        holes: ["savingThrowOutcome"],
        orderingError: "",
      });
    },
  );

  test("feature activation routes replay resource, movement, and spell benefits", () => {
    const adrenaline = createAdrenalineRushRouteDriver()();
    adrenaline.actions.init.handler({});
    adrenaline.actions.doAdrenalineRushDash.handler({});
    adrenaline.actions.doRejectSecondDash.handler({});
    expect(adrenaline.getState?.()).toMatchObject({
      lastResult: "invalid",
    });

    const steadyAim = createRogueSteadyAimDriver()();
    steadyAim.actions.init.handler({});
    steadyAim.actions.doRejectAfterMoved.handler({});
    expect(steadyAim.getState?.()).toMatchObject({ lastResult: "invalid" });

    steadyAim.actions.init.handler({});
    steadyAim.actions.doSteadyAim.handler({});
    steadyAim.actions.doRejectSecondAim.handler({});
    expect(steadyAim.getState?.()).toMatchObject({ lastResult: "invalid" });

    steadyAim.actions.init.handler({});
    steadyAim.actions.doSteadyAim.handler({});
    steadyAim.actions.doAttackConsumesAdvantage.handler({});
    steadyAim.actions.doEndTurnCleanup.handler({});
    expect(steadyAim.getState?.()).toBeDefined();

    const activeBenefit = createActiveFeatureSpellBenefitRouteDriver()();
    const activeBenefitActions = [
      activeBenefit.actions.doRouteActiveFeatureSpellSaveDcBenefit,
      activeBenefit.actions.doRouteActiveFeatureSpellAttackBenefit,
      activeBenefit.actions.doRouteNonSourceSpellExcluded,
    ];
    for (const action of activeBenefitActions) {
      activeBenefit.actions.init.handler({});
      action.handler({});
      expect(activeBenefit.getState?.()).toBeDefined();
    }
  });
});
