// Runs every frozen set through core.ts, then every control. Exits nonzero if
// a set, a control or a repeat with the world's contents rearranged differs
// from what was frozen.
import assert from "node:assert/strict";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { run } from "./core";
import type { World } from "./core";
import { controls } from "./expectations";
import { movementSets } from "./movement-sets";
import { healingSets, ownSets } from "./plays";
import type { Spec } from "./plays";

const show = (value: unknown) => JSON.stringify(value) ?? "none";

function play(spec: Spec, world = spec.world) {
  const { questions, end, facts, losses, orders = [], wording } = spec;
  let step = "before any question";
  try {
    const { world: after } = run(
      spec.play(),
      world,
      questions.map(([, answer]) => answer),
      {
        orders,
        observe(prompt, index) {
          const expected = questions[index]?.[0] ?? "nothing more";
          const asked = wording ? wording(prompt) : prompt;
          assert(
            asked === expected,
            `expected "${expected}", asked "${asked}"`,
          );
          step = `after "${asked}"`;
          answered = index + 1;
        },
      },
    );
    step = "at the end";
    for (const [id, expected] of Object.entries(end)) {
      const seen = facts(after, id);
      const wrong = Object.entries(expected).flatMap(([name, value]) =>
        show(seen[name]) === show(value)
          ? []
          : [`${name} ${show(seen[name])} instead of ${show(value)}`],
      );
      assert(wrong.length === 0, `${id} ${wrong.join(", ")}`);
    }
    if (losses) {
      const lost = Object.fromEntries(
        after.receipts.map(({ label, hpLost }) => [label, hpLost]),
      );
      assert(
        show(lost) === show(losses),
        `HP lost ${show(lost)} instead of ${show(losses)}`,
      );
    }
    return { outcome: "pass", after };
  } catch (error) {
    const { message } = error as Error;
    return {
      outcome:
        message === "Unused fixture answers"
          ? `${step}: expected "${questions[answered][0]}", asked "nothing more"`
          : `${step}: ${message}`,
    };
  }
}
let answered = 0;
const outcome = (spec: Spec, world?: World) => {
  answered = 0;
  return play(spec, world);
};

function permutations<T>(values: readonly T[]): T[][] {
  if (values.length < 2) return [[...values]];
  return values.flatMap((value, index) =>
    permutations(values.toSpliced(index, 1)).map((rest) => [value, ...rest]),
  );
}
// Nothing in the world is a registration order, so no arrangement may matter.
function rearranged({ world }: Spec): World[] {
  const creatures = Object.entries(world.creatures);
  return [creatures, creatures.toReversed()].flatMap((entries) =>
    permutations(world.effects).map((effects) => ({
      ...world,
      creatures: Object.fromEntries(entries),
      effects,
    })),
  );
}
const amended = (spec: Spec): Spec => ({
  ...spec,
  questions: spec.questions.map(([prompt, answer]) =>
    prompt === spec.amends?.prompt
      ? [prompt, spec.amends.answer]
      : [prompt, answer],
  ),
});
const canonical = ({ effects, ...rest }: World) => ({
  ...rest,
  effects: effects.toSorted((a, b) => a.since - b.since),
});

const { values } = parseArgs({
  options: { matrix: { type: "boolean" }, only: { type: "string" } },
});
const chosen = (sets: readonly Spec[]) =>
  sets.filter(({ id }) => id.startsWith(values.only ?? ""));
let failures = 0;
let arrangements = 0;
for (const [suite, sets] of [
  ["17 healing and duration sets", healingSets],
  ["movement and control rows", movementSets],
  ["author's own sets", ownSets],
] as const) {
  const counts = new Map<string, number>();
  for (const frozen of chosen(sets)) {
    const { amends } = frozen;
    let spec = frozen;
    if (amends) {
      const seen = outcome(frozen).outcome;
      if (seen !== amends.diverges) failures += 1;
      console.log(`frozen   ${frozen.id}\n         ${seen}\n         amended`);
      spec = amended(frozen);
    }
    const first = outcome(spec);
    const right =
      spec.kind === "removal"
        ? first.outcome !== "pass"
        : first.outcome === "pass";
    if (!right) failures += 1;
    if (!right || spec.kind === "removal")
      console.log(
        `${right ? "removal " : "WRONG   "} ${spec.id}\n         ${first.outcome}`,
      );
    counts.set(spec.kind, (counts.get(spec.kind) ?? 0) + Number(right));
    for (const world of rearranged(spec)) {
      arrangements += 1;
      const again = outcome(spec, world);
      const same =
        again.outcome === first.outcome &&
        (!first.after ||
          !again.after ||
          isDeepStrictEqual(canonical(first.after), canonical(again.after)));
      if (same) continue;
      failures += 1;
      console.log(`ORDER    ${spec.id}\n         ${again.outcome}`);
      break;
    }
  }
  console.log(
    `${suite}: ${[...counts].map(([kind, n]) => `${n} of ${sets.filter((each) => each.kind === kind).length} ${kind}`).join(", ")}`,
  );
}
console.log(`${arrangements} rearranged repeats`);

const all = [...healingSets, ...movementSets, ...ownSets].map(amended);
const without = (spec: Spec, step: (typeof controls)[number]["without"]) =>
  outcome(spec, { ...spec.world, without: step }).outcome;
if (values.only === undefined)
  for (const control of controls) {
    const { without: step, id, diverges } = control;
    const expected = "observed" in control ? control.observed : diverges;
    const spec = all.find((each) => each.id === id);
    if (!spec) throw new Error(`No set ${id}`);
    const seen = without(spec, step);
    const right = seen === expected;
    if (!right) failures += 1;
    console.log(
      `${right ? "control " : "WRONG   "} without "${step}"\n         ${id}: ${seen}`,
    );
    if (seen !== diverges) console.log(`         predicted: ${diverges}`);
    if (!values.matrix) continue;
    const others = all.filter(
      (each) => each.kind !== "removal" && without(each, step) !== "pass",
    );
    console.log(`         also ${others.map((each) => each.id).join("; ")}`);
  }
console.log(failures === 0 ? "as frozen" : `${failures} differ from frozen`);
if (failures > 0) process.exitCode = 1;
