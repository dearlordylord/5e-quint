// What the question for a spell's target asks of the table, against the check of
// its answer: what it doesn't ask is never missing, and a saved game that names
// another creature's procedure in it doesn't open.
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { spellAttackFactRequests } from "./battle-reducer/attack-target-fact-requests.ts";
import { supportedSpellActs } from "./battle-reducer/supported-spell-acts.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  applyIsolatedHpDamageForTest,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleProcedureExecutionRefForTest,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import type {
  BattleHole,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { snapshotBattle } from "./index.ts";
import { FIRE_BOLT_ID } from "./spell-attack-rider-modifier.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** A Wizard with Fire Bolt before a target with Blindsight. */
const blindsightBattle = () =>
  spellBattle({
    cantrips: [spellRecord(FIRE_BOLT_ID)],
    casterClassLevels: [{ className: "wizard", level: 1 }],
    targetUnitRefs: [
      { unit: senseFeature("blindsight", 30), supportProfiles: [] },
    ],
  });

function withDeadTarget(session: BattleRuntimeSession): BattleRuntimeSession {
  const target = session.state.combatants.get(spellTargetId);
  if (target === undefined) throw new Error("Expected the target.");
  const dead = applyIsolatedHpDamageForTest(
    target,
    Number(target.hp) + Number(target.maxHp),
    { deathFailuresAtZeroHp: 1 },
  );
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(spellTargetId, dead),
  });
}

/** Casts Fire Bolt at the target, 5 feet away, and says only the covers asked for. */
function asksAndAnswers(session: BattleRuntimeSession) {
  const act = spellAct({ session, spellId: FIRE_BOLT_ID });
  const hole = requireHole(act.initialHoles, "targetChoice");
  const asked = (hole.spellAttackFactRequests ?? []).flatMap((request) =>
    request.kind === "spellTarget" ? [request.field] : [],
  );
  const covers = {
    ...(asked.includes("cover") ? { cover: "none" as const } : {}),
    ...(asked.includes("attackerCover")
      ? { attackerCover: "none" as const }
      : {}),
  };
  const fill = spellTargetFill(
    hole,
    FIRE_BOLT_ID,
    spellCasterId,
    spellTargetId,
  );
  const result = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map(
          (fact): BattleTargetSpatialFact =>
            fact.kind === "spellTarget"
              ? { ...fact, ...covers, distanceFeet: movementFeet(5) }
              : fact,
        ),
      },
    ],
  });
  return { asked, result };
}

test("a spell's attack asks for the caster's cover from a target with Blindsight that lives", () => {
  const { asked, result } = asksAndAnswers(blindsightBattle());
  expect(asked).toContain("attackerCover");
  expect(result.tag).toBe("needsHoles");
});

test("a spell's attack on a dead creature with Blindsight takes the answer that it asks for", () => {
  const { asked, result } = asksAndAnswers(withDeadTarget(blindsightBattle()));
  expect(asked).not.toContain("attackerCover");
  expect(result.tag).toBe("needsHoles");
});

test("every spell attack asks for the target's cover, and says when it needs even none", () => {
  const { state } = spellBattle({
    cantrips: [spellRecord(FIRE_BOLT_ID)],
    casterClassLevels: [{ className: "wizard", level: 1 }],
    targetStatBlock: statBlockRecord(),
  });
  const caster = state.combatants.get(spellCasterId);
  if (caster === undefined) throw new Error("Expected the caster.");
  const fireBolt = supportedSpellActs(state, caster).find(
    (invocation) => "attackKind" in invocation,
  );
  if (fireBolt === undefined) throw new Error("Expected Fire Bolt.");
  const coverAsked = (
    by: typeof spellCasterId,
    at: typeof spellCasterId,
    leaps = false,
  ) =>
    spellAttackFactRequests(state, by, fireBolt, [at], {
      leaps,
    }).spellAttackFactRequests?.filter(
      (request) => request.kind === "spellTarget" && request.field === "cover",
    );
  // The battle doesn't know the senses that a character's traits grant.
  expect(coverAsked(spellCasterId, spellTargetId)).toMatchObject([
    { required: true },
  ]);
  const byOgre = coverAsked(spellTargetId, spellCasterId);
  expect(byOgre).toHaveLength(1);
  expect(byOgre?.[0]).not.toHaveProperty("required");
  // A leap's cover counts from the previous target, in a fact of its own.
  expect(coverAsked(spellTargetId, spellCasterId, true)).toEqual([]);
});

test("a saved question about a spell's attack names a procedure of the caster", () => {
  const session = blindsightBattle();
  const { subject, initialHoles } = spellAct({
    session,
    spellId: FIRE_BOLT_ID,
  });
  const hole = requireHole(initialHoles, "targetChoice");
  const opens = (asked: BattleHole) => () =>
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: snapshotBattle(session.state),
      subject,
      holes: [asked],
    });
  expect(opens(hole)).not.toThrow();
  const [first, ...others] = hole.spellAttackFactRequests ?? [];
  if (first?.kind !== "spellTarget") throw new Error("Expected a request.");
  const sourceProcedureRef = battleProcedureExecutionRefForTest("elsewhere");
  expect(
    opens({
      ...hole,
      spellAttackFactRequests: [{ ...first, sourceProcedureRef }, ...others],
    }),
  ).toThrow();
});

// .references/srd-5.2.1/spells.md:3081, 2102 and 3488: "that you can see".
test.each(["haste", "enlarge_reduce", "levitate"])(
  "%s says that its caster must see the target",
  (spellId) => {
    const session = spellBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const { initialHoles } = spellAct({ session, spellId, slotLevel: 3 });
    expect(
      requireHole(initialHoles, "targetChoice").spellTargetSpatialFactRequest,
    ).toMatchObject({ visibility: "requiresSight" });
  },
);
