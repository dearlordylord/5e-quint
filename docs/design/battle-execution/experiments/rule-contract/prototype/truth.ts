// What is true now. Every reader of a gift, a change, a condition or a pattern
// comes here, so a rule means the same wherever it is read.
import { text } from "./identity";
import type { Path } from "./identity";
import type {
  Condition,
  EventKind,
  Given,
  Operation,
  Pattern,
  Ref,
  Rule,
  Spell,
  Statement,
  Who,
} from "./schema";
import type {
  Added,
  ConcentrationReading,
  Fact,
  Id,
  Instance,
  Mode,
  Weapon,
  World,
} from "./world";

export type Table = Readonly<{
  world: World;
  rules: ReadonlyMap<string, Rule>;
  reading: ConcentrationReading;
  tell: (fact: Fact) => void;
}> & {
  /** A digest of the world this action began in and every accepted answer. */
  history: string;
};
export type People = Partial<Record<Ref, readonly Id[]>>;
export type Event = Readonly<{
  path: Path;
  kind: EventKind;
  /** A spell and a fall can concern several creatures at once. */
  who: People;
  many?: Ref;
  /** The attack or the fall it is part of, by id. */
  happening?: string;
  /** The item that is used in the attack. */
  weapon?: string;
  spell?: string;
  amount?: number;
  /** The damage that was taken, by id. */
  damage?: string;
}>;

export const roundDown = Math.floor;
export const sum = (numbers: readonly number[]) =>
  numbers.reduce((a, b) => a + b, 0);

export const ruleOf = ({ rules }: Table, { rule }: Instance) =>
  rules.get(rule)!;
export function statementsOf(
  table: Table,
  instance: Instance,
): readonly Statement[] {
  const place = instance.at
    .split("/")
    .slice(1)
    .reduce((at: any, key) => at?.[key], ruleOf(table, instance));
  if (!place?.statements) throw new Error(`${instance.id} begins nowhere`);
  return place.statements;
}
export const isOver = ({ world }: Table, instance: Instance) =>
  !world.rules.includes(instance);

/**
 * "The effects of the same spell cast multiple times don't combine", and "the
 * most recent effect applies if the castings are equally potent" (spells.md:254).
 * What a casting begins never depends on its slot here, so all are equally potent.
 */
export function isOutdone(table: Table, instance: Instance): boolean {
  if (instance.at === "" || !ruleOf(table, instance).spell) return false;
  const castingOf = ({ casting, id }: Instance) => casting ?? id;
  const isLater = (one: Instance) =>
    (one.since ?? 0) === (instance.since ?? 0)
      ? one.id > instance.id
      : (one.since ?? 0) > (instance.since ?? 0);
  return table.world.rules.some(
    (one) =>
      one.rule === instance.rule &&
      one.at !== "" &&
      one.on === instance.on &&
      castingOf(one) !== castingOf(instance) &&
      isLater(one),
  );
}

type Clause<S extends Statement> = Readonly<{
  instance: Instance;
  statement: S;
  index: number;
}>;
/**
 * The gifts and changes that this creature has now. What was begun for one
 * attack or fall is there only for that one.
 */
export function inForce(
  table: Table,
  creature: Id,
  happening?: string,
): readonly Clause<Extract<Statement, { kind: "give" | "change" }>>[] {
  return table.world.rules
    .filter(({ on }) => on === creature)
    .flatMap((instance) => {
      const { until } = instance;
      if (until && "happening" in until && until.happening !== happening)
        return [];
      if (isOutdone(table, instance)) return [];
      const who = peopleOf(instance);
      return statementsOf(table, instance).flatMap((statement, index) =>
        (statement.kind === "give" || statement.kind === "change") &&
        (statement.while ?? []).every((one) => holds(table, one, who))
          ? [{ instance, statement, index }]
          : [],
      );
    });
}
type GiftOf<K extends Given["kind"]> = Extract<Given, { kind: K }>;
export const gifts = <K extends Given["kind"]>(
  table: Table,
  creature: Id,
  kind: K,
  happening?: string,
) =>
  inForce(table, creature, happening).flatMap(
    ({ instance, statement, index }) =>
      statement.kind === "give" && statement.effect.kind === kind
        ? [{ instance, index, effect: statement.effect as GiftOf<K> }]
        : [],
  );

export const armorClass = (table: Table, id: Id, happening?: string) =>
  table.world.creatures[id].ac +
  sum(gifts(table, id, "modify_ac", happening).map((one) => one.effect.bonus));
export const savingThrowBonuses = (table: Table, id: Id): readonly Added[] =>
  gifts(table, id, "modify_saving_throws").map(({ instance, effect }) => ({
    from: ruleOf(table, instance).name,
    amount: effect.bonus,
  }));
export const isParalyzed = (table: Table, id: Id) =>
  gifts(table, id, "condition").length > 0;
export const isUnconscious = ({ world }: Table, id: Id) =>
  world.creatures[id].hp === 0 || world.creatures[id].knockedOut;
/** Paralyzed or Unconscious. Both are also Incapacitated, with a Speed of 0. */
export const isHelpless = (table: Table, id: Id) =>
  isUnconscious(table, id) || isParalyzed(table, id);
export const isIncapacitated = isHelpless;
export const speed = (table: Table, id: Id) =>
  isHelpless(table, id) || gifts(table, id, "no_speed").length > 0
    ? 0
    : table.world.creatures[id].speed;

export function apart(
  [x, y]: readonly [number, number],
  [toX, toY]: readonly [number, number],
) {
  return Math.max(Math.abs(x - toX), Math.abs(y - toY));
}
export const distance = ({ world }: Table, one: Id, other: Id) =>
  apart(world.creatures[one].at, world.creatures[other].at);

export function rollMode(
  table: Table,
  attacker: Id,
  target: Id,
  happening: string,
): Mode {
  const { creatures } = table.world;
  const near = distance(table, attacker, target) <= 5;
  const prone = isUnconscious(table, target) || creatures[target].prone;
  const helps =
    isHelpless(table, target) ||
    (prone && near) ||
    creatures[target].cannotSee.includes(attacker) ||
    gifts(table, attacker, "advantage", happening).length > 0;
  const hinders =
    (prone && !near) ||
    creatures[attacker].prone ||
    creatures[attacker].cannotSee.includes(target);
  if (helps === hinders) return "normal";
  return helps ? "advantage" : "disadvantage";
}

// ---- Conditions and patterns ----

export const peopleOf = ({ on, source }: Instance): People => ({
  me: [on],
  ...(source === undefined ? {} : { source: [source] }),
});

/** A condition is about one creature in each place. Nobody meets none. */
export function holds(
  table: Table,
  condition: Condition,
  who: People,
): boolean {
  const { creatures } = table.world;
  const people = (...refs: readonly Ref[]) => {
    const ids = refs.map((ref) => who[ref]?.[0]);
    return ids.every((id) => id !== undefined) ? (ids as Id[]) : undefined;
  };
  switch (condition.kind) {
    case "sees": {
      const pair = people(condition.who, condition.whom);
      return !!pair && !creatures[pair[0]].cannotSee.includes(pair[1]);
    }
    case "within_feet":
    case "beyond_feet": {
      const pair = people(condition.from, condition.to);
      if (!pair) return false;
      const isNear = distance(table, pair[0], pair[1]) <= condition.feet;
      return condition.kind === "within_feet" ? isNear : !isNear;
    }
    case "at_0_hit_points":
    case "is_humanoid":
    case "is_large_or_smaller": {
      const one = people(condition.who);
      if (!one) return false;
      const { hp, humanoid, size } = creatures[one[0]];
      return condition.kind === "at_0_hit_points"
        ? hp === 0
        : condition.kind === "is_humanoid"
          ? humanoid
          : size === "large_or_smaller";
    }
  }
}

/** The event with one creature in every place, once for each it concerns. */
const oneByOne = ({ who, many }: Event): readonly People[] => {
  const all = many ? (who[many] ?? []) : [];
  return many && all.length > 0
    ? all.map((id) => ({ ...who, [many]: [id] }))
    : [who];
};

/** Whom the event concerns in the sense of this pattern, or nobody. */
export function concerned(
  table: Table,
  pattern: Pattern,
  event: Event,
  instance: Instance,
  conditions: readonly Condition[] = [],
): People | undefined {
  if (
    pattern.kind !== event.kind ||
    !isSameThing(table, pattern, event, instance)
  )
    return undefined;
  const accepts = (who: Who, id: Id | undefined) =>
    who === "anyone" ||
    (who === "another"
      ? id !== undefined && id !== instance.on
      : id !== undefined &&
        id === (who === "me" ? instance.on : instance.source));
  const own = peopleOf(instance);
  const those = oneByOne(event).filter((who) =>
    Object.entries(pattern)
      .filter(([role]) => role in event.who)
      .every(([role, one]) => accepts(one as Who, who[role as Ref]?.[0])),
  );
  const left = those
    .map((who) => ({ ...who, ...own }))
    .filter((who) => conditions.every((one) => holds(table, one, who)));
  if (left.length === 0) return undefined;
  const { many } = event;
  return many
    ? { ...event.who, ...own, [many]: left.flatMap((who) => who[many] ?? []) }
    : left[0];
}

/** The weapon and the spell of a pattern. */
function isSameThing(
  { world }: Table,
  pattern: Pattern,
  event: Event,
  instance: Instance,
): boolean {
  if (pattern.kind === "spell_cast")
    return isSpell(pattern.spell, event.spell!, instance);
  if (!("weapon" in pattern) || pattern.weapon === "any") return true;
  const { weapon } = pattern;
  if (weapon === "this_item") return event.weapon === instance.item;
  if (weapon.but && event.weapon === instance.item) return false;
  const used: Weapon =
    world.creatures[event.who.attacker![0]].weapons[event.weapon!];
  return weapon.is === "melee" ? used.melee : used.light === true;
}
export const isSpell = (spell: Spell, cast: string, { rule }: Instance) =>
  spell === "any" || cast === (spell === "this_spell" ? rule : spell.id);

// ---- What an operation would do ----

/** Every operation in these, also inside a save or a choice. */
export function everyOperation(
  operations: readonly Operation[],
): readonly Operation[] {
  return operations.flatMap((one) => [
    one,
    ...(one.kind === "save"
      ? everyOperation([
          ...one.onFail,
          ...(one.onSuccess === "half_damage" ? [] : one.onSuccess),
        ])
      : one.kind === "choose"
        ? everyOperation(one.options.flatMap((option) => option.do))
        : []),
  ]);
}
export const onlyEndsItself = (operations: readonly Operation[]): boolean =>
  everyOperation(operations).every(
    ({ kind }) => kind === "end_this" || kind === "save",
  );
/** Giving somebody a choice for later changes nothing until it is taken. */
export const onlyGivesOptions = (operations: readonly Operation[]): boolean =>
  operations.every(
    (one) =>
      one.kind === "begin" &&
      one.statements.every(
        (statement) =>
          statement.kind === "give" && statement.effect.kind === "option",
      ),
  );

/** The name of an amount that something reads and something else can change. */
export const amountName = (
  amount: "damage_taken" | "damage_dice",
  happening: string,
  creature: Id,
) => text([amount, happening, creature]);
/**
 * The amounts of this attack that these operations can change. What lasts
 * longer than the attack is no change to this attack in particular.
 */
export const amountsChanged = (
  operations: readonly Operation[],
  who: People,
  happening: string,
): readonly string[] =>
  everyOperation(operations).flatMap((one) => {
    if (one.kind !== "begin" || one.lasts.kind !== "this_attack") return [];
    const { on, statements } = one;
    const creatures = who[typeof on === "string" ? on : on.some] ?? [];
    return statements.flatMap((statement) => {
      const amount =
        statement.kind === "change"
          ? statement.amount
          : statement.kind === "give" && statement.effect.kind === "resistance"
            ? "damage_taken"
            : undefined;
      return amount
        ? creatures.map((id) => amountName(amount, happening, id))
        : [];
    });
  });
