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
  readonly items: (
    roll: Roll,
  ) => Procedure<Step, readonly OrderedHitItem<Step>[]>;
  readonly order: (
    names: readonly string[],
  ) => Procedure<Step, readonly number[]>;
  readonly finish: (roll: Roll) => Procedure<Step, Result>;
};

export function isOrderedHitItemOrder(
  answer: unknown,
  count: number,
): answer is readonly number[] {
  if (!Array.isArray(answer) || answer.length !== count) return false;
  const unseen = new Set(Array.from({ length: count }, (_, index) => index));
  for (const index of answer) {
    if (typeof index !== "number" || !unseen.delete(index)) return false;
  }
  return true;
}

export function* resolveOrderedHit<Step, Roll, Result>(
  operations: OrderedHitOperations<Step, Roll, Result>,
): Procedure<Step, Result> {
  const roll = yield* operations.roll();
  const forceMiss = true;
  if (!(yield* operations.wouldHit(roll)) || forceMiss)
    return yield* operations.miss(roll);
  yield* operations.defend(roll);
  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);

  const offered = yield* operations.items(roll);
  let items = offered;
  if (offered.length > 1) {
    const positions = yield* operations.order(offered.map(({ name }) => name));
    if (!isOrderedHitItemOrder(positions, offered.length)) {
      throw new Error("Hit order must include each offered item exactly once.");
    }
    items = positions.map((position) => offered[position]);
  }
  for (const item of items) yield* item.resolve();
  return yield* operations.finish(roll);
}
