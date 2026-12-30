// RAW: .references/srd-5.2.1/rules-glossary.md:1187-1189, "Prone": "Your only
// movement options are to crawl or to spend an amount of movement equal to half
// your Speed (round down) to right yourself", and "An attack roll against you
// has Advantage if the attacker is within 5 feet of you."
// RAW: .references/srd-5.2.1/playing-the-game.md:1100, "Opportunity Attacks":
// "The attack occurs right before it leaves your reach."
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  targetFill,
  admittedWeaponMasteryUnitRef,
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleId,
  battleObjectId,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  fighterId,
  findHole,
  goblinId,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyTriggerDescriptionForTest,
  requireAttackDamageDice,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  testMovementPath,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  triggeredUseDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { battleTablePositionId } from "./identity.ts";
import { STRAY_REACTION_ANSWER_MESSAGE } from "./battle-runtime-stray-reaction-answer.ts";
import {
  BattleHoleIdSchema,
  discoverBattleActCandidates,
  endTurn,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  combatantHasCondition,
  HIT,
  hpLost,
  monster,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import {
  executeCompelledApproachMovementFill,
  executeCompelledFleeMovementFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  commandUnitId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** A question id that nothing asks under. */
const STRAY_HOLE_ID = BattleHoleIdSchema.make("stray");

type SessionSeed = Parameters<
  typeof startBattleSessionRight
>[0]["combatants"][number];

const secondMonsterId = combatantId("second-monster");

const RAMS_FROM_20_FEET = {
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId: fighterId,
  movedFeet: movementFeet(20),
} as const;

/** A fighter, on whose turn the others make their Reaction attacks. */
const sessionWith = (...others: readonly SessionSeed[]) =>
  startBattleSessionRight({
    battleId: battleId("reaction-attack-session"),
    combatants: [
      characterSeed({ initiative: 10, currentHp: 200, maxHp: 200 }),
      ...others,
    ],
  });

const monsterAfter = (slug: string, id = goblinId) => monster(slug, id, 5);

/** A fighter with a mastered Warhammer, whose hit can push. */
const pushMaster = (initiative = 5) =>
  characterSeed({
    combatantId: goblinId,
    displayName: "Push Master",
    initiative,
    characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_push")],
    weaponMasteries: [{ weaponUnitId: unitId("weapon_warhammer") }],
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId("main:weapon_warhammer"),
        unitId: unitId("weapon_warhammer"),
        grip: "one_handed",
      },
    },
  });

type WithoutThreats<Value> = Value extends unknown
  ? Omit<Value, "provokedOpportunityAttacks">
  : never;
/** A declared move, less the Opportunity Attacks it provokes. */
type Movement = WithoutThreats<Parameters<typeof movementFill>[1]>;
type AttackSelection = ReturnType<
  typeof attackExecutionSelectionForSubjectForTest
>;

const monsterAttack = (
  state: BattleState,
  attackName: string,
  attackerId = goblinId,
): AttackSelection =>
  attackExecutionSelectionForSubjectForTest(
    statBlockAttackSubjectForTest(state, attackerId, attackName, "actions"),
  );

/** One on each die an attack's damage rolls. */
const lowestDamage = (hole: BattleHole) =>
  damageRollFillWithGroups(
    hole,
    requireAttackDamageDice(hole).map(({ dice }) =>
      Array.from({ length: Number(dice) }, () => 1),
    ),
  );

/** Answers a battle one question at a time, the way a host session does. */
function table(start: BattleRuntimeSession) {
  let at: Pick<
    Parameters<typeof settleBattleRuntimeTransaction>[0],
    "session" | "transaction"
  > = { session: start, transaction: null };
  const settle = (
    operation: Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["operation"],
  ): BattleRuntimeTransactionResult => {
    const result = settleBattleRuntimeTransaction({ ...at, operation });
    if (result.tag === "settled") {
      at = { session: result.session, transaction: null };
    } else if (result.tag === "needsHoles") {
      at = transactionNextAnswerForTest(result);
    } else {
      throw new Error(
        "message" in result.resolution ? result.resolution.message : result.tag,
      );
    }
    return result;
  };
  const frontierOf = (asked: BattleRuntimeTransactionResult) => {
    if (asked.tag !== "needsHoles") throw new Error("Expected a question.");
    return asked.resolution.envelope.frontier;
  };
  const answer = (
    asked: BattleRuntimeTransactionResult,
    ...fills: readonly BattleFill[]
  ) => {
    const frontier = frontierOf(asked);
    if (frontier.kind !== "holes") throw new Error("Expected holes.");
    return settle({
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills,
    });
  };
  /** The fighter declares a 30-foot walk that provokes each threat. */
  const walkAway = (
    threats: readonly (readonly [CombatantId, AttackSelection])[],
    movement: Movement = { distanceFeet: 30 },
  ) => {
    const asked = settle({
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", actorId: fighterId, command: "move" },
      fills: [],
    });
    return answer(
      asked,
      movementFill(transactionHoleForTest(asked, "movement"), {
        ...movement,
        provokedOpportunityAttacks: threats.map(([reactorId, selection]) => ({
          reactorId,
          distanceFeet: movementFeet(5),
          ...selection,
        })),
      }),
    );
  };
  const isOffered = (asked: BattleRuntimeTransactionResult) =>
    asked.tag === "needsHoles" &&
    asked.resolution.envelope.frontier.kind === "interruptDecision";
  /** The next creature takes the Opportunity Attack it is offered. */
  const takeOpportunity = (
    offered: BattleRuntimeTransactionResult,
    fills: readonly BattleFill[] = [],
  ) => {
    const frontier = frontierOf(offered);
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected a Reaction.");
    const choice = frontier.choices[0];
    if (choice?.kind !== "nestedProcedure" || !("reactorId" in choice.subject))
      throw new Error("Expected an Opportunity Attack.");
    return settle({
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: choice.subject.reactorId,
        choice: opportunityAttackProcedureSelectionForTest(choice, fills),
      }),
    });
  };
  /** What the attack's hit asks, a hit with the lowest damage. */
  const attackAnswer = (
    hole: BattleHole,
    facts: readonly TargetFact[],
  ): BattleFill => {
    if (hole.kind === "targetChoice" && hole.pushRequest !== undefined)
      return targetFill(hole, fighterId, facts);
    if (hole.kind === "targetChoice")
      return attackTargetFill(hole, goblinId, fighterId, undefined, facts);
    if (hole.kind === "attackRoll")
      return attackRollFill(
        hole,
        hole.rollMode === undefined ? HIT : { ...HIT, rollMode: hole.rollMode },
      );
    if (hole.kind === "simultaneousEffectOrder")
      return simultaneousEffectOrderFill(hole);
    if (hole.kind === "triggeredUseDecision")
      return triggeredUseDecisionFill(hole, "use");
    return lowestDamage(hole);
  };
  /** The readied attack of the monster at `goblinId`, released at the fighter. */
  const releaseReadied = (
    procedureRef: AttackSelection["procedureRef"],
    fills: readonly BattleFill[] = [],
  ) => {
    const reported = settle({
      kind: "ordinarySubject",
      subject: {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "reportReadyTrigger",
        readiedActorId: goblinId,
      },
      fills: [],
    });
    const frontier = frontierOf(reported);
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected the release decision.");
    return settle({
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId: fighterId,
          procedureRef,
          fills,
        },
      }),
    });
  };
  /** Answers what the attack asks until it is over. */
  const hit = (
    started: BattleRuntimeTransactionResult,
    facts: readonly TargetFact[] = [],
    until: (hole: BattleHole) => boolean = () => false,
  ) => {
    let result = started;
    for (;;) {
      if (result.tag !== "needsHoles") return result;
      const { frontier } = result.resolution.envelope;
      if (
        frontier.kind !== "holes" ||
        (frontier.replaySubject.tag !== "action" &&
          !("reactorId" in frontier.replaySubject))
      )
        return result;
      const [hole] = frontier.holes;
      if (hole === undefined) throw new Error("Expected a hole.");
      if (until(hole)) return result;
      result = answer(result, attackAnswer(hole, facts));
    }
  };
  return {
    settle,
    frontierOf,
    answer,
    walkAway,
    isOffered,
    takeOpportunity,
    releaseReadied,
    hit,
    state: () => at.session.state,
    /** The battle saved and loaded while it waits on a question. */
    reload: () => {
      const saved = Result.getOrThrow(
        retainBattleRuntimeContinuation(at.session, at.transaction),
      );
      at = Result.getOrThrow(
        restoreBattleRuntimeContinuation(structuredClone(saved)),
      );
    },
  };
}

const movementSpent = (state: BattleState) =>
  Number(state.combatants.get(fighterId)?.movementSpentFeet);

const settledOutcome = (result: BattleRuntimeTransactionResult) => {
  if (result.tag !== "settled")
    throw new Error(`Expected a settled move, got ${result.tag}.`);
  const { movements, shovePushes } = result.resolution;
  return { movements, shovePushes };
};

describe("a Reaction attack answered one question at a time", () => {
  test.each([
    ["dire_wolf", "Bite", 1 + 3, "prone"],
    ["crocodile", "Bite", 1 + 2, "restrained"],
    ["goblin_warrior", "Scimitar", 1 + 2, undefined],
  ] as const)(
    "%s's %s keeps the roll that hit through its damage",
    (slug, attackName, damage, condition) => {
      const session = sessionWith(monsterAfter(slug));
      const host = table(session);
      const attack = monsterAttack(session.state, attackName);
      const done = host.hit(
        host.takeOpportunity(host.walkAway([[goblinId, attack]])),
      );

      expect(done.tag).toBe("settled");
      expect(hpLost(session.state, host.state())).toBe(damage);
      for (const given of ["prone", "restrained"] as const) {
        expect(combatantHasCondition(host.state(), given)).toBe(
          given === condition,
        );
      }
    },
  );

  test("a readied attack that knocks its target Prone keeps it too", () => {
    const session = sessionWith(monsterAfter("dire_wolf"));
    const selection = monsterAttack(session.state, "Bite");
    const host = table(
      battleRuntimeSessionWithState(session, {
        ...session.state,
        readiedResponses: new Map(session.state.readiedResponses).set(
          goblinId,
          {
            trigger: readyTriggerDescriptionForTest("the fighter moves"),
            response: { kind: "attack", selection },
            expiresAt: { kind: "startOfTurn", combatantId: goblinId },
          },
        ),
      }),
    );

    expect(host.hit(host.releaseReadied(selection.procedureRef)).tag).toBe(
      "settled",
    );
    expect(hpLost(session.state, host.state())).toBe(1 + 3);
    expect(combatantHasCondition(host.state(), "prone")).toBe(true);
  });

  test("a second attacker's roll has Advantage against the target the first knocked Prone", () => {
    const session = sessionWith(
      monsterAfter("dire_wolf"),
      monsterAfter("dire_wolf", secondMonsterId),
    );
    const host = table(session);
    const second = host.takeOpportunity(
      host.hit(
        host.takeOpportunity(
          host.walkAway([
            [goblinId, monsterAttack(session.state, "Bite")],
            [
              secondMonsterId,
              monsterAttack(session.state, "Bite", secondMonsterId),
            ],
          ]),
        ),
      ),
    );

    expect(transactionHoleForTest(second, "attackRoll").rollMode).toBe(
      "advantage",
    );
    expect(host.hit(second).tag).toBe("settled");
    expect(hpLost(session.state, host.state())).toBe(2 * (1 + 3));
  });

  test.each([
    ["states no straight move", [], 1 + 3, false],
    ["states one of 20 feet", [RAMS_FROM_20_FEET], 1 + 1 + 3, true],
  ] as const)(
    "an Elk's Ram isn't asked for a straight move: the table %s",
    (_what, facts, damage, prone) => {
      const session = sessionWith(monsterAfter("elk"));
      const host = table(session);
      const attack = monsterAttack(session.state, "Ram");
      const asked = host.takeOpportunity(
        host.walkAway([[goblinId, attack]]),
        facts.length === 0
          ? []
          : [
              {
                kind: "targetSpatialFacts",
                holeId: ATTACK_TARGET_HOLE_ID,
                spatialFacts: [...facts],
              },
            ],
      );

      expect(transactionHoleForTest(asked, "attackRoll").kind).toBe(
        "attackRoll",
      );
      expect(host.hit(asked).tag).toBe("settled");
      expect(hpLost(session.state, host.state())).toBe(damage);
      expect(combatantHasCondition(host.state(), "prone")).toBe(prone);
    },
  );

  // spells.md, "Hellish Rebuke": "taking damage from a creature that you can see
  // within 60 feet of yourself".
  test.each([
    ["says the move again", [RAMS_FROM_20_FEET]],
    ["leaves the move out", []],
    [
      "gives another length",
      [{ ...RAMS_FROM_20_FEET, movedFeet: movementFeet(25) }],
    ],
  ] as const)(
    "one whose straight move came with the decision still asks whether its target can answer the damage, and the answer %s",
    (_what, moves) => {
      const session = startBattleSessionRight({
        battleId: battleId("ram-against-rebuke"),
        combatants: [
          characterSeed({
            initiative: 10,
            currentHp: 200,
            maxHp: 200,
            spellcasting: wizardSpellcasting({
              cantrips: [],
              preparedSpells: [spellRecord("hellish_rebuke")],
              spellSlots: [{ spellLevel: 1, count: 1 }],
            }),
          }),
          monsterAfter("elk"),
        ],
      });
      const host = table(session);
      const attack = monsterAttack(session.state, "Ram");
      const asked = host.takeOpportunity(host.walkAway([[goblinId, attack]]), [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [RAMS_FROM_20_FEET],
        },
      ]);
      const target = transactionHoleForTest(asked, "targetChoice");
      host.reload();
      const struck = host.hit(asked, [
        ...moves,
        ...damageSourceFactsAsAsked(target, {
          nearSourceId: goblinId,
          reactorIds: [fighterId],
          reactorSeesSource: true,
        }),
      ]);
      expect(hpLost(session.state, host.state())).toBe(1 + 1 + 3);
      expect(host.isOffered(struck)).toBe(true);
    },
  );

  test("a hydra makes one with each head on one trigger", () => {
    const session = sessionWith(monsterAfter("hydra"));
    const host = table(session);
    let result = host.walkAway([
      [goblinId, monsterAttack(session.state, "Bite")],
    ]);
    let bites = 0;
    while (host.isOffered(result)) {
      result = host.hit(host.takeOpportunity(result));
      bites += 1;
    }

    expect(result.tag).toBe("settled");
    expect(bites).toBe(5);
    expect(hpLost(session.state, host.state())).toBe(5 * (1 + 5));
    expect(movementSpent(host.state())).toBe(30);
  });
});

describe("a walk an Opportunity Attack knocks Prone", () => {
  const walkPast = (slug: string, attackName: string, movement?: Movement) => {
    const session = sessionWith(monsterAfter(slug));
    const host = table(session);
    const attack = monsterAttack(session.state, attackName);
    const done = host.hit(
      host.takeOpportunity(host.walkAway([[goblinId, attack]], movement)),
    );
    return {
      spent: movementSpent(host.state()),
      moved: settledOutcome(done).movements?.length ?? 0,
    };
  };

  test("stops there, with no movement spent", () => {
    expect(walkPast("dire_wolf", "Bite")).toEqual({ spent: 0, moved: 0 });
    expect(walkPast("goblin_warrior", "Scimitar")).toEqual({
      spent: 30,
      moved: 1,
    });
  });

  test.each([
    ["approach", "executeCompelledApproach"],
    ["flee", "executeCompelledFlee"],
  ] as const)("Command's %s asks for its route again", (option, command) => {
    const session = sessionWith(
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord(commandUnitId)],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      monsterAfter("dire_wolf"),
    );
    const { subject, initialHoles } = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const chosen: readonly BattleFill[] = [
      spellTargetListFill(
        findHole(initialHoles, "spellTargetList"),
        wizardId,
        commandUnitId,
        [fighterId],
      ),
      {
        kind: "compelledBehaviorOptionChoice",
        holeId: findHole(initialHoles, "compelledBehaviorOptionChoice").holeId,
        value: option,
      },
    ];
    const { state: cast } = session;
    const save = savingThrowOutcomeFill(
      requireHole(
        resolveBattleSubject({ state: cast, subject, fills: chosen }),
        "savingThrowOutcome",
      ),
      [{ targetId: fighterId, succeeded: false, withoutRoll: true }],
    );
    const commanded = requireResolved(
      endTurn({
        state: requireResolved(
          resolveBattleSubject({
            state: cast,
            subject,
            fills: [...chosen, save],
          }),
        ).state,
        actorId: wizardId,
      }),
    ).state;
    const host = table(battleRuntimeSessionWithState(session, commanded));
    const order = discoverBattleActCandidates(commanded).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === command,
    )?.subject;
    if (order === undefined) throw new Error("Expected Command's order.");
    const asked = host.settle({
      kind: "ordinarySubject",
      subject: order,
      fills: [],
    });
    const route = {
      distanceFeet: 30,
      provokedOpportunityAttacks: [
        {
          reactorId: goblinId,
          distanceFeet: movementFeet(5),
          ...monsterAttack(commanded, "Bite"),
        },
      ],
    };
    const movement = transactionHoleForTest(asked, "movement");
    const done = host.hit(
      host.takeOpportunity(
        host.answer(
          asked,
          command === "executeCompelledFlee"
            ? executeCompelledFleeMovementFill(movement, route)
            : executeCompelledApproachMovementFill(movement, {
                ...route,
                movedWithinFiveFeetOfCaster: false,
              }),
        ),
      ),
    );

    expect(done.tag).toBe("settled");
    expect(combatantHasCondition(host.state(), "prone")).toBe(true);
    expect(movementSpent(host.state())).toBe(0);
    expect(
      discoverBattleActCandidates(host.state()).map(
        (candidate) => candidate.subject,
      ),
    ).toContainEqual(order);
  });

  test("a crawl goes on", () => {
    const crawl = {
      path: testMovementPath({ distanceFeet: 10, activity: "crawling" }),
    };

    expect(walkPast("dire_wolf", "Bite", crawl)).toEqual({
      spent: 20,
      moved: 1,
    });
  });
});

describe("a push by an Opportunity Attack is reported once", () => {
  const disposition = {
    kind: "pushed",
    distanceFeet: movementFeet(10),
    destinationId: battleTablePositionId("pushed-to"),
    provokesOpportunityAttacks: false,
  } as const;
  const push = { targetId: fighterId, disposition };

  /** A wizard's Spike Growth lies where the fighter walks. */
  const inSpikeGrowth = (attacker: SessionSeed) => {
    const session = sessionWith(
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord(spikeGrowthUnitId)],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      }),
      attacker,
    );
    const act = spellAct({ session, spellId: spikeGrowthUnitId, slotLevel: 2 });
    const area = findHole(act.initialHoles, "spellAreaChoice");
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [spikeGrowthAreaFill(area)],
      }),
    ).state;
    const { state } = requireResolved(
      endTurn({ state: cast, actorId: wizardId }),
    );
    const hazard = state.combatants
      .get(wizardId)
      ?.activeEffects.find(({ kind }) => kind === "areaMovementDistanceDamage");
    if (hazard?.kind !== "areaMovementDistanceDamage")
      throw new Error("Expected Spike Growth.");
    const movement: Movement = {
      path: testMovementPath(
        { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
        { distanceFeet: 10 },
      ),
      areaDifficultTerrain: {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "areaMovementDistanceDamage",
            effectRef: hazard.effectRef,
            sourceCombatantId: wizardId,
            sourceProcedureRef: hazard.sourceProcedureRef,
            areaId: spikeGrowthAreaId,
            damageDistanceFeet: movementFeet(5),
          },
        ],
      },
    };
    return {
      session: battleRuntimeSessionWithState(session, state),
      movement,
    };
  };

  const byToughBoss = {
    attacker: () => monsterAfter("tough_boss"),
    attack: (state: BattleState) => ({
      selection: monsterAttack(state, "Warhammer"),
    }),
    facts: [
      {
        kind: "attackForcedMovement",
        attackerId: goblinId,
        targetId: fighterId,
        disposition,
      },
    ] satisfies readonly TargetFact[],
  };
  const byPushMastery = {
    attacker: pushMaster,
    attack: (state: BattleState) => {
      const selection = attackExecutionSelectionForSubjectForTest(
        characterAttackSubjectForTest(state, goblinId, "Warhammer"),
      );
      return { selection };
    },
    facts: byToughBoss.facts,
  };

  describe.each([
    ["a Tough Boss's Warhammer", byToughBoss],
    ["the Push mastery property", byPushMastery],
  ])("%s", (_name, by) => {
    const struck = (session: BattleRuntimeSession, movement?: Movement) => {
      const host = table(session);
      const { selection } = by.attack(session.state);
      const pushed = host.hit(
        host.takeOpportunity(host.walkAway([[goblinId, selection]], movement)),
        by.facts,
      );
      return { host, pushed };
    };

    test("on a move that asks nothing more", () => {
      const { pushed } = struck(sessionWith(by.attacker()));

      expect(settledOutcome(pushed).shovePushes).toEqual([push]);
    });

    test.each([
      ["", false],
      [", saved and loaded in between", true],
    ])("on a move that still asks Spike Growth's dice%s", (_how, reloads) => {
      const { session, movement } = inSpikeGrowth(by.attacker());
      const { host, pushed } = struck(session, movement);
      const dice = transactionHoleForTest(pushed, "rolledDice");
      if (reloads) host.reload();
      const before = host.state();
      const done = host.answer(
        pushed,
        damageRollFillWithGroups(dice, [[2, 3]]),
      );

      expect(settledOutcome(done).shovePushes).toEqual([push]);
      expect(hpLost(before, host.state())).toBe(2 + 3);
      expect(movementSpent(host.state())).toBe(20);
    });
  });
});

describe("a Hydra struck by Lightning Blade", () => {
  /** What a Balor leaving a Hydra's reach provokes. */
  const heads = (struck: boolean) => {
    const session = startBattleSessionRight({
      battleId: battleId("lightning-blade-hydra"),
      combatants: [monster("balor", fighterId, 20), monsterAfter("hydra")],
    });
    const { state } = session;
    const subject = statBlockAttackSubjectForTest(
      state,
      fighterId,
      "Lightning Blade",
      "actions",
    );
    const ask = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const holeOf = (fills: readonly BattleFill[]) => {
      const asked = ask(fills);
      if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes")
        throw new Error("Expected a hole.");
      const [hole] = asked.frontier.holes;
      if (hole === undefined) throw new Error("Expected a hole.");
      return hole;
    };
    const target = attackTargetFill(holeOf([]), fighterId, goblinId);
    const roll = attackRollFill(holeOf([target]), HIT);
    const damaged = struck
      ? requireResolved(
          ask([target, roll, lowestDamage(holeOf([target, roll]))]),
        ).state
      : state;
    const host = table(battleRuntimeSessionWithState(session, damaged));
    return () => host.walkAway([[goblinId, monsterAttack(damaged, "Bite")]]);
  };

  test("makes no Opportunity Attack with any head", () => {
    expect(heads(false)()).toMatchObject({
      resolution: { envelope: { frontier: { kind: "interruptDecision" } } },
    });
    // The walk's question doesn't name it, and takes no report on it.
    expect(heads(true)).toThrow(`an Opportunity Attack of ${goblinId}`);
  });
});

describe("Claws whose hit a Reaction could answer", () => {
  /**
   * The attacks an Allosaurus's Claws grant against a wizard with Shield, when
   * each question is answered on its own after the battle is saved and loaded.
   */
  const granted = (
    hp: number,
    answersHit: "shield" | "decline",
    total: number,
  ) => {
    const session = startBattleSessionRight({
      battleId: battleId("claws-against-shield"),
      combatants: [
        monster("allosaurus", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: hp,
          maxHp: 200,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("shield")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
      ],
    });
    const host = table(session);
    let asked = host.settle({
      kind: "ordinarySubject",
      subject: {
        tag: "action",
        actorId: goblinId,
        action: "attack",
        ...monsterAttack(session.state, "Claws"),
      },
      fills: [],
    });
    const target = transactionHoleForTest(asked, "targetChoice");
    asked = host.answer(
      asked,
      attackTargetFill(target, goblinId, fighterId, undefined, [
        {
          kind: "attackerMovedStraightTowardTarget",
          attackerId: goblinId,
          targetId: fighterId,
          movedFeet: movementFeet(30),
        },
      ]),
    );
    const offered = host.answer(
      asked,
      attackRollFill(transactionHoleForTest(asked, "attackRoll"), {
        total,
        naturalD20: 15,
      }),
    );
    host.reload();
    const frontier = host.frontierOf(offered);
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected Shield to be offered.");
    const [choice] = frontier.choices;
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    )
      throw new Error("Expected Shield.");
    const rolls = host.settle({
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        frontier.decisionHole,
        answersHit === "decline"
          ? { kind: "decline", responderId: fighterId }
          : {
              kind: "resolve",
              responderId: fighterId,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [],
              },
            },
      ),
    });
    if (rolls.tag === "needsHoles") {
      host.reload();
      const damaged = host.answer(
        rolls,
        lowestDamage(transactionHoleForTest(rolls, "rolledDice")),
      );
      if (damaged.tag === "needsHoles") {
        host.reload();
        host.answer(
          damaged,
          attackDamageDispositionFill(
            transactionHoleForTest(damaged, "attackDamageDisposition"),
            { kind: "ordinaryDamage" },
          ),
        );
      }
    }
    return host
      .state()
      .currentTurnResources.actionResources.map(({ source }) => source);
  };

  test.each([
    ["one Bite when Shield is declined", 200, "decline", 30, 1],
    [
      "one Bite when Shield is declined and they drop the target to 0",
      1,
      "decline",
      30,
      1,
    ],
    ["one Bite when they hit through Shield", 200, "shield", 30, 1],
    ["no Bite when Shield makes them miss", 200, "shield", 13, 0],
  ] as const)("grant %s", (_case, hp, answersHit, total, bites) => {
    expect(granted(hp, answersHit, total)).toEqual(
      Array.from({ length: bites }, () => "statBlockHitGrantedAttack"),
    );
  });
});

describe("a wrong fact about a push or a straight move is refused with the target", () => {
  type Attacker = {
    readonly seed: (initiative: number) => SessionSeed;
    readonly attack: (state: BattleState) => AttackSelection;
  };
  type Host = ReturnType<typeof table>;
  /** Answers the attack's target question with these facts beside its distance. */
  type StatesTarget = (
    facts: readonly TargetFact[],
  ) => BattleRuntimeTransactionResult;

  const pushedTo = (feet: number) => ({
    kind: "pushed" as const,
    distanceFeet: movementFeet(feet),
    destinationId: battleTablePositionId("pushed-to"),
    provokesOpportunityAttacks: false as const,
  });
  const names = { attackerId: goblinId, targetId: fighterId };
  const otherTarget = { ...names, targetId: goblinId };
  const otherAttacker = { ...names, attackerId: fighterId };
  const by = (slug: string, attackName: string): Attacker => ({
    seed: (initiative) => monster(slug, goblinId, initiative),
    attack: (state) => monsterAttack(state, attackName),
  });

  const moves = (
    disposition: Extract<
      TargetFact,
      { readonly kind: "attackForcedMovement" }
    >["disposition"],
    ids = names,
  ): TargetFact => ({ kind: "attackForcedMovement", ...ids, disposition });
  const ram = (movedFeet: number, ids = names): TargetFact => ({
    kind: "attackerMovedStraightTowardTarget",
    ...ids,
    movedFeet: movementFeet(movedFeet),
  });
  const byPushMaster: Attacker = {
    seed: pushMaster,
    attack: (state) =>
      attackExecutionSelectionForSubjectForTest(
        characterAttackSubjectForTest(state, goblinId, "Warhammer"),
      ),
  };
  const PUSHED = [{ targetId: fighterId, disposition: pushedTo(10) }];

  const answersTarget =
    (host: Host, asked: BattleRuntimeTransactionResult): StatesTarget =>
    (facts) =>
      host.answer(
        asked,
        attackTargetFill(
          transactionHoleForTest(asked, "targetChoice"),
          goblinId,
          fighterId,
          undefined,
          facts,
        ),
      );
  const routes = [
    {
      route: "on its own turn",
      initiative: 20,
      starts: (host: Host, attack: AttackSelection) =>
        answersTarget(
          host,
          host.settle({
            kind: "ordinarySubject",
            subject: {
              tag: "action",
              actorId: goblinId,
              action: "attack",
              ...attack,
            },
            fills: [],
          }),
        ),
    },
    {
      route: "as an Opportunity Attack",
      initiative: 5,
      starts: (host: Host, attack: AttackSelection): StatesTarget => {
        const offered = host.walkAway([[goblinId, attack]]);
        return (facts) =>
          host.takeOpportunity(offered, [
            {
              kind: "targetSpatialFacts",
              holeId: ATTACK_TARGET_HOLE_ID,
              spatialFacts: [
                // An attack whose hit moves its target asks for both.
                ...(facts.some(({ kind }) => kind === "attackForcedMovement")
                  ? [
                      attackTargetDistanceSpatialFact(
                        goblinId,
                        fighterId,
                        attack,
                        movementFeet(5),
                      ),
                    ]
                  : []),
                ...facts,
              ],
            },
          ]);
      },
    },
    {
      route: "as a readied attack",
      initiative: 5,
      starts: (host: Host, attack: AttackSelection) =>
        answersTarget(host, host.releaseReadied(attack.procedureRef)),
    },
  ] as const;

  /** The attack up to its target question, by one of the three routes. */
  const startedBy = (
    { seed, attack }: Attacker,
    { initiative, starts }: (typeof routes)[number],
  ) => {
    const session = sessionWith(seed(initiative));
    const selection = attack(session.state);
    const host = table(
      battleRuntimeSessionWithState(session, {
        ...session.state,
        readiedResponses: new Map(session.state.readiedResponses).set(
          goblinId,
          {
            trigger: readyTriggerDescriptionForTest("the fighter moves"),
            response: { kind: "attack", selection },
            expiresAt: { kind: "startOfTurn", combatantId: goblinId },
          },
        ),
      }),
    );
    return { session, host, states: starts(host, selection) };
  };

  describe.each(routes)("$route", (route) => {
    test.each([
      {
        what: "a Satyr's push",
        attacker: by("satyr", "Hooves"),
        right: () => moves(pushedTo(10)),
        wrong: [
          [() => moves(pushedTo(15)), "moves its target at most 10 feet"],
          [
            () => moves({ ...pushedTo(10), kind: "pulled" }),
            "target can only be pushed",
          ],
          [
            () => moves(pushedTo(10), otherTarget),
            "must name the attack's attacker and target",
          ],
          [
            () => moves(pushedTo(10), otherAttacker),
            "must name the attack's attacker and target",
          ],
        ],
        shovePushes: PUSHED,
        prone: false,
      },
      {
        what: "an Elk's straight move",
        attacker: by("elk", "Ram"),
        right: () => ram(20),
        wrong: [
          [
            () => ram(20, otherTarget),
            "must name the attack's attacker and target",
          ],
          [
            () => ram(20, otherAttacker),
            "must name the attack's attacker and target",
          ],
        ],
        shovePushes: undefined,
        prone: true,
      },
    ] as const)(
      "$what: only the right fact is taken, at once or after wrong ones",
      ({ attacker, right, wrong, shovePushes, prone }) => {
        const outcome = (corrects: boolean) => {
          const { session, host, states } = startedBy(attacker, route);
          if (corrects) {
            for (const [fact, message] of wrong) {
              expect(() => states([fact()])).toThrow(message);
            }
          }
          const done = host.hit(states([right()]));
          return {
            shovePushes: settledOutcome(done).shovePushes,
            prone: combatantHasCondition(host.state(), "prone"),
            damage: hpLost(session.state, host.state()),
          };
        };
        const atOnce = outcome(false);

        expect(atOnce).toMatchObject({ shovePushes, prone });
        expect(atOnce.damage).toBeGreaterThan(0);
        expect(outcome(true)).toEqual(atOnce);
      },
    );

    test("the Push mastery property asks where its target ends, and takes only the right fact", () => {
      const outcome = (corrects: boolean) => {
        const { host, states } = startedBy(byPushMaster, route);
        const asked = host.hit(
          states([]),
          [],
          (hole) => hole.kind === "targetChoice",
        );
        const says = (...facts: readonly TargetFact[]) =>
          host.answer(
            asked,
            targetFill(
              transactionHoleForTest(asked, "targetChoice"),
              fighterId,
              facts,
            ),
          );
        if (corrects) {
          expect(() => says(moves(pushedTo(15)))).toThrow("at most 10 feet");
          expect(() =>
            says(moves({ ...pushedTo(10), kind: "pulled" })),
          ).toThrow("it can't pull it");
          for (const facts of [
            [],
            [moves(pushedTo(10), otherTarget)],
            [moves(pushedTo(10), otherAttacker)],
            [moves(pushedTo(10)), moves(pushedTo(5))],
          ])
            expect(() => says(...facts)).toThrow(
              "takes one attackForcedMovement fact",
            );
        }
        const done = host.hit(says(moves(pushedTo(10))));
        return settledOutcome(done).shovePushes;
      };

      expect(outcome(false)).toEqual(PUSHED);
      expect(outcome(true)).toEqual(PUSHED);
    });
  });
});

describe("answers sent ahead with the choice of an Opportunity Attack", () => {
  /** The fighter walks away from a Goblin, which may attack. */
  const offeredTo = (session: BattleRuntimeSession) => {
    const host = table(session);
    const offered = host.walkAway([
      [goblinId, monsterAttack(session.state, "Scimitar")],
    ]);
    return { host, offered };
  };

  test("facts that say nothing, for a question that nothing asks, are refused", () => {
    const session = sessionWith(monsterAfter("goblin_warrior"));
    const { host, offered } = offeredTo(session);
    const nothing = (holeId: typeof ATTACK_TARGET_HOLE_ID) =>
      ({ kind: "targetSpatialFacts", holeId, spatialFacts: [] }) as const;
    expect(() =>
      host.takeOpportunity(offered, [nothing(STRAY_HOLE_ID)]),
    ).toThrow(STRAY_REACTION_ANSWER_MESSAGE);

    host.hit(host.takeOpportunity(offered, [nothing(ATTACK_TARGET_HOLE_ID)]));
    expect(hpLost(session.state, host.state())).toBeGreaterThan(0);
  });

  // spells.md, Shield: "which you take when you are hit by an attack roll".
  test("a damage roll ahead of the target's Shield is refused, and the refusal says why", () => {
    const session = startBattleSessionRight({
      battleId: battleId("reaction-attack-shield"),
      combatants: [
        characterSeed({
          initiative: 10,
          currentHp: 200,
          maxHp: 200,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("shield")],
          }),
        }),
        monsterAfter("goblin_warrior"),
      ],
    });
    const { host, offered } = offeredTo(session);
    // What the attack asks, from a battle in which nobody casts Shield.
    const roll = { ...HIT, total: 30 };
    const plain = offeredTo(sessionWith(monsterAfter("goblin_warrior")));
    const asked = plain.host.takeOpportunity(plain.offered);
    const attack = attackRollFill(
      transactionHoleForTest(asked, "attackRoll"),
      roll,
    );
    const damage = lowestDamage(
      transactionHoleForTest(plain.host.answer(asked, attack), "rolledDice"),
    );
    expect(() => host.takeOpportunity(offered, [attack, damage])).toThrow(
      "Another Reaction comes before the rest of this one. Send the answers up to it now, and the later ones when they are asked.",
    );
    expect(host.isOffered(host.takeOpportunity(offered, [attack]))).toBe(true);
  });
});
