import { expect, test, vi } from "vitest";
import { interruptedTouchBattle } from "./parent-fixture.ts";
import { composeCaller } from "./composed-caller.ts";
import { InterruptLifecycleExecution } from "../battle-reducer/interrupt-lifecycle.ts";
import { sameBattleSubject } from "../battle-subjects.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { discoverBattleActs } from "../battle-act-composition.ts";
import * as legacySpells from "../battle-reducer/spells-resolve.ts";

class NativeReturn {
  constructor(readonly closedWorld: BattleState) {}
}
let nativeReturns = 0;
const openPaidTouch = composeCaller((parent, input) => {
  expect(JSON.stringify(input.session.state)).not.toContain(
    "siphoningSpellCastCommitCheckpoint",
  );
  const resume = InterruptLifecycleExecution.prototype.resumeContinuation;
  const resolveSpellAct = legacySpells.resolveSpellAct;
  const resolveSpellAttackDamageAct = legacySpells.resolveSpellAttackDamageAct;
  const ordinaryParent = vi
    .spyOn(legacySpells, "resolveSpellAct")
    .mockImplementation((cast, registry) => {
      if (sameBattleSubject(cast.subject, parent))
        throw Error("Native parent reentry");
      return resolveSpellAct(cast, registry);
    });
  const profileParent = vi
    .spyOn(legacySpells, "resolveSpellAttackDamageAct")
    .mockImplementation((cast, registry) => {
      if (sameBattleSubject(cast.input.subject, parent))
        throw Error("Native parent reentry");
      return resolveSpellAttackDamageAct(cast, registry);
    });
  const boundary = vi
    .spyOn(InterruptLifecycleExecution.prototype, "resumeContinuation")
    .mockImplementation(function (this: InterruptLifecycleExecution, result) {
      if (
        result.continuation.kind === "resolved" &&
        sameBattleSubject(result.continuation.subject, parent)
      ) {
        expect(result.handledInterruptOccurrence.trigger).toBe("attackHit");
        expect(result.continuation.objectOutcomes).toBeUndefined();
        nativeReturns++;
        throw new NativeReturn(result.state);
      }
      return resume.call(this, result);
    });
  try {
    const outcome = settleBattleRuntimeTransaction(input);
    if (outcome.tag !== "needsHoles" && outcome.tag !== "settled")
      console.info("Candidate native child refusal", {
        tag: outcome.tag,
        issue: "issue" in outcome ? outcome.issue : undefined,
      });
    return outcome;
  } catch (returned) {
    if (returned instanceof NativeReturn) return returned;
    throw returned;
  } finally {
    boundary.mockRestore();
    ordinaryParent.mockRestore();
    profileParent.mockRestore();
  }
});

import { startGame, restore } from "./engine.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  wizardId,
  secondWizardId,
  fighterId,
  findAct,
  findHole,
  requireCharacterSpellProcedureRefForTest,
  cantripSpellInvocationRef,
  spellSlotInvocationRef,
  targetFill,
  attackRollFill,
  damageRollFill,
  damageRollFillWithGroups,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  movementFeet,
} from "../battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";

function paid(state: BattleState) {
  const c = state.combatants.get(wizardId)!;
  if (c.origin.kind !== "character") throw Error("fixture invariant");
  return {
    hp: c.hp,
    target: state.combatants.get(fighterId)?.hp,
    con: !!c.concentration,
    slots: c.origin.spellcasting?.spellSlots,
    action: state.currentTurnResources.actionTakenThisTurn,
    reaction: state.combatants.get(secondWizardId)?.reactionAvailable,
    ready: state.readiedSpells.has(secondWizardId),
  };
}
function baseline(initial: BattleRuntimeSession) {
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  return {
    get: () => session,
    run(
      operation: Parameters<
        typeof settleBattleRuntimeTransaction
      >[0]["operation"],
    ) {
      const r = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      if (r.tag === "needsHoles") {
        session = r.resolution.session;
        transaction = r.transaction;
      } else if (r.tag === "settled") {
        session = r.session;
        transaction = null;
      }
      return r;
    },
  };
}

test("admitted caller privately resumes paid Action Touch after the native Ray", () => {
  const maintained = false;
  const prep = baseline(interruptedTouchBattle(false));
  const ready = findAct(prep.get(), {
    tag: "actionSpell",
    actorId: secondWizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      prep.get(),
      secondWizardId,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    ),
    mode: { tag: "ready", trigger: "attackHit" },
  });
  expect(
    prep.run({ kind: "ordinarySubject", subject: ready.subject, fills: [] })
      .tag,
  ).toBe("settled");
  expect(
    prep.run({
      kind: "ordinarySubject",
      subject: {
        tag: "runtimeCommand",
        actorId: secondWizardId,
        command: "endTurn",
      },
      fills: [],
    }).tag,
  ).toBe("settled");
  const initial = prep.get();
  const cast = findAct(initial, {
    tag: "actionSpell",
    actorId: wizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      initial,
      wizardId,
      spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
    ),
    mode: { tag: "cast" },
  });
  let game = startGame(initial, cast.subject, openPaidTouch);
  let view = game.view();
  const control = baseline(initial);
  const compareNative = process.env.LAB_SKIP_NATIVE_PARENT !== "1";
  let native = compareNative
    ? control.run({ kind: "ordinarySubject", subject: cast.subject, fills: [] })
    : undefined;
  let stale: ReturnType<typeof game.view>["question"];
  let staleFill: BattleFill | undefined;
  let cold = 0;
  const snapshots: unknown[] = [];
  function send(fill: BattleFill) {
    const cp = game.checkpoint();
    expect(JSON.stringify(cp)).not.toContain(
      "siphoningSpellCastCommitCheckpoint",
    );
    if ("tag" in cp) throw Error("expected pending checkpoint");
    // No suspended parent is handed to restore; opening+native accepted values only.
    game = restore(structuredClone(cp), openPaidTouch);
    cold++;
    view = game.view();
    const q = view.question!;
    const before = paid(view.state);
    const wrong = game.reply({
      id: q.id,
      who: q.who === wizardId ? secondWizardId : wizardId,
      value: fill,
    });
    expect(wrong.rejected).toBe(true);
    expect(paid(wrong.state)).toEqual(before);
    if (stale) {
      expect(
        game.reply({ id: stale.id, who: stale.who, value: staleFill }).rejected,
      ).toBe(true);
    }
    if (
      fill.kind === "rolledDice" &&
      view.question?.frontier.kind === "holes" &&
      view.question.frontier.replaySubject.tag === "actionSpell" &&
      staleFill
    ) {
      expect(
        game.reply({ id: q.id, who: q.who, value: staleFill }).rejected,
      ).toBe(true);
    }
    const f = q.frontier;
    if (compareNative && f.kind === "interruptDecision") {
      if (fill.kind !== "interruptDecision")
        throw Error("expected actual interrupt answer");
      native = control.run({ kind: "interruptDecision", fill });
    } else if (compareNative) {
      if (f.kind !== "holes") throw Error("expected actual subject frontier");
      native = control.run({
        kind: "ordinarySubject",
        subject: f.replaySubject,
        fills: [fill],
      });
    }
    if (native)
      expect(["needsHoles", "settled"], JSON.stringify(native)).toContain(
        native.tag,
      );
    const returnsBeforeReply = nativeReturns;
    view = game.reply({ id: q.id, who: q.who, value: fill });
    expect(view.rejected, JSON.stringify(view.refusal)).toBe(false);
    expect(nativeReturns - returnsBeforeReply).toBe(
      fill.kind === "concentrationSavingThrow" ? 1 : 0,
    );
    if (compareNative)
      expect(paid(view.state)).toEqual(paid(control.get().state));
    snapshots.push({ kind: fill.kind, ...paid(view.state) });
    stale = q;
    staleFill = fill;
  }
  const holes = () => {
    const f = view.question!.frontier;
    if (f.kind !== "holes") throw Error("expected native holes");
    return f;
  };
  const parentTarget = findHole(holes().holes, "targetChoice");
  const request = parentTarget.spellTargetSpatialFactRequest;
  if (!request) throw Error("fixture target request");
  send(
    targetFill(parentTarget, fighterId, [
      {
        kind: "spellTarget",
        casterId: wizardId,
        targetId: fighterId,
        sourceProcedureRef: request.sourceProcedureRef,
        distanceFeet: movementFeet(5),
      },
    ]),
  );
  send(
    attackRollFill(findHole(holes().holes, "attackRoll"), {
      naturalD20: 15,
      total: 20,
    }),
  );
  expect(paid(view.state)).toMatchObject({
    hp: 18,
    target: 30,
    con: true,
    action: true,
    slots: [{ expended: 1 }],
  });
  expect(view.question?.who).toBe(secondWizardId);
  const offer = view.question!.frontier;
  if (offer.kind !== "interruptDecision") throw Error("expected Ready");
  const choice = offer.choices.find(
    (c) =>
      c.kind === "nestedProcedure" &&
      c.subject.tag === "runtimeCommand" &&
      c.subject.command === "releaseReadiedSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw Error("expected admitted child");
  send(
    interruptDecisionFill(offer.decisionHole, {
      kind: "resolve",
      responderId: secondWizardId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: choice.subject.procedureRef,
        fills: [],
      },
    }),
  );
  send(targetFill(findHole(holes().holes, "targetChoice"), wizardId));
  send(
    attackRollFill(findHole(holes().holes, "attackRoll"), {
      naturalD20: 15,
      total: 20,
    }),
  );
  expect(view.question?.who).toBe(secondWizardId);
  send(damageRollFill(findHole(holes().holes, "rolledDice"), 4));
  expect(view.question?.who).toBe(wizardId);
  const save = findHole(holes().holes, "concentrationSavingThrow");
  expect(save).toMatchObject({
    dc: 10,
    damageAmount: 4,
    combatantId: wizardId,
  });
  // Cold parent is recreated while this actual save is pending, then again at damage.
  const raySaveQuestion = view.question!;
  const completedSave = concentrationSavingThrowFill(save, maintained);
  send(completedSave);
  expect(holes().replaySubject).toEqual(cast.subject);
  const pending = game.checkpoint();
  game = restore(structuredClone(pending), openPaidTouch);
  view = game.view();
  const damageQuestion = view.question!;
  const pendingWorld = view.state;
  for (const answer of [
    { id: raySaveQuestion.id, who: raySaveQuestion.who, value: completedSave },
    {
      id: damageQuestion.id,
      who: damageQuestion.who,
      value: damageRollFillWithGroups(findHole(holes().holes, "rolledDice"), [
        [1, 2],
      ]),
    },
  ]) {
    const rejected = game.reply(answer);
    expect(rejected.rejected).toBe(true);
    expect(rejected.question).toEqual(damageQuestion);
    expect(rejected.state).toEqual(pendingWorld);
    if (!rejected.retry) throw new Error("Expected a returned retry");
    game = restore(structuredClone(rejected.retry), openPaidTouch);
    view = game.view();
    expect(view.question).toEqual(damageQuestion);
  }
  expect(
    discoverBattleActs(battleRuntimeSessionWithState(initial, view.state)).some(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "endTurn",
    ),
  ).toBe(false);
  expect(paid(view.state)).toMatchObject({
    hp: 14,
    target: 30,
    con: maintained,
    reaction: false,
    ready: false,
  });
  const damageReply = {
    id: view.question!.id,
    who: view.question!.who,
    value: damageRollFillWithGroups(findHole(holes().holes, "rolledDice"), [
      [1, 2, 3],
    ]),
  };
  send(damageReply.value);
  expect(view.result).toEqual({ dealt: 6 });
  expect(paid(view.state)).toMatchObject({
    hp: 17,
    target: 24,
    con: maintained,
    action: true,
    slots: [{ expended: 1 }],
  });
  expect(cold).toBe(8);
  const completedState = view.state;
  const duplicate = game.reply(damageReply);
  expect(duplicate.rejected).toBe(true);
  expect(duplicate.state).toEqual(completedState);
  const end = findAct(view.session, {
    tag: "runtimeCommand",
    actorId: wizardId,
    command: "endTurn",
  });
  const ended = settleBattleRuntimeTransaction({
    session: view.session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: end.subject, fills: [] },
  });
  expect(ended.tag).toBe("settled");
  expect(ended.resolution.envelope.checkpoint.currentActorId).toBe(fighterId);
  if (ended.tag !== "settled") throw Error("Expected End Turn to settle");
  let next = ended.session;
  for (const actorId of [fighterId, secondWizardId]) {
    const turn = findAct(next, {
      tag: "runtimeCommand",
      actorId,
      command: "endTurn",
    });
    const result = settleBattleRuntimeTransaction({
      session: next,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: turn.subject, fills: [] },
    });
    expect(result.tag).toBe("settled");
    if (result.tag !== "settled") throw Error("Expected next turn to settle");
    next = result.session;
  }
  expect(
    discoverBattleActs(next).some(
      ({ subject }) =>
        subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon",
    ),
  ).toBe(false);
  expect(paid(next.state)).toMatchObject({ hp: 17, target: 24, con: false });
  expect(
    findAct(next, {
      tag: "runtimeCommand",
      actorId: wizardId,
      command: "endTurn",
    }),
  ).toBeDefined();
  if (compareNative)
    expect(paid(view.state)).toEqual(paid(control.get().state));
  console.info(JSON.stringify({ maintained, cold, snapshots }));
});

import { siphoningInvocation } from "./admission.ts";
import {
  spellDamageHole,
  spellAttackRollHole,
  validateSpellDamageFill,
} from "../battle-reducer/spells-damage-fills.ts";

test("damage validator refuses a well-shaped roll carrying the attack hole identity", () => {
  const initial = interruptedTouchBattle(false);
  const invocation = initial.state.combatants.get(wizardId);
  if (!invocation) throw new Error("Expected Wizard");
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    initial,
    wizardId,
    spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
  );
  const spell = siphoningInvocation(initial.state, {
    tag: "actionSpell",
    actorId: wizardId,
    procedureRef,
    mode: { tag: "cast" },
  });
  if (!spell) throw new Error("Expected siphoning procedure");
  const valid = damageRollFillWithGroups(spellDamageHole(spell, false), [
    [1, 2, 3],
  ]);
  expect(validateSpellDamageFill(valid, spell, false)).toBeNull();
  const foreign = {
    ...valid,
    holeId: spellAttackRollHole(initial.state, wizardId, spell).holeId,
  };
  expect(validateSpellDamageFill(foreign, spell, false)).toContain(
    "damage hole",
  );
});
