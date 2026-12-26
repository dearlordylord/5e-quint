// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.enemy-zero-hit-point-temporary-hit-points
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-02 warlock_dark_ones_blessing
// UNIT-IDENTITY-REPLAY: L3PUTB-02 warlock_dark_ones_blessing doSelfKill doNearbyOtherKill doRejectOutOfRangeOtherKill doRejectNonEnemyKill doMinimumTemporaryHitPoints doTemporaryHitPointReplacement doGainLowerTemporaryHitPoints
import { classLevel, Hp } from "@dnd/shared/types";

import {
  characterBattleFeatureInitForTest,
  applyBattleHitPointDamage,
  battleId,
  characterSeed,
  combatantId,
  startBattleRight,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  type BattleState,
  type CombatantId,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleDamageRelationshipDecision } from "./battle-state-execution.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { enemyZeroHitPointTemporaryHitPointsProcedures } from "./battle-reducer/enemy-zero-hit-point-temporary-hit-points.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state.ts";
import { battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit } from "./unit-feature-support.ts";

type DarkOnesBlessingSupportProfile = Exclude<
  ReturnType<typeof battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit>,
  null | "unsupported"
>;

type DarkOnesBlessingLastResult =
  | "init"
  | "selfKill"
  | "nearbyOtherKill"
  | "outOfRangeRejected"
  | "nonEnemyRejected"
  | "minimumTemporaryHitPoints"
  | "temporaryHitPointReplacement"
  | "gainLowerTemporaryHitPoints";

type DarkOnesBlessingProjection = {
  readonly warlockTempHp: number;
  readonly targetHp: number;
  readonly lastResult: DarkOnesBlessingLastResult;
};

const warlockId = combatantId("dark-ones-blessing-selected-warlock");
const allyId = combatantId("dark-ones-blessing-selected-ally");
const enemyId = combatantId("dark-ones-blessing-selected-enemy");
const otherEnemyId = combatantId("dark-ones-blessing-selected-other-enemy");
const unitId = "warlock_dark_ones_blessing";
const unit = unitLibrary.requireUnit(unitId);
const supportProfile = requireDarkOnesBlessingSupportProfile();

defineSelectedIdentityReplayWitness({
  describeLabel: "Dark One's Blessing selected identity replay",
  taskId: "L3PUTB-02",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    warlockTempHp: 0,
    targetHp: 5,
    lastResult: "init",
  },
  units: [
    {
      unitId,
      procedures: [
        {
          projectionAfter: {
            warlockTempHp: 6,
            targetHp: 0,
            lastResult: "selfKill",
          },
          actionName: "doSelfKill",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: warlockId,
                targetId: enemyId,
                warlockCha: 16,
                warlockLevel: 3,
              }),
              enemyId,
              "selfKill",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 6,
            targetHp: 0,
            lastResult: "nearbyOtherKill",
          },
          actionName: "doNearbyOtherKill",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: allyId,
                targetId: enemyId,
                warlockCha: 16,
                warlockLevel: 3,
              }),
              enemyId,
              "nearbyOtherKill",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 0,
            targetHp: 0,
            lastResult: "outOfRangeRejected",
          },
          actionName: "doRejectOutOfRangeOtherKill",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: allyId,
                targetId: enemyId,
                qualifies: false,
                warlockCha: 16,
                warlockLevel: 3,
              }),
              enemyId,
              "outOfRangeRejected",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 0,
            targetHp: 0,
            lastResult: "nonEnemyRejected",
          },
          actionName: "doRejectNonEnemyKill",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: allyId,
                targetId: otherEnemyId,
                qualifies: false,
                warlockCha: 16,
                warlockLevel: 3,
              }),
              otherEnemyId,
              "nonEnemyRejected",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 1,
            targetHp: 0,
            lastResult: "minimumTemporaryHitPoints",
          },
          actionName: "doMinimumTemporaryHitPoints",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: warlockId,
                targetId: enemyId,
                warlockCha: 1,
                warlockLevel: 3,
              }),
              enemyId,
              "minimumTemporaryHitPoints",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 8,
            targetHp: 0,
            lastResult: "temporaryHitPointReplacement",
          },
          actionName: "doTemporaryHitPointReplacement",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: warlockId,
                targetId: enemyId,
                warlockCha: 16,
                warlockLevel: 3,
                warlockTempHp: 8,
                receipt: "keepExisting",
              }),
              enemyId,
              "temporaryHitPointReplacement",
            ),
        },
        {
          projectionAfter: {
            warlockTempHp: 6,
            targetHp: 0,
            lastResult: "gainLowerTemporaryHitPoints",
          },
          actionName: "doGainLowerTemporaryHitPoints",
          discover: () =>
            projectBattleState(
              damageEnemyToZero({
                damageSourceId: warlockId,
                targetId: enemyId,
                warlockCha: 16,
                warlockLevel: 3,
                warlockTempHp: 8,
                receipt: "replaceWithGranted",
              }),
              enemyId,
              "gainLowerTemporaryHitPoints",
            ),
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<DarkOnesBlessingProjection> = {},
): DarkOnesBlessingProjection {
  return {
    warlockTempHp: 0,
    targetHp: 5,
    lastResult: "init",
    ...overrides,
  };
}

function projectBattleState(
  state: BattleState,
  targetId: CombatantId,
  lastResult: DarkOnesBlessingLastResult,
): DarkOnesBlessingProjection {
  return {
    warlockTempHp: Number(state.combatants.get(warlockId)?.tempHp ?? Hp(0)),
    targetHp: Number(state.combatants.get(targetId)?.hp ?? Hp(0)),
    lastResult,
  };
}

function damageEnemyToZero(input: {
  readonly damageSourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly warlockCha: number;
  readonly warlockLevel: number;
  readonly warlockTempHp?: number;
  /** The target is the Warlock's enemy, and near enough to it. */
  readonly qualifies?: boolean;
  readonly receipt?: "keepExisting" | "replaceWithGranted";
}): BattleState {
  const state = darkOnesBlessingBattle(input);
  const target = state.combatants.get(input.targetId);
  if (target === undefined) {
    throw new Error("Dark One's Blessing selected identity target must exist.");
  }
  return applyBattleHitPointDamage({
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
    state,
    target,
    damageAmount: 5,
    damageTypes: ["slashing"],
    deathFailuresAtZeroHp: 1,
    damageSourceId: input.damageSourceId,
    ...(input.qualifies === false
      ? {}
      : {
          relationshipDecisions: [
            {
              ...darkOnesBlessingEnemyDecision(state, input.targetId),
              temporaryHitPointReceipt: {
                tag: "settled",
                choice: input.receipt ?? "replaceWithGranted",
              },
            },
          ],
        }),
  });
}

function darkOnesBlessingBattle(input: {
  readonly warlockCha: number;
  readonly warlockLevel: number;
  readonly warlockTempHp?: number;
}): BattleState {
  return startBattleRight({
    battleId: battleId("dark-ones-blessing-selected-battle"),
    combatants: [
      characterSeed({
        combatantId: warlockId,
        displayName: "Warlock",
        initiative: 20,
        classLevels: [{ className: "warlock", level: input.warlockLevel }],
        characterUnitRefs: [
          {
            unit,
            supportProfiles: [supportProfile],
          },
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "warlock", level: classLevel(input.warlockLevel) },
          ]),
        ],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({ cha: input.warlockCha }),
        tempHp: input.warlockTempHp ?? 0,
      }),
      characterSeed({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 15,
      }),
      statBlockCreatureInit({
        combatantId: enemyId,
        initiative: 10,
        currentHp: 5,
      }),
      statBlockCreatureInit({
        combatantId: otherEnemyId,
        initiative: 5,
        currentHp: 5,
      }),
    ],
  });
}

function darkOnesBlessingEnemyDecision(
  state: BattleState,
  targetId: CombatantId,
): Extract<
  BattleDamageRelationshipDecision,
  {
    readonly kind: "enemyZeroHitPointTemporaryHitPoints";
    readonly qualifies: true;
  }
> {
  return {
    kind: "enemyZeroHitPointTemporaryHitPoints",
    beneficiaryId: warlockId,
    targetId,
    procedureRef: darkOnesBlessingProcedureRef(state),
    qualifies: true,
    temporaryHitPointReceipt: { tag: "settled", choice: "replaceWithGranted" },
  };
}

function darkOnesBlessingProcedureRef(state: BattleState) {
  const beneficiary = state.combatants.get(warlockId);
  if (!isCharacterBattleCreatureState(beneficiary)) {
    throw new Error("Dark One's Blessing beneficiary must be a character.");
  }
  const procedure =
    enemyZeroHitPointTemporaryHitPointsProcedures(beneficiary)[0];
  if (procedure === undefined) {
    throw new Error("Dark One's Blessing execution binding must exist.");
  }
  return procedure.procedureRef;
}

function requireDarkOnesBlessingSupportProfile(): DarkOnesBlessingSupportProfile {
  const profile = battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(unit);
  if (profile === null || profile === "unsupported") {
    throw new Error("Dark One's Blessing support profile is required.");
  }
  return profile;
}
