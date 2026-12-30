// A new process that has a save and nothing else. It refuses the answers to
// other questions, takes the right one and prints what the table sees.
import { readFileSync } from "node:fs";
import { Refused } from "../prototype/world";
import { battleWith } from "./battle";
import { kernelOf } from "./kernel";

const { save, to, answer, wrong } = JSON.parse(readFileSync(0, "utf8"));
const battle = battleWith(kernelOf);
const accepted = wrong.filter((one: { to: string; answer: unknown }) => {
  try {
    battle.submit(save, one.to, one.answer);
    return true;
  } catch (error) {
    if (error instanceof Refused) return false;
    throw error;
  }
});
const before = battle.open(save);
const after = battle.open(battle.submit(save, to, answer));
console.log(JSON.stringify({ accepted, before, after }));
