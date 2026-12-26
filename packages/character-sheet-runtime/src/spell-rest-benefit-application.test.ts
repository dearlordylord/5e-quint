// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing
// UNIT-IDENTITY-REPLAY: B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH prayer_of_healing doApplyPrayerOfHealingRestBenefit doRejectRecipientLongRestLockout
import { Result } from "effect";
import { characterSheetCurrentHp } from "./index.ts";
import { describe, expect, it } from "vitest";
import {
  type SpellRestBenefitProjection,
  driverSchema,
  createSpellRestBenefitDriver,
  applyPrayerOfHealingTo,
  applyPrayerOfHealingWithHitDie,
  projectLockedRecipient,
} from "./spell-rest-benefit-application.test-support.ts";

type SpellRestBenefitDriverAction = Exclude<keyof typeof driverSchema, "init">;

function engineFacts(
  lastAction: SpellRestBenefitDriverAction | undefined,
  projection: SpellRestBenefitProjection,
): Partial<SpellRestBenefitProjection> {
  const { longRestLockoutStored } = projection;
  if (lastAction === "doRejectRecipientLongRestLockout") {
    return { longRestLockoutStored };
  }
  const { slotSpent, shortRestBenefitApplied } = projection;
  return {
    slotSpent,
    shortRestBenefitApplied,
    longRestLockoutStored,
  };
}

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SpellRestBenefitDriverAction[];
  readonly expected: Partial<SpellRestBenefitProjection>;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH";
  readonly unitId: "prayer_of_healing";
  readonly actions: readonly SpellRestBenefitDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "B12-LEVEL2-PROTECTION-SPELL-IDENTITY-BATCH",
    unitId: "prayer_of_healing",
    actions: [
      "doApplyPrayerOfHealingRestBenefit",
      "doRejectRecipientLongRestLockout",
    ],
    sequences: [
      {
        name: "completed-cast-applies-the-selected-rest-benefit",
        actions: ["doApplyPrayerOfHealingRestBenefit"],
        expected: {
          slotSpent: true,
          shortRestBenefitApplied: true,
          longRestLockoutStored: true,
        },
      },
      {
        name: "completed-cast-selected-rest-benefit-lockout",
        actions: [
          "doApplyPrayerOfHealingRestBenefit",
          "doRejectRecipientLongRestLockout",
        ],
        expected: {
          longRestLockoutStored: true,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet Spell Rest Benefit", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<SpellRestBenefitDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createSpellRestBenefitDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing spell rest benefit selected identity driver action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Spell Rest Benefit selected identity driver must expose getState.",
          );
        }
        // A refused cast returns no sheet: only the stored lockout can be read.
        expect(
          engineFacts(sequence.actions.at(-1), runtime),
          `${replay.unitId}:${sequence.name}`,
        ).toEqual(sequence.expected);
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("restores the Hit Die roll and the spell's own rolls", () => {
    const { recipient, recipientAfter } = applyPrayerOfHealingWithHitDie();

    // A level 1 Fighter with Constitution 13: 3 Hit Points, then the Hit Die
    // (2 + 1), then the spell's 2d8 (1 + 2). The maximum of 11 is not reached.
    expect([
      characterSheetCurrentHp(recipient),
      characterSheetCurrentHp(recipientAfter),
    ]).toEqual([3, 9]);
  });

  it("says why it refuses a second cast on the same recipient", () => {
    const rejected = applyPrayerOfHealingTo(projectLockedRecipient());

    expect(Result.isFailure(rejected) && rejected.failure).toEqual({
      tag: "characterSheetIssue",
      message:
        "Spell rest benefit recipient cannot be affected by this spell again until finishing a Long Rest.",
    });
  });
});
