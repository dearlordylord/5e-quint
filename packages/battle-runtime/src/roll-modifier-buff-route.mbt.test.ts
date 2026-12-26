import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import {
  battleReducerStartRouteEvent,
  endTurn,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleState,
} from "./index.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  damageTypeChoiceFill,
  requireSpellDamageReductionHole,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  rollModifierBuffBattle,
  spellRecord,
  actionSpellAct,
  requireHoleFromList,
  casterId,
  requireResolved,
  unarmedStrikeSubject,
  primaryTargetId,
  requireResultHole,
  needsReductionHoles,
} from "./roll-modifier-buff.test-support.ts";

type SpellDamageReductionRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
};

type SpellDamageReductionRouteRuntimeState = {
  readonly battle: BattleState;
  readonly holes: readonly BattleHole[];
  readonly route: readonly ReducerRouteEvent[];
};

const spellDamageReductionRouteDriverSchema = {
  init: {},
  doDiscoverResistanceTargetChoice: {},
  doFillResistanceTarget: {},
  doChooseResistanceDamageType: {},
  doApplyResistanceReductionRoll: {},
  step: {},
} as const;

describe("Spell damage-reduction route MBT", () => {
  it(
    "routes Resistance through target, damage-type, active-effect, and reduction-roll owners",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spell-damage-reduction.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSpellDamageReductionRouteDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(4),
        stateCheck: spellDamageReductionRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createSpellDamageReductionRouteDriver() {
  return defineDriver<
    typeof spellDamageReductionRouteDriverSchema,
    SpellDamageReductionRouteProjection
  >(spellDamageReductionRouteDriverSchema, () => {
    let state = initialSpellDamageReductionRouteState();

    function reset(): void {
      state = initialSpellDamageReductionRouteState();
    }

    reset();

    return {
      init: reset,
      doDiscoverResistanceTargetChoice: () => {
        state = discoverResistanceTargetChoiceRoute(state);
      },
      doFillResistanceTarget: () => {
        state = fillResistanceTargetRoute(state);
      },
      doChooseResistanceDamageType: () => {
        state = chooseResistanceDamageTypeRoute(state);
      },
      doApplyResistanceReductionRoll: () => {
        state = applyResistanceReductionRollRoute(state);
      },
      step: () => {},
      getState: () => ({ route: state.route }),
    };
  });
}

function initialSpellDamageReductionRouteState(): SpellDamageReductionRouteRuntimeState {
  return {
    battle: rollModifierBuffBattle({
      cantrips: [spellRecord("resistance")],
      spellSlots: [],
    }),
    holes: [],
    route: [battleReducerStartRouteEvent()],
  };
}

function discoverResistanceTargetChoiceRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  return spellDamageReductionRouteState({
    state,
    holes: [requireHoleFromList(act.initialHoles, "targetChoice")],
    routeEvents: requirePublicRouteEvents(
      act.routeEvents,
      "Expected Resistance discovery route events.",
    ),
  });
}

function fillResistanceTargetRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const result = resolveBattleSubject({
    state: state.battle,
    subject: act.subject,
    fills: [spellTargetFill(target, "resistance", casterId, casterId)],
  });
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected Resistance damage-type frontier, got ${result.tag}.`,
    );
  }
  // The cast is still open, so the battle stays where it was.
  return spellDamageReductionRouteState({
    state,
    holes: battleResolutionHolesForTest(result),
    routeEvents: requirePublicRouteEvents(
      result.routeEvents,
      "Expected Resistance target-choice route events.",
    ),
  });
}

function chooseResistanceDamageTypeRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const act = actionSpellAct(state.battle, "resistance");
  const target = requireHoleFromList(act.initialHoles, "targetChoice");
  const damageType = requireHoleFromList(state.holes, "damageTypeChoice");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle,
      subject: act.subject,
      fills: [
        spellTargetFill(target, "resistance", casterId, casterId),
        damageTypeChoiceFill(damageType, "bludgeoning"),
      ],
    }),
  );
  return spellDamageReductionRouteState({
    state,
    battle: resolved.state,
    holes: [],
    routeEvents: requirePublicRouteEvents(
      resolved.routeEvents,
      "Expected Resistance damage-type route events.",
    ),
  });
}

function applyResistanceReductionRollRoute(
  state: SpellDamageReductionRouteRuntimeState,
): SpellDamageReductionRouteRuntimeState {
  const nextTurn = requireResolved(
    endTurn({ state: state.battle, actorId: casterId }),
  );
  const postTurnState = nextTurn.state;
  const subject = unarmedStrikeSubject(postTurnState, primaryTargetId);
  const attackTarget = requireResultHole(
    resolveBattleSubject({ state: postTurnState, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(attackTarget, primaryTargetId, casterId);
  const attack = requireResultHole(
    resolveBattleSubject({
      state: postTurnState,
      subject,
      fills: [targetFill],
    }),
    "attackRoll",
  );
  const attackFill = attackRollFill(attack, {
    total: 18,
    naturalD20: 12,
  });
  const needsReduction = resolveBattleSubject({
    state: postTurnState,
    subject,
    fills: [targetFill, attackFill],
  });
  const reduction = requireSpellDamageReductionHole(
    needsReductionHoles(needsReduction),
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: postTurnState,
      subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(reduction, [[1]]),
      ],
    }),
  );
  return spellDamageReductionRouteState({
    state,
    battle: resolved.state,
    holes: [],
    routeEvents: [
      ...requirePublicRouteEvents(
        needsReduction.routeEvents,
        "Expected Resistance reduction-roll discovery route events.",
      ),
      ...requirePublicRouteEvents(
        resolved.routeEvents,
        "Expected Resistance reduction-roll resolution route events.",
      ),
    ],
  });
}

function spellDamageReductionRouteState(input: {
  readonly state: SpellDamageReductionRouteRuntimeState;
  readonly battle?: BattleState;
  readonly holes: readonly BattleHole[];
  readonly routeEvents: readonly BattleReducerRouteEvent[];
}): SpellDamageReductionRouteRuntimeState {
  return {
    battle: input.battle ?? input.state.battle,
    holes: input.holes,
    route: [...input.state.route, ...input.routeEvents],
  };
}

function requirePublicRouteEvents(
  routeEvents: readonly BattleReducerRouteEvent[] | undefined,
  message: string,
): readonly BattleReducerRouteEvent[] {
  if (routeEvents !== undefined && routeEvents.length > 0) {
    return routeEvents;
  }
  throw new Error(message);
}

const spellDamageReductionRouteStateCheck = stateCheck(
  normalizeSpellDamageReductionRouteQuintState,
  compareSpellDamageReductionRouteStates,
);

function normalizeSpellDamageReductionRouteQuintState(
  raw: unknown,
): SpellDamageReductionRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareSpellDamageReductionRouteStates(
  spec: SpellDamageReductionRouteProjection,
  impl: SpellDamageReductionRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}
