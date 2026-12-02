import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-blur-attack-roll-defense
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.BLUR_ATTACK_ROLL_DEFENSE_LIFECYCLE
// RAW trace:
// - .references/srd-5.2.1/spells.md#Blur:
//   Blur is a level 2 Action spell with range Self and Concentration up to
//   1 minute. For the duration, creatures have Disadvantage on attack rolls
//   against the caster unless the attacker perceives the caster with
//   Blindsight or Truesight.
// - .references/srd-5.2.1/playing-the-game.md#Advantage/Disadvantage:
//   Advantage and Disadvantage cancel to a normal d20 roll.
// - UBIQUITOUS_LANGUAGE.md: Attack Roll, Advantage and Disadvantage,
//   Concentration, Blindsight, and Truesight.
import {
  movementFeet,
  PositiveInteger,
  type MovementFeet,
} from "@dnd/shared/types";
import { Result } from "effect";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { describe, expect, it } from "vitest";

import {
  MBT_TEST_TIMEOUT_MS,
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  BattleTargetSpatialFact,
  CombatantId,
} from "./index.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./index.ts";
import {
  attackTargetFill,
  requireCombatant,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  breakBattleConcentration,
  combatantId,
  endTurn,
} from "./unit-profile-admission.test-support.ts";
import {
  blurUnitId,
  spellCasterId,
} from "./unit-profile-admission-catalog.test-support.ts";

const ATTACK_ROLL_MODES = ["normal", "advantage", "disadvantage"] as const;
type AttackRollMode = (typeof ATTACK_ROLL_MODES)[number];
const ATTACK_ROLL_MODE_SET: ReadonlySet<string> = new Set(ATTACK_ROLL_MODES);

type LastResult =
  | "init"
  | "blurCast"
  | "blindsightBypass"
  | "truesightBypass"
  | "noBypass"
  | "otherAdvantage"
  | "noOtherAdvantage"
  | "concentrationBroken";
const BLUR_ATTACK_ROLL_DEFENSE_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG: Readonly<
  Record<string, LastResult>
> = {
  Init: "init",
  BlurCast: "blurCast",
  BlindsightBypass: "blindsightBypass",
  TruesightBypass: "truesightBypass",
  NoBypass: "noBypass",
  OtherAdvantage: "otherAdvantage",
  NoOtherAdvantage: "noOtherAdvantage",
  ConcentrationBroken: "concentrationBroken",
} as const;

type BlurAttackRollDefenseProjection = {
  readonly actionAvailable: boolean;
  readonly spellAvailable: boolean;
  readonly spellSlotExpended: number;
  readonly slotSpellCastThisTurn: boolean;
  readonly blurredEffectActive: boolean;
  readonly casterConcentrating: boolean;
  readonly attackDistanceFeet: number;
  readonly attackerPerceivesWithTruesight: boolean;
  readonly otherAttackAdvantage: boolean;
  readonly attackRollMode: AttackRollMode;
  readonly lastResult: LastResult;
};

type BlurAttackRollDefenseRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly attackerId: CombatantId;
  readonly attackDistanceFeet: MovementFeet;
  readonly tablePerceptionSense: "blindsight" | "truesight" | null;
  readonly otherAttackAdvantage: boolean;
  readonly lastResult: LastResult;
};

const BLUR_ATTACKER_ID = combatantId("focused-blur-attacker");

const driverSchema = {
  init: {},
  doCastBlur: {},
  doSetBlindsightBypass: {},
  doSetTruesightBypass: {},
  doClearBypass: {},
  doSetOtherAttackAdvantage: {},
  doClearOtherAttackAdvantage: {},
  doBreakConcentration: {},
  doStutter: {},
  step: {},
} as const;

function createBlurAttackRollDefenseLifecycleDriver() {
  return defineDriver(driverSchema, () => {
    let state: BlurAttackRollDefenseRuntimeState = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doCastBlur: () => {
        state = castBlur(state);
      },
      doSetBlindsightBypass: () => {
        state = {
          ...state,
          attackDistanceFeet: movementFeet(30),
          tablePerceptionSense: null,
          lastResult: "blindsightBypass",
        };
      },
      doSetTruesightBypass: () => {
        state = {
          ...state,
          attackDistanceFeet: movementFeet(35),
          tablePerceptionSense: "truesight",
          lastResult: "truesightBypass",
        };
      },
      doClearBypass: () => {
        state = {
          ...state,
          attackDistanceFeet: movementFeet(35),
          tablePerceptionSense: null,
          lastResult: "noBypass",
        };
      },
      doSetOtherAttackAdvantage: () => {
        state = {
          ...state,
          otherAttackAdvantage: true,
          lastResult: "otherAdvantage",
        };
      },
      doClearOtherAttackAdvantage: () => {
        state = {
          ...state,
          otherAttackAdvantage: false,
          lastResult: "noOtherAdvantage",
        };
      },
      doBreakConcentration: () => {
        state = breakBlurConcentration(state);
      },
      doStutter: () => {},
      step: () => {},
      getState: () => perceptionGatedAttackRollDefenseProjection(state),
    };
  });
}

const perceptionGatedAttackRollDefenseStateCheck = stateCheck(
  normalizeBlurAttackRollDefenseQuintState,
  compareBlurAttackRollDefenseStates,
);

describe("Blur attack-roll defense lifecycle MBT parity", () => {
  it("creates a self Spell Effect with Concentration and Attack Roll Disadvantage", () => {
    const cast = castBlur(initialRuntimeState());
    const caster = requireCombatant(cast.battle.state, spellCasterId);
    const blurredEffect = caster.activeEffects.find(
      (effect) => effect.kind === "perceptionGatedAttackRollDefense",
    );
    expect(blurredEffect).toBeDefined();

    expect(caster).toMatchObject({
      concentration: {
        sourceProcedureRef: blurredEffect?.sourceProcedureRef,
        effectKind: "spellEffect",
      },
      activeEffects: [
        expect.objectContaining({
          kind: "perceptionGatedAttackRollDefense",
          sourceCombatantId: spellCasterId,
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
          },
        }),
      ],
    });
    expect(perceptionGatedAttackRollDefenseProjection(cast)).toMatchObject({
      actionAvailable: false,
      spellAvailable: false,
      spellSlotExpended: 1,
      slotSpellCastThisTurn: true,
      blurredEffectActive: true,
      casterConcentrating: true,
      attackRollMode: "disadvantage",
      lastResult: "blurCast",
    });
  });

  it.each(["blindsight", "truesight"] as const)(
    "bypasses Blur Disadvantage when the table confirms the caster is perceived with %s",
    (sense) => {
      const cast = castBlur(initialRuntimeState());
      const bypassed = {
        ...cast,
        attackDistanceFeet: movementFeet(35),
        tablePerceptionSense: sense,
      };

      expect(
        perceptionGatedAttackRollDefenseProjection(bypassed),
      ).toMatchObject({
        blurredEffectActive: true,
        casterConcentrating: true,
        attackDistanceFeet: 35,
        attackerPerceivesWithTruesight: sense === "truesight",
        attackRollMode: "normal",
      });
    },
  );

  it("restores the observed attack roll on both sides of the Blindsight range", () => {
    const cast = castBlur(initialRuntimeState());
    expect(
      attackerAttackRollMode(
        { ...cast, attackDistanceFeet: movementFeet(30) },
        true,
      ),
    ).toBe("normal");
    expect(
      attackerAttackRollMode(
        { ...cast, attackDistanceFeet: movementFeet(31) },
        true,
      ),
    ).toBe("disadvantage");
  });

  it("cancels Blur Disadvantage with another Attack Roll Advantage source", () => {
    const cast = castBlur(initialRuntimeState());
    const cancellation = { ...cast, otherAttackAdvantage: true };

    expect(
      perceptionGatedAttackRollDefenseProjection(cancellation),
    ).toMatchObject({
      blurredEffectActive: true,
      otherAttackAdvantage: true,
      attackRollMode: "normal",
    });
  });

  it("removes the blurred effect and roll penalty when Concentration is broken", () => {
    const cast = castBlur(initialRuntimeState());
    const concentrationBroken = breakBlurConcentration(cast);

    expect(
      requireCombatant(concentrationBroken.battle.state, spellCasterId)
        .activeEffects,
    ).toEqual(
      expect.not.arrayContaining([
        expect.objectContaining({ kind: "perceptionGatedAttackRollDefense" }),
      ]),
    );
    expect(
      perceptionGatedAttackRollDefenseProjection(concentrationBroken),
    ).toMatchObject({
      blurredEffectActive: false,
      casterConcentrating: false,
      attackRollMode: "normal",
      lastResult: "concentrationBroken",
    });
  });

  it(
    "matches the TS reducer slice against bounded random MBT traces",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-blur-attack-roll-defense-lifecycle.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBlurAttackRollDefenseLifecycleDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(6),
        stateCheck: perceptionGatedAttackRollDefenseStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function initialRuntimeState(): BlurAttackRollDefenseRuntimeState {
  const attacker = statBlockWithCreatureType("humanoid");
  return {
    battle: spellBattle({
      preparedSpells: [spellRecord(blurUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      statBlockTargets: [
        {
          combatantId: BLUR_ATTACKER_ID,
          statBlock: {
            ...attacker,
            statBlock: {
              ...attacker.statBlock,
              senses: [{ kind: "blindsight", rangeFeet: PositiveInteger(30) }],
            },
          },
          initiative: 19,
        },
      ],
    }),
    attackerId: BLUR_ATTACKER_ID,
    attackDistanceFeet: movementFeet(35),
    tablePerceptionSense: null,
    otherAttackAdvantage: false,
    lastResult: "init",
  };
}

function castBlur(
  state: BlurAttackRollDefenseRuntimeState,
): BlurAttackRollDefenseRuntimeState {
  const act = spellAct({
    session: state.battle,
    spellId: blurUnitId,
    slotLevel: 2,
  });
  expect(act.initialHoles).toEqual([]);
  expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
    tag: "spellSlot",
    spellId: blurUnitId,
    slotLevel: 2,
    procedure: "perceptionGatedAttackRollDefense",
  });
  const result = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [],
    }),
    "Expected Blur to resolve.",
  );
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: result.state,
    }),
    lastResult: "blurCast",
  };
}

function breakBlurConcentration(
  state: BlurAttackRollDefenseRuntimeState,
): BlurAttackRollDefenseRuntimeState {
  if (!perceptionGatedAttackRollDefenseProjection(state).casterConcentrating) {
    return state;
  }
  return {
    ...state,
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: breakBattleConcentration(state.battle.state, spellCasterId),
    }),
    lastResult: "concentrationBroken",
  };
}

function perceptionGatedAttackRollDefenseProjection(
  state: BlurAttackRollDefenseRuntimeState,
): BlurAttackRollDefenseProjection {
  const caster = requireCombatant(state.battle.state, spellCasterId);
  const spellSlotExpended = casterSpellSlotExpended(state.battle.state);
  const blurredEffect = caster.activeEffects.find(
    (effect) => effect.kind === "perceptionGatedAttackRollDefense",
  );
  const attackRollMode = attackerAttackRollMode(state);
  return {
    actionAvailable: canSpendAction(
      state.battle.state.currentTurnResources,
      "magic",
    ),
    spellAvailable:
      maybeSpellAct({
        session: state.battle,
        spellId: blurUnitId,
        slotLevel: 2,
      }) !== undefined,
    spellSlotExpended,
    slotSpellCastThisTurn:
      state.battle.state.currentTurnResources.spellSlotUsesThisTurn.some(
        (use) => use.kind === "committed" && use.combatantId === spellCasterId,
      ),
    blurredEffectActive: blurredEffect !== undefined,
    casterConcentrating:
      blurredEffect !== undefined &&
      caster.concentration?.sourceProcedureRef ===
        blurredEffect.sourceProcedureRef,
    attackDistanceFeet: state.attackDistanceFeet,
    attackerPerceivesWithTruesight: state.tablePerceptionSense === "truesight",
    otherAttackAdvantage: state.otherAttackAdvantage,
    attackRollMode,
    lastResult: state.lastResult,
  };
}

function attackerAttackRollMode(
  state: BlurAttackRollDefenseRuntimeState,
  restore = false,
): AttackRollMode {
  const attackerTurn = endTurn({
    state: state.battle.state,
    actorId: spellCasterId,
  });
  expect(attackerTurn).toMatchObject({ tag: "resolved" });
  if (attackerTurn.tag !== "resolved") {
    throw new Error("Expected to advance to Blur attacker turn.");
  }

  const attackerSession = battleRuntimeSessionForTest({
    ...state.battle,
    state: attackerTurn.state,
  });
  const attack = statBlockAttackAct(
    attackerSession,
    state.attackerId,
    "Shortbow",
  );
  const target = requireResultHole(
    resolveBattleSubject({
      state: attackerTurn.state,
      subject: attack.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const result = settleBattleRuntimeTransaction({
    session: attackerSession,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: attack.subject,
      fills: [
        attackTargetFillWithFacts({
          hole: target,
          attackerId: state.attackerId,
          targetId: spellCasterId,
          distanceFeet: state.attackDistanceFeet,
          extraFacts: attackTargetFacts(state),
        }),
      ],
    },
  });
  if (result.tag !== "needsHoles")
    throw new Error("Expected the attack transaction to request a roll.");
  function restoredFrontier() {
    if (result.tag !== "needsHoles")
      throw new Error("Expected a pending attack.");
    const { session, transaction } = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        structuredClone(
          Result.getOrThrow(
            retainBattleRuntimeContinuation(
              result.resolution.session,
              result.transaction,
            ),
          ),
        ),
      ),
    );
    if (transaction === null)
      throw new Error("Expected a restored attack transaction.");
    const saved = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (saved.tag !== "valid")
      throw new Error("Expected an owned restored attack.");
    return saved.envelope.frontier;
  }
  const frontier = restore
    ? restoredFrontier()
    : result.resolution.envelope.frontier;
  const attackRoll =
    frontier.kind === "holes"
      ? frontier.holes.find((hole) => hole.kind === "attackRoll")
      : undefined;
  if (attackRoll?.kind !== "attackRoll")
    throw new Error("Expected attack roll.");
  return attackRoll.rollMode ?? "normal";
}

function attackTargetFacts(
  state: BlurAttackRollDefenseRuntimeState,
): readonly BattleTargetSpatialFact[] {
  const facts: BattleTargetSpatialFact[] = [];
  if (state.tablePerceptionSense !== null) {
    facts.push({
      kind: "attackerPerceivesObscuredTargetWithSense",
      attackerId: state.attackerId,
      targetId: spellCasterId,
      sense: state.tablePerceptionSense,
    });
  }
  if (state.otherAttackAdvantage) {
    facts.push({
      kind: "attackTargetCannotSeeAttacker",
      attackerId: state.attackerId,
      targetId: spellCasterId,
    });
  }
  return facts;
}

function attackTargetFillWithFacts(input: {
  readonly hole: Extract<BattleHole, { readonly kind: "targetChoice" }>;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly extraFacts: readonly BattleTargetSpatialFact[];
  readonly distanceFeet: MovementFeet;
}): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const base = attackTargetFill(input.hole, input.attackerId, input.targetId);
  return {
    ...base,
    spatialFacts: [
      ...(base.spatialFacts ?? []).map((fact) =>
        fact.kind === "attackTargetDistance"
          ? { ...fact, distanceFeet: input.distanceFeet }
          : fact,
      ),
      ...input.extraFacts,
    ],
  };
}

function casterSpellSlotExpended(state: BattleState): number {
  const caster = requireCombatant(state, spellCasterId);
  if (caster.origin.kind !== "character") {
    return 0;
  }
  const blurSlot = caster.origin.spellcasting?.spellSlots.find(
    (slot) => Number(slot.spellLevel) === 2,
  );
  return Number(blurSlot?.expended ?? 0);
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

function normalizeBlurAttackRollDefenseQuintState(
  raw: unknown,
): BlurAttackRollDefenseProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const scenarioResult = lastResult(state["qScenarioOutcome"]);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: perceptionGatedAttackRollDefenseUnexpectedHole,
  });
  if (protocol.holes.length !== 0) {
    throw new Error(
      "Expected Blur attack-roll defense witness holes to be empty.",
    );
  }
  assertWitnessProtocolConsistentWithScenario({
    label: "Blur attack-roll defense",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    actionAvailable: booleanField(state, "qActionAvailable"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    spellSlotExpended: numberFromQuintInt(
      state["qSpellSlotExpended"],
      "qSpellSlotExpended",
    ),
    slotSpellCastThisTurn: booleanField(state, "qSlotSpellCastThisTurn"),
    blurredEffectActive: booleanField(state, "qBlurredEffectActive"),
    casterConcentrating: booleanField(state, "qCasterConcentrating"),
    attackDistanceFeet: numberFromQuintInt(
      state["qAttackDistanceFeet"],
      "qAttackDistanceFeet",
    ),
    attackerPerceivesWithTruesight: booleanField(
      state,
      "qAttackerPerceivesWithTruesight",
    ),
    otherAttackAdvantage: booleanField(state, "qOtherAttackAdvantage"),
    attackRollMode: attackRollMode(state["qAttackRollMode"]),
    lastResult: scenarioResult,
  };
}

function perceptionGatedAttackRollDefenseUnexpectedHole(raw: unknown): never {
  throw new Error(
    `Blur attack-roll defense witness does not expect holes; received ${String(raw)}.`,
  );
}

function compareBlurAttackRollDefenseStates(
  runtime: BlurAttackRollDefenseProjection,
  quint: BlurAttackRollDefenseProjection,
): boolean {
  expect(runtime).toStrictEqual(quint);
  return true;
}

function attackRollMode(raw: unknown): AttackRollMode {
  expect(raw).toBeTypeOf("string");
  if (typeof raw !== "string" || !isAttackRollMode(raw)) {
    throw new Error(`Unexpected Blur Attack Roll mode ${String(raw)}.`);
  }
  return raw;
}

function lastResult(raw: unknown): LastResult {
  const tag = quintVariantTag(raw, "qScenarioOutcome");
  const value = BLUR_ATTACK_ROLL_DEFENSE_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG[tag];
  if (value !== undefined) {
    return value;
  }
  throw new Error(
    `Expected Quint scenario outcome variant qScenarioOutcome, got ${tag}.`,
  );
}

function isAttackRollMode(value: string): value is AttackRollMode {
  return ATTACK_ROLL_MODE_SET.has(value);
}
