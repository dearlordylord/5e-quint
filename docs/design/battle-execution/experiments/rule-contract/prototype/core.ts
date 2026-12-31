// The shared Core. It reads rules only as data, collects every rule that has
// something to say before it asks anything, and alone orders, asks, charges and
// changes the world. No rule is named here.
import { byId, digest, text } from "./identity";
import type { Path } from "./identity";
import type {
  Ability,
  Amount,
  Cost,
  DamageType,
  Lasts,
  Operation,
  Option,
  Ref,
  Response,
  Rule,
  Span,
} from "./schema";
import {
  amountName,
  amountsChanged,
  apart,
  armorClass,
  concerned,
  distance,
  everyOperation,
  gifts,
  holds,
  inForce,
  isHelpless,
  isIncapacitated,
  isOutdone,
  isOver,
  isParalyzed,
  isSpell,
  isUnconscious,
  onlyEndsItself,
  onlyGivesOptions,
  peopleOf,
  rollMode,
  roundDown,
  ruleOf,
  savingThrowBonuses,
  speed,
  statementsOf,
  sum,
} from "./truth";
import type { Event, People, Table } from "./truth";
import { Refused, decodeAll, fits, historyOf, isThere, isWhole } from "./world";
import type {
  Action,
  Added,
  Answer,
  ConcentrationReading,
  Fact,
  Id,
  Instance,
  Opened,
  Question,
  Save,
  Watch,
  Worked,
} from "./world";

export { Refused };
export type * from "./world";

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
  const history = historyOf(save);
  const table: Table = {
    ...{ world, rules, tell, history },
    reading: save.concentration,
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

/** Accepts one answer to the open question, or refuses and changes nothing. */
export function submit(save: Save, questionId: string, answer: unknown): Save {
  const now = open(save);
  if (now.state !== "asks") throw new Refused("Nothing is asked.");
  if (now.question.id !== questionId)
    throw new Refused(`The open question is ${now.question.id}`);
  if (!fits(now.question, answer)) throw new Refused("Not a possible answer.");
  return { ...save, answers: [...save.answers, { to: questionId, answer }] };
}

const asTable = ({ world, rules }: Pick<Save, "world" | "rules">): Table => ({
  world,
  rules: decodeAll(rules),
  reading: "turn_owner_orders",
  tell: () => undefined,
  history: "",
});
/** What is true of a creature now, once every rule has had its say. */
export function look(save: Pick<Save, "world" | "rules">, id: Id) {
  const table = asTable(save);
  const { world } = save;
  const paralyzed = isParalyzed(table, id);
  const unconscious = isUnconscious(table, id);
  return {
    armorClass: armorClass(table, id),
    speed: speed(table, id),
    resistsAllDamage: gifts(table, id, "resistance").some(
      ({ effect }) => effect.to === "all",
    ),
    conditions: [
      ...(paralyzed || unconscious ? ["Incapacitated"] : []),
      ...(paralyzed ? ["Paralyzed"] : []),
      ...(unconscious || world.creatures[id].prone ? ["Prone"] : []),
      ...(unconscious ? ["Unconscious"] : []),
    ],
    concentratesOn: world.rules.find(
      ({ concentration, source }) => concentration && source === id,
    )?.rule,
  };
}
/** What this creature may use now, whenever it likes. */
export const options = (save: Pick<Save, "world" | "rules">, who: Id) =>
  optionsOf(asTable(save), who).map(({ id, effect }) => ({
    id,
    name: effect.name,
  }));

// ---- One play ----

type Play = Generator<Question, void, Answer>;
type Asking<A> = Generator<Question, A, Answer>;
/** The attack or the fall that later things belong to. */
type Happening = Readonly<{
  id: string;
  weapon?: string;
  /** Work that waits until it is over. */
  owed: Work[];
}>;
/** Something that a real event has made due. */
type Work = Readonly<{
  path: Path;
  label: string;
  kind: "rule" | "concentration_save" | "attack_damage" | "knock_out";
  isReaction: boolean;
  /** The amounts it is made from, and those that it can still change. */
  reads: readonly string[];
  changes: readonly string[];
  onlyGivesOptions: boolean;
  waits: boolean;
  /** Nothing it could still do, or nobody left to pay. */
  isIdle: () => boolean;
  run: () => Play;
}>;
const work = (
  given: Pick<Work, "path" | "label" | "kind" | "run"> & Partial<Work>,
): Work => ({
  isReaction: false,
  reads: [],
  changes: [],
  onlyGivesOptions: false,
  waits: false,
  isIdle: () => false,
  ...given,
});
/** An event that is only proposed. Whoever answers it may write here. */
type Proposal = { cancelled: boolean; staysAt1: boolean };
const proposal = (): Proposal => ({ cancelled: false, staysAt1: false });

/** The id of a question that is asked here and now. */
const idOf = ({ history }: Table, path: Path, purpose: Path, decider: Id) =>
  text([history, ...path, ["asks", ...purpose], ["of", decider]]);
const unless = (problem: string | undefined) => {
  if (problem !== undefined) throw new Refused(problem);
};

/** An unlawful action is refused here, before anything is paid or changed. */
function* act(table: Table, action: Action): Play {
  const { world } = table;
  if (action.kind === "nothing") return;
  const path: Path = [["action", world.settled]];
  const onTurn = (id: Id) =>
    id === world.turn ? undefined : `It is not ${id}'s turn`;
  if (action.kind === "attack") {
    const { attacker, target, weapon } = action;
    isThere(world, [attacker, target]);
    unless(onTurn(attacker) ?? whyNoAttack(table, attacker, weapon, target));
    yield* attack(table, path, { attacker, target, weapon });
  } else if (action.kind === "cast") {
    const { caster } = action;
    isThere(world, [caster, ...(action.targets ?? [])]);
    const rule = table.rules.get(action.spell);
    const known =
      rule?.spell &&
      world.rules.some(
        (one) => one.rule === rule.id && one.on === caster && !one.at,
      );
    if (!known) throw new Refused(`${caster} doesn't have ${action.spell}`);
    const chosen = targetsOf(table, rule, action);
    unless(
      onTurn(caster) ??
        whyNoCasting(table, rule, caster) ??
        (typeof chosen === "string" ? chosen : undefined) ??
        (waysToCast(table, caster, rule, action.targets?.length).length === 0
          ? `${caster} can't pay for ${rule.id}`
          : undefined),
    );
    const at: Path = [...path, ["cast", caster, rule.id]];
    yield* casting(table, at, caster, rule, chosen as readonly Id[]);
  } else if (action.kind === "use") {
    const { who } = action;
    isThere(world, [who]);
    const option = optionsOf(table, who).find(({ id }) => id === action.option);
    if (!option) throw new Refused(`${who} has no such option`);
    const { effect, cause } = option;
    yield* payAndDo(table, cause(path), "me", effect, effect.do);
  } else if (action.kind === "move") {
    const { who, to } = action;
    isThere(world, [who]);
    const feet = apart(world.creatures[who].at, to);
    const left = speed(table, who) * (1 + world.dashes) - world.moved;
    unless(
      onTurn(who) ??
        (feet > left ? `${who} has ${left} feet to move` : undefined),
    );
    world.creatures[who].at = to;
    world.moved += feet;
    endWhatIsOver(table);
  } else if (action.kind === "fall") {
    isThere(world, action.who);
    yield* fall(table, path, action.who, action.feet);
  } else yield* endTurn(table, path);
  world.settled += 1;
}

// ---- An attack ----

type Attack = Readonly<{
  attacker: Id;
  target: Id;
  /** The name of the weapon. */
  weapon: string;
  withoutModifier?: true;
}>;

/** Why this attack can't be made, if it can't. */
function whyNoAttack(table: Table, by: Id, weapon: string, target: Id) {
  const { creatures } = table.world;
  const { weapons } = creatures[by];
  if (!Object.hasOwn(weapons, weapon)) return `${by} has no ${weapon}`;
  if (isIncapacitated(table, by)) return `${by} can't take an action`;
  if (creatures[by].dead) return `${by} is dead`;
  if (creatures[target].dead) return `${target} is dead`;
  if (creatures[target].kind === "object") return `${target} is no creature`;
  // "A target within your reach" (playing-the-game.md:1088).
  if (weapons[weapon].melee && distance(table, by, target) > 5)
    return `${target} is out of reach`;
  return undefined;
}

function* attack(table: Table, within: Path, given: Attack): Play {
  const { world } = table;
  const { attacker, target } = given;
  const path: Path = [...within, ["attack", attacker, target, given.weapon]];
  const id = text(path);
  const { weapon: named } = given;
  const weapon = world.creatures[attacker].weapons[named];
  const happening: Happening = { id, weapon: named, owed: [] };
  const event = (kind: Event["kind"]): Event => ({
    path: [...path, kind],
    ...{ kind, happening: id, weapon: named },
    who: { attacker: [attacker], target: [target] },
  });

  const aimed = proposal();
  yield* before(table, aimed, happening, () => event("attack_aimed"));
  if (aimed.cancelled) {
    table.tell({
      kind: "cancelled",
      what: "attack",
      by: attacker,
      name: named,
    });
    return;
  }
  // An answer can have made the attack impossible.
  if (whyNoAttack(table, attacker, named, target)) return;

  const mode = rollMode(table, attacker, target, id);
  const dice = yield* roll(table, path, attacker, "attack roll", {
    count: mode === "normal" ? 1 : 2,
    sides: 20,
  });
  const natural =
    mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
  const add = [
    { from: "attack bonus", amount: weapon.attackBonus },
    ...(yield* diceFromRules(table, path, attacker, "attack_roll", id)),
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

  yield* before(table, proposal(), happening, () => {
    const now = armorClass(table, target, id);
    if (now !== ac)
      table.tell({ kind: "compared", roll: id, ac: now, outcome: reached() });
    ac = now;
    return hits() ? event("attack_hit") : undefined;
  });
  if (hits()) {
    const hit = event("attack_hit");
    yield* itHappened(table, hit.path, [hit], happening, [
      work({
        path: [...hit.path, "damage"],
        label: "the attack's damage",
        kind: "attack_damage",
        reads: [
          amountName("damage_dice", id, attacker),
          amountName("damage_taken", id, target),
        ],
        isIdle: () => world.creatures[target].dead,
        *run() {
          const worked = yield* attackDamage(table, hit.path, given, {
            happening: id,
            critical,
          });
          yield* deal(
            table,
            [...hit.path, "damage"],
            [
              {
                ...{ to: target, dealer: attacker, named, worked, critical },
                happening,
                type: weapon.type,
                canKnockOut: weapon.melee,
              },
            ],
          );
        },
      }),
    ]);
  } else {
    const missed = event("attack_missed");
    yield* itHappened(table, missed.path, [missed], happening);
  }
  endHappening(table, id);
  const over = event("attack_over");
  yield* itHappened(table, over.path, [over], undefined, happening.owed);
}

const endHappening = ({ world }: Table, id: string) => {
  world.rules = world.rules.filter(
    ({ until }) => !(until && "happening" in until && until.happening === id),
  );
};

function* attackDamage(
  table: Table,
  path: Path,
  { attacker, weapon: named, withoutModifier }: Attack,
  { happening, critical }: Readonly<{ happening: string; critical: boolean }>,
): Asking<Worked> {
  const weapon = table.world.creatures[attacker].weapons[named];
  const { count, sides } = weapon.dice;
  const dice = { count: critical ? count * 2 : count, sides };
  // "Unless that modifier is negative" (equipment.md:76).
  const modifier = withoutModifier
    ? Math.min(0, weapon.abilityModifier)
    : weapon.abilityModifier;
  const add = [{ from: "ability modifier", amount: modifier }];
  const again = inForce(table, attacker, happening).some(
    ({ statement }) =>
      statement.kind === "change" && statement.amount === "damage_dice",
  );
  const once = function* (path: Path, add: readonly Added[]) {
    const rolled = yield* roll(table, path, attacker, "damage roll", dice);
    const total = sum(rolled) + sum(add.map(({ amount }) => amount));
    tellDamageRoll(table, path, attacker, rolled, add, total);
    return total;
  };
  if (!again) return plain(yield* once(path, add));
  // Each roll is shown without the modifier, because either has the same.
  const totals = [
    yield* once([...path, "first"], []),
    yield* once([...path, "second"], []),
  ];
  const used = yield {
    kind: "choose",
    id: idOf(table, path, ["which roll"], attacker),
    decider: attacker,
    about: "which roll",
    among: totals.map((total, index) => ({
      id: String(index),
      label: `the ${index ? "second" : "first"} roll: ${total}`,
    })),
  };
  return plain(totals[Number(used)] + modifier);
}

// ---- A casting ----

/** Whom this casting concerns, or why nobody can be chosen so. */
function targetsOf(
  table: Table,
  rule: Rule,
  { caster, targets, at }: Extract<Action, { kind: "cast" }>,
): readonly Id[] | string {
  const { creatures } = table.world;
  const { targets: chosen, area } = rule.spell!;
  const isCreature = (id: Id) =>
    creatures[id].kind !== "object" && !creatures[id].dead;
  if (area) {
    if (!at || targets) return `${rule.id} needs a point`;
    if (apart(creatures[caster].at, at) > area.within)
      return "That point is out of range";
    return Object.keys(creatures)
      .filter(
        (id) => isCreature(id) && apart(creatures[id].at, at) <= area.radius,
      )
      .toSorted();
  }
  if (at) return `${rule.id} is not cast at a point`;
  if (!chosen)
    return (targets ?? [caster]).every((id) => id === caster)
      ? [caster]
      : `${rule.id} is cast on oneself`;
  if (!targets?.length || new Set(targets).size !== targets.length)
    return `${rule.id} needs different targets`;
  const wrong = targets.find(
    (id) =>
      creatures[id].dead ||
      (chosen.who === "another" && id === caster) ||
      !(chosen.if ?? []).every((one) =>
        holds(table, one, { me: [caster], target: [id] }),
      ),
  );
  if (wrong !== undefined) return `${wrong} can't be chosen for ${rule.id}`;
  return targets.toSorted();
}

function whyNoCasting(table: Table, { id, spell }: Rule, caster: Id) {
  if (isIncapacitated(table, caster)) return `${caster} can't take an action`;
  // "Cast in response to a trigger" (spells.md:171).
  if (spell!.time === "reaction") return `${id} needs its trigger`;
  if (
    spell!.time === "bonus_action" &&
    !table.world.creatures[caster].bonusAction
  )
    return `${caster} has no Bonus Action`;
  return undefined;
}

const FREE = "without a slot";
function waysToCast({ world }: Table, id: Id, rule: Rule, targets = 1) {
  const { slots, freeCastings } = world.creatures[id];
  const { level: base, targets: chosen } = rule.spell!;
  const reaches = (level: number) =>
    !chosen ||
    targets <= chosen.upTo + (chosen.morePerSlotLevel ?? 0) * (level - base);
  // "You can expend only one spell slot" on a turn (spells.md:167).
  const levels = world.castWithSlot.includes(id) ? [] : Object.keys(slots);
  return [
    ...(freeCastings[rule.id] > 0 && reaches(base) ? [FREE] : []),
    ...levels
      .filter((level) => Number(level) >= base && slots[level] > 0)
      .filter((level) => reaches(Number(level)))
      .toSorted(),
  ];
}

/**
 * A casting is proposed first, so that others can answer it. Its slot is
 * expended only once it succeeds. A countered or interrupted casting expends
 * none (spells.md:1497, 175), while the action that began it is spent.
 */
function* casting(
  table: Table,
  path: Path,
  caster: Id,
  rule: Rule,
  targets: readonly Id[],
  /** What a Reaction spell does to whatever triggered it. */
  effect?: (level: number) => Work,
): Play {
  const { world } = table;
  const { slots, freeCastings } = world.creatures[caster];
  const spell = rule.spell!;
  const ways = waysToCast(table, caster, rule, targets.length);
  const way =
    ways.length === 1
      ? ways[0]
      : ((yield {
          kind: "choose",
          id: idOf(table, path, ["pay for the casting"], caster),
          decider: caster,
          about: `${rule.name} slot`,
          among: ways.map((id) => ({ id, label: id })),
        }) as string);
  const level = way === FREE ? spell.level : Number(way);
  if (spell.time === "bonus_action")
    world.creatures[caster].bonusAction = false;
  // The text spares only a slot, so a casting without one is used up here.
  if (way === FREE) freeCastings[rule.id] -= 1;
  else world.castWithSlot = [...world.castWithSlot, caster];
  // "The moment you start casting" (rules-glossary.md:455).
  if (needsConcentration(rule)) endConcentration(table, caster);

  const event: Event = {
    path: [...path, ["spell_cast", way]],
    kind: "spell_cast",
    who: { caster: [caster], target: targets },
    many: "target",
    spell: rule.id,
  };
  const proposed = proposal();
  yield* before(table, proposed, undefined, () => event);
  if (proposed.cancelled) {
    if (way !== FREE)
      world.castWithSlot = world.castWithSlot.filter((id) => id !== caster);
    table.tell({
      kind: "cancelled",
      what: "spell",
      by: caster,
      name: rule.name,
    });
    return;
  }
  if (way !== FREE) slots[way] -= 1;
  const own = effect ? [effect(level)] : [];
  yield* itHappened(table, event.path, [event], undefined, own, level);
}

// ---- A fall and the end of a turn ----

/** "1d6 Bludgeoning damage for every 10 feet it fell" (rules-glossary.md:800). */
function* fall(
  table: Table,
  within: Path,
  who: readonly Id[],
  feet: number,
): Play {
  if (new Set(who).size !== who.length || !(feet >= 0))
    throw new Refused("Nobody falls like that");
  const path: Path = [...within, ["fall", ...who.toSorted()]];
  const id = text(path);
  const happening: Happening = { id, owed: [] };
  const falls: Event = {
    ...{ path, kind: "falls", happening: id },
    who: { creature: who.toSorted() },
    many: "creature",
  };
  yield* before(table, proposal(), happening, () => falls);
  const count = Math.min(20, roundDown(feet / 10));
  const blows: Blow[] = [];
  for (const creature of count > 0 ? who.toSorted() : []) {
    // Nobody rolls dice that would hurt only somebody they can't hurt.
    const spared = inForce(table, creature, id).some(
      ({ statement }) =>
        statement.kind === "change" &&
        statement.from === "this_fall" &&
        statement.by === "no_damage",
    );
    if (spared || table.world.creatures[creature].dead) continue;
    const at: Path = [...path, ["lands", creature]];
    const dice = { count, sides: 6 };
    const rolled = yield* roll(table, at, creature, "damage roll", dice);
    tellDamageRoll(table, at, creature, rolled, [], sum(rolled));
    blows.push({
      ...{ to: creature, dealer: undefined, named: "the fall", happening },
      worked: plain(sum(rolled)),
      type: "bludgeoning",
      critical: false,
      canKnockOut: false,
      landsProne: true,
    });
  }
  yield* deal(table, path, blows);
  endHappening(table, id);
}

function* endTurn(table: Table, within: Path): Play {
  const { world } = table;
  const ended = world.turn;
  const event: Event = {
    path: [...within, ["turn_ends", ended]],
    kind: "turn_ends",
    who: { creature: [ended] },
  };
  yield* itHappened(table, event.path, [event]);
  let next = world.order.indexOf(ended);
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
  creature.bonusAction = true;
  world.castWithSlot = [];
  world.usedThisTurn = [];
  world.moved = 0;
  world.dashes = 0;
  world.rules = world.rules.filter(
    ({ until }) =>
      !until ||
      ("endOfTurnOf" in until
        ? until.endOfTurnOf !== ended
        : !("turnOf" in until) ||
          until.turnOf !== world.turn ||
          world.round < until.fromRound),
  );
  endWhatIsOver(table);
}

// ---- Before and after an event ----

/** Offers whatever may still change the event, until nothing is left to offer. */
function* before(
  table: Table,
  proposed: Proposal,
  happening: Happening | undefined,
  event: () => Event | undefined,
  own: readonly Work[] = [],
  rulesMayAnswer = true,
): Play {
  const done = new Set<string>();
  for (;;) {
    const now = proposed.cancelled ? undefined : event();
    if (!now) return;
    const left = [
      ...own,
      ...(rulesMayAnswer
        ? responses(table, "before", now, happening, proposed)
        : []),
    ].filter(({ path, isIdle }) => !done.has(text(path)) && !isIdle());
    if (left.length === 0) return;
    const next = yield* firstOf(table, now.path, left);
    done.add(text(next.path));
    yield* next.run();
  }
}

/**
 * These events are facts, and all of them at once. Everything that they make
 * due is collected before any of it is done and before anything ends, so a rule
 * that ends here still owes its work.
 */
function* itHappened(
  table: Table,
  path: Path,
  events: readonly Event[],
  happening?: Happening,
  own: readonly Work[] = [],
  level?: number,
): Play {
  const all = events.flatMap(alsoHappened);
  const due = [
    ...own,
    ...all.flatMap((event) =>
      responses(table, "after", event, happening, undefined, level),
    ),
  ];
  happening?.owed.push(...due.filter(({ waits }) => waits));
  let left = due.filter(({ waits }) => !waits || !happening);
  // What waited until now does not wait again.
  table.world.rules = table.world.rules.filter(
    (instance) =>
      !statementsOf(table, instance).some((statement) => {
        if (statement.kind !== "end" || !("kind" in statement.when))
          return false;
        const { when } = statement;
        return all.some((event) => concerned(table, when, event, instance));
      }),
  );
  endWhatIsOver(table);
  for (;;) {
    left = left.filter(({ isIdle }) => !isIdle());
    if (left.length === 0) return;
    const next = yield* firstOf(table, path, left);
    left = left.filter((other) => other !== next);
    yield* next.run();
  }
}

/** Damage that a creature dealt was also taken. */
const alsoHappened = (event: Event): readonly Event[] =>
  event.kind === "damage_taken" && event.who.dealer
    ? [event, { ...event, kind: "damage_dealt" }]
    : [event];

/** The order that follows from what the work is. All else is a true tie. */
function comesFirst(one: Work, other: Work, reading: ConcentrationReading) {
  // What changes an amount comes before whatever is made from that amount.
  if (one.changes.some((amount) => other.reads.includes(amount))) return true;
  if (other.changes.some((amount) => one.reads.includes(amount))) return false;
  // An option for later changes nothing now, so nobody needs to place it.
  if (one.onlyGivesOptions !== other.onlyGivesOptions)
    return one.onlyGivesOptions;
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
  path: Path,
  due: readonly Work[],
): Asking<Work> {
  const { world, reading } = table;
  const free = due
    .filter((work) => !due.some((one) => comesFirst(one, work, reading)))
    .map((work) => ({ id: text(work.path), label: work.label, work }))
    .toSorted(byId);
  if (free.length === 1) return free[0].work;
  // "The person whose turn it is decides the order" (rules-glossary.md:1297).
  const among = free.map(({ id, label }) => ({ id, label }));
  const chosen = yield {
    kind: "choose",
    id: idOf(table, path, ["what is next"], world.turn),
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
  happening: Happening | undefined,
  proposed?: Proposal,
  level?: number,
): readonly Work[] {
  return table.world.rules.flatMap((instance) =>
    statementsOf(table, instance).flatMap((statement, index): Work[] => {
      if (statement.kind !== kind) return [];
      const { may, do: operations } = statement;
      // A repeated save ends its own casting. It gives nobody anything twice.
      if (isOutdone(table, instance) && !onlyEndsItself(operations)) return [];
      const who = concerned(
        table,
        statement.event,
        event,
        instance,
        statement.if,
      );
      if (!who) return [];
      const cause: Cause = {
        ...{ event, instance, who, happening, proposed, level },
        path: [...event.path, ["rule", instance.id, instance.at, index]],
        at: `${instance.at}/statements/${index}`,
      };
      const run = () =>
        may
          ? offer(table, cause, may.by, may, operations)
          : perform(table, cause, operations);
      return [
        work({
          path: cause.path,
          label: `${ruleOf(table, instance).name} (${instance.on})`,
          kind: "rule",
          isReaction: !!may && may.pay.includes("reaction"),
          waits: statement.wait !== undefined,
          onlyGivesOptions: onlyGivesOptions(operations),
          changes: happening
            ? amountsChanged(operations, who, happening.id)
            : [],
          isIdle: () =>
            (may !== undefined &&
              (!canPay(table, cause, may.by, may) ||
                !canDo(table, cause, operations))) ||
            (isOver(table, instance) && onlyEndsItself(operations)),
          run,
        }),
      ];
    }),
  );
}

// ---- "You can", and its price ----

/** Why something is done, for whom, and where its text is. */
type Cause = Readonly<{
  path: Path;
  /** Where the clause is written, and where `perform` continues from it. */
  at: string;
  instance: Instance;
  who: People;
  event?: Event | undefined;
  happening?: Happening | undefined;
  proposed?: Proposal | undefined;
  /** The level of the slot of the casting, if this is one. */
  level?: number | undefined;
}>;
type Price = Readonly<{
  pay: "nothing" | readonly Cost[];
  oncePerTurn?: string;
}>;
const everybody = ({ who, path }: Cause, ref: Ref): readonly Id[] => {
  const ids = who[ref];
  if (!ids) throw new Error(`${text(path)} has no ${ref}`);
  return ids;
};
function named(cause: Cause, ref: Ref): Id {
  const [id, ...others] = everybody(cause, ref);
  if (id === undefined || others.length > 0)
    throw new Error(`${text(cause.path)} has not one ${ref}`);
  return id;
}

const limitOf = (who: Id, limit: string) => text([who, limit]);
function canPay(table: Table, cause: Cause, by: Ref, price: Price) {
  const { world } = table;
  const id = named(cause, by);
  const creature = world.creatures[id];
  const rule = ruleOf(table, cause.instance);
  const { pay, oncePerTurn } = price;
  const can = (cost: Cost): boolean => {
    if (cost === "reaction")
      return creature.reaction && !isIncapacitated(table, id);
    if (cost === "bonus_action")
      return (
        creature.bonusAction && world.turn === id && !isIncapacitated(table, id)
      );
    if (cost === "use") return creature.uses[rule.id] > 0;
    return waysToCast(table, id, rule).length > 0;
  };
  return (
    !creature.dead &&
    (pay === "nothing" || pay.every(can)) &&
    (oncePerTurn === undefined ||
      !world.usedThisTurn.includes(limitOf(id, oncePerTurn)))
  );
}

function* offer(
  table: Table,
  cause: Cause,
  by: Ref,
  price: Price,
  operations: readonly Operation[],
): Play {
  const decider = named(cause, by);
  const yes = yield {
    kind: "yes_no",
    id: idOf(table, cause.path, ["use it"], decider),
    decider,
    about: ruleOf(table, cause.instance).name,
  };
  if (yes) yield* payAndDo(table, cause, by, price, operations);
}

/** A price is paid once, by whoever decided. Paying a casting is casting. */
function* payAndDo(
  table: Table,
  cause: Cause,
  by: Ref,
  { pay, oncePerTurn }: Price,
  operations: readonly Operation[],
): Play {
  const { world } = table;
  const id = named(cause, by);
  const creature = world.creatures[id];
  const rule = ruleOf(table, cause.instance);
  if (pay.includes("reaction")) creature.reaction = false;
  if (pay.includes("bonus_action")) creature.bonusAction = false;
  if (pay.includes("use")) creature.uses[rule.id] -= 1;
  if (oncePerTurn !== undefined)
    world.usedThisTurn = [...world.usedThisTurn, limitOf(id, oncePerTurn)];
  if (!pay.includes("casting")) {
    yield* perform(table, cause, operations);
    return;
  }
  yield* casting(table, cause.path, id, rule, [], (level) =>
    work({
      path: [...cause.path, "effect"],
      label: `${rule.name} (${id})`,
      kind: "rule",
      run: () => perform(table, { ...cause, level }, operations),
    }),
  );
}

function optionsOf(table: Table, who: Id) {
  if (table.world.turn !== who || isIncapacitated(table, who)) return [];
  const seen = new Set<string>();
  return gifts(table, who, "option").flatMap(({ instance, index, effect }) => {
    const cause = (path: Path): Cause => ({
      path: [...path, ["option", instance.id, instance.at, index]],
      at: `${instance.at}/statements/${index}/effect`,
      instance,
      who: peopleOf(instance),
    });
    // The same option from two attacks of a turn is one option.
    const same = text([instance.rule, instance.at, index, instance.item ?? ""]);
    if (seen.has(same)) return [];
    if (!canPay(table, cause([]), "me", effect)) return [];
    if (!canDo(table, cause([]), effect.do)) return [];
    seen.add(same);
    return [{ id: text([instance.id, instance.at, index]), effect, cause }];
  }) as readonly Readonly<{
    id: string;
    effect: Option;
    cause: (path: Path) => Cause;
  }>[];
}

// ---- The operations ----

type OperationOf<K extends Operation["kind"]> = Extract<Operation, { kind: K }>;

function* perform(
  table: Table,
  cause: Cause,
  operations: readonly Operation[],
  at = `${cause.at}/do`,
): Play {
  for (const [index, operation] of operations.entries())
    yield* performOne(table, cause, operation, `${at}/${index}`);
}
function* performOne(
  table: Table,
  cause: Cause,
  operation: Operation,
  /** Where this operation is written in the rule. */
  here: string,
): Play {
  const { world } = table;
  const path: Path = [...cause.path, ["do", here.slice(cause.at.length)]];
  switch (operation.kind) {
    case "damage": {
      const to = everybody(cause, operation.to);
      const blows = yield* blowsOf(table, cause, path, operation, to, []);
      yield* deal(table, path, blows);
      break;
    }
    case "save":
      yield* save(table, cause, path, operation, here);
      break;
    case "begin":
      yield* begin(table, cause, path, operation, here);
      break;
    case "push":
      for (const id of everybody(cause, operation.who))
        yield* push(table, cause, path, operation, id);
      break;
    case "choose": {
      const by = named(cause, operation.by);
      const chosen = Number(
        yield {
          kind: "choose",
          id: idOf(table, path, ["which one"], by),
          decider: by,
          about: `choose for ${ruleOf(table, cause.instance).name}`,
          among: operation.options.map(({ name }, id) => ({
            id: String(id),
            label: name,
          })),
        },
      );
      const inside = `${here}/options/${chosen}/do`;
      yield* perform(table, cause, operation.options[chosen].do, inside);
      break;
    }
    case "attack":
      yield* attackAnew(table, cause, path, operation);
      break;
    case "take":
      for (const who of everybody(cause, operation.who)) {
        if (operation.action === "dash" && who === world.turn)
          world.dashes += 1;
        table.tell({ kind: "took", action: operation.action, who });
      }
      break;
    case "cancel":
      cause.proposed!.cancelled = true;
      break;
    case "stay_at_1":
      cause.proposed!.staysAt1 = true;
      break;
    case "end_this":
      world.rules = world.rules.filter((other) => other !== cause.instance);
      endWhatIsOver(table);
  }
}

/** Everybody saves, then all the damage is one fact, then the rest follows. */
function* save(
  table: Table,
  cause: Cause,
  path: Path,
  operation: OperationOf<"save">,
  here: string,
): Play {
  const { who, ability, onFail, onSuccess } = operation;
  const dc = table.world.creatures[named(cause, operation.dc.of)].spellSaveDc;
  if (dc === undefined) throw new Error(`${text(path)} has no spell save DC`);
  const against = ruleOf(table, cause.instance).name;
  const failed: Id[] = [];
  const made: Id[] = [];
  for (const id of everybody(cause, who)) {
    if (table.world.creatures[id].dead) continue;
    const at: Path = [...path, ["saves", id]];
    const saved = yield* saves(table, at, id, ability, { dc, against });
    (saved ? made : failed).push(id);
  }
  const branch = (operations: readonly Operation[], ids: readonly Id[]) =>
    ids.length === 0 ? [] : operations;
  const isDamage = (one: Operation) => one.kind === "damage";
  const half = onSuccess === "half_damage";
  const success = half ? [] : onSuccess;
  const blows: Blow[] = [];
  for (const [name, operations, whole, halved] of [
    ["onFail", onFail, failed, half ? made : []],
    ["onSuccess", success, made, []],
  ] as const)
    for (const [index, one] of operations.entries()) {
      if (one.kind !== "damage") continue;
      const at: Path = [...path, [name, index]];
      const hurts = (ids: readonly Id[]) =>
        one.to === who ? ids : ids.length > 0 ? everybody(cause, one.to) : [];
      blows.push(
        ...(yield* blowsOf(table, cause, at, one, hurts(whole), hurts(halved))),
      );
    }
  yield* deal(table, path, blows);
  for (const [name, operations, ids] of [
    ["onFail", onFail, failed],
    ["onSuccess", success, made],
  ] as const) {
    // The places in the text stay what they are, without the damage.
    const those = { ...cause, who: { ...cause.who, [who]: ids } };
    for (const [index, one] of branch(operations, ids).entries())
      if (!isDamage(one))
        yield* performOne(table, those, one, `${here}/${name}/${index}`);
  }
}

function* begin(
  table: Table,
  cause: Cause,
  path: Path,
  { on, lasts }: OperationOf<"begin">,
  here: string,
): Play {
  const { world } = table;
  const { rule, on: source, item } = cause.instance;
  const alive = everybody(cause, typeof on === "string" ? on : on.some).filter(
    (id) => !world.creatures[id].dead,
  );
  let chosen: readonly Id[] = alive;
  if (typeof on !== "string" && alive.length > 1) {
    const by = named(cause, on.by);
    chosen = (yield {
      kind: "choose_some",
      id: idOf(table, path, ["whom"], by),
      decider: by,
      about: `choose for ${ruleOf(table, cause.instance).name}`,
      among: alive.map((id) => ({ id, label: id })),
      upTo: on.upTo,
    }) as readonly Id[];
  }
  const casting = digest(table.history, path);
  world.begun = (world.begun ?? 0) + 1;
  for (const id of chosen.toSorted()) {
    world.rules.push({
      id: `${rule} ${digest(casting, id)}`,
      ...{ rule, at: here, on: id, source, casting, since: world.begun },
      ...(item === undefined ? {} : { item }),
      ...lifetime(table, cause, lasts),
    });
    table.tell({ kind: "began", rule, on: id, source });
  }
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
    case "this_fall":
      return { until: { happening: cause.happening!.id } };
    case "until_start_of_next_turn":
      return { until: { turnOf: named(cause, lasts.of), fromRound: round } };
    case "until_end_of_turn":
      return { until: { endOfTurnOf: turn } };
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

function* push(
  table: Table,
  cause: Cause,
  path: Path,
  operation: OperationOf<"push">,
  id: Id,
): Play {
  const by = named(cause, operation.by);
  const squares = Array.from({ length: operation.upTo / 5 + 1 }, (_, i) => i);
  const feet = yield {
    kind: "choose",
    id: idOf(table, [...path, ["pushes", id]], ["how far"], by),
    decider: by,
    about: "push how many feet",
    among: squares.map((n) => ({ id: String(n * 5), label: `${n * 5} feet` })),
  };
  const pushed = table.world.creatures[id];
  const [fromX, fromY] =
    table.world.creatures[named(cause, operation.awayFrom)].at;
  const [x, y] = pushed.at;
  pushed.at = [
    x + Math.sign(x - fromX) * Number(feet),
    y + Math.sign(y - fromY) * Number(feet),
  ];
  endWhatIsOver(table);
}

/** With which weapon, and whom it could be made against now. */
function attackFrom(
  table: Table,
  { who, event, instance }: Cause,
  { by, weapon, at }: OperationOf<"attack">,
) {
  const attacker = who[by]![0];
  const used = weapon === "this_item" ? instance.item! : event!.weapon!;
  const possible = Object.keys(table.world.creatures)
    .filter((id) => id !== attacker && (at === "anyone" || id !== instance.on))
    .filter((id) => !whyNoAttack(table, attacker, used, id))
    .toSorted();
  return { attacker, weapon: used, possible };
}
/** Nobody is offered something that could do nothing at all. */
const canDo = (table: Table, cause: Cause, operations: readonly Operation[]) =>
  operations.some(
    (one) =>
      one.kind !== "attack" ||
      attackFrom(table, cause, one).possible.length > 0,
  );

function* attackAnew(
  table: Table,
  cause: Cause,
  path: Path,
  operation: OperationOf<"attack">,
): Play {
  const { attacker, weapon, possible } = attackFrom(table, cause, operation);
  if (possible.length === 0) return;
  const { orNobody, withoutModifier } = operation;
  const among = possible.map((id) => ({
    id: text(["creature", id]),
    label: id,
  }));
  if (orNobody) among.push({ id: text(["nobody"]), label: "nobody" });
  const chosen =
    among.length === 1
      ? among[0].id
      : yield {
          kind: "choose",
          id: idOf(table, path, ["whom to attack"], attacker),
          decider: attacker,
          about: "choose a target",
          among,
        };
  const target = possible.find((id) => text(["creature", id]) === chosen);
  if (target === undefined) return;
  yield* attack(table, path, {
    ...{ attacker, target, weapon },
    ...(withoutModifier ? { withoutModifier } : {}),
  });
}

// ---- Dice ----

const plain = (start: number): Worked => ({ start, work: [], now: start });
function halve({ start, work, now }: Worked, halvedBy: string): Worked {
  const to = roundDown(now / 2);
  return { start, work: [...work, { halvedBy, to }], now: to };
}
const tellDamageRoll = (
  { tell }: Table,
  path: Path,
  by: Id,
  dice: readonly number[],
  add: readonly Added[],
  total: number,
) =>
  tell({
    kind: "rolled",
    what: "damage",
    ...{ id: text(path), by, dice, add, total },
  });

function* roll(
  table: Table,
  path: Path,
  decider: Id,
  purpose: string,
  { count, sides }: Readonly<{ count: number; sides: number }>,
): Asking<readonly number[]> {
  return (yield {
    kind: "roll",
    id: idOf(table, path, [purpose], decider),
    decider,
    about: purpose,
    count,
    sides,
  }) as readonly number[];
}

function* saves(
  table: Table,
  path: Path,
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
  const dice = yield* roll(table, path, who, purpose, { count: 1, sides: 20 });
  const add = [
    { from: ability, amount: table.world.creatures[who].saves[ability] ?? 0 },
    ...savingThrowBonuses(table, who),
    ...(yield* diceFromRules(table, path, who, "saving_throw")),
  ];
  const total = sum(dice) + sum(add.map(({ amount }) => amount));
  const made = total >= test.dc;
  table.tell({
    kind: "rolled",
    what: "save",
    ...{ id: text(path), by: who, dice, add, total, ...test },
    outcome: made ? "success" : "failure",
  });
  return made;
}

/** Dice that rules add to or subtract from this roll, each with its own name. */
function* diceFromRules(
  table: Table,
  path: Path,
  who: Id,
  on: "attack_roll" | "saving_throw",
  happening?: string,
): Asking<readonly Added[]> {
  const added: Added[] = [];
  const dice = gifts(table, who, "roll_with_die", happening)
    .filter(({ effect }) => effect.on.includes(on))
    .map(({ instance, index, effect }) => {
      const clause = ["rule", instance.id, instance.at, index] as const;
      return { id: text(clause), clause, instance, effect };
    });
  for (const { clause, instance, effect } of dice.toSorted(byId)) {
    const { name } = ruleOf(table, instance);
    const { sides, sign } = effect;
    const at: Path = [...path, on, clause];
    const [die] = yield* roll(table, at, who, name, { count: 1, sides });
    added.push({ from: name, amount: sign === "+" ? die : -die, die: sides });
  }
  return added;
}

function* amountOf(
  table: Table,
  { event, instance, level }: Cause,
  path: Path,
  amount: Amount,
): Asking<Worked> {
  if (amount.kind === "attack_ability_modifier")
    return plain(weaponOf(table, event!).abilityModifier);
  if (amount.kind === "same_as_damage_taken") return plain(event!.amount!);
  // Whoever cast the spell rolls, also for what the spell put elsewhere.
  const by = instance.source ?? instance.on;
  const base = ruleOf(table, instance).spell?.level ?? 0;
  const more = (amount.morePerSlotLevel ?? 0) * ((level ?? base) - base);
  const dice = { count: amount.count + more, sides: amount.sides };
  const rolled = yield* roll(table, path, by, "damage roll", dice);
  const total = sum(rolled) + amount.plus;
  const add = amount.plus ? [{ from: "the spell", amount: amount.plus }] : [];
  tellDamageRoll(table, path, by, rolled, add, total);
  return plain(total);
}
const weaponOf = ({ world }: Table, { who, weapon }: Event) =>
  world.creatures[who.attacker![0]].weapons[weapon!];

// ---- Damage ----

/** Damage on its way to one creature. It knows the attack that it is part of. */
type Blow = Readonly<{
  to: Id;
  dealer: Id | undefined;
  /** The weapon or the rule, in the words of the table. */
  named: string;
  spell?: string;
  happening: Happening | undefined;
  worked: Worked;
  type: DamageType | "untyped";
  critical: boolean;
  canKnockOut: boolean;
  landsProne?: true;
  /** The damage whose amount this one repeats. */
  sameAs?: string;
}>;

/** The dice are rolled once for everybody (playing-the-game.md:1170). */
function* blowsOf(
  table: Table,
  cause: Cause,
  path: Path,
  operation: OperationOf<"damage">,
  whole: readonly Id[],
  halved: readonly Id[],
): Asking<readonly Blow[]> {
  const alive = (id: Id) => !table.world.creatures[id].dead;
  if (![...whole, ...halved].some(alive)) return [];
  const { event, instance } = cause;
  const { amount, dealer, type } = operation;
  const worked = yield* amountOf(table, cause, path, amount);
  const blow = (to: Id, worked: Worked): Blow => ({
    ...{ to, worked, critical: false, canKnockOut: false },
    dealer: dealer === "nobody" ? undefined : named(cause, dealer),
    named: ruleOf(table, instance).name,
    spell: instance.rule,
    // A rule's own damage is not the attack's damage.
    happening: undefined,
    type: type === "weapon_damage_type" ? weaponOf(table, event!).type : type,
    ...(amount.kind === "same_as_damage_taken"
      ? { sameAs: event!.damage! }
      : {}),
  });
  return [
    ...whole.map((id) => blow(id, worked)),
    ...halved.map((id) => blow(id, halve(worked, "Successful save"))),
  ];
}

/** Adjustments come first and Resistance second (playing-the-game.md:1191). */
function adjusted(table: Table, { to, worked, type, happening, spell }: Blow) {
  let now: Worked = { ...worked, now: Math.max(0, worked.now) };
  const present = inForce(table, to, happening?.id);
  for (const { instance, statement } of present) {
    if (statement.kind !== "change" || statement.amount !== "damage_taken")
      continue;
    // `inForce` has already matched what was begun for this attack or fall.
    const applies =
      typeof statement.from === "string" ||
      (spell !== undefined && isSpell(statement.from.spell, spell, instance));
    if (!applies) continue;
    const { name } = ruleOf(table, instance);
    now =
      statement.by === "half_damage"
        ? halve(now, name)
        : { ...now, work: [...now.work, { preventedBy: name }], now: 0 };
  }
  const resists = gifts(table, to, "resistance", happening?.id).some(
    ({ effect }) => effect.to === "all" || effect.to === type,
  );
  return resists ? halve(now, "Resistance") : now;
}

/**
 * All of this damage is taken at once. Every amount and every drop to 0 is
 * settled first, and only then does anything follow from any of it.
 */
function* deal(table: Table, path: Path, blows: readonly Blow[]): Play {
  const { world } = table;
  const landing = blows
    .filter(({ to }) => !world.creatures[to].dead)
    .map((blow, index) => ({
      blow,
      worked: adjusted(table, blow),
      path: [...path, ["to", blow.to, index]] as Path,
    }));
  const concentrated = new Map(
    landing.map(({ blow: { to } }) => [
      to,
      world.rules.filter(
        ({ source, concentration }) => source === to && concentration,
      ),
    ]),
  );
  const fates = [];
  // What each creature has left after the damages before this one.
  const left = new Map<Id, Left>();
  for (const one of landing) {
    const { to } = one.blow;
    const { hp, temporaryHp } = left.get(to) ?? world.creatures[to];
    const now = one.worked.now;
    const fate = yield* fateOf(table, one, { hp, temporaryHp });
    const rest = hp - Math.max(0, now - temporaryHp);
    left.set(to, {
      hp: rest > 0 || fate === "drops" ? Math.max(0, rest) : 1,
      temporaryHp: Math.max(0, temporaryHp - now),
    });
    fates.push({ ...one, fate });
  }

  const events: Event[] = [];
  const consequences: Work[] = [];
  for (const { blow, worked, path, fate } of fates) {
    const { to, dealer, named, type, critical, sameAs, happening } = blow;
    const creature = world.creatures[to];
    const id = text(path);
    const taken = worked.now;
    table.tell({
      kind: "damage",
      ...{ id, to, from: named, type, taken },
      ...{ start: worked.start, work: worked.work },
      ...(sameAs ? { sameAs } : {}),
    });
    if (taken === 0) continue;
    const absorbed = Math.min(creature.temporaryHp, taken);
    if (creature.hp === 0) {
      creature.deathSaveFailures += critical ? 2 : 1;
      creature.dead =
        taken >= creature.maxHp || creature.deathSaveFailures >= 3;
    } else {
      const beyond = taken - absorbed - creature.hp;
      creature.knockedOut ||= fate === "knocked out";
      creature.hp = fate === "drops" ? Math.max(0, -beyond) : 1;
      creature.dead =
        creature.hp === 0 &&
        (creature.kind === "monster" || beyond >= creature.maxHp);
    }
    creature.temporaryHp -= absorbed;
    if (blow.landsProne) creature.prone = true;
    const event: Event = {
      path: [...path, "damage_taken"],
      kind: "damage_taken",
      who: { target: [to], ...(dealer ? { dealer: [dealer] } : {}) },
      ...(happening ? { happening: happening.id } : {}),
      amount: taken,
      damage: id,
    };
    events.push(event);
    const held = concentrated.get(to)!;
    if (held.length > 0)
      consequences.push(concentrationSave(table, event, to, held));
  }
  if (events.length > 0)
    yield* itHappened(table, path, events, undefined, consequences);
}

type Left = Readonly<{ hp: number; temporaryHp: number }>;
type Fate = "drops" | "knocked out" | "stays at 1";
/** What a creature that would drop to 0 comes to instead, if anything. */
function* fateOf(
  table: Table,
  {
    blow: { to, dealer, canKnockOut },
    worked,
    path,
  }: Readonly<{ blow: Blow; worked: Worked; path: Path }>,
  { hp, temporaryHp }: Left,
): Asking<Fate> {
  const { maxHp, kind } = table.world.creatures[to];
  const beyond = worked.now - temporaryHp - hp;
  if (hp === 0 || worked.now === 0 || beyond < 0) return "drops";
  const proposed = proposal();
  let knockedOut = false;
  const drops: Event = {
    path: [...path, "drops_to_0"],
    kind: "drops_to_0",
    who: { creature: [to] },
  };
  // "Instead reduce the creature to 1 Hit Point" (playing-the-game.md:1205).
  const knockOut = work({
    path: [...drops.path, "knock out"],
    label: "knock out",
    kind: "knock_out",
    *run() {
      knockedOut = (yield {
        kind: "yes_no",
        id: idOf(table, drops.path, ["knock out"], dealer!),
        decider: dealer!,
        about: "knock out",
      }) as boolean;
    },
  });
  // Whoever is killed outright does not lie at 0, so no rule can answer that.
  const outright = kind === "monster" || beyond >= maxHp;
  yield* before(
    table,
    proposed,
    undefined,
    () => (knockedOut || proposed.staysAt1 ? undefined : drops),
    canKnockOut ? [knockOut] : [],
    !outright,
  );
  return knockedOut
    ? "knocked out"
    : proposed.staysAt1
      ? "stays at 1"
      : "drops";
}

const concentrationSave = (
  table: Table,
  event: Event,
  who: Id,
  held: readonly Instance[],
): Work => {
  const path: Path = [...event.path, "concentration"];
  return work({
    path,
    label: `Concentration (${who})`,
    kind: "concentration_save",
    isIdle: () => held.every((instance) => isOver(table, instance)),
    *run() {
      const kept = yield* saves(table, path, who, "con", {
        dc: Math.min(30, Math.max(10, roundDown(event.amount! / 2))),
        against: "Concentration",
        dcFrom: event.damage!,
      });
      if (!kept) endConcentration(table, who);
    },
  });
};

// ---- What ends by itself ----

function endWhatIsOver(table: Table) {
  const { world } = table;
  for (;;) {
    const left = world.rules.filter((instance) => {
      if (instance.concentration && isIncapacitated(table, instance.source!))
        return false;
      const who = peopleOf(instance);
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

const needsConcentration = ({ statements }: Rule): boolean =>
  statements.some(
    (statement) =>
      "do" in statement &&
      everyOperation(statement.do).some(
        (one) => one.kind === "begin" && one.lasts.kind === "concentration",
      ),
  );
