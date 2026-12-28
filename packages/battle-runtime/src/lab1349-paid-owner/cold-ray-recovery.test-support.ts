import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { Result } from "effect";
import { discoverBattleActs } from "../battle-act-composition.ts";
import type { BattleProcedureRoute } from "../battle-procedure-route.ts";
import { currentActorId } from "../battle-reducer/creature-state-leaves.ts";
import { invalidResult } from "../battle-reducer/result-helpers.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeContinuation,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  attackRollFill,
  cantripSpellInvocationRef,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterId,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFeet,
  requireCharacterSpellProcedureRefForTest,
  secondWizardId,
  spellSlotInvocationRef,
  targetFill,
  wizardId,
} from "../battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import type { BattleFill } from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import { resolveCandidateReadiedSpell } from "./candidate-ray.ts";
import { interruptedTouchBattle } from "./parent-fixture.test-support.ts";

const IMPLEMENTATION_ID = "lab1349/ray/v1";
const CORRECTED_SAVE_REFUSAL = "Cold selected Ray refused the corrected save";
type PendingResult = Extract<
  BattleRuntimeTransactionResult,
  { tag: "needsHoles" }
>;
type Pending = {
  readonly session: PendingResult["resolution"]["session"];
  readonly transaction: PendingResult["transaction"];
  readonly frontier: PendingResult["resolution"]["envelope"]["frontier"];
};

export type ColdRaySnapshot = {
  readonly continuation: BattleRuntimeContinuation;
  readonly originalTouch: BattleSubject;
  readonly raySave: Pending["frontier"];
};

function pending(result: BattleRuntimeTransactionResult): Pending {
  assert(
    result.tag === "needsHoles",
    `Expected a question, received ${result.tag}`,
  );
  return {
    session: result.resolution.session,
    transaction: result.transaction,
    frontier: result.resolution.envelope.frontier,
  };
}

function settled(result: BattleRuntimeTransactionResult): BattleRuntimeSession {
  assert(
    result.tag === "settled",
    `Expected a settled battle, received ${result.tag}`,
  );
  return result.session;
}

function open(session: BattleRuntimeSession, subject: BattleSubject) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
}

function ordinary({ frontier }: Pending) {
  assert(frontier.kind === "holes");
  return frontier;
}

function reply(current: Pending, fill: BattleFill) {
  return settleBattleRuntimeTransaction({
    session: current.session,
    transaction: current.transaction,
    operation: {
      kind: "ordinarySubject",
      subject: ordinary(current).replaySubject,
      fills: [fill],
    },
  });
}

function attack(current: Pending) {
  const hole = findHole(ordinary(current).holes, "attackRoll");
  assert(hole.attackBonus !== undefined);
  return attackRollFill(hole, { total: 15 + hole.attackBonus, naturalD20: 15 });
}

function rayResolver(
  onAnswer: (fills: readonly BattleFill[]) => boolean = () => false,
): BattleProcedureRoute["resolve"] {
  return ({ input, interruptRouteOptions }) => {
    const { subject } = input;
    assert(
      subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell",
    );
    if (onAnswer(input.fills))
      return invalidResult(input.state, "invalidFill", CORRECTED_SAVE_REFUSAL);
    return resolveCandidateReadiedSpell(
      { ...input, subject },
      interruptRouteOptions,
    );
  };
}

function endTurn(session: BattleRuntimeSession, actorId: typeof wizardId) {
  const { subject } = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  return settled(open(session, subject));
}

function observe(session: BattleRuntimeSession) {
  const touch = session.state.combatants.get(wizardId);
  const fighter = session.state.combatants.get(fighterId);
  const ray = session.state.combatants.get(secondWizardId);
  assert(touch?.origin.kind === "character" && fighter && ray);
  const slot = touch.origin.spellcasting?.spellSlots[0];
  assert(slot);
  return {
    hp: touch.hp,
    targetHp: fighter.hp,
    concentration: touch.concentration !== null,
    reactionAvailable: ray.reactionAvailable,
    rayReady: session.state.readiedSpells.has(secondWizardId),
    actionSpent: session.state.currentTurnResources.actionTakenThisTurn,
    slotSpent: slot.expended,
    speedChanges: touch.activeEffects.flatMap((effect) =>
      effect.kind === "speedModifier" &&
      effect.sourceCombatantId === secondWizardId
        ? [effect.change]
        : [],
    ),
  };
}

export function produceColdRay(): ColdRaySnapshot {
  const initial = interruptedTouchBattle();
  const { subject: ready } = findAct(initial, {
    tag: "actionSpell",
    actorId: secondWizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      initial,
      secondWizardId,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    ),
    mode: { tag: "ready", trigger: "attackHit" },
  });
  const turn = endTurn(settled(open(initial, ready)), secondWizardId);
  assert.equal(currentActorId(turn.state), wizardId);
  const { subject: originalTouch } = findAct(turn, {
    tag: "actionSpell",
    actorId: wizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      turn,
      wizardId,
      spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
    ),
    mode: { tag: "cast" },
  });
  const targeting = pending(open(turn, originalTouch));
  const touchTarget = findHole(ordinary(targeting).holes, "targetChoice");
  const reach = touchTarget.spellTargetSpatialFactRequest;
  assert(reach);
  const touchAttack = pending(
    reply(
      targeting,
      targetFill(touchTarget, fighterId, [
        {
          kind: "spellTarget",
          casterId: wizardId,
          targetId: fighterId,
          sourceProcedureRef: reach.sourceProcedureRef,
          distanceFeet: movementFeet(5),
        },
      ]),
    ),
  );
  const window = pending(reply(touchAttack, attack(touchAttack)));
  const { frontier } = window;
  assert(frontier.kind === "interruptDecision");
  const release = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.tag === "runtimeCommand" &&
      choice.subject.command === "releaseReadiedSpell",
  );
  assert(
    release?.kind === "nestedProcedure" &&
      release.subject.tag === "runtimeCommand" &&
      release.subject.command === "releaseReadiedSpell",
  );
  const operation: BattleRuntimeTransactionOperation = {
    kind: "interruptDecision",
    fill: interruptDecisionFill(frontier.decisionHole, {
      kind: "resolve",
      responderId: secondWizardId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: release.subject.procedureRef,
        fills: [],
      },
    }),
  };
  const rayTarget = pending(
    settleBattleRuntimeTransactionWithProcedure({
      session: window.session,
      transaction: window.transaction,
      operation,
      procedure: {
        subject: release.subject,
        implementationId: IMPLEMENTATION_ID,
        resolve: rayResolver(),
      },
    }),
  );
  const rayAttack = pending(
    reply(
      rayTarget,
      targetFill(findHole(ordinary(rayTarget).holes, "targetChoice"), wizardId),
    ),
  );
  const roll = attack(rayAttack);
  const rayDamage = pending(reply(rayAttack, roll));
  const raySave = pending(
    reply(
      rayDamage,
      damageRollFillWithGroups(
        findHole(ordinary(rayDamage).holes, "rolledDice"),
        [[4]],
      ),
    ),
  );
  const save = findHole(ordinary(raySave).holes, "concentrationSavingThrow");
  assert.equal(save.combatantId, wizardId);
  assert.equal(save.dc, 10);
  assert.equal(save.damageAmount, 4);
  const refused = reply(raySave, {
    ...concentrationSavingThrowFill(save, false),
    holeId: roll.holeId,
  });
  assert(refused.tag === "invalid");
  assert(refused.transaction);
  assert.deepEqual(refused.resolution.session.state, raySave.session.state);
  assert.deepEqual(refused.resolution.envelope.frontier, raySave.frontier);
  return {
    continuation: Result.getOrThrow(
      retainBattleRuntimeContinuation(
        refused.resolution.session,
        refused.transaction,
      ),
    ),
    originalTouch,
    raySave: raySave.frontier,
  };
}

export type ColdConsumerMode = "held" | "failed" | "missing" | "poison";

export function consumeColdRay(
  snapshot: ColdRaySnapshot,
  mode: ColdConsumerMode,
) {
  const correction: { answer: BattleFill | null; observed: boolean } = {
    answer: null,
    observed: false,
  };
  const resolve = rayResolver((fills) => {
    if (
      correction.answer === null ||
      !fills.some((fill) => isDeepStrictEqual(fill, correction.answer))
    )
      return false;
    correction.observed = true;
    return mode === "poison";
  });
  const dependencies =
    mode === "missing" ? new Map() : new Map([[IMPLEMENTATION_ID, resolve]]);
  const restored = restoreBattleRuntimeContinuation(
    snapshot.continuation,
    undefined,
    dependencies,
  );
  if (mode === "missing") {
    assert(Result.isFailure(restored));
    assert.match(
      restored.failure,
      /selected procedure dependency is unavailable/,
    );
    return "missing";
  }
  const { session, transaction } = Result.getOrThrow(restored);
  assert(transaction);
  const recovered = battlePendingTransactionEnvelopeForSession(
    transaction,
    session,
  );
  assert(recovered.tag === "valid", `Recovered frontier: ${recovered.tag}`);
  assert.deepEqual(recovered.envelope.frontier, snapshot.raySave);
  const current: Pending = {
    session,
    transaction,
    frontier: recovered.envelope.frontier,
  };
  const save = findHole(ordinary(current).holes, "concentrationSavingThrow");
  const maintained = mode === "held";
  correction.answer = concentrationSavingThrowFill(save, maintained);
  const result = reply(current, correction.answer);
  assert(
    correction.observed,
    "The selected Ray must receive the new save after restore",
  );
  if (mode === "poison") {
    assert(result.tag === "invalid", `Poisoned reply returned ${result.tag}`);
    assert.equal(result.resolution.message, CORRECTED_SAVE_REFUSAL);
    assert.deepEqual(result.resolution.session.state, session.state);
    assert.deepEqual(result.resolution.envelope.frontier, snapshot.raySave);
    return "poison";
  }
  const touchDamage = pending(result);
  assert(
    sameBattleSubject(
      ordinary(touchDamage).replaySubject,
      snapshot.originalTouch,
    ),
  );
  assert.deepEqual(observe(touchDamage.session), {
    hp: 14,
    targetHp: 30,
    concentration: maintained,
    reactionAvailable: false,
    rayReady: false,
    actionSpent: true,
    slotSpent: 1,
    speedChanges: [{ kind: "delta", deltaFeet: -10 }],
  });
  const finished = settled(
    reply(
      touchDamage,
      damageRollFillWithGroups(
        findHole(ordinary(touchDamage).holes, "rolledDice"),
        [[1, 2, 3]],
      ),
    ),
  );
  assert.deepEqual(observe(finished), {
    ...observe(touchDamage.session),
    hp: 17,
    targetHp: 24,
  });
  const fighterTurn = endTurn(finished, wizardId);
  assert.equal(currentActorId(fighterTurn.state), fighterId);
  const rayTurn = endTurn(fighterTurn, fighterId);
  assert.equal(currentActorId(rayTurn.state), secondWizardId);
  const touchTurn = endTurn(rayTurn, secondWizardId);
  assert.equal(currentActorId(touchTurn.state), wizardId);
  assert.equal(
    discoverBattleActs(touchTurn).some(
      ({ subject }) =>
        subject.tag === "actionSpell" &&
        subject.actorId === wizardId &&
        subject.mode.tag === "repeatSiphon",
    ),
    maintained,
  );
  return mode;
}
