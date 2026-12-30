import {
  combineD20TestRollMode,
  D20TestRollModeSourcesMonoid,
  mechanicalD20TestRollModeSources,
} from "../../../../../packages/battle-runtime/src/d20-test-circumstance";
import {
  isOrderedHitItemOrder,
  resolveOrderedHit,
} from "../../../../../packages/battle-runtime/src/ordered-hit";

export type Creature = Readonly<{
  hp: number;
  maxHp: number;
  ac: number;
  dead?: boolean;
  prone?: boolean;
  blinded?: boolean;
  hamstringSpeedReduction?: number;
  reaction?: boolean;
  slot?: boolean;
  fireBurnUses?: number;
  aura?: { id: string; dc: number };
}>;

export type World = Readonly<{
  creatures: Readonly<Record<string, Creature>>;
  turn: number;
  sneakUsed?: number;
  // HP lost under each displayed label. Labels may repeat.
  losses: Readonly<Record<string, number>>;
}>;

export type Query<S, A> = (state: S) => A;
export type Transition<S, A> = (state: S) => readonly [S, A];
class WorldChange {
  readonly kind = "apply";
  readonly #change: Transition<World, unknown>;

  constructor(change: Transition<World, unknown>) {
    this.#change = change;
  }

  static apply(operation: WorldChange, world: World) {
    return operation.#change(world);
  }
}

type Operation =
  | { kind: "read"; query: Query<World, unknown> }
  | WorldChange
  | DamageApplication
  | { kind: "ask"; prompt: string };
export type Procedure<A> = Generator<Operation, A, unknown>;

export function* read<A>(query: Query<World, A>): Procedure<A> {
  return (yield { kind: "read", query }) as A;
}

function* apply<A>(change: Transition<World, A>): Procedure<A> {
  return (yield new WorldChange(change)) as A;
}

export function markSneakAttackUsed() {
  return apply((world) => [{ ...world, sneakUsed: world.turn }, undefined]);
}

export function* ask<A>(
  prompt: string,
  accepts: (answer: unknown) => answer is A,
): Procedure<A> {
  const answer = yield { kind: "ask", prompt };
  if (!accepts(answer)) throw new Error(`Invalid fixture answer: ${prompt}`);
  return answer;
}

export function yesNo(prompt: string) {
  return ask(
    prompt,
    (answer): answer is boolean => typeof answer === "boolean",
  );
}

export function roll(prompt: string, count: number, sides: number) {
  return ask(
    prompt,
    (answer): answer is number[] =>
      Array.isArray(answer) &&
      answer.length === count &&
      answer.every((die) => Number.isInteger(die) && die >= 1 && die <= sides),
  );
}

export function roundDown(value: number) {
  return Math.floor(value);
}

export type FixtureOptions = Readonly<{
  rules?: readonly Rules[];
  observeQuestion?: (prompt: string, world: World, index: number) => void;
}>;

type Played<A> = Readonly<{ world: World; questions: readonly string[] }> &
  ({ kind: "waiting"; prompt: string } | { kind: "finished"; result: A });

export function play<A>(
  procedure: Procedure<A>,
  initial: World,
  answers: readonly unknown[],
  { rules = [], observeQuestion }: FixtureOptions = {},
): Played<A> {
  let world = structuredClone(initial);
  const questions: string[] = [];
  const damageResponses = rules.flatMap(({ damageTaken }) =>
    damageTaken ? [damageTaken] : [],
  );

  function* execute<T>(body: Procedure<T>): Generator<string, T, unknown> {
    let step = body.next();
    while (!step.done) {
      const operation = step.value;
      switch (operation.kind) {
        case "read":
          step = body.next(operation.query(structuredClone(world)));
          break;
        case "apply": {
          const [next, value] = WorldChange.apply(operation, world);
          world = next;
          step = body.next(value);
          break;
        }
        case "damage":
          step = body.next(
            yield* execute(
              DamageApplication.resolve(operation, damageResponses),
            ),
          );
          break;
        case "ask":
          step = body.next(yield operation.prompt);
          break;
      }
    }
    return step.value;
  }

  const dialogue = execute(procedure);
  let step = dialogue.next();
  while (!step.done) {
    const prompt = step.value;
    const index = questions.length;
    observeQuestion?.(prompt, structuredClone(world), index);
    questions.push(prompt);
    if (index >= answers.length)
      return { kind: "waiting", world, questions, prompt };
    step = dialogue.next(answers[index]);
  }
  if (questions.length !== answers.length)
    throw new Error("Unused fixture answers");
  return { kind: "finished", world, questions, result: step.value };
}

export function run<A>(
  procedure: Procedure<A>,
  initial: World,
  answers: readonly unknown[],
  options?: FixtureOptions,
) {
  const played = play(procedure, initial, answers, options);
  if (played.kind === "waiting")
    throw new Error(`Missing answer: ${played.prompt}`);
  return played;
}

export function changeCreature(
  world: World,
  id: string,
  creature: Creature,
): World {
  return { ...world, creatures: { ...world.creatures, [id]: creature } };
}

type CreatureEffects = Omit<Creature, "hp" | "maxHp" | "dead">;
type CreatureEffectChange = CreatureEffects & {
  hp?: never;
  maxHp?: never;
  dead?: never;
};

export function update(
  id: string,
  change: (effects: CreatureEffects) => CreatureEffectChange,
) {
  return apply((world) => {
    const creature = world.creatures[id];
    const { hp, maxHp, dead, ...effects } = structuredClone(creature);
    const next = change(effects);
    if ("hp" in next || "maxHp" in next || "dead" in next) {
      throw new Error("Creature effects cannot change Hit Points or death");
    }
    return [changeCreature(world, id, { ...creature, ...next }), undefined];
  });
}

export function endAura(id: string, effectId: string) {
  return update(id, (current) =>
    current.aura?.id === effectId ? { ...current, aura: undefined } : current,
  );
}

function checkHitPointAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`Invalid Hit Point amount: ${amount}`);
  }
}

export function heal(id: string, amount: number) {
  return apply((world) => {
    checkHitPointAmount(amount);
    const creature = world.creatures[id];
    if (creature.dead) return [world, 0];
    const hp = Math.min(creature.maxHp, creature.hp + amount);
    return [changeCreature(world, id, { ...creature, hp }), hp - creature.hp];
  });
}

type RollContribution = Readonly<{
  source: string;
  mode: "advantage" | "disadvantage";
}>;

export type Attack = Readonly<{
  id: string;
  attacker: string;
  target: string;
  bonus: number;
  flatDamage: number;
  baseDamage: DamageSource;
  // Required facts for fixture placement are supplied by the caller.
  rollSources?: readonly RollContribution[];
  rollFacts?: Readonly<{
    strengthBased: boolean;
    ownTurn: boolean;
    recklessAttackUsed: boolean;
    brutalStrikeAvailable: boolean;
  }>;
}>;
export type Hit = Readonly<{ attack: Attack; total: number }>;
export type Dice = Readonly<{ count: number; sides: number }>;
export type DamageSource = Readonly<{
  name: string;
  dice: Dice;
  poolGrant?: symbol;
}>;
export type RolledSource = Pick<DamageSource, "name" | "poolGrant"> &
  Readonly<{ dice: readonly number[] }>;
type Item = { name: string; resolve: () => Procedure<void> };
type DamageConsequence = (loss: number) => Procedure<void>;
type DamageResponse = (damage: DamageResult) => Procedure<void>;
type DamageRule = (hit: Hit) => Procedure<
  | {
      source: DamageSource;
      afterDamage?: DamageConsequence;
    }
  | undefined
>;
type DamageDieCost = Readonly<{
  poolGrant: symbol;
  count: number;
  choose: (hit: Hit) => Procedure<DamageConsequence | undefined>;
}>;
type AdvantageDecision =
  | { kind: "decline" }
  | { kind: "forgoAdvantage"; damage: DamageRule };

type AdvantageChoice = Readonly<{
  eligible: (attack: Attack) => Query<World, boolean>;
  choose: (attack: Attack) => Procedure<AdvantageDecision>;
}>;

export type Rules = Readonly<{
  rollSources?: (attack: Attack) => Query<World, readonly RollContribution[]>;
  forgoAdvantage?: AdvantageChoice;
  defend?: (attack: Attack) => Procedure<void>;
  offer?: (hit: Hit) => Procedure<Item | undefined>;
  damage?: DamageRule;
  damageDieCost?: DamageDieCost;
  damageTaken?: DamageResponse;
}>;

export type DamageOccurrence = Readonly<{
  id: string;
  source: string;
  target: string;
  amount: number;
}>;

export type DamageResult = DamageOccurrence &
  Readonly<{ hpLoss: number; hit?: Hit }>;

function damageMeetsHitPointMaximumDeathTest(
  { hp, maxHp }: Creature,
  amount: number,
): boolean {
  const remainingDamage = amount - hp;
  return remainingDamage > 0 && remainingDamage >= maxHp;
}

class DamageApplication {
  readonly kind = "damage";
  readonly #occurrence: DamageOccurrence;
  readonly #hit: Hit | undefined;
  readonly #consequences: readonly DamageConsequence[];

  constructor(
    occurrence: DamageOccurrence,
    hit?: Hit,
    consequences: readonly DamageConsequence[] = [],
  ) {
    this.#occurrence = occurrence;
    this.#hit = hit;
    this.#consequences = consequences;
  }

  static *resolve(
    application: DamageApplication,
    responses: readonly DamageResponse[],
  ): Procedure<DamageResult> {
    const { id, source, target, amount } = application.#occurrence;
    const hit = application.#hit;
    const result = yield* apply<DamageResult>((world) => {
      checkHitPointAmount(amount);
      const creature = world.creatures[target];
      const hpLoss = Math.min(creature.hp, amount);
      const priorLoss = Object.hasOwn(world.losses, id) ? world.losses[id] : 0;
      const dead =
        creature.dead || damageMeetsHitPointMaximumDeathTest(creature, amount);
      return [
        {
          ...changeCreature(world, target, {
            ...creature,
            hp: creature.hp - hpLoss,
            dead,
          }),
          losses: { ...world.losses, [id]: priorLoss + hpLoss },
        },
        Object.freeze({
          id,
          source,
          target,
          amount,
          hpLoss,
          ...(hit && { hit }),
        }),
      ];
    });
    for (const consequence of application.#consequences) {
      yield* consequence(result.hpLoss);
    }
    if (result.amount === 0) return result;
    for (const response of responses) yield* response(result);
    return result;
  }
}

function* dealDamage(application: DamageApplication): Procedure<DamageResult> {
  return (yield application) as DamageResult;
}

export function applyDamage(occurrence: DamageOccurrence) {
  return dealDamage(new DamageApplication(occurrence));
}

export function* resolveAttack<A>(
  attack: Attack,
  rules: readonly Rules[],
  onHit: (hit: Hit, sources: readonly RolledSource[]) => A,
): Procedure<A | undefined> {
  const contributions = [...(attack.rollSources ?? [])];
  for (const { rollSources } of rules) {
    if (rollSources) contributions.push(...(yield* read(rollSources(attack))));
  }
  let mode = combineD20TestRollMode(
    D20TestRollModeSourcesMonoid.combineAll(
      contributions.map(({ mode }) => mechanicalD20TestRollModeSources(mode)),
    ),
  );
  const damageRules: DamageRule[] = [];
  for (const { damage, forgoAdvantage } of rules) {
    if (damage) damageRules.push(damage);
    if (mode !== "advantage" || !forgoAdvantage) continue;
    if (!(yield* read(forgoAdvantage.eligible(attack)))) continue;
    const choice = yield* forgoAdvantage.choose(attack);
    if (choice?.kind !== "forgoAdvantage") continue;
    mode = "normal";
    damageRules.push(choice.damage);
  }
  const rolled: RolledSource[] = [];
  function damageItem(hit: Hit): Item {
    const damage: Item = {
      name: "damage",
      *resolve() {
        const sources = [attack.baseDamage];
        const consequences = [];
        for (const damageRule of damageRules) {
          const contribution = yield* damageRule(hit);
          if (!contribution) continue;
          sources.push(contribution.source);
          if (contribution.afterDamage)
            consequences.push(contribution.afterDamage);
        }
        const poolIndexes = new Map<symbol, number>();
        for (const [index, { poolGrant }] of sources.entries()) {
          if (poolGrant === undefined) continue;
          if (poolIndexes.has(poolGrant))
            throw new Error("Duplicate damage pool grant");
          poolIndexes.set(poolGrant, index);
        }
        for (const { damageDieCost } of rules) {
          if (!damageDieCost) continue;
          const { poolGrant, count, choose } = damageDieCost;
          const index = poolIndexes.get(poolGrant);
          if (index === undefined) continue;
          const source = sources[index];
          if (!Number.isInteger(count) || count < 1)
            throw new Error("Invalid damage die cost");
          if (count > source.dice.count) continue;
          const consequence = yield* choose(hit);
          if (!consequence) continue;
          sources[index] = {
            ...source,
            dice: { ...source.dice, count: source.dice.count - count },
          };
          consequences.push(consequence);
        }
        let amount = attack.flatDamage;
        for (const {
          dice: { count, sides },
          ...source
        } of sources) {
          const dice =
            count === 0
              ? []
              : yield* roll(`${attack.id} damage ${source.name}`, count, sides);
          rolled.push({ ...source, dice });
          amount += dice.reduce((sum, die) => sum + die, 0);
        }
        yield* dealDamage(
          new DamageApplication(
            {
              id: attack.id,
              source: attack.attacker,
              target: attack.target,
              amount,
            },
            hit,
            consequences,
          ),
        );
      },
    };
    return damage;
  }
  return yield* resolveOrderedHit<Operation, Hit, A | undefined>({
    *roll() {
      const rolls = yield* roll(
        `${attack.id} attack${mode === "normal" ? "" : ` (${mode})`}`,
        mode === "normal" ? 1 : 2,
        20,
      );
      const kept =
        mode === "disadvantage" ? Math.min(...rolls) : Math.max(...rolls);
      return { attack, total: kept + attack.bonus };
    },
    *wouldHit({ total }) {
      return yield* read((world) => total >= world.creatures[attack.target].ac);
    },
    *defend() {
      for (const rule of rules) {
        if (rule.defend) yield* rule.defend(attack);
      }
    },
    *miss() {
      return undefined;
    },
    *items(hit) {
      const items = [damageItem(hit)];
      for (const rule of rules) {
        const item = rule.offer && (yield* rule.offer(hit));
        if (item) items.push(item);
      }
      return items;
    },
    *order(names) {
      if (names.length === 2) {
        return (yield* yesNo(`${attack.id} damage first?`)) ? [0, 1] : [1, 0];
      }
      const options = names
        .map((name, index) => `${index}: ${name}`)
        .join(", ");
      return yield* ask(
        `${attack.id} order hit consequences (${options})`,
        (answer): answer is readonly number[] =>
          isOrderedHitItemOrder(answer, names.length),
      );
    },
    *finish(hit) {
      return onHit(hit, rolled);
    },
  });
}
