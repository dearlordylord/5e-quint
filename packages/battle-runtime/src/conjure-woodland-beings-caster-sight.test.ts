// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// Conjure Woodland Beings' "a creature you can see" through the shared sight
// decision: the caster's senses, conditions and effects, and the table's
// spatial facts.
import { movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import { BattleSubjectSchema } from "./battle-subjects.ts";
import {
  NEAR,
  TARGET_HP,
  bystanderId,
  castSession,
  emanationEffect,
  saveSubject,
  trigger,
  type CasterSightScenario,
} from "./conjure-woodland-beings-caster-sight.test-support.ts";
import {
  combatantCanSeeWithBlindsight,
  combatantSightOfTarget,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";

type Scenario = CasterSightScenario;

function expectSaveOffered(
  scenario: Scenario,
  facts?: ObserverSightSpatialFacts,
) {
  const { result } = trigger(scenario, facts);
  if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
  expect(result.envelope.frontier).toMatchObject({
    kind: "holes",
    holes: [expect.objectContaining({ kind: "savingThrowOutcome" })],
  });
}

function expectRefused(
  scenario: Scenario,
  facts: ObserverSightSpatialFacts | undefined,
  message: RegExp,
) {
  const { session, result } = trigger(scenario, facts);
  expect(result).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
    message: expect.stringMatching(message),
  });
  // Refused before the save: nothing consumed, no damage.
  expect(session.state.combatants.get(spellTargetId)?.hp).toBe(TARGET_HP);
  expect(emanationEffect(session.state).savedThisTurn).toEqual([]);
}

const CANNOT_SEE = /cannot see this Emanation's save target/;
const NEEDS_FACTS = /supply casterSightFacts/;

describe("Conjure Woodland Beings sight goes through the shared decision", () => {
  test("ordinary sight: a visible target needs no spatial facts", () => {
    expectSaveOffered({});
    expectSaveOffered({ senses: [["blindsight", 30]] });
  });

  test("ordinary blindness and invisibility still refuse", () => {
    expectRefused({ casterBlinded: true }, undefined, CANNOT_SEE);
    expectRefused({ targetInvisible: true }, undefined, CANNOT_SEE);
    expectRefused({ casterBlinded: true }, NEAR, CANNOT_SEE);
  });

  test("Blindsight sees while Blinded, within range and short of Total Cover", () => {
    const blindsight = {
      casterBlinded: true,
      targetInvisible: true,
      senses: [["blindsight", 30]],
    } as const;
    expectSaveOffered(blindsight, NEAR);
    expectSaveOffered(blindsight, {
      ...NEAR,
      distanceFeet: movementFeet(10),
      cover: "threeQuarters",
      hasSightLine: false,
      illumination: "darkness",
    });
    expectRefused(
      blindsight,
      { ...NEAR, distanceFeet: movementFeet(11) },
      /outside this Emanation/,
    );
    expectRefused(blindsight, { ...NEAR, cover: "total" }, /Total Cover/);
    expectRefused(blindsight, undefined, NEEDS_FACTS);
  });

  test("Truesight sees an Invisible target in range, never while Blinded", () => {
    const truesight = {
      targetInvisible: true,
      senses: [["truesight", 30]],
    } as const;
    expectSaveOffered(truesight, NEAR);
    expectRefused(
      truesight,
      { ...NEAR, distanceFeet: movementFeet(11) },
      /outside this Emanation/,
    );
    expectRefused(truesight, undefined, NEEDS_FACTS);
    expectRefused(
      { casterBlinded: true, senses: [["truesight", 30]] },
      NEAR,
      CANNOT_SEE,
    );
  });

  test("Darkvision reads the table's light; magical Darkness needs Truesight", () => {
    const dark = { ...NEAR, illumination: "darkness" } as const;
    expectRefused({}, dark, CANNOT_SEE);
    expectSaveOffered({ senses: [["darkvision", 60]] }, dark);
    expectRefused(
      { senses: [["darkvision", 60]] },
      { ...dark, obscuredBy: "magicalDarkness" },
      CANNOT_SEE,
    );
    expectSaveOffered(
      { senses: [["truesight", 30]] },
      { ...dark, obscuredBy: "magicalDarkness" },
    );
    expectRefused({}, { ...NEAR, hasSightLine: false }, CANNOT_SEE);
  });

  test("Tremorsense locates the target but never authorizes the save", () => {
    const tremorsense = {
      casterBlinded: true,
      senses: [["tremorsense", 30]],
    } as const;
    expectRefused(
      tremorsense,
      { ...NEAR, sharedSurfaceContact: true },
      /only locates this Emanation's save target with Tremorsense/,
    );
    expectRefused(tremorsense, NEAR, CANNOT_SEE);
    // No spatial facts could let Tremorsense alone see: refused at once
    // rather than asking the table for facts.
    expectRefused(tremorsense, undefined, CANNOT_SEE);
    expectRefused(
      { targetInvisible: true, senses: [["tremorsense", 30]] },
      undefined,
      CANNOT_SEE,
    );
  });

  test("a species trait's Darkvision reaches the decision", () => {
    const dark = { ...NEAR, illumination: "darkness" } as const;
    expectSaveOffered(
      { senses: [["darkvision", 60]], sensesFromSpecies: true },
      dark,
    );
    expectRefused(
      { senses: [["darkvision", 3]], sensesFromSpecies: true },
      dark,
      CANNOT_SEE,
    );
  });

  test("See Invisibility and Faerie Fire keep working, per observer", () => {
    expectSaveOffered({ targetInvisible: true, casterSeesInvisible: true });
    expectSaveOffered({
      targetInvisible: true,
      targetInvisibilityDenied: true,
    });
    expectRefused(
      { casterBlinded: true, targetInvisible: true, casterSeesInvisible: true },
      undefined,
      CANNOT_SEE,
    );
    const session = castSession({
      targetInvisible: true,
      casterSeesInvisible: true,
    });
    // See Invisibility is the caster's own: others still can't see the target.
    expect(
      combatantSightOfTarget({
        session,
        observerId: spellCasterId,
        targetId: spellTargetId,
      }),
    ).toEqual({ tag: "bySight", means: ["vision"] });
    expect(
      combatantSightOfTarget({
        session,
        observerId: bystanderId,
        targetId: spellTargetId,
      }),
    ).toEqual({ tag: "notLocated" });
  });

  test("an Unconscious creature sees nobody, and can still be seen", () => {
    const session = castSession({ targetUnconscious: true });
    expect(
      combatantSightOfTarget({
        session,
        observerId: spellTargetId,
        targetId: spellCasterId,
        spatial: NEAR,
      }),
    ).toEqual({ tag: "notLocated" });
    expect(
      combatantSightOfTarget({
        session,
        observerId: spellCasterId,
        targetId: spellTargetId,
        spatial: NEAR,
      }),
    ).toEqual({ tag: "bySight", means: ["vision"] });
  });

  test("an Unconscious creature's Blindsight tells it nothing", () => {
    const awake = castSession({ senses: [["blindsight", 30]] });
    const caster = awake.state.combatants.get(spellCasterId);
    if (caster?.positiveHpUnconscious !== null) {
      throw new Error("Expected the caster awake.");
    }
    const unconscious = battleRuntimeSessionForTest({
      state: {
        ...awake.state,
        combatants: new Map(awake.state.combatants).set(spellCasterId, {
          ...caster,
          standaloneConditions: {
            ...caster.standaloneConditions,
            unconscious: true,
          },
        }),
      },
      context: awake.context,
    });
    const answers = (session: typeof awake) => ({
      blindsight: combatantCanSeeWithBlindsight({
        session,
        observerId: spellCasterId,
        distanceFeet: NEAR.distanceFeet,
        cover: NEAR.cover,
      }),
      location: combatantSightOfTarget({
        session,
        observerId: spellCasterId,
        targetId: spellTargetId,
        spatial: NEAR,
      }),
    });
    expect(answers(awake)).toEqual({
      blindsight: true,
      location: { tag: "bySight", means: ["vision", "blindsight"] },
    });
    expect(answers(unconscious)).toEqual({
      blindsight: false,
      location: { tag: "notLocated" },
    });
  });

  test("the caster's sight facts survive the subject codec", () => {
    const session = castSession({
      casterBlinded: true,
      senses: [["blindsight", 30]],
    });
    const subject = saveSubject(session.state, {
      ...NEAR,
      cover: "half",
      obscuredBy: "heavyObscurement",
    });
    const decoded = Schema.decodeUnknownSync(BattleSubjectSchema)(
      Schema.encodeSync(BattleSubjectSchema)(subject),
    );
    expect(decoded).toEqual(subject);
    const result = resolveBattleRuntimeSubject({
      session,
      subject: decoded,
      fills: [],
    });
    expect(result.tag).toBe("needsHoles");
  });
});

test("first entry cannot use sight to bypass the Emanation radius or Total Cover", () => {
  expectRefused(
    { senses: [["truesight", 120]] },
    { ...NEAR, distanceFeet: movementFeet(100) },
    /outside this Emanation/,
  );
  expectRefused(
    { senses: [["truesight", 120]] },
    { ...NEAR, cover: "total", hasSightLine: true },
    /Total Cover/,
  );
});
