// A walk or flight goes on, or stops, after the Reactions it provoked, the
// battle saved and loaded at every question.
// RAW: .references/srd-5.2.1/playing-the-game.md, "Opportunity Attacks": "The
// attack occurs right before it leaves your reach."
// ASSUMPTIONS A160: a hit that knocks the walker Prone or takes its Speed stops
// the walk; other attacks it provoked are still made; a flight that ends so
// falls once they are over.
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import {
  movementFeet,
} from "@dnd/shared/types";
import {
  describe,
  expect,
  test,
} from "vitest";
import {
  attackRollFill,
  concentrationSavingThrowFill,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  spellSlotInvocationRef,
  supportedBattleUnitRef,
  testMovementPath,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeSessionWithState,
} from "./battle-runtime-context.ts";
import {
  discoverBattleActCandidates,
  type BattleHole,
} from "./index.ts";
import {
  combatantHasCondition,
} from "./stat-block-attack-rider.test-support.ts";
import {
  START_HP,
  moverId,
  firstId,
  secondId,
  DIE,
  caster,
  uncannyDodge,
  retaliation,
  mover,
  enemy,
  battle,
  HEROIC_INSPIRATION,
  single,
  inspired,
  walked,
  creature,
  lost,
  spent,
  reacted,
  OGRE_DAMAGE,
  bothClubs,
  flier,
  twoOgres,
  withFly,
  aloft,
  inSpikeGrowth,
} from "./move-after-reaction.test-support.ts";

describe("two enemies strike in turn", () => {
  test("the first hit halved by Uncanny Dodge", () => {
    const session = battle(mover(uncannyDodge), ...twoOgres);
    const { state, offered, asked } = walked({ session, threats: bothClubs });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "attackRoll",
      "rolledDice",
    ]);
    expect(lost(session.state, state)).toBe(OGRE_DAMAGE / 2 + OGRE_DAMAGE);
    expect(spent(state)).toBe(30);
    expect(reacted(state)).toEqual([moverId, firstId, secondId]);
    expect(state.interruptStack).toEqual([]);
  });

  test("the first hit turned into a miss by Shield, which stops the second too", () => {
    const session = battle(mover(caster(["shield"], 1)), ...twoOgres);
    const armorClass = 10;
    const { state, offered } = walked({
      session,
      threats: bothClubs,
      total: armorClass + 4,
    });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state)).toBe(0);
    expect(spent(state)).toBe(30);
  });

  test("nobody left to react and everybody declining are the same walk", () => {
    const session = battle(mover(uncannyDodge), ...twoOgres);
    const nobody = walked({ session, threats: [] });
    const declined = walked({
      session,
      threats: bothClubs,
      declines: [firstId, secondId],
    });

    expect(declined.offered).toEqual([firstId, secondId]);
    expect(declined.asked).toEqual(nobody.asked);
    expect(declined.state).toEqual(nobody.state);
  });
});

describe("the walk stops where the hit took it", () => {
  test("knocked Prone: the second attack has Advantage, no movement is spent, and the walker can crawl on", () => {
    const session = battle(
      mover(),
      enemy("dire_wolf"),
      enemy("dire_wolf", secondId),
    );
    const { state, asked } = walked({
      session,
      threats: [
        [firstId, "Bite"],
        [secondId, "Bite"],
      ],
    });

    expect(combatantHasCondition(state, "prone")).toBe(true);
    expect(asked.filter((question) => question.startsWith("attack"))).toEqual([
      "attackRoll",
      "attackRoll (advantage)",
    ]);
    expect(spent(state)).toBe(0);

    const crawled = walked({
      session: battleRuntimeSessionWithState(session, state),
      movement: {
        path: testMovementPath({ distanceFeet: 10, activity: "crawling" }),
      },
      threats: [],
    });
    expect(spent(crawled.state)).toBe(20);
  });

  test("grappled: its Speed is 0", () => {
    const session = battle(mover(), enemy("crocodile"));
    const { state } = walked({ session, threats: [[firstId, "Bite"]] });

    expect(combatantHasCondition(state, "restrained")).toBe(true);
    expect(spent(state)).toBe(0);
  });
});

describe("a flight whose Concentration an Opportunity Attack breaks", () => {
  test("stops, takes the second attack, and then the fall is asked", () => {
    const session = aloft(...twoOgres);
    const { state, offered, asked } = walked({
      session,
      movement: { distanceFeet: 30, speedKind: "fly" },
      threats: bothClubs,
      concentration: (_asked, hole) =>
        concentrationSavingThrowFill(hole, false),
    });

    expect(offered).toEqual([firstId, secondId]);
    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "concentrationSavingThrow",
      "attackRoll",
      "rolledDice",
    ]);
    expect(spent(state)).toBe(0);
    expect(state.interruptStack.map(({ kind }) => kind)).toEqual([
      "grantedFlightEndFallCleanup",
    ]);
    const acts = discoverBattleActCandidates(state);
    expect(acts.map(({ subject }) => subject)).toEqual([
      {
        tag: "runtimeCommand",
        command: "resolveGrantedFlightEnd",
        actorId: moverId,
        targetId: moverId,
      },
    ]);
  });

  // A trait's flight, not a spell's: its end is found by comparing the battle
  // before the answer with the one after it.
  test("Draconic Flight ends in one fall when the first of two attacks fells the flier", () => {
    const flight = unitLibrary.requireUnit(
      "species_dragonborn_draconic_flight",
    );
    const grounded = battle(
      mover({
        currentHp: 2,
        maxHp: START_HP,
        classLevels: [{ className: "fighter", level: 5 }],
        characterUnitRefs: [supportedBattleUnitRef(flight)],
        resources: [{ unit: flight, usesRemaining: 1 }],
      }),
      ...twoOgres,
    );
    const { state: flying } = requireResolved(
      resolveBattleSubject({
        state: grounded.state,
        subject: {
          tag: "unitFeature",
          actorId: moverId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            grounded,
            moverId,
            flight.id,
          ),
        },
        fills: [],
      }),
    );
    const session = battleRuntimeSessionWithState(grounded, flying);
    const { state, offered } = walked({
      session,
      movement: { distanceFeet: 30, speedKind: "fly" },
      threats: bothClubs,
    });

    expect(offered).toEqual([firstId]);
    expect(Number(creature(state, moverId).hp)).toBe(0);
    expect(spent(state)).toBe(0);
    expect(state.interruptStack.map(({ kind }) => kind)).toEqual([
      "grantedFlightEndFallCleanup",
    ]);
  });

  test("goes on when the Concentration holds", () => {
    const session = aloft(...twoOgres);
    const { state } = walked({
      session,
      movement: { distanceFeet: 30, speedKind: "fly" },
      threats: bothClubs,
    });

    expect(spent(state)).toBe(30);
    expect(state.interruptStack).toEqual([]);
  });
});

describe("the mover strikes back after the damage", () => {
  test("Retaliation, and the walk goes on", () => {
    const session = battle(mover(retaliation), ...twoOgres);
    const { state, offered } = walked({ session, threats: bothClubs });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state)).toBe(2 * OGRE_DAMAGE);
    expect(lost(session.state, state, firstId)).toBe(DIE + 3);
    expect(spent(state)).toBe(30);
  });

  test("Hellish Rebuke, and the walk goes on", () => {
    const session = battle(mover(caster(["hellish_rebuke"], 1)), ...twoOgres);
    const { state, offered } = walked({
      session,
      threats: bothClubs,
      facts: [
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: moverId,
          damageSourceId: firstId,
          sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            moverId,
            spellSlotInvocationRef("hellish_rebuke", 1, "saveGatedDamage"),
          ),
          rangeFeet: movementFeet(60),
          reactorCanSeeSource: true,
        },
      ],
    });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state, firstId)).toBe(2 * DIE);
    expect(spent(state)).toBe(30);
  });
});

describe("Spike Growth's dice, asked after the window", () => {
  test("two attacks, the first dodged", () => {
    const { session, movement } = inSpikeGrowth(uncannyDodge, ...twoOgres);
    const { state, asked } = walked({ session, movement, threats: bothClubs });

    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "attackRoll",
      "rolledDice",
      "rolledDice",
    ]);
    expect(lost(session.state, state)).toBe(
      OGRE_DAMAGE / 2 + OGRE_DAMAGE + 2 * DIE,
    );
    expect(spent(state)).toBe(20);
  });

  test("not when a hit knocked the walker Prone", () => {
    const { session, movement } = inSpikeGrowth({}, enemy("dire_wolf"));
    const { state, asked } = walked({
      session,
      movement,
      threats: [[firstId, "Bite"]],
    });

    expect(asked).toEqual(["movement", "attackRoll", "rolledDice"]);
    expect(spent(state)).toBe(0);
  });
});

// A saving throw's decision is paid for on the battle its roll was made in.
describe("Heroic Inspiration on the Concentration save that Spike Growth asks", () => {
  const failed = (hole: BattleHole) =>
    concentrationSavingThrowFill(hole, {
      succeeded: false,
      d20TestRoll: single(2),
    });
  const rerolled = (hole: BattleHole) =>
    concentrationSavingThrowFill(hole, {
      succeeded: false,
      d20TestRoll: single(2),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION,
          replacement: { succeeded: true, d20TestRoll: single(18) },
        },
      ],
    });
  const offersReroll = (hole: BattleHole) =>
    "heroicInspirationRerolls" in hole &&
    hole.heroicInspirationRerolls !== undefined;

  test("isn't offered again when the save against the attack's damage spent it", () => {
    const grown = inSpikeGrowth(
      { ...flier, heroicInspiration: HEROIC_INSPIRATION_AVAILABLE },
      enemy("ogre"),
    );
    const session = withFly(grown.session);
    const offers: boolean[] = [];
    const { state } = walked({
      session,
      movement: grown.movement,
      threats: [[firstId, "Greatclub"]],
      concentration: (_asked, hole) => {
        offers.push(offersReroll(hole));
        return offersReroll(hole) ? rerolled(hole) : failed(hole);
      },
    });

    expect(offers).toEqual([false, true, false]);
    expect(creature(state, moverId).concentration).toBeNull();
    expect(inspired(state)).toEqual(NO_HEROIC_INSPIRATION);
  });

  test("is there when the mover's own Retaliation declined it", () => {
    const grown = inSpikeGrowth(
      {
        ...flier,
        ...retaliation,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      },
      enemy("ogre"),
    );
    const session = withFly(grown.session);
    const offers: boolean[] = [];
    const { state } = walked({
      session,
      movement: grown.movement,
      threats: [[firstId, "Greatclub"]],
      ownRoll: (hole) =>
        attackRollFill(hole, {
          total: 4,
          naturalD20: 2,
          ...(hole.heroicInspirationRerolls === undefined
            ? {}
            : {
                d20TestRerolls: [
                  { kind: "decline", effectKind: HEROIC_INSPIRATION },
                ],
              }),
        }),
      concentration: (_asked, hole) => {
        offers.push(offersReroll(hole));
        if (offers.length === 1) return concentrationSavingThrowFill(hole, true);
        return offersReroll(hole) ? rerolled(hole) : failed(hole);
      },
    });

    expect(offers).toEqual([false, false, true]);
    expect(creature(state, moverId).concentration).not.toBeNull();
    expect(inspired(state)).toEqual(NO_HEROIC_INSPIRATION);
    expect(spent(state)).toBe(20);
  });
});
