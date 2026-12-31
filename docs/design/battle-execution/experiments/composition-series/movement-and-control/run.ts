import { isDeepStrictEqual } from "node:util";
import { run } from "../../ordered-hit/core";
import type { World } from "../../ordered-hit/core";
import { movement } from "./movement";
import type { Mover, RuleName } from "./movement";
import { registrationPair, scenes } from "./scenes";
import type { Divergence, Scene } from "./scenes";

class QuestionMismatch extends Error {
  constructor(readonly divergence: Divergence) {
    super("question mismatch");
  }
}

function execute(scene: Scene, without?: RuleName) {
  const m = movement(without);
  const { questions } = scene;
  const start: World = { creatures: scene.world, turn: 1, losses: {} };
  let answered = 0;
  let after: World;
  try {
    after = run(
      scene.play(m),
      start,
      questions.map(([, answer]) => answer),
      {
        rules: scene.rules(m),
        observeQuestion(prompt, _world, index) {
          const expected = questions[index]?.[0] ?? "no question";
          if (prompt !== expected)
            throw new QuestionMismatch({
              after: index,
              expected,
              actual: prompt,
            });
          answered = index + 1;
        },
      },
    ).world;
  } catch (error) {
    if (error instanceof QuestionMismatch) return error.divergence;
    if (error instanceof Error && error.message === "Unused fixture answers")
      return {
        after: answered,
        expected: questions[answered][0],
        actual: "no question",
      };
    throw error;
  }
  const expected: Record<string, unknown> = {};
  const actual: Record<string, unknown> = {};
  for (const [id, facts] of Object.entries(scene.final)) {
    const creature = after.creatures[id] as Mover;
    for (const [name, value] of Object.entries(facts)) {
      const found = creature[name as keyof Mover];
      if (isDeepStrictEqual(found, value)) continue;
      expected[`${id}.${name}`] = value;
      actual[`${id}.${name}`] = found;
    }
  }
  return Object.keys(expected).length > 0
    ? { after: answered, expected, actual }
    : undefined;
}

const show = (divergence: Divergence | undefined) =>
  divergence
    ? `after ${divergence.after} answers expected ${JSON.stringify(divergence.expected, orUndefined)}, got ${JSON.stringify(divergence.actual, orUndefined)}`
    : "no divergence";
const orUndefined = (_key: string, value: unknown) =>
  value === undefined ? "undefined" : value;

let surprises = 0;
function report(label: string, asPredicted: boolean, detail: string) {
  if (!asPredicted) surprises += 1;
  console.log(`${asPredicted ? "" : "UNPREDICTED "}${label}: ${detail}`);
}

for (const scene of scenes) {
  const observed = execute(scene);
  const verdict = observed ? "FAIL" : "PASS";
  report(
    `${verdict} [L${scene.level}] ${scene.id}`,
    isDeepStrictEqual(observed, scene.fails),
    show(observed),
  );
  if (!scene.control) continue;
  const removed = execute(scene, scene.control.without);
  report(
    `  CONTROL without "${scene.control.without}"`,
    isDeepStrictEqual(removed, scene.control.first),
    show(removed),
  );
}

// Both registrations finish. One set of rules then has two results.
const [first, second] = registrationPair;
const finished = registrationPair.map((scene) => execute(scene));
report(
  "FAIL [L3] registration order alone decides the readied Ray",
  finished.every((divergence) => divergence === undefined) &&
    !isDeepStrictEqual(first.questions, second.questions),
  registrationPair
    .map(
      (scene, index) =>
        `${scene.id}: ${show(finished[index])}, runner ${JSON.stringify(scene.final.runner)}`,
    )
    .join("; "),
);

const results = scenes.map((scene) => ({ scene, failed: !!scene.fails }));
console.log(
  `${results.filter(({ failed }) => !failed).length} passing scenes, ${results.filter(({ failed }) => failed).length} failing scenes, plus the registration pair; ${surprises} unpredicted results`,
);
if (surprises > 0) process.exitCode = 1;
