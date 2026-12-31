// Proposed replacement for packages/battle-runtime/src/ordered-hit.ts.
// It knows no game rule by name and no value that a rule supplied.
import { isOrderedHitItemOrder } from "../../../../../packages/battle-runtime/src/ordered-hit";

type Procedure<Step, Value> = Generator<Step, Value, unknown>;

export type OrderedHitItem<Step> = {
  readonly name: string;
  // An item that can only come after this one, such as Cleave after the damage.
  readonly follows?: OrderedHitItem<Step>;
  readonly resolve: () => Procedure<Step, void>;
};

type OrderedAttackOperations<Step, Roll, Result> = {
  readonly roll: () => Procedure<Step, Roll>;
  readonly wouldHit: (roll: Roll) => Procedure<Step, boolean>;
  // Lets one participant answer the outcome. Returns nothing once all have.
  readonly contest: (
    roll: Roll,
    hits: boolean,
  ) => Procedure<Step, Roll | undefined>;
  readonly miss: (roll: Roll) => Procedure<Step, Result>;
  readonly items: (
    roll: Roll,
  ) => Procedure<Step, readonly OrderedHitItem<Step>[]>;
  readonly order: (
    names: readonly string[],
    isLegal: (answer: unknown) => answer is readonly number[],
  ) => Procedure<Step, readonly number[]>;
  readonly finish: (roll: Roll) => Procedure<Step, Result>;
};

function isLegalOrder<Step>(
  answer: unknown,
  items: readonly OrderedHitItem<Step>[],
): answer is readonly number[] {
  return (
    isOrderedHitItemOrder(answer, items.length) &&
    items.every(
      ({ follows }, index) =>
        follows === undefined ||
        answer.indexOf(items.indexOf(follows)) < answer.indexOf(index),
    )
  );
}

function onlyLegalOrder<Step>(
  items: readonly OrderedHitItem<Step>[],
): readonly number[] | undefined {
  const order: number[] = [];
  while (order.length < items.length) {
    const ready = items.flatMap(({ follows }, index) =>
      order.includes(index) ||
      (follows && !order.includes(items.indexOf(follows)))
        ? []
        : [index],
    );
    if (ready.length !== 1) return undefined;
    order.push(ready[0]);
  }
  return order;
}

export function* resolveOrderedAttack<Step, Roll, Result>(
  operations: OrderedAttackOperations<Step, Roll, Result>,
): Procedure<Step, Result> {
  let roll = yield* operations.roll();
  let hits = yield* operations.wouldHit(roll);
  for (;;) {
    const answered = yield* operations.contest(roll, hits);
    if (answered === undefined) break;
    roll = answered;
    hits = yield* operations.wouldHit(roll);
  }
  if (!hits) return yield* operations.miss(roll);

  const items = yield* operations.items(roll);
  const isLegal = (answer: unknown): answer is readonly number[] =>
    isLegalOrder(answer, items);
  const order =
    onlyLegalOrder(items) ??
    (yield* operations.order(
      items.map(({ name }) => name),
      isLegal,
    ));
  if (!isLegal(order)) throw new Error("This order of the hit is not legal.");
  for (const index of order) yield* items[index].resolve();
  return yield* operations.finish(roll);
}
