import { readFileSync } from "node:fs";
import { experiment } from "./trial.mjs";

const { save, to, answer, extend } = JSON.parse(readFileSync(0, "utf8"));
const core = experiment(undefined, extend);
const next = to ? core.submit(save, to, answer) : save;
console.log(JSON.stringify({ save: next, opened: core.open(next) }));
