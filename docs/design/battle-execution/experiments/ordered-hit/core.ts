import { resolveOrderedHit } from "../../../../../packages/battle-runtime/src/ordered-hit";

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
  losses: Readonly<Record<string, number>>;
}>;

export type Query<S, A> = (state: S) => A;
export type Transition<S, A> = (state: S) => readonly [S, A];
type Operation =
  | { kind: "read"; query: Query<World, unknown> }
  | { kind: "apply"; change: Transition<World, unknown> }
  | { kind: "ask"; prompt: string };
export type Procedure<A> = Generator<Operation, A, unknown>;

export function* read<A>(query: Query<World, A>): Procedure<A> {
  return (yield { kind: "read", query }) as A;
}

export function* apply<A>(change: Transition<World, A>): Procedure<A> {
  return (yield { kind: "apply", change }) as A;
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

export function run<A>(
  procedure: Procedure<A>,
  initial: World,
  answers: readonly unknown[],
  observeQuestion?: (prompt: string, world: World, index: number) => void,
) {
  let world = initial;
  const questions = [];
  let step = procedure.next();
  while (!step.done) {
    const operation = step.value;
    switch (operation.kind) {
      case "read":
        step = procedure.next(operation.query(world));
        break;
      case "apply": {
        const [next, value] = operation.change(world);
        world = next;
        step = procedure.next(value);
        break;
      }
      case "ask": {
        const index = questions.length;
        observeQuestion?.(operation.prompt, world, index);
        questions.push(operation.prompt);
        if (index >= answers.length)
          throw new Error(`Missing answer: ${operation.prompt}`);
        step = procedure.next(answers[index]);
        break;
      }
    }
  }
  if (questions.length !== answers.length)
    throw new Error("Unused fixture answers");
  return { world, questions, result: step.value };
}

export function changeCreature(
  world: World,
  id: string,
  creature: Creature,
): World {
  return { ...world, creatures: { ...world.creatures, [id]: creature } };
}

export function update(id: string, change: (creature: Creature) => Creature) {
  return apply((world) => [
    changeCreature(world, id, change(world.creatures[id])),
    undefined,
  ]);
}

export function endAura(id: string, effectId: string) {
  return update(id, (current) =>
    current.aura?.id === effectId ? { ...current, aura: undefined } : current,
  );
}

export type Attack = Readonly<{
  id: string;
  attacker: string;
  target: string;
  bonus: number;
  flatDamage: number;
  baseDamage: DamageSource;
  // Required facts for fixture placement are supplied by the caller.
  rollMode?: "advantage" | "disadvantage";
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
export type Rules = Readonly<{
  beforeRoll?: (
    attack: Attack,
  ) => Procedure<{ mode?: Attack["rollMode"]; damage?: DamageRule }>;
  defend?: (attack: Attack) => Procedure<void>;
  offer?: (hit: Hit) => Procedure<Item | undefined>;
  damage?: DamageRule;
  damageDieCost?: DamageDieCost;
  damageTaken?: (hit: Hit, loss: number) => Procedure<void>;
}>;

export function applyDamage(hit: Hit, amount: number) {
  return apply((world) => {
    const { id, target } = hit.attack;
    if (id in world.losses) throw new Error(`Repeated damage: ${id}`);
    const creature = world.creatures[target];
    const loss = Math.min(creature.hp, amount);
    const dead = creature.dead || amount - creature.hp >= creature.maxHp;
    return [
      {
        ...changeCreature(world, target, {
          ...creature,
          hp: creature.hp - loss,
          dead,
        }),
        losses: { ...world.losses, [id]: loss },
      },
      loss,
    ];
  });
}

export function* resolveAttack<A>(
  attack: Attack,
  rules: readonly Rules[],
  onHit: (hit: Hit, sources: readonly RolledSource[]) => A,
): Procedure<A | undefined> {
  let mode = attack.rollMode;
  const damageRules: DamageRule[] = [];
  for (const rule of rules) {
    if (rule.damage) damageRules.push(rule.damage);
    if (rule.beforeRoll) {
      const choice = yield* rule.beforeRoll(attack);
      mode = choice.mode;
      if (choice.damage) damageRules.push(choice.damage);
    }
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
        const loss = yield* applyDamage(hit, amount);
        for (const consequence of consequences) yield* consequence(loss);
        for (const rule of rules) {
          if (rule.damageTaken) yield* rule.damageTaken(hit, loss);
        }
      },
    };
    return damage;
  }
  return yield* resolveOrderedHit<Operation, Hit, A | undefined>({
    *roll() {
      const rolls = yield* roll(
        `${attack.id} attack${mode ? ` (${mode})` : ""}`,
        mode ? 2 : 1,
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
    damageFirst: () => yesNo(`${attack.id} damage first?`),
    *finish(hit) {
      return onHit(hit, rolled);
    },
  });
}
