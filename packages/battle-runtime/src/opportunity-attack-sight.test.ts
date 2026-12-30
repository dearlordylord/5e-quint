// SRD 5.2.1 playing-the-game.md, "Opportunity Attacks": "You can make an
// Opportunity Attack when a creature that you can see leaves your reach."
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  opportunityAttackExecutionCandidates,
  opportunityAttackThreatsForMovement,
} from "./battle-reducer/movement-speed.ts";
import type {
  BattleObserverSense,
  ObserverSightLineFacts,
} from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  battleId,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  movementFill,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import {
  battleObserverSensesForContext,
  discoverBattleActs,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import {
  withBlindedCombatant,
  withInvisibleCombatant,
} from "./opportunity-attack-sight.test-support.ts";

const LIT: ObserverSightLineFacts = {
  hasSightLine: true,
  illumination: "brightLight",
};
const DARK: ObserverSightLineFacts = {
  hasSightLine: true,
  illumination: "darkness",
};

function goblinTurnSession(
  sense?: "blindsight" | "darkvision" | "truesight",
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:opportunity-attack-sight"),
    combatants: [
      characterSeed({
        initiative: 1,
        characterUnitRefs:
          sense === undefined
            ? []
            : [
                {
                  unit: senseFeature(sense, 30, "fighter"),
                  supportProfiles: [],
                },
              ],
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
}

function fighterThreat(
  state: BattleState,
  facts: {
    readonly distanceFeet?: number;
    readonly moverSightFacts?: ObserverSightLineFacts;
  },
) {
  return {
    reactorId: fighterId,
    distanceFeet: movementFeet(facts.distanceFeet ?? 5),
    ...(facts.moverSightFacts === undefined
      ? {}
      : { moverSightFacts: facts.moverSightFacts }),
    ...attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(state, "Longsword"),
    ),
  };
}

function fighterCandidates(state: BattleState) {
  return ["Longsword", "Unarmed Strike"].map((attackName) => ({
    reactorId: fighterId,
    selection: attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(state, attackName),
    ),
    reachFeet: 5,
  }));
}

type SightCase = {
  readonly name: string;
  readonly reactorBlinded?: true;
  readonly moverInvisible?: true;
  readonly senses: readonly BattleObserverSense[];
  readonly distanceFeet?: number;
  readonly moverSightFacts?: ObserverSightLineFacts;
  readonly opens: boolean | "asks";
};

const blindsight = { kind: "blindsight", rangeFeet: 10 } as const;
const truesight = { kind: "truesight", rangeFeet: 10 } as const;

/** Facts for a nearer mover, which TypeScript lets a caller reuse here. */
const nearerPlace = { ...LIT, distanceFeet: 5, cover: "none" } as const;

const SIGHT_CASES: readonly SightCase[] = [
  { name: "plain sight, no facts", senses: [], opens: true },
  { name: "Blinded", reactorBlinded: true, senses: [], opens: false },
  {
    name: "Blinded with Blindsight at its range",
    reactorBlinded: true,
    senses: [blindsight],
    distanceFeet: 10,
    opens: true,
  },
  {
    name: "Blinded with Blindsight past its range",
    reactorBlinded: true,
    senses: [blindsight],
    distanceFeet: 15,
    opens: false,
  },
  {
    name: "Blinded with Blindsight past its range, facts stating a nearer place",
    reactorBlinded: true,
    senses: [blindsight],
    distanceFeet: 15,
    moverSightFacts: nearerPlace,
    opens: false,
  },
  {
    name: "Blinded with Truesight, which needs working eyes",
    reactorBlinded: true,
    senses: [truesight],
    opens: false,
  },
  { name: "Invisible mover", moverInvisible: true, senses: [], opens: false },
  {
    name: "Invisible mover in Truesight's range, line not stated",
    moverInvisible: true,
    senses: [truesight],
    opens: "asks",
  },
  {
    name: "Invisible mover in Truesight's range, open line",
    moverInvisible: true,
    senses: [truesight],
    moverSightFacts: LIT,
    opens: true,
  },
  {
    name: "Invisible mover in Truesight's range, no line",
    moverInvisible: true,
    senses: [truesight],
    moverSightFacts: { ...LIT, hasSightLine: false },
    opens: false,
  },
  {
    name: "Invisible mover past Truesight's range, line not stated",
    moverInvisible: true,
    senses: [truesight],
    distanceFeet: 15,
    opens: false,
  },
  {
    name: "Darkness",
    senses: [],
    moverSightFacts: DARK,
    opens: false,
  },
  {
    name: "Darkness with Darkvision",
    senses: [{ kind: "darkvision", rangeFeet: 60 }],
    moverSightFacts: DARK,
    opens: true,
  },
  {
    name: "magical Darkness with Darkvision",
    senses: [{ kind: "darkvision", rangeFeet: 60 }],
    moverSightFacts: { ...DARK, obscuredBy: "magicalDarkness" },
    opens: false,
  },
  {
    name: "fog",
    senses: [truesight],
    moverSightFacts: { ...LIT, obscuredBy: "heavyObscurement" },
    opens: false,
  },
  {
    name: "fog with Blindsight",
    senses: [blindsight],
    moverSightFacts: { ...LIT, obscuredBy: "heavyObscurement" },
    opens: true,
  },
  {
    name: "Tremorsense, which isn't sight",
    reactorBlinded: true,
    senses: [{ kind: "tremorsense", rangeFeet: 60 }],
    opens: false,
  },
];

describe("an Opportunity Attack needs the reactor to see the mover", () => {
  test.each(SIGHT_CASES)("$name: $opens", (sightCase) => {
    const { state } = goblinTurnSession();
    const blinded =
      sightCase.reactorBlinded === true
        ? withBlindedCombatant(state, fighterId)
        : state;
    const threat = fighterThreat(state, sightCase);
    const result = opportunityAttackThreatsForMovement(
      sightCase.moverInvisible === true
        ? withInvisibleCombatant(blinded, goblinId)
        : blinded,
      {
        moverId: goblinId,
        speedKind: "walk",
        movementCostFeet: movementFeet(5),
        provokedOpportunityAttacks: [threat],
        spendsTurnMovement: true,
      },
      () => sightCase.senses,
    );
    expect(result).toEqual(
      sightCase.opens === "asks"
        ? {
            tag: "invalid",
            message:
              "Whether an Opportunity Attack's reactor sees the mover depends on its Truesight's line: supply the threat's moverSightFacts.",
          }
        : { tag: "ok", threats: sightCase.opens ? [threat] : [] },
    );
  });

  test("a mover's reactor that can't take Reactions isn't asked about sight", () => {
    const { state } = goblinTurnSession();
    const invisible = withInvisibleCombatant(state, goblinId);
    const fighter = invisible.combatants.get(fighterId);
    if (fighter === undefined) throw new Error("Expected the Fighter.");
    expect(
      opportunityAttackThreatsForMovement(
        {
          ...invisible,
          combatants: new Map(invisible.combatants).set(fighterId, {
            ...fighter,
            reactionAvailable: false,
          }),
        },
        {
          moverId: goblinId,
          speedKind: "walk",
          movementCostFeet: movementFeet(5),
          provokedOpportunityAttacks: [fighterThreat(state, {})],
          spendsTurnMovement: true,
        },
        () => [truesight],
      ),
    ).toEqual({ tag: "ok", threats: [] });
  });
});

describe("a character's own senses reach its Opportunity Attacks", () => {
  const subject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const;
  function movementQuestion(session: BattleRuntimeSession) {
    const asked = resolveBattleRuntimeSubject({ session, subject, fills: [] });
    if (
      asked.tag !== "needsHoles" ||
      asked.envelope.frontier.kind !== "holes"
    ) {
      throw new Error("Expected the movement hole.");
    }
    return findHole(asked.envelope.frontier.holes, "movement");
  }
  /** The question that comes with the Move among the turn's acts. */
  function offeredMove(session: BattleRuntimeSession) {
    const act = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "move",
    );
    return findHole(act?.initialHoles ?? [], "movement");
  }
  function goblinMoves(
    session: BattleRuntimeSession,
    moverSightFacts?: ObserverSightLineFacts,
  ) {
    const moved = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [
        movementFill(movementQuestion(session), {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            fighterThreat(
              session.state,
              moverSightFacts === undefined ? {} : { moverSightFacts },
            ),
          ],
        }),
      ],
    });
    return moved.tag === "needsHoles"
      ? moved.envelope.frontier.kind
      : moved.tag;
  }

  test.each([
    { sense: undefined, outcome: "resolved", candidate: false },
    { sense: "blindsight", outcome: "interruptDecision", candidate: true },
  ] as const)(
    "a Blinded Fighter with $sense: $outcome",
    ({ sense, outcome, candidate }) => {
      const session = goblinTurnSession(sense);
      const blinded = battleRuntimeSessionForTest({
        ...session,
        state: withBlindedCombatant(session.state, fighterId),
      });
      expect(goblinMoves(blinded)).toBe(outcome);
      // Blindsight needs neither light nor a line, so only cover is asked for.
      const reactors = candidate
        ? [
            {
              reactorId: fighterId,
              reachesFeet: [5],
              factRequests: [{ field: "cover" }],
            },
          ]
        : [];
      expect(movementQuestion(blinded).opportunityAttackReactors).toEqual(
        reactors,
      );
      expect(offeredMove(blinded).opportunityAttackReactors).toEqual(reactors);
      expect(
        opportunityAttackExecutionCandidates(
          blinded.state,
          fighterId,
          goblinId,
          battleObserverSensesForContext(blinded.context),
        ),
      ).toEqual(candidate ? fighterCandidates(blinded.state) : []);
    },
  );

  test.each([
    { sense: undefined, outcome: "resolved" },
    { sense: "darkvision", outcome: "interruptDecision" },
  ] as const)("a Fighter with $sense in Darkness: $outcome", (row) => {
    expect(goblinMoves(goblinTurnSession(row.sense), DARK)).toBe(row.outcome);
  });

  test("a Fighter with Truesight is a candidate against an Invisible mover before the table places it", () => {
    const session = goblinTurnSession("truesight");
    const state = withInvisibleCombatant(session.state, goblinId);
    const senses = battleObserverSensesForContext(session.context);
    expect(
      opportunityAttackExecutionCandidates(state, fighterId, goblinId, senses),
    ).toEqual(fighterCandidates(state));
    // The battle records the Fighter's senses, so it needs no session for them.
    expect(
      opportunityAttackExecutionCandidates(state, fighterId, goblinId),
    ).toEqual(fighterCandidates(state));
    expect(
      movementQuestion(battleRuntimeSessionForTest({ ...session, state }))
        .opportunityAttackReactors,
    ).toEqual([
      {
        reactorId: fighterId,
        reachesFeet: [5],
        factRequests: [
          { field: "cover" },
          { field: "moverSightFacts", required: true },
        ],
      },
    ]);
  });
});
