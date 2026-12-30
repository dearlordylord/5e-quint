// Which asking of a question a tool shows. Two attacks of one act, and two turns
// of one creature, ask with the same hole id. The tools add the act's number and
// how often it has asked, so an answer that a host sends twice names a question
// that is no longer open.
import {
  battlePendingAnswerCount,
  type BattleCheckpointFrontierEnvelope,
  type BattleFill,
  type BattlePresentedCheckpointFrontierEnvelope,
} from "@dnd/battle-runtime";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match } from "effect";
import { map as mapNonEmpty } from "effect/Array";
import { selectionNumber } from "./battle-action-selection-store.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import type { ToolError } from "./schema-codec.ts";
import type { McpSessionStore } from "./session-store-types.ts";
import { errorContent } from "./tool-content.ts";

type Frontier = (
  | BattleCheckpointFrontierEnvelope
  | BattlePresentedCheckpointFrontierEnvelope
)["frontier"];
type HoleId = BattleFill["holeId"];
type Store = Pick<
  McpSessionStore,
  "getPendingBattleSelection" | "nextBattleActionSelectionId"
>;

const INSTANCE_MARK = "@";

/** The number of the act in progress, or of the next one. */
const actNumber = (store: Store): number =>
  Number(
    selectionNumber(
      store.getPendingBattleSelection()?.selectionId ??
        store.nextBattleActionSelectionId,
    ),
  );

function answersGiven(store: Store, asked: HoleId): number {
  const pending = store.getPendingBattleSelection();
  return pending === null
    ? 0
    : battlePendingAnswerCount(pending.transaction, asked);
}

/** The id under which the tools show this question now. */
export const shownHoleId = (store: Store, asked: HoleId): HoleId =>
  holeId(
    `${asked}${INSTANCE_MARK}${actNumber(store)}.${answersGiven(store, asked) + 1}`,
  );

const SHOWN_HOLE_ID = /^(?<asked>.+)@(?<act>[1-9]\d*)\.(?<nth>[1-9]\d*)$/su;

/** Whether the tools showed this id earlier and its question isn't open any more. */
function questionIsOver(store: Store, shown: HoleId): boolean {
  const { asked, act, nth } = SHOWN_HOLE_ID.exec(shown)?.groups ?? {};
  if (asked === undefined) return false;
  const current = actNumber(store);
  return (
    Number(act) < current ||
    (Number(act) === current &&
      Number(nth) <= answersGiven(store, holeId(asked)))
  );
}

const shownHole =
  (store: Store) =>
  <Hole extends { readonly holeId: HoleId }>(hole: Hole): Hole => ({
    ...hole,
    holeId: shownHoleId(store, hole.holeId),
  });

/**
 * The frontier with the ids that a host copies into its answer. The questions
 * listed with a Reaction keep theirs: the decision that takes it carries them.
 */
export function frontierAsShown<Shown extends Frontier>(
  store: Store,
  frontier: Shown,
): Shown;
export function frontierAsShown(store: Store, frontier: Frontier): Frontier {
  const asShown = shownHole(store);
  return Match.value(frontier).pipe(
    Match.when({ kind: "acts" }, (acts) => ({
      ...acts,
      acts: acts.acts.map((act) => ({
        ...act,
        initialHoles: act.initialHoles.map(asShown),
      })),
    })),
    Match.when({ kind: "holes" }, (asked) => ({
      ...asked,
      holes: mapNonEmpty(asked.holes, asShown),
    })),
    Match.when({ kind: "interruptDecision" }, (offered) => ({
      ...offered,
      decisionHole: asShown(offered.decisionHole),
    })),
    Match.exhaustive,
  );
}

/** The answer under the battle's own id, once its shown id was found open. */
export const fillAsAsked = (fill: BattleFill): BattleFill => ({
  ...fill,
  holeId: holeId(fill.holeId.slice(0, fill.holeId.lastIndexOf(INSTANCE_MARK))),
});

/**
 * A host sends an answer again when the reply to it was lost. Every refusal
 * carries the battle as it stands (battleEnvelope), so the host goes on from it.
 */
export function questionOverContent(
  { sessionStore }: McpPlaySessionRoot,
  fill: BattleFill,
): ToolError | undefined {
  if (
    sessionStore.battleState.tag !== "activeBattle" ||
    !questionIsOver(sessionStore, fill.holeId)
  )
    return undefined;
  const goOn =
    sessionStore.getPendingBattleTransaction() === null
      ? "No question is open: go on with an act from battleEnvelope.frontier."
      : "Go on with the open question in battleEnvelope.frontier.";
  return errorContent(
    `This question was already answered, or its action was cancelled. This answer changed nothing. ${goOn}`,
    { code: "BATTLE_QUESTION_OVER" },
  );
}
