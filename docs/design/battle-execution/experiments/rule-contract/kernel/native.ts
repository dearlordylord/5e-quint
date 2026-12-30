// What the fake battle knows and does by itself. Nothing in this file has seen
// a rule or the kernel: it is given the battle's own record and no more.
import type { Condition } from "../prototype/schema";
import { apart, sum } from "../prototype/truth";
import type { Id, Instance, World } from "../prototype/world";
import type { Clause, People } from "./host";

/** What the battle keeps of a thing that was begun. */
export type Kept = Instance & {
  /** What is true meanwhile, in words that belong to no single rule. */
  states?: readonly Clause["statement"][];
};

export const distance = (world: World, one: Id, other: Id) =>
  apart(world.creatures[one].at, world.creatures[other].at);

export function holds(world: World, condition: Condition, who: People) {
  const { creatures } = world;
  const one = (ref: keyof People) => who[ref]?.[0];
  if (condition.kind === "sees") {
    const [from, to] = [one(condition.who), one(condition.whom)];
    if (from === undefined || to === undefined) return false;
    return !creatures[from].cannotSee.includes(to);
  }
  if ("feet" in condition) {
    const [from, to] = [one(condition.from), one(condition.to)];
    if (from === undefined || to === undefined) return false;
    const isNear = distance(world, from, to) <= condition.feet;
    return condition.kind === "within_feet" ? isNear : !isNear;
  }
  const id = one(condition.who);
  if (id === undefined) return false;
  const { hp, humanoid, size } = creatures[id];
  if (condition.kind === "at_0_hit_points") return hp === 0;
  return condition.kind === "is_humanoid"
    ? humanoid
    : size === "large_or_smaller";
}

/**
 * Armor Class outside any attack that the kernel has seen. `rule` serves only as
 * the key of the castings that don't combine (spells.md:254), as the
 * `spellCombiningKey` of Battle Runtime does.
 */
export function nativeArmorClass(world: World, id: Id): number {
  const kept = (world.rules as readonly Kept[]).filter(
    ({ on, until }) => on === id && !(until && "happening" in until),
  );
  const applies = (one: Kept) =>
    !kept.some(
      (other) =>
        other.rule === one.rule &&
        other.casting !== one.casting &&
        (other.since ?? 0) > (one.since ?? 0),
    );
  const bonuses = kept.filter(applies).flatMap(({ on, source, states = [] }) =>
    states.flatMap((statement) => {
      if (statement.kind !== "give" || statement.effect.kind !== "modify_ac")
        return [];
      const who = { me: [on], ...(source ? { source: [source] } : {}) };
      return (statement.while ?? []).every((one) => holds(world, one, who))
        ? [statement.effect.bonus]
        : [];
    }),
  );
  return world.creatures[id].ac + sum(bonuses);
}

/** One attack roll that no rule answers. */
export function nativeAttack(
  world: World,
  target: Id,
  { natural, total }: Readonly<{ natural: number; total: number }>,
) {
  const ac = nativeArmorClass(world, target);
  return { ac, hits: natural === 20 || (natural !== 1 && total >= ac) };
}
