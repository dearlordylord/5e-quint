import {
  battleResolutionHolesForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";
import {
  battleReducerStartRouteEvent,
  type AvailableBattleAct,
  type BattleReducerRouteEvent,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleSessionWithSanctuary,
  requireResolved,
  requireHole,
  casterId,
  sanctuaryUnitId,
  wardedId,
  advanceToAttacker,
  castSanctuary,
  battleWithSanctuary,
  attackAct,
  attackerId,
  requireNeedsHoles,
  sanctuaryOutcomeFill,
  sanctuaryInterdictionHole,
  actionSpellAct,
  fireBoltUnitId,
  replacementId,
  advanceRoundToCaster,
  burningHandsUnitId,
  savingThrowOutcomeFill,
  progressedState,
  longstriderUnitId,
  resolveWardedFlamingSphereRamDamage,
  wardedFlamingSphereRamState,
  sanctuaryWard,
} from "./sanctuary-ward.test-support.ts";

const sanctuaryRouteSurfaceByTag = {
  FreshRouteSurface: "fresh",
  WardCreationRouteSurface: "wardCreation",
  DirectAttackFailedSaveLossRouteSurface: "directAttackFailedSaveLoss",
  DirectSpellSuccessfulSavePassThroughRouteSurface:
    "directSpellSuccessfulSavePassThrough",
  LegalReplacementTargetRouteSurface: "legalReplacementTarget",
  IllegalReplacementTargetRouteSurface: "illegalReplacementTarget",
  AreaEffectExcludedRouteSurface: "areaEffectExcluded",
  WardedAttackRollEarlyEndRouteSurface: "wardedAttackRollEarlyEnd",
  WardedSpellCastEarlyEndRouteSurface: "wardedSpellCastEarlyEnd",
  WardedDamageEarlyEndRouteSurface: "wardedDamageEarlyEnd",
} as const satisfies Readonly<Record<string, string>>;

type SanctuaryRouteSurface =
  (typeof sanctuaryRouteSurfaceByTag)[keyof typeof sanctuaryRouteSurfaceByTag];

type SanctuaryRouteProjection = {
  readonly surface: SanctuaryRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

type PresentedBonusActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

const sanctuaryRouteDriverSchema = {
  init: {},
  doCastSanctuaryWardCreation: {},
  doInterdictDirectAttackFailedSaveLoss: {},
  doInterdictDirectSpellSuccessfulSavePassThrough: {},
  doRetargetDirectAttackToLegalReplacement: {},
  doRejectIllegalReplacementTarget: {},
  doExcludeAreaEffectFromInterdiction: {},
  doEndWardOnWardedAttackRoll: {},
  doEndWardOnWardedSpellCast: {},
  doEndWardOnWardedDamageDealt: {},
  step: {},
} as const;

const sanctuaryRouteStateCheck = stateCheck(
  normalizeSanctuaryRouteQuintState,
  (spec: SanctuaryRouteProjection, impl: SanctuaryRouteProjection) => {
    expect(withSortedHoles(impl)).toEqual(withSortedHoles(spec));
    return true;
  },
);

describe("Sanctuary selected identity public reducer route replay", () => {
  it(
    "observes copied warded-target interdiction qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-sanctuary-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSanctuaryRouteReplayDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(1),
        stateCheck: sanctuaryRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createSanctuaryRouteReplayDriver() {
  return defineDriver(sanctuaryRouteDriverSchema, () => {
    let projection = initialSanctuaryRouteProjection();
    return {
      init: () => {
        projection = initialSanctuaryRouteProjection();
      },
      doCastSanctuaryWardCreation: () => {
        projection = observeWardCreationRoute();
      },
      doInterdictDirectAttackFailedSaveLoss: () => {
        projection = observeDirectAttackLostRoute();
      },
      doInterdictDirectSpellSuccessfulSavePassThrough: () => {
        projection = observeDirectSpellSuccessfulSaveRoute();
      },
      doRetargetDirectAttackToLegalReplacement: () => {
        projection = observeLegalReplacementTargetRoute();
      },
      doRejectIllegalReplacementTarget: () => {
        projection = observeIllegalReplacementTargetRoute();
      },
      doExcludeAreaEffectFromInterdiction: () => {
        projection = observeAreaEffectExclusionRoute();
      },
      doEndWardOnWardedAttackRoll: () => {
        projection = observeAttackRollEarlyEndRoute();
      },
      doEndWardOnWardedSpellCast: () => {
        projection = observeSpellCastEarlyEndRoute();
      },
      doEndWardOnWardedDamageDealt: () => {
        projection = observeDamageEarlyEndRoute();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

// Quint keeps the holes of a route event in a set, which has no order.
function withSortedHoles(
  projection: SanctuaryRouteProjection,
): SanctuaryRouteProjection {
  return {
    ...projection,
    route: projection.route.map((event) =>
      "holes" in event ? { ...event, holes: [...event.holes].sort() } : event,
    ),
  };
}

function initialSanctuaryRouteProjection(): SanctuaryRouteProjection {
  return {
    surface: "fresh",
    route: [battleReducerStartRouteEvent()],
  };
}

function observeWardCreationRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const act = presentedBonusActionSanctuaryAct(battle);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          casterId,
          sanctuaryUnitId,
          [wardedId],
        ),
      ],
    }),
  );
  return routeProjection("wardCreation", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(act.routeEvents, "Sanctuary discovery"),
    ...requirePublicRouteEvents(resolved.routeEvents, "Sanctuary resolution"),
  ]);
}

function observeDirectAttackLostRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected direct attack to request Sanctuary outcome.",
  );
  const lost = requireResolved(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: { kind: "loseAttackOrSpell" },
        }),
      ],
    }),
  );
  return routeProjection("directAttackFailedSaveLoss", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(lost.routeEvents, "Sanctuary attack loss"),
  ]);
}

function observeDirectSpellSuccessfulSaveRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const warded = castSanctuary(battle.state, wardedId);
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    fireBoltUnitId,
  );
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    fireBoltUnitId,
    casterId,
    wardedId,
  );
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [targetFill],
    }),
    "Expected direct spell to request Sanctuary outcome.",
  );
  const afterSave = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: true,
          withoutRoll: true,
        }),
      ],
    }),
    "Expected successful Sanctuary save to continue to the spell attack roll.",
  );
  return routeProjection("directSpellSuccessfulSavePassThrough", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(afterSave.routeEvents, "Sanctuary spell save"),
  ]);
}

function observeLegalReplacementTargetRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const retargeted = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: {
            kind: "newTarget",
            targetId: replacementId,
            spatialFacts:
              attackTargetFill(targetHole, attackerId, replacementId)
                .spatialFacts ?? [],
            replacementTargetKind: "attackRoll",
          },
        }),
      ],
    }),
    "Expected legal Sanctuary replacement target to continue to attack roll.",
  );
  return routeProjection("legalReplacementTarget", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      retargeted.routeEvents,
      "Sanctuary legal replacement",
    ),
  ]);
}

function observeIllegalReplacementTargetRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const rejected = resolveBattleSubject({
    state: warded,
    subject: attack.subject,
    fills: [
      targetFill,
      sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId: attackerId,
          spatialFacts:
            attackTargetFill(targetHole, attackerId, attackerId).spatialFacts ??
            [],
          replacementTargetKind: "attackRoll",
        },
      }),
    ],
  });
  expect(rejected).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "sanctuary-selected-identity-attacker isn't one of the creatures that the attack or spell can target instead.",
  });
  return routeProjection("illegalReplacementTarget", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      rejected.routeEvents,
      "Sanctuary illegal replacement",
    ),
  ]);
}

function observeAreaEffectExclusionRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const warded = advanceRoundToCaster(castSanctuary(battle.state, wardedId));
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    burningHandsUnitId,
  );
  const needsDamage = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        savingThrowOutcomeFill(
          requireHole(act.initialHoles, "savingThrowOutcome"),
          [
            {
              targetId: wardedId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
        ),
      ],
    }),
    "Expected area-effect spell to continue to damage roll.",
  );
  return routeProjection("areaEffectExcluded", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      act.routeEvents,
      "Sanctuary area-effect discovery",
    ),
    ...requirePublicRouteEvents(
      needsDamage.routeEvents,
      "Sanctuary area-effect resolution",
    ),
  ]);
}

function observeAttackRollEarlyEndRoute(): SanctuaryRouteProjection {
  const selfWarded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), attackerId),
  );
  const attack = attackAct(selfWarded, wardedId);
  const targetFill = attackTargetFill(
    requireHole(attack.initialHoles, "targetChoice"),
    attackerId,
    wardedId,
  );
  const needsAttackRoll = requireNeedsHoles(
    resolveBattleSubject({
      state: selfWarded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected warded attacker to reach attack roll.",
  );
  const afterAttackRoll = resolveBattleSubject({
    state: selfWarded,
    subject: attack.subject,
    fills: [
      targetFill,
      attackRollFill(
        requireHole(
          battleResolutionHolesForTest(needsAttackRoll),
          "attackRoll",
        ),
        {
          total: 1,
          naturalD20: 1,
        },
      ),
    ],
  });
  progressedState(afterAttackRoll);
  return routeProjection("wardedAttackRollEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      afterAttackRoll.routeEvents,
      "Sanctuary Attack Roll early end",
    ),
  ]);
}

function observeSpellCastEarlyEndRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const selfWarded = advanceRoundToCaster(
    castSanctuary(battle.state, casterId),
  );
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, selfWarded),
    longstriderUnitId,
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: selfWarded,
      subject: act.subject,
      fills: [
        spellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          longstriderUnitId,
          casterId,
          casterId,
        ),
      ],
    }),
  );
  return routeProjection("wardedSpellCastEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      resolved.routeEvents,
      "Sanctuary spell-cast early end",
    ),
  ]);
}

function observeDamageEarlyEndRoute(): SanctuaryRouteProjection {
  const afterDamage = resolveWardedFlamingSphereRamDamage(
    wardedFlamingSphereRamState(),
  );
  if (sanctuaryWard(afterDamage.state, attackerId) !== undefined) {
    throw new Error(
      "Expected damage dealt by warded creature to end Sanctuary.",
    );
  }
  return routeProjection("wardedDamageEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      afterDamage.routeEvents,
      "Sanctuary damage early end",
    ),
  ]);
}

function routeProjection(
  surface: SanctuaryRouteSurface,
  route: readonly BattleReducerRouteEvent[],
): SanctuaryRouteProjection {
  return { surface, route };
}

function requirePublicRouteEvents(
  routeEvents: readonly BattleReducerRouteEvent[] | undefined,
  label: string,
): readonly BattleReducerRouteEvent[] {
  if (routeEvents === undefined || routeEvents.length === 0) {
    throw new Error(`Expected public reducer route events for ${label}.`);
  }
  return routeEvents;
}

function normalizeSanctuaryRouteQuintState(
  raw: unknown,
): SanctuaryRouteProjection {
  const state = quintStateRecord(raw);
  const tag = quintVariantTag(quintField(state, "qSurface"));
  if (!isSanctuaryRouteSurfaceTag(tag)) {
    throw new Error(`Unknown Sanctuary route surface ${tag}.`);
  }
  const surface = sanctuaryRouteSurfaceByTag[tag];
  return {
    surface,
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function isSanctuaryRouteSurfaceTag(
  tag: string,
): tag is keyof typeof sanctuaryRouteSurfaceByTag {
  return tag in sanctuaryRouteSurfaceByTag;
}

function presentedBonusActionSanctuaryAct(
  session: BattleRuntimeSession,
): PresentedBonusActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is PresentedBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        sanctuaryUnitId,
  );
  if (act === undefined) {
    throw new Error("Expected presented Sanctuary Bonus Action spell act.");
  }
  return act;
}
