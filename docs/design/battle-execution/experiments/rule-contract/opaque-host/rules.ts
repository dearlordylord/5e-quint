// Lays out rules with unread parts. The prototype's decoder judges everything
// that Core reads: each unread part gives its place to a word that is lawful
// there, and comes back afterwards. The host judges the unread words. All of this
// happens before the first action, so before anything is paid.
import { Schema } from "effect";
import { byId, digest } from "../prototype/identity";
import { battle } from "../prototype/table";
import { decodeRule as decodeContract } from "../prototype/schema";
import type { Rule } from "../prototype/schema";
import { Refused } from "../prototype/world";
import type { Save } from "../prototype/world";
import { isDeepStrictEqual } from "node:util";
import type { Tells, Words } from "./host";
import { trial } from "./watch";
import { dcs, entries, placeName, places } from "./words";
import type { Entry } from "./words";

const strict = { onExcessProperty: "error" } as const;
function complete(fields: Schema.Top, words: Words) {
  try {
    Schema.decodeUnknownSync(fields as never)(words, strict);
  } catch (error) {
    throw new Refused(`Unknown in ${words.kind}: ${error}`);
  }
}

/** What kind of procedure this is must agree with what it says of itself. */
function checkEntry(words: Words, entry: Entry, tells: Tells) {
  const kinds = {
    "lasts for a time": [tells.lasts === true, entry.meanwhile],
    "deals damage": [tells.damage === true, entry.damage],
    "is done at once": [!tells.lasts && !tells.damage, entry.now],
  } as const;
  for (const [what, [said, procedure]] of Object.entries(kinds))
    if (said && !procedure)
      throw new Refused(`${words.kind} says that it ${what}, and it doesn't`);
  if (tells.lasts && tells.damage)
    throw new Refused(`${words.kind} is two things at once`);
  if (tells.lasts) checkChanges(words, entry, tells, 0);
  else if (tells.changes) throw new Refused(`${words.kind} can't change it`);
}
/** Whether these words name exactly the amounts that they change. */
export function checkChanges(
  words: Words,
  entry: Entry,
  tells: Tells,
  settled: unknown,
) {
  const really = entry.meanwhile!(words, settled).flatMap((one) =>
    one.kind === "change"
      ? [one.amount]
      : one.kind === "resistance"
        ? ["damage_taken"]
        : [],
  );
  const said = [...(tells.changes ?? [])].toSorted();
  if (!isDeepStrictEqual(said, [...new Set(really)].toSorted()))
    throw new Refused(
      `${words.kind} says that it changes ${said.join() || "nothing"}, and it changes ${really.join() || "nothing"}`,
    );
}

/** Somebody at 3 of 9 Hit Points and somebody else, for a trial. */
const sample = battle({
  creatures: { by: { hp: 9, maxHp: 9 }, sample: { hp: 3, maxHp: 9 } },
  rules: [],
  published: new Map(),
}).world;

/** For controls: without the trial, or without any comparison. */
export type Checks = "all" | "no trial" | "none";
export type TellsOf = (words: Words, entry: Entry) => Tells;
export const asWritten: TellsOf = (words, entry) => entry.tells(words);
export function entryOf(words: Words): Entry {
  const entry = Object.hasOwn(entries, words.kind)
    ? entries[words.kind]
    : undefined;
  if (!entry) throw new Refused(`The host doesn't know ${words.kind}`);
  return entry;
}

const known = new Map<string, Rule>();
export function decodeRule(
  document: any,
  tellsOf: TellsOf = asWritten,
  checks: Checks = "all",
): Rule {
  const key = JSON.stringify(document);
  const seen = known.get(key);
  if (seen && tellsOf === asWritten && checks === "all") return seen;
  const check = (words: Words) => {
    const entry = entryOf(words);
    complete(entry.fields, words);
    if (checks !== "none") checkEntry(words, entry, tellsOf(words, entry));
    // A part behind a save may never run, so nobody may wait for that.
    if (checks === "all")
      trial(sample, "sample", words, entry, tellsOf(words, entry));
    return entry;
  };
  const exactly = (one: object, ...keys: readonly string[]) => {
    const [other] = Object.keys(one).filter((key) => !keys.includes(key));
    if (other) throw new Refused(`An unread part has no ${other}`);
  };
  const standIn = (at: any, place: string): any => {
    if (typeof at !== "object" || at === null) return at;
    if (Array.isArray(at)) return at.map((one) => standIn(one, place));
    // Half of nothing: whoever makes the save would lose the damage unnoticed.
    if (at.onSuccess === "half_damage" && checks !== "none") {
      const isDamage = ({ kind, words }: any) =>
        kind === "damage" ||
        (words && tellsOf(words, entryOf(words)).damage === true);
      if (!at.onFail.some(isDamage))
        throw new Refused("Half damage, and nothing says that it is damage");
    }
    if (at.kind !== "host")
      return Object.fromEntries(
        Object.entries(at).map(([key, value]) => [key, standIn(value, key)]),
      );
    const { words, to, of } = at;
    if (place === "dc") {
      exactly(at, "kind", "words", "of");
      const dc = Object.hasOwn(dcs, words.kind) ? dcs[words.kind] : undefined;
      if (!dc) throw new Refused(`The host knows no DC ${words.kind}`);
      complete(dc.fields, words);
      return { kind: "spell_save_dc", of };
    }
    if (place === "area") {
      exactly(at, "kind", "words");
      const name = placeName(words);
      if (!Object.hasOwn(places, name))
        throw new Refused(`The host knows no ${name}`);
      complete(places[name].fields, words);
      return { radius: 1, within: 1 };
    }
    const { lasts } = tellsOf(words, check(words));
    if (place === "effect") {
      exactly(at, "kind", "words");
      if (!lasts) throw new Refused(`${words.kind} doesn't last`);
      return { kind: "no_speed" };
    }
    exactly(at, "kind", "words", "to");
    if (lasts) throw new Refused(`${words.kind} lasts, and is done at once`);
    return { kind: "push", who: to, awayFrom: to, upTo: 5, by: to };
  };
  const readable = standIn(document, "");
  // A cantrip has level 0, which no written rule needed.
  if (readable.spell?.level === 0) readable.spell.level = 1;
  // Casting that takes minutes is over before the fight. The host refuses it.
  if (readable.spell?.time === "minutes") readable.spell.time = "action";
  decodeContract(readable);
  if (tellsOf === asWritten && checks === "all") known.set(key, document);
  return document;
}
export function decodeAll(
  documents: readonly unknown[],
  tellsOf?: TellsOf,
  checks?: Checks,
) {
  const rules = new Map<string, Rule>();
  for (const document of documents) {
    const rule = decodeRule(document, tellsOf, checks);
    if (rules.has(rule.id)) throw new Refused(`Two rules are ${rule.id}`);
    rules.set(rule.id, rule);
  }
  return rules;
}

const behind = new WeakMap<object, Words>();
/** The words that the kernel got only a seal for. */
export const opened = (words: Words): Words => behind.get(words) ?? words;
/** The rules as the kernel gets them. Whoever looks into unread words throws. */
export function sealed(rules: ReadonlyMap<string, Rule>) {
  const refuse = () => {
    throw new Error("The kernel looks into words that it can't read");
  };
  const seal = (at: any): any => {
    if (typeof at !== "object" || at === null) return at;
    if (Array.isArray(at)) return at.map(seal);
    const parts = Object.entries(at).map(([key, value]) => {
      if (at.kind !== "host" || key !== "words") return [key, seal(value)];
      const token = new Proxy(
        {},
        { get: refuse, has: refuse, ownKeys: refuse, set: refuse },
      );
      behind.set(token, value as Words);
      return [key, token];
    });
    return Object.fromEntries(parts);
  };
  return new Map([...rules].map(([id, rule]) => [id, seal(rule) as Rule]));
}
/** As in prototype/world.ts, for rules with unread parts. */
export const historyOf = ({ world, action, concentration, rules }: Save) =>
  digest(
    { ...world, rules: world.rules.toSorted(byId) },
    [...(rules as readonly { id: string }[])].toSorted(byId),
    concentration,
    action,
  );
