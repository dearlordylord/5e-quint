// First aid with a Reaction in the middle of it.
//
// playing-the-game.md:1245 (Stabilizing a Character): "You can take the Help
// action to try to stabilize a creature with 0 Hit Points, which requires a
// successful DC 10 Wisdom (Medicine) check." :1205 (Knocking Out a Creature): the
// condition ends early "if someone takes an action to administer first aid to it,
// making a successful DC 10 Wisdom (Medicine) check."
//
// classes.md, Cutting Words: "When a creature that you can see within 60 feet of
// yourself ... succeeds on an ability check ..., you can take a Reaction". The
// helper is that Bard, so nobody has to place the reactor. While the window waits,
// another creature releases what it has readied (rules-glossary.md:1206).
//
// Expected, by hand, with a check of 12 against DC 10 and Cutting Words declined:
//   what changes the ally meanwhile        the ally afterwards       the action
//   a hit on a dying one at 2 failures     dead (its third failure)  spent
//   a hit on a dying one at 0 failures     Stable: it still is dying spent
//   another helper has stabilized it       Stable                    spent
//   a hit on a knocked-out one (1 HP)      dying, not Stable         spent
//   another helper has woken it            awake at 1 HP             spent
// A check without the table's 5 feet is refused before any window opens.
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { d20Roll, deathSaveCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  abilityCheckFill,
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  cuttingWordsResource,
  cuttingWordsUnit,
  damageRollFillWithGroups,
  difficultyClass,
  elapsedTimeTicks,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFeet,
  reactionModifierUnitRef,
  requireAttackDamageDice,
  readyDeclarationFillForTest,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  withBardicInspirationDie,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
} from "./battle-runtime-transaction.ts";
import {
  combatantId,
  discoverBattleActs,
  KNOCKED_OUT_UNCONSCIOUS,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  reopenedCast,
  type PendingCast,
} from "./spell-cast-reactions.test-support.ts";

type Seed = Partial<Parameters<typeof characterSeed>[0]>;
type NeedsHoles = Extract<
  ReturnType<typeof settleBattleRuntimeTransaction>,
  { readonly tag: "needsHoles" }
>;
type Frontier = Exclude<
  NeedsHoles["resolution"]["envelope"]["frontier"],
  { readonly kind: "acts" }
>;
/** The battle, and what it waits for. */
type Table = {
  readonly session: BattleRuntimeSession;
  readonly waiting: {
    readonly transaction: PendingCast["transaction"];
    readonly frontier: Frontier;
  } | null;
};

const helperId = fighterId;
const allyId = combatantId("fallen-ally");
const otherId = combatantId("readied-creature");
const thirdId = combatantId("second-readied-creature");

const dying = (failures: 0 | 2) =>
  ({
    currentHp: 0,
    maxHp: 30,
    zeroHpLifecycle: {
      policy: "usesDeathSavingThrows",
      deathSaves: {
        tag: "dying",
        deathSaves: {
          successes: deathSaveCount(1),
          failures: deathSaveCount(failures),
        },
      },
    },
  }) as const satisfies Seed;
const KNOCKED_OUT = {
  currentHp: 1,
  maxHp: 30,
  conditions: ["unconscious"],
  positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
} as const satisfies Seed;

function cuttingWordsBard(): Seed {
  const words = cuttingWordsUnit();
  return {
    classLevels: [{ className: "bard", level: 3 }],
    resources: [cuttingWordsResource({ unit: words, usesRemaining: 1 })],
    characterUnitRefs: [reactionModifierUnitRef(words.id)],
  };
}

function required<T>(value: T | null | undefined, what: string): T {
  if (value === undefined || value === null)
    throw new Error(`Expected ${what}.`);
  return value;
}

const attempted = (
  { session, waiting }: Table,
  operation: BattleRuntimeTransactionOperation,
) =>
  settleBattleRuntimeTransaction({
    session,
    transaction: waiting?.transaction ?? null,
    operation,
  });
/** Goes on, and saves and loads the battle at every question. */
function settled(
  table: Table,
  operation: BattleRuntimeTransactionOperation,
): Table {
  const result = attempted(table, operation);
  if (result.tag === "invalid") throw new Error(result.resolution.message);
  if (result.tag === "settled")
    return { session: result.session, waiting: null };
  if (result.tag === "defect") throw new Error(result.issue.tag);
  const { session, envelope } = result.resolution;
  const reopened = reopenedCast({ session, transaction: result.transaction });
  expect(reopened.session.state).toEqual(session.state);
  return {
    session: reopened.session,
    waiting: {
      transaction: reopened.transaction,
      frontier: envelope.frontier,
    },
  };
}
const does = (
  table: Table,
  subject: BattleSubject,
  ...fills: readonly BattleFill[]
) => settled(table, { kind: "ordinarySubject", subject, fills });
const asked = ({ waiting }: Table): BattleHole => {
  const frontier = waiting?.frontier;
  if (frontier?.kind !== "holes") throw new Error("Expected a question.");
  return frontier.holes[0];
};
const answers = (table: Table, fill: BattleFill): Table => {
  const frontier = table.waiting?.frontier;
  if (frontier?.kind !== "holes") throw new Error("Expected a question.");
  return does(table, frontier.replaySubject, fill);
};
const windowOf = ({ waiting }: Table) => {
  const frontier = waiting?.frontier;
  if (frontier?.kind !== "interruptDecision")
    throw new Error(`Expected a Reaction window, got ${frontier?.kind}.`);
  return frontier;
};
const decides = (table: Table, decision: BattleInterruptDecision): Table =>
  settled(table, {
    kind: "interruptDecision",
    fill: interruptDecisionFill(windowOf(table).decisionHole, decision),
  });

/** The two creatures that can ready something, then the helper, then the ally. */
const battle = (
  fallen: Seed,
  helper: Seed = cuttingWordsBard(),
  third: Seed = {},
): Table => ({
  session: startBattleSessionRight({
    battleId: battleId("help-stabilize-reactions"),
    combatants: [
      characterSeed({ combatantId: otherId, initiative: 30 }),
      characterSeed({ ...third, combatantId: thirdId, initiative: 25 }),
      characterSeed({ ...helper, combatantId: helperId, initiative: 20 }),
      characterSeed({ ...fallen, combatantId: allyId, initiative: 10 }),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  }),
  waiting: null,
});
/** The battle with what no act of this file brings about. */
const changed = (
  table: Table,
  change: (state: BattleState) => BattleState,
): Table => ({
  ...table,
  session: battleRuntimeSessionWithState(table.session, change(stateOf(table))),
});
const stateOf = ({ session }: Table): BattleState => session.state;
const actor = (table: Table) => currentActorId(stateOf(table));
const endsTurn = (table: Table): Table =>
  does(table, {
    tag: "runtimeCommand",
    actorId: actor(table),
    command: "endTurn",
  });
const ally = (table: Table) =>
  required(stateOf(table).combatants.get(allyId), "the ally");
const deathSaves = (table: Table) => {
  const { zeroHpLifecycle } = ally(table);
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a creature with Death Saving Throws.");
  return zeroHpLifecycle.deathSaves;
};

const firstAidActs = ({ session }: Table) =>
  discoverBattleActs(session).filter(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "tendFallenCreature",
  );
type Check = Parameters<typeof abilityCheckFill>[1];
const medicineHole = (table: Table) => {
  const hole = asked(table);
  if (hole.kind !== "abilityCheck" || hole.skill !== "medicine")
    throw new Error("Expected the Medicine check.");
  return hole;
};
/** The answer to the Medicine check, with the table's fact of 5 feet. */
function medicine(table: Table, value: Check, isNear = true) {
  const hole = medicineHole(table);
  return {
    ...abilityCheckFill(hole, value),
    ...(isNear
      ? { spatialFacts: [required(hole.helperReachRequest, "a distance")] }
      : {}),
  };
}
const untilHelper = (table: Table): Table =>
  actor(table) === helperId ? table : untilHelper(endsTurn(table));
const stanches = (table: Table): Table =>
  does(
    table,
    required(
      discoverBattleActs(table.session).find(
        ({ subject }) =>
          subject.tag === "action" && subject.action === "stanchWound",
      ),
      "stanching",
    ).subject,
  );
const begins = (table: Table): Table =>
  does(table, required(firstAidActs(table)[0], "first aid").subject);

/** Whose turn it is readies what it can, and ends its turn. */
function readies(
  table: Table,
  isWanted: (
    response: Parameters<typeof readyDeclarationFillForTest>[2],
  ) => boolean,
): Table {
  const ready = {
    tag: "action",
    actorId: actor(table),
    action: "ready",
  } as const;
  const declaring = does(table, ready);
  const declaration = asked(declaring);
  if (declaration.kind !== "readyDeclaration")
    throw new Error("Expected the Ready declaration.");
  const response = required(
    declaration.responseChoices.find(isWanted),
    "the response among those that can be readied",
  );
  return endsTurn(
    answers(
      declaring,
      readyDeclarationFillForTest(declaration, "a noise", response),
    ),
  );
}
const readiesAttack = (table: Table) =>
  readies(table, ({ kind }) => kind === "attack");
const readiesFirstAid = (table: Table) =>
  readies(
    table,
    (response) =>
      response.kind === "action" &&
      response.subject.tag === "action" &&
      response.subject.action === "tendFallenCreature",
  );
/** The table says that the readied trigger has occurred, now. */
const triggers = (table: Table, readiedActorId: CombatantId = otherId) =>
  does(table, triggerReport(table, readiedActorId));
const triggerReport = (table: Table, readiedActorId: CombatantId) =>
  ({
    tag: "runtimeCommand",
    actorId: actor(table),
    command: "reportReadyTrigger",
    readiedActorId,
  }) as const;

/** The readied attack hits the ally from 5 feet away, for 1 on its die. */
function hitsAlly(table: Table, attackerId: CombatantId = otherId): Table {
  const readied = stateOf(table).readiedResponses.get(attackerId)?.response;
  if (readied?.kind !== "attack") throw new Error("Expected a readied attack.");
  const { selection } = readied;
  let current = decides(triggers(table, attackerId), {
    kind: "resolve",
    responderId: attackerId,
    choice: {
      kind: "releaseReadiedAttack",
      targetId: allyId,
      procedureRef: selection.procedureRef,
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              attackerId,
              allyId,
              selection,
              movementFeet(5),
            ),
          ],
        },
      ],
    },
  });
  while (!waitsForCheckWindow(current)) {
    // The helper could take Cutting Words against this attack too, and doesn't.
    current =
      current.waiting?.frontier.kind === "interruptDecision"
        ? declinesCuttingWords(current)
        : answers(current, hitOnAlly(asked(current)));
  }
  return current;
}
function hitOnAlly(hole: BattleHole): BattleFill {
  if (hole.kind === "attackRoll")
    return attackRollFill(hole, {
      total: 25,
      naturalD20: 15,
      ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
    });
  if (hole.kind === "attackDamageDisposition")
    return attackDamageDispositionFill(hole, { kind: "ordinaryDamage" });
  return damageRollFillWithGroups(
    hole,
    requireAttackDamageDice(hole).map(({ dice }) =>
      Array.from({ length: Number(dice) }, () => 1),
    ),
  );
}
const waitsForCheckWindow = ({ waiting }: Table) =>
  waiting?.frontier.kind === "interruptDecision" &&
  waiting.frontier.trigger === "abilityCheckSucceeded";
/** The readied first aid is released, for the ally, up to its check. */
function releasesFirstAid(
  table: Table,
  responderId: CombatantId = otherId,
): Table {
  const released = decides(table, {
    kind: "resolve",
    responderId,
    choice: { kind: "releaseReadiedAction", fills: [] },
  });
  const whom = asked(released);
  expect(whom).toMatchObject({ kind: "targetChoice", choices: [allyId] });
  return answers(released, targetFill(whom, allyId));
}
/** The other helper's readied first aid succeeds, too far away for Cutting Words. */
function tendsAlly(table: Table): Table {
  const checking = releasesFirstAid(triggers(table));
  const check = medicine(checking, 12);
  const placing = answers(checking, check);
  return answers(placing, { ...check, reactionReductionRangeFacts: [] });
}
const declinesCuttingWords = (table: Table): Table =>
  decides(table, { kind: "decline", responderId: helperId });

const succeeds = (table: Table): Table => {
  const checking = begins(untilHelper(table));
  const window = answers(checking, medicine(checking, 12));
  expect(windowOf(window).trigger).toBe("abilityCheckSucceeded");
  return window;
};
const hasEnded = (table: Table) => {
  expect(table.waiting).toBeNull();
  expect(stateOf(table).interruptStack).toEqual([]);
  expect(stateOf(table).currentTurnResources.actionTakenThisTurn).toBe(true);
};

describe("first aid ends though a Reaction changes the ally", () => {
  test("a dying ally that a readied attack kills stays dead", () => {
    const window = succeeds(readiesAttack(battle(dying(2))));
    const after = declinesCuttingWords(hitsAlly(window));
    expect(deathSaves(after)).toEqual({ tag: "dead" });
    hasEnded(after);
  });

  test("a dying ally that is hit but still dying becomes Stable", () => {
    const hit = hitsAlly(succeeds(readiesAttack(battle(dying(0)))));
    expect(deathSaves(hit)).toMatchObject({
      tag: "dying",
      deathSaves: { successes: 1, failures: 2 },
    });
    const after = declinesCuttingWords(hit);
    expect(deathSaves(after)).toEqual({ tag: "stable" });
    hasEnded(after);
  });

  test("a dying ally that another helper has stabilized stays Stable", () => {
    const window = succeeds(readiesFirstAid(battle(dying(2))));
    const after = declinesCuttingWords(tendsAlly(window));
    expect(deathSaves(after)).toEqual({ tag: "stable" });
    hasEnded(after);
  });

  test("a knocked-out ally that drops to 0 Hit Points is left dying", () => {
    const hit = hitsAlly(succeeds(readiesAttack(battle(KNOCKED_OUT))));
    expect(deathSaves(hit).tag).toBe("dying");
    const after = declinesCuttingWords(hit);
    expect(ally(after).hp).toBe(0);
    expect(deathSaves(after)).toEqual(deathSaves(hit));
    hasEnded(after);
  });

  test("a knocked-out ally that another helper has woken stays awake", () => {
    const window = succeeds(readiesFirstAid(battle(KNOCKED_OUT)));
    const after = declinesCuttingWords(tendsAlly(window));
    expect(ally(after)).toMatchObject({ hp: 1, positiveHpUnconscious: null });
    hasEnded(after);
  });
});

/** What the battle answers to a check of 12 without the table's 5 feet. */
const refusalWithoutFact = (table: Table, value: Check) => {
  const { frontier } = required(table.waiting, "the check");
  if (frontier.kind !== "holes") throw new Error("Expected the check.");
  return attempted(table, {
    kind: "ordinarySubject",
    subject: frontier.replaySubject,
    fills: [medicine(table, value, false)],
  });
};
const REFUSED = {
  tag: "invalid",
  resolution: {
    reason: "invalidFill",
    message: expect.stringMatching(/within 5 feet/),
  },
};
const single = (roll: number) =>
  ({ tag: "single", naturalD20: d20Roll(roll) }) as const;

describe("a check without the 5 feet is refused", () => {
  test("before the helper's own Cutting Words is asked", () => {
    const checking = begins(untilHelper(battle(dying(2))));
    expect(refusalWithoutFact(checking, 12)).toMatchObject(REFUSED);
    const stable = declinesCuttingWords(
      answers(checking, medicine(checking, 12)),
    );
    expect(deathSaves(stable)).toEqual({ tag: "stable" });
  });

  test("before the table is asked to place another Bard", () => {
    const checking = begins(
      untilHelper(battle(dying(2), {}, cuttingWordsBard())),
    );
    expect(refusalWithoutFact(checking, 12)).toMatchObject(REFUSED);
    // Control: with the fact, the Bard has to be placed.
    expect(asked(answers(checking, medicine(checking, 12)))).toMatchObject({
      reactionReductionRangeFactRequests: [{ reactorId: thirdId }],
    });
  });

  test("before Heroic Inspiration is offered", () => {
    const checking = begins(
      untilHelper(
        battle(dying(2), { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }),
      ),
    );
    const three = { total: 3, d20TestRoll: single(3) };
    expect(refusalWithoutFact(checking, three)).toMatchObject(REFUSED);
    // Control: with the fact, the roll of 3 can be rolled again.
    const deciding = answers(checking, medicine(checking, three));
    expect(medicineHole(deciding).heroicInspirationRerolls).toHaveLength(1);
    const rerolled = answers(
      deciding,
      medicine(deciding, {
        ...three,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
            replacement: { total: 14, d20TestRoll: single(14) },
          },
        ],
      }),
    );
    expect(deathSaves(rerolled)).toEqual({ tag: "stable" });
  });

  test("before a Bardic Inspiration die is offered", () => {
    const checking = begins(
      changed(untilHelper(battle(dying(2), {})), (state) =>
        withBardicInspirationDie(state, helperId),
      ),
    );
    expect(refusalWithoutFact(checking, 9)).toMatchObject(REFUSED);
    expect(asked(answers(checking, medicine(checking, 9)))).toMatchObject({
      bardicInspirationDice: [{ rollerId: helperId }],
    });
  });
});

test("a frightened helper's check asks for the line of sight first, and goes on after a save", () => {
  const frightened = changed(untilHelper(battle(dying(2), {})), (state) =>
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: helperId,
      effect: {
        kind: "condition",
        sourceProcedureRef: battleProcedureExecutionRefForTest("fear"),
        sourceCombatantId: goblinId,
        conditions: ["frightened"],
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        end: { kind: "expiry" },
      },
    }),
  );
  const looking = begins(frightened);
  const sight = asked(looking);
  if (sight.kind !== "frightenedSourceSight")
    throw new Error(`Expected the line of sight, got ${sight.kind}.`);
  const checking = answers(looking, {
    kind: "frightenedSourceSight",
    holeId: sight.holeId,
    value: {
      sourceFacts: [
        {
          sourceId: goblinId,
          spatial: {
            distanceFeet: movementFeet(30),
            cover: "none",
            hasSightLine: true,
            illumination: "brightLight",
          },
        },
      ],
    },
  });
  // rules-glossary.md, Frightened: "Disadvantage on ability checks and attack rolls
  // while the source of fear is within line of sight".
  expect(medicineHole(checking).rollMode).toBe("disadvantage");
  const stable = answers(
    checking,
    medicine(checking, { total: 10, rollMode: "disadvantage" }),
  );
  expect(deathSaves(stable)).toEqual({ tag: "stable" });
});

describe("readied first aid", () => {
  const awake = { currentHp: 1, maxHp: 30 } as const satisfies Seed;
  /** The helper, whose turn it is, hits its own ally, which drops to 0. */
  const allyFalls = (table: Table): Table => {
    const strike = required(
      discoverBattleActs(table.session).find(
        ({ subject, summary }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          !summary.includes("Unarmed"),
      ),
      "a weapon attack",
    );
    let current = does(table, strike.subject);
    while (current.waiting !== null) {
      const hole = asked(current);
      current = answers(
        current,
        hole.kind === "targetChoice"
          ? attackTargetFill(hole, helperId, allyId)
          : hitOnAlly(hole),
      );
    }
    return current;
  };

  test("can be readied before anybody has fallen, and names the fallen at its release", () => {
    const ready = untilHelper(readiesFirstAid(battle(awake, {})));
    expect(firstAidActs(ready)).toEqual([]);
    const fallen = allyFalls(ready);
    expect(deathSaves(fallen).tag).toBe("dying");
    const checking = releasesFirstAid(triggers(fallen));
    const stable = answers(checking, medicine(checking, 10));
    expect(deathSaves(stable)).toEqual({ tag: "stable" });
    expect(stable.waiting).toBeNull();
    expect(stateOf(stable).readiedResponses.has(otherId)).toBe(false);
    expect(stateOf(stable).combatants.get(otherId)?.reactionAvailable).toBe(
      false,
    );
  });

  test("isn't released while nobody needs it, and stays readied", () => {
    const ready = untilHelper(readiesFirstAid(battle(awake, {})));
    const reported = attempted(ready, {
      kind: "ordinarySubject",
      subject: triggerReport(ready, otherId),
      fills: [],
    });
    expect(reported.tag).not.toBe("needsHoles");
    expect(stateOf(ready).readiedResponses.has(otherId)).toBe(true);
    // Control: the same report finds the release once the ally has fallen.
    expect(windowOf(triggers(allyFalls(ready))).choices).toHaveLength(1);
  });

  test("isn't offered any more once another helper has been faster", () => {
    const ready = readiesFirstAid(readiesFirstAid(battle(dying(2), {})));
    const window = triggers(ready);
    expect(windowOf(window).choices).toHaveLength(1);
    const checking = releasesFirstAid(triggers(window, thirdId), thirdId);
    const stable = answers(checking, medicine(checking, 12));
    expect(deathSaves(stable)).toEqual({ tag: "stable" });
    expect(stable.waiting).toBeNull();
    expect(stateOf(stable).interruptStack).toEqual([]);
    expect(stateOf(stable).readiedResponses.has(otherId)).toBe(true);
    expect(stateOf(stable).combatants.get(otherId)?.reactionAvailable).toBe(
      true,
    );
  });

  test("ends though the ally dies in the middle of its check", () => {
    const ready = readiesAttack(readiesFirstAid(battle(dying(2))));
    const checking = releasesFirstAid(triggers(untilHelper(ready)));
    const check = medicine(checking, 12);
    const placing = answers(checking, check);
    const { reactionReductionRangeFactRequests: [request] = [] } =
      medicineHole(placing);
    const { reactorId, sourceProcedureRef, rangeFeet } = required(
      request,
      "a question where the Bard is",
    );
    const window = answers(placing, {
      ...check,
      reactionReductionRangeFacts: [
        {
          kind: "reactionRollOrDamageReductionTargetWithinRange",
          reactorId,
          targetId: otherId,
          sourceProcedureRef,
          rangeFeet,
        },
      ],
    });
    const after = declinesCuttingWords(hitsAlly(window, thirdId));
    expect(deathSaves(after)).toEqual({ tag: "dead" });
    expect(after.waiting).toBeNull();
    expect(stateOf(after).interruptStack).toEqual([]);
    expect(stateOf(after).readiedResponses.has(otherId)).toBe(false);
  });
});

// Known failing: stanching a wound sticks in the same two ways. Repaired with it,
// these fail as `test.fails`, and become ordinary tests.
describe("stanching a wound with Cutting Words in the middle", () => {
  const wounded = (table: Table): Table =>
    changed(table, (state) =>
      battleStateWithAllocatedEffectForTest({
        state,
        ownerId: allyId,
        effect: {
          kind: "wound",
          sourceProcedureRef: battleProcedureExecutionRefForTest("glaive"),
          sourceCombatantId: goblinId,
          outlivesSource: true,
          woundKind: "infernal",
          turnStartHitPointLoss: { dice: 1, dieSize: 10 },
          stanchCheck: {
            ability: "wis",
            skill: "medicine",
            dc: difficultyClass(12),
          },
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        },
      }),
    );

  test("goes on when nothing happens in the window", () => {
    const checking = stanches(wounded(untilHelper(battle(dying(2)))));
    const window = answers(checking, medicine(checking, 14));
    const after = declinesCuttingWords(window);
    expect(ally(after).activeEffects).toEqual([]);
    hasEnded(after);
  });

  test.fails("is refused without the 5 feet before the window opens", () => {
    const checking = stanches(wounded(untilHelper(battle(dying(2)))));
    expect(refusalWithoutFact(checking, 14)).toMatchObject(REFUSED);
  });

  test.fails("ends though the wounded creature dies in the window", () => {
    const ready = untilHelper(readiesAttack(battle(dying(2))));
    const checking = stanches(wounded(ready));
    const window = answers(checking, medicine(checking, 14));
    hasEnded(declinesCuttingWords(hitsAlly(window)));
  });
});
