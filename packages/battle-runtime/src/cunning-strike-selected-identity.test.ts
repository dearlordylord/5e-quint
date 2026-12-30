import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.cunning-strike
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L5-A13-ROGUE-CUNNING-STRIKE-BATTLE-RUNTIME rogue_cunning_strike
// UNIT-IDENTITY-REPLAY: L5-A13-ROGUE-CUNNING-STRIKE-BATTLE-RUNTIME rogue_cunning_strike doResolveCunningStrikeTripFailedSave doResolveCunningStrikePoisonFailedSave doResolveCunningStrikeWithdrawMove
import { ATTACK_DAMAGE_USE_LABEL } from "./battle-reducer/attack-damage-use-label.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  attackDamageDispositionFill,
  attackDamageUseDecisionFill,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  characterSeed,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  hasCondition,
  movementFill,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  sneakAttackFeature,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testDaggerAttack,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleProcedureExecutionRef } from "./index.ts";
import { difficultyClass } from "@dnd/shared/types";

type CunningStrikeLastResult =
  | "init"
  | "tripFailedSave"
  | "poisonFailedSave"
  | "withdrawMoved";
type CunningStrikeProjection = {
  readonly targetTempHp: number;
  readonly targetProne: boolean;
  readonly targetPoisoned: boolean;
  readonly actorMovementSpentFeet: number;
  readonly sneakAttackDiceRolled: number;
  readonly cunningStrikeUnitBound: boolean;
  readonly sourceDamageRiderUnitBound: boolean;
  readonly lastResult: CunningStrikeLastResult;
};
type CunningStrikeOptionId = "poison" | "trip" | "withdraw";

const cunningStrikeUnitId = "rogue_cunning_strike";

defineSelectedIdentityReplayWitness({
  describeLabel: "Cunning Strike selected identity replay",
  taskId: "L5-A13-ROGUE-CUNNING-STRIKE-BATTLE-RUNTIME",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    targetTempHp: 40,
    targetProne: false,
    targetPoisoned: false,
    actorMovementSpentFeet: 0,
    sneakAttackDiceRolled: 0,
    cunningStrikeUnitBound: false,
    sourceDamageRiderUnitBound: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: cunningStrikeUnitId,
      procedures: [
        {
          projectionAfter: {
            targetTempHp: 22,
            targetProne: true,
            targetPoisoned: false,
            actorMovementSpentFeet: 0,
            sneakAttackDiceRolled: 2,
            cunningStrikeUnitBound: true,
            sourceDamageRiderUnitBound: true,
            lastResult: "tripFailedSave",
          },
          actionName: "doResolveCunningStrikeTripFailedSave",
          discover: () => resolveTripFailedSave(),
        },
        {
          projectionAfter: {
            targetTempHp: 22,
            targetProne: false,
            targetPoisoned: true,
            actorMovementSpentFeet: 0,
            sneakAttackDiceRolled: 2,
            cunningStrikeUnitBound: true,
            sourceDamageRiderUnitBound: true,
            lastResult: "poisonFailedSave",
          },
          actionName: "doResolveCunningStrikePoisonFailedSave",
          discover: () => resolvePoisonFailedSave(),
        },
        {
          projectionAfter: {
            targetTempHp: 22,
            targetProne: false,
            targetPoisoned: false,
            actorMovementSpentFeet: 0,
            sneakAttackDiceRolled: 2,
            cunningStrikeUnitBound: true,
            sourceDamageRiderUnitBound: true,
            lastResult: "withdrawMoved",
          },
          actionName: "doResolveCunningStrikeWithdrawMove",
          discover: () => resolveWithdrawMove(),
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<CunningStrikeProjection> = {},
): CunningStrikeProjection {
  return {
    targetTempHp: 40,
    targetProne: false,
    targetPoisoned: false,
    actorMovementSpentFeet: 0,
    sneakAttackDiceRolled: 0,
    cunningStrikeUnitBound: false,
    sourceDamageRiderUnitBound: false,
    lastResult: "init",
    ...overrides,
  };
}

function resolveTripFailedSave(): CunningStrikeProjection {
  const window = cunningStrikeDamageWindow("trip");
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    }),
    "savingThrowOutcome",
  );
  return projectResolved(
    window,
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state,
    "tripFailedSave",
  );
}

function resolvePoisonFailedSave(): CunningStrikeProjection {
  const window = cunningStrikeDamageWindow("poison");
  const kit = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    }),
    "toolPossessionFacts",
  );
  const kitFill = toolPossessionFactsFill(kit, ["poisoners_kit"]);
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [...window.damageAppliedFills, kitFill],
    }),
    "savingThrowOutcome",
  );
  return projectResolved(
    window,
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          kitFill,
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state,
    "poisonFailedSave",
  );
}

function resolveWithdrawMove(): CunningStrikeProjection {
  const window = cunningStrikeDamageWindow("withdraw");
  const move = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    }),
    "movement",
  );
  return projectResolved(
    window,
    requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          movementFill(move, {
            distanceFeet: 15,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).state,
    "withdrawMoved",
  );
}

function projectResolved(
  window: CunningStrikeDamageWindow,
  state: BattleState,
  lastResult: CunningStrikeLastResult,
): CunningStrikeProjection {
  const target = state.combatants.get(goblinId);
  const actor = state.combatants.get(fighterId);
  if (target === undefined || actor === undefined) {
    throw new Error("Expected Cunning Strike actor and target.");
  }
  return expectedProjection({
    targetTempHp: Number(target.tempHp),
    targetProne: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "prone",
    ),
    targetPoisoned: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "poisoned",
    ),
    actorMovementSpentFeet: Number(actor.movementSpentFeet),
    sneakAttackDiceRolled: 2,
    cunningStrikeUnitBound: window.cunningStrikeUnitBound,
    sourceDamageRiderUnitBound: window.sourceDamageRiderUnitBound,
    lastResult,
  });
}

type CunningStrikeDamageWindow = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly damageAppliedFills: readonly BattleFill[];
  readonly cunningStrikeUnitBound: boolean;
  readonly sourceDamageRiderUnitBound: boolean;
};

function cunningStrikeDamageWindow(
  optionId: CunningStrikeOptionId,
): CunningStrikeDamageWindow {
  const state = cunningStrikeBattle();
  const cunningStrikeProcedureRef = unitSupportProcedureRef(
    state,
    "cunningStrike",
  );
  const subject = fighterAttackSubject(state, "Dagger");
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject);
  const attackRoll = {
    total: 15,
    naturalD20: 10,
    rollMode: "advantage" as const,
  };
  const hit = [targetFill(target, goblinId), attackRollFill(roll, attackRoll)];
  // The Sneak Attack the hit offers to join its damage roll, as the runtime
  // names it.
  const sneakAttackUse = requireHole(
    resolveBattleSubject({ state, subject, fills: hit }),
    "triggeredUseDecision",
  );
  if (sneakAttackUse.label !== ATTACK_DAMAGE_USE_LABEL) {
    throw new Error("Expected the hit's Sneak Attack damage use.");
  }
  const sourceDamageRiderProcedureRef = sneakAttackUse.useRef;
  const hitFills = [
    ...hit,
    attackDamageUseDecisionFill(roll.holeId, sourceDamageRiderProcedureRef),
  ];
  const option = requireHole(
    resolveBattleSubject({ state, subject, fills: hitFills }),
    "cunningStrikeOption",
  );
  const throughOption: readonly BattleFill[] = [
    ...hitFills,
    {
      kind: "cunningStrikeOption",
      holeId: option.holeId,
      value: {
        kind: "use",
        option: { procedureRef: cunningStrikeProcedureRef, optionId },
      },
    },
  ];
  const damage = requireHole(
    resolveBattleSubject({ state, subject, fills: throughOption }),
    "rolledDice",
  );
  const boundary = selectedCunningStrikeBoundary(
    option,
    damage,
    optionId,
    cunningStrikeProcedureRef,
    sourceDamageRiderProcedureRef,
  );
  const throughDamageRoll = [
    ...throughOption,
    damageRollFillWithGroups(damage, [[4], [6, 5]]),
  ];
  const afterDamageRoll = resolveBattleSubject({
    state,
    subject,
    fills: throughDamageRoll,
  });
  const disposition =
    afterDamageRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(afterDamageRoll).find(
          (hole) => hole.kind === "attackDamageDisposition",
        )
      : undefined;

  return {
    state,
    subject,
    damageAppliedFills:
      disposition === undefined
        ? throughDamageRoll
        : [
            ...throughDamageRoll,
            attackDamageDispositionFill(disposition, {
              kind: "ordinaryDamage",
            }),
          ],
    ...boundary,
  };
}

function selectedCunningStrikeBoundary(
  option: Extract<BattleHole, { readonly kind: "cunningStrikeOption" }>,
  damage: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  optionId: CunningStrikeOptionId,
  cunningStrikeProcedureRef: BattleProcedureExecutionRef,
  sourceDamageRiderProcedureRef: BattleProcedureExecutionRef,
): {
  readonly cunningStrikeUnitBound: boolean;
  readonly sourceDamageRiderUnitBound: boolean;
} {
  const selected = option.options.find(
    (option) =>
      option.procedureRef === cunningStrikeProcedureRef &&
      option.optionId === optionId,
  );
  const sourceDamageRiderUnitBound =
    "attackDamageRiders" in damage &&
    (damage.attackDamageRiders ?? []).some(
      (rider) => rider.procedureRef === sourceDamageRiderProcedureRef,
    ) &&
    selected?.sourceDamageRiderProcedureRef === sourceDamageRiderProcedureRef;
  return {
    cunningStrikeUnitBound:
      selected?.procedureRef === cunningStrikeProcedureRef,
    sourceDamageRiderUnitBound,
  };
}

function unitSupportProcedureRef(
  state: BattleState,
  executionKind: "cunningStrike",
): BattleProcedureExecutionRef {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Cunning Strike character actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitSupportProfile" &&
      typeof candidate.procedure.execution !== "string" &&
      candidate.procedure.execution.kind === executionKind,
  );
  if (binding === undefined) {
    throw new Error(`Expected ${executionKind} mechanical procedure.`);
  }
  return binding.procedureRef;
}

function cunningStrikeBattle(): BattleState {
  const state = startBattleRight({
    battleId: battleId("battle-cunning-strike-selected-identity"),
    combatants: [
      characterSeed({
        displayName: "Cunning Strike Rogue",
        initiative: 20,
        classLevels: [{ className: "rogue", level: 5 }],
        d20Statistics: testCharacterD20Statistics({ dex: 16 }),
        unitFeatures: [
          sneakAttackFeature({ classLevel: 5 }),
          cunningStrikeFeature(),
        ],
        characterUnitRefs: cunningStrikeUnitRefs(),
        attack: testDaggerAttack(),
      }),
      statBlockCreatureInit({ initiative: 10, tempHp: 40 }),
    ],
  });
  const rogue = state.combatants.get(fighterId);
  if (rogue === undefined) {
    throw new Error("Expected Cunning Strike rogue combatant.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...rogue,
      hidden: { discoveryDc: difficultyClass(16) },
    }),
  };
}

function toolPossessionFactsFill(
  hole: BattleHole,
  toolIdsOnPerson: readonly "poisoners_kit"[],
): Extract<BattleFill, { readonly kind: "toolPossessionFacts" }> {
  if (hole.kind !== "toolPossessionFacts") {
    throw new Error("Expected toolPossessionFacts hole.");
  }
  return {
    kind: "toolPossessionFacts",
    holeId: hole.holeId,
    value: { toolIdsOnPerson },
  };
}
