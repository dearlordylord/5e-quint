// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP
//
// Two castings of one damage-area spell holding a creature at once don't
// combine: the most potent applies, the most recent when equally potent, and
// the creature saves against them once per turn (ASSUMPTIONS.md A107). RAW:
// .references/srd-5.2.1/spells.md, "Combining Spell Effects".
import { Result } from "effect";
import { movementFeet } from "@dnd/shared/types";
import { elapsedTimeTicksFromHours } from "@dnd/shared-algebras/elapsed-time-algebra";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import {
  NEAR,
  senseFeature,
  withEffect,
} from "./conjure-woodland-beings-caster-sight.test-support.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { describe, expect, test } from "vitest";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  transactionHoleForTest,
  transactionNextAnswerForTest,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import {
  type BattleEffectExecutionRef,
  battleEffectExecutionRef,
} from "./identity.ts";
import {
  discoverBattleActCandidates,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./index.ts";
import {
  TARGET_HP,
  afterFailedSave,
  areaOf,
  cast,
  failedSave,
  firstCasterId,
  membership,
  overlapBattle,
  saveSubject,
  saverHp,
  saverId,
  secondCasterId,
  turnOf,
  castings,
  type Casting,
} from "./same-spell-area-overlap.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import { singleTargetSavingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";

// The saver is in both casters' areas.
function inBoth(state: BattleState, casterId: typeof firstCasterId) {
  const other = casterId === firstCasterId ? secondCasterId : firstCasterId;
  return saveSubject(state, casterId, membership(state, [[other, true]]));
}

function secondAgainstFirst(
  state: BattleState,
  casterSightFacts: ObserverSightSpatialFacts,
) {
  return saveSubject(state, secondCasterId, [
    {
      effectRef: areaOf(state, firstCasterId).effectRef,
      holdsSaver: true,
      casterSightFacts,
    },
  ]);
}

const FOG = { ...NEAR, obscuredBy: "heavyObscurement" } as const;

function expectRefused(
  state: BattleState,
  subject: ReturnType<typeof saveSubject>,
  message: RegExp,
) {
  expect(failedSave(state, subject)).toMatchObject({
    tag: "invalid",
    reason: "staleSubject",
    message: expect.stringMatching(message),
  });
}

// The same owner's ref at an ordinal it never allocated.
function forgedEffectRef(
  effectRef: BattleEffectExecutionRef,
): BattleEffectExecutionRef {
  const parsed: unknown = JSON.parse(effectRef);
  return battleEffectExecutionRef(
    JSON.stringify({ ...(parsed as object), ordinal: 99 }),
  );
}

const OUTRANKED = /more potent, or as potent and more recent/;
const SAVED_THIS_TURN = /already saved this turn against another casting/;
const ALREADY_DAMAGED = /already damaged it for the same reason this turn/;
const NEEDS_FACTS = /supply sameSpellAreaMembership/;

const CWB_4: Casting = ["conjure_woodland_beings", 4];
const CWB_5: Casting = ["conjure_woodland_beings", 5];
const SG_4: Casting = ["spirit_guardians", 4];
const IP_5: Casting = ["insect_plague", 5];
const IP_6: Casting = ["insect_plague", 6];
const BT_4: Casting = ["black_tentacles", 4];
const WALL_4: Casting = ["wall_of_fire", 4];
const WALL_5: Casting = ["wall_of_fire", 5];

/** The damage a wall deals without a save, with every die rolling 1. */
function burn(
  state: BattleState,
  subject: ReturnType<typeof saveSubject>,
  dice = 5,
) {
  const asked = resolveBattleSubject({ state, subject, fills: [] });
  if (asked.tag !== "needsHoles") return asked;
  const damage = requireResultHole(asked, "rolledDice");
  return resolveBattleSubject({
    state,
    subject,
    fills: [damageRollFillWithGroups(damage, [Array<number>(dice).fill(1)])],
  });
}

describe("castings of one damage-area spell holding a creature don't combine", () => {
  test("controls: one casting, and two different spells, each deal their damage", () => {
    const single = castings(CWB_4);
    expect(
      saverHp(
        afterFailedSave(single.state, saveSubject(single.state, firstCasterId)),
      ),
    ).toBe(TARGET_HP - 5);

    const different = castings(CWB_4, SG_4);
    const afterWoodland = afterFailedSave(
      different.state,
      saveSubject(different.state, firstCasterId),
    );
    const afterBoth = afterFailedSave(
      afterWoodland,
      saveSubject(afterWoodland, secondCasterId),
    );
    expect(saverHp(afterBoth)).toBe(TARGET_HP - 5 - 4);
  });

  test("two equally potent castings: the more recent applies, once", () => {
    const { state } = castings(CWB_4, CWB_4);
    expectRefused(state, inBoth(state, firstCasterId), OUTRANKED);
    const after = afterFailedSave(state, inBoth(state, secondCasterId));
    expect(saverHp(after)).toBe(TARGET_HP - 5);
    expectRefused(after, inBoth(after, firstCasterId), SAVED_THIS_TURN);
  });

  test("a more potent casting applies over a more recent one", () => {
    const { state } = castings(CWB_5, CWB_4);
    expectRefused(state, inBoth(state, secondCasterId), OUTRANKED);
    const after = afterFailedSave(state, inBoth(state, firstCasterId));
    expect(saverHp(after)).toBe(TARGET_HP - 6);
    expectRefused(after, inBoth(after, secondCasterId), SAVED_THIS_TURN);
  });

  test("a Blinded caster cannot displace a weaker Emanation whose caster sees the saver", () => {
    const { state } = castings(CWB_5, CWB_4, { casterConditions: ["blinded"] });
    expectRefused(state, inBoth(state, firstCasterId), /cannot see/);
    const after = afterFailedSave(state, inBoth(state, secondCasterId));
    expect(saverHp(after)).toBe(95);
    expect(areaOf(after, firstCasterId).savedThisTurn).toEqual([]);
    expect(areaOf(after, secondCasterId).savedThisTurn).toEqual([saverId]);
  });

  test("each caster has a separate sight line and membership must agree with the Emanation", () => {
    const { state } = castings(CWB_5, CWB_4);
    expectRefused(state, secondAgainstFirst(state, NEAR), OUTRANKED);
    expectRefused(
      state,
      secondAgainstFirst(state, { ...NEAR, cover: "total" }),
      /Total Cover/,
    );
    expectRefused(
      state,
      secondAgainstFirst(state, { ...NEAR, distanceFeet: movementFeet(15) }),
      /radius/,
    );
    const subject = {
      ...secondAgainstFirst(state, FOG),
      casterSightFacts: NEAR,
    };
    expect(saverHp(afterFailedSave(state, subject))).toBe(95);
  });

  test("a rival's Truesight needs its own range against an Invisible saver", () => {
    const { session, state: start } = castings(CWB_5, CWB_4, {
      casterUnitRefs: [
        { unit: senseFeature("truesight", 5), supportProfiles: [] },
      ],
      targetConditions: ["invisible"],
    });
    // Only the weaker caster has See Invisibility. The stronger one relies
    // on the Truesight supplied by its own session feature.
    const state = withEffect(start, secondCasterId, {
      kind: "seeInvisibleAndEthereal",
      sourceProcedureRef: areaOf(start, secondCasterId).sourceProcedureRef,
      sourceCombatantId: secondCasterId,
      expiresAt: {
        kind: "duration",
        durationTicks: Result.getOrThrow(elapsedTimeTicksFromHours(1)),
      },
    });
    function request(subject: ReturnType<typeof saveSubject>) {
      return resolveBattleRuntimeSubject({
        session: battleRuntimeSessionForTest({ ...session, state }),
        subject: { ...subject, casterSightFacts: NEAR },
        fills: [],
      });
    }
    expect(request(inBoth(state, secondCasterId))).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(
        /casterSightFacts in sameSpellAreaMembership/,
      ),
    });
    expect(request(secondAgainstFirst(state, NEAR))).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(OUTRANKED),
    });
    expect(
      request(
        secondAgainstFirst(state, { ...NEAR, distanceFeet: movementFeet(10) }),
      ),
    ).toMatchObject({ tag: "needsHoles" });
    expect(request(inBoth(state, firstCasterId))).toMatchObject({
      tag: "needsHoles",
    });
  });

  test("Spirit Guardians needs no rival sight even for a Blinded caster", () => {
    const { state } = castings(["spirit_guardians", 5], SG_4, {
      casterConditions: ["blinded"],
    });
    expectRefused(state, inBoth(state, secondCasterId), OUTRANKED);
    expectRefused(
      state,
      secondAgainstFirst(state, FOG),
      /Rival caster sight facts/,
    );
    expect(saverHp(afterFailedSave(state, inBoth(state, firstCasterId)))).toBe(
      95,
    );
  });

  test("Spirit Guardians castings don't combine either", () => {
    const { state } = castings(SG_4, SG_4);
    expectRefused(state, inBoth(state, firstCasterId), OUTRANKED);
    const after = afterFailedSave(state, inBoth(state, secondCasterId));
    expect(saverHp(after)).toBe(TARGET_HP - 4);
    expectRefused(after, inBoth(after, firstCasterId), SAVED_THIS_TURN);
  });

  test("Insect Plague castings, which stay where they were cast, don't combine either", () => {
    const equal = castings(IP_5, IP_5);
    expectRefused(equal.state, inBoth(equal.state, firstCasterId), OUTRANKED);
    expect(
      saverHp(
        afterFailedSave(equal.state, inBoth(equal.state, secondCasterId)),
      ),
    ).toBe(TARGET_HP - 4);

    const stronger = castings(IP_6, IP_5);
    expectRefused(
      stronger.state,
      inBoth(stronger.state, secondCasterId),
      OUTRANKED,
    );
    const after = afterFailedSave(
      stronger.state,
      inBoth(stronger.state, firstCasterId),
    );
    expect(saverHp(after)).toBe(TARGET_HP - 5);
    expectRefused(after, inBoth(after, secondCasterId), SAVED_THIS_TURN);
  });

  test("Black Tentacles castings don't combine: one save, one restraint", () => {
    const { state } = castings(BT_4, BT_4);
    expectRefused(state, inBoth(state, firstCasterId), OUTRANKED);
    const after = afterFailedSave(state, inBoth(state, secondCasterId));
    expect(saverHp(after)).toBe(TARGET_HP - 3);
    expect(
      requireCombatant(after, saverId).activeEffects.map((effect) => [
        effect.kind,
        effect.sourceCombatantId,
      ]),
    ).toEqual([["condition", secondCasterId]]);
    expectRefused(after, inBoth(after, firstCasterId), SAVED_THIS_TURN);
  });

  test("a creature that each Black Tentacles casting caught escapes them one at a time", () => {
    const { state } = castings(BT_4, BT_4);
    const caughtByFirst = afterFailedSave(
      state,
      saveSubject(
        state,
        firstCasterId,
        membership(state, [[secondCasterId, false]]),
      ),
    );
    const caughtByBoth = afterFailedSave(
      caughtByFirst,
      saveSubject(
        caughtByFirst,
        secondCasterId,
        membership(caughtByFirst, [[firstCasterId, false]]),
        "firstEntryOnTurn",
      ),
    );
    const escapes = discoverBattleActCandidates(caughtByBoth).filter(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "escapeSpellRestraint",
    );
    expect(escapes).toHaveLength(2);

    const released = breakBattleConcentration(caughtByBoth, secondCasterId);
    expect(
      requireCombatant(released, saverId).activeEffects.map(
        ({ sourceCombatantId }) => sourceCombatantId,
      ),
    ).toEqual([firstCasterId]);
  });

  test("two walls of fire burn a creature once as its turn ends, the more recent of equals", () => {
    const { state } = castings(WALL_4, WALL_4);
    expect(burn(state, inBoth(state, firstCasterId))).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(OUTRANKED),
    });
    const burned = burn(state, inBoth(state, secondCasterId));
    if (burned.tag !== "resolved") throw new Error(burned.tag);
    expect(saverHp(burned.state)).toBe(TARGET_HP - 5);
    expect(
      burn(burned.state, inBoth(burned.state, firstCasterId)),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(ALREADY_DAMAGED),
    });
  });

  // The creature walks into the second wall alone, and burns.
  function enteredSecondWall(state: BattleState): BattleState {
    const entered = burn(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [[firstCasterId, false]]),
        "firstEntryOnTurn",
      ),
    );
    if (entered.tag !== "resolved") throw new Error(entered.tag);
    expect(saverHp(entered.state)).toBe(TARGET_HP - 5);
    return entered.state;
  }

  test("a wall's burning side holds the creature whose turn ends near it", () => {
    const state = enteredSecondWall(castings(WALL_4, WALL_4).state);
    // Its turn ends near the first wall's burning side, with the second one's
    // side near it or not.
    const endsNearFirst = (nearSecond: boolean) =>
      burn(
        state,
        saveSubject(
          state,
          firstCasterId,
          membership(state, [[secondCasterId, nearSecond]]),
        ),
      );
    expect(endsNearFirst(true)).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(OUTRANKED),
    });
    const burnedAgain = endsNearFirst(false);
    if (burnedAgain.tag !== "resolved") throw new Error(burnedAgain.tag);
    expect(saverHp(burnedAgain.state)).toBe(TARGET_HP - 10);
  });

  test("a burn on entering one wall blocks another's burn on entry, not at the end of the turn", () => {
    const state = enteredSecondWall(castings(WALL_5, WALL_4).state);
    const both = membership(state, [[secondCasterId, true]]);
    expect(
      burn(state, saveSubject(state, firstCasterId, both, "firstEntryOnTurn")),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(ALREADY_DAMAGED),
    });
    const ended = burn(state, saveSubject(state, firstCasterId, both), 6);
    if (ended.tag !== "resolved") throw new Error(ended.tag);
    expect(saverHp(ended.state)).toBe(TARGET_HP - 5 - 6);
  });

  test("a more potent wall of fire burns over a more recent one", () => {
    const { state } = castings(WALL_5, WALL_4);
    expect(burn(state, inBoth(state, secondCasterId))).toMatchObject({
      tag: "invalid",
      message: expect.stringMatching(OUTRANKED),
    });
  });

  test("a wall of wind over an earlier one still asks for its save as it appears", () => {
    const session = overlapBattle();
    const wind = { session, spell: "wind_wall", slotLevel: 4 } as const;
    // A higher slot adds no damage, so the earlier wall is no more potent.
    const earlier = cast({ ...wind, state: session.state, slotLevel: 5 });
    const state = cast({ ...wind, state: turnOf(earlier, secondCasterId) });
    const saved = failedSave(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [[firstCasterId, true]]),
        "appearsInArea",
      ),
    );
    if (saved.tag !== "resolved") throw new Error(saved.tag);
    expect(saverHp(saved.state)).toBe(TARGET_HP - 4);
  });

  test("without the table's membership facts, no casting is assumed to hold the creature", () => {
    const { state } = castings(CWB_4, CWB_4);
    expectRefused(state, saveSubject(state, secondCasterId), NEEDS_FACTS);
    expectRefused(state, saveSubject(state, secondCasterId, []), NEEDS_FACTS);
    expectRefused(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [
          [firstCasterId, true],
          [firstCasterId, true],
        ]),
      ),
      /more than once/,
    );
    // The casting's own area isn't "another casting".
    expectRefused(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [
          [firstCasterId, true],
          [secondCasterId, true],
        ]),
      ),
      /isn't another casting of this spell/,
    );
    // Nothing was consumed.
    expect(areaOf(state, firstCasterId).savedThisTurn).toEqual([]);
    expect(areaOf(state, secondCasterId).savedThisTurn).toEqual([]);
    expect(saverHp(state)).toBe(TARGET_HP);
  });

  test("a different spell's area needs no membership facts", () => {
    const { state } = castings(CWB_4, SG_4);
    expectRefused(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [[firstCasterId, true]]),
      ),
      /isn't another casting of this spell/,
    );
  });

  test("entering the stronger area in the same turn shares a save only while still in the weaker one", () => {
    const { state } = castings(CWB_5, CWB_4);
    const after = afterFailedSave(
      state,
      saveSubject(
        state,
        secondCasterId,
        membership(state, [[firstCasterId, false]]),
        "firstEntryOnTurn",
      ),
    );
    expect(saverHp(after)).toBe(95);
    function enterStronger(stillInside: boolean) {
      return saveSubject(
        after,
        firstCasterId,
        membership(after, [[secondCasterId, stillInside]]),
        "firstEntryOnTurn",
      );
    }
    expectRefused(after, enterStronger(true), SAVED_THIS_TURN);
    expect(saverHp(afterFailedSave(after, enterStronger(false)))).toBe(89);
  });

  test("sequential, non-overlapping triggers each apply", () => {
    const { state } = castings(CWB_5, CWB_4);
    // Only the weaker, newer area holds the creature now.
    const onlyWeaker = saveSubject(
      state,
      secondCasterId,
      membership(state, [[firstCasterId, false]]),
    );
    const afterWeaker = afterFailedSave(state, onlyWeaker);
    expect(saverHp(afterWeaker)).toBe(TARGET_HP - 5);
    // On its next turn, only the stronger area holds it.
    const later = turnOf(afterWeaker, saverId);
    const afterStronger = afterFailedSave(
      later,
      saveSubject(
        later,
        firstCasterId,
        membership(later, [[secondCasterId, false]]),
      ),
    );
    expect(saverHp(afterStronger)).toBe(TARGET_HP - 5 - 6);
  });

  test("when the applying casting ends, the other casting applies again", () => {
    const { state } = castings(CWB_5, CWB_4);
    expectRefused(state, inBoth(state, secondCasterId), OUTRANKED);
    const strongerEnded = breakBattleConcentration(state, firstCasterId);
    expect(
      strongerEnded.combatants
        .get(firstCasterId)
        ?.activeEffects.some(({ kind }) => kind === "persistentAreaSaveDamage"),
    ).toBe(false);
    const after = afterFailedSave(
      strongerEnded,
      saveSubject(strongerEnded, secondCasterId),
    );
    expect(saverHp(after)).toBe(TARGET_HP - 5);
    // Facts the table gave before the casting ended say nothing any more.
    const afterStaleFacts = afterFailedSave(
      strongerEnded,
      saveSubject(
        strongerEnded,
        secondCasterId,
        membership(state, [[firstCasterId, true]]),
      ),
    );
    expect(saverHp(afterStaleFacts)).toBe(TARGET_HP - 5);
    // A ref no creature of the battle ever allocated is still refused.
    const [stale] = membership(state, [[firstCasterId, true]]);
    if (stale === undefined) throw new Error("Expected the stale fact.");
    expectRefused(
      strongerEnded,
      saveSubject(strongerEnded, secondCasterId, [
        { ...stale, effectRef: forgedEffectRef(stale.effectRef) },
      ]),
      /isn't another casting of this spell/,
    );
  });

  test("the membership facts survive a retained and restored save", () => {
    const { session, state } = castings(CWB_5, CWB_4);
    const subject = secondAgainstFirst(state, FOG);
    const asked = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest({ ...session, state }),
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    const pending = transactionNextAnswerForTest(asked);
    const retained = retainBattleRuntimeContinuation(
      pending.session,
      pending.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    const saveFill = singleTargetSavingThrowOutcomeFill(
      transactionHoleForTest(asked, "savingThrowOutcome"),
      saverId,
      false,
    );
    const damage = settleBattleRuntimeTransaction({
      ...restored.success,
      operation: { kind: "ordinarySubject", subject, fills: [saveFill] },
    });
    if (damage.tag === "invalid") throw new Error(damage.resolution.message);
    const resolved = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(damage),
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          damageRollFillWithGroups(
            transactionHoleForTest(damage, "rolledDice"),
            [[1, 1, 1, 1, 1]],
          ),
        ],
      },
    });
    if (resolved.tag !== "settled") {
      throw new Error(
        resolved.tag === "invalid" ? resolved.resolution.message : resolved.tag,
      );
    }
    expect(saverHp(resolved.session.state)).toBe(TARGET_HP - 5);
  });
});
