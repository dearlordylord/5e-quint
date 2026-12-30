// A familiar that drops to 0 Hit Points is gone at once, and nobody else loses
// what was open. Expected results, written before the fix:
// docs/design/battle-execution/experiments/counterexamples/leaving-battle/README.md
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  fallen,
  landing,
  rawFallDamageFill,
} from "./fall-damage.test-support.ts";
import { withKilledCreature } from "./revivify.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  characterSeed,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyDeclarationFillForTest,
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { askedHole } from "./battle-play.test-support.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { damaged } from "./find-steed.test-support.ts";
import {
  A,
  B,
  C,
  W,
  actorOf,
  allFail,
  askedOf,
  attack,
  cast,
  dice,
  endTurn,
  failsAlone,
  hp,
  nextTurnOf,
  play,
  reacting,
  rebuker,
  releasing,
  slotsSpent,
  started,
  who,
  withCat,
  type Ask,
  type Played,
} from "./hunt-areas-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  flamingSphereAreaFill,
  spawnedCompanionTouchSpellTargetFill,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

const D = combatantId("d");

/** A Fighter with 40 Hit Points and a Longsword. */
const armedFighter = (id: CombatantId, initiative: number) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    currentHp: 40,
    maxHp: 40,
  });

const gone = (session: BattleRuntimeSession, id: CombatantId) =>
  !session.state.combatants.has(id);
const roundOf = (session: BattleRuntimeSession) =>
  snapshotBattle(session.state).round;
const actionsLeft = ({ state }: BattleRuntimeSession) =>
  state.currentTurnResources.actionResources.length;
const mayReact = (session: BattleRuntimeSession, id: CombatantId) =>
  requireCombatant(session.state, id).reactionAvailable;
const nothingIsOpen = ({ state }: BattleRuntimeSession) =>
  state.interruptStack.length === 0 &&
  state.subjectResolutionPhase.kind === "subjectSelection";
/** How the owner's familiar is recorded once it is gone. */
const recordedAsDropped = (session: BattleRuntimeSession, owner = W) => {
  expect(session.state.companions.get(owner)).toMatchObject({
    status: "disappearedAtZeroHitPoints",
    resolvedStatBlockId: "stat_block_cat",
  });
};

const actFor = (
  session: BattleRuntimeSession,
  is: (subject: BattleSubject) => boolean,
): BattleSubject => {
  const act = discoverBattleActs(session).find(({ subject }) => is(subject));
  if (act === undefined) throw new Error("Expected the act.");
  return act.subject;
};

describe.each(MODES)(
  "the Wizard's familiar is dropped by a readied cone, %s",
  (_mode, restore) => {
    // A's cone deals 3. What it answers deals 10 to B.
    const readied = (party: BattleRuntimeSession) => {
      const turn = nextTurnOf(party, A);
      return nextTurnOf(
        play(turn, cast(turn, "burning_hands", "attackHit"), {}).session,
        W,
      );
    };
    const struck = (
      session: BattleRuntimeSession,
      caught: readonly CombatantId[],
    ) =>
      play(
        session,
        cast(session, "fire_bolt"),
        {
          targetChoice: (hole) => targetFill(hole, B),
          attackRoll: (hole) => attack(hole, 15),
          savingThrowOutcome: allFail(A, ...caught),
          rolledDice: (hole, nth) => dice(hole, nth === 0 ? [1, 1, 1] : [5, 5]),
        },
        { restore, onWindow: releasing(A) },
      ).session;
    const goesOn = (session: BattleRuntimeSession) => {
      expect([hp(session, B), hp(session, W)]).toEqual([30, 37]);
      expect(actionsLeft(session)).toBe(0);
      expect(nothingIsOpen(session)).toBe(true);
      expect(actorOf(session)).toBe(W);
    };
    const party = (casterClass: "wizard" | "paladin" = "wizard") =>
      started(
        who(W, 20, casterClass, ["find_steed"], {}, ["fire_bolt"]),
        who(A, 10, "wizard", ["burning_hands"]),
        who(B, 5, "fighter"),
      );

    test("L3 and L12: the hit stands, and the familiar is recorded as dropped", () => {
      const session = struck(readied(withCat(party(), W, C)), [W, C]);

      goesOn(session);
      expect(gone(session, C)).toBe(true);
      recordedAsDropped(session);
      expect(actorOf(endTurn(session).session)).toBe(A);
    });

    test("L10: the same with a steed", () => {
      const opened = party("paladin");
      const mounted = play(opened, cast(opened, "find_steed"), {
        summonedCreaturePlacement: (hole) =>
          summonedCreaturePlacementFill(hole, { combatantId: C }),
      }).session;
      const session = struck(readied(damaged(mounted, C, 1)), [W, C]);

      goesOn(session);
      expect(gone(session, C)).toBe(true);
      expect(actorOf(endTurn(session).session)).toBe(A);
    });

    test("L11: two familiars in one cone", () => {
      const session = struck(
        readied(withCat(withCat(party(), W, C), B, D, 2)),
        [W, C, D],
      );

      goesOn(session);
      expect([gone(session, C), gone(session, D)]).toEqual([true, true]);
      recordedAsDropped(session, W);
      recordedAsDropped(session, B);
      expect(actorOf(endTurn(session).session)).toBe(A);
    });

    test("L8: the touch that it had delivered still hurts", () => {
      const turn = readied(
        withCat(
          started(
            who(W, 20, "wizard", ["find_familiar"], {}, ["shocking_grasp"]),
            who(A, 10, "wizard", ["burning_hands"]),
            who(B, 5, "fighter"),
          ),
          W,
          C,
        ),
      );
      const touch = discoverBattleActs(turn).find(
        (act) =>
          act.subject.tag === "spawnedCompanionTouchSpellProxy" &&
          battleActSpellPresentation(act)?.invocation.spellId ===
            "shocking_grasp",
      );
      if (touch === undefined) throw new Error("Expected the Cat's touch.");
      const { session } = play(
        turn,
        touch.subject,
        {
          spawnedCompanionConnection: (hole) => ({
            kind: hole.kind,
            holeId: hole.holeId,
            value: { withinRange: true },
          }),
          targetChoice: (hole) =>
            spawnedCompanionTouchSpellTargetFill({ hole, targetId: B }),
          attackRoll: (hole) => attack(hole, 15),
          savingThrowOutcome: allFail(A, W, C),
          rolledDice: (hole, nth) => dice(hole, nth === 0 ? [1, 1, 1] : [2, 3]),
        },
        { restore, onWindow: releasing(A) },
      );

      expect([hp(session, B), hp(session, W)]).toEqual([35, 37]);
      expect(actionsLeft(session)).toBe(0);
      expect(gone(session, C)).toBe(true);
      // Its Reaction went into the touch.
      expect(session.state.companions.get(W)).toMatchObject({
        status: "disappearedAtZeroHitPoints",
        reactionAvailable: false,
      });
      expect(nothingIsOpen(session)).toBe(true);
    });
  },
);

describe.each(MODES)("the area of its own Wizard, %s", (_mode, restore) => {
  const burned = (
    party: BattleRuntimeSession,
    caught: readonly CombatantId[],
  ): Played =>
    play(
      party,
      cast(party, "burning_hands"),
      {
        savingThrowOutcome: (hole, nth) =>
          (nth === 0 ? allFail(W, ...caught) : failsAlone(W))(hole),
        rolledDice: (hole, nth) => dice(hole, nth === 0 ? [3, 3, 2] : [1, 1]),
      },
      { restore, onWindow: reacting(A, B) },
    );

  test("L6: both Warlocks still answer, and the Wizard's turn goes on", () => {
    const { session, log } = burned(
      withCat(
        started(
          who(W, 20, "wizard", ["burning_hands"]),
          rebuker(A, 10),
          rebuker(B, 5),
        ),
        W,
        C,
      ),
      [C, A, B],
    );

    expect(log.filter((entry) => entry === "window:afterDamage")).toHaveLength(
      2,
    );
    expect([W, A, B].map((id) => hp(session, id))).toEqual([36, 32, 32]);
    expect([W, A, B].map((id) => slotsSpent(session, id))).toEqual([1, 1, 1]);
    expect(actionsLeft(session)).toBe(0);
    expect(gone(session, C)).toBe(true);
    expect(actorOf(session)).toBe(W);
    expect(actorOf(endTurn(session).session)).toBe(A);
  });

  test("L9: the Wizard is alone afterwards, and has the next round too", () => {
    const { session } = burned(
      withCat(started(who(W, 20, "wizard", ["burning_hands"])), W, C),
      [C],
    );

    expect([...session.state.combatants.keys()]).toEqual([W]);
    expect(actorOf(session)).toBe(W);
    expect(slotsSpent(session, W)).toBe(1);
    const next = endTurn(session).session;
    expect([actorOf(next), roundOf(next)]).toEqual([W, 2]);
  });
});

/** The Wizard has the Cat, and two Fighters are in the fight. */
const armed = () =>
  withCat(
    started(
      who(W, 20, "wizard", ["flaming_sphere"]),
      armedFighter(A, 10),
      armedFighter(B, 5),
    ),
    W,
    C,
  );

describe.each(MODES)("its own turn and move, %s", (_mode, restore) => {
  /** The Cat leaves the reach of these, each with a Longsword. */
  const leaves =
    (session: BattleRuntimeSession, ...reactors: readonly CombatantId[]) =>
    (hole: Ask<"movement">) =>
      movementFill(hole, {
        distanceFeet: 10,
        provokedOpportunityAttacks: reactors.map((reactorId) => ({
          reactorId,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(
            characterAttackSubjectForTest(
              session.state,
              reactorId,
              "Longsword",
            ),
          ),
        })),
      });
  /** A strikes at what leaves its reach. */
  const strikes = (window: Parameters<typeof reactorOf>[0]) =>
    reactorOf(window);
  const reactorOf = (
    window: Parameters<ReturnType<typeof reacting>>[0],
  ): ReturnType<ReturnType<typeof reacting>> => {
    const choice = window.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "opportunityAttack",
    );
    const [responderId] = window.decisionHole.eligibleResponders;
    return choice === undefined || responderId === undefined
      ? undefined
      : {
          kind: "resolve",
          responderId,
          choice: opportunityAttackProcedureSelectionForTest(choice),
        };
  };
  const hits = {
    attackRoll: (hole: Ask<"attackRoll">) => attack(hole, 15),
    rolledDice: (hole: Ask<"rolledDice">) => dice(hole, [4]),
    attackDamageDisposition: (hole: Ask<"attackDamageDisposition">) => ({
      kind: hole.kind,
      holeId: hole.holeId,
      value: { kind: "ordinaryDamage" as const },
    }),
  };

  test("L5: one Opportunity Attack drops it, and the next has no target", () => {
    const turn = nextTurnOf(armed(), C);
    const { session, log } = play(
      turn,
      actFor(
        turn,
        (subject) =>
          subject.tag === "runtimeCommand" && subject.command === "move",
      ),
      { ...hits, movement: leaves(turn, A, B) },
      { restore, onWindow: strikes },
    );

    expect(
      log.filter((entry) => entry === "window:opportunityAttack"),
    ).toHaveLength(1);
    expect([mayReact(session, A), mayReact(session, B)]).toEqual([false, true]);
    expect(gone(session, C)).toBe(true);
    // The Cat was last in the order: the next turn is the Wizard's, not begun.
    expect([actorOf(session), roundOf(session)]).toEqual([W, 2]);
    expect(session.state.currentTurnStart).not.toBe("started");
    expect(nothingIsOpen(session)).toBe(true);
  });

  test("L7: it drops in its own Reaction, and the Wizard's turn goes on", () => {
    const turn = nextTurnOf(armed(), C);
    const readied = nextTurnOf(
      play(
        turn,
        actFor(
          turn,
          (subject) => subject.tag === "action" && subject.action === "ready",
        ),
        {
          readyDeclaration: (hole) =>
            readyDeclarationFillForTest(hole, "a noise", { kind: "movement" }),
        },
      ).session,
      W,
    );
    const { session, log } = play(
      readied,
      actFor(
        readied,
        (subject) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "reportReadyTrigger",
      ),
      { ...hits, movement: leaves(readied, A) },
      {
        restore,
        onWindow: (window) => {
          const strike = strikes(window);
          if (strike !== undefined) return strike;
          expect(window.decisionHole.eligibleResponders).toEqual([C]);
          return {
            kind: "resolve",
            responderId: C,
            choice: {
              kind: "releaseReadiedMovement",
              fills: window.choices.flatMap((choice) =>
                choice.kind === "nestedProcedure"
                  ? choice.initialHoles.flatMap((hole) =>
                      hole.kind === "movement"
                        ? [leaves(readied, A)(hole)]
                        : [],
                    )
                  : [],
              ),
            },
          };
        },
      },
    );

    expect(log).toContain("window:opportunityAttack");
    expect(gone(session, C)).toBe(true);
    expect(actorOf(session)).toBe(W);
    expect(actionsLeft(session)).toBe(1);
    expect(nothingIsOpen(session)).toBe(true);
    expect(actorOf(endTurn(session).session)).toBe(A);
  });

  test("L1 and L2: it drops as the last turn of the round ends", () => {
    const opened = armed();
    let session = endTurn(
      play(opened, cast(opened, "flaming_sphere"), {
        spellAreaChoice: (hole) => flamingSphereAreaFill(hole),
      }).session,
    ).session;
    while (actorOf(session) !== C) session = endTurn(session).session;
    const ended = play(
      session,
      actFor(
        session,
        (subject) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "movableZoneSave",
      ),
      {
        savingThrowOutcome: failsAlone(C),
        rolledDice: (hole) => dice(hole, [4, 4]),
      },
      { restore },
    );

    expect(askedOf(ended, "savingThrowOutcome")).toHaveLength(1);
    expect(gone(ended.session, C)).toBe(true);
    recordedAsDropped(ended.session);
    expect([actorOf(ended.session), roundOf(ended.session)]).toEqual([W, 2]);
    expect(ended.session.state.currentTurnStart).toBe("started");
    expect(actionsLeft(ended.session)).toBe(1);
    expect(actorOf(endTurn(ended.session).session)).toBe(A);
  });
});

test("L13: it drops on its turn when everybody else is dead", () => {
  const turn = nextTurnOf(armed(), C);
  const alone = [W, A, B].reduce(withKilledCreature, turn);
  const open = landing(fallen(alone, C));
  if (open.pending === null) throw new Error("Expected the landing.");
  const landed = resolveBattleSubject({
    state: open.session.state,
    subject: open.pending.subject,
    fills: [rawFallDamageFill(askedHole(open, "fallDamageLanding"), 60)],
  });
  if (landed.tag !== "resolved") throw new Error(landed.tag);
  const { state } = landed;

  expect(state.combatants.has(C)).toBe(false);
  expect(state.companions.get(W)).toMatchObject({
    status: "disappearedAtZeroHitPoints",
  });
});
