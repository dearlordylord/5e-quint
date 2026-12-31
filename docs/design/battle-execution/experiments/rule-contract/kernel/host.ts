// What the rule kernel may ask of whoever owns the battle. It is shaped like
// `OrderedHitOperations` in packages/battle-runtime/src/ordered-hit.ts: every
// answer comes back through a generator, so an owner can stop at any question
// and replay from its own accepted answers. The kernel gets nothing else.
import { text } from "../prototype/identity";
import type { Path } from "../prototype/identity";
import type {
  Ability,
  Amount,
  Condition,
  Cost,
  DamageType,
  EventKind,
  Lasts,
  Operation,
  Ref,
  Rule,
  Statement,
} from "../prototype/schema";

export type Procedure<Step, Value> = Generator<Step, Value, unknown>;
export type Id = string;
export type People = Partial<Record<Ref, readonly Id[]>>;

/** A rule that something has for a time, as far as the kernel may know. */
export type Instance = Readonly<{
  id: Id;
  rule: string;
  /** Where in the rule its statements are. Empty for the rule itself. */
  at: string;
  on: Id;
  item?: string;
  source?: Id;
  /** Which casting began it, and how many beginnings came before. */
  casting?: string;
  since?: number;
  /** The one attack or fall that it was begun for. */
  onlyFor?: string;
}>;

/** Something proposed, or a fact. Its owner names the cause. */
export type Event = Readonly<{
  path: Path;
  kind: EventKind;
  who: People;
  /** The place that can hold several creatures at once. */
  many?: Ref;
  /** The attack or the fall it is part of. */
  happening?: string;
  weapon?: Readonly<{ name: string; melee: boolean; light: boolean }>;
  spell?: string;
  /** A casting that has succeeded: the level of its slot. */
  level?: number;
  amount?: number;
  damage?: string;
}>;

/** On whose behalf something is done, and what a question about it is named by. */
export type Cause = Readonly<{
  path: Path;
  instance: Instance;
  event?: Event;
  /** The level of the casting that does this, if one does. */
  level?: number;
}>;
export type Price = Readonly<{
  pay: "nothing" | readonly Cost[];
  oncePerTurn?: string;
}>;
export type Choices = readonly Readonly<{ id: string; label: string }>[];
/** Named by its cause alone. Its owner adds the history that led here. */
export type Question = Readonly<{
  cause: Path;
  decider: Id | "whose turn it is";
  about: string;
}> &
  (
    | Readonly<{ kind: "yes_no" }>
    | Readonly<{ kind: "choose"; among: Choices }>
    | Readonly<{ kind: "choose_some"; among: Choices; upTo: number }>
  );
/** `Lasts` of a rule, with the creature itself for its place in the rule. */
export type Lifetime =
  | Exclude<Lasts, { of: Ref }>
  | Readonly<{ kind: "until_start_of_next_turn"; of: Id }>;
/** One amount, rolled once, for everybody here at the same moment. */
export type Damage = Readonly<{
  path: Path;
  amount: Amount;
  type: DamageType | "weapon_damage_type" | "untyped";
  dealer: Id | undefined;
  whole: readonly Id[];
  halved: readonly Id[];
}>;

export type Host<Step> = Readonly<{
  // ---- Facts to read, always as they are after the last change ----
  /** 1. Every rule that anything has now. */
  rulesInForce: () => readonly Instance[];
  /** 2. Is this condition, written in a rule, true of these creatures? */
  holds: (condition: Condition, who: People) => boolean;
  /** 3. Could this creature pay this price now? */
  canPay: (payer: Id, price: Price, instance: Instance) => boolean;
  /** 4. Whom could this creature attack with this weapon now? */
  attackable: (attacker: Id, weapon: string) => readonly Id[];

  // ---- Questions to ask, costs to charge ----
  /** 5. */
  ask: (
    question: Question,
  ) => Procedure<Step, boolean | string | readonly string[]>;
  /**
   * 6. Charges the price once and goes on with `then`, unless what was paid for
   * is stopped first. A casting is such a price: others may answer it.
   */
  pay: (
    cause: Cause,
    payer: Id,
    price: Price,
    then: (level?: number) => Procedure<Step, void>,
  ) => Procedure<Step, void>;

  // ---- Amounts to roll, changes to apply ----
  /** 7. `undefined` when there is nobody left to save. */
  savingThrow: (
    cause: Cause,
    save: Readonly<{ who: Id; ability: Ability; dcOf: Id }>,
  ) => Procedure<Step, boolean | undefined>;
  /** 8. All of it is one fact, with everything that follows from it. */
  damage: (cause: Cause, damages: readonly Damage[]) => Procedure<Step, void>;
  /**
   * 9. `states` says as values what is true meanwhile, so that the battle can
   * keep it as its own and read it later without the kernel or the rule.
   */
  begin: (
    cause: Cause,
    begun: Readonly<{
      on: readonly Id[];
      at: string;
      lasts: Lifetime;
      states: readonly Clause["statement"][];
    }>,
  ) => Procedure<Step, void>;
  /**
   * 10. All that is owed has been collected. These are over now, and so is
   * whatever the last changes or this have ended. There may be none of either.
   */
  end: (instances: readonly Id[]) => void;
  /** 11. */
  push: (
    cause: Cause,
    push: Readonly<{ who: Id; awayFrom: Id; upTo: number; by: Id }>,
  ) => Procedure<Step, void>;
  /** 12. */
  attack: (
    cause: Cause,
    attack: Readonly<{
      attacker: Id;
      target: Id;
      weapon: string;
      withoutModifier: boolean;
    }>,
  ) => Procedure<Step, void>;
  /** 13. */
  take: (
    who: Id,
    action: Extract<Operation, { kind: "take" }>["action"],
  ) => void;
}>;

/** The name of an amount that one work reads and another can change. */
export const amountName = (
  amount: "damage_taken" | "damage_dice",
  happening: string,
  creature: Id,
) => text([amount, happening, creature]);

/** How a ruling of the owner places its own work and a Reaction. */
export type Ruled =
  | "before_reactions"
  | "after_reactions"
  | "tied_with_reactions";
/** Something that has become due: from a rule, or from the owner itself. */
export type Work<Step> = Readonly<{
  path: Path;
  label: string;
  /** The amounts it is made from, and those that it can still change. */
  reads?: readonly string[];
  changes?: readonly string[];
  isReaction?: boolean;
  ruled?: Ruled;
  onlyGivesOptions?: boolean;
  /** There is nothing left that it could do, or nobody to do it. */
  isIdle?: () => boolean;
  run: () => Procedure<Step, void>;
}>;

/** What a gift or a change of a rule is, and whose. */
export type Clause = Readonly<{
  instance: Instance;
  index: number;
  statement: Extract<Statement, { kind: "give" | "change" }>;
}>;
/** What happens instead of the event that was proposed. */
export type Instead = "cancelled" | "stays_at_1" | undefined;
/** What the owner of the battle may ask of the kernel. */
export type Kernel<Step> = Readonly<{
  /** The gifts and changes this creature has, for this attack or fall if any. */
  inForce: (creature: Id, happening?: string) => readonly Clause[];
  /** What is over by its own conditions. */
  over: () => readonly Id[];
  /**
   * Offers whatever may still change the event, until nothing is left or it no
   * longer stands. Its owner is asked again each time whether it stands.
   */
  before: (
    standing: () => Event | undefined,
    own?: readonly Work<Step>[],
  ) => Procedure<Step, Instead>;
  /**
   * These are facts, all at once. Does everything that they make due, together
   * with the owner's `own`, and returns what is owed until the attack is over.
   */
  happened: (
    path: Path,
    events: readonly Event[],
    own?: readonly Work<Step>[],
  ) => Procedure<Step, readonly Work<Step>[]>;
  /** What this creature may start now, and starting it. */
  options: (who: Id) => readonly Readonly<{ id: string; name: string }>[];
  use: (who: Id, option: string, path: Path) => Procedure<Step, void>;
}>;
export type KernelOf = <Step>(
  rules: ReadonlyMap<string, Rule>,
  host: Host<Step>,
) => Kernel<Step>;
