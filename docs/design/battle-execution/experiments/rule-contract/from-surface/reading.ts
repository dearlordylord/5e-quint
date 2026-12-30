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
  bondFeet?: number;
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
};
export const placeOf = (key: string) => places[key] ?? key;
/** The compilers of every place, for looking into a word that has none. */
export const compilers = new Map<string, Table<unknown>>();
export const place = <R>(name: string, table: Table<R>): Table<R> => {
  compilers.set(name, table);
  return table;
};
/** A hole asks the player. What it asks for is the word. */
export const unwrapped = (word: any): any =>
  word?.kind === "hole" && word.value ? unwrapped(word.value) : word;

/** Runs `read` on the word and refuses every field that it left unread. */
export function strictly<R>(
  key: string,
  word: any,
  c: Context,
  read: (word: any) => R,
): R {
  const unread = new Set(Object.keys(word));
  unread.delete("kind");
  const result = read(
    new Proxy(word, {
      get: (target, field) => {
        unread.delete(field as string);
        return target[field];
      },
    }),
  );
  for (const field of unread) {
    need(c, `${key}.${field}`);
    lookInto({ [field]: word[field] }, c);
  }
  return result;
}
/** Compiles one word in its place, or says that this place has no such word. */
export function compile<R>(
  at: string,
  table: Table<R>,
  given: any,
  c: Context,
): R | undefined {
  const word = unwrapped(given);
  const key = `${at}:${typeof word === "string" ? word : word.kind}`;
  const compiler = table[key.slice(at.length + 1)];
  if (!compiler) {
    need(c, key);
    lookInto(word, c);
    return undefined;
  }
  c.report.used.add(key);
  return typeof word === "string"
    ? compiler(word, c)
    : strictly(key, word, c, (read) => compiler(read, c));
}
/** What else would be missing if this word had a compiler. */
export function lookInto(word: any, c: Context): void {
  if (typeof word !== "object" || word === null) return;
  for (const [key, value] of Object.entries(word))
    for (const given of [value].flat()) {
      const one: any = unwrapped(given);
      if (typeof one !== "object" || one === null) continue;
      const at = placeOf(key);
      if (typeof one.kind !== "string") lookInto(one, c);
      else compile(at, compilers.get(at) ?? {}, one, c);
    }
}
