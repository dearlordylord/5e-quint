// Shape B. A rule is one script that runs beside the attack. It waits for the
// next step it cares about and keeps what it learned in local variables.
// Run this file to see the two faults that decided against it.
import { read, run, yesNo } from "../../ordered-hit/core";
import type { Attack, Dice, Procedure, World } from "../../ordered-hit/core";
import type { Combatant } from "../../composition-series/mastery-and-miss/mechanics";

type Step = "rolled" | "hit" | "miss" | "damage";
class Wait {
  constructor(readonly step: Step) {}
}
type CoreStep =
  Procedure<unknown> extends Generator<infer S, unknown, unknown> ? S : never;
type Script = Generator<CoreStep | Wait, Dice | undefined, unknown>;
type Rule = (attack: Attack) => Script;

function* until(step: Step): Generator<Wait, void, unknown> {
  yield new Wait(step);
}

// The worked rule reads like its sentence and needs no named hook.
function* huntersMark({ attacker, target }: Attack): Script {
  yield* until("hit");
  const { concentration, mark } = yield* read(
    ({ creatures }): Combatant => creatures[attacker],
  );
  if (concentration !== "Hunter's Mark" || mark !== target) return;
  yield* until("damage");
  return { count: 1, sides: 6 };
}

type Running = { script: Script; waiting?: Step; dice?: Dice };

function* advance(running: Running): Procedure<void> {
  running.waiting = undefined;
  let next = running.script.next();
  while (!next.done) {
    if (next.value instanceof Wait) {
      running.waiting = next.value.step;
      return;
    }
    next = running.script.next(yield next.value);
  }
  running.dice = next.value;
}

function* hitWith(attack: Attack, rules: readonly Rule[]) {
  const scripts: Running[] = rules.map((rule) => ({ script: rule(attack) }));
  for (const running of scripts) yield* advance(running);
  for (const step of ["rolled", "hit", "damage"] as const) {
    for (const running of scripts) {
      if (running.waiting === step) yield* advance(running);
    }
  }
  return {
    dice: scripts.flatMap(({ dice }) => dice ?? []),
    abandoned: scripts.flatMap(({ waiting }) => waiting ?? []),
  };
}

const asksAtTheHit = (name: string): Rule =>
  function* () {
    yield* until("hit");
    yield* yesNo(name);
    return undefined;
  };

function* waitsForThePast(): Script {
  yield* until("damage");
  yield* until("hit");
  return { count: 99, sides: 6 };
}

const attack: Attack = {
  id: "swing",
  attacker: "striker",
  target: "target",
  bonus: 5,
  flatDamage: 3,
  baseDamage: { name: "longsword", dice: { count: 1, sides: 8 } },
};
const striker: Combatant = {
  hp: 22,
  maxHp: 22,
  ac: 15,
  concentration: "Hunter's Mark",
  mark: "target",
};
const world: World = { creatures: { striker }, turn: 1, losses: {} };

const first = asksAtTheHit("Shield?");
const second = asksAtTheHit("Cutting Words?");
for (const rules of [
  [first, second],
  [second, first],
]) {
  const { questions } = run(hitWith(attack, rules), world, [false, false]);
  console.log("questions follow registration:", questions.join(" → "));
}
console.log(
  "a mark and a script that waits for a past step:",
  JSON.stringify(
    run(hitWith(attack, [huntersMark, waitsForThePast]), world, []).result,
  ),
);
