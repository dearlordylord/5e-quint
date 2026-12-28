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
  return {
    initialPublication: current.initialPublication,
    view: () => current.view(),
    reply: (answer: Answer) => submit(current, answer),
    checkpoint: () => current.checkpoint(),
    reload: (save: unknown) => current.reload(save),
    restore(checkpoint: unknown) {
      function denied(reason: string) {
        const view = () => ({
          ...current.view(),
          rejected: true,
          outcome: { tag: "refused" as const, reason },
          publishedEvents: [],
          refusal: { tag: "refused" as const, reason },
        });
        return { view, reply: (_answer: Answer) => view() };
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
          if (base !== revision)
            return {
              ...current.view(),
              rejected: true,
              outcome: {
                tag: "refused" as const,
                reason: "Stale game contender",
              },
              refusal: {
                tag: "refused" as const,
                reason: "Stale game contender",
              },
              publishedEvents: [],
            };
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

function own<T, Q extends { who: CombatantId }, E = unknown>(
  predecessor: BattleRuntimeSession,
  checkpoint: Invocation,
  open: Open<T, Q, E>,
  pending?: unknown,
) {
  const record = structuredClone(checkpoint);
  function replay(expected: unknown) {
    const execution = open(
      restoreBattleRuntimeSession(structuredClone(record.opening)),
      structuredClone(record.subject),
    );
    let step = execution.rule.next();
    function requests() {
      return new Map<number, Prompt<Q>>(
        step.done || "tag" in step.value ? [] : step.value.entries(),
      );
    }
    let remaining = requests();
    function accept(index: number, value: unknown) {
      if (!remaining.get(index)?.attempt(structuredClone(value))) return false;
      remaining.delete(index);
      if (!remaining.size) {
        step = execution.rule.next();
        remaining = requests();
      }
      return true;
    }
    const questions = () =>
      Array.from(remaining, ([index, prompt]) => ({
        index,
        question: structuredClone(prompt.question),
      }));
    const replayed = {
      execution,
      questions,
      accept,
      get refusal() {
        return !step.done && "tag" in step.value ? step.value : undefined;
      },
      get step() {
        return step;
      },
    };
    function mismatch(reason: string) {
      remaining.clear();
      step = { done: false, value: { tag: "refused", reason } };
      return replayed;
    }
    for (const answer of record.answers) {
      if (
        !answer ||
        !isDeepStrictEqual(
          answer.question,
          structuredClone(remaining.get(answer.index)?.question),
        ) ||
        !accept(answer.index, answer.value)
      )
        return mismatch("Changed question or invalid accepted answer");
    }
    if (
      expected !== undefined &&
      (step.done || !isDeepStrictEqual(expected, questions()))
    )
      return mismatch("Expected pending question changed");
    return replayed;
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
  const id = (index: number) => record.token + "/" + index;
  function view(
    rejected = false,
    publication?: BattleRuntimeSession,
    refusal = active.refusal,
  ) {
    const questions = active
      .questions()
      .map(({ index, question }) => ({ ...question, id: id(index) }));
    const session =
      publication ?? restoreBattleRuntimeSession(structuredClone(committed));
    const { step, execution } = active;
    const technical =
      refusal ??
      (rejected
        ? { tag: "refused" as const, reason: "Invalid or stale answer" }
        : undefined);
    const events = structuredClone(execution.events?.() ?? []);
    return {
      save: questions[0]?.id ?? record.token,
      rejected: rejected || !!refusal,
      retry:
        rejected && !active.refusal && questions.length
          ? structuredClone({ ...record, pending: active.questions() })
          : null,
      ...(technical && { refusal: technical }),
      outcome: technical
        ? technical
        : { tag: publication ? ("published" as const) : ("accepted" as const) },
      events,
      publishedEvents: publication && !technical ? structuredClone(events) : [],
      state: structuredClone(active.refusal ? session.state : execution.read()),
      session,
      questions,
      question: questions[0] ?? null,
      result: step.done ? structuredClone(step.value) : null,
    };
  }
  return {
    initialPublication: active.step.done ? publish() : null,
    view: () => view(),
    checkpoint: (): Checkpoint => {
      if (active.step.done || active.refusal)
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
      if (!questions.some((q) => id(q.index) === save)) return view(true);
      const restored = replay(questions);
      if (restored.refusal) return view(true, undefined, restored.refusal);
      active = restored;
      return view();
    },
    reply(answer: Answer) {
      const request = active
        .questions()
        .find((q) => id(q.index) === answer?.id);
      if (!request || request.question.who !== answer.who) return view(true);
      let value: unknown;
      try {
        value = structuredClone(answer.value);
      } catch {
        return view(true);
      }
      const before = active.step;
      if (!active.accept(request.index, value)) return view(true);
      if (active.refusal) {
        const refusal = active.refusal;
        active = replay(undefined);
        return view(true, undefined, refusal);
      }
      record.answers.push({ ...request, value });
      if (active.step.done) {
        return view(false, publish());
      }
      if (before !== active.step) record.token = randomUUID();
      return view();
    },
  };
}
