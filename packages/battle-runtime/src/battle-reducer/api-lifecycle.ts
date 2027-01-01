import {
  attunementEndFacts,
  creatureWithoutAttunement,
} from "../attunement-end.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-initiative-roll-mode
// Public battle lifecycle API and Initial Initiative setup workflow.
// KERNEL-COVERAGE: runtime-owner CHARACTER.LIFECYCLE.LAYER_PROJECTION BATTLE.COMPOSITION.REDUCER_SPINE_CONTRACT BATTLE.COMPOSITION.REDUCER_ROUTE_CONNECTOR

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.initiative-proficiency-and-swap unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.remarkable-athlete unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff

import { combatantConditions } from "./combatant-conditions.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  createScoredInitiativeStack,
  insertAtOrderIndex,
  swapInitialInitiativeScores,
} from "@dnd/shared-algebras/initiative-algebra";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";

import { Result } from "effect";

import * as Option from "effect/Option";

import { Match } from "effect";

import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleStartInput,
  StartBattle,
} from "../battle-start-protocol.ts";
import {
  projectAuthoredStatBlockBattleInit,
  type AuthoredStatBlockBattleInitInput,
  type BattleCreatureAdmissionInit,
  type BattleCreatureInit,
} from "../battle-init.ts";
import {
  battleRuntimeContextFromCharacterAdmission,
  battleRuntimeSessionFromAdmittedContext,
  characterWeaponPresentationSource,
  type BattleRuntimeContext,
  type BattleRuntimeSession,
  type CharacterBattleRuntimeContext,
  type BattleStatBlockPresentationSource,
} from "../battle-runtime-context.ts";

import {
  BattleId,
  CombatantId,
  battleExecutionScopeCursor,
  battleExecutionScopeInitialOrNextOrdinal,
  battleExecutionScopeOrdinal,
} from "../identity.ts";
import type { BattleUnitSupportProfileIssue } from "../unit-feature-support.ts";
import { battleStatBlockProjectionFailureMessage } from "../stat-block-projection-failure.ts";

import {
  characterSummonableCreatures,
  spellcastingWithRunnableStatBlocks,
} from "../character-summonable-creatures.ts";
import {
  battleWithShapeShiftForms,
  characterShapeShiftForms,
} from "../character-shape-shift-forms.ts";
import {
  admitCharacterSpellInvocationBindings,
  bindSpellScopedClassFeatures,
} from "../character-execution-admission.ts";
import {
  battleCreatureStateAdmissionFromInit,
  combatantInitiativeInsertionIndex,
  hidePrerequisitesReferenceCombatantsIssues,
  isCharacterBattleCreatureState,
  positiveHpUnconsciousInitIssue,
} from "./creature-state.ts";
import { characterBoundWeaponAttacks } from "./creature-state-queries.ts";
import { wornItemAbilityCheckTerms } from "./worn-items.ts";
import { initiativeRollMode } from "./ability-check-roll-mode-collector.ts";
import { admittedSpellActs } from "./spells-profiles.ts";
import { spellProcedureMapNonEmpty } from "./spell-procedure-profiles/spell-mechanics-admission.ts";
import type {
  RegisteredAdmittedStaticSpellMechanics,
  RegisteredSpellProcedureAdmissionIssue,
} from "./spell-procedure-profiles/registry.ts";

import {
  battleStateInitIssueLeaves,
  battleStateInitIssue,
  battleStateInitIssueMessage,
  battleStateInitIssues,
  duplicateCombatantIdIssue,
} from "./domain-helpers.ts";

import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { creatureWithinHitPointMaximum } from "./damage-apply.ts";
import { battleAfterEmanationAuraSuppressionLapses } from "./emanation-aura-lapse.ts";
import { admitInitialHandGrapples } from "./initial-grapples.ts";
import { stateWithDueMeleeHitRetaliatoryDamage } from "./melee-hit-retaliatory-damage.ts";
import { battleWithoutEndedShapeShifts } from "./spell-shape-shift.ts";
import { subjectIsInProgress } from "./subject-in-progress.ts";
import { advancePastActorWithoutTurns } from "./turn-boundary-lifecycle.ts";

/**
 * The battle without these combatants. Removing an aura's Paladin ends its
 * cover of the creatures it shielded, so a stored Incapacitated it suppressed
 * ends their Concentration and grapples. A creature that a removed caster's
 * spell put in another form turns back. The removal ends any open procedure,
 * so damage its hits noted between the remaining creatures is due. When the
 * creature whose turn it is leaves, the next one that takes turns starts its own.
 */
export function removeBattleCombatants(
  input: Parameters<typeof removeCombatantsFromBattle>[0],
): ReturnType<typeof removeCombatantsFromBattle> {
  return Result.map(removeCombatantsFromBattle(input), (removed) => {
    const state = stateWithDueMeleeHitRetaliatoryDamage(
      battleAfterEmanationAuraSuppressionLapses(
        input.state,
        battleWithinHitPointMaximums(battleWithoutEndedShapeShifts(removed)),
      ),
    );
    return subjectIsInProgress(state)
      ? state
      : advancePastActorWithoutTurns(state);
  });
}

/**
 * Aid that a removed caster gave takes only the Hit Points above the creature's
 * remaining maximum along: it isn't over, the battle just stops tracking it
 * (ASSUMPTIONS A183).
 */
const battleWithinHitPointMaximums = (state: BattleState): BattleState => ({
  ...state,
  combatants: new Map(
    [...state.combatants].map(([id, combatant]) => [
      id,
      creatureWithinHitPointMaximum(combatant),
    ]),
  ),
});

import type {
  BattleCreatureState,
  StatBlockBattleCreatureState,
  BattleExecutionScopeAllocation,
  BattleShapeShiftForm,
  BattleState,
  BattleStateInitIssueFacts,
  BattleStateInitIssue,
  BattleStateInitLeafIssue,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type {
  BattleInitializationIssue,
  BattleInitializationIssueFact,
  BattleInitializationIssueFacts,
  BattleInitializationLeafIssue,
  BattleProjectedCombatantAdmissionLeafIssue,
} from "../battle-initialization-issue.ts";
import { battleProjectedCombatantAdmissionLeafIssueMessage } from "../battle-initialization-issue.ts";
import {
  INITIAL_ROUND,
  INITIAL_TURN_RESOURCES,
} from "./battle-runtime-protocol.ts";

function isNonEmptyReadonlyArray<T>(
  values: readonly T[],
): values is ReadonlyNonEmptyArray<T> {
  return values.length > 0;
}

function admissionIssueToInitIssue(
  issue: BattleStateInitLeafIssue | BattleUnitSupportProfileIssue,
): BattleStateInitLeafIssue {
  if (issue.tag === "battleUnitSupportProfileIssue") {
    return { tag: "battleStateInitIssue", message: issue.message };
  }
  return issue;
}

function battleInitializationIssue(
  facts: BattleStateInitIssueFacts,
  message: string,
  ownerPath?: readonly (string | number)[],
): Extract<
  BattleInitializationLeafIssue,
  { readonly tag: "battleStateInitIssue" }
> {
  return {
    tag: "battleStateInitIssue",
    message,
    ...facts,
    ...(ownerPath === undefined ? {} : { ownerPath }),
  };
}

function characterSpellProcedureInitializationIssue(
  combatantId: CombatantId,
  issue: RegisteredSpellProcedureAdmissionIssue | BattleUnitSupportProfileIssue,
  issueIndex: number,
  ownerPath?: readonly (string | number)[],
): Extract<
  BattleInitializationLeafIssue,
  | { readonly tag: "battleStateInitIssue" }
  | { readonly kind: "characterSpellProcedureInvalid" }
> {
  if (issue.tag === "battleUnitSupportProfileIssue")
    return battleInitializationIssue(
      {
        kind: "characterAdmissionInvalid",
        combatantId,
        phase: "executionBindings",
        issueIndex,
      },
      issue.message,
      ownerPath,
    );
  return {
    tag: "battleAdmissionInitIssue",
    kind: "characterSpellProcedureInvalid",
    combatantId,
    issueIndex,
    cause: issue,
    ...(ownerPath === undefined ? {} : { ownerPath }),
  };
}

function battleInitializationLeafIssueFromStateIssue(
  issue: BattleStateInitLeafIssue,
  fallbackFacts: BattleStateInitIssueFacts,
  ownerPath?: readonly (string | number)[],
): BattleInitializationLeafIssue {
  if (issue.tag === "statBlockResourceGraphIssue") {
    if (!("combatantId" in fallbackFacts) || ownerPath === undefined) {
      return battleInitializationIssue(
        fallbackFacts,
        battleStateInitIssueMessage(issue),
        ownerPath,
      );
    }
    return {
      tag: issue.tag,
      issues: issue.issues,
      combatantId: fallbackFacts.combatantId,
      ownerPath,
    };
  }
  const resolvedOwnerPath = issue.ownerPath ?? ownerPath;
  if (issue.tag === "weaponLoadoutMismatch") {
    return resolvedOwnerPath === undefined
      ? issue
      : { ...issue, ownerPath: resolvedOwnerPath };
  }
  if ("kind" in issue) {
    return resolvedOwnerPath === undefined
      ? issue
      : { ...issue, ownerPath: resolvedOwnerPath };
  }
  return {
    ...issue,
    ...fallbackFacts,
    ...(resolvedOwnerPath === undefined
      ? {}
      : { ownerPath: resolvedOwnerPath }),
  };
}

function battleInitializationIssueFromLeafIssues(
  issues: ReadonlyNonEmptyArray<BattleInitializationLeafIssue>,
): Result.Result<never, BattleInitializationIssue> {
  const [first, second, ...rest] = issues;
  return second === undefined
    ? Result.fail(first)
    : Result.fail({
        tag: "battleStateInitIssues",
        issues: [first, second, ...rest],
      });
}

function battleInitializationFactsForAdmission(
  combatant: BattleCreatureAdmissionInit,
  issue: BattleStateInitLeafIssue | BattleUnitSupportProfileIssue,
  issueIndex: number,
): BattleStateInitIssueFacts {
  return issue.tag === "battleUnitSupportProfileIssue"
    ? {
        kind: "characterAdmissionInvalid",
        combatantId: combatant.combatantId,
        phase: "executionBindings",
        issueIndex,
      }
    : {
        kind: "runtimeAdmissionInvalid",
        combatantId: combatant.combatantId,
        origin:
          combatant.creatureInit.kind === "character"
            ? "character"
            : "statBlock",
        issueIndex,
      };
}

export function battleStateInitIssueFromAdmissionIssues(
  issues: ReadonlyNonEmptyArray<
    BattleStateInitLeafIssue | BattleUnitSupportProfileIssue
  >,
): Result.Result<never, BattleStateInitIssue> {
  const first = admissionIssueToInitIssue(issues[0]);
  if (issues.length === 1) {
    return Result.fail(first);
  }
  const second = admissionIssueToInitIssue(issues[1]);
  const rest = issues.slice(2).map(admissionIssueToInitIssue);
  return battleStateInitIssues(first, second, ...rest);
}

const InitialInitiativeSetupBrand: unique symbol = Symbol(
  "InitialInitiativeSetup",
);
const InitialInitiativeSetupOpen: unique symbol = Symbol(
  "InitialInitiativeSetupOpen",
);
const InitialInitiativeSetupHasConsumedSwap: unique symbol = Symbol(
  "InitialInitiativeSetupHasConsumedSwap",
);
const InitialInitiativeSetupConsumeSwap: unique symbol = Symbol(
  "InitialInitiativeSetupConsumeSwap",
);
const InitialInitiativeSetupFinish: unique symbol = Symbol(
  "InitialInitiativeSetupFinish",
);

class InitialInitiativeSetupWorkflow {
  readonly [InitialInitiativeSetupBrand] = true;
  #state: BattleState;
  readonly #context: BattleRuntimeContext;
  #setupOpen = true;
  readonly #consumedInitiativeSwapSources = new Set<CombatantId>();

  constructor(session: BattleRuntimeSession) {
    this.#state = session.state;
    this.#context = session.context;
  }

  retainContinuation(): InitialInitiativeContinuation {
    return {
      session: battleRuntimeSessionFromAdmittedContext(
        this.#state,
        this.#context,
      ),
      consumedSwapSources: [...this.#consumedInitiativeSwapSources],
      open: this.#setupOpen,
    };
  }

  static restore(
    continuation: InitialInitiativeContinuation,
  ): InitialInitiativeSetupWorkflow {
    const setup = new InitialInitiativeSetupWorkflow(continuation.session);
    setup.#setupOpen = continuation.open;
    for (const source of continuation.consumedSwapSources)
      setup.#consumedInitiativeSwapSources.add(source);
    return setup;
  }

  get state(): BattleState {
    return this.#state;
  }

  get [InitialInitiativeSetupOpen](): boolean {
    return this.#setupOpen;
  }

  [InitialInitiativeSetupHasConsumedSwap](sourceId: CombatantId): boolean {
    return this.#consumedInitiativeSwapSources.has(sourceId);
  }

  [InitialInitiativeSetupConsumeSwap](
    sourceId: CombatantId,
    state: BattleState,
  ): void {
    this.#consumedInitiativeSwapSources.add(sourceId);
    this.#state = state;
  }

  [InitialInitiativeSetupFinish](): BattleRuntimeSession {
    this.#setupOpen = false;
    return battleRuntimeSessionFromAdmittedContext(this.#state, this.#context);
  }
}

export function battleInitializationIssueLeaves(
  issue: BattleInitializationIssue,
): ReadonlyNonEmptyArray<BattleInitializationLeafIssue> {
  return Match.value(issue).pipe(
    Match.when({ tag: "battleStateInitIssues" }, ({ issues }) => {
      const [firstIssue, ...restIssues] = issues;
      return prependBattleInitializationLeaves(
        battleInitializationIssueLeaves(firstIssue),
        restIssues.flatMap(battleInitializationIssueLeaves),
      );
    }),
    Match.when({ tag: "battleStateInitIssue" }, battleInitializationLeafList),
    Match.when(
      { tag: "battleAdmissionInitIssue" },
      battleInitializationLeafList,
    ),
    Match.when(
      { tag: "statBlockResourceGraphIssue" },
      battleInitializationLeafList,
    ),
    Match.when(
      { tag: "statBlockProjectionFailure" },
      battleInitializationLeafList,
    ),
    Match.when({ tag: "weaponLoadoutMismatch" }, battleInitializationLeafList),
    Match.exhaustive,
  );
}

export function battleInitializationIssueMessage(
  issue: BattleInitializationIssue,
): string {
  return battleInitializationIssueLeaves(issue)
    .map((leaf) =>
      Match.value(leaf).pipe(
        Match.discriminatorsExhaustive("tag")({
          battleStateInitIssue: battleStateInitIssueMessage,
          battleAdmissionInitIssue:
            battleProjectedCombatantAdmissionLeafIssueMessage,
          statBlockResourceGraphIssue: battleStateInitIssueMessage,
          statBlockProjectionFailure: ({ failure }) =>
            battleStatBlockProjectionFailureMessage(failure),
          weaponLoadoutMismatch: battleStateInitIssueMessage,
        }),
      ),
    )
    .join(" ");
}

function battleInitializationLeafList(
  leaf: BattleInitializationLeafIssue,
): ReadonlyNonEmptyArray<BattleInitializationLeafIssue> {
  return [leaf];
}

function prependBattleInitializationLeaves(
  first: ReadonlyNonEmptyArray<BattleInitializationLeafIssue>,
  rest: readonly BattleInitializationLeafIssue[],
): ReadonlyNonEmptyArray<BattleInitializationLeafIssue> {
  const [firstLeaf, ...restLeaves] = first;
  return [firstLeaf, ...restLeaves, ...rest];
}

export function battleInitializationIssueFactFields(
  facts: BattleInitializationIssueFacts,
): BattleInitializationIssueFact {
  return Match.value(facts).pipe(
    Match.discriminatorsExhaustive("kind")({
      emptyRoster: ({ kind }) => ({ reason: kind }),
      duplicateCombatantId: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      ammunitionStockInvalid: ({ kind, combatantId, ammunition }) => ({
        reason: kind,
        combatantId,
        ammunition,
      }),
      currentHpExceedsMaximum: ({
        kind,
        combatantId,
        currentHp,
        maximumHp,
      }) => ({
        reason: kind,
        combatantId,
        currentHp,
        maximumHp,
      }),
      positiveHpUnconsciousInvalid: ({ kind, combatantId, requirement }) => ({
        reason: kind,
        combatantId,
        requirement,
      }),
      zeroHpLifecycleInvalid: ({ kind, combatantId, requirement }) => ({
        reason: kind,
        combatantId,
        requirement,
      }),
      initialConditionImmune: ({ kind, combatantId, condition }) => ({
        reason: kind,
        combatantId,
        condition,
      }),
      initialGrappledWithoutGrapple: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      statBlockSourceInvalid: ({ kind, statBlockId, constraint }) => ({
        reason: kind,
        statBlockId,
        constraint,
      }),
      statBlockCombatantInvalid: ({ kind, combatantId, constraint }) => ({
        reason: kind,
        combatantId,
        constraint,
      }),
      characterClassLevelsInvalid: ({ kind, combatantId, issueIndex }) => ({
        reason: kind,
        combatantId,
        issueIndex,
      }),
      characterSupportProjectionInvalid: ({
        kind,
        combatantId,
        issueIndex,
      }) => ({
        reason: kind,
        combatantId,
        issueIndex,
      }),
      characterResourceInvalid: ({ kind, combatantId, issueIndex }) => ({
        reason: kind,
        combatantId,
        issueIndex,
      }),
      characterFeatureInvalid: ({ kind, combatantId, issueIndex }) => ({
        reason: kind,
        combatantId,
        issueIndex,
      }),
      characterSpellcastingInvalid: ({ kind, combatantId, issueIndex }) => ({
        reason: kind,
        combatantId,
        issueIndex,
      }),
      statBlockSpellAdmissionInvalid: ({ kind, combatantId, cause }) => ({
        reason: kind,
        combatantId,
        cause,
      }),
      characterSpellProcedureInvalid: ({
        kind,
        combatantId,
        issueIndex,
        cause,
      }) => ({
        reason: kind,
        combatantId,
        issueIndex,
        cause,
      }),
      characterInvocationSpellAccessInvalid: ({
        kind,
        combatantId,
        accessIndex,
        cause,
      }) => ({
        reason: kind,
        combatantId,
        accessIndex,
        cause,
      }),
      characterAdmissionInvalid: ({
        kind,
        combatantId,
        phase,
        issueIndex,
      }) => ({
        reason: kind,
        combatantId,
        phase,
        issueIndex,
      }),
      executionScopeUnavailable: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      runtimeContextMissing: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      weaponPresentationUnavailable: ({
        kind,
        combatantId,
        weaponUnitId,
        availability,
      }) => ({
        reason: kind,
        combatantId,
        weaponUnitId,
        availability,
      }),
      hidePrerequisiteReferencesUnknownCombatant: ({
        kind,
        combatantId,
        referencedCombatantId,
      }) => ({
        reason: kind,
        combatantId,
        referencedCombatantId,
      }),
      hidePrerequisiteSelfReference: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      initialGrappleInvalid: ({
        kind,
        grappleIndex,
        grapplerId,
        targetId,
        rejection,
      }) => ({
        reason: kind,
        grappleIndex,
        grapplerId,
        targetId,
        rejection,
      }),
      initialCombatantOrderMissing: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      initialInitiativeInvalid: ({ kind, initializationReason }) => ({
        reason: kind,
        initializationReason,
      }),
      runtimeAdmissionInvalid: ({ kind, combatantId, origin, issueIndex }) => ({
        reason: kind,
        combatantId,
        origin,
        issueIndex,
      }),
      openingTurnStartInvalid: ({ kind, combatantId }) => ({
        reason: kind,
        combatantId,
      }),
      companionOwnerMissing: ({ kind, ownerId }) => ({
        reason: kind,
        ownerId,
      }),
      companionDurableIdentityMissing: ({ kind, ownerId }) => ({
        reason: kind,
        ownerId,
      }),
      companionOwnerAlreadyHasCompanion: ({ kind, ownerId }) => ({
        reason: kind,
        ownerId,
      }),
      companionDurableIdentityInUse: ({
        kind,
        ownerId,
        durableCompanionId,
        existingOwnerId,
      }) => ({
        reason: kind,
        ownerId,
        durableCompanionId,
        existingOwnerId,
      }),
      companionManifestationInvalid: ({ kind, ownerId, requirement }) => ({
        reason: kind,
        ownerId,
        requirement,
      }),
      companionFormStatBlockMissing: ({
        kind,
        formAccess,
        resolvedStatBlockId,
      }) => ({
        reason: kind,
        formAccess,
        resolvedStatBlockId,
      }),
      companionFormAccessMismatch: ({
        kind,
        storedFormAccess,
        eligibilityFormAccess,
      }) => ({
        reason: kind,
        storedFormAccess,
        eligibilityFormAccess,
      }),
      companionFormResolvedStatBlockMismatch: ({
        kind,
        formAccess,
        expectedStatBlockId,
        resolvedStatBlockId,
      }) => ({
        reason: kind,
        formAccess,
        expectedStatBlockId,
        resolvedStatBlockId,
      }),
      companionFormSelectionStatBlockMissing: ({
        kind,
        formAccess,
        selectedStatBlockId,
      }) => ({
        reason: kind,
        formAccess,
        selectedStatBlockId,
      }),
      companionFormSelectionStatBlockInvalid: ({
        kind,
        formAccess,
        selectedStatBlockId,
        expectedCreatureType,
        expectedChallengeRating,
      }) => ({
        reason: kind,
        formAccess,
        selectedStatBlockId,
        expectedCreatureType,
        expectedChallengeRating,
      }),
      companionFormSpecialFormUnknown: ({ kind, formAccess, formId }) => ({
        reason: kind,
        formAccess,
        formId,
      }),
      companionFormNormalFormIneligible: ({ kind, formAccess, formId }) => ({
        reason: kind,
        formAccess,
        formId,
      }),
      companionCombatantAdmissionInvalid: ({
        kind,
        ownerId,
        companionCombatantId,
      }) => ({
        reason: kind,
        ownerId,
        companionCombatantId,
      }),
      companionInitialInitiativeInvalid: ({
        kind,
        ownerId,
        companionCombatantId,
        requirement,
      }) => ({
        reason: kind,
        ownerId,
        companionCombatantId,
        requirement,
      }),
      companionOwnerRuntimeContextMissing: ({ kind, ownerId }) => ({
        reason: kind,
        ownerId,
      }),
      companionPresentationStatBlockMissing: ({
        kind,
        companionCombatantId,
        statBlockId,
      }) => ({
        reason: kind,
        companionCombatantId,
        statBlockId,
      }),
      companionPresentationCombatantMissing: ({
        kind,
        companionCombatantId,
        statBlockId,
      }) => ({
        reason: kind,
        companionCombatantId,
        statBlockId,
      }),
    }),
  );
}

export type InitialInitiativeSetup = InitialInitiativeSetupWorkflow;

export type InitialInitiativeContinuation = {
  readonly session: BattleRuntimeSession;
  readonly consumedSwapSources: readonly CombatantId[];
  readonly open: boolean;
};

export function retainInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): InitialInitiativeContinuation {
  return setup.retainContinuation();
}

export function restoreInitialInitiativeSetup(
  continuation: InitialInitiativeContinuation,
): InitialInitiativeSetup {
  return InitialInitiativeSetupWorkflow.restore(continuation);
}

export type { BattleStartInput } from "../battle-start-protocol.ts";

export function startBattleWithInitialInitiativeSetup(
  input: BattleStartInput,
): Result.Result<InitialInitiativeSetup, BattleInitializationIssue> {
  const session = admitBattle(input);
  return Result.isFailure(session)
    ? Result.fail(session.failure)
    : Result.succeed(initialInitiativeSetupState(session.success));
}

/**
 * Close initial-initiative setup. The opening turn hasn't started: the
 * public `finishInitialInitiativeSetup` starts it, now that no swap can change
 * the first participant.
 */
export function closeInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): BattleRuntimeSession {
  return setup[InitialInitiativeSetupFinish]();
}

function initialInitiativeSetupState(
  session: BattleRuntimeSession,
): InitialInitiativeSetup {
  return new InitialInitiativeSetupWorkflow(session);
}

/** The roll mode of the combatant's Initiative, from the check collector. */
export function requiredInitiativeRollModeForCombatant(
  state: BattleState,
  combatantId: CombatantId,
): AttackRollMode | undefined {
  return initiativeRollMode(state, combatantId);
}

/** The item bonus to include when calculating the supplied Initiative score. */
export function initiativeItemBonusForCombatant(
  state: BattleState,
  combatantId: CombatantId,
): number | undefined {
  const combatant = state.combatants.get(combatantId);
  return combatant === undefined
    ? undefined
    : wornItemAbilityCheckTerms(state, combatant).reduce(
        (bonus, term) => bonus + term.delta.amount,
        0,
      );
}

type ValidBattleCreatureAdmission = Extract<
  ReturnType<typeof battleCreatureStateAdmissionFromInit>,
  { readonly tag: "admitted" }
>;

type InitialBattleAdmissionAccumulator = {
  readonly statBlockSpellAdmissionPlans: Map<
    CombatantId,
    StatBlockSpellInvocationAdmissionPlan
  >;
  readonly initializationIssues: BattleInitializationLeafIssue[];
  readonly seenCombatantIds: Set<CombatantId>;
  readonly combatants: Map<CombatantId, BattleCreatureState>;
  readonly executionScopeCursors: Map<
    CombatantId,
    BattleExecutionScopeAllocation
  >;
  readonly characterContexts: Map<CombatantId, CharacterBattleRuntimeContext>;
  readonly statBlockPresentations: Map<
    CombatantId,
    BattleStatBlockPresentationSource
  >;
};

function initialBattleAdmissionAccumulator(): InitialBattleAdmissionAccumulator {
  return {
    statBlockSpellAdmissionPlans: new Map(),
    initializationIssues: [],
    seenCombatantIds: new Set(),
    combatants: new Map(),
    executionScopeCursors: new Map(),
    characterContexts: new Map(),
    statBlockPresentations: new Map(),
  };
}

function appendDuplicateCombatantIssue(
  accumulator: InitialBattleAdmissionAccumulator,
  combatant: Pick<BattleCreatureInit, "combatantId">,
  ownerPath: readonly (string | number)[],
): boolean {
  const duplicate = accumulator.seenCombatantIds.has(combatant.combatantId);
  accumulator.seenCombatantIds.add(combatant.combatantId);
  if (!duplicate) return false;
  accumulator.initializationIssues.push(
    duplicateCombatantIdIssue(combatant.combatantId, ownerPath),
  );
  return true;
}

function appendPositiveHpUnconsciousIssue(
  accumulator: InitialBattleAdmissionAccumulator,
  combatant: BattleCreatureAdmissionInit,
  ownerPath: readonly (string | number)[],
): boolean {
  const issue = positiveHpUnconsciousInitIssue(combatant);
  if (issue === null || !Result.isFailure(issue)) return issue !== null;
  accumulator.initializationIssues.push(
    ...battleStateInitIssueLeaves(issue.failure).map((leaf) =>
      battleInitializationLeafIssueFromStateIssue(
        leaf,
        {
          kind: "positiveHpUnconsciousInvalid",
          combatantId: combatant.combatantId,
          requirement: "oneCurrentHp",
        },
        ownerPath,
      ),
    ),
  );
  return true;
}

function appendInvalidBattleCreatureAdmissionIssues(
  accumulator: InitialBattleAdmissionAccumulator,
  combatant: BattleCreatureAdmissionInit,
  admission: ReturnType<typeof battleCreatureStateAdmissionFromInit>,
  ownerPath: readonly (string | number)[],
): admission is ValidBattleCreatureAdmission {
  if (admission.tag !== "invalid") return true;
  accumulator.initializationIssues.push(
    ...admission.issues.map((issue, issueIndex) => {
      if (issue.tag === "battleAdmissionInitIssue") {
        return issue.ownerPath === undefined ? { ...issue, ownerPath } : issue;
      }
      return battleInitializationLeafIssueFromStateIssue(
        admissionIssueToInitIssue(issue),
        battleInitializationFactsForAdmission(combatant, issue, issueIndex),
        ownerPath,
      );
    }),
  );
  return false;
}

function recordValidInitialBattleCombatant(input: {
  readonly accumulator: InitialBattleAdmissionAccumulator;
  readonly combatant: BattleCreatureAdmissionInit;
  readonly admission: ValidBattleCreatureAdmission;
  readonly ownerPath: readonly (string | number)[];
}): void {
  const { accumulator, combatant, admission, ownerPath } = input;
  accumulator.combatants.set(combatant.combatantId, admission.creature);
  if (combatant.creatureInit.kind === "statBlock") {
    accumulator.statBlockSpellAdmissionPlans.set(
      combatant.combatantId,
      combatant.creatureInit.spellInvocationAdmissionPlan,
    );
  }
  if (
    "runtimeContext" in admission &&
    combatant.creatureInit.kind === "character" &&
    "displayName" in combatant
  ) {
    accumulator.characterContexts.set(combatant.combatantId, {
      ...admission.runtimeContext,
      displayName: combatant.displayName,
    });
  }
  if ("statBlockPresentation" in admission) {
    accumulator.statBlockPresentations.set(
      combatant.combatantId,
      admission.statBlockPresentation,
    );
  }
  if (admission.nextScopeOrdinal <= 0) {
    accumulator.initializationIssues.push(
      battleInitializationIssue(
        {
          kind: "executionScopeUnavailable",
          combatantId: combatant.combatantId,
        },
        `Combatant ${combatant.combatantId} admission allocated no execution scope.`,
        ownerPath,
      ),
    );
    accumulator.combatants.delete(combatant.combatantId);
    accumulator.characterContexts.delete(combatant.combatantId);
    accumulator.statBlockPresentations.delete(combatant.combatantId);
    return;
  }
  accumulator.executionScopeCursors.set(combatant.combatantId, {
    kind: "active",
    nextScopeOrdinal: battleExecutionScopeCursor(admission.nextScopeOrdinal),
  });
}

function admitInitialBattleCombatant(input: {
  readonly battleId: BattleId;
  readonly combatant: BattleCreatureAdmissionInit;
  readonly index: number;
  readonly ownerPath: readonly (string | number)[];
  readonly accumulator: InitialBattleAdmissionAccumulator;
  readonly duplicate: boolean;
}): void {
  const { accumulator, combatant, duplicate, ownerPath } = input;
  const hasPositiveHpUnconsciousIssue = appendPositiveHpUnconsciousIssue(
    accumulator,
    combatant,
    ownerPath,
  );
  const admission = battleCreatureStateAdmissionFromInit(
    input.battleId,
    combatant,
    battleExecutionScopeOrdinal(0),
  );
  if (
    !appendInvalidBattleCreatureAdmissionIssues(
      accumulator,
      combatant,
      admission,
      ownerPath,
    )
  ) {
    return;
  }
  if (duplicate || hasPositiveHpUnconsciousIssue) return;
  recordValidInitialBattleCombatant({
    accumulator,
    combatant,
    admission,
    ownerPath,
  });
}

function isAuthoredStatBlockBattleInitInput(
  input: BattleCreatureInit,
): input is AuthoredStatBlockBattleInitInput {
  return Match.value(input).pipe(
    Match.when({ statBlock: Match.defined }, () => true),
    Match.when({ creatureInit: Match.defined }, () => false),
    Match.exhaustive,
  );
}

function projectBattleCreatureAdmissionInit(
  input: BattleCreatureInit,
  ownerPath: readonly (string | number)[],
): Result.Result<BattleCreatureAdmissionInit, BattleInitializationLeafIssue> {
  if (!isAuthoredStatBlockBattleInitInput(input)) {
    return Result.succeed(input);
  }
  const projected = projectAuthoredStatBlockBattleInit(input);
  if (Result.isSuccess(projected)) return Result.succeed(projected.success);
  if (projected.failure.tag === "statBlockProjectionFailure") {
    return Result.fail({
      ...projected.failure,
      combatantId: input.combatantId,
      ownerPath,
    });
  }
  return Result.fail(
    battleInitializationLeafIssueFromStateIssue(
      projected.failure,
      {
        kind: "runtimeAdmissionInvalid",
        combatantId: input.combatantId,
        origin: "statBlock",
        issueIndex: 0,
      },
      ownerPath,
    ),
  );
}

function admitInitialBattleCombatants(
  input: BattleStartInput,
): InitialBattleAdmissionAccumulator {
  const accumulator = initialBattleAdmissionAccumulator();
  for (const [index, combatantInput] of input.combatants.entries()) {
    const ownerPath =
      input.ownerPathForCombatant?.(combatantInput, index) ??
      (["initialCombatants", index] as const);
    const duplicate = appendDuplicateCombatantIssue(
      accumulator,
      combatantInput,
      ownerPath,
    );
    const projected = projectBattleCreatureAdmissionInit(
      combatantInput,
      ownerPath,
    );
    if (Result.isFailure(projected)) {
      accumulator.initializationIssues.push(projected.failure);
      continue;
    }
    admitInitialBattleCombatant({
      battleId: input.battleId,
      combatant: projected.success,
      index,
      ownerPath,
      accumulator,
      duplicate,
    });
  }
  return accumulator;
}

function appendInitialHidePrerequisiteIssues(
  input: BattleStartInput,
  accumulator: InitialBattleAdmissionAccumulator,
): void {
  const hidePrerequisiteIssues = hidePrerequisitesReferenceCombatantsIssues(
    input.hidePrerequisites ?? new Map(),
    accumulator.combatants,
  );
  accumulator.initializationIssues.push(
    ...hidePrerequisiteIssues.map(
      ({ kind, combatantId, referencedCombatantId, issue }) =>
        battleInitializationLeafIssueFromStateIssue(
          issue,
          kind === "unknownCombatant"
            ? {
                kind: "hidePrerequisiteReferencesUnknownCombatant",
                combatantId,
                referencedCombatantId: referencedCombatantId ?? combatantId,
              }
            : { kind: "hidePrerequisiteSelfReference", combatantId },
          ownerPathForAdmittedCombatant(input, combatantId),
        ),
    ),
  );
}

function initialBattleState(
  input: BattleStartInput,
  accumulator: InitialBattleAdmissionAccumulator,
): Result.Result<BattleState, BattleInitializationIssue> {
  const initiative = createInitialInitiativeForCombatants({
    combatants: [...accumulator.combatants.values()],
    emptyRosterMessage: "startBattle requires at least one combatant.",
  });
  if (Result.isFailure(initiative)) {
    const issue = {
      ...initiative.failure,
      ownerPath: ["battleInitialization", "initiative"],
    };
    if (accumulator.combatants.size > 0) {
      accumulator.initializationIssues.push(issue);
    }
    if (isNonEmptyReadonlyArray(accumulator.initializationIssues)) {
      return battleInitializationIssueFromLeafIssues(
        accumulator.initializationIssues,
      );
    }
    return Result.fail(issue);
  }
  if (
    accumulator.initializationIssues.length > 0 &&
    accumulator.combatants.size === 0 &&
    isNonEmptyReadonlyArray(accumulator.initializationIssues)
  ) {
    return battleInitializationIssueFromLeafIssues(
      accumulator.initializationIssues,
    );
  }
  return Result.succeed({
    battleId: input.battleId,
    initiative: initiative.success,
    combatants: accumulator.combatants,
    executionScopeCursors: accumulator.executionScopeCursors,
    companions: new Map(),
    objectCustody: new Map(),
    objectOutlines: [],
    lightEmitters: [],
    hidePrerequisites: new Map(input.hidePrerequisites ?? []),
    currentTurnResources: INITIAL_TURN_RESOURCES,
    currentTurnStart: "pending",
    subjectResolutionPhase: { kind: "subjectSelection" },
    readiedSpells: new Map(),
    readiedResponses: new Map(),
    helpAttacks: [],
    helpAbilityChecks: [],
    grapples: [],
    emanationAuraMembers: [],
    movementCostAreas: [],
    pendingMeleeHitRetaliatoryDamage: [],
    interruptStack: [],
    legendaryActionWindow: null,
  });
}

function appendCharacterWeaponPresentationIssues(input: {
  readonly combatant: CharacterBattleCreatureState;
  readonly characterContext: CharacterBattleRuntimeContext;
  readonly ownerPath: readonly (string | number)[];
  readonly initializationIssues: BattleInitializationLeafIssue[];
}): void {
  for (const attack of characterBoundWeaponAttacks(input.combatant)) {
    const presentationSource = characterWeaponPresentationSource(
      input.characterContext,
      attack.weapon.weaponUnitId,
    );
    if (Result.isFailure(presentationSource)) {
      input.initializationIssues.push(
        battleInitializationIssue(
          {
            kind: "weaponPresentationUnavailable",
            combatantId: input.combatant.combatantId,
            weaponUnitId: attack.weapon.weaponUnitId,
            availability: presentationSource.failure.reason,
          },
          `Character ${input.combatant.combatantId} weapon ${attack.weapon.weaponUnitId} has ${presentationSource.failure.reason} authored presentation source.`,
          input.ownerPath,
        ),
      );
    }
  }
}

function initializeStatBlockSpellExecution(
  input: Parameters<typeof initializeBattleSpellExecutions>[0],
  combatant: StatBlockBattleCreatureState,
  combatantsWithSpellExecutions: Map<CombatantId, BattleCreatureState>,
): void {
  const combatantId = combatant.combatantId;
  const plan = input.statBlockSpellAdmissionPlans.get(combatantId);
  const admitted =
    plan === undefined
      ? Result.fail("admissionPlanMissing" as const)
      : admitStatBlockSpellInvocations(
          { ...combatant, origin: combatant.origin },
          input.state,
          plan,
        );
  if (Result.isFailure(admitted))
    input.initializationIssues.push({
      tag: "battleAdmissionInitIssue",
      kind: "statBlockSpellAdmissionInvalid",
      combatantId,
      cause: admitted.failure,
    });
  else {
    const presentation = input.statBlockPresentations.get(combatantId);
    if (presentation === undefined)
      input.initializationIssues.push({
        tag: "battleAdmissionInitIssue",
        kind: "statBlockSpellAdmissionInvalid",
        combatantId,
        cause: "presentationSourceMissing",
      });
    else {
      combatantsWithSpellExecutions.set(combatantId, admitted.success.creature);
      input.statBlockPresentations.set(combatantId, {
        ...presentation,
        spellPresentationSources: admitted.success.spellPresentationSources,
      });
    }
  }
}

function initializeBattleSpellExecutions(input: {
  readonly statBlockPresentations: Map<
    CombatantId,
    BattleStatBlockPresentationSource
  >;
  readonly statBlockSpellAdmissionPlans: ReadonlyMap<
    CombatantId,
    StatBlockSpellInvocationAdmissionPlan
  >;
  readonly state: BattleState;
  readonly battleInput: BattleStartInput;
  readonly characterContexts: Map<CombatantId, CharacterBattleRuntimeContext>;
  readonly initializationIssues: BattleInitializationLeafIssue[];
}): BattleState {
  const combatantsWithSpellExecutions = new Map(input.state.combatants);
  const shapeShiftForms: BattleShapeShiftForm[] = [];
  for (const [combatantId, combatant] of input.state.combatants) {
    if (combatant.origin.kind === "statBlock") {
      initializeStatBlockSpellExecution(
        input,
        { ...combatant, origin: combatant.origin },
        combatantsWithSpellExecutions,
      );
      continue;
    }
    if (!isCharacterBattleCreatureState(combatant)) continue;
    const characterContext = input.characterContexts.get(combatantId);
    if (characterContext === undefined) {
      input.initializationIssues.push(
        battleInitializationIssue(
          { kind: "runtimeContextMissing", combatantId },
          `Character ${combatantId} is missing its runtime context.`,
          ownerPathForAdmittedCombatant(input.battleInput, combatantId),
        ),
      );
      continue;
    }
    appendCharacterWeaponPresentationIssues({
      combatant,
      characterContext,
      ownerPath: ownerPathForAdmittedCombatant(input.battleInput, combatantId),
      initializationIssues: input.initializationIssues,
    });
    const spellAdmission = admitCharacterSpellExecution({
      combatant,
      state: input.state,
      runtimeContext: characterContext,
    });
    if (spellAdmission.tag === "rejected") {
      const ownerPath = ownerPathForAdmittedCombatant(
        input.battleInput,
        combatantId,
      );
      input.initializationIssues.push(
        ...spellAdmission.issues.map((issue, issueIndex) =>
          characterSpellProcedureInitializationIssue(
            combatantId,
            issue,
            issueIndex,
            ownerPath,
          ),
        ),
      );
      continue;
    }
    combatantsWithSpellExecutions.set(combatantId, spellAdmission.creature);
    input.characterContexts.set(combatantId, spellAdmission.runtimeContext);
    shapeShiftForms.push(...spellAdmission.shapeShiftForms);
  }
  return battleWithShapeShiftForms(
    { ...input.state, combatants: combatantsWithSpellExecutions },
    { shapeShiftForms },
  );
}

/**
 * Admit a battle's combatants and establish Initiative without starting the
 * first participant's turn. Companions can still join before that turn starts;
 * `startBattleOpeningTurn` then starts it. `startBattle` does both at once.
 */
export const admitBattle: StartBattle = (input) => {
  if (input.combatants.length === 0) {
    return Result.fail(
      battleInitializationIssue(
        { kind: "emptyRoster" },
        "startBattle requires at least one combatant.",
      ),
    );
  }
  const admission = admitInitialBattleCombatants(input);
  appendInitialHidePrerequisiteIssues(input, admission);
  const state = initialBattleState(input, admission);
  if (Result.isFailure(state)) return Result.fail(state.failure);
  const stateWithSpellExecutions = initializeBattleSpellExecutions({
    statBlockPresentations: admission.statBlockPresentations,
    statBlockSpellAdmissionPlans: admission.statBlockSpellAdmissionPlans,
    state: state.success,
    battleInput: input,
    characterContexts: admission.characterContexts,
    initializationIssues: admission.initializationIssues,
  });
  const initialHandGrapples = admitInitialHandGrapples(
    stateWithSpellExecutions,
    input.initialHandGrapples,
  );
  admission.initializationIssues.push(
    ...initialHandGrapples.rejections.map(({ message, ...facts }) =>
      battleInitializationIssue(
        { kind: "initialGrappleInvalid", ...facts },
        message,
        ["battleInitialization", "initialHandGrapples", facts.grappleIndex],
      ),
    ),
  );
  if (isNonEmptyReadonlyArray(admission.initializationIssues)) {
    return battleInitializationIssueFromLeafIssues(
      admission.initializationIssues,
    );
  }
  return Result.succeed(
    battleRuntimeSessionFromAdmittedContext(
      {
        ...stateWithSpellExecutions,
        grapples: initialHandGrapples.grapples,
      },
      battleRuntimeContextFromCharacterAdmission(
        admission.characterContexts,
        admission.statBlockPresentations,
      ),
    ),
  );
};

function ownerPathForAdmittedCombatant(
  input: BattleStartInput,
  combatantId: CombatantId,
): readonly (string | number)[] {
  const index = input.combatants.findIndex(
    (candidate) => candidate.combatantId === combatantId,
  );
  const combatant = input.combatants[index];
  return combatant === undefined
    ? (["battleInitialization", "hidePrerequisite"] as const)
    : (input.ownerPathForCombatant?.(combatant, index) ??
        (["initialCombatants", index] as const));
}

type InitialInitiativeCombatant = Pick<
  BattleCreatureState,
  "combatantId" | "initiative"
>;

type InitialInitiativeIssue = Extract<
  BattleInitializationLeafIssue,
  {
    readonly kind: "initialCombatantOrderMissing" | "initialInitiativeInvalid";
  }
>;

export function createInitialInitiativeForCombatants(input: {
  readonly combatants: readonly InitialInitiativeCombatant[];
  readonly initialCombatantOrder?: ReadonlyMap<CombatantId, number>;
  readonly emptyRosterMessage: string;
}): Result.Result<BattleState["initiative"], InitialInitiativeIssue> {
  if (input.initialCombatantOrder !== undefined) {
    for (const combatant of input.combatants) {
      if (!input.initialCombatantOrder.has(combatant.combatantId)) {
        return Result.fail({
          tag: "battleStateInitIssue",
          kind: "initialCombatantOrderMissing",
          combatantId: combatant.combatantId,
          message: "Initial combatant order must include every combatant.",
        });
      }
    }
  }
  const orderedEntries = input.combatants
    .map((combatant, insertionOrder) => ({
      combatant,
      callerOrder:
        input.initialCombatantOrder?.get(combatant.combatantId) ??
        insertionOrder,
    }))
    .sort(
      (left, right) =>
        right.combatant.initiative - left.combatant.initiative ||
        left.callerOrder - right.callerOrder,
    )
    .map(({ combatant }) => ({
      creature: combatant.combatantId,
      initiative: combatant.initiative,
    }));
  if (!isNonEmptyReadonlyArray(orderedEntries)) {
    return Result.fail({
      tag: "battleStateInitIssue",
      kind: "initialInitiativeInvalid",
      initializationReason: "emptyRoster",
      message: input.emptyRosterMessage,
    });
  }

  const initiative = createScoredInitiativeStack<CombatantId>(
    orderedEntries,
    INITIAL_ROUND,
  );
  return Result.isFailure(initiative)
    ? Result.fail({
        tag: "battleStateInitIssue",
        kind: "initialInitiativeInvalid",
        initializationReason: "stackConstruction",
        message: initiative.failure,
      })
    : Result.succeed(initiative.success);
}

export type InitiativeSwapCandidateWitness =
  | { readonly tag: "notAlly" }
  | { readonly tag: "unwillingAlly" }
  | { readonly tag: "willingAlly" };

const byInitiativeSwapCandidateWitnessTag = Match.discriminator("tag");

export function applyInitiativeSwap(input: {
  readonly setup: InitialInitiativeSetup;
  readonly sourceId: CombatantId;
  readonly candidateId: CombatantId;
  readonly candidateWitness: InitiativeSwapCandidateWitness;
}): Result.Result<void, BattleStateInitIssue> {
  const state = input.setup.state;
  if (!input.setup[InitialInitiativeSetupOpen]) {
    return battleStateInitIssue(
      "Initial Initiative setup is already complete.",
    );
  }
  if (input.sourceId === input.candidateId) {
    return battleStateInitIssue(
      "Initiative Swap requires a distinct willing ally.",
    );
  }
  if (input.setup[InitialInitiativeSetupHasConsumedSwap](input.sourceId)) {
    return battleStateInitIssue(
      "Initiative Swap source has already used its post-roll swap opportunity.",
    );
  }
  /* v8 ignore start -- @preserve -- An open setup workflow can only change state through Initiative Swap, which preserves the initial empty already-acted collection. */
  if (state.initiative.alreadyActed.length > 0) {
    return battleStateInitIssue(
      "Initiative Swap is only available immediately after rolling Initiative.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const source = state.combatants.get(input.sourceId);
  if (source === undefined) {
    return battleStateInitIssue(
      "Initiative Swap source must be a combatant in this battle.",
    );
  }
  const candidate = state.combatants.get(input.candidateId);
  if (candidate === undefined) {
    return battleStateInitIssue(
      "Initiative Swap candidate must be a combatant in this battle.",
    );
  }
  if (!combatantHasInitiativeProficiencyAndSwap(source)) {
    return battleStateInitIssue(
      "Initiative Swap source lacks an admitted Initiative swap support profile.",
    );
  }
  const candidateIssue = Match.value(input.candidateWitness).pipe(
    byInitiativeSwapCandidateWitnessTag("notAlly", () =>
      battleStateInitIssue(
        "Initiative Swap requires an ally in the same combat.",
      ),
    ),
    byInitiativeSwapCandidateWitnessTag("unwillingAlly", () =>
      battleStateInitIssue("Initiative Swap requires a willing ally."),
    ),
    byInitiativeSwapCandidateWitnessTag("willingAlly", () => null),
    Match.exhaustive,
  );
  if (candidateIssue !== null) {
    return candidateIssue;
  }
  if (
    isIncapacitated(combatantConditions(state, source)) ||
    isIncapacitated(combatantConditions(state, candidate))
  ) {
    return battleStateInitIssue(
      "Initiative Swap is blocked while either combatant is Incapacitated.",
    );
  }

  const initiative = swapInitialInitiativeScores(
    state.initiative,
    input.sourceId,
    input.candidateId,
  );
  if (Option.isNone(initiative)) {
    return battleStateInitIssue("Initiative Swap could not update Initiative.");
  }

  const combatants = new Map(state.combatants);
  combatants.set(input.sourceId, {
    ...source,
    initiative: candidate.initiative,
  });
  combatants.set(input.candidateId, {
    ...candidate,
    initiative: source.initiative,
  });
  input.setup[InitialInitiativeSetupConsumeSwap](input.sourceId, {
    ...state,
    combatants,
    initiative: initiative.value,
  });
  return Result.succeed(undefined);
}

function combatantHasInitiativeProficiencyAndSwap(
  combatant: BattleCreatureState,
): boolean {
  return (
    combatant.origin.kind === "character" &&
    combatant.origin.execution.procedureBindings.some((binding) => {
      const procedure = binding.procedure;
      return (
        (procedure.kind === "unitFeature" ||
          procedure.kind === "unitSupportProfile") &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === "initiativeProficiencyAndSwap"
      );
    })
  );
}

type AddBattleCombatantInput = {
  readonly state: BattleState;
  readonly combatant: BattleCreatureInit;
  readonly tieOrderIndex?: number;
  readonly ownerPath?: readonly (string | number)[];
};

type AddProjectedBattleCombatantInput = Omit<
  AddBattleCombatantInput,
  "combatant"
> & {
  readonly combatant: BattleCreatureAdmissionInit;
};

function admitCharacterSpellExecution(input: {
  readonly combatant: CharacterBattleCreatureState;
  readonly state: BattleState;
  readonly runtimeContext: CharacterBattleRuntimeContext;
}):
  | {
      readonly tag: "admitted";
      readonly creature: CharacterBattleCreatureState;
      readonly runtimeContext: CharacterBattleRuntimeContext;
      /** The forms that the character's spells can give a creature. */
      readonly shapeShiftForms: readonly BattleShapeShiftForm[];
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        RegisteredSpellProcedureAdmissionIssue | BattleUnitSupportProfileIssue,
        ...(
          | RegisteredSpellProcedureAdmissionIssue
          | BattleUnitSupportProfileIssue
        )[],
      ];
    } {
  const spellcastingSource = spellcastingWithRunnableStatBlocks(
    initialAttunementSpellcastingSource(input.combatant, input.runtimeContext),
  );
  const shapeShift = characterShapeShiftForms(spellcastingSource);
  const admitted = admittedSpellActs(
    input.combatant,
    input.state,
    spellcastingSource,
    shapeShift.forms.length > 0,
  );
  if (admitted.tag === "rejected") return admitted;
  const spellBindings = admitCharacterSpellInvocationBindings(
    input.combatant.origin.execution,
    admitted.invocations,
  );
  const bound = bindSpellScopedClassFeatures({
    execution: spellBindings.execution,
    unitRefs: input.runtimeContext.unitPresentationSources,
    classLevels: input.combatant.origin.classLevels,
    spells: spellBindings.spellPresentationSources,
  });
  if (Result.isFailure(bound))
    return { tag: "rejected", issues: [bound.failure] };
  const { execution, unitProcedureOwnership } = bound.success;
  const spawnedCompanionLifecycle = admitted.staticMechanics.find(
    (
      mechanics,
    ): mechanics is Extract<
      RegisteredAdmittedStaticSpellMechanics,
      { readonly procedure: "spawnedCompanionLifecycle" }
    > => mechanics.procedure === "spawnedCompanionLifecycle",
  );
  const spellcasting = input.combatant.origin.spellcasting;
  const summonable = characterSummonableCreatures({
    summonerId: input.combatant.combatantId,
    spells: spellBindings.spellPresentationSources,
    spellcasting: spellcastingSource,
  });
  const {
    attunementEndSpellcastingPresentationSource: _consumed,
    ...runtimeContext
  } = input.runtimeContext;
  return withAttunementEndSpellBindings(input, {
    tag: "admitted",
    shapeShiftForms: shapeShift.forms,
    creature: {
      ...input.combatant,
      origin: {
        ...input.combatant.origin,
        execution,
        ...(spellcasting === undefined
          ? {}
          : {
              spellcasting: {
                ...spellcasting,
                spawnedCompanionLifecycle:
                  spawnedCompanionLifecycle?.facts.execution ??
                  spellcasting.spawnedCompanionLifecycle,
                ...(summonable.summonableCreatures.length === 0
                  ? {}
                  : { summonableCreatures: summonable.summonableCreatures }),
              },
            }),
      },
    },
    runtimeContext: {
      ...runtimeContext,
      spellPresentationSources: spellBindings.spellPresentationSources,
      ...(summonable.presentations.length === 0
        ? {}
        : { summonableCreatures: summonable.presentations }),
      ...shapeShift.presentations,
      unitProcedureOwnership: [
        ...input.runtimeContext.unitProcedureOwnership,
        ...unitProcedureOwnership,
      ],
    },
  });
}

function initialAttunementSpellcastingSource(
  combatant: CharacterBattleCreatureState,
  context: CharacterBattleRuntimeContext,
) {
  return combatant.origin.attunement?.kind === "ended"
    ? (context.attunementEndSpellcastingPresentationSource ??
        context.spellcastingPresentationSource)
    : context.spellcastingPresentationSource;
}

function withAttunementEndSpellBindings(
  input: Parameters<typeof admitCharacterSpellExecution>[0],
  admission: Extract<
    ReturnType<typeof admitCharacterSpellExecution>,
    { readonly tag: "admitted" }
  >,
): ReturnType<typeof admitCharacterSpellExecution> {
  const source =
    input.runtimeContext.attunementEndSpellcastingPresentationSource;
  const attunement = input.combatant.origin.attunement;
  if (source === undefined || attunement?.kind !== "available")
    return admission;
  const without = creatureWithoutAttunement(input.combatant);
  const alternate = admitCharacterSpellExecution({
    combatant: without,
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(
        without.combatantId,
        without,
      ),
    },
    runtimeContext: {
      ...admission.runtimeContext,
      spellcastingPresentationSource: source,
    },
  });
  if (alternate.tag === "rejected") return alternate;
  const end = attunementEndFacts(
    admission.creature,
    alternate.creature,
    attunement.end.capacityLosses,
  );
  if (end === null)
    return {
      tag: "rejected",
      issues: [
        {
          tag: "battleUnitSupportProfileIssue",
          message:
            "Attunement ending must preserve admitted spell binding ownership.",
        },
      ],
    };
  return {
    ...admission,
    creature: {
      ...admission.creature,
      origin: {
        ...admission.creature.origin,
        attunement: { kind: "available", end },
      },
    },
  };
}

function statBlockPresentationForAdmission(
  admission: Extract<
    ReturnType<typeof battleCreatureStateAdmissionFromInit>,
    { readonly tag: "admitted" }
  >,
  spellPresentationSources: readonly import("../battle-runtime-context.ts").SpellPresentationSource[],
): BattleStatBlockPresentationSource | undefined {
  return "statBlockPresentation" in admission
    ? { ...admission.statBlockPresentation, spellPresentationSources }
    : undefined;
}

type ProjectedBattleCombatantAdmissionIssue =
  | BattleProjectedCombatantAdmissionLeafIssue
  | {
      readonly tag: "battleStateInitIssues";
      readonly issues: readonly [
        BattleProjectedCombatantAdmissionLeafIssue,
        BattleProjectedCombatantAdmissionLeafIssue,
        ...BattleProjectedCombatantAdmissionLeafIssue[],
      ];
    };

function projectedBattleCombatantAdmissionIssueFromIssues(
  issues: ReadonlyNonEmptyArray<
    BattleProjectedCombatantAdmissionLeafIssue | BattleUnitSupportProfileIssue
  >,
): Result.Result<never, ProjectedBattleCombatantAdmissionIssue> {
  const projected = issues.map((issue) =>
    issue.tag === "battleAdmissionInitIssue"
      ? issue
      : admissionIssueToInitIssue(issue),
  );
  const [first, second, ...rest] = projected;
  return second === undefined
    ? Result.fail(first)
    : Result.fail({
        tag: "battleStateInitIssues",
        issues: [first, second, ...rest],
      });
}

function projectedBattleCombatantAdmissionIssueLeaves(
  issue: ProjectedBattleCombatantAdmissionIssue,
): ReadonlyNonEmptyArray<BattleProjectedCombatantAdmissionLeafIssue> {
  return issue.tag === "battleStateInitIssues" ? issue.issues : [issue];
}

function statBlockSpellAdmissionForActor(
  actor: BattleCreatureState,
  input: AddProjectedBattleCombatantInput,
  state: BattleState,
): ReturnType<typeof admitStatBlockSpellInvocations> | undefined {
  if (
    actor.origin.kind !== "statBlock" ||
    input.combatant.creatureInit.kind !== "statBlock"
  )
    return undefined;
  return admitStatBlockSpellInvocations(
    { ...actor, origin: actor.origin },
    state,
    input.combatant.creatureInit.spellInvocationAdmissionPlan,
  );
}

function admittedStatBlockSpellPresentation(
  actor: BattleCreatureState,
  input: AddProjectedBattleCombatantInput,
  stateWithAdmission: BattleState,
  admission: ValidBattleCreatureAdmission,
): Result.Result<
  {
    readonly creature: BattleCreatureState;
    readonly statBlockPresentation?: BattleStatBlockPresentationSource;
  },
  ProjectedBattleCombatantAdmissionIssue
> {
  const statBlockSpellAdmission = statBlockSpellAdmissionForActor(
    actor,
    input,
    stateWithAdmission,
  );
  if (
    statBlockSpellAdmission !== undefined &&
    Result.isFailure(statBlockSpellAdmission)
  )
    return Result.fail({
      tag: "battleAdmissionInitIssue",
      kind: "statBlockSpellAdmissionInvalid",
      combatantId: actor.combatantId,
      cause: statBlockSpellAdmission.failure,
    });
  const spellPresentationSources =
    statBlockSpellAdmission === undefined
      ? []
      : statBlockSpellAdmission.success.spellPresentationSources;
  const statBlockPresentation = statBlockPresentationForAdmission(
    admission,
    spellPresentationSources,
  );
  if (actor.origin.kind === "statBlock" && statBlockPresentation === undefined)
    return Result.fail({
      tag: "battleAdmissionInitIssue",
      kind: "statBlockSpellAdmissionInvalid",
      combatantId: actor.combatantId,
      cause: "presentationSourceMissing",
    });
  return Result.succeed({
    creature: statBlockSpellAdmission?.success.creature ?? actor,
    ...optionalProperty("statBlockPresentation", statBlockPresentation),
  });
}

function characterSpellAdmissionResult(
  admission: ReturnType<typeof characterSpellAdmissionForCombatant>,
  input: AddProjectedBattleCombatantInput,
): Result.Result<
  | Extract<
      ReturnType<typeof admitCharacterSpellExecution>,
      { readonly tag: "admitted" }
    >
  | undefined,
  ProjectedBattleCombatantAdmissionIssue
> {
  if (admission?.tag === "rejected") {
    const issues = spellProcedureMapNonEmpty(
      admission.issues,
      (issue, issueIndex) =>
        characterSpellProcedureInitializationIssue(
          input.combatant.combatantId,
          issue,
          issueIndex,
          input.ownerPath,
        ),
    );
    const [first, second, ...rest] = issues;
    return second === undefined
      ? Result.fail(first)
      : Result.fail({
          tag: "battleStateInitIssues",
          issues: [first, second, ...rest],
        });
  }
  return Result.succeed(admission);
}

function admitBattleCombatant(
  input: AddProjectedBattleCombatantInput,
): Result.Result<
  {
    readonly state: BattleState;
    readonly characterContext?: CharacterBattleRuntimeContext;
    readonly statBlockPresentation?: BattleStatBlockPresentationSource;
  },
  ProjectedBattleCombatantAdmissionIssue
> {
  if (input.state.combatants.has(input.combatant.combatantId)) {
    return Result.fail(duplicateCombatantIdIssue(input.combatant.combatantId));
  }
  const positiveHpUnconsciousIssue = positiveHpUnconsciousInitIssue(
    input.combatant,
  );
  if (positiveHpUnconsciousIssue !== null) {
    return positiveHpUnconsciousIssue;
  }
  const admission = battleCreatureStateAdmissionFromInit(
    input.state.battleId,
    input.combatant,
    battleExecutionScopeInitialOrNextOrdinal(
      input.state.executionScopeCursors.get(input.combatant.combatantId)
        ?.nextScopeOrdinal,
    ),
  );
  if (admission.tag === "invalid") {
    return projectedBattleCombatantAdmissionIssueFromIssues(admission.issues);
  }
  const combatantsWithAdmission = new Map(input.state.combatants).set(
    input.combatant.combatantId,
    admission.creature,
  );
  const stateWithAdmission = {
    ...input.state,
    combatants: combatantsWithAdmission,
  };
  const characterSpellResult = characterSpellAdmissionResult(
    characterSpellAdmissionForCombatant(admission, stateWithAdmission),
    input,
  );
  if (Result.isFailure(characterSpellResult))
    return Result.fail(characterSpellResult.failure);
  const characterSpellAdmission = characterSpellResult.success;
  const actor = characterSpellAdmission?.creature ?? admission.creature;
  const spellPresentation = admittedStatBlockSpellPresentation(
    actor,
    input,
    stateWithAdmission,
    admission,
  );
  if (Result.isFailure(spellPresentation))
    return Result.fail(spellPresentation.failure);
  const admittedCreature = spellPresentation.success.creature;
  const statBlockPresentation = spellPresentation.success.statBlockPresentation;
  const nextCombatants = new Map(input.state.combatants).set(
    input.combatant.combatantId,
    admittedCreature,
  );
  const insertionIndex = combatantInitiativeInsertionIndex(
    input.state,
    input.combatant.initiative,
    input.tieOrderIndex,
  );
  const initiative = insertAtOrderIndex(
    input.state.initiative,
    insertionIndex,
    {
      creature: input.combatant.combatantId,
      initiative: input.combatant.initiative,
    },
  );
  const executionScopeCursors = new Map(input.state.executionScopeCursors);
  if (admission.nextScopeOrdinal <= 0) {
    return battleStateInitIssue(
      `Combatant ${input.combatant.combatantId} admission allocated no execution scope.`,
    );
  }
  executionScopeCursors.set(input.combatant.combatantId, {
    kind: "active",
    nextScopeOrdinal: battleExecutionScopeCursor(admission.nextScopeOrdinal),
  });

  return Result.succeed({
    state: battleWithShapeShiftForms(
      {
        ...input.state,
        initiative,
        combatants: nextCombatants,
        executionScopeCursors,
      },
      characterSpellAdmission,
    ),
    ...characterContextProperty(characterSpellAdmission),
    ...optionalProperty("statBlockPresentation", statBlockPresentation),
  });
}

function characterContextProperty(
  admission:
    | Extract<
        ReturnType<typeof admitCharacterSpellExecution>,
        { readonly tag: "admitted" }
      >
    | undefined,
): { readonly characterContext?: CharacterBattleRuntimeContext } {
  return admission === undefined
    ? {}
    : { characterContext: admission.runtimeContext };
}

function characterSpellAdmissionForCombatant(
  admission: Extract<
    ReturnType<typeof battleCreatureStateAdmissionFromInit>,
    { readonly tag: "admitted" }
  >,
  state: BattleState,
): ReturnType<typeof admitCharacterSpellExecution> | undefined {
  if (!isCharacterBattleCreatureState(admission.creature)) return undefined;
  if (!("runtimeContext" in admission)) return undefined;
  return admitCharacterSpellExecution({
    combatant: admission.creature,
    state,
    runtimeContext: admission.runtimeContext,
  });
}

type PublicBattleCombatantAdmission = {
  readonly state: BattleState;
  readonly combatant: BattleCreatureAdmissionInit;
  readonly characterContext?: CharacterBattleRuntimeContext;
  readonly statBlockPresentation?: BattleStatBlockPresentationSource;
};

function admitPublicBattleCombatant(
  input: AddBattleCombatantInput,
): Result.Result<PublicBattleCombatantAdmission, BattleInitializationIssue> {
  const ownerPath = input.ownerPath ?? (["combatant"] as const);
  const projected = projectBattleCreatureAdmissionInit(
    input.combatant,
    ownerPath,
  );
  if (Result.isFailure(projected)) return Result.fail(projected.failure);
  const admitted = admitBattleCombatant({
    state: input.state,
    combatant: projected.success,
    ...optionalProperty("tieOrderIndex", input.tieOrderIndex),
  });
  if (Result.isSuccess(admitted)) {
    return Result.succeed({
      ...admitted.success,
      combatant: projected.success,
    });
  }
  const [firstStateIssue, ...remainingStateIssues] =
    projectedBattleCombatantAdmissionIssueLeaves(admitted.failure);
  const initializationIssueFor = (
    issue: BattleProjectedCombatantAdmissionLeafIssue,
    issueIndex: number,
  ) => {
    if (issue.tag === "battleAdmissionInitIssue") {
      return issue.ownerPath === undefined ? { ...issue, ownerPath } : issue;
    }
    return battleInitializationLeafIssueFromStateIssue(
      issue,
      {
        kind: "runtimeAdmissionInvalid",
        combatantId: input.combatant.combatantId,
        origin: isAuthoredStatBlockBattleInitInput(input.combatant)
          ? "statBlock"
          : "character",
        issueIndex,
      },
      ownerPath,
    );
  };
  return battleInitializationIssueFromLeafIssues([
    initializationIssueFor(firstStateIssue, 0),
    ...remainingStateIssues.map((issue, index) =>
      initializationIssueFor(issue, index + 1),
    ),
  ]);
}

export function addBattleCombatant(
  input: AddBattleCombatantInput,
): Result.Result<BattleState, BattleInitializationIssue> {
  const admission = admitPublicBattleCombatant(input);
  return Result.map(admission, ({ state }) => state);
}

export function addBattleRuntimeCombatant(input: {
  readonly session: BattleRuntimeSession;
  readonly combatant: BattleCreatureInit;
  readonly tieOrderIndex?: number;
  readonly ownerPath?: readonly (string | number)[];
}): Result.Result<BattleRuntimeSession, BattleInitializationIssue> {
  const admitted = admitPublicBattleCombatant({
    state: input.session.state,
    combatant: input.combatant,
    ...optionalProperty("tieOrderIndex", input.tieOrderIndex),
    ...optionalProperty("ownerPath", input.ownerPath),
  });
  return Result.map(admitted, (admission) => {
    const characters = new Map(input.session.context.characters);
    if (
      admission.characterContext !== undefined &&
      admission.combatant.creatureInit.kind === "character" &&
      "displayName" in admission.combatant
    ) {
      characters.set(admission.combatant.combatantId, {
        ...admission.characterContext,
        displayName: admission.combatant.displayName,
      });
    }
    const statBlocks = new Map(input.session.context.statBlocks);
    if (admission.statBlockPresentation !== undefined) {
      statBlocks.set(
        admission.combatant.combatantId,
        admission.statBlockPresentation,
      );
    }
    return battleRuntimeSessionFromAdmittedContext(
      admission.state,
      battleRuntimeContextFromCharacterAdmission(characters, statBlocks),
    );
  });
}

export function removeBattleRuntimeCombatants(input: {
  readonly session: BattleRuntimeSession;
  readonly combatantIds: readonly CombatantId[];
}): Result.Result<BattleRuntimeSession, BattleStateInitIssue> {
  return Result.map(
    removeBattleCombatants({
      state: input.session.state,
      combatantIds: input.combatantIds,
    }),
    (state) =>
      battleRuntimeSessionFromAdmittedContext(
        state,
        battleRuntimeContextFromCharacterAdmission(
          new Map(
            [...input.session.context.characters].filter(([combatantId]) =>
              state.combatants.has(combatantId),
            ),
          ),
          new Map(
            [...input.session.context.statBlocks].filter(([combatantId]) =>
              state.combatants.has(combatantId),
            ),
          ),
        ),
      ),
  );
}
import { admitStatBlockSpellInvocations } from "../stat-block-spell-invocation-admission.ts";
import type { StatBlockSpellInvocationAdmissionPlan } from "../stat-block-spell-invocation-admission-plan.ts";
