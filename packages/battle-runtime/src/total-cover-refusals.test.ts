// SRD 5.2.1, playing-the-game.md "Cover": Total Cover means a target
// "Can't be targeted directly". A refusal must identify that obstruction.
import { describe, expect, test } from "vitest";
import type { BattleFill } from "./index.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackTargetDistanceSpatialFact,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  movementFeet,
  requireHole as requireResultHole,
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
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

type TargetFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

function cast(spellId: "fire_bolt" | "sacred_flame") {
  const session = spellBattle({ cantrips: [spellRecord(spellId)] });
  const act = spellAct({ session, spellId });
  const hole = requireHole(act.initialHoles, "targetChoice");
  const initial = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  const base = spellTargetFill(hole, spellId, spellCasterId, spellTargetId);
  const answer = (fill: TargetFill) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [fill],
    });
  const target = (cover: "none" | "total", distanceFeet = 5): TargetFill => ({
    ...base,
    spatialFacts: (base.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget"
        ? { ...fact, cover, distanceFeet: movementFeet(distanceFeet) }
        : fact,
    ),
  });
  return { session, act, initial, base, answer, target };
}

function swing() {
  const state = fighterVsGoblinBattle();
  const subject = fighterAttackSubject(state, "Longsword");
  const initial = resolveBattleSubject({ state, subject, fills: [] });
  const hole = requireResultHole(initial, "targetChoice");
  const target = (cover: "none" | "total", distanceFeet = 5) =>
    targetFill(hole, goblinId, [
      {
        ...attackTargetDistanceSpatialFact(
          fighterId,
          goblinId,
          attackExecutionSelectionForSubjectForTest(subject),
          movementFeet(distanceFeet),
        ),
        ...(cover === "none" ? {} : { cover }),
      },
    ]);
  const answer = (fill: TargetFill) =>
    resolveBattleSubject({ state, subject, fills: [fill] });
  return { state, subject, initial, target, answer };
}

describe("direct targeting refusal reasons", () => {
  test.each([
    ["fire_bolt", "attackRoll"],
    ["sacred_flame", "savingThrowOutcome"],
  ] as const)(
    "%s names Total Cover, leaves the battle unchanged and accepts a corrected target",
    (spellId, nextQuestion) => {
      const spell = cast(spellId);
      const refused = spell.answer(spell.target("total"));
      expect(refused).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message: expect.stringContaining("Total Cover"),
        snapshot: spell.initial.snapshot,
      });
      expect(
        resolveBattleSubject({
          state: spell.session.state,
          subject: spell.act.subject,
          fills: [],
        }),
      ).toEqual(spell.initial);
      const corrected = spell.answer(spell.target("none"));
      requireResultHole(corrected, nextQuestion);
      expect(corrected.snapshot).toEqual(spell.initial.snapshot);
    },
  );

  test("a weapon target behind Total Cover is refused before its roll and can be corrected", () => {
    const attack = swing();
    expect(attack.answer(attack.target("total"))).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("Total Cover"),
      snapshot: attack.initial.snapshot,
    });
    expect(
      resolveBattleSubject({
        state: attack.state,
        subject: attack.subject,
        fills: [],
      }),
    ).toEqual(attack.initial);
    const corrected = attack.answer(attack.target("none"));
    requireResultHole(corrected, "attackRoll");
    expect(corrected.snapshot).toEqual(attack.initial.snapshot);
  });

  test.each(["none", "total"] as const)(
    "Fire Bolt out of range retains its range refusal with %s cover",
    (cover) => {
      const spell = cast("fire_bolt");
      const refused = spell.answer(spell.target(cover, 1_000));
      expect(refused).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("range"),
        snapshot: spell.initial.snapshot,
      });
      if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
      expect(refused.message).not.toContain("Total Cover");
    },
  );

  test.each(["none", "total"] as const)(
    "a weapon target out of reach retains its target-constraint refusal with %s cover",
    (cover) => {
      const attack = swing();
      const refused = attack.answer(attack.target(cover, 5_000));
      expect(refused).toMatchObject({
        tag: "invalid",
        message: expect.stringMatching(/range|constraint/),
        snapshot: attack.initial.snapshot,
      });
      if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
      expect(refused.message).not.toContain("Total Cover");
    },
  );

  test("identical weapon-distance reports retain the duplicate-fact refusal", () => {
    const attack = swing();
    const target = attack.target("total");
    const facts = target.spatialFacts ?? [];
    const distance = facts.find((fact) => fact.kind === "attackTargetDistance");
    if (distance === undefined) throw new Error("Expected weapon distance.");
    expect(
      attack.answer({
        ...target,
        spatialFacts: [...facts, distance],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack target distance facts must contain at most one distance for each actor, target, and attack.",
      snapshot: attack.initial.snapshot,
    });
  });

  test("contradictory weapon-distance reports do not blame Total Cover", () => {
    const attack = swing();
    const target = attack.target("total");
    const facts = target.spatialFacts ?? [];
    const distance = facts.find((fact) => fact.kind === "attackTargetDistance");
    if (distance === undefined || distance.kind !== "attackTargetDistance")
      throw new Error("Expected weapon distance.");
    const conflictingDistance = attack
      .target("total", 10)
      .spatialFacts?.find((fact) => fact.kind === "attackTargetDistance");
    if (conflictingDistance === undefined)
      throw new Error("Expected the conflicting weapon distance.");
    const refused = attack.answer({
      ...target,
      spatialFacts: [...facts, conflictingDistance],
    });
    expect(refused).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack target distance facts must contain at most one distance for each actor, target, and attack.",
      snapshot: attack.initial.snapshot,
    });
    if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
    expect(refused.message).not.toContain("Total Cover");
  });

  test.each(["caster", "target"] as const)(
    "Total Cover for another %s cannot replace Fire Bolt's missing geometry reason",
    (mismatch) => {
      const spell = cast("fire_bolt");
      const target = spell.target("total");
      const refused = spell.answer({
        ...target,
        spatialFacts: (target.spatialFacts ?? []).map((fact) =>
          fact.kind !== "spellTarget"
            ? fact
            : mismatch === "caster"
              ? { ...fact, casterId: spellTargetId }
              : { ...fact, targetId: spellCasterId },
        ),
      });
      expect(refused).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("range"),
        snapshot: spell.initial.snapshot,
      });
      if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
      expect(refused.message).not.toContain("Total Cover");
    },
  );
});
