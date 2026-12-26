// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-action-attack-count-scaling
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay extra-attack-count-scaling barbarian_extra_attack fighter_extra_attack monk_extra_attack paladin_extra_attack ranger_extra_attack
// UNIT-IDENTITY-REPLAY: extra-attack-count-scaling barbarian_extra_attack doResolveFirstExtraAttackMiss doMoveBetweenExtraAttackSlots doResolveSecondExtraAttackMiss
// UNIT-IDENTITY-REPLAY: extra-attack-count-scaling fighter_extra_attack doResolveFirstExtraAttackMiss doMoveBetweenExtraAttackSlots doResolveSecondExtraAttackMiss
// UNIT-IDENTITY-REPLAY: extra-attack-count-scaling monk_extra_attack doResolveFirstExtraAttackMiss doMoveBetweenExtraAttackSlots doResolveSecondExtraAttackMiss
// UNIT-IDENTITY-REPLAY: extra-attack-count-scaling paladin_extra_attack doResolveFirstExtraAttackMiss doMoveBetweenExtraAttackSlots doResolveSecondExtraAttackMiss
// UNIT-IDENTITY-REPLAY: extra-attack-count-scaling ranger_extra_attack doResolveFirstExtraAttackMiss doMoveBetweenExtraAttackSlots doResolveSecondExtraAttackMiss
import { describe, expect, it } from "vitest";

import {
  createExtraAttackDriver,
  runSelectedUnitIdentityReplay,
  type ExtraAttackDriverAction,
  type ExtraAttackMbtProjection,
  type ExtraAttackSelectedUnitIdentityReplay,
  type SelectedUnitIdentityReplaySequence,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

const extraAttackSelectedIdentitySequences = [
  {
    name: "attack-action-opens-extra-attack-slot",
    actions: ["doResolveFirstExtraAttackMiss"],
    expected: {
      skeletonHp: 13,
      actionAvailable: false,
      extraAttackSlotsAvailable: 1,
      movementSpentFeet: 0,
      lastResult: "resolved",
      lastInvalidReason: "",
    },
  },
  {
    name: "extra-attack-slot-spent-without-action-cost",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    expected: {
      skeletonHp: 13,
      actionAvailable: false,
      extraAttackSlotsAvailable: 0,
      movementSpentFeet: 5,
      lastResult: "resolved",
      lastInvalidReason: "",
    },
  },
] as const satisfies readonly SelectedUnitIdentityReplaySequence<
  ExtraAttackDriverAction,
  ExtraAttackMbtProjection
>[];

const selectedUnitIdentityReplays = [
  {
    taskId: "extra-attack-count-scaling",
    unitId: "barbarian_extra_attack",
    driver: "extraAttack",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    sequences: [...extraAttackSelectedIdentitySequences],
  },
  {
    taskId: "extra-attack-count-scaling",
    unitId: "fighter_extra_attack",
    driver: "extraAttack",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    sequences: [...extraAttackSelectedIdentitySequences],
  },
  {
    taskId: "extra-attack-count-scaling",
    unitId: "monk_extra_attack",
    driver: "extraAttack",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    sequences: [...extraAttackSelectedIdentitySequences],
  },
  {
    taskId: "extra-attack-count-scaling",
    unitId: "paladin_extra_attack",
    driver: "extraAttack",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    sequences: [...extraAttackSelectedIdentitySequences],
  },
  {
    taskId: "extra-attack-count-scaling",
    unitId: "ranger_extra_attack",
    driver: "extraAttack",
    actions: [
      "doResolveFirstExtraAttackMiss",
      "doMoveBetweenExtraAttackSlots",
      "doResolveSecondExtraAttackMiss",
    ],
    sequences: [...extraAttackSelectedIdentitySequences],
  },
] as const satisfies ReadonlyArray<ExtraAttackSelectedUnitIdentityReplay>;

describe("Extra Attack count", () => {
  it("replays selected Unit identities deterministically", async () => {
    expect(
      createExtraAttackDriver("fighter_extra_attack")().getState?.(),
      "initial projection",
    ).toMatchObject({
      skeletonHp: 13,
      actionAvailable: true,
      extraAttackSlotsAvailable: 0,
      movementSpentFeet: 0,
    });

    for (const replay of selectedUnitIdentityReplays) {
      for (const sequence of replay.sequences) {
        expect(sequence.actions.length).toBeGreaterThan(0);
      }
      // Checks that each action binds the Unit id.
      await runSelectedUnitIdentityReplay(replay);
      for (const sequence of replay.sequences) {
        const driver = createExtraAttackDriver(replay.unitId)();
        for (const actionName of sequence.actions) {
          await driver.actions[actionName]?.handler({});
        }
        expect(driver.getState?.(), sequence.name).toEqual(sequence.expected);
      }
    }
  });
});
