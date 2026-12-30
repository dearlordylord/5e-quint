// The laws of the rule contract, without a battle. Given a proposed event or a
// fact and the rules in force, this says who may answer, at what price, with
// which operations and in what order, and it names every question by its cause.
// It keeps nothing between two calls and knows no rule by name.
import { text } from "../prototype/identity";
import type { Path } from "../prototype/identity";
import type {
  Operation,
  Pattern,
  Ref,
  Response,
  Rule,
  Statement,
  Who,
} from "../prototype/schema";
import type {
  Cause,
  Clause,
  Damage,
  Event,
  Host,
  Id,
  Instance,
  Instead,
  Kernel,
  Lifetime,
  People,
  Price,
  Procedure,
  Work,
} from "./host";

/** On whose behalf something is done, and what the rule calls everybody. */
type Doing = Cause &
  Readonly<{
    who: People;
    /** Where the clause is written. */
    at: string;
    instead?: (what: Instead) => void;
  }>;
type OperationOf<K extends Operation["kind"]> = Extract<Operation, { kind: K }>;

export function kernelOf<Step>(
  rules: ReadonlyMap<string, Rule>,
  host: Host<Step>,
): Kernel<Step> {
  type Play = Procedure<Step, void>;
  type Due = Work<Step> & Readonly<{ waits?: boolean }>;

  // ---- What a rule says, and whether it says it now ----

  const ruleOf = ({ rule }: Instance) => rules.get(rule)!;
  function statementsOf(instance: Instance): readonly Statement[] {
    const place = instance.at
      .split("/")
      .slice(1)
      .reduce((at: any, key) => at?.[key], ruleOf(instance));
    if (!place?.statements) throw new Error(`${instance.id} begins nowhere`);
    return place.statements;
  }
  const isOver = ({ id }: Instance) =>
    !host.rulesInForce().some((one) => one.id === id);

  /**
   * "The effects of the same spell cast multiple times don't combine", and "the
   * most recent effect applies if the castings are equally potent" (spells.md:254).
   * What a casting begins never depends on its slot here, so all are equally potent.
   */
  function isOutdone(instance: Instance): boolean {
    if (instance.at === "" || !ruleOf(instance).spell) return false;
    const { since = 0 } = instance;
    const castingOf = ({ casting, id }: Instance) => casting ?? id;
    return host
      .rulesInForce()
      .some(
        (one) =>
          one.rule === instance.rule &&
          one.at !== "" &&
          one.on === instance.on &&
          castingOf(one) !== castingOf(instance) &&
          ((one.since ?? 0) === since
            ? one.id > instance.id
            : (one.since ?? 0) > since),
      );
  }
  const peopleOf = ({ on, source }: Instance): People => ({
    me: [on],
    ...(source === undefined ? {} : { source: [source] }),
  });
  /** What was begun for one attack or fall is there only for that one. */
  const inForce = (creature: Id, happening?: string): readonly Clause[] =>
    host.rulesInForce().flatMap((instance) => {
      const { on, onlyFor = happening } = instance;
      if (on !== creature || onlyFor !== happening || isOutdone(instance))
        return [];
      return statementsOf(instance).flatMap((statement, index) =>
        (statement.kind === "give" || statement.kind === "change") &&
        (statement.while ?? []).every((one) =>
          host.holds(one, peopleOf(instance)),
        )
          ? [{ instance, index, statement }]
          : [],
      );
    });
  const over = () =>
    host
      .rulesInForce()
      .filter((instance) =>
        statementsOf(instance).some(
          (statement) =>
            statement.kind === "end" &&
            !("kind" in statement.when) &&
            statement.when.every((one) => host.holds(one, peopleOf(instance))),
        ),
      )
      .map(({ id }) => id);

  return {
    inForce,
    over,
    *before(standing, own = []) {
      if (standing()) for (const { run } of own) yield* run();
      return undefined;
    },
    *happened(_path, _events, own = []) {
      for (const { isIdle, run } of own) if (!isIdle?.()) yield* run();
      host.end([]);
      return [];
    },
    options: () => [],
    *use() {},
  };
}
