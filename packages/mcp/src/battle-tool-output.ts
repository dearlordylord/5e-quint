import { DamageAmount } from "@dnd/shared/types";
import { JsonSerializableObjectSchema as JsonObjectSchema } from "./tool-content.ts";
import {
  BattleCarriedCreaturePlacementOutcomeSchema,
  BattleInitiativePositionSchema,
  BattleObjectDamageOutcomeSchema,
  BattleObjectIgnitionOutcomeSchema,
  BattleDroppedObjectOutcomeSchema,
  BattleShovePushOutcomeSchema,
  BattleDivineSenseOutcomeSchema,
  BATTLE_INVALID_REASON_CODES,
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  CombatantId,
} from "@dnd/battle-runtime";
import { Schema } from "effect";

import { battleEnvelopeMatchesActiveSession } from "./battle-envelope-correlation.ts";
import { LeftToTableSchema } from "./character-departure.ts";
import {
  McpActiveSessionSnapshotSchema,
  McpInitialInitiativeSetupSessionSnapshotSchema,
  McpNoneSessionSnapshotSchema,
  McpSessionSummarySchema,
} from "./session-snapshot-output.ts";

import { BattleActionSelectionIdSchema } from "./battle-action-selection-id.ts";
import { BattleActionCancellationGuidanceSchema } from "./battle-action-cancellation-guidance.ts";

export const BattleActionCancelledOutputSchema = Schema.Struct({
  tag: Schema.Literal("battleActionCancelled"),
  cancelledSelectionId: BattleActionSelectionIdSchema,
  next: Schema.Struct({ tool: Schema.Literal("read_battle_state") }),
});

const BattleResolutionResolvedResultSchema = Schema.Struct({
  tag: Schema.Literal("resolved"),
  fallLanding: Schema.optionalKey(
    Schema.Struct({
      targetId: CombatantId,
      effectiveFallDamage: DamageAmount,
      fallingPronePrevented: Schema.Boolean,
    }),
  ),
  objectDamages: Schema.optionalKey(
    Schema.Array(BattleObjectDamageOutcomeSchema),
  ),
  objectIgnitions: Schema.optionalKey(
    Schema.Array(BattleObjectIgnitionOutcomeSchema),
  ),
  droppedObjects: Schema.optionalKey(
    Schema.Array(BattleDroppedObjectOutcomeSchema),
  ),
  shovePushes: Schema.optionalKey(Schema.Array(BattleShovePushOutcomeSchema)),
  divineSense: Schema.optionalKey(
    Schema.Struct({
      ...BattleDivineSenseOutcomeSchema.fields,
      tableDecides: Schema.String,
    }),
  ),
  carriedCreaturePlacements: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        carrierId: CombatantId,
        carriedCreature: BattleCarriedCreaturePlacementOutcomeSchema,
      }),
    ),
  ),
});

const BattleResolutionNeedsHolesResultSchema = Schema.Struct({
  tag: Schema.Literal("needsHoles"),
});

const BattleResolutionInvalidResultSchema = Schema.Struct({
  tag: Schema.Literal("invalid"),
  reason: Schema.Literals(BATTLE_INVALID_REASON_CODES),
  message: Schema.String,
});

export const BattlePresentationEnvelopeSchema =
  BattlePresentedCheckpointFrontierEnvelopeSchema;

const BattleResolvedPresentationEnvelopeSchema =
  BattlePresentationEnvelopeSchema.pipe(
    Schema.check(
      Schema.makeFilter(
        (envelope) =>
          envelope.frontier.kind === "acts" ||
          envelope.frontier.kind === "interruptDecision",
        {
          message:
            "A resolved Battle result must expose an Acts or interrupt-decision frontier.",
        },
      ),
    ),
  );

const BattleNeedsHolesPresentationEnvelopeSchema =
  BattlePresentationEnvelopeSchema.pipe(
    Schema.check(
      Schema.makeFilter(
        (envelope) =>
          envelope.frontier.kind === "holes" ||
          envelope.frontier.kind === "interruptDecision",
        {
          message:
            "A needsHoles Battle result must expose a Holes or interrupt-decision frontier.",
        },
      ),
    ),
  );

const BattleActivePresentationBranchSchema = Schema.Struct({
  envelope: BattlePresentationEnvelopeSchema,
  session: McpActiveSessionSnapshotSchema,
  actionCancellation: BattleActionCancellationGuidanceSchema,
}).pipe(
  Schema.check(
    Schema.makeFilter(battleEnvelopeMatchesActiveSession, {
      message:
        "An active Battle envelope must match its session Battle and actor.",
    }),
  ),
);

const BattlePresentationBranches = {
  none: Schema.Struct({
    envelope: Schema.Null,
    session: McpNoneSessionSnapshotSchema,
  }),
  initialInitiativeSetup: Schema.Struct({
    envelope: Schema.Null,
    session: McpInitialInitiativeSetupSessionSnapshotSchema,
  }),
  activeBattle: BattleActivePresentationBranchSchema,
} as const;

const BattleLifecycleResultSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("combatantAdded"),
    combatantId: CombatantId,
  }),
  Schema.Struct({
    tag: Schema.Literal("combatantRemoved"),
    combatantId: CombatantId,
    removedCombatantIds: Schema.NonEmptyArray(CombatantId),
    leftToTable: Schema.optionalKey(LeftToTableSchema),
  }),
]);

function battlePresentationOutputSchema() {
  return Schema.toCodecIso(
    Schema.Union([
      BattlePresentationBranches.none,
      BattlePresentationBranches.initialInitiativeSetup,
      BattlePresentationBranches.activeBattle,
    ]),
  );
}

export const SelectStatBlockOutputSchema = Schema.Struct({
  selectedStatBlock: JsonObjectSchema,
  session: McpSessionSummarySchema,
});

export const BattleSessionOutputSchema = battlePresentationOutputSchema();

export const StartBattleOutputSchema = Schema.toCodecIso(
  Schema.Union([
    BattlePresentationBranches.initialInitiativeSetup,
    BattlePresentationBranches.activeBattle,
  ]),
);

const BattleLifecycleInitialInitiativeSetupOutputSchema = Schema.Struct({
  envelope: Schema.Null,
  session: McpInitialInitiativeSetupSessionSnapshotSchema,
});

const BattleLifecycleActiveSetupOutputSchema =
  BattleActivePresentationBranchSchema;

const BattleLifecycleActiveOutputSchema = Schema.Struct({
  result: BattleLifecycleResultSchema,
  envelope: BattlePresentationEnvelopeSchema,
  session: McpActiveSessionSnapshotSchema,
  actionCancellation: BattleActionCancellationGuidanceSchema,
}).pipe(
  Schema.check(
    Schema.makeFilter(
      ({ envelope, session }) =>
        battleEnvelopeMatchesActiveSession({ envelope, session }),
      {
        message:
          "An active Battle envelope must match its session Battle and actor.",
      },
    ),
  ),
);

export const BattleLifecycleOutputSchema = Schema.toCodecIso(
  Schema.Union([
    BattleLifecycleActiveOutputSchema,
    BattleLifecycleInitialInitiativeSetupOutputSchema,
    BattleLifecycleActiveSetupOutputSchema,
  ]),
);

export const BattleResolutionOutputSchema = Schema.toCodecIso(
  Schema.Union([
    Schema.Struct({
      result: BattleResolutionResolvedResultSchema,
      envelope: BattleResolvedPresentationEnvelopeSchema,
      session: McpActiveSessionSnapshotSchema,
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }).pipe(
      Schema.check(
        Schema.makeFilter(
          ({ envelope, session }) =>
            battleEnvelopeMatchesActiveSession({ envelope, session }),
          {
            message:
              "An active Battle envelope must match its session Battle and actor.",
          },
        ),
      ),
    ),
    Schema.Struct({
      result: BattleResolutionNeedsHolesResultSchema,
      envelope: BattleNeedsHolesPresentationEnvelopeSchema,
      session: McpActiveSessionSnapshotSchema,
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }).pipe(
      Schema.check(
        Schema.makeFilter(
          ({ envelope, session }) =>
            battleEnvelopeMatchesActiveSession({ envelope, session }),
          {
            message:
              "An active Battle envelope must match its session Battle and actor.",
          },
        ),
      ),
    ),
    Schema.Struct({
      result: BattleResolutionInvalidResultSchema,
      envelope: BattlePresentationEnvelopeSchema,
      session: McpActiveSessionSnapshotSchema,
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }).pipe(
      Schema.check(
        Schema.makeFilter(
          ({ envelope, session }) =>
            battleEnvelopeMatchesActiveSession({ envelope, session }),
          {
            message:
              "An active Battle envelope must match its session Battle and actor.",
          },
        ),
      ),
    ),
  ]),
);

export type BattleResolutionResultPayload =
  | Schema.Schema.Type<typeof BattleResolutionResolvedResultSchema>
  | Schema.Schema.Type<typeof BattleResolutionNeedsHolesResultSchema>
  | Schema.Schema.Type<typeof BattleResolutionInvalidResultSchema>;

export const EndBattleOutputSchema = Schema.Struct({
  endedBattleId: Schema.String,
  closedAt: BattleInitiativePositionSchema,
  leftToTable: Schema.optionalKey(LeftToTableSchema),
  characters: Schema.Array(JsonObjectSchema),
  session: McpSessionSummarySchema,
});
