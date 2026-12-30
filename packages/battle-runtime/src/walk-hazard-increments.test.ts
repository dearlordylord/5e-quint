// A walk through an area that hurts for every 5 feet.
//
// "When a creature moves into or within the area, it takes 2d4 Piercing damage
// for every 5 feet it travels" (SRD 5.2.1 spells.md:5145). No project ruling joins
// the rolls of one walk, so the numbers here, written before the repair, follow
// the text:
//
// - Each 5 feet in the area is its own 2d4, dealt when those feet are travelled
//   and before the next ones. Each is its own damage: it meets Temporary Hit
//   Points, a Concentration save, a drop to 0 and a Reaction "immediately after
//   its trigger" (playing-the-game.md:697) by itself.
// - "you deduct the distance of each part of your move from it until it is used up
//   or until you are done moving" (playing-the-game.md:943). The feet travelled
//   are paid; feet that are never travelled cost nothing.
// - The rest of the walk is made only if it still fits, as after an Opportunity
//   Attack (ASSUMPTIONS A160, A190). A creature that dropped, or whose Speed no
//   longer pays for all the rest, stops where it is.
// - "The area becomes Difficult Terrain for the duration" (spells.md:5145). When
//   the spell ends on the way, the rest hurts nobody and is ordinary ground.
// - The table says how far the path goes in each area, and not where. Damage
//   counts from the path's first feet in an area's Difficult Terrain, area by area
//   in the order it lists them. Fewer than 5 feet deal none.
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { d20Roll, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  attackDamageDispositionFill,
  battleId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  heightenedStepOfTheWindCarryFillsForTest,
  monksFocusResource,
  movementFill,
  resource,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testMovementPath,
  unitFeatureDecisionFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  huntTable,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  battleAreaId,
  battleLineDirectionId,
  battleTablePositionId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleFill,
} from "./battle-state-execution.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  directedMoveDirectionChoiceFill,
  executeCompelledFleeMovementFill,
  executeDirectedMoveMovementFill,
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const E = combatantId("E");
const rayOfFrost = spells([], 1, ["ray_of_frost"]);
const moveOf = (actorId: CombatantId) =>
  ({ tag: "runtimeCommand", actorId, command: "move" }) as const;

/** The feet of the path in the spikes of each of these casters, in order. */
type InSpikesOf = readonly (readonly [CombatantId, number])[];
type Segment = Parameters<typeof testMovementPath>[0];
const outside = (distanceFeet: number): Segment => ({ distanceFeet });
const inside = (distanceFeet: number): Segment => ({
  distanceFeet,
  difficultTerrain: "areaDifficultTerrain",
});

/** The spikes of each caster, up before anybody's walk. */
const spikesOf = (t: HuntTable, ...casters: readonly CombatantId[]) => {
  for (const caster of casters) {
    t.cast("spike_growth");
    t.answer(
      spikeGrowthAreaFill(
        t.hole("spellAreaChoice"),
        battleAreaId(`spikes of ${caster}`),
      ),
    );
  }
};
const druid = (id: CombatantId, initiative: number, more: Traits = {}) =>
  person(id, initiative, 40, { ...spells(["spike_growth"], 2), ...more });

/** The question's own request, with the feet in each area that is crossed. */
const crossing = (t: HuntTable, inSpikes: InSpikesOf) => {
  const request = t
    .hole("movement")
    .factRequests.find(({ kind }) => kind === "areaDifficultTerrain");
  if (request?.kind !== "areaDifficultTerrain")
    throw new Error("Expected the question about the spikes.");
  const sources = inSpikes.map(([caster, feet]) => {
    const source = request.sources.find(
      ({ sourceCombatantId }) => sourceCombatantId === caster,
    );
    if (source?.kind !== "areaMovementDistanceDamage")
      throw new Error(`Expected the spikes of ${caster}.`);
    return {
      ...source,
      kind: source.kind,
      damageDistanceFeet: movementFeet(feet),
    };
  });
  return { ...request, sources };
};

const pathThrough = (
  t: HuntTable,
  inSpikes: InSpikesOf,
  path: readonly [Segment, ...Segment[]],
  leaves: readonly CombatantId[] = [],
) =>
  movementFill(t.hole("movement"), {
    path: testMovementPath(...path),
    provokedOpportunityAttacks: leaves.map((reactorId) => ({
      reactorId,
      distanceFeet: movementFeet(5),
    })),
    areaDifficultTerrain: crossing(t, inSpikes),
  });

/** Walks this path, `feet` of it all in D's spikes if nothing else is said. */
const walks = (
  t: HuntTable,
  actorId: CombatantId,
  feet: number,
  options: {
    readonly inSpikes?: InSpikesOf;
    readonly path?: readonly [Segment, ...Segment[]];
    readonly leaves?: readonly CombatantId[];
  } = {},
) => {
  t.begin(moveOf(actorId));
  t.answer(
    pathThrough(
      t,
      options.inSpikes ?? [[D, feet]],
      options.path ?? [inside(feet)],
      options.leaves,
    ),
  );
};

/** The roll that is asked: whom it hurts, whose spikes, and what is rolled. */
const roll = (t: HuntTable) => {
  const hole = t.hole("rolledDice");
  if (!("areaMovementDistanceDamage" in hole))
    throw new Error("Expected the spikes' dice.");
  const { targetId, sourceCombatantId, distanceFeet, damage } =
    hole.areaMovementDistanceDamage;
  return {
    hurts: targetId,
    from: sourceCombatantId,
    feet: Number(distanceFeet),
    dice: `${damage.expr.dice}d${damage.expr.dieSize}`,
  };
};
const fiveFeet = (hurts: CombatantId = A, from: CombatantId = D) => ({
  hurts,
  from,
  feet: 5,
  dice: "2d4",
});

/** Asked for the 2d4 of the next 5 feet, and nothing else. */
const hurts = (
  t: HuntTable,
  dice: readonly [number, number],
  expected = fiveFeet(),
) => {
  expect(t.asks()).toBe("rolledDice");
  expect(roll(t)).toEqual(expected);
  t.damage(dice);
};

/** Nobody is asked any more: Hit Points, feet paid, movements told. */
const over = (t: HuntTable, id: CombatantId = A) => {
  expect(t.asks()).toBe("nothing");
  return {
    hp: t.hp(id),
    spent: t.feetSpent(id),
    moved: t.moves().map(({ feet }) => feet),
  };
};
const isDying = (t: HuntTable, id: CombatantId = A) =>
  expect(t.creature(id).zeroHpLifecycle).toMatchObject({
    deathSaves: { tag: "dying" },
  });

const among = (
  saved: boolean,
  ...combatants: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) =>
  huntTable(
    startBattleSessionRight({ battleId: battleId("walk-hazard"), combatants }),
    saved,
  );

/** D's spikes stand and it is A's turn. */
const spiked = (
  saved: boolean,
  hitPoints = 40,
  more: Traits = {},
  ...others: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) => {
  const t = among(
    saved,
    druid(D, 50),
    person(A, 30, hitPoints, more),
    ...others,
  );
  spikesOf(t, D);
  t.endTurn(D);
  return t;
};

/** C holds a Ray of Frost for the next damage, then it is A's turn. */
const rayHeld = (
  saved: boolean,
  hitPoints = 40,
  more: Traits = {},
  ...others: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) => {
  const t = among(
    saved,
    druid(D, 50),
    person(C, 40, 20, rayOfFrost),
    person(A, 30, hitPoints, more),
    ...others,
  );
  spikesOf(t, D);
  t.endTurn(D);
  t.cast("ray_of_frost", "ready", "afterDamage");
  t.endTurn(C);
  return t;
};
const RAY_OFFER = `afterDamage? ${C}:releaseReadiedSpell`;
/** C's Ray hits A for 5 and takes 10 feet of its Speed. */
const frosted = (t: HuntTable) => {
  expect(t.asks()).toBe(RAY_OFFER);
  t.take(C, "releaseReadiedSpell");
  t.spellTarget(C, A);
  t.roll(18);
  t.damage([5]);
};

describe.each(PLAYS)("%s", (_play, saved) => {
  test.each([
    [5, [[1, 2]], { hp: 37, spent: 10, moved: [10] }],
    [
      10,
      [
        [1, 2],
        [2, 2],
      ],
      { hp: 33, spent: 20, moved: [20] },
    ],
    [
      15,
      [
        [1, 2],
        [2, 2],
        [3, 4],
      ],
      { hp: 26, spent: 30, moved: [30] },
    ],
    // The last 2 feet are no 5 feet.
    [
      12,
      [
        [1, 2],
        [2, 2],
      ],
      { hp: 33, spent: 24, moved: [24] },
    ],
    [4, [], { hp: 40, spent: 8, moved: [8] }],
  ] as const)("%i feet roll 2d4 for each 5 of them", (feet, dice, expected) => {
    const t = spiked(saved);
    walks(t, A, feet);
    for (const each of dice) hurts(t, each);
    expect(over(t)).toEqual(expected);
  });

  test("a creature that drops after 5 feet stops there, dying and not dead", () => {
    const t = spiked(saved, 8, { currentHp: 3 });
    walks(t, A, 15);
    hurts(t, [2, 2]);
    expect(over(t)).toEqual({ hp: 0, spent: 10, moved: [10] });
    isDying(t);
  });

  test("what 5 feet deal can still kill outright", () => {
    // playing-the-game.md, "Instant Death": the 7 left over reach the maximum of 7.
    const t = spiked(saved, 7, { currentHp: 1 });
    walks(t, A, 15);
    hurts(t, [4, 4]);
    expect(over(t)).toEqual({ hp: 0, spent: 10, moved: [10] });
    expect(t.creature(A).zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dead" },
    });
  });

  test("feet outside the spikes are paid where the path has them", () => {
    const t = spiked(saved, 8, { currentHp: 5 });
    walks(t, A, 15, {
      inSpikes: [[D, 10]],
      path: [outside(5), inside(10), outside(5)],
    });
    hurts(t, [2, 2]);
    hurts(t, [2, 2]);
    // 5, then 2 x 10; the last 5 feet are never walked.
    expect(over(t)).toEqual({ hp: 0, spent: 25, moved: [25] });
    isDying(t);
  });

  test("Temporary Hit Points go with the first 5 feet", () => {
    const t = spiked(saved, 40, { tempHp: 5 });
    walks(t, A, 10);
    hurts(t, [2, 2]);
    hurts(t, [2, 2]);
    expect(Number(t.creature(A).tempHp)).toBe(0);
    expect(over(t)).toEqual({ hp: 37, spent: 20, moved: [20] });
  });

  test("a druid that loses its spikes after 5 feet walks on unhurt over plain ground", () => {
    const t = among(saved, druid(D, 50), person(A, 30, 40));
    spikesOf(t, D);
    walks(t, D, 15);
    hurts(t, [2, 2], fiveFeet(D));
    expect(t.asks()).toBe("concentrationSavingThrow");
    t.keepsConcentration(false);
    expect(over(t, D)).toEqual({ hp: 36, spent: 20, moved: [20] });
  });

  test("a druid that keeps its spikes once and then loses them", () => {
    const t = among(saved, druid(D, 50), person(A, 30, 40));
    spikesOf(t, D);
    walks(t, D, 15);
    hurts(t, [4, 4], fiveFeet(D));
    // rules-glossary.md:457: 10 or half the damage. Half of 8 + 8 + 8 would be 12.
    expect(t.hole("concentrationSavingThrow")).toMatchObject({ dc: 10 });
    t.keepsConcentration(true);
    hurts(t, [2, 2], fiveFeet(D));
    t.keepsConcentration(false);
    expect(over(t, D)).toEqual({ hp: 28, spent: 25, moved: [25] });
  });

  test("Relentless Endurance answers the 5 feet that drop the Orc", () => {
    const unit = unitLibrary.requireUnit("orc_relentless_endurance");
    const t = spiked(saved, 8, {
      currentHp: 5,
      resources: [{ unit }],
      characterUnitRefs: [supportedBattleUnitRef(unit)],
    });
    walks(t, A, 15);
    hurts(t, [2, 2]);
    hurts(t, [2, 2]);
    const asked = t.hole("attackDamageDisposition");
    const endures = asked.choices.find(
      ({ kind }) => kind === "zeroHitPointReplacement",
    );
    if (endures === undefined) throw new Error("Expected the Orc's trait.");
    t.answer(attackDamageDispositionFill(asked, endures));
    // It has 1 Hit Point and walks on. The trait is used.
    hurts(t, [2, 2]);
    expect(over(t)).toEqual({ hp: 0, spent: 30, moved: [30] });
    isDying(t);
  });

  test("a Reaction is offered after each 5 feet", () => {
    const t = rayHeld(saved);
    walks(t, A, 10);
    hurts(t, [2, 2]);
    expect(t.asks()).toBe(RAY_OFFER);
    expect({ hp: t.hp(A), spent: t.feetSpent(A) }).toEqual({
      hp: 36,
      spent: 10,
    });
    t.pass(C);
    hurts(t, [2, 2]);
    expect(t.asks()).toBe(RAY_OFFER);
    expect({ hp: t.hp(A), spent: t.feetSpent(A) }).toEqual({
      hp: 32,
      spent: 20,
    });
    t.pass(C);
    expect(over(t)).toEqual({ hp: 32, spent: 20, moved: [20] });
  });

  test("a readied Ray after the first 5 feet makes the rest impossible", () => {
    const t = rayHeld(saved);
    walks(t, A, 15);
    hurts(t, [2, 2]);
    frosted(t);
    // Speed 20, 10 spent: the other 10 feet cost 20.
    expect(over(t)).toEqual({ hp: 31, spent: 10, moved: [10] });
    // What is left is A's to walk.
    walks(t, A, 5);
    hurts(t, [1, 1]);
    expect(over(t)).toEqual({ hp: 29, spent: 20, moved: [10] });
  });

  test("a readied Ray leaves just enough for the rest", () => {
    const t = rayHeld(saved);
    walks(t, A, 10);
    hurts(t, [2, 2]);
    frosted(t);
    hurts(t, [2, 2]);
    expect(over(t)).toEqual({ hp: 27, spent: 20, moved: [20] });
  });

  test("a readied Ray that drops the mover between two rolls ends the walk", () => {
    const t = rayHeld(saved, 8);
    walks(t, A, 10);
    hurts(t, [2, 2]);
    frosted(t);
    expect(over(t)).toEqual({ hp: 0, spent: 10, moved: [10] });
    isDying(t);
  });

  test("a Reaction comes before the feet outside the spikes", () => {
    const t = rayHeld(saved);
    walks(t, A, 5, { path: [inside(5), outside(20)] });
    hurts(t, [2, 2]);
    expect(t.feetSpent(A)).toBe(10);
    frosted(t);
    expect(over(t)).toEqual({ hp: 31, spent: 10, moved: [10] });
  });

  test("two areas in one walk hurt one after the other, with a Reaction between", () => {
    const t = among(
      saved,
      druid(D, 60),
      druid(E, 50),
      person(C, 40, 20, rayOfFrost),
      person(A, 30, 40),
    );
    spikesOf(t, D);
    t.endTurn(D);
    spikesOf(t, E);
    t.endTurn(E);
    t.cast("ray_of_frost", "ready", "afterDamage");
    t.endTurn(C);
    walks(t, A, 10, {
      inSpikes: [
        [E, 5],
        [D, 5],
      ],
      path: [inside(5), inside(5)],
    });
    hurts(t, [2, 2], fiveFeet(A, E));
    frosted(t);
    hurts(t, [1, 2], fiveFeet(A, D));
    expect(over(t)).toEqual({ hp: 28, spent: 20, moved: [20] });
  });

  test("the same 5 feet in two areas hurt once", () => {
    // spells.md:254: "the effects of the same spell cast multiple times don't
    // combine".
    const t = among(saved, druid(D, 60), druid(E, 50), person(A, 30, 40));
    spikesOf(t, D);
    t.endTurn(D);
    spikesOf(t, E);
    t.endTurn(E);
    t.begin(moveOf(A));
    const both = pathThrough(
      t,
      [
        [D, 5],
        [E, 5],
      ],
      [inside(5)],
    );
    expect(
      t.refusal({
        kind: "ordinarySubject",
        subject: t.holes().replaySubject,
        fills: [both],
      }),
    ).toMatch(/cannot exceed/);
    t.answer(pathThrough(t, [[E, 5]], [inside(5)]));
    hurts(t, [2, 2], fiveFeet(A, E));
    expect(over(t)).toEqual({ hp: 36, spent: 10, moved: [10] });
  });

  test("an Opportunity Attack comes before the first 5 feet", () => {
    const t = spiked(saved, 40, {}, person(B, 20, 20, longsword));
    walks(t, A, 10, { leaves: [B] });
    t.take(B, "opportunityAttack");
    t.roll(18);
    t.damage([5]);
    expect({ hp: t.hp(A), spent: t.feetSpent(A) }).toEqual({
      hp: 32,
      spent: 0,
    });
    hurts(t, [2, 2]);
    hurts(t, [2, 2]);
    expect(over(t)).toEqual({ hp: 24, spent: 20, moved: [20] });
  });

  // classes.md:5228: a Monk of level 10 moves a willing creature with it. Each of
  // the two takes its own damage for the same 5 feet, the Monk first.
  const monk = (hitPoints: number): Traits => {
    const focus = monksFocusResource({ usesRemaining: 10 });
    return {
      currentHp: hitPoints,
      classLevels: [{ className: "monk", level: 10 }],
      resources: [focus],
      characterUnitRefs: [supportedBattleUnitRef(focus.unit)],
    };
  };
  /** The Monk A takes B along through these areas. */
  const carriesB = (
    t: HuntTable,
    feet: number,
    areas: { readonly monk: InSpikesOf; readonly carried: InSpikesOf },
  ) => {
    const wind = t
      .acts()
      .find(
        ({ subject }) =>
          subject.tag === "monkFocusOption" &&
          subject.option === "stepOfTheWind" &&
          subject.mode === "focusDisengageDash" &&
          subject.speedKind === "walk",
      )?.subject;
    if (wind?.tag !== "monkFocusOption")
      throw new Error("Expected the Step of the Wind.");
    t.begin(
      wind,
      ...heightenedStepOfTheWindCarryFillsForTest(
        { state: t.state(), subject: wind },
        B,
      ),
    );
    t.begin(moveOf(A));
    const [source, ...more] = crossing(t, areas.carried).sources;
    if (source === undefined) throw new Error("Expected the spikes.");
    const fill = pathThrough(t, areas.monk, [inside(feet)]);
    if (fill.value.brutalStrikeForcefulBlow !== undefined)
      throw new Error("Expected an ordinary Move.");
    t.answer({
      ...fill,
      value: {
        ...fill.value,
        carriedCreaturePlacement: {
          combatantId: B,
          sourceProcedureRef: wind.procedureRef,
          destinationId: battleTablePositionId("beside the Monk"),
          areaCrossing: {
            kind: "movementDistanceDamage",
            sources: [source, ...more],
          },
        },
      },
    });
  };

  test.each([
    [
      40,
      [
        [A, 2],
        [B, 1],
        [A, 2],
        [B, 1],
      ],
      { monk: 32, carried: 36, spent: 20, moved: [20] },
    ],
    // B travelled the 5 feet that dropped A, and no more.
    [
      4,
      [
        [A, 2],
        [B, 1],
      ],
      { monk: 0, carried: 38, spent: 10, moved: [10] },
    ],
  ] as const)(
    "a Monk with %i Hit Points and the creature it takes along",
    (hitPoints, rolls, expected) => {
      const t = spiked(saved, 40, monk(hitPoints), person(B, 20, 40));
      carriesB(t, 10, { monk: [[D, 10]], carried: [[D, 10]] });
      for (const [id, die] of rolls) hurts(t, [die, die], fiveFeet(id));
      const { hp, ...paid } = over(t);
      expect({ monk: hp, carried: t.hp(B), ...paid }).toEqual(expected);
      expect(t.feetSpent(B)).toBe(0);
    },
  );

  test("two areas that hurt at the same foot ask two questions", () => {
    const t = among(
      saved,
      druid(D, 60),
      druid(E, 50),
      person(A, 30, 40, monk(40)),
      person(B, 20, 40),
    );
    spikesOf(t, D);
    t.endTurn(D);
    spikesOf(t, E);
    t.endTurn(E);
    carriesB(t, 5, { monk: [[D, 5]], carried: [[E, 5]] });
    const first = t.hole("rolledDice").holeId;
    hurts(t, [2, 2], fiveFeet(A, D));
    expect(t.hole("rolledDice").holeId).not.toBe(first);
    hurts(t, [1, 1], fiveFeet(B, E));
    expect(t.hp(B)).toBe(38);
    expect(over(t)).toEqual({ hp: 36, spent: 10, moved: [10] });
  });

  // A Move that goes on after a Reaction is sent all its answers again. It drops
  // the ones that its walked feet have used, and no other.
  describe("the answers of the feet already walked", () => {
    const send = (t: HuntTable, ...fills: readonly BattleFill[]) =>
      t.refusal({
        kind: "ordinarySubject",
        subject: t.holes().replaySubject,
        fills,
      });
    const dice = (t: HuntTable, first: number, second: number) =>
      damageRollFillWithGroups(t.hole("rolledDice"), [[first, second]]);

    const inspirationOfD = (t: HuntTable) => {
      const { origin } = t.creature(D);
      return origin.kind === "character" ? origin.heroicInspiration : undefined;
    };

    test("Heroic Inspiration on the first save is spent once", () => {
      const t = among(
        saved,
        druid(D, 50, { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }),
        person(C, 40, 20, rayOfFrost),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      walks(t, D, 10);
      hurts(t, [2, 2], fiveFeet(D));
      const save = t.hole("concentrationSavingThrow");
      const failed = {
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: d20Roll(4) },
      } as const;
      t.answer(concentrationSavingThrowFill(save, failed));
      t.answer(
        concentrationSavingThrowFill(t.hole("concentrationSavingThrow"), {
          ...failed,
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
              replacement: {
                succeeded: true,
                d20TestRoll: { tag: "single", naturalD20: d20Roll(17) },
              },
            },
          ],
        }),
      );
      expect(t.asks()).toBe(RAY_OFFER);
      expect(inspirationOfD(t)).toEqual(NO_HEROIC_INSPIRATION);
      t.pass(C);
      hurts(t, [2, 2], fiveFeet(D));
      const next = t.hole("concentrationSavingThrow");
      expect(next.holeId).not.toBe(save.holeId);
      expect(next).not.toHaveProperty("heroicInspirationRerolls");
      t.answer(concentrationSavingThrowFill(next, failed));
      expect(t.asks()).toBe(RAY_OFFER);
      t.pass(C);
      expect(over(t, D)).toEqual({ hp: 32, spent: 20, moved: [20] });
      expect(t.creature(D).concentration).toBeNull();
      expect(inspirationOfD(t)).toEqual(NO_HEROIC_INSPIRATION);
    });

    test.each([
      ["with a Reaction between", true],
      ["with nobody to react", false],
    ])("a second answer to them is refused, %s", (_between, reacts) => {
      const t = reacts ? rayHeld(saved) : spiked(saved);
      walks(t, A, 15);
      const first = dice(t, 2, 2);
      t.answer(first);
      if (reacts) t.pass(C);
      expect(t.asks()).toBe("rolledDice");
      const second = dice(t, 1, 1);
      expect(second.holeId).not.toBe(first.holeId);
      expect(send(t, first)).not.toBeNull();
      expect(send(t, first, second)).not.toBeNull();
      expect(send(t, second, first)).not.toBeNull();
      expect(send(t, second, second)).not.toBeNull();
      // Nobody was asked for a save.
      const save = {
        kind: "concentrationSavingThrow",
        holeId: holeId(`a save after ${String(first.holeId)}`),
        value: { succeeded: true, withoutRoll: true },
      } as const;
      expect(send(t, save)).not.toBeNull();
      expect(send(t, second, save)).not.toBeNull();
      expect(send(t, second)).toBeNull();
      t.answer(second);
      if (reacts) t.pass(C);
      hurts(t, [1, 1]);
      if (reacts) t.pass(C);
      expect(over(t)).toEqual({ hp: 32, spent: 30, moved: [30] });
    });
  });

  // classes.md:4832: "Whenever you activate your Second Wind with a Bonus Action,
  // you can move up to half your Speed without provoking Opportunity Attacks." The
  // Fighter orders the healing and the move (rules-glossary.md:1297). A Barbarian's
  // Fast Movement makes its Speed 40, so the shift has 20 feet for 10 in the spikes.
  //
  // The Second Wind is spent as it is activated. If it moves first, the healing is
  // still to come when it drops: what has begun goes on after its creature drops to
  // 0 Hit Points (ASSUMPTIONS A190), and its throws are "reset to zero when you
  // regain any Hit Points" (playing-the-game.md:1237). It wakes where it fell: the
  // rest of its walk ended with the drop.
  describe("Tactical Shift", () => {
    const orders = ["moveFirst", "healFirst"] as const;
    type Order = (typeof orders)[number];
    const secondWind = resource();
    const shifter = (currentHp: number): Traits => ({
      currentHp,
      classLevels: [
        { className: "fighter", level: 5 },
        { className: "barbarian", level: 5 },
      ],
      resources: [secondWind],
      characterUnitRefs: [
        "fighter_second_wind",
        "fighter_tactical_shift",
        "barbarian_fast_movement",
      ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
    });
    /** A of 40 Hit Points heals 3 + 5 and shifts 10 feet through the spikes. */
    const shifts = (currentHp: number, order: Order) => {
      const t = rayHeld(saved, 40, shifter(currentHp));
      const wind = t
        .acts()
        .find(({ subject }) => subject.tag === "unitFeature")?.subject;
      if (wind === undefined) throw new Error("Expected the Second Wind.");
      t.begin(wind);
      t.damage([3]);
      t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
      t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), order));
      t.answer(pathThrough(t, [[D, 10]], [inside(10)]));
      return t;
    };
    const usesLeft = (t: HuntTable) => {
      const { origin } = t.creature(A);
      const [pool] = origin.kind === "character" ? origin.resources : [];
      return pool;
    };
    /** Paid once, whatever came between: one use, the Bonus Action, no movement. */
    const shifted = (t: HuntTable) => {
      const fresh = usesLeft(rayHeld(saved, 40, shifter(40)));
      expect(usesLeft(t)).toMatchObject({
        usesRemaining:
          Number(fresh && "usesRemaining" in fresh ? fresh.usesRemaining : 0) -
          1,
      });
      expect(t.state().currentTurnResources.currentHasBonusAction).toBe(false);
      const { spent, ...rest } = over(t);
      expect(spent).toBe(0);
      return rest;
    };

    test.each([
      // The healing stops at the maximum of 40 when it comes first.
      ["moveFirst", 36],
      ["healFirst", 32],
    ] as const)("%s: a Reaction is offered after each 5 feet", (order, hp) => {
      const t = shifts(36, order);
      hurts(t, [2, 2]);
      expect(t.asks()).toBe(RAY_OFFER);
      expect(t.hp(A)).toBe(order === "moveFirst" ? 32 : 36);
      t.pass(C);
      hurts(t, [2, 2]);
      expect(t.asks()).toBe(RAY_OFFER);
      expect(t.hp(A)).toBe(order === "moveFirst" ? 28 : 32);
      t.pass(C);
      expect(shifted(t)).toEqual({ hp, moved: [20] });
    });

    test.each(orders)("%s: a Ray after the last 5 feet", (order) => {
      const t = shifts(20, order);
      hurts(t, [2, 2]);
      t.pass(C);
      hurts(t, [2, 2]);
      frosted(t);
      expect(shifted(t)).toEqual({ hp: 20 - 4 - 4 - 5 + 8, moved: [20] });
    });

    // Speed 30 leaves 15 feet for the shift, and all of it costs 20.
    test.each(orders)(
      "%s: a Ray after the first 5 feet makes the rest impossible",
      (order) => {
        const t = shifts(20, order);
        hurts(t, [2, 2]);
        frosted(t);
        expect(shifted(t)).toEqual({ hp: 20 - 4 - 5 + 8, moved: [10] });
      },
    );

    test("moveFirst: the first 5 feet drop the Fighter, and it heals where it fell", () => {
      const t = shifts(3, "moveFirst");
      hurts(t, [2, 2]);
      expect(t.asks()).toBe(RAY_OFFER);
      expect(t.hp(A)).toBe(0);
      t.pass(C);
      expect(shifted(t)).toEqual({ hp: 8, moved: [10] });
    });

    test.each([
      ["moveFirst", 8, 8],
      ["healFirst", 1, 0],
    ] as const)(
      "%s: a Ray that drops the Fighter ends its shift",
      (order, before, after) => {
        const t = shifts(before, order);
        hurts(t, [2, 2]);
        frosted(t);
        expect(shifted(t)).toEqual({ hp: after, moved: [10] });
        if (after === 0) isDying(t);
      },
    );
  });

  // The other walks let nobody react to the spikes, but they end the same way: the
  // table is told the feet that the creature really went. Each is 15 feet, for 30.
  describe("a walk of 15 feet that ends after 5, with its creature at 0", () => {
    const dropsAfter5Feet = (t: HuntTable) => {
      hurts(t, [2, 2]);
      if (t.asks() === "savingThrowOutcome") t.save(A, false);
      expect(t.asks()).toBe("nothing");
      expect(t.hp(A)).toBe(0);
      isDying(t);
      expect(t.moves()).toEqual([{ moverId: A, feet: 10 }]);
    };
    const commandOffered = (t: HuntTable, command: string) => {
      const act = t
        .acts()
        .find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === command,
        );
      if (act === undefined) throw new Error(`Expected ${command}.`);
      return act.subject;
    };
    const casterOf = (spellId: string, spellLevel: 3 | 4): Traits => ({
      spellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(spellId)],
        spellSlots: [{ spellLevel, count: 1 }],
      }),
    });

    test("a readied step", () => {
      const t = among(
        saved,
        druid(D, 50),
        person(A, 30, 8, { currentHp: 3 }),
        person(B, 20, 40),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.ready(A, ({ kind }) => kind === "movement");
      t.endTurn(A);
      t.trigger(B, A);
      t.take(A, "releaseReadiedMovement");
      t.answer(pathThrough(t, [[D, 15]], [inside(15)]));
      dropsAfter5Feet(t);
      expect(t.feetSpent(A)).toBe(0);
    });

    test("the flight from Fear", () => {
      const t = among(
        saved,
        druid(D, 50),
        person(E, 40, 40, casterOf("fear", 3)),
        person(A, 30, 8, { currentHp: 3 }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("fear");
      t.save(A, false, E);
      t.endTurn(E);
      t.begin(commandOffered(t, "executeCompelledFlee"));
      const fill = pathThrough(t, [[D, 15]], [inside(15)]);
      if (fill.value.brutalStrikeForcefulBlow !== undefined)
        throw new Error("Expected an ordinary route.");
      t.answer({
        ...fill,
        value: {
          ...fill.value,
          ...optionalProperty(
            "compelledFlee",
            executeCompelledFleeMovementFill(t.hole("movement"), {
              distanceFeet: 15,
              canGoNoFarther: true,
              provokedOpportunityAttacks: [],
            }).value.compelledFlee,
          ),
        },
      });
      dropsAfter5Feet(t);
      expect(t.feetSpent(A)).toBe(10);
    });

    test("the way that Compulsion names", () => {
      const north = battleLineDirectionId("north");
      const t = among(
        saved,
        druid(D, 50),
        person(E, 40, 40, casterOf("compulsion", 4)),
        person(A, 30, 8, { currentHp: 3 }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("compulsion");
      t.answer(
        spellTargetListFill(t.hole("spellTargetList"), E, "compulsion", [A]),
      );
      t.save(A);
      t.begin(commandOffered(t, "designateDirectedMove"));
      t.answer(
        directedMoveDirectionChoiceFill(
          t.hole("directedMoveDirectionChoice"),
          north,
        ),
      );
      t.endTurn(E);
      t.begin(commandOffered(t, "executeDirectedMove"));
      const fill = pathThrough(t, [[D, 15]], [inside(15)]);
      if (fill.value.brutalStrikeForcefulBlow !== undefined)
        throw new Error("Expected an ordinary route.");
      t.answer({
        ...fill,
        value: {
          ...fill.value,
          ...optionalProperty(
            "directedMove",
            executeDirectedMoveMovementFill(t.hole("movement"), {
              distanceFeet: 15,
              directionId: north,
              provokedOpportunityAttacks: [],
            }).value.directedMove,
          ),
        },
      });
      dropsAfter5Feet(t);
      expect(t.feetSpent(A)).toBe(10);
    });
  });
});
