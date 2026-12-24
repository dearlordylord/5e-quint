import { Result } from "effect";
import { expect } from "vitest";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";

/**
 * The game as it stands after this call has the shape in which a saved game
 * opens. A server without a database doesn't check that, so a play on it
 * wouldn't notice.
 */
export function expectSavedShape(root: McpPlaySessionRoot, call: string): void {
  const saved = Result.flatMap(
    retainPlaySessionContinuation(root),
    parseCanonicalContinuation,
  );
  expect(
    Result.isFailure(saved) ? saved.failure : undefined,
    `The game saved after ${call} wouldn't open again.`,
  ).toBeUndefined();
}
