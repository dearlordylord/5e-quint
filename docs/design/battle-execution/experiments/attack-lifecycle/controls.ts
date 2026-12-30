// Takes one step out of the prototype at a time and reruns every scene. The
// named scene must then differ at the named question.
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

type Report = Readonly<{ name: string; result: string; wanted: string }>;
type Control = Readonly<{
  removes: string;
  file: "attack.ts" | "kernel.ts";
  from: string;
  to: string;
  scene: string;
  differs: string;
}>;

const controls: readonly Control[] = [
  {
    removes: "answering a die just rolled",
    file: "attack.ts",
    from: "({ rule }) => !declined.has(rule)",
    to: "() => false",
    scene: "Inspiration rerolls Bless under Bane",
    differs:
      'turn 1, question 2: expected "swing Heroic Inspiration on the d20?", asked "swing Bless d4"',
  },
  {
    removes: "added dice before the outcome",
    file: "attack.ts",
    from: "for (const group of [bonuses, penalties])",
    to: "for (const group of [bonuses, penalties].slice(2))",
    scene: "Bless alone",
    differs: 'turn 1, question 2: expected "swing Bless d4", procedure ended',
  },
  {
    removes: "spending a one-use effect at the roll",
    file: "attack.ts",
    from: '"spent" in modifier && modifier.spent ? [modifier.spent] : []',
    to: "[]",
    scene: "a miss spends Sap",
    differs:
      'turn 2, question 2: expected "nick attack", asked "nick attack (disadvantage)"',
  },
  {
    removes: "the natural 20",
    file: "attack.ts",
    from: "if (natural === 20) return true;",
    to: "",
    scene: "Shield cannot turn a natural 20 into Graze",
    differs:
      'turn 1, question 3: expected "swing damage greatsword", asked "swing Graze?"',
  },
  {
    removes: "the natural 1",
    file: "attack.ts",
    from: "if (natural === 1) return false;",
    to: "",
    scene: "a natural 1 misses AC 5 and still Grazes",
    differs:
      'turn 1, question 2: expected "swing Graze?", asked "swing damage greatsword"',
  },
  {
    removes: "asking again once the outcome changed",
    file: "kernel.ts",
    from: "hits = yield* operations.wouldHit(roll);\n  }",
    to: "hits = yield* operations.wouldHit(roll);\n    break;\n  }",
    scene: "Shield makes a hit miss, and Bardic Inspiration makes it hit again",
    differs:
      'turn 1, question 3: expected "swing Bardic Inspiration?", procedure ended',
  },
  {
    removes: "the miss",
    file: "attack.ts",
    from: "yield* settle(id, uses);",
    to: "",
    scene: "Shield spends the Reaction that Rebuke needs",
    differs: 'turn 1, question 3: expected "swing Graze?", procedure ended',
  },
  {
    removes: "keeping the damage answers given at the hit",
    file: "attack.ts",
    from: `const uses = given.filter`,
    to: `const uses = (yield* answers("hit", hit, own)).map(({ answer }) => answer).filter`,
    scene: "the hit keeps the die its roll earned",
    differs:
      'turn 1, question 10: expected "swing damage Hunter\'s Mark", procedure ended',
  },
  {
    removes: "the place of an extra attack after the damage",
    file: "attack.ts",
    from: "follows: damage,",
    to: "",
    scene: "Cleave always follows damage",
    differs:
      'turn 1, question 2: expected "swing damage greataxe", asked "swing damage first?"',
  },
  {
    removes: "what damage requires coming before a Reaction to it",
    file: "attack.ts",
    from: "uses.filter((use) => !isReaction(use)),\n    uses.filter(isReaction),",
    to: "uses,",
    scene: "flame: Rebuke registered before the save",
    differs:
      'turn 1, question 3: expected "flame Concentration DC 10 fails?", asked "flame order responses (0: Concentration, 1: Hellish Rebuke)"',
  },
  {
    removes: "the turn's creature choosing between two responses",
    file: "attack.ts",
    from: "if (items.length < 2) return items;",
    to: "if (items.length < 9) return items;",
    scene: "the turn's creature puts the readied Ray before Hellish Rebuke",
    differs:
      'turn 1, question 3: expected "swing order responses (0: Hellish Rebuke, 1: readied Ray)", asked "swing Hellish Rebuke?"',
  },
  {
    removes: "one fixed way to list equal answers",
    file: "attack.ts",
    from: "shownName(one.answer) < shownName(other.answer) ? -1 : 1",
    to: "0",
    scene: "Cutting Words first leaves no hit for Shield",
    differs:
      'depends on registration: turn 1, question 2: expected "swing who responds first (0: Cutting Words, 1: Shield)", asked "swing who responds first (0: Shield, 1: Cutting Words)" | pass',
  },
  {
    removes: "the report of an attack roll, a spell or dealt damage",
    file: "attack.ts",
    from: 'return (yield* answers("did", deed)).map(({ answer }) => answer);',
    to: "return [];",
    scene: "casting Shield ends the caster's own ward",
    differs:
      'turn 1, question 4: expected "nick attack", asked "nick Sanctuary Wisdom save succeeds?"',
  },
  {
    removes: "rolling the weapon's dice twice",
    file: "attack.ts",
    from: "taken.some(({ damage }) => damage.rollsWeaponTwice)",
    to: "false",
    scene: "roll twice, use one, floor every die",
    differs:
      'turn 1, question 4: expected "swing damage greatsword again", asked "swing damage Hunter\'s Mark"',
  },
  {
    removes: "treating low dice as 3",
    file: "attack.ts",
    from: "damage.treatsLowDiceAs ?? 1",
    to: "1",
    scene: "Great Weapon Fighting alone",
    differs: "target.hp: expected 13, got 16",
  },
  {
    removes: "doubled dice on a Critical Hit",
    file: "attack.ts",
    from: "hit.natural === 20 ? count * 2 : count",
    to: "count",
    scene: "a Critical Hit rolls the weapon dice twice",
    differs:
      "turn 1, question 2: Invalid fixture answer: swing damage greatsword",
  },
  {
    removes: "defenses by damage type",
    file: "attack.ts",
    from: "return halved ? fixture.roundDown(dealt / 2) : dealt;",
    to: "return dealt;",
    scene: "Rage halves 8 Slashing and leaves 5 Force",
    differs: "target.hp: expected 13, got 9",
  },
  {
    removes: "refusing two conflicting changes",
    file: "attack.ts",
    from: "if (conflict) throw",
    to: "if (conflict && false) throw",
    scene: "two conflicting changes at one hit",
    differs:
      'turn 1, question 2: expected "no more questions", asked "swing damage Ray of Frost"',
  },
];

const here = __dirname;
let missed = 0;
for (const { removes, file, from, to, scene, differs } of controls) {
  const copy = mkdtempSync(join(here, "..", "attack-lifecycle-control-"));
  try {
    cpSync(here, copy, { recursive: true });
    const path = join(copy, file);
    const source = readFileSync(path, "utf8");
    if (source.split(from).length !== 2)
      throw new Error(`${file} must contain once: ${from}`);
    writeFileSync(
      path,
      source.replace(from, () => to),
    );
    const { reports } = require(join(copy, "scenes.ts")) as {
      reports: readonly Report[];
    };
    const [mechanic, title] = scene.startsWith("flame: ")
      ? ["sacredFlame", scene.slice(7)]
      : ["", scene];
    const [report, ...more] = reports.filter(
      ({ name }) => name.endsWith(title) && name.includes(mechanic),
    );
    if (report === undefined || more.length > 0)
      throw new Error(`${scene} must name one scene`);
    const others = reports.filter(
      (other) => other.result !== other.wanted && other !== report,
    ).length;
    const caught = report.result === differs;
    if (!caught) missed += 1;
    console.log(
      `${caught ? "caught" : "MISSED"} without ${removes}\n  ${scene}: ${report.result}\n  other scenes that differ: ${others}`,
    );
    if (!caught) console.log(`  wanted: ${differs}`);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}
console.log(JSON.stringify({ controls: controls.length, missed }));
if (missed > 0) process.exitCode = 1;
