// The laws of the rule contract, without a battle. Given a proposed event or a
// fact and the rules in force, this says who may answer, at what price, with
// which operations and in what order, and it names every question by its cause.
// It keeps nothing between two calls and knows no rule by name.
// A copy of kernel/kernel.ts. Every change serves the parts it can't read and is
// marked "unread", but for the dead, whom ruling A88 passes over.
import { byId, text } from "../prototype/identity";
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
import { amountName, unreadIn } from "./host";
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
  Tells,
  UnreadDamage,
  UnreadOperation,
  Words,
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
        isTrueMeanwhile(statement) &&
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

  // ---- Whom an event concerns ----

  /** Whom the event concerns in the sense of this pattern, or nobody. */
  function concerned(
    pattern: Pattern,
    event: Event,
    instance: Instance,
    { if: conditions = [] }: Pick<Response, "if"> = {},
  ): People | undefined {
    if (pattern.kind !== event.kind || !isSameThing(pattern, event, instance))
      return undefined;
    const accepts = (who: Who, id: Id | undefined) =>
      who === "anyone" ||
      (id !== undefined &&
        (who === "another"
          ? id !== instance.on
          : id === (who === "me" ? instance.on : instance.source)));
    const own = peopleOf(instance);
    const left = oneByOne(event)
      .filter((who) =>
        Object.entries(pattern)
          .filter(([role]) => role in event.who)
          .every(([role, one]) => accepts(one as Who, who[role as Ref]?.[0])),
      )
      .map((who) => ({ ...who, ...own }))
      .filter((who) => conditions.every((one) => host.holds(one, who)));
    const { many } = event;
    if (left.length === 0 || !many) return left[0];
    const those = left.flatMap((who) => who[many] ?? []);
    return { ...event.who, ...own, [many]: those };
  }

  /** Everything the rules say about this event. It asks and changes nothing. */
  function responses(
    kind: Response["kind"],
    event: Event,
    instead?: Doing["instead"],
  ): readonly Due[] {
    return host.rulesInForce().flatMap((instance) =>
      statementsOf(instance).flatMap((statement, index): Due[] => {
        if (statement.kind !== kind) return [];
        const { may, do: operations } = statement;
        // A repeated save ends its own casting. It gives nobody anything twice.
        if (isOutdone(instance) && !onlyEndsItself(operations)) return [];
        const who = concerned(statement.event, event, instance, statement);
        if (!who) return [];
        const doing: Doing = {
          ...{ event, instance, who, instead },
          path: [...event.path, ["rule", instance.id, instance.at, index]],
          at: `${instance.at}/statements/${index}`,
          ...(event.spell === instance.rule ? { level: event.level } : {}),
        };
        return [
          {
            path: doing.path,
            label: `${ruleOf(instance).name} (${instance.on})`,
            waits: statement.wait !== undefined,
            onlyGivesOptions: onlyGivesOptions(operations),
            isReaction: !!may && may.pay.includes("reaction"),
            changes: amountsChanged(
              operations,
              who,
              event.happening,
              host.tells,
            ),
            isIdle: () =>
              (may !== undefined &&
                (!host.canPay(
                  ...([named(doing, may.by), may, instance] as const),
                  actsOn(operations, who),
                ) ||
                  !canDo(doing, operations))) ||
              (isOver(instance) && onlyEndsItself(operations)),
            run: () =>
              may
                ? offer(doing, may.by, may, operations)
                : perform(doing, operations),
          },
        ];
      }),
    );
  }

  // ---- "You can", its price, and what is done for it ----

  const causeOf = ({ instance, event, level }: Doing, path: Path): Cause => ({
    path,
    instance,
    event,
    level,
  });

  function* offer(
    doing: Doing,
    by: Ref,
    price: Price,
    operations: readonly Operation[],
  ): Play {
    const decider = named(doing, by);
    const yes = yield* host.ask({
      kind: "yes_no",
      cause: [...doing.path, "use it"],
      decider,
      about: ruleOf(doing.instance).name,
    });
    if (yes) yield* payAndDo(doing, decider, price, operations);
  }
  const payAndDo = (
    doing: Doing,
    payer: Id,
    price: Price,
    operations: readonly Operation[],
  ): Play =>
    host.pay(causeOf(doing, doing.path), payer, price, (level) =>
      perform(level === undefined ? doing : { ...doing, level }, operations),
    );

  function* perform(
    doing: Doing,
    operations: readonly Operation[],
    at = `${doing.at}/do`,
  ): Play {
    for (const [index, operation] of operations.entries())
      yield* performOne(doing, operation, `${at}/${index}`);
  }
  function* performOne(
    doing: Doing,
    operation: Operation,
    /** Where this operation is written in the rule. */
    here: string,
  ): Play {
    const path: Path = [...doing.path, ["do", here.slice(doing.at.length)]];
    const cause = causeOf(doing, path);
    const { instance } = doing;
    // Unread: it only has to say whether it is damage.
    const unread = unreadIn(operation);
    if (unread) {
      const { words } = unread;
      const to = everybody(doing, unread.to);
      if (host.tells(words).damage)
        yield* host.damage(cause, [{ path, words, whole: to, halved: [] }]);
      else yield* host.perform(cause, { words, to });
      return;
    }
    switch (operation.kind) {
      case "damage": {
        const whole = everybody(doing, operation.to);
        yield* host.damage(cause, [damageOf(doing, operation, path, whole)]);
        break;
      }
      case "save":
        yield* save(doing, path, operation, here);
        break;
      case "begin": {
        const { on, lasts, statements } = operation;
        const those =
          typeof on === "string"
            ? everybody(doing, on)
            : yield* some(doing, path, on);
        yield* host.begin(cause, {
          ...{
            on: those,
            at: here,
            states: statements.filter(isTrueMeanwhile),
          },
          lasts: (lasts.kind === "until_start_of_next_turn"
            ? { ...lasts, of: named(doing, lasts.of) }
            : lasts) as Lifetime,
        });
        break;
      }
      case "push":
        for (const who of everybody(doing, operation.who))
          yield* host.push(cause, {
            ...{ who, upTo: operation.upTo },
            awayFrom: named(doing, operation.awayFrom),
            by: named(doing, operation.by),
          });
        break;
      case "choose": {
        const chosen = Number(
          yield* host.ask({
            kind: "choose",
            cause: [...path, "which one"],
            decider: named(doing, operation.by),
            about: `choose for ${ruleOf(instance).name}`,
            among: operation.options.map(({ name }, id) => ({
              id: String(id),
              label: name,
            })),
          }),
        );
        const inside = `${here}/options/${chosen}/do`;
        yield* perform(doing, operation.options[chosen].do, inside);
        break;
      }
      case "attack":
        yield* attackAnew(doing, path, operation);
        break;
      case "take":
        for (const who of everybody(doing, operation.who))
          host.take(who, operation.action);
        break;
      case "cancel":
        doing.instead!("cancelled");
        break;
      case "stay_at_1":
        doing.instead!("stays_at_1");
        break;
      case "end_this":
        yield* host.end([instance.id]);
    }
  }

  /** Up to so many of those whom the event concerns. */
  function* some(
    doing: Doing,
    path: Path,
    on: Exclude<OperationOf<"begin">["on"], Ref>,
  ): Procedure<Step, readonly Id[]> {
    const those = everybody(doing, on.some);
    if (those.length < 2) return those;
    return (yield* host.ask({
      kind: "choose_some",
      cause: [...path, "whom"],
      decider: named(doing, on.by),
      about: `choose for ${ruleOf(doing.instance).name}`,
      among: those.map((id) => ({ id, label: id })),
      upTo: on.upTo,
    })) as readonly Id[];
  }

  const damageOf = (
    doing: Doing,
    { amount, type, dealer }: OperationOf<"damage">,
    path: Path,
    whole: readonly Id[],
    halved: readonly Id[] = [],
  ): Damage => ({
    ...{ path, amount, type, whole, halved },
    dealer: dealer === "nobody" ? undefined : named(doing, dealer),
  });

  /** Everybody saves, then all the damage is one fact, then the rest follows. */
  function* save(
    doing: Doing,
    path: Path,
    { who, ability, dc, onFail, onSuccess }: OperationOf<"save">,
    here: string,
  ): Play {
    const failed: Id[] = [];
    const made: Id[] = [];
    for (const id of everybody(doing, who)) {
      const saved = yield* host.savingThrow(
        causeOf(doing, [...path, ["saves", id]]),
        {
          ...{ who: id, ability, dcOf: named(doing, dc.of) },
          dc: unreadIn(dc)?.words,
        },
      );
      if (saved !== undefined) (saved ? made : failed).push(id);
    }
    const half = onSuccess === "half_damage";
    // Unread: what is done only on a failure never runs for whoever saved. If it
    // were damage and hadn't said so, their half would be lost without a trace.
    const cause = causeOf(doing, path);
    for (const one of half ? onFail : []) {
      const unread = unreadIn(one);
      if (unread) for (const id of made) host.possible(id, cause, unread.words);
    }
    const isDamage = (one: Operation) => {
      const unread = unreadIn(one);
      return unread ? host.tells(unread.words).damage : one.kind === "damage";
    };
    const branches = [
      ["onFail", onFail, failed, half ? made : []],
      ["onSuccess", half ? [] : onSuccess, made, []],
    ] as const;
    const damages = branches.flatMap(([name, operations, whole, halved]) =>
      operations.flatMap((one, index): (Damage | UnreadDamage)[] => {
        if (!isDamage(one)) return [];
        const { to } = one as OperationOf<"damage"> | UnreadOperation;
        const hurt = (ids: readonly Id[]) =>
          to === who || ids.length === 0 ? ids : everybody(doing, to);
        const at: Path = [...path, [name, index]];
        const unread = unreadIn(one);
        return unread
          ? [
              {
                ...{ path: at, words: unread.words },
                ...{ whole: hurt(whole), halved: hurt(halved) },
              },
            ]
          : [
              damageOf(
                ...([doing, one as OperationOf<"damage">, at] as const),
                ...([hurt(whole), hurt(halved)] as const),
              ),
            ];
      }),
    );
    if (damages.length > 0) yield* host.damage(causeOf(doing, path), damages);
    for (const [name, operations, ids] of branches) {
      if (ids.length === 0) continue;
      const those = { ...doing, who: { ...doing.who, [who]: ids } };
      for (const [index, one] of operations.entries())
        if (!isDamage(one))
          yield* performOne(those, one, `${here}/${name}/${index}`);
    }
  }

  /** What this creature may start. It answers no event. */
  function optionsOf(who: Id, path: Path) {
    const seen = new Set<string>();
    return inForce(who).flatMap(({ instance, index, statement }) => {
      if (statement.kind !== "give" || statement.effect.kind !== "option")
        return [];
      const { effect } = statement;
      const { id, rule, at, item = "" } = instance;
      const doing: Doing = {
        ...{ instance, who: peopleOf(instance) },
        path: [...path, ["option", id, at, index]],
        at: `${at}/statements/${index}/effect`,
      };
      // The same option from two attacks of a turn is one option.
      const same = text([rule, at, index, item]);
      if (seen.has(same)) return [];
      if (!host.canPay(who, effect, instance) || !canDo(doing, effect.do))
        return [];
      seen.add(same);
      const { name } = effect;
      return [{ id: text([id, at, index]), name, effect, doing }];
    });
  }

  /** With which weapon, and whom it could be made against now. */
  function attackFrom(
    { who, event, instance }: Doing,
    { by, weapon: which, at }: OperationOf<"attack">,
  ) {
    const attacker = who[by]![0];
    const weapon = which === "this_item" ? instance.item! : event!.weapon!.name;
    const possible = host
      .attackable(attacker, weapon)
      .filter((id) => at === "anyone" || id !== instance.on)
      .toSorted();
    return { attacker, weapon, possible };
  }
  /**
   * Nobody is offered something that could do nothing at all. The dead make no
   * saves, and unread words say themselves whom they can concern.
   */
  const canDo = (doing: Doing, operations: readonly Operation[]) =>
    operations.some((one) => {
      const cause = causeOf(doing, doing.path);
      const unread = unreadIn(one);
      if (unread)
        return everybody(doing, unread.to).some((id) =>
          host.possible(id, cause, unread.words),
        );
      if (one.kind === "save")
        return everybody(doing, one.who).some((id) => host.possible(id, cause));
      return (
        one.kind !== "attack" || attackFrom(doing, one).possible.length > 0
      );
    });
  function* attackAnew(
    doing: Doing,
    path: Path,
    operation: OperationOf<"attack">,
  ): Play {
    const { attacker, weapon, possible } = attackFrom(doing, operation);
    if (possible.length === 0) return;
    const { orNobody, withoutModifier = false } = operation;
    const among = possible.map((id) => ({
      id: text(["creature", id]),
      label: id,
    }));
    if (orNobody) among.push({ id: text(["nobody"]), label: "nobody" });
    const chosen =
      among.length === 1
        ? among[0].id
        : yield* host.ask({
            kind: "choose",
            cause: [...path, "whom to attack"],
            decider: attacker,
            about: "choose a target",
            among,
          });
    const target = possible.find((id) => text(["creature", id]) === chosen);
    if (target !== undefined)
      yield* host.attack(causeOf(doing, path), {
        ...{ attacker, target, weapon, withoutModifier },
      });
  }

  /** The next thing to do. What the order laws leave open is a true tie. */
  function* firstOf(path: Path, due: readonly Due[]): Procedure<Step, Due> {
    const free = due
      .filter((work) => !due.some((one) => comesFirst(one, work)))
      .map((work) => ({ id: text(work.path), label: work.label, work }))
      .toSorted(byId);
    if (free.length === 1) return free[0].work;
    // "The person whose turn it is decides the order" (rules-glossary.md:1297).
    const chosen = yield* host.ask({
      kind: "choose",
      cause: [...path, "what is next"],
      decider: "whose turn it is",
      about: "what happens next",
      among: free.map(({ id, label }) => ({ id, label })),
    });
    return free.find(({ id }) => id === chosen)!.work;
  }

  /** What a rule ends by an event, and not by its own conditions. */
  const endedBy = (event: Event): readonly Id[] =>
    host
      .rulesInForce()
      .filter((instance) =>
        statementsOf(instance).some(
          ({ kind, ...statement }) =>
            kind === "end" &&
            "when" in statement &&
            "kind" in statement.when &&
            concerned(statement.when, event, instance),
        ),
      )
      .map(({ id }) => id);

  return {
    inForce,
    over,
    *before(standing, own = []) {
      let instead: Instead;
      const done = new Set<string>();
      for (;;) {
        const event = instead ? undefined : standing();
        if (!event) return instead;
        const left = [
          ...own,
          ...responses("before", event, (what) => (instead = what)),
        ].filter(({ path, isIdle }) => !done.has(text(path)) && !isIdle?.());
        if (left.length === 0) return undefined;
        const next = yield* firstOf(event.path, left);
        done.add(text(next.path));
        yield* next.run();
      }
    },
    *happened(path, events, own = []) {
      const all = events.flatMap(alsoHappened);
      const due = all.flatMap((event) => responses("after", event));
      // Whatever ends here was still there when its work became due.
      yield* host.end(all.flatMap(endedBy));
      let left = [...own, ...due.filter(({ waits }) => !waits)];
      for (;;) {
        left = left.filter(({ isIdle }) => !isIdle?.());
        if (left.length === 0) return due.filter(({ waits }) => waits);
        const next = yield* firstOf(path, left);
        left = left.filter((other) => other !== next);
        yield* next.run();
      }
    },
    options: (who) => optionsOf(who, []).map(({ id, name }) => ({ id, name })),
    *use(who, option, path) {
      const chosen = optionsOf(who, path).find(({ id }) => id === option);
      if (chosen)
        yield* payAndDo(chosen.doing, who, chosen.effect, chosen.effect.do);
    },
  };
}

// ---- Reading a rule, without anybody who has it ----

const everybody = ({ who, path }: Doing, ref: Ref): readonly Id[] => {
  const ids = who[ref];
  if (!ids) throw new Error(`${text(path)} has no ${ref}`);
  return ids;
};
function named(doing: Doing, ref: Ref): Id {
  const [id, ...others] = everybody(doing, ref);
  if (id === undefined || others.length > 0)
    throw new Error(`${text(doing.path)} has not one ${ref}`);
  return id;
}

const isTrueMeanwhile = (
  statement: Statement,
): statement is Clause["statement"] =>
  statement.kind === "give" || statement.kind === "change";
/** Damage that a creature dealt was also taken. */
const alsoHappened = (event: Event): readonly Event[] =>
  event.kind === "damage_taken" && event.who.dealer
    ? [event, { ...event, kind: "damage_dealt" }]
    : [event];
/** The event with one creature in every place, once for each it concerns. */
const oneByOne = ({ who, many }: Event): readonly People[] => {
  const all = many ? (who[many] ?? []) : [];
  return many && all.length > 0
    ? all.map((id) => ({ ...who, [many]: [id] }))
    : [who];
};
/** The weapon and the spell of a pattern. */
function isSameThing(
  pattern: Pattern,
  { spell, weapon }: Event,
  { rule, item }: Instance,
): boolean {
  if (pattern.kind === "spell_cast")
    return (
      pattern.spell === "any" ||
      spell === (pattern.spell === "this_spell" ? rule : pattern.spell.id)
    );
  if (!("weapon" in pattern) || pattern.weapon === "any") return true;
  const { weapon: wanted } = pattern;
  if (wanted === "this_item") return weapon!.name === item;
  return !(wanted.but && weapon!.name === item) && weapon![wanted.is];
}

/** Every operation in these, also inside a save or a choice. */
const everyOperation = (
  operations: readonly Operation[],
): readonly Operation[] =>
  operations.flatMap((one) => [
    one,
    ...(one.kind === "save"
      ? everyOperation([
          ...one.onFail,
          ...(one.onSuccess === "half_damage" ? [] : one.onSuccess),
        ])
      : one.kind === "choose"
        ? everyOperation(one.options.flatMap((option) => option.do))
        : []),
  ]);
/** On whom these act, and so whom a casting has to reach. */
const actsOn = (operations: readonly Operation[], who: People) =>
  everyOperation(operations).flatMap((one) => {
    const { to } = (unreadIn(one) ?? one) as { to?: Ref };
    const ref = one.kind === "save" ? one.who : to;
    return ref ? (who[ref] ?? []) : [];
  });
const onlyEndsItself = (operations: readonly Operation[]): boolean =>
  everyOperation(operations).every(
    ({ kind }) => kind === "end_this" || kind === "save",
  );

/** Giving somebody a choice for later changes nothing until it is taken. */
const onlyGivesOptions = (operations: readonly Operation[]): boolean =>
  operations.every(
    (one) =>
      one.kind === "begin" &&
      one.statements.every(
        (statement) =>
          statement.kind === "give" && statement.effect.kind === "option",
      ),
  );
/**
 * The amounts of this attack that these operations can change. What lasts
 * longer than the attack is no change to this attack in particular.
 */
const amountsChanged = (
  operations: readonly Operation[],
  who: People,
  happening: string | undefined,
  tells: (words: Words) => Tells,
): readonly string[] =>
  everyOperation(operations).flatMap((one) => {
    if (one.kind !== "begin" || one.lasts.kind !== "this_attack") return [];
    const { on, statements } = one;
    const creatures = who[typeof on === "string" ? on : on.some] ?? [];
    return statements.flatMap((statement) => {
      const effect = statement.kind === "give" ? statement.effect : undefined;
      const amounts =
        statement.kind === "change"
          ? [statement.amount]
          : effect?.kind === "resistance"
            ? (["damage_taken"] as const)
            : effect && unreadIn(effect)
              ? (tells(unreadIn(effect)!.words).changes ?? [])
              : [];
      return amounts.flatMap((amount) =>
        creatures.map((id) => amountName(amount, happening!, id)),
      );
    });
  });

/** The order that follows from what the work is. All else is a true tie. */
function comesFirst<Step>(one: Work<Step>, other: Work<Step>): boolean {
  // What changes an amount comes before whatever is made from that amount.
  if (one.changes?.some((amount) => other.reads?.includes(amount))) return true;
  if (other.changes?.some((amount) => one.reads?.includes(amount)))
    return false;
  // An option for later changes nothing now, so nobody needs to place it.
  if (one.onlyGivesOptions || other.onlyGivesOptions)
    return one.onlyGivesOptions === true && !other.onlyGivesOptions;
  // A ruling of the owner places its own work before or after a Reaction.
  if (one.ruled && other.isReaction) return one.ruled === "before_reactions";
  if (other.ruled && one.isReaction) return other.ruled === "after_reactions";
  // "Immediately after its trigger" (playing-the-game.md:697).
  return one.isReaction === true && !other.isReaction;
}
