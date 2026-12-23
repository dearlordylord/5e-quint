// Call Lightning's caster must see the point the storm cloud appears at and the
// point each bolt falls on (SRD 5.2.1 spells.md, "Call Lightning"): the table
// gives the facts about each point, and the battle reads the caster's own
// conditions and senses against them (ASSUMPTIONS.md A106).
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  applyCondition,
  EMPTY_CONDITION_STATE,
} from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { testBattleCreatureStateWithConditions } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import type { BattleFill, BattleHole, BattleRuntimeSession } from "./index.ts";
import {
  CALL_LIGHTNING_TARGET_FAILS,
  callLightningBoltAct,
  callLightningCasterTurnAfter,
  callLightningCloudFill,
  callLightningSaveFill,
  POINT_IN_PLAIN_VIEW,
} from "./call-lightning.test-support.ts";
import {
  senseFeature,
  senseTrait,
} from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { battleAreaId } from "./identity.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const STORM_AREA_ID = battleAreaId("call-lightning-sight-storm");
const CLOUD_UNSEEN = {
  tag: "invalid",
  reason: "invalidFill",
  message: "The caster must see the point the storm area appears at.",
};
const BOLT_POINT_UNSEEN = {
  tag: "invalid",
  reason: "invalidFill",
  message: "The caster must see the point its strike falls on.",
};
const POINT_IN_DARKNESS: ObserverSightSpatialFacts = {
  ...POINT_IN_PLAIN_VIEW,
  illumination: "darkness",
};

function stormSession(
  input: {
    readonly blinded?: boolean;
    readonly senses?: readonly UnitRecord[];
  } = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord("call_lightning")],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    targetHp: 100,
    targetMaxHp: 100,
    casterConditions: input.blinded === true ? ["blinded"] : [],
    casterUnitRefs: (input.senses ?? []).map((unit) => ({
      unit,
      supportProfiles: [],
    })),
  });
}

type Resolution = ReturnType<typeof resolveBattleRuntimeSubject>;

function holesOf(result: Resolution): readonly BattleHole[] {
  return result.tag === "needsHoles" &&
    result.envelope.frontier.kind === "holes"
    ? result.envelope.frontier.holes
    : [];
}

/** Casts at a cloud point and, once the cast asks for it, a bolt point. */
function cast(
  session: BattleRuntimeSession,
  cloudPoint: ObserverSightSpatialFacts,
  boltPoint: ObserverSightSpatialFacts = POINT_IN_PLAIN_VIEW,
) {
  const act = spellAct({ session, spellId: "call_lightning", slotLevel: 3 });
  const cloud = callLightningCloudFill(
    requireHole(act.initialHoles, "spellAreaChoice"),
    STORM_AREA_ID,
    cloudPoint,
  );
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const placed = resolve([cloud]);
  if (placed.tag !== "needsHoles") return { resolve, result: placed };
  const save = callLightningSaveFill(
    requireHole(holesOf(placed), "savingThrowOutcome"),
    CALL_LIGHTNING_TARGET_FAILS,
    boltPoint,
  );
  return {
    resolve: (fills: readonly BattleFill[]) => resolve([cloud, save, ...fills]),
    result: resolve([cloud, save]),
  };
}

/** The storm up and its caster's next turn begun. */
function sessionWithStorm(
  senses: readonly UnitRecord[] = [],
): BattleRuntimeSession {
  const session = stormSession({ senses });
  const { resolve, result } = cast(session, POINT_IN_PLAIN_VIEW);
  const damage = requireHole(holesOf(result), "rolledDice");
  const struck = resolve([damageRollFillWithGroups(damage, [[1, 1, 1]])]);
  if (struck.tag !== "resolved") throw new Error("Expected the cast to end.");
  return battleRuntimeSessionForTest({
    context: session.context,
    state: callLightningCasterTurnAfter(struck.session.state),
  });
}

function withBlindedCaster(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const caster = requireCombatant(session.state, spellCasterId);
  return battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(
        spellCasterId,
        testBattleCreatureStateWithConditions(
          caster,
          applyCondition(EMPTY_CONDITION_STATE, "blinded"),
        ),
      ),
    },
  });
}

/** Calls a later bolt with the granted Magic action, up to its damage roll. */
function laterBolt(
  session: BattleRuntimeSession,
  boltPoint: ObserverSightSpatialFacts,
) {
  const act = callLightningBoltAct(session.state);
  if (act === undefined) throw new Error("Expected the bolt action.");
  return resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      callLightningSaveFill(
        requireHole(act.initialHoles, "savingThrowOutcome"),
        CALL_LIGHTNING_TARGET_FAILS,
        boltPoint,
      ),
    ],
  });
}

function asksForDamage(result: Resolution): boolean {
  return holesOf(result).some((hole) => hole.kind === "rolledDice");
}

describe("Call Lightning's caster must see the points it picks", () => {
  test("a Blinded caster can't place the cloud", () => {
    const session = stormSession({ blinded: true });
    expect(cast(session, POINT_IN_PLAIN_VIEW).result).toMatchObject({
      ...CLOUD_UNSEEN,
      session: { state: session.state },
    });
  });

  test.each<readonly [string, ObserverSightSpatialFacts]>([
    ["in Darkness", POINT_IN_DARKNESS],
    ["out of its sight line", { ...POINT_IN_PLAIN_VIEW, hasSightLine: false }],
    [
      "in a Heavily Obscured area",
      { ...POINT_IN_PLAIN_VIEW, obscuredBy: "heavyObscurement" },
    ],
  ])("a caster can't pick a point %s", (_, point) => {
    expect(cast(stormSession(), point).result).toMatchObject(CLOUD_UNSEEN);
    expect(
      cast(stormSession(), POINT_IN_PLAIN_VIEW, point).result,
    ).toMatchObject(BOLT_POINT_UNSEEN);
    expect(laterBolt(sessionWithStorm(), point)).toMatchObject(
      BOLT_POINT_UNSEEN,
    );
  });

  test("the cast spends nothing when its first bolt's point is unseen", () => {
    const session = stormSession();
    expect(
      cast(session, POINT_IN_PLAIN_VIEW, POINT_IN_DARKNESS).result,
    ).toMatchObject({
      ...BOLT_POINT_UNSEEN,
      session: { state: session.state },
    });
  });

  test("a caster Blinded after casting can't call another bolt", () => {
    const session = sessionWithStorm();
    expect(asksForDamage(laterBolt(session, POINT_IN_PLAIN_VIEW))).toBe(true);
    const blinded = withBlindedCaster(session);
    expect(laterBolt(blinded, POINT_IN_PLAIN_VIEW)).toMatchObject({
      ...BOLT_POINT_UNSEEN,
      session: { state: blinded.state },
    });
  });

  test("a Blinded caster's Blindsight sees a point within its range", () => {
    const senses = [senseFeature("blindsight", 30)];
    const far = { ...POINT_IN_PLAIN_VIEW, distanceFeet: movementFeet(31) };
    const session = stormSession({ blinded: true, senses });
    expect(asksForDamage(cast(session, POINT_IN_PLAIN_VIEW).result)).toBe(true);
    expect(cast(session, far).result).toMatchObject(CLOUD_UNSEEN);
    const later = withBlindedCaster(sessionWithStorm(senses));
    expect(asksForDamage(laterBolt(later, POINT_IN_PLAIN_VIEW))).toBe(true);
    expect(laterBolt(later, far)).toMatchObject(BOLT_POINT_UNSEEN);
  });

  test("a species trait's Darkvision sees a point in Darkness", () => {
    const senses = [senseTrait("darkvision", 60)];
    expect(
      asksForDamage(
        cast(stormSession({ senses }), POINT_IN_DARKNESS, POINT_IN_DARKNESS)
          .result,
      ),
    ).toBe(true);
    expect(
      asksForDamage(laterBolt(sessionWithStorm(senses), POINT_IN_DARKNESS)),
    ).toBe(true);
  });

  test("a bolt's fill must carry the caster's view of its point", () => {
    const session = sessionWithStorm();
    const act = callLightningBoltAct(session.state);
    if (act === undefined) throw new Error("Expected the bolt action.");
    expect(
      resolveBattleRuntimeSubject({
        session,
        subject: act.subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: requireHole(act.initialHoles, "savingThrowOutcome").holeId,
            value: {
              area: {
                originAnchorId: spellCasterId,
                affectedTargetIds: [spellTargetId],
              },
              outcomes: CALL_LIGHTNING_TARGET_FAILS,
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Granted area Save damage at a point requires visiblePointSphereArea facts, with the caster's sight of the point.",
    });
  });
});
