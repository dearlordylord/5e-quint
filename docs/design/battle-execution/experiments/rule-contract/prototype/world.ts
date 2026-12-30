// The world, the questions and the save. All of it is JSON.
import { byId, canonical, digest, repeated } from "./identity";
import { decodeRule } from "./schema";
import type { Ability, DamageType, Rule } from "./schema";

export type Id = string;
export type Weapon = Readonly<{
  attackBonus: number;
  abilityModifier: number;
  dice: Readonly<{ count: number; sides: number }>;
  type: DamageType;
  melee: boolean;
  light?: true;
}>;
export type Creature = {
  /**
   * A monster dies at 0 Hit Points. A character falls Unconscious. An object is
   * only a place, such as a sphere of fire.
   */
  kind: "character" | "monster" | "object";
  humanoid: boolean;
  size: "large_or_smaller" | "larger";
  hp: number;
  maxHp: number;
  temporaryHp: number;
  dead: boolean;
  /** Unconscious at 1 Hit Point (rules-glossary.md:1004). */
  knockedOut: boolean;
  prone: boolean;
  deathSaveFailures: number;
  ac: number;
  speed: number;
  saves: Partial<Record<Ability, number>>;
  spellSaveDc?: number;
  slots: Record<string, number>;
  /** Castings that a feature gives without a slot, by spell. */
  freeCastings: Record<string, number>;
  /** Uses left of a rule that has a number of uses, by rule. */
  uses: Record<string, number>;
  reaction: boolean;
  bonusAction: boolean;
  weapons: Record<string, Weapon>;
  /** Feet on a grid. */
  at: readonly [number, number];
  cannotSee: readonly Id[];
};
/** A rule that something has for a time. */
export type Instance = {
  id: Id;
  rule: string;
  /** Where in the rule its statements are. Empty for the rule itself. */
  at: string;
  on: Id;
  item?: string;
  source?: Id;
  concentration?: true;
  /** Which casting began it, and how many beginnings came before. */
  casting?: string;
  since?: number;
  until?: /** The attack or the fall that it was begun for. */
    | Readonly<{ happening: string }>
    | Readonly<{ endOfTurnOf: Id }>
    | Readonly<{ turnOf: Id; fromRound: number }>;
};
export type World = {
  /** How many actions are over, and how many things were begun. */
  settled: number;
  begun?: number;
  round: number;
  /** Initiative order. `turn` is whose turn it is. */
  order: readonly Id[];
  turn: Id;
  /** Of this turn: who has spent a slot on a spell, and limits used up. */
  castWithSlot: readonly Id[];
  usedThisTurn: readonly string[];
  /** Of this turn: feet that its owner moved, and Dashes taken. */
  moved: number;
  dashes: number;
  creatures: Record<Id, Creature>;
  rules: Instance[];
};
type Place = readonly [number, number];
export type Action =
  | Readonly<{ kind: "attack"; attacker: Id; target: Id; weapon: string }>
  /** `at` is the point of an area. Without either, the spell is on oneself. */
  | Readonly<{
      kind: "cast";
      caster: Id;
      spell: string;
      targets?: readonly Id[];
      at?: Place;
    }>
  /** An option that a rule gives, by the id that `options` shows. */
  | Readonly<{ kind: "use"; who: Id; option: string }>
  | Readonly<{ kind: "move"; who: Id; to: Place }>
  | Readonly<{ kind: "fall"; who: readonly Id[]; feet: number }>
  | Readonly<{ kind: "end_turn" }>
  /** What a save holds before the first action, and after the table's facts. */
  | Readonly<{ kind: "nothing" }>;

// ---- Questions, answers and what is saved ----

type Choices = readonly Readonly<{ id: string; label: string }>[];
export type Question = Readonly<{
  /**
   * Everything that was accepted before it, then its cause, the rule instance,
   * the clause, the place in the clause, the purpose and the decider.
   */
  id: string;
  decider: Id;
  about: string;
}> &
  (
    | Readonly<{ kind: "yes_no" }>
    | Readonly<{ kind: "roll"; count: number; sides: number }>
    | Readonly<{ kind: "choose"; among: Choices }>
    /** At least one and at most `upTo`. */
    | Readonly<{ kind: "choose_some"; among: Choices; upTo: number }>
  );
/** One id for `choose`. A list is dice, or the ids for `choose_some`. */
export type Answer = boolean | string | readonly number[] | readonly string[];
/**
 * The SRD does not say whether the Concentration save comes before a Reaction to
 * the same damage, or whether whoever's turn it is decides.
 */
export type ConcentrationReading =
  | "save_first"
  | "reaction_first"
  | "turn_owner_orders";
export type Save = Readonly<{
  world: World;
  rules: readonly unknown[];
  concentration: ConcentrationReading;
  action: Action;
  /** In the order in which they were accepted. */
  answers: readonly Readonly<{ to: string; answer: Answer }>[];
}>;
/** Unlawful, or not an answer to what is asked. Nothing has changed. */
export class Refused extends Error {}

export function fits(question: Question, answer: unknown): answer is Answer {
  if (question.kind === "yes_no") return typeof answer === "boolean";
  if (question.kind === "choose")
    return question.among.some(({ id }) => id === answer);
  if (!Array.isArray(answer)) return false;
  if (question.kind === "choose_some")
    return (
      answer.length >= 1 &&
      answer.length <= question.upTo &&
      new Set(answer).size === answer.length &&
      answer.every((one) => question.among.some(({ id }) => id === one))
    );
  const { count, sides } = question;
  return (
    answer.length === count &&
    answer.every((die) => Number.isInteger(die) && die >= 1 && die <= sides)
  );
}

// ---- What the table is told ----

export type Added = Readonly<{ from: string; amount: number; die?: number }>;
export type Mode = "normal" | "advantage" | "disadvantage";
type Outcome = "hit" | "miss" | "critical hit" | "success" | "failure";
/** An amount and everything that has been done to it. */
export type Worked = Readonly<{
  start: number;
  work: readonly (
    | Readonly<{ halvedBy: string; to: number }>
    | Readonly<{ preventedBy: string }>
  )[];
  now: number;
}>;
/** In order. A judge can hold every number to account. */
export type Fact =
  | Readonly<{
      kind: "rolled";
      id: string;
      what: "attack" | "save" | "damage";
      by: Id;
      dice: readonly number[];
      add: readonly Added[];
      total: number;
      /** An attack: its target, the Armor Class and how the dice were read. */
      target?: Id;
      mode?: Mode;
      ac?: number;
      /** A save: what it is against, the DC and the damage that set the DC. */
      against?: string;
      dc?: number;
      dcFrom?: string;
      outcome?: Outcome;
    }>
  /** The same roll against another Armor Class. */
  | Readonly<{ kind: "compared"; roll: string; ac: number; outcome: Outcome }>
  | Readonly<{ kind: "failed_without_a_roll"; by: Id; against: string }>
  | Readonly<{
      kind: "damage";
      id: string;
      to: Id;
      from: string;
      type: DamageType | "untyped";
      start: number;
      work: Worked["work"];
      taken: number;
      /** The damage whose amount this one repeats. */
      sameAs?: string;
    }>
  | Readonly<{ kind: "began"; rule: string; on: Id; source: Id }>
  | Readonly<{
      kind: "cancelled";
      what: "attack" | "spell";
      by: Id;
      name: string;
    }>
  | Readonly<{ kind: "took"; action: string; who: Id }>;
/** Sees every fact at the moment it is told, before the world changes. */
export type Watch = (fact: Fact, world: World) => void;
export type Opened = Readonly<{ world: World; facts: readonly Fact[] }> &
  (
    | Readonly<{ state: "asks"; question: Question }>
    | Readonly<{ state: "settled" }>
  );

// ---- A save that means one thing ----

export function decodeAll(documents: readonly unknown[]) {
  const rules = new Map<string, Rule>();
  for (const document of documents) {
    const rule = decodeRule(document);
    if (rules.has(rule.id)) throw new Refused(`Two rules are ${rule.id}`);
    rules.set(rule.id, rule);
  }
  return rules;
}

export function isThere({ creatures }: World, ids: readonly Id[]) {
  for (const id of ids)
    if (!Object.hasOwn(creatures, id)) throw new Refused(`Nobody is ${id}`);
}

/** Nothing has two meanings, and nothing belongs to somebody who isn't there. */
export function isWhole(world: World, rules: ReadonlyMap<string, Rule>) {
  const { order, turn, rules: instances } = world;
  const twice = repeated(instances.map(({ id }) => id)) ?? repeated(order);
  if (twice !== undefined) throw new Refused(`Two things are ${twice}`);
  isThere(world, [turn, ...order]);
  for (const { id, on, source, rule, item } of instances) {
    isThere(world, source === undefined ? [on] : [on, source]);
    if (!rules.has(rule)) throw new Refused(`There is no rule ${rule}`);
    const speaksOfItsItem = canonical(rules.get(rule)).includes('"this_item"');
    if (speaksOfItsItem && item === undefined)
      throw new Refused(`${id} is on no item`);
  }
}

/** Where every question of this action begins. No order leaves a trace here. */
export const historyOf = ({ world, action, concentration, rules }: Save) =>
  digest(
    { ...world, rules: world.rules.toSorted(byId) },
    [...decodeAll(rules).values()].toSorted(byId),
    concentration,
    action,
  );
