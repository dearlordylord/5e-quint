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
import { deathSaveCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  abilityCheckFill,
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleId,
  characterSeed,
  cuttingWordsResource,
  cuttingWordsUnit,
  damageRollFillWithGroups,
  fighterId,
  interruptDecisionFill,
  movementFeet,
  reactionModifierUnitRef,
  readyDeclarationFillForTest,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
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
type Frontier = NeedsHoles["resolution"]["envelope"]["frontier"];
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

/** The other creature acts first, then the helper, then the ally. */
const battle = (ally: Seed, helper: Seed = cuttingWordsBard()): Table => ({
  session: startBattleSessionRight({
    battleId: battleId("help-stabilize-reactions"),
    combatants: [
      characterSeed({ combatantId: otherId, initiative: 30 }),
      characterSeed({ ...helper, combatantId: helperId, initiative: 20 }),
      characterSeed({ ...ally, combatantId: allyId, initiative: 10 }),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  }),
  waiting: null,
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
/** The answer to the Medicine check, with the table's fact of 5 feet. */
function medicine(table: Table, value: Check, isNear = true) {
  const hole = asked(table);
  if (hole.kind !== "abilityCheck" || hole.skill !== "medicine")
    throw new Error("Expected the Medicine check.");
  return {
    ...abilityCheckFill(hole, value),
    ...(isNear
      ? { spatialFacts: [required(hole.helperReachRequest, "a distance")] }
      : {}),
  };
}
const begins = (table: Table): Table =>
  does(table, required(firstAidActs(table)[0], "first aid").subject);

/** The other creature readies what it could do now, and ends its turn. */
function readies(
  table: Table,
  isWanted: (
    response: Parameters<typeof readyDeclarationFillForTest>[2],
  ) => boolean,
): Table {
  const ready = {
    tag: "action",
    actorId: otherId,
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
const triggers = (table: Table): Table =>
  does(table, {
    tag: "runtimeCommand",
    actorId: actor(table),
    command: "reportReadyTrigger",
    readiedActorId: otherId,
  });

/** The readied attack hits the ally from 5 feet away, for 1 on its die. */
function hitsAlly(table: Table): Table {
  const readied = stateOf(table).readiedResponses.get(otherId)?.response;
  if (readied?.kind !== "attack") throw new Error("Expected a readied attack.");
  const { selection } = readied;
  let current = decides(triggers(table), {
    kind: "resolve",
    responderId: otherId,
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
              otherId,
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
  return damageRollFillWithGroups(hole, [[1, 1]]);
}
const waitsForCheckWindow = ({ waiting }: Table) =>
  waiting?.frontier.kind === "interruptDecision" &&
  waiting.frontier.trigger === "abilityCheckSucceeded";
/** The other helper's readied first aid succeeds, too far away for Cutting Words. */
function tendsAlly(table: Table): Table {
  const released = decides(triggers(table), {
    kind: "resolve",
    responderId: otherId,
    choice: { kind: "releaseReadiedAction", fills: [] },
  });
  const check = medicine(released, 12);
  const placing = answers(released, check);
  return answers(placing, { ...check, reactionReductionRangeFacts: [] });
}
const declinesCuttingWords = (table: Table): Table =>
  decides(table, { kind: "decline", responderId: helperId });

const succeeds = (table: Table): Table => {
  const checking = begins(table);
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

test("a check without the 5 feet is refused before Cutting Words is asked", () => {
  const checking = begins(endsTurn(battle(dying(2))));
  const { frontier } = required(checking.waiting, "the check");
  if (frontier.kind !== "holes") throw new Error("Expected the check.");
  const refused = attempted(checking, {
    kind: "ordinarySubject",
    subject: frontier.replaySubject,
    fills: [medicine(checking, 12, false)],
  });
  expect(refused).toMatchObject({
    tag: "invalid",
    resolution: {
      reason: "invalidFill",
      message: expect.stringMatching(/within 5 feet/),
    },
  });
  const stable = declinesCuttingWords(
    answers(checking, medicine(checking, 12)),
  );
  expect(deathSaves(stable)).toEqual({ tag: "stable" });
});
