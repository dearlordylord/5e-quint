import {
  play,
  type FixtureOptions,
  type Procedure,
  type World,
} from "../../ordered-hit/core";

declare const issued: unique symbol;
export type Admission = number & { readonly [issued]: true };

export type Question = Readonly<{
  admission: Admission;
  index: number;
  prompt: string;
}>;

// While an admission waits, `world` is the one it was admitted to.
export type Battle = Readonly<{
  world: World;
  settled: number;
  waiting?: Readonly<{ answers: readonly unknown[] }>;
}>;

type Turn<A> = Readonly<{ battle: Battle; world: World }> &
  (
    | { kind: "waiting"; admission: Admission; question: Question }
    | { kind: "finished"; admission: Admission; result: A }
    | { kind: "settled" }
    | { kind: "refused" }
  );

export function openBattle(world: World): Battle {
  return { world, settled: 0 };
}

function nextAdmission({ settled }: Battle) {
  return (settled + 1) as Admission;
}

function advance<A>(
  battle: Battle,
  answers: readonly unknown[],
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Turn<A> {
  const admission = nextAdmission(battle);
  const played = play(procedure, battle.world, answers, options);
  const { world } = played;
  if (played.kind === "waiting") {
    const { prompt } = played;
    return {
      kind: "waiting",
      battle: { ...battle, waiting: { answers } },
      world,
      admission,
      question: { admission, index: answers.length, prompt },
    };
  }
  return {
    kind: "finished",
    battle: { world, settled: admission },
    world,
    admission,
    result: played.result,
  };
}

export function admit<A>(
  battle: Battle,
  procedure: Procedure<A>,
  options?: FixtureOptions,
) {
  if (battle.waiting) throw new Error("An earlier admission is still waiting");
  return advance(battle, [], procedure, options);
}

export function revisit<A>(
  battle: Battle,
  admission: Admission,
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Turn<A> {
  if (admission <= battle.settled)
    return { kind: "settled", battle, world: battle.world };
  if (!battle.waiting || admission !== nextAdmission(battle))
    throw new Error(`Admission ${admission} was never issued`);
  return advance(battle, battle.waiting.answers, procedure, options);
}

export function answer<A>(
  battle: Battle,
  { admission, index }: Question,
  value: unknown,
  procedure: Procedure<A>,
  options?: FixtureOptions,
): Turn<A> {
  const { waiting } = battle;
  if (
    admission !== nextAdmission(battle) ||
    !waiting ||
    index !== waiting.answers.length
  )
    return { kind: "refused", battle, world: battle.world };
  return advance(battle, [...waiting.answers, value], procedure, options);
}
