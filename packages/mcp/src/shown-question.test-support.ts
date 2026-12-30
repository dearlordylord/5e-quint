// A test that builds its answer from the battle's own holes names the question
// as a host does, which copies the id that the tools show.
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { shownHoleId } from "./battle-question-instance.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";

type Root = Pick<McpPlaySessionRoot, "sessionStore">;

/** The id under which the tools show this open question. */
export const shownId = ({ sessionStore }: Root, id: string) =>
  shownHoleId(sessionStore, holeId(id));

/** The answer to an open question of the battle, as a host sends it. */
export const asSent = <Fill extends { readonly holeId: string }>(
  root: Root,
  fill: Fill,
) => ({ ...fill, holeId: shownId(root, fill.holeId) });
