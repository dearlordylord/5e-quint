import { suppliedAdjacentSight } from "../ordered-hit/fixture-observer-sight";
import {
  applyDamage,
  endAura,
  heal,
  resolveAttack,
  roll,
  roundDown,
  update,
  yesNo,
} from "../ordered-hit/core";
import type {
  Attack,
  DamageResult,
  Procedure,
  Rules,
  World,
} from "../ordered-hit/core";
import {
  admit,
  openBattle,
  revisit,
} from "../admitted-step-boundary/spark-admission/owner";
import { cunningStrikeTrip } from "../ordered-hit/cunning-strike-trip";
import { firesBurn } from "../ordered-hit/fires-burn";
import {
  brutalStrike,
  recklessAttack,
  hellishRebuke,
  holyAura,
  shield,
  topple,
} from "../ordered-hit/rules";
import { sneakAttack } from "../ordered-hit/sneak-attack";

export const mechanics = {
  attack: { level: 1, source: "rules-glossary.md#L243" },
  brutal: { level: 9, source: "classes.md#L306" },
  shield: { level: 1, source: "spells.md#L4905, classes.md#L10209" },
  topple: { level: 1, source: "equipment.md#L110, classes.md#L262" },
  rebuke: { level: 1, source: "spells.md#L3125, classes.md#L8974" },
  aura: { level: 15, source: "spells.md#L3220, classes.md#L2077" },
  sneak: { level: 1, source: "classes.md#L7039" },
  trip: { level: 5, source: "classes.md#L7071" },
  burn: { level: 1, source: "character-origins.md#L253" },
  readyRay: { level: 1, source: "spells.md#L4501, rules-glossary.md#L1199" },
  heal: { level: 1, source: "spells.md#L1592, classes.md#L3491" },
  replacement: { level: null, source: "synthetic occurrence-ownership probe" },
  spikeDamage: { level: 3, source: "spells.md#L5136, classes.md#L3505" },
  siphon: { level: 5, source: "spells.md#L5744, classes.md#L8984" },
  observer: { level: null, source: "synthetic generic damage observation" },
  admission: { level: null, source: "synthetic admitted-step identity probe" },
} as const;

export type Mechanic = keyof typeof mechanics;
export type Owner = "ordered-hit" | "fixture primitives";
export type Question = readonly [prompt: string, answer: unknown];
type Equal = (label: string, actual: unknown, expected: unknown) => void;
export type Scenario = {
  id: string;
  owner: Owner;
  mechanics: readonly Mechanic[];
  registration: readonly string[];
  engaged: readonly Mechanic[];
  depth?: number;
  world: World;
  questions: readonly Question[];
  rules?: readonly Rules[];
  execute: () => Procedure<unknown>;
  verify: (world: World, result: unknown, equal: Equal) => void;
  known?: string;
};

const fullHealth = { hp: 22, maxHp: 22, ac: 15 };
export function world(): World {
  return {
    creatures: {
      striker: fullHealth,
      target: { ...fullHealth, reaction: true, slot: true },
      ally: { ...fullHealth, reaction: true },
    },
    turn: 1,
    losses: {},
  };
}

const attack: Attack = {
  id: "swing",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 0,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
};

const sneakPool = Symbol("Sneak Attack");
const firePool = Symbol("Fire's Burn");
const attackRules = {
  brutal: brutalStrike,
  shield,
  topple: topple("ally"),
  rebuke: hellishRebuke("target", { striker: suppliedAdjacentSight }),
  aura: holyAura,
  sneak: sneakAttack(sneakPool, 3),
  trip: cunningStrikeTrip(sneakPool, {
    dc: 15,
    holder: "ally",
    targetIsLargeOrSmaller: true,
  }),
  burn: firesBurn(firePool),
};

type AttackRule = keyof typeof attackRules;
type Defense = "decline" | "block" | "survive";
type Ready = "decline" | "miss" | "hit";

export type Scene = {
  registration: readonly AttackRule[];
  die?: number;
  defense?: Defense;
  useBrutal?: boolean;
  useSneak?: boolean;
  useBurn?: boolean;
  useTopple?: boolean;
  useTrip?: boolean;
  fails?: boolean;
  auraEnds?: boolean;
  auraBlinds?: boolean;
  ready?: Ready;
  useRebuke?: boolean;
  damageFirst?: boolean;
  fireUses?: number;
  sneakUsed?: boolean;
  order?: readonly number[];
};

export function attackCase(scene: Scene): Scenario {
  const { registration } = scene;
  const rules = registration.map((id) => attackRules[id]);
  if (registration.includes("brutal")) rules.push(recklessAttack);
  const has = (rule: AttackRule) => registration.includes(rule);
  const aura = has("aura") ? { id: "Aura I", dc: 17 } : undefined;
  const initial: World = {
    ...world(),
    creatures: {
      striker: { ...fullHealth, fireBurnUses: scene.fireUses ?? 1 },
      target: { ...fullHealth, reaction: true, slot: true, aura },
      ally: { ...fullHealth, reaction: scene.ready !== undefined },
    },
    sneakUsed: scene.sneakUsed ? 1 : undefined,
  };
  const swing: Attack = {
    ...attack,
    rollSources: has("aura")
      ? [{ source: "Holy Aura", mode: "disadvantage" }]
      : has("sneak")
        ? [{ source: "Supplied shot advantage", mode: "advantage" }]
        : [],
    rollFacts: {
      strengthBased: has("brutal"),
      ownTurn: true,
      recklessAttackUsed: has("brutal"),
      brutalStrikeAvailable: has("brutal"),
    },
  };
  const enrolled: Mechanic[] = ["attack", ...registration];
  if (scene.ready !== undefined) enrolled.push("readyRay");

  const engaged = new Set<Mechanic>(["attack"]);
  const questions: Question[] = [];
  const ask = (prompt: string, answer: unknown) =>
    questions.push([`swing ${prompt}`, answer]);
  const losses: Record<string, number> = {};
  const diceSources: Record<string, readonly number[]> = {};
  let prone = false;
  let blinded = false;
  let auraEnded = false;
  let rayReleased = false;
  let rebuked = false;
  let sneakSpent = scene.sneakUsed ?? false;
  let fireUses = scene.fireUses ?? 1;
  let slow = false;
  const brutal = has("brutal") && (scene.useBrutal ?? true);
  if (has("brutal")) {
    engaged.add("brutal");
    ask("forgo Advantage for Brutal Strike (Hamstring Blow)?", brutal);
  }
  const die = scene.die ?? (scene.defense === "survive" ? 14 : 8);
  if (has("aura")) ask("attack (disadvantage)", [die, 16]);
  else if ((has("brutal") && !brutal) || has("sneak"))
    ask("attack (advantage)", [die, 2]);
  else ask("attack", [die]);

  // The fixture's noncritical rolls use a +8 bonus and AC 15.
  const stoodInitially = die + 8 >= 15;
  const shielded =
    stoodInitially &&
    has("shield") &&
    (scene.defense ?? "decline") !== "decline";
  if (stoodInitially && has("shield")) {
    engaged.add("shield");
    ask("Shield?", shielded);
  }
  const hit = stoodInitially && (!shielded || die + 8 >= 20);

  function failedSaveResponse() {
    prone = true;
    if (scene.ready === undefined) return;
    engaged.add("readyRay");
    rayReleased = scene.ready !== "decline";
    ask("readied Ray after failed save?", rayReleased);
    if (!rayReleased) return;
    ask("Ray attack", [scene.ready === "hit" ? 18 : 6]);
    if (scene.ready === "hit") {
      ask("Ray damage Ray of Frost", [4]);
      losses["swing Ray"] = 4;
    }
  }

  function damage() {
    const sneak = has("sneak") && !sneakSpent && (scene.useSneak ?? true);
    const burn = has("burn") && fireUses > 0 && (scene.useBurn ?? true);
    const trip = sneak && has("trip") && (scene.useTrip ?? true);
    for (const id of registration) {
      if (id === "sneak" && !sneakSpent) {
        engaged.add("sneak");
        ask("Sneak Attack?", sneak);
      }
      if (id === "burn" && fireUses > 0) {
        engaged.add("burn");
        ask("Fire's Burn?", burn);
      }
    }
    if (sneak && has("trip")) {
      engaged.add("trip");
      ask("Trip?", trip);
    }

    diceSources.weapon = [4];
    if (brutal) diceSources["Brutal Strike"] = [5];
    for (const id of registration) {
      if (id === "sneak" && sneak)
        diceSources["Sneak Attack"] = trip ? [5, 3] : [5, 3, 1];
      if (id === "burn" && burn) diceSources["Fire's Burn"] = [7];
    }
    for (const [name, dice] of Object.entries(diceSources))
      ask(`damage ${name}`, dice);
    // The shared Hit Point primitive caps actual loss to the defender's HP.
    const amount = Object.values(diceSources)
      .flat()
      .reduce((a, b) => a + b);
    losses.swing = Math.min(22, amount);
    sneakSpent ||= sneak;
    fireUses -= Number(burn);
    slow = brutal;
    if (trip) {
      ask("Trip Dexterity DC 15 fails?", scene.fails ?? true);
      if (scene.fails ?? true) failedSaveResponse();
    }
    for (const id of registration) {
      if (id === "aura") {
        engaged.add("aura");
        auraEnded = scene.auraEnds ?? true;
        ask("Concentration DC 10 at Advantage fails?", auraEnded);
      }
      if (id === "rebuke" && !shielded && losses.swing < 22) {
        engaged.add("rebuke");
        rebuked = scene.useRebuke ?? true;
        ask("Hellish Rebuke?", rebuked);
        if (!rebuked) continue;
        ask("Hellish Rebuke save succeeds", true);
        ask("Hellish Rebuke damage", [4, 6]);
        losses["swing Hellish Rebuke"] = 5;
      }
    }
  }

  function otherItem(id: "topple" | "aura") {
    engaged.add(id);
    if (id === "aura") {
      blinded = scene.auraBlinds ?? true;
      ask("Holy Aura Constitution DC 17 fails?", blinded);
      return;
    }
    const choose = scene.useTopple ?? true;
    ask("Topple?", choose);
    if (!choose) return;
    ask("Topple Constitution DC 16 fails?", scene.fails ?? true);
    if (scene.fails ?? true) failedSaveResponse();
  }

  const extraItems = registration.filter(
    (id) => id === "topple" || id === "aura",
  );
  if (hit && extraItems.length === 2) {
    const choices = ["damage", ...extraItems] as const;
    const order = scene.order ?? [0, 1, 2];
    const labels = { damage: "damage", topple: "Topple", aura: "Holy Aura" };
    const index = choices.map((id, i) => `${i}: ${labels[id]}`).join(", ");
    ask(`order hit consequences (${index})`, order);
    for (const i of order) {
      const item = choices[i];
      if (item === "damage") damage();
      else otherItem(item);
    }
  } else if (hit && extraItems.length === 1) {
    const first = scene.damageFirst ?? true;
    ask("damage first?", first);
    if (!first) otherItem(extraItems[0]);
    damage();
    if (first) otherItem(extraItems[0]);
  } else if (hit) {
    damage();
  }

  return {
    id: enrolled.toSorted().join("+"),
    owner: "ordered-hit",
    mechanics: enrolled,
    engaged: [...engaged],
    depth: rayReleased ? 2 : 1,
    registration,
    world: initial,
    questions,
    rules,
    execute: () =>
      resolveAttack(swing, rules, (_hit, rolled) =>
        Object.fromEntries(rolled.map(({ name, dice }) => [name, dice])),
      ),
    known: "three orderable consequences",
    verify(after, result, equal) {
      equal("damage sources", result, hit ? diceSources : undefined);
      equal("actual HP losses", after.losses, losses);
      equal("target HP", after.creatures.target.hp, 22 - (losses.swing ?? 0));
      equal(
        "striker HP",
        after.creatures.striker.hp,
        22 - (losses["swing Ray"] ?? 0) - (losses["swing Hellish Rebuke"] ?? 0),
      );
      equal("Prone", !!after.creatures.target.prone, prone);
      equal("Blinded", !!after.creatures.striker.blinded, blinded);
      equal(
        "Hamstring Speed penalty",
        after.creatures.target.hamstringSpeedReduction,
        slow ? 15 : undefined,
      );
      equal("target AC", after.creatures.target.ac, shielded ? 20 : 15);
      equal(
        "target Reaction and slot",
        [after.creatures.target.reaction, after.creatures.target.slot],
        [!shielded && !rebuked, !shielded && !rebuked],
      );
      equal(
        "readying ally's Reaction",
        after.creatures.ally.reaction,
        scene.ready !== undefined && !rayReleased,
      );
      equal(
        "remaining Fire's Burn uses",
        after.creatures.striker.fireBurnUses,
        fireUses,
      );
      equal("Sneak Attack turn", after.sneakUsed, sneakSpent ? 1 : undefined);
      equal(
        "active Aura",
        after.creatures.target.aura,
        auraEnded ? undefined : aura,
      );
    },
  };
}

const healQuestion: Question = ["Healing dice", [3, 2]];
const damageQuestion: Question = [
  "Spike Growth dice for one 5-foot segment",
  [2, 2],
];
const spike = { id: "spikes", source: "ally", target: "target" };

export function primitiveCase(
  withSpikes: boolean,
  withHealing: boolean,
  wounded: number,
): Scenario {
  const initial = world();
  const targetHp = 22 - wounded;
  const loss = withSpikes ? Math.min(targetHp, 4) : 0;
  const beforeHealing = targetHp - loss;
  const gained = withHealing ? Math.min(7, 22 - beforeHealing) : 0;
  const active: Mechanic[] = [];
  if (withSpikes) active.push("spikeDamage");
  if (withHealing) active.push("heal");
  const questions = [
    ...(withSpikes ? [damageQuestion] : []),
    ...(withHealing ? [healQuestion] : []),
  ];
  return {
    id: active.join("+"),
    owner: "fixture primitives",
    mechanics: active,
    engaged: active,
    registration: [],
    world: {
      ...initial,
      creatures: {
        ...initial.creatures,
        target: { ...initial.creatures.target, hp: targetHp },
      },
    },
    questions,
    *execute() {
      const [piercing1, piercing2] = withSpikes
        ? yield* roll(damageQuestion[0], 2, 4)
        : [0, 0];
      const actualLoss = withSpikes
        ? (yield* applyDamage({ ...spike, amount: piercing1 + piercing2 }))
            .hpLoss
        : 0;
      const [healing1, healing2] = withHealing
        ? yield* roll(healQuestion[0], 2, 8)
        : [0, 0];
      const actualGain = withHealing
        ? yield* heal("target", healing1 + healing2 + 2)
        : 0;
      return { actualLoss, actualGain };
    },
    verify(after, result, equal) {
      equal("actual loss and healing", result, {
        actualLoss: loss,
        actualGain: gained,
      });
      equal(
        "HP after movement damage and healing",
        after.creatures.target.hp,
        beforeHealing + gained,
      );
      equal(
        "published losses",
        after.losses,
        withSpikes ? { spikes: loss } : {},
      );
    },
  };
}

export function siphonCase(withShield: boolean, block: boolean): Scenario {
  const initial = world();
  const wound = {
    ...initial,
    creatures: { ...initial.creatures, striker: { ...fullHealth, hp: 16 } },
  };
  const touch: Attack = {
    ...attack,
    id: "touch",
    baseDamage: { name: "Necrotic", dice: { count: 3, sides: 6 } },
  };
  const blocked = withShield && block;
  const questions: Question[] = [["touch attack", [8]]];
  if (withShield) questions.push(["touch Shield?", block]);
  if (!blocked) questions.push(["touch damage Necrotic", [3, 4, 4]]);
  return {
    id: withShield ? "attack+siphon+shield" : "attack+siphon",
    owner: "ordered-hit",
    mechanics: withShield
      ? ["attack", "shield", "siphon"]
      : ["attack", "siphon"],
    engaged: [
      "attack",
      ...(withShield ? ["shield" as const] : []),
      ...(!blocked ? ["siphon" as const] : []),
    ],
    registration: withShield ? ["shield"] : [],
    world: wound,
    questions,
    *execute() {
      const dice = yield* resolveAttack(
        touch,
        withShield ? [shield] : [],
        (_hit, rolled) => rolled[0].dice,
      );
      if (dice) {
        // Fixture target has enough HP and no defenses beyond the offered Shield.
        yield* heal("striker", roundDown(dice.reduce((a, b) => a + b) / 2));
      }
    },
    verify(after, _result, equal) {
      equal(
        "siphoning strike recorded once",
        after.losses,
        blocked ? {} : { touch: 11 },
      );
      equal("striker healing", after.creatures.striker.hp, blocked ? 16 : 21);
      equal("target HP", after.creatures.target.hp, blocked ? 22 : 11);
      equal(
        "target Reaction and slot",
        [after.creatures.target.reaction, after.creatures.target.slot],
        [!blocked, !blocked],
      );
    },
  };
}

export function replacementCase(replace: boolean): Scenario {
  const initial = world();
  const aura = { id: "Aura I", dc: 17 };
  const replacement = { ...aura, id: "Aura II" };
  const prompt = "Install an identical replacement effect?";
  return {
    id: "replacement",
    owner: "fixture primitives",
    mechanics: ["replacement"],
    engaged: ["replacement"],
    registration: [],
    world: {
      ...initial,
      creatures: {
        ...initial.creatures,
        target: { ...initial.creatures.target, aura },
      },
    },
    questions: [[prompt, replace]],
    *execute() {
      if (yield* yesNo(prompt)) {
        // Synthetic child procedure: fixture's existing effect field and update operation.
        yield* update("target", (current) => ({
          ...current,
          aura: replacement,
        }));
      }
      yield* endAura("target", aura.id);
    },
    verify(after, _result, equal) {
      equal(
        "effect after cleanup of Aura I",
        after.creatures.target.aura,
        replace ? replacement : undefined,
      );
      equal(
        "unrelated actors unchanged",
        after.creatures.ally,
        initial.creatures.ally,
      );
    },
  };
}

export function observerCase(withRebuke: boolean, accept: boolean): Scenario {
  const seen: unknown[] = [];
  const observer: Rules = {
    *damageTaken({ source, target, amount, hpLoss, hit }) {
      seen.push({
        source,
        target,
        amount,
        hpLoss,
        hit: hit?.attack.id,
      });
    },
  };
  const rules = withRebuke ? [observer, attackRules.rebuke] : [observer];
  const expected: Question[] = [
    ["swing attack", [8]],
    ["swing damage weapon", [4]],
  ];
  if (withRebuke) expected.push(["swing Hellish Rebuke?", accept]);
  if (withRebuke && accept) {
    expected.push(
      ["swing Hellish Rebuke save succeeds", true],
      ["swing Hellish Rebuke damage", [10, 10]],
    );
  }
  return {
    id: withRebuke ? "attack+observer+rebuke" : "attack+observer",
    owner: "ordered-hit",
    mechanics: withRebuke
      ? ["attack", "observer", "rebuke"]
      : ["attack", "observer"],
    engaged: withRebuke
      ? ["attack", "observer", "rebuke"]
      : ["attack", "observer"],
    registration: withRebuke ? ["observer", "rebuke"] : ["observer"],
    world: world(),
    questions: expected,
    rules,
    execute: () => {
      seen.length = 0;
      return resolveAttack(attack, [], () => undefined);
    },
    verify(after, _result, equal) {
      const didRebuke = withRebuke && accept;
      equal(
        "actual HP losses",
        after.losses,
        didRebuke ? { swing: 4, "swing Hellish Rebuke": 10 } : { swing: 4 },
      );
      const expectedObservations = [
        {
          source: "striker",
          target: "target",
          amount: 4,
          hpLoss: 4,
          hit: "swing",
        },
      ];
      equal(
        "damage observed",
        seen,
        didRebuke
          ? [
              ...expectedObservations,
              {
                source: "target",
                target: "striker",
                amount: 10,
                hpLoss: 10,
                hit: undefined,
              },
            ]
          : expectedObservations,
      );
    },
  };
}

export function replayedSpark(distinct: boolean): Scenario {
  const sparkle = {
    id: "Spark",
    source: "striker",
    target: "target",
    amount: 4,
  };
  const first = admit(openBattle(world()), applyDamage(sparkle));
  const revisited = revisit(
    JSON.parse(JSON.stringify(first.battle)),
    first.admission,
    applyDamage({ ...sparkle, id: "Spark renamed" }),
  );
  const ray: Attack = {
    ...attack,
    id: "ray",
    baseDamage: { name: "Ray", dice: { count: 1, sides: 8 } },
  };
  return {
    id: distinct ? "admission+attack" : "admission",
    owner: distinct ? "ordered-hit" : "fixture primitives",
    mechanics: distinct ? ["admission", "attack"] : ["admission"],
    engaged: distinct ? ["attack"] : ["admission"],
    registration: [],
    world: revisited.battle.world,
    questions: distinct
      ? [
          ["ray attack", [8]],
          ["ray damage Ray", [4]],
        ]
      : [],
    *execute() {
      if (distinct) yield* resolveAttack(ray, [], () => undefined);
    },
    verify(after, _result, equal) {
      equal(
        "initial Spark HP loss",
        first.battle.world.creatures.target.hp,
        18,
      );
      if (distinct) {
        equal(
          "second independently invoked Ray",
          after.creatures.target.hp,
          14,
        );
        equal("independent losses", after.losses, { Spark: 4, ray: 4 });
      } else {
        equal(
          "author rename repeats damage after reload",
          after.creatures.target.hp,
          18,
        );
      }
      equal("revisited Spark", revisited.kind, "settled");
    },
  };
}

export function spikeReceiptCase(): Scenario {
  const initial = world();
  const active: Mechanic[] = ["spikeDamage", "observer"];
  const seen: DamageResult[] = [];
  const observer: Rules = {
    *damageTaken(result) {
      seen.push(result);
    },
  };
  return {
    id: active.toSorted().join("+"),
    owner: "fixture primitives",
    mechanics: active,
    engaged: active,
    registration: ["observer"],
    world: {
      ...initial,
      creatures: {
        ...initial.creatures,
        target: { ...initial.creatures.target, hp: 3 },
      },
    },
    questions: [damageQuestion],
    rules: [observer],
    *execute() {
      seen.length = 0;
      const [first, second] = yield* roll(damageQuestion[0], 2, 4);
      return yield* applyDamage({ ...spike, amount: first + second });
    },
    verify(after, result, equal) {
      equal("Spike Growth applied 4 damage and removed 3 HP", after.losses, {
        spikes: 3,
      });
      equal(
        "Spike Growth reduced target to 0 HP",
        after.creatures.target.hp,
        0,
      );
      equal("Spike Growth damage result", result, {
        ...spike,
        amount: 4,
        hpLoss: 3,
      });
      equal("Spike Growth damage observed", seen, [result]);
    },
  };
}
