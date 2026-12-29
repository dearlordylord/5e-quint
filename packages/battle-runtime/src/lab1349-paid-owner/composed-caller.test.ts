import {
  QUICKENED_SPELL_METAMAGIC_SELECTION,
  SEEKING_METAMAGIC_EFFECT_KIND,
} from "../battle-reducer/metamagic.ts";
import { characterBattleResourceIsPointPool } from "../character-battle-resource-execution.ts";
import type { BattleProcedureRoute } from "../battle-procedure-route.ts";
import { invalidResult } from "../battle-reducer/result-helpers.ts";
import { currentActorId } from "../battle-reducer/creature-state-leaves.ts";
import { Result } from "effect";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
} from "../battle-runtime-transaction.ts";
import {
  resolveCandidateReadiedSpell,
  resolveCoreReadiedSpell,
} from "./candidate-ray.ts";
import { settleBattleRuntimeTransactionWithProcedure } from "../battle-runtime-transaction.ts";
import { expect, test } from "vitest";
import { Hp, difficultyClass, DieRollResult } from "@dnd/shared/types";
import {
  interruptedTouchBattle,
  type TouchCastRoute,
} from "./parent-fixture.test-support.ts";
import { composeCaller } from "./composed-caller.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { discoverBattleActs } from "../battle-act-composition.ts";
import { spellTargetFill } from "../unit-profile-admission-spell-fill.test-support.ts";

const openPaidTouch = composeCaller();

import { startGame, restore } from "./engine.ts";
import {
  settleBattleRuntimeTransaction,
  openBattleRuntimeInvocation,
  stepBattleRuntimeInvocation,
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
  transactionHoleForTest,
  transactionNextAnswerForTest,
  attackRollFill,
  damageRollFill,
  damageRollFillWithGroups,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  movementFeet,
} from "../battle-runtime.test-support.ts";
import {
  currentInterruptCheckpoint,
  snapshotBattle,
} from "../battle-reducer/battle-snapshot.ts";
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
    bonus: state.currentTurnResources.currentHasBonusAction,
    points: c.origin.resources
      .filter(characterBattleResourceIsPointPool)
      .map((pool) => pool.pointsRemaining),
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

function admittedTouchFixture(
  route: TouchCastRoute = "Action",
  withShield = false,
) {
  const prep = baseline(interruptedTouchBattle(route, 3, withShield));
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
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    initial,
    wizardId,
    spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
  );
  const cast = findAct(
    initial,
    route === "Quickened"
      ? {
          tag: "bonusActionSpell",
          actorId: wizardId,
          procedureRef,
          mode: { tag: "cast" },
          metamagic: QUICKENED_SPELL_METAMAGIC_SELECTION,
        }
      : {
          tag: "actionSpell",
          actorId: wizardId,
          procedureRef,
          mode: { tag: "cast" },
        },
  );
  return { initial, cast };
}

test.for(["live", "restored"] as const)(
  "a selected Ready Ray miss after Shield yields the native Vampiric Touch damage question (%s)",
  (response) => {
    const { initial, cast } = admittedTouchFixture("Action", true);
    const control = baseline(initial);
    function startOrAnswerTouch(...fills: BattleFill[]) {
      return control.run({
        kind: "ordinarySubject",
        subject: cast.subject,
        fills,
      });
    }
    const target = transactionHoleForTest(startOrAnswerTouch(), "targetChoice");
    const attack = transactionHoleForTest(
      startOrAnswerTouch(
        spellTargetFill(target, "vampiric_touch", wizardId, fighterId),
      ),
      "attackRoll",
    );
    const hit = startOrAnswerTouch(
      attackRollFill(attack, {
        total: 15 + Number(attack.attackBonus),
        naturalD20: 15,
      }),
    );
    const window = hit.resolution.envelope.frontier;
    if (window.kind !== "interruptDecision")
      throw new Error("Expected the native Touch hit window.");
    expect(window.trigger).toBe("attackHit");
    const release = window.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.tag === "runtimeCommand" &&
        choice.subject.command === "releaseReadiedSpell",
    );
    if (
      release?.kind !== "nestedProcedure" ||
      release.subject.command !== "releaseReadiedSpell"
    )
      throw new Error("Expected the other Wizard's offered Ready Ray.");
    const ray = release.subject;
    const implementationId = "lab1349/touch-ready-defense";
    const resolve: BattleProcedureRoute["resolve"] = ({
      input,
      interruptRouteOptions,
    }) => {
      if (
        input.subject.tag !== "runtimeCommand" ||
        input.subject.command !== "releaseReadiedSpell"
      )
        throw new Error("Expected the admitted Ready Ray.");
      return resolveCoreReadiedSpell(
        { ...input, subject: input.subject },
        interruptRouteOptions,
      );
    };
    const choosing = settleBattleRuntimeTransactionWithProcedure({
      ...transactionNextAnswerForTest(hit),
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(window.decisionHole, {
          kind: "resolve",
          responderId: secondWizardId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: ray.procedureRef,
            fills: [],
          },
        }),
      },
      procedure: { implementationId, subject: ray, resolve },
    });
    function answerRay(
      pending: BattleRuntimeTransactionResult,
      fill: BattleFill,
    ) {
      return settleBattleRuntimeTransaction({
        ...transactionNextAnswerForTest(pending),
        operation: { kind: "ordinarySubject", subject: ray, fills: [fill] },
      });
    }
    const rayTarget = transactionHoleForTest(choosing, "targetChoice");
    const targeted = answerRay(
      choosing,
      spellTargetFill(rayTarget, "ray_of_frost", secondWizardId, wizardId),
    );
    const rayAttack = transactionHoleForTest(targeted, "attackRoll");
    const caster = snapshotBattle(
      targeted.resolution.session.state,
    ).combatants.find(({ combatantId }) => combatantId === wizardId);
    expect(caster).toMatchObject({
      hp: 18,
      armorClass: 10,
      reactionAvailable: true,
    });
    const rayRoll = attackRollFill(rayAttack, {
      total: 14,
      naturalD20: 14 - Number(rayAttack.attackBonus),
    });
    const defended = answerRay(targeted, rayRoll);
    const defense = defended.resolution.envelope.frontier;
    if (defense.kind !== "interruptDecision")
      throw new Error("Expected the inner Ray's defense question.");
    expect(defense.trigger).toBe("attackHit");
    const shield = defense.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell",
    );
    if (
      shield?.kind !== "nestedProcedure" ||
      shield.subject.command !== "castTriggeredReactionSpell"
    )
      throw new Error("Expected the Touch caster's offered Shield.");
    const shieldAnswer = {
      kind: "interruptDecision" as const,
      fill: interruptDecisionFill(defense.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: shield.subject.procedureRef,
          fills: [],
        },
      }),
    };
    let shieldPair = transactionNextAnswerForTest(defended);
    if (response === "restored") {
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(
          shieldPair.session,
          shieldPair.transaction,
        ),
      );
      const restored = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          structuredClone(retained),
          undefined,
          new Map([[implementationId, resolve]]),
        ),
      );
      if (restored.transaction === null)
        throw new Error("Expected a restored Shield question.");
      expect(restored.session.state).toEqual(shieldPair.session.state);
      const refused = settleBattleRuntimeTransaction({
        ...restored,
        operation: { kind: "ordinarySubject", subject: ray, fills: [rayRoll] },
      });
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw new Error(
          "Expected the repeated Ray roll to leave the Shield question pending.",
        );
      expect(refused.resolution.session.state).toEqual(restored.session.state);
      expect(
        battlePendingTransactionEnvelopeForSession(
          refused.transaction,
          refused.resolution.session,
        ),
      ).toEqual({ tag: "valid", envelope: defended.resolution.envelope });
      shieldPair = {
        session: refused.resolution.session,
        transaction: refused.transaction,
      };
    }
    const resumed = settleBattleRuntimeTransaction({
      ...shieldPair,
      operation: shieldAnswer,
    });
    const frontier = resumed.resolution.envelope.frontier;
    expect({
      tag: resumed.tag,
      detail:
        resumed.resolution.tag === "invalid"
          ? resumed.resolution.message
          : undefined,
      subject:
        frontier.kind === "holes" ? frontier.replaySubject : frontier.kind,
      kind:
        frontier.kind === "holes"
          ? frontier.holes.map(({ kind }) => kind)
          : undefined,
    }).toEqual({
      tag: "needsHoles",
      detail: undefined,
      subject: cast.subject,
      kind: ["rolledDice"],
    });
    expect(
      currentInterruptCheckpoint(resumed.resolution.session.state),
    ).toBeNull();
    expect(
      settleBattleRuntimeTransaction({
        ...shieldPair,
        operation: shieldAnswer,
      }),
    ).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" } });
    const damage = transactionHoleForTest(resumed, "rolledDice");
    const finished = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(resumed),
      operation: {
        kind: "ordinarySubject",
        subject: cast.subject,
        fills: [damageRollFillWithGroups(damage, [[1, 2, 3]])],
      },
    });
    if (finished.tag !== "settled")
      throw new Error("Expected the native Touch to settle.");
    const final = finished.session;
    expect(paid(final.state)).toMatchObject({
      hp: 21,
      target: 24,
      con: true,
      action: true,
      ready: false,
      reaction: false,
      slots: [{ spellLevel: 3, expended: 1 }],
    });
    expect(
      snapshotBattle(final.state).combatants.find(
        ({ combatantId }) => combatantId === wizardId,
      ),
    ).toMatchObject({ hp: 21, armorClass: 15, reactionAvailable: false });
    const end = findAct(final, {
      tag: "runtimeCommand",
      command: "endTurn",
      actorId: wizardId,
    });
    const ended = settleBattleRuntimeTransaction({
      session: final,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: end.subject, fills: [] },
    });
    expect(ended.tag).toBe("settled");
    expect(currentActorId(ended.resolution.session.state)).toBe(fighterId);
  },
);

test.each([
  { maintained: false, route: "Action" as const },
  { maintained: true, route: "Action" as const },
  { maintained: false, route: "Quickened" as const },
  { maintained: true, route: "Quickened" as const },
  { maintained: false, route: "Seeking" as const },
  { maintained: true, route: "Seeking" as const },
])(
  "admitted caller privately resumes paid Touch after the native Ray %j",
  ({ maintained, route }) => {
    const { initial, cast } = admittedTouchFixture(route);
    let game = startGame(initial, cast.subject, openPaidTouch);
    let view = game.view();
    const control = baseline(initial);
    const compareNative = process.env.LAB_SKIP_NATIVE_PARENT !== "1";
    let native = compareNative
      ? control.run({
          kind: "ordinarySubject",
          subject: cast.subject,
          fills: [],
        })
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
          game.reply({ id: stale.id, who: stale.who, value: staleFill })
            .rejected,
        ).toBe(true);
      }
      if (
        fill.kind === "rolledDice" &&
        view.question?.frontier.kind === "holes" &&
        (view.question.frontier.replaySubject.tag === "actionSpell" ||
          view.question.frontier.replaySubject.tag === "bonusActionSpell") &&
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
      const returnsBeforeReply = view.events.length;
      view = game.reply({ id: q.id, who: q.who, value: fill });
      expect(view.rejected, JSON.stringify(view.refusal)).toBe(false);
      expect(view.events.length - returnsBeforeReply).toBe(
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
    send(spellTargetFill(parentTarget, "vampiric_touch", wizardId, fighterId));
    const parentAttackHole = findHole(holes().holes, "attackRoll");
    if (route === "Seeking") {
      const miss = {
        naturalD20: 2,
        total: 2 + (parentAttackHole.attackBonus ?? 0),
      };
      send(attackRollFill(parentAttackHole, miss));
      expect(paid(view.state)).toMatchObject({
        points: [1],
        action: false,
        slots: [{ expended: 0 }],
      });
      const reroll = findHole(holes().holes, "attackRoll");
      expect(reroll).toMatchObject({
        spellAttackRerolls: [
          { effectKind: SEEKING_METAMAGIC_EFFECT_KIND, sorceryPointCost: 1 },
        ],
      });
      const combined = (total: number) =>
        attackRollFill(reroll, {
          ...miss,
          d20TestRerolls: [
            {
              kind: "reroll",
              effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
              replacement: {
                total,
                d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
              },
            },
          ],
        });
      game = restore(structuredClone(game.checkpoint()), openPaidTouch);
      view = game.view();
      const question = view.question!;
      const before = view.state;
      const refused = game.reply({
        id: question.id,
        who: question.who,
        value: combined(99),
      });
      expect(refused.rejected).toBe(true);
      expect(refused.state).toEqual(before);
      expect(refused.question).toEqual(question);
      if (!refused.retry) throw Error("Expected returned Seeking retry");
      game = restore(structuredClone(refused.retry), openPaidTouch);
      view = game.view();
      expect(paid(view.state).points).toEqual([1]);
      send(combined(15 + (parentAttackHole.attackBonus ?? 0)));
    } else {
      send(
        attackRollFill(parentAttackHole, {
          naturalD20: 15,
          total: 15 + (parentAttackHole.attackBonus ?? 0),
        }),
      );
    }
    expect(paid(view.state)).toMatchObject({
      hp: 18,
      target: 30,
      con: true,
      action: route !== "Quickened",
      bonus: route !== "Quickened",
      points: route === "Quickened" ? [1] : route === "Seeking" ? [0] : [],
      slots: [{ expended: 1 }],
    });
    const initialConcentration = structuredClone(
      view.state.combatants.get(wizardId)?.concentration,
    );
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
    if (route !== "Action") {
      const beforeSave = game.checkpoint();
      game = restore(structuredClone(beforeSave), openPaidTouch);
      view = game.view();
      const question = view.question!;
      const state = view.state;
      const refusedSave = game.reply({
        id: question.id,
        who: question.who,
        value: { ...completedSave, holeId: parentAttackHole.holeId },
      });
      expect(refusedSave.rejected).toBe(true);
      expect(refusedSave.state).toEqual(state);
      expect(refusedSave.question).toEqual(question);
      if (!refusedSave.retry)
        throw Error("Expected the Ray save's returned retry");
      game = restore(structuredClone(refusedSave.retry), openPaidTouch);
      view = game.view();
      expect(view.question).toEqual(question);
    }
    send(completedSave);
    expect(holes().replaySubject).toEqual(cast.subject);
    const pending = game.checkpoint();
    game = restore(structuredClone(pending), openPaidTouch);
    view = game.view();
    const damageQuestion = view.question!;
    const pendingWorld = view.state;
    for (const answer of [
      {
        id: raySaveQuestion.id,
        who: raySaveQuestion.who,
        value: completedSave,
      },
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
      discoverBattleActs(
        battleRuntimeSessionWithState(initial, view.state),
      ).some(
        ({ subject }) =>
          subject.tag === "runtimeCommand" && subject.command === "endTurn",
      ),
    ).toBe(false);
    const prematureEnd = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionWithState(initial, view.state),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: wizardId,
          command: "endTurn",
        },
        fills: [],
      },
    });
    expect(prematureEnd.tag).toBe("defect");
    if (prematureEnd.tag !== "defect")
      throw Error("Pending caller must block End Turn");
    expect(prematureEnd.issue).toEqual({ tag: "unsettledSubjectContinuation" });
    expect(prematureEnd.resolution.session.state).toEqual(view.state);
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
    if (maintained)
      expect(view.state.combatants.get(wizardId)?.concentration).toEqual(
        initialConcentration,
      );
    expect(paid(view.state)).toMatchObject({
      hp: 17,
      target: 24,
      con: maintained,
      action: route !== "Quickened",
      bonus: route !== "Quickened",
      points: route === "Quickened" ? [1] : route === "Seeking" ? [0] : [],
      slots: [{ expended: 1 }],
    });
    expect(cold).toBe(route === "Seeking" ? 9 : 8);
    if (route === "Quickened") {
      findAct(view.session, {
        tag: "action",
        actorId: wizardId,
        action: "dodge",
      });
      expect(
        discoverBattleActs(view.session).some(
          ({ subject }) =>
            (subject.tag === "actionSpell" ||
              subject.tag === "bonusActionSpell") &&
            subject.actorId === wizardId &&
            subject.mode.tag === "cast",
        ),
      ).toBe(false);
      const caster = view.state.combatants.get(wizardId);
      if (caster?.origin.kind !== "character")
        throw Error("Expected Quickened caster");
      expect(caster.origin.spellcasting?.spellSlots).toMatchObject([
        { count: 2, expended: 1 },
      ]);
    }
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
        operation: {
          kind: "ordinarySubject",
          subject: turn.subject,
          fills: [],
        },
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
    ).toBe(maintained);
    expect(paid(next.state)).toMatchObject({
      hp: 17,
      target: 24,
      con: maintained,
    });
    expect(
      findAct(next, {
        tag: "runtimeCommand",
        actorId: wizardId,
        command: "endTurn",
      }),
    ).toBeDefined();
    if (compareNative)
      expect(paid(view.state)).toEqual(paid(control.get().state));
    if (maintained) {
      const repeat = discoverBattleActs(next).find(
        ({ subject }) =>
          subject.tag === "actionSpell" && subject.mode.tag === "repeatSiphon",
      );
      if (!repeat)
        throw Error("Expected Magic action to repeat maintained Touch");
      const originalConcentration = structuredClone(
        next.state.combatants.get(wizardId)?.concentration,
      );
      const repeated = baseline(next);
      let result = repeated.run({
        kind: "ordinarySubject",
        subject: repeat.subject,
        fills: [],
      });
      for (const answer of ["target", "attack", "damage"] as const) {
        expect(result.tag).toBe("needsHoles");
        if (result.tag !== "needsHoles")
          throw Error("Expected repeat attack question");
        const frontier = result.resolution.envelope.frontier;
        if (frontier.kind !== "holes")
          throw Error("Expected repeat attack holes");
        const targetHole =
          answer === "target"
            ? findHole(frontier.holes, "targetChoice")
            : undefined;
        const request = targetHole?.spellTargetSpatialFactRequest;
        const fill = targetHole
          ? request
            ? spellTargetFill(targetHole, "vampiric_touch", wizardId, fighterId)
            : targetFill(targetHole, fighterId, [])
          : answer === "attack"
            ? attackRollFill(findHole(frontier.holes, "attackRoll"), {
                naturalD20: 15,
                total:
                  15 +
                  (findHole(frontier.holes, "attackRoll").attackBonus ?? 0),
              })
            : damageRollFillWithGroups(findHole(frontier.holes, "rolledDice"), [
                [1, 2, 3],
              ]);
        result = repeated.run({
          kind: "ordinarySubject",
          subject: repeat.subject,
          fills: [fill],
        });
      }
      expect(result.tag).toBe("settled");
      expect(paid(repeated.get().state)).toMatchObject({
        hp: 20,
        target: 18,
        con: true,
        action: true,
        slots: [{ expended: 1 }],
        points: route === "Quickened" ? [1] : route === "Seeking" ? [0] : [],
      });
      expect(
        repeated.get().state.combatants.get(wizardId)?.concentration,
      ).toEqual(originalConcentration);
      expect(
        discoverBattleActs(repeated.get()).some(
          ({ subject }) =>
            subject.tag === "actionSpell" &&
            subject.mode.tag === "repeatSiphon",
        ),
      ).toBe(false);
      expect(
        repeated.run({
          kind: "ordinarySubject",
          subject: end.subject,
          fills: [],
        }).tag,
      ).toBe("settled");
    }
    console.info(JSON.stringify({ maintained, route, cold, snapshots }));
  },
);

test.each(["replacementMiss", "decline"] as const)(
  "Seeking %s finishes the paid cast without Ray or another reroll",
  (choice) => {
    const { initial, cast } = admittedTouchFixture("Seeking");
    let game = startGame(initial, cast.subject, openPaidTouch);
    let view = game.view();
    const native = baseline(initial);
    expect(
      native.run({ kind: "ordinarySubject", subject: cast.subject, fills: [] })
        .tag,
    ).toBe("needsHoles");
    function holes() {
      const frontier = view.question?.frontier;
      if (frontier?.kind !== "holes")
        throw Error("Expected the parent spell question");
      return frontier;
    }
    function send(fill: BattleFill) {
      game = restore(structuredClone(game.checkpoint()), openPaidTouch);
      view = game.view();
      const question = view.question!;
      const control = native.run({
        kind: "ordinarySubject",
        subject: cast.subject,
        fills: [fill],
      });
      expect(["needsHoles", "settled"]).toContain(control.tag);
      view = game.reply({ id: question.id, who: question.who, value: fill });
      expect(view.rejected, JSON.stringify(view.refusal)).toBe(false);
      expect(paid(view.state)).toEqual(paid(native.get().state));
    }
    const target = findHole(holes().holes, "targetChoice");
    const request = target.spellTargetSpatialFactRequest;
    if (!request) throw Error("Expected Touch reach question");
    send(spellTargetFill(target, "vampiric_touch", wizardId, fighterId));
    const attack = findHole(holes().holes, "attackRoll");
    const bonus = attack.attackBonus ?? 0;
    const miss = { naturalD20: 2, total: 2 + bonus };
    send(attackRollFill(attack, miss));
    const reroll = findHole(holes().holes, "attackRoll");
    expect(reroll).toMatchObject({
      spellAttackRerolls: [
        { effectKind: SEEKING_METAMAGIC_EFFECT_KIND, sorceryPointCost: 1 },
      ],
    });
    expect(paid(view.state).points).toEqual([1]);
    const fill =
      choice === "decline"
        ? attackRollFill(reroll, {
            ...miss,
            d20TestRerolls: [
              { kind: "decline", effectKind: SEEKING_METAMAGIC_EFFECT_KIND },
            ],
          })
        : attackRollFill(reroll, {
            ...miss,
            d20TestRerolls: [
              {
                kind: "reroll",
                effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
                replacement: {
                  total: 1 + bonus,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(1) },
                },
              },
            ],
          });
    send(fill);
    expect(view.result).toEqual({ dealt: 0 });
    expect(view.question).toBeNull();
    expect(view.events).toEqual([]);
    expect(paid(view.state)).toMatchObject({
      hp: 18,
      target: 30,
      con: true,
      action: true,
      bonus: true,
      points: choice === "decline" ? [1] : [0],
      slots: [{ expended: 1 }],
      reaction: true,
      ready: true,
    });
    const before = view.state;
    expect(
      game.reply({ id: "completed", who: wizardId, value: fill }).rejected,
    ).toBe(true);
    expect(game.view().state).toEqual(before);
    let session = view.session;
    for (const [actorId, nextActor] of [
      [wizardId, fighterId],
      [fighterId, secondWizardId],
      [secondWizardId, wizardId],
    ] as const) {
      const end = findAct(session, {
        tag: "runtimeCommand",
        actorId,
        command: "endTurn",
      });
      const result = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject: end.subject, fills: [] },
      });
      expect(result.tag).toBe("settled");
      if (result.tag !== "settled") throw Error("Expected actual turn exit");
      expect(currentActorId(result.session.state)).toBe(nextActor);
      session = result.session;
    }
    expect(
      discoverBattleActs(session).some(
        ({ subject }) =>
          subject.tag === "actionSpell" &&
          subject.actorId === wizardId &&
          subject.mode.tag === "repeatSiphon",
      ),
    ).toBe(true);
    expect(paid(session.state).points).toEqual(
      choice === "decline" ? [1] : [0],
    );
  },
);

import { siphoningInvocation, openPaidHit } from "./admission.ts";
import { currentBattleCheckpointFrontierEnvelope } from "../battle-session-execution.ts";
import {
  spellDamageHole,
  spellAttackRollHole,
  validateSpellDamageFill,
} from "../battle-reducer/spells-damage-fills.ts";

test("damage validator refuses a well-shaped roll carrying the attack hole identity", () => {
  const initial = interruptedTouchBattle("Action");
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

function invocationAtRayRelease(grapplerDrops = false) {
  const fixture = admittedTouchFixture();
  const { cast } = fixture;
  const wizard = fixture.initial.state.combatants.get(wizardId);
  if (!wizard || wizard.positiveHpUnconscious !== null)
    throw Error("Expected conscious Wizard");
  const initial = grapplerDrops
    ? battleRuntimeSessionWithState(fixture.initial, {
        ...fixture.initial.state,
        combatants: new Map(fixture.initial.state.combatants).set(wizardId, {
          ...wizard,
          hp: Hp(4),
        }),
        grapples: [
          {
            grapplerId: wizardId,
            targetId: fighterId,
            escapeDc: difficultyClass(13),
            reachFeet: movementFeet(5),
            hand: "left",
          },
        ],
      })
    : fixture.initial;
  if (cast.subject.tag !== "actionSpell") throw Error("Expected spell");
  const targetHole = findHole(cast.initialHoles, "targetChoice");
  const request = targetHole.spellTargetSpatialFactRequest;
  if (!request) throw Error("Expected spatial request");
  const target = spellTargetFill(
    targetHole,
    "vampiric_touch",
    wizardId,
    fighterId,
  );
  const spell = siphoningInvocation(initial.state, cast.subject);
  if (!spell) throw Error("Expected fixed siphoning spell");
  const attack = attackRollFill(
    spellAttackRollHole(initial.state, wizardId, spell),
    {
      naturalD20: 15,
      total: 20,
    },
  );
  const window = openPaidHit(initial.state, cast.subject, target, attack);
  if (!window) throw Error("Expected native child window");
  const session = battleRuntimeSessionWithState(initial, window.state);
  const envelope = currentBattleCheckpointFrontierEnvelope(session);
  if (envelope.frontier.kind !== "interruptDecision")
    throw Error("Expected decision");
  const opened = openBattleRuntimeInvocation({
    session: initial,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: cast.subject,
      fills: [target, attack],
    },
    resolution: {
      tag: "needsHoles",
      session,
      envelope: {
        checkpoint: envelope.checkpoint,
        frontier: envelope.frontier,
      },
    },
  });
  if (opened.tag !== "needsHoles" || !("invocation" in opened))
    throw Error("Expected registered owner");
  const choice = envelope.frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.tag === "runtimeCommand" &&
      choice.subject.command === "releaseReadiedSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw Error("Expected native Ray");
  return {
    session: opened.resolution.session,
    transaction: opened.transaction,
    invocation: opened.invocation,
    operation: {
      kind: "interruptDecision" as const,
      fill: interruptDecisionFill(envelope.frontier.decisionHole, {
        kind: "resolve",
        responderId: secondWizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    },
  };
}

test("invocation rejects foreign owners, foreign tokens and a consumed step token", () => {
  const first = invocationAtRayRelease();
  const second = invocationAtRayRelease();
  const before = structuredClone(first.session.state);
  for (const mixed of [
    { ...first, invocation: second.invocation },
    { ...first, transaction: second.transaction },
  ]) {
    const refused = stepBattleRuntimeInvocation(mixed);
    expect(refused.tag).toBe("defect");
    if (refused.tag !== "defect")
      throw Error("Expected foreign ownership refusal");
    expect(refused.issue).toEqual({ tag: "foreignTransaction" });
    expect(refused.resolution.session.state).toEqual(before);
  }
  const correct = stepBattleRuntimeInvocation(first);
  expect(correct.tag).toBe("needsHoles");
  expect(stepBattleRuntimeInvocation(first).tag).toBe("defect");
  expect(stepBattleRuntimeInvocation(second).tag).toBe("needsHoles");
});

test("native child returns once and retires its invocation before Touch damage", () => {
  const opened = invocationAtRayRelease();
  let result = stepBattleRuntimeInvocation(opened);
  for (const answer of ["target", "attack", "damage", "save"] as const) {
    expect(result.tag).toBe("needsHoles");
    if (result.tag !== "needsHoles")
      throw Error("Child must remain private and pending");
    const frontier = result.resolution.envelope.frontier;
    if (frontier.kind !== "holes")
      throw Error("Expected the native child question");
    const fill =
      answer === "target"
        ? targetFill(findHole(frontier.holes, "targetChoice"), wizardId)
        : answer === "attack"
          ? attackRollFill(findHole(frontier.holes, "attackRoll"), {
              naturalD20: 15,
              total: 20,
            })
          : answer === "damage"
            ? damageRollFill(findHole(frontier.holes, "rolledDice"), 4)
            : concentrationSavingThrowFill(
                findHole(frontier.holes, "concentrationSavingThrow"),
                false,
              );
    const input = {
      session: result.resolution.session,
      transaction: result.transaction,
      invocation: opened.invocation,
      operation: {
        kind: "ordinarySubject" as const,
        subject: frontier.replaySubject,
        fills: [fill],
      },
    };
    result = stepBattleRuntimeInvocation(input);
    if (answer === "save") {
      expect(result.tag).toBe("returnedToInvocation");
      if (result.tag !== "returnedToInvocation")
        throw Error("Expected typed child return");
      expect(result.invocation).toBe(opened.invocation);
      expect(paid(result.session.state)).toMatchObject({
        hp: 14,
        target: 30,
        con: false,
        reaction: false,
      });
      expect(result.session.state.interruptStack).toHaveLength(0);
      expect(result.session.state.subjectResolutionPhase.kind).toBe(
        "subjectContinuation",
      );
      expect(stepBattleRuntimeInvocation(input).tag).toBe("defect");
      const fresh = invocationAtRayRelease();
      expect(
        stepBattleRuntimeInvocation({ ...fresh, invocation: opened.invocation })
          .tag,
      ).toBe("defect");
      expect(stepBattleRuntimeInvocation(fresh).tag).toBe("needsHoles");
    }
  }
});

test("native child return releases a grapple when Ray incapacitates its holder", () => {
  const opened = invocationAtRayRelease(true);
  expect(opened.session.state.grapples).toHaveLength(1);
  let result = stepBattleRuntimeInvocation(opened);
  for (const answer of ["target", "attack", "damage", "save"] as const) {
    if (result.tag !== "needsHoles")
      throw Error("Expected native child question");
    const frontier = result.resolution.envelope.frontier;
    if (frontier.kind !== "holes") throw Error("Expected native holes");
    const fill =
      answer === "target"
        ? targetFill(findHole(frontier.holes, "targetChoice"), wizardId)
        : answer === "attack"
          ? attackRollFill(findHole(frontier.holes, "attackRoll"), {
              naturalD20: 15,
              total: 20,
            })
          : answer === "damage"
            ? damageRollFill(findHole(frontier.holes, "rolledDice"), 4)
            : concentrationSavingThrowFill(
                findHole(frontier.holes, "concentrationSavingThrow"),
                false,
              );
    result = stepBattleRuntimeInvocation({
      invocation: opened.invocation,
      session: result.resolution.session,
      transaction: result.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [fill],
      },
    });
  }
  expect(result.tag).toBe("returnedToInvocation");
  if (result.tag !== "returnedToInvocation")
    throw Error("Expected native return after zero HP");
  expect(paid(result.session.state)).toMatchObject({
    hp: 0,
    target: 30,
    con: false,
  });
  expect(result.session.state.grapples).toHaveLength(0);
  expect(result.session.state.subjectResolutionPhase.kind).toBe(
    "subjectContinuation",
  );
});

const RAY_IMPLEMENTATION_ID = "lab1349/ray/v1";
const RAY_REFUSAL = "Candidate Ray refused the corrected save";

type PendingReverseStep = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;
type PendingReverseHandle = {
  readonly session: BattleRuntimeSession;
  readonly transaction: PendingReverseStep["transaction"];
};

function openReverseWindow() {
  const { initial, cast } = admittedTouchFixture();
  const native = baseline(initial);
  let result = native.run({
    kind: "ordinarySubject",
    subject: cast.subject,
    fills: [],
  });
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw Error("Expected native Touch target");
  const target = findHole(
    result.resolution.envelope.frontier.holes,
    "targetChoice",
  );
  const request = target.spellTargetSpatialFactRequest;
  if (!request) throw Error("Expected Touch reach request");
  result = native.run({
    kind: "ordinarySubject",
    subject: cast.subject,
    fills: [spellTargetFill(target, "vampiric_touch", wizardId, fighterId)],
  });
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw Error("Expected native Touch attack");
  result = native.run({
    kind: "ordinarySubject",
    subject: cast.subject,
    fills: [
      attackRollFill(
        findHole(result.resolution.envelope.frontier.holes, "attackRoll"),
        { naturalD20: 15, total: 20 },
      ),
    ],
  });
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw Error("Expected actual native Ready window");
  const frontier = result.resolution.envelope.frontier;
  const choice = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.tag === "runtimeCommand" &&
      choice.subject.command === "releaseReadiedSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw Error("Expected offered native Ray release");
  const input = {
    session: result.resolution.session,
    transaction: result.transaction,
    operation: {
      kind: "interruptDecision" as const,
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: secondWizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    },
    resolution: result.resolution,
  };
  return { input, cast, raySubject: choice.subject };
}

function reversePending(
  step: BattleRuntimeTransactionResult,
  subject: Parameters<
    typeof settleBattleRuntimeTransactionWithProcedure
  >[0]["procedure"]["subject"],
) {
  if (step.tag !== "needsHoles")
    throw Error(
      `Expected pending questions, got ${step.tag}: ${"message" in step.resolution ? step.resolution.message : ""}`,
    );
  const frontier = step.resolution.envelope.frontier;
  if (frontier.kind !== "holes") throw Error("Expected ordinary questions");
  expect(frontier.replaySubject).toEqual(subject);
  return {
    frontier,
    handle: { session: step.resolution.session, transaction: step.transaction },
  };
}

function reverseReply(
  handle: PendingReverseHandle,
  frontier: ReturnType<typeof reversePending>["frontier"],
  fill: BattleFill,
) {
  return settleBattleRuntimeTransaction({
    ...handle,
    operation: {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [fill],
    },
  });
}

function saveReverseHandle(handle: PendingReverseHandle) {
  const saved = retainBattleRuntimeContinuation(
    handle.session,
    handle.transaction,
  );
  if (Result.isFailure(saved)) throw Error(saved.failure);
  return saved.success;
}

function restoreReverseHandle(
  handle: PendingReverseHandle,
  dependencies: ReadonlyMap<string, BattleProcedureRoute["resolve"]>,
): PendingReverseHandle {
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saveReverseHandle(handle)),
    undefined,
    dependencies,
  );
  if (Result.isFailure(restored)) throw Error(restored.failure);
  const { session, transaction } = restored.success;
  if (transaction === null)
    throw Error("Expected a restored pending transaction");
  expect(session.state).toEqual(handle.session.state);
  return { session, transaction };
}

function refuseReverseReply(
  pending: ReturnType<typeof reversePending>,
  fill: BattleFill,
  message?: string,
): PendingReverseHandle {
  const rejected = reverseReply(pending.handle, pending.frontier, fill);
  if (rejected.tag !== "invalid")
    throw Error(`Expected an invalid reply, got ${rejected.tag}`);
  if (message !== undefined) expect(rejected.resolution.message).toBe(message);
  expect(rejected.resolution.session.state).toEqual(
    pending.handle.session.state,
  );
  expect(rejected.resolution.envelope.frontier).toEqual(pending.frontier);
  if (rejected.transaction === null) throw Error("Expected a returned retry");
  return {
    session: rejected.resolution.session,
    transaction: rejected.transaction,
  };
}

function playReverse({
  maintained,
  restoreRay,
  poison = false,
}: {
  readonly maintained: boolean;
  readonly restoreRay: boolean;
  readonly poison?: boolean;
}) {
  const { input, cast, raySubject } = openReverseWindow();
  let calls = 0;
  let refuseCorrectedSave = false;
  const resolve: BattleProcedureRoute["resolve"] = (admitted) => {
    calls++;
    const { subject, state, fills } = admitted.input;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedSpell"
    )
      throw Error("Wrong candidate subject");
    expect(subject).toEqual(raySubject);
    if (
      refuseCorrectedSave &&
      fills.some((fill) => fill.kind === "concentrationSavingThrow")
    )
      return invalidResult(state, "invalidFill", RAY_REFUSAL);
    return resolveCandidateReadiedSpell(
      { ...admitted.input, subject },
      admitted.interruptRouteOptions,
    );
  };
  const dependencies = new Map([[RAY_IMPLEMENTATION_ID, resolve]]);
  const opened = settleBattleRuntimeTransactionWithProcedure({
    ...input,
    procedure: {
      subject: raySubject,
      implementationId: RAY_IMPLEMENTATION_ID,
      resolve,
    },
  });
  const target = reversePending(opened, raySubject);
  expect(calls).toBeGreaterThan(0);

  function rayReply(
    pending: ReturnType<typeof reversePending>,
    fill: BattleFill,
  ) {
    const previousCalls = calls;
    const answer = reverseReply(pending.handle, pending.frontier, fill);
    expect(calls).toBeGreaterThan(previousCalls);
    return answer;
  }

  const attack = reversePending(
    rayReply(
      target,
      targetFill(findHole(target.frontier.holes, "targetChoice"), wizardId),
    ),
    raySubject,
  );
  const attackAnswer = attackRollFill(
    findHole(attack.frontier.holes, "attackRoll"),
    {
      naturalD20: 15,
      total: 20,
    },
  );
  const damage = reversePending(rayReply(attack, attackAnswer), raySubject);
  const raySave = reversePending(
    rayReply(
      damage,
      damageRollFill(findHole(damage.frontier.holes, "rolledDice"), 4),
    ),
    raySubject,
  );
  const save = findHole(raySave.frontier.holes, "concentrationSavingThrow");
  expect(save).toMatchObject({
    dc: 10,
    damageAmount: 4,
    combatantId: wizardId,
  });
  expect(paid(raySave.handle.session.state)).toMatchObject({
    hp: 18,
    target: 30,
    con: true,
    reaction: false,
    ready: true,
    action: true,
    slots: [{ expended: 1 }],
  });
  const saveAnswer = concentrationSavingThrowFill(save, maintained);
  let correction = raySave;
  if (restoreRay) {
    if (poison) {
      const unavailable = restoreBattleRuntimeContinuation(
        structuredClone(saveReverseHandle(raySave.handle)),
        undefined,
        new Map(),
      );
      expect(Result.isFailure(unavailable)).toBe(true);
      if (Result.isSuccess(unavailable))
        throw Error("Restored without the selected candidate");
      expect(unavailable.failure).toContain(
        "selected procedure dependency is unavailable",
      );
    }
    const coldSave = {
      ...raySave,
      handle: restoreReverseHandle(raySave.handle, dependencies),
    };
    const retry = refuseReverseReply(coldSave, {
      ...saveAnswer,
      holeId: attackAnswer.holeId,
    });
    correction = {
      ...coldSave,
      handle: restoreReverseHandle(retry, dependencies),
    };
  }

  if (poison) {
    refuseCorrectedSave = true;
    const previousCalls = calls;
    refuseReverseReply(correction, saveAnswer, RAY_REFUSAL);
    expect(calls).toBeGreaterThan(previousCalls);
    return;
  }

  let touchDamage = reversePending(
    rayReply(correction, saveAnswer),
    cast.subject,
  );
  const aftermath = touchDamage.handle.session.state;
  expect(paid(aftermath)).toMatchObject({
    hp: 14,
    target: 30,
    con: maintained,
    reaction: false,
    ready: false,
    action: true,
    slots: [{ expended: 1 }],
  });
  expect(aftermath.combatants.get(secondWizardId)?.concentration).toBeNull();
  const speed = aftermath.combatants
    .get(wizardId)
    ?.activeEffects.filter(
      (effect) =>
        effect.kind === "speedModifier" &&
        effect.sourceCombatantId === secondWizardId,
    );
  expect(speed).toMatchObject([{ change: { kind: "delta", deltaFeet: -10 } }]);

  if (restoreRay) {
    touchDamage = {
      ...touchDamage,
      handle: restoreReverseHandle(touchDamage.handle, dependencies),
    };
    const oldSaveRetry = refuseReverseReply(touchDamage, saveAnswer);
    touchDamage = {
      ...touchDamage,
      handle: restoreReverseHandle(oldSaveRetry, dependencies),
    };
    const touchHole = findHole(touchDamage.frontier.holes, "rolledDice");
    const badDiceRetry = refuseReverseReply(
      touchDamage,
      damageRollFillWithGroups(touchHole, [[1, 2]]),
    );
    touchDamage = {
      ...touchDamage,
      handle: restoreReverseHandle(badDiceRetry, dependencies),
    };
  }
  finishReverseTouch(touchDamage, maintained);
}

function finishReverseTouch(
  touchDamage: ReturnType<typeof reversePending>,
  maintained: boolean,
) {
  const touchAnswer = damageRollFillWithGroups(
    findHole(touchDamage.frontier.holes, "rolledDice"),
    [[1, 2, 3]],
  );
  const settled = reverseReply(
    touchDamage.handle,
    touchDamage.frontier,
    touchAnswer,
  );
  expect(settled.tag).toBe("settled");
  if (settled.tag !== "settled") throw Error("Expected completed Touch");
  expect(paid(settled.session.state)).toMatchObject({
    hp: 17,
    target: 24,
    con: maintained,
    action: true,
    slots: [{ expended: 1 }],
  });
  const duplicate = reverseReply(
    { session: settled.session, transaction: touchDamage.handle.transaction },
    touchDamage.frontier,
    touchAnswer,
  );
  expect(["invalid", "defect"]).toContain(duplicate.tag);
  expect(duplicate.resolution.session.state).toEqual(settled.session.state);

  let next = settled.session;
  for (const [actorId, nextActorId] of [
    [wizardId, fighterId],
    [fighterId, secondWizardId],
    [secondWizardId, wizardId],
  ] as const) {
    const end = findAct(next, {
      tag: "runtimeCommand",
      actorId,
      command: "endTurn",
    });
    const ended = settleBattleRuntimeTransaction({
      session: next,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: end.subject, fills: [] },
    });
    expect(ended.tag).toBe("settled");
    if (ended.tag !== "settled") throw Error("Expected End Turn to settle");
    expect(currentActorId(ended.session.state)).toBe(nextActorId);
    next = ended.session;
  }
  expect(
    discoverBattleActs(next).some(
      ({ subject }) =>
        subject.tag === "actionSpell" &&
        subject.actorId === wizardId &&
        subject.mode.tag === "repeatSiphon",
    ),
  ).toBe(maintained);
  expect(paid(next.state)).toMatchObject({
    hp: 17,
    target: 24,
    con: maintained,
    slots: [{ expended: 1 }],
  });
}

test.each([
  { maintained: false, restoreRay: false },
  { maintained: true, restoreRay: false },
  { maintained: false, restoreRay: true },
  { maintained: true, restoreRay: true },
])("reverse candidate Ray returns to native Touch %j", playReverse);

test("reverse candidate refuses the corrected save after recovery", () => {
  playReverse({ maintained: false, restoreRay: true, poison: true });
});
