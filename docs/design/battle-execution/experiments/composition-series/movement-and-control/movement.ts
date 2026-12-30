// Movement owner for this experiment. The shared fixture Core has no position,
// Speed, area, grapple or movement operation, so this file supplies them and
// writes every change through the operations Core exports.
import {
  applyDamage,
  ask,
  read,
  resolveAttack,
  roll,
  roundDown,
  update,
  yesNo,
} from "../../ordered-hit/core";
import type { Creature, Procedure, Rules, World } from "../../ordered-hit/core";

export type Place = readonly [x: number, y: number];
type Spell = "Spike Growth" | "Web" | "Grease" | "Entangle";
type Area = Readonly<{
  spell: Spell;
  x: readonly [from: number, to: number];
  y: readonly [from: number, to: number];
  castOrder: number;
}>;
type Placed = Readonly<{
  at: Place;
  speed: number;
  flySpeed?: number;
  altitude?: number;
  spent: number;
  dash: number;
  speedReduction?: number;
  grappledBy?: string;
  restrained?: Readonly<{ spell: Spell; caster: string }>;
  webEnteredOnTurn?: number;
  unconscious?: boolean;
  concentration?: Spell | "Fly";
  areas?: readonly Area[];
  watches?: boolean;
}>;
export type Mover = Creature & Placed;

export function mover(at: Place, facts: Partial<Mover> = {}): Mover {
  return {
    hp: 22,
    maxHp: 22,
    ac: 15,
    reaction: true,
    at,
    speed: 30,
    spent: 0,
    dash: 0,
    ...facts,
  };
}

// Each control removes exactly one of these rules.
export type RuleName =
  | "Incapacitated ends a grapple"
  | "distance ends a grapple"
  | "damage is owed for distance already traveled"
  | "forced movement does not provoke"
  | "Ray of Frost reduces Speed"
  | "Web saves once per turn"
  | "Unconscious has Speed 0"
  | "Restrained has Disadvantage on Dexterity saves"
  | "castings of one spell do not combine"
  | "a new speed subtracts distance already moved"
  | "Entangle restrains outside its area";

type Outcome = "moved" | "stopped" | "interrupted";
type OpportunityAttack = false | "weapon" | "grapple" | "push";

const creature = (world: World, id: string) => world.creatures[id] as Mover;
export const look = (id: string) => read((world) => creature(world, id));
const everyone = () =>
  read((world) =>
    Object.keys(world.creatures).map((id): readonly [string, Mover] => [
      id,
      creature(world, id),
    ]),
  );
export function change(id: string, patch: Partial<Placed & Creature>) {
  const { hp: _hp, maxHp: _maxHp, dead: _dead, ...effects } = patch;
  return update(id, (current) => ({ ...current, ...effects }));
}

const feetBetween = (a: Place, b: Place) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const covers = ({ x, y }: Area, [px, py]: Place) =>
  px >= x[0] && px <= x[1] && py >= y[0] && py <= y[1];
const canReact = (c: Mover) => !!c.reaction && !c.unconscious && !c.dead;

// Prone and Restrained as contributions to Core's attack roll.
export const conditions: Rules = {
  rollSources:
    ({ attacker, target }) =>
    (world) => {
      const a = creature(world, attacker);
      const t = creature(world, target);
      const sources: { source: string; mode: "advantage" | "disadvantage" }[] =
        [];
      if (t.prone)
        sources.push({
          source: "Prone",
          mode: feetBetween(a.at, t.at) <= 5 ? "advantage" : "disadvantage",
        });
      if (t.unconscious)
        sources.push({ source: "Unconscious", mode: "advantage" });
      if (t.restrained)
        sources.push({ source: "Restrained target", mode: "advantage" });
      if (a.restrained)
        sources.push({ source: "Restrained attacker", mode: "disadvantage" });
      return sources;
    },
};

export function* weaponAttack(
  id: string,
  attacker: string,
  target: string,
  defenses: readonly Rules[] = [],
) {
  yield* resolveAttack(
    {
      id,
      attacker,
      target,
      bonus: 5,
      flatDamage: 3,
      baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
    },
    [conditions, ...defenses],
    () => undefined,
  );
}

export function movement(without?: RuleName) {
  const holds = (rule: RuleName) => rule !== without;

  function speed(c: Mover) {
    if (
      c.grappledBy ||
      c.restrained ||
      (c.unconscious && holds("Unconscious has Speed 0"))
    )
      return 0;
    const base = c.altitude ? (c.flySpeed ?? 0) : c.speed;
    return Math.max(0, base - (c.speedReduction ?? 0));
  }
  const remaining = (c: Mover) =>
    speed(c) === 0 ? 0 : speed(c) + c.dash - c.spent;

  function* endGrapplesHeldBy(id: string) {
    for (const [held, c] of yield* everyone())
      if (c.grappledBy === id) yield* change(held, { grappledBy: undefined });
  }

  // The only writer of a position in this file.
  function* relocate(to: readonly (readonly [string, Place])[]) {
    for (const [id, at] of to) yield* change(id, { at });
    if (!holds("distance ends a grapple")) return;
    for (const [held, c] of yield* everyone()) {
      if (!c.grappledBy) continue;
      const grappler = yield* look(c.grappledBy);
      if (feetBetween(c.at, grappler.at) > 5)
        yield* change(held, { grappledBy: undefined });
    }
  }

  function* fall(id: string, feet: number): Procedure<void> {
    const c = yield* look(id);
    const label = `${id} fall`;
    if (canReact(c) && c.slot && (yield* yesNo(`${label} Feather Fall?`))) {
      yield* change(id, { altitude: 0, reaction: false, slot: false });
      return;
    }
    const dice = yield* roll(label, roundDown(feet / 10), 6);
    yield* change(id, { altitude: 0 });
    const { amount } = yield* applyDamage({
      id: label,
      source: "ground",
      target: id,
      amount: dice.reduce((sum, die) => sum + die, 0),
    });
    if (amount > 0) yield* change(id, { prone: true });
  }

  function* endConcentration(id: string): Procedure<void> {
    const { concentration, areas, altitude } = yield* look(id);
    if (!concentration) return;
    yield* change(id, {
      concentration: undefined,
      areas: areas?.filter(({ spell }) => spell !== concentration),
    });
    for (const [other, { restrained }] of yield* everyone())
      if (restrained?.caster === id && restrained.spell === concentration)
        yield* change(other, { restrained: undefined });
    if (concentration !== "Fly" || !altitude) return;
    // Rules Glossary, "Speed": a switch subtracts the distance already moved.
    if (!holds("a new speed subtracts distance already moved"))
      yield* change(id, { spent: 0 });
    yield* fall(id, altitude);
  }

  // Unconscious at 0 Hit Points. Core offers damageTaken as its only place.
  const zeroHitPoints: Rules = {
    *damageTaken({ target }) {
      const c = yield* look(target);
      if (c.hp > 0 || c.unconscious) return;
      yield* change(target, { unconscious: true, prone: true });
      if (holds("Incapacitated ends a grapple"))
        yield* endGrapplesHeldBy(target);
      yield* endConcentration(target);
    },
  };

  const concentrationSave: Rules = {
    *damageTaken({ id, target, amount }) {
      const c = yield* look(target);
      if (!c.concentration || c.hp === 0) return;
      const dc = Math.min(30, Math.max(10, roundDown(amount / 2)));
      if (yield* yesNo(`${id} Concentration save DC ${dc} fails?`))
        yield* endConcentration(target);
    },
  };

  type Travel = Readonly<{ id: string; from: Place; to: Place }>;
  type Entry = Readonly<{ name: string; resolve: () => Procedure<void> }>;

  function* dexteritySaveFails(label: string, id: string) {
    const disadvantage =
      !!(yield* look(id)).restrained &&
      holds("Restrained has Disadvantage on Dexterity saves");
    return yield* yesNo(
      `${label} Dexterity save${disadvantage ? " (disadvantage)" : ""} fails?`,
    );
  }

  function* areaEntries(label: string, { id, from, to }: Travel) {
    const areas = (yield* everyone())
      .flatMap(([caster, { areas }]) =>
        (areas ?? []).map((area) => ({ caster, area })),
      )
      .filter(({ area }) => covers(area, to))
      .sort((a, b) => b.area.castOrder - a.area.castOrder);
    const entries: Entry[] = [];
    const seen = new Set<Spell>();
    for (const { caster, area } of areas) {
      const { spell } = area;
      if (seen.has(spell) && holds("castings of one spell do not combine"))
        continue;
      seen.add(spell);
      const name = `${id} ${spell}`;
      const entering = !covers(area, from);
      if (spell === "Spike Growth")
        entries.push({
          name,
          *resolve() {
            const stillThere = (yield* look(caster)).areas?.some(
              (current) => current.spell === spell,
            );
            if (
              !stillThere &&
              !holds("damage is owed for distance already traveled")
            ) {
              return;
            }
            const [first, second] = yield* roll(`${label} ${name}`, 2, 4);
            yield* applyDamage({
              id: `${label} ${name}`,
              source: caster,
              target: id,
              amount: first + second,
            });
          },
        });
      if (spell === "Grease" && entering)
        entries.push({
          name,
          *resolve() {
            if (yield* dexteritySaveFails(`${label} ${name}`, id))
              yield* change(id, { prone: true });
          },
        });
      const turn = yield* read((world) => world.turn);
      const savedThisTurn =
        (yield* look(id)).webEnteredOnTurn === turn &&
        holds("Web saves once per turn");
      if (spell === "Web" && entering && !savedThisTurn)
        entries.push({
          name,
          *resolve() {
            yield* change(id, { webEnteredOnTurn: turn });
            if (yield* dexteritySaveFails(`${label} ${name}`, id))
              yield* change(id, { restrained: { spell, caster } });
          },
        });
    }
    return entries;
  }

  function* arrive(label: string, travels: readonly Travel[]) {
    for (const { id, to } of travels) {
      const { restrained } = yield* look(id);
      if (!restrained) continue;
      const staysInArea = (yield* look(restrained.caster)).areas?.some(
        (area) => area.spell === restrained.spell && covers(area, to),
      );
      // Web says "while in the webs". Entangle says "until the spell ends".
      const endsOutside =
        restrained.spell === "Web" ||
        !holds("Entangle restrains outside its area");
      if (!staysInArea && endsOutside)
        yield* change(id, { restrained: undefined });
    }
    const entries: Entry[] = [];
    for (const travel of travels)
      entries.push(...(yield* areaEntries(label, travel)));
    let order = entries.map((_, index) => index);
    if (entries.length > 1) {
      const names = entries.map(({ name }, i) => `${i}: ${name}`).join(", ");
      order = yield* ask(
        `${label} order (${names})`,
        (answer): answer is number[] =>
          Array.isArray(answer) && answer.toSorted().join() === order.join(),
      );
    }
    for (const index of order) yield* entries[index].resolve();
  }

  function* push(label: string, id: string, toward: Place, feet: number) {
    for (let moved = 5; moved <= feet; moved += 5) {
      const from = (yield* look(id)).at;
      const to: Place = [from[0] + toward[0] * 5, from[1] + toward[1] * 5];
      const step = feet === 5 ? label : `${label} ${moved / 5}`;
      if (!holds("forced movement does not provoke"))
        yield* opportunityAttacks(step, id, from, to);
      yield* relocate([[id, to]]);
      yield* arrive(step, [{ id, from, to }]);
    }
  }

  function* opportunityAttacks(
    label: string,
    id: string,
    from: Place,
    to: Place,
  ): Procedure<void> {
    for (const [watcher] of yield* everyone()) {
      const w = yield* look(watcher);
      const leaves = feetBetween(w.at, from) <= 5 && feetBetween(w.at, to) > 5;
      if (watcher === id || !w.watches || !canReact(w) || !leaves) continue;
      const occurrence = `${label} ${watcher}`;
      const choice = yield* ask(
        `${occurrence} Opportunity Attack?`,
        (answer): answer is OpportunityAttack =>
          [false, "weapon", "grapple", "push"].includes(answer as string),
      );
      if (choice === false) continue;
      yield* change(watcher, { reaction: false });
      if (choice === "weapon") {
        yield* weaponAttack(`${occurrence} hit`, watcher, id);
      } else if (yield* yesNo(`${occurrence} ${choice} save fails?`)) {
        if (choice === "grapple") yield* change(id, { grappledBy: watcher });
        else
          yield* push(
            `${occurrence} push`,
            id,
            [Math.sign(from[0] - w.at[0]), Math.sign(from[1] - w.at[1])],
            5,
          );
      }
    }
  }

  function* step(label: string, id: string, to: Place): Procedure<Outcome> {
    const start = yield* look(id);
    const heldIds = (yield* everyone())
      .filter(([, c]) => c.grappledBy === id)
      .map(([held]) => held);
    const areas = (yield* everyone()).flatMap(([, c]) => c.areas ?? []);
    const difficult = !start.altitude && areas.some((a) => covers(a, to));
    const cost =
      5 *
      (1 +
        Number(difficult) +
        Number(!!start.prone) +
        Number(heldIds.length > 0));
    if (cost > remaining(start)) return "stopped";
    yield* opportunityAttacks(label, id, start.at, to);
    const now = yield* look(id);
    if (
      now.at[0] !== start.at[0] ||
      now.at[1] !== start.at[1] ||
      now.prone !== start.prone ||
      cost > remaining(now)
    )
      return "interrupted";
    yield* change(id, { spent: now.spent + cost });
    const travels: Travel[] = [{ id, from: start.at, to }];
    for (const held of heldIds) {
      const c = yield* look(held);
      if (c.grappledBy === id)
        travels.push({ id: held, from: c.at, to: start.at });
    }
    yield* relocate(travels.map((t) => [t.id, t.to]));
    if (!start.altitude) yield* arrive(label, travels);
    return "moved";
  }

  function* stand(id: string): Procedure<boolean> {
    const c = yield* look(id);
    const cost = roundDown(speed(c) / 2);
    if (!c.prone || speed(c) === 0 || cost > remaining(c)) return false;
    yield* change(id, { prone: false, spent: c.spent + cost });
    return true;
  }

  function* readiedRay(label: string, holder: string, target: string) {
    if (!canReact(yield* look(holder))) return;
    if (!(yield* yesNo(`${label} readied Ray?`))) return;
    yield* change(holder, { reaction: false });
    const hit = yield* resolveAttack(
      {
        id: `${label} Ray`,
        attacker: holder,
        target,
        bonus: 5,
        flatDamage: 0,
        baseDamage: { name: "Ray of Frost", dice: { count: 1, sides: 8 } },
      },
      [conditions],
      () => true,
    );
    if (hit && holds("Ray of Frost reduces Speed"))
      yield* change(target, { speedReduction: 10 });
  }

  return {
    step,
    stand,
    push,
    fall,
    relocate,
    readiedRay,
    zeroHitPoints,
    concentrationSave,
  };
}

export type Movement = ReturnType<typeof movement>;
