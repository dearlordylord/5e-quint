import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleProcedureExecutionRefForTest } from "./battle-runtime.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { proficiencyBonus, Round } from "@dnd/shared/types";
import { expect } from "vitest";
import { ongoingSpellEffectSuppressedByMagicSuppressionEmanation } from "./battle-reducer/magic-suppression-ongoing-effect.ts";
import {
  allocateBattleEffectExecutionRefForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "./effect-execution-ref.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  antimagicFieldUnitId,
  spellCasterId,
  spellTargetId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { defineDriver } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleAreaId,
  battleTablePositionId,
  breakBattleConcentration,
  endTurn,
  type BattleActiveEffect,
  type BattleMagicSuppressionAffectedOngoingSpellEffect,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";

const antimagicFieldAreaId = battleAreaId("focused-antimagic-field-area");

type SpiritualWeaponEffectRef = Extract<
  BattleActiveEffect,
  { readonly kind: "spatialMeleeSpellAttackProxy" }
>["effectRef"];

export type AntimagicLastResult =
  | "init"
  | "suppressedOrdinarySpell"
  | "suppressedArtifactSpell"
  | "restored";

type AntimagicSuppressionSourceKind = Extract<
  BattleMagicSuppressionAffectedOngoingSpellEffect["sourceKind"],
  "ordinarySpell" | "artifact"
>;

export type AntimagicFieldOngoingSuppressionState = {
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly ongoingSpellEffectActive: boolean;
  readonly suppressionActive: boolean;
  readonly suppressedEffectRefCount: number;
  readonly ongoingSpellSuppressed: boolean;
  readonly antimagicCasterConcentrating: boolean;
  readonly lastResult: AntimagicLastResult;
};

type AntimagicRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly lastResult: AntimagicLastResult;
};

export const driverSchema = {
  init: {},
  doSuppressOrdinarySpell: {},
  doSuppressArtifactSpell: {},
  doBreakAntimagicConcentration: {},
} as const;

export function createAntimagicFieldOngoingSuppressionDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doSuppressOrdinarySpell: () => {
        state = suppressOngoingSpell(state, "ordinarySpell");
      },
      doSuppressArtifactSpell: () => {
        state = suppressOngoingSpell(state, "artifact");
      },
      doBreakAntimagicConcentration: () => {
        state = breakAntimagicConcentration(state);
      },
      getState: () => antimagicProjection(state),
    };
  });
}

export function initialRuntimeState(): AntimagicRuntimeState {
  const base = spellBattle({
    preparedSpells: [spellRecord(spiritualWeaponUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetSpellcasting: {
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: abilityModifier(3),
      },
      proficiencyBonus: proficiencyBonus(2),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [spellRecord(antimagicFieldUnitId)],
      featurePreparedSpells: [],
      spellAccesses: [],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [{ spellLevel: 8, count: 1 }],
    },
  });
  const caster = requireCombatant(base.state, spellCasterId);
  const effectAllocation = allocateBattleEffectExecutionRefForCreature({
    owner: caster,
  });
  const ongoingSpell = {
    ...spatialMeleeSpellAttackProxyActiveEffectTemplate(),
    effectRef: effectAllocation.effectRef,
  };
  const withOngoingSpell = battleRuntimeSessionForTest({
    ...base,
    state: {
      ...base.state,
      combatants: new Map(base.state.combatants).set(spellCasterId, {
        ...effectAllocation.owner,
        activeEffects: [ongoingSpell],
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "spiritual-weapon-effect-fixture",
          ),
          effectKind: "spellEffect",
        },
      }),
    },
  });
  expect(
    Number(
      requireCombatant(withOngoingSpell.state, spellCasterId).nextEffectOrdinal,
    ),
  ).toBe(Number(caster.nextEffectOrdinal) + 1);
  expect(
    requireSpiritualWeaponActiveEffect(withOngoingSpell.state).effectRef,
  ).toBe(effectAllocation.effectRef);
  const targetTurn = requireResolved(
    endTurn({ state: withOngoingSpell.state, actorId: spellCasterId }),
    "Expected target turn setup to resolve.",
  );
  return {
    battle: battleRuntimeSessionForTest({
      ...withOngoingSpell,
      state: targetTurn.state,
    }),
    lastResult: "init",
  };
}

export function suppressOngoingSpell(
  state: AntimagicRuntimeState,
  sourceKind: AntimagicSuppressionSourceKind,
): AntimagicRuntimeState {
  const ongoingSpellEffectRef = requireSpiritualWeaponActiveEffect(
    state.battle.state,
  ).effectRef;
  const act = spellAct({
    session: state.battle,
    spellId: antimagicFieldUnitId,
    slotLevel: 8,
  });
  const areaHole = requireHole(act.initialHoles, "spellAreaChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [
        antimagicFieldAreaFill({
          hole: areaHole,
          affectedOngoingSpellEffects: [
            antimagicAffectedSpiritualWeapon(sourceKind, ongoingSpellEffectRef),
          ],
        }),
      ],
    }),
    "Expected Antimagic Field suppression to resolve.",
  );
  assertSuppressionActiveEffectShape(
    resolved.state,
    sourceKind,
    ongoingSpellEffectRef,
  );
  return {
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: resolved.state,
    }),
    lastResult:
      sourceKind === "ordinarySpell"
        ? "suppressedOrdinarySpell"
        : "suppressedArtifactSpell",
  };
}

export function breakAntimagicConcentration(
  state: AntimagicRuntimeState,
): AntimagicRuntimeState {
  return {
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: breakBattleConcentration(state.battle.state, spellTargetId),
    }),
    lastResult: "restored",
  };
}

export function antimagicProjection(
  state: AntimagicRuntimeState,
): AntimagicFieldOngoingSuppressionState {
  const antimagicCaster = requireCombatant(state.battle.state, spellTargetId);
  const suppression = antimagicSuppressionEffect(state.battle.state);
  const ongoingSpell = requireSpiritualWeaponActiveEffect(state.battle.state);
  const ongoingSpellRef = {
    kind: "spellActiveEffect" as const,
    activeEffectKind: "spatialMeleeSpellAttackProxy" as const,
    effectRef: ongoingSpell.effectRef,
  };
  const projection = {
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: antimagicFieldUnitId,
        slotLevel: 8,
      }) !== undefined,
    ongoingSpellEffectActive: ongoingSpell !== undefined,
    suppressionActive: suppression !== undefined,
    suppressedEffectRefCount:
      suppression?.suppressedOngoingSpellEffects.length ?? 0,
    ongoingSpellSuppressed:
      ongoingSpellEffectSuppressedByMagicSuppressionEmanation(
        state.battle.state,
        ongoingSpellRef,
      ),
    antimagicCasterConcentrating:
      suppression !== undefined &&
      antimagicCaster.concentration?.sourceProcedureRef ===
        suppression.sourceProcedureRef &&
      antimagicCaster.concentration.effectKind === "spellEffect",
    lastResult: state.lastResult,
  };
  expect(projection.ongoingSpellEffectActive).toBe(true);
  expect(projection.suppressionActive).toBe(
    projection.antimagicCasterConcentrating,
  );
  return projection;
}

export function antimagicFieldAreaFill(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>;
  readonly affectedOngoingSpellEffects: readonly BattleMagicSuppressionAffectedOngoingSpellEffect[];
  readonly otherMemberIds?: readonly CombatantId[];
}): Extract<BattleFill, { readonly kind: "spellAreaChoice" }> {
  return {
    kind: "spellAreaChoice",
    holeId: input.hole.holeId,
    value: {
      kind: "magicSuppressionSelfEmanation",
      areaId: antimagicFieldAreaId,
      auraMembership: {
        kind: "magicSuppressionEmanationMembership",
        originIncluded: true,
        nonOriginCombatantIds: input.otherMemberIds ?? [],
      },
      affectedOngoingSpellEffects: input.affectedOngoingSpellEffects,
    },
  };
}

function antimagicAffectedSpiritualWeapon(
  sourceKind: AntimagicSuppressionSourceKind,
  effectRef: SpiritualWeaponEffectRef,
): BattleMagicSuppressionAffectedOngoingSpellEffect {
  return {
    kind: "magicSuppressionAffectedOngoingSpellEffect",
    effect: {
      kind: "spellActiveEffect",
      activeEffectKind: "spatialMeleeSpellAttackProxy",
      effectRef,
    },
    sourceKind,
  };
}

function assertSuppressionActiveEffectShape(
  state: BattleState,
  sourceKind: AntimagicSuppressionSourceKind,
  effectRef: SpiritualWeaponEffectRef,
): void {
  const expectedSuppressedEffects =
    sourceKind === "ordinarySpell"
      ? [
          {
            kind: "spellActiveEffect",
            activeEffectKind: "spatialMeleeSpellAttackProxy",
            effectRef,
          },
        ]
      : [];
  expect(antimagicSuppressionEffect(state)).toMatchObject({
    kind: "magicSuppressionEmanation",
    sourceCombatantId: spellTargetId,
    areaId: antimagicFieldAreaId,
    suppressedOngoingSpellEffects: expectedSuppressedEffects,
    expiresAt: {
      kind: "concentration",
      combatantId: spellTargetId,
      durationTicks: elapsedTimeTicks(600),
    },
  });
}

function antimagicSuppressionEffect(
  state: BattleState,
):
  | Extract<BattleActiveEffect, { readonly kind: "magicSuppressionEmanation" }>
  | undefined {
  return requireCombatant(state, spellTargetId).activeEffects.find(
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "magicSuppressionEmanation" }
    > =>
      effect.kind === "magicSuppressionEmanation" &&
      effect.sourceCombatantId === spellTargetId &&
      effect.areaId === antimagicFieldAreaId,
  );
}

function spatialMeleeSpellAttackProxyActiveEffectTemplate(): Extract<
  BattleActiveEffectOccurrenceTemplate,
  { readonly kind: "spatialMeleeSpellAttackProxy" }
> {
  return {
    kind: "spatialMeleeSpellAttackProxy",
    repeatTargeting: { kind: "unrestricted" },
    sourceProcedureRef: battleProcedureExecutionRefForTest(
      "spiritual-weapon-effect-fixture",
    ),
    sourceCombatantId: spellCasterId,
    forcePositionId: battleTablePositionId(
      "focused-antimagic-spiritual-weapon-force",
    ),
    startedOn: {
      actorId: spellTargetId,
      round: Round(1),
    },
    expiresAt: {
      kind: "concentration",
      combatantId: spellCasterId,
      durationTicks: elapsedTimeTicks(3),
    },
  };
}

function requireSpiritualWeaponActiveEffect(state: BattleState) {
  const effect = requireCombatant(state, spellCasterId).activeEffects.find(
    (candidate) => candidate.kind === "spatialMeleeSpellAttackProxy",
  );
  if (effect?.kind !== "spatialMeleeSpellAttackProxy") {
    throw new Error("Expected allocated Spiritual Weapon active effect.");
  }
  return effect;
}

function requireResolved(
  result: BattleResolutionResult,
  message: string,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  expect(result).toMatchObject({ tag: "resolved" });
  if (result.tag !== "resolved") {
    throw new Error(message);
  }
  return result;
}
