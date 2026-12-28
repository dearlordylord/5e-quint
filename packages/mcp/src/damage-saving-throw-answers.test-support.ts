import { Schema } from "effect";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

const DECLINED_REROLLS: Json = {
  d20TestRerolls: [
    { kind: "decline", effectKind: "failed_saving_throw_reaction_reroll" },
  ],
};

/**
 * The target fails the save, with Advantage where the question lists it. A
 * Bard who could have the save rolled again (Countercharm) declines.
 */
export const failsSave = (targetId: string, area?: Json): Answer =>
  rollsSave(targetId, { succeeded: false, face: 2 }, area);

/** The target succeeds on the save, with Advantage where the question lists it. */
export const succeedsOnSave = (targetId: string): Answer =>
  rollsSave(targetId, { succeeded: true, face: 19 });

const rollsSave =
  (
    targetId: string,
    { succeeded, face }: { readonly succeeded: boolean; readonly face: number },
    area?: Json,
  ): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            ...(area === undefined ? {} : { area }),
            outcomes: [
              {
                targetId,
                succeeded,
                d20TestRoll: hasAdvantage(hole, targetId)
                  ? {
                      tag: "multiple",
                      first: face,
                      second: face,
                      rollMode: "advantage",
                    }
                  : { tag: "single", naturalD20: face },
                ...(Array.isArray(hole.failedSavingThrowReactionRerolls)
                  ? DECLINED_REROLLS
                  : {}),
              },
            ],
          },
        }
      : undefined;

const hasAdvantage = (hole: Json, targetId: string): boolean =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      targetRollModes: Schema.Array(
        Schema.Struct({ targetId: Schema.String, rollMode: Schema.String }),
      ),
    }),
  )(hole).targetRollModes.some(
    (mode) => mode.targetId === targetId && mode.rollMode === "advantage",
  );
