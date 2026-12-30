// Recomputes every frozen roll, amount, outcome and end, and compares every
// quote with its line of the SRD. Exits 1 on a difference.
import { readFileSync } from "node:fs";
import { scenes, type State } from "./scenes";

const srd = new URL(
  "../../../../../../.references/srd-5.2.1/",
  import.meta.url,
);
let failed = 0;
const same = (label: string, found: unknown, frozen: unknown) => {
  if (JSON.stringify(found) === JSON.stringify(frozen)) return;
  failed += 1;
  console.log(
    `FAIL ${label}: ${JSON.stringify(found)}, frozen ${JSON.stringify(frozen)}`,
  );
};
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

for (const scene of scenes) {
  for (const { quote, at } of scene.srd) {
    const [file, line] = at.split(":") as [string, string];
    const text = readFileSync(new URL(file, srd), "utf8").split("\n")[
      Number(line) - 1
    ]!;
    same(`${scene.id} quotes ${at}`, text.includes(quote), true);
  }
  let state: State = scene.start;
  let dice = 0;
  for (const step of scene.steps) {
    const at = `${scene.id} ${"id" in step ? step.id : step.step}`;
    if (step.step === "roll") {
      const { values, mode } = step;
      const kept =
        mode === "advantage"
          ? Math.max(...values)
          : mode === "disadvantage"
            ? Math.min(...values)
            : sum(values);
      const total = kept + sum(Object.values(step.add));
      same(`${at} total`, step.total, total);
      if (step.against !== undefined) {
        const good = total >= step.against;
        const natural = values[0] === 20 && step.kind === "attack";
        same(
          `${at} outcome`,
          step.outcome,
          step.kind === "attack"
            ? natural
              ? "critical hit"
              : good
                ? "hit"
                : "miss"
            : good
              ? "success"
              : "failure",
        );
      }
      if (step.kind === "dice") dice = total;
    }
    if (step.step === "recheck")
      same(
        `${at} outcome`,
        step.outcome,
        step.total >= step.against ? "hit" : "miss",
      );
    if (step.step === "choice")
      same(`${at} answer`, step.legal.includes(step.answer), true);
    if (step.step === "damage") {
      if (!["Graze", "Warding Bond"].includes(step.from))
        same(`${at} start`, step.work[0], dice);
      const before = state[`${step.to}.hp`] as number;
      same(
        `${at} hit points`,
        step.then[`${step.to}.hp`],
        Math.max(0, before - step.work.at(-1)!),
      );
    }
    if ("then" in step && step.then) {
      for (const key of Object.keys(step.then))
        same(`${at} knows ${key}`, key in state, true);
      state = { ...state, ...step.then };
    }
  }
  const changed = Object.fromEntries(
    Object.entries(state).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(scene.start[key]),
    ),
  );
  const sorted = (it: State) =>
    Object.entries(it).sort(([a], [b]) => (a < b ? -1 : 1));
  same(`${scene.id} end`, sorted(changed), sorted(scene.end));
}
console.log(`${scenes.length} scenes, ${failed} differences`);
process.exitCode = failed ? 1 : 0;
