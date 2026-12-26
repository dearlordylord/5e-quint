// Hurling the flame does not put it out: the light stays until the spell ends
// (.references/srd-5.2.1/spells.md:4386-4388).
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-held-light-emitter
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.HELD_LIGHT_EMITTER_LIFECYCLE
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay level1-spatial-witness produce_flame
// UNIT-IDENTITY-REPLAY: level1-spatial-witness produce_flame doProduceFlameHeldLightProjectionHurlPersistence
import { battleEffectExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  elapsedTimeTicks,
  type ElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import {
  battleIlluminationFromLightEmitters,
  battleObscurementZones,
  battleSightObscurement,
  snapshotBattle,
  type BattleActiveEffect,
  type BattleIllumination,
  type BattleProcedureExecutionRef,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  type SpellLightEmitter,
  requireElapsedMinutes,
  produceFlameBattle,
  casterId,
  produceFlameHeldLightAct,
  type ActionSpellAct,
  discoverRoutedBattleActCandidates,
  spellProcedureForAct,
  requireHole,
  produceFlameUnitId,
  observerId,
  requireResultHole,
  resolveEndTurn,
  projectionFactsAt,
  saveGatedTargetProjectedCreatureCount,
  saveGatedTargetProjectedObjectCount,
  darkvisionWitnessRangeFeet,
  staleProjectionFact,
} from "./level1-spatial-witness.test-support.ts";

type CombatantLightAttachment = Extract<
  SpellLightEmitter["attachment"],
  { readonly kind: "combatant" }
>;

type CombatantLightEmitter = SpellLightEmitter & {
  readonly attachment: CombatantLightAttachment;
};

const produceFlameTenMinuteDurationTicks = requireElapsedMinutes(10);

const produceFlameExpiringDurationTicks = elapsedTimeTicks(1);

const produceFlameBrightRadiusFeet = movementFeet(20);

const produceFlameDimAdditionalFeet = movementFeet(20);

const produceFlameDimProjectionDistanceFeet = movementFeet(
  Number(produceFlameBrightRadiusFeet) + Number(produceFlameDimAdditionalFeet),
);

function produceFlameOneRoundRemainingBattle(): BattleState {
  const battle = produceFlameBattle();
  const caster = produceFlameCombatant(battle, casterId);
  return {
    ...battle,
    combatants: new Map(battle.combatants).set(casterId, {
      ...caster,
      activeEffects: [
        ...caster.activeEffects,
        produceFlameHeldLightEffectValue(
          produceFlameExpiringDurationTicks,
          produceFlameHeldLightAct(battle).subject.procedureRef,
        ),
      ],
    }),
  };
}

function produceFlameHurlAct(state: BattleState): ActionSpellAct {
  const act = discoverRoutedBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellProcedureForAct(state, candidate)?.procedure === "heldLightHurl",
  );
  if (act === undefined) {
    throw new Error("Expected Produce Flame hurl Magic Action spell.");
  }
  return act;
}

function produceFlameHeldLightEmitters(
  state: BattleState,
): readonly CombatantLightEmitter[] {
  return snapshotBattle(state).lightEmitters.filter(
    (emitter): emitter is CombatantLightEmitter =>
      emitter.kind === "spellLightEmitter" &&
      emitter.sourceCombatantId === casterId &&
      emitter.attachment.kind === "combatant" &&
      emitter.attachment.combatantId === casterId,
  );
}

function produceFlameHeldLightEffect(
  state: BattleState,
): Extract<BattleActiveEffect, { readonly kind: "heldLight" }> | undefined {
  return produceFlameCombatant(state, casterId).activeEffects.find(
    (
      effect,
    ): effect is Extract<BattleActiveEffect, { readonly kind: "heldLight" }> =>
      effect.kind === "heldLight" && effect.sourceCombatantId === casterId,
  );
}

function produceFlameHeldLightMatches(
  effect:
    | Extract<BattleActiveEffect, { readonly kind: "heldLight" }>
    | undefined,
): boolean {
  return (
    effect !== undefined &&
    effect.brightRadiusFeet === produceFlameBrightRadiusFeet &&
    effect.dimAdditionalFeet === produceFlameDimAdditionalFeet &&
    produceFlameHeldLightDurationTicks(effect) ===
      Number(produceFlameTenMinuteDurationTicks)
  );
}

function produceFlameHeldLightDurationTicks(
  effect:
    | Extract<BattleActiveEffect, { readonly kind: "heldLight" }>
    | undefined,
): number {
  return effect?.expiresAt.kind === "duration" &&
    effect.expiresAt.durationTicks === produceFlameTenMinuteDurationTicks
    ? Number(effect.expiresAt.durationTicks)
    : 0;
}

function produceFlameHeldLightEffectValue(
  durationTicks: ElapsedTimeTicks,
  sourceProcedureRef: BattleProcedureExecutionRef,
): Extract<BattleActiveEffect, { readonly kind: "heldLight" }> {
  return {
    kind: "heldLight",
    effectRef: battleEffectExecutionRefForTest(
      "synthetic-produce-flame-held-light",
    ),
    sourceProcedureRef,
    sourceCombatantId: casterId,
    brightRadiusFeet: produceFlameBrightRadiusFeet,
    dimAdditionalFeet: produceFlameDimAdditionalFeet,
    expiresAt: {
      kind: "duration",
      durationTicks,
    },
  };
}

function produceFlameCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected Produce Flame combatant ${id}.`);
  }
  return combatant;
}

const selectedUnitIdentityReplays = [
  {
    taskId: "level1-spatial-witness",
    unitId: "produce_flame",
    actions: ["doProduceFlameHeldLightProjectionHurlPersistence"],
    sequences: [
      {
        name: "held-light-projects-and-stays-after-the-flame-is-hurled",
        actions: ["doProduceFlameHeldLightProjectionHurlPersistence"],
        expected: {
          lightEmitterCount: 1,
          dimLightEmitterCount: 0,
          outlinedCreatureCount: 0,
          outlinedObjectCount: 0,
          heldLightInstalled: true,
          durationTicks: 100,
          brightProjectionIllumination: "brightLight",
          hurlOffered: true,
          hurlTargetDamaged: true,
          hurlPreservedEmitter: true,
          durationCleanupClearedEmitter: true,
          projectedIllumination: "dimLight",
          ordinarySightObscurement: "lightlyObscured",
          darkvisionSightObscurement: "unobscured",
          mismatchedWitnessIllumination: "darkness",
          obscurementZoneCount: 0,
          casterConcentrating: false,
          magicActionAvailable: true,
          bonusActionAvailable: false,
          lastResult: "produceFlameHeldLightProjectionHurlPersistence",
        },
      },
    ],
  },
] as const;

defineSelectedIdentityReplayWitness({
  describeLabel: "Produce Flame held light selected identity replay",
  taskId: "level1-spatial-witness",
  initialProjection: projectProduceFlameState(
    produceFlameBattle(),
    {
      heldLightInstalled: false,
      durationTicks: 0,
      brightProjectionIllumination: "darkness",
      hurlOffered: false,
      hurlTargetDamaged: false,
      hurlPreservedEmitter: false,
      durationCleanupClearedEmitter: false,
    },
    "init",
  ),
  expectedInitialProjection: {
    lightEmitterCount: 0,
    dimLightEmitterCount: 0,
    outlinedCreatureCount: 0,
    outlinedObjectCount: 0,
    heldLightInstalled: false,
    durationTicks: 0,
    brightProjectionIllumination: "darkness",
    hurlOffered: false,
    hurlTargetDamaged: false,
    hurlPreservedEmitter: false,
    durationCleanupClearedEmitter: false,
    projectedIllumination: "darkness",
    ordinarySightObscurement: "heavilyObscured",
    darkvisionSightObscurement: "lightlyObscured",
    mismatchedWitnessIllumination: "darkness",
    obscurementZoneCount: 0,
    casterConcentrating: false,
    magicActionAvailable: true,
    bonusActionAvailable: true,
    lastResult: "init",
  },
  units: selectedUnitIdentityReplays.map((replay) => ({
    unitId: replay.unitId,
    procedures: replay.sequences.map((sequence) => ({
      actionName: sequence.actions[0],
      projectionAfter: sequence.expected,
      discover: replayProduceFlameHeldLight,
    })),
  })),
});

type ProduceFlameLifecycle = {
  readonly heldLightInstalled: boolean;
  readonly durationTicks: number;
  readonly brightProjectionIllumination: BattleIllumination;
  readonly hurlOffered: boolean;
  readonly hurlTargetDamaged: boolean;
  readonly hurlPreservedEmitter: boolean;
  readonly durationCleanupClearedEmitter: boolean;
};

function replayProduceFlameHeldLight() {
  const state = produceFlameBattle();
  const act = produceFlameHeldLightAct(state);
  const lit = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [],
  });
  if (lit.tag !== "resolved") {
    throw new Error(
      `Expected Produce Flame held light to resolve, got ${lit.tag}.`,
    );
  }

  const hurlAct = produceFlameHurlAct(lit.state);
  const hurlOffered = hurlAct.initialHoles.some(
    (hole) => hole.kind === "targetChoice",
  );
  const target = requireHole(hurlAct.initialHoles, "targetChoice");
  const targetFill = spellTargetFill(
    target,
    produceFlameUnitId,
    casterId,
    observerId,
  );
  const attack = requireResultHole(
    resolveBattleSubject({
      state: lit.state,
      subject: hurlAct.subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const damage = requireResultHole(
    resolveBattleSubject({
      state: lit.state,
      subject: hurlAct.subject,
      fills: [
        targetFill,
        attackRollFill(attack, { total: 18, naturalD20: 12 }),
      ],
    }),
    "rolledDice",
  );
  const hurled = resolveBattleSubject({
    state: lit.state,
    subject: hurlAct.subject,
    fills: [
      targetFill,
      attackRollFill(attack, { total: 18, naturalD20: 12 }),
      damageRollFillWithGroups(damage, [[5]]),
    ],
  });
  if (hurled.tag !== "resolved") {
    throw new Error(
      `Expected Produce Flame hurl to resolve, got ${hurled.tag}.`,
    );
  }

  const cleanupFirstTurn = resolveEndTurn(
    produceFlameOneRoundRemainingBattle(),
    casterId,
    "Produce Flame expiring caster",
  );
  const cleanupSecondTurn = resolveEndTurn(
    cleanupFirstTurn,
    observerId,
    "Produce Flame expiring observer",
  );
  const lifecycle: ProduceFlameLifecycle = {
    heldLightInstalled: produceFlameHeldLightMatches(
      produceFlameHeldLightEffect(lit.state),
    ),
    durationTicks: produceFlameHeldLightDurationTicks(
      produceFlameHeldLightEffect(lit.state),
    ),
    brightProjectionIllumination: battleIlluminationFromLightEmitters(
      lit.snapshot.lightEmitters,
      projectionFactsAt(
        lit.snapshot.lightEmitters,
        casterId,
        produceFlameBrightRadiusFeet,
      ),
    ),
    hurlOffered,
    hurlTargetDamaged:
      produceFlameCombatant(hurled.state, observerId).hp === Hp(7),
    hurlPreservedEmitter:
      produceFlameHeldLightEffect(hurled.state) !== undefined &&
      produceFlameHeldLightEmitters(hurled.state).length === 1,
    durationCleanupClearedEmitter:
      produceFlameHeldLightEffect(cleanupSecondTurn) === undefined &&
      produceFlameHeldLightEmitters(cleanupSecondTurn).length === 0,
  };
  return projectProduceFlameState(
    lit.state,
    lifecycle,
    "produceFlameHeldLightProjectionHurlPersistence",
  );
}

function projectProduceFlameState(
  state: BattleState,
  lifecycle: ProduceFlameLifecycle,
  lastResult: "init" | "produceFlameHeldLightProjectionHurlPersistence",
) {
  const { lightEmitters } = snapshotBattle(state);
  const litPoint = projectionFactsAt(
    lightEmitters,
    casterId,
    produceFlameDimProjectionDistanceFeet,
  );
  const projectedIllumination = battleIlluminationFromLightEmitters(
    lightEmitters,
    litPoint,
  );
  const emitters = produceFlameHeldLightEmitters(state);
  return {
    lightEmitterCount: emitters.length,
    dimLightEmitterCount: emitters.filter(
      ({ emission }) => emission.kind === "dim",
    ).length,
    outlinedCreatureCount: saveGatedTargetProjectedCreatureCount(state),
    outlinedObjectCount: saveGatedTargetProjectedObjectCount(state),
    ...lifecycle,
    projectedIllumination,
    ordinarySightObscurement: battleSightObscurement(projectedIllumination),
    darkvisionSightObscurement: battleSightObscurement(projectedIllumination, {
      kind: "darkvision",
      rangeFeet: darkvisionWitnessRangeFeet,
      distanceFeet: produceFlameDimProjectionDistanceFeet,
    }),
    mismatchedWitnessIllumination: battleIlluminationFromLightEmitters(
      lightEmitters,
      litPoint.map(staleProjectionFact),
    ),
    obscurementZoneCount: battleObscurementZones(state).length,
    casterConcentrating:
      produceFlameCombatant(state, casterId).concentration !== null,
    magicActionAvailable: canSpendAction(state.currentTurnResources, "magic"),
    bonusActionAvailable: canSpendBonusAction(state.currentTurnResources),
    lastResult,
  };
}
