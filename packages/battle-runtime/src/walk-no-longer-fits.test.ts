// A declared movement that a Reaction leaves too long for its creature.
//
// "On your turn, you can move a distance equal to your Speed or less" (SRD 5.2.1
// playing-the-game.md:939), and "you deduct the distance of each part of your
// move from it" (:943). Slow "can reduce its Speed by 10 feet" (equipment.md:108).
// A creature that an attack "drops, slows or knocks Prone so that it can't follow
// its route stays where it is" (ASSUMPTIONS A190), and the declared move "is
// canceled and spends no movement" (A160).
//
// So after the Reaction the movement still has to cost no more than what is
// left: Speed + Dash - feet spent for a move of the turn, the Speed for a readied
// step, half the Speed for Instinctive Pounce. The numbers here were written
// before the repair. A has Speed 30 and 40 Hit Points if nothing else is said.
import { unitId } from "@dnd/shared/game-facts";
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  battleId,
  movementFill,
  rageResource,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testLibraryWeaponAttack,
  testMovementPath,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  huntTable,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import type { BattleFill, CombatantId } from "./index.ts";
import { LANDS_ON_ROUGH_GROUND } from "./movement-question-facts.test-support.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  jumpSpellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const OA = "opportunityAttack";
const slowClub = {
  attack: testLibraryWeaponAttack("weapon_club"),
  weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
  characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
};
const rayOfFrost = spells([], 1, ["ray_of_frost"]);
const moveOf = (actorId: CombatantId) =>
  ({ tag: "runtimeCommand", actorId, command: "move" }) as const;

type Segment = Parameters<typeof testMovementPath>[0];
type Route = Extract<BattleFill, { readonly kind: "movement" }>["value"];

/** The table's answer: this one way, which leaves the reach of each of these. */
const goes = (
  t: HuntTable,
  segment: Segment,
  leaves: readonly CombatantId[],
  areaDifficultTerrain?: Route["areaDifficultTerrain"],
) => t.answer(route(t, segment, leaves, areaDifficultTerrain));

const route = (
  t: HuntTable,
  segment: Segment,
  leaves: readonly CombatantId[],
  areaDifficultTerrain?: Route["areaDifficultTerrain"],
) =>
  movementFill(t.hole("movement"), {
    path: testMovementPath(segment),
    provokedOpportunityAttacks: leaves.map((reactorId) => ({
      reactorId,
      distanceFeet: movementFeet(5),
    })),
    ...optionalProperty("areaDifficultTerrain", areaDifficultTerrain),
  });

/** The attacker's Club hits for 3 + 3 and its Slow is used. */
const slows = (t: HuntTable, attackerId: CombatantId = B) => {
  t.take(attackerId, OA);
  t.roll(18);
  t.damage([3]);
  const { holeId } = t.hole("triggeredUseDecision");
  t.answer({ kind: "triggeredUseDecision", holeId, value: "use" });
};

/** The feet that the creature can still walk on this turn. */
const feetLeft = (t: HuntTable, actorId: CombatantId): number => {
  const hole = t
    .acts()
    .find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "move",
    )
    ?.initialHoles.find(({ kind }) => kind === "movement");
  return hole?.kind === "movement" && hole.actorId === actorId
    ? Number(hole.movementBudgetFeet)
    : 0;
};

/** What is over once nobody is asked: feet spent, feet left, movements told. */
const outcome = (t: HuntTable, id: CombatantId = A) => {
  expect(t.asks()).toBe("nothing");
  return {
    spent: t.feetSpent(id),
    left: feetLeft(t, id),
    moved: t.moves().map(({ feet }) => feet),
  };
};

const dash = (t: HuntTable) =>
  t.begin({ tag: "action", actorId: A, action: "dash", speedKind: "walk" });

describe.each(PLAYS)("%s", (_play, saved) => {
  test.each([
    [30, { spent: 0, left: 20, moved: [] }],
    [25, { spent: 0, left: 20, moved: [] }],
    [20, { spent: 20, left: 0, moved: [20] }],
    [10, { spent: 10, left: 10, moved: [10] }],
  ])("Slow leaves a Speed of 20 for a walk of %i feet", (feet, expected) => {
    const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
    t.walk(A, feet, B);
    slows(t);
    expect(t.hp(A)).toBe(34);
    expect(outcome(t)).toEqual(expected);
  });

  test("a stopped walker walks the 20 feet it has, dashes, and ends its turn", () => {
    const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
    t.walk(A, 30, B);
    slows(t);
    // B's Reaction is spent, so the walk that A declares now is safe.
    t.walk(A, 20);
    expect(outcome(t)).toEqual({ spent: 20, left: 0, moved: [20] });
    // rules-glossary.md:666: "The increase equals your Speed after applying any
    // modifiers."
    dash(t);
    expect(feetLeft(t, A)).toBe(20);
    t.walk(A, 20);
    expect(outcome(t)).toEqual({ spent: 40, left: 0, moved: [20] });
    t.endTurn(A);
  });

  test.each([
    [30, { spent: 0, left: 20, moved: [] }],
    [20, { spent: 20, left: 0, moved: [20] }],
  ])(
    "a Ray of Frost held for the Opportunity Attack's hit slows a walk of %i feet",
    (feet, expected) => {
      const t = battleOf(
        saved,
        person(C, 50, 20, rayOfFrost),
        person(A, 30, 40),
        person(B, 20, 20, longsword),
      );
      t.cast("ray_of_frost", "ready", "attackHit");
      t.endTurn(C);
      t.walk(A, feet, B);
      t.take(B, OA);
      t.roll(18);
      t.take(C, "releaseReadiedSpell");
      t.spellTarget(C, A);
      t.roll(18);
      t.damage([6]);
      t.damage([5]);
      expect(t.hp(A)).toBe(40 - 6 - 8);
      expect(outcome(t)).toEqual(expected);
    },
  );

  test.each([
    [20, { spent: 10, left: 10, moved: [] }],
    [10, { spent: 20, left: 0, moved: [10] }],
  ])(
    "10 feet walked earlier count against the lowered Speed: %i feet more",
    (feet, expected) => {
      const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
      t.walk(A, 10);
      t.walk(A, feet, B);
      slows(t);
      expect(outcome(t)).toEqual(expected);
    },
  );

  // The Dash gave 30 feet when it was taken, so 20 + 30 are left of 60.
  test.each([
    [60, { spent: 0, left: 50, moved: [] }],
    [50, { spent: 50, left: 0, moved: [50] }],
  ])("after a Dash, a walk of %i feet", (feet, expected) => {
    const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
    dash(t);
    t.walk(A, feet, B);
    slows(t);
    expect(outcome(t)).toEqual(expected);
  });

  // Each foot costs 2, so 15 feet are shorter than the Speed of 20 and don't fit.
  test.each([
    ["Difficult Terrain", 15, { spent: 0, left: 20, moved: [] }],
    ["Difficult Terrain", 10, { spent: 20, left: 0, moved: [20] }],
    ["a crawl", 15, { spent: 0, left: 20, moved: [] }],
    ["a crawl", 10, { spent: 20, left: 0, moved: [20] }],
    ["a dragged creature", 15, { spent: 0, left: 20, moved: [] }],
    ["a dragged creature", 10, { spent: 20, left: 0, moved: [20] }],
  ])("the cost of %s counts over %i feet", (kind, distanceFeet, expected) => {
    const t = huntTable(
      startBattleSessionRight({
        battleId: battleId("walk-no-longer-fits"),
        combatants: [
          person(A, 30, 40),
          person(B, 20, 20, slowClub),
          person(D, 10, 20),
        ],
        initialHandGrapples: [
          { grapplerId: A, targetId: D, escapeDc: difficultyClass(15) },
        ],
      }),
      saved,
    );
    t.begin(moveOf(A));
    goes(
      t,
      {
        distanceFeet,
        ...(kind === "Difficult Terrain"
          ? { difficultTerrain: "tableTerrain" }
          : kind === "a crawl"
            ? { activity: "crawling" }
            : { draggedGrappledTargetIds: [D] }),
      },
      [B],
    );
    slows(t);
    expect(outcome(t)).toEqual(expected);
    // Moved or not, the grappler still holds the creature that it drags.
    if (kind === "a dragged creature")
      expect(t.state().grapples.length).toBe(1);
  });

  // spells.md:3433: "Once on each of its turns until the spell ends, that creature
  // can jump up to 30 feet by spending 10 feet of movement."
  test.each([
    ["10 feet are left, so A jumps", 10, { spent: 20, left: 0, moved: [10] }],
    ["5 feet are left, so A stays", 15, { spent: 15, left: 5, moved: [] }],
  ])("the Jump spell's jump: %s", (_what, walked, expected) => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["jump"])),
      person(B, 20, 20, slowClub),
    );
    const jump = () =>
      t
        .acts()
        .find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "fixedCostMovementReplacement",
        );
    t.cast("jump");
    t.answer(
      jumpSpellTargetListFill(t.hole("spellTargetList"), A, "jump", [A]),
    );
    t.walk(A, walked);
    const offered = jump();
    if (offered === undefined) throw new Error("Expected the jump.");
    t.begin(offered.subject);
    const landing = t
      .hole("movement")
      .factRequests.find(({ kind }) => kind === "fixedCostMovementReplacement");
    if (landing?.kind !== "fixedCostMovementReplacement")
      throw new Error("Expected the question how the jump lands.");
    const { value, ...fill } = route(t, { distanceFeet: 30 }, [B]);
    t.answer({
      ...fill,
      value: {
        speedKind: value.speedKind,
        path: value.path,
        provokedOpportunityAttacks: value.provokedOpportunityAttacks,
        fixedCostMovementReplacement: {
          kind: landing.kind,
          landing: LANDS_ON_ROUGH_GROUND,
        },
      },
    });
    slows(t);
    expect(outcome(t)).toEqual(expected);
    // A jump that wasn't made spent nothing, so it is still A's to make.
    dash(t);
    expect(jump() !== undefined).toBe(expected.moved.length === 0);
  });

  test("the second Opportunity Attack still comes at a walk that no longer fits", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40),
      person(B, 20, 20, slowClub),
      person(C, 10, 20, longsword),
    );
    t.walk(A, 30, B, C);
    slows(t);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(18);
    t.damage([5]);
    expect(t.hp(A)).toBe(40 - 6 - 8);
    expect(outcome(t)).toEqual({ spent: 0, left: 20, moved: [] });
  });

  test("Slow from two attackers takes 10 feet, so 20 feet are still walked", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40),
      person(B, 20, 20, slowClub),
      person(C, 10, 20, slowClub),
    );
    t.walk(A, 20, B, C);
    slows(t, B);
    slows(t, C);
    expect(outcome(t)).toEqual({ spent: 20, left: 0, moved: [20] });
  });

  // Spike Growth's ground is Difficult Terrain, and each 5 feet deal 2d4.
  test.each([
    [15, { spent: 0, left: 20, moved: [] }, 34],
    [10, { spent: 20, left: 0, moved: [20] }, 34 - 8],
  ])(
    "a walk of %i feet through Spike Growth deals its damage only when it is made",
    (feet, expected, hitPoints) => {
      const t = battleOf(
        saved,
        person(D, 50, 20, spells(["spike_growth"], 2)),
        person(A, 30, 40),
        person(B, 20, 20, slowClub),
      );
      t.cast("spike_growth");
      t.answer(spikeGrowthAreaFill(t.hole("spellAreaChoice")));
      t.endTurn(D);
      t.begin(moveOf(A));
      const asked = t
        .hole("movement")
        .factRequests.find(({ kind }) => kind === "areaDifficultTerrain");
      if (asked?.kind !== "areaDifficultTerrain")
        throw new Error("Expected the question about the spikes.");
      const [spikes] = asked.sources;
      if (spikes.kind !== "areaMovementDistanceDamage")
        throw new Error("Expected Spike Growth's area.");
      goes(
        t,
        { distanceFeet: feet, difficultTerrain: "areaDifficultTerrain" },
        [B],
        {
          ...asked,
          sources: [
            {
              ...spikes,
              kind: spikes.kind,
              damageDistanceFeet: movementFeet(feet),
            },
          ],
        },
      );
      slows(t);
      if (expected.moved.length > 0) {
        t.damage([2, 2]);
        t.damage([2, 2]);
      }
      expect(outcome(t)).toEqual(expected);
      expect(t.hp(A)).toBe(hitPoints);
    },
  );

  // rules-glossary.md:1203: "you choose to move up to your Speed in response".
  // What B walked on its own turn doesn't count, and the step spends nothing.
  test.each([
    [30, []],
    [20, [20]],
  ])(
    "a readied step of %i feet is taken only as far as the Speed allows",
    (feet, moved) => {
      const t = battleOf(saved, person(B, 40, 40), person(A, 30, 40, slowClub));
      t.walk(B, 20);
      t.ready(B, ({ kind }) => kind === "movement");
      t.endTurn(B);
      t.walk(A, 5);
      t.trigger(A, B);
      t.take(B, "releaseReadiedMovement");
      t.go(feet, A);
      slows(t, A);
      expect(t.asks()).toBe("nothing");
      expect(t.moves()).toEqual(
        moved.map((cost) => ({ moverId: B, feet: cost })),
      );
      // Made or not, B took its Reaction, and A's turn goes on.
      expect(t.creature(B).reactionAvailable).toBe(false);
      expect(t.state().readiedResponses.size).toBe(0);
      t.walk(A, 25);
      expect(outcome(t)).toEqual({ spent: 30, left: 0, moved: [25] });
    },
  );

  // classes.md:304: "you can move up to half your Speed." Speed 40 becomes 30.
  test.each([
    [20, []],
    [15, [15]],
  ])(
    "Instinctive Pounce moves %i feet only within half the lowered Speed",
    (feet, moved) => {
      const t = battleOf(
        saved,
        person(A, 30, 40, {
          classLevels: [{ className: "barbarian", level: 7 }],
          resources: [rageResource()],
          characterUnitRefs: [
            "barbarian_fast_movement",
            "barbarian_instinctive_pounce",
          ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
        }),
        person(B, 20, 20, slowClub),
      );
      const rage = t
        .acts()
        .find(({ subject }) => subject.tag === "unitFeature");
      if (rage === undefined) throw new Error("Expected Rage.");
      t.begin(rage.subject);
      t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
      t.go(feet, B);
      slows(t);
      expect(outcome(t)).toEqual({ spent: 0, left: 30, moved });
      // Rage has begun, whether A moved or not.
      expect(t.creature(A).activeOngoingFeatureOccurrences.size).toBe(1);
    },
  );
});
