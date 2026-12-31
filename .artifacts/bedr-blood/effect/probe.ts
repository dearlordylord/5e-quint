import { deepStrictEqual } from "node:assert/strict";
import { Context, Effect, Option, Result } from "effect";

interface Hit {
  readonly id: string;
  readonly roll: number;
}
class World extends Context.Service<
  World,
  {
    readonly readHP: () => number;
    readonly loseHP: (amount: number) => void;
  }
>()("bedr/World") {}
class CurrentHit extends Context.Service<CurrentHit, Hit>()(
  "bedr/CurrentHit",
) {}

const ready = Effect.gen(function* () {
  return (yield* World).readHP() > 0;
});
const dodge = Effect.gen(function* () {
  return (yield* CurrentHit).roll >= 17;
});
const both = Effect.gen(function* () {
  const canReady = yield* ready;
  const canDodge = yield* dodge;
  return [canReady, canDodge] as const;
});
type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2
    ? true
    : false;
type Needs<T> =
  T extends Effect.Effect<infer _A, infer _E, infer R> ? R : never;
const inferredBoth: Equal<Needs<typeof both>, World | CurrentHit> = true;

const makeWorld = (initialHP: number) => {
  let hp = initialHP;
  return World.of({
    readHP: () => hp,
    loseHP: (amount) => {
      hp -= amount;
    },
  });
};
const hitA: Hit = { id: "A", roll: 17 };
const hitB: Hit = { id: "B", roll: 19 };
const world = makeWorld(10);
const worldOnly = Context.make(World, world);
const needsHitOnly = Effect.provideContext(both, worldOnly);
const inferredRemainder: Equal<Needs<typeof needsHitOnly>, CurrentHit> = true;
const falling = Effect.setContext(ready, worldOnly);
const resolved = Effect.provideService(needsHitOnly, CurrentHit, hitA);
const inferredReady: Equal<Needs<typeof resolved>, never> = true;

function negativeControls() {
  // @ts-expect-error Generic damage has no attack hit.
  Effect.setContext(both, worldOnly);
  // @ts-expect-error The outer runner cannot run with an unresolved hit requirement.
  Effect.runSync(needsHitOnly);
  // @ts-expect-error A substituted service must implement the declared interface.
  Effect.provideService(ready, World, { readHP: () => 0 });
}

const visibleHit = Effect.serviceOption(CurrentHit).pipe(
  Effect.map((hit) =>
    Option.match(hit, { onNone: () => null, onSome: (hit) => hit.id }),
  ),
);
const visits = (restrict: boolean) =>
  Effect.gen(function* () {
    const first = yield* visibleHit;
    const child = Effect.gen(function* () {
      const beforeNested = yield* visibleHit;
      const nested = yield* Effect.provideService(
        Effect.gen(function* () {
          (yield* World).loseHP(3);
          return yield* visibleHit;
        }),
        CurrentHit,
        hitB,
      );
      return [beforeNested, nested, yield* visibleHit];
    });
    const childContext = Context.make(World, yield* World);
    const selectedChild = restrict
      ? Effect.setContext(child, childContext)
      : Effect.provideContext(child, childContext);
    const middle = yield* selectedChild;
    return [first, ...middle, yield* visibleHit, (yield* World).readHP()];
  });
const runVisits = (restrict: boolean) =>
  Effect.runSync(
    visits(restrict).pipe(
      Effect.provideService(World, makeWorld(10)),
      Effect.provideService(CurrentHit, hitA),
    ),
  );

const resolveHit = (expected: Hit["id"]) =>
  Effect.gen(function* () {
    const hit = yield* CurrentHit;
    if (hit.id !== expected)
      return yield* Effect.fail("mismatched hit" as const);
    return hit.roll;
  });
const rightHit = Effect.provideService(resolveHit("A"), CurrentHit, hitA);
const wrongHit = Effect.provideService(resolveHit("A"), CurrentHit, hitB);
const inferredWrongHit: Equal<Needs<typeof wrongHit>, never> = true;

deepStrictEqual(
  [inferredBoth, inferredRemainder, inferredReady, inferredWrongHit],
  [true, true, true, true],
);
deepStrictEqual(Effect.runSync(falling), true);
deepStrictEqual(Effect.runSync(resolved), [true, true]);
deepStrictEqual(
  Effect.runSync(Effect.provideService(ready, World, makeWorld(0))),
  false,
);
deepStrictEqual(runVisits(false), ["A", "A", "B", "A", "A", 7]);
deepStrictEqual(runVisits(true), ["A", null, "B", null, "A", 7]);
deepStrictEqual(Effect.runSync(Effect.result(rightHit)), Result.succeed(17));
deepStrictEqual(
  Effect.runSync(Effect.result(wrongHit)),
  Result.fail("mismatched hit"),
);
console.log(
  JSON.stringify({
    fallingReady: Effect.runSync(falling),
    substitutes: [
      Effect.runSync(falling),
      Effect.runSync(Effect.provideService(ready, World, makeWorld(0))),
    ],
    mergedScope: runVisits(false),
    replacedScope: runVisits(true),
    eventIdentity: [
      Effect.runSync(Effect.result(rightHit)),
      Effect.runSync(Effect.result(wrongHit)),
    ],
  }),
);
