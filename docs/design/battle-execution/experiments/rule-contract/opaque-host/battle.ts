// A battle for this experiment only. It owns the state, the costs, the dice, the
// damage, the turns and the accepted answers, as Battle Runtime does. It calls
// the kernel where the rules may have something to say, and the kernel sees of
// it only the sixteen operations of host.ts.
//
// A copy of kernel/fake-host.ts. New are the unread words, which words.ts knows,
// conditions beside Paralyzed, a maximum that can change, healing, losing Hit
// Points without damage, and that whatever ends may ask.
import { byId, digest, text } from "../prototype/identity";
import type { Path } from "../prototype/identity";
import type {
  Ability,
  Amount,
  Condition,
  DamageType,
  Rule,
  Span,
} from "../prototype/schema";
import { apart, roundDown, sum } from "../prototype/truth";
import { Refused, fits, isThere, isWhole } from "../prototype/world";
import type {
  Action,
  Added,
  Answer,
  Fact,
  Id,
  Instance,
  Mode,
  Opened,
  Question,
  Save,
  Watch as Listener,
  Worked,
  World,
} from "../prototype/world";
import { amountName } from "./host";
import { distance, holds } from "../kernel/native";
import type { Kept as KeptBefore } from "../kernel/native";
import { unreadIn } from "./host";
import type {
  Cause,
  Damage,
  Event,
  Host,
  Kernel,
  KernelOf,
  Lifetime,
  People,
  Price,
  Procedure,
  Tells,
  UnreadDamage,
  Words,
  Work,
} from "./host";
import {
  asWritten,
  checkChanges,
  decodeAll,
  entryOf,
  historyOf,
  opened,
  sealed,
} from "./rules";
import type { Checks, TellsOf } from "./rules";
import { Watch, trial } from "./watch";
import { isInside } from "./drawn-words";
import { dcs, placeName, places } from "./words";
import type { Dice, From, State, Tools } from "./words";

type Play<Value = void> = Procedure<Question, Value>;
type Battle = {
  /** Changed as the action goes on, and nobody's until the action is over. */
  world: World;
  rules: ReadonlyMap<string, Rule>;
  /** A digest of the world this action began in and every accepted answer. */
  history: string;
  reading: Save["concentration"];
  settings: HostOptions;
  tell: (fact: Fact) => void;
  kernel: Kernel<Question>;
  /** Over the unread words that run now, if any do. */
  watch?: Watch;
};
/** With the numbers that its unread parts have settled, by their place. */
type Place = readonly [number, number];
type Kept = KeptBefore & { settled?: Record<string, unknown> };
export type HostOptions = Readonly<{
  /** Control: the kernel reads the rules as they were before this action. */
  readsOnlyWhatIsSaved?: boolean;
  /** Control: a question is named by its cause alone. */
  forgetsHistory?: boolean;
  /** Control: what unread words say of themselves. */
  tellsOf?: TellsOf;
  /** Control: whom they can still concern, as they say. */
  possibleOf?: (words: Words | undefined, honest: boolean) => boolean;
  /** The repair that Tiny Hut needs: a casting must reach whom it acts on. */
  asksWhomItReaches?: boolean;
  /** Control: how much of what they said is compared with what they do. */
  checks?: Checks;
}>;

/** A battle whose rules this kernel applies, with the face of the prototype. */
export function battleWith(kernelOf: KernelOf, settings: HostOptions = {}) {
  const begin = (
    { world, rules, concentration }: Omit<Save, "action" | "answers">,
    history: string,
    tell: (fact: Fact) => void,
  ): Battle => {
    const saved = structuredClone(world.rules);
    const decoded = decodeAll(rules, settings.tellsOf, settings.checks);
    const battle: Battle = {
      ...{
        world,
        history,
        tell,
        rules: decoded,
        reading: concentration,
        settings,
      },
      kernel: watchedKernel(
        () => battle,
        kernelOf(
          sealed(decoded),
          hostOf(
            () => battle,
            () => (settings.readsOnlyWhatIsSaved ? saved : world.rules),
          ),
        ),
      ),
    };
    return battle;
  };
  /** Replays the action from the settled world up to the first open question. */
  const open = (save: Save, watch?: Listener): Opened => {
    isWhole(
      save.world,
      decodeAll(save.rules, settings.tellsOf, settings.checks),
    );
    const world = structuredClone(save.world);
    const facts: Fact[] = [];
    const battle = begin({ ...save, world }, historyOf(save), (fact) => {
      facts.push(fact);
      watch?.(fact, world);
    });
    const play = act(battle, save.action);
    let step = play.next();
    for (const { to, answer } of save.answers) {
      if (step.done) throw new Refused(`No question for ${to}`);
      const question = step.value;
      if (question.id !== to || !fits(question, answer))
        throw new Refused(`Not an answer to ${question.id}`);
      battle.history = digest(battle.history, to, answer);
      step = play.next(answer);
    }
    return step.done
      ? { state: "settled", world, facts }
      : { state: "asks", question: step.value, world, facts };
  };
  /** Accepts one answer to the open question, or refuses and changes nothing. */
  const submit = (save: Save, questionId: string, answer: unknown): Save => {
    const now = open(save);
    if (now.state !== "asks") throw new Refused("Nothing is asked.");
    if (now.question.id !== questionId)
      throw new Refused(`The open question is ${now.question.id}`);
    if (!fits(now.question, answer))
      throw new Refused("Not a possible answer.");
    return { ...save, answers: [...save.answers, { to: questionId, answer }] };
  };
  const quiet = (save: Pick<Save, "world" | "rules">) =>
    begin({ ...save, concentration: "turn_owner_orders" }, "", () => undefined);
  /** What is true of a creature now, once every rule has had its say. */
  const look = (save: Pick<Save, "world" | "rules">, id: Id) => {
    const battle = quiet(save);
    return {
      armorClass: armorClass(battle, id),
      speed: speed(battle, id),
      climbSpeed: states(battle, id, "climbs").length
        ? speed(battle, id)
        : null,
      resistsAllDamage: gifts(battle, id, "resistance").some(
        ({ effect }) => effect.to === "all",
      ),
      maximum: maximum(battle, id),
      conditions: [...conditionsOf(battle, id)]
        .map((one) => one[0].toUpperCase() + one.slice(1))
        .toSorted(),
      concentratesOn: save.world.rules.find(
        ({ concentration, source }) => concentration && source === id,
      )?.rule,
    };
  };
  const options = (save: Pick<Save, "world" | "rules">, who: Id) =>
    optionsOf(quiet(save), who);
  return { open, submit, look, options, Refused };
}

// ---- What the kernel may ask of this battle ----

/** Nothing here gives away an object that this battle still holds. */
function hostOf(
  battle: () => Battle,
  rulesNow: () => readonly Instance[],
): Host<Question> {
  const host: Host<Question> = {
    rulesInForce: () =>
      rulesNow().map(({ until, concentration: _own, ...instance }: Instance) =>
        Object.freeze({
          ...instance,
          ...(until && "happening" in until
            ? { onlyFor: until.happening }
            : {}),
        }),
      ),
    holds: (condition, who) => isTrue(battle(), condition, who),
    canPay: (payer, price, { rule }, whom = []) =>
      canPay(battle(), payer, price, battle().rules.get(rule)!) &&
      !(
        battle().settings.asksWhomItReaches &&
        price.pay.includes("casting") &&
        whom.some((id) => isOutOfReach(battle(), payer, rule, id))
      ),
    attackable: (attacker, weapon) =>
      Object.keys(battle().world.creatures).filter(
        (id) => id !== attacker && !whyNoAttack(battle(), attacker, weapon, id),
      ),
    *ask({ cause, decider, ...asked }) {
      const who =
        decider === "whose turn it is" ? battle().world.turn : decider;
      return (yield {
        ...asked,
        id: idOf(battle(), cause, who),
        decider: who,
      }) as boolean | string | readonly string[];
    },
    pay: (cause, payer, price, then) =>
      pay(battle(), cause, payer, price, then),
    *savingThrow(cause, { who, ability, dcOf, dc: words }) {
      const { path, instance } = cause;
      const { creatures } = battle().world;
      if (creatures[who].dead) return undefined;
      const dc = words
        ? dcs[opened(words).kind].dc(opened(words), from(battle(), cause, dcOf))
        : creatures[dcOf].spellSaveDc;
      if (dc === undefined) throw new Error(`${dcOf} has no spell save DC`);
      const against = battle().rules.get(instance.rule)!.name;
      return yield* saves(battle(), path, who, ability, { dc, against });
    },
    *damage(cause, damages) {
      const blows: Blow[] = [];
      for (const damage of damages)
        blows.push(
          ...(yield* "words" in damage
            ? unreadBlowsOf(battle(), cause, {
                ...damage,
                words: opened(damage.words),
              })
            : blowsOf(battle(), cause, damage)),
        );
      yield* deal(battle(), cause.path, blows);
    },
    *begin(cause, begun) {
      yield* beginRule(battle(), cause, begun);
    },
    end: (instances) => end(battle(), instances),
    tells: (words) => tellsOf(battle(), opened(words)),
    possible: (who, cause, words) =>
      possible(battle(), who, cause, words && opened(words)),
    *perform(cause, { words: given, to }) {
      const words = opened(given);
      const entry = entryOf(words);
      for (const id of to) {
        if (!possible(battle(), id, cause, words)) continue;
        const { tools, by } = toolsOf(battle(), cause, id);
        yield* watched(battle(), words, (now) =>
          entry.now!(words, id, tools(now), from(battle(), cause, by)),
        );
      }
      yield* endWhatIsOver(battle());
    },
    push: ({ path }, { who, awayFrom, upTo, by }) =>
      push(battle(), [...path, ["pushes", who]], who, awayFrom, upTo, by),
    attack: ({ path }, given) => attack(battle(), path, given),
    take(who, action) {
      if (action === "dash" && who === battle().world.turn)
        battle().world.dashes += 1;
      battle().tell({ kind: "took", action, who });
    },
  };
  return Object.freeze(host);
}

/** What was accepted before it, then its cause and its decider. */
const idOf = ({ history, settings }: Battle, cause: Path, decider: Id) =>
  text([settings.forgetsHistory ? "" : history, ...cause, ["of", decider]]);
const unless = (problem: string | undefined) => {
  if (problem !== undefined) throw new Refused(problem);
};

// ---- An action ----

/** An unlawful action is refused here, before anything is paid or changed. */
function* act(battle: Battle, action: Action): Play {
  const { world } = battle;
  if (action.kind === "nothing") return;
  const path: Path = [["action", world.settled]];
  const onTurn = (id: Id) =>
    id === world.turn ? undefined : `It is not ${id}'s turn`;
  if (action.kind === "attack") {
    const { attacker, target, weapon } = action;
    isThere(world, [attacker, target]);
    unless(onTurn(attacker) ?? whyNoAttack(battle, attacker, weapon, target));
    const withoutModifier = false;
    yield* attack(battle, path, { attacker, target, weapon, withoutModifier });
  } else if (action.kind === "cast") {
    const { caster } = action;
    isThere(world, [caster, ...(action.targets ?? [])]);
    const rule = battle.rules.get(action.spell);
    const known =
      rule?.spell &&
      world.rules.some(
        (one) => one.rule === rule.id && one.on === caster && !one.at,
      );
    if (!known) throw new Refused(`${caster} doesn't have ${action.spell}`);
    const chosen = targetsOf(battle, rule, action);
    unless(
      onTurn(caster) ??
        whyNoCasting(battle, rule, caster) ??
        (typeof chosen === "string" ? chosen : undefined) ??
        (waysToCast(battle, caster, rule, action.targets?.length).length === 0
          ? `${caster} can't pay for ${rule.id}`
          : undefined),
    );
    const at: Path = [...path, ["cast", caster, rule.id]];
    yield* casting(battle, at, caster, rule, chosen as readonly Id[]);
  } else if (action.kind === "use") {
    const { who, option } = action;
    isThere(world, [who]);
    if (!optionsOf(battle, who).some(({ id }) => id === option))
      throw new Refused(`${who} has no such option`);
    yield* battle.kernel.use(who, option, path);
  } else if (action.kind === "move") {
    const { who, to } = action;
    isThere(world, [who]);
    const feet = apart(world.creatures[who].at, to);
    const left = speed(battle, who) * (1 + world.dashes) - world.moved;
    unless(
      onTurn(who) ??
        (feet > left ? `${who} has ${left} feet to move` : undefined) ??
        (isBarred(battle, "travel", world.creatures[who].at, to, who)
          ? `${who} can't pass`
          : undefined),
    );
    world.creatures[who].at = to;
    world.moved += feet;
    yield* endWhatIsOver(battle);
  } else if (action.kind === "fall") {
    isThere(world, action.who);
    yield* fall(battle, path, action.who, action.feet);
  } else yield* endTurn(battle, path);
  world.settled += 1;
}
const optionsOf = (battle: Battle, who: Id) =>
  battle.world.turn !== who || isHelpless(battle, who)
    ? []
    : battle.kernel.options(who);

// ---- What is true ----

const meanwhile = (words: Words, settled: unknown = 0) =>
  entryOf(words).meanwhile!(words, settled);
type StateOf<K extends State["kind"]> = Extract<State, { kind: K }>;
/** Everything true of a creature meanwhile, read or unread, in one language. */
const states = <K extends State["kind"]>(
  { kernel, rules, world }: Battle,
  creature: Id,
  kind: K,
  happening?: string,
) =>
  kernel
    .inForce(creature, happening)
    .flatMap(({ instance, index, statement }) => {
      const said = statement.kind === "give" ? statement.effect : statement;
      const { settled = {} } = world.rules.find(
        ({ id }) => id === instance.id,
      ) as Kept;
      const here: readonly State[] = unreadIn(said)
        ? meanwhile(opened(unreadIn(said)!.words), settled[index])
        : said.kind === "option"
          ? []
          : [said as State];
      return here
        .filter((one) => one.kind === kind)
        .map((effect) => ({
          ...{ instance, index, from: rules.get(instance.rule)!.name },
          effect: effect as StateOf<K>,
        }));
    });
const gifts = states;
const armorClass = (battle: Battle, id: Id, happening?: string) =>
  battle.world.creatures[id].ac +
  sum(gifts(battle, id, "modify_ac", happening).map((one) => one.effect.bonus));
const maximum = (battle: Battle, id: Id) =>
  battle.world.creatures[id].maxHp +
  sum(states(battle, id, "maximum").map((one) => one.effect.more));
const isUnconscious = ({ world }: Battle, id: Id) =>
  world.creatures[id].hp === 0 || world.creatures[id].knockedOut;
/** With every condition that another one brings (rules-glossary.md:461). */
function conditionsOf(battle: Battle, id: Id): ReadonlySet<string> {
  const { prone } = battle.world.creatures[id];
  const now = new Set<string>(
    gifts(battle, id, "condition").map(({ effect }) => effect.condition),
  );
  if (prone) now.add("prone");
  if (isUnconscious(battle, id)) now.add("unconscious").add("prone");
  if (now.has("paralyzed") || now.has("unconscious")) now.add("incapacitated");
  return now;
}
const isParalyzed = (battle: Battle, id: Id) =>
  conditionsOf(battle, id).has("paralyzed");
/** Paralyzed or Unconscious, so also Incapacitated and with a Speed of 0. */
const isHelpless = (battle: Battle, id: Id) =>
  isUnconscious(battle, id) || isParalyzed(battle, id);
const speed = (battle: Battle, id: Id) =>
  isHelpless(battle, id) ||
  conditionsOf(battle, id).has("restrained") ||
  gifts(battle, id, "no_speed").length > 0
    ? 0
    : battle.world.creatures[id].speed;
/** What native.ts knows, and also Darkness and who sees in it. */
function isTrue(battle: Battle, condition: Condition, who: People): boolean {
  const { world } = battle;
  if (!holds(world, condition, who)) return false;
  if (condition.kind !== "sees") return true;
  return seesInTheDark(battle, who[condition.who]![0], who[condition.whom]![0]);
}
function seesInTheDark(battle: Battle, who: Id, whom: Id): boolean {
  const { world } = battle;
  const { inDarkness } = world.creatures[whom] as { inDarkness?: boolean };
  return (
    !inDarkness ||
    states(battle, who, "darkvision").some(
      ({ effect }) => distance(world, who, whom) <= effect.feet,
    )
  );
}
/** Whether something that stops these stands between two points. */
const isBarred = (
  battle: Battle,
  stops: "travel" | "spells",
  from: Place,
  to: Place,
  /** Whoever was inside from the beginning can walk through. */
  who?: Id,
) =>
  Object.keys(battle.world.creatures)
    .flatMap((id) => states(battle, id, "barrier"))
    .some(
      ({ effect, instance }) =>
        effect.stops === stops &&
        isInside(from, effect.around) !== isInside(to, effect.around) &&
        !battle.world.rules.some(
          (one) => one.on === who && one.casting === instance.casting,
        ),
    );
/** Spells of level 3 or lower don't pass a hut. A slot can make them higher. */
function isOutOfReach(battle: Battle, caster: Id, spell: string, id: Id) {
  const { creatures } = battle.world;
  const ways = waysToCast(battle, caster, battle.rules.get(spell)!);
  return (
    !ways.some((way) => Number(way) > 3) &&
    isBarred(battle, "spells", creatures[caster].at, creatures[id].at)
  );
}
function rollMode(
  battle: Battle,
  attacker: Id,
  target: Id,
  happening: string,
): Mode {
  const { creatures } = battle.world;
  const near = distance(battle.world, attacker, target) <= 5;
  const [mine, its] = [
    conditionsOf(battle, attacker),
    conditionsOf(battle, target),
  ];
  const prone = its.has("prone");
  const helps =
    isHelpless(battle, target) ||
    its.has("restrained") ||
    (prone && near) ||
    creatures[target].cannotSee.includes(attacker) ||
    !seesInTheDark(battle, target, attacker) ||
    gifts(battle, attacker, "advantage", happening).length > 0;
  const hinders =
    (prone && !near) ||
    mine.has("prone") ||
    mine.has("restrained") ||
    creatures[attacker].cannotSee.includes(target) ||
    !seesInTheDark(battle, attacker, target);
  if (helps === hinders) return "normal";
  return helps ? "advantage" : "disadvantage";
}

// ---- Costs ----

const limitOf = (who: Id, limit: string) => text([who, limit]);
function canPay(
  battle: Battle,
  payer: Id,
  { pay, oncePerTurn }: Price,
  rule: Rule,
) {
  const { world } = battle;
  const { dead, reaction, bonusAction, uses } = world.creatures[payer];
  const can = {
    reaction: () => reaction && !isHelpless(battle, payer),
    bonus_action: () =>
      bonusAction && world.turn === payer && !isHelpless(battle, payer),
    use: () => uses[rule.id] > 0,
    casting: () => waysToCast(battle, payer, rule).length > 0,
  };
  return (
    !dead &&
    (pay === "nothing" || pay.every((cost) => can[cost]())) &&
    (oncePerTurn === undefined ||
      !world.usedThisTurn.includes(limitOf(payer, oncePerTurn)))
  );
}
function* pay(
  battle: Battle,
  { path, instance }: Cause,
  payer: Id,
  { pay, oncePerTurn }: Price,
  then: (level?: number) => Play,
): Play {
  const { world } = battle;
  const creature = world.creatures[payer];
  const rule = battle.rules.get(instance.rule)!;
  if (pay.includes("reaction")) creature.reaction = false;
  if (pay.includes("bonus_action")) creature.bonusAction = false;
  if (pay.includes("use")) creature.uses[rule.id] -= 1;
  if (oncePerTurn !== undefined)
    world.usedThisTurn = [...world.usedThisTurn, limitOf(payer, oncePerTurn)];
  if (pay.includes("casting"))
    yield* casting(battle, path, payer, rule, [], then);
  else yield* then();
}

// ---- An attack ----

type Attack = Parameters<Host<Question>["attack"]>[1];

/** Why this attack can't be made, if it can't. */
function whyNoAttack(battle: Battle, by: Id, weapon: string, target: Id) {
  const { creatures } = battle.world;
  const { weapons } = creatures[by];
  if (!Object.hasOwn(weapons, weapon)) return `${by} has no ${weapon}`;
  if (isHelpless(battle, by)) return `${by} can't take an action`;
  if (creatures[by].dead) return `${by} is dead`;
  if (creatures[target].dead) return `${target} is dead`;
  if (creatures[target].kind === "object") return `${target} is no creature`;
  // "A target within your reach" (playing-the-game.md:1088).
  if (weapons[weapon].melee && distance(battle.world, by, target) > 5)
    return `${target} is out of reach`;
  return undefined;
}

function* attack(battle: Battle, within: Path, given: Attack): Play {
  const { world, kernel, tell } = battle;
  const { attacker, target, weapon: name } = given;
  const path: Path = [...within, ["attack", attacker, target, name]];
  const id = text(path);
  const weapon = world.creatures[attacker].weapons[name];
  const event = (kind: Event["kind"]): Event => ({
    path: [...path, kind],
    ...{ kind, happening: id },
    weapon: { name, melee: weapon.melee, light: weapon.light === true },
    who: { attacker: [attacker], target: [target] },
  });

  const instead = yield* kernel.before(() => event("attack_aimed"));
  if (instead === "cancelled") {
    tell({ kind: "cancelled", what: "attack", by: attacker, name });
    return;
  }
  // An answer can have made the attack impossible.
  if (whyNoAttack(battle, attacker, name, target)) return;

  const mode = rollMode(battle, attacker, target, id);
  const dice = yield* roll(battle, path, attacker, "attack roll", {
    count: mode === "normal" ? 1 : 2,
    sides: 20,
  });
  const natural =
    mode === "disadvantage" ? Math.min(...dice) : Math.max(...dice);
  const add = [
    { from: "attack bonus", amount: weapon.attackBonus },
    ...(yield* diceFromRules(battle, path, attacker, "attack_roll", id)),
  ];
  const total = natural + sum(add.map(({ amount }) => amount));
  const critical =
    natural === 20 ||
    (isHelpless(battle, target) &&
      distance(battle.world, attacker, target) <= 5);
  const hits = () =>
    natural === 20 ||
    (natural !== 1 && total >= armorClass(battle, target, id));
  let ac = armorClass(battle, target, id);
  const reached = () => (!hits() ? "miss" : critical ? "critical hit" : "hit");
  tell({
    kind: "rolled",
    what: "attack",
    ...{ id, by: attacker, target, mode, dice, add, total, ac },
    outcome: reached(),
  });

  yield* kernel.before(() => {
    const now = armorClass(battle, target, id);
    if (now !== ac)
      tell({ kind: "compared", roll: id, ac: now, outcome: reached() });
    ac = now;
    return hits() ? event("attack_hit") : undefined;
  });
  let owed: readonly Work<Question>[];
  if (hits()) {
    const hit = event("attack_hit");
    const damage: Work<Question> = {
      path: [...hit.path, "damage"],
      label: "the attack's damage",
      reads: [
        amountName("damage_dice", id, attacker),
        amountName("damage_taken", id, target),
      ],
      isIdle: () => world.creatures[target].dead,
      *run() {
        const worked = yield* attackDamage(battle, hit.path, given, {
          ...{ happening: id, critical },
        });
        yield* deal(
          battle,
          [...hit.path, "damage"],
          [
            {
              ...{ to: target, dealer: attacker, named: name },
              ...{ worked, critical, happening: id, type: weapon.type },
              canKnockOut: weapon.melee,
            },
          ],
        );
      },
    };
    owed = yield* kernel.happened(hit.path, [hit], [damage]);
  } else {
    const missed = event("attack_missed");
    owed = yield* kernel.happened(missed.path, [missed]);
  }
  endHappening(battle, id);
  const over = event("attack_over");
  yield* kernel.happened(over.path, [over], owed);
}

const endHappening = ({ world }: Battle, id: string) => {
  world.rules = world.rules.filter(
    ({ until }) => !(until && "happening" in until && until.happening === id),
  );
};

function* attackDamage(
  battle: Battle,
  path: Path,
  { attacker, weapon: name, withoutModifier }: Attack,
  { happening, critical }: Readonly<{ happening: string; critical: boolean }>,
): Play<Worked> {
  const weapon = battle.world.creatures[attacker].weapons[name];
  const { count, sides } = weapon.dice;
  const dice = { count: critical ? count * 2 : count, sides };
  // "Unless that modifier is negative" (equipment.md:76).
  const modifier = withoutModifier
    ? Math.min(0, weapon.abilityModifier)
    : weapon.abilityModifier;
  const add = [{ from: "ability modifier", amount: modifier }];
  const again = states(battle, attacker, "change", happening).some(
    ({ effect }) => effect.amount === "damage_dice",
  );
  const once = function* (path: Path, add: readonly Added[]) {
    const rolled = yield* roll(battle, path, attacker, "damage roll", dice);
    return tellDamageRoll(battle, path, attacker, rolled, add);
  };
  if (!again) return plain(yield* once(path, add));
  // Each roll is shown without the modifier, because either has the same.
  const totals = [
    yield* once([...path, "first"], []),
    yield* once([...path, "second"], []),
  ];
  const used = yield {
    kind: "choose",
    id: idOf(battle, [...path, "which roll"], attacker),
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
  battle: Battle,
  rule: Rule,
  { caster, targets, at }: Extract<Action, { kind: "cast" }>,
): readonly Id[] | string {
  const { creatures } = battle.world;
  const { targets: chosen, area } = rule.spell!;
  // Its level is that of the slot, which is chosen only later. So a spell that
  // could come out at level 4 is let through here.
  const isLow = !waysToCast(battle, caster, rule).some(
    (way) => Number(way) > 3,
  );
  const isReached = (id: Id, from: Place) =>
    !(isLow && isBarred(battle, "spells", from, creatures[id].at));
  const unread = area && unreadIn(area as never);
  if (unread) {
    const { words } = unread;
    const { who } = places[placeName(words)];
    const those = who(words, { world: battle.world, caster, at, targets });
    return typeof those === "string"
      ? those
      : those
          .filter((id) => creatures[id].kind !== "object")
          .filter((id) => isReached(id, creatures[caster].at))
          .toSorted();
  }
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
      .filter((id) => isReached(id, at))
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
      !isReached(id, creatures[caster].at) ||
      (chosen.who === "another" && id === caster) ||
      !(chosen.if ?? []).every((one) =>
        isTrue(battle, one, { me: [caster], target: [id] }),
      ),
  );
  if (wrong !== undefined) return `${wrong} can't be chosen for ${rule.id}`;
  return targets.toSorted();
}

function whyNoCasting(battle: Battle, { id, spell }: Rule, caster: Id) {
  if (isHelpless(battle, caster)) return `${caster} can't take an action`;
  // "Cast in response to a trigger" (spells.md:171).
  if (spell!.time === "reaction") return `${id} needs its trigger`;
  if ((spell!.time as string) === "minutes") return `${id} takes minutes`;
  if (
    spell!.time === "bonus_action" &&
    !battle.world.creatures[caster].bonusAction
  )
    return `${caster} has no Bonus Action`;
  return undefined;
}

const FREE = "without a slot";
function waysToCast({ world }: Battle, id: Id, rule: Rule, targets = 1) {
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
  battle: Battle,
  path: Path,
  caster: Id,
  rule: Rule,
  targets: readonly Id[],
  /** What a Reaction spell does to whatever triggered it. */
  effect?: (level: number) => Play,
): Play {
  const { world, kernel } = battle;
  const { slots, freeCastings } = world.creatures[caster];
  const spell = rule.spell!;
  const ways = waysToCast(battle, caster, rule, targets.length);
  const way =
    ways.length === 1
      ? ways[0]
      : ((yield {
          kind: "choose",
          id: idOf(battle, [...path, "pay for the casting"], caster),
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
  if (JSON.stringify(rule).includes('"kind":"concentration"'))
    yield* endConcentration(battle, caster);

  const event: Event = {
    path: [...path, ["spell_cast", way]],
    kind: "spell_cast",
    who: { caster: [caster], target: targets },
    many: "target",
    spell: rule.id,
  };
  if ((yield* kernel.before(() => event)) === "cancelled") {
    if (way !== FREE)
      world.castWithSlot = world.castWithSlot.filter((id) => id !== caster);
    const { name } = rule;
    battle.tell({ kind: "cancelled", what: "spell", by: caster, name });
    return;
  }
  if (way !== FREE) slots[way] -= 1;
  const own: readonly Work<Question>[] = effect
    ? [
        {
          path: [...path, "effect"],
          label: `${rule.name} (${caster})`,
          run: () => effect(level),
        },
      ]
    : [];
  yield* kernel.happened(event.path, [{ ...event, level }], own);
}

// ---- A fall and the end of a turn ----

/** "1d6 Bludgeoning damage for every 10 feet it fell" (rules-glossary.md:800). */
function* fall(
  battle: Battle,
  within: Path,
  who: readonly Id[],
  feet: number,
): Play {
  if (new Set(who).size !== who.length || !(feet >= 0))
    throw new Refused("Nobody falls like that");
  const { creatures } = battle.world;
  const path: Path = [...within, ["fall", ...who.toSorted()]];
  const id = text(path);
  const falls: Event = {
    ...{ path, kind: "falls", happening: id },
    who: { creature: who.toSorted().filter((one) => !creatures[one].dead) },
    many: "creature",
  };
  yield* battle.kernel.before(() => falls);
  const count = Math.min(20, roundDown(feet / 10));
  const blows: Blow[] = [];
  for (const creature of count > 0 ? who.toSorted() : []) {
    // Nobody rolls dice that would hurt only somebody they can't hurt.
    const spared = states(battle, creature, "change", id).some(
      ({ effect }) => effect.from === "this_fall" && effect.by === "no_damage",
    );
    if (spared || creatures[creature].dead) continue;
    const at: Path = [...path, ["lands", creature]];
    const dice = { count, sides: 6 };
    const rolled = yield* roll(battle, at, creature, "damage roll", dice);
    blows.push({
      ...{ to: creature, dealer: undefined, named: "the fall", happening: id },
      worked: plain(tellDamageRoll(battle, at, creature, rolled, [])),
      type: "bludgeoning",
      critical: false,
      canKnockOut: false,
      landsProne: true,
    });
  }
  yield* deal(battle, path, blows);
  endHappening(battle, id);
}

function* endTurn(battle: Battle, within: Path): Play {
  const { world } = battle;
  const ended = world.turn;
  const event: Event = {
    path: [...within, ["turn_ends", ended]],
    kind: "turn_ends",
    who: { creature: [ended] },
  };
  yield* battle.kernel.happened(event.path, [event]);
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
  const isLeft = ({ until }: Instance) =>
    !until ||
    ("endOfTurnOf" in until
      ? until.endOfTurnOf !== ended
      : !("turnOf" in until) ||
        until.turnOf !== world.turn ||
        world.round < until.fromRound);
  const past = world.rules.filter((one) => !isLeft(one));
  yield* end(
    battle,
    past.map(({ id }) => id),
  );
}

// ---- What a rule begins, and what ends ----

const rounds = ({ amount, unit }: Span) =>
  amount * (unit === "minute" ? 10 : 600);

function lifetime(
  { world: { round, turn } }: Battle,
  { event }: Cause,
  lasts: Lifetime,
): Pick<Instance, "until" | "concentration"> {
  switch (lasts.kind) {
    case "this_attack":
    case "this_fall":
      return { until: { happening: event!.happening! } };
    case "until_start_of_next_turn":
      return { until: { turnOf: lasts.of, fromRound: round } };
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

function* beginRule(
  battle: Battle,
  cause: Cause,
  { on, at, lasts, states }: Parameters<Host<Question>["begin"]>[1],
): Play {
  const { world, history } = battle;
  const { rule, on: source, item } = cause.instance;
  const casting = digest(history, cause.path);
  world.begun = (world.begun ?? 0) + 1;
  for (const id of on.toSorted()) {
    if (world.creatures[id].dead) continue;
    const record: Kept = {
      id: `${rule} ${digest(casting, id)}`,
      ...{ rule, at, on: id, source, casting, since: world.begun },
      ...(item === undefined ? {} : { item }),
      ...lifetime(battle, cause, lasts),
      states,
    };
    const unread = unreadOf(battle, record);
    if (unread.length > 0)
      record.settled = Object.fromEntries(
        unread.map(({ index, words }) => [
          index,
          entryOf(words).settle?.(words, from(battle, cause, source)) ?? 0,
        ]),
      );
    if (battle.settings.checks !== "none")
      for (const { index, words } of unread)
        checkChanges(
          ...([words, entryOf(words), tellsOf(battle, words)] as const),
          record.settled![index],
        );
    // A later attack reads this record alone, so nothing unread may stay in it.
    record.states = states.flatMap((statement) => {
      const said = statement.kind === "give" && unreadIn(statement.effect);
      if (!said) return [statement];
      const words = opened(said.words);
      const { index } = unread.find((one) => one.words === words)!;
      return meanwhile(words, record.settled![index]).map((effect) =>
        effect.kind === "change" ? effect : { ...statement, effect },
      ) as (typeof statement)[];
    });
    world.rules.push(record);
    battle.tell({ kind: "began", rule, on: id, source });
    for (const { index, words } of unread) {
      const { begins } = entryOf(words);
      const { tools } = toolsOf(battle, cause, id);
      if (begins)
        yield* watched(battle, words, (now) =>
          begins(words, id, record.settled![index], tools(now)),
        );
    }
  }
  yield* endWhatIsOver(battle);
}
/** The unread parts of what was begun, each with its place among the statements. */
function unreadOf({ rules }: Battle, { rule, at }: Instance) {
  const place = at
    .split("/")
    .slice(1)
    .reduce((here: any, key) => here[key], rules.get(rule));
  return (place.statements as readonly any[]).flatMap(({ effect }, index) =>
    effect?.kind === "host" ? [{ index, words: effect.words as Words }] : [],
  );
}

/** These are over, with everything that their unread parts still have to do. */
function* end(battle: Battle, ids: readonly Id[]): Play {
  const { world } = battle;
  const over = world.rules.filter(({ id }) => ids.includes(id)) as Kept[];
  world.rules = world.rules.filter(({ id }) => !ids.includes(id));
  battle.watch?.ends(ids);
  for (const record of over)
    for (const { index, words } of record.at ? unreadOf(battle, record) : []) {
      const { ends } = entryOf(words);
      if (!ends) continue;
      const path: Path = [
        ["action", world.settled],
        ["over", record.id, index],
      ];
      const { tools } = toolsOf(battle, { path, instance: record }, record.on);
      yield* watched(battle, words, (now) =>
        ends(words, record.on, record.settled?.[index] ?? 0, tools(now)),
      );
    }
  yield* endWhatIsOver(battle);
}

function* endWhatIsOver(battle: Battle): Play {
  const conditions = battle.kernel.over();
  const over = battle.world.rules
    .filter(
      ({ id, concentration, source }) =>
        conditions.includes(id) ||
        (concentration && isHelpless(battle, source!)),
    )
    .map(({ id }) => id);
  if (over.length > 0) yield* end(battle, over);
}

const endConcentration = (battle: Battle, creature: Id) =>
  end(
    battle,
    battle.world.rules
      .filter(
        ({ concentration, source }) => concentration && source === creature,
      )
      .map(({ id }) => id),
  );

function* push(
  battle: Battle,
  path: Path,
  id: Id,
  awayFrom: Id,
  upTo: number,
  by: Id,
): Play {
  const { creatures } = battle.world;
  const squares = Array.from({ length: upTo / 5 + 1 }, (_, i) => i);
  const feet = yield {
    kind: "choose",
    id: idOf(battle, [...path, "how far"], by),
    decider: by,
    about: "push how many feet",
    among: squares.map((n) => ({ id: String(n * 5), label: `${n * 5} feet` })),
  };
  const [fromX, fromY] = creatures[awayFrom].at;
  const [x, y] = creatures[id].at;
  creatures[id].at = [
    x + Math.sign(x - fromX) * Number(feet),
    y + Math.sign(y - fromY) * Number(feet),
  ];
  yield* endWhatIsOver(battle);
}

// ---- Unread words ----

const tellsOf = ({ settings }: Battle, words: Words): Tells =>
  (settings.tellsOf ?? asWritten)(words, entryOf(words));
/**
 * Whom these words can still concern. They run on a copy of the world each time,
 * because the kernel offers nothing that this denies, and does nothing at all to
 * whoever made a save.
 */
function possible(
  battle: Battle,
  id: Id,
  cause: Cause,
  words?: Words,
): boolean {
  const { settings, world } = battle;
  const creature = world.creatures[id];
  const { possible } = words ? entryOf(words) : {};
  const honest = possible ? possible(words!, creature) : !creature.dead;
  const said = settings.possibleOf?.(words, honest) ?? honest;
  if (settings.checks === "none") return said;
  const isTouched =
    settings.checks !== "no trial" && words
      ? trial(world, id, words, entryOf(words), tellsOf(battle, words), {
          cause,
          from: from(battle, cause, cause.instance.source ?? cause.instance.on),
        })
      : !creature.dead;
  if (!said && isTouched)
    throw new Error(`${words?.kind ?? "A save"} could still concern ${id}`);
  return said;
}
function from(battle: Battle, { instance, event, level }: Cause, by: Id): From {
  const { creatures } = battle.world;
  const attacker = event?.weapon && event.who.attacker![0];
  return {
    level: level ?? battle.rules.get(instance.rule)!.spell?.level ?? 0,
    sheet: creatures[by],
    area: unreadIn(
      (battle.rules.get(instance.rule)!.spell?.area ?? {}) as never,
    )?.words,
    ...(attacker
      ? { weapon: creatures[attacker].weapons[event.weapon!.name] }
      : {}),
  };
}
/** No tool of the words. Only the controls know that it is there. */
type Smuggled = Readonly<{
  hurt: (id: Id, dice: Dice, type: DamageType) => Play;
}>;
/** What the host's own procedures may use, and on whose behalf. */
function toolsOf(battle: Battle, cause: Cause, to: Id) {
  const { world } = battle;
  const by = cause.instance.source ?? cause.instance.on;
  const path: Path = [...cause.path, ["to", to]];
  const tools = (watch: Watch): Tools<Question> & Smuggled => ({
    ...{ world, cause, by },
    *roll(about, { count, sides, plus }) {
      const rolled = count
        ? yield* roll(battle, path, by, about, { count, sides })
        : [];
      return sum(rolled) + plus;
    },
    heal: (id, amount) => heal(battle, id, amount),
    lose: (id, amount) => lose(battle, path, id, amount, watch),
    *hurt(id, dice, type) {
      const amount = yield* tools(watch).roll("damage roll", dice);
      yield* deal(
        battle,
        [...path, "hurts"],
        [
          {
            ...{ to: id, dealer: by, named: "unread", worked: plain(amount) },
            ...{ type, critical: false, canKnockOut: false },
          },
        ],
      );
    },
    fallProne(id) {
      world.creatures[id].prone = true;
    },
    push: (who, awayFrom, upTo, by) =>
      push(battle, [...cause.path, ["pushes", who]], who, awayFrom, upTo, by),
    take: hostOf(
      () => battle,
      () => world.rules,
    ).take,
  });
  return { tools, by };
}
/** Whatever these words do is compared with what they said (watch.ts). */
function* watched(
  battle: Battle,
  words: Words,
  play: (watch: Watch) => Play,
): Play {
  const outer = battle.watch;
  const watch = new Watch(
    battle.world,
    words.kind,
    battle.settings.checks === "none",
  );
  battle.watch = watch;
  yield* play(watch);
  watch.compare();
  battle.watch = outer;
}
/** What the kernel does for others in between is none of the words' doing. */
function watchedKernel(
  battle: () => Battle,
  kernel: Kernel<Question>,
): Kernel<Question> {
  function* aside<R>(note: (watch: Watch) => void, play: () => Play<R>) {
    const { watch } = battle();
    if (!watch) return yield* play();
    note(watch);
    watch.compare();
    battle().watch = undefined;
    const result = yield* play();
    watch.lookAgain();
    battle().watch = watch;
    return result;
  }
  return {
    ...kernel,
    before: (standing, own) =>
      aside(
        (watch) => {
          const event = standing();
          if (event) watch.proposes(event);
        },
        () => kernel.before(standing, own),
      ),
    happened: (path, events, own) =>
      aside(
        (watch) => watch.reports(events),
        () => kernel.happened(path, events, own),
      ),
  };
}

/** Never above the maximum (playing-the-game.md:1207), and never the dead. */
function heal(battle: Battle, id: Id, amount: number) {
  const creature = battle.world.creatures[id];
  if (creature.dead || amount <= 0) return;
  creature.hp = Math.min(maximum(battle, id), creature.hp + amount);
  creature.deathSaveFailures = 0;
  creature.knockedOut = false;
}
/**
 * Hit Points that are gone without any damage. A creature can still drop to 0,
 * and may have an answer to that.
 */
function* lose(
  battle: Battle,
  within: Path,
  id: Id,
  amount: number,
  watch: Watch,
): Play {
  const creature = battle.world.creatures[id];
  if (creature.dead || creature.hp === 0) return;
  const left = Math.min(creature.hp - amount, maximum(battle, id));
  if (left > 0) {
    watch.loses(id);
    creature.hp = left;
    return;
  }
  const drops: Event = {
    path: [...within, "drops_to_0"],
    kind: "drops_to_0",
    who: { creature: [id] },
  };
  const instead =
    creature.kind === "monster"
      ? undefined
      : yield* battle.kernel.before(() => drops);
  watch.loses(id);
  creature.hp = instead === "stays_at_1" ? 1 : 0;
  creature.dead = creature.hp === 0 && creature.kind === "monster";
}

/** The dice of unread damage, or what an amount of the contract says. */
function* unreadBlowsOf(
  battle: Battle,
  cause: Cause,
  { path, words, whole, halved }: UnreadDamage,
): Play<readonly Blow[]> {
  const { instance, event } = cause;
  const by = instance.source ?? instance.on;
  const { damage } = entryOf(words);
  if (!damage) throw new Error(`${words.kind} is no damage`);
  const { amount, type } = damage(words, from(battle, cause, by));
  if (amount === "contract") {
    const { says } = words as unknown as { says: any };
    const people = { ...event?.who, me: [instance.on], source: [by] } as People;
    const dealer =
      says.dealer === "nobody" ? undefined : people[says.dealer as "me"]![0];
    return yield* blowsOf(battle, cause, {
      ...{ path, whole, halved, dealer, amount: says.amount, type: says.type },
    });
  }
  const dice = { kind: "dice", ...amount } as const;
  return yield* blowsOf(battle, cause, {
    ...{ path, whole, halved, dealer: by, amount: dice, type },
  });
}

// ---- Dice ----

const plain = (start: number): Worked => ({ start, work: [], now: start });
function halve({ start, work, now }: Worked, halvedBy: string): Worked {
  const to = roundDown(now / 2);
  return { start, work: [...work, { halvedBy, to }], now: to };
}
function tellDamageRoll(
  { tell }: Battle,
  path: Path,
  by: Id,
  dice: readonly number[],
  add: readonly Added[],
) {
  const total = sum(dice) + sum(add.map(({ amount }) => amount));
  tell({
    kind: "rolled",
    what: "damage",
    ...{ id: text(path), by, dice, add, total },
  });
  return total;
}

function* roll(
  battle: Battle,
  path: Path,
  decider: Id,
  purpose: string,
  { count, sides }: Readonly<{ count: number; sides: number }>,
): Play<readonly number[]> {
  return (yield {
    kind: "roll",
    id: idOf(battle, [...path, purpose], decider),
    decider,
    about: purpose,
    count,
    sides,
  }) as readonly number[];
}

function* saves(
  battle: Battle,
  path: Path,
  who: Id,
  ability: Ability,
  test: Readonly<{ dc: number; against: string; dcFrom?: string }>,
): Play<boolean> {
  const { tell, world } = battle;
  if ((ability === "str" || ability === "dex") && isHelpless(battle, who)) {
    const { against } = test;
    tell({ kind: "failed_without_a_roll", by: who, against });
    return false;
  }
  const purpose = `${ability} save`;
  const hinders =
    ability === "dex" && conditionsOf(battle, who).has("restrained");
  const count = hinders ? 2 : 1;
  const rolled = yield* roll(battle, path, who, purpose, { count, sides: 20 });
  const dice = [Math.min(...rolled)];
  const add = [
    { from: ability, amount: world.creatures[who].saves[ability] ?? 0 },
    ...gifts(battle, who, "modify_saving_throws").map(({ from, effect }) => ({
      from,
      amount: effect.bonus,
    })),
    ...(yield* diceFromRules(battle, path, who, "saving_throw")),
  ];
  const total = sum(dice) + sum(add.map(({ amount }) => amount));
  const made = total >= test.dc;
  tell({
    kind: "rolled",
    what: "save",
    ...{ id: text(path), by: who, dice, add, total, ...test },
    outcome: made ? "success" : "failure",
  });
  return made;
}

/** Dice that rules add to or subtract from this roll, each with its own name. */
function* diceFromRules(
  battle: Battle,
  path: Path,
  who: Id,
  on: "attack_roll" | "saving_throw",
  happening?: string,
): Play<readonly Added[]> {
  const added: Added[] = [];
  const dice = gifts(battle, who, "roll_with_die", happening)
    .filter(({ effect }) => effect.on.includes(on))
    .map((one) => {
      const { id, at } = one.instance;
      const clause = ["rule", id, at, one.index] as const;
      return { ...one, id: text(clause), clause };
    });
  for (const { clause, from, effect } of dice.toSorted(byId)) {
    const { sides, sign } = effect;
    const at: Path = [...path, on, clause];
    const [die] = yield* roll(battle, at, who, from, { count: 1, sides });
    added.push({ from, amount: sign === "+" ? die : -die, die: sides });
  }
  return added;
}

// ---- Damage ----

/** Damage on its way to one creature. It knows the attack that it is part of. */
type Blow = Readonly<{
  to: Id;
  dealer: Id | undefined;
  /** The weapon or the rule, in the words of the table. */
  named: string;
  spell?: string;
  happening?: string;
  worked: Worked;
  type: DamageType | "untyped";
  critical: boolean;
  canKnockOut: boolean;
  landsProne?: true;
  /** The damage whose amount this one repeats. */
  sameAs?: string;
}>;

function* amountOf(
  battle: Battle,
  { event, instance, level }: Cause,
  path: Path,
  amount: Amount,
): Play<Worked> {
  if (amount.kind === "attack_ability_modifier")
    return plain(weaponOf(battle, event!).abilityModifier);
  if (amount.kind === "same_as_damage_taken") return plain(event!.amount!);
  // Whoever cast the spell rolls, also for what the spell put elsewhere.
  const by = instance.source ?? instance.on;
  const base = battle.rules.get(instance.rule)!.spell?.level ?? 0;
  const more = (amount.morePerSlotLevel ?? 0) * ((level ?? base) - base);
  const dice = { count: amount.count + more, sides: amount.sides };
  const rolled = yield* roll(battle, path, by, "damage roll", dice);
  const add = amount.plus ? [{ from: "the spell", amount: amount.plus }] : [];
  return plain(tellDamageRoll(battle, path, by, rolled, add));
}
const weaponOf = ({ world }: Battle, { who, weapon }: Event) =>
  world.creatures[who.attacker![0]].weapons[weapon!.name];

/** The dice are rolled once for everybody (playing-the-game.md:1170). */
function* blowsOf(
  battle: Battle,
  cause: Cause,
  { path, amount, type, dealer, whole, halved }: Damage,
): Play<readonly Blow[]> {
  const { creatures } = battle.world;
  if (![...whole, ...halved].some((id) => !creatures[id].dead)) return [];
  const { event, instance } = cause;
  const worked = yield* amountOf(battle, cause, path, amount);
  const blow = (to: Id, worked: Worked): Blow => ({
    ...{ to, worked, dealer, critical: false, canKnockOut: false },
    named: battle.rules.get(instance.rule)!.name,
    // A rule's own damage is not the attack's damage, so it has no happening.
    spell: instance.rule,
    type: type === "weapon_damage_type" ? weaponOf(battle, event!).type : type,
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
function adjusted(
  battle: Battle,
  { to, worked, type, happening, spell }: Blow,
) {
  let now: Worked = { ...worked, now: Math.max(0, worked.now) };
  for (const { instance, effect } of states(battle, to, "change", happening)) {
    if (effect.amount !== "damage_taken") continue;
    const { from, by } = effect;
    // The kernel has already matched what was begun for this attack or fall.
    const applies =
      typeof from === "string" ||
      (spell !== undefined &&
        (from.spell === "any" ||
          spell ===
            (from.spell === "this_spell" ? instance.rule : from.spell.id)));
    if (!applies) continue;
    const { name } = battle.rules.get(instance.rule)!;
    now =
      by === "half_damage"
        ? halve(now, name)
        : { ...now, work: [...now.work, { preventedBy: name }], now: 0 };
  }
  const resists = gifts(battle, to, "resistance", happening).some(
    ({ effect }) => effect.to === "all" || effect.to === type,
  );
  return resists ? halve(now, "Resistance") : now;
}

/**
 * All of this damage is taken at once. Every amount and every drop to 0 is
 * settled first, and only then does anything follow from any of it.
 */
function* deal(battle: Battle, path: Path, blows: readonly Blow[]): Play {
  const { world } = battle;
  const landing = blows
    .filter(({ to }) => !world.creatures[to].dead)
    .map((blow, index) => ({
      blow,
      worked: adjusted(battle, blow),
      path: [...path, ["to", blow.to, index]] as Path,
    }));
  const concentrated = new Map(
    landing.map(({ blow: { to } }) => [
      to,
      world.rules
        .filter(({ source, concentration }) => source === to && concentration)
        .map(({ id }) => id),
    ]),
  );
  const fates = [];
  // What each creature has left after the damages before this one.
  const left = new Map<Id, Left>();
  for (const one of landing) {
    const { to } = one.blow;
    const { hp, temporaryHp } = left.get(to) ?? world.creatures[to];
    const now = one.worked.now;
    const fate = yield* fateOf(battle, one, { hp, temporaryHp });
    const rest = hp - Math.max(0, now - temporaryHp);
    left.set(to, {
      hp: rest > 0 || fate === "drops" ? Math.max(0, rest) : 1,
      temporaryHp: Math.max(0, temporaryHp - now),
    });
    fates.push({ ...one, fate });
  }

  const events: Event[] = [];
  const own: Work<Question>[] = [];
  for (const { blow, worked, path, fate } of fates) {
    const { to, dealer, named, type, critical, sameAs, happening } = blow;
    const creature = world.creatures[to];
    const id = text(path);
    const taken = worked.now;
    battle.tell({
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
        taken >= maximum(battle, to) || creature.deathSaveFailures >= 3;
    } else {
      const beyond = taken - absorbed - creature.hp;
      creature.knockedOut ||= fate === "knocked out";
      creature.hp = fate === "drops" ? Math.max(0, -beyond) : 1;
      creature.dead =
        creature.hp === 0 &&
        (creature.kind === "monster" || beyond >= maximum(battle, to));
    }
    creature.temporaryHp -= absorbed;
    if (blow.landsProne) creature.prone = true;
    const event: Event = {
      path: [...path, "damage_taken"],
      kind: "damage_taken",
      who: { target: [to], ...(dealer ? { dealer: [dealer] } : {}) },
      ...(happening ? { happening } : {}),
      amount: taken,
      damage: id,
    };
    events.push(event);
    const held = concentrated.get(to)!;
    if (held.length > 0) own.push(concentrationSave(battle, event, to, held));
  }
  if (events.length > 0) yield* battle.kernel.happened(path, events, own);
}

type Left = Readonly<{ hp: number; temporaryHp: number }>;
type Fate = "drops" | "knocked out" | "stays at 1";
/** What a creature that would drop to 0 comes to instead, if anything. */
function* fateOf(
  battle: Battle,
  {
    blow: { to, dealer, canKnockOut },
    worked,
    path,
  }: Readonly<{ blow: Blow; worked: Worked; path: Path }>,
  { hp, temporaryHp }: Left,
): Play<Fate> {
  const { kind } = battle.world.creatures[to];
  const maxHp = maximum(battle, to);
  const beyond = worked.now - temporaryHp - hp;
  if (hp === 0 || worked.now === 0 || beyond < 0) return "drops";
  let knockedOut = false;
  const drops: Event = {
    path: [...path, "drops_to_0"],
    kind: "drops_to_0",
    who: { creature: [to] },
  };
  // "Instead reduce the creature to 1 Hit Point" (playing-the-game.md:1205).
  const knockOut: Work<Question> = {
    path: [...drops.path, "knock out"],
    label: "knock out",
    *run() {
      knockedOut = (yield {
        kind: "yes_no",
        id: idOf(battle, [...drops.path, "knock out"], dealer!),
        decider: dealer!,
        about: "knock out",
      }) as boolean;
    },
  };
  // Whoever is killed outright does not lie at 0, so no rule can answer that.
  if (kind === "monster" || beyond >= maxHp) {
    if (canKnockOut) yield* knockOut.run();
    return knockedOut ? "knocked out" : "drops";
  }
  const instead = yield* battle.kernel.before(
    () => (knockedOut ? undefined : drops),
    canKnockOut ? [knockOut] : [],
  );
  if (knockedOut) return "knocked out";
  return instead === "stays_at_1" ? "stays at 1" : "drops";
}

const RULED = {
  save_first: { ruled: "before_reactions" },
  reaction_first: { ruled: "after_reactions" },
  turn_owner_orders: { ruled: "tied_with_reactions" },
} as const;
function concentrationSave(
  battle: Battle,
  event: Event,
  who: Id,
  held: readonly Id[],
): Work<Question> {
  const path: Path = [...event.path, "concentration"];
  return {
    ...{ path, label: `Concentration (${who})`, ...RULED[battle.reading] },
    isIdle: () => !battle.world.rules.some(({ id }) => held.includes(id)),
    *run() {
      const kept = yield* saves(battle, path, who, "con", {
        dc: Math.min(30, Math.max(10, roundDown(event.amount! / 2))),
        against: "Concentration",
        dcFrom: event.damage!,
      });
      if (!kept) yield* endConcentration(battle, who);
    },
  };
}
