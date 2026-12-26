import { it } from "vitest";
import {
  defineDriver,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  reducerRoutedMetamagicStateCheck,
  run,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { damageRollFillWithGroups } from "./battle-runtime.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
} from "./index.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import {
  subtleFalseLifeBattle,
  subtleFalseLifeAct,
} from "./sorcerer-metamagic-subtle.test-support.ts";

const subtleMetamagicRouteReplayDriverSchema = {
  init: {},
  doRouteSpellComponentProjection: {},
  stepRouteSpellComponentProjection: {},
} as const;

type SubtleMetamagicRouteReplayProjection = {
  readonly route: readonly BattleReducerRouteEvent[];
};

it(
  "compares Subtle Spell component-projection public reducer route to copied qRoute",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-sorcerer-metamagic.route.mbt.qnt",
      ),
      init: "init",
      step: "stepRouteSpellComponentProjection",
      driver: createSubtleMetamagicRouteReplayDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reducerRoutedMetamagicStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function createSubtleMetamagicRouteReplayDriver() {
  return defineDriver(subtleMetamagicRouteReplayDriverSchema, () => {
    let route: readonly BattleReducerRouteEvent[] =
      observeSubtleFalseLifeInitialRoute();

    function reset(): void {
      route = observeSubtleFalseLifeInitialRoute();
    }

    function recordResolvedRoute(): void {
      route = observeSubtleFalseLifeRoute();
    }

    reset();

    return {
      init: reset,
      doRouteSpellComponentProjection: recordResolvedRoute,
      stepRouteSpellComponentProjection: recordResolvedRoute,
      getState: (): SubtleMetamagicRouteReplayProjection => ({ route }),
    };
  });
}

function observeSubtleFalseLifeInitialRoute() {
  return [battleReducerStartRouteEvent()] as const;
}

function observeSubtleFalseLifeRoute() {
  const state = subtleFalseLifeBattle({ sorceryPoints: 2 });
  const act = subtleFalseLifeAct(state);
  const rollHole = requireHole(act.initialHoles, "rolledDice");
  const resolved = resolveBattleSubject({
    state: state.state,
    subject: act.subject,
    fills: [damageRollFillWithGroups(rollHole, [[4, 3]])],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Subtle False Life route replay to resolve, got ${resolved.tag}.`,
    );
  }
  return [
    battleReducerStartRouteEvent(),
    ...(act.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}
