// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// Another spell's extra damage riding on a spell attack's hit (Conjure Minor
// Elementals' on Fire Bolt) is a damage roll of that other spell: the spell
// damage roll offers a feature's modifier on it as that casting's use, apart
// from the attacking spell's own roll (ASSUMPTIONS.md A95).
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema, BattleHoleSchema } from "./index.ts";
import {
  castAnswering,
  castingsUsed,
  castMark,
  FIRE_BOLT_ID,
  markRiderBattle,
  SPELL_ATTACK_CRITICAL,
  CHARISMA_MODIFIER,
  elementalsRefOf,
  fireBoltHit,
  hpOf,
  offeredModifiers,
  RIDER_TARGET_HP,
  riderBattle,
  turnOf,
  withElementals,
  withModifiers,
} from "./spell-attack-rider-modifier.test-support.ts";
import {
  iceKnifeUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";

describe("a spell attack's rider rolls take a spell damage roll modifier as their own casting's", () => {
  test("Fire Bolt's roll and the Emanation's each take it, once per casting", () => {
    const session = riderBattle();
    const state = withElementals(session);
    const hit = fireBoltHit(session, state);
    const options = offeredModifiers(hit.damage);
    const elementalsRef = elementalsRefOf(state);
    // Fire Bolt's 2d10 is group 0, the Emanation's 2d8 group 1.
    expect(
      options.map(({ groupIndex, riderSourceProcedureRef }) => ({
        groupIndex,
        riderSourceProcedureRef,
      })),
    ).toEqual([
      { groupIndex: 0, riderSourceProcedureRef: undefined },
      { groupIndex: 1, riderSourceProcedureRef: elementalsRef },
    ]);
    const roll = damageRollFillWithGroups(hit.damage, [
      [5, 5],
      [3, 3],
    ]);
    const resolved = hit.resolve(withModifiers(roll, options));
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state)).toBe(
      RIDER_TARGET_HP - 10 - 6 - 2 * CHARISMA_MODIFIER,
    );
    // The Emanation's use is its own casting's; Fire Bolt's is Fire Bolt's.
    expect(castingsUsed(resolved.state)).toEqual([
      elementalsRef,
      hit.procedureRef,
    ]);

    // A later Fire Bolt: a new casting offers it again, the Emanation doesn't.
    const later = fireBoltHit(session, turnOf(resolved.state, spellCasterId));
    expect(
      offeredModifiers(later.damage).map(({ groupIndex }) => groupIndex),
    ).toEqual([0]);
  });

  test("only the Emanation's roll can take it when Fire Bolt's doesn't", () => {
    const session = riderBattle();
    const state = withElementals(session);
    const hit = fireBoltHit(session, state);
    const rider = offeredModifiers(hit.damage).filter(
      (option) => option.riderSourceProcedureRef !== undefined,
    );
    const resolved = hit.resolve(
      withModifiers(
        damageRollFillWithGroups(hit.damage, [
          [5, 5],
          [3, 3],
        ]),
        rider,
      ),
    );
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state)).toBe(
      RIDER_TARGET_HP - 10 - 6 - CHARISMA_MODIFIER,
    );
    expect(castingsUsed(resolved.state)).toEqual([elementalsRefOf(state)]);
  });

  test("refuses a rider choice that doesn't name its casting, or names it twice", () => {
    const session = riderBattle();
    const state = withElementals(session);
    const hit = fireBoltHit(session, state);
    const [own, rider] = offeredModifiers(hit.damage);
    const riderRef = rider?.riderSourceProcedureRef;
    if (own === undefined || rider === undefined || riderRef === undefined)
      throw new Error("Expected Fire Bolt's option and the Emanation's.");
    const roll = damageRollFillWithGroups(hit.damage, [
      [5, 5],
      [3, 3],
    ]);
    // The rider's group without its casting reads as Fire Bolt's own.
    expect(
      hit.resolve({
        ...roll,
        spellDamageRollAbilityModifiers: [
          { procedureRef: rider.procedureRef, groupIndex: rider.groupIndex },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("doesn't offer that ability modifier"),
    });
    // Fire Bolt's own group can't be claimed for the Emanation.
    expect(
      hit.resolve({
        ...roll,
        spellDamageRollAbilityModifiers: [
          {
            procedureRef: own.procedureRef,
            groupIndex: own.groupIndex,
            riderSourceProcedureRef: riderRef,
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("doesn't offer that ability modifier"),
    });
    expect(hit.resolve(withModifiers(roll, [rider, rider]))).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("only one damage roll, once"),
    });
  });

  test("offers nothing on the Emanation's roll when its type isn't the affinity's", () => {
    const session = riderBattle("cold");
    const state = withElementals(session);
    const hit = fireBoltHit(session, state);
    expect(offeredModifiers(hit.damage)).toEqual([]);
  });

  test("the hole offering a rider's modifier and the roll choosing it round-trip the codecs", () => {
    const session = riderBattle();
    const hit = fireBoltHit(session, withElementals(session));
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hit.damage),
      ),
    ).toEqual(hit.damage);
    const roll = withModifiers(
      damageRollFillWithGroups(hit.damage, [
        [5, 5],
        [3, 3],
      ]),
      offeredModifiers(hit.damage),
    );
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(roll),
      ),
    ).toEqual(roll);
  });
});

/** Each hole's offered rolls: the group and the rider casting it names. */
function offeredRolls(holes: Parameters<typeof offeredModifiers>[0][]) {
  return holes.map((hole) =>
    offeredModifiers(hole).map(({ groupIndex, riderSourceProcedureRef }) => ({
      groupIndex,
      riderSourceProcedureRef,
    })),
  );
}

describe("the rider rolls of a spell's several attack damage rolls", () => {
  test("Scorching Ray's rays offer the Emanation's modifier until one ray's rider takes it", () => {
    const session = riderBattle();
    const state = withElementals(session);
    const elementalsRef = elementalsRefOf(state);
    // The first ray's rider takes the Emanation's; the second ray's own roll
    // takes Scorching Ray's; the third has nothing left to offer.
    const { result, damageHoles, procedureRef } = castAnswering({
      session,
      state,
      spellId: scorchingRayUnitId,
      slotLevel: 2,
      damage: (hole, earlier) => {
        const roll = damageRollFillWithGroups(hole, [
          [3, 3],
          [4, 4],
        ]);
        const options = offeredModifiers(hole);
        const chosen =
          earlier.length === 0
            ? options.filter((option) => option.riderSourceProcedureRef)
            : options;
        return chosen.length === 0 ? roll : withModifiers(roll, chosen);
      },
    });
    expect(offeredRolls(damageHoles)).toEqual([
      [
        { groupIndex: 0, riderSourceProcedureRef: undefined },
        { groupIndex: 1, riderSourceProcedureRef: elementalsRef },
      ],
      [{ groupIndex: 0, riderSourceProcedureRef: undefined }],
      [],
    ]);
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    // Three rays of 2d6 + the Emanation's 2d8, and the modifier twice.
    expect(hpOf(result.state)).toBe(
      RIDER_TARGET_HP - 3 * (6 + 8) - 2 * CHARISMA_MODIFIER,
    );
    expect(castingsUsed(result.state)).toEqual([elementalsRef, procedureRef]);
  });

  test("Ice Knife's attack roll's rider takes it and leaves the spell's own for the burst", () => {
    const session = riderBattle("cold");
    const state = withElementals(session);
    const elementalsRef = elementalsRefOf(state);
    const { result, damageHoles, procedureRef } = castAnswering({
      session,
      state,
      spellId: iceKnifeUnitId,
      slotLevel: 1,
      elementalsType: "cold",
      damage: (hole, earlier) => {
        const options = offeredModifiers(hole);
        if (earlier.length > 0) {
          return withModifiers(
            damageRollFillWithGroups(hole, [[3, 3]]),
            options,
          );
        }
        return withModifiers(
          damageRollFillWithGroups(hole, [[5], [4, 4]]),
          options.filter((option) => option.riderSourceProcedureRef),
        );
      },
    });
    // The Piercing attack roll and its rider, then the Cold burst.
    expect(offeredRolls(damageHoles)).toEqual([
      [
        { groupIndex: 0, riderSourceProcedureRef: undefined },
        { groupIndex: 1, riderSourceProcedureRef: elementalsRef },
      ],
      [{ groupIndex: 0, riderSourceProcedureRef: undefined }],
    ]);
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    // 1d10 + the Emanation's 2d8, then the burst's 2d6; the modifier twice.
    expect(hpOf(result.state)).toBe(
      RIDER_TARGET_HP - (5 + 8) - 6 - 2 * CHARISMA_MODIFIER,
    );
    expect(castingsUsed(result.state)).toEqual([elementalsRef, procedureRef]);
  });
});

describe("a marked rider on a spell attack's hit", () => {
  test("Hunter's Mark's roll on a Critical Hit Fire Bolt takes the modifier once, its dice doubled but not the modifier", () => {
    const session = markRiderBattle();
    const marked = castMark(session, session.state, spellTargetId);
    const { result, damageHoles } = castAnswering({
      session,
      state: marked.state,
      spellId: FIRE_BOLT_ID,
      attackRoll: SPELL_ATTACK_CRITICAL,
      damage: (hole) =>
        withModifiers(
          // Fire Bolt's 2d10 and the mark's 1d6, doubled.
          damageRollFillWithGroups(hole, [
            [5, 5, 5, 5],
            [3, 3],
          ]),
          offeredModifiers(hole),
        ),
    });
    // Fire Bolt's Fire roll is group 0 and offers nothing; the mark's Force
    // roll is group 1.
    expect(offeredRolls(damageHoles)).toEqual([
      [{ groupIndex: 1, riderSourceProcedureRef: marked.procedureRef }],
    ]);
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(hpOf(result.state)).toBe(
      RIDER_TARGET_HP - 20 - 6 - CHARISMA_MODIFIER,
    );
    expect(castingsUsed(result.state)).toEqual([marked.procedureRef]);
  });
});
