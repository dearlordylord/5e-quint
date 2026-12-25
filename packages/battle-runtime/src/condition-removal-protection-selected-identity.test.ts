import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleStateWithAllocatedEffectOccurrencesForTest } from "./battle-runtime.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-condition-removal-protection
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-direct-condition-removal
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay RKBC-SPELL-DIRECT-CONDITION-REMOVAL-PARITY lesser_restoration protection_from_poison
// UNIT-IDENTITY-REPLAY: RKBC-SPELL-DIRECT-CONDITION-REMOVAL-PARITY lesser_restoration doResolveLesserRestorationChoice doResolveLesserRestorationConcentrationCleanup
// UNIT-IDENTITY-REPLAY: RKBC-SPELL-DIRECT-CONDITION-REMOVAL-PARITY protection_from_poison doResolveProtectionFromPoison
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import type {
  BattleActiveEffect,
  BattleProcedureExecutionRef,
} from "./index.ts";
import { snapshotBattle } from "./index.ts";
import {
  holdPersonDurationTicks,
  holdPersonUnitId,
  lesserRestorationUnitId,
  protectionFromPoisonUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellConditionChoiceFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  elapsedTimeTicks,
  hasCondition,
  type BattleState,
} from "./unit-profile-admission.test-support.ts";
import { difficultyClass } from "@dnd/shared/types";
import { battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest } from "./low-level-effect-occurrence.test-support.ts";

type ConditionRemovalProtectionSelectedIdentityProjection = {
  readonly targetParalyzed: boolean;
  readonly targetPoisoned: boolean;
  readonly targetEffectCount: number;
  readonly casterConcentrating: boolean;
  readonly targetHasPoisonResistance: boolean;
  readonly targetHasPoisonSaveAdvantage: boolean;
  readonly secondLevelSlotsExpended: number;
  readonly actionAvailable: boolean;
  readonly bonusActionAvailable: boolean;
  readonly lastResult:
    | "init"
    | "lesserRestorationChoice"
    | "lesserRestorationConcentration"
    | "protectionFromPoison";
};

type DamageResistanceEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "damageResistance" }
>;
type ConditionSavingThrowRollModeEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "conditionSavingThrowRollMode" }
>;

defineSelectedIdentityReplayWitness({
  describeLabel: "Condition removal and protection selected identity replay",
  taskId: "RKBC-SPELL-DIRECT-CONDITION-REMOVAL-PARITY",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    targetParalyzed: false,
    targetPoisoned: false,
    targetEffectCount: 0,
    casterConcentrating: false,
    targetHasPoisonResistance: false,
    targetHasPoisonSaveAdvantage: false,
    secondLevelSlotsExpended: 0,
    actionAvailable: true,
    bonusActionAvailable: true,
    lastResult: "init",
  },
  units: [
    {
      unitId: lesserRestorationUnitId,
      procedures: [
        {
          projectionAfter: {
            targetParalyzed: false,
            targetPoisoned: true,
            targetEffectCount: 1,
            casterConcentrating: false,
            targetHasPoisonResistance: false,
            targetHasPoisonSaveAdvantage: false,
            secondLevelSlotsExpended: 1,
            actionAvailable: true,
            bonusActionAvailable: false,
            lastResult: "lesserRestorationChoice",
          },
          actionName: "doResolveLesserRestorationChoice",
          discover: () =>
            projectConditionRemovalProtectionSelectedIdentityState(
              resolveLesserRestorationChoiceBattle(),
              "lesserRestorationChoice",
            ),
        },
        {
          projectionAfter: {
            targetParalyzed: false,
            targetPoisoned: false,
            targetEffectCount: 0,
            casterConcentrating: false,
            targetHasPoisonResistance: false,
            targetHasPoisonSaveAdvantage: false,
            secondLevelSlotsExpended: 1,
            actionAvailable: true,
            bonusActionAvailable: false,
            lastResult: "lesserRestorationConcentration",
          },
          actionName: "doResolveLesserRestorationConcentrationCleanup",
          discover: () =>
            projectConditionRemovalProtectionSelectedIdentityState(
              resolveLesserRestorationConcentrationCleanupBattle(),
              "lesserRestorationConcentration",
            ),
        },
      ],
    },
    {
      unitId: protectionFromPoisonUnitId,
      procedures: [
        {
          projectionAfter: {
            targetParalyzed: false,
            targetPoisoned: false,
            targetEffectCount: 2,
            casterConcentrating: false,
            targetHasPoisonResistance: true,
            targetHasPoisonSaveAdvantage: true,
            secondLevelSlotsExpended: 1,
            actionAvailable: false,
            bonusActionAvailable: true,
            lastResult: "protectionFromPoison",
          },
          actionName: "doResolveProtectionFromPoison",
          discover: () => {
            const resolved = resolveProtectionFromPoisonBattle();
            return projectConditionRemovalProtectionSelectedIdentityState(
              resolved.state,
              "protectionFromPoison",
              resolved.protectionProcedureRef,
            );
          },
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<ConditionRemovalProtectionSelectedIdentityProjection> = {},
): ConditionRemovalProtectionSelectedIdentityProjection {
  return {
    targetParalyzed: false,
    targetPoisoned: false,
    targetEffectCount: 0,
    casterConcentrating: false,
    targetHasPoisonResistance: false,
    targetHasPoisonSaveAdvantage: false,
    secondLevelSlotsExpended: 0,
    actionAvailable: true,
    bonusActionAvailable: true,
    lastResult: "init",
    ...overrides,
  };
}

function resolveLesserRestorationChoiceBattle(): BattleState {
  const spell = spellRecord(lesserRestorationUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 2 }],
  });
  // This choice-removal scenario starts at an explicitly low-level active
  // condition boundary. It does not claim admitted spell-cast history for the
  // conditions that Lesser Restoration is asked to distinguish.
  const syntheticParalysis =
    battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
      state: session.state,
      sourceCombatantId: spellCasterId,
      ownerId: spellTargetId,
      effect: {
        kind: "condition",
        conditions: ["paralyzed"],
        end: {
          kind: "endTurnSave" as const,
          save: {
            ability: "wis",
            dc: { kind: "fixed", dc: difficultyClass(11) },
          },
          heightenedSpellTargetDisadvantage: null,
          damageSave: null,
        },
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(10),
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
      },
    });
  const allocated = battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
    state: syntheticParalysis.state,
    sourceCombatantId: spellCasterId,
    ownerId: spellTargetId,
    effect: {
      kind: "condition",
      conditions: ["poisoned"],
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      expiresAt: {
        kind: "duration",
        durationTicks: elapsedTimeTicks(10),
      },
      turnRestriction: null,
      speed: null,
    },
  });
  const state: BattleState = allocated.state;
  const act = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: lesserRestorationUnitId,
  });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const conditionHole = requireHole(act.initialHoles, "conditionChoice");
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(
        targetHole,
        lesserRestorationUnitId,
        spellCasterId,
        spellTargetId,
      ),
      spellConditionChoiceFill(conditionHole, "paralyzed"),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Lesser Restoration choice battle to resolve, got ${resolved.tag}.`,
    );
  }
  return resolved.state;
}

function resolveLesserRestorationConcentrationCleanupBattle(): BattleState {
  const spell = spellRecord(lesserRestorationUnitId);
  const session = spellBattle({
    preparedSpells: [spell, spellRecord(holdPersonUnitId)],
    spellSlots: [{ spellLevel: 2, count: 2 }],
  });
  const baseState = session.state;
  const holdPersonProcedureRef = spellAct({
    session,
    spellId: holdPersonUnitId,
    slotLevel: 2,
  }).subject.procedureRef;
  const paralyzedEffect = {
    kind: "condition" as const,
    sourceProcedureRef: holdPersonProcedureRef,
    sourceCombatantId: spellCasterId,
    conditions: ["paralyzed"] as const,
    end: {
      kind: "endTurnSave" as const,
      save: {
        ability: "wis" as const,
        dc: { kind: "caster_spell_save_dc" as const },
      },
      heightenedSpellTargetDisadvantage: null,
      damageSave: null,
    },
    expiresAt: {
      kind: "concentration" as const,
      combatantId: spellCasterId,
      durationTicks: holdPersonDurationTicks,
    },
    turnStartDamage: null,
    turnRestriction: null,
    speed: null,
  };
  const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
    state: baseState,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: spellTargetId,
        effect: paralyzedEffect,
      },
    ],
  });
  const caster = requireCombatant(allocated.state, spellCasterId);
  const state: BattleState = {
    ...allocated.state,
    combatants: new Map(allocated.state.combatants).set(spellCasterId, {
      ...caster,
      concentration: {
        sourceProcedureRef: holdPersonProcedureRef,
        effectKind: "spellEffect" as const,
      },
    }),
  };
  const act = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: lesserRestorationUnitId,
  });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const conditionHole = requireHole(act.initialHoles, "conditionChoice");
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(
        targetHole,
        lesserRestorationUnitId,
        spellCasterId,
        spellTargetId,
      ),
      spellConditionChoiceFill(conditionHole, "paralyzed"),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Lesser Restoration concentration cleanup to resolve, got ${resolved.tag}.`,
    );
  }
  return resolved.state;
}

function resolveProtectionFromPoisonBattle(): {
  readonly state: BattleState;
  readonly protectionProcedureRef: BattleProcedureExecutionRef;
} {
  const spell = spellRecord(protectionFromPoisonUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 1 }],
  });
  // The existing poison is a deliberately low-level condition-removal input;
  // Protection from Poison itself is still admitted and resolved below.
  const allocated = battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
    state: session.state,
    sourceCombatantId: spellCasterId,
    ownerId: spellTargetId,
    effect: {
      kind: "condition" as const,
      conditions: ["poisoned"] as const,
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(10),
      },
      turnRestriction: null,
      speed: null,
    },
  });
  const state: BattleState = allocated.state;
  const act = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: protectionFromPoisonUnitId,
    slotLevel: 2,
  });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const protectionProcedureRef = act.subject.procedureRef;
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(
        targetHole,
        protectionFromPoisonUnitId,
        spellCasterId,
        spellTargetId,
      ),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Protection from Poison battle to resolve, got ${resolved.tag}.`,
    );
  }
  return { state: resolved.state, protectionProcedureRef };
}

function projectConditionRemovalProtectionSelectedIdentityState(
  state: BattleState,
  lastResult: ConditionRemovalProtectionSelectedIdentityProjection["lastResult"],
  protectionProcedureRef?: BattleProcedureExecutionRef,
): ConditionRemovalProtectionSelectedIdentityProjection {
  const target = requireCombatant(state, spellTargetId);
  const caster = requireCombatant(state, spellCasterId);
  const snapshot = snapshotBattle(state);
  const poisonResistance = target.activeEffects.find(
    (effect) =>
      isProtectionFromPoisonResistance(effect) &&
      effect.sourceProcedureRef === protectionProcedureRef,
  );
  const poisonSaveAdvantage = target.activeEffects.find(
    (effect) =>
      isProtectionFromPoisonSaveAdvantage(effect) &&
      effect.sourceProcedureRef === protectionProcedureRef,
  );
  return {
    targetParalyzed: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "paralyzed",
    ),
    targetPoisoned: hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, target),
      "poisoned",
    ),
    targetEffectCount: target.activeEffects.length,
    casterConcentrating: caster.concentration !== null,
    targetHasPoisonResistance:
      protectionProcedureRef !== undefined && poisonResistance !== undefined,
    targetHasPoisonSaveAdvantage:
      protectionProcedureRef !== undefined && poisonSaveAdvantage !== undefined,
    secondLevelSlotsExpended: secondLevelSlotsExpended(caster),
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    bonusActionAvailable: snapshot.turn.bonusActionQuotaAvailable,
    lastResult,
  };
}

function secondLevelSlotsExpended(
  caster: ReturnType<typeof requireCombatant>,
): number {
  if (caster.origin.kind !== "character") {
    throw new Error(
      "Expected condition removal/protection caster to be a character.",
    );
  }
  return Number(
    caster.origin.spellcasting?.spellSlots.find(
      (slot) => Number(slot.spellLevel) === 2,
    )?.expended ?? 0,
  );
}

function isProtectionFromPoisonResistance(
  effect: BattleActiveEffect,
): effect is DamageResistanceEffect {
  return effect.kind === "damageResistance" && effect.damageType === "poison";
}

function isProtectionFromPoisonSaveAdvantage(
  effect: BattleActiveEffect,
): effect is ConditionSavingThrowRollModeEffect {
  return (
    effect.kind === "conditionSavingThrowRollMode" &&
    effect.condition === "poisoned" &&
    effect.mode === "advantage"
  );
}
