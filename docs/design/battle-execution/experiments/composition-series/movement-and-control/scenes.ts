import {
  applyDamage,
  heal,
  read,
  resolveAttack,
  roll,
  yesNo,
} from "../../ordered-hit/core";
import type { Procedure, Rules, World } from "../../ordered-hit/core";
import { hellishRebuke, shield } from "../../ordered-hit/rules";
import { change, look, mover, weaponAttack } from "./movement";
import type { Mover, Movement, Place, RuleName } from "./movement";

type Question = readonly [prompt: string, answer: unknown];
type Facts = Readonly<Record<string, Partial<Mover>>>;
export type Divergence = Readonly<{
  after: number;
  expected: unknown;
  actual: unknown;
}>;
export type Scene = Readonly<{
  id: string;
  level: number;
  mechanics: readonly string[];
  interrupts: boolean;
  world: Readonly<Record<string, Mover>>;
  rules: (m: Movement) => readonly Rules[];
  play: (m: Movement) => Procedure<unknown>;
  // Frozen from the SRD before the first run.
  questions: readonly Question[];
  final: Facts;
  control?: Readonly<{ without: RuleName; first: Divergence }>;
  // A frozen prediction of the first difference between the SRD and the Core.
  fails?: Divergence;
}>;

const none = "no question";
const everywhere: readonly [number, number] = [-100, 100];
const from = (x: number) => [x, 100] as const;
const spikes = (x: number, castOrder = 1) =>
  ({
    concentration: "Spike Growth",
    areas: [{ spell: "Spike Growth", x: from(x), y: everywhere, castOrder }],
  }) as const;
const east = (y: number, ...xs: readonly number[]) =>
  xs.map((x): Place => [x, y]);

function* walk(m: Movement, id: string, path: readonly Place[], first = 1) {
  for (const [index, to] of path.entries()) {
    const outcome = yield* m.step(`${id} step ${first + index}`, id, to);
    if (outcome !== "moved") return outcome;
  }
  return "moved";
}

const standard = (m: Movement) => [m.zeroHitPoints, m.concentrationSave];

function readiedOnDamage(
  holder: string,
  matches: string,
  release: (label: string, target: string) => Procedure<void>,
): Rules {
  return {
    *damageTaken({ id, target }) {
      const { reaction, unconscious } = yield* look(holder);
      if (!id.endsWith(matches) || !reaction || unconscious) return;
      yield* release(id, target);
    },
  };
}

function guardAttack(defenses: readonly Rules[] = []) {
  return readiedOnDamage("guard", "", function* (label, target) {
    if (!(yield* yesNo(`${label} readied attack?`))) return;
    yield* change("guard", { reaction: false });
    yield* weaponAttack(`${label} guard`, "guard", target, defenses);
  });
}

const readiedBlast = (label: string, target: string) =>
  resolveAttack(
    {
      id: `${label} Blast`,
      attacker: "warlock",
      target,
      bonus: 5,
      flatDamage: 0,
      baseDamage: { name: "Eldritch Blast", dice: { count: 1, sides: 10 } },
    },
    [
      {
        *offer() {
          return {
            name: "Repelling Blast",
            *resolve() {
              if (!(yield* yesNo(`${label} Blast push 10 feet?`))) return;
              const [x, y] = (yield* look(target)).at;
              // The push writes the position. It does not know about grapples.
              yield* change(target, { at: [x, y + 10] });
            },
          };
        },
      },
    ],
    () => undefined,
  );

// The rule "distance ends a grapple" supplied by its own author through
// damageTaken, the only general place where Core lets a rule act.
const grappleRange: Rules = {
  *damageTaken() {
    const creatures = yield* read(
      (world: World) => world.creatures as Record<string, Mover>,
    );
    for (const [id, c] of Object.entries(creatures)) {
      if (!c.grappledBy) continue;
      const g = creatures[c.grappledBy].at;
      const feet = Math.max(Math.abs(c.at[0] - g[0]), Math.abs(c.at[1] - g[1]));
      if (feet > 5) yield* change(id, { grappledBy: undefined });
    }
  },
};

function dragAndBlast(damageFirst: boolean): Scene {
  const damage: Question = ["ogre step 1 Blast damage Eldritch Blast", [4]];
  const push: Question = ["ogre step 1 Blast push 10 feet?", true];
  return {
    id: `readied Repelling Blast separates a grapple, ${damageFirst ? "damage" : "push"} first`,
    level: 2,
    mechanics: ["Grapple drag", "Ready", "Eldritch Blast", "Repelling Blast"],
    interrupts: true,
    world: {
      ogre: mover([10, 0]),
      captive: mover([5, 0], { grappledBy: "ogre" }),
      warlock: mover([15, -20]),
    },
    rules: (m) => [...standard(m), grappleRange],
    *play(m) {
      yield* walk(m, "ogre", [[15, 0]]);
      if (yield* yesNo("ogre step 1 readied Blast?")) {
        yield* change("warlock", { reaction: false });
        yield* readiedBlast("ogre step 1", "ogre");
      }
    },
    questions: [
      ["ogre step 1 readied Blast?", true],
      ["ogre step 1 Blast attack", [12]],
      ["ogre step 1 Blast damage first?", damageFirst],
      ...(damageFirst ? [damage, push] : [push, damage]),
    ],
    final: {
      ogre: { hp: 18, at: [15, 10], spent: 10 },
      captive: { at: [10, 0], grappledBy: undefined },
    },
    ...(damageFirst && {
      fails: {
        after: 5,
        expected: { "captive.grappledBy": undefined },
        actual: { "captive.grappledBy": "ogre" },
      },
    }),
  };
}

function dropThenCure(cureFirst: boolean): Scene {
  const hit = "ogre step 1 guard hit";
  return {
    id: `readied Cure Wounds registered ${cureFirst ? "before" : "after"} Unconscious, on a dropped grappler`,
    level: 1,
    mechanics: [
      "Grapple drag",
      "Opportunity Attack",
      "Unconscious at 0 HP",
      "Ready",
      "Cure Wounds",
    ],
    interrupts: true,
    world: {
      ogre: mover([10, 0], { hp: 3 }),
      captive: mover([5, 0], { grappledBy: "ogre" }),
      guard: mover([5, 5], { watches: true }),
      cleric: mover([15, 5]),
    },
    rules(m) {
      const cure = readiedOnDamage("cleric", "hit", function* (label, target) {
        if (!(yield* yesNo(`${label} readied Cure Wounds?`))) return;
        yield* change("cleric", { reaction: false });
        const [first, second] = yield* roll(`${label} Cure Wounds`, 2, 8);
        yield* heal(target, first + second + 2);
        yield* change(target, { unconscious: undefined });
      });
      return cureFirst ? [cure, m.zeroHitPoints] : [m.zeroHitPoints, cure];
    },
    *play(m) {
      yield* walk(m, "ogre", [[15, 0]]);
    },
    questions: [
      ["ogre step 1 guard Opportunity Attack?", "weapon"],
      [`${hit} attack`, [15]],
      [`${hit} damage weapon`, [2]],
      [`${hit} readied Cure Wounds?`, true],
      [`${hit} Cure Wounds`, [3, 2]],
    ],
    final: {
      ogre: { hp: 7, prone: true, at: [10, 0], spent: 0 },
      captive: { grappledBy: undefined, at: [5, 0] },
    },
    ...(cureFirst && {
      fails: {
        after: 5,
        expected: {
          "ogre.prone": true,
          "ogre.at": [10, 0],
          "ogre.spent": 0,
          "captive.grappledBy": undefined,
          "captive.at": [5, 0],
        },
        actual: {
          "ogre.prone": undefined,
          "ogre.at": [15, 0],
          "ogre.spent": 10,
          "captive.grappledBy": "ogre",
          "captive.at": [10, 0],
        },
      },
    }),
  };
}

function thornsThenGuard(
  id: string,
  rules: Scene["rules"],
  questions: readonly Question[],
  fails?: Divergence,
  shielded = false,
): Scene {
  return {
    id,
    level: 3,
    mechanics: [
      "Spike Growth",
      "Unconscious at 0 HP",
      "Ready",
      ...(shielded ? ["Shield"] : []),
    ],
    interrupts: true,
    world: {
      runner: mover([0, 0], { hp: 4, slot: shielded }),
      druid: mover([40, 40], spikes(5)),
      guard: mover([10, 0]),
    },
    rules,
    *play(m) {
      yield* walk(m, "runner", east(0, 5, 10));
    },
    questions: [
      ["runner step 1 runner Spike Growth", [2, 2]],
      ["runner step 1 runner Spike Growth readied attack?", true],
      ...questions,
    ],
    final: { runner: { hp: 0, unconscious: true, at: [5, 0], spent: 10 } },
    fails,
  };
}

const spikeLabel = "runner step 1 runner Spike Growth";

function landing(withThunderwave: boolean, proneBeforeDamage = false): Scene {
  return {
    id: withThunderwave
      ? "Thunderwave off a ledge into a readied attack"
      : `readied attack on a landing, Prone written ${proneBeforeDamage ? "before" : "after"} the damage`,
    level: 1,
    mechanics: [
      ...(withThunderwave ? ["Thunderwave"] : []),
      "falling",
      "Prone",
      "Ready",
    ],
    interrupts: withThunderwave,
    world: {
      runner: mover(withThunderwave ? [5, 0] : [15, 0]),
      wizard: mover([0, 0]),
      guard: mover([15, 5]),
    },
    rules: (m) => [
      ...standard(m),
      readiedOnDamage("guard", "fall", function* (label, target) {
        if (!(yield* yesNo(`${label} readied attack?`))) return;
        yield* change("guard", { reaction: false });
        yield* weaponAttack(`${label} guard`, "guard", target);
      }),
    ],
    *play(m) {
      if (withThunderwave) yield* thunderwave(m, "wizard");
      if (proneBeforeDamage) yield* change("runner", { prone: true });
      yield* m.fall("runner", 10);
    },
    questions: [
      ...(withThunderwave
        ? ([
            ["Thunderwave runner Constitution save fails?", true],
            ["Thunderwave damage", [3, 4]],
          ] as const)
        : []),
      ["runner fall", [3]],
      ["runner fall readied attack?", true],
      ["runner fall guard attack (advantage)", [3, 2]],
    ],
    final: {
      runner: { hp: withThunderwave ? 12 : 19, prone: true, at: [15, 0] },
    },
    ...(!proneBeforeDamage && {
      fails: {
        after: withThunderwave ? 4 : 2,
        expected: "runner fall guard attack (advantage)",
        actual: "runner fall guard attack",
      },
    }),
  };
}

function* thunderwave(m: Movement, caster: string) {
  const failed = yield* yesNo("Thunderwave runner Constitution save fails?");
  const dice = yield* roll("Thunderwave damage", 2, 8);
  const rolled = dice[0] + dice[1];
  yield* applyDamage({
    id: "Thunderwave",
    source: caster,
    target: "runner",
    amount: failed ? rolled : Math.floor(rolled / 2),
  });
  if (failed) yield* m.push("Thunderwave push", "runner", [1, 0], 10);
}

function* escape(id: string, spell: string) {
  if (!(yield* look(id)).restrained) return;
  if (yield* yesNo(`${id} Athletics check against ${spell} succeeds?`))
    yield* change(id, { restrained: undefined });
}

const webLawSetup = {
  runner: mover([0, 0], {
    concentration: "Web",
    areas: [{ spell: "Web", x: [-30, -20], y: [0, 10], castOrder: 1 }],
  }),
  druid: mover([40, 40], spikes(5)),
  archmage: mover([-20, 0], {
    restrained: { spell: "Web", caster: "runner" },
  }),
};

function concentrationAndRay(saveFirst: boolean): Scene {
  const save: Question = [
    `${spikeLabel} Concentration save DC 10 fails?`,
    true,
  ];
  const offer: Question = [`${spikeLabel} readied Ray?`, true];
  return {
    id: `Web's Concentration save registered ${saveFirst ? "before" : "after"} the readied Ray`,
    level: 3,
    mechanics: ["Spike Growth", "Concentration", "Web", "Restrained", "Ready"],
    interrupts: true,
    world: webLawSetup,
    rules(m) {
      const ray = readiedOnDamage("archmage", "Spike Growth", (label, target) =>
        m.readiedRay(label, "archmage", target),
      );
      return saveFirst
        ? [m.zeroHitPoints, m.concentrationSave, ray]
        : [m.zeroHitPoints, ray, m.concentrationSave];
    },
    *play(m) {
      return yield* walk(m, "runner", [[5, 0]]);
    },
    questions: [
      [spikeLabel, [2, 2]],
      ...(saveFirst
        ? ([
            save,
            offer,
            [`${spikeLabel} Ray attack`, [12]],
            [`${spikeLabel} Ray damage Ray of Frost`, [4]],
          ] as const)
        : ([
            offer,
            [`${spikeLabel} Ray attack (disadvantage)`, [12, 3]],
            save,
          ] as const)),
    ],
    final: {
      runner: {
        hp: saveFirst ? 14 : 18,
        speedReduction: saveFirst ? 10 : undefined,
        areas: [],
      },
      archmage: { restrained: undefined, reaction: false },
    },
  };
}

// The same table facts under two registrations. SRD "Simultaneous Effects"
// gives the order to the person whose turn it is, never to the program.
export const registrationPair = [
  concentrationAndRay(true),
  concentrationAndRay(false),
] as const;

export const scenes: readonly Scene[] = [
  {
    id: "grappler drops while dragging through spikes",
    level: 3,
    mechanics: [
      "Grapple drag",
      "Spike Growth",
      "Unconscious",
      "Opportunity Attack",
    ],
    interrupts: true,
    world: {
      ogre: mover([10, 0], { hp: 3, watches: true }),
      captive: mover([5, 0], { grappledBy: "ogre" }),
      druid: mover([40, 40], spikes(10)),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "ogre", east(0, 15, 20));
      // The captive's turn is supplied. Core has no operation that ends one.
      yield* walk(m, "captive", [[5, 0]]);
    },
    questions: [
      [
        "ogre step 1 order (0: ogre Spike Growth, 1: captive Spike Growth)",
        [0, 1],
      ],
      ["ogre step 1 ogre Spike Growth", [2, 2]],
      ["ogre step 1 captive Spike Growth", [1, 2]],
    ],
    final: {
      ogre: { hp: 0, unconscious: true, prone: true, at: [15, 0], spent: 15 },
      captive: { hp: 19, grappledBy: undefined, at: [5, 0], spent: 5 },
    },
    control: {
      without: "Incapacitated ends a grapple",
      first: {
        after: 3,
        expected: {
          "captive.grappledBy": undefined,
          "captive.at": [5, 0],
          "captive.spent": 5,
        },
        actual: {
          "captive.grappledBy": "ogre",
          "captive.at": [10, 0],
          "captive.spent": 0,
        },
      },
    },
  },
  {
    id: "druid dragged through the spikes the druid concentrates on",
    level: 3,
    mechanics: ["Grapple drag", "Spike Growth", "Concentration"],
    interrupts: true,
    world: {
      ogre: mover([10, 0]),
      druid: mover([5, 0], { ...spikes(10), hp: 12, grappledBy: "ogre" }),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "ogre", east(0, 15, 20));
    },
    questions: [
      [
        "ogre step 1 order (0: ogre Spike Growth, 1: druid Spike Growth)",
        [1, 0],
      ],
      ["ogre step 1 druid Spike Growth", [2, 2]],
      ["ogre step 1 druid Spike Growth Concentration save DC 10 fails?", true],
      ["ogre step 1 ogre Spike Growth", [2, 3]],
    ],
    final: {
      ogre: { hp: 17, at: [20, 0], spent: 25 },
      druid: { hp: 8, at: [15, 0], grappledBy: "ogre", areas: [] },
    },
    control: {
      without: "damage is owed for distance already traveled",
      first: {
        after: 3,
        expected: "ogre step 1 ogre Spike Growth",
        actual: none,
      },
    },
  },
  {
    id: "Rebuke ends the spikes in the middle of a push",
    level: 3,
    mechanics: [
      "Thunderwave",
      "Spike Growth",
      "Hellish Rebuke",
      "Concentration",
    ],
    interrupts: true,
    world: {
      druid: mover([0, 0], spikes(10)),
      runner: mover([5, 0], { slot: true }),
      guard: mover([5, 5], { watches: true }),
    },
    rules: (m) => [...standard(m), hellishRebuke("runner")],
    *play(m) {
      yield* thunderwave(m, "druid");
    },
    questions: [
      ["Thunderwave runner Constitution save fails?", true],
      ["Thunderwave damage", [3, 4]],
      ["Thunderwave Hellish Rebuke?", false],
      ["Thunderwave push 1 runner Spike Growth", [2, 2]],
      ["Thunderwave push 1 runner Spike Growth Hellish Rebuke?", true],
      [
        "Thunderwave push 1 runner Spike Growth Hellish Rebuke save succeeds",
        true,
      ],
      ["Thunderwave push 1 runner Spike Growth Hellish Rebuke damage", [6, 5]],
      [
        "Thunderwave push 1 runner Spike Growth Hellish Rebuke Concentration save DC 10 fails?",
        true,
      ],
    ],
    final: {
      druid: { hp: 17, areas: [], concentration: undefined },
      runner: { hp: 11, at: [15, 0], spent: 0, reaction: false },
      guard: { reaction: true },
    },
    control: {
      without: "forced movement does not provoke",
      first: {
        after: 8,
        expected: none,
        actual: "Thunderwave push 2 guard Opportunity Attack?",
      },
    },
  },
  {
    id: "Misty Step resumes a move stopped by a grapple",
    level: 3,
    mechanics: ["Opportunity Attack", "Grapple", "Misty Step"],
    interrupts: true,
    world: {
      ogre: mover([0, 0], { watches: true }),
      guard: mover([5, 10], { watches: true }),
      runner: mover([5, 0]),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "runner", [
        [5, 5],
        [10, 5],
      ]);
      const blocked = yield* m.step("runner blocked", "runner", [10, 5]);
      yield* m.relocate([["runner", [15, 5]]]);
      yield* walk(m, "runner", east(5, 20, 25, 30, 35, 40, 45), 3);
      return blocked;
    },
    questions: [
      ["runner step 2 ogre Opportunity Attack?", "grapple"],
      ["runner step 2 ogre grapple save fails?", true],
    ],
    final: {
      runner: { at: [40, 5], spent: 30, grappledBy: undefined },
      guard: { reaction: true },
    },
    control: {
      without: "distance ends a grapple",
      first: {
        after: 2,
        expected: {
          "runner.at": [40, 5],
          "runner.spent": 30,
          "runner.grappledBy": undefined,
        },
        actual: {
          "runner.at": [15, 5],
          "runner.spent": 5,
          "runner.grappledBy": "ogre",
        },
      },
    },
  },
  {
    id: "Ray during a Dash changes the price of standing in Grease",
    level: 1,
    mechanics: ["Dash", "Ready", "Ray of Frost", "Grease", "Prone"],
    interrupts: true,
    world: {
      runner: mover([0, 0], { dash: 30 }),
      archmage: mover([20, 30]),
      wizard: mover([60, 60], {
        areas: [{ spell: "Grease", x: [25, 30], y: [0, 5], castOrder: 1 }],
      }),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "runner", east(0, 5, 10, 15, 20));
      yield* m.readiedRay("runner step 4", "archmage", "runner");
      yield* walk(m, "runner", [[25, 0]], 5);
      yield* m.stand("runner");
      yield* walk(m, "runner", east(0, 30, 35), 6);
    },
    questions: [
      ["runner step 4 readied Ray?", true],
      ["runner step 4 Ray attack", [12]],
      ["runner step 4 Ray damage Ray of Frost", [4]],
      ["runner step 5 runner Grease Dexterity save fails?", true],
    ],
    final: { runner: { hp: 18, at: [30, 0], spent: 50, prone: false } },
    control: {
      without: "Ray of Frost reduces Speed",
      first: {
        after: 4,
        expected: { "runner.at": [30, 0], "runner.spent": 50 },
        actual: { "runner.at": [35, 0], "runner.spent": 60 },
      },
    },
  },
  {
    id: "a reaction shoves the mover into Web and the move resumes",
    level: 3,
    mechanics: ["Opportunity Attack", "Shove", "Web", "Restrained"],
    interrupts: true,
    world: {
      ogre: mover([0, 0], { watches: true }),
      runner: mover([5, 0]),
      wizard: mover([60, 60], {
        concentration: "Web",
        areas: [{ spell: "Web", x: [10, 25], y: [0, 15], castOrder: 1 }],
      }),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "runner", [[10, -5]]);
      yield* m.step("runner blocked", "runner", [10, -5]);
      yield* escape("runner", "Web");
      yield* walk(
        m,
        "runner",
        [
          [10, -5],
          [15, -5],
          [15, 0],
        ],
        2,
      );
    },
    questions: [
      ["runner step 1 ogre Opportunity Attack?", "push"],
      ["runner step 1 ogre push save fails?", true],
      ["runner step 1 ogre push runner Web Dexterity save fails?", true],
      ["runner Athletics check against Web succeeds?", true],
    ],
    final: { runner: { at: [15, 0], spent: 20, restrained: undefined } },
    control: {
      without: "Web saves once per turn",
      first: {
        after: 4,
        expected: none,
        actual: "runner step 4 runner Web Dexterity save fails?",
      },
    },
  },
  {
    id: "Command Flee through an Opportunity Attack, spikes and a Ray",
    level: 3,
    mechanics: [
      "Command (Flee)",
      "Dash",
      "Opportunity Attack",
      "Spike Growth",
      "Ready",
      "Ray of Frost",
      "Unconscious",
    ],
    interrupts: true,
    world: {
      cleric: mover([-20, 0]),
      runner: mover([5, 0], { hp: 14, dash: 30 }),
      guard: mover([5, 5], { watches: true }),
      druid: mover([60, 60], spikes(15)),
      archmage: mover([20, 30]),
    },
    rules: (m) => [
      ...standard(m),
      readiedOnDamage("archmage", "Spike Growth", (label, target) =>
        m.readiedRay(label, "archmage", target),
      ),
    ],
    *play(m) {
      yield* walk(m, "runner", east(0, 10, 15, 20, 25, 30, 35, 40, 45, 50));
    },
    questions: [
      ["runner step 2 guard Opportunity Attack?", "weapon"],
      ["runner step 2 guard hit attack", [15]],
      ["runner step 2 guard hit damage weapon", [2]],
      ["runner step 2 runner Spike Growth", [2, 2]],
      ["runner step 2 runner Spike Growth readied Ray?", true],
      ["runner step 2 runner Spike Growth Ray attack", [12]],
      ["runner step 2 runner Spike Growth Ray damage Ray of Frost", [3]],
      ["runner step 3 runner Spike Growth", [2, 2]],
    ],
    final: {
      runner: { hp: 0, unconscious: true, at: [20, 0], spent: 25 },
    },
    control: {
      without: "Unconscious has Speed 0",
      first: {
        after: 8,
        expected: none,
        actual: "runner step 4 runner Spike Growth",
      },
    },
  },
  {
    id: "one step enters Web and Grease from two casters",
    level: 3,
    mechanics: ["Web", "Grease", "Restrained", "Prone", "Simultaneous Effects"],
    interrupts: true,
    world: {
      runner: mover([5, 0]),
      wizard: mover([60, 60], {
        concentration: "Web",
        areas: [{ spell: "Web", x: [10, 25], y: [0, 15], castOrder: 2 }],
      }),
      sorcerer: mover([60, 0], {
        areas: [{ spell: "Grease", x: [10, 15], y: [0, 5], castOrder: 1 }],
      }),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "runner", east(0, 10, 15));
      yield* m.stand("runner");
      yield* escape("runner", "Web");
      yield* m.stand("runner");
      yield* walk(m, "runner", [[15, 0]], 3);
    },
    questions: [
      ["runner step 1 order (0: runner Web, 1: runner Grease)", [0, 1]],
      ["runner step 1 runner Web Dexterity save fails?", true],
      [
        "runner step 1 runner Grease Dexterity save (disadvantage) fails?",
        true,
      ],
      ["runner Athletics check against Web succeeds?", true],
    ],
    final: { runner: { at: [10, 0], spent: 25, prone: false } },
    control: {
      without: "Restrained has Disadvantage on Dexterity saves",
      first: {
        after: 2,
        expected:
          "runner step 1 runner Grease Dexterity save (disadvantage) fails?",
        actual: "runner step 1 runner Grease Dexterity save fails?",
      },
    },
  },
  {
    id: "Rebuke uncovers the older of two overlapping Spike Growths",
    level: 3,
    mechanics: ["Spike Growth twice", "Hellish Rebuke", "Concentration"],
    interrupts: true,
    world: {
      runner: mover([0, 0], { slot: true }),
      druid: mover([40, 40], spikes(5, 1)),
      ranger: mover([40, -40], spikes(5, 2)),
    },
    rules: (m) => [...standard(m), hellishRebuke("runner")],
    *play(m) {
      yield* walk(m, "runner", east(0, 5, 10));
    },
    questions: [
      [spikeLabel, [2, 2]],
      [`${spikeLabel} Hellish Rebuke?`, true],
      [`${spikeLabel} Hellish Rebuke save succeeds`, true],
      [`${spikeLabel} Hellish Rebuke damage`, [6, 5]],
      [`${spikeLabel} Hellish Rebuke Concentration save DC 10 fails?`, true],
      ["runner step 2 runner Spike Growth", [2, 3]],
    ],
    final: {
      runner: { hp: 13, at: [10, 0], spent: 20 },
      ranger: { hp: 17, areas: [] },
      druid: { hp: 22, concentration: "Spike Growth" },
    },
    control: {
      without: "castings of one spell do not combine",
      first: {
        after: 0,
        expected: spikeLabel,
        actual:
          "runner step 1 order (0: runner Spike Growth, 1: runner Spike Growth)",
      },
    },
  },
  {
    id: "a Ray ends Fly and the fall takes the rest of the move",
    level: 5,
    mechanics: [
      "Fly",
      "Ready",
      "Ray of Frost",
      "Concentration",
      "falling",
      "Prone",
    ],
    interrupts: true,
    world: {
      runner: mover([0, 0], {
        concentration: "Fly",
        flySpeed: 60,
        altitude: 20,
        slot: true,
      }),
      archmage: mover([20, 30]),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "runner", east(0, 5, 10, 15, 20));
      yield* m.readiedRay("runner step 4", "archmage", "runner");
      yield* m.stand("runner");
      yield* walk(m, "runner", [[25, 0]], 5);
    },
    questions: [
      ["runner step 4 readied Ray?", true],
      ["runner step 4 Ray attack", [12]],
      ["runner step 4 Ray damage Ray of Frost", [4]],
      ["runner step 4 Ray Concentration save DC 10 fails?", true],
      ["runner fall Feather Fall?", false],
      ["runner fall", [3, 3]],
    ],
    final: {
      runner: { hp: 12, prone: true, altitude: 0, at: [20, 0], spent: 20 },
    },
    control: {
      without: "a new speed subtracts distance already moved",
      first: {
        after: 6,
        expected: {
          "runner.prone": true,
          "runner.at": [20, 0],
          "runner.spent": 20,
        },
        actual: {
          "runner.prone": false,
          "runner.at": [25, 0],
          "runner.spent": 15,
        },
      },
    },
  },
  {
    id: "dragged out of Entangle and still Restrained",
    level: 1,
    mechanics: ["Entangle", "Restrained", "Grapple drag", "Opportunity Attack"],
    interrupts: false,
    world: {
      ogre: mover([15, 0], { watches: true }),
      captive: mover([10, 0], {
        grappledBy: "ogre",
        restrained: { spell: "Entangle", caster: "druid" },
      }),
      druid: mover([60, 60], {
        concentration: "Entangle",
        areas: [{ spell: "Entangle", x: [-5, 10], y: [-5, 10], castOrder: 1 }],
      }),
    },
    rules: standard,
    *play(m) {
      yield* walk(m, "ogre", [[20, 0]]);
      // The grappler releases the captive. The captive's turn is supplied.
      yield* change("captive", { grappledBy: undefined });
      yield* m.step("captive blocked", "captive", [15, 5]);
      yield* escape("captive", "Entangle");
      yield* walk(m, "captive", [
        [15, 5],
        [15, 10],
      ]);
    },
    questions: [
      ["captive Athletics check against Entangle succeeds?", true],
      ["captive step 2 ogre Opportunity Attack?", false],
    ],
    final: {
      ogre: { at: [20, 0], spent: 10, reaction: true },
      captive: { at: [15, 10], spent: 10, restrained: undefined },
    },
    control: {
      without: "Entangle restrains outside its area",
      first: {
        after: 0,
        expected: "captive Athletics check against Entangle succeeds?",
        actual: "captive step 2 ogre Opportunity Attack?",
      },
    },
  },
  thornsThenGuard(
    "readied attack registered before Unconscious",
    (m) => [guardAttack(), m.zeroHitPoints],
    [[`${spikeLabel} guard attack (advantage)`, [3, 2]]],
    {
      after: 2,
      expected: `${spikeLabel} guard attack (advantage)`,
      actual: `${spikeLabel} guard attack`,
    },
  ),
  thornsThenGuard(
    "readied attack registered after Unconscious",
    (m) => [m.zeroHitPoints, guardAttack()],
    [[`${spikeLabel} guard attack (advantage)`, [3, 2]]],
  ),
  thornsThenGuard(
    "the same hit while Unconscious, Shield not registered",
    (m) => [m.zeroHitPoints, guardAttack()],
    [
      [`${spikeLabel} guard attack (advantage)`, [15, 12]],
      [`${spikeLabel} guard damage weapon`, [2]],
    ],
  ),
  thornsThenGuard(
    "Shield while Unconscious",
    (m) => [m.zeroHitPoints, guardAttack([shield])],
    [
      [`${spikeLabel} guard attack (advantage)`, [15, 12]],
      [`${spikeLabel} guard damage weapon`, [2]],
    ],
    {
      after: 3,
      expected: `${spikeLabel} guard damage weapon`,
      actual: `${spikeLabel} guard Shield?`,
    },
    true,
  ),
  dropThenCure(true),
  dropThenCure(false),
  dragAndBlast(true),
  dragAndBlast(false),
  landing(true),
  landing(false),
  landing(false, true),
];
