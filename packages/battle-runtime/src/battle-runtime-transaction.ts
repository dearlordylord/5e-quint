import {
  isOrdinaryMove,
  type MoveDamageDependencies,
  type MoveDamageDeployment,
  MoveDamageRoute,
} from "./move-damage-deployment.ts";
import { selfBonusActionHealingOwner } from "./battle-reducer/self-bonus-action-healing.ts";
import { randomUUID } from "node:crypto";
import type {
  BattleProcedureRoute,
  BattleInterruptProcedureDeployment,
  BattleProcedureSelection,
  BattleProcedureDependencies,
} from "./battle-procedure-route.ts";
import {
  coreWaitRemainsOpen,
  matchesCoreWaitOuter,
  type BoundCorePause,
} from "./battle-core-wait.ts";
import type { BattleActiveEffectSource } from "./active-effect/source.ts";
import { boundPersistentAreaSaveDamageEffect } from "./battle-reducer/persistent-area-save-damage-binding.ts";
import { retainedAttunementIssue } from "./attunement-end.ts";
import {
  isCancellableAct,
  isOutcomeAnswer,
  tellsOfNamedTarget,
} from "./battle-action-cancellation.ts";
import { attackBurstProgressIssue } from "./battle-reducer/attack-burst-progress.ts";
import type { BattleActiveEffect } from "./active-effect/types.ts";
import {
  heldChargeActivationAsks,
  heldChargeActivationSubmissionIssue,
  heldChargeDestructionOccurrenceMatches,
  heldChargePaymentUnchanged,
  isHeldChargeActivationSubject,
} from "./battle-reducer/held-item-charge-activation.ts";
import { heldItemSpellDestructionOccurrenceMatches } from "./battle-reducer/held-item-spell-destruction.ts";
import type {
  BattleHoleId,
  BattleObjectCustody,
  CharacterBattleCreatureState,
} from "./battle-state-execution.ts";
import { heldConsumableIssue } from "./held-consumable.ts";
import {
  heldItemChargePoolIssue,
  isHeldItemActivationPool,
} from "./held-item-charge-pool.ts";
import {
  canonicalStructuralKey,
  compareCodePoints,
} from "@dnd/shared/structural-value";
import {
  markedExtraAttackPaymentMatches,
  supportsMarkedAttackDamageContinuation,
} from "./battle-reducer/interrupt-continuation.ts";
import {
  belongsToMarkedSecondaryDamage,
  type BattleDeferredMarkedSecondaryDamage,
  markedSecondaryWorkMatchesOwner,
} from "./battle-reducer/marked-secondary-damage.ts";
import { validateRetainedSpellScopedClassFeatures } from "./character-execution-admission.ts";
import { characterHeldItemProcedureRef } from "./character-execution-queries.ts";
import { heldItemProcedureKind } from "./held-item-procedure.ts";
import { damageRelationshipFillBelongsToEvent } from "./battle-reducer/damage-relationship-decisions.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
// KERNEL-COVERAGE: runtime-owner BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY

import { Match, Option, Result, Schema } from "effect";
import {
  BattleSnapshotSchema,
  BattleFillSchema,
  battleSnapshotExecutionScopeRefs,
} from "./battle-reducer/battle-codecs.ts";
import { SpellSiphoningAttackActiveEffectSchema } from "./active-effect/codecs.ts";
import {
  creatureRetainedSpellProcedureExecution,
  creatureSpellProcedure,
  creatureSiphoningSpellAttackSource,
  spellAttackHasSiphoningRepeat,
} from "./creature-spell-procedure.ts";
import {
  BattleSubjectSchema,
  isCharacterExtraAttackSubject,
  type CharacterExtraAttackSubjectShape,
} from "./battle-subjects.ts";
import { parseCharacterBattleClassLevels } from "./character-class-level.ts";
import { martialArtsSrdDieSizeAtClassLevel } from "./unit-feature-execution-constants.ts";

import {
  battleMechanicalFrontier,
  type BattleMechanicalFrontier,
  type BattleMechanicalFrontierIssue,
} from "./battle-mechanical-frontier.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  evaluateBattleRuntimeInterrupt,
  evaluateBattleRuntimeSubjectForReplay,
  evaluateCompletedSelectedCoreCall,
  openCreatureFallsRuntimeInterruptWindow,
  firstQuestionOfBattleSubject,
  resolveRoutedBattleRuntimeSubject,
  resolveRoutedBattleRuntimeSubjectForReplay,
  currentBattleCheckpointFrontierEnvelope,
  type BattleCheckpointFrontierEnvelope,
  type BattleRuntimeResolutionResult,
  type BattleOperationEvaluation,
} from "./battle-session-execution.ts";
import {
  battleRuntimeSessionFollows,
  battleRuntimeSessionWithState,
  retainBattleRuntimeSession,
  restoreBattleRuntimeSession,
  type BattleRuntimeSessionContinuation,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battleReplayStackDepth,
  battleOwnedExecutionScopeRefOrdinalIsBefore,
  battleProcedureExecutionRefOrdinalIsBefore,
  battleStatBlockExecutionScopeRefBelongsToBattle,
  battleStatBlockExecutionScopeRefBelongsToCombatant,
  battleCharacterExecutionScopeRefBelongsToBattle,
  battleCharacterExecutionScopeRefBelongsToCombatant,
  battleAttackExecutionScopeRefBelongsToBattle,
  battleAttackExecutionScopeRefBelongsToCombatant,
  type CombatantId,
  type BattleEffectExecutionRef,
  type BattleProcedureExecutionRef,
  type BattleReplayStackDepth,
} from "./identity.ts";
import { CreatureRevealEmissionFactsSchema } from "./battle-reducer/domain-constants.ts";
import {
  everyLastingSpellHasItsCasting,
  spellAttackRidersIncludeCreatureRevealPair,
  spellOccurrenceSourceIncludesCreatureRevealPair,
  spellProcedureBoundToOccurrenceSource,
} from "./battle-reducer/spell-active-effect-binding.ts";
import { spellEndTargetStateLethargyOwnershipIsValid } from "./battle-reducer/spell-end-target-state.ts";
import { savedStatBlockGrappleIssue } from "./battle-reducer/stat-block-grapple.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  chainedSpellAttackRollHoleId,
  spellAttackSequencePartAttackRollHoleId,
  spellAttackSequencePartDamageHoleId,
} from "./battle-reducer/spells-damage-fills.ts";
import { combatantOnBattlefield } from "./battle-reducer/away-from-battlefield.ts";
import { spellAttackSequencePartTargetHoleId } from "./battle-reducer/spells-targeting.ts";
import { spellInvocationCastLevel } from "./battle-reducer/spells-effective-level.ts";
import { triggeredUseDecisionHoleId } from "./battle-reducer/triggered-use-stage.ts";
import {
  currentInterruptCheckpoint,
  currentInterruptFrame,
  interruptDecisionFrontier,
  snapshotBattle,
} from "./battle-reducer/battle-snapshot.ts";
import { isStandaloneInterruptFrame } from "./battle-reducer/melee-hit-retaliatory-damage.ts";
import { SEEKING_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic-seeking-facts.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import {
  interruptCheckpointIdentity,
  restoreInterruptCheckpointIdentity,
  type InterruptCheckpointIdentity,
} from "./battle-reducer/interrupt-checkpoint-identity.ts";
import { interruptedProcedureSubject } from "./battle-reducer/subject-continuation-phase.ts";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-reducer/battle-fill-equality.ts";
import {
  handledInterruptOccurrenceForCheckpoint,
  interruptChoiceTaken,
  offeredInterruptProcedureForSelection,
} from "./battle-reducer/interrupt-lifecycle.ts";
import {
  isBattleReadyTriggerReportSubject,
  sameBattleSubject,
} from "./battle-subjects.ts";
import type {
  BattleAfterDamageEvent,
  BattleCreatureState,
  BattleFill,
  BattleMovementOutcome,
  BattleInterruptCheckpoint,
  BattleInterruptFrame,
  BattleSiphoningSpellCastCommitCheckpoint,
  BattleHole,
  BattleInterruptedProcedure,
  BattleSpellAttackSequenceProgress,
  BattleAttackHitOrderProgress,
  BattleFallingCreatureMitigationTriggerFact,
  BattleStatBlockExecutionCatalog,
} from "./battle-state-execution.ts";
import {
  tableFactsSaidBy,
  unaskedAnswerIssue,
  unaskedTableFactIssue,
} from "./asked-table-facts.ts";
import { battleHoleAcceptsFill } from "./battle-reducer/hole-helpers.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { HeldOwnedItem, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  retainedTableSource,
  retainAdmittedTableSource,
} from "./d20-test-circumstance.ts";

class BattlePendingTransactionToken {
  readonly #transactionIdentity = undefined;

  private constructor() {
    void this.#transactionIdentity;
  }

  static create(): BattlePendingTransactionToken {
    const token = new BattlePendingTransactionToken();
    Object.freeze(token);
    return token;
  }
}

/**
 * Opaque runtime-owned replay transaction. Consumers can retain and pass the
 * token, but cannot construct layers or inspect a parent continuation.
 */
export type BattlePendingTransaction = BattlePendingTransactionToken;

type BattleOrdinaryTransactionHole = Exclude<
  BattleHole,
  { readonly kind: "interruptDecision" }
>;
type BattleInterruptTransactionHole = Extract<
  BattleHole,
  { readonly kind: "interruptDecision" }
>;

/**
 * A transaction owns either an ordinary Hole frontier with its pending
 * procedure, or an interrupt decision frontier. Decision layers deliberately
 * carry no ordinary pending-procedure projection.
 */
export type BattlePendingTransactionFrontier =
  | {
      readonly kind: "ordinaryHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryTransactionHole>;
      readonly pendingProcedure: BattlePendingProcedure;
      readonly continuation: Extract<
        BattleCheckpointFrontierEnvelope["frontier"],
        { readonly kind: "holes" }
      >["continuation"];
    }
  | {
      readonly kind: "interruptDecision";
      readonly decisionHole: BattleInterruptTransactionHole;
    };

/** The presentation projection of the transaction's current layer. */
export type BattlePendingTransactionView = {
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: BattlePendingTransactionFrontier;
};

export type BattlePendingTransactionSessionView =
  | {
      readonly tag: "valid";
      readonly view: BattlePendingTransactionView;
    }
  | { readonly tag: "foreignTransaction" }
  | { readonly tag: "transactionSessionMismatch" };

/**
 * The runtime-owned envelope for a transaction's current layer.  The
 * transaction remains opaque; callers receive only the envelope after the
 * runtime checks that the token belongs to this runtime and this exact
 * session.
 */
export type BattlePendingTransactionEnvelopeSessionView =
  | {
      readonly tag: "valid";
      readonly envelope: BattleCheckpointFrontierEnvelope;
    }
  | { readonly tag: "foreignTransaction" }
  | { readonly tag: "transactionSessionMismatch" };

export const BATTLE_ACTION_CANCELLATION_UNAVAILABLE_REASONS = [
  "noPendingTransaction",
  "foreignTransaction",
  "transactionSessionMismatch",
  "runtimeProcedure",
  "nestedProcedure",
  "interruptDecision",
  "checkpointProgress",
  "acceptedOutcome",
  "revealedDefense",
] as const;
export type BattleActionCancellationUnavailableReason =
  (typeof BATTLE_ACTION_CANCELLATION_UNAVAILABLE_REASONS)[number];
export type BattleActionCancellation =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: BattleActionCancellationUnavailableReason;
    };

export function battlePendingActionCancellationForSession(
  transaction: BattlePendingTransaction | null,
  session: BattleRuntimeSession,
): BattleActionCancellation {
  if (transaction === null)
    return { kind: "unavailable", reason: "noPendingTransaction" };
  const lookup = lookupBattleRuntimeTransaction(transaction);
  if (Option.isNone(lookup))
    return { kind: "unavailable", reason: "foreignTransaction" };
  const pending = lookup.value;
  if (pending.currentSession !== session)
    return { kind: "unavailable", reason: "transactionSessionMismatch" };
  return actionCancellation(pending);
}

function actionCancellation(
  pending: BattlePendingTransactionData,
): BattleActionCancellation {
  return Match.value(pending.completion).pipe(
    Match.when(
      { kind: "standaloneClose" },
      (): BattleActionCancellation => ({
        kind: "unavailable",
        reason: "nestedProcedure",
      }),
    ),
    Match.when(
      { kind: "refreshParentFrontier" },
      (): BattleActionCancellation => ({
        kind: "unavailable",
        reason: "nestedProcedure",
      }),
    ),
    Match.when(
      { kind: "replaySubject" },
      ({ parent }): BattleActionCancellation => {
        if (parent !== null)
          return { kind: "unavailable", reason: "nestedProcedure" };
        if (!isCancellableAct(pending.subject))
          return { kind: "unavailable", reason: "runtimeProcedure" };
        if (
          pending.frontier.kind !== "ordinaryHoles" ||
          pending.checkpointOwnership.tag !== "ordinaryFrontier"
        )
          return { kind: "unavailable", reason: "interruptDecision" };
        if (pending.baseSession !== pending.currentSession)
          return { kind: "unavailable", reason: "checkpointProgress" };
        if (pending.fills.some(isOutcomeAnswer))
          return { kind: "unavailable", reason: "acceptedOutcome" };
        if (
          tellsOfNamedTarget(
            pending.subject,
            pending.fills,
            pending.frontier.holes,
          )
        )
          return { kind: "unavailable", reason: "revealedDefense" };
        return { kind: "available" };
      },
    ),
    Match.exhaustive,
  );
}

type BattlePendingTransactionData = {
  /** The token that owns this canonical data record. */
  readonly transaction: BattlePendingTransaction;
  readonly baseSession: BattleRuntimeSession;
  /** The exact session at which this token may be consumed next. */
  readonly currentSession: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: BattlePendingTransactionFrontier;
  readonly checkpointOwnership: BattlePendingTransactionCheckpointOwnership;
  /**
   * How completion of this private layer returns to its owner. A report-ready
   * overlay is an admitted one-shot reaction: its report has already been
   * consumed while opening the overlay, so completion refreshes the parent
   * frontier instead of replaying that report. Other layers replay their
   * subject through the normal runtime resolver.
   */
  readonly completion: BattlePendingTransactionCompletion;
};

type BattlePendingTransactionCheckpointOwnership =
  | { readonly tag: "ordinaryFrontier" }
  | {
      readonly tag: "interruptFrontier";
      readonly checkpoint: InterruptCheckpointIdentity;
      readonly ancestors: readonly InterruptCheckpointIdentity[];
    };

type BattlePendingTransactionCompletion =
  | {
      /** A root report-ready layer closes without refreshing a parent. */
      readonly kind: "standaloneClose";
      readonly parent: null;
    }
  | {
      readonly kind: "replaySubject";
      readonly parent: BattlePendingTransactionData | null;
    }
  | {
      /** A report-ready overlay always refreshes its existing owner. */
      readonly kind: "refreshParentFrontier";
      readonly parent: BattlePendingTransactionData;
    };

type BattlePendingTransactionBuildResult = Result.Result<
  {
    readonly transaction: BattlePendingTransaction;
    readonly data: BattlePendingTransactionData;
  },
  BattleRuntimeTransactionDefect
>;

const battlePendingTransactionData = new WeakMap<
  BattlePendingTransaction,
  BattlePendingTransactionData
>();

type CreatureFallsTransactionInput = {
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
};

type PendingTransactionOperation = (
  | BattleRuntimeTransactionOperation
  | ({ readonly kind: "creatureFalls" } & CreatureFallsTransactionInput)
) & {
  readonly procedureSelection?: BattleProcedureSelection;
  readonly moveDamageImplementationId?: string;
};

type PendingTransactionReplay<Session> = {
  readonly rootSession: Session;
  readonly operations: ReadonlyNonEmptyArray<PendingTransactionOperation>;
};

const pendingTransactionReplay = new WeakMap<
  BattlePendingTransaction,
  PendingTransactionReplay<BattleRuntimeSession>
>();

type RetainedTransactionFrontier =
  | {
      readonly kind: "spellAttackSequenceHoles";
      readonly continuation: Extract<
        BattlePendingTransactionFrontier,
        { readonly kind: "ordinaryHoles" }
      >["continuation"];
      readonly holeIds: readonly BattleHoleId[];
    }
  | {
      readonly kind: "heldChargeRoll";
      readonly holeId: BattleHoleId;
    }
  | Pick<
      Extract<
        BattlePendingTransactionFrontier,
        { readonly kind: "ordinaryHoles" }
      >,
      "kind" | "continuation"
    >
  | Pick<
      Extract<
        BattlePendingTransactionFrontier,
        { readonly kind: "interruptDecision" }
      >,
      "kind"
    >;

type RetainedTransactionLayer = {
  readonly baseSession: number;
  readonly currentSession: number;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: RetainedTransactionFrontier;
  readonly checkpointOwnership:
    | { readonly tag: "ordinaryFrontier" }
    | {
        readonly tag: "interruptFrontier";
        readonly checkpoint: number;
        readonly ancestors: readonly number[];
      };
  readonly completion:
    | { readonly kind: "standaloneClose"; readonly parent: null }
    | {
        readonly kind: "replaySubject";
        readonly parent: RetainedTransactionLayer | null;
      }
    | {
        readonly kind: "refreshParentFrontier";
        readonly parent: RetainedTransactionLayer;
      };
};

export type BattleRuntimeContinuation = {
  readonly sessions: readonly BattleRuntimeSessionContinuation[];
  readonly currentSession: number;
  readonly checkpointLinks: readonly {
    readonly session: number;
    readonly frame: number;
    readonly identity: number;
  }[];
  /** The table's rulings on the rolls that are kept: attack rolls and saving throws. */
  readonly attackRollTableSources: readonly NonNullable<
    ReturnType<typeof retainedTableSource>
  >[];
} & (
  | { readonly pending: null; readonly pendingReplay: null }
  | {
      readonly pending: RetainedTransactionLayer;
      readonly pendingReplay: PendingTransactionReplay<number>;
    }
);

function continuationGraphChildren(value: object): Iterable<unknown> {
  if (value instanceof Map)
    return Array.from(value).flatMap(([key, entry]) => [key, entry]);
  if (value instanceof Set) return value.values();
  return Object.values(value);
}

function retainContinuationAttackRollSources(
  values: readonly unknown[],
): BattleRuntimeContinuation["attackRollTableSources"] {
  const attackRollTableSources: NonNullable<
    ReturnType<typeof retainedTableSource>
  >[] = [];
  const seen = new Set<object>();
  function collect(value: unknown): void {
    if (typeof value !== "object" || value === null || seen.has(value)) return;
    seen.add(value);
    const retained = retainedTableSource(value);
    if (retained !== undefined) attackRollTableSources.push(retained);
    for (const entry of continuationGraphChildren(value)) collect(entry);
  }
  values.forEach(collect);
  return attackRollTableSources;
}

const UNSETTLED_BATTLE_REQUIRES_TRANSACTION =
  "An unsettled Battle continuation requires its pending transaction owner.";

export function retainBattleRuntimeContinuation(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction | null,
): Result.Result<BattleRuntimeContinuation, string> {
  const sessions: BattleRuntimeSessionContinuation[] = [];
  const indices = new Map<BattleRuntimeSession, number>();
  const identities = new Map<InterruptCheckpointIdentity, number>();
  const checkpointLinks: {
    session: number;
    frame: number;
    identity: number;
  }[] = [];
  function identityIndex(identity: InterruptCheckpointIdentity): number {
    const existing = identities.get(identity);
    if (existing !== undefined) return existing;
    const index = identities.size;
    identities.set(identity, index);
    return index;
  }
  function sessionIndex(value: BattleRuntimeSession): number {
    const existing = indices.get(value);
    if (existing !== undefined) return existing;
    const index = sessions.length;
    indices.set(value, index);
    sessions.push(retainBattleRuntimeSession(value));
    value.state.interruptStack.forEach((entry, frame) => {
      if (entry.kind === "interruptCheckpoint")
        checkpointLinks.push({
          session: index,
          frame,
          identity: identityIndex(interruptCheckpointIdentity(entry.frame)),
        });
    });
    return index;
  }
  function layer(data: BattlePendingTransactionData): RetainedTransactionLayer {
    return {
      baseSession: sessionIndex(data.baseSession),
      currentSession: sessionIndex(data.currentSession),
      subject: data.subject,
      fills: data.fills,
      frontier: Match.value(data.frontier).pipe(
        Match.when(
          { kind: "ordinaryHoles" },
          ({ kind, continuation, holes }) => {
            if (isHeldChargeActivationSubject(data.subject))
              return {
                kind: "heldChargeRoll" as const,
                holeId: holes[0].holeId,
              };
            if (
              ownsSpellAttackSequenceReplay(
                data.currentSession.state,
                data.subject,
              )
            )
              return {
                kind: "spellAttackSequenceHoles" as const,
                continuation,
                holeIds: holes.map(({ holeId }) => holeId),
              };
            return { kind, continuation };
          },
        ),
        Match.when({ kind: "interruptDecision" }, ({ kind }) => ({ kind })),
        Match.exhaustive,
      ),
      checkpointOwnership:
        data.checkpointOwnership.tag === "ordinaryFrontier"
          ? data.checkpointOwnership
          : {
              tag: "interruptFrontier",
              checkpoint: identityIndex(data.checkpointOwnership.checkpoint),
              ancestors: data.checkpointOwnership.ancestors.map(identityIndex),
            },
      completion: Match.value(data.completion).pipe(
        Match.when({ kind: "standaloneClose" }, () => ({
          kind: "standaloneClose" as const,
          parent: null,
        })),
        Match.when({ kind: "replaySubject" }, ({ parent }) => ({
          kind: "replaySubject" as const,
          parent: parent === null ? null : layer(parent),
        })),
        Match.when({ kind: "refreshParentFrontier" }, ({ parent }) => ({
          kind: "refreshParentFrontier" as const,
          parent: layer(parent),
        })),
        Match.exhaustive,
      ),
    };
  }
  const currentSession = sessionIndex(session);
  if (transaction === null) {
    if (settledStateIssue(session) !== undefined)
      return Result.fail(UNSETTLED_BATTLE_REQUIRES_TRANSACTION);
    return Result.succeed({
      sessions,
      currentSession,
      checkpointLinks,
      pending: null,
      pendingReplay: null,
      attackRollTableSources: retainContinuationAttackRollSources(sessions),
    });
  }
  const data = battlePendingTransactionData.get(transaction);
  if (data === undefined || data.currentSession !== session)
    return Result.fail(
      "The pending transaction does not own this Battle session.",
    );
  const replay = pendingTransactionReplay.get(transaction);
  if (replay === undefined)
    return Result.fail("The pending Battle transaction has no owning inputs.");
  const pending = layer(data);
  const pendingReplay = {
    rootSession: sessionIndex(replay.rootSession),
    operations: replay.operations,
  };
  return Result.succeed({
    sessions,
    currentSession,
    checkpointLinks,
    pending,
    pendingReplay,
    attackRollTableSources: retainContinuationAttackRollSources([
      sessions,
      pending,
      pendingReplay,
    ]),
  });
}

function validateRetainedHeldChargePayment(
  { subject }: RetainedTransactionLayer,
  baseSession: BattleRuntimeSession,
  currentSession: BattleRuntimeSession,
): Result.Result<void, string> {
  if (
    isHeldChargeActivationSubject(subject) &&
    !heldChargePaymentUnchanged(
      baseSession.state,
      currentSession.state,
      subject,
    )
  ) {
    return Result.fail(
      "Saved held item activation changes its pre-payment charge Pool or occurrence.",
    );
  }
  return Result.succeed(undefined);
}

function validateRetainedCombatants(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const [id, combatant] of retained.state.combatants) {
    if (id !== combatant.combatantId)
      return Result.fail("Saved combatant ownership is contradictory.");
    if (!spellEndTargetStateLethargyOwnershipIsValid(combatant))
      return Result.fail(
        "Saved spell lethargy occurrence ownership is contradictory.",
      );
    const { origin } = combatant;
    if (origin.kind !== "character") continue;
    if (Result.isFailure(parseCharacterBattleClassLevels(origin.classLevels)))
      return Result.fail("Saved character class-level facts are invalid.");
    const itemIssue = retainedHeldItemIssue(retained.state, id, origin);
    if (itemIssue !== null) return Result.fail(itemIssue);
  }
  return Result.succeed(undefined);
}

function validateRetainedAttunements(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const [id, creature] of retained.state.combatants) {
    if (creature.origin.kind !== "character") continue;
    if (
      retained.characters.get(id)
        ?.attunementEndSpellcastingPresentationSource !== undefined
    )
      return Result.fail(
        "Saved character retains unfinished Attunement spell admission.",
      );
    const issue = retainedAttunementIssue(creature.origin);
    if (issue !== null) return Result.fail(issue);
  }
  return Result.succeed(undefined);
}

function retainedHeldItemIssue(
  state: BattleRuntimeSessionContinuation["state"],
  id: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
): string | null {
  const held = origin.selectedLoadout.heldItem;
  const pool = origin.heldItemChargePool;
  const poolIssue = heldItemChargePoolIssue(held, pool);
  const itemIssue =
    poolIssue ??
    heldConsumableIssue(held, pool, origin.heldConsumable, "retained");
  if (itemIssue !== null || held === undefined) return itemIssue;
  return (
    retainedHeldItemProcedureIssue(origin, held) ??
    retainedHeldItemCustodyIssue(state, id, origin, held)
  );
}

function retainedHeldItemProcedureIssue(
  origin: CharacterBattleCreatureState["origin"],
  { instanceId }: HeldOwnedItem,
): string | null {
  const kind = heldItemProcedureKind(origin);
  return kind === undefined ||
    characterHeldItemProcedureRef(origin.execution, { kind, instanceId }) !==
      undefined
    ? null
    : "Saved Battle held item has no procedure of its own.";
}

function retainedHeldItemCustodyIssue(
  state: BattleRuntimeSessionContinuation["state"],
  id: CombatantId,
  origin: CharacterBattleCreatureState["origin"],
  held: HeldOwnedItem,
): string | null {
  const objectId = heldItemBattleObjectId(
    origin.execution.scopeRef,
    held.instanceId,
  );
  const custody = state.objectCustody.get(id)?.get(objectId);
  const consumable = origin.heldConsumable?.disposition;
  if (consumable?.kind === "consumed")
    return retainedDestructionCustodyIssue(
      custody !== undefined,
      consumable.round > state.initiative.round,
    );
  return retainedHeldChargeCustodyIssue(state, origin, held, custody);
}

function retainedHeldChargeCustodyIssue(
  state: BattleRuntimeSessionContinuation["state"],
  origin: CharacterBattleCreatureState["origin"],
  held: HeldOwnedItem,
  custody: BattleObjectCustody | undefined,
): string | null {
  const pool = origin.heldItemChargePool;
  if (pool?.disposition.kind !== "destroyed")
    return custody?.kind === "stowed"
      ? "Saved Battle held item cannot be stowed."
      : null;
  const occurrenceMatches = isHeldItemActivationPool(pool)
    ? heldChargeDestructionOccurrenceMatches(state.battleId, origin, held, pool)
    : heldItemSpellDestructionOccurrenceMatches(
        state.battleId,
        origin,
        held,
        pool,
      );
  if (!occurrenceMatches)
    return "Saved Battle held item destruction has the wrong roll occurrence.";
  return retainedDestructionCustodyIssue(
    custody !== undefined,
    pool.disposition.round > state.initiative.round,
  );
}

function retainedDestructionCustodyIssue(
  stillInCustody: boolean,
  afterCurrentRound: boolean,
): string | null {
  return stillInCustody || afterCurrentRound
    ? "Saved Battle held item destruction contradicts custody or initiative."
    : null;
}

function validateRetainedLiveScopes(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  const snapshot = snapshotBattle(retained.state);
  if (
    Result.isFailure(
      Schema.decodeUnknownResult(
        Schema.toType(BattleSnapshotSchema),
        STRICT_OBJECT_PARSE_OPTIONS,
      )(snapshot),
    )
  )
    return Result.fail("Saved Battle execution ownership is invalid.");
  for (const combatant of snapshot.combatants) {
    const allocation = retained.state.executionScopeCursors.get(
      combatant.combatantId,
    );
    if (
      allocation?.kind !== "active" ||
      !battleSnapshotExecutionScopeRefs(combatant).every((scope) =>
        battleOwnedExecutionScopeRefOrdinalIsBefore(
          scope,
          allocation.nextScopeOrdinal,
        ),
      )
    )
      return Result.fail("Saved live execution scope allocation is invalid.");
  }
  return Result.succeed(undefined);
}

function validateRetainedScopeCursors(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const [id, allocation] of retained.state.executionScopeCursors) {
    if ((allocation.kind === "active") !== retained.state.combatants.has(id))
      return Result.fail(
        "Saved execution scope allocation ownership is contradictory.",
      );
    if (allocation.kind === "retired") {
      const ownsScope = Match.value(allocation.ownership).pipe(
        Match.when(
          { kind: "statBlock" },
          (owned) =>
            battleStatBlockExecutionScopeRefBelongsToBattle(
              owned.statBlockScopeRef,
              retained.state.battleId,
            ) &&
            battleStatBlockExecutionScopeRefBelongsToCombatant(
              owned.statBlockScopeRef,
              id,
            ),
        ),
        Match.when(
          { kind: "character" },
          (owned) =>
            battleCharacterExecutionScopeRefBelongsToBattle(
              owned.characterScopeRef,
              retained.state.battleId,
            ) &&
            battleCharacterExecutionScopeRefBelongsToCombatant(
              owned.characterScopeRef,
              id,
            ) &&
            battleAttackExecutionScopeRefBelongsToBattle(
              owned.attackScopeRef,
              retained.state.battleId,
            ) &&
            battleAttackExecutionScopeRefBelongsToCombatant(
              owned.attackScopeRef,
              id,
            ) &&
            owned.formScopeRefs.every(
              (scope) =>
                battleStatBlockExecutionScopeRefBelongsToBattle(
                  scope,
                  retained.state.battleId,
                ) &&
                battleStatBlockExecutionScopeRefBelongsToCombatant(scope, id),
            ),
        ),
        Match.exhaustive,
      );
      if (!ownsScope)
        return Result.fail(
          "Saved retired execution scopes belong to another Battle or actor.",
        );
      const refs = Match.value(allocation.ownership).pipe(
        Match.when({ kind: "statBlock" }, (owned) => [owned.statBlockScopeRef]),
        Match.when({ kind: "character" }, (owned) => [
          owned.characterScopeRef,
          owned.attackScopeRef,
          ...owned.formScopeRefs,
        ]),
        Match.exhaustive,
      );
      if (
        !refs.every((scope) =>
          battleOwnedExecutionScopeRefOrdinalIsBefore(
            scope,
            allocation.nextScopeOrdinal,
          ),
        )
      )
        return Result.fail(
          "Saved retired execution scope allocation is invalid.",
        );
    }
  }
  return Result.succeed(undefined);
}

const decodeRetainedSiphoningSpellAttack = Schema.decodeUnknownResult(
  Schema.toType(SpellSiphoningAttackActiveEffectSchema),
  STRICT_OBJECT_PARSE_OPTIONS,
);

function concentrationRequiresSiphoningSpellAttack(
  combatant: BattleCreatureState,
): boolean {
  const concentration = combatant.concentration;
  if (concentration?.effectKind !== "spellEffect") return false;
  const source = creatureRetainedSpellProcedureExecution(
    combatant,
    concentration.sourceProcedureRef,
  );
  return source !== undefined && spellAttackHasSiphoningRepeat(source);
}

function validateRetainedSiphoningSpellAttacks(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const combatant of retained.state.combatants.values()) {
    const effects = combatant.activeEffects.filter(
      (effect) => effect.kind === "spellSiphoningAttack",
    );
    if (effects.length > 1) {
      return Result.fail(
        "A saved caster has more than one siphoning spell attack.",
      );
    }
    const [effect] = effects;
    if (effect === undefined) {
      if (concentrationRequiresSiphoningSpellAttack(combatant)) {
        return Result.fail(
          "A saved concentration is missing its siphoning spell attack.",
        );
      }
      continue;
    }
    const decoded = decodeRetainedSiphoningSpellAttack(effect);
    if (
      Result.isFailure(decoded) ||
      creatureSiphoningSpellAttackSource(combatant, decoded.success) ===
        undefined
    ) {
      return Result.fail(
        "A saved siphoning spell attack has an invalid casting source or duration.",
      );
    }
  }
  return Result.succeed(undefined);
}

function validateRetainedProcedureBindings(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const combatant of retained.state.combatants.values()) {
    if (combatant.origin.kind === "character") {
      const execution = combatant.origin.execution;
      const validatedFeatures = validateRetainedSpellScopedClassFeatures(
        execution,
        combatant.origin.classLevels,
        retained.characters.get(combatant.combatantId),
      );
      if (Result.isFailure(validatedFeatures)) return validatedFeatures;
      if (
        !execution.procedureBindings.every((binding) =>
          battleProcedureExecutionRefOrdinalIsBefore(
            binding.procedureRef,
            execution.scopeRef,
            execution.nextProcedureOrdinal,
          ),
        )
      )
        return Result.fail("Saved character procedure allocation is invalid.");
    }
  }
  return Result.succeed(undefined);
}

type RetainedBattleState = BattleRuntimeSessionContinuation["state"];
type RetainedInterruptFrame = RetainedBattleState["interruptStack"][number];

/** Frames that keep an attack's own work after its paid attack began. */
const ATTACK_WORK_FRAME_KINDS = [
  "markedSecondaryAfterPrimary",
  "primaryAttackFollowUp",
  "followUpAttack",
] as const;

function isAttackWorkFrame(
  frame: RetainedInterruptFrame,
): frame is Extract<
  RetainedInterruptFrame,
  { kind: (typeof ATTACK_WORK_FRAME_KINDS)[number] }
> {
  return ATTACK_WORK_FRAME_KINDS.some((kind) => kind === frame.kind);
}

function paidAttackHost(frame: RetainedInterruptFrame) {
  if (frame.kind === "interruptCheckpoint") {
    const checkpoint = frame.frame;
    if (checkpoint.trigger === "attackDamage")
      return checkpoint.continuation.participant;
    if (checkpoint.trigger === "afterDamage")
      return interruptedProcedureSubject(checkpoint.continuation);
    return undefined;
  }
  if (isAttackWorkFrame(frame)) return frame.continuation.subject;
  if ("continuation" in frame && frame.continuation.kind === "attackDamage")
    return frame.continuation.participant;
  return undefined;
}

/**
 * An attack paid for outside the Attack action: a Bonus Action attack, or
 * Nick's extra attack, paid with the turn's one Light extra attack.
 */
function isPaidExtraAttackSubject(
  subject: BattleSubject | undefined,
): subject is Extract<BattleSubject, CharacterExtraAttackSubjectShape> {
  return subject !== undefined && isCharacterExtraAttackSubject(subject);
}

function retainedPaidBonusAttackMatchesTransaction(
  state: RetainedBattleState,
  transaction: RetainedTransactionLayer,
): boolean {
  const frame = state.interruptStack.at(-1);
  if (
    frame?.kind !== "interruptCheckpoint" ||
    frame.frame.activeInterrupt !== undefined ||
    transaction.frontier.kind !== "interruptDecision"
  )
    return true;
  const subject = paidAttackHost(frame);
  if (
    subject === undefined ||
    !(
      isPaidExtraAttackSubject(subject) ||
      isPaidExtraAttackSubject(transaction.subject)
    )
  )
    return true;
  return sameBattleSubject(subject, transaction.subject);
}

function deferredMarkedWorkForFrame(
  frame: RetainedInterruptFrame,
): BattleDeferredMarkedSecondaryDamage | undefined {
  if (frame.kind === "attackDamageContinuationCunningStrike")
    return frame.deferredMarkedSecondary;
  if (frame.kind === "markedSecondaryAfterPrimary")
    return frame.continuation.deferredMarkedSecondary;
  if (frame.kind !== "interruptCheckpoint") return undefined;
  const continuation = frame.frame.continuation;
  return continuation.kind === "afterDamageSequence" ||
    continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp"
    ? continuation.deferredMarkedSecondary
    : undefined;
}

function transactionReplayValueKey(value: unknown): string {
  function encode(entry: unknown): unknown {
    if (entry instanceof Map)
      return [
        "map",
        [...entry.entries()].map(([key, stored]) => [
          encode(key),
          encode(stored),
        ]),
      ];
    if (entry instanceof Set) return ["set", [...entry].map(encode)];
    if (Array.isArray(entry)) return ["array", entry.map(encode)];
    if (typeof entry === "object" && entry !== null)
      return [
        "object",
        Object.entries(entry)
          .map(([key, stored]) => [key, encode(stored)] as const)
          .sort(([left], [right]) => compareCodePoints(left, right)),
      ];
    return ["scalar", entry];
  }
  return canonicalStructuralKey(encode(value));
}

function sameReplayState(
  left: RetainedBattleState,
  right: RetainedBattleState,
): boolean {
  return (
    left === right ||
    transactionReplayValueKey(left) === transactionReplayValueKey(right)
  );
}

function sameReplaySession(
  left: BattleRuntimeSession,
  right: BattleRuntimeSession,
): boolean {
  return (
    left === right ||
    (sameReplayState(left.state, right.state) &&
      transactionReplayValueKey(left.context.characters) ===
        transactionReplayValueKey(right.context.characters) &&
      transactionReplayValueKey(left.context.statBlocks) ===
        transactionReplayValueKey(right.context.statBlocks) &&
      sameNominalInterruptCheckpoints(left, right))
  );
}

function retainedDeferredMarkedDamageIssue(
  state: RetainedBattleState,
): string | null {
  for (const [index, frame] of state.interruptStack.entries()) {
    const pending = deferredMarkedWorkForFrame(frame);
    const admissionIssue = retainedMarkedFrameAdmissionIssue(
      state,
      frame,
      pending,
    );
    if (admissionIssue !== null) return admissionIssue;
    if (
      pending !== undefined &&
      !markedSecondaryWorkMatchesOwner(state, pending)
    )
      return "Saved marked damage work does not match its accepted occurrence and target.";
    if (
      frame.kind === "markedSecondaryAfterPrimary" &&
      !retainedMarkedSecondaryHasOutstandingAnswer(state, frame, index)
    )
      return "Saved marked secondary lifecycle does not replay to an outstanding answer.";
  }
  return null;
}

function retainedMarkedFrameAdmissionIssue(
  state: RetainedBattleState,
  frame: RetainedInterruptFrame,
  pending: ReturnType<typeof deferredMarkedWorkForFrame>,
): string | null {
  const paid = paidAttackHost(frame);
  if (
    isPaidExtraAttackSubject(paid) &&
    !markedExtraAttackPaymentMatches(state, paid)
  )
    return "Saved damage checkpoint requires the owning paid extra attack.";
  if (
    frame.kind === "interruptCheckpoint" &&
    !retainedMarkedPrimaryReactionMatches(state, frame.frame)
  )
    return "Saved marked damage work does not belong to its primary damage Reaction.";
  if (
    pending !== undefined &&
    isPaidExtraAttackSubject(paid) &&
    paid.actorId !== pending.ownerId
  )
    return "Saved marked damage work requires the owning paid extra attack.";
  return null;
}

function retainedMarkedPrimaryReactionMatches(
  state: RetainedBattleState,
  checkpoint: Extract<
    RetainedInterruptFrame,
    { kind: "interruptCheckpoint" }
  >["frame"],
): boolean {
  const { continuation } = checkpoint;
  if (
    continuation.kind !== "afterDamageSequence" &&
    continuation.kind !== "afterDamageSequenceWithPrimaryAttackFollowUp"
  )
    return true;
  const work = continuation.deferredMarkedSecondary;
  return (
    work === undefined ||
    (checkpoint.trigger === "afterDamage" &&
      checkpoint.damagedId === work.originalTargetId &&
      checkpoint.damageSourceId === work.ownerId &&
      markedSecondaryWorkMatchesOwner(state, work))
  );
}

function retainedMarkedSecondaryHasOutstandingAnswer(
  state: RetainedBattleState,
  {
    continuation,
  }: Extract<RetainedInterruptFrame, { kind: "markedSecondaryAfterPrimary" }>,
  index: number,
): boolean {
  if (continuation.events.length !== 0) return false;
  const pending = firstQuestionOfBattleSubject({
    state: {
      ...state,
      interruptStack: state.interruptStack.slice(0, index + 1),
    },
    subject: continuation.subject,
  });
  return (
    pending.tag === "needsHoles" &&
    pending.frontier.kind === "holes" &&
    pending.frontier.holes.every(belongsToMarkedSecondaryDamage)
  );
}

function validateRetainedMartialArtsHealing(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const { origin } of retained.state.combatants.values()) {
    if (origin.kind !== "character") continue;
    const monk = origin.classLevels.find(
      ({ className }) => className === "monk",
    );
    const dieSize =
      monk === undefined
        ? undefined
        : martialArtsSrdDieSizeAtClassLevel(monk.level);
    const mismatched = origin.execution.procedureBindings.some(
      ({ procedure }) =>
        procedure.kind === "unitFeature" &&
        procedure.execution.kind === "selfBonusActionHealing" &&
        procedure.execution.abilityHealing !== undefined &&
        procedure.execution.dieSize !== dieSize,
    );
    if (mismatched)
      return Result.fail(
        "Saved Martial Arts healing die does not match the character's Monk level.",
      );
  }
  return Result.succeed(undefined);
}

const isCreatureRevealEmission = Schema.is(CreatureRevealEmissionFactsSchema);

type RevealPairState = BattleRuntimeSessionContinuation["state"];
type StoredRevealEmitter = Extract<
  RevealPairState["lightEmitters"][number],
  { readonly revealEffectRef: BattleEffectExecutionRef }
>;

function validateRetainedCreatureRevealPairs(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  const { state } = retained;
  const pairedRefs = new Set<BattleEffectExecutionRef>();
  for (const emitter of state.lightEmitters) {
    if (
      emitter.kind !== "spellLightEmitter" ||
      emitter.attachment.kind !== "combatant"
    )
      continue;
    const sourceRequiresPair = spellOccurrenceSourceIncludesCreatureRevealPair(
      state,
      emitter,
    );
    if (emitter.revealEffectRef === undefined) {
      if (sourceRequiresPair)
        return Result.fail(
          "Saved creature light is missing its paired reveal.",
        );
      continue;
    }
    if (
      !sourceRequiresPair ||
      !retainedRevealMatchesEmitter(state, emitter, pairedRefs)
    )
      return Result.fail(
        "Saved creature light and reveal effects do not have a valid pairing.",
      );
    pairedRefs.add(emitter.revealEffectRef);
  }
  return validateRetainedUnpairedReveals(state, pairedRefs);
}

function retainedRevealMatchesEmitter(
  state: RevealPairState,
  emitter: StoredRevealEmitter,
  pairedRefs: ReadonlySet<BattleEffectExecutionRef>,
): boolean {
  if (pairedRefs.has(emitter.revealEffectRef)) return false;
  const holder = state.combatants.get(emitter.attachment.combatantId);
  const reveal = holder?.activeEffects.find(
    (effect) => effect.effectRef === emitter.revealEffectRef,
  );
  if (reveal?.kind !== "invisibleBenefitDenied") return false;
  return (
    creatureRevealEndsWithEmitter(reveal, emitter) &&
    isCreatureRevealEmission({
      emission: emitter.emission,
      opaqueCoverInteraction: emitter.opaqueCoverInteraction,
    })
  );
}

function creatureRevealEndsWithEmitter(
  reveal: Extract<
    BattleActiveEffect,
    { readonly kind: "invisibleBenefitDenied" }
  >,
  emitter: StoredRevealEmitter,
): boolean {
  return (
    reveal.sourceProcedureRef === emitter.sourceProcedureRef &&
    reveal.sourceCombatantId === emitter.sourceCombatantId &&
    reveal.expiresAt.kind === "endOfTurn" &&
    reveal.expiresAt.combatantId === emitter.sourceCombatantId &&
    emitter.expiresAt.kind === "endOfTurn" &&
    emitter.expiresAt.combatantId === reveal.expiresAt.combatantId &&
    emitter.expiresAt.round === reveal.expiresAt.round
  );
}

function validateRetainedUnpairedReveals(
  state: RevealPairState,
  pairedRefs: ReadonlySet<BattleEffectExecutionRef>,
): Result.Result<void, string> {
  for (const combatant of state.combatants.values()) {
    for (const effect of combatant.activeEffects) {
      if (
        effect.kind !== "invisibleBenefitDenied" ||
        pairedRefs.has(effect.effectRef)
      ) {
        continue;
      }
      const issue = unpairedRetainedRevealIssue(state, effect);
      if (issue !== undefined) return Result.fail(issue);
    }
  }
  return Result.succeed(undefined);
}

function unpairedRetainedRevealIssue(
  state: RevealPairState,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "invisibleBenefitDenied" }
  >,
): string | undefined {
  const source = spellProcedureBoundToOccurrenceSource(state, effect);
  if (
    source.procedure !== "spellAttackDamage" ||
    !source.postDamageRiders.some(
      ({ kind }) => kind === "invisibleBenefitDenied",
    )
  )
    return "Saved creature reveal effect has no admitted source.";
  return spellAttackRidersIncludeCreatureRevealPair(source.postDamageRiders)
    ? "Saved creature reveal effect is missing its paired light."
    : undefined;
}

type RetainedSequenceWindow = Extract<
  BattleRuntimeSessionContinuation["state"]["interruptStack"][number],
  { kind: "interruptCheckpoint" | "replayContinuation" }
>;

/**
 * Each saved hit's order progress belongs to the hit it resumes: the replay's
 * fills hold the attack roll it settled and, for a use the order listed, an
 * order listing it before the attack's damage; for a spell's casting, a
 * spell the hit offered and the decision taking it, and for a spell cast on
 * the creature hit, an order listing it before the damage too.
 */
function validateRetainedAttackHitOrderProgress(
  state: BattleRuntimeSessionContinuation["state"],
): Result.Result<void, string> {
  const continuations = state.interruptStack.flatMap(
    retainedReplayContinuations,
  );
  for (const continuation of continuations) {
    const progress = continuation.attackHitOrderProgress;
    if (progress === undefined) continue;
    if (!retainedAttackHitOrderProgressBelongsToFills(continuation, progress))
      return Result.fail(
        "Saved hit's order progress does not belong to its attack's fills.",
      );
  }
  return Result.succeed(undefined);
}

/** The replay a saved window goes on with, when it goes on with one. */
function retainedReplayContinuations(
  entry: BattleRuntimeSessionContinuation["state"]["interruptStack"][number],
): readonly Extract<BattleInterruptedProcedure, { kind: "replay" }>[] {
  if (
    entry.kind !== "replayContinuation" &&
    entry.kind !== "interruptCheckpoint"
  )
    return [];
  const continuation =
    entry.kind === "replayContinuation"
      ? entry.continuation
      : entry.frame.continuation;
  return continuation.kind === "replay" ? [continuation] : [];
}

function retainedAttackHitOrderProgressBelongsToFills(
  continuation: Extract<BattleInterruptedProcedure, { kind: "replay" }>,
  progress: BattleAttackHitOrderProgress,
): boolean {
  const attackRoll = continuation.fills.find(
    (fill) => fill.kind === "attackRoll",
  );
  if (attackRoll === undefined) return false;
  const { resumeAfter } = progress;
  return Match.value(resumeAfter).pipe(
    Match.when({ kind: "triggeredUse" }, ({ useRef }) =>
      retainedFillsOrderUseBeforeDamage(continuation.fills, useRef),
    ),
    Match.when(
      { kind: "spellCastUse" },
      ({ useRef }) =>
        // A smite is cast as the damage's turn comes; a spell cast on the
        // creature hit, as its own turn before the damage comes.
        (progress.hit.damageSpellUses.includes(useRef) ||
          (progress.hit.hitEffectSpellUses.includes(useRef) &&
            retainedFillsOrderUseBeforeDamage(continuation.fills, useRef))) &&
        continuation.fills.some(
          (fill) =>
            fill.kind === "triggeredUseDecision" &&
            fill.value === "use" &&
            fill.holeId ===
              triggeredUseDecisionHoleId(
                { attackRollHoleId: attackRoll.holeId, outcome: "attackHit" },
                useRef,
              ),
        ),
    ),
    Match.exhaustive,
  );
}

function retainedFillsOrderUseBeforeDamage(
  fills: readonly BattleFill[],
  useRef: BattleProcedureExecutionRef,
): boolean {
  return fills.some((fill) => {
    if (fill.kind !== "simultaneousEffectOrder") return false;
    const effects = fill.value.effects;
    const index = effects.findIndex(
      (effect) => effect.kind === "triggeredUse" && effect.useRef === useRef,
    );
    return (
      index !== -1 &&
      effects.slice(index + 1).some((effect) => effect.kind === "attackDamage")
    );
  });
}

function validateRetainedSpellAttackSequenceProgress(
  state: BattleRuntimeSessionContinuation["state"],
): Result.Result<void, string> {
  for (const entry of state.interruptStack) {
    if (
      entry.kind !== "interruptCheckpoint" &&
      entry.kind !== "replayContinuation"
    )
      continue;
    const continuation =
      entry.kind === "interruptCheckpoint"
        ? entry.frame.continuation
        : entry.continuation;
    if (continuation.kind !== "replay") continue;
    const progress = continuation.spellAttackSequenceProgress;
    if (progress === undefined) continue;
    const issue = retainedSpellAttackSequenceProgressIssue(
      state,
      entry,
      continuation,
      progress,
    );
    if (issue !== null) return Result.fail(issue);
  }
  return Result.succeed(undefined);
}

function retainedSpellAttackSequenceProgressIssue(
  state: BattleRuntimeSessionContinuation["state"],
  entry: RetainedSequenceWindow,
  continuation: Extract<BattleInterruptedProcedure, { kind: "replay" }>,
  progress: BattleSpellAttackSequenceProgress,
): string | null {
  const { subject } = continuation;
  if (
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.mode.tag !== "cast" ||
    subject.procedureRef !== progress.sourceProcedureRef
  )
    return "Saved spell attack sequence progress does not belong to its cast.";

  const attackRollHoleIds = retainedSpellAttackSequenceRollHoleIds(
    state,
    subject.actorId,
    progress,
  );
  const attackRollHoleId = attackRollHoleIds[progress.partIndex];
  if (attackRollHoleId === undefined)
    return "Saved spell attack sequence progress has no admitted attack.";

  const rays = retainedRays(state, subject.actorId, progress);
  const windowIssue = retainedSpellAttackSequenceWindowIssue(
    entry,
    subject.actorId,
    progress,
    attackRollHoleId,
    rays,
    continuation.fills,
  );
  if (windowIssue !== null) return windowIssue;

  return attackRollHoleIds
    .slice(0, progress.partIndex)
    .every(
      (holeId, part) =>
        continuation.fills.some(
          (fill) => fill.kind === "attackRoll" && fill.holeId === holeId,
        ) || retainedRayIsLost(state, rays, continuation.fills, part),
    )
    ? null
    : "Saved spell attack sequence progress skips an attack without an accepted roll.";
}

/** The attack roll of each attack the cast can make: a ray, or a chain's step. */
function retainedSpellAttackSequenceRollHoleIds(
  state: BattleRuntimeSessionContinuation["state"],
  actorId: CombatantId,
  progress: BattleSpellAttackSequenceProgress,
): readonly BattleHoleId[] {
  const actor = state.combatants.get(actorId);
  const invocation =
    actor === undefined
      ? undefined
      : creatureSpellProcedure(actor, progress.sourceProcedureRef);
  if (invocation?.procedure === "spellAttackSequence")
    return Array.from({ length: invocation.targeting.attackCount }, (_, part) =>
      spellAttackSequencePartAttackRollHoleId(invocation, part),
    );
  // Each step past the first follows one that damaged its target.
  if (
    invocation?.procedure === "chainedSpellAttackDamage" &&
    progress.afterDamageEvents.length === Number(progress.partIndex)
  )
    return Array.from(
      { length: Number(spellInvocationCastLevel(invocation)) + 1 },
      (_, step) => chainedSpellAttackRollHoleId(invocation, step),
    );
  return [];
}

type RetainedRays = Extract<
  NonNullable<ReturnType<typeof creatureSpellProcedure>>,
  { readonly procedure: "spellAttackSequence" }
>;

/** The spell of the progress when it stops between its attacks, as Scorching Ray does. */
function retainedRays(
  state: BattleRuntimeSessionContinuation["state"],
  actorId: CombatantId,
  progress: BattleSpellAttackSequenceProgress,
): RetainedRays | undefined {
  const actor = state.combatants.get(actorId);
  const invocation =
    actor === undefined
      ? undefined
      : creatureSpellProcedure(actor, progress.sourceProcedureRef);
  return invocation?.procedure === "spellAttackSequence"
    ? invocation
    : undefined;
}

/** A ray aimed at a creature that is gone is lost without a roll (ASSUMPTIONS.md A180). */
function retainedRayIsLost(
  state: BattleRuntimeSessionContinuation["state"],
  rays: RetainedRays | undefined,
  fills: readonly BattleFill[],
  part: number,
): boolean {
  if (rays === undefined) return false;
  const targetHoleId = spellAttackSequencePartTargetHoleId(rays, part);
  return fills.some(
    (fill) =>
      fill.kind === "targetChoice" &&
      fill.holeId === targetHoleId &&
      combatantOnBattlefield(state, fill.value) === undefined,
  );
}

/**
 * The damage of the attack just before the one the progress resumes at. Null
 * when that attack dealt none, or when the progress doesn't hold exactly the
 * damage of the attacks that it says have dealt some.
 */
function retainedSettledRayHit(
  rays: RetainedRays,
  actorId: CombatantId,
  fills: readonly BattleFill[],
  progress: BattleSpellAttackSequenceProgress,
): BattleAfterDamageEvent | null {
  const { afterDamageEvents, completedDamageLifecycleFillHoleIds } = progress;
  const damagingParts = Array.from(
    { length: progress.partIndex },
    (_, part) => part,
  ).filter((part) =>
    [false, true].some((critical) =>
      completedDamageLifecycleFillHoleIds.includes(
        spellAttackSequencePartDamageHoleId(rays, part, critical),
      ),
    ),
  );
  const isHitOf = (hit: BattleAfterDamageEvent, part: number | undefined) =>
    part !== undefined &&
    hit.damageSourceId === actorId &&
    fills.some(
      (fill) =>
        fill.kind === "targetChoice" &&
        fill.holeId === spellAttackSequencePartTargetHoleId(rays, part) &&
        fill.value === hit.damagedId,
    );
  return damagingParts.at(-1) === Number(progress.partIndex) - 1 &&
    damagingParts.length === afterDamageEvents.length &&
    afterDamageEvents.every((hit, index) => isHitOf(hit, damagingParts[index]))
    ? (afterDamageEvents.at(-1) ?? null)
    : null;
}

function retainedSpellAttackSequenceWindowIssue(
  entry: RetainedSequenceWindow,
  actorId: CombatantId,
  progress: BattleSpellAttackSequenceProgress,
  attackRollHoleId: BattleHoleId,
  rays: RetainedRays | undefined,
  fills: readonly BattleFill[],
): string | null {
  if (entry.kind === "replayContinuation")
    return retainedSpellAttackSequenceReplayIssue(entry, progress, rays);

  const frame = entry.frame;
  if (frame.trigger === "afterDamage")
    return retainedSpellAttackDamageWindowIssue(
      frame,
      progress,
      rays === undefined
        ? null
        : retainedSettledRayHit(rays, actorId, fills, progress),
    );
  return frame.trigger === "attackHit" &&
    frame.attackerId === actorId &&
    progress.hitWindowHandled &&
    frame.attackRollHoleId === attackRollHoleId
    ? null
    : "Saved spell attack sequence progress does not match its attack-hit window.";
}

/** A replay follows a hit's window, or the damage window of an earlier ray. */
function retainedSpellAttackSequenceReplayIssue(
  entry: Extract<RetainedSequenceWindow, { kind: "replayContinuation" }>,
  progress: BattleSpellAttackSequenceProgress,
  rays: RetainedRays | undefined,
): string | null {
  const { trigger } = entry.handledInterruptOccurrence;
  return trigger === "attackHit" ||
    (trigger === "afterDamage" &&
      rays !== undefined &&
      !progress.hitWindowHandled &&
      progress.afterDamageEvents.length > 0)
    ? null
    : "Saved spell attack sequence replay does not resume a matching window.";
}

/** The one damage window a sequence stops at: that of the attack just settled. */
function retainedSpellAttackDamageWindowIssue(
  frame: Extract<BattleInterruptCheckpoint, { trigger: "afterDamage" }>,
  progress: BattleSpellAttackSequenceProgress,
  hit: BattleAfterDamageEvent | null,
): string | null {
  return hit !== null &&
    !progress.hitWindowHandled &&
    frame.damageSourceId === hit.damageSourceId &&
    frame.damagedId === hit.damagedId &&
    frame.damageAmount === hit.damageAmount &&
    canonicalStructuralKey(frame.reactionSpellTargetFacts) ===
      canonicalStructuralKey(hit.reactionSpellTargetFacts)
    ? null
    : "Saved damage Reaction does not match the attack just settled.";
}

function validateRetainedSiphoningAttackHitCheckpoints(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const entry of retained.state.interruptStack) {
    if (entry.kind !== "interruptCheckpoint") continue;
    const issue = retainedSiphoningAttackHitCheckpointIssue(
      retained.state,
      entry.frame,
    );
    if (issue !== null) return Result.fail(issue);
  }
  return Result.succeed(undefined);
}

function retainedSiphoningAttackHitCheckpointIssue(
  state: BattleRuntimeSessionContinuation["state"],
  frame: BattleInterruptCheckpoint,
): string | null {
  const continuation = frame.continuation;
  if (continuation.kind !== "replay") return null;
  const checkpoint = continuation.siphoningSpellCastCommitCheckpoint;
  const cast = retainedSiphoningAttackHitCast(state, frame);
  if (cast === undefined) {
    return checkpoint === undefined
      ? null
      : "A saved paid siphoning checkpoint has no owning attack-hit cast.";
  }
  if (checkpoint === undefined) {
    return "A saved attack-hit cast is missing its paid siphoning checkpoint.";
  }
  return retainedSiphoningAttackHitPaymentIssue(
    state,
    continuation,
    cast,
    checkpoint,
  );
}

function retainedSiphoningAttackHitPaymentIssue(
  state: BattleRuntimeSessionContinuation["state"],
  continuation: Extract<
    BattleInterruptCheckpoint["continuation"],
    { readonly kind: "replay" }
  >,
  cast: NonNullable<ReturnType<typeof retainedSiphoningAttackHitCast>>,
  checkpoint: BattleSiphoningSpellCastCommitCheckpoint,
): string | null {
  if (
    !siphoningCheckpointMatchesCast(checkpoint, cast.subject) ||
    continuation.spatialMeleeSpellAttackProxyCommitCheckpoint !== undefined
  ) {
    return "A saved paid siphoning checkpoint belongs to a different cast.";
  }
  if (
    cast.source.resource.tag === "spellSlot" &&
    !hasCommittedSiphoningSpellSlot(state, checkpoint.actorId)
  ) {
    return "A saved paid siphoning checkpoint lacks the committed spell slot.";
  }
  return retainedSiphoningMetamagicIssue(
    cast.actor,
    cast.subject.metamagic ?? [],
    continuation.fills,
    checkpoint,
  );
}

function siphoningCheckpointMatchesCast(
  checkpoint: BattleSiphoningSpellCastCommitCheckpoint,
  subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >,
): boolean {
  return (
    checkpoint.kind === "siphoningSpellCastCommitApplied" &&
    checkpoint.actorId === subject.actorId &&
    checkpoint.sourceProcedureRef === subject.procedureRef
  );
}

function hasCommittedSiphoningSpellSlot(
  state: BattleRuntimeSessionContinuation["state"],
  actorId: BattleSiphoningSpellCastCommitCheckpoint["actorId"],
): boolean {
  return state.currentTurnResources.spellSlotUsesThisTurn.some(
    (use) => use.kind === "committed" && use.combatantId === actorId,
  );
}

function retainedSiphoningAttackHitCast(
  state: BattleRuntimeSessionContinuation["state"],
  frame: BattleInterruptCheckpoint,
) {
  if (frame.trigger !== "attackHit" || frame.continuation.kind !== "replay")
    return undefined;
  const { subject } = frame.continuation;
  if (
    (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
    subject.mode.tag !== "cast" ||
    subject.actorId !== frame.attackerId ||
    frame.continuation.glyphStoredSpellReleaseReplay !== undefined
  )
    return undefined;
  return retainedSiphoningCasterAndSource(state, subject);
}

function retainedSiphoningCasterAndSource<
  Subject extends Extract<
    BattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >,
>(state: BattleRuntimeSessionContinuation["state"], subject: Subject) {
  const actor = state.combatants.get(subject.actorId);
  if (actor === undefined) return undefined;
  const source = creatureRetainedSpellProcedureExecution(
    actor,
    subject.procedureRef,
  );
  return source !== undefined && spellAttackHasSiphoningRepeat(source)
    ? { actor, subject, source }
    : undefined;
}

function retainedSiphoningMetamagicIssue(
  actor: BattleCreatureState,
  castChoices: readonly Pick<
    BattleSiphoningSpellCastCommitCheckpoint["paidMetamagicApplications"][number],
    "effectKind"
  >[],
  fills: readonly BattleFill[],
  checkpoint: BattleSiphoningSpellCastCommitCheckpoint,
): string | null {
  const selectedKinds = castChoices.map((choice) => choice.effectKind);
  if (
    fills.some(
      (fill) =>
        fill.kind === "attackRoll" &&
        fill.value.d20TestRerolls?.some(
          (decision) =>
            decision.effectKind === SEEKING_METAMAGIC_EFFECT_KIND &&
            decision.kind !== "decline",
        ),
    )
  )
    selectedKinds.push(SEEKING_METAMAGIC_EFFECT_KIND);

  const knownOptions =
    actor.origin.kind === "character"
      ? (actor.origin.metamagic?.knownOptions ?? [])
      : [];
  return checkpoint.paidMetamagicApplications.length === selectedKinds.length &&
    checkpoint.paidMetamagicApplications.every(
      (application, index) =>
        application.effectKind === selectedKinds[index] &&
        knownOptions.some(
          (option) =>
            option.effectKind === application.effectKind &&
            option.sorceryPointCost === application.sorceryPointCost &&
            option.stackingMode === application.stackingMode,
        ),
    )
    ? null
    : "A saved paid siphoning checkpoint contradicts its accepted Metamagic choices.";
}

function retainedAreaRestraintIssue(
  state: BattleRuntimeSessionContinuation["state"],
  effect: BattleActiveEffect,
): string | undefined {
  if (effect.kind !== "condition" || effect.end.kind !== "escape")
    return undefined;
  if (effect.end.sourceAreaEffectRef === undefined)
    return retainedUnlinkedAreaRestraintIssue(state, effect);
  const sourceAreaEffectRef = effect.end.sourceAreaEffectRef;
  const area = state.combatants
    .get(effect.sourceCombatantId)
    ?.activeEffects.find(
      (candidate) => candidate.effectRef === sourceAreaEffectRef,
    );
  if (!areaRestraintSourceMatches(area, effect))
    return "A saved area Restraint has no matching source area occurrence.";
  return retainedAreaRestraintShapeIssue(state, area, effect);
}

function retainedAreaRestraintShapeIssue(
  state: BattleRuntimeSessionContinuation["state"],
  area: BattleActiveEffect,
  effect: Extract<BattleActiveEffect, { readonly kind: "condition" }>,
): string | undefined {
  return areaRestraintSourceKindMatches(state, area) &&
    effect.conditions.length === 1 &&
    effect.conditions[0] === "restrained"
    ? undefined
    : "A saved area Restraint has an incompatible source area or condition.";
}

function areaRestraintSourceMatches(
  area: BattleActiveEffect | undefined,
  effect: BattleActiveEffectSource,
): area is BattleActiveEffect & BattleActiveEffectSource {
  return (
    area !== undefined &&
    "sourceProcedureRef" in area &&
    area.sourceProcedureRef === effect.sourceProcedureRef &&
    area.sourceCombatantId === effect.sourceCombatantId
  );
}

function retainedUnlinkedAreaRestraintIssue(
  state: BattleRuntimeSessionContinuation["state"],
  effect: BattleActiveEffectSource,
): string | undefined {
  const hasArea = state.combatants
    .get(effect.sourceCombatantId)
    ?.activeEffects.some(
      (candidate) =>
        "sourceProcedureRef" in candidate &&
        candidate.sourceProcedureRef === effect.sourceProcedureRef &&
        areaRestraintSourceKindMatches(state, candidate),
    );
  return hasArea
    ? "A saved area Restraint needs its original source area occurrence; recover the saved Battle before continuing."
    : undefined;
}

function areaRestraintSourceKindMatches(
  state: BattleRuntimeSessionContinuation["state"],
  effect: BattleActiveEffect,
): boolean {
  if (effect.kind === "persistentAreaSaveConditionEscape") return true;
  if (effect.kind !== "persistentAreaSaveDamage") return false;
  const owner = state.combatants.get(effect.sourceCombatantId);
  if (owner === undefined) return false;
  const bound = boundPersistentAreaSaveDamageEffect(owner, effect);
  return (
    bound?.kind === "stationary" &&
    bound.facts.hazard.kind === "damageAndRestrained"
  );
}

function validateRetainedAreaRestraints(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  for (const combatant of retained.state.combatants.values()) {
    for (const effect of combatant.activeEffects) {
      const issue = retainedAreaRestraintIssue(retained.state, effect);
      if (issue !== undefined) return Result.fail(issue);
    }
  }
  return Result.succeed(undefined);
}

function validateRetainedSession(
  retained: BattleRuntimeSessionContinuation,
): Result.Result<void, string> {
  return Result.gen(function* () {
    yield* validateRetainedCombatants(retained);
    yield* validateRetainedAttunements(retained);
    yield* validateRetainedAreaRestraints(retained);
    // The scopes are read from a snapshot, which reads the castings.
    if (!everyLastingSpellHasItsCasting(retained.state))
      return yield* Result.fail("Saved lasting spell has no retained casting.");
    yield* validateRetainedLiveScopes(retained);
    yield* validateRetainedScopeCursors(retained);
    yield* validateRetainedProcedureBindings(retained);
    // Reads the grapplers' attacks, which the checks above have admitted.
    const grappleIssue = savedStatBlockGrappleIssue(retained.state);
    if (grappleIssue !== null) return yield* Result.fail(grappleIssue);
    const deferredMarkedIssue = retainedDeferredMarkedDamageIssue(
      retained.state,
    );
    if (deferredMarkedIssue !== null)
      return yield* Result.fail(deferredMarkedIssue);
    yield* validateRetainedDamageConsequenceCheckpoints(retained.state);
    yield* validateRetainedCompletedMovementCheckpoints(retained.state);
    yield* validateRetainedMartialArtsHealing(retained);
    yield* validateRetainedCreatureRevealPairs(retained);
    yield* validateRetainedSiphoningSpellAttacks(retained);
    yield* validateRetainedSiphoningAttackHitCheckpoints(retained);
    yield* validateRetainedSpellAttackSequenceProgress(retained.state);
    yield* validateRetainedAttackHitOrderProgress(retained.state);
    yield* validateRetainedAttackBurstProgress(retained.state);
  });
}

function validateRetainedDamageConsequenceCheckpoints(
  state: RetainedBattleState,
): Result.Result<void, string> {
  for (const [index, frame] of state.interruptStack.entries()) {
    if (!retainedHealingMovementHasOwner(state, frame))
      return Result.fail(
        "Saved healing movement requires the original self-healing feature.",
      );
    if (frame.kind !== "attackDamageContinuationMarkedSecondary") continue;
    const event =
      frame.continuation.continuation.damageRelationships?.damageEventHoleId ??
      holeId("battle:resumed-primary-attack-damage");
    if (
      !frame.acceptedFills.every(
        (fill) =>
          damageRelationshipFillBelongsToEvent(fill, event) ||
          (supportsMarkedAttackDamageContinuation(state, frame.continuation) &&
            belongsToMarkedSecondaryDamage(fill)),
      )
    )
      return Result.fail(
        "Saved damage consequence checkpoint requires its own eligible answers.",
      );
    const checkpoint = {
      ...state,
      interruptStack: state.interruptStack.slice(0, index + 1),
    };
    const pending = firstQuestionOfBattleSubject({
      state: checkpoint,
      subject: frame.continuation.participant,
    });
    if (!retainedDamageConsequenceFrontierMatches(pending, event))
      return Result.fail(
        "Saved damage consequence answers do not replay to an outstanding choice.",
      );
  }
  return Result.succeed(undefined);
}

function retainedHealingMovementHasOwner(
  state: RetainedBattleState,
  frame: RetainedInterruptFrame,
): boolean {
  if (frame.kind !== "interruptCheckpoint") return true;
  const { continuation, objectOutcomes } = frame.frame;
  if (
    continuation.kind !== "afterDamageSequence" ||
    continuation.completion === undefined
  )
    return true;
  const movements = objectOutcomes?.movements ?? [];
  return (
    movements.some(
      (movement) =>
        movement.moverId === continuation.subject.actorId &&
        !movement.spendsTurnMovement,
    ) && selfBonusActionHealingOwner(state, continuation.subject) !== undefined
  );
}

function validateRetainedCompletedMovementCheckpoints(
  state: RetainedBattleState,
): Result.Result<void, string> {
  for (const entry of state.interruptStack) {
    if (entry.kind !== "interruptCheckpoint") continue;
    const { continuation, objectOutcomes } = entry.frame;
    const movements = objectOutcomes?.movements ?? [];
    if (movements.some((movement) => !retainedMovementIsKnown(state, movement)))
      return Result.fail(
        "Saved movement outcomes require known movers and valid costs.",
      );
    if (
      continuation.kind === "afterDamageSequence" &&
      !retainedOrdinaryMoveHasOutcome(state, continuation, movements)
    )
      return Result.fail(
        "Saved movement outcomes require exactly one original Move for its actor and debit.",
      );
  }
  return Result.succeed(undefined);
}

function retainedMovementIsKnown(
  state: RetainedBattleState,
  movement: BattleMovementOutcome,
): boolean {
  return (
    state.combatants.has(movement.moverId) &&
    Number.isSafeInteger(movement.movementCostFeet) &&
    movement.movementCostFeet >= 0
  );
}

function retainedOrdinaryMoveHasOutcome(
  state: RetainedBattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "afterDamageSequence" }
  >,
  movements: readonly BattleMovementOutcome[],
): boolean {
  const { subject } = continuation;
  if (subject.tag !== "runtimeCommand" || subject.command !== "move")
    return true;
  return (
    continuation.completion === undefined &&
    continuation.resumeSpellFills === undefined &&
    continuation.resumeGlyphStoredSpellReleaseReplay === undefined &&
    movements.filter((movement) =>
      retainedOriginalMoveMatchesDebit(state, subject.actorId, movement),
    ).length === 1
  );
}

function retainedOriginalMoveMatchesDebit(
  state: RetainedBattleState,
  moverId: CombatantId,
  movement: BattleMovementOutcome,
): boolean {
  const mover = state.combatants.get(moverId);
  return (
    mover !== undefined &&
    currentActorId(state) === moverId &&
    movement.moverId === moverId &&
    movement.spendsTurnMovement &&
    movement.carriedCreature === undefined &&
    movement.movementCostFeet > 0 &&
    movement.movementCostFeet <= mover.movementSpentFeet
  );
}

function retainedDamageConsequenceFrontierMatches(
  pending: ReturnType<typeof firstQuestionOfBattleSubject>,
  event: Parameters<typeof damageRelationshipFillBelongsToEvent>[1],
): boolean {
  return (
    pending.tag === "needsHoles" &&
    pending.frontier.kind === "holes" &&
    pending.frontier.holes.every(
      (hole) =>
        damageRelationshipFillBelongsToEvent(hole, event) ||
        belongsToMarkedSecondaryDamage(hole),
    )
  );
}

function restoreContinuationCheckpoints(
  continuation: BattleRuntimeContinuation,
  sessions: readonly BattleRuntimeSession[],
) {
  const identities = new Map<number, InterruptCheckpointIdentity>();
  const checkpointOwners = new Set<string>();
  const sessionCheckpointIdentities = new Set<string>();
  function identity(index: number): InterruptCheckpointIdentity {
    const existing = identities.get(index);
    if (existing !== undefined) return existing;
    const value = Object.freeze({});
    identities.set(index, value);
    return value;
  }
  function restoreLink(
    link: BattleRuntimeContinuation["checkpointLinks"][number],
  ): Result.Result<void, string> {
    if (
      ![link.session, link.frame, link.identity].every(
        (value) => Number.isSafeInteger(value) && value >= 0,
      )
    )
      return Result.fail("A saved interrupt identity ordinal is invalid.");
    const owner = `${link.session}/${link.frame}`;
    if (checkpointOwners.has(owner))
      return Result.fail(
        "A saved interrupt checkpoint has duplicate ownership.",
      );
    checkpointOwners.add(owner);
    const sessionIdentity = `${link.session}/${link.identity}`;
    if (sessionCheckpointIdentities.has(sessionIdentity))
      return Result.fail(
        "Saved interrupt checkpoints share one identity within a session.",
      );
    sessionCheckpointIdentities.add(sessionIdentity);
    const frame = sessions[link.session]?.state.interruptStack[link.frame];
    if (frame?.kind !== "interruptCheckpoint")
      return Result.fail("A saved interrupt checkpoint reference is absent.");
    restoreInterruptCheckpointIdentity(frame.frame, identity(link.identity));
    return Result.succeed(undefined);
  }
  for (const link of continuation.checkpointLinks) {
    const restored = restoreLink(link);
    if (Result.isFailure(restored)) return Result.fail(restored.failure);
  }
  for (const [sessionIndex, restored] of sessions.entries()) {
    for (const [frameIndex, entry] of restored.state.interruptStack.entries()) {
      if (
        entry.kind === "interruptCheckpoint" &&
        !checkpointOwners.has(`${sessionIndex}/${frameIndex}`)
      )
        return Result.fail("Saved interrupt checkpoint identity is missing.");
    }
  }
  return Result.succeed({ identities, identity });
}

export function restoreBattleRuntimeContinuation(
  continuation: BattleRuntimeContinuation,
  statBlockCatalog?: BattleStatBlockExecutionCatalog,
  procedureDependencies: BattleProcedureDependencies = new Map(),
  moveDamageDependencies: MoveDamageDependencies = new Map(),
): Result.Result<
  {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
  },
  string
> {
  return Result.gen(function* () {
    // The Move names its implementation, so its absence refuses every replay.
    const moveDamageRoute = yield* MoveDamageRoute.bind(
      yield* savedMoveDamageImplementation(continuation),
      moveDamageDependencies,
    );
    for (const retained of continuation.sessions) {
      yield* validateRetainedSession(retained);
    }
    const sessions = continuation.sessions.map(restoreBattleRuntimeSession);
    const session = sessions[continuation.currentSession];
    if (session === undefined)
      return yield* Result.fail(
        "The saved Battle session reference is absent.",
      );
    for (const retained of continuation.attackRollTableSources)
      retainAdmittedTableSource(retained.roll, retained.source);
    const { identities, identity } = yield* restoreContinuationCheckpoints(
      continuation,
      sessions,
    );
    function restoreLayerSessions(
      retained: RetainedTransactionLayer,
    ): Result.Result<
      {
        readonly baseSession: BattleRuntimeSession;
        readonly currentSession: BattleRuntimeSession;
      },
      string
    > {
      const baseSession = sessions[retained.baseSession];
      const currentSession = sessions[retained.currentSession];
      if (baseSession === undefined || currentSession === undefined)
        return Result.fail("A saved transaction session reference is absent.");
      if (
        baseSession.state.battleId !== session.state.battleId ||
        currentSession.state.battleId !== session.state.battleId
      )
        return Result.fail(
          "Saved transaction sessions belong to different Battles.",
        );
      return Result.succeed({ baseSession, currentSession });
    }
    function validateLayerInputs(
      retained: RetainedTransactionLayer,
    ): Result.Result<void, string> {
      const decodeSubject = Schema.decodeUnknownResult(
        Schema.toType(BattleSubjectSchema),
        STRICT_OBJECT_PARSE_OPTIONS,
      );
      const decodeFill = Schema.decodeUnknownResult(
        Schema.toType(BattleFillSchema),
        STRICT_OBJECT_PARSE_OPTIONS,
      );
      if (
        Result.isFailure(decodeSubject(retained.subject)) ||
        !retained.fills.every((fill) => Result.isSuccess(decodeFill(fill)))
      )
        return Result.fail(
          "Saved transaction inputs no longer match the executable contract.",
        );
      if (
        retained.checkpointOwnership.tag === "interruptFrontier" &&
        [
          retained.checkpointOwnership.checkpoint,
          ...retained.checkpointOwnership.ancestors,
        ].some((index) => !identities.has(index))
      )
        return Result.fail("Saved transaction checkpoint ownership is absent.");
      return Result.succeed(undefined);
    }
    function restoreLayerFrontier(
      retained: RetainedTransactionLayer,
      baseSession: BattleRuntimeSession,
      currentSession: BattleRuntimeSession,
    ): Result.Result<BattlePendingTransactionFrontier, string> {
      const procedureRoute = restoredProcedureRoute(
        currentSession,
        continuation.pendingReplay,
        procedureDependencies,
      );
      if (Result.isFailure(procedureRoute))
        return Result.fail(procedureRoute.failure);
      const resolved = deriveRetainedLayerResolution(
        retained,
        baseSession,
        currentSession,
        procedureRoute.success,
      );
      if (resolved?.tag !== "needsHoles")
        return Result.fail(
          "The saved transaction no longer has a derivable input frontier; deployment investigation is required.",
        );
      const frontier = battlePendingTransactionFrontierForResolution(resolved);
      if (Result.isFailure(frontier))
        return Result.fail("The saved transaction frontier is invalid.");
      return Result.mapError(
        restoreRetainedTransactionFrontier({
          retained: retained.frontier,
          derived: frontier.success,
          subject: retained.subject,
          state: currentSession.state,
        }),
        () =>
          `Saved ${retained.frontier.kind} transaction derived ${frontier.success.kind} for ${retained.subject.tag}; checkpoint stack ${currentSession.state.interruptStack.length}.`,
      );
    }
    function deriveRetainedLayerResolution(
      retained: RetainedTransactionLayer,
      baseSession: BattleRuntimeSession,
      currentSession: BattleRuntimeSession,
      procedureRoute: BattleProcedureRoute | undefined,
    ): BattleRuntimeResolutionResult | null {
      if (retained.frontier.kind === "interruptDecision") {
        const { checkpoint, frontier } =
          currentBattleCheckpointFrontierEnvelope(currentSession);
        return frontier.kind === "interruptDecision"
          ? {
              tag: "needsHoles",
              session: currentSession,
              envelope: { checkpoint, frontier },
            }
          : null;
      }
      const evaluated = resolvePendingTransactionSubject({
        transaction: { baseSession, currentSession },
        moveDamageRoute,
        ...optionalProperty("procedureRoute", procedureRoute),
        subject: retained.subject,
        acceptedFills: retained.fills,
        ...optionalProperty("statBlockCatalog", statBlockCatalog),
      });
      return evaluated.kind === "deferredCoreReturn"
        ? null
        : evaluated.resolution;
    }
    function restoreLayerCompletion(
      retained: RetainedTransactionLayer["completion"],
    ): Result.Result<BattlePendingTransactionCompletion, string> {
      return Match.value(retained).pipe(
        Match.when({ kind: "standaloneClose" }, () =>
          Result.succeed({ kind: "standaloneClose" as const, parent: null }),
        ),
        Match.when({ kind: "replaySubject" }, ({ parent }) =>
          Result.map(
            parent === null ? Result.succeed(null) : restoreLayer(parent),
            (parent) => ({ kind: "replaySubject" as const, parent }),
          ),
        ),
        Match.when({ kind: "refreshParentFrontier" }, ({ parent }) =>
          Result.map(restoreLayer(parent), (parent) => ({
            kind: "refreshParentFrontier" as const,
            parent,
          })),
        ),
        Match.exhaustive,
      );
    }
    function restoreLayerOwnership(
      retained: RetainedTransactionLayer,
      baseSession: BattleRuntimeSession,
      currentSession: BattleRuntimeSession,
      frontier: BattlePendingTransactionFrontier,
      completion: BattlePendingTransactionCompletion,
    ): Result.Result<BattlePendingTransactionData, string> {
      const built = createBattlePendingTransaction({
        baseSession,
        currentSession,
        subject: retained.subject,
        fills: retained.fills,
        frontier,
        completion,
      });
      if (Result.isFailure(built))
        return Result.fail("Saved transaction ownership cannot be restored.");
      const checkpointOwnership: BattlePendingTransactionCheckpointOwnership =
        retained.checkpointOwnership.tag === "ordinaryFrontier"
          ? retained.checkpointOwnership
          : {
              tag: "interruptFrontier",
              checkpoint: identity(retained.checkpointOwnership.checkpoint),
              ancestors: retained.checkpointOwnership.ancestors.map(identity),
            };
      if (
        privateReplayContextComparators.checkpointOwnership(
          built.success.data,
          {
            ...built.success.data,
            checkpointOwnership,
          },
        ) !== null
      )
        return Result.fail(
          "Saved transaction checkpoint ownership is contradictory.",
        );
      return Result.succeed(built.success.data);
    }
    function restoreLayer(
      retained: RetainedTransactionLayer,
    ): Result.Result<BattlePendingTransactionData, string> {
      return Result.gen(function* () {
        const { baseSession, currentSession } =
          yield* restoreLayerSessions(retained);
        yield* validateLayerInputs(retained);
        yield* validateRetainedHeldChargePayment(
          retained,
          baseSession,
          currentSession,
        );
        if (
          !retainedPaidBonusAttackMatchesTransaction(
            currentSession.state,
            retained,
          )
        )
          return yield* Result.fail(
            "Saved paid extra attack checkpoint differs from its owning attack transaction.",
          );

        const completion = yield* restoreLayerCompletion(retained.completion);
        const frontier = yield* restoreLayerFrontier(
          retained,
          baseSession,
          currentSession,
        );
        return yield* restoreLayerOwnership(
          retained,
          baseSession,
          currentSession,
          frontier,
          completion,
        );
      });
    }
    if (continuation.pending !== null) {
      const { rootSession, operations } = yield* restorePendingReplayRoot(
        continuation.pendingReplay,
        sessions,
        session,
      );
      const pending = yield* restoreLayer(continuation.pending);
      if (pending.currentSession !== session)
        return yield* Result.fail(
          "The saved pending transaction belongs to a different session.",
        );
      return yield* replayPendingTransaction({
        continuation,
        rootSession,
        operations,
        procedureDependencies,
        ...optionalProperty("moveDamageDeployment", moveDamageRoute.deployment),
        ...optionalProperty("statBlockCatalog", statBlockCatalog),
      });
    }
    if (continuation.pendingReplay !== null)
      return yield* Result.fail(
        "Saved Battle has orphaned transaction inputs.",
      );
    if (settledStateIssue(session) !== undefined)
      return yield* Result.fail(UNSETTLED_BATTLE_REQUIRES_TRANSACTION);
    return { session, transaction: null };
  });
}

/** The implementation that the saved Move began with. Nothing else can name one. */
function savedMoveDamageImplementation({
  pendingReplay,
}: BattleRuntimeContinuation): Result.Result<string | undefined, string> {
  const [root, ...later] = pendingReplay?.operations ?? [];
  const misplaced =
    later.some(namesMoveDamageImplementation) ||
    (root !== undefined &&
      namesMoveDamageImplementation(root) &&
      !beginsOrdinaryMove(root));
  return misplaced
    ? Result.fail(
        "Only the operation that begins a Move can name its damage implementation.",
      )
    : Result.succeed(root?.moveDamageImplementationId);
}

const namesMoveDamageImplementation = (
  operation: PendingTransactionOperation,
): boolean => operation.moveDamageImplementationId !== undefined;

const beginsOrdinaryMove = (operation: PendingTransactionOperation): boolean =>
  operation.kind === "ordinarySubject" && isOrdinaryMove(operation.subject);

function restoredProcedureRoute(
  session: BattleRuntimeSession,
  replay: BattleRuntimeContinuation["pendingReplay"],
  dependencies: BattleProcedureDependencies,
): Result.Result<BattleProcedureRoute | undefined, string> {
  const checkpoint = currentInterruptCheckpoint(session.state);
  if (checkpoint?.activeInterrupt?.procedureRouteId === undefined)
    return Result.succeed(undefined);
  const active = checkpoint.activeInterrupt;
  const selection = replay?.operations.find(
    (operation) => operation.procedureSelection?.id === active.procedureRouteId,
  )?.procedureSelection;
  if (
    selection === undefined ||
    !sameBattleSubject(selection.subject, active.subject)
  )
    return Result.fail(
      "The selected procedure has no matching accepted release.",
    );
  return Result.map(
    selectedProcedureResolver(dependencies, selection.implementationId),
    (resolve) => ({
      ...selection,
      checkpoint: interruptCheckpointIdentity(checkpoint),
      resolve,
    }),
  );
}

function selectedProcedureResolver(
  dependencies: BattleProcedureDependencies,
  implementationId: string,
): Result.Result<BattleProcedureRoute["resolve"], string> {
  const resolve = dependencies.get(implementationId);
  return resolve === undefined
    ? Result.fail("The selected procedure dependency is unavailable.")
    : Result.succeed(resolve);
}

function restorePendingReplayRoot(
  replay: BattleRuntimeContinuation["pendingReplay"],
  sessions: readonly BattleRuntimeSession[],
  session: BattleRuntimeSession,
): Result.Result<PendingTransactionReplay<BattleRuntimeSession>, string> {
  if (replay == null || replay.operations.length === 0)
    return Result.fail(
      "Saved pending Battle transaction has no owning inputs.",
    );
  const rootSession = sessions[replay.rootSession];
  if (
    rootSession === undefined ||
    rootSession.state.battleId !== session.state.battleId
  )
    return Result.fail(
      "Saved pending Battle transaction predecessor is absent.",
    );
  if (settledStateIssue(rootSession) !== undefined)
    return Result.fail(
      "Saved pending Battle transaction did not start at a settled point.",
    );
  return Result.succeed({ rootSession, operations: replay.operations });
}

function replayPendingTransaction(input: {
  readonly moveDamageDeployment?: MoveDamageDeployment;
  readonly procedureDependencies: BattleProcedureDependencies;
  readonly continuation: BattleRuntimeContinuation;
  readonly rootSession: BattleRuntimeSession;
  readonly operations: ReadonlyNonEmptyArray<PendingTransactionOperation>;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}): Result.Result<
  {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction;
  },
  string
> {
  let session = input.rootSession;
  let transaction: BattlePendingTransaction | null = null;
  const catalog = optionalProperty("statBlockCatalog", input.statBlockCatalog);
  for (const operation of input.operations) {
    const step: BattleRuntimeTransactionResult =
      operation.kind === "creatureFalls"
        ? settleCreatureFallsRuntimeTransaction({
            ...operation,
            session,
            transaction,
            ...catalog,
          })
        : replaySelectedProcedureOperation(
            {
              operation,
              session,
              transaction,
              ...catalog,
              ...optionalProperty(
                "moveDamageDeployment",
                input.moveDamageDeployment,
              ),
            },
            input.procedureDependencies,
          );
    if (step.tag !== "needsHoles")
      return Result.fail(
        "Saved pending Battle transaction does not replay to an input frontier.",
      );
    session = step.resolution.session;
    transaction = step.transaction;
  }
  if (transaction === null)
    return Result.fail(
      "Saved pending Battle transaction has no owning inputs.",
    );
  const retained = retainBattleRuntimeContinuation(session, transaction);
  if (
    Result.isFailure(retained) ||
    transactionReplayValueKey(retained.success) !==
      transactionReplayValueKey(input.continuation)
  )
    return Result.fail(
      "Saved pending Battle transaction differs from its replayed predecessor.",
    );
  return Result.succeed({ session, transaction });
}

function replaySelectedProcedureOperation(
  input: SubmittedOperation & {
    readonly operation: PendingTransactionOperation;
  },
  dependencies: BattleProcedureDependencies,
): BattleRuntimeTransactionResult {
  const selection = input.operation.procedureSelection;
  if (selection === undefined)
    return settleTransactionOperation({ ...input, isReplay: true });
  const resolver = selectedProcedureResolver(
    dependencies,
    selection.implementationId,
  );
  if (Result.isFailure(resolver))
    return transactionDefectResult(
      invalidTransactionResolution(input.session, resolver.failure),
      { tag: "foreignTransaction" },
    );
  return settleSelectedProcedureOperation(
    { ...input, isReplay: true },
    { ...selection, resolve: resolver.success },
  );
}

export type BattleRuntimeTransactionOperation =
  | {
      readonly kind: "ordinarySubject";
      readonly subject: BattleSubject;
      /** Only fills submitted by this operation; prior fills stay in the transaction. */
      readonly fills: readonly BattleFill[];
    }
  | {
      readonly kind: "interruptDecision";
      readonly fill: Extract<
        BattleFill,
        { readonly kind: "interruptDecision" }
      >;
    };

export type BattleRuntimeTransactionOperationAdmissionIssue =
  | { readonly tag: "foreignTransaction" }
  | { readonly tag: "interruptRequiresPendingTransaction" }
  | {
      readonly tag: "interruptDecisionRequiresInterruptFrontier";
      readonly pendingSubject: BattleSubject;
    }
  | {
      readonly tag: "ordinarySubjectRequiresOrdinaryFrontier";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "repeatedReadyTrigger";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "readyTriggerOverlayRequiresInterruptFrontier";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "differentPendingSubject";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    };

export type BattleRuntimeTransactionOperationAdmission =
  | {
      readonly tag: "admitted";
      readonly operation: BattleRuntimeTransactionOperation;
    }
  | {
      readonly tag: "rejected";
      readonly issue: BattleRuntimeTransactionOperationAdmissionIssue;
    };

/**
 * Admit a typed operation against the runtime-owned transaction layer. MCP and
 * other callers use this result for diagnostics; settlement repeats the same
 * pure admission before executing the operation.
 */
export function admitBattleRuntimeTransactionOperation(input: {
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
}): BattleRuntimeTransactionOperationAdmission {
  if (input.transaction === null) {
    return input.operation.kind === "interruptDecision"
      ? {
          tag: "rejected",
          issue: { tag: "interruptRequiresPendingTransaction" },
        }
      : { tag: "admitted", operation: input.operation };
  }
  const pendingLookup = lookupBattleRuntimeTransaction(input.transaction);
  if (Option.isNone(pendingLookup)) {
    return {
      tag: "rejected",
      issue: { tag: "foreignTransaction" },
    };
  }
  const pending = pendingLookup.value;
  const interruptFrontier = pending.frontier.kind === "interruptDecision";
  return Match.value(input.operation).pipe(
    Match.when(
      { kind: "interruptDecision" },
      (operation): BattleRuntimeTransactionOperationAdmission =>
        interruptFrontier
          ? { tag: "admitted", operation }
          : {
              tag: "rejected",
              issue: {
                tag: "interruptDecisionRequiresInterruptFrontier",
                pendingSubject: pending.subject,
              },
            },
    ),
    Match.when(
      { kind: "ordinarySubject" },
      (operation): BattleRuntimeTransactionOperationAdmission => {
        if (sameBattleSubject(pending.subject, operation.subject)) {
          return isBattleReadyTriggerReportSubject(operation.subject)
            ? {
                tag: "rejected" as const,
                issue: {
                  tag: "repeatedReadyTrigger" as const,
                  pendingSubject: pending.subject,
                  requestedSubject: operation.subject,
                },
              }
            : interruptFrontier
              ? {
                  tag: "rejected" as const,
                  issue: {
                    tag: "ordinarySubjectRequiresOrdinaryFrontier" as const,
                    pendingSubject: pending.subject,
                    requestedSubject: operation.subject,
                  },
                }
              : { tag: "admitted" as const, operation };
        }
        if (isBattleReadyTriggerReportSubject(operation.subject)) {
          return interruptFrontier
            ? { tag: "admitted" as const, operation }
            : {
                tag: "rejected" as const,
                issue: {
                  tag: "readyTriggerOverlayRequiresInterruptFrontier" as const,
                  pendingSubject: pending.subject,
                  requestedSubject: operation.subject,
                },
              };
        }
        return interruptFrontier
          ? {
              tag: "rejected" as const,
              issue: {
                tag: "ordinarySubjectRequiresOrdinaryFrontier" as const,
                pendingSubject: pending.subject,
                requestedSubject: operation.subject,
              },
            }
          : {
              tag: "rejected" as const,
              issue: {
                tag: "differentPendingSubject" as const,
                pendingSubject: pending.subject,
                requestedSubject: operation.subject,
              },
            };
      },
    ),
    Match.exhaustive,
  );
}

export type BattleRuntimeTransactionDefect =
  | { readonly tag: "selectedProcedureDependencyUnavailable" }
  | {
      readonly tag: "emptyActsAtSettledPoint";
    }
  | {
      readonly tag: "mechanicalFrontierProjection";
      readonly issue: BattleMechanicalFrontierIssue;
    }
  | {
      readonly tag: "unsettledInterruptStack";
      readonly depth: BattleReplayStackDepth;
    }
  | {
      readonly tag: "unsettledSubjectContinuation";
    }
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "transactionSessionMismatch";
    }
  | {
      readonly tag: "interruptFrontierMissingCheckpoint";
    }
  | {
      readonly tag: "ordinaryFrontierMissingAncestor";
      readonly frontierSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    };

export type BattleRuntimeTransactionResult =
  | {
      readonly tag: "invalid";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        { readonly tag: "invalid" }
      >;
      readonly transaction: BattlePendingTransaction | null;
    }
  | {
      readonly tag: "needsHoles";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        { readonly tag: "needsHoles" }
      >;
      readonly transaction: BattlePendingTransaction;
      readonly frontier: BattleMechanicalFrontier;
    }
  | {
      readonly tag: "settled";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        { readonly tag: "resolved" }
      >;
      readonly session: BattleRuntimeSession;
      readonly acts: ReadonlyNonEmptyArray<
        ReturnType<typeof discoverBattleActs>[number]
      >;
    }
  | {
      readonly tag: "defect";
      readonly resolution: BattleRuntimeResolutionResult;
      readonly issue: BattleRuntimeTransactionDefect;
    };

type RefreshParentFrontierOutcome =
  | { readonly tag: "closed" }
  | {
      readonly tag: "ownerRetained";
      readonly result: BattleRuntimeTransactionResult;
    }
  | {
      readonly tag: "ownerClosedContinueUnwind";
      readonly nextTransaction: BattlePendingTransactionData | null;
    }
  | {
      readonly tag: "nestedCheckpointOpened";
      readonly result: BattleRuntimeTransactionResult;
    };

type NeedsHolesResolution = Extract<
  BattleRuntimeResolutionResult,
  { readonly tag: "needsHoles" }
>;
type InvalidResolution = Extract<
  BattleRuntimeResolutionResult,
  { readonly tag: "invalid" }
>;
type ResolvedResolution = Extract<
  BattleRuntimeResolutionResult,
  { readonly tag: "resolved" }
>;

/**
 * Return only the current replay layer. A token that did not come from this
 * runtime is rejected rather than being structurally inspected.
 */
export function battlePendingTransactionView(
  transaction: BattlePendingTransaction,
): Option.Option<BattlePendingTransactionView> {
  return Option.map(
    lookupBattleRuntimeTransaction(transaction),
    transactionView,
  );
}

/**
 * Validate and project a transaction for the exact runtime session that will
 * be stored with its next frontier. Callers cannot inspect or reconstruct
 * the transaction's parent.
 */
export function battlePendingTransactionViewForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
): BattlePendingTransactionSessionView {
  const data = lookupBattleRuntimeTransaction(transaction);
  if (Option.isNone(data)) return { tag: "foreignTransaction" };
  const transactionData = data.value;
  return transactionData.currentSession === session
    ? {
        tag: "valid",
        view: transactionView(transactionData),
      }
    : { tag: "transactionSessionMismatch" };
}

/** Resolve operation ownership from the current layer's original replay state. */
export function battlePendingTransactionReplaySessionForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
):
  | { readonly tag: "valid"; readonly replaySession: BattleRuntimeSession }
  | { readonly tag: "foreignTransaction" }
  | { readonly tag: "transactionSessionMismatch" } {
  const data = lookupBattleRuntimeTransaction(transaction);
  if (Option.isNone(data)) return { tag: "foreignTransaction" };
  return data.value.currentSession === session
    ? { tag: "valid", replaySession: data.value.baseSession }
    : { tag: "transactionSessionMismatch" };
}

type BattlePendingTransactionPrivateReplayContext = Omit<
  BattlePendingTransactionData,
  keyof BattlePendingTransactionView | "transaction"
>;

export type BattlePendingTransactionReplayContextCompatibility =
  | { readonly tag: "compatible" }
  | {
      readonly tag: "foreignTransaction" | "transactionSessionMismatch";
      readonly side: "left" | "right";
    }
  | {
      readonly tag: "incompatible";
      readonly field:
        | keyof BattlePendingTransactionPrivateReplayContext
        | "pendingReplay";
    };

function sameReplayInputs(
  left: readonly unknown[],
  right: readonly unknown[],
): boolean {
  return (
    transactionReplayValueKey(left) === transactionReplayValueKey(right) &&
    transactionReplayValueKey(retainContinuationAttackRollSources(left)) ===
      transactionReplayValueKey(retainContinuationAttackRollSources(right))
  );
}

function sameOwnedPendingReplay(
  left: PendingTransactionReplay<BattleRuntimeSession> | undefined,
  right: PendingTransactionReplay<BattleRuntimeSession> | undefined,
): boolean {
  return (
    left === right ||
    (left !== undefined &&
      right !== undefined &&
      left.rootSession === right.rootSession &&
      sameReplayInputs(left.operations, right.operations))
  );
}

const privateReplayContextComparators = {
  baseSession: (left, right) =>
    left.baseSession === right.baseSession ? null : "baseSession",
  currentSession: (left, right) =>
    left.currentSession === right.currentSession ? null : "currentSession",
  completion: (left, right) => {
    const completion = left.completion;
    const same = Match.value(completion).pipe(
      Match.when(
        { kind: "standaloneClose" },
        () => right.completion.kind === "standaloneClose",
      ),
      Match.when(
        { kind: "replaySubject" },
        (owned) =>
          right.completion.kind === "replaySubject" &&
          owned.parent === right.completion.parent,
      ),
      Match.when(
        { kind: "refreshParentFrontier" },
        (owned) =>
          right.completion.kind === "refreshParentFrontier" &&
          owned.parent === right.completion.parent,
      ),
      Match.exhaustive,
    );
    return same ? null : "completion";
  },
  checkpointOwnership: (left, right) => {
    const same = Match.value(left.checkpointOwnership).pipe(
      Match.when(
        { tag: "ordinaryFrontier" },
        () => right.checkpointOwnership.tag === "ordinaryFrontier",
      ),
      Match.when({ tag: "interruptFrontier" }, (owned) => {
        const other = right.checkpointOwnership;
        return (
          other.tag === "interruptFrontier" &&
          owned.checkpoint === other.checkpoint &&
          owned.ancestors.length === other.ancestors.length &&
          owned.ancestors.every(
            (identity, index) => identity === other.ancestors[index],
          )
        );
      }),
      Match.exhaustive,
    );
    return same ? null : "checkpointOwnership";
  },
} satisfies {
  readonly [Field in keyof BattlePendingTransactionPrivateReplayContext]: (
    left: BattlePendingTransactionPrivateReplayContext,
    right: BattlePendingTransactionPrivateReplayContext,
  ) => keyof BattlePendingTransactionPrivateReplayContext | null;
};

/**
 * Compare only private replay ownership after validating each token/session pair.
 * Callers must separately compare the complete public views and adapter evidence.
 * Compatibility neither transfers token authority nor establishes future equality.
 */
export function battlePendingTransactionReplayContextCompatibility(input: {
  readonly left: {
    readonly transaction: BattlePendingTransaction;
    readonly session: BattleRuntimeSession;
  };
  readonly right: {
    readonly transaction: BattlePendingTransaction;
    readonly session: BattleRuntimeSession;
  };
}): BattlePendingTransactionReplayContextCompatibility {
  const left = lookupBattleRuntimeTransaction(input.left.transaction);
  if (Option.isNone(left)) return { tag: "foreignTransaction", side: "left" };
  const right = lookupBattleRuntimeTransaction(input.right.transaction);
  if (Option.isNone(right)) return { tag: "foreignTransaction", side: "right" };
  if (left.value.currentSession !== input.left.session)
    return { tag: "transactionSessionMismatch", side: "left" };
  if (right.value.currentSession !== input.right.session)
    return { tag: "transactionSessionMismatch", side: "right" };
  for (const compare of Object.values(privateReplayContextComparators)) {
    const field = compare(left.value, right.value);
    if (field !== null) return { tag: "incompatible", field };
  }
  if (
    !sameOwnedPendingReplay(
      pendingTransactionReplay.get(input.left.transaction),
      pendingTransactionReplay.get(input.right.transaction),
    )
  )
    return { tag: "incompatible", field: "pendingReplay" };
  return { tag: "compatible" };
}

/**
 * Project the current transaction layer through the runtime-owned checkpoint
 * envelope.  Ordinary holes are retained by the opaque token rather than
 * inferred from reducer state, which intentionally has no ordinary pending
 * continuation field.  Interrupt decisions still come from the canonical
 * reducer frontier because the token does not expose authored choices.
 */
export function battlePendingTransactionEnvelopeForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
): BattlePendingTransactionEnvelopeSessionView {
  const data = lookupBattleRuntimeTransaction(transaction);
  if (Option.isNone(data)) return { tag: "foreignTransaction" };
  const transactionData = data.value;
  if (transactionData.currentSession !== session) {
    return { tag: "transactionSessionMismatch" };
  }
  return Match.value(transactionData.frontier).pipe(
    Match.when({ kind: "interruptDecision" }, () => ({
      tag: "valid" as const,
      envelope: currentBattleCheckpointFrontierEnvelope(session),
    })),
    Match.when({ kind: "ordinaryHoles" }, (frontier) => ({
      tag: "valid" as const,
      envelope: {
        checkpoint: snapshotBattle(session.state),
        frontier: {
          kind: "holes" as const,
          replaySubject: transactionData.subject,
          holes: frontier.holes,
          pendingProcedure: frontier.pendingProcedure,
          continuation: frontier.continuation,
        },
      },
    })),
    Match.exhaustive,
  );
}

function lookupBattleRuntimeTransaction(
  transaction: BattlePendingTransaction,
): Option.Option<BattlePendingTransactionData> {
  return Option.fromNullishOr(battlePendingTransactionData.get(transaction));
}

function createBattlePendingTransaction(input: {
  readonly baseSession: BattleRuntimeSession;
  readonly currentSession: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: BattlePendingTransactionFrontier;
  readonly completion: BattlePendingTransactionCompletion;
}): BattlePendingTransactionBuildResult {
  const checkpointOwnership = checkpointOwnershipFor({
    session: input.currentSession,
    frontier: input.frontier,
  });
  return Result.map(checkpointOwnership, (checkpointOwnership) => {
    // The private brand is intentionally created only here; the WeakMap is the
    // runtime check that rejects tokens from another transaction owner.
    const transaction = BattlePendingTransactionToken.create();
    const data: BattlePendingTransactionData = {
      transaction,
      baseSession: input.baseSession,
      currentSession: input.currentSession,
      subject: ownedFrozenClone(input.subject),
      fills: cloneOwnedReplayInputs(input.fills),
      frontier: ownedFrozenClone(input.frontier),
      checkpointOwnership,
      completion: input.completion,
    };
    battlePendingTransactionData.set(transaction, data);
    return { transaction, data };
  });
}

function checkpointOwnershipFor(input: {
  readonly session: BattleRuntimeSession;
  readonly frontier: BattlePendingTransactionFrontier;
}): Result.Result<
  BattlePendingTransactionCheckpointOwnership,
  BattleRuntimeTransactionDefect
> {
  const owner = currentInterruptCheckpoint(input.session.state);
  if (owner === null) {
    return input.frontier.kind === "interruptDecision"
      ? Result.fail({ tag: "interruptFrontierMissingCheckpoint" as const })
      : Result.succeed({ tag: "ordinaryFrontier" as const });
  }
  const checkpoints = input.session.state.interruptStack.flatMap((frame) =>
    frame.kind === "interruptCheckpoint" ? [frame.frame] : [],
  );
  return Result.succeed({
    tag: "interruptFrontier" as const,
    checkpoint: interruptCheckpointIdentity(owner),
    ancestors: Object.freeze(
      checkpoints
        .slice(0, -1)
        .map((checkpoint) => interruptCheckpointIdentity(checkpoint)),
    ),
  });
}

function transactionView(
  data: BattlePendingTransactionData,
): BattlePendingTransactionView {
  return Object.freeze({
    subject: data.subject,
    fills: data.fills,
    frontier: data.frontier,
  });
}

function ownedFrozenClone<T>(value: T): T {
  return deepFreeze(structuredClone(value));
}

function cloneOwnedReplayInputs<T>(inputs: T): T {
  const owned = ownedFrozenClone({
    inputs,
    attackRollTableSources: retainContinuationAttackRollSources([inputs]),
  });
  for (const source of owned.attackRollTableSources)
    retainAdmittedTableSource(source.roll, source.source);
  return owned.inputs;
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (!isDeepFreezable(value)) return value;
  if (seen.has(value)) return value;
  seen.add(value);
  Object.freeze(value);
  freezeOwnProperties(value, seen);
  return value;
}

function isDeepFreezable(value: unknown): value is object {
  return (
    value !== null && (typeof value === "object" || typeof value === "function")
  );
}

function freezeOwnProperties(value: object, seen: WeakSet<object>): void {
  for (const key of Reflect.ownKeys(value)) {
    deepFreeze(Object.getOwnPropertyDescriptor(value, key)?.value, seen);
  }
}

function completionForSubject(
  subject: BattleSubject,
  parent: BattlePendingTransactionData | null,
): BattlePendingTransactionCompletion {
  const opensIndependentInterrupt =
    isBattleReadyTriggerReportSubject(subject) ||
    (subject.tag === "runtimeCommand" &&
      subject.command === "resolveGrantedFlightEnd");
  if (!opensIndependentInterrupt) return { kind: "replaySubject", parent };
  return parent === null
    ? { kind: "standaloneClose", parent: null }
    : { kind: "refreshParentFrontier", parent };
}

function rememberPendingTransactionStep(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly procedureSelection?: BattleProcedureSelection;
    readonly moveDamageRoute: MoveDamageRoute;
  },
  operation: PendingTransactionOperation,
  result: BattleRuntimeTransactionResult,
): BattleRuntimeTransactionResult {
  if (result.tag !== "needsHoles" && result.tag !== "invalid") return result;
  const next = result.transaction;
  if (
    next === null ||
    next === input.transaction ||
    pendingTransactionReplay.has(next)
  )
    return result;
  const replay = appendPendingReplayOperation(
    input.session,
    input.transaction,
    {
      ...operation,
      ...optionalProperty("procedureSelection", input.procedureSelection),
      ...optionalProperty(
        "moveDamageImplementationId",
        moveDamageImplementationToSave(input),
      ),
    },
  );
  if (replay !== undefined) pendingTransactionReplay.set(next, replay);
  return result;
}

/** Only the operation that begins the Move names its implementation. */
function moveDamageImplementationToSave({
  transaction,
  moveDamageRoute,
}: Pick<OperationToResolve, "transaction" | "moveDamageRoute">):
  | string
  | undefined {
  return transaction === null
    ? moveDamageRoute.selected?.implementationId
    : undefined;
}

function appendPendingReplayOperation(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction | null,
  operation: PendingTransactionOperation,
): PendingTransactionReplay<BattleRuntimeSession> | undefined {
  const previous =
    transaction === null
      ? undefined
      : pendingTransactionReplay.get(transaction);
  if (transaction !== null && previous === undefined) return undefined;
  const owned = cloneOwnedReplayInputs(operation);
  const operations: ReadonlyNonEmptyArray<PendingTransactionOperation> =
    previous === undefined ? [owned] : [...previous.operations, owned];
  return {
    rootSession: previous?.rootSession ?? session,
    operations: Object.freeze(operations),
  };
}

type CoreWaitAuthority = { currentToken: BattlePendingTransaction | null };

type CoreActivation = {
  readonly route: BattleProcedureRoute;
  readonly control: BoundCorePause;
  readonly parent: CoreActivation | null;
};

type CoreWaitOwner = {
  readonly authority: CoreWaitAuthority;
  readonly top: CoreActivation;
};

type PendingProcedureRoute = {
  readonly route: BattleProcedureRoute;
  readonly authority?: CoreWaitAuthority;
  readonly coreWait?: CoreWaitOwner;
};

const pendingProcedureRoutes = new WeakMap<
  BattlePendingTransaction,
  PendingProcedureRoute
>();

/** Isolated #1349 entry: choose the procedure before native child admission. */
export function settleBattleRuntimeTransactionWithProcedure(
  input: Parameters<typeof settleBattleRuntimeTransaction>[0] & {
    readonly procedure: Pick<
      BattleProcedureRoute,
      "implementationId" | "subject" | "resolve"
    >;
  },
): BattleRuntimeTransactionResult {
  return settleSelectedProcedureOperation(input, {
    ...input.procedure,
    id: randomUUID(),
  });
}

function settleSelectedProcedureOperation(
  input: SubmittedOperation,
  selected: BattleProcedureSelection & Pick<BattleProcedureRoute, "resolve">,
): BattleRuntimeTransactionResult {
  const checkpoint = currentInterruptCheckpoint(input.session.state);
  if (
    input.transaction === null ||
    input.operation.kind !== "interruptDecision" ||
    checkpoint === null
  )
    return transactionDefectResult(
      invalidTransactionResolution(
        input.session,
        "A pending release decision is required.",
      ),
      { tag: "foreignTransaction" },
    );
  let called = false;
  const procedureRoute: BattleProcedureRoute = {
    ...selected,
    checkpoint: interruptCheckpointIdentity(checkpoint),
    resolve: (admitted) => {
      called = true;
      return selected.resolve(admitted);
    },
  };
  const procedureSelection: BattleProcedureSelection = {
    id: selected.id,
    implementationId: selected.implementationId,
    subject: selected.subject,
  };
  const result = settleTransactionOperation({
    ...input,
    procedureRoute,
    procedureSelection,
  });
  if (!called && result.tag !== "defect")
    return transactionDefectResult(
      invalidTransactionResolution(
        input.session,
        "The offered child did not select the candidate procedure.",
      ),
      { tag: "foreignTransaction" },
    );
  return result;
}

export function settleBattleRuntimeTransaction(input: {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  readonly moveDamageDeployment?: MoveDamageDeployment;
  readonly interruptProcedureDeployment?: BattleInterruptProcedureDeployment;
}): BattleRuntimeTransactionResult {
  return settleTransactionOperation(input);
}

// Isolated #1349 trial. This owner carries protocol identity, never spell payment.
export class BattleRuntimeInvocation {
  private readonly invocationBrand = true;
  private constructor() {}
  static create(): BattleRuntimeInvocation {
    return new BattleRuntimeInvocation();
  }
}
type InvocationData = {
  readonly subject: BattleSubject;
  currentSession: BattleRuntimeSession;
  currentTransaction: BattlePendingTransaction;
  closed: boolean;
};
const battleRuntimeInvocations = new WeakMap<
  BattleRuntimeInvocation,
  InvocationData
>();
export type BattleRuntimeInvocationResult =
  | BattleRuntimeTransactionResult
  | {
      readonly tag: "returnedToInvocation";
      readonly invocation: BattleRuntimeInvocation;
      readonly session: BattleRuntimeSession;
    };

export function openBattleRuntimeInvocation(
  input: Parameters<typeof settleBoundBattleRuntimeResolution>[0],
):
  | BattleRuntimeTransactionResult
  | (Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }> & {
      readonly invocation: BattleRuntimeInvocation;
    }) {
  if (input.transaction !== null || input.operation.kind !== "ordinarySubject")
    return transactionDefectResult(input.resolution, {
      tag: "foreignTransaction",
    });
  const subject = ownedFrozenClone(input.operation.subject);
  const result = settleBoundBattleRuntimeResolution(input);
  if (result.tag !== "needsHoles") return result;
  const invocation = BattleRuntimeInvocation.create();
  battleRuntimeInvocations.set(invocation, {
    subject,
    currentSession: result.resolution.session,
    currentTransaction: result.transaction,
    closed: false,
  });
  return { ...result, invocation };
}

export function stepBattleRuntimeInvocation(
  input: Parameters<typeof settleBattleRuntimeTransaction>[0] & {
    readonly invocation: BattleRuntimeInvocation;
  },
): BattleRuntimeInvocationResult {
  const owner = battleRuntimeInvocations.get(input.invocation);
  if (
    !owner ||
    owner.closed ||
    owner.currentSession !== input.session ||
    owner.currentTransaction !== input.transaction
  )
    return transactionDefectResult(
      invalidTransactionResolution(
        input.session,
        "Foreign or completed invocation owner.",
      ),
      { tag: "foreignTransaction" },
    );
  const result = settleTransactionOperation(input, {
    owner,
    invocation: input.invocation,
  });
  if (result.tag === "needsHoles") {
    owner.currentSession = result.resolution.session;
    owner.currentTransaction = result.transaction;
  }
  return result;
}

type InvocationReturnOwner = {
  readonly owner: InvocationData;
  readonly invocation: BattleRuntimeInvocation;
};
function settleTransactionOperation(
  input: SubmittedOperation,
): BattleRuntimeTransactionResult;
function settleTransactionOperation(
  input: SubmittedOperation,
  invocation: InvocationReturnOwner,
): BattleRuntimeInvocationResult;
function settleTransactionOperation(
  input: SubmittedOperation,
  invocation?: InvocationReturnOwner,
): BattleRuntimeInvocationResult {
  const pendingRoute =
    input.transaction === null
      ? undefined
      : pendingProcedureRoutes.get(input.transaction);
  const coreWait = pendingRoute?.coreWait;
  const admission = admitTransactionOperationForSettlement(input);
  if (Result.isFailure(admission)) return admission.failure;
  const { operation, pendingData } = admission.success;
  const selected = settlementProcedureDependencies(input, operation);
  if (Result.isFailure(selected))
    return transactionDefectResult(
      invalidTransactionResolution(input.session, selected.failure),
      { tag: "selectedProcedureDependencyUnavailable" },
    );
  const { moveDamageRoute, interruptRoute } = selected.success;
  if (
    !selectedCoreChildCanBegin(coreWait, input.procedureRoute ?? interruptRoute)
  ) {
    return selectedCoreWaitDefect(
      input.session,
      "A second selected procedure cannot begin outside the waiting Core call's native response and deployment.",
    );
  }
  const routedInput = transactionOperationWithProcedureRoute(
    input,
    pendingRoute,
    interruptRoute,
  );
  return settleAdmittedOperation(
    {
      ...routedInput,
      pendingData,
      moveDamageRoute,
    },
    operation,
    invocation,
    coreWait,
  );
}

function settlementProcedureDependencies(
  input: SubmittedOperation,
  operation: BattleRuntimeTransactionOperation,
) {
  return Result.gen(function* () {
    const moveDamageRoute = yield* MoveDamageRoute.bind(
      moveDamageImplementationFor(input, operation),
      input.moveDamageDeployment?.dependencies,
    );
    const interruptRoute = yield* selectInterruptProcedure(input, operation);
    return { moveDamageRoute, interruptRoute };
  });
}

/** Chosen as a Move begins, and from then on read from what began the transaction. */
function moveDamageImplementationFor(
  input: SubmittedOperation,
  operation: BattleRuntimeTransactionOperation,
): string | undefined {
  if (input.transaction !== null)
    return pinnedMoveDamageImplementation(input.transaction);
  return beginsOrdinaryMove(operation)
    ? input.moveDamageDeployment?.implementationId
    : undefined;
}

function pinnedMoveDamageImplementation(
  transaction: BattlePendingTransaction | null,
): string | undefined {
  return transaction === null
    ? undefined
    : pendingTransactionReplay.get(transaction)?.operations[0]
        .moveDamageImplementationId;
}

type DeferredCoreReturn = Extract<
  BattleOperationEvaluation,
  { readonly kind: "deferredCoreReturn" }
>;

function settleAdmittedOperation(
  input: OperationToResolve,
  operation: BattleRuntimeTransactionOperation,
  invocation: InvocationReturnOwner | undefined,
  coreWait: CoreWaitOwner | undefined,
): BattleRuntimeInvocationResult {
  const evaluated = resolveOperation({ ...input, operation });
  return evaluated.kind === "deferredCoreReturn"
    ? settleDeferredCoreReturn(
        input,
        operation,
        invocation,
        coreWait,
        evaluated,
      )
    : settleOperationEvaluation(
        input,
        operation,
        evaluated,
        invocation,
        coreWait,
      );
}

function settleOperationEvaluation(
  input: OperationToResolve,
  operation: BattleRuntimeTransactionOperation,
  evaluated: Exclude<BattleOperationEvaluation, DeferredCoreReturn>,
  invocation: InvocationReturnOwner | undefined,
  coreWait?: CoreWaitOwner,
  claimed?: CoreWaitAuthority,
): BattleRuntimeInvocationResult {
  const resolution = rebaseResolutionToSession(
    evaluated.resolution,
    input.session,
  );
  if (
    invocation &&
    resolution.tag === "resolved" &&
    resolution.session.state.interruptStack.length === 0
  )
    return settleInvocationReturn(resolution, invocation);
  const result = rememberPendingTransactionStep(
    input,
    operation,
    settleValidatedBattleRuntimeResolution({
      ...input,
      resolution,
      ...optionalProperty("coreActivation", coreWait?.top),
    }),
  );
  return rememberPendingProcedureRoute(
    input,
    result,
    coreWait,
    evaluated.kind === "corePause" ? evaluated.control : undefined,
    claimed,
  );
}

function settleDeferredCoreReturn(
  input: OperationToResolve,
  operation: BattleRuntimeTransactionOperation,
  invocation: InvocationReturnOwner | undefined,
  coreWait: CoreWaitOwner | undefined,
  evaluated: DeferredCoreReturn,
): BattleRuntimeInvocationResult {
  const { session } = input;
  const claim = claimDeferredCoreReturn(input, coreWait, evaluated);
  if (Result.isFailure(claim)) return claim.failure;
  const { retry, authority, top } = claim.success;
  try {
    const { completed, last } = resumeSelectedCoreCalls(
      input,
      operation.kind,
      top,
      evaluated,
    );
    if (completed.resolution.tag === "invalid")
      return coreSettlementDefect(retry, completed.resolution.message);
    const waiting =
      last.parent === null ? undefined : { authority, top: last.parent };
    const result = settleOperationEvaluation(
      { ...input, procedureRoute: last.route },
      operation,
      completed,
      invocation,
      waiting,
      authority,
    );
    return coreSettlementResult(retry, result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return coreSettlementDefect(
      retry,
      `Selected Core settlement failed: ${message}`,
    );
  }
}

function claimDeferredCoreReturn(
  { session, transaction }: Pick<OperationToResolve, "session" | "transaction">,
  waiting: CoreWaitOwner | undefined,
  evaluated: DeferredCoreReturn,
): Result.Result<
  CoreWaitOwner & { readonly retry: CoreRetryFrontier },
  BattleRuntimeTransactionResult
> {
  if (
    transaction === null ||
    waiting?.authority.currentToken !== transaction ||
    !coreReturnMatchesActivation(waiting.top, evaluated)
  )
    return Result.fail(
      selectedCoreWaitDefect(
        session,
        "The pending selected Core call could not return.",
      ),
    );
  const pending = battlePendingTransactionEnvelopeForSession(
    transaction,
    session,
  );
  if (pending.tag !== "valid")
    return Result.fail(
      selectedCoreWaitDefect(
        session,
        "The selected Core call has no admitted frontier.",
      ),
    );
  waiting.authority.currentToken = null;
  return Result.succeed({
    ...waiting,
    retry: { session, envelope: pending.envelope },
  });
}

function coreReturnMatchesActivation(
  activation: CoreActivation,
  evaluated: DeferredCoreReturn,
): boolean {
  const state = evaluated.nativeResult.state;
  return (
    activation.control.binding === evaluated.binding &&
    matchesCoreWaitOuter(
      currentInterruptCheckpoint(state),
      evaluated.binding,
    ) &&
    coreActivationsMatch(state, activation.parent)
  );
}

function resumeSelectedCoreCalls(
  {
    session,
    moveDamageRoute,
  }: Pick<OperationToResolve, "session" | "moveDamageRoute">,
  kind: BattleRuntimeTransactionOperation["kind"],
  activation: CoreActivation,
  returned: DeferredCoreReturn,
): {
  completed: Exclude<BattleOperationEvaluation, DeferredCoreReturn>;
  last: CoreActivation;
} {
  let last = activation;
  let next = returned;
  for (;;) {
    const completed = evaluateCompletedSelectedCoreCall({
      session,
      result: last.control.pause.resume(next.nativeResult, next.attackHit),
      route: procedureRouteWithCoreWait(last.route, last.parent),
      moveDamageRoute,
      checkpointMode: kind === "interruptDecision" ? "interrupt" : "ordinary",
    });
    if (completed.kind !== "deferredCoreReturn") return { completed, last };
    if (
      last.parent === null ||
      !coreReturnMatchesActivation(last.parent, completed)
    )
      throw new Error(
        "The native return does not match the waiting Core parent.",
      );
    last = last.parent;
    next = completed;
  }
}

type CoreRetryFrontier = Pick<InvalidResolution, "session" | "envelope">;

function coreSettlementResult(
  retry: CoreRetryFrontier,
  result: BattleRuntimeInvocationResult,
): BattleRuntimeInvocationResult {
  if (result.tag === "defect")
    return coreSettlementDefect(
      retry,
      "The selected Core return failed final settlement.",
      result.issue,
    );
  if (result.tag === "invalid")
    return coreSettlementDefect(retry, result.resolution.message);
  return result;
}

function coreSettlementDefect(
  retry: CoreRetryFrontier,
  message: string,
  issue: BattleRuntimeTransactionDefect = { tag: "foreignTransaction" },
): BattleRuntimeTransactionResult {
  return transactionDefectResult(
    { tag: "invalid", reason: "staleSubject", message, ...retry },
    issue,
  );
}

function selectedCoreWaitDefect(
  session: BattleRuntimeSession,
  message: string,
): BattleRuntimeTransactionResult {
  return transactionDefectResult(
    invalidTransactionResolution(session, message),
    { tag: "foreignTransaction" },
  );
}

function admitTransactionOperationForSettlement(
  input: SubmittedOperation,
): Result.Result<
  Pick<OperationToResolve, "operation" | "pendingData">,
  BattleRuntimeTransactionResult
> {
  const transactionValidation = validateTransaction(input);
  if (Result.isFailure(transactionValidation)) {
    return Result.fail(
      transactionDefectResult(
        invalidTransactionResolution(
          input.session,
          "The pending battle transaction does not belong to this runtime session.",
        ),
        transactionValidation.failure,
      ),
    );
  }
  const operationAdmission = admitBattleRuntimeTransactionOperation(input);
  if (operationAdmission.tag === "rejected") {
    return Result.fail(
      transactionInvalidResult(
        invalidTransactionRetryResolution(input.session, input.transaction, {
          reason: "staleSubject",
          message: transactionOperationAdmissionMessage(
            operationAdmission.issue,
          ),
        }),
        input.transaction,
      ),
    );
  }
  const { operation } = operationAdmission;
  if (operation.kind === "ordinarySubject") {
    const issue = heldChargeActivationSubmissionIssue(
      operation.subject,
      operation.fills,
    );
    if (issue !== null) {
      return Result.fail(
        transactionInvalidResult(
          invalidTransactionRetryResolution(input.session, input.transaction, {
            reason: "invalidFill",
            message: issue,
          }),
          input.transaction,
        ),
      );
    }
  }
  return Result.succeed({
    operation,
    pendingData: transactionValidation.success,
  });
}

function transactionOperationWithProcedureRoute(
  input: SubmittedOperation,
  pending: PendingProcedureRoute | undefined,
  selected: BattleProcedureRoute | undefined,
): SubmittedOperation {
  const chosen = selected ?? input.procedureRoute ?? pending?.route;
  const top = pending?.coreWait?.top;
  const route =
    chosen === undefined ? undefined : procedureRouteWithCoreWait(chosen, top);
  if (selected === undefined)
    return { ...input, ...optionalProperty("procedureRoute", route) };
  const { id, subject, implementationId } = selected;
  return {
    ...input,
    ...optionalProperty("procedureRoute", route),
    procedureSelection: { id, subject, implementationId },
  };
}

function procedureRouteWithCoreWait(
  route: BattleProcedureRoute,
  top: CoreActivation | null | undefined,
): BattleProcedureRoute {
  return top == null
    ? route
    : { ...route, coreWaitBinding: top.control.binding };
}

function selectedCoreChildCanBegin(
  waiting: CoreWaitOwner | undefined,
  selected: BattleProcedureRoute | undefined,
): boolean {
  if (waiting === undefined || selected === undefined) return true;
  return (
    waiting.top.parent === null &&
    selected.implementationId === waiting.top.route.implementationId &&
    selected.checkpoint === waiting.top.control.binding.nativeCheckpoint
  );
}

function settleInvocationReturn(
  resolution: Extract<
    BattleRuntimeResolutionResult,
    { readonly tag: "resolved" }
  >,
  { owner, invocation }: InvocationReturnOwner,
): BattleRuntimeInvocationResult {
  const phase = resolution.session.state.subjectResolutionPhase;
  if (
    resolution.completion?.kind !== "returnToInvocation" ||
    !sameBattleSubject(resolution.completion.subject, owner.subject) ||
    phase.kind !== "subjectContinuation" ||
    !sameBattleSubject(phase.subject, owner.subject)
  )
    return transactionDefectResult(resolution, {
      tag: "unsettledSubjectContinuation",
    });
  owner.closed = true;
  return {
    tag: "returnedToInvocation",
    invocation,
    session: resolution.session,
  };
}

function rememberPendingProcedureRoute(
  input: Pick<
    OperationToResolve,
    "session" | "transaction" | "procedureRoute" | "pendingData"
  >,
  result: BattleRuntimeTransactionResult,
  waiting?: CoreWaitOwner,
  pause?: BoundCorePause,
  claimed?: CoreWaitAuthority,
): BattleRuntimeTransactionResult {
  if (input.procedureRoute === undefined || result.tag === "defect")
    return result;
  const { coreWaitBinding: _evaluationBinding, ...route } =
    input.procedureRoute;
  const next =
    result.tag === "needsHoles" || result.tag === "invalid"
      ? result.transaction
      : null;
  if (waiting === undefined && pause === undefined)
    return rememberOrdinarySelectedFrontier(
      input,
      result,
      route,
      next,
      claimed,
    );
  return publishCoreWait(input, result, {
    next,
    route,
    waiting,
    pause,
    claimed,
  });
}

function currentProcedureAuthority(
  transaction: BattlePendingTransaction | null,
): CoreWaitAuthority | undefined {
  return transaction === null
    ? undefined
    : pendingProcedureRoutes.get(transaction)?.authority;
}

function rememberOrdinarySelectedFrontier(
  input: Pick<OperationToResolve, "session" | "transaction" | "pendingData">,
  result: BattleRuntimeTransactionResult,
  route: BattleProcedureRoute,
  next: BattlePendingTransaction | null,
  claimed: CoreWaitAuthority | undefined,
): BattleRuntimeTransactionResult {
  const authority = claimed ?? currentProcedureAuthority(input.transaction);
  if (authority === undefined) {
    rememberUnboundProcedureRoute(input.transaction, next, route);
    return result;
  }
  if (next === null) {
    authority.currentToken = null;
    return result;
  }
  if (coreWaitTransferAdmitted(input.transaction, authority, next, claimed)) {
    if (selectedRouteIsActive(result.resolution.session.state, route)) {
      pendingProcedureRoutes.set(next, { route, authority });
      authority.currentToken = next;
      return result;
    }
    if (
      result.tag === "needsHoles" &&
      returnsToSelectedProcedureAncestor(input, route, next)
    ) {
      authority.currentToken = null;
      return result;
    }
  }
  return selectedCoreWaitDefect(
    input.session,
    "The selected Core call did not retain its ordinary answer frontier.",
  );
}

function returnsToSelectedProcedureAncestor(
  input: Pick<OperationToResolve, "session" | "pendingData">,
  route: BattleProcedureRoute,
  next: BattlePendingTransaction,
): boolean {
  if (!selectedRouteIsActive(input.session.state, route)) return false;
  const selectedSubject = route.subject;
  const returned = lookupBattleRuntimeTransaction(next);
  if (
    Option.isNone(returned) ||
    sameBattleSubject(returned.value.subject, selectedSubject)
  )
    return false;
  const selected = ancestorTransactionForSubject(
    input.pendingData,
    selectedSubject,
  );
  const owner = ancestorTransactionForSubject(
    selected?.completion.parent ?? null,
    returned.value.subject,
  );
  return (
    owner !== null &&
    returned.value.baseSession === owner.baseSession &&
    returned.value.completion === owner.completion
  );
}

function publishCoreWait(
  input: Pick<OperationToResolve, "session" | "transaction">,
  result: BattleRuntimeTransactionResult,
  options: {
    next: BattlePendingTransaction | null;
    route: BattleProcedureRoute;
    waiting: CoreWaitOwner | undefined;
    pause: BoundCorePause | undefined;
    claimed: CoreWaitAuthority | undefined;
  },
): BattleRuntimeTransactionResult {
  const { next, route, waiting, pause, claimed } = options;
  const authority = claimed ??
    currentProcedureAuthority(input.transaction) ?? {
      currentToken: input.transaction,
    };
  const top = acceptedCoreActivation(result, route, waiting, pause);
  if (
    next === null ||
    top === null ||
    !coreWaitTransferAdmitted(input.transaction, authority, next, claimed)
  )
    return selectedCoreWaitDefect(
      input.session,
      "The pending selected Core call did not keep its native response window.",
    );

  const state = result.resolution.session.state;
  const frontierRoute = selectedRouteIsActive(state, route) ? route : top.route;
  pendingProcedureRoutes.set(next, {
    route: frontierRoute,
    authority,
    coreWait: { authority, top },
  });
  authority.currentToken = next;
  return result;
}

function acceptedCoreActivation(
  result: BattleRuntimeTransactionResult,
  route: BattleProcedureRoute,
  waiting: CoreWaitOwner | undefined,
  pause: BoundCorePause | undefined,
): CoreActivation | null {
  const parent = waiting?.top ?? null;
  if (pause !== undefined && result.tag !== "needsHoles") return null;
  const top = pause === undefined ? parent : { route, control: pause, parent };
  return coreActivationsMatch(result.resolution.session.state, top)
    ? top
    : null;
}

function coreWaitTransferAdmitted(
  previous: BattlePendingTransaction | null,
  authority: CoreWaitAuthority,
  next: BattlePendingTransaction,
  claimed: CoreWaitAuthority | undefined,
): boolean {
  if (claimed === undefined) return authority.currentToken === previous;
  return (
    previous !== null &&
    previous !== next &&
    authority.currentToken === null &&
    currentProcedureAuthority(previous) === claimed
  );
}

function coreActivationsMatch(
  state: BattleRuntimeSession["state"],
  top: CoreActivation | null,
): boolean {
  for (
    let activation = top;
    activation !== null;
    activation = activation.parent
  ) {
    if (!coreWaitRemainsOpen(state, activation.control.binding)) return false;
    if (
      activation.parent !== null &&
      activation.control.binding.outerCheckpoint !==
        activation.parent.control.binding.nativeCheckpoint
    )
      return false;
  }
  return true;
}

function selectedRouteIsActive(
  state: BattleRuntimeSession["state"],
  route: BattleProcedureRoute,
): boolean {
  return state.interruptStack.some(
    (entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.activeInterrupt?.procedureRouteId === route.id &&
      interruptCheckpointIdentity(entry.frame) === route.checkpoint,
  );
}

function rememberUnboundProcedureRoute(
  previous: BattlePendingTransaction | null,
  next: BattlePendingTransaction | null,
  route: BattleProcedureRoute,
): void {
  if (previous !== null && !pendingProcedureRoutes.has(previous))
    pendingProcedureRoutes.set(previous, { route });
  if (next !== null && !pendingProcedureRoutes.get(next)?.authority)
    pendingProcedureRoutes.set(next, { route });
}

function selectInterruptProcedure(
  input: SubmittedOperation,
  operation: BattleRuntimeTransactionOperation,
): Result.Result<BattleProcedureRoute | undefined, string> {
  const deployment = input.interruptProcedureDeployment;
  if (
    deployment === undefined ||
    input.procedureRoute !== undefined ||
    operation.kind !== "interruptDecision"
  )
    return Result.succeed(undefined);
  const offered = offeredInterruptProcedureForSelection({
    state: input.session.state,
    fill: operation.fill,
  });
  if (offered === undefined) return Result.succeed(undefined);
  const implementationId = deployment.selectOfferedInterruptProcedure(
    offered.subject,
  );
  if (implementationId === undefined) return Result.succeed(undefined);
  return Result.map(
    selectedProcedureResolver(deployment.dependencies, implementationId),
    (resolve) => ({ ...offered, id: randomUUID(), implementationId, resolve }),
  );
}

/** Settle the production Creature Falls resolution bound to its witnesses. */
export function settleCreatureFallsRuntimeTransaction(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  } & CreatureFallsTransactionInput,
): BattleRuntimeTransactionResult {
  const subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "creatureFalls" }
  > = {
    tag: "runtimeCommand",
    actorId: currentActorId(input.session.state),
    command: "creatureFalls",
    fallingCreatureId: input.fallingCreatureId,
  };
  const result = settleBoundBattleRuntimeResolution({
    session: input.session,
    transaction: input.transaction,
    operation: { kind: "ordinarySubject", subject, fills: [] },
    resolution: openCreatureFallsRuntimeInterruptWindow({
      session: input.session,
      fallingCreatureId: input.fallingCreatureId,
      reactionSpellTargetFacts: input.reactionSpellTargetFacts,
    }),
    ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
  });
  return rememberPendingTransactionStep(
    { ...input, moveDamageRoute: MoveDamageRoute.native },
    {
      kind: "creatureFalls",
      fallingCreatureId: input.fallingCreatureId,
      reactionSpellTargetFacts: input.reactionSpellTargetFacts,
    },
    result,
  );
}

// Laboratory export, isolated #1349 branch only.
export function settleBoundBattleRuntimeResolution(input: {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly resolution: BattleRuntimeResolutionResult;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}): BattleRuntimeTransactionResult {
  const transactionValidation = validateTransaction(input);
  if (Result.isFailure(transactionValidation)) {
    return transactionDefectResult(
      input.resolution,
      transactionValidation.failure,
    );
  }
  const rejected = rejectedOperationResult(input);
  if (rejected !== null) return rejected;
  const moveDamageRoute = MoveDamageRoute.bind(
    pinnedMoveDamageImplementation(input.transaction),
    undefined,
  );
  if (Result.isFailure(moveDamageRoute))
    return transactionDefectResult(input.resolution, {
      tag: "selectedProcedureDependencyUnavailable",
    });
  return settleValidatedBattleRuntimeResolution({
    ...input,
    pendingData: transactionValidation.success,
    moveDamageRoute: moveDamageRoute.success,
  });
}

/** The refusal of an operation that the open question does not admit. */
function rejectedOperationResult(
  input: Pick<OperationToResolve, "session" | "transaction" | "operation">,
): BattleRuntimeTransactionResult | null {
  const admission = admitBattleRuntimeTransactionOperation(input);
  return admission.tag === "admitted"
    ? null
    : transactionInvalidResult(
        invalidTransactionRetryResolution(input.session, input.transaction, {
          reason: "staleSubject",
          message: transactionOperationAdmissionMessage(admission.issue),
        }),
        input.transaction,
      );
}

function settleValidatedBattleRuntimeResolution(input: {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly resolution: BattleRuntimeResolutionResult;
  readonly pendingData: BattlePendingTransactionData | null;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  readonly procedureRoute?: BattleProcedureRoute;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly coreActivation?: CoreActivation;
}): BattleRuntimeTransactionResult {
  const rejected = rejectedOperationResult(input);
  if (rejected !== null) return rejected;
  const { resolution } = input;
  return Match.value(resolution).pipe(
    Match.when({ tag: "invalid" }, (invalid) =>
      invalidTransactionWithRetryOwner(input, invalid),
    ),
    Match.when({ tag: "needsHoles" }, (needsHoles) => {
      const pending = input.pendingData;
      if (
        pending !== null &&
        unchangedOrdinaryFrontier(pending, input.operation, needsHoles)
      )
        return projectPendingTransactionFrontier(
          { ...needsHoles, session: pending.currentSession },
          pending.transaction,
          pending.fills,
        );
      return transactionNeedsHolesResult(input, needsHoles);
    }),
    Match.when({ tag: "resolved" }, (resolved) =>
      settleResolvedTransaction({
        resolution: resolved,
        transaction: input.transaction,
        operation: input.operation,
        pendingData: input.pendingData,
        moveDamageRoute: input.moveDamageRoute,
        ...optionalProperty("coreActivation", input.coreActivation),
        ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
      }),
    ),
    Match.exhaustive,
  );
}

function invalidTransactionWithRetryOwner(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly pendingData: BattlePendingTransactionData | null;
    readonly operation: BattleRuntimeTransactionOperation;
    readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
    readonly procedureRoute?: BattleProcedureRoute;
    readonly moveDamageRoute: MoveDamageRoute;
  },
  resolution: InvalidResolution,
): BattleRuntimeTransactionResult {
  const accepted = acceptedPrefixForInvalidFrontier(input, resolution);
  if (accepted === null) {
    return transactionInvalidResult(
      input.transaction === null
        ? resolution
        : {
            ...resolution,
            ...invalidTransactionRetryResolution(
              input.session,
              input.transaction,
              resolution,
            ),
          },
      input.transaction,
    );
  }
  const { operation: acceptedOperation, frontier, projected } = accepted;
  if (input.transaction !== null && acceptedOperation.fills.length === 0) {
    return transactionInvalidResult(
      invalidTransactionRetryResolution(
        input.session,
        input.transaction,
        resolution,
      ),
      input.transaction,
    );
  }
  const retryResolution: NeedsHolesResolution = projected ?? {
    tag: "needsHoles",
    session: resolution.session,
    envelope: { ...resolution.envelope, frontier },
  };
  const transaction = transactionForNeedsHoles(
    { ...input, operation: acceptedOperation },
    retryResolution,
    frontier.replaySubject,
  );
  return Result.isFailure(transaction)
    ? transactionDefectResult(resolution, transaction.failure)
    : rememberPendingTransactionStep(
        input,
        acceptedOperation,
        transactionInvalidResult(
          {
            ...resolution,
            session: retryResolution.session,
            envelope: retryResolution.envelope,
          },
          transaction.success.transaction,
        ),
      );
}

function acceptedPrefixForInvalidFrontier(
  input: OperationToResolve,
  resolution: InvalidResolution,
) {
  const accepted = acceptedOperationBeforeInvalid(input);
  const frontier = resolution.envelope.frontier;
  if (
    accepted?.evaluation.kind !== "battleResult" ||
    !ordinaryRetryForSubject(frontier, accepted.operation.subject)
  )
    return null;
  if (input.procedureRoute?.coreWaitBinding === undefined)
    return { operation: accepted.operation, frontier, projected: undefined };
  const projected = accepted.evaluation.resolution;
  return projected.tag === "needsHoles" &&
    ordinaryRetryForSubject(
      projected.envelope.frontier,
      accepted.operation.subject,
    )
    ? {
        operation: accepted.operation,
        frontier: projected.envelope.frontier,
        projected,
      }
    : null;
}

function ordinaryRetryForSubject(
  frontier: InvalidResolution["envelope"]["frontier"],
  subject: BattleSubject,
): frontier is Extract<
  InvalidResolution["envelope"]["frontier"],
  { readonly kind: "holes" }
> {
  return (
    frontier.kind === "holes" &&
    sameBattleSubject(frontier.replaySubject, subject)
  );
}

function acceptedOperationBeforeInvalid(input: OperationToResolve): {
  readonly operation: Extract<
    BattleRuntimeTransactionOperation,
    { readonly kind: "ordinarySubject" }
  >;
  readonly evaluation: BattleOperationEvaluation;
} | null {
  if (
    input.operation.kind !== "ordinarySubject" ||
    input.operation.fills.length === 0
  ) {
    return null;
  }
  for (
    let fillCount = 0;
    fillCount < input.operation.fills.length;
    fillCount += 1
  ) {
    const operation = {
      ...input.operation,
      fills: input.operation.fills.slice(0, fillCount),
    };
    const evaluation = resolveOperation({ ...input, operation });
    if (evaluationIsInvalid(evaluation)) return null;
    if (
      evaluation.kind === "deferredCoreReturn" ||
      evaluation.resolution.tag === "resolved"
    )
      continue;
    const next = resolveOperation({
      ...input,
      operation: {
        ...input.operation,
        fills: input.operation.fills.slice(0, fillCount + 1),
      },
    });
    if (evaluationIsInvalid(next)) return { operation, evaluation };
  }
  return null;
}

type OperationToResolve = {
  readonly moveDamageDeployment?: MoveDamageDeployment;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly interruptProcedureDeployment?: BattleInterruptProcedureDeployment;
  readonly procedureSelection?: BattleProcedureSelection;
  readonly procedureRoute?: BattleProcedureRoute;
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
  readonly pendingData: BattlePendingTransactionData | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  /** The operation was taken before, and a saved game is opened with it. */
  readonly isReplay?: true;
};

/** An operation as a host gives it, before its owner and its routes are known. */
type SubmittedOperation = Omit<
  OperationToResolve,
  "pendingData" | "moveDamageRoute"
>;

export const ANSWER_AHEAD_OF_ROLL_MESSAGE =
  "A roll is asked again, and an answer after it answers no open question. Answer the roll first.";

function resolveOperation(
  input: OperationToResolve,
): BattleOperationEvaluation {
  const evaluated = resolveOperationAnswers(input);
  if (
    evaluated.kind !== "deferredCoreReturn" &&
    sendsAnswerAheadOfRoll(input, evaluated.resolution)
  )
    return {
      kind: "battleResult",
      resolution: invalidTransactionRetryResolution(
        input.session,
        input.transaction,
        {
          reason: "invalidFill",
          message: ANSWER_AHEAD_OF_ROLL_MESSAGE,
        },
      ),
    };
  const refusal =
    input.isReplay === true ? null : unaskedReplyRefusal(input, evaluated);
  return refusal === null
    ? evaluated
    : { kind: "battleResult", resolution: refusal };
}

/**
 * Refuses a new answer to no open question, or a fact its question doesn't ask
 * for. The question stays open. An answer that is wrong
 * in another way keeps its own refusal, and only those before it are checked. A
 * saved game is replayed without this check: its answers were taken before.
 */
function unaskedReplyRefusal(
  input: OperationToResolve,
  evaluated: BattleOperationEvaluation,
): InvalidResolution | null {
  for (const [index, fill] of answersOf(input.operation).entries()) {
    const asked = questionsForAnswer(input, index);
    // After a Reaction window that the answers before it open, nobody has asked yet.
    if (asked === null) return null;
    if (
      evaluated.kind === "battleResult" &&
      evaluated.resolution.tag === "invalid" &&
      evaluationIsInvalid(
        resolveOperationAnswers({
          ...input,
          operation: operationUpToAnswer(input.operation, index + 1),
        }),
      )
    )
      return null;
    const message = unaskedFactIssue(input, asked.holes, fill);
    if (message !== null)
      return {
        ...invalidTransactionRetryResolution(input.session, input.transaction, {
          reason: "invalidFill",
          message,
        }),
        ...asked.retry,
      };
  }
  return null;
}

function evaluationIsInvalid(evaluation: BattleOperationEvaluation): boolean {
  return (
    evaluation.kind === "battleResult" &&
    evaluation.resolution.tag === "invalid"
  );
}

function unaskedFactIssue(
  { pendingData, operation }: OperationToResolve,
  holes: readonly BattleHole[],
  fill: BattleFill,
): string | null {
  const sameId = holes.filter(({ holeId }) => holeId === fill.holeId);
  // A readied attack's target question also takes the facts without the target.
  const hole =
    sameId.find((candidate) => battleHoleAcceptsFill(candidate, fill)) ??
    sameId[0];
  if (hole === undefined)
    return tableFactsSaidBy(fill).length === 0
      ? "No open question asks for this answer."
      : unaskedAnswerIssue(fill);
  // A roll asked again keeps what its answer said before.
  const standing =
    operation.kind === "ordinarySubject" &&
    pendingData !== null &&
    sameBattleSubject(pendingData.subject, operation.subject)
      ? pendingData.fills.find(({ holeId }) => holeId === fill.holeId)
      : undefined;
  return unaskedTableFactIssue(hole, fill, standing);
}

type QuestionsForAnswer = {
  readonly holes: readonly BattleHole[];
  /** Where the table answers again, if not at the transaction's own question. */
  readonly retry?: Pick<InvalidResolution, "session" | "envelope">;
};

/**
 * The questions that the table was shown for the answer at this place of the
 * operation, or null if the answers before it don't lead to a question.
 */
function questionsForAnswer(
  input: OperationToResolve,
  index: number,
): QuestionsForAnswer | null {
  const { pendingData, operation } = input;
  if (
    index === 0 &&
    operation.kind === "ordinarySubject" &&
    pendingData?.frontier.kind === "ordinaryHoles"
  )
    return { holes: pendingData.frontier.holes };
  return questionsAfterAnswers(input, index);
}

/** The questions that the operation's own answers before this one open. */
function questionsAfterAnswers(
  input: OperationToResolve,
  index: number,
): QuestionsForAnswer | null {
  const { operation } = input;
  const evaluated = resolveOperationAnswers({
    ...input,
    operation: operationUpToAnswer(operation, index),
  });
  const before =
    evaluated.kind === "deferredCoreReturn" ? undefined : evaluated.resolution;
  // An act that asks nothing itself, such as Blur, still lists Counterspell's question.
  if (before?.tag !== "needsHoles" || before.envelope.frontier.kind !== "holes")
    return index === 0 ? { holes: questionsOffered(input) } : null;
  const { session, envelope } = before;
  const { holes } = before.envelope.frontier;
  const answered = answersOf(operation)[index]?.holeId;
  // The act begun doesn't ask what only its offer lists, so it isn't begun then.
  return holes.some(({ holeId }) => holeId === answered)
    ? { holes, retry: { session, envelope } }
    : { holes: questionsOffered(input) };
}

/**
 * The questions listed with an act, or with the Reaction that the decision
 * takes, before it is chosen. Only there stands the question for Counterspell.
 * Two creatures can have the same Reaction, whose questions have the same ids.
 */
function questionsOffered({
  session,
  operation,
}: OperationToResolve): readonly BattleHole[] {
  const { frontier } = currentBattleCheckpointFrontierEnvelope(session);
  if (operation.kind === "interruptDecision")
    return questionsOfReaction(frontier, operation.fill);
  return frontier.kind === "acts"
    ? (frontier.acts.find(({ subject }) =>
        sameBattleSubject(subject, operation.subject),
      )?.initialHoles ?? [])
    : [];
}

const questionsOfReaction = (
  frontier: ReturnType<
    typeof currentBattleCheckpointFrontierEnvelope
  >["frontier"],
  { value }: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
): readonly BattleHole[] =>
  frontier.kind === "interruptDecision" && value.kind === "resolve"
    ? (interruptChoiceTaken(frontier.choices, value)?.initialHoles ?? [])
    : [];

const answersOf = (
  operation: BattleRuntimeTransactionOperation,
): readonly BattleFill[] =>
  operation.kind === "interruptDecision"
    ? acceptedFillsForInterrupt(operation.fill)
    : operation.fills;

function operationUpToAnswer(
  operation: BattleRuntimeTransactionOperation,
  index: number,
): BattleRuntimeTransactionOperation {
  if (operation.kind === "ordinarySubject")
    return { ...operation, fills: operation.fills.slice(0, index) };
  const { value } = operation.fill;
  return value.kind === "decline"
    ? operation
    : {
        ...operation,
        fill: {
          ...operation.fill,
          value: {
            ...value,
            choice: {
              ...value.choice,
              fills: value.choice.fills.slice(0, index),
            },
          },
        },
      };
}

/**
 * Whether the operation answers a question that isn't open while a roll before
 * it is asked again. Nobody has read that answer. The transaction would keep it,
 * and what the roller decides can leave it without a question, so that every
 * true answer is refused.
 */
function sendsAnswerAheadOfRoll(
  input: OperationToResolve,
  resolution: BattleRuntimeResolutionResult,
): boolean {
  if (
    resolution.tag !== "needsHoles" ||
    resolution.envelope.frontier.kind !== "holes"
  )
    return false;
  const { holes, replaySubject } = resolution.envelope.frontier;
  const open = new Set(holes.map(({ holeId }) => holeId));
  const isOpen = ({ holeId }: BattleFill) => open.has(holeId);
  const { kept, submitted } = answersGivenTo(replaySubject, input);
  const asked = submitted.findIndex(isOpen);
  return (
    (asked !== -1 || kept.some(isOpen)) &&
    submitted.slice(asked + 1).some((fill) => !isOpen(fill))
  );
}

const NO_ANSWERS = { kept: [], submitted: [] };

/**
 * The answers that this subject had before the operation, and those that the
 * operation gives it. The answers to a finished Reaction aren't for what it
 * interrupted, which can ask under the same identities.
 */
function answersGivenTo(
  subject: BattleSubject,
  { pendingData, operation }: OperationToResolve,
): {
  readonly kept: readonly BattleFill[];
  readonly submitted: readonly BattleFill[];
} {
  const isPending =
    pendingData !== null && sameBattleSubject(subject, pendingData.subject);
  if (operation.kind === "interruptDecision")
    return isPending
      ? NO_ANSWERS
      : { kept: [], submitted: acceptedFillsForInterrupt(operation.fill) };
  return sameBattleSubject(subject, operation.subject)
    ? { kept: isPending ? pendingData.fills : [], submitted: operation.fills }
    : NO_ANSWERS;
}

function resolveOperationAnswers(
  input: OperationToResolve,
): BattleOperationEvaluation {
  return Match.value(input.operation).pipe(
    Match.when({ kind: "interruptDecision" }, ({ fill }) =>
      evaluateBattleRuntimeInterrupt({
        session: input.session,
        fill,
        moveDamageRoute: input.moveDamageRoute,
        ...optionalProperty("procedureRoute", input.procedureRoute),
      }),
    ),
    Match.when({ kind: "ordinarySubject" }, ({ subject, fills }) => {
      if (input.transaction === null) {
        return {
          kind: "battleResult" as const,
          resolution: resolveRoutedBattleRuntimeSubject({
            session: input.session,
            subject,
            fills,
            moveDamageRoute: input.moveDamageRoute,
            ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
          }),
        };
      }
      // Operation admission proves that a non-null transaction is owned by
      // this runtime. Keep the data refinement typed anyway so a forged token
      // cannot turn a caller-visible domain failure into an exception.
      return Option.match(Option.fromNullishOr(input.pendingData), {
        onNone: () => ({
          kind: "battleResult" as const,
          resolution: invalidTransactionResolution(
            input.session,
            "The pending battle transaction is not owned by this runtime.",
          ),
        }),
        onSome: (pending) => {
          if (sameBattleSubject(pending.subject, subject)) {
            const resubmissionIssue = pendingFrontierResubmissionIssue(
              pending.fills,
              fills,
              pending.frontier,
            );
            if (resubmissionIssue !== null) {
              return {
                kind: "battleResult" as const,
                resolution: invalidTransactionRetryResolution(
                  input.session,
                  input.transaction,
                  { reason: "invalidFill", message: resubmissionIssue },
                ),
              };
            }
            return resolvePendingTransactionSubject({
              transaction: pending,
              moveDamageRoute: input.moveDamageRoute,
              ...optionalProperty("procedureRoute", input.procedureRoute),
              subject: pending.subject,
              acceptedFills: pending.fills,
              answer: { submitted: fills, frontier: pending.frontier },
              ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
            });
          }
          // The remaining admitted ordinary operation is the one-shot Ready
          // trigger overlay; all other different-subject operations are
          // rejected before reaching this resolver.
          return {
            kind: "battleResult" as const,
            resolution: resolveRoutedBattleRuntimeSubject({
              session: input.session,
              subject,
              fills,
              moveDamageRoute: input.moveDamageRoute,
              ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
            }),
          };
        },
      });
    }),
    Match.exhaustive,
  );
}

function resolvePendingTransactionSubject(input: {
  readonly moveDamageRoute: MoveDamageRoute;
  readonly procedureRoute?: BattleProcedureRoute;
  readonly transaction: Pick<
    BattlePendingTransactionData,
    "baseSession" | "currentSession"
  >;
  readonly subject: BattleSubject;
  readonly acceptedFills: readonly BattleFill[];
  readonly answer?: {
    readonly submitted: readonly BattleFill[];
    readonly frontier: BattlePendingTransactionFrontier;
  };
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}) {
  const session = battleTransactionReplaySession(input.transaction);
  const submitted = input.answer?.submitted ?? [];
  const accepted =
    input.answer === undefined
      ? input.acceptedFills
      : pendingFrontierRetainedPrefix(
          input.acceptedFills,
          submitted,
          input.answer.frontier,
        );
  return evaluateBattleRuntimeSubjectForReplay({
    session,
    moveDamageRoute: input.moveDamageRoute,
    ...optionalProperty("procedureRoute", input.procedureRoute),
    subject: input.subject,
    fills: preparePendingSubjectFills({
      session,
      accepted,
      submitted,
    }),
    ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
  });
}

/**
 * Who holds the answers a suspended frame's work already has. A frame that
 * keeps its own is answered with the new ones only: the earlier answers belong
 * to work that is done, and no question asks for them any more. The others are
 * resolved again from all the answers their subject was given.
 */
const INTERRUPT_FRAME_ANSWER_KEEPERS = {
  interruptCheckpoint: "transaction",
  replayContinuation: "transaction",
  grantedFlightEndFallCleanup: "transaction",
  fallDamageLanding: "transaction",
  meleeHitRetaliatoryDamage: "transaction",
  attackDamageContinuationConcentration: "frame",
  attackDamageContinuationRepeatSave: "frame",
  attackDamageContinuationMarkedSecondary: "frame",
  attackDamageContinuationCunningStrike: "frame",
  markedSecondaryAfterPrimary: "frame",
  primaryAttackFollowUp: "frame",
  followUpAttack: "frame",
} as const satisfies Readonly<
  Record<BattleInterruptFrame["kind"], "transaction" | "frame">
>;

function preparePendingSubjectFills(input: {
  readonly session: BattleRuntimeSession;
  readonly accepted: readonly BattleFill[];
  readonly submitted: readonly BattleFill[];
}): readonly BattleFill[] {
  const frame = currentInterruptFrame(input.session.state);
  return frame !== null &&
    INTERRUPT_FRAME_ANSWER_KEEPERS[frame.kind] === "frame"
    ? input.submitted
    : appendFills(input.accepted, input.submitted);
}

function battleTransactionReplaySession(
  transaction: Pick<
    BattlePendingTransactionData,
    "baseSession" | "currentSession"
  >,
): BattleRuntimeSession {
  return transaction.currentSession.state.subjectResolutionPhase.kind ===
    "subjectContinuation"
    ? transaction.currentSession
    : transaction.baseSession;
}

function validateTransaction(input: {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
}): Result.Result<
  BattlePendingTransactionData | null,
  BattleRuntimeTransactionDefect
> {
  if (input.transaction === null) {
    const issue = settledStateIssue(input.session);
    return issue === undefined ? Result.succeed(null) : Result.fail(issue);
  }
  const data = lookupBattleRuntimeTransaction(input.transaction);
  if (Option.isNone(data)) return Result.fail({ tag: "foreignTransaction" });
  const authority = currentProcedureAuthority(input.transaction);
  if (authority !== undefined && authority.currentToken !== input.transaction)
    return Result.fail({ tag: "foreignTransaction" });
  return data.value.currentSession === input.session
    ? Result.succeed(data.value)
    : Result.fail({ tag: "transactionSessionMismatch" });
}

function rebaseResolutionToSession(
  resolution: BattleRuntimeResolutionResult,
  session: BattleRuntimeSession,
): BattleRuntimeResolutionResult {
  return battleRuntimeSessionFollows(resolution.session, session)
    ? resolution
    : {
        ...resolution,
        session: battleRuntimeSessionWithState(
          session,
          resolution.session.state,
        ),
      };
}

function unchangedOrdinaryFrontier(
  pending: BattlePendingTransactionData,
  operation: BattleRuntimeTransactionOperation,
  resolution: NeedsHolesResolution,
): boolean {
  if (
    operation.kind !== "ordinarySubject" ||
    resolution.markedSecondaryOutcome !== undefined ||
    pending.frontier.kind !== "ordinaryHoles" ||
    resolution.envelope.frontier.kind !== "holes" ||
    !sameBattleSubject(
      pending.subject,
      resolution.envelope.frontier.replaySubject,
    )
  )
    return false;
  if (!sameReplaySession(pending.currentSession, resolution.session))
    return false;
  if (
    !ordinaryFrontierFillsUnchanged(
      pending.fills,
      operation.fills,
      pending.frontier,
    )
  )
    return false;
  return sameDerivedTransactionFrontier(pending.frontier, resolution);
}

function sameDerivedTransactionFrontier(
  pending: BattlePendingTransactionFrontier,
  resolution: NeedsHolesResolution,
): boolean {
  const frontier = battlePendingTransactionFrontierForResolution(resolution);
  return (
    Result.isSuccess(frontier) &&
    transactionReplayValueKey(frontier.success) ===
      transactionReplayValueKey(pending)
  );
}

function ordinaryFrontierFillsUnchanged(
  previous: readonly BattleFill[],
  submitted: readonly BattleFill[],
  frontier: Extract<
    BattlePendingTransactionFrontier,
    { readonly kind: "ordinaryHoles" }
  >,
): boolean {
  return (
    submitted.length === 0 ||
    sameReplayInputs(
      previous,
      fillsAnsweringPendingFrontier(previous, submitted, frontier),
    )
  );
}

function sameNominalInterruptCheckpoints(
  currentSession: BattleRuntimeSession,
  resolvedSession: BattleRuntimeSession,
): boolean {
  const current = currentSession.state.interruptStack;
  return resolvedSession.state.interruptStack.every((frame, index) => {
    if (frame.kind !== "interruptCheckpoint") return true;
    const owner = current[index];
    return (
      owner?.kind === "interruptCheckpoint" &&
      interruptCheckpointIdentity(owner.frame) ===
        interruptCheckpointIdentity(frame.frame)
    );
  });
}

function transactionNeedsHolesResult(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly pendingData: BattlePendingTransactionData | null;
    readonly operation: BattleRuntimeTransactionOperation;
    readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  },
  resolution: NeedsHolesResolution,
): BattleRuntimeTransactionResult {
  const frontier = resolution.envelope.frontier;
  const subject =
    frontier.kind === "holes"
      ? frontier.replaySubject
      : interruptedProcedureSubjectFromState(resolution.session.state);
  if (subject === null) {
    return transactionDefectResult(resolution, {
      tag: "interruptFrontierMissingCheckpoint",
    });
  }
  const transaction = transactionForNeedsHoles(input, resolution, subject);
  return Result.isFailure(transaction)
    ? transactionDefectResult(resolution, transaction.failure)
    : projectPendingTransactionFrontier(
        resolution,
        transaction.success.transaction,
        transaction.success.data.fills,
      );
}

function projectPendingTransactionFrontier(
  resolution: NeedsHolesResolution,
  transaction: BattlePendingTransaction,
  acceptedFills: readonly BattleFill[],
): BattleRuntimeTransactionResult {
  const projected = battleMechanicalFrontier({
    result: resolution.envelope.frontier,
    acceptedFills,
  });
  return Result.isFailure(projected)
    ? transactionDefectResult(resolution, {
        tag: "mechanicalFrontierProjection",
        issue: projected.failure,
      })
    : {
        tag: "needsHoles" as const,
        resolution,
        transaction,
        frontier: projected.success,
      };
}

function interruptedProcedureSubjectFromState(
  state: BattleRuntimeSession["state"],
): BattleSubject | null {
  return Option.match(Option.fromNullishOr(currentInterruptCheckpoint(state)), {
    onNone: () => null,
    onSome: (checkpoint) =>
      interruptedProcedureSubject(checkpoint.continuation),
  });
}

function transactionForNeedsHoles(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly pendingData: BattlePendingTransactionData | null;
    readonly operation: BattleRuntimeTransactionOperation;
  },
  resolution: NeedsHolesResolution,
  subject: BattleSubject,
): BattlePendingTransactionBuildResult {
  const frontier = battlePendingTransactionFrontierForResolution(resolution);
  return Result.flatMap(frontier, (frontier) =>
    Match.value(input.operation).pipe(
      Match.when(
        { kind: "ordinarySubject" },
        ({ subject: requestedSubject, fills }) => {
          if (!sameBattleSubject(requestedSubject, subject)) {
            const pending = input.pendingData;
            const ancestor =
              pending === null
                ? null
                : ancestorTransactionForSubject(
                    pending.completion.parent,
                    subject,
                  );
            if (ancestor !== null) {
              return createBattlePendingTransaction({
                baseSession: ancestor.baseSession,
                currentSession: resolution.session,
                subject: ancestor.subject,
                fills: ancestor.fills,
                frontier,
                completion: ancestor.completion,
              });
            }
            return Result.fail({
              tag: "ordinaryFrontierMissingAncestor" as const,
              frontierSubject: subject,
              requestedSubject,
            });
          }
          const pending = input.pendingData;
          if (pending === null) {
            return createBattlePendingTransaction({
              baseSession: input.session,
              currentSession: resolution.session,
              subject: requestedSubject,
              fills,
              frontier,
              completion: completionForSubject(requestedSubject, null),
            });
          }
          if (sameBattleSubject(pending.subject, requestedSubject)) {
            return createBattlePendingTransaction({
              baseSession: pending.baseSession,
              currentSession: resolution.session,
              subject: requestedSubject,
              fills: fillsAnsweringPendingFrontier(
                pending.fills,
                fills,
                pending.frontier,
              ),
              frontier,
              completion: pending.completion,
            });
          }
          return createBattlePendingTransaction({
            baseSession: resolution.session,
            currentSession: resolution.session,
            subject: requestedSubject,
            fills,
            frontier,
            completion: completionForSubject(requestedSubject, pending),
          });
        },
      ),
      Match.when({ kind: "interruptDecision" }, ({ fill }) => {
        return Option.match(Option.fromNullishOr(input.pendingData), {
          onNone: () =>
            createBattlePendingTransaction({
              baseSession: resolution.session,
              currentSession: resolution.session,
              subject,
              fills: acceptedFillsForInterrupt(fill),
              frontier,
              completion: completionForSubject(subject, null),
            }),
          onSome: (pending) => {
            const ancestor = ancestorTransactionForSubject(
              pending.completion.parent,
              subject,
            );
            if (ancestor !== null) {
              // Completing a nested interrupt can expose the ordinary frontier
              // of an ancestor layer. Rehydrate that owner so its canonical
              // replay fills (for example, an attack target and roll) remain
              // attached to the continuation. Nested choice fills have already
              // been consumed by the reducer and must not become a new ancestor
              // replay prefix.
              return createBattlePendingTransaction({
                baseSession: ancestor.baseSession,
                currentSession: resolution.session,
                subject: ancestor.subject,
                fills: ancestor.fills,
                frontier,
                completion: ancestor.completion,
              });
            }
            return sameBattleSubject(pending.subject, subject)
              ? createBattlePendingTransaction({
                  baseSession: pending.baseSession,
                  currentSession: resolution.session,
                  subject: pending.subject,
                  fills: pending.fills,
                  frontier,
                  completion: pending.completion,
                })
              : createBattlePendingTransaction({
                  baseSession: resolution.session,
                  currentSession: resolution.session,
                  subject,
                  fills: acceptedFillsForInterrupt(fill),
                  frontier,
                  completion: completionForSubject(subject, pending),
                });
          },
        });
      }),
      Match.exhaustive,
    ),
  );
}

function battlePendingTransactionFrontierForResolution(
  resolution: NeedsHolesResolution,
): Result.Result<
  BattlePendingTransactionFrontier,
  BattleRuntimeTransactionDefect
> {
  return Match.value(resolution.envelope.frontier).pipe(
    Match.when({ kind: "interruptDecision" }, (frontier) =>
      Result.succeed({
        kind: "interruptDecision" as const,
        decisionHole: frontier.decisionHole,
      }),
    ),
    Match.when({ kind: "holes" }, (frontier) =>
      Result.succeed({
        kind: "ordinaryHoles" as const,
        holes: frontier.holes,
        pendingProcedure: frontier.pendingProcedure,
        continuation: frontier.continuation,
      }),
    ),
    Match.exhaustive,
  );
}

function ownsSpellAttackSequenceReplay(
  state: BattleRuntimeSessionContinuation["state"],
  subject: BattleSubject,
): boolean {
  const entry = state.interruptStack.at(-1);
  return (
    entry?.kind === "replayContinuation" &&
    entry.continuation.kind === "replay" &&
    entry.continuation.spellAttackSequenceProgress !== undefined &&
    sameBattleSubject(entry.continuation.subject, subject)
  );
}

function restoreRetainedTransactionFrontier(input: {
  readonly retained: RetainedTransactionFrontier;
  readonly derived: BattlePendingTransactionFrontier;
  readonly subject: BattleSubject;
  readonly state: BattleRuntimeSessionContinuation["state"];
}): Result.Result<
  BattlePendingTransactionFrontier,
  { readonly tag: "frontierKindMismatch" }
> {
  const { retained, derived, subject } = input;
  if (isHeldChargeActivationSubject(subject)) {
    return retained.kind === "heldChargeRoll" &&
      derived.kind === "ordinaryHoles" &&
      derived.holes.length === 1 &&
      heldChargeActivationAsks(derived.holes[0]) &&
      retained.holeId === derived.holes[0].holeId
      ? Result.succeed(derived)
      : Result.fail({ tag: "frontierKindMismatch" });
  }
  if (ownsSpellAttackSequenceReplay(input.state, subject))
    return restoreRetainedSpellAttackSequenceFrontier(retained, derived);
  return Match.value(derived).pipe(
    Match.when({ kind: "ordinaryHoles" }, (derived) =>
      retained.kind === "ordinaryHoles"
        ? Result.succeed({ ...derived, continuation: retained.continuation })
        : Result.fail({ tag: "frontierKindMismatch" as const }),
    ),
    Match.when({ kind: "interruptDecision" }, (derived) =>
      retained.kind === "interruptDecision"
        ? Result.succeed(derived)
        : Result.fail({ tag: "frontierKindMismatch" as const }),
    ),
    Match.exhaustive,
  );
}

function restoreRetainedSpellAttackSequenceFrontier(
  retained: RetainedTransactionFrontier,
  derived: BattlePendingTransactionFrontier,
) {
  return retained.kind === "spellAttackSequenceHoles" &&
    derived.kind === "ordinaryHoles" &&
    retained.holeIds.length === derived.holes.length &&
    retained.holeIds.every((id, index) => id === derived.holes[index]?.holeId)
    ? Result.succeed({ ...derived, continuation: retained.continuation })
    : Result.fail({ tag: "frontierKindMismatch" as const });
}

function ancestorTransactionForSubject(
  transaction: BattlePendingTransactionData | null,
  subject: BattleSubject,
): BattlePendingTransactionData | null {
  let cursor = transaction;
  while (cursor !== null) {
    if (sameBattleSubject(cursor.subject, subject)) return cursor;
    cursor = cursor.completion.parent;
  }
  return null;
}

function initialCompletionCursor(input: {
  readonly transaction: BattlePendingTransaction | null;
  readonly pendingData: BattlePendingTransactionData | null;
  readonly operation: BattleRuntimeTransactionOperation;
}): BattlePendingTransactionData | null {
  if (input.transaction === null) return null;
  return Option.match(Option.fromNullishOr(input.pendingData), {
    onNone: () => null,
    onSome: (transactionData) =>
      input.operation.kind === "interruptDecision"
        ? transactionData
        : transactionData.completion.parent,
  });
}

type CompletionCursorStep =
  | { readonly tag: "stop" }
  | {
      readonly tag: "continue";
      readonly nextTransaction: BattlePendingTransactionData | null;
    }
  | {
      readonly tag: "resume";
      readonly resolution: ResolvedResolution;
      readonly nextTransaction: BattlePendingTransactionData | null;
    }
  | { readonly tag: "result"; readonly result: BattleRuntimeTransactionResult };

function settleCompletionCursor(input: {
  readonly resolution: ResolvedResolution;
  readonly data: BattlePendingTransactionData;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  readonly coreActivation?: CoreActivation;
}): CompletionCursorStep {
  const data = input.data;
  if (
    data.completion.kind === "replaySubject" &&
    transactionOwnerClosedWithAncestor(data, input.resolution.session)
  ) {
    return {
      tag: "continue",
      nextTransaction: data.completion.parent,
    };
  }
  return Match.value(data.completion).pipe(
    Match.when({ kind: "standaloneClose" }, () =>
      settleStandaloneCompletion({ resolution: input.resolution, data }),
    ),
    Match.when({ kind: "replaySubject" }, () =>
      transactionOwnsInactiveInterruptDecision(data, input.resolution)
        ? completionStepForRefresh({
            resolution: input.resolution,
            parent: data,
          })
        : resumeCompletionCursor({
            ...input,
            data,
            parent: data.completion.parent,
          }),
    ),
    Match.when({ kind: "refreshParentFrontier" }, (completion) =>
      completionStepForRefresh({
        resolution: input.resolution,
        parent: completion.parent,
      }),
    ),
    Match.exhaustive,
  );
}

/**
 * A subject that is done once its Reaction window is open: it is never resolved
 * again. While its window waits for another creature, it stays the window's owner.
 */
function settleStandaloneCompletion(input: {
  readonly resolution: ResolvedResolution;
  readonly data: BattlePendingTransactionData;
}): CompletionCursorStep {
  if (transactionOwnsInactiveInterruptDecision(input.data, input.resolution)) {
    return completionStepForRefresh({
      resolution: input.resolution,
      parent: input.data,
    });
  }
  const currentFrame = currentInterruptCheckpoint(
    input.resolution.session.state,
  );
  if (currentFrame === null) return { tag: "stop" };
  const currentFrontier = interruptDecisionFrontier(
    input.resolution.session.state,
  );
  if (currentFrontier === null) {
    return {
      tag: "result",
      result: transactionDefectResult(input.resolution, {
        tag: "interruptFrontierMissingCheckpoint",
      }),
    };
  }
  const subject = interruptedProcedureSubject(currentFrame.continuation);
  const transaction = createBattlePendingTransaction({
    baseSession: input.resolution.session,
    currentSession: input.resolution.session,
    subject,
    fills: interruptedProcedureFills(currentFrame.continuation),
    frontier: {
      kind: "interruptDecision",
      decisionHole: currentFrontier.decisionHole,
    },
    completion: { kind: "replaySubject", parent: null },
  });
  const refreshedResolution: NeedsHolesResolution = {
    tag: "needsHoles",
    session: input.resolution.session,
    envelope: {
      checkpoint: snapshotBattle(input.resolution.session.state),
      frontier: currentFrontier,
    },
  };
  return Result.isFailure(transaction)
    ? {
        tag: "result" as const,
        result: transactionDefectResult(input.resolution, transaction.failure),
      }
    : {
        tag: "result" as const,
        result: projectPendingTransactionFrontier(
          refreshedResolution,
          transaction.success.transaction,
          transaction.success.data.fills,
        ),
      };
}

function interruptedProcedureFills(
  continuation: BattleInterruptedProcedure,
): readonly BattleFill[] {
  return Match.value(continuation).pipe(
    Match.when({ kind: "replay" }, ({ fills }) => fills),
    Match.when({ kind: "resolved" }, () => []),
    Match.when(
      { kind: "afterDamageSequence" },
      ({ resumeSpellFills }) => resumeSpellFills ?? [],
    ),
    Match.when(
      { kind: "afterDamageSequenceWithPrimaryAttackFollowUp" },
      ({ fills }) => fills,
    ),
    Match.when({ kind: "weaponMasteryCleave" }, ({ fills }) => fills),
    Match.when({ kind: "huntersPreyHordeBreaker" }, ({ fills }) => fills),
    Match.when({ kind: "movement" }, () => []),
    Match.when({ kind: "movementThenAfterDamageSequence" }, () => []),
    Match.when({ kind: "attackDamage" }, () => []),
    Match.exhaustive,
  );
}

function resumeCompletionCursor(input: {
  readonly resolution: ResolvedResolution;
  readonly data: BattlePendingTransactionData;
  readonly parent: BattlePendingTransactionData | null;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  readonly coreActivation?: CoreActivation;
}): CompletionCursorStep {
  if (selectedCoreSubjectWaits(input.coreActivation, input.data.subject))
    return {
      tag: "result",
      result: selectedCoreWaitDefect(
        input.resolution.session,
        "A waiting selected Core procedure requires its native return.",
      ),
    };
  const resumedOutcome = resumePendingLayer({
    resolution: input.resolution,
    data: input.data,
    moveDamageRoute: input.moveDamageRoute,
    ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
  });
  return resumedOutcome.tag === "resolved"
    ? {
        tag: "resume",
        resolution: resumedOutcome.resolution,
        nextTransaction:
          resumedOutcome.resolution.session.state.interruptStack.length > 0 ||
          resumedOutcome.resolution.session.state.subjectResolutionPhase
            .kind === "subjectContinuation"
            ? input.parent
            : null,
      }
    : { tag: "result", result: resumedOutcome.result };
}

function selectedCoreSubjectWaits(
  activation: CoreActivation | undefined,
  subject: BattleSubject,
): boolean {
  for (
    let waiting = activation ?? null;
    waiting !== null;
    waiting = waiting.parent
  )
    if (sameBattleSubject(waiting.route.subject, subject)) return true;
  return false;
}

function completionStepForRefresh(input: {
  readonly resolution: ResolvedResolution;
  readonly parent: BattlePendingTransactionData;
}): CompletionCursorStep {
  const refreshed = refreshParentFrontier(input);
  return Match.value(refreshed).pipe(
    Match.when({ tag: "closed" }, () => ({ tag: "stop" as const })),
    Match.when({ tag: "ownerRetained" }, ({ result }) => ({
      tag: "result" as const,
      result,
    })),
    Match.when({ tag: "nestedCheckpointOpened" }, ({ result }) => ({
      tag: "result" as const,
      result,
    })),
    Match.when({ tag: "ownerClosedContinueUnwind" }, ({ nextTransaction }) => ({
      tag: "continue" as const,
      nextTransaction,
    })),
    Match.exhaustive,
  );
}

function settleResolvedTransaction(input: {
  readonly resolution: ResolvedResolution;
  readonly transaction: BattlePendingTransaction | null;
  readonly pendingData: BattlePendingTransactionData | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  readonly coreActivation?: CoreActivation;
}): BattleRuntimeTransactionResult {
  let resolution = input.resolution;
  let completionCursor = initialCompletionCursor({
    transaction: input.transaction,
    pendingData: input.pendingData,
    operation: input.operation,
  });

  if (!runtimeOwnsUnresolvedContinuation(resolution.session)) {
    completionCursor = null;
  }

  while (completionCursor !== null) {
    const step = settleCompletionCursor({
      resolution,
      data: completionCursor,
      moveDamageRoute: input.moveDamageRoute,
      ...optionalProperty("coreActivation", input.coreActivation),
      ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
    });
    if (step.tag === "result") return step.result;
    if (step.tag === "stop") {
      completionCursor = null;
      continue;
    }
    if (step.tag === "resume") {
      resolution = step.resolution;
      completionCursor = step.nextTransaction;
      continue;
    }
    completionCursor = step.nextTransaction;
  }

  const settledIssue = settledStateIssue(resolution.session);
  return settledIssue === undefined
    ? settledActsResult(resolution)
    : transactionDefectResult(resolution, settledIssue);
}

function checkpointOwnerClosedWithAncestor(
  transaction: BattlePendingTransactionData,
  currentIdentity: InterruptCheckpointIdentity,
): boolean {
  return (
    transaction.checkpointOwnership.tag === "interruptFrontier" &&
    currentIdentity !== transaction.checkpointOwnership.checkpoint &&
    transaction.checkpointOwnership.ancestors.some(
      (ancestor) => ancestor === currentIdentity,
    )
  );
}

function transactionOwnerClosedWithAncestor(
  transaction: BattlePendingTransactionData,
  session: BattleRuntimeSession,
): boolean {
  const currentFrame = currentInterruptCheckpoint(session.state);
  if (currentFrame === null || currentFrame.activeInterrupt !== undefined) {
    return false;
  }
  return checkpointOwnerHasAncestor(
    transaction,
    interruptCheckpointIdentity(currentFrame),
  );
}

function transactionOwnsInactiveInterruptDecision(
  transaction: BattlePendingTransactionData,
  resolution: ResolvedResolution,
): boolean {
  const currentFrame = currentInterruptCheckpoint(resolution.session.state);
  if (currentFrame === null || currentFrame.activeInterrupt !== undefined) {
    return false;
  }
  return (
    transaction.checkpointOwnership.tag === "interruptFrontier" &&
    interruptCheckpointIdentity(currentFrame) ===
      transaction.checkpointOwnership.checkpoint &&
    interruptDecisionFrontier(resolution.session.state) !== null
  );
}

function checkpointOwnerHasAncestor(
  transaction: BattlePendingTransactionData,
  currentIdentity: InterruptCheckpointIdentity,
): boolean {
  return (
    transaction.checkpointOwnership.tag === "interruptFrontier" &&
    transaction.checkpointOwnership.ancestors.some(
      (ancestor) => ancestor === currentIdentity,
    )
  );
}

function parentOwnsCheckpoint(
  parent: BattlePendingTransactionData,
  currentIdentity: InterruptCheckpointIdentity,
): boolean {
  return (
    parent.checkpointOwnership.tag === "interruptFrontier" &&
    currentIdentity === parent.checkpointOwnership.checkpoint
  );
}

function refreshParentFrontier(input: {
  readonly resolution: ResolvedResolution;
  readonly parent: BattlePendingTransactionData;
}): RefreshParentFrontierOutcome {
  const parentData = input.parent;
  const currentFrame = currentInterruptCheckpoint(
    input.resolution.session.state,
  );
  if (currentFrame === null || currentFrame.activeInterrupt !== undefined) {
    return { tag: "closed" };
  }
  const currentIdentity = interruptCheckpointIdentity(currentFrame);
  if (checkpointOwnerClosedWithAncestor(parentData, currentIdentity)) {
    return {
      tag: "ownerClosedContinueUnwind",
      nextTransaction: parentData.completion.parent,
    };
  }
  return parentOwnsCheckpoint(parentData, currentIdentity)
    ? retainParentFrontier({ ...input }, parentData)
    : openNestedCheckpoint({ ...input }, currentFrame);
}

function openNestedCheckpoint(
  input: {
    readonly resolution: ResolvedResolution;
    readonly parent: BattlePendingTransactionData;
  },
  currentFrame: NonNullable<ReturnType<typeof currentInterruptCheckpoint>>,
): RefreshParentFrontierOutcome {
  const currentFrontier = interruptDecisionFrontier(
    input.resolution.session.state,
  );
  if (currentFrontier === null) {
    return {
      tag: "ownerRetained",
      result: transactionDefectResult(input.resolution, {
        tag: "interruptFrontierMissingCheckpoint",
      }),
    };
  }
  const nestedSubject = interruptedProcedureSubject(currentFrame.continuation);
  const nestedResolution: NeedsHolesResolution = {
    tag: "needsHoles",
    session: input.resolution.session,
    envelope: {
      checkpoint: snapshotBattle(input.resolution.session.state),
      frontier: currentFrontier,
    },
  };
  const nestedTransaction = createBattlePendingTransaction({
    baseSession: input.resolution.session,
    currentSession: input.resolution.session,
    subject: nestedSubject,
    fills: [],
    frontier: {
      kind: "interruptDecision",
      decisionHole: currentFrontier.decisionHole,
    },
    completion: completionForSubject(nestedSubject, input.parent),
  });
  return Result.isFailure(nestedTransaction)
    ? {
        tag: "ownerRetained" as const,
        result: transactionDefectResult(
          input.resolution,
          nestedTransaction.failure,
        ),
      }
    : {
        tag: "nestedCheckpointOpened" as const,
        result: projectPendingTransactionFrontier(
          nestedResolution,
          nestedTransaction.success.transaction,
          nestedTransaction.success.data.fills,
        ),
      };
}

function retainParentFrontier(
  input: {
    readonly resolution: ResolvedResolution;
  },
  parentData: BattlePendingTransactionData,
): RefreshParentFrontierOutcome {
  const currentFrontier = interruptDecisionFrontier(
    input.resolution.session.state,
  );
  if (currentFrontier === null) {
    return {
      tag: "ownerRetained",
      result: transactionDefectResult(input.resolution, {
        tag: "interruptFrontierMissingCheckpoint",
      }),
    };
  }
  const refreshedResolution: NeedsHolesResolution = {
    tag: "needsHoles",
    session: input.resolution.session,
    envelope: {
      checkpoint: snapshotBattle(input.resolution.session.state),
      frontier: currentFrontier,
    },
  };
  const refreshedTransaction = createBattlePendingTransaction({
    baseSession: parentData.baseSession,
    currentSession: input.resolution.session,
    subject: parentData.subject,
    fills: parentData.fills,
    frontier: {
      kind: "interruptDecision",
      decisionHole: currentFrontier.decisionHole,
    },
    completion: parentData.completion,
  });
  return Result.isFailure(refreshedTransaction)
    ? {
        tag: "ownerRetained" as const,
        result: transactionDefectResult(
          input.resolution,
          refreshedTransaction.failure,
        ),
      }
    : {
        tag: "ownerRetained" as const,
        result: projectPendingTransactionFrontier(
          refreshedResolution,
          refreshedTransaction.success.transaction,
          refreshedTransaction.success.data.fills,
        ),
      };
}

type ResumePendingLayerResult =
  | {
      readonly tag: "resolved";
      readonly resolution: ResolvedResolution;
    }
  | {
      readonly tag: "result";
      readonly result: BattleRuntimeTransactionResult;
    };

function resumePendingLayer(input: {
  readonly resolution: ResolvedResolution;
  readonly data: BattlePendingTransactionData;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}): ResumePendingLayerResult {
  const data = input.data;
  const fills = preparePendingSubjectFills({
    session: input.resolution.session,
    accepted: data.fills,
    submitted: [],
  });
  const currentCheckpoint = currentInterruptCheckpoint(
    input.resolution.session.state,
  );
  const resumed =
    currentCheckpoint === null
      ? resolveRoutedBattleRuntimeSubject({
          session: input.resolution.session,
          moveDamageRoute: input.moveDamageRoute,
          ...optionalProperty(
            "procedureRoute",
            pendingProcedureRoutes.get(data.transaction)?.route,
          ),
          subject: data.subject,
          fills,
          ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
        })
      : resolveRoutedBattleRuntimeSubjectForReplay({
          session: input.resolution.session,
          moveDamageRoute: input.moveDamageRoute,
          ...optionalProperty(
            "procedureRoute",
            pendingProcedureRoutes.get(data.transaction)?.route,
          ),
          subject: data.subject,
          fills,
          handledInterruptOccurrence:
            handledInterruptOccurrenceForCheckpoint(currentCheckpoint),
          ...optionalProperty("statBlockCatalog", input.statBlockCatalog),
        });
  return Match.value(resumed).pipe(
    Match.when({ tag: "invalid" }, (invalid) => ({
      tag: "result" as const,
      result: transactionInvalidResult(invalid, data.transaction),
    })),
    Match.when({ tag: "needsHoles" }, (needsHoles) => ({
      tag: "result" as const,
      result: transactionNeedsHolesResult(
        {
          session: input.resolution.session,
          ...optionalProperty(
            "procedureRoute",
            pendingProcedureRoutes.get(data.transaction)?.route,
          ),
          transaction: data.transaction,
          pendingData: data,
          operation: {
            kind: "ordinarySubject",
            subject: data.subject,
            fills: [],
          },
        },
        needsHoles,
      ),
    })),
    Match.when({ tag: "resolved" }, (resolved) => ({
      tag: "resolved" as const,
      resolution: resolved,
    })),
    Match.exhaustive,
  );
}

function settledActsResult(
  resolution: ResolvedResolution,
): BattleRuntimeTransactionResult {
  const acts = discoverBattleActs(resolution.session);
  const nonEmptyActs = nonEmpty(acts);
  return Option.match(Option.fromNullishOr(nonEmptyActs), {
    onNone: () =>
      transactionDefectResult(resolution, { tag: "emptyActsAtSettledPoint" }),
    onSome: (acts) => ({
      tag: "settled" as const,
      resolution,
      session: resolution.session,
      acts,
    }),
  });
}

function settledStateIssue(
  session: BattleRuntimeSession,
): BattleRuntimeTransactionDefect | undefined {
  if (session.state.subjectResolutionPhase.kind === "subjectContinuation") {
    return { tag: "unsettledSubjectContinuation" };
  }
  return !battleHasUnresolvedInterruptWork(session)
    ? undefined
    : {
        tag: "unsettledInterruptStack",
        depth: battleReplayStackDepth(session.state.interruptStack.length),
      };
}

function runtimeOwnsUnresolvedContinuation(
  session: BattleRuntimeSession,
): boolean {
  return (
    session.state.subjectResolutionPhase.kind === "subjectContinuation" ||
    battleHasUnresolvedInterruptWork(session)
  );
}

function battleHasUnresolvedInterruptWork(
  session: BattleRuntimeSession,
): boolean {
  return session.state.interruptStack.some(
    (frame) => !isStandaloneInterruptFrame(frame),
  );
}

function transactionInvalidResult(
  resolution: InvalidResolution,
  transaction: BattlePendingTransaction | null,
): BattleRuntimeTransactionResult {
  return { tag: "invalid", resolution, transaction };
}

function transactionDefectResult(
  resolution: BattleRuntimeResolutionResult,
  issue: BattleRuntimeTransactionDefect,
): BattleRuntimeTransactionResult {
  return {
    tag: "defect",
    resolution,
    issue,
  };
}

function invalidTransactionResolution(
  session: BattleRuntimeSession,
  message: string,
): InvalidResolution {
  return {
    tag: "invalid",
    session,
    reason: "staleSubject",
    message,
    envelope: currentBattleCheckpointFrontierEnvelope(session),
  };
}

function invalidTransactionRetryResolution(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction | null,
  failure: Pick<InvalidResolution, "reason" | "message">,
): InvalidResolution {
  const pending =
    transaction === null
      ? null
      : battlePendingTransactionEnvelopeForSession(transaction, session);
  return {
    tag: "invalid",
    session,
    reason: failure.reason,
    message: failure.message,
    envelope:
      pending !== null && pending.tag === "valid"
        ? pending.envelope
        : currentBattleCheckpointFrontierEnvelope(session),
  };
}

function transactionOperationAdmissionMessage(
  issue: BattleRuntimeTransactionOperationAdmissionIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "foreignTransaction" },
      () => "The pending battle transaction is not owned by this runtime.",
    ),
    Match.when(
      { tag: "interruptRequiresPendingTransaction" },
      () => "An interrupt decision requires a pending battle transaction.",
    ),
    Match.when(
      { tag: "interruptDecisionRequiresInterruptFrontier" },
      () =>
        "An interrupt decision requires a pending interrupt-decision frontier.",
    ),
    Match.when(
      { tag: "ordinarySubjectRequiresOrdinaryFrontier" },
      () =>
        "An ordinary subject operation cannot run while an interrupt-decision frontier is pending.",
    ),
    Match.when(
      { tag: "repeatedReadyTrigger" },
      () =>
        "A report-ready trigger cannot be repeated while its interrupt decision is pending.",
    ),
    Match.when(
      { tag: "readyTriggerOverlayRequiresInterruptFrontier" },
      () =>
        "A report-ready trigger may overlay only a different subject's interrupt frontier.",
    ),
    Match.when(
      { tag: "differentPendingSubject" },
      () => "A pending battle transaction owns a different subject.",
    ),
    Match.exhaustive,
  );
}

function acceptedFillsForInterrupt(
  fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
): readonly BattleFill[] {
  return Match.value(fill.value).pipe(
    Match.when({ kind: "decline" }, () => []),
    Match.when({ kind: "resolve" }, ({ choice }) => choice.fills),
    Match.exhaustive,
  );
}

function appendFills(
  accepted: readonly BattleFill[],
  submitted: readonly BattleFill[],
): readonly BattleFill[] {
  return Object.freeze([...accepted, ...submitted]);
}

/**
 * The fills after answering the pending ordinary frontier. When that frontier
 * asks a hole again (a roll asked again with its after-roll decisions), the
 * submitted fill for that hole replaces the accepted one instead of filling
 * the hole twice.
 */
function fillsAnsweringPendingFrontier(
  accepted: readonly BattleFill[],
  submitted: readonly BattleFill[],
  frontier: BattlePendingTransactionFrontier,
): readonly BattleFill[] {
  return appendFills(
    pendingFrontierRetainedPrefix(accepted, submitted, frontier),
    submitted,
  );
}

function pendingFrontierRetainedPrefix(
  accepted: readonly BattleFill[],
  submitted: readonly BattleFill[],
  frontier: BattlePendingTransactionFrontier,
): readonly BattleFill[] {
  if (frontier.kind !== "ordinaryHoles") return accepted;
  const askedHoleIds = new Set(frontier.holes.map((hole) => hole.holeId));
  const answers = submitted.filter(({ holeId }) => askedHoleIds.has(holeId));
  return accepted.filter(
    (fill) =>
      !answers.some(
        (answer) =>
          answer.holeId === fill.holeId && !isTargetAfterItsFacts(fill, answer),
      ),
  );
}

export const PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE =
  "A hole asked again keeps its accepted fill; only after-roll decisions, and what follows from the roll they leave, may be added to it.";

/**
 * The issue with fills that answer holes the pending frontier asks again: each
 * must keep the accepted fill for that hole, adding only after-roll decisions
 * (rerolls, added dice, the choice to succeed) after the accepted ones, and what
 * follows from the roll they leave ({@link battleResubmittedFillKeepsAcceptedFill}).
 */
function pendingFrontierResubmissionIssue(
  accepted: readonly BattleFill[],
  submitted: readonly BattleFill[],
  frontier: BattlePendingTransactionFrontier,
): string | null {
  if (frontier.kind !== "ordinaryHoles") {
    return null;
  }
  const askedHoleIds = new Set(frontier.holes.map((hole) => hole.holeId));
  return submitted.some((fill) => {
    if (!askedHoleIds.has(fill.holeId)) return false;
    const previous = accepted.find(
      (candidate) => candidate.holeId === fill.holeId,
    );
    return (
      previous !== undefined &&
      !isTargetAfterItsFacts(previous, fill) &&
      !battleResubmittedFillKeepsAcceptedFill(previous, fill)
    );
  })
    ? PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE
    : null;
}

/**
 * The facts that came with a Reaction's decision leave its question for the
 * target open, and stand beside its answer.
 */
const isTargetAfterItsFacts = (previous: BattleFill, fill: BattleFill) =>
  previous.kind === "targetSpatialFacts" && fill.kind === "targetChoice";

function nonEmpty<T>(
  values: readonly T[],
): ReadonlyNonEmptyArray<T> | undefined {
  const [first, ...rest] = values;
  return first === undefined ? undefined : [first, ...rest];
}

function validateRetainedAttackBurstProgress(
  state: RetainedBattleState,
): Result.Result<void, string> {
  const phaseIssue = retainedAttackBurstPhaseIssue(state);
  if (phaseIssue !== null) return Result.fail(phaseIssue);
  for (const entry of state.interruptStack) {
    const continuation =
      entry.kind === "interruptCheckpoint"
        ? entry.frame.continuation
        : entry.kind === "replayContinuation"
          ? entry.continuation
          : undefined;
    if (continuation === undefined) continue;
    const issue = retainedAttackBurstContinuationIssue(state, continuation);
    if (issue !== null) return Result.fail(issue);
  }
  return Result.succeed(undefined);
}

function retainedAttackBurstContinuationIssue(
  state: RetainedBattleState,
  continuation: BattleInterruptedProcedure,
): string | null {
  const glyphIssue = retainedAttackBurstGlyphIssue(continuation);
  if (glyphIssue !== null) return glyphIssue;
  const progress = continuation.acceptedAttackBurstAttack;
  if (
    continuation.kind === "afterDamageSequence" &&
    continuation.resumeSpellFills !== undefined
  ) {
    if (progress === undefined)
      return "A saved spell damage continuation requires its settled attack owner.";
    if (
      canonicalStructuralKey(continuation.resumeSpellFills) !==
      canonicalStructuralKey(progress.fills)
    )
      return "A saved spell damage continuation cannot replace its accepted attack answers.";
  }
  return progress === undefined
    ? null
    : attackBurstProgressIssue(
        state,
        interruptedProcedureSubject(continuation),
        progress,
      );
}

function retainedAttackBurstPhaseIssue(
  state: RetainedBattleState,
): string | null {
  const phase = state.subjectResolutionPhase;
  if (
    phase.kind === "subjectContinuation" &&
    phase.acceptedAttackBurstAttack !== undefined
  ) {
    const issue = attackBurstProgressIssue(
      state,
      phase.subject,
      phase.acceptedAttackBurstAttack,
    );
    if (issue !== null) return issue;
  }
  return null;
}

function retainedAttackBurstGlyphIssue(
  continuation: BattleInterruptedProcedure,
): string | null {
  if (continuation.kind !== "afterDamageSequence") return null;
  if (continuation.resumeGlyphStoredSpellReleaseReplay === undefined)
    return continuation.resumeSpellFills !== undefined &&
      continuation.acceptedAttackBurstAttack?.castResourcesSpent === false
      ? "A stored spell's settled hit requires its original Glyph release context."
      : null;
  return retainedGlyphDamageOwnerIssue(continuation);
}

function retainedGlyphDamageOwnerIssue(
  continuation: Extract<
    BattleInterruptedProcedure,
    { kind: "afterDamageSequence" }
  >,
): string | null {
  return continuation.subject.tag === "actionSpell" &&
    continuation.resumeSpellFills !== undefined &&
    continuation.acceptedAttackBurstAttack?.castResourcesSpent === false
    ? null
    : "A saved Glyph damage continuation requires its original stored spell owner.";
}
