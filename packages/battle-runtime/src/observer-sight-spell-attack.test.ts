import { coverArmorClassBonus } from "@dnd/shared-algebras/cover-algebra";
import { Schema } from "effect";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import type { BattleTargetSpatialFact } from "./battle-state-execution.ts";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { FIRE_BOLT_ID } from "./spell-attack-rider-modifier.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";

test.each(["truesight", "blindsight"] as const)(
  "Fire Bolt reads observer %s and requires its geometry",
  (sense) => {
    const session = spellBattle({
      cantrips: [spellRecord(FIRE_BOLT_ID)],
      casterClassLevels: [{ className: "wizard", level: 1 }],
      casterUnitRefs: [{ unit: senseFeature(sense, 30), supportProfiles: [] }],
    });
    const target = session.state.combatants.get(spellTargetId);
    if (target === undefined || target.positiveHpUnconscious !== null)
      throw new Error("Expected conscious defender");
    const combatants = new Map(session.state.combatants);
    combatants.set(spellTargetId, {
      ...target,
      standaloneConditions: { ...target.standaloneConditions, invisible: true },
    });
    const state = { ...session.state, combatants };
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: FIRE_BOLT_ID,
    });
    const fill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      FIRE_BOLT_ID,
      spellCasterId,
      spellTargetId,
    );
    const run = (distance: number | undefined, cover?: "none" | "total") =>
      resolveBattleRuntimeSubject({
        session: battleRuntimeSessionForTest({ ...session, state }),
        subject: act.subject,
        fills: [
          Schema.decodeUnknownSync(BattleFillSchema)(
            Schema.encodeSync(BattleFillSchema)({
              ...fill,
              spatialFacts: (fill.spatialFacts ?? []).map(
                (f): BattleTargetSpatialFact => {
                  if (f.kind !== "spellTarget") return f;
                  const { distanceFeet: _distance, ...rest } = f;
                  return {
                    ...rest,
                    ...(distance === undefined
                      ? {}
                      : { distanceFeet: movementFeet(distance) }),
                    ...(cover === undefined ? {} : { cover }),
                  };
                },
              ),
            }),
          ),
        ],
      });
    const near = run(5, "none");
    if (near.tag !== "needsHoles" || near.envelope.frontier.kind !== "holes")
      throw new Error("Expected Fire Bolt roll");
    expect(
      requireHole(near.envelope.frontier.holes, "attackRoll").rollMode,
    ).not.toBe("disadvantage");
    const far = run(35, "none");
    if (far.tag !== "needsHoles" || far.envelope.frontier.kind !== "holes")
      throw new Error("Expected distant Fire Bolt roll");
    expect(
      requireHole(far.envelope.frontier.holes, "attackRoll").rollMode,
    ).toBe("disadvantage");
    if (sense === "blindsight")
      expect(run(5)).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("cover"),
      });
    expect(run(undefined)).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(/distanceFeet|supported range/),
    });
  },
);

test("explicit no cover adds no Armor Class bonus", () => {
  expect(coverArmorClassBonus("none")).toBe(0);
});
