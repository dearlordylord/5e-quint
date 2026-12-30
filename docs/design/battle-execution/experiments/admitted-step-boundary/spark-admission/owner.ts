import { isDeepStrictEqual } from "node:util";
import {
  play,
  type FixtureOptions,
  type Procedure,
  type World,
} from "../../ordered-hit/core";

declare const issued: unique symbol;
export type Admission = number & { readonly [issued]: true };

export type QuestionId = Readonly<{ admission: Admission; index: number }>;
export type Question = QuestionId & Readonly<{ prompt: string }>;

type Waiting = Readonly<{ from: World; answers: readonly unknown[] }>;

/** `world` is always what the players see, also while an admission waits. */
export type Battle = Readonly<{
  world: World;
  settled: number;
  waiting?: Waiting;
}>;

type Played<A> = Readonly<{ battle: Battle; admission: Admission }> &
  ({ kind: "waiting"; question: Question } | { kind: "finished"; result: A });
type Unchanged<Kind> = Readonly<{ kind: Kind; battle: Battle }>;
export type Turn<A> = Played<A> | Unchanged<"settled"> | Unchanged<"refused">;

export function openBattle(world: World): Battle {
  return { world, settled: 0 };
}

function nextAdmission({ settled }: Battle) {
  return (settled + 1) as Admission;
}

function advance<A>(
  battle: Battle,
  { from, answers }: Waiting,
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Played<A> {
  const admission = nextAdmission(battle);
  const played = play(procedure, from, answers, options);
  const { world } = played;
  if (played.kind === "waiting") {
    const { prompt } = played;
    return {
      kind: "waiting",
      battle: { ...battle, world, waiting: { from, answers } },
      admission,
      question: { admission, index: answers.length, prompt },
    };
  }
  return {
    kind: "finished",
    battle: { world, settled: admission },
    admission,
    result: played.result,
  };
}

// Labels may change between saves, so the losses recorded under them may too.
function position(world: World): unknown {
  return JSON.parse(JSON.stringify({ ...world, losses: undefined }));
}

/** Rebuilds a waiting admission up to its question, then adds any answer. */
function resume<A>(
  battle: Battle,
  { from, answers }: Waiting,
  added: readonly unknown[],
  procedure: Procedure<A>,
  options?: FixtureOptions,
) {
  let returned = false;
  const played = advance(
    battle,
    { from, answers: [...answers, ...added] },
    procedure,
    {
      ...options,
      observeQuestion(prompt, world, index) {
        if (index === answers.length)
          returned = isDeepStrictEqual(position(world), position(battle.world));
        options?.observeQuestion?.(prompt, world, index);
      },
    },
  );
  if (!returned)
    throw new Error(
      `Admission ${nextAdmission(battle)} did not return to its question`,
    );
  return played;
}

export function admit<A>(
  battle: Battle,
  procedure: Procedure<A>,
  options?: FixtureOptions,
) {
  if (battle.waiting) throw new Error("An earlier admission is still waiting");
  return advance(
    battle,
    { from: battle.world, answers: [] },
    procedure,
    options,
  );
}

export function revisit<A>(
  battle: Battle,
  admission: Admission,
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Played<A> | Unchanged<"settled"> {
  const { waiting, settled } = battle;
  const last = waiting ? nextAdmission(battle) : settled;
  if (!Number.isInteger(admission) || admission < 1 || admission > last)
    throw new Error(`Admission ${admission} was never issued`);
  if (!waiting || admission <= settled) return { kind: "settled", battle };
  return resume(battle, waiting, [], procedure, options);
}

export function answer<A>(
  battle: Battle,
  { admission, index }: QuestionId,
  value: unknown,
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Played<A> | Unchanged<"refused"> {
  const { waiting } = battle;
  if (
    !waiting ||
    admission !== nextAdmission(battle) ||
    index !== waiting.answers.length
  )
    return { kind: "refused", battle };
  return resume(battle, waiting, [value], procedure, options);
}
