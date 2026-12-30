// A test that builds its answer from the battle's own holes names the question
// as a host does, which copies the id that the tools show.
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Schema } from "effect";
import { shownHoleId } from "./battle-question-instance.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";

type Root = Pick<McpPlaySessionRoot, "sessionStore">;

/** An id that a tool has shown, which the test copied already. */
const isShown = (id: string): boolean => /#\d+\.\d+$/u.test(id);

/** The battle's own id of a question that a tool shows. A saved game has this. */
export const bareId = (shown: string): string =>
  shown.replace(/#\d+\.\d+$/u, "");

/** The id under which the tools show this question of the battle now. */
export const shownId = ({ sessionStore }: Root, id: string): string =>
  isShown(id) ? id : shownHoleId(sessionStore, holeId(id));

/** The answer to an open question of the battle, as a host sends it. */
export const asSent = <Fill extends { readonly holeId: string }>(
  root: Root,
  fill: Fill,
) => ({ ...fill, holeId: shownId(root, fill.holeId) });

const HolesSchema = Schema.Array(Schema.Struct({ holeId: Schema.String }));
const FrontierSchema = Schema.Struct({
  acts: Schema.optionalKey(
    Schema.Array(Schema.Struct({ initialHoles: HolesSchema })),
  ),
  holes: Schema.optionalKey(HolesSchema),
  decisionHole: Schema.optionalKey(Schema.Struct({ holeId: Schema.String })),
});

/** The same for a client that sees only what the tools return. */
export function copiedFill<Fill extends object>(
  frontier: unknown,
  fill: Fill,
): Fill {
  const {
    acts = [],
    holes = [],
    decisionHole,
  } = Schema.decodeUnknownSync(FrontierSchema)(frontier);
  const id = "holeId" in fill ? fill.holeId : undefined;
  if (typeof id !== "string") return fill;
  const shown = [
    ...holes,
    ...(decisionHole === undefined ? [] : [decisionHole]),
    ...acts.flatMap(({ initialHoles }) => initialHoles),
  ].find((open) => open.holeId.startsWith(`${id}#`));
  return shown === undefined ? fill : { ...fill, holeId: shown.holeId };
}

/** What a tool shows, without which asking of its questions it shows. */
export const withoutInstances = (shown: unknown): unknown =>
  JSON.parse(JSON.stringify(shown).replaceAll(/#\d+\.\d+(?=\\*")/gu, ""));
