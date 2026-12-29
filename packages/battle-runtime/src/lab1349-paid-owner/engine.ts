import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";
import { discoverBattleActs } from "../battle-act-composition.ts";
import {
  battleRuntimeSessionWithState,
  retainBattleRuntimeSession,
  restoreBattleRuntimeSession,
  type BattleRuntimeSession,
  type BattleRuntimeSessionContinuation,
} from "../battle-runtime-context.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";

type Prompt<Q> = { question: Q; attempt(raw: unknown): boolean };
type Refusal = { tag: "refused"; reason: string };
export type Rule<T, Q> = Generator<readonly Prompt<Q>[] | Refusal, T, void>;

export function* refuse(reason: string): Rule<never, never> {
  yield { tag: "refused", reason };
  throw Error("A refused rule cannot be resumed");
}

export function unavailable(state: BattleState, reason: string) {
  return { read: () => state, rule: refuse(reason) };
}

export function* askAll<T, const Q>(
  requests: readonly { question: Q; parse: (raw: unknown) => T | undefined }[],
): Rule<T[], Q> {
  const answers: T[] = [];
  if (requests.length)
    yield requests.map(({ question, parse }, index) => ({
      question,
      attempt(raw: unknown) {
        const result = parse(raw);
        if (result === undefined) return false;
        answers[index] = result;
        return true;
      },
    }));
  return answers;
}

export function* ask<T, const Q>(
  question: Q,
  parse: (raw: unknown) => T | undefined,
): Rule<T, Q> {
  const [answer] = yield* askAll([{ question, parse }]);
  return answer!;
}

type Execution<T, Q, E = unknown> = {
  rule: Rule<T, Q>;
  read(): BattleState;
  events?(): readonly E[];
};
type Open<T, Q, E = unknown> = (
  session: BattleRuntimeSession,
  subject: BattleSubject,
) => Execution<T, Q, E>;
type Answer = { id: string; who: CombatantId; value: unknown };
type Invocation = {
  opening: BattleRuntimeSessionContinuation;
  subject: BattleSubject;
  token: string;
  answers: { index: number; question: unknown; value: unknown }[];
};

type Checkpoint =
  | (Invocation & { pending: unknown })
  | (Refusal & Pick<Invocation, "opening" | "subject">);

type PendingQuestion<Q> = { index: number; question: Q };
type RuleStep<T, Q> =
  | { tag: "asking"; prompts: Map<number, Prompt<Q>> }
  | { tag: "finished"; value: T }
  | Refusal;

function advanceRule<T, Q>(rule: Rule<T, Q>): RuleStep<T, Q> {
  const step = rule.next();
  if (step.done) return { tag: "finished", value: step.value };
  if ("tag" in step.value) return step.value;
  return { tag: "asking", prompts: new Map(step.value.entries()) };
}

function runRule<T, Q, E>(execution: Execution<T, Q, E>) {
  let step = advanceRule(execution.rule);
  return {
    execution,
    get step() {
      return step;
    },
    get refusal() {
      return step.tag === "refused" ? step : undefined;
    },
    questions(): PendingQuestion<Q>[] {
      if (step.tag !== "asking") return [];
      return Array.from(step.prompts, ([index, prompt]) => ({
        index,
        question: structuredClone(prompt.question),
      }));
    },
    matches({ index, question }: PendingQuestion<unknown>) {
      return (
        step.tag === "asking" &&
        isDeepStrictEqual(
          question,
          structuredClone(step.prompts.get(index)?.question),
        )
      );
    },
    accept(index: number, value: unknown) {
      if (step.tag !== "asking") return false;
      if (!step.prompts.get(index)?.attempt(structuredClone(value)))
        return false;
      step.prompts.delete(index);
      if (!step.prompts.size) step = advanceRule(execution.rule);
      return true;
    },
    refuse(reason: string) {
      step = { tag: "refused", reason };
    },
  };
}

export function startGame<T, Q extends { who: CombatantId }, E = unknown>(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  open: Open<T, Q, E>,
) {
  const offered = discoverBattleActs(session).find((act) =>
    sameBattleSubject(act.subject, subject),
  );

  return authority(
    session,
    {
      opening: retainBattleRuntimeSession(session),
      subject: offered?.subject ?? subject,
      token: randomUUID(),
      answers: [],
    },
    offered
      ? open
      : ({ state }) => unavailable(state, "Subject is not offered"),
  );
}

function authority<T, Q extends { who: CombatantId }, E = unknown>(
  session: BattleRuntimeSession,
  record: Invocation,
  open: Open<T, Q, E>,
  pending?: unknown,
) {
  let current = own(session, record, open, pending);
  let revision = 0;
  function submit(candidate: typeof current, answer: Answer) {
    const result = candidate.reply(answer);
    if (!result.rejected) {
      current = candidate;
      revision++;
    }
    return result;
  }
  function refuseContender(reason: string) {
    return {
      ...current.view(),
      rejected: true,
      outcome: { tag: "refused" as const, reason },
      publishedEvents: [],
      refusal: { tag: "refused" as const, reason },
    };
  }
  return {
    initialPublication: current.initialPublication,
    view: () => current.view(),
    reply: (answer: Answer) => submit(current, answer),
    checkpoint: () => current.checkpoint(),
    reload: (save: unknown) => current.reload(save),
    restore(checkpoint: unknown) {
      function denied(reason: string) {
        const view = () => refuseContender(reason);
        return { view, reply: view };
      }
      const live = current.checkpoint();
      if ("tag" in live || !isDeepStrictEqual(checkpoint, live))
        return denied("Foreign or stale game checkpoint");
      const candidate = own(session, live, open, live.pending);
      const failure = candidate.view().refusal;
      if (failure) return denied(failure.reason);
      let base = revision;
      return {
        view: () => current.view(),
        reply(answer: Answer) {
          if (base !== revision) return refuseContender("Stale game contender");
          const result = submit(candidate, answer);
          base = revision;
          return result;
        },
      };
    },
  };
}

export { startGame as start };

export function restore<T, Q extends { who: CombatantId }, E = unknown>(
  checkpoint: Checkpoint,
  open: Open<T, Q, E>,
) {
  const { opening, subject } = checkpoint;
  const session = restoreBattleRuntimeSession(structuredClone(opening));
  function denied(reason: string) {
    return authority<T, Q, E>(
      session,
      {
        opening,
        subject,
        token: randomUUID(),
        answers: [],
      },
      ({ state }) => unavailable(state, reason),
    );
  }
  if ("tag" in checkpoint) return denied(checkpoint.reason);
  if (
    !Array.isArray(checkpoint.pending) ||
    !checkpoint.pending.length ||
    !Array.isArray(checkpoint.answers) ||
    typeof checkpoint.token !== "string"
  )
    return denied("Invalid checkpoint");
  let copy: Invocation & { pending: unknown };
  try {
    copy = structuredClone(checkpoint);
  } catch {
    return denied("Invalid checkpoint");
  }
  return authority(session, copy, open, copy.pending);
}

function invocationQuestionId(token: string, index: number) {
  return token + "/" + index;
}

function pendingInvocationView<Q>(
  record: Invocation,
  pending: PendingQuestion<Q>[],
  rejection?: Refusal,
) {
  const questions = pending.map(({ index, question }) => ({
    ...question,
    id: invocationQuestionId(record.token, index),
  }));
  const question = questions[0] ?? null;
  return {
    save: question?.id ?? record.token,
    retry:
      rejection && question ? structuredClone({ ...record, pending }) : null,
    questions,
    question,
  };
}

function invocationOutcome<E>(
  refusal: Refusal | undefined,
  publication: BattleRuntimeSession | undefined,
  events: readonly E[],
) {
  if (refusal)
    return {
      rejected: true,
      refusal,
      outcome: refusal,
      publishedEvents: [],
    };
  return {
    rejected: false,
    outcome: {
      tag: publication ? ("published" as const) : ("accepted" as const),
    },
    publishedEvents: publication ? structuredClone(events) : [],
  };
}

function own<T, Q extends { who: CombatantId }, E = unknown>(
  predecessor: BattleRuntimeSession,
  checkpoint: Invocation,
  open: Open<T, Q, E>,
  pending?: unknown,
) {
  const record = structuredClone(checkpoint);
  function replay(expected: unknown) {
    const cursor = runRule(
      open(
        restoreBattleRuntimeSession(structuredClone(record.opening)),
        structuredClone(record.subject),
      ),
    );
    for (const answer of record.answers) {
      if (
        !answer ||
        !cursor.matches(answer) ||
        !cursor.accept(answer.index, answer.value)
      ) {
        cursor.refuse("Changed question or invalid accepted answer");
        return cursor;
      }
    }
    if (
      expected !== undefined &&
      (cursor.step.tag === "finished" ||
        !isDeepStrictEqual(expected, cursor.questions()))
    )
      cursor.refuse("Expected pending question changed");
    return cursor;
  }
  let active = replay(pending);
  let committed = record.opening;
  function publish() {
    const publication = battleRuntimeSessionWithState(
      predecessor,
      structuredClone(active.execution.read()),
    );
    committed = structuredClone(retainBattleRuntimeSession(publication));
    return publication;
  }
  const id = (index: number) => invocationQuestionId(record.token, index);
  function view(publication?: BattleRuntimeSession, rejection?: Refusal) {
    const { save, retry, questions, question } = pendingInvocationView(
      record,
      active.questions(),
      rejection,
    );
    const session =
      publication ?? restoreBattleRuntimeSession(structuredClone(committed));
    const { step, execution } = active;
    const events = structuredClone(execution.events?.() ?? []);
    const { rejected, refusal, outcome, publishedEvents } = invocationOutcome(
      rejection ?? active.refusal,
      publication,
      events,
    );
    return {
      save,
      rejected,
      retry,
      ...(refusal && { refusal }),
      outcome,
      events,
      publishedEvents,
      state: structuredClone(
        step.tag === "refused" ? session.state : execution.read(),
      ),
      session,
      questions,
      question,
      result: step.tag === "finished" ? structuredClone(step.value) : null,
    };
  }
  function rejectAnswer() {
    return view(
      undefined,
      active.refusal ?? {
        tag: "refused",
        reason: "Invalid or stale answer",
      },
    );
  }
  return {
    initialPublication: active.step.tag === "finished" ? publish() : null,
    view: () => view(),
    checkpoint: (): Checkpoint => {
      if (active.step.tag !== "asking")
        return {
          tag: "refused",
          reason:
            active.refusal?.reason ??
            "Only unfinished invocations can be checkpointed",
          opening: structuredClone(record.opening),
          subject: structuredClone(record.subject),
        };
      return structuredClone({ ...record, pending: active.questions() });
    },
    reload(save: unknown) {
      const questions = active.questions();
      if (!questions.some((q) => id(q.index) === save)) return rejectAnswer();
      const restored = replay(questions);
      if (restored.refusal) return view(undefined, restored.refusal);
      active = restored;
      return view();
    },
    reply(answer: Answer) {
      const request = active
        .questions()
        .find((q) => id(q.index) === answer?.id);
      if (!request || request.question.who !== answer.who)
        return rejectAnswer();
      let value: unknown;
      try {
        value = structuredClone(answer.value);
      } catch {
        return rejectAnswer();
      }
      const before = active.step;
      if (!active.accept(request.index, value)) return rejectAnswer();
      if (active.refusal) {
        const refusal = active.refusal;
        active = replay(undefined);
        return view(undefined, refusal);
      }
      record.answers.push({ ...request, value });
      if (active.step.tag === "finished") return view(publish());
      if (before !== active.step) record.token = randomUUID();
      return view();
    },
  };
}
