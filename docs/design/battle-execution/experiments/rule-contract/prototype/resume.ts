// A new process that knows nothing but the save. It reads one from stdin,
// refuses the wrong answers, takes the inputs that follow and prints everything
// the table would see.
import { readFileSync } from "node:fs";
import * as core from "./core";
import { inputs } from "./table";

const { save, wrong, rest } = JSON.parse(readFileSync(0, "utf8"));
const before = JSON.stringify(save);
const accepted = wrong.filter(({ to, answer }: any) => {
  try {
    core.submit(save, to, answer);
    return true;
  } catch (error) {
    if (error instanceof core.Refused) return false;
    throw error;
  }
});
const unchanged = JSON.stringify(save) === before;
console.log(
  JSON.stringify({ accepted, unchanged, seen: inputs(core, save, rest) }),
);
