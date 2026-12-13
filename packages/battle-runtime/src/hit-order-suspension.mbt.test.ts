// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.REACTION.OFFER_DECLINE_RESUME
import { describe, expect, it } from "vitest";
import { NonNegativeInteger } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  combatantId,
} from "./identity.ts";
import {
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
} from "./battle-runtime.test-support.ts";
import type {
  BattleAttackOutcomePoint,
  BattleHitSpellCastStep,
  BattleHitOrderResumePoint,
  BattleState,
  TriggeredUseFills,
} from "./battle-state-execution.ts";
import {
  NO_REACTION_WINDOWS,
  afterFailedSave,
  offeredTriggeredUse,
  resolveTriggeredUsesAfterAttackDamage,
  resolveTriggeredUsesBeforeAttackDamage,
  resolveTriggeredUsesBeforeAttackDamageAtUse,
  simultaneousEffectOrderHoleId,
  triggeredUseDecisionHoleId,
  triggeredUseEntry,
  triggeredUsesAfterAttackDamageFromOrder,
  type TriggeredUseBodyResult,
  type TriggeredUseReactionStep,
  type TriggeredUseReactionWindow,
  type TriggeredUseResume,
} from "./battle-reducer/triggered-use-stage.ts";
import { needsHolesResult } from "./battle-reducer/needs-holes-result.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  defineDriver,
  mbtSpecPath,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

const labels = ["first", "casting", "last"] as const;
type Label = (typeof labels)[number];
const point = {
  attackRollHoleId: holeId("hit-order-suspension"),
  outcome: "attackHit",
} as const satisfies BattleAttackOutcomePoint;
function ref(label: Label) {
  return battleProcedureExecutionRef(
    battleCharacterExecutionScopeRef(
      battleId("hit-order-suspension"),
      combatantId("actor"),
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(labels.indexOf(label)),
  );
}
const fills: TriggeredUseFills = {
  orders: [
    {
      kind: "simultaneousEffectOrder",
      holeId: simultaneousEffectOrderHoleId(point),
      value: {
        effects: [
          { kind: "triggeredUse", useRef: ref("first") },
          { kind: "triggeredUse", useRef: ref("casting") },
          { kind: "attackDamage" },
          { kind: "triggeredUse", useRef: ref("last") },
        ],
      },
    },
  ],
  decisions: labels.map((label) => ({
    kind: "triggeredUseDecision",
    holeId: triggeredUseDecisionHoleId(point, ref(label)),
    value: "use",
  })),
  followUps: [],
};
const phases = [
  "Fresh",
  "FirstSave",
  "BeforeCast",
  "AfterCast",
  "CastSave",
  "Damage",
  "LastSave",
  "Done",
] as const;
type Phase = (typeof phases)[number];
type Projection = {
  readonly phase: Phase;
  readonly first: number;
  readonly cast: number;
  readonly last: number;
};
type Window = TriggeredUseReactionWindow & {
  readonly suspended: TriggeredUseReactionStep;
};
function done(
  state: BattleState,
): Extract<TriggeredUseBodyResult, { tag: "ok" }> {
  return { tag: "ok", state, shovePushes: [], movedCreatureIds: [] };
}

// This witness owns the production ordered-use interpreter boundary. A typed
// host callback captures its suspension; spell/reaction legality and the host
// transaction are exercised separately by the catalog and transaction tests.
function interpreter(damageFirst: boolean) {
  let executions = { first: 0, cast: 0, last: 0 };
  let phase: Phase = "Fresh";
  let state = fighterVsGoblinBattle();
  let pending: TriggeredUseReactionStep | null = null;
  let castStep: BattleHitSpellCastStep | null = null;

  function casting(at: BattleState): TriggeredUseBodyResult {
    const afterCast = (next: BattleState) =>
      afterFailedSave(done(next), goblinId);
    const cast = (next: BattleState): TriggeredUseBodyResult => {
      executions = { ...executions, cast: executions.cast + 1 };
      return {
        ...done(next),
        tag: "reactionTriggered",
        reactionTrigger: {
          trigger: "spellCastStep",
          windowClosesAt: "cast",
          openWindow: () => null,
          next: afterCast,
        },
      };
    };
    if (castStep === "cast") return afterCast(at);
    if (castStep === "castWindowClosed") return cast(at);
    return {
      ...done(at),
      tag: "reactionTriggered",
      reactionTrigger: {
        trigger: "spellCastStep",
        windowClosesAt: "castWindowClosed",
        openWindow: () => null,
        next: cast,
      },
    };
  }
  function entries() {
    return labels.map((label) =>
      triggeredUseEntry(
        offeredTriggeredUse({
          useRef: ref(label),
          actorId: fighterId,
          actsOn: [goblinId],
          label,
        }),
        () => ({
          followUps: [],
          run: (at) => {
            if (label === "casting") return casting(at);
            executions = { ...executions, [label]: executions[label] + 1 };
            return afterFailedSave(done(at), goblinId);
          },
        }),
      ),
    );
  }
  const orderedFills: TriggeredUseFills = damageFirst
    ? {
        ...fills,
        orders: [
          {
            kind: "simultaneousEffectOrder",
            holeId: simultaneousEffectOrderHoleId(point),
            value: {
              effects: [
                { kind: "triggeredUse", useRef: ref("first") },
                { kind: "attackDamage" },
                { kind: "triggeredUse", useRef: ref("casting") },
                { kind: "triggeredUse", useRef: ref("last") },
              ],
            },
          },
        ],
      }
    : fills;
  function input() {
    return {
      state,
      point,
      entries: entries(),
      damageUses: [],
      fills: orderedFills,
      reactionWindows: suspend,
    };
  }
  function suspend(suspended: TriggeredUseReactionStep): Window {
    // The ordinary hole is a typed stand-in for the host-owned decision: only
    // its state matters at this lower-level interpreter boundary.
    const question = resolveTriggeredUsesBeforeAttackDamage({
      ...input(),
      fills: { orders: [], decisions: [], followUps: [] },
      reactionWindows: NO_REACTION_WINDOWS,
    });
    if (question.tag !== "needsHoles")
      throw new Error("Expected an ordering question.");
    return {
      tag: "reactionWindow",
      suspended,
      result: needsHolesResult(
        suspended.state,
        fighterAttackSubject(suspended.state),
        question.holes,
      ),
    };
  }
  function accept(
    result: ReturnType<typeof resolveTriggeredUsesBeforeAttackDamage<Window>>,
  ) {
    if (result.tag === "reactionWindow") {
      pending = result.suspended;
      state = result.suspended.state;
      const trigger = result.suspended.reactionTrigger;
      phase =
        trigger.trigger === "spellCastStep"
          ? trigger.windowClosesAt === "cast"
            ? "AfterCast"
            : "BeforeCast"
          : result.suspended.useRef === ref("first")
            ? "FirstSave"
            : result.suspended.useRef === ref("last")
              ? "LastSave"
              : "CastSave";
      return;
    }
    if (result.tag !== "ok")
      throw new Error(`Unexpected frontier ${result.tag}`);
    state = result.state;
    pending = null;
    phase = "Damage";
  }
  function resume(resume: TriggeredUseResume) {
    if (pending === null) throw new Error("Expected suspended use.");
    if (damageFirst && resume.useRef === ref("casting")) {
      const afterResume: BattleHitOrderResumePoint =
        resume.kind === "afterUse"
          ? { kind: "triggeredUse", useRef: resume.useRef }
          : {
              kind: "spellCastUse",
              useRef: resume.useRef,
              step: castStep ?? "castWindowClosed",
            };
      const after = triggeredUsesAfterAttackDamageFromOrder(
        input(),
        pending.earlier,
        afterResume,
      );
      if (after.tag !== "ok")
        throw new Error("Expected after-damage cast resume.");
      const result = resolveTriggeredUsesAfterAttackDamage({
        state,
        fills: orderedFills,
        afterDamage: after.afterDamage,
        reactionWindows: suspend,
      });
      if (result.tag !== "reactionWindow")
        throw new Error("Expected next after-damage window.");
      accept(result);
      return;
    }
    accept(
      resolveTriggeredUsesBeforeAttackDamageAtUse(
        input(),
        pending.earlier,
        resume,
      ),
    );
  }
  return {
    init: () => {},
    initDamageFirst: () => {},
    doFirst: () => accept(resolveTriggeredUsesBeforeAttackDamage(input())),
    doResumeFirst: () => resume({ kind: "afterUse", useRef: ref("first") }),
    doResumeCast: () => {
      castStep = "castWindowClosed";
      resume({ kind: "withinUse", useRef: ref("casting") });
    },
    doResumePostCast: () => {
      castStep = "cast";
      resume({ kind: "withinUse", useRef: ref("casting") });
    },
    doResumeSave: () => resume({ kind: "afterUse", useRef: ref("casting") }),
    doDamage: () => {
      const after = triggeredUsesAfterAttackDamageFromOrder(
        input(),
        { relocatedCreatureIds: new Set() },
        { kind: "attackDamage" },
      );
      if (after.tag !== "ok")
        throw new Error("Expected remaining ordered uses.");
      const result = resolveTriggeredUsesAfterAttackDamage({
        state,
        fills: orderedFills,
        afterDamage: after.afterDamage,
        reactionWindows: suspend,
      });
      if (result.tag !== "reactionWindow")
        throw new Error("Expected last use window.");
      accept(result);
    },
    doResumeLast: () => {
      if (pending === null) throw new Error("Expected final suspension.");
      const after = triggeredUsesAfterAttackDamageFromOrder(
        input(),
        pending.earlier,
        { kind: "triggeredUse", useRef: ref("last") },
      );
      if (after.tag !== "ok") throw new Error("Expected final resume.");
      const result = resolveTriggeredUsesAfterAttackDamage({
        state,
        fills: orderedFills,
        afterDamage: after.afterDamage,
        reactionWindows: suspend,
      });
      if (result.tag !== "ok") throw new Error("Expected completed order.");
      state = result.state;
      phase = "Done";
      pending = null;
    },
    step: () => {},
    getState: (): Projection => ({ phase, ...executions }),
  };
}
function normalize(raw: unknown): Projection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const executions = quintRecordField(state, "executions");
  const tag = quintVariantTag(quintField(state, "phase"));
  const phase = phases.find((candidate) => candidate === tag);
  if (phase === undefined) throw new Error(`Unknown hit order phase ${tag}`);
  return {
    phase,
    first: numberFromQuintInt(quintField(executions, "first"), "first"),
    cast: numberFromQuintInt(quintField(executions, "cast"), "cast"),
    last: numberFromQuintInt(quintField(executions, "last"), "last"),
  };
}
describe("hit order suspension production-interpreter parity", () => {
  it.each([false, true])(
    "resumes each use once with casting after damage: %s",
    async (damageFirst) => {
      const visited = new Set<Phase>();
      const driver = defineDriver(
        {
          init: {},
          initDamageFirst: {},
          doFirst: {},
          doResumeFirst: {},
          doResumeCast: {},
          doResumePostCast: {},
          doResumeSave: {},
          doDamage: {},
          doResumeLast: {},
          step: {},
        } as const,
        () => interpreter(damageFirst),
      );
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-hit-order-suspension.mbt.qnt",
        ),
        init: damageFirst ? "initDamageFirst" : "init",
        step: "step",
        driver,
        backend: "typescript",
        seed: process.env["QUINT_SEED"] ?? "1",
        nTraces: 1,
        maxSteps: 8,
        stateCheck: stateCheck(
          normalize,
          (spec: Projection, impl: Projection) => {
            expect(impl).toEqual(spec);
            visited.add(spec.phase);
            return true;
          },
        ),
      });
      expect([...visited].sort()).toEqual(
        [
          "Fresh",
          "FirstSave",
          "BeforeCast",
          "AfterCast",
          "CastSave",
          "Damage",
          "LastSave",
          "Done",
        ].sort(),
      );
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
