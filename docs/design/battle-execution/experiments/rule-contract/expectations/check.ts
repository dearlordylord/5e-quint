// Checks the frozen data against the SRD text and against itself.
// Run from the repository root: pnpm exec tsx <this file>
import { deepStrictEqual } from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import * as fight from "./fight";
import * as further from "./further-rules";
import { quotes, rulings } from "./quotes";
import type { Scene, State, Step } from "./types";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../../../..");
const problems: string[] = [];
const expect = (ok: boolean, message: string): void => {
  if (!ok) problems.push(message);
};
const half = (amount: number): number => Math.floor(amount / 2);
const oneLine = (text: string): string => text.replace(/\s+/g, " ");
const srd = (file: string, from: number, to: number): string =>
  oneLine(
    readFileSync(join(root, ".references/srd-5.2.1", file), "utf8")
      .split("\n")
      .slice(from - 1, to)
      .join(" "),
  );

for (const [id, { file, line, text }] of Object.entries(quotes))
  expect(srd(file, line[0], line[1]).includes(text), `quote ${id}`);
for (const [id, { file, text }] of Object.entries(rulings)) {
  const whole = readFileSync(join(root, "docs/assumptions", file), "utf8");
  const section = whole
    .split(/^(?=## )/m)
    .find((s) => s.startsWith(`## ${id}:`));
  expect(
    section !== undefined && oneLine(section).includes(text),
    `ruling ${id}`,
  );
}
const readme = readFileSync(join(here, "README.md"), "utf8");
const readmeQuotes = [
  ...oneLine(readme).matchAll(/"([^"]+)" \(`([\w-]+\.md):(\d+)(?:-(\d+))?`\)/g),
];
for (const [, text = "", file = "", from, to] of readmeQuotes)
  expect(
    srd(file, Number(from), Number(to ?? from)).includes(text),
    `README quote "${text}"`,
  );
expect(readmeQuotes.length > 0, "README has no quotes to check");

const naturalOutcome = (
  step: Extract<Step, { step: "roll"; kind: "attack" }>,
  ac: number,
): string => {
  const die = Math.max(...step.values);
  if (die === 1) return "miss";
  if (die === 20) return "critical hit";
  if (step.total < ac) return "miss";
  return step.criticalBecause === undefined ? "hit" : "critical hit";
};

function checkScene(scene: Scene): void {
  const at = (what: string): string => `${scene.id}: ${what}`;
  const asked = new Map<string, Extract<Step, { step: "choice" | "roll" }>>();
  const damages = new Map<string, Extract<Step, { step: "damage" }>>();
  let state: State = scene.start;
  let owedDice: number | undefined;

  for (const step of scene.steps) {
    if (step.step === "choice") {
      expect(step.legal.includes(step.answer), at(`${step.id} is not legal`));
      expect(new Set(step.legal).size === step.legal.length, at(step.id));
    }
    if (step.step === "choice" || step.step === "roll") {
      expect(!asked.has(step.id), at(`${step.id} is asked twice`));
      asked.set(step.id, step);
    }
    if (step.step === "roll") {
      const [count = 0, sides = 0] = step.dice.split("d").map(Number);
      const isAdvantage = step.kind === "attack" && step.mode === "advantage";
      expect(
        step.values.length === (isAdvantage ? 2 : count) &&
          step.values.every((v) => v >= 1 && v <= sides),
        at(`${step.id} dice`),
      );
      const rolled = isAdvantage
        ? Math.max(...step.values)
        : step.values.reduce((a, b) => a + b, 0);
      const added = (step.add ?? []).reduce((a, b) => a + b.amount, 0);
      expect(rolled + added === step.total, at(`${step.id} total`));
      for (const { die, amount } of step.add ?? [])
        expect(
          die === undefined || (Math.abs(amount) >= 1 && Math.abs(amount) <= 4),
          at(`${step.id} added die`),
        );
      if (step.kind === "attack") {
        expect(naturalOutcome(step, step.ac) === step.outcome, at(step.id));
        const ac = state[`${step.target}.ac`];
        expect(ac === undefined || ac === step.ac, at(`${step.id} AC`));
      }
      if (step.kind === "save") {
        expect(
          (step.total >= step.dc ? "success" : "failure") === step.outcome,
          at(`${step.id} outcome`),
        );
        if (step.dcFrom !== undefined) {
          const cause = damages.get(step.dcFrom);
          expect(
            cause !== undefined &&
              cause.to === step.by &&
              step.dc === Math.min(30, Math.max(10, half(cause.taken))),
            at(`${step.id} DC`),
          );
        }
      }
      if (step.kind === "dice") owedDice = step.total;
    }
    if (step.step === "recheck") {
      const roll = asked.get(step.roll);
      expect(
        roll?.step === "roll" &&
          roll.kind === "attack" &&
          naturalOutcome(roll, step.ac) === step.outcome,
        at(`recheck of ${step.roll}`),
      );
    }
    if (step.step === "damage") {
      let amount = 0;
      for (const part of step.work) {
        if ("start" in part) amount = part.start;
        else {
          expect(part.to === half(amount), at(`${step.id} ${part.halvedBy}`));
          amount = part.to;
        }
      }
      expect(amount === step.taken, at(`${step.id} taken`));
      const first = step.work[0];
      if (step.sameAs !== undefined)
        expect(
          damages.get(step.sameAs)?.taken === step.taken,
          at(`${step.id} is not the same amount`),
        );
      else if (step.from !== "Graze" && !step.from.startsWith("The attack, "))
        expect(
          first !== undefined && "start" in first && first.start === owedDice,
          at(`${step.id} does not start from its dice`),
        );
      const number = (key: "hp" | "tempHp", from: State): number =>
        Number(from[`${step.to}.${key}`] ?? 0);
      const after = { ...state, ...step.then };
      const buffer = Math.min(number("tempHp", state), step.taken);
      expect(
        number("tempHp", after) === number("tempHp", state) - buffer,
        at(`${step.id} Temporary Hit Points`),
      );
      const floor = scene.steps.some(
        (s) =>
          s.step === "choice" &&
          s.answer === "drop to 1" &&
          s.decider === step.to,
      )
        ? 1
        : 0;
      expect(
        number("hp", after) ===
          Math.max(floor, number("hp", state) - (step.taken - buffer)),
        at(`${step.id} Hit Points`),
      );
      damages.set(step.id, step);
    }
    if (step.then !== undefined) {
      for (const [key, value] of Object.entries(step.then)) {
        expect(key in state, at(`${key} is not in the start state`));
        if (key.endsWith(".reaction") && value === "spent")
          expect(
            state[key as keyof State] === "ready",
            at(`${key} is spent twice`),
          );
      }
      state = { ...state, ...step.then };
    }
  }

  const changed = Object.fromEntries(
    Object.entries(state).filter(
      ([key, value]) =>
        JSON.stringify(value) !==
        JSON.stringify(scene.start[key as keyof State]),
    ),
  );
  for (const key of Object.keys({ ...changed, ...scene.end }))
    expect(
      JSON.stringify(changed[key]) ===
        JSON.stringify(scene.end[key as keyof State]),
      at(`end ${key}`),
    );
  for (const { at: id } of scene.restart)
    expect(asked.has(id), at(`restart at unknown ${id}`));
}

const scenes = [...fight.scenes, ...further.furtherScenes];
scenes.forEach(checkScene);
const ids = scenes.map(({ id }) => id);
expect(new Set(ids).size === ids.length, "two scenes share an id");
for (const wrong of fight.wrongAnswers) {
  const scene = scenes.find(({ id }) => id === wrong.scene);
  expect(
    scene?.steps.some((s) => "id" in s && s.id === wrong.at) === true,
    `wrong answer at unknown ${wrong.scene} ${wrong.at}`,
  );
}
for (const data of [fight, further, { quotes, rulings }])
  deepStrictEqual(JSON.parse(JSON.stringify(data)), { ...data });

if (problems.length > 0) {
  console.error(problems.map((p) => `FAIL ${p}`).join("\n"));
  process.exitCode = 1;
} else {
  const questions = scenes
    .flatMap(({ steps }) => steps)
    .filter(({ step }) => step === "choice" || step === "roll").length;
  console.log(
    `${Object.keys(quotes).length} SRD quotes, ${readmeQuotes.length} in the README and ${Object.keys(rulings).length} rulings are verbatim. ` +
      `${scenes.length} scenes with ${questions} questions are consistent.`,
  );
}
