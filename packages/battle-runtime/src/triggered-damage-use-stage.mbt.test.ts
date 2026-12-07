// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { describe, expect, it } from "vitest";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { NonNegativeInteger } from "@dnd/shared/types";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  combatantId,
  type BattleProcedureExecutionRef,
} from "./identity.ts";
import {
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
} from "./battle-runtime.test-support.ts";
import type {
  BattleAttackOutcomePoint,
  BattleTriggeredUseDecisionFill,
  TriggeredUseFills,
} from "./battle-state-execution.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseDecisionHoleId,
  simultaneousEffectOrderHoleId,
  resolveTriggeredUsesBeforeAttackDamage,
  resolveTriggeredUsesAtPointWithDamageUses,
  resolveTriggeredUsesAfterAttackDamage,
  NO_REACTION_WINDOWS,
} from "./battle-reducer/triggered-use-stage.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  defineDriver,
  run,
  stateCheck,
  mbtSpecPath,
  booleanField,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

const point = {
  attackRollHoleId: holeId("attack"),
  outcome: "attackHit",
} as const satisfies BattleAttackOutcomePoint;
const labels = ["body", "rider", "second"] as const;
type Label = (typeof labels)[number];
function ref(label: Label): BattleProcedureExecutionRef {
  return battleProcedureExecutionRef(
    battleCharacterExecutionScopeRef(
      battleId("damage-stage-parity"),
      combatantId("actor"),
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(labels.indexOf(label)),
  );
}
function offered(label: Label) {
  return offeredTriggeredUse({
    useRef: ref(label),
    actorId: fighterId,
    actsOn: [goblinId],
    label,
  });
}
function decision(
  label: Label,
  value: "use" | "decline",
): BattleTriggeredUseDecisionFill {
  return {
    kind: "triggeredUseDecision",
    holeId: triggeredUseDecisionHoleId(point, ref(label)),
    value,
  };
}
function fillsFor(s: number): TriggeredUseFills {
  const body = { kind: "triggeredUse", useRef: ref("body") } as const;
  const damage = { kind: "attackDamage" } as const;
  const orders: TriggeredUseFills["orders"] =
    s >= 3 && s <= 8
      ? [
          {
            kind: "simultaneousEffectOrder",
            holeId: simultaneousEffectOrderHoleId(point),
            value: { effects: s <= 5 ? [body, damage] : [damage, body] },
          },
        ]
      : [];
  const decisions =
    s === 4 || s === 10
      ? [decision("body", "use")]
      : s === 5
        ? [decision("body", "decline")]
        : s === 7
          ? [decision("rider", "decline")]
          : s === 8 || s === 13
            ? [decision("rider", "use")]
            : [];
  return { orders, decisions, followUps: [] };
}
type Projection = {
  readonly scenario: number;
  readonly order: boolean;
  readonly awaited: readonly string[];
};
function attackDamageFrontier(
  input: Parameters<typeof resolveTriggeredUsesBeforeAttackDamage>[0],
  damageDealt: boolean,
) {
  const before = resolveTriggeredUsesBeforeAttackDamage(input);
  return damageDealt && before.tag === "ok"
    ? resolveTriggeredUsesAfterAttackDamage({
        state: before.state,
        fills: input.fills,
        afterDamage: before.afterDamage,
        reactionWindows: NO_REACTION_WINDOWS,
      })
    : before;
}
function projectRuntime(scenario: number): Projection {
  const state = fighterVsGoblinBattle();
  const entries =
    scenario >= 2 && scenario <= 12
      ? [
          triggeredUseEntry(offered("body"), () => ({
            followUps: [],
            run: (state) => ({
              tag: "ok",
              state,
              shovePushes: [],
              movedCreatureIds: [],
            }),
          })),
        ]
      : [];
  const damageUses =
    scenario <= 10 || scenario === 13
      ? [
          offered("rider"),
          ...(scenario === 1 || scenario === 13 ? [offered("second")] : []),
        ]
      : [];
  const input = {
    state,
    fills: fillsFor(scenario),
    point,
    entries,
    damageUses,
    reactionWindows: NO_REACTION_WINDOWS,
  };
  const result =
    scenario === 9 || scenario === 10 || scenario === 12
      ? resolveTriggeredUsesAtPointWithDamageUses(input)
      : attackDamageFrontier(input, scenario === 8);
  expect(result.tag).not.toBe("invalid");
  const holes = result.tag === "needsHoles" ? result.holes : [];
  return {
    scenario,
    order: holes.some((h) => h.kind === "simultaneousEffectOrder"),
    awaited: holes
      .flatMap((h) =>
        h.kind === "triggeredUseDecision"
          ? labels.filter((label) => ref(label) === h.useRef)
          : [],
      )
      .sort(),
  };
}
function normalize(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  return {
    scenario: numberFromQuintInt(quintField(state, "qCase"), "qCase"),
    order: booleanField(state, "qOrder"),
    awaited: quintSet(quintField(state, "qAwaited"), "qAwaited")
      .map((value) => {
        if (typeof value !== "string")
          throw new Error("Expected a use reference string");
        return value;
      })
      .sort(),
  };
}
describe("Triggered damage use stage canonical-core parity", () => {
  it(
    "compares actual order and decision frontiers for every bounded scenario",
    async () => {
      const visited = new Set<number>();
      const driver = defineDriver(
        { init: {}, doNext: {}, step: {} } as const,
        () => {
          let scenario = 0;
          return {
            init: () => {
              scenario = 0;
            },
            doNext: () => {
              scenario += 1;
            },
            step: () => {},
            getState: () => projectRuntime(scenario),
          };
        },
      );
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-triggered-damage-use-stage.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver,
        backend: "typescript",
        seed: process.env["QUINT_SEED"] ?? "1",
        nTraces: 1,
        maxSteps: 14,
        stateCheck: stateCheck(
          normalize,
          (spec: Projection, impl: Projection) => {
            expect(impl).toEqual(spec);
            visited.add(spec.scenario);
            return true;
          },
        ),
      });
      expect([...visited].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 14 }, (_, scenario) => scenario),
      );
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
