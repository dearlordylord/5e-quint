// Compares what unread words did with what they said. It knows no word. It
// compares the world before and after, field by field, and every field has a
// reason why its change is harmless or what must have been said about it. A
// field without a reason stops the action, and nothing of an action that stops
// is saved.
import type { World } from "../prototype/world";
import type { Cause, Event, Id, Tells, Words } from "./host";
import type { Dice, Entry, From } from "./words";

/** What a change of this field needs. */
const FIELDS: Readonly<
  Record<string, "read anew" | "hit points" | "a price" | "never">
> = {
  // The host reads these again at every question, so nothing can go stale.
  ...{ at: "read anew", prone: "read anew", knockedOut: "read anew" },
  ...{ inDarkness: "read anew" },
  ...{ cannotSee: "read anew", speed: "read anew", ac: "read anew" },
  ...{ saves: "read anew", weapons: "read anew", spellSaveDc: "read anew" },
  // Less of these is damage, or a loss that somebody may answer.
  ...{ hp: "hit points", temporaryHp: "hit points", dead: "hit points" },
  deathSaveFailures: "hit points",
  // Core pays, and offers nothing that can't be paid.
  ...{ reaction: "a price", bonusAction: "a price", uses: "a price" },
  ...{ slots: "a price", freeCastings: "a price" },
  // Nobody's effect changes what a creature is.
  ...{ kind: "never", humanoid: "never", size: "never", maxHp: "never" },
  ...{ classLevel: "never", characterLevel: "never" },
};
const WORLD: Readonly<Record<string, "read anew" | "a price" | "never">> = {
  ...{ moved: "read anew", dashes: "read anew" },
  ...{ castWithSlot: "a price", usedThisTurn: "a price" },
  ...{ settled: "never", round: "never", order: "never", turn: "never" },
};
const same = (one: unknown, other: unknown) =>
  JSON.stringify(one) === JSON.stringify(other);

export class Watch {
  private before!: World;
  /** Told since the last comparison. */
  private damaged = new Set<Id>();
  private lost = new Set<Id>();
  private proposed = new Set<Id>();
  private ended = new Set<Id>();
  constructor(
    private readonly world: World,
    private readonly name: string,
    private readonly believesAll = false,
  ) {
    this.lookAgain();
  }
  lookAgain() {
    this.before = structuredClone(this.world);
  }
  reports(events: readonly Event[]) {
    for (const { kind, who } of events)
      if (kind === "damage_taken")
        for (const id of who.target ?? []) this.damaged.add(id);
  }
  proposes({ kind, who }: Event) {
    if (kind === "drops_to_0")
      for (const id of who.creature ?? []) this.proposed.add(id);
  }
  /** Hit Points go without damage. That is said here and nowhere else. */
  loses(id: Id) {
    this.lost.add(id);
  }
  ends(ids: readonly Id[]) {
    for (const id of ids) this.ended.add(id);
  }
  private catches(what: string): never {
    throw new Error(`${this.name} ${what}, and has not said so`);
  }
  compare() {
    if (this.believesAll) return;
    const { before, world: now } = this;
    for (const key of Object.keys({ ...before, ...now }) as (keyof World)[]) {
      if (key === "creatures" || key === "rules" || key === "begun") continue;
      if (same(before[key], now[key]) || WORLD[key] === "read anew") continue;
      this.catches(`changes ${key}`);
    }
    if (
      Object.keys(before.creatures).join() !== Object.keys(now.creatures).join()
    )
      this.catches("brings or removes somebody");
    for (const id of Object.keys(now.creatures)) this.compareOne(id);
    const had = new Set(before.rules.map(({ id }) => id));
    const has = new Set(now.rules.map(({ id }) => id));
    if (has.difference(had).size > 0) this.catches("begins something");
    for (const id of had.difference(has))
      if (!this.ended.has(id)) this.catches(`ends ${id}`);
    if (this.damaged.size > 0) this.catches("deals damage");
    this.damaged.clear();
    this.lost.clear();
    this.ended.clear();
    this.lookAgain();
  }
  private compareOne(id: Id) {
    const before: any = this.before.creatures[id];
    const now: any = this.world.creatures[id];
    for (const field of Object.keys({ ...before, ...now })) {
      if (same(before[field], now[field])) continue;
      const needs = FIELDS[field];
      if (needs === "read anew") continue;
      if (needs === "a price") {
        const paid = (one: any, other: any) =>
          typeof one === "object"
            ? Object.keys(one).some((key) => (other[key] ?? 0) < one[key])
            : one === true;
        if (!paid(before[field], now[field])) continue;
        this.catches(`takes ${field} from ${id}`);
      }
      if (needs !== "hit points") this.catches(`changes ${field} of ${id}`);
      const isWorse =
        field === "hp" || field === "temporaryHp"
          ? now[field] < before[field]
          : field === "dead"
            ? now.dead
            : now[field] > before[field];
      if (!isWorse) continue;
      if (!this.lost.has(id)) this.catches(`takes ${field} of ${id}`);
      const mayAnswer = !now.dead && now.hp === 0 && before.hp > 0;
      if (mayAnswer && !this.proposed.delete(id))
        this.catches(`drops ${id} to 0`);
    }
  }
}

/** More totals than this are more than anybody should try. */
const MOST = 5000;
/** The procedure wants another roll. These are the totals it can have. */
class Rolls {
  constructor(readonly totals: readonly number[]) {}
}
const totalsOf = ({ count, sides, plus }: Dice) =>
  Array.from(
    { length: count * (sides - 1) + 1 },
    (_, more) => count + more + plus,
  );

/**
 * Runs the procedures of these words on copies of the world, once for every
 * total that their dice can have, and compares as above. Their tools only take
 * notes. True if anything could happen to `id`.
 */
export function trial(
  world: World,
  id: Id,
  words: Words,
  { now, begins, ends }: Entry,
  { lasts, damage }: Tells,
  given?: Readonly<{ cause: Cause; from: From }>,
): boolean {
  const [by] = Object.keys(world.creatures);
  const who = { target: [id], attacker: [by], creature: [id], caster: [by] };
  const sample = {
    cause: { instance: { on: by, source: by }, event: { who } },
    from: {
      ...{ level: 1, weapon: { attackBonus: 0, abilityModifier: 0 } },
      sheet: { classLevel: 1, characterLevel: 1, ...world.creatures[id] },
    },
  };
  const { cause, from } = given ?? sample;
  /** With these totals. Asks for more by throwing. */
  function once(totals: readonly number[]): boolean {
    const copy = structuredClone(world);
    const watch = new Watch(copy, words.kind);
    let touched = false;
    let rolled = 0;
    const touch = () => {
      touched ||= !copy.creatures[id].dead;
    };
    function* touches() {
      touch();
    }
    const tools: any = {
      ...{ world: copy, by, cause, heal: touch, take: touch, push: touches },
      ...{ fallProne: touch, lose: touches },
      *roll(_: string, dice: Dice) {
        if (rolled === totals.length) throw new Rolls(totalsOf(dice));
        rolled += 1;
        return totals[rolled - 1];
      },
      *hurt() {
        touch();
        watch.reports([{ path: [], kind: "damage_taken", who }]);
      },
    };
    const plays = lasts
      ? [begins?.(words, id, 5, tools), ends?.(words, id, 5, tools)]
      : [damage ? undefined : now?.(words, id, tools, from)];
    for (const play of plays) while (play && !play.next().done);
    watch.compare();
    return touched || !same(copy, world);
  }
  const open: (readonly number[])[] = [[]];
  let tried = 0;
  let isTouched = false;
  for (let totals = open.pop(); totals; totals = open.pop()) {
    tried += 1;
    if (tried > MOST)
      throw new Error(`${words.kind} rolls too much to be tried`);
    try {
      isTouched = once(totals) || isTouched;
    } catch (more) {
      if (!(more instanceof Rolls)) throw more;
      for (const total of more.totals) open.push([...totals, total]);
    }
  }
  return isTouched;
}
