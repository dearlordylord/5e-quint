import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import {
  requireResolved,
  requireHole,
  concentrationSavingThrowFill,
  savingThrowOutcomeFill,
  damageRollFill,
  statBlockCreatureInit,
  wizardVsSkeletonBattle,
  acidSplashWithRadius,
  magicSubject,
  expendedLevelOneSlots,
  skeletonId,
  wizardId,
  secondSkeletonId,
  statBlockCatalog,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { inspectRegisteredSpellMechanicsForTest } from "./unit-profile-admission.test-support.ts";

describe("battle runtime: Acid Splash", () => {
  test("a save-gated point-origin Sphere is admitted at any whole-foot radius", () => {
    expect(
      inspectRegisteredSpellMechanicsForTest(acidSplashWithRadius(10)).tag,
    ).toBe("admitted");
    expect(
      inspectRegisteredSpellMechanicsForTest(acidSplashWithRadius(7.5)).tag,
    ).toBe("rejected");
  });

  test("Acid Splash save-gate damage applies only to failed Saving Throws", () => {
    const session = wizardVsSkeletonBattle({
      extraCombatants: [
        statBlockCreatureInit({
          combatantId: secondSkeletonId,
          statBlockName: "Second Skeleton",
          initiative: 8,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_skeleton"),
          ),
        }),
      ],
    });
    const subject = magicSubject("acid_splash");
    const savingThrows = requireHole(
      resolveBattleSubject({
        session,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    expect(savingThrows).toMatchObject({
      label: "Spell point-origin Sphere Saving Throw outcomes",
      ability: "dex",
      dc: { kind: "caster_spell_save_dc" },
      areaChoices: [],
    });
    const damage = requireHole(
      resolveBattleSubject({
        session,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            {
              targetId: skeletonId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: secondSkeletonId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      label: "Spell damage (1d6-acid)",
    });

    const result = resolveBattleSubject({
      session,
      subject,
      fills: [
        savingThrowOutcomeFill(savingThrows, [
          {
            targetId: skeletonId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: secondSkeletonId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
        damageRollFill(damage, 4),
      ],
    });
    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 9 },
          { combatantId: secondSkeletonId, hp: 13 },
        ],
        turn: { actionResources: [] },
      },
    });
    expect(expendedLevelOneSlots(requireResolved(result), wizardId)).toBe(0);

    const allSucceeded = resolveBattleSubject({
      session,
      subject,
      fills: [
        savingThrowOutcomeFill(savingThrows, [
          { targetId: skeletonId, succeeded: true, withoutRoll: true as const },
          {
            targetId: secondSkeletonId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(allSucceeded).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId },
          { combatantId: skeletonId, hp: 13 },
          { combatantId: secondSkeletonId, hp: 13 },
        ],
        turn: { actionResources: [] },
      },
    });
  });

  test("Acid Splash damage requests and consumes Concentration saves", () => {
    const baseSession = wizardVsSkeletonBattle();
    const baseState = baseSession.state;
    const skeleton = baseState.combatants.get(skeletonId);
    if (skeleton === undefined) {
      throw new Error("Expected Skeleton in battle.");
    }
    const state = {
      ...baseState,
      combatants: new Map(baseState.combatants).set(skeletonId, {
        ...skeleton,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("mage_armor"),
          ),
          effectKind: "spellEffect" as const,
        },
      }),
    };
    const session = battleRuntimeSessionForTest({ ...baseSession, state });
    const subject = magicSubject("acid_splash");
    const savingThrows = requireHole(
      resolveBattleSubject({ session, subject, fills: [] }),
      "savingThrowOutcome",
    );
    const damage = requireHole(
      resolveBattleSubject({
        session,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            { targetId: wizardId, succeeded: true, withoutRoll: true as const },
            {
              targetId: skeletonId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );
    const needsConcentration = resolveBattleSubject({
      session,
      subject,
      fills: [
        savingThrowOutcomeFill(savingThrows, [
          { targetId: wizardId, succeeded: true, withoutRoll: true as const },
          {
            targetId: skeletonId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFill(damage, 4),
      ],
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );

    expect(concentration).toMatchObject({
      combatantId: skeletonId,
      dc: 10,
      damageAmount: 4,
    });
    expect(
      resolveBattleSubject({
        session,
        subject,
        fills: [
          savingThrowOutcomeFill(savingThrows, [
            { targetId: wizardId, succeeded: true, withoutRoll: true as const },
            {
              targetId: skeletonId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
          damageRollFill(damage, 4),
          concentrationSavingThrowFill(concentration, false),
        ],
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId },
          { combatantId: skeletonId, hp: 9, concentrating: false },
        ],
      },
    });
  });
});
