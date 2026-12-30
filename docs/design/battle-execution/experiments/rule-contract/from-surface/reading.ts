// Reads a record so strictly that nothing in it can be skipped in silence. Every
// word needs a compiler for its place, and every field of a word must be read.
import type { Condition, Lasts, Operation, Ref } from "../prototype/schema";
import type { Pattern, Statement } from "../prototype/schema";

/** `lost` matters in battle, and the contract has no place for it. */
export type Dropped = Readonly<{ what: string; lost: boolean }>;
export type Report = Readonly<{
  /** Words that have no compiler, as `place:word`. */
  needs: Set<string>;
  used: Set<string>;
  dropped: Dropped[];
  /** Whether the words of the second pass may be used. */
  second: boolean;
}>;
/** Where a word stands, seen from the rule. */
export type Context = Readonly<{
  report: Report;
  /** The kind of the Unit. A mastery is held by its weapon. */
  holder: string;
  /** Who cast the spell or has the feature. */
  caster: Ref;
  /** On whom an effect falls. */
  subject: Ref;
  /** Several creatures of one event, where the caster chooses among them. */
  some?: number;
  lasts?: Lasts;
  /** When what it begins is over before its time. */
  ends: readonly Statement[];
  range?: any;
  /** The spell's own level, from which its record counts higher slots. */
  level?: number;
  bondFeet?: number;
  /** The effect answers a hit of the creature that has the rule. */
  ofMyHit?: boolean;
  /** So many times the amount, where one target takes several. */
  times?: number;
}>;
/** What an effect comes to: things done now, and what is true from now on. */
export type Made = Readonly<{
  do: readonly Operation[];
  last: readonly Statement[];
  /** The rule waits until the attack is over. */
  wait?: true;
  /** The operation itself asks, so "you can" is said. */
  asks?: true;
  /** It lasts for this attack or this fall, whatever the spell says. */
  lasts?: Lasts;
}>;
export type Moment = Readonly<{
  kind: "before" | "after";
  event: Pattern;
  if: readonly Condition[];
  /** The creature that the event is about, as the effect sees it. */
  subject: Ref;
}>;

export const nothing: Made = { do: [], last: [] };
export const now = (...operations: Operation[]): Made => ({
  do: operations,
  last: [],
});
export const lasting = (...statements: Statement[]): Made => ({
  do: [],
  last: statements,
});
export const need = (c: Context, word: string): void => {
  c.report.needs.add(word);
};
export const drop = (c: Context, what: string, lost: boolean): Made => {
  c.report.dropped.push({ what, lost });
  return nothing;
};

/**
 * Words that no written Unit needed, and that the contract can say. They came in a
 * second pass, after the first one had been counted.
 */
const later: ReadonlySet<string> = new Set([
  "family:passive",
  "family:alternate_action_cost",
  "family:steady_aim",
  "family:activation of a feature",
  "initialPhase:direct",
  "phase:direct.mode",
  "castingTime:action.ritual",
  "earlyEnd:caster_recasts_spell",
  "earlyEnd:target_takes_damage",
  "attachment:target of creatures and objects",
  "damageType:choice",
  "damageType:same_choice_as",
  "effect:composite",
  "effect:modify_roll_advantage",
  "effect:set_speed",
  "effect:take_standard_action",
  "effect:grant_alternate_action_cost",
]);
/** Whether this word may be used, and that it is. */
export function knows(c: Context, key: string): boolean {
  if (later.has(key) && !c.report.second) return false;
  c.report.used.add(key);
  return true;
}

export type Compiler<R> = (word: any, c: Context) => R | undefined;
export type Table<R> = Readonly<Record<string, Compiler<R>>>;

/** The place of a word, from the key it stands at. */
const places: Readonly<Record<string, string>> = {
  effects: "effect",
  grants: "effect",
  onFail: "effect",
  onSuccess: "effect",
  onHit: "effect",
  onMiss: "effect",
  onPass: "effect",
  operations: "operation",
  phases: "phase",
  initialPhase: "phase",
  triggers: "trigger",
  delta: "amount",
  target: "attachment",
  predicate: "condition",
  predicates: "condition",
  activationCost: "cost",
  healing: "effect",
  damage: "effect",
  fallback: "effect",
  onFailAgain: "effect",
  followUpAttack: "effect",
  next: "phase",
  damageDie: "amount",
  die: "amount",
  dieSize: "amount",
  points: "amount",
  bonus: "amount",
};
/** Words that the families read themselves, so they are no news elsewhere. */
const readByFamilies: ReadonlySet<string> = new Set([
  "trigger:passive",
  "range:self",
  "range:touch",
  "range:point",
  "origin:point_within_range",
  "shape:sphere",
  "area:sphere",
  "usageLimit:once_per_turn",
  "resource:use_count",
  "resetCadence:long_rest",
  "resetCadence:short_or_long_rest",
  "resetCadence:partial_short_full_long",
  "damageType:choice",
  "damageType:weapon_damage_type",
  "damageType:all_damage_types",
  "effect:half_damage",
]);
export const placeOf = (key: string) => places[key] ?? key;
/** The compilers of every place, for looking into a word that has none. */
export const compilers = new Map<string, Table<unknown>>();
export const place = <R>(name: string, table: Table<R>): Table<R> => {
  compilers.set(name, table);
  return table;
};
type Track = Readonly<{ raw: any; all: () => void }>;
const tracks = new WeakMap<object, Track>();
/** The word itself. Whoever takes it answers for every field in it. */
export function handedOver(word: any): any {
  const track = typeof word === "object" && word ? tracks.get(word) : undefined;
  if (!track) return word;
  track.all();
  return track.raw;
}
/** Only to look at. It counts as no reading. */
export const glance = (word: any): any =>
  (typeof word === "object" && word && tracks.get(word)?.raw) || word;
/** Runs `read` on the word and refuses every plain value that it left unread. */
export function strictly<R>(
  key: string,
  given: any,
  c: Context,
  read: (word: any) => R,
): R {
  const word = handedOver(given);
  const unread = new Map<string, () => void>();
  const isBranch = (one: any) =>
    typeof one === "object" && one !== null && Object.keys(one).length > 0;
  const plan = (one: any, path: string): void => {
    for (const [field, value] of Object.entries(one))
      if (isBranch(value)) plan(value, `${path}.${field}`);
      else
        unread.set(`${path}.${field}`, () => lookInto({ [field]: value }, c));
  };
  plan(word, "");
  // Whoever compiles a word has already read which word it is.
  unread.delete(".kind");
  const watched = (one: any, path: string): any => {
    const proxy = new Proxy(one, {
      get: (target, field) => {
        const value = target[field];
        const at = `${path}.${String(field)}`;
        unread.delete(at);
        return isBranch(value) ? watched(value, at) : value;
      },
    });
    tracks.set(proxy, {
      raw: one,
      all: () => {
        for (const at of [...unread.keys()])
          if (path === "" || at.startsWith(`${path}.`)) unread.delete(at);
      },
    });
    return proxy;
  };
  const result = read(watched(word, ""));
  // One piece for each field of the word, however much stands in it.
  for (const field of new Set(
    [...unread.keys()].map((at) => at.split(".")[1]!),
  )) {
    need(c, `${key}.${field}`);
    lookInto({ [field]: word[field] }, c);
  }
  return result;
}
/**
 * A hole asks the player. What it asks for is the word. Its id and its label are
 * names for the question and mean nothing to the rule.
 */
export function unwrapped(given: any, c: Context): any {
  const word = glance(given);
  if (word?.kind !== "hole" || !word.value) return given;
  return strictly("hole", given, c, ({ holeId, label, value }) => {
    void holeId;
    void label;
    return unwrapped(handedOver(value), c);
  });
}

/** Compiles one word in its place, or says that this place has no such word. */
export function compile<R>(
  at: string,
  table: Table<R>,
  given: any,
  c: Context,
): R | undefined {
  const word = handedOver(unwrapped(given, c));
  const key = `${at}:${typeof word === "string" ? word : word.kind}`;
  const compiler = table[key.slice(at.length + 1)];
  if (!compiler || !knows(c, key)) {
    need(c, key);
    lookInto(word, c);
    return undefined;
  }
  return typeof word === "string"
    ? compiler(word, c)
    : strictly(key, word, c, (read) => compiler(read, c));
}
/** What else would be missing if this word had a compiler. */
export function lookInto(given: any, c: Context): void {
  const word = handedOver(given);
  if (typeof word !== "object" || word === null) return;
  for (const [key, value] of Object.entries(word))
    for (const given of [value].flat()) {
      const one: any = handedOver(unwrapped(given, c));
      if (typeof one !== "object" || one === null) continue;
      const at = placeOf(key);
      const isRead = readByFamilies.has(`${at}:${one.kind}`);
      if (typeof one.kind !== "string" || isRead) lookInto(one, c);
      else compile(at, compilers.get(at) ?? {}, one, c);
    }
}
