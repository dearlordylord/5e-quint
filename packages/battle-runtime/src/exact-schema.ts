import type { Schema } from "effect";

export function exactSchema<Expected>() {
  return <Encoded, Actual extends Expected>(
    schema: Schema.Codec<Actual, Encoded, never, never> &
      ([Expected] extends [Actual] ? unknown : never),
  ): Schema.Codec<Actual, Encoded, never, never> => schema;
}
