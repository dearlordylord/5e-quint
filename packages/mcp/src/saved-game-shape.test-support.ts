import { Result } from "effect";
import { expect } from "vitest";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
} from "./play-session-continuation-codec.ts";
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

/** The game as it stands after this call opens, as a server opens a saved one. */
export function expectSavedGameOpens(
  root: McpPlaySessionRoot,
  call: string,
): void {
  const opened = Result.flatMap(encodePlaySessionContinuation(root), (saved) =>
    decodePlaySessionContinuation(root, generatedDiceSeed(), saved),
  );
  expect(
    Result.isFailure(opened) ? opened.failure : undefined,
    `The game saved after ${call} doesn't open.`,
  ).toBeUndefined();
}
