// The shared Core. It reads rules only as data, collects every rule that has
// something to say before it asks anything, and alone orders, asks, charges and
// changes the world. No rule is named here.
import { byId, byText, digest, repeated, text } from "./identity";
import type { Path } from "./identity";
import { decodeRule } from "./schema";
import type {
  Ability,
  Amount,
  Condition,
  Cost,
  DamageType,
  EventKind,
  Given,
  Lasts,
  Operation,
  Pattern,
  Ref,
  Response,
  Rule,
  Span,
  Spell,
  Statement,
  Who,
} from "./schema";

// ---- The world, as JSON ----

type Id = string;
export type Weapon = Readonly<{
  attackBonus: number;
  abilityModifier: number;
  dice: Readonly<{ count: number; sides: number }>;
  type: DamageType;
  melee: boolean;
}>;
export type Creature = {
  /** A monster dies at 0 Hit Points. A character falls Unconscious. */
  kind: "character" | "monster";
  humanoid: boolean;
  size: "large_or_smaller" | "larger";
  hp: number;
  maxHp: number;
  temporaryHp: number;
  dead: boolean;
  /** Unconscious at 1 Hit Point (rules-glossary.md:1004). */
  knockedOut: boolean;
  deathSaveFailures: number;
  ac: number;
  saves: Partial<Record<Ability, number>>;
  spellSaveDc?: number;
  slots: Record<string, number>;
  /** Castings that a feature gives without a slot, by spell. */
  freeCastings: Record<string, number>;
  reaction: boolean;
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
  until?:
    | Readonly<{ attack: Id }>
    | Readonly<{ turnOf: Id; fromRound: number }>;
};
export type World = {
  /** How many actions are over. It keeps two equal attacks apart. */
  settled: number;
  round: number;
  /** Initiative order. `turn` is whose turn it is. */
  order: readonly Id[];
  turn: Id;
  /** Who has cast a spell with a slot on this turn. */
  castWithSlot: readonly Id[];
  creatures: Record<Id, Creature>;
  rules: Instance[];
};
export type Action =
  | Readonly<{ kind: "attack"; attacker: Id; target: Id; weapon: string }>
  | Readonly<{
      kind: "cast";
      caster: Id;
      spell: string;
      target: Id;
    }>
  | Readonly<{ kind: "move"; who: Id; to: readonly [number, number] }>
  | Readonly<{ kind: "end_turn" }>
  /** What a save holds before the first action, and after the table's facts. */
  | Readonly<{ kind: "nothing" }>;

// ---- Questions, answers and what is saved ----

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
    | Readonly<{
        kind: "choose";
        among: readonly Readonly<{ id: string; label: string }>[];
      }>
  );
export type Answer = boolean | readonly number[] | string;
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
/** What the table is told, in order. A judge can hold every number to account. */
export type Added = Readonly<{ from: string; amount: number; die?: number }>;
export type Halving = Readonly<{ halvedBy: string; to: number }>;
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
      mode?: RollMode;
      ac?: number;
      /** A save: what it is against, the DC and the damage that set the DC. */
      against?: string;
      dc?: number;
      dcFrom?: string;
      outcome?: Outcome;
    }>
  /** The same roll against another Armor Class. */
  | Readonly<{
      kind: "compared";
      roll: string;
      ac: number;
      outcome: Outcome;
    }>
  | Readonly<{ kind: "failed_without_a_roll"; by: Id; against: string }>
  | Readonly<{
      kind: "damage";
      id: string;
      to: Id;
      from: string;
      type: DamageType | "untyped";
      start: number;
      work: readonly (Halving | Readonly<{ preventedBy: string }>)[];
      taken: number;
      /** The damage whose amount this one repeats. */
      sameAs?: string;
    }>
  | Readonly<{ kind: "began"; rule: string; on: Id; source: Id }>;
type RollMode = "normal" | "advantage" | "disadvantage";
type Outcome = "hit" | "miss" | "critical hit" | "success" | "failure";
/** Sees every fact at the moment it is told, before the world changes. */
export type Watch = (fact: Fact, world: World) => void;
export type Opened = Readonly<{ world: World; facts: readonly Fact[] }> &
  (
    | Readonly<{ state: "asks"; question: Question }>
    | Readonly<{ state: "settled" }>
  );
export class Refused extends Error {}

/** Replays the action from the settled world up to the first open question. */
export function open(save: Save, watch?: Watch): Opened {
  const rules = decodeAll(save.rules);
  isWhole(save.world, rules);
  const world = structuredClone(save.world);
  const facts: Fact[] = [];
  const tell = (fact: Fact) => {
    facts.push(fact);
    watch?.(fact, world);
  };
  const table: Table = {
    world,
    rules,
    reading: save.concentration,
    tell,
    history: digest(
      { ...world, rules: world.rules.toSorted(byId) },
      [...rules.values()].toSorted(byId),
      save.concentration,
      save.action,
    ),
  };
  const play = act(table, save.action);
  let step = play.next();
  for (const { to, answer } of save.answers) {
    if (step.done) throw new Refused(`No question for ${to}`);
    const question = step.value;
    if (question.id !== to || !fits(question, answer))
      throw new Refused(`Not an answer to ${question.id}`);
    table.history = digest(table.history, to, answer);
    step = play.next(answer);
  }
  return step.done
    ? { state: "settled", world, facts }
    : { state: "asks", question: step.value, world, facts };
}

/** Nothing has two meanings, and nothing belongs to somebody who isn't there. */
function isWhole(
  { creatures, order, turn, rules: instances }: World,
  rules: ReadonlyMap<string, Rule>,
) {
  const twice = repeated(instances.map(({ id }) => id)) ?? repeated(order);
  if (twice !== undefined) throw new Refused(`Two things are ${twice}`);
  const ids = [turn, ...order].concat(
    instances.flatMap(({ on, source }) => [on, source ?? on]),
  );
  for (const id of ids)
    if (!Object.hasOwn(creatures, id)) throw new Refused(`Nobody is ${id}`);
  for (const { rule } of instances)
    if (!rules.has(rule)) throw new Refused(`There is no rule ${rule}`);
}

/** Accepts one answer to the open question, or refuses and changes nothing. */
export function submit(save: Save, questionId: string, answer: unknown): Save {
  const now = open(save);
  if (now.state !== "asks") throw new Refused("Nothing is asked.");
  if (now.question.id !== questionId)
    throw new Refused(`The open question is ${now.question.id}`);
  if (!fits(now.question, answer)) throw new Refused("Not a possible answer.");
  return { ...save, answers: [...save.answers, { to: questionId, answer }] };
}

function fits(question: Question, answer: unknown): answer is Answer {
  if (question.kind === "yes_no") return typeof answer === "boolean";
  if (question.kind === "choose")
    return question.among.some(({ id }) => id === answer);
  const { count, sides } = question;
  return (
    Array.isArray(answer) &&
    answer.length === count &&
    answer.every((die) => Number.isInteger(die) && die >= 1 && die <= sides)
  );
}

function decodeAll(documents: readonly unknown[]) {
  const rules = new Map<string, Rule>();
  for (const document of documents) {
    const rule = decodeRule(document);
    if (rules.has(rule.id)) throw new Refused(`Two rules are ${rule.id}`);
    rules.set(rule.id, rule);
  }
  return rules;
}

/** What is true of a creature now, once every rule has had its say. */
export function look({ world, rules }: Pick<Save, "world" | "rules">, id: Id) {
  const table: Table = {
    world,
    rules: decodeAll(rules),
    reading: "turn_owner_orders",
    tell: () => undefined,
    history: "",
  };
  const paralyzed = given(table, id).some(({ kind }) => kind === "condition");
  const unconscious = isUnconscious(table, id);
  return {
    armorClass: armorClass(table, id),
    resistsAllDamage: given(table, id).some(
      (effect) => effect.kind === "resistance" && effect.to === "all",
    ),
    conditions: [
      ...(paralyzed || unconscious ? ["Incapacitated"] : []),
      ...(paralyzed ? ["Paralyzed"] : []),
      ...(unconscious ? ["Prone", "Unconscious"] : []),
    ],
    concentratesOn: world.rules.find(
      ({ concentration, source }) => concentration && source === id,
    )?.rule,
  };
}

// ---- One play ----

type Play = Generator<Question, void, Answer>;
type Asking<A> = Generator<Question, A, Answer>;
type Table = Readonly<{
  world: World;
  rules: ReadonlyMap<string, Rule>;
  reading: ConcentrationReading;
  tell: (fact: Fact) => void;
}> & {
  /** A digest of the world this action began in and every accepted answer. */
  history: string;
};
type Event = Readonly<{
  id: Path;
  kind: EventKind;
  who: Partial<Record<Ref, Id>>;
  attack?: Readonly<{ id: Id; weapon: string }>;
  spell?: string;
  amount?: number;
  damage?: string;
}>;
/** Something that a real event has made due. */
type Work = Readonly<{
  id: Path;
  label: string;
  kind: "rule" | "concentration_save" | "attack_damage";
  isReaction: boolean;
  changesThisAttack: boolean;
  /** Nothing it could still do, or nobody left to pay. */
  isIdle: () => boolean;
  run: () => Play;
}>;

const roundDown = Math.floor;
const sum = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);
/** The id of a question that is asked here and now. */
const idOf = ({ history }: Table, path: Path, purpose: Path, decider: Id) =>
  text([history, ...path, ["asks", ...purpose], ["of", decider]]);

function* act(table: Table, action: Action): Play {
  const { world } = table;
  if (action.kind === "nothing") return;
  const people =
    action.kind === "attack"
      ? [action.attacker, action.target]
      : action.kind === "cast"
        ? [action.caster, action.target]
        : action.kind === "move"
          ? [action.who]
          : [];
  for (const id of people)
    if (!Object.hasOwn(world.creatures, id))
      throw new Refused(`Nobody is ${id}`);
  const number: Path = [["action", world.settled]];
  if (action.kind === "attack") yield* attack(table, number, action);
  else if (action.kind === "cast") yield* cast(table, number, action);
  else if (action.kind === "end_turn") yield* endTurn(table, number);
  else {
    world.creatures[action.who].at = action.to;
    endWhatIsOver(table);
  }
  world.settled += 1;
}

function* attack(
  table: Table,
  within: Path,
  action: Extract<Action, { kind: "attack" }>,
): Play {
  const { world } = table;
  const { attacker, target } = action;
  const { weapons } = world.creatures[attacker];
  if (!Object.hasOwn(weapons, action.weapon))
    throw new Refused(`${attacker} has no ${action.weapon}`);
  const weapon = weapons[action.weapon];
  if (isIncapacitated(table, attacker))
    throw new Refused(`${attacker} can't take an action`);
  if (world.creatures[target].dead) throw new Refused(`${target} is dead`);
  const path: Path = [...within, ["attack", attacker, target, action.weapon]];
  const id = text(path);
  const mode = rollMode(table, attacker, target);
  const dice = yield* roll(table, path, attacker, "attack roll", {
    count: mode === "normal" ? 1 : 2,
    sides: 20,
  });
  const natural =
    mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
  const add = [
    { from: "attack bonus", amount: weapon.attackBonus },
    ...(yield* diceFromRules(table, path, attacker, "attack_roll")),
  ];
  const total = natural + sum(add.map(({ amount }) => amount));
  const critical =
    natural === 20 ||
    (isHelpless(table, target) && distance(table, attacker, target) <= 5);
  const hits = () =>
    natural === 20 || (natural !== 1 && total >= armorClass(table, target, id));
  let ac = armorClass(table, target, id);
  const reached = () => (!hits() ? "miss" : critical ? "critical hit" : "hit");
  table.tell({
    kind: "rolled",
    what: "attack",
    ...{ id, by: attacker, target, mode, dice, add, total, ac },
    outcome: reached(),
  });
  const outcome = (kind: "attack_hit" | "attack_missed"): Event => ({
    id: [...path, kind],
    kind,
    who: { attacker, target },
    attack: { id, weapon: action.weapon },
  });

  yield* beforeItIsFinal(table, () => {
    const now = armorClass(table, target, id);
    if (now !== ac)
      table.tell({ kind: "compared", roll: id, ac: now, outcome: reached() });
    ac = now;
    return hits() ? outcome("attack_hit") : undefined;
  });
  if (hits()) {
    const hit = outcome("attack_hit");
    yield* itHappened(table, hit, [
      {
        id: [...hit.id, "damage"],
        label: "the attack's damage",
        kind: "attack_damage",
        isReaction: false,
        changesThisAttack: false,
        isIdle: () => world.creatures[target].dead,
        *run() {
          const { count, sides } = weapon.dice;
          const rolled = yield* roll(table, hit.id, attacker, "damage roll", {
            count: critical ? count * 2 : count,
            sides,
          });
          const add = [
            { from: "ability modifier", amount: weapon.abilityModifier },
          ];
          const amount = sum(rolled) + weapon.abilityModifier;
          tellDamageRoll(table, hit.id, attacker, rolled, add, amount);
          yield* dealDamage(table, {
            id: [...hit.id, "damage"],
            from: { attack: id },
            named: action.weapon,
            dealer: attacker,
            target,
            amount: { start: amount, work: [], now: amount },
            type: weapon.type,
            critical,
            canKnockOut: weapon.melee,
          });
        },
      },
    ]);
  } else yield* itHappened(table, outcome("attack_missed"));
  world.rules = world.rules.filter(
    ({ until }) => !(until && "attack" in until && until.attack === id),
  );
}

function* cast(
  table: Table,
  within: Path,
  action: Extract<Action, { kind: "cast" }>,
): Play {
  const { world } = table;
  const { caster, target } = action;
  const rule = table.rules.get(action.spell);
  const knows = world.rules.some(
    (known) =>
      known.rule === action.spell && known.at === "" && known.on === caster,
  );
  if (!rule?.spell || !knows)
    throw new Refused(`${caster} doesn't have ${action.spell}`);
  if (isIncapacitated(table, caster))
    throw new Refused(`${caster} can't take an action`);
  if (waysToCast(table, caster, rule).length === 0)
    throw new Refused(`${caster} can't pay for ${action.spell}`);
  const id: Path = [...within, ["cast", caster, rule.id, target]];
  yield* payForCasting(table, id, caster, rule);
  if (needsConcentration(rule)) endConcentration(table, caster);
  const event: Event = {
    id,
    kind: "spell_cast",
    who: { caster, target },
    spell: rule.id,
  };
  yield* beforeItIsFinal(table, () => event);
  yield* itHappened(table, event);
}

function* endTurn(table: Table, within: Path): Play {
  const { world } = table;
  yield* itHappened(table, {
    id: [...within, ["turn_ends", world.turn]],
    kind: "turn_ends",
    who: { creature: world.turn },
  });
  let next = world.order.indexOf(world.turn);
  do {
    next += 1;
    if (next === world.order.length) {
      next = 0;
      world.round += 1;
    }
  } while (world.creatures[world.order[next]].dead);
  world.turn = world.order[next];
  const creature = world.creatures[world.turn];
  if (creature.hp === 0) throw new Error("Death Saving Throws are not built.");
  creature.reaction = true;
  world.castWithSlot = [];
  world.rules = world.rules.filter(
    ({ until }) =>
      !(
        until &&
        "turnOf" in until &&
        until.turnOf === world.turn &&
        world.round >= until.fromRound
      ),
  );
  endWhatIsOver(table);
}

// ---- Before and after an event ----

/** Offers whatever may still change the event, until nothing is left to offer. */
function* beforeItIsFinal(table: Table, proposed: () => Event | undefined) {
  const done = new Set<string>();
  for (;;) {
    const event = proposed();
    if (!event) return;
    const left = responses(table, "before", event).filter(
      ({ id, isIdle }) => !done.has(text(id)) && !isIdle(),
    );
    if (left.length === 0) return;
    const work = yield* firstOf(table, event, left);
    done.add(text(work.id));
    yield* work.run();
  }
}

/**
 * The event is a fact. What it makes due is collected before anything ends, so
 * a rule that ends here still owes its work.
 */
function* itHappened(
  table: Table,
  event: Event,
  own: readonly Work[] = [],
): Play {
  let due = [...own, ...alsoHappened(event).flatMap(responsesAfter(table))];
  table.world.rules = table.world.rules.filter(
    (instance) =>
      !statementsOf(table, instance).some(
        (statement) =>
          statement.kind === "end" &&
          "kind" in statement.when &&
          matches(statement.when, event, instance),
      ),
  );
  endWhatIsOver(table);
  for (;;) {
    due = due.filter(({ isIdle }) => !isIdle());
    if (due.length === 0) return;
    const work = yield* firstOf(table, event, due);
    due = due.filter((other) => other !== work);
    yield* work.run();
  }
}
const responsesAfter = (table: Table) => (event: Event) =>
  responses(table, "after", event);

/** Damage that a creature dealt was also taken. */
function alsoHappened(event: Event): readonly Event[] {
  return event.kind === "damage_taken" && event.who.dealer
    ? [event, { ...event, kind: "damage_dealt" }]
    : [event];
}

/** The order that follows from what the work is. All else is a true tie. */
function comesFirst(one: Work, other: Work, reading: ConcentrationReading) {
  // A change to this attack's damage can only be made before the damage.
  if (one.changesThisAttack && other.kind === "attack_damage") return true;
  // The one place that decides between a Concentration save and a Reaction.
  if (one.kind === "concentration_save" && other.isReaction)
    return reading === "save_first";
  if (one.isReaction && other.kind === "concentration_save")
    return reading === "reaction_first";
  // "Immediately after its trigger" (playing-the-game.md:697).
  return one.isReaction && !other.isReaction;
}

function* firstOf(
  table: Table,
  event: Event,
  due: readonly Work[],
): Asking<Work> {
  const { world, reading } = table;
  const free = due
    .filter((work) => !due.some((one) => comesFirst(one, work, reading)))
    .map((work) => ({ id: text(work.id), label: work.label, work }))
    .toSorted(byId);
  if (free.length === 1) return free[0].work;
  // "The person whose turn it is decides the order" (rules-glossary.md:1297).
  const among = free.map(({ id, label }) => ({ id, label }));
  const chosen = yield {
    kind: "choose",
    id: idOf(table, event.id, ["what is next"], world.turn),
    decider: world.turn,
    about: "what happens next",
    among,
  };
  return free.find(({ id }) => id === chosen)!.work;
}

/** Everything the rules say about this event. It asks and changes nothing. */
function responses(
  table: Table,
  kind: Response["kind"],
  event: Event,
): readonly Work[] {
  return table.world.rules.flatMap((instance) =>
    statementsOf(table, instance).flatMap((statement, index): Work[] => {
      if (statement.kind !== kind) return [];
      if (!matches(statement.event, event, instance)) return [];
      const who = { ...event.who, me: instance.on, source: instance.source };
      if (statement.if?.some((condition) => !holds(table, condition, who)))
        return [];
      const cause: Cause = {
        event,
        instance,
        who,
        id: [...event.id, ["rule", instance.id, instance.at, index]],
        at: `${instance.at}/statements/${index}`,
      };
      const { may } = statement;
      const pay = !may || may.pay === "nothing" ? [] : may.pay;
      return [
        {
          id: cause.id,
          label: `${ruleOf(table, instance).name} (${instance.on})`,
          kind: "rule",
          isReaction: pay.includes("reaction"),
          changesThisAttack: statement.do.some(
            (operation) =>
              operation.kind === "begin" &&
              operation.lasts.kind === "this_attack",
          ),
          isIdle: () =>
            (may !== undefined && !canPay(table, cause, may.by, pay)) ||
            (isOver(table, instance) && onlyEndsItself(statement.do)),
          *run() {
            if (may && !(yield* accepts(table, cause, may.by, pay))) return;
            yield* perform(table, cause, statement.do, `${cause.at}/do`);
          },
        },
      ];
    }),
  );
}

const onlyEndsItself = (operations: readonly Operation[]): boolean =>
  operations.every(
    (operation) =>
      operation.kind === "end_this" ||
      (operation.kind === "save" &&
        onlyEndsItself(operation.onFail) &&
        onlyEndsItself(operation.onSuccess)),
  );

// ---- "You can", and its price ----

function* accepts(
  table: Table,
  cause: Cause,
  by: Ref,
  pay: readonly Cost[],
): Asking<boolean> {
  const decider = named(cause, by);
  const rule = ruleOf(table, cause.instance);
  const yes = yield {
    kind: "yes_no",
    id: idOf(table, cause.id, ["use it"], decider),
    decider,
    about: rule.name,
  };
  if (!yes) return false;
  if (pay.includes("reaction")) table.world.creatures[decider].reaction = false;
  if (pay.includes("casting"))
    yield* payForCasting(table, cause.id, decider, rule);
  return true;
}

function canPay(table: Table, cause: Cause, by: Ref, pay: readonly Cost[]) {
  const id = named(cause, by);
  const { dead, reaction } = table.world.creatures[id];
  const rule = ruleOf(table, cause.instance);
  return (
    !dead &&
    (!pay.includes("reaction") || (reaction && !isIncapacitated(table, id))) &&
    (!pay.includes("casting") || waysToCast(table, id, rule).length > 0)
  );
}

const FREE = "without a slot";
function waysToCast({ world }: Table, id: Id, { id: spell, spell: is }: Rule) {
  const { slots, freeCastings } = world.creatures[id];
  // "You can expend only one spell slot" on a turn (spells.md:167).
  const levels = world.castWithSlot.includes(id) ? [] : Object.keys(slots);
  return [
    ...(freeCastings[spell] > 0 ? [FREE] : []),
    ...levels
      .filter((level) => Number(level) >= is!.level && slots[level] > 0)
      .toSorted(),
  ];
}

function* payForCasting(table: Table, cause: Path, by: Id, rule: Rule): Play {
  const { world } = table;
  const { slots, freeCastings } = world.creatures[by];
  const ways = waysToCast(table, by, rule);
  const way =
    ways.length === 1
      ? ways[0]
      : ((yield {
          kind: "choose",
          id: idOf(table, cause, ["pay for the casting"], by),
          decider: by,
          about: `${rule.name} slot`,
          among: ways.map((id) => ({ id, label: id })),
        }) as string);
  if (way === FREE) freeCastings[rule.id] -= 1;
  else {
    slots[way] -= 1;
    world.castWithSlot = [...world.castWithSlot, by];
  }
}

// ---- The five operations ----

type Cause = Readonly<{
  id: Path;
  /** Where the clause is written, and where `perform` continues from it. */
  at: string;
  event: Event;
  instance: Instance;
  who: Partial<Record<Ref, Id>>;
}>;

function named({ who, id }: Cause, ref: Ref): Id {
  const creature = who[ref];
  if (creature === undefined) throw new Error(`${text(id)} has no ${ref}`);
  return creature;
}

function* perform(
  table: Table,
  cause: Cause,
  operations: readonly Operation[],
  at: string,
): Play {
  const { world } = table;
  for (const [index, operation] of operations.entries()) {
    const here = `${at}/${index}`;
    const id: Path = [...cause.id, ["do", here.slice(cause.at.length)]];
    if (operation.kind === "damage") {
      const { event } = cause;
      const { dealer, type } = operation;
      yield* dealDamage(table, {
        id,
        from: { spell: cause.instance.rule },
        named: ruleOf(table, cause.instance).name,
        ...(operation.amount.kind === "same_as_damage_taken"
          ? { sameAs: event.damage! }
          : {}),
        dealer: dealer === "nobody" ? undefined : named(cause, dealer),
        target: named(cause, operation.to),
        amount: yield* amountOf(table, cause, id, operation.amount),
        type:
          type === "weapon_damage_type" ? weaponOf(table, event).type : type,
        critical: false,
        canKnockOut: false,
      });
    } else if (operation.kind === "push") {
      yield* push(table, cause, id, operation);
    } else if (operation.kind === "save") {
      const dc = world.creatures[named(cause, operation.dc.of)].spellSaveDc;
      if (dc === undefined) throw new Error(`${text(id)} has no spell save DC`);
      const who = named(cause, operation.who);
      const against = ruleOf(table, cause.instance).name;
      const made = yield* saves(table, id, who, operation.ability, {
        dc,
        against,
      });
      const branch = made ? "onSuccess" : "onFail";
      yield* perform(table, cause, operation[branch], `${here}/${branch}`);
    } else if (operation.kind === "begin") {
      const on = named(cause, operation.on);
      if (world.creatures[on].dead) continue;
      world.rules.push({
        id: `${cause.instance.rule} ${digest(table.history, id, on)}`,
        rule: cause.instance.rule,
        at: here,
        on,
        source: cause.instance.on,
        ...lifetime(table, cause, operation.lasts),
      });
      const { rule, on: source } = cause.instance;
      table.tell({ kind: "began", rule, on, source });
      endWhatIsOver(table);
    } else {
      world.rules = world.rules.filter((other) => other !== cause.instance);
      endWhatIsOver(table);
    }
  }
}

function* push(
  table: Table,
  cause: Cause,
  id: Path,
  operation: Extract<Operation, { kind: "push" }>,
): Play {
  const by = named(cause, operation.by);
  const squares = Array.from({ length: operation.upTo / 5 + 1 }, (_, i) => i);
  const feet = yield {
    kind: "choose",
    id: idOf(table, id, ["how far"], by),
    decider: by,
    about: "push how many feet",
    among: squares.map((n) => ({ id: String(n * 5), label: `${n * 5} feet` })),
  };
  const pushed = table.world.creatures[named(cause, operation.who)];
  const [fromX, fromY] =
    table.world.creatures[named(cause, operation.awayFrom)].at;
  const [x, y] = pushed.at;
  pushed.at = [
    x + Math.sign(x - fromX) * Number(feet),
    y + Math.sign(y - fromY) * Number(feet),
  ];
  endWhatIsOver(table);
}

const rounds = ({ amount, unit }: Span) =>
  amount * (unit === "minute" ? 10 : 600);

function lifetime(
  { world }: Table,
  cause: Cause,
  lasts: Lasts,
): Pick<Instance, "until" | "concentration"> {
  const { round, turn } = world;
  switch (lasts.kind) {
    case "this_attack":
      return { until: { attack: cause.event.attack!.id } };
    case "until_start_of_next_turn":
      return { until: { turnOf: named(cause, lasts.of), fromRound: round } };
    case "timed":
      return {
        until: { turnOf: turn, fromRound: round + rounds(lasts.value) },
      };
    case "concentration":
      return {
        concentration: true,
        until: { turnOf: turn, fromRound: round + rounds(lasts.upTo) },
      };
  }
}

function* amountOf(
  table: Table,
  cause: Cause,
  id: Path,
  amount: Amount,
): Asking<Worked> {
  const plain = (start: number): Worked => ({ start, work: [], now: start });
  switch (amount.kind) {
    case "attack_ability_modifier":
      return plain(weaponOf(table, cause.event).abilityModifier);
    case "same_as_damage_taken":
      return plain(cause.event.amount!);
    case "half_of":
      return halve(
        yield* amountOf(table, cause, id, amount.amount),
        "Successful save",
      );
    case "dice": {
      // Whoever cast the spell rolls, also for what the spell put elsewhere.
      const { source, on } = cause.instance;
      const by = source ?? on;
      const rolled = yield* roll(table, id, by, "damage roll", amount);
      const total = sum(rolled) + amount.plus;
      const add = amount.plus
        ? [{ from: "the spell", amount: amount.plus }]
        : [];
      tellDamageRoll(table, id, by, rolled, add, total);
      return plain(total);
    }
  }
}
/** An amount and everything that has been done to it. */
type Worked = Readonly<{
  start: number;
  work: Extract<Fact, { kind: "damage" }>["work"];
  now: number;
}>;
function halve({ start, work, now }: Worked, halvedBy: string): Worked {
  const to = roundDown(now / 2);
  return { start, work: [...work, { halvedBy, to }], now: to };
}
const tellDamageRoll = (
  { tell }: Table,
  id: Path,
  by: Id,
  dice: readonly number[],
  add: readonly Added[],
  total: number,
) =>
  tell({
    kind: "rolled",
    what: "damage",
    ...{ id: text(id), by, dice, add, total },
  });
const weaponOf = ({ world }: Table, { who, attack }: Event) =>
  world.creatures[who.attacker!].weapons[attack!.weapon];

function* roll(
  table: Table,
  cause: Path,
  decider: Id,
  purpose: string,
  { count, sides }: Readonly<{ count: number; sides: number }>,
): Asking<readonly number[]> {
  return (yield {
    kind: "roll",
    id: idOf(table, cause, [purpose], decider),
    decider,
    about: purpose,
    count,
    sides,
  }) as readonly number[];
}

function* saves(
  table: Table,
  cause: Path,
  who: Id,
  ability: Ability,
  test: Readonly<{ dc: number; against: string; dcFrom?: string }>,
): Asking<boolean> {
  if ((ability === "str" || ability === "dex") && isHelpless(table, who)) {
    const { against } = test;
    table.tell({ kind: "failed_without_a_roll", by: who, against });
    return false;
  }
  const purpose = `${ability} save`;
  const dice = yield* roll(table, cause, who, purpose, { count: 1, sides: 20 });
  const fromRules = bonusFrom(table, who, "modify_saving_throws");
  const add = [
    { from: ability, amount: table.world.creatures[who].saves[ability] ?? 0 },
    ...(fromRules ? [{ from: "rules", amount: fromRules }] : []),
    ...(yield* diceFromRules(table, cause, who, "saving_throw")),
  ];
  const total = sum(dice) + sum(add.map(({ amount }) => amount));
  const made = total >= test.dc;
  table.tell({
    kind: "rolled",
    what: "save",
    ...{ id: text(cause), by: who, dice, add, total, ...test },
    outcome: made ? "success" : "failure",
  });
  return made;
}

/** Dice that rules add to or subtract from this roll, each with its own name. */
function* diceFromRules(
  table: Table,
  cause: Path,
  who: Id,
  on: "attack_roll" | "saving_throw",
): Asking<readonly Added[]> {
  const added: Added[] = [];
  const given = statementsOn(table, who).flatMap(
    ({ instance, statement, index }) =>
      statement.kind === "give" &&
      statement.effect.kind === "roll_with_die" &&
      statement.effect.on.includes(on)
        ? [
            {
              id: text([instance.id, instance.at, index]),
              clause: ["rule", instance.id, instance.at, index] as const,
              instance,
              effect: statement.effect,
            },
          ]
        : [],
  );
  for (const { clause, instance, effect } of given.toSorted(byId)) {
    const { name } = ruleOf(table, instance);
    const dice = { count: 1, sides: effect.sides };
    const [die] = yield* roll(table, [...cause, on, clause], who, name, dice);
    const amount = effect.sign === "+" ? die : -die;
    added.push({ from: name, amount, die: effect.sides });
  }
  return added;
}

// ---- Damage ----

function* dealDamage(
  table: Table,
  damage: Readonly<{
    id: Path;
    from: Readonly<{ attack: Id }> | Readonly<{ spell: string }>;
    /** The weapon or the rule, in the words of the table. */
    named: string;
    sameAs?: string;
    dealer: Id | undefined;
    target: Id;
    amount: Worked;
    type: DamageType | "untyped";
    critical: boolean;
    canKnockOut: boolean;
  }>,
): Play {
  const { world } = table;
  const { id, target, type, from } = damage;
  const creature = world.creatures[target];
  if (creature.dead) return;
  // Adjustments come first and Resistance second (playing-the-game.md:1191).
  let worked: Worked = {
    ...damage.amount,
    now: Math.max(0, damage.amount.now),
  };
  for (const { instance, statement } of statementsOn(table, target)) {
    if (statement.kind !== "change") continue;
    const applies =
      statement.from === "this_attack"
        ? instance.until &&
          "attack" in instance.until &&
          "attack" in from &&
          instance.until.attack === from.attack
        : "spell" in from && spells(statement.from.spell, from.spell, instance);
    if (!applies) continue;
    const { name } = ruleOf(table, instance);
    worked =
      statement.by === "half_damage"
        ? halve(worked, name)
        : { ...worked, work: [...worked.work, { preventedBy: name }], now: 0 };
  }
  const resists = given(table, target).some(
    (effect) =>
      effect.kind === "resistance" &&
      (effect.to === "all" || effect.to === type),
  );
  if (resists) worked = halve(worked, "Resistance");
  const amount = worked.now;
  const { named, sameAs } = damage;
  const tellIt = () =>
    table.tell({
      kind: "damage",
      ...{ id: text(id), to: target, from: named, type, taken: amount },
      ...{ start: worked.start, work: worked.work },
      ...(sameAs ? { sameAs } : {}),
    });
  if (amount === 0) return tellIt();

  const held = world.rules.filter(
    ({ source, concentration }) => source === target && concentration,
  );
  const absorbed = Math.min(creature.temporaryHp, amount);
  const rest = amount - absorbed;
  if (creature.hp === 0) {
    tellIt();
    creature.deathSaveFailures += damage.critical ? 2 : 1;
    creature.dead = amount >= creature.maxHp || creature.deathSaveFailures >= 3;
  } else {
    const beyond = rest - creature.hp;
    let knockedOut = creature.knockedOut;
    if (beyond >= 0 && damage.canKnockOut)
      knockedOut = (yield {
        kind: "yes_no",
        id: idOf(table, id, ["knock out"], damage.dealer!),
        decider: damage.dealer!,
        about: "knock out",
      }) as boolean;
    tellIt();
    creature.knockedOut = knockedOut;
    creature.hp = creature.knockedOut ? 1 : Math.max(0, creature.hp - rest);
    creature.dead =
      creature.hp === 0 &&
      (creature.kind === "monster" || beyond >= creature.maxHp);
  }

  creature.temporaryHp -= absorbed;

  const taken: Event = {
    id: [...id, ["damage_taken", target]],
    kind: "damage_taken",
    who: { target, dealer: damage.dealer },
    amount,
    damage: text(id),
  };
  const save: Work = {
    id: [...taken.id, "concentration"],
    label: `Concentration (${target})`,
    kind: "concentration_save",
    isReaction: false,
    changesThisAttack: false,
    isIdle: () => !held.some((instance) => !isOver(table, instance)),
    *run() {
      const dc = Math.min(30, Math.max(10, roundDown(amount / 2)));
      if (
        !(yield* saves(table, [...taken.id, "concentration"], target, "con", {
          dc,
          against: "Concentration",
          dcFrom: text(id),
        }))
      )
        endConcentration(table, target);
    },
  };
  yield* itHappened(table, taken, [save]);
}

// ---- What is true now ----

const ruleOf = ({ rules }: Table, { rule, id }: Instance) => {
  const found = rules.get(rule);
  if (!found) throw new Error(`${id} needs the rule ${rule}`);
  return found;
};
function statementsOf(table: Table, instance: Instance): readonly Statement[] {
  const place = instance.at
    .split("/")
    .slice(1)
    .reduce((at: any, key) => at?.[key], ruleOf(table, instance));
  if (!place?.statements) throw new Error(`${instance.id} begins nowhere`);
  return place.statements;
}
const statementsOn = (table: Table, creature: Id) =>
  table.world.rules
    .filter(({ on }) => on === creature)
    .flatMap((instance) =>
      statementsOf(table, instance).map((statement, index) => ({
        instance,
        statement,
        index,
      })),
    );
const isOver = ({ world }: Table, instance: Instance) =>
  !world.rules.includes(instance);

function given(table: Table, creature: Id, attack?: Id): readonly Given[] {
  return statementsOn(table, creature).flatMap(({ instance, statement }) => {
    if (statement.kind !== "give") return [];
    const { until } = instance;
    if (until && "attack" in until && until.attack !== attack) return [];
    const who = { me: instance.on, source: instance.source };
    return !statement.while ||
      statement.while.every((condition) => holds(table, condition, who))
      ? [statement.effect]
      : [];
  });
}
const bonusFrom = (
  table: Table,
  creature: Id,
  kind: "modify_ac" | "modify_saving_throws",
  attack?: Id,
) =>
  sum(
    given(table, creature, attack).map((effect) =>
      effect.kind === kind ? effect.bonus : 0,
    ),
  );
const armorClass = (table: Table, creature: Id, attack?: Id) =>
  table.world.creatures[creature].ac +
  bonusFrom(table, creature, "modify_ac", attack);

const isUnconscious = ({ world }: Table, id: Id) =>
  world.creatures[id].hp === 0 || world.creatures[id].knockedOut;
/** Paralyzed or Unconscious. Both are also Incapacitated. */
const isHelpless = (table: Table, id: Id) =>
  isUnconscious(table, id) ||
  given(table, id).some(
    (effect) => effect.kind === "condition" && effect.condition === "paralyzed",
  );
const isIncapacitated = isHelpless;

function rollMode(table: Table, attacker: Id, target: Id) {
  const { creatures } = table.world;
  const near = distance(table, attacker, target) <= 5;
  // Unconscious also means Prone.
  const prone = isUnconscious(table, target);
  const helps =
    isHelpless(table, target) ||
    (prone && near) ||
    creatures[target].cannotSee.includes(attacker);
  const hinders =
    (prone && !near) || creatures[attacker].cannotSee.includes(target);
  if (helps === hinders) return "normal";
  return helps ? "advantage" : "disadvantage";
}

function distance({ world }: Table, one: Id, other: Id) {
  const [x, y] = world.creatures[one].at;
  const [toX, toY] = world.creatures[other].at;
  return Math.max(Math.abs(x - toX), Math.abs(y - toY));
}

function holds(
  table: Table,
  condition: Condition,
  who: Partial<Record<Ref, Id>>,
): boolean {
  const creature = (ref: Ref) => {
    const id = who[ref];
    if (id === undefined) throw new Error(`Nobody is the ${ref} here`);
    return id;
  };
  const { creatures } = table.world;
  switch (condition.kind) {
    case "sees":
      return !creatures[creature(condition.who)].cannotSee.includes(
        creature(condition.whom),
      );
    case "within_feet":
    case "beyond_feet": {
      const { from, to, feet, kind } = condition;
      const apart = distance(table, creature(from), creature(to));
      return kind === "within_feet" ? apart <= feet : apart > feet;
    }
    case "at_0_hit_points":
      return creatures[creature(condition.who)].hp === 0;
    case "is_humanoid":
      return creatures[creature(condition.who)].humanoid;
    case "is_large_or_smaller":
      return creatures[creature(condition.who)].size === "large_or_smaller";
  }
}

function matches(pattern: Pattern, event: Event, instance: Instance): boolean {
  if (pattern.kind !== event.kind) return false;
  const accepts = (who: Who, id: Id | undefined) =>
    who === "anyone" ||
    (who === "another"
      ? id !== instance.on
      : id === (who === "me" ? instance.on : instance.source));
  switch (pattern.kind) {
    case "attack_hit":
    case "attack_missed":
      return (
        accepts(pattern.attacker, event.who.attacker) &&
        accepts(pattern.target, event.who.target) &&
        (pattern.weapon === "any" || instance.item === event.attack!.weapon)
      );
    case "damage_taken":
      return accepts(pattern.target, event.who.target);
    case "damage_dealt":
      return (
        accepts(pattern.dealer, event.who.dealer) &&
        accepts(pattern.target, event.who.target)
      );
    case "turn_ends":
      return accepts(pattern.creature, event.who.creature);
    case "spell_cast":
      return (
        spells(pattern.spell, event.spell!, instance) &&
        accepts(pattern.caster, event.who.caster) &&
        accepts(pattern.target, event.who.target)
      );
  }
}
const spells = (spell: Spell, cast: string, { rule }: Instance) =>
  cast === (spell === "this_spell" ? rule : spell.id);

// ---- What ends by itself ----

function endWhatIsOver(table: Table) {
  const { world } = table;
  for (;;) {
    const left = world.rules.filter((instance) => {
      if (instance.concentration && isIncapacitated(table, instance.source!))
        return false;
      const who = { me: instance.on, source: instance.source };
      return !statementsOf(table, instance).some(
        (statement) =>
          statement.kind === "end" &&
          !("kind" in statement.when) &&
          statement.when.every((condition) => holds(table, condition, who)),
      );
    });
    if (left.length === world.rules.length) return;
    world.rules = left;
  }
}

function endConcentration(table: Table, creature: Id) {
  table.world.rules = table.world.rules.filter(
    ({ concentration, source }) => !(concentration && source === creature),
  );
  endWhatIsOver(table);
}

function needsConcentration(rule: Rule): boolean {
  const inside = (operations: readonly Operation[]): boolean =>
    operations.some(
      (operation) =>
        (operation.kind === "begin" &&
          operation.lasts.kind === "concentration") ||
        (operation.kind === "save" &&
          (inside(operation.onFail) || inside(operation.onSuccess))),
    );
  return rule.statements.some(
    (statement) => "do" in statement && inside(statement.do),
  );
}
