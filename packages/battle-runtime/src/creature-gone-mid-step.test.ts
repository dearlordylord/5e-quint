// A creature that a spell brought has disappeared, and the step in which that
// happened goes on. Until the step ends the creature is still listed, but it is
// off the battlefield. Expected results, written before the repair:
// docs/design/battle-execution/experiments/counterexamples/leaving-battle/README.md
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  admitSelectedWeaponMasteryForCharacterSeed,
  attackExecutionSelectionForSubjectForTest,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  removeBattleCombatantsRight,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { damaged } from "./find-steed.test-support.ts";
import {
  A,
  B,
  C,
  W,
  actorOf,
  allFail,
  attack,
  cast,
  dice,
  endTurn,
  hp,
  loses,
  nextTurnOf,
  play,
  releasing,
  slotsSpent,
  started,
  who,
  withCat,
  type Answers,
  type Ask,
} from "./hunt-areas-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import {
  legendaryActionStatBlock,
  requireCombatant,
  statBlockCreature,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  damageTypeChoiceFill,
  knownWillingSpellTargetFill,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

const D = combatantId("d");
const PALADIN = combatantId("paladin");
const STEED = combatantId("steed");
const LEGEND = combatantId("legend");

type Combatants = Parameters<typeof startBattleSessionRight>[0]["combatants"];
type Trigger = "attackHit" | "spellCast" | "saveFailed";
type OnWindow = NonNullable<
  NonNullable<Parameters<typeof play>[3]>["onWindow"]
>;

const fighter = (id: CombatantId, initiative: number) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    currentHp: 40,
    maxHp: 40,
  });
const burner = (id: CombatantId, initiative: number) =>
  who(id, initiative, "wizard", ["burning_hands"]);

/** `id` readies Burning Hands, and the battle goes on to the turn of `then`. */
const readied = (
  party: BattleRuntimeSession,
  id: CombatantId,
  then: CombatantId,
  trigger: Trigger = "attackHit",
) => {
  const turn = nextTurnOf(party, id);
  return nextTurnOf(
    play(turn, cast(turn, "burning_hands", trigger as "attackHit"), {}).session,
    then,
  );
};

const ordinaryDamage: Answers["attackDamageDisposition"] = (hole) => ({
  kind: hole.kind,
  holeId: hole.holeId,
  value: { kind: "ordinaryDamage" },
});
const command = (session: BattleRuntimeSession, wanted: string) => {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === wanted,
  );
  if (act === undefined) throw new Error(`Expected ${wanted}.`);
  return act.subject;
};
const offers = (session: BattleRuntimeSession, wanted: string) =>
  discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" && subject.command === wanted
      ? ["targetId" in subject ? subject.targetId : subject.actorId]
      : [],
  );
const placeOf = (state: BattleState, id: CombatantId) =>
  snapshotBattle(state).combatants.find(
    ({ combatantId: other }) => other === id,
  )?.awayFromBattlefield;
const present = ({ state }: BattleRuntimeSession) => [
  ...state.combatants.keys(),
];
const actionsLeft = ({ state }: BattleRuntimeSession) =>
  state.currentTurnResources.actionResources.length;
const nothingIsOpen = ({ state }: BattleRuntimeSession) =>
  state.interruptStack.length === 0 &&
  state.subjectResolutionPhase.kind === "subjectSelection";

describe.each(MODES)("what was aimed at the familiar, %s", (_mode, restore) => {
  /** B has the Cat, which A's readied cone drops. The cone deals W 3. */
  const party = (spells: readonly string[]) =>
    withCat(
      started(
        who(W, 20, "wizard", spells, {}, ["fire_bolt"]),
        burner(A, 10),
        who(B, 5, "fighter"),
      ),
      B,
      C,
    );
  const aimed = (
    spell: string,
    answers: Partial<Answers>,
    trigger: Trigger = "attackHit",
  ) => {
    const turn = readied(party([spell]), A, W, trigger);
    return play(
      turn,
      cast(turn, spell),
      {
        targetChoice: (hole) => targetFill(hole, C),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: allFail(A, W, C),
        rolledDice: (hole) => dice(hole, [1, 1, 1]),
        ...answers,
      },
      { restore, onWindow: releasing(A) },
    );
  };
  const isOver = (
    session: BattleRuntimeSession,
    { slots }: { readonly slots: number },
  ) => {
    expect(present(session)).toEqual([W, A, B]);
    expect(hp(session, W)).toBe(37);
    expect(actionsLeft(session)).toBe(0);
    expect(slotsSpent(session, W)).toBe(slots);
    expect(nothingIsOpen(session)).toBe(true);
    expect(actorOf(endTurn(session).session)).toBe(A);
  };

  test("G1: a Fire Bolt that has hit asks no damage", () => {
    const { session, log } = aimed("fire_bolt", {});

    expect(log).toEqual([
      "targetChoice",
      "attackRoll",
      "window:attackHit",
      "savingThrowOutcome",
      "rolledDice",
    ]);
    isOver(session, { slots: 0 });
  });

  test.each([
    ["fire_bolt", 0],
    ["guiding_bolt", 1],
    ["chromatic_orb", 1],
  ] as const)(
    "G1: %s that is only cast asks no attack roll",
    (spell, slots) => {
      const { session, log } = aimed(
        spell,
        { damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "acid") },
        "spellCast",
      );

      expect(log).not.toContain("attackRoll");
      isOver(session, { slots });
    },
  );

  test.each(["acid_arrow", "guiding_bolt"])(
    "G1: %s spends its slot and does nothing",
    (spell) => {
      const { session, log } = aimed(spell, {});

      expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(1);
      isOver(session, { slots: 1 });
    },
  );

  test("G1: Chromatic Orb doesn't leap on", () => {
    const { session, log } = aimed("chromatic_orb", {
      damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "acid"),
    });

    expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(1);
    isOver(session, { slots: 1 });
  });

  test("G1: Healing Word that is only cast heals nobody", () => {
    const { session, log } = aimed("healing_word", {}, "spellCast");

    expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(1);
    expect(present(session)).toEqual([W, A, B]);
    expect(slotsSpent(session, W)).toBe(1);
    expect(actionsLeft(session)).toBe(1);
    expect(nothingIsOpen(session)).toBe(true);
  });

  test("G16: a Cleave whose second hit loses its target asks no damage", () => {
    const masteries = greataxeWeaponMasterySelections();
    const turn = readied(
      withCat(
        started(
          characterSeed({
            combatantId: W,
            displayName: W,
            initiative: 20,
            currentHp: 40,
            maxHp: 40,
            attack: admitSelectedWeaponMasteryForCharacterSeed(
              testGreataxeAttack(),
              masteries,
            ),
            characterUnitRefs: masteryCleaveUnitRefs(),
            weaponMasteries: masteries,
          }),
          burner(A, 10),
          who(B, 5, "fighter"),
        ),
        B,
        C,
      ),
      A,
      W,
    );
    const greataxe = characterAttackSubjectForTest(turn.state, W, "Greataxe");
    const execution = attackExecutionSelectionForSubjectForTest(greataxe);
    let hits = 0;
    const { session, log } = play(
      turn,
      greataxe,
      {
        unitFeatureDecision: (hole) => unitFeatureDecisionFill(hole, "use"),
        targetChoice: (hole, nth) =>
          nth === 0
            ? attackTargetFill(hole, W, B)
            : targetFill(hole, C, [
                attackTargetSpatialFact(W, C, execution),
                {
                  kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
                  attackerId: W,
                  firstTargetId: B,
                  secondTargetId: C,
                },
              ]),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: allFail(A, W, C),
        rolledDice: (hole, nth) => dice(hole, nth === 0 ? [6] : [1, 1, 1]),
        attackDamageDisposition: ordinaryDamage,
      },
      {
        restore,
        // A keeps its cone until the second hit.
        onWindow: (window, state) =>
          hits++ === 0 ? undefined : releasing(A)(window, state),
      },
    );

    expect(log.filter((entry) => entry === "attackRoll")).toHaveLength(2);
    // The Greataxe's on B, and the cone's.
    expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(2);
    expect(hp(session, B)).toBeLessThan(40);
    expect(present(session)).toEqual([W, A, B]);
    expect(actionsLeft(session)).toBe(0);
    expect(nothingIsOpen(session)).toBe(true);
  });

  test("G2: Ice Knife still explodes where the Cat was", () => {
    const { session, log } = aimed("ice_knife", {
      savingThrowOutcome: (hole, nth) =>
        (nth === 0 ? allFail(A, W, C) : allFail(C, B))(hole),
      rolledDice: (hole, nth) => dice(hole, nth === 0 ? [1, 1, 1] : [3, 4]),
    });

    expect(log.slice(-2)).toEqual(["savingThrowOutcome", "rolledDice"]);
    expect(hp(session, B)).toBe(33);
    isOver(session, { slots: 1 });
  });

  test("G3: the other rays go on", () => {
    const { session } = aimed("scorching_ray", {
      targetChoice: (hole, nth) => targetFill(hole, nth === 0 ? C : B),
      rolledDice: (hole, nth) => dice(hole, nth === 0 ? [1, 1, 1] : [2, 2]),
    });

    expect(hp(session, B)).toBe(32);
    isOver(session, { slots: 1 });
  });

  test("G4: a Longsword that has hit asks no damage", () => {
    const turn = readied(
      withCat(
        started(fighter(W, 20), burner(A, 10), who(B, 5, "fighter")),
        B,
        C,
      ),
      A,
      W,
    );
    const { session, log } = play(
      turn,
      characterAttackSubjectForTest(turn.state, W, "Longsword"),
      {
        targetChoice: (hole) => attackTargetFill(hole, W, C),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: allFail(A, W, C),
        rolledDice: (hole) => dice(hole, [1, 1, 1]),
      },
      { restore, onWindow: releasing(A) },
    );

    expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(1);
    isOver(session, { slots: 0 });
  });

  test("G6: a save spell on the Cat and another still hurts the other", () => {
    const { session, log } = aimed(
      "fireball",
      {
        savingThrowOutcome: (hole, nth) =>
          (nth === 0 ? allFail(W, C, B) : allFail(A, W, C))(hole),
        rolledDice: (hole, nth) =>
          dice(hole, nth === 0 ? [1, 1, 1] : [1, 1, 1, 1, 1, 1, 1, 1]),
      },
      "saveFailed",
    );

    expect(log).toContain("window:saveFailed");
    expect(hp(session, B)).toBe(32);
    isOver(session, { slots: 1 });
  });
});

describe.each(MODES)("before the step is over, %s", (_mode, restore) => {
  /** W's Fire Bolt has hit B. A's cone goes off, and then D's. */
  const twoCones = (second: readonly CombatantId[]) => {
    const places: unknown[] = [];
    const turn = readied(
      nextTurnOf(
        withCat(
          started(
            who(W, 20, "wizard", [], {}, ["fire_bolt"]),
            burner(A, 10),
            burner(D, 9),
            who(B, 5, "fighter"),
          ),
          W,
          C,
        ),
        W,
      ),
      A,
      D,
    );
    const both = nextTurnOf(
      play(turn, cast(turn, "burning_hands", "attackHit"), {}).session,
      W,
    );
    const releases: OnWindow = (window, state) =>
      releasing(window.decisionHole.eligibleResponders[0]!)(window, state);
    const played = play(
      both,
      cast(both, "fire_bolt"),
      {
        targetChoice: (hole) => targetFill(hole, B),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: (hole, nth, state) => {
          places.push(placeOf(state, C));
          return (nth === 0 ? allFail(A, W, C) : allFail(D, ...second))(hole);
        },
        rolledDice: (hole, nth) => dice(hole, nth < 2 ? [1, 1, 1] : [5, 5]),
      },
      { restore, onWindow: releases },
    );
    return { ...played, places };
  };

  test("G7 and G13: the second cone can't reach the Cat", () => {
    expect(() => twoCones([W, C])).toThrow("isn't on the battlefield");

    const { session, places } = twoCones([W]);
    expect(places).toEqual([undefined, "disappeared"]);
    expect([hp(session, W), hp(session, B)]).toEqual([34, 30]);
    expect(present(session)).toEqual([W, A, D, B]);
  });

  /** A Paladin with 1 Hit Point, whom any cone kills outright, and a steed. */
  const mounted = (...others: Parameters<typeof started>) => {
    const opened = started(
      who(PALADIN, 20, "paladin", ["find_steed"], { currentHp: 1, maxHp: 1 }),
      burner(A, 10),
      ...others,
    );
    return play(opened, cast(opened, "find_steed"), {
      summonedCreaturePlacement: (hole) =>
        summonedCreaturePlacementFill(hole, { combatantId: STEED }),
    }).session;
  };

  test("G8: Fire Shield has nothing to burn once the steed is gone", () => {
    const opened = nextTurnOf(
      mounted(
        who(B, 5, "wizard", [], {
          classLevels: [{ className: "wizard", level: 7 }],
          spellcasting: wizardSpellcasting({
            className: "wizard",
            preparedSpells: [spellRecord("fire_shield")],
            spellSlots: [{ spellLevel: 4, count: 1 }],
          }),
        }),
      ),
      B,
    );
    const warded = play(opened, cast(opened, "fire_shield"), {
      damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
    }).session;
    const turn = readied(warded, A, STEED);
    const slam = discoverBattleActs(turn).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    if (slam === undefined) throw new Error("Expected the Slam.");
    const { session } = play(
      turn,
      slam.subject,
      {
        targetChoice: (hole) => attackTargetFill(hole, STEED, B),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: allFail(A, PALADIN),
        rolledDice: (hole, nth) => dice(hole, nth === 0 ? [4, 4, 4] : [4]),
        attackDamageDisposition: ordinaryDamage,
      },
      { restore, onWindow: releasing(A) },
    );

    // The steed's hit has landed (ASSUMPTIONS.md A190): 1d8 + 2.
    expect(hp(session, B)).toBe(34);
    expect(present(session)).toEqual([PALADIN, A, B]);
    expect(offers(session, "resolveMeleeHitRetaliatoryDamage")).toEqual([]);
    expect(nothingIsOpen(session)).toBe(true);
    expect(actorOf(session)).toBe(A);
    expect(session.state.currentTurnStart).not.toBe("started");
  });

  test("G9: a grapple on the steed ends with its Paladin", () => {
    const turn = readied(
      mounted(
        who(W, 19, "wizard", [], {}, ["fire_bolt"]),
        fighter(B, 5),
        fighter(D, 4),
      ),
      A,
      W,
    );
    const held = battleRuntimeSessionWithState(turn, {
      ...turn.state,
      grapples: [
        {
          grapplerId: D,
          targetId: STEED,
          escapeDc: difficultyClass(13),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    });
    const holds: number[] = [];
    play(
      held,
      cast(held, "fire_bolt"),
      {
        targetChoice: (hole) => targetFill(hole, B),
        attackRoll: (hole) => attack(hole, 15),
        savingThrowOutcome: allFail(A, PALADIN),
        rolledDice: (hole, nth, state) => {
          holds.push(state.grapples.length);
          return dice(hole, nth === 0 ? [4, 4, 4] : [5, 5]);
        },
      },
      { restore, onWindow: releasing(A) },
    );

    // Before the cone's damage, and before the bolt's.
    expect(holds).toEqual([1, 0]);
  });
});

/** D strikes the creature that leaves its reach on its own turn. */
const struckOnTheMove = (
  session: BattleRuntimeSession,
  answers: Partial<Answers>,
  options: { readonly restore: boolean; readonly then?: OnWindow },
) => {
  const movement = (hole: Ask<"movement">) =>
    movementFill(hole, {
      distanceFeet: 10,
      provokedOpportunityAttacks: [
        {
          reactorId: D,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(
            characterAttackSubjectForTest(session.state, D, "Longsword"),
          ),
        },
      ],
    });
  return play(
    session,
    command(session, "move"),
    {
      movement,
      attackRoll: (hole) => attack(hole, 15),
      rolledDice: (hole) => dice(hole, [8]),
      attackDamageDisposition: ordinaryDamage,
      ...answers,
    },
    {
      restore: options.restore,
      onWindow: (window, state) => {
        const strike = window.choices.find(
          (choice) =>
            choice.kind === "nestedProcedure" &&
            choice.subject.command === "opportunityAttack",
        );
        return strike === undefined
          ? options.then?.(window, state)
          : {
              kind: "resolve",
              responderId: D,
              choice: opportunityAttackProcedureSelectionForTest(strike),
            };
      },
    },
  );
};

describe.each(MODES)("on its own turn, %s", (_mode, restore) => {
  /**
   * W keeps `flyer` in the air. The Cat moves, D's Opportunity Attack hits it, and
   * A's cone drops it and breaks W's Concentration.
   */
  const shotDown = (flyer: CombatantId) => {
    const opened = withCat(
      started(
        who(W, 20, "wizard", ["fly"]),
        burner(A, 10),
        fighter(B, 8),
        fighter(D, 7),
      ),
      W,
      C,
    );
    const aloft = play(opened, cast(opened, "fly"), {
      targetChoice: (hole) =>
        knownWillingSpellTargetFill(hole, "fly", W, flyer),
    }).session;
    return struckOnTheMove(
      readied(aloft, A, C),
      {
        savingThrowOutcome: allFail(A, W, C),
        rolledDice: (hole) => dice(hole, [1, 1, 1]),
        concentrationSavingThrow: loses,
      },
      { restore, then: releasing(A) },
    );
  };

  test("G5 and G10: it is neither struck nor asked for its fall", () => {
    const { session, log } = shotDown(C);

    expect(log.filter((entry) => entry === "rolledDice")).toHaveLength(1);
    expect(requireCombatant(session.state, D).reactionAvailable).toBe(false);
    expect(present(session)).toEqual([W, A, B, D]);
    expect(offers(session, "resolveGrantedFlightEnd")).toEqual([]);
    expect(offers(session, "startTurn")).toEqual([W]);
  });

  test("G11: the other creature falls, and the Cat doesn't wait for that", () => {
    const { session } = shotDown(B);

    expect(present(session)).toEqual([W, A, B, D]);
    expect(session.state.companions.get(W)).toMatchObject({
      status: "disappearedAtZeroHitPoints",
    });
    expect(offers(session, "resolveGrantedFlightEnd")).toEqual([B]);
    const { session: down } = play(
      session,
      command(session, "resolveGrantedFlightEnd"),
      {
        grantedFlightEndDisposition: (hole) => ({
          kind: hole.kind,
          holeId: hole.holeId,
          value: { kind: "notAloft" },
        }),
      },
      { restore },
    );
    expect(actorOf(down)).toBe(W);
    expect(offers(down, "startTurn")).toEqual([W]);
  });

  const legendaryActs = (session: BattleRuntimeSession) =>
    discoverBattleActs(session).filter(
      ({ subject }) => subject.actorId === LEGEND,
    ).length;

  test.each(["a familiar", "a goblin"])(
    "G12: Legendary Actions follow the turn on which %s goes",
    (victim) => {
      const fight = (...victims: Combatants) =>
        startBattleSessionRight({
          battleId: battleId("legend"),
          combatants: [
            fighter(W, 20),
            ...victims,
            fighter(D, 7),
            statBlockCreature({
              combatantId: LEGEND,
              statBlock: legendaryActionStatBlock(),
              initiative: 2,
            }),
          ],
        });
      const party =
        victim === "a familiar"
          ? withCat(fight(), W, C, 15)
          : fight(
              statBlockCreatureInit({
                combatantId: C,
                initiative: 15,
                currentHp: 1,
              }),
            );
      const { session } = struckOnTheMove(
        nextTurnOf(party, C),
        {},
        { restore },
      );
      const next = play(session, command(session, "startTurn"), {}).session;

      expect(actorOf(next)).toBe(D);
      expect(legendaryActs(next)).toBeGreaterThan(0);
      // The next act closes the window.
      const acted = play(next, command(next, "dropProne"), {}).session;
      expect(legendaryActs(acted)).toBe(0);
    },
  );
});

test("G14: a steed that is the only creature left stays listed, and does nothing", () => {
  const opened = started(who(PALADIN, 20, "paladin", ["find_steed"]));
  const ridden = play(opened, cast(opened, "find_steed"), {
    summonedCreaturePlacement: (hole) =>
      summonedCreaturePlacementFill(hole, { combatantId: STEED }),
  }).session;
  const alone = battleRuntimeSessionWithState(
    ridden,
    removeBattleCombatantsRight({
      state: ridden.state,
      combatantIds: [PALADIN],
    }),
  );
  const dead = battleRuntimeSessionWithState(alone, {
    ...alone.state,
    combatants: damaged(alone, STEED, 0).state.combatants,
  });

  expect(placeOf(dead.state, STEED)).toBe("disappeared");
  expect(discoverBattleActs(dead)).toEqual([]);
});
