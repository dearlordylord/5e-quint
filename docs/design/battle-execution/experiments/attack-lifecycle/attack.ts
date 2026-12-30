// The attack contract and the Core procedures that honour it. Hit Points,
// death, dice checks and questions stay with the ordered-hit fixture Core.
import { isDeepStrictEqual } from "node:util";
import {
  combineD20TestRollMode,
  D20TestRollModeSourcesMonoid,
  mechanicalD20TestRollModeSources,
} from "../../../../../packages/battle-runtime/src/d20-test-circumstance";
import * as fixture from "../ordered-hit/core";
import type { Dice, World } from "../ordered-hit/core";
import type { Fighter } from "./expectations";
import { resolveOrderedAttack } from "./kernel";
import type { OrderedHitItem } from "./kernel";

export type { Dice, World };
export type Query<A> = (world: World) => A;
type FixtureStep =
  fixture.Procedure<unknown> extends Generator<infer Step, unknown, unknown>
    ? Step
    : never;
class TableRules {}
type Step = FixtureStep | TableRules;
export type Procedure<A> = Generator<Step, A, unknown>;

// ---- What a rule author meets ----

/** A change that asks nothing. Use it as an answer, or run it with `yield*`. */
export class Change {
  constructor(
    readonly preview: (world: World) => World,
    readonly commit: () => fixture.Procedure<void>,
  ) {}
  [Symbol.iterator]() {
    return this.commit();
  }
}

type Effects = Omit<Fighter, "hp" | "maxHp" | "dead">;
type EffectChange = Partial<Effects>;
export function set(
  id: string,
  effects: EffectChange | ((now: Effects) => EffectChange),
) {
  const next = (now: Effects): Effects => ({
    ...now,
    ...(typeof effects === "function" ? effects(now) : effects),
  });
  return new Change(
    (world) =>
      fixture.changeCreature(world, id, {
        ...world.creatures[id],
        ...next(world.creatures[id]),
      }),
    () => fixture.update(id, next),
  );
}

export type DamageType = "Bludgeoning" | "Cold" | "Fire" | "Force" | "Slashing";
export type Cost = "reaction" | "bonusAction" | "slot";

// `may` is the rule text's "you can" and names the creature that decides.
// Without it the thing must happen. A `slot` makes the use a spell.
type Must = Readonly<{ may?: never; cost?: never; spend?: never }>;
type May = Readonly<{ may: string; cost?: readonly Cost[]; spend?: Change }>;
type Named = Readonly<{ name: string }>;
export type Use<A = void> = Named &
  (Must | May) &
  Readonly<{ effect: () => Procedure<A> }>;
/** What the rule does to this hit's damage. */
export type DamageUse = Named &
  (Must | May) &
  Readonly<{
    damage: Readonly<{
      adds?: Dice;
      type?: DamageType;
      pool?: symbol;
      forgoes?: Readonly<{ pool: symbol; count: number }>;
      rollsWeaponTwice?: true;
      treatsLowDiceAs?: number;
      then?: () => Procedure<void>;
    }>;
  }>;
/** Another attack. It always follows the damage. */
export type AttackUse = Named & May & Readonly<{ attack: Attack }>;
export type HitAnswer = Change | Use | DamageUse | AttackUse;

export type RollModifier = Named &
  Readonly<{ spent?: Change }> &
  (
    | Readonly<{ mode: "advantage" | "disadvantage" }>
    | Readonly<{ adds: Dice }>
    | Readonly<{ subtracts: Dice }>
  );
export type ForgoAdvantage = Named &
  May &
  Readonly<{ insteadOfAdvantage: (hit: AttackRoll) => Query<HitAnswer> }>;
export type Reroll = Named & May;
export type Defense = Readonly<{ resists: "all" | readonly DamageType[] }>;

export type Attack = Omit<fixture.Attack, "baseDamage" | "rollSources"> &
  Readonly<{
    baseDamage: Named & Readonly<{ dice: Dice; type?: DamageType }>;
    // What comes with this attack: its weapon's mastery, the feature that made
    // it. Every other rule is on the table.
    rules?: readonly Rules[];
  }>;
export type AttackRoll = Readonly<{
  attack: Attack;
  natural: number;
  total: number;
  hits: boolean;
}>;
export type RolledDice = Readonly<{
  roller: string;
  dice: readonly number[];
  sides: number;
}>;
export type Damage = fixture.DamageOccurrence &
  Readonly<{ hpLoss: number; hit?: AttackRoll }>;
/** The three deeds that end Sanctuary and Invisibility. */
export type Deed = Readonly<{
  kind: "attackRoll" | "spell" | "damage";
  by: string;
}>;

type Steps = {
  modifier: [Attack, RollModifier | ForgoAdvantage];
  rolled: [RolledDice, Reroll];
  contest: [AttackRoll, Use<number | void>];
  hit: [AttackRoll, HitAnswer];
  miss: [AttackRoll, Use];
  damaged: [Damage, Change | Use];
  did: [Deed, Change];
  defense: [Readonly<{ target: string }>, Defense];
};
export type Rules = {
  readonly [Name in keyof Steps]?: (
    fact: Steps[Name][0],
  ) => Query<Steps[Name][1] | undefined>;
};

export function read<A>(query: Query<A>): Procedure<A> {
  return fixture.read(query);
}
export function fighter(id: string) {
  return read((world): Fighter => world.creatures[id]);
}

// ---- What only Core knows ----

type Answer<Name extends keyof Steps> = Readonly<{
  rule: Rules;
  answer: Steps[Name][1];
}>;

function canTake({ may, cost = [] }: Must | May): Query<boolean> {
  return ({ creatures }) => {
    if (may === undefined) return true;
    const creature: Fighter = creatures[may];
    if (creature.dead) return false;
    return cost.length === 0
      ? true
      : creature.hp > 0 && cost.every((name) => creature[name]);
  };
}

function* answers<Name extends keyof Steps>(
  step: Name,
  fact: Steps[Name][0],
  own: readonly Rules[] = [],
): Procedure<readonly Answer<Name>[]> {
  const rules = [...own, ...((yield new TableRules()) as readonly Rules[])];
  const given = yield* read((world) =>
    rules.flatMap((rule): Answer<Name>[] => {
      const answer = rule[step]?.(fact)(world);
      if (answer === undefined) return [];
      if ("may" in answer && !canTake(answer)(world)) return [];
      return [{ rule, answer }];
    }),
  );
  // Sorting only fixes how a list is shown. No rule reads the position.
  return given.toSorted((one, other) =>
    shownName(one.answer) < shownName(other.answer) ? -1 : 1,
  );
}

function shownName(answer: Steps[keyof Steps][1]) {
  return "name" in answer ? answer.name : "";
}

/** Changes due at one moment. Nothing can come between them. */
function* together(changes: readonly Change[]): Procedure<void> {
  const conflict = yield* read((world) => {
    const outcome = (order: readonly Change[]) =>
      order.reduce((now, change) => change.preview(now), world);
    return !isDeepStrictEqual(outcome(changes), outcome(changes.toReversed()));
  });
  if (conflict) throw new Error("Two changes at one moment conflict.");
  for (const change of changes) yield* change;
}

function* deeds(deed: Deed): Procedure<readonly Change[]> {
  return (yield* answers("did", deed)).map(({ answer }) => answer);
}

function* accepts(
  prompt: string,
  { may, cost = [], spend }: Must | May,
): Procedure<boolean> {
  if (may === undefined) return true;
  if (!(yield* read(canTake({ may, cost })))) return false;
  if (!(yield* fixture.yesNo(prompt))) return false;
  yield* pay({ may, cost, spend });
  return true;
}

function* pay({ may, cost = [], spend }: May): Procedure<void> {
  if (cost.length > 0)
    yield* set(may, Object.fromEntries(cost.map((name) => [name, false])));
  if (spend) yield* spend;
  if (cost.includes("slot"))
    yield* together(yield* deeds({ kind: "spell", by: may }));
}

/** The creature whose turn it is orders what is due at the same time. */
function* turnOrder<Item extends Named>(
  prompt: string,
  items: readonly Item[],
): Procedure<readonly Item[]> {
  if (items.length < 2) return items;
  const order = yield* fixture.ask(
    `${prompt} (${listed(items.map(({ name }) => name))})`,
    (answer): answer is readonly number[] =>
      Array.isArray(answer) &&
      isDeepStrictEqual(answer.toSorted(), [...items.keys()]),
  );
  return order.map((index) => items[index]);
}

/** Resolves uses that are due at the same time, each against the current world. */
function* settle(id: string, due: readonly Use[]): Procedure<void> {
  const open = yield* read((world) => due.filter((use) => canTake(use)(world)));
  for (const use of yield* turnOrder(`${id} order responses`, open)) {
    if (yield* accepts(`${id} ${use.name}?`, use)) yield* use.effect();
  }
}

function listed(names: readonly string[]) {
  return names.map((name, index) => `${index}: ${name}`).join(", ");
}

const sum = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);

function* rollDice(
  id: string,
  roller: string,
  { count, sides }: Dice,
  label: string,
  prompt = label,
): Procedure<readonly number[]> {
  let dice: readonly number[] = yield* fixture.roll(
    `${id} ${prompt}`,
    count,
    sides,
  );
  const declined = new Set<Rules>();
  for (;;) {
    const open = (yield* answers("rolled", { roller, dice, sides })).filter(
      ({ rule }) => !declined.has(rule),
    );
    if (open.length === 0) return dice;
    const [{ rule, answer }] = open;
    const question = `${id} ${answer.name} on the ${label}?`;
    const chosen =
      count === 1
        ? (yield* fixture.yesNo(question))
          ? 0
          : false
        : yield* fixture.ask(
            question,
            (reply): reply is number | false =>
              reply === false ||
              (typeof reply === "number" && dice[reply] !== undefined),
          );
    if (chosen === false) {
      declined.add(rule);
      continue;
    }
    yield* pay(answer);
    const [again] = yield* fixture.roll(`${id} ${label} reroll`, 1, sides);
    dice = dice.with(chosen, again);
    // A new roll. Whoever left the old one alone may answer this one.
    declined.clear();
  }
}

type Rolled = Readonly<{
  natural: number;
  total: number;
  chosen: readonly Rules[];
}>;

function* rollAttack(attack: Attack): Procedure<Rolled> {
  const { id, attacker, bonus } = attack;
  const modifiers = (yield* answers("modifier", attack, attack.rules)).map(
    ({ answer }) => answer,
  );
  let mode = combineD20TestRollMode(
    D20TestRollModeSourcesMonoid.combineAll(
      modifiers.flatMap((modifier) =>
        "mode" in modifier
          ? [mechanicalD20TestRollModeSources(modifier.mode)]
          : [],
      ),
    ),
  );
  const chosen: Rules[] = [];
  for (const modifier of modifiers) {
    if (!("insteadOfAdvantage" in modifier) || mode !== "advantage") continue;
    const prompt = `${id} forgo Advantage for ${modifier.name}?`;
    if (!(yield* accepts(prompt, modifier))) continue;
    mode = "normal";
    chosen.push({ hit: modifier.insteadOfAdvantage });
  }
  const dice = yield* rollDice(
    id,
    attacker,
    { count: mode === "normal" ? 1 : 2, sides: 20 },
    "d20",
    `attack${mode === "normal" ? "" : ` (${mode})`}`,
  );
  const natural =
    mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
  yield* together([
    ...modifiers.flatMap((modifier) =>
      "spent" in modifier && modifier.spent ? [modifier.spent] : [],
    ),
    ...(yield* deeds({ kind: "attackRoll", by: attacker })),
  ]);
  let total = natural + bonus;
  const bonuses = modifiers.flatMap((modifier) =>
    "adds" in modifier
      ? [{ name: modifier.name, dice: modifier.adds, sign: 1 }]
      : [],
  );
  const penalties = modifiers.flatMap((modifier) =>
    "subtracts" in modifier
      ? [{ name: modifier.name, dice: modifier.subtracts, sign: -1 }]
      : [],
  );
  for (const group of [bonuses, penalties]) {
    for (const added of yield* turnOrder(`${id} order added dice`, group)) {
      const label = `${added.name} d${added.dice.sides}`;
      total +=
        added.sign * sum(yield* rollDice(id, attacker, added.dice, label));
    }
  }
  return { natural, total, chosen };
}

export type HitResult = Readonly<{
  dice: Readonly<Record<string, readonly number[]>>;
}>;

export function* resolveAttack(
  attack: Attack,
): Procedure<HitResult | undefined> {
  const { id, attacker, target, rules: own } = attack;
  const rolledDice: Record<string, readonly number[]> = {};
  const fact = ({ natural, total }: Rolled, hits: boolean): AttackRoll => ({
    attack,
    natural,
    total,
    hits,
  });
  const answered = new Set<Rules>();
  let known: boolean | undefined;

  return yield* resolveOrderedAttack<Step, Rolled, HitResult | undefined>({
    roll: () => rollAttack(attack),
    *wouldHit({ natural, total }) {
      if (natural === 20) return true;
      if (natural === 1) return false;
      return yield* read(({ creatures }) => total >= creatures[target].ac);
    },
    *contest(roll, hits) {
      if (hits !== known) answered.clear();
      known = hits;
      const open = (yield* answers("contest", fact(roll, hits), own)).filter(
        ({ rule }) => !answered.has(rule),
      );
      if (open.length === 0) return undefined;
      const names = open.map(({ answer }) => answer.name);
      const first =
        open.length === 1
          ? 0
          : yield* fixture.ask(
              `${id} who responds first (${listed(names)})`,
              (reply): reply is number =>
                typeof reply === "number" && open[reply] !== undefined,
            );
      const { rule, answer } = open[first];
      answered.add(rule);
      if (!(yield* accepts(`${id} ${answer.name}?`, answer))) return roll;
      const added = (yield* answer.effect()) ?? 0;
      return { ...roll, total: roll.total + added };
    },
    *miss(roll) {
      const uses = (yield* answers("miss", fact(roll, false), own)).map(
        ({ answer }) => answer,
      );
      yield* settle(id, uses);
      return undefined;
    },
    *items(roll) {
      const hit = fact(roll, true);
      const given = (yield* answers("hit", hit, [
        ...(own ?? []),
        ...roll.chosen,
      ])).map(({ answer }) => answer);
      yield* together(given.filter((answer) => answer instanceof Change));
      const damage: OrderedHitItem<Step> = {
        name: "damage",
        *resolve() {
          const uses = given.filter((answer) => "damage" in answer);
          yield* rollHitDamage(hit, uses, rolledDice);
        },
      };
      const others = given.flatMap((answer): OrderedHitItem<Step>[] => {
        if ("effect" in answer)
          return [{ name: answer.name, resolve: () => atItsTurn(answer) }];
        if ("attack" in answer)
          return [
            {
              name: answer.name,
              follows: damage,
              resolve: () => attackAgain(id, answer),
            },
          ];
        return [];
      });
      return [damage, ...others];
    },
    *order(names, isLegal) {
      if (names.length === 2)
        return (yield* fixture.yesNo(`${id} damage first?`)) ? [0, 1] : [1, 0];
      return yield* fixture.ask(
        `${id} order hit consequences (${listed(names)})`,
        isLegal,
      );
    },
    *finish() {
      return { dice: rolledDice };
    },
  });

  // Ruling A88: a use whose owner or target is dead is skipped.
  function* atItsTurn(use: Use): Procedure<void> {
    const dead = yield* read(
      ({ creatures }) => creatures[attacker].dead || creatures[target].dead,
    );
    if (dead) return;
    if (yield* accepts(`${id} ${use.name}?`, use)) yield* use.effect();
  }
}

// Ruling A190: an attacker at 0 Hit Points begins no other attack.
function* attackAgain(id: string, use: AttackUse): Procedure<void> {
  const possible = yield* read(
    ({ creatures }) =>
      creatures[use.attack.attacker].hp > 0 &&
      !creatures[use.attack.target].dead,
  );
  if (!possible || !(yield* accepts(`${id} ${use.name}?`, use))) return;
  yield* resolveAttack(use.attack);
}

function* rollHitDamage(
  hit: AttackRoll,
  offered: readonly DamageUse[],
  rolledDice: Record<string, readonly number[]>,
): Procedure<void> {
  const { id, attacker, target, flatDamage, baseDamage } = hit.attack;
  const taken: DamageUse[] = [];
  const pools = new Map<symbol, number>();
  const reductions = offered.filter(({ damage }) => damage.forgoes);
  const others = offered.filter(({ damage }) => !damage.forgoes);
  for (const use of [...others, ...reductions]) {
    const { adds, pool, forgoes } = use.damage;
    const left = forgoes ? (pools.get(forgoes.pool) ?? 0) - forgoes.count : 0;
    if (left < 0) continue;
    if (!(yield* accepts(`${id} ${use.name}?`, use))) continue;
    taken.push(use);
    if (adds && pool) pools.set(pool, adds.count);
    if (forgoes) pools.set(forgoes.pool, left);
  }

  const least = Math.max(
    1,
    ...taken.map(({ damage }) => damage.treatsLowDiceAs ?? 1),
  );
  function* rollPool(name: string, { count, sides }: Dice) {
    if (count === 0) return [];
    // A Critical Hit rolls all of the attack's damage dice twice.
    const dice = { count: hit.natural === 20 ? count * 2 : count, sides };
    return yield* rollDice(id, attacker, dice, `damage ${name}`);
  }
  let weapon = yield* rollPool(baseDamage.name, baseDamage.dice);
  if (taken.some(({ damage }) => damage.rollsWeaponTwice)) {
    const again = yield* rollPool(`${baseDamage.name} again`, baseDamage.dice);
    if (yield* fixture.yesNo(`${id} use the second roll?`)) weapon = again;
  }
  const total = (dice: readonly number[]) =>
    sum(dice.map((die) => Math.max(least, die)));
  rolledDice[baseDamage.name] = weapon;
  const parts: DamagePart[] = [
    { type: baseDamage.type, amount: total(weapon) + flatDamage },
  ];
  for (const { name, damage } of taken) {
    if (!damage.adds) continue;
    const count = damage.pool ? pools.get(damage.pool)! : damage.adds.count;
    const dice = yield* rollPool(name, { ...damage.adds, count });
    rolledDice[name] = dice;
    parts.push({ type: damage.type ?? baseDamage.type, amount: total(dice) });
  }
  const consequences = taken.flatMap(({ name, damage }) =>
    damage.then ? [{ name, effect: damage.then }] : [],
  );
  yield* dealDamage(
    { id, source: attacker, target, parts },
    { hit, consequences },
  );
}

type DamagePart = Readonly<{ type?: DamageType; amount: number }>;

function resisted(parts: readonly DamagePart[], defenses: readonly Defense[]) {
  const byType = new Map<DamageType | undefined, number>();
  for (const { type, amount } of parts)
    byType.set(type, (byType.get(type) ?? 0) + amount);
  return sum(
    [...byType].map(([type, amount]) => {
      const halved = defenses.some(
        ({ resists }) =>
          resists === "all" || (type !== undefined && resists.includes(type)),
      );
      const dealt = Math.max(0, amount);
      return halved ? fixture.roundDown(dealt / 2) : dealt;
    }),
  );
}

export function* dealDamage(
  occurrence: Omit<fixture.DamageOccurrence, "amount"> &
    Readonly<{ parts: readonly DamagePart[] }>,
  attack?: Readonly<{ hit: AttackRoll; consequences: readonly Use[] }>,
): Procedure<void> {
  const { id, source, target, parts } = occurrence;
  const defenses = (yield* answers("defense", { target })).map(
    ({ answer }) => answer,
  );
  const amount = resisted(parts, defenses);
  const applied = yield* fixture.applyDamage({ id, source, target, amount });
  const damage: Damage = { ...applied, hit: attack?.hit };
  const responses =
    amount === 0
      ? []
      : (yield* answers("damaged", damage, attack?.hit.attack.rules)).map(
          ({ answer }) => answer,
        );
  if (amount > 0) {
    yield* together([
      ...responses.filter((answer) => answer instanceof Change),
      ...(yield* deeds({ kind: "damage", by: source })),
    ]);
  }
  // Ruling A90: what the damage roll itself brought comes before any response.
  // What damage requires comes next. A Reaction comes after its trigger.
  const uses = responses.filter((answer) => "effect" in answer);
  const isReaction = ({ cost }: Use) => cost?.includes("reaction") ?? false;
  for (const due of [
    attack?.consequences ?? [],
    uses.filter((use) => !isReaction(use)),
    uses.filter(isReaction),
  ]) {
    yield* settle(id, due);
  }
}

/** Runs a procedure on the unchanged fixture Core. */
export function run<A>(
  body: Procedure<A>,
  world: World,
  given: readonly unknown[],
  rules: readonly Rules[],
  observeQuestion?: (prompt: string, world: World, index: number) => void,
) {
  function* onFixture(): fixture.Procedure<A> {
    let step = body.next();
    while (!step.done) {
      step = body.next(
        step.value instanceof TableRules ? rules : yield step.value,
      );
    }
    return step.value;
  }
  return fixture.run(onFixture(), world, given, { observeQuestion });
}
