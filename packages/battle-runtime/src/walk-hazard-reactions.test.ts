// Who may answer the spikes of Spike Growth, whatever kind of walk goes through
// them.
//
// Every walk here goes "into or within the area" and "takes 2d4 Piercing damage
// for every 5 feet it travels" (SRD 5.2.1 spells.md:5145), and "a Reaction takes
// place immediately after its trigger" (playing-the-game.md:697). Neither sentence
// asks why the creature walks, so each 5 feet end like those of an ordinary Move
// (walk-hazard-increments.test.ts): the damage, then who answers it, then the next
// feet if they still can be walked. The numbers were written before the repair:
//
// - A walk that a rule caps by the whole Speed stops once all its feet, walked and
//   still to walk, no longer fit the Speed that is left. A readied step goes "up to
//   your Speed" (rules-glossary.md:1203) and so does the one of Dissonant Whispers.
// - A creature that is stopped on the way and is still compelled is asked for a
//   new route (ASSUMPTIONS A160, A190). One that the damage frees "finishes the
//   declared route and keeps the rest of its turn" (A96).
// - What comes after the walk waits for the walk's last Reaction: the end of the
//   turn after Command's Flee (spells.md:1066), the save after Compulsion's move
//   (spells.md:1133).
// - The Jump spell's jump is paid at once, so a lower Speed doesn't stop it.
// - A creature taken along is hurt by the same feet. That is a true tie, which
//   "the person at the game table whose turn it is decides" (rules-glossary.md:1297).
//   The battle doesn't ask: the mover comes first. A Reaction to the one damage
//   can't undo the feet that the other one has already travelled.
import { describe, expect, test } from "vitest";
import {
  rageResource,
  supportedBattleUnitRef,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  A,
  B,
  C,
  D,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import { battleLineDirectionId, type CombatantId } from "./identity.ts";
import { LANDS_ON_ROUGH_GROUND } from "./movement-question-facts.test-support.ts";
import {
  directedMoveDirectionChoiceFill,
  jumpSpellTargetListFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  among,
  carriesB,
  casterOf,
  commandOffered,
  druid,
  E,
  fiveFeet,
  hurts,
  inside,
  monk,
  pathThrough,
  RAY_OFFER,
  rayOfFrost,
  spikesOf,
} from "./walk-hazard.test-support.ts";

type RouteFacts = Partial<
  Extract<BattleFill, { readonly kind: "movement" }>["value"]
>;

/** The way through D's spikes, with what the walk's own rule asks about it. */
const goesOn = (t: HuntTable, feet: number, facts: RouteFacts = {}) => {
  const fill = pathThrough(t, [[D, feet]], [inside(feet)]);
  t.answer({ ...fill, value: { ...fill.value, ...facts } } as BattleFill);
};
/** The next 5 feet, and C lets them pass. */
const hurtsAndPasses = (t: HuntTable, dice: readonly [number, number]) => {
  hurts(t, dice);
  expect(t.asks()).toBe(RAY_OFFER);
  t.pass(C);
};
/** C's Ray of Frost hits for 5 and takes 10 feet of the Speed. */
const frosts = (t: HuntTable, target: CombatantId = A) => {
  expect(t.asks()).toBe(RAY_OFFER);
  t.take(C, "releaseReadiedSpell");
  t.spellTarget(C, target);
  t.roll(18);
  t.damage([5]);
};
const turnOf = (t: HuntTable) => currentActorId(t.state());
const offers = (t: HuntTable, command: string) =>
  t
    .acts()
    .some(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === command,
    );
const outcome = (t: HuntTable, id: CombatantId = A) => {
  expect(t.asks()).toBe("nothing");
  return { hp: t.hp(id), moved: t.moves() };
};
const wentFeet = (...feet: readonly number[]) =>
  feet.map((cost) => ({ moverId: A, feet: cost }));

describe.each(PLAYS)("%s", (_play, saved) => {
  describe("a readied step in B's turn", () => {
    const steps = (feet: number, hitPoints = 40) => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, { currentHp: hitPoints }),
        person(B, 20, 40),
        person(E, 10, 40, longsword),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      t.ready(A, ({ kind }) => kind === "movement");
      t.endTurn(A);
      return {
        t,
        step: () => {
          t.trigger(B, A);
          t.take(A, "releaseReadiedMovement");
          goesOn(t, feet);
        },
      };
    };
    /** The step is over, was taken once and cost A none of its movement. */
    const stepped = (t: HuntTable) => {
      expect(t.creature(A).reactionAvailable).toBe(false);
      expect(t.state().readiedResponses.size).toBe(0);
      expect(t.feetSpent(A)).toBe(0);
      expect(turnOf(t)).toBe(B);
      return outcome(t);
    };

    test("lets C answer after each 5 feet", () => {
      const { t, step } = steps(15);
      step();
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(stepped(t)).toEqual({ hp: 28, moved: wentFeet(30) });
    });

    // 30 feet of a Speed that is now 20, 10 of them walked.
    test("stops when the lowered Speed doesn't allow all of it", () => {
      const { t, step } = steps(15);
      step();
      hurts(t, [2, 2]);
      frosts(t);
      expect(stepped(t)).toEqual({ hp: 31, moved: wentFeet(10) });
    });

    test("goes on when the lowered Speed still allows all of it", () => {
      const { t, step } = steps(10);
      step();
      hurts(t, [2, 2]);
      frosts(t);
      hurts(t, [2, 2]);
      expect(stepped(t)).toEqual({ hp: 27, moved: wentFeet(20) });
    });

    test("is made when the answer comes after its last 5 feet", () => {
      const { t, step } = steps(15);
      step();
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      hurts(t, [2, 2]);
      frosts(t);
      expect(stepped(t)).toEqual({ hp: 23, moved: wentFeet(30) });
    });

    test("ends where the spikes or the answer drop A", () => {
      const spikes = steps(15, 3);
      spikes.step();
      hurtsAndPasses(spikes.t, [2, 2]);
      expect(stepped(spikes.t)).toEqual({ hp: 0, moved: wentFeet(10) });
      const ray = steps(15, 8);
      ray.step();
      hurts(ray.t, [2, 2]);
      frosts(ray.t);
      expect(stepped(ray.t)).toEqual({ hp: 0, moved: wentFeet(10) });
    });

    test("leaves the window of B's own walk open", () => {
      const { t, step } = steps(15);
      t.walk(B, 5, E);
      const opportunity = "opportunityAttack? E:opportunityAttack";
      expect(t.asks()).toBe(opportunity);
      step();
      hurts(t, [2, 2]);
      frosts(t);
      expect(t.asks()).toBe(opportunity);
      t.pass(E);
      expect(outcome(t)).toEqual({
        hp: 31,
        moved: [...wentFeet(10), { moverId: B, feet: 5 }],
      });
      expect(t.feetSpent(B)).toBe(5);
    });
  });

  describe("a commanded walk", () => {
    const commanded = (option: "approach" | "flee", hitPoints = 40) => {
      const t = among(
        saved,
        druid(D, 50),
        person(E, 45, 40, spells(["command"])),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, { currentHp: hitPoints }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("command");
      t.answer(
        spellTargetListFill(t.hole("spellTargetList"), E, "command", [A]),
      );
      t.answer({
        kind: "compelledBehaviorOptionChoice",
        holeId: t.hole("compelledBehaviorOptionChoice").holeId,
        value: option,
      });
      t.save(A);
      t.endTurn(E);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      return t;
    };
    const flees = (t: HuntTable, feet: number) => {
      t.begin(commandOffered(t, "executeCompelledFlee"));
      goesOn(t, feet, {
        compelledFlee: {
          kind: "compelledFleeFastestAvailableRouteAwayFromSource",
        },
      });
    };
    const approaches = (t: HuntTable, feet: number, beside: boolean) => {
      t.begin(commandOffered(t, "executeCompelledApproach"));
      goesOn(t, feet, {
        compelledApproach: {
          kind: "compelledApproachShortestDirectRouteTowardSource",
          movedWithinFiveFeetOfSource: beside,
        },
      });
    };

    test("Flee: C may answer each 5 feet, and then the turn ends", () => {
      const t = commanded("flee");
      flees(t, 15);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(turnOf(t)).toBe(A);
      hurtsAndPasses(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 28, moved: wentFeet(30) });
      expect(turnOf(t)).toBe(D);
    });

    test("Flee: the turn ends after the answer to the last 5 feet", () => {
      const t = commanded("flee");
      flees(t, 15);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 23, moved: wentFeet(30) });
      expect(turnOf(t)).toBe(D);
    });

    test("Flee: stopped by the Ray, A flees on with what is left", () => {
      const t = commanded("flee");
      flees(t, 15);
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 31, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(A);
      expect(t.feetSpent(A)).toBe(10);
      expect(offers(t, "move")).toBe(false);
      flees(t, 5);
      hurts(t, [1, 1]);
      expect(outcome(t)).toEqual({ hp: 29, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(D);
    });

    test("Flee: a creature that drops on the way can flee no more", () => {
      const t = commanded("flee", 3);
      flees(t, 15);
      hurtsAndPasses(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 0, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(D);
    });

    test("Approach: beside E the turn ends, after C's last answer", () => {
      const t = commanded("approach");
      approaches(t, 10, true);
      hurtsAndPasses(t, [2, 2]);
      hurts(t, [2, 2]);
      expect(turnOf(t)).toBe(A);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 27, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(D);
    });

    test("Approach: short of E the turn goes on", () => {
      const t = commanded("approach");
      approaches(t, 10, false);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "executeCompelledApproach")).toBe(false);
    });

    test("Approach: stopped by the Ray short of E, A approaches on", () => {
      const t = commanded("approach");
      approaches(t, 15, true);
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 31, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "move")).toBe(false);
      approaches(t, 5, true);
      hurts(t, [1, 1]);
      expect(outcome(t)).toEqual({ hp: 29, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(D);
    });
  });

  describe("the flight from Fear", () => {
    const afraid = (hitPoints = 40) => {
      const t = among(
        saved,
        druid(D, 50),
        person(E, 45, 40, casterOf("fear", 3)),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, { currentHp: hitPoints }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("fear");
      t.save(A, false, E);
      t.endTurn(E);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      return t;
    };
    const flees = (t: HuntTable, feet: number) => {
      t.begin(commandOffered(t, "executeCompelledFlee"));
      goesOn(t, feet, {
        compelledFlee: {
          kind: "compelledFleeFastestAvailableRouteAwayFromSource",
        },
      });
    };

    test("C may answer each 5 feet, and the turn goes on", () => {
      const t = afraid();
      flees(t, 10);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(A);
      expect(t.feetSpent(A)).toBe(20);
      expect(offers(t, "executeCompelledFlee")).toBe(false);
    });

    // Speed 20 and the Dash of 30 leave 40 of the 50 feet still to pay.
    test("stopped by the Ray, A flees on without a second Dash", () => {
      const t = afraid();
      flees(t, 30);
      hurts(t, [1, 1]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 33, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(A);
      flees(t, 20);
      for (let each = 0; each < 4; each += 1) hurts(t, [1, 1]);
      expect(outcome(t)).toEqual({ hp: 25, moved: wentFeet(40) });
      expect(t.feetSpent(A)).toBe(50);
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "executeCompelledFlee")).toBe(false);
    });

    // A96: the creature finishes the declared route and keeps the rest of its turn.
    test("the Ray ends Fear on the way, and A still finishes its route", () => {
      const t = afraid();
      flees(t, 10);
      hurts(t, [2, 2]);
      frosts(t, E);
      t.keepsConcentration(false);
      expect(t.creature(A).activeEffects).toHaveLength(0);
      hurts(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "move")).toBe(true);
    });
  });

  describe("the way that Compulsion names", () => {
    const north = battleLineDirectionId("north");
    const directed = () => {
      const t = among(
        saved,
        druid(D, 50),
        person(E, 45, 40, casterOf("compulsion", 4)),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40),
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
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      return t;
    };
    const goesNorth = (t: HuntTable, feet: number) => {
      t.begin(commandOffered(t, "executeDirectedMove"));
      goesOn(t, feet, {
        directedMove: {
          kind: "directedMoveSafestRouteInDirection",
          directionId: north,
        },
      });
    };

    test("C may answer each 5 feet, and then A saves", () => {
      const t = directed();
      goesNorth(t, 10);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(t.asks()).toBe("savingThrowOutcome");
      t.save(A, true);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
      expect(t.creature(A).activeEffects).toHaveLength(0);
      expect(turnOf(t)).toBe(A);
    });

    test("stopped by the Ray, A goes on that way and saves once", () => {
      const t = directed();
      goesNorth(t, 15);
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 31, moved: wentFeet(10) });
      goesNorth(t, 5);
      hurts(t, [1, 1]);
      t.save(A);
      expect(outcome(t)).toEqual({ hp: 29, moved: wentFeet(10) });
      expect(t.feetSpent(A)).toBe(20);
      expect(offers(t, "executeDirectedMove")).toBe(false);
    });
  });

  describe("the Jump spell's jump", () => {
    const jumps = (hitPoints = 40) => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, { ...spells(["jump"]), currentHp: hitPoints }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      t.cast("jump");
      t.answer(
        jumpSpellTargetListFill(t.hole("spellTargetList"), A, "jump", [A]),
      );
      t.begin(commandOffered(t, "fixedCostMovementReplacement"));
      const landing = t
        .hole("movement")
        .factRequests.find(
          ({ kind }) => kind === "fixedCostMovementReplacement",
        );
      if (landing?.kind !== "fixedCostMovementReplacement")
        throw new Error("Expected the question how the jump lands.");
      goesOn(t, 15, {
        fixedCostMovementReplacement: {
          kind: landing.kind,
          landing: LANDS_ON_ROUGH_GROUND,
        },
      });
      return t;
    };
    const jumped = (t: HuntTable) => {
      expect(t.feetSpent(A)).toBe(10);
      expect(offers(t, "fixedCostMovementReplacement")).toBe(false);
      return outcome(t);
    };

    test("C may answer each 5 feet", () => {
      const t = jumps();
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(jumped(t)).toEqual({ hp: 28, moved: wentFeet(10) });
    });

    test("a Ray doesn't stop a jump that is paid", () => {
      const t = jumps();
      hurts(t, [2, 2]);
      frosts(t);
      hurts(t, [2, 2]);
      hurts(t, [2, 2]);
      expect(jumped(t)).toEqual({ hp: 23, moved: wentFeet(10) });
    });

    test("a Ray that drops A does", () => {
      const t = jumps(8);
      hurts(t, [2, 2]);
      frosts(t);
      expect(jumped(t)).toEqual({ hp: 0, moved: wentFeet(10) });
    });
  });

  describe("a Monk that takes B along", () => {
    const carries = (hitPoints: number) => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, monk(hitPoints)),
        person(B, 20, 40),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      carriesB(t, 10, { monk: [[D, 10]], carried: [[D, 10]] });
      return t;
    };

    test("C may answer each damage, the Monk's first", () => {
      const t = carries(40);
      for (let each = 0; each < 2; each += 1) {
        hurtsAndPasses(t, [2, 2]);
        hurts(t, [1, 1], fiveFeet(B));
        expect(t.asks()).toBe(RAY_OFFER);
        t.pass(C);
      }
      expect(t.hp(B)).toBe(36);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
    });

    test("the Ray at the Monk doesn't undo the feet that B has travelled", () => {
      const t = carries(8);
      hurts(t, [2, 2]);
      frosts(t);
      expect(t.hp(A)).toBe(0);
      hurts(t, [1, 1], fiveFeet(B));
      expect(t.hp(B)).toBe(38);
      expect(outcome(t)).toEqual({ hp: 0, moved: wentFeet(10) });
    });

    test("the Ray after B's damage ends both walks", () => {
      const t = carries(8);
      hurtsAndPasses(t, [2, 2]);
      hurts(t, [1, 1], fiveFeet(B));
      frosts(t);
      expect(t.hp(B)).toBe(38);
      expect(outcome(t)).toEqual({ hp: 0, moved: wentFeet(10) });
    });
  });

  // classes.md:304: "As part of the Bonus Action you take to enter your Rage, you
  // can move up to half your Speed."
  describe("Instinctive Pounce", () => {
    const pounces = () => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, {
          classLevels: [{ className: "barbarian", level: 7 }],
          resources: [rageResource()],
          characterUnitRefs: [
            "barbarian_fast_movement",
            "barbarian_instinctive_pounce",
          ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
        }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      const rage = t
        .acts()
        .find(({ subject }) => subject.tag === "unitFeature");
      if (rage === undefined) throw new Error("Expected Rage.");
      t.begin(rage.subject);
      t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
      goesOn(t, 10);
      return t;
    };

    test("C may answer each 5 feet", () => {
      const t = pounces();
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(outcome(t)).toEqual({ hp: 32, moved: wentFeet(20) });
      expect(t.creature(A).activeOngoingFeatureOccurrences.size).toBe(1);
    });

    // Half of the Speed of 30 that is left is less than the 20 feet of it all.
    test("stops when half the lowered Speed doesn't allow all of it", () => {
      const t = pounces();
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 31, moved: wentFeet(10) });
      expect(t.creature(A).activeOngoingFeatureOccurrences.size).toBe(1);
    });
  });

  // spells.md:1845: the target "takes 3d6 Psychic damage and must immediately use
  // its Reaction, if available, to move as far away from you as it can". The walk
  // comes immediately, so the answer to the spell's own damage waits for it.
  describe("Dissonant Whispers", () => {
    const flees = (feet: number, hitPoints = 40) => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(E, 35, 40, spells(["dissonant_whispers"])),
        person(A, 30, 40, { currentHp: hitPoints }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      t.cast("dissonant_whispers");
      if (t.asks() === "targetChoice") t.spellTarget(E, A);
      t.save(A);
      t.damage([1, 1, 1]);
      goesOn(t, feet);
      return t;
    };

    test("C may answer each 5 feet, and then the spell's own damage", () => {
      const t = flees(10);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      expect(t.asks()).toBe(RAY_OFFER);
      t.pass(C);
      expect(outcome(t)).toEqual({ hp: 29, moved: wentFeet(20) });
      expect(t.creature(A).reactionAvailable).toBe(false);
      expect(turnOf(t)).toBe(E);
    });

    test("stops when the lowered Speed doesn't allow all of it", () => {
      const t = flees(15);
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 28, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(E);
    });

    test("spikes that drop A leave C its answer to the spell", () => {
      const t = flees(15, 5);
      hurtsAndPasses(t, [2, 2]);
      expect(t.hp(A)).toBe(0);
      expect(t.asks()).toBe(RAY_OFFER);
      t.pass(C);
      expect(outcome(t)).toEqual({ hp: 0, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(E);
    });
  });
});
