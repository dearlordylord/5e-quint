import { isDeepStrictEqual } from "node:util";
import { Schema } from "effect";
import { discoverBattleActs } from "../battle-act-composition.ts";
import {
  completeContinuedBattleSubject,
  snapshotBattle,
} from "../battle-execution-composition.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "../battle-runtime-context.ts";
import { currentBattleCheckpointFrontierEnvelope } from "../battle-session-execution.ts";
import {
  settleBattleRuntimeTransaction,
  openBattleRuntimeInvocation,
  stepBattleRuntimeInvocation,
  type BattleRuntimeInvocation,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import { BattleFillSchema } from "../battle-reducer/battle-codecs.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  spellAttackRollHole,
  spellDamageHole,
  validateSpellDamageFill,
  spellDamageApplication,
  applyLinkedSpellSelfHealing,
} from "../battle-reducer/spells-damage-fills.ts";
import { applyBattleHitPointDamage } from "../battle-reducer/damage-apply.ts";
import { attackRollIsCriticalHit } from "../battle-reducer/attack-resolution.ts";
import type { CombatantId } from "../identity.ts";
import { ask, refuse, type Rule } from "./engine.ts";
import {
  resolvePaidSiphoningAttack,
  siphoningInvocation,
} from "./admission.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Pending = Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>;
type NativeFrontier = Pending["resolution"]["envelope"]["frontier"];
type NativeQuestionFrontier = Extract<
  NativeFrontier,
  { kind: "interruptDecision" | "holes" }
>;
type TargetFill = Extract<BattleFill, { kind: "targetChoice" }>;
type AttackFill = Extract<BattleFill, { kind: "attackRoll" }>;
type SiphoningInvocation = NonNullable<ReturnType<typeof siphoningInvocation>>;
type SiphoningHit = Extract<
  ReturnType<typeof resolvePaidSiphoningAttack>,
  { tag: "hit" }
>;
type Question = {
  who: CombatantId;
  frontier:
    | Extract<NativeFrontier, { kind: "interruptDecision" }>
    | {
        kind: "holes";
        replaySubject: BattleSubject;
        holes: readonly BattleHole[];
      };
};
const isFill = Schema.is(BattleFillSchema);

function operationForNativeReply(
  pending: NativeQuestionFrontier,
  fill: unknown,
): Input["operation"] | undefined {
  if (!isFill(fill)) return;
  if (pending.kind === "interruptDecision") {
    if (
      fill.kind !== "interruptDecision" ||
      fill.holeId !== pending.decisionHole.holeId
    )
      return;
    return { kind: "interruptDecision", fill };
  }
  if (
    !pending.holes.some(
      (hole) => hole.kind === fill.kind && hole.holeId === fill.holeId,
    )
  )
    return;
  return {
    kind: "ordinarySubject",
    subject: pending.replaySubject,
    fills: [fill],
  };
}

function nativeResponder(frontier: NativeQuestionFrontier) {
  if (frontier.kind === "interruptDecision")
    return interruptChoiceResponderId(frontier.choices[0]);
  const save = frontier.holes.find(
    (hole) => hole.kind === "concentrationSavingThrow",
  );
  if (save) return save.combatantId;
  const subject = frontier.replaySubject;
  return subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedSpell"
    ? subject.readiedSpellCasterId
    : subject.actorId;
}

function stepNativeReply(
  invocation: BattleRuntimeInvocation,
  session: BattleRuntimeSession,
  transaction: Input["transaction"],
  frontier: NativeQuestionFrontier,
  answer: unknown,
) {
  const operation = operationForNativeReply(frontier, answer);
  if (!operation) return;
  const next = stepBattleRuntimeInvocation({
    session,
    transaction,
    operation,
    invocation,
  });
  if (next.tag === "needsHoles" || next.tag === "returnedToInvocation")
    return next;
  console.info(
    "Explicit invocation refusal",
    next.tag,
    "issue" in next ? next.issue : undefined,
    next.resolution.session.state.subjectResolutionPhase,
    next.resolution.session.state.interruptStack.length,
  );
}

function spellQuestion(subject: BattleSubject, hole: BattleHole): Question {
  return {
    who: subject.actorId,
    frontier: { kind: "holes", replaySubject: subject, holes: [hole] },
  };
}

function* askSiphoningAttack(
  state: BattleState,
  subject: Parameters<typeof resolvePaidSiphoningAttack>[1],
  invocation: SiphoningInvocation,
  target: TargetFill,
) {
  const hole = spellAttackRollHole(state, subject.actorId, invocation);
  const attack = yield* ask(spellQuestion(subject, hole), (raw) =>
    isFill(raw) &&
    raw.kind === "attackRoll" &&
    raw.holeId === hole.holeId &&
    raw.value.d20TestRerolls === undefined &&
    raw.value.d20TestRoll.tag === "single" &&
    raw.value.total ===
      raw.value.d20TestRoll.naturalD20 + (hole.attackBonus ?? 0)
      ? raw
      : undefined,
  );
  const outcome = resolvePaidSiphoningAttack(state, subject, target, attack);
  if (!outcome) return yield* refuse("Invalid initial spell attack");
  if (outcome.tag !== "afterRollQuestion") return { attack, outcome };
  return yield* ask(spellQuestion(subject, outcome.hole), (raw) => {
    if (
      !isFill(raw) ||
      raw.kind !== "attackRoll" ||
      raw.holeId !== outcome.hole.holeId ||
      !isDeepStrictEqual(
        { ...raw.value, d20TestRerolls: undefined },
        { ...attack.value, d20TestRerolls: undefined },
      )
    )
      return;
    const settled = resolvePaidSiphoningAttack(state, subject, target, raw);
    return settled && settled.tag !== "afterRollQuestion"
      ? { attack: raw, outcome: settled }
      : undefined;
  });
}

function* completeSiphoningHit(
  state: BattleState,
  subject: BattleSubject,
  invocation: SiphoningInvocation,
  target: TargetFill,
  critical: boolean,
) {
  const damageHole = spellDamageHole(invocation, critical);
  const damage = yield* ask(spellQuestion(subject, damageHole), (raw) =>
    isFill(raw) &&
    raw.kind === "rolledDice" &&
    validateSpellDamageFill(raw, invocation, critical) === null
      ? raw
      : undefined,
  );
  const application = spellDamageApplication(
    state,
    target.value,
    invocation,
    damage,
    critical,
    {
      damageSourceId: subject.actorId,
      spatialFacts: target.spatialFacts ?? [],
      concentrationSavingThrow: undefined,
      linkedDefenseResistanceDamageShareConcentrationSavingThrows: [],
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
    },
  );
  if (!application) return yield* refuse("Cannot apply spell damage");
  const healed = applyLinkedSpellSelfHealing(
    applyBattleHitPointDamage(application),
    {
      casterId: subject.actorId,
      dealtDamage: application.damageAmount,
    },
  );
  const world: BattleState = {
    ...healed,
    subjectResolutionPhase: { kind: "subjectSelection" },
  };
  const complete = completeContinuedBattleSubject({
    inputState: state,
    result: { tag: "resolved", state: world, snapshot: snapshotBattle(world) },
    subject,
    battleObserverSenses: undefined,
  });
  if (complete.tag !== "resolved")
    return yield* refuse("Cannot complete the owning cast");
  return { state: complete.state, dealt: application.damageAmount };
}

export function composeCaller() {
  return (initial: BattleRuntimeSession, subject: BattleSubject) => {
    let session = initial;
    const events: { readonly kind: "nativeInvocationReturned" }[] = [];
    const setWorld = (world: BattleState) => {
      session = battleRuntimeSessionWithState(session, world);
    };
    function* nativeWindow(
      opening: Pending & { invocation: BattleRuntimeInvocation },
    ): Rule<BattleState, Question> {
      let transaction: Input["transaction"] =
        process.env.LAB_SKIP_ENTRY_REGISTRATION === "1"
          ? null
          : opening.transaction;
      let pending: Pending = opening;
      for (;;) {
        session = pending.resolution.session;
        const frontier = pending.resolution.envelope.frontier;
        if (frontier.kind !== "holes" && frontier.kind !== "interruptDecision")
          return yield* refuse(
            "Native child stopped without returning to its caller",
          );
        const who = nativeResponder(frontier);
        if (who === undefined) return yield* refuse("No native responder");
        const result = yield* ask({ who, frontier }, (raw) =>
          stepNativeReply(
            opening.invocation,
            session,
            transaction,
            frontier,
            raw,
          ),
        );
        if (result.tag === "returnedToInvocation") {
          events.push({ kind: "nativeInvocationReturned" });
          if (result.session.state.interruptStack.length !== 0)
            return yield* refuse("Unexpected residual child ownership");
          return result.session.state;
        }
        pending = result;
        transaction = result.transaction;
      }
    }

    function* enterHitReaction(
      window: SiphoningHit["window"],
      target: TargetFill,
      attack: AttackFill,
    ) {
      if (window === null)
        return yield* refuse("Expected a paid opening hit with a Reaction");
      setWorld(window.state);
      const envelope = currentBattleCheckpointFrontierEnvelope(session);
      if (envelope.frontier.kind !== "interruptDecision")
        return yield* refuse("Expected the native Ray release frontier");
      const opening = openBattleRuntimeInvocation({
        session: initial,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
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
      if (opening.tag !== "needsHoles" || !("invocation" in opening))
        return yield* refuse(`Candidate entry refused: ${opening.tag}`);
      return yield* nativeWindow(opening);
    }

    function* rule(): Rule<{ dealt: number }, Question> {
      if (
        (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
        subject.mode.tag !== "cast"
      )
        return yield* refuse("Expected an initial spell cast");
      const offered = discoverBattleActs(initial).find((act) =>
        sameBattleSubject(act.subject, subject),
      );
      const targetHole = offered?.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      const invocation = siphoningInvocation(initial.state, subject);
      if (!targetHole || !invocation)
        return yield* refuse("Expected an offered fixed siphoning spell");
      const target = yield* ask(spellQuestion(subject, targetHole), (raw) =>
        isFill(raw) &&
        raw.kind === "targetChoice" &&
        raw.holeId === targetHole.holeId
          ? raw
          : undefined,
      );
      const { attack, outcome } = yield* askSiphoningAttack(
        initial.state,
        subject,
        invocation,
        target,
      );
      if (outcome.tag === "miss") {
        setWorld(outcome.state);
        return { dealt: 0 };
      }
      setWorld(yield* enterHitReaction(outcome.window, target, attack));
      const complete = yield* completeSiphoningHit(
        session.state,
        subject,
        invocation,
        target,
        attackRollIsCriticalHit(outcome.roll),
      );
      setWorld(complete.state);
      return { dealt: complete.dealt };
    }
    return { rule: rule(), read: () => session.state, events: () => events };
  };
}
