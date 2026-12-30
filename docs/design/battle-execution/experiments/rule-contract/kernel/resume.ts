// A new process that has the battle's save and nothing else. It opens the save,
// refuses the answers to other questions, takes the right one and prints what
// the table sees before and after.
import { readFileSync } from "node:fs";
import { battleWith } from "./fake-host";
import { kernelOf } from "./kernel";

const { save, to, answer, wrong } = JSON.parse(readFileSync(0, "utf8"));
const battle = battleWith(kernelOf);
const accepted = wrong.filter((one: { to: string; answer: unknown }) => {
  try {
    battle.submit(save, one.to, one.answer);
    return true;
  } catch (error) {
    if (error instanceof battle.Refused) return false;
    throw error;
  }
});
const before = battle.open(save);
const after = battle.open(battle.submit(save, to, answer));
console.log(JSON.stringify({ accepted, before, after }));
