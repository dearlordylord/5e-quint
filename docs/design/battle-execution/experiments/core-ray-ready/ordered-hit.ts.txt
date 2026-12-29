type Procedure<Step, Value> = Generator<Step, Value, unknown>;

export type OrderedHitItem<Step> = {
  readonly name: string;
  readonly resolve: () => Procedure<Step, void>;
};

type OrderedHitOperations<Step, Roll, Result> = {
  readonly roll: () => Procedure<Step, Roll>;
  readonly wouldHit: (roll: Roll) => Procedure<Step, boolean>;
  readonly defend: (roll: Roll) => Procedure<Step, void>;
  readonly miss: (roll: Roll) => Procedure<Step, Result>;
  readonly items: (roll: Roll) => Procedure<Step, OrderedHitItem<Step>[]>;
  readonly damageFirst: () => Procedure<Step, boolean>;
  readonly finish: (roll: Roll) => Procedure<Step, Result>;
};

export function* resolveOrderedHit<Step, Roll, Result>(
  operations: OrderedHitOperations<Step, Roll, Result>,
): Procedure<Step, Result> {
  const roll = yield* operations.roll();
  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);
  yield* operations.defend(roll);
  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);

  const items = yield* operations.items(roll);
  if (items.length > 2)
    throw new Error("Ordered hit supports at most two items.");
  if (items.length > 1 && !(yield* operations.damageFirst())) items.reverse();
  for (const item of items) yield* item.resolve();
  return yield* operations.finish(roll);
}
