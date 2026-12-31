import { Effect } from "effect";
import { strict as assert } from "node:assert";
const ambient: Effect.Effect<number, never, never> = Effect.sync(() =>
  Date.now(),
);
assert(Number.isFinite(Effect.runSync(ambient)));
