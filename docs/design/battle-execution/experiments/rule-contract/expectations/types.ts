// The shape of the frozen expectations. Types only: the data is plain JSON.
import type { quotes, rulings } from "./quotes";

export type QuoteId = keyof typeof quotes;
export type RulingId = keyof typeof rulings;

export type CreatureId =
  | "attacker"
  | "rogue"
  | "cleric"
  | "tough"
  | "wizard"
  | "tieflingCleric"
  | "orcCleric"
  | "goblinBoss"
  | "warlock"
  | "fighter"
  | "enemyWizard"
  | "rescuer"
  | "blesser"
  | "holder"
  | "allyOne"
  | "allyTwo";

export type SpellId =
  | "wardingBond"
  | "holdPerson"
  | "shield"
  | "flamingSphere"
  | "bane"
  | "bless"
  | "fireShield"
  | "sanctuary"
  | "none";

export type Field =
  | "hp"
  | "tempHp"
  | "ac"
  | "reaction"
  | "bonusAction"
  | "conditions"
  | "concentration"
  | "resistsAllDamage"
  | "deathFailures"
  | "dead"
  | "x"
  | "shieldCastings"
  | "rebukeCastings"
  | "enduranceUses"
  | "slots1"
  | "slots3";

export type Key = `${CreatureId}.${Field}` | `effect.${SpellId}`;
export type Value = number | string | boolean | readonly string[];

/** A state, or the part of a state that a step replaces. */
export type State = Readonly<Partial<Record<Key, Value>>>;

/** What changes the total of a roll. A `die` is itself rolled and asked for. */
export type Adjustment = Readonly<{
  from: string;
  amount: number;
  die?: "1d4";
}>;

type Then = Readonly<{ then?: State }>;

/** Something that happens without asking anybody. */
type EventStep = Then & Readonly<{ step: "event"; text: string }>;

/** A creature's player decides, which is the GM for a stat block. `legal` is a set: its order means nothing. */
type ChoiceStep = Then &
  Readonly<{
    step: "choice";
    id: string;
    decider: CreatureId;
    question: string;
    legal: readonly string[];
    answer: string;
  }>;

/** Play waits for dice from the table. */
type RollStep = Then &
  Readonly<{
    step: "roll";
    id: string;
    by: CreatureId;
    dice: string;
    values: readonly number[];
    add?: readonly Adjustment[];
    total: number;
  }> &
  (
    | Readonly<{
        kind: "attack";
        target: CreatureId;
        mode?: "advantage";
        ac: number;
        outcome: "hit" | "miss" | "critical hit";
        /** A hit that is critical without a 20. */
        criticalBecause?: QuoteId;
      }>
    | Readonly<{
        kind: "save";
        against: string;
        dc: number;
        /** The damage step that sets a Concentration DC. */
        dcFrom?: string;
        outcome: "success" | "failure";
      }>
    | Readonly<{ kind: "dice"; purpose: string }>
  );

/** The same attack roll compared with a new Armor Class. */
type RecheckStep = Then &
  Readonly<{
    step: "recheck";
    roll: string;
    ac: number;
    outcome: "hit" | "miss" | "critical hit";
  }>;

/** `work` is every amount from the proposed damage to the damage taken. */
type DamageStep = Readonly<{
  step: "damage";
  id: string;
  to: CreatureId;
  from: string;
  type: string;
  work: readonly (
    | Readonly<{ start: number }>
    | Readonly<{ halvedBy: string; to: number }>
  )[];
  /** The damage step whose taken amount this one repeats. */
  sameAs?: string;
  taken: number;
  then: State;
}>;

export type Step = EventStep | ChoiceStep | RollStep | RecheckStep | DamageStep;

export type Scene = Readonly<{
  id: string;
  title: string;
  cites: readonly QuoteId[];
  rulings?: readonly RulingId[];
  /** Scenes that differ only in one open reading or one lawful order. */
  variantOf?: Readonly<{ group: string; label: string }>;
  /** What must be true at the start and no key of `start` can say. */
  setUp?: string;
  start: State;
  steps: readonly Step[];
  /** Exactly the keys whose value differs from `start`. */
  end: State;
  /** Questions that a wrong contract would ask. */
  notAsked?: readonly Readonly<{ after: string; what: string }>[];
  /** What would differ if registration order decided. Nothing may differ. */
  reverseWouldBreak: string;
  /** A likely mistake that shows here in every order of installation. */
  mistake?: string;
  /** What a restart at this question is most likely to lose. */
  restart: readonly Readonly<{ at: string; keep: string }>[];
}>;

/** Why an option is offered, or why one that a reader may expect is not. */
export type Reason = Readonly<{ by: QuoteId | RulingId; so: string }>;
/** For one choice. `offered` has exactly the options in `legal`. */
export type OptionReasons = Readonly<{
  offered: Readonly<Record<string, Reason>>;
  absent: Readonly<Record<string, Reason>>;
}>;

export type WrongAnswer = Readonly<{
  scene: string;
  at: string;
  kind:
    | "earlier question"
    | "another creature"
    | "sibling attack"
    | "not offered"
    | "question that no longer exists"
    | "sent twice";
  submitted: Readonly<{ meantFor: string; answer: string | number }>;
  why: string;
}>;
