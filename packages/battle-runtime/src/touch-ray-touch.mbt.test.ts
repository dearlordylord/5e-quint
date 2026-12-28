// Bounded Vampiric Touch casts on the experiment revision. The native Runtime and both
// experimental routes replay the same Quint model independently. The driver
// checks refusal and recovery at each damage boundary without modeling transport.
// QUINT_SEED=1349 pnpm --filter @dnd/battle-runtime exec vitest run src/touch-ray-touch.mbt.test.ts
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, it } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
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
} from "./battle-runtime.test-support.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";
import {
  QUICKENED_SPELL_METAMAGIC_SELECTION,
  SEEKING_METAMAGIC_EFFECT_KIND,
} from "./battle-reducer/metamagic.ts";
import { characterBattleResourceIsPointPool } from "./character-battle-resource-execution.ts";
import type { CombatantId } from "./identity.ts";
import { resolveCandidateReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { composeCaller } from "./lab1349-paid-owner/composed-caller.ts";
import { restore, startGame } from "./lab1349-paid-owner/engine.ts";
import {
  interruptedTouchBattle,
  type TouchCastRoute,
} from "./lab1349-paid-owner/parent-fixture.test-support.ts";

const openCandidateTouch = composeCaller();
function openForward(session: BattleRuntimeSession, subject: BattleSubject) {
  return startGame(session, subject, openCandidateTouch);
}

type ForwardGame = ReturnType<typeof openForward>;
type Question = NonNullable<ReturnType<ForwardGame["view"]>["question"]>;
type Frontier = Question["frontier"];
type OrdinaryFrontier = Extract<Frontier, { kind: "holes" }>;
type Route = (typeof ROUTES)[number];
type SelectedRay = Extract<
  BattleSubject,
  { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
>;
const RAY_IMPLEMENTATION_ID = "lab1349/ray/v1";

function unwrap<A>(value: Result.Result<A, string>): A {
  if (Result.isFailure(value)) throw Error(value.failure);
  return value.success;
}

function observeRuntimeQuestion(
  frontier: BattleCheckpointFrontierEnvelope["frontier"],
) {
  if (frontier.kind === "interruptDecision") {
    const who = interruptChoiceResponderId(frontier.choices[0]);
    if (who === undefined) throw Error("Ray offer has no responder");
    return { frontier, who };
  }
  if (frontier.kind !== "holes")
    throw Error("Expected an open battle question");
  const save = frontier.holes.find(
    (hole) => hole.kind === "concentrationSavingThrow",
  );
  const subject = frontier.replaySubject;
  const caster =
    subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedSpell"
      ? subject.readiedSpellCasterId
      : subject.actorId;
  return { frontier, who: save?.combatantId ?? caster };
}

function runtimeOperation(
  frontier: Frontier,
  fill: BattleFill,
): BattleRuntimeTransactionOperation {
  if (frontier.kind === "holes")
    return {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [fill],
    };
  if (fill.kind !== "interruptDecision")
    throw Error("Expected the Ray decision");
  return { kind: "interruptDecision", fill };
}

function createBattle(route: Route, cast: TouchCastRoute) {
  let session = interruptedTouchBattle(cast);
  let transaction: BattlePendingTransaction | null = null;
  let pending: ReturnType<typeof observeRuntimeQuestion> | null = null;
  let forward: ForwardGame | null = null;
  let touchSubject: BattleSubject | null = null;
  const dependencies = new Map<string, BattleProcedureRoute["resolve"]>();
  const rayInvocations: (readonly BattleFill[])[] = [];
  const retainedDeployment =
    route === "candidate Ray"
      ? {
          interruptProcedureDeployment: {
            dependencies,
            selectOfferedInterruptProcedure() {
              throw Error(
                "A retained Ray must not choose its implementation again",
              );
            },
          },
        }
      : {};

  function observe() {
    const view = forward?.view();
    return {
      session:
        view === undefined
          ? session
          : battleRuntimeSessionWithState(view.session, view.state),
      question: view === undefined ? pending : view.question,
      touchSubject,
    };
  }

  function consume(result: BattleRuntimeTransactionResult) {
    if (result.tag === "needsHoles") {
      session = result.resolution.session;
      transaction = result.transaction;
      pending = observeRuntimeQuestion(result.resolution.envelope.frontier);
      return;
    }
    if (result.tag !== "settled")
      throw Error(
        `Battle operation ${result.tag}: ${result.resolution.tag === "invalid" ? result.resolution.message : ""}`,
      );
    session = result.session;
    transaction = null;
    pending = null;
  }

  function command(subject: BattleSubject) {
    consume(
      settleBattleRuntimeTransaction({
        session,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
    );
  }

  function beginTouch(subject: BattleSubject) {
    touchSubject = subject;
    if (route === "candidate Touch") forward = openForward(session, subject);
    else command(subject);
  }

  function ask() {
    const question = observe().question;
    if (question == null) throw Error("Expected an open battle question");
    return question;
  }

  function reply(fill: BattleFill, release?: SelectedRay) {
    if (forward !== null) {
      const question = forward.view().question;
      if (question === null) throw Error("Expected an open candidate question");
      const result = forward.reply({
        id: question.id,
        who: question.who,
        value: fill,
      });
      expect(result.rejected, result.refusal?.reason).toBe(false);
      if (result.result !== null) {
        session = result.session;
        forward = null;
      }
      return;
    }
    const operation = runtimeOperation(ask().frontier, fill);
    const input = { session, transaction, operation, ...retainedDeployment };
    rayInvocations.length = 0;
    if (route === "candidate Ray" && release !== undefined) {
      const resolve: BattleProcedureRoute["resolve"] = ({
        input,
        interruptRouteOptions,
      }) => {
        expect(input.subject).toEqual(release);
        rayInvocations.push(input.fills);
        return resolveCandidateReadiedSpell(
          { ...input, subject: release },
          interruptRouteOptions,
        );
      };
      dependencies.set(RAY_IMPLEMENTATION_ID, resolve);
      const selected: BattleSubject[] = [];
      consume(
        settleBattleRuntimeTransaction({
          ...input,
          interruptProcedureDeployment: {
            dependencies,
            selectOfferedInterruptProcedure(subject) {
              expect(subject).toEqual(release);
              selected.push(subject);
              return RAY_IMPLEMENTATION_ID;
            },
          },
        }),
      );
      expect(rayInvocations, "selected Ray resolver at release").not.toEqual(
        [],
      );
      expect(selected).toEqual([release]);
      return;
    }
    consume(settleBattleRuntimeTransaction(input));
    if (
      route === "candidate Ray" &&
      operation.kind === "ordinarySubject" &&
      operation.subject.tag === "runtimeCommand" &&
      operation.subject.command === "releaseReadiedSpell"
    ) {
      expect(
        rayInvocations,
        "selected Ray resolver received the new answer",
      ).toContainEqual(expect.arrayContaining([fill]));
    }
  }

  function restoreReturnedRetry(fill: BattleFill) {
    if (forward !== null) {
      const before = forward.view();
      const question = before.question;
      if (question === null) throw Error("Expected a candidate retry question");
      const invalid = forward.reply({
        id: question.id,
        who: question.who,
        value: fill,
      });
      expect(invalid.rejected).toBe(true);
      expect(invalid.state).toEqual(before.state);
      expect(invalid.question).toEqual(question);
      if (invalid.retry === null) throw Error("Candidate returned no retry");
      forward = restore(structuredClone(invalid.retry), openCandidateTouch);
      expect(forward.view().question).toEqual(question);
      expect(forward.view().state).toEqual(before.state);
      return;
    }

    const before = ask().frontier;
    const invalid = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation: runtimeOperation(before, fill),
      ...retainedDeployment,
    });
    if (invalid.tag !== "invalid" || invalid.transaction === null)
      throw Error(`Runtime returned no retry: ${invalid.tag}`);
    expect(invalid.resolution.session.state).toEqual(session.state);
    expect(invalid.resolution.envelope.frontier).toEqual(before);
    recoverRuntime(invalid.resolution.session, invalid.transaction, before);
  }

  function recoverRuntime(
    savedSession: BattleRuntimeSession,
    savedTransaction: BattlePendingTransaction,
    before: Frontier,
  ) {
    const retained = unwrap(
      retainBattleRuntimeContinuation(savedSession, savedTransaction),
    );
    const recovered = unwrap(
      restoreBattleRuntimeContinuation(
        structuredClone(retained),
        undefined,
        dependencies,
      ),
    );
    if (recovered.transaction === null)
      throw Error("Recovered without a pending transaction");
    const envelope = battlePendingTransactionEnvelopeForSession(
      recovered.transaction,
      recovered.session,
    );
    if (envelope.tag !== "valid")
      throw Error(`Recovered no frontier: ${envelope.tag}`);
    expect(envelope.envelope.frontier).toEqual(before);
    expect(recovered.session.state).toEqual(savedSession.state);
    session = recovered.session;
    transaction = recovered.transaction;
    pending = observeRuntimeQuestion(envelope.envelope.frontier);
  }

  function restorePending() {
    if (forward !== null) {
      const before = forward.view();
      forward = restore(
        structuredClone(forward.checkpoint()),
        openCandidateTouch,
      );
      expect(forward.view().question).toEqual(before.question);
      expect(forward.view().state).toEqual(before.state);
      return;
    }
    if (transaction === null) throw Error("No Runtime transaction to restore");
    recoverRuntime(session, transaction, ask().frontier);
  }

  return {
    observe,
    command,
    beginTouch,
    ask,
    reply,
    restorePending,
    restoreReturnedRetry,
  };
}

type Battle = ReturnType<typeof createBattle>;
type Observation = ReturnType<Battle["observe"]>;

function ordinaryQuestion(battle: Battle): OrdinaryFrontier {
  const { frontier } = battle.ask();
  if (frontier.kind !== "holes")
    throw Error("Expected a question about one spell");
  return frontier;
}

function answerAttack(battle: Battle, naturalD20 = 15, expectedBonus?: number) {
  const attack = findHole(ordinaryQuestion(battle).holes, "attackRoll");
  if (attack.attackBonus === undefined) throw Error("No spell attack bonus");
  if (expectedBonus !== undefined)
    expect(attack.attackBonus).toBe(expectedBonus);
  battle.reply(
    attackRollFill(attack, {
      naturalD20,
      total: naturalD20 + attack.attackBonus,
    }),
  );
  return attack.holeId;
}

function prepareRay(battle: Battle) {
  const { session } = battle.observe();
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    session,
    secondWizardId,
    cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
  );
  battle.command(
    findAct(session, {
      tag: "actionSpell",
      actorId: secondWizardId,
      procedureRef,
      mode: { tag: "ready", trigger: "attackHit" },
    }).subject,
  );
}

function castTouch(battle: Battle, cast: TouchCastRoute) {
  const { session } = battle.observe();
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    session,
    wizardId,
    spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
  );
  const { subject } = findAct(
    session,
    cast === "Quickened"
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
  battle.beginTouch(subject);
}

function seekingReroll(battle: Battle, replacementD20: number) {
  battle.restorePending();
  const hole = findHole(ordinaryQuestion(battle).holes, "attackRoll");
  if (hole.attackBonus === undefined) throw Error("No spell attack bonus");
  expect(hole.attackBonus).toBe(6);
  const bonus = hole.attackBonus;
  const fill = (total: number) =>
    attackRollFill(hole, {
      naturalD20: 2,
      total: 2 + bonus,
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
          replacement: {
            total,
            d20TestRoll: {
              tag: "single",
              naturalD20: DieRollResult(replacementD20),
            },
          },
        },
      ],
    });
  battle.restoreReturnedRetry(fill(99));
  battle.reply(fill(replacementD20 + bonus));
}

function touchDamageDiceCount(
  hole: Extract<BattleHole, { kind: "rolledDice" }>,
) {
  const dice = /^Spell damage \((\d+)d6-necrotic\)$/.exec(hole.label)?.[1];
  if (dice === undefined)
    throw Error("Expected Touch damage dice in " + hole.label);
  return Number(dice);
}

function releaseRay(battle: Battle) {
  const { frontier } = battle.ask();
  if (frontier.kind !== "interruptDecision")
    throw Error("Ready trigger was not offered");
  const choice = frontier.choices.find(
    (available) =>
      available.kind === "nestedProcedure" &&
      available.subject.tag === "runtimeCommand" &&
      available.subject.command === "releaseReadiedSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw Error("No offered Ray release");
  expect(choice.subject.readiedSpellCasterId).toBe(secondWizardId);
  battle.reply(
    interruptDecisionFill(frontier.decisionHole, {
      kind: "resolve",
      responderId: secondWizardId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: choice.subject.procedureRef,
        fills: [],
      },
    }),
    choice.subject,
  );
}

function endTurn(battle: Battle, actorId: CombatantId) {
  expect(battle.observe().question).toBeNull();
  const { session } = battle.observe();
  const act = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  battle.command(act.subject);
}

const driverSchema = {
  initFailed: {},
  initHeld: {},
  initQuickenedFailed: {},
  initQuickenedHeld: {},
  initSeekingFailed: {},
  initSeekingHeld: {},
  initSeekingCriticalFailed: {},
  initSeekingCriticalHeld: {},
  doReadyRay: {},
  doEndReadyTurn: {},
  doStartTouch: {},
  doTouchTarget: {},
  doTouchAttack: {},
  doSeekingReroll: { replacementD20: mbtPickSchemas.int },
  doReleaseRay: {},
  doRayTarget: {},
  doRayAttack: {},
  doRayDamage: { cold: mbtPickSchemas.int },
  doRaySave: { succeeds: mbtPickSchemas.bool },
  doTouchDamage: {
    first: mbtPickSchemas.int,
    second: mbtPickSchemas.int,
    third: mbtPickSchemas.int,
  },
  doEndTouchTurn: {},
  doEndFighterTurn: {},
  doEndRayTurn: {},
} as const;

function createDriver(route: Route, cast: TouchCastRoute) {
  return defineDriver(driverSchema, () => {
    let battle = createBattle(route, cast);
    let rayAttackId: BattleFill["holeId"] | undefined;
    const init = () => {
      battle = createBattle(route, cast);
      rayAttackId = undefined;
    };
    return {
      initHeld: init,
      initQuickenedFailed: init,
      initQuickenedHeld: init,
      initSeekingFailed: init,
      initSeekingHeld: init,
      initSeekingCriticalFailed: init,
      initSeekingCriticalHeld: init,
      initFailed: init,
      doReadyRay: () => prepareRay(battle),
      doEndReadyTurn: () => endTurn(battle, secondWizardId),
      doStartTouch: () => castTouch(battle, cast),
      doTouchTarget: () => {
        const hole = findHole(ordinaryQuestion(battle).holes, "targetChoice");
        const request = hole.spellTargetSpatialFactRequest;
        if (request === undefined) throw Error("Touch did not ask for reach");
        battle.reply(
          targetFill(hole, fighterId, [
            {
              kind: "spellTarget",
              casterId: wizardId,
              targetId: fighterId,
              sourceProcedureRef: request.sourceProcedureRef,
              distanceFeet: movementFeet(5),
            },
          ]),
        );
      },
      doTouchAttack: () => {
        answerAttack(
          battle,
          cast === "Seeking" ? 2 : 15,
          cast === "Action" ? 5 : 6,
        );
      },
      doSeekingReroll: ({ replacementD20 }) => {
        seekingReroll(
          battle,
          numberFromQuintInt(replacementD20, "Seeking d20"),
        );
      },
      doReleaseRay: () => releaseRay(battle),
      doRayTarget: () => {
        battle.reply(
          targetFill(
            findHole(ordinaryQuestion(battle).holes, "targetChoice"),
            wizardId,
          ),
        );
      },
      doRayAttack: () => {
        rayAttackId = answerAttack(battle);
      },
      doRayDamage: ({ cold }) => {
        const hole = findHole(ordinaryQuestion(battle).holes, "rolledDice");
        battle.reply(
          damageRollFillWithGroups(hole, [[numberFromQuintInt(cold, "cold")]]),
        );
      },
      doRaySave: ({ succeeds }) => {
        const hole = findHole(
          ordinaryQuestion(battle).holes,
          "concentrationSavingThrow",
        );
        if (rayAttackId === undefined)
          throw Error("Missing observed Ray attack question");
        const answer = concentrationSavingThrowFill(hole, succeeds);
        battle.restoreReturnedRetry({ ...answer, holeId: rayAttackId });
        battle.reply(answer);
      },
      doTouchDamage: ({ first, second, third }) => {
        const hole = findHole(ordinaryQuestion(battle).holes, "rolledDice");
        const dice = [first, second, third].map((value) =>
          numberFromQuintInt(value, "Touch die"),
        );
        if (touchDamageDiceCount(hole) === 6) dice.push(1, 1, 1);
        battle.restoreReturnedRetry(
          damageRollFillWithGroups(hole, [dice.slice(1)]),
        );
        battle.reply(damageRollFillWithGroups(hole, [dice]));
      },
      doEndTouchTurn: () => endTurn(battle, wizardId),
      doEndFighterTurn: () => endTurn(battle, fighterId),
      doEndRayTurn: () => endTurn(battle, secondWizardId),
      getState: () => observeBattle(battle.observe(), cast),
    };
  });
}

const TOUCH_QUESTIONS = {
  targetChoice: "TouchTarget",
  attackRoll: "TouchAttack",
} satisfies Partial<Record<BattleHole["kind"], string>>;
const RAY_QUESTIONS = {
  targetChoice: "RayTarget",
  attackRoll: "RayAttack",
  rolledDice: "RayDamage",
} satisfies Partial<Record<BattleHole["kind"], string>>;

function pendingPhase(
  question: NonNullable<Observation["question"]>,
  touchSubject: Observation["touchSubject"],
) {
  const { frontier, who } = question;
  if (frontier.kind === "interruptDecision") {
    expect(who).toBe(secondWizardId);
    return { phase: "RayOffer" };
  }
  const [hole] = frontier.holes;
  if (hole === undefined || frontier.holes.length !== 1)
    throw Error("Expected one table question");
  const subject = frontier.replaySubject;
  if (
    subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedSpell"
  ) {
    expect(subject.readiedSpellCasterId).toBe(secondWizardId);
    if (hole.kind === "concentrationSavingThrow") {
      expect(hole.combatantId).toBe(wizardId);
      expect(who).toBe(wizardId);
      return { phase: "RaySave", damage: hole.damageAmount, dc: hole.dc };
    }
    expect(who).toBe(secondWizardId);
    return { phase: mapOrdinaryQuestion(RAY_QUESTIONS, hole.kind) };
  }
  if (touchSubject === null) throw Error("Touch was never offered");
  expect(sameBattleSubject(subject, touchSubject)).toBe(true);
  expect(who).toBe(wizardId);
  if (hole.kind === "rolledDice")
    return { phase: "TouchDamage", diceCount: touchDamageDiceCount(hole) };
  if (
    hole.kind === "attackRoll" &&
    "spellAttackRerolls" in hole &&
    hole.spellAttackRerolls?.length
  ) {
    const [reroll] = hole.spellAttackRerolls;
    expect(hole.spellAttackRerolls).toHaveLength(1);
    expect(reroll.effectKind).toBe(SEEKING_METAMAGIC_EFFECT_KIND);
    return { phase: "SeekingReroll", cost: reroll.sorceryPointCost };
  }
  return { phase: mapOrdinaryQuestion(TOUCH_QUESTIONS, hole.kind) };
}

function mapOrdinaryQuestion(
  phases: Partial<Record<BattleHole["kind"], string>>,
  kind: BattleHole["kind"],
) {
  const phase = phases[kind];
  if (phase === undefined) throw Error(`Unexpected question: ${kind}`);
  return phase;
}

function settledPhase(state: BattleState, slotsSpent: number) {
  const actor = currentActorId(state);
  if (actor === fighterId) return "FighterTurn";
  if (actor === secondWizardId) {
    if (slotsSpent > 0) return "RayTurn";
    return state.readiedSpells.has(secondWizardId) ? "RayHeld" : "BeforeReady";
  }
  if (actor !== wizardId) throw Error("Unexpected actor");
  if (slotsSpent === 0) return "BeforeTouch";
  return state.combatants.get(secondWizardId)?.reactionAvailable
    ? "NextTouchTurn"
    : "TouchComplete";
}

function observeBattle(
  { session, question, touchSubject }: Observation,
  cast: TouchCastRoute,
): ReturnType<typeof observeQuint> {
  const { state } = session;
  const touch = state.combatants.get(wizardId);
  const ray = state.combatants.get(secondWizardId);
  const fighter = state.combatants.get(fighterId);
  if (
    touch?.origin.kind !== "character" ||
    ray === undefined ||
    fighter === undefined
  )
    throw Error("Missing combatants in the three-creature fixture");
  const slots = touch.origin.spellcasting?.spellSlots[0];
  if (slots === undefined) throw Error("No Touch slot pool");
  const acts = discoverBattleActs(session);
  const tableQuestion =
    question === null
      ? { phase: settledPhase(state, slots.expended) }
      : pendingPhase(question, touchSubject);
  return {
    question: tableQuestion,
    quickenedOffers:
      cast === "Quickened" && tableQuestion.phase === "TouchComplete"
        ? {
            dodge: acts.some(
              ({ subject }) =>
                subject.tag === "action" &&
                subject.actorId === wizardId &&
                subject.action === "dodge",
            ),
            cast: acts.some(
              ({ subject }) =>
                (subject.tag === "actionSpell" ||
                  subject.tag === "bonusActionSpell") &&
                subject.actorId === wizardId &&
                subject.mode.tag === "cast",
            ),
          }
        : null,
    acting: currentActorId(state),
    actionSpent: state.currentTurnResources.actionTakenThisTurn,
    bonusActionSpent: !state.currentTurnResources.currentHasBonusAction,
    sorceryPoints:
      touch.origin.resources.filter(characterBattleResourceIsPointPool)[0]
        ?.pointsRemaining ?? 0,
    touchSlotsTotal: slots.count,
    touchSlotsSpent: slots.expended,
    rayReady: state.readiedSpells.has(secondWizardId),
    rayConcentrating: ray.concentration !== null,
    rayReactionAvailable: ray.reactionAvailable,
    touchConcentrating: touch.concentration !== null,
    touchHp: touch.hp,
    fighterHp: fighter.hp,
    touchSpeedChanges: touch.activeEffects.flatMap((effect) => {
      if (
        effect.kind !== "speedModifier" ||
        effect.sourceCombatantId !== secondWizardId
      )
        return [];
      if (effect.change.kind !== "delta")
        throw Error("Expected Ray to apply a flat speed reduction");
      return [effect.change];
    }),
    repeatOffered: acts.some(
      ({ subject }) =>
        subject.tag === "actionSpell" &&
        subject.actorId === wizardId &&
        subject.mode.tag === "repeatSiphon",
    ),
  };
}

const ACTORS = {
  TouchCaster: wizardId,
  Fighter: fighterId,
  RayCaster: secondWizardId,
};

function observeQuint(raw: unknown) {
  const state = quintStateRecord(raw);
  const scene = quintRecordField(state, "scene");
  const phaseValue = quintField(scene, "phase");
  const phase = quintVariantTag(phaseValue, "scene.phase");
  const save =
    phase === "RaySave"
      ? quintStateRecord(quintVariantValue(phaseValue, "RaySave"))
      : undefined;
  const integer = (record: Readonly<Record<string, unknown>>, key: string) =>
    numberFromQuintInt(quintField(record, key), key);
  const actor = quintVariantTag(quintField(scene, "acting"), "scene.acting");
  if (!Object.hasOwn(ACTORS, actor)) throw Error("Unknown Quint actor");
  const deltaFeet = integer(scene, "touchSpeedDelta");
  const offerValue = quintField(scene, "quickenedOffers");
  const offers =
    quintVariantTag(offerValue, "quickenedOffers") === "AfterQuickened"
      ? quintStateRecord(quintVariantValue(offerValue, "AfterQuickened"))
      : null;
  return {
    question:
      save !== undefined
        ? { phase, dc: integer(save, "dc"), damage: integer(save, "damage") }
        : phase === "SeekingReroll"
          ? {
              phase,
              cost: numberFromQuintInt(
                quintVariantValue(phaseValue, phase),
                phase,
              ),
            }
          : phase === "TouchDamage"
            ? {
                phase,
                diceCount: numberFromQuintInt(
                  quintVariantValue(phaseValue, phase),
                  phase,
                ),
              }
            : { phase },
    quickenedOffers:
      offers === null
        ? null
        : {
            dodge: booleanField(offers, "dodge"),
            cast: booleanField(offers, "cast"),
          },
    acting: ACTORS[actor as keyof typeof ACTORS],
    actionSpent: booleanField(scene, "actionSpent"),
    bonusActionSpent: booleanField(scene, "bonusActionSpent"),
    sorceryPoints: integer(scene, "sorceryPoints"),
    touchSlotsTotal: integer(scene, "touchSlotsTotal"),
    touchSlotsSpent: integer(scene, "touchSlotsSpent"),
    rayReady: booleanField(scene, "rayReady"),
    rayConcentrating: booleanField(scene, "rayConcentrating"),
    rayReactionAvailable: booleanField(scene, "rayReactionAvailable"),
    touchConcentrating: booleanField(scene, "touchConcentrating"),
    touchHp: integer(quintRecordField(scene, "touch"), "hitPoints"),
    fighterHp: integer(quintRecordField(scene, "fighter"), "hitPoints"),
    touchSpeedChanges: deltaFeet === 0 ? [] : [{ kind: "delta", deltaFeet }],
    repeatOffered: booleanField(scene, "repeatOffered"),
  };
}

const ROUTES = ["native Runtime", "candidate Touch", "candidate Ray"] as const;

const SCENES = [
  ["Action", "initFailed", 14],
  ["Action", "initHeld", 14],
  ["Quickened", "initQuickenedFailed", 14],
  ["Quickened", "initQuickenedHeld", 14],
  ["Seeking", "initSeekingFailed", 15],
  ["Seeking", "initSeekingHeld", 15],
  ["Seeking", "initSeekingCriticalFailed", 15],
  ["Seeking", "initSeekingCriticalHeld", 15],
] as const;

it.each(
  ROUTES.flatMap((route) =>
    SCENES.map(([cast, init, steps]) => [route, cast, init, steps] as const),
  ),
)(
  "%s %s Touch and Ray follows Quint for %s",
  async (route, cast, init, maxSteps) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-touch-ray-touch.mbt.qnt",
      ),
      init,
      step: "step",
      maxSteps,
      needsAllSteps: true,
      driver: createDriver(route, cast),
      stateCheck: stateCheck(observeQuint, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
