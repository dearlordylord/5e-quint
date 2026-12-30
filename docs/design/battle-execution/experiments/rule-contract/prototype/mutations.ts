// The judge of the judge. It changes one declared value of a frozen scene at a
// time. A judge that still passes the scene does not read that value.
import type { Scene } from "./settings";

type Json = any;
const TEXT = ["id", "text", "question", "purpose", "criticalBecause"];
/** Names of fixed modifiers are the frozen author's words, without a rule. */
const isLabel = (path: readonly (string | number)[], step: Json) =>
  path.length === 3 &&
  path[0] === "add" &&
  path[2] === "from" &&
  !step.add[path[1]].die;

function* leaves(
  at: Json,
  path: readonly (string | number)[] = [],
): Generator<readonly (string | number)[]> {
  if (Array.isArray(at)) {
    if (at.length === 0) yield path;
    for (const index of at.keys()) yield* leaves(at[index], [...path, index]);
  } else if (typeof at === "object" && at !== null)
    for (const key of Object.keys(at)) yield* leaves(at[key], [...path, key]);
  else yield path;
}

const other = (value: Json): Json =>
  typeof value === "number"
    ? value + 1
    : typeof value === "boolean"
      ? !value
      : Array.isArray(value)
        ? ["Changed"]
        : value === "ended"
          ? "none"
          : value === "none"
            ? "ended"
            : value === "active"
              ? "ended"
              : `${value} changed`;

/** Every scene that differs from this one in one declared value. */
export function* mutations(
  scene: Scene,
): Generator<Readonly<{ what: string; scene: Scene }>> {
  const text = JSON.stringify(scene);
  const changed = (
    where: readonly (string | number)[],
    change: (parent: Json, key: string | number) => void,
  ): Scene => {
    const copy = JSON.parse(text);
    const parent = where.slice(0, -1).reduce((at: Json, key) => at[key], copy);
    change(parent, where[where.length - 1]);
    return copy;
  };
  for (const [index, step] of (scene.steps as readonly Json[]).entries()) {
    const name = `${step.step} ${step.id ?? step.roll ?? step.text}`;
    if (step.step === "recheck" || step.step === "damage")
      yield {
        what: `${name} left out`,
        scene: changed(["steps", index], (steps, at) => {
          const { then } = steps[at];
          steps.splice(at, 1);
          if (then && steps[at])
            steps[at].then = { ...then, ...steps[at].then };
        }),
      };
    if (step.step === "choice")
      for (const option of step.legal.keys())
        if (step.legal[option] !== step.answer)
          yield {
            what: `${name} without ${step.legal[option]}`,
            scene: changed(["steps", index, "legal", option], (legal, at) =>
              legal.splice(at, 1),
            ),
          };
    for (const path of leaves(step)) {
      const [first] = path;
      if (first === "step" || TEXT.includes(String(first))) continue;
      // Another answer is another scene, not a wrong expectation.
      if (first === "answer" || isLabel(path, step)) continue;
      // The lower die of an Advantage is an answer that decides nothing.
      const isLower =
        step.mode && step.values?.[path[1]] < Math.max(...step.values);
      if (first === "values" && isLower) continue;
      yield {
        what: `${name} ${path.join(".")}`,
        scene: changed(["steps", index, ...path], (parent, key) => {
          parent[key] = other(parent[key]);
        }),
      };
    }
    for (const at of (step.add ?? []).keys())
      if (step.add[at].amount !== 0)
        yield {
          what: `${name} without modifier ${at}`,
          scene: changed(["steps", index, "add", at], (add, key) =>
            add.splice(key, 1),
          ),
        };
    if (step.mode)
      yield {
        what: `${name} without ${step.mode}`,
        scene: changed(["steps", index, "mode"], (roll) => delete roll.mode),
      };
  }
  for (const key of Object.keys(scene.end)) {
    yield {
      what: `end ${key}`,
      scene: changed(["end", key], (end) => {
        end[key] = other(end[key]);
      }),
    };
    yield {
      what: `end without ${key}`,
      scene: changed(["end", key], (end) => delete end[key]),
    };
  }
}
