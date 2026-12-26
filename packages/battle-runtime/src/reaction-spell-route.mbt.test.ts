import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  interruptDecisionFill,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import { expect, it } from "vitest";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import {
  battleReducerStartRouteEvent,
  resolveBattleInterrupt,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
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
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  reactionSpellBattle,
  srdSpellRecord,
  resolveAttackRollOnly,
  resolveShieldReactionChoice,
  hellishRebukeUnitId,
  requireHellishRebukeChoice,
  requireHole,
  reactorId,
  triggerCreatureId,
  counterspellBattle,
  startMagicMissileWithCounterspell,
  requireCounterspellChoice,
} from "./reaction-spell-battle.test-support.ts";

const higherLevelMagicMissileSlotLevel = 4;

const higherLevelMagicMissileDartCount = 6;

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

function resolveHellishRebukeFailedSavingThrowRoute(): readonly BattleReducerRouteEvent[] {
  const session = reactionSpellBattle(srdSpellRecord(hellishRebukeUnitId));
  const awaitingReaction = resolveAttackRollOnly({
    session,
    attackRollTotal: 15,
    includeHellishRebukeTriggerFact: true,
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
  }
  const choice = requireHellishRebukeChoice(session, awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const damage = requireHole(choice.initialHoles, "rolledDice");
  const resolved = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      {
        kind: "resolve",
        responderId: reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [
            savingThrowOutcomeFill(save, [
              {
                targetId: triggerCreatureId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ]),
            damageRollFillWithGroups(damage, [[1, 1, 1]]),
          ],
        },
      },
    ),
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Hellish Rebuke Reaction spell to resolve.");
  }
  return routeFromPublicReducerResults(
    "Hellish Rebuke Reaction spell",
    awaitingReaction,
    resolved,
  );
}

function resolveCounterspellHigherLevelMagicMissileEndedRoute(): readonly ReducerRouteEvent[] {
  const session = counterspellBattle({
    magicMissileSlotLevel: higherLevelMagicMissileSlotLevel,
  });
  const awaitingReaction = startMagicMissileWithCounterspell({
    session,
    slotLevel: higherLevelMagicMissileSlotLevel,
    dartCount: higherLevelMagicMissileDartCount,
  });
  const choice = requireCounterspellChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const resolved = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      {
        kind: "resolve",
        responderId: reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [
            savingThrowOutcomeFill(save, [
              {
                targetId: triggerCreatureId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ]),
          ],
        },
      },
    ),
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Counterspell failed save to end the spell cast.");
  }
  return routeFromPublicReducerResults(
    "Counterspell ended spell",
    awaitingReaction,
    resolved,
  );
}

function resolveCounterspellHigherLevelMagicMissileResumedRoute(): readonly ReducerRouteEvent[] {
  const session = counterspellBattle({
    magicMissileSlotLevel: higherLevelMagicMissileSlotLevel,
  });
  const awaitingReaction = startMagicMissileWithCounterspell({
    session,
    slotLevel: higherLevelMagicMissileSlotLevel,
    dartCount: higherLevelMagicMissileDartCount,
  });
  const choice = requireCounterspellChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const resumed = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      {
        kind: "resolve",
        responderId: reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [
            savingThrowOutcomeFill(save, [
              {
                targetId: triggerCreatureId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ]),
          ],
        },
      },
    ),
  });
  if (resumed.tag !== "needsHoles") {
    throw new Error("Expected Counterspell save success to resume spell cast.");
  }
  if (resumed.frontier.kind !== "holes") {
    throw new Error("Expected resumed spell cast to expose a replay subject.");
  }
  const damage = requireHole(
    battleResolutionHolesForTest(resumed),
    "rolledDice",
  );
  const resolved = finishMagicMissile({
    state: resumed.state,
    subject: resumed.frontier.replaySubject,
    targetAllocationFill: awaitingReaction.targetAllocationFill,
    damage,
    dartCount: higherLevelMagicMissileDartCount,
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected resumed Magic Missile to resolve.");
  }
  return routeFromPublicReducerResults(
    "Counterspell resumed spell",
    awaitingReaction,
    resumed,
    resolved,
  );
}

function routeFromPublicReducerResults(
  label: string,
  ...results: readonly BattleResolutionResult[]
): readonly BattleReducerRouteEvent[] {
  return [
    battleReducerStartRouteEvent(),
    ...results.flatMap((result) => requireRouteEvents(result, label)),
  ];
}

function requireRouteEvents(
  result: BattleResolutionResult,
  label: string,
): readonly BattleReducerRouteEvent[] {
  if (result.routeEvents === undefined || result.routeEvents.length === 0) {
    throw new Error(`Expected public route events for ${label}.`);
  }
  return result.routeEvents;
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

function finishMagicMissile(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly targetAllocationFill: Extract<
    BattleFill,
    { readonly kind: "spellTargetAllocation" }
  >;
  readonly damage: Extract<BattleHole, { readonly kind: "rolledDice" }>;
  readonly dartCount: number;
}): ReturnType<typeof resolveBattleSubject> {
  return resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: [
      input.targetAllocationFill,
      damageRollFillWithGroups(input.damage, [
        Array.from({ length: input.dartCount }, () => 1),
      ]),
    ],
  });
}
