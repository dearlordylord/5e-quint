import {} from "./battle-runtime.test-support.ts";
import { expect, it } from "vitest";
import { type BattleReducerRouteEvent } from "./index.ts";
import {
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  quintField,
  quintStateRecord,
  quintVariantMappedValue,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  reactionSpellBattle,
  srdSpellRecord,
  resolveAttackRollOnly,
  resolveShieldReactionChoice,
} from "./reaction-spell-battle.test-support.ts";
import {
  routeFromPublicReducerResults,
  resolveHellishRebukeFailedSavingThrowRoute,
  resolveCounterspellHigherLevelMagicMissileEndedRoute,
  resolveCounterspellHigherLevelMagicMissileResumedRoute,
} from "./reaction-spell-battle.test-support.ts";

const reactionPayloadRouteReplayDriverSchema = {
  init: {},
  doRouteReactionArmorClassEffect: {},
  doRouteAfterDamageSaveDamage: {},
  doRouteSpellInterruptionEnded: {},
  doRouteSpellInterruptionResumed: {},
  step: {},
} as const;

type ReactionInterruptPayloadRouteSurface =
  | "fresh"
  | "reactionArmorClassEffect"
  | "afterDamageSaveDamage"
  | "spellInterruptionEnded"
  | "spellInterruptionResumed";

type ReplayableReactionInterruptPayloadRouteSurface = Exclude<
  ReactionInterruptPayloadRouteSurface,
  "fresh"
>;

type ReactionPayloadRouteProjection = {
  readonly surface: ReactionInterruptPayloadRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

const reactionPayloadRouteSurfaceByQuintTag = {
  FreshRouteSurface: "fresh",
  ReactionArmorClassEffectRouteSurface: "reactionArmorClassEffect",
  AfterDamageSaveDamageRouteSurface: "afterDamageSaveDamage",
  SpellInterruptionEndedRouteSurface: "spellInterruptionEnded",
  SpellInterruptionResumedRouteSurface: "spellInterruptionResumed",
} as const satisfies Readonly<
  Record<string, ReactionInterruptPayloadRouteSurface>
>;

it(
  "compares reaction payload public reducer routes to copied qRoute",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-reaction-interrupt-payload-taxonomy.route.mbt.qnt",
      ),
      init: "init",
      step: "doRouteReactionArmorClassEffect",
      driver: createReactionPayloadRouteReplayDriver(
        "reactionArmorClassEffect",
      ),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reactionPayloadRouteStateCheck,
    });
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-reaction-interrupt-payload-taxonomy.route.mbt.qnt",
      ),
      init: "init",
      step: "doRouteAfterDamageSaveDamage",
      driver: createReactionPayloadRouteReplayDriver("afterDamageSaveDamage"),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reactionPayloadRouteStateCheck,
    });
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-reaction-interrupt-payload-taxonomy.route.mbt.qnt",
      ),
      init: "init",
      step: "doRouteSpellInterruptionEnded",
      driver: createReactionPayloadRouteReplayDriver("spellInterruptionEnded"),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reactionPayloadRouteStateCheck,
    });
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-reaction-interrupt-payload-taxonomy.route.mbt.qnt",
      ),
      init: "init",
      step: "doRouteSpellInterruptionResumed",
      driver: createReactionPayloadRouteReplayDriver(
        "spellInterruptionResumed",
      ),
      backend: "typescript",
      nTraces: 1,
      maxSteps: focusedMbtMaxSteps(1),
      stateCheck: reactionPayloadRouteStateCheck,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

function resolveShieldReactionSpellHitRoute(): readonly BattleReducerRouteEvent[] {
  const session = reactionSpellBattle(srdSpellRecord("shield"));
  const awaitingReaction = resolveAttackRollOnly({
    session,
    attackRollTotal: 14,
    includeHellishRebukeTriggerFact: false,
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Shield attack hit Reaction window.");
  }
  const resolved = resolveShieldReactionChoice(awaitingReaction);
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Shield Reaction spell to resolve.");
  }
  return routeFromPublicReducerResults(
    "Shield Reaction spell",
    awaitingReaction,
    resolved,
  );
}

const reactionPayloadRouteBySurface = {
  reactionArmorClassEffect: resolveShieldReactionSpellHitRoute,
  afterDamageSaveDamage: resolveHellishRebukeFailedSavingThrowRoute,
  spellInterruptionEnded: resolveCounterspellHigherLevelMagicMissileEndedRoute,
  spellInterruptionResumed:
    resolveCounterspellHigherLevelMagicMissileResumedRoute,
} as const satisfies Record<
  ReplayableReactionInterruptPayloadRouteSurface,
  () => readonly ReducerRouteEvent[]
>;

function createReactionPayloadRouteReplayDriver(
  surface: ReplayableReactionInterruptPayloadRouteSurface,
) {
  return defineDriver<
    typeof reactionPayloadRouteReplayDriverSchema,
    ReactionPayloadRouteProjection
  >(reactionPayloadRouteReplayDriverSchema, () => {
    const routeProjection = (
      nextSurface: ReplayableReactionInterruptPayloadRouteSurface,
    ): ReactionPayloadRouteProjection => ({
      surface: nextSurface,
      route: reactionPayloadRouteBySurface[nextSurface](),
    });
    const recordSurface =
      (
        nextSurface: ReplayableReactionInterruptPayloadRouteSurface,
      ): (() => void) =>
      (): void => {
        projection = routeProjection(nextSurface);
      };
    const selectedProjection = (): ReactionPayloadRouteProjection =>
      routeProjection(surface);
    let projection: ReactionPayloadRouteProjection = selectedProjection();

    const reset = (): void => {
      projection = selectedProjection();
    };

    return {
      init: reset,
      doRouteReactionArmorClassEffect: recordSurface(
        "reactionArmorClassEffect",
      ),
      doRouteAfterDamageSaveDamage: recordSurface("afterDamageSaveDamage"),
      doRouteSpellInterruptionEnded: recordSurface("spellInterruptionEnded"),
      doRouteSpellInterruptionResumed: recordSurface(
        "spellInterruptionResumed",
      ),
      step: recordSurface(surface),
      getState: () => projection,
    };
  });
}

const reactionPayloadRouteStateCheck = stateCheck(
  normalizeReactionPayloadRouteQuintState,
  (
    spec: ReactionPayloadRouteProjection,
    impl: ReactionPayloadRouteProjection,
  ): boolean => {
    if (spec.surface === "fresh") {
      return true;
    }
    expect(impl).toEqual(spec);
    return true;
  },
);

function normalizeReactionPayloadRouteQuintState(
  raw: unknown,
): ReactionPayloadRouteProjection {
  const state = quintStateRecord(raw);
  return {
    surface: quintVariantMappedValue(
      quintField(state, "qSurface"),
      "qSurface",
      reactionPayloadRouteSurfaceByQuintTag,
      "reaction payload route surface",
    ),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}
