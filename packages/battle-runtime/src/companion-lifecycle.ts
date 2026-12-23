// UNIT-PROFILE-COVERAGE: runtime-owner spell.companion-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FIND_FAMILIAR_COMPANION_LIFECYCLE
import {
  ordinaryFamiliarLikeProtocol,
  ownerLongRestExpiringFamiliarLikeProtocol,
} from "@dnd/shared-algebras/companion-protocol-algebra";
import { Hp } from "@dnd/shared/types";
import {
  canExpendSpellSlotCapacity,
  type SpellSlotSelection,
} from "@dnd/shared-algebras/spell-slot-expenditure-algebra";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import { Result } from "effect";
import * as Option from "effect/Option";
export {
  applySpawnedCompanionZeroHitPointDisappearance,
  permanentlyDismissSpawnedCompanion,
  temporarilyDismissSpawnedCompanion,
  type SpawnedCompanionLifecycleInputBase,
  type SpawnedCompanionOwnerInput,
} from "./companion-lifecycle-execution.ts";
export { retainedStoredFormForPresentCompanion } from "./companion-stored-form.ts";
import {
  familiarMaxHp,
  spawnedCompanionCurrentHitPoints,
  spawnedCompanionIdentityIssueFacts,
  spawnedCompanionIdentityIssueMessage,
  spawnedCompanionIdentityIssue,
  spawnedCompanionPresentState,
  spawnedCompanionTemporarilyDismissedState,
  invalidSpawnedCompanionResult,
  presentSpawnedCompanionHitPoints,
  reappearAdmittedTemporarilyDismissedSpawnedCompanion,
  resolvedSpawnedCompanionResult,
  spendSpawnedCompanionMagicAction,
  withSpawnedCompanionCombatant,
} from "./companion-lifecycle-execution.ts";
import { spawnedCompanionDisappearedAtZeroHitPointsState } from "./companion-state.ts";

import type {
  BattleAmmunitionStock,
  BattleCreatureState,
  BattleStateInitIssueFacts,
  BattleResolutionResult,
  BattleState,
  BattleStateInitIssue,
  BattleStateInitLeafIssue,
} from "./battle-state-execution.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "./character-battle-resource-execution.ts";
import {
  characterUnitProcedureBindings,
  type CharacterExecutionState,
} from "./character-execution-admission.ts";
import { spawnedCompanionLifecycleRouteEvents } from "./battle-reducer/companion-routes.ts";
import { battleStateInitIssueMessage } from "./battle-reducer/domain-helpers.ts";
import { admitBattleStatBlockCombatant } from "./stat-block-combatant-admission.ts";
import { admitSpawnedCompanionReappearance } from "./companion-admission.ts";
import type { BattleStatBlockExecutionCatalog } from "./battle-state-execution.ts";
import type { AdmittedBattleStatBlockCombatant } from "./stat-block-combatant-execution-state.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import { projectAuthoredStatBlockWithCreatureType } from "./stat-block-authored-projection.ts";
import { battleStatBlockProjectionFailureMessage } from "./stat-block-projection-failure.ts";

export type SpawnedCompanionReappearanceInput = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: BattleStatBlockExecutionCatalog;
  readonly initiative: InitiativeScore;
  readonly placement: Extract<
    import("./companion-state.ts").BattleCompanionPlacement,
    { readonly kind: "unoccupiedSpaceWithin30Feet" }
  >;
};

export function reappearTemporarilyDismissedSpawnedCompanion(
  input: SpawnedCompanionReappearanceInput,
): BattleResolutionResult {
  const admission = admitSpawnedCompanionReappearance(input);
  /* v8 ignore start -- @preserve -- Reappearance admission owns malformed/stale input diagnostics; this lifecycle wrapper only preserves its typed issue as an invalid result. */
  return Result.isFailure(admission)
    ? invalidSpawnedCompanionResult(
        input.state,
        "invalidFill",
        admission.failure.message,
      )
    : reappearAdmittedTemporarilyDismissedSpawnedCompanion({
        admission: admission.success.mechanics,
        initiative: input.initiative,
        placement: input.placement,
      });
  /* v8 ignore stop -- @preserve */
}
import type {
  BattleResourcePoolExecutionRef,
  CombatantId,
  InitiativeScore,
} from "./identity.ts";
import {
  battleCompanionFormId,
  battleExecutionScopeInitialOrNextOrdinal,
} from "./identity.ts";
import {
  companionEntries,
  findCompanionByOwner,
  setCompanion,
  type BattleCompanionDurableId,
  type BattleCompanionHitPoints,
  type BattleCompanionIdentity,
  type BattleCompanionPlacement,
  type BattleCompanionProtocol,
  type BattleCompanionState,
  type BattleCompanionStoredForm,
  type BattleCompanionTemporarilyDismissedState,
} from "./companion-state.ts";
import type {
  SpawnedCompanionCreatureTypeOverride,
  SpawnedCompanionCreatureTypeOverrideChoice,
  SpawnedCompanionFormEligibility,
  SpawnedCompanionResolvedForm,
  SpawnedCompanionFormSelection,
  PactOfTheChainSpawnedCompanionFormEligibility,
  PactOfTheChainSpawnedCompanionFormSelection,
} from "@dnd/surface/surface/find-familiar-forms";
import { resolveSpawnedCompanionForm } from "@dnd/surface/surface/find-familiar-forms";
import { expendSpellSlot } from "./battle-reducer/spell-effects.ts";
import { markSpellSlotExpendedThisTurn } from "./battle-reducer/spell-turn-resources.ts";
import { DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE } from "./unit-feature-support.ts";
import type { SpawnedCompanionLifecycleMechanicsFacts } from "./battle-reducer/spell-procedure-profiles/spawned-companion-lifecycle-admission.ts";

type FamiliarCombatantAdmission = {
  readonly familiarId: CombatantId;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly initiative: InitiativeScore;
  readonly placement: Extract<
    BattleCompanionPlacement,
    { readonly kind: "unoccupiedSpaceWithinSpellRange" }
  >;
};

type CompanionCastManifestation =
  | FamiliarCombatantAdmission
  | {
      readonly [Field in keyof FamiliarCombatantAdmission]?: never;
    };

export type SpawnedCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: StatBlockCatalog;
  readonly eligibility: SpawnedCompanionFormEligibility;
  readonly selection: SpawnedCompanionFormSelection;
  readonly creatureTypeOverrideChoiceId: SpawnedCompanionCreatureTypeOverrideChoice["optionId"];
};

export type WildCompanionSpend =
  | ({ readonly kind: "spellSlot" } & SpellSlotSelection)
  | {
      readonly kind: "wildShapeUse";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };

export type WildCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: StatBlockCatalog;
  readonly mechanics: SpawnedCompanionLifecycleMechanicsFacts;
  readonly selection: SpawnedCompanionFormSelection;
  readonly spend: WildCompanionSpend;
};

type PriorEmbodiedCastState =
  | Exclude<BattleCompanionState, { readonly status: "temporarilyDismissed" }>
  | undefined;

type SpawnedCompanionCastReactionIssue = {
  readonly tag: "missingLiveCombatant";
  readonly message: "Present companion combatant is missing.";
};

function spawnedCompanionPresentCombatant(input: {
  readonly state: BattleState;
  readonly familiarId: CombatantId;
}): Result.Result<BattleCreatureState, SpawnedCompanionCastReactionIssue> {
  const combatant = input.state.combatants.get(input.familiarId);
  return combatant === undefined
    ? Result.fail({
        tag: "missingLiveCombatant",
        message: "Present companion combatant is missing.",
      })
    : Result.succeed(combatant);
}

type CompanionBattleAdmissionStoredForm =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly formSelection: SpawnedCompanionFormSelection;
      readonly resolvedStatBlockId: StatBlockRecord["id"];
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly formSelection: PactOfTheChainSpawnedCompanionFormSelection;
      readonly resolvedStatBlockId: StatBlockRecord["id"];
    };

export type CompanionBattleAdmissionManifestation =
  | {
      readonly tag: "embodiedOutsideBattle";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
      readonly hitPoints: BattleCompanionHitPoints;
      readonly ammunitionStocks: readonly BattleAmmunitionStock[];
      readonly initiative: InitiativeScore;
      readonly placement: Extract<
        BattleCompanionPlacement,
        { readonly kind: "unoccupiedSpaceWithinSpellRange" }
      >;
    }
  | {
      readonly tag: "temporarilyDismissed";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
      readonly hitPoints: BattleCompanionHitPoints;
      readonly ammunitionStocks: readonly BattleAmmunitionStock[];
      readonly reappearanceCombatantId: CombatantId;
    }
  | {
      readonly tag: "disappearedAtZeroHitPoints";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
    };

export type CompanionBattleEmbodiedAdmissionManifestation = Extract<
  CompanionBattleAdmissionManifestation,
  { readonly tag: "embodiedOutsideBattle" }
>;

export type CompanionBattleStoredAdmissionManifestation = Exclude<
  CompanionBattleAdmissionManifestation,
  { readonly tag: "embodiedOutsideBattle" }
>;

export type CompanionBattleAdmissionFormEligibility =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly eligibility: SpawnedCompanionFormEligibility;
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly eligibility: PactOfTheChainSpawnedCompanionFormEligibility;
    };

type CompanionBattleAdmissionInputBase = {
  readonly state: BattleState;
  readonly ownerId: CombatantId;
  readonly identity: Extract<
    BattleCompanionIdentity,
    { readonly tag: "retainedBetweenBattles" }
  >;
  readonly protocol: BattleCompanionProtocol;
  readonly catalog: StatBlockCatalog;
  readonly formEligibility: CompanionBattleAdmissionFormEligibility;
};

export type CompanionBattleAdmissionInput =
  | (CompanionBattleAdmissionInputBase & {
      readonly companionId: CombatantId;
      readonly manifestation: CompanionBattleEmbodiedAdmissionManifestation;
    })
  | (CompanionBattleAdmissionInputBase & {
      readonly manifestation: CompanionBattleStoredAdmissionManifestation;
    });

export function castSpawnedCompanion(
  input: SpawnedCompanionCastInput,
): BattleResolutionResult {
  const resolvedForm = resolveSpawnedCompanionForm({
    catalog: input.catalog,
    eligibility: input.eligibility,
    selection: input.selection,
    creatureTypeOverrideChoiceId: input.creatureTypeOverrideChoiceId,
  });
  /* v8 ignore start -- @preserve -- Malformed authored selection: the Surface form resolver owns unknown form and creature-type choice diagnostics. */
  if (resolvedForm.tag === "issue") {
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      resolvedForm.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  return castResolvedSpawnedCompanion({
    ...input,
    resolvedForm: resolvedForm.form,
    retainedTransition: "reject",
  });
}

type ResolvedSpawnedCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly resolvedForm: SpawnedCompanionResolvedForm;
  readonly retainedTransition: "reject" | "sessionOwned";
};

type CompanionCastOutcome = Extract<
  BattleResolutionResult,
  { readonly tag: "invalid" | "resolved" }
>;

export function castResolvedSpawnedCompanion(
  input: ResolvedSpawnedCompanionCastInput,
): CompanionCastOutcome {
  /* v8 ignore start -- @preserve -- Stale direct call: discovered Find Familiar acts retain a caster already present in the same battle state. */
  if (!input.state.combatants.has(input.casterId)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "missingCombatant",
      "Companion owner is not in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const projected = projectCompanionRuntimeStatBlock(input.resolvedForm);
  if (Result.isFailure(projected))
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      projected.failure,
    );
  return applyFamiliarForm({
    ...input,
    statBlock: projected.success,
    protocol: ordinaryFamiliarLikeProtocol(),
    creatureTypeOverride: input.resolvedForm.creatureTypeOverride,
    routeEvents: spawnedCompanionLifecycleRouteEvents(),
  });
}

type FamiliarCastEffect = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly statBlock: BattleStatBlockExecutionSource;
  readonly protocol: BattleCompanionProtocol;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
  readonly retainedTransition: "reject" | "sessionOwned";
  readonly routeEvents?: ReturnType<
    typeof spawnedCompanionLifecycleRouteEvents
  >;
};

function applyFamiliarForm(
  input: CompanionCastManifestation & FamiliarCastEffect,
): CompanionCastOutcome {
  const prior = findCompanionByOwner(input.state.companions, input.casterId);
  if (
    prior?.identity.tag === "retainedBetweenBattles" &&
    input.retainedTransition !== "sessionOwned"
  )
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      "Retained companion recast requires the session-owned authored selection transition.",
    );
  if (prior?.status === "temporarilyDismissed")
    return adoptDismissedFamiliarForm(input, prior);
  if (
    input.placement === undefined ||
    input.familiarId === undefined ||
    input.ammunitionStocks === undefined ||
    input.initiative === undefined
  )
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      "An embodied familiar cast requires combatant admission and placement.",
    );
  return embodyFamiliarForm(input, prior);
}

function adoptDismissedFamiliarForm(
  input: CompanionCastManifestation & FamiliarCastEffect,
  previous: BattleCompanionTemporarilyDismissedState,
): CompanionCastOutcome {
  if (
    input.placement !== undefined ||
    input.familiarId !== undefined ||
    input.initiative !== undefined ||
    input.ammunitionStocks !== undefined
  )
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      "A temporarily dismissed familiar changes form in its pocket dimension without a new combatant or placement.",
    );
  const hitPoints = hitPointsForAdoptedFamiliarForm({
    hitPoints: previous.hitPoints,
    statBlock: input.statBlock,
  });
  if (typeof hitPoints === "string")
    return invalidSpawnedCompanionResult(input.state, "invalidFill", hitPoints);
  const companion: BattleCompanionTemporarilyDismissedState = {
    ...previous,
    formAccess: "spawnedCompanion",
    resolvedStatBlockId: input.statBlock.id,
    protocol: input.protocol,
    creatureTypeOverride: input.creatureTypeOverride,
    hitPoints,
  };
  return resolvedSpawnedCompanionResult(
    {
      ...input.state,
      companions: setCompanion(input.state.companions, companion),
    },
    [],
    input.routeEvents,
  );
}

function embodyFamiliarForm(
  input: FamiliarCombatantAdmission & FamiliarCastEffect,
  prior: PriorEmbodiedCastState,
): CompanionCastOutcome {
  const familiarId =
    prior?.status === "present" ? prior.combatantId : input.familiarId;
  if (
    prior?.identity.tag === "retainedBetweenBattles" &&
    input.familiarId !== familiarId
  )
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      "A retained familiar recast must name its existing combatant.",
    );
  const identityIssue = spawnedCompanionIdentityIssue(
    input.state,
    input.casterId,
    familiarId,
  );
  if (identityIssue !== null)
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      identityIssue,
    );
  const nextFamiliar = spawnedCompanionPresentState({
    form: {
      formAccess: "spawnedCompanion",
    },
    combatantId: familiarId,
    identity: prior?.identity ?? { tag: "battleOnly" },
    protocol: input.protocol,
    creatureTypeOverride: input.creatureTypeOverride,
    placement: input.placement,
    ownerId: input.casterId,
  });
  const preservedHitPoints = hitPointsForSpawnedCompanionCast({
    state: input.state,
    prior,
    statBlock: input.statBlock,
  });
  /* v8 ignore start -- @preserve -- Corrupt retained state: admitted present/dismissed companions carry positive HP and a resolvable literal familiar maximum. */
  if (typeof preservedHitPoints === "string") {
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      preservedHitPoints,
    );
  }
  /* v8 ignore stop -- @preserve */
  const reactionAvailable = reactionAvailableForSpawnedCompanionCast({
    state: input.state,
    prior,
  });
  /* v8 ignore start -- @preserve -- A stale present companion can retain identity after its live combatant is missing. */
  if (Result.isFailure(reactionAvailable)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "missingCombatant",
      reactionAvailable.failure.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const nextState = withAdmittedSpawnedCompanionCombatant({
    state: input.state,
    casterId: input.casterId,
    familiarId,
    familiar: nextFamiliar,
    initiative: input.initiative,
    statBlock: input.statBlock,
    ammunitionStocks: input.ammunitionStocks,
    reactionAvailable: reactionAvailable.success,
    ...(preservedHitPoints === null
      ? {}
      : {
          currentHp: preservedHitPoints.currentHp,
          tempHp: preservedHitPoints.tempHp,
        }),
  });
  /* v8 ignore start -- @preserve -- The resolved catalog form and collision-checked combatant identity satisfy Stat Block admission; failures remain a defensive typed propagation. */
  if (nextState.tag === "invalid") {
    return nextState;
  }
  /* v8 ignore stop -- @preserve */
  return resolvedSpawnedCompanionResult(nextState.state, [], input.routeEvents);
}

export function castWildCompanion(
  input: WildCompanionCastInput,
): BattleResolutionResult {
  const owner = input.state.combatants.get(input.casterId);
  const casterIssue = wildCompanionCasterIssue(owner);
  if (casterIssue !== null) {
    return invalidSpawnedCompanionResult(
      input.state,
      casterIssue.reason,
      casterIssue.message,
    );
  }
  const spent = spendWildCompanionCost({
    state: input.state,
    casterId: input.casterId,
    spend: input.spend,
  });
  /* v8 ignore start -- @preserve -- Stale subject diagnostics are owned by the cost boundary; this cast workflow only preserves its typed invalid result. */
  if (spent.tag === "invalid") {
    return spent;
  }
  /* v8 ignore stop -- @preserve */
  const admittedForm = resolveWildCompanionRuntimeForm({
    catalog: input.catalog,
    eligibility: input.mechanics.eligibleForms,
    selection: input.selection,
  });
  /* v8 ignore start -- @preserve -- Malformed authored selection: the Surface form resolver owns unknown Wild Companion form diagnostics. */
  if (Result.isFailure(admittedForm)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      admittedForm.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  const projectedForm = admittedForm.success;
  const lifecycleExecution = stateWithWildCompanionLifecycleExecution({
    state: spent.state,
    casterId: input.casterId,
    mechanics: input.mechanics,
  });
  if (Result.isFailure(lifecycleExecution)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      lifecycleExecution.failure,
    );
  }
  const result = applyFamiliarForm({
    ...input,
    state: lifecycleExecution.success,
    statBlock: projectedForm,
    retainedTransition: "reject",
    protocol: ownerLongRestExpiringFamiliarLikeProtocol(),
    creatureTypeOverride: "fey",
  });
  return result.tag === "invalid"
    ? invalidSpawnedCompanionResult(input.state, result.reason, result.message)
    : result;
}

type WildCompanionCasterIssue = {
  readonly reason: "missingCombatant" | "invalidFill";
  readonly message: string;
};

function wildCompanionCasterIssue(
  owner: BattleCreatureState | undefined,
): WildCompanionCasterIssue | null {
  /* v8 ignore start -- @preserve -- Stale direct call: Wild Companion discovery is available only for an admitted character caster. */
  if (owner?.origin.kind !== "character") {
    return {
      reason: "missingCombatant",
      message: "Wild Companion caster is not a character in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return characterHasWildCompanionFeature(owner.origin.execution)
    ? null
    : {
        reason: "invalidFill",
        message: "Wild Companion requires the Druid Wild Companion feature.",
      };
}

function stateWithWildCompanionLifecycleExecution(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly mechanics: SpawnedCompanionLifecycleMechanicsFacts;
}): Result.Result<BattleState, string> {
  const owner = input.state.combatants.get(input.casterId);
  if (
    owner?.origin.kind !== "character" ||
    owner.origin.spellcasting === undefined
  ) {
    return Result.fail(
      "Wild Companion requires admitted spellcasting execution state.",
    );
  }
  return Result.succeed({
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.casterId, {
      ...owner,
      origin: {
        ...owner.origin,
        spellcasting: {
          ...owner.origin.spellcasting,
          spawnedCompanionLifecycle: input.mechanics.execution,
        },
      },
    }),
  });
}

function resolveWildCompanionRuntimeForm(input: {
  readonly catalog: WildCompanionCastInput["catalog"];
  readonly eligibility: SpawnedCompanionFormEligibility;
  readonly selection: WildCompanionCastInput["selection"];
}): Result.Result<BattleStatBlockExecutionSource, string> {
  const resolvedForm = resolveSpawnedCompanionForm({
    ...input,
    creatureTypeOverrideChoiceId: "fey",
  });
  if (resolvedForm.tag === "issue") return Result.fail(resolvedForm.message);
  const projectedForm = projectCompanionRuntimeStatBlock({
    statBlock: resolvedForm.form.statBlock,
    creatureTypeOverride: "fey",
  });
  return projectedForm;
}

type CompanionFormResolutionFacts = Extract<
  BattleStateInitIssueFacts,
  {
    readonly kind:
      | "companionFormStatBlockMissing"
      | "companionFormAccessMismatch"
      | "companionFormResolvedStatBlockMismatch"
      | "companionFormSelectionStatBlockMissing"
      | "companionFormSelectionStatBlockInvalid"
      | "companionFormSpecialFormUnknown"
      | "companionFormNormalFormIneligible";
  }
>;

type StoredSpawnedCompanionFormResolution =
  | {
      readonly tag: "resolved";
      readonly form: SpawnedCompanionResolvedForm;
    }
  | {
      readonly tag: "issue";
      readonly message: string;
      readonly facts: CompanionFormResolutionFacts;
    };

type CompanionFormResolutionFailure = {
  readonly message: string;
  readonly facts: CompanionFormResolutionFacts;
};

function companionStateInitIssue<TFacts extends BattleStateInitIssueFacts>(
  facts: TFacts,
  message: string,
): Result.Result<
  never,
  Extract<BattleStateInitIssue, { readonly tag: "battleStateInitIssue" }> &
    TFacts
> {
  return Result.fail(companionStateInitIssueValue(facts, message));
}

function companionStateInitIssueValue<TFacts extends BattleStateInitIssueFacts>(
  facts: TFacts,
  message: string,
): Extract<BattleStateInitIssue, { readonly tag: "battleStateInitIssue" }> &
  TFacts {
  return { tag: "battleStateInitIssue", message, ...facts };
}

function companionAdmissionPreconditionIssue(
  input: CompanionBattleAdmissionInput,
): BattleStateInitIssue | undefined {
  /* v8 ignore start -- @preserve -- Malformed handoff: character-battle admission supplies an owner from the battle roster it just created. */
  if (!input.state.combatants.has(input.ownerId)) {
    return companionStateInitIssueValue(
      { kind: "companionOwnerMissing", ownerId: input.ownerId },
      "Companion admission owner is not in this battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.identity.durableCompanionId.length === 0) {
    return companionStateInitIssueValue(
      {
        kind: "companionDurableIdentityMissing",
        ownerId: input.ownerId,
      },
      "Companion admission requires durable id.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed handoff: the one-at-a-time retained companion boundary cannot admit a second companion for the same owner. */
  if (
    findCompanionByOwner(input.state.companions, input.ownerId) !== undefined
  ) {
    return companionStateInitIssueValue(
      {
        kind: "companionOwnerAlreadyHasCompanion",
        ownerId: input.ownerId,
      },
      "Companion admission requires at most one retained companion per owner.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const existingOwnerId = companionOwnerForDurableIdentity(
    input.state.companions,
    input.identity.durableCompanionId,
  );
  if (existingOwnerId !== undefined) {
    return companionStateInitIssueValue(
      {
        kind: "companionDurableIdentityInUse",
        ownerId: input.ownerId,
        durableCompanionId: input.identity.durableCompanionId,
        existingOwnerId,
      },
      "Companion admission identity is already used by another companion.",
    );
  }
  return undefined;
}

export function admitCompanionToBattle(
  input: CompanionBattleAdmissionInput,
): Result.Result<BattleState, BattleStateInitIssue> {
  const preconditionIssue = companionAdmissionPreconditionIssue(input);
  if (preconditionIssue !== undefined) return Result.fail(preconditionIssue);
  if (!("companionId" in input)) {
    return admitAbsentCompanionToBattle({
      ...input,
    });
  }
  /* v8 ignore start -- @preserve -- Type-level invariant: the companionId branch of CompanionBattleAdmissionInput requires an embodied manifestation. */
  if (input.manifestation.tag !== "embodiedOutsideBattle") {
    return companionStateInitIssue(
      {
        kind: "companionManifestationInvalid",
        ownerId: input.ownerId,
        requirement: "embodiedOutsideBattle",
      },
      "Present companion admission requires embodied manifestation.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const identityIssue = spawnedCompanionIdentityStateInitIssue(
    input.state,
    input.ownerId,
    input.companionId,
  );
  if (identityIssue !== null) {
    return Result.fail(identityIssue);
  }

  const resolvedForm = resolveStoredSpawnedCompanionForm({
    catalog: input.catalog,
    formEligibility: input.formEligibility,
    storedForm: input.manifestation.storedForm,
    creatureTypeOverride: input.manifestation.creatureTypeOverride,
  });
  /* v8 ignore start -- @preserve -- Malformed handoff: retained companion authoring resolves and stores form proof against this same eligibility and catalog. */
  if (resolvedForm.tag === "issue") {
    return companionStateInitIssue(resolvedForm.facts, resolvedForm.message);
  }
  /* v8 ignore stop -- @preserve */
  const projectedForm = projectCompanionRuntimeStatBlock(resolvedForm.form);
  if (Result.isFailure(projectedForm)) {
    return Result.fail({
      tag: "battleStateInitIssue",
      message: projectedForm.failure,
    });
  }
  const nextCompanion = spawnedCompanionPresentState({
    form: { formAccess: input.manifestation.storedForm.formAccess },
    combatantId: input.companionId,
    identity: input.identity,
    protocol: input.protocol,
    creatureTypeOverride: input.manifestation.creatureTypeOverride,
    placement: input.manifestation.placement,
    ownerId: input.ownerId,
  });
  const combatantAdmissionInput = {
    state: input.state,
    casterId: input.ownerId,
    familiarId: input.companionId,
    familiar: nextCompanion,
    initiative: input.manifestation.initiative,
    statBlock: projectedForm.success,
    ammunitionStocks: input.manifestation.ammunitionStocks,
    currentHp: input.manifestation.hitPoints.currentHp,
    tempHp: input.manifestation.hitPoints.tempHp,
    reactionAvailable: true,
  } satisfies SpawnedCompanionCombatantAdmissionInput;
  const combatantAdmission = admitSpawnedCompanionStatBlockCombatant(
    combatantAdmissionInput,
  );
  /* v8 ignore start -- @preserve -- The stored form was resolved from the catalog immediately above; only a forged execution source can fail Stat Block combatant admission here. */
  if (Result.isFailure(combatantAdmission)) {
    return Result.fail(combatantAdmission.failure);
  }
  /* v8 ignore stop -- @preserve */
  const nextState = withSpawnedCompanionCombatantWithAdmission(
    combatantAdmissionInput,
    combatantAdmission.success,
  );
  /* v8 ignore start -- @preserve -- The resolved stored form and collision-checked companion identity satisfy Stat Block admission; failures remain a defensive typed propagation. */
  if (nextState.tag === "invalid") {
    return companionStateInitIssue(
      {
        kind: "companionCombatantAdmissionInvalid",
        ownerId: input.ownerId,
        companionCombatantId: input.companionId,
      },
      nextState.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(nextState.state);
}

function spawnedCompanionIdentityStateInitIssue(
  state: BattleState,
  ownerId: CombatantId,
  companionId: CombatantId,
): Extract<
  BattleStateInitIssue,
  { readonly tag: "battleStateInitIssue" }
> | null {
  const issue = spawnedCompanionIdentityIssueFacts(state, ownerId, companionId);
  return issue === null
    ? null
    : {
        tag: "battleStateInitIssue",
        kind: "duplicateCombatantId",
        combatantId: issue.familiarId,
        message: spawnedCompanionIdentityIssueMessage(issue),
      };
}

type SpawnedCompanionCombatantAdmissionInput = Omit<
  Parameters<typeof withSpawnedCompanionCombatant>[0],
  "displayName" | "combatantAdmission"
> & {
  readonly statBlock: BattleStatBlockExecutionSource;
};

function admitSpawnedCompanionStatBlockCombatant(
  input: SpawnedCompanionCombatantAdmissionInput,
): Result.Result<AdmittedBattleStatBlockCombatant, BattleStateInitLeafIssue> {
  const allocation = input.state.executionScopeCursors.get(input.familiarId);
  return admitBattleStatBlockCombatant({
    battleId: input.state.battleId,
    combatantId: input.familiarId,
    statBlock: input.statBlock,
    startingScopeOrdinal: battleExecutionScopeInitialOrNextOrdinal(
      allocation?.nextScopeOrdinal,
    ),
  });
}

function withAdmittedSpawnedCompanionCombatant(
  input: SpawnedCompanionCombatantAdmissionInput,
): ReturnType<typeof withSpawnedCompanionCombatant> {
  const combatantAdmission = admitSpawnedCompanionStatBlockCombatant(input);
  /* v8 ignore start -- @preserve -- The stored form was resolved from the catalog immediately above; only a forged execution source can fail Stat Block combatant admission here. */
  if (Result.isFailure(combatantAdmission)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "invalidFill",
      battleStateInitIssueMessage(combatantAdmission.failure),
    );
  }
  /* v8 ignore stop -- @preserve */
  return withSpawnedCompanionCombatantWithAdmission(
    input,
    combatantAdmission.success,
  );
}

function withSpawnedCompanionCombatantWithAdmission(
  input: SpawnedCompanionCombatantAdmissionInput,
  combatantAdmission: AdmittedBattleStatBlockCombatant,
): ReturnType<typeof withSpawnedCompanionCombatant> {
  const { statBlock: _statBlock, ...spawnedCompanionInput } = input;
  return withSpawnedCompanionCombatant({
    ...spawnedCompanionInput,
    combatantAdmission,
  });
}

function companionOwnerForDurableIdentity(
  companions: BattleState["companions"],
  durableCompanionId: BattleCompanionDurableId,
): CombatantId | undefined {
  return companionEntries(companions).find(
    (entry) =>
      entry.companion.identity.tag === "retainedBetweenBattles" &&
      entry.companion.identity.durableCompanionId === durableCompanionId,
  )?.ownerId;
}

function admitAbsentCompanionToBattle(
  input: CompanionBattleAdmissionInputBase & {
    readonly manifestation: Exclude<
      CompanionBattleAdmissionManifestation,
      { readonly tag: "embodiedOutsideBattle" }
    >;
  },
): Result.Result<BattleState, BattleStateInitIssue> {
  const resolvedForm = resolveStoredSpawnedCompanionForm({
    catalog: input.catalog,
    formEligibility: input.formEligibility,
    storedForm: input.manifestation.storedForm,
    creatureTypeOverride: input.manifestation.creatureTypeOverride,
  });
  if (resolvedForm.tag === "issue") {
    return companionStateInitIssue(resolvedForm.facts, resolvedForm.message);
  }
  if (input.manifestation.tag === "temporarilyDismissed") {
    const identityIssue = spawnedCompanionIdentityStateInitIssue(
      input.state,
      input.ownerId,
      input.manifestation.reappearanceCombatantId,
    );
    if (identityIssue !== null) {
      return Result.fail(identityIssue);
    }
  }
  const companion =
    input.manifestation.tag === "temporarilyDismissed"
      ? spawnedCompanionTemporarilyDismissedState({
          storedForm: executionStoredForm(input.manifestation.storedForm),
          identity: input.identity,
          protocol: input.protocol,
          creatureTypeOverride: input.manifestation.creatureTypeOverride,
          hitPoints: input.manifestation.hitPoints,
          ammunitionStocks: input.manifestation.ammunitionStocks,
          reactionAvailable: true,
          reappearanceCombatantId: input.manifestation.reappearanceCombatantId,
          ownerId: input.ownerId,
        })
      : spawnedCompanionDisappearedAtZeroHitPointsState({
          storedForm: executionStoredForm(input.manifestation.storedForm),
          identity: input.identity,
          protocol: input.protocol,
          creatureTypeOverride: input.manifestation.creatureTypeOverride,
          ownerId: input.ownerId,
          reactionAvailable: true,
        });
  /* v8 ignore start -- @preserve -- Type-level invariant: both absent-companion constructors above receive the retained identity required by this admission input. */
  if (companion.identity.tag !== "retainedBetweenBattles") {
    return companionStateInitIssue(
      {
        kind: "companionManifestationInvalid",
        ownerId: input.ownerId,
        requirement: "retainedIdentity",
      },
      "Retained companion admission requires retained identity.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed({
    ...input.state,
    companions: setCompanion(input.state.companions, companion),
  });
}

function executionStoredForm(
  storedForm: CompanionBattleAdmissionStoredForm,
): BattleCompanionStoredForm {
  return storedForm.formAccess === "spawnedCompanion"
    ? {
        formAccess: "spawnedCompanion",
        resolvedStatBlockId: storedForm.resolvedStatBlockId,
      }
    : {
        formAccess: "pactOfTheChain",
        resolvedStatBlockId: storedForm.resolvedStatBlockId,
      };
}

function hitPointsForSpawnedCompanionCast(input: {
  readonly state: BattleState;
  readonly prior: PriorEmbodiedCastState;
  readonly statBlock: BattleStatBlockExecutionSource;
}): BattleCompanionHitPoints | null | string {
  if (input.prior?.status !== "present") return null;
  const hitPoints = presentSpawnedCompanionHitPoints(
    input.state,
    input.prior.combatantId,
  );
  if (hitPoints === null) return null;
  /* v8 ignore start -- @preserve -- Corrupt retained state: a present companion admitted by this lifecycle always has its referenced Stat Block combatant and positive HP state. */
  if (typeof hitPoints === "string") {
    return hitPoints;
  }
  /* v8 ignore stop -- @preserve */
  return hitPointsForAdoptedFamiliarForm({
    hitPoints,
    statBlock: input.statBlock,
  });
}

function projectCompanionRuntimeStatBlock(
  form: SpawnedCompanionResolvedForm,
): Result.Result<BattleStatBlockExecutionSource, string> {
  const projection = projectAuthoredStatBlockWithCreatureType(
    form.statBlock,
    form.creatureTypeOverride,
  );
  return Result.isFailure(projection)
    ? Result.fail(
        battleStatBlockProjectionFailureMessage(
          projection.failure,
          "Spawned companion Stat Block projection failed",
        ),
      )
    : Result.succeed(projection.success.runtime);
}

function reactionAvailableForSpawnedCompanionCast(input: {
  readonly state: BattleState;
  readonly prior: PriorEmbodiedCastState;
}): Result.Result<boolean, SpawnedCompanionCastReactionIssue> {
  if (input.prior === undefined || input.prior.status === "dismissedForever") {
    return Result.succeed(true);
  }
  if (input.prior.status === "disappearedAtZeroHitPoints") {
    return Result.succeed(input.prior.reactionAvailable);
  }
  const combatant = spawnedCompanionPresentCombatant({
    state: input.state,
    familiarId: input.prior.combatantId,
  });
  return Result.isFailure(combatant)
    ? Result.fail(combatant.failure)
    : Result.succeed(combatant.success.reactionAvailable);
}

function hitPointsForAdoptedFamiliarForm(input: {
  readonly hitPoints: BattleCompanionHitPoints;
  readonly statBlock: BattleStatBlockExecutionSource;
}): BattleCompanionHitPoints | string {
  const maxHp = familiarMaxHp(input.statBlock);
  /* v8 ignore start -- @preserve -- Eligible familiar forms are admitted from the supported catalog, whose execution projection has literal positive maximum HP. */
  if (typeof maxHp === "string") {
    return maxHp;
  }
  /* v8 ignore stop -- @preserve */
  const currentHp = spawnedCompanionCurrentHitPoints(
    Hp(Math.min(Number(input.hitPoints.currentHp), Number(maxHp))),
  );
  /* v8 ignore start -- @preserve -- Both retained current HP and the supported familiar maximum are positive, so their minimum remains positive. */
  if (typeof currentHp === "string") {
    return currentHp;
  }
  /* v8 ignore stop -- @preserve */
  return {
    currentHp,
    tempHp: input.hitPoints.tempHp,
  };
}

function resolveStoredSpawnedCompanionForm(input: {
  readonly catalog: StatBlockCatalog;
  readonly formEligibility?: CompanionBattleAdmissionFormEligibility;
  readonly storedForm: CompanionBattleAdmissionStoredForm;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
}): StoredSpawnedCompanionFormResolution {
  if (input.formEligibility !== undefined) {
    const issue = storedFormResolvedStatBlockIdIssue({
      catalog: input.catalog,
      storedForm: input.storedForm,
      formEligibility: input.formEligibility,
    });
    if (issue !== null) {
      return { tag: "issue", ...issue };
    }
  }
  const statBlock = input.catalog.getStatBlock(
    input.storedForm.resolvedStatBlockId,
  );
  /* v8 ignore start -- @preserve -- Malformed handoff: retained selections are created only after their resolved Stat Block id is found in this catalog. */
  if (Option.isNone(statBlock)) {
    return {
      tag: "issue",
      facts: {
        kind: "companionFormStatBlockMissing",
        formAccess: input.storedForm.formAccess,
        resolvedStatBlockId: input.storedForm.resolvedStatBlockId,
      },
      message: `Retained familiar form Stat Block is missing: ${input.storedForm.resolvedStatBlockId}.`,
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "resolved",
    form: {
      statBlock: statBlock.value,
      creatureTypeOverride: input.creatureTypeOverride,
    },
  };
}

function storedFormResolvedStatBlockIdIssue(input: {
  readonly catalog: StatBlockCatalog;
  readonly storedForm: CompanionBattleAdmissionStoredForm;
  readonly formEligibility: CompanionBattleAdmissionFormEligibility;
}): CompanionFormResolutionFailure | null {
  /* v8 ignore start -- @preserve -- Malformed handoff: stored-form and eligibility variants are constructed together from one authored companion selection. */
  if (input.storedForm.formAccess !== input.formEligibility.formAccess) {
    return {
      message:
        "Retained familiar form proof access does not match admission eligibility.",
      facts: {
        kind: "companionFormAccessMismatch",
        storedFormAccess: input.storedForm.formAccess,
        eligibilityFormAccess: input.formEligibility.formAccess,
      },
    };
  }
  /* v8 ignore stop -- @preserve */
  const expected = selectedStoredFormStatBlockId(input);
  if (typeof expected !== "string") return expected;
  return expected === input.storedForm.resolvedStatBlockId
    ? null
    : {
        message: `Retained familiar form proof resolved Stat Block mismatch: ${input.storedForm.resolvedStatBlockId}.`,
        facts: {
          kind: "companionFormResolvedStatBlockMismatch",
          formAccess: input.storedForm.formAccess,
          expectedStatBlockId: expected,
          resolvedStatBlockId: input.storedForm.resolvedStatBlockId,
        },
      };
}

function selectedStoredFormStatBlockId(input: {
  readonly catalog: StatBlockCatalog;
  readonly storedForm: CompanionBattleAdmissionStoredForm;
  readonly formEligibility: CompanionBattleAdmissionFormEligibility;
}): StatBlockRecord["id"] | CompanionFormResolutionFailure {
  const selection = input.storedForm.formSelection;
  if (selection.tag === "challengeRatingZeroBeast") {
    const statBlock = input.catalog.getStatBlock(selection.statBlockId);
    /* v8 ignore start -- @preserve -- Malformed authored selection: a retained CR 0 Beast selection is created only after its Stat Block id resolves in the owning catalog. */
    if (Option.isNone(statBlock)) {
      return {
        message: `Retained familiar Challenge Rating 0 Beast form Stat Block is missing: ${selection.statBlockId}.`,
        facts: {
          kind: "companionFormSelectionStatBlockMissing",
          formAccess: input.storedForm.formAccess,
          selectedStatBlockId: selection.statBlockId,
        },
      };
    }
    /* v8 ignore stop -- @preserve */
    if (
      statBlock.value.statBlock.creatureType !== "beast" ||
      statBlock.value.challengeRating !== 0
    ) {
      return {
        message: `Retained familiar Challenge Rating 0 Beast form must resolve to a CR 0 Beast Stat Block: ${selection.statBlockId}.`,
        facts: {
          kind: "companionFormSelectionStatBlockInvalid",
          formAccess: input.storedForm.formAccess,
          selectedStatBlockId: selection.statBlockId,
          expectedCreatureType: "beast",
          expectedChallengeRating: 0,
        },
      };
    }
    return selection.statBlockId;
  }
  if (selection.tag === "pactOfTheChainSpecialForm") {
    /* v8 ignore start -- @preserve -- Malformed handoff: the discriminated stored-form variant and its eligibility variant are constructed together at the authored companion boundary. */
    if (input.formEligibility.formAccess !== "pactOfTheChain") {
      return {
        message:
          "Retained familiar Pact of the Chain special form requires Pact of the Chain eligibility.",
        facts: {
          kind: "companionFormAccessMismatch",
          storedFormAccess: input.storedForm.formAccess,
          eligibilityFormAccess: input.formEligibility.formAccess,
        },
      };
    }
    /* v8 ignore stop -- @preserve */
    const specialForm = input.formEligibility.eligibility.specialForms.find(
      (candidate) => candidate.formId === selection.formId,
    );
    /* v8 ignore start -- @preserve -- Malformed authored selection: stored Pact special-form ids originate from this eligibility list. */
    if (specialForm === undefined) {
      return {
        message: `Retained familiar Pact of the Chain special form is unknown: ${selection.formId}.`,
        facts: {
          kind: "companionFormSpecialFormUnknown",
          formAccess: "pactOfTheChain",
          formId: battleCompanionFormId(selection.formId),
        },
      };
    }
    /* v8 ignore stop -- @preserve */
    return specialForm.statBlockId;
  }
  const normalForm = input.formEligibility.eligibility.normalForms.find(
    (candidate) => candidate.formId === selection.formId,
  );
  /* v8 ignore start -- @preserve -- Malformed authored selection: stored normal-form ids originate from this eligibility list. */
  if (normalForm === undefined) {
    return {
      message: `Retained familiar normal form is not eligible: ${selection.formId}.`,
      facts: {
        kind: "companionFormNormalFormIneligible",
        formAccess: input.storedForm.formAccess,
        formId: battleCompanionFormId(selection.formId),
      },
    };
  }
  /* v8 ignore stop -- @preserve */
  return normalForm.statBlockId;
}

function spendWildCompanionCost(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly spend: WildCompanionSpend;
}):
  | { readonly tag: "resolved"; readonly state: BattleState }
  | Extract<BattleResolutionResult, { readonly tag: "invalid" }> {
  const spentAction = spendSpawnedCompanionMagicAction(
    input.state,
    input.casterId,
    "Wild Companion",
  );
  /* v8 ignore start -- @preserve -- Stale subject: Wild Companion discovery requires the caster's Magic action to remain available until resolution. */
  if (spentAction.tag === "invalid") {
    return spentAction;
  }
  /* v8 ignore stop -- @preserve */
  const actor = spentAction.state.combatants.get(input.casterId);
  /* v8 ignore start -- @preserve -- Internal sequencing invariant: spendSpawnedCompanionMagicAction just resolved for the admitted character caster supplied by Wild Companion discovery. */
  if (actor?.origin.kind !== "character") {
    return invalidSpawnedCompanionResult(
      input.state,
      "missingCombatant",
      "Wild Companion requires a character caster.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spend = input.spend;
  if (spend.kind === "spellSlot") {
    const slotAvailable = actor.origin.spellcasting?.spellSlots.some(
      (capacity) => canExpendSpellSlotCapacity(capacity, spend),
    );
    /* v8 ignore start -- @preserve -- Stale subject: Wild Companion discovery offers the Spell Slot spend only while that exact slot remains available. */
    if (slotAvailable !== true) {
      return invalidSpawnedCompanionResult(
        input.state,
        "staleSubject",
        "Wild Companion requires the selected Spell Slot to be available.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const markedSpellSlotUse = markSpellSlotExpendedThisTurn(
      spentAction.state.currentTurnResources,
      input.casterId,
    );
    /* v8 ignore start -- @preserve -- Stale subject: the once-per-turn Spell Slot marker is part of the same discovery gate as the Wild Companion spend option. */
    if (Result.isFailure(markedSpellSlotUse)) {
      return invalidSpawnedCompanionResult(
        input.state,
        "staleSubject",
        "Wild Companion cannot expend more than one Spell Slot on the same turn.",
      );
    }
    /* v8 ignore stop -- @preserve */
    const stateWithMarkedSpellSlotUse = {
      ...spentAction.state,
      currentTurnResources: markedSpellSlotUse.success,
    };
    return {
      tag: "resolved",
      state: expendSpellSlot(
        stateWithMarkedSpellSlotUse,
        input.casterId,
        spend,
      ),
    };
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === spend.resourcePoolRef,
  );
  /* v8 ignore start -- @preserve -- Stale subject: Wild Companion discovery offers a Wild Shape spend only for its owned resource pool while a use remains. */
  if (resource === undefined || !resourceHasUsesRemaining(resource)) {
    return invalidSpawnedCompanionResult(
      input.state,
      "staleSubject",
      "Wild Companion requires an available Wild Shape use.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const nextActor = {
    ...actor,
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate.resourcePoolRef === spend.resourcePoolRef
          ? spendCharacterResourceUse(resource)
          : candidate,
      ),
    },
  };
  return {
    tag: "resolved",
    state: {
      ...spentAction.state,
      combatants: new Map(spentAction.state.combatants).set(
        input.casterId,
        nextActor,
      ),
    },
  };
}

function characterHasWildCompanionFeature(
  execution: CharacterExecutionState,
): boolean {
  return characterUnitProcedureBindings(execution).some(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      procedure.execution === DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE,
  );
}
