// The kernel's interface with room for parts of a rule that Core can't read. All
// that is not here is kernel/host.ts, unchanged. New are `tells`, `possible` and
// `perform`, and `end` can ask.
import type * as Plain from "../kernel/host";
import type { Ref, Rule } from "../prototype/schema";

export { amountName } from "../kernel/host";
export type {
  Cause,
  Clause,
  Damage,
  Event,
  Id,
  Instance,
  Instead,
  Kernel,
  Lifetime,
  People,
  Price,
  Procedure,
  Work,
} from "../kernel/host";
type Id = Plain.Id;

/** Words of a Surface record that Core hands on and never looks into. */
export type Words = Readonly<{ kind: string }> & Readonly<Record<string, any>>;
/** An effect at `to`. In `begin` or `give` it has no `to` and is true meanwhile. */
export type UnreadOperation = Readonly<{
  kind: "host";
  to: Ref;
  words: Words;
}>;
/** The unread part that stands here, if one does. */
export const unreadIn = (one: { kind: string }): UnreadOperation | undefined =>
  one.kind === "host" ? (one as UnreadOperation) : undefined;

/** What an amount of the attack in progress is called. */
export type Amount = Parameters<typeof Plain.amountName>[0];
/** What unread words say about themselves before they run. */
export type Tells = Readonly<{
  /** True for a time, so it begins and ends with its rule. */
  lasts?: true;
  /** Damage, so it is part of the one fact that a save causes. */
  damage?: true;
  /** Amounts of the attack in progress that come out otherwise. */
  changes?: readonly Amount[];
}>;
export type UnreadDamage = Pick<Plain.Damage, "path" | "whole" | "halved"> &
  Readonly<{ words: Words }>;

export type Host<Step> = Omit<
  Plain.Host<Step>,
  "canPay" | "damage" | "end" | "savingThrow"
> &
  Readonly<{
    /**
     * `whom` is there for the repair that Tiny Hut needs: on whom a casting
     * would act. A host without the repair ignores it.
     */
    canPay: (
      payer: Id,
      price: Plain.Price,
      instance: Plain.Instance,
      whom?: readonly Id[],
    ) => boolean;
    /** A `dc` can be unread as well. */
    savingThrow: (
      cause: Plain.Cause,
      save: Readonly<{
        who: Id;
        ability: Parameters<Plain.Host<Step>["savingThrow"]>[1]["ability"];
        dcOf: Id;
        dc?: Words;
      }>,
    ) => Plain.Procedure<Step, boolean | undefined>;
    damage: (
      cause: Plain.Cause,
      damages: readonly (Plain.Damage | UnreadDamage)[],
    ) => Plain.Procedure<Step, void>;
    /** What ends can cost Hit Points, and then somebody may answer. */
    end: (instances: readonly Id[]) => Plain.Procedure<Step, void>;
    /** 14. Facts one to three. */
    tells: (words: Words) => Tells;
    /** 15. Fact four: could this, or anything, still concern this creature? */
    possible: (who: Id, cause: Plain.Cause, words?: Words) => boolean;
    /** 16. Fact five: every damage and drop comes back as an event. */
    perform: (
      cause: Plain.Cause,
      unread: Readonly<{ words: Words; to: readonly Id[] }>,
    ) => Plain.Procedure<Step, void>;
  }>;
export type KernelOf = <Step>(
  rules: ReadonlyMap<string, Rule>,
  host: Host<Step>,
) => Plain.Kernel<Step>;
