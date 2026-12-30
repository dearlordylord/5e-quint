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
//   new route (ASSUMPTIONS A160, A190). One that flees from Dissonant Whispers must
//   "move as far away from you as it can" (spells.md:1845) with the same Reaction,
//   so its new route has what is left of its Speed after the feet it went. One that the damage frees "finishes the
//   declared route and keeps the rest of its turn" (A96).
// - What comes after the walk waits for the walk's last Reaction: the end of the
//   turn after Command's Flee (spells.md:1066), the save after Compulsion's move
//   (spells.md:1133).
// - The Jump spell's jump is paid at once, so a lower Speed doesn't stop it.
// - A creature taken along is hurt by the same feet. That is a true tie, which
//   "the person at the game table whose turn it is decides" (rules-glossary.md:1297).
//   The battle doesn't ask: the mover comes first. A Reaction to the one damage
//   can't undo the feet that the other one has already travelled.
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  testLibraryWeaponAttack,
  triggeredUseDecisionFill,
  characterBattleFeatureInitForTest,
  rageResource,
  wizardSpellcasting,
  supportedBattleUnitRef,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { restoreBattleRuntimeContinuation } from "./battle-runtime-transaction.ts";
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
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  battleLineDirectionId,
  combatantId,
  type CombatantId,
} from "./identity.ts";
import { LANDS_ON_ROUGH_GROUND } from "./movement-question-facts.test-support.ts";
import { savedCast } from "./spell-cast-reactions.test-support.ts";
import {
  statBlockCreature,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  directedMoveDirectionChoiceFill,
  jumpSpellTargetListFill,
  notTakenFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { classLevel } from "./unit-profile-admission.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  awayFromTheSource,
  inTheDirection,
  towardTheSource,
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

const answersBlindness = (t: HuntTable) => {
  if (t.asks().includes("spellTargetList"))
    return t.answer(
      spellTargetListFill(t.hole("spellTargetList"), B, "blindness_deafness", [
        A,
      ]),
    );
  if (t.asks() === "conditionChoice")
    return t.answer({
      kind: "conditionChoice",
      holeId: t.hole("conditionChoice").holeId,
      value: "blinded",
    });
  if (t.asks() === "savingThrowOutcome") return t.save(A);
  throw new Error(`Blindness asks ${t.asks()}.`);
};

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
    const commanded = (
      option: "approach" | "flee",
      hitPoints = 40,
      blinded = false,
    ) => {
      const t = among(
        saved,
        ...(blinded
          ? [person(B, 60, 40, spells(["blindness_deafness"], 2))]
          : []),
        druid(D, 50),
        person(E, 45, 40, spells(["command"])),
        person(C, 40, 20, rayOfFrost),
        person(A, 30, 40, { currentHp: hitPoints }),
      );
      if (blinded) {
        t.cast("blindness_deafness");
        while (t.asks() !== "nothing") answersBlindness(t);
        t.endTurn(B);
      }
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
      goesOn(t, feet, awayFromTheSource(t));
    };
    const approaches = (t: HuntTable, feet: number, beside: boolean) => {
      t.begin(commandOffered(t, "executeCompelledApproach"));
      goesOn(t, feet, towardTheSource(t, beside));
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

    // spells.md, "Blindness/Deafness": "At the end of each of its turns, the
    // target repeats the save".
    test("Flee: A repeats a save at the end of that turn", () => {
      const t = commanded("flee", 40, true);
      flees(t, 15);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      hurts(t, [2, 2]);
      frosts(t);
      expect(t.asks()).toBe("savingThrowOutcome");
      expect(turnOf(t)).toBe(A);
      t.save(A, true);
      expect(outcome(t)).toEqual({ hp: 23, moved: wentFeet(30) });
      expect(turnOf(t)).toBe(B);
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
      goesOn(t, feet, awayFromTheSource(t));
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

  // classes.md:2225: "For that duration, it tries to move as far from you as it can
  // on its turns. This effect ends early on the creature if it takes any damage".
  // The first spikes free it, so it finishes its route and keeps its turn (A96).
  describe("the flight from Turn Undead", () => {
    const turned = () => {
      const turnUndead = unitLibrary.requireUnit("cleric_turn_undead");
      const classLevels = [
        { className: "cleric" as const, level: classLevel(2) },
      ] as const;
      const t = among(
        saved,
        druid(D, 50),
        person(E, 45, 40, {
          classLevels,
          characterUnitRefs: [supportedBattleUnitRef(turnUndead)],
          unitFeatures: [
            characterBattleFeatureInitForTest(turnUndead, classLevels),
          ],
          resources: [
            {
              unit: unitLibrary.requireUnit("cleric_channel_divinity"),
              usesRemaining: 2,
            },
          ],
          spellcasting: {
            ...wizardSpellcasting(),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "cleric",
              abilityModifier: 3,
            },
          },
        }),
        person(C, 40, 20, rayOfFrost),
        statBlockCreature({
          combatantId: A,
          statBlock: statBlockWithCreatureType("undead"),
          initiative: 30,
        }),
      );
      spikesOf(t, D);
      t.endTurn(D);
      const act = t.acts().find(({ subject }) => subject.tag === "unitFeature");
      if (act === undefined) throw new Error("Expected Turn Undead.");
      t.begin(act.subject);
      const save = t.hole("savingThrowOutcome");
      if (
        !("targetSpatialFactRequest" in save) ||
        save.targetSpatialFactRequest === undefined
      )
        throw new Error("Expected the question who is near.");
      t.answer({
        ...savingThrowOutcomeFill(save, [
          { targetId: A, succeeded: false, withoutRoll: true },
        ]),
        spatialFacts: [{ ...save.targetSpatialFactRequest, targetId: A }],
      });
      t.endTurn(E);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      return t;
    };
    const flees = (t: HuntTable, feet: number) => {
      t.begin(commandOffered(t, "executeCompelledFlee"));
      goesOn(t, feet, awayFromTheSource(t));
    };

    test("the spikes free it, and it still finishes its route", () => {
      const t = turned();
      const before = t.hp(A);
      flees(t, 10);
      hurtsAndPasses(t, [1, 1]);
      hurtsAndPasses(t, [1, 1]);
      expect(outcome(t)).toEqual({ hp: before - 4, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "move")).toBe(true);
    });

    test("stopped by the Ray, it is free and isn't asked again", () => {
      const t = turned();
      const before = t.hp(A);
      flees(t, 15);
      hurts(t, [1, 1]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: before - 7, moved: wentFeet(10) });
      expect(turnOf(t)).toBe(A);
      expect(offers(t, "executeCompelledFlee")).toBe(false);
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
      goesOn(t, feet, inTheDirection(t, north));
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
  // can move up to half your Speed." Rage has begun, so A has "Resistance to
  // Bludgeoning, Piercing, and Slashing damage" (classes.md:242): 2 of each 4.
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
      expect(outcome(t)).toEqual({ hp: 36, moved: wentFeet(20) });
      expect(t.creature(A).activeOngoingFeatureOccurrences.size).toBe(1);
    });

    // Half of the Speed of 30 that is left is less than the 20 feet of it all.
    test("stops when half the lowered Speed doesn't allow all of it", () => {
      const t = pounces();
      hurts(t, [2, 2]);
      frosts(t);
      expect(outcome(t)).toEqual({ hp: 33, moved: wentFeet(10) });
      expect(t.creature(A).activeOngoingFeatureOccurrences.size).toBe(1);
    });
  });

  // spells.md:1845: the target "takes 3d6 Psychic damage and must immediately use
  // its Reaction, if available, to move as far away from you as it can". The walk
  // comes immediately, so the answer to the spell's own damage waits for it.
  describe("Dissonant Whispers", () => {
    const flees = (
      feet: number,
      hitPoints = 40,
      left: readonly ReturnType<typeof person>[] = [],
      others: readonly ReturnType<typeof person>[] = [],
    ) => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(E, 35, 40, spells(["dissonant_whispers"])),
        person(A, 30, 40, { currentHp: hitPoints }),
        ...left,
        ...others,
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      t.cast("dissonant_whispers");
      if (t.asks() === "targetChoice") t.spellTarget(E, A);
      t.save(A);
      t.damage([1, 1, 1]);
      goesOn(t, feet, {
        provokedOpportunityAttacks: left.map(({ combatantId }) => ({
          reactorId: combatantId,
          distanceFeet: movementFeet(5),
        })),
      });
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

    const asksForRest = (t: HuntTable, feet: number) => {
      expect(t.asks()).toBe("movement");
      expect(t.hole("movement")).toMatchObject({
        actorId: A,
        movementBudgetFeet: feet,
        acceptsNotTaken: true,
      });
    };
    const staysThere = (t: HuntTable) =>
      t.answer(notTakenFill(t.hole("movement")));

    test("stopped by the Ray, A flees on with what is left of its Speed", () => {
      const t = flees(15);
      hurts(t, [2, 2]);
      frosts(t);
      // Speed 20, 10 of it gone.
      asksForRest(t, 10);
      expect(t.creature(A).reactionAvailable).toBe(false);
      goesOn(t, 5);
      hurts(t, [1, 1]);
      expect(outcome(t)).toEqual({ hp: 26, moved: wentFeet(20) });
      expect(turnOf(t)).toBe(E);
    });

    test("stopped by the Ray, A can have nowhere to go", () => {
      const t = flees(15);
      hurts(t, [2, 2]);
      frosts(t);
      staysThere(t);
      expect(outcome(t)).toEqual({ hp: 28, moved: wentFeet(10) });
    });

    // Slow (equipment.md, "Mastery Properties"): 10 feet less.
    const slowClub: Traits = {
      attack: testLibraryWeaponAttack("weapon_club"),
      weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
      characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
    };
    const clubs = (t: HuntTable, attackerId: CombatantId) => {
      t.take(attackerId, "opportunityAttack");
      t.roll(18);
      t.damage([1]);
      while (t.asks() === RAY_OFFER || t.asks() === "triggeredUseDecision")
        if (t.asks() === RAY_OFFER) t.pass(C);
        else
          t.answer(
            triggeredUseDecisionFill(t.hole("triggeredUseDecision"), "use"),
          );
    };

    test("an Opportunity Attack that slows A makes it flee another way", () => {
      const t = flees(15, 40, [person(B, 20, 40, slowClub)]);
      const before = t.hp(A);
      clubs(t, B);
      expect(t.hp(A)).toBeLessThan(before);
      asksForRest(t, 20);
      const hp = t.hp(A);
      goesOn(t, 10);
      hurtsAndPasses(t, [1, 1]);
      hurtsAndPasses(t, [1, 1]);
      expect(t.asks()).toBe(RAY_OFFER);
      t.pass(C);
      expect(outcome(t)).toEqual({ hp: hp - 4, moved: wentFeet(20) });
      expect(t.creature(A).reactionAvailable).toBe(false);
    });

    // 10 feet of 20 go, then the Ray leaves a Speed of 10 that is used up.
    test("all the feet of one flight count against the Speed", () => {
      const t = flees(15, 40, [person(B, 20, 40, slowClub)]);
      clubs(t, B);
      goesOn(t, 10);
      hurts(t, [1, 1]);
      frosts(t);
      expect(outcome(t).moved).toEqual(wentFeet(10));
    });

    test("the other way can provoke somebody else", () => {
      const other = combatantId("F");
      const t = flees(
        15,
        40,
        [person(B, 20, 40, slowClub)],
        [person(other, 10, 40, longsword)],
      );
      clubs(t, B);
      asksForRest(t, 20);
      goesOn(t, 5, {
        provokedOpportunityAttacks: [
          { reactorId: other, distanceFeet: movementFeet(5) },
        ],
      });
      expect(t.asks()).toBe("opportunityAttack? F:opportunityAttack");
      t.pass(other);
      hurtsAndPasses(t, [1, 1]);
      t.pass(C);
      expect(outcome(t).moved).toEqual(wentFeet(10));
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

    test("a readied one goes the same way in B's turn", () => {
      const t = among(
        saved,
        druid(D, 50),
        person(C, 40, 20, rayOfFrost),
        person(E, 35, 40, spells(["dissonant_whispers"])),
        person(A, 30, 40, longsword),
        person(B, 20, 40),
      );
      spikesOf(t, D);
      t.endTurn(D);
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(C);
      t.cast("dissonant_whispers", "ready", "attackHit");
      t.endTurn(E);
      t.attack(A, "Longsword", B, 18);
      t.take(E, "releaseReadiedSpell");
      if (t.asks() === "targetChoice") t.spellTarget(E, A);
      t.save(A);
      t.damage([1, 1, 1]);
      goesOn(t, 15);
      hurts(t, [2, 2]);
      frosts(t);
      expect(t.hp(A)).toBe(40 - 3 - 4 - 5);
      staysThere(t);
      // A's own attack, which the spell interrupted, goes on.
      expect(t.asks()).toBe("rolledDice");
      t.damage([4]);
      expect(t.asks()).toBe("nothing");
      expect(t.moves()).toEqual(wentFeet(10));
      expect(t.hp(B)).toBeLessThan(40);
      expect(turnOf(t)).toBe(A);
    });

    test("an Opportunity Attack comes before the spikes", () => {
      const t = flees(10, 40, [person(B, 20, 40, longsword)]);
      expect(t.asks()).toBe("opportunityAttack? B:opportunityAttack");
      t.take(B, "opportunityAttack");
      t.roll(18);
      t.damage([5]);
      while (t.asks() === RAY_OFFER) t.pass(C);
      hurtsAndPasses(t, [2, 2]);
      hurtsAndPasses(t, [2, 2]);
      t.pass(C);
      expect(outcome(t)).toEqual({ hp: 21, moved: wentFeet(20) });
    });
  });
});

// Only an Approach knows whether it ends within 5 feet of the caster.
test("a save that gives an ordinary Move the Approach's end is refused", () => {
  const t = among(
    false,
    druid(D, 50),
    person(C, 40, 20, rayOfFrost),
    person(A, 30, 40),
  );
  spikesOf(t, D);
  t.endTurn(D);
  t.cast("ray_of_frost", "ready", "afterDamage");
  t.endTurn(C);
  t.begin({ tag: "runtimeCommand", actorId: A, command: "move" });
  goesOn(t, 10);
  t.damage([2, 2]);
  expect(t.asks()).toBe(RAY_OFFER);
  const saved = savedCast(t.pending());
  expect(Result.isSuccess(restoreBattleRuntimeContinuation(saved))).toBe(true);
  const forged = structuredClone(saved);
  let changed = 0;
  const forge = (value: unknown): void => {
    if (typeof value !== "object" || value === null) return;
    if ("legs" in value && "answeredHoleIds" in value) {
      Object.assign(value, {
        completion: {
          kind: "compelledApproach",
          movedWithinFiveFeetOfSource: true,
        },
      });
      changed += 1;
    }
    const inner = value instanceof Map ? value.values() : Object.values(value);
    for (const each of inner) forge(each);
  };
  forge(forged);
  expect(changed).toBeGreaterThan(0);
  expect(Result.isFailure(restoreBattleRuntimeContinuation(forged))).toBe(true);
});
