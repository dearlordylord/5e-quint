// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation spell.invocation-conjure-woodland-beings-moving-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP
import type { DamageTaken } from "./damage-helpers.ts";
import { creatureIsEnclosed } from "./enclosing-barrier.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  savingThrowTargetModifiers,
  type SavingThrowContext,
} from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion, type SpellSaveEffect } from "./spell-save-dc.ts";
import type { DcSource } from "@dnd/surface/surface/types";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match } from "effect";

import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type {
  BattleEnemyPersistentAreaSaveDamageTrigger as BattleEnemyPersistentAreaMembershipTrigger,
  BattleTranslatingPersistentAreaSaveDamageTrigger as BattleTranslatingPersistentAreaMembershipTrigger,
  BattleStationaryPersistentAreaSaveDamageTrigger as BattleStationaryPersistentAreaMembershipTrigger,
  BattleSubject,
} from "../battle-subjects.ts";
import type {
  BattleActiveEffect,
  BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole,
  BattleCasterMoveRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole,
  BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger,
  CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
  BattleOriginAttachedPersistentAreaSaveDamageRollHole,
  BattleOriginAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole,
  BattleOriginAttachedPersistentAreaSaveDamageTrigger,
  OriginAttachedPersistentAreaSaveDamageActiveEffect,
  BattleSpatialManifestationPersistentAreaSaveDamageRollHole,
  BattleSpatialManifestationPersistentAreaSaveDamageSavingThrowOutcomeHole,
  BattleSpatialManifestationPersistentAreaSaveDamageTrigger,
  SpatialManifestationPersistentAreaSaveDamageActiveEffect,
  BattleSourceTurnStrikePersistentAreaSaveDamageRollHole,
  BattleSourceTurnStrikePersistentAreaSaveDamageSavingThrowOutcomeHole,
  SourceTurnStrikePersistentAreaSaveDamageActiveEffect,
  BattleTranslatingPersistentAreaSaveDamageRollHole,
  BattleTranslatingPersistentAreaSaveDamageSavingThrowOutcomeHole,
  BattleTranslatingPersistentAreaSaveDamageTrigger,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleTurnStartEntry,
  BattleConcentrationSavingThrowHole,
  BattleCreatureState,
  BattleFill,
  BattleOrdinaryHole,
  BattleOrdinaryNeedsHolesResult,
  BattleHandledInterruptOccurrence,
  BattleHoleId,
  BattleStationaryPersistentAreaSaveDamageRollHole,
  BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole,
  BattleStationaryPersistentAreaSaveDamageTrigger,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleSavingThrowOutcome,
  BattleState,
  BattleTurnAnchor,
  SaveDamageResult,
} from "../battle-state-execution.ts";
import {
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  type LaterFixedSpellDamage,
  laterFixedSpellDamageAmounts,
  laterFixedSpellDamageIssue,
  laterFixedSpellDamageReductionStep,
  laterSpellDamage,
  laterSpellDamageReductionStep,
  type LaterSpellDamageReductionStep,
  type LaterSpellDamageRoll,
  laterSpellDamageRollHole,
  laterSpellDamageRollIssue,
  type LoweredDamageTaken,
  spellDamageReductionRolls,
} from "./later-spell-damage.ts";
import {
  spellCurseDamageRiders,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import type {
  CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution,
  OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution,
  SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution,
  SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution,
  SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution,
  StationaryPersistentAreaSaveDamageSpellProcedureExecution,
} from "../procedure-execution/spell-procedure-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  resolveSaveGatedConditionDamageRepeatSave,
  type SharedDamageDispositions,
} from "./damage-apply.ts";
import {
  damageLifecycleConcentrationAnswers,
  type DamageConcentrationAnswers,
} from "./damage-lifecycle-answers.ts";
import { checkSharedDamageDispositions } from "./shared-damage-disposition.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { currentTurnAnchor } from "./spell-casting-turn.ts";
import {
  casterSightOfTarget,
  casterSightSpatialIssue,
} from "./caster-sight.ts";
import {
  type ObserverLocationDecision,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import {
  rolledDiceFillForHole,
  savingThrowOutcomeFillForHole,
} from "./fill-hole-protocol.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  type BattleTurnBoundaryStartTurnOccurrence,
  turnBoundaryNeedsHolesResult,
} from "./turn-boundary-hole-frontier.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  projectReplayChildResult,
  replayParentContinuationFor,
  replayParentProcedureAt,
  type ReplayParentContinuation,
} from "./replay-continuation.ts";
import {
  markCasterMoveRepositionPersistentAreaSavedThisTurn,
  markOriginAttachedPersistentAreaAreaHazardSavedThisTurn,
  markSourceTurnStrikeSavedThisTurn,
  markTranslatingPersistentAreaAreaHazardSavedThisTurn,
  markStationaryPersistentAreaAreaHazardSavedThisTurn,
  stateAfterSpatialManifestationPersistentAreaSave,
  markStationaryPersistentAreaDamagedWithoutSaveThisTurn,
  applyAreaRestraintUntilEscape,
} from "./spells-active-effects.ts";
import {
  applySaveDamageResult,
  halfDamageSaveResult,
} from "./save-damage-result.ts";
import { applyPreparedSlotSpellDamage } from "./spells-damage-fills.ts";
import type { DamageWithoutSaveTrigger } from "../active-effect/types.ts";
import { sameSpellAreaOverlap } from "./same-spell-area-overlap.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";

type PersistentAreaSaveDamageOccurrence = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly appearanceOccurrence: BattleTurnAnchor;
    readonly savedThisTurn: readonly CombatantId[];
  }
>;

type StationaryPersistentAreaAreaHazardEffect = Extract<
  PersistentAreaSaveDamageOccurrence,
  { readonly lifecycle: "stationary" }
> & {
  readonly save: {
    readonly ability: StationaryPersistentAreaSaveDamageSpellProcedureExecution["ability"];
    readonly dc: StationaryPersistentAreaSaveDamageSpellProcedureExecution["dc"];
  };
  readonly damage: StationaryPersistentAreaSaveDamageSpellProcedureExecution["damage"];
  readonly hazard: StationaryPersistentAreaSaveDamageSpellProcedureExecution["hazard"];
};

export type TranslatingPersistentAreaAreaHazardEffect = Extract<
  PersistentAreaSaveDamageOccurrence,
  { readonly lifecycle: "sourceTurnTranslation" }
> & {
  readonly save: {
    readonly ability: SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution["ability"];
    readonly dc: SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution["dc"];
  };
  readonly damage: SourceTurnTranslationPersistentAreaSaveDamageSpellProcedureExecution["damage"];
};

// The save and damage of an Emanation attached to its caster, with the damage
// type the caster chose at casting.
type OriginAttachedPersistentAreaAreaHazardEffect =
  OriginAttachedPersistentAreaSaveDamageActiveEffect & {
    readonly save: {
      readonly ability: OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution["ability"];
      readonly dc: OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution["dc"];
    };
    readonly damage: {
      readonly expr: OriginAttachedPersistentAreaSaveDamageSpellProcedureExecution["damage"]["expr"];
      readonly damageType: OriginAttachedPersistentAreaSaveDamageActiveEffect["damageType"];
    };
  };

// The save and damage of a pack its caster moves.
type CasterMoveRepositionPersistentAreaAreaHazardEffect =
  CasterMoveRepositionPersistentAreaSaveDamageActiveEffect & {
    readonly save: {
      readonly ability: CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution["ability"];
      readonly dc: CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution["dc"];
    };
    readonly damage: CasterMoveRepositionPersistentAreaSaveDamageSpellProcedureExecution["damage"];
  };

// The save, fixed damage and damage total of a manifestation that stays where
// it appeared.
type SpatialManifestationPersistentAreaAreaHazardEffect =
  SpatialManifestationPersistentAreaSaveDamageActiveEffect & {
    readonly save: {
      readonly ability: SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution["ability"];
      readonly dc: SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution["dc"];
    };
    readonly damage: SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution["damage"];
    readonly endsAfterTotalDamage: SpatialManifestationPersistentAreaSaveDamageSpellProcedureExecution["lifecycle"]["endsAfterTotalDamage"];
  };

// The save and damage of what strikes at the start of its caster's turns.
type SourceTurnStrikePersistentAreaAreaHazardEffect =
  SourceTurnStrikePersistentAreaSaveDamageActiveEffect & {
    readonly save: {
      readonly ability: SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution["ability"];
      readonly dc: SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution["dc"];
    };
    readonly damage: SourceTurnStrikePersistentAreaSaveDamageSpellProcedureExecution["damage"];
  };

// The areas whose damage is rolled.
type PersistentAreaAreaHazardEffect =
  | StationaryPersistentAreaAreaHazardEffect
  | TranslatingPersistentAreaAreaHazardEffect
  | OriginAttachedPersistentAreaAreaHazardEffect
  | CasterMoveRepositionPersistentAreaAreaHazardEffect
  | SourceTurnStrikePersistentAreaAreaHazardEffect;

/**
 * The casting a persistent area's damage roll belongs to: its spell procedure
 * and the turn it was cast on, when the area appeared. Each of the area's
 * rolls is a damage roll of that casting (ASSUMPTIONS.md A95).
 */
function persistentAreaDamageRollSource(
  effect: PersistentAreaAreaHazardEffect,
): LaterSpellDamageRollSource {
  return {
    sourceCombatantId: effect.sourceCombatantId,
    sourceProcedureRef: effect.sourceProcedureRef,
    castOn: Match.value(effect).pipe(
      Match.discriminatorsExhaustive("lifecycle")({
        stationary: ({ appearanceOccurrence }) => appearanceOccurrence,
        sourceTurnTranslation: ({ appearanceOccurrence }) =>
          appearanceOccurrence,
        originAttached: ({ castOn }) => castOn,
        casterMoveReposition: ({ castOn }) => castOn,
        sourceTurnStrike: ({ castOn }) => castOn,
      }),
    ),
  };
}

/** A persistent area's damage roll against one creature. */
function persistentAreaDamageRoll(
  effect: PersistentAreaAreaHazardEffect,
  targetId: CombatantId,
): LaterSpellDamageRoll {
  return {
    source: persistentAreaDamageRollSource(effect),
    damage: effect.damage,
    targetIds: [targetId],
  };
}

/** A manifestation's fixed damage to one creature. */
function spatialManifestationFixedDamage(
  effect: SpatialManifestationPersistentAreaAreaHazardEffect,
  targetId: CombatantId,
): LaterFixedSpellDamage {
  return {
    sourceCombatantId: effect.sourceCombatantId,
    targetId,
    damage: effect.damage,
  };
}

type PersistentAreaSaveDamageSaveHole =
  PersistentAreaProcedureHoles["saveHole"];
type PersistentAreaSaveDamageRollHole =
  PersistentAreaProcedureHoles["damageHole"];

type PersistentAreaProcedureName =
  | "stationary persistent area"
  | "translating persistent area"
  | "origin-attached persistent area"
  | "caster-moved persistent area"
  | "source-turn strike"
  | "spatial-manifestation persistent area";

export type TranslatingPersistentAreaMovementSaveDamageRequest = {
  readonly kind: "translation";
  readonly effect: TranslatingPersistentAreaAreaHazardEffect;
  readonly subject: TranslatingPersistentAreaResolutionInput["subject"];
};

/** The strike of something a spell put in a space against one creature. */
export type SourceTurnStrikeSaveDamageRequest = {
  readonly kind: "strike";
  readonly effect: SourceTurnStrikePersistentAreaSaveDamageActiveEffect;
  readonly targetId: CombatantId;
};

/** A save and its damage that belong to the start of a turn. */
export type StartTurnPersistentAreaSaveDamageRequest =
  | TranslatingPersistentAreaMovementSaveDamageRequest
  | SourceTurnStrikeSaveDamageRequest;

type PersistentAreaResolvedHoleIds = {
  /** Null when the area damages the creature without a save. */
  readonly save: BattleHoleId | null;
  /** Null when no damage is rolled: it is fixed, or a save leaves none. */
  readonly damage: BattleHoleId | null;
  /** The die of the creature's Resistance spell, when it was asked. */
  readonly reductions: readonly BattleHoleId[];
  readonly concentration: readonly BattleHoleId[];
  readonly disposition: readonly BattleHoleId[];
  readonly damageRepeatSaves: readonly BattleHoleId[];
};

type PersistentAreaResolutionContext =
  | { readonly kind: "standalone" }
  | {
      readonly kind: "replayParent";
      readonly parent: ReplayParentContinuation;
      readonly replayPlan: TranslatingPersistentAreaMovementReplayPlan;
      readonly startTurnOccurrence: BattleTurnBoundaryStartTurnOccurrence;
      readonly occurrence: BattleStartTurnOccurrenceSequenceCheckpoint["child"];
    };

type PersistentAreaSaveDamageStep =
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly holeIds: PersistentAreaResolvedHoleIds;
      readonly matchedHandledPosition: boolean;
    }
  | {
      readonly tag: "result";
      readonly result: BattleResolutionResult;
    };

export type TranslatingPersistentAreaMovementSaveDamageSequenceResult =
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly saveHoleIds: ReadonlySet<BattleHoleId>;
      readonly damageHoleIds: ReadonlySet<BattleHoleId>;
      readonly concentrationHoleIds: ReadonlySet<BattleHoleId>;
      readonly dispositionHoleIds: ReadonlySet<BattleHoleId>;
      readonly damageRepeatSaveHoleIds: ReadonlySet<BattleHoleId>;
    }
  | {
      readonly tag: "result";
      readonly result: BattleResolutionResult;
    };

type TranslatingPersistentAreaMovementReplayPlan =
  | {
      readonly kind: "turnBoundaryReplay";
      readonly entry: BattleTurnStartEntry;
      readonly sourceTurn: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"];
      readonly sequence: BattleStartTurnOccurrenceSequenceCheckpoint["sequence"];
      readonly completedPrefixHoleIds: BattleStartTurnOccurrenceSequenceCheckpoint["completedPrefixHoleIds"];
      readonly roundDurationCohort: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"];
    }
  | {
      readonly kind: "advancedPrefixAtCheckpoint";
      readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
    }
  | {
      readonly kind: "advancedPrefixAfterCheckpoint";
      readonly checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint;
    };

const byTranslatingPersistentAreaMovementReplayPlanKind =
  Match.discriminator("kind");

type TranslatingPersistentAreaMovementRequestStep =
  | { readonly tag: "stopped" }
  | { readonly tag: "skipped" }
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | Extract<PersistentAreaSaveDamageStep, { readonly tag: "resolved" }>;

type StationaryPersistentAreaResolutionInput = BattleResolutionInput & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveDamageSave";
      readonly areaMembershipTrigger: BattleStationaryPersistentAreaMembershipTrigger;
    }
  >;
  readonly handledSaveFailedOccurrence?: Extract<
    BattleHandledInterruptOccurrence,
    { readonly trigger: "saveFailed" }
  >;
};

type TranslatingPersistentAreaResolutionInput = BattleResolutionInput & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "persistentAreaSaveDamageSave";
      readonly areaMembershipTrigger: BattleTranslatingPersistentAreaMembershipTrigger;
    }
  >;
  readonly handledSaveFailedOccurrence?: Extract<
    BattleHandledInterruptOccurrence,
    { readonly trigger: "saveFailed" }
  >;
};

// An origin-attached area and a pack its caster moves take the translating
// area's triggers except its appearance.
type MovingWithoutAppearancePersistentAreaResolutionInput =
  TranslatingPersistentAreaResolutionInput & {
    readonly subject: {
      readonly areaMembershipTrigger: Exclude<
        BattleTranslatingPersistentAreaMembershipTrigger,
        { readonly kind: "appearsInArea" }
      >;
    };
  };

// A manifestation takes only its caster's enemies' triggers.
type SpatialManifestationPersistentAreaResolutionInput =
  BattleResolutionInput & {
    readonly subject: Extract<
      BattleSubject,
      {
        readonly tag: "runtimeCommand";
        readonly command: "persistentAreaSaveDamageSave";
        readonly areaMembershipTrigger: BattleEnemyPersistentAreaMembershipTrigger;
      }
    >;
    readonly handledSaveFailedOccurrence?: Extract<
      BattleHandledInterruptOccurrence,
      { readonly trigger: "saveFailed" }
    >;
  };

type SpatialManifestationPersistentAreaSaveDamageProcedure = Extract<
  ParsedPersistentAreaSaveDamageProcedure,
  { readonly kind: "spatialManifestationPersistentArea" }
>;
type RolledPersistentAreaSaveDamageProcedure = Exclude<
  ParsedPersistentAreaSaveDamageProcedure,
  { readonly kind: "spatialManifestationPersistentArea" }
>;

/**
 * A strike at the start of its caster's turn. No report brings it about: the
 * start of the turn already asked the table for the creature.
 */
type SourceTurnStrikeSaveDamageProcedure = {
  readonly kind: "sourceTurnStrikePersistentArea";
  readonly resolution: BattleResolutionInput;
  readonly target: BattleCreatureState;
  readonly locatedEffect: LocatedAreaHazardEffect<SourceTurnStrikePersistentAreaAreaHazardEffect>;
};

type ParsedPersistentAreaSaveDamageProcedure =
  | ParsedPersistentAreaReport
  | SourceTurnStrikeSaveDamageProcedure;

type ParsedPersistentAreaReport =
  | {
      readonly kind: "stationaryPersistentArea";
      readonly resolution: StationaryPersistentAreaResolutionInput;
      readonly target: BattleCreatureState;
      readonly locatedEffect: {
        readonly effectOwnerId: CombatantId;
        readonly effect: StationaryPersistentAreaAreaHazardEffect;
      };
      readonly trigger: BattleStationaryPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "translatingPersistentArea";
      readonly resolution: TranslatingPersistentAreaResolutionInput;
      readonly target: BattleCreatureState;
      readonly locatedEffect: {
        readonly effectOwnerId: CombatantId;
        readonly effect: TranslatingPersistentAreaAreaHazardEffect;
      };
      readonly trigger: BattleTranslatingPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "originAttachedPersistentArea";
      readonly resolution: MovingWithoutAppearancePersistentAreaResolutionInput;
      readonly target: BattleCreatureState;
      readonly locatedEffect: {
        readonly effectOwnerId: CombatantId;
        readonly effect: OriginAttachedPersistentAreaAreaHazardEffect;
      };
      readonly trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "casterMoveRepositionPersistentArea";
      readonly resolution: MovingWithoutAppearancePersistentAreaResolutionInput;
      readonly target: BattleCreatureState;
      readonly locatedEffect: LocatedAreaHazardEffect<CasterMoveRepositionPersistentAreaAreaHazardEffect>;
      readonly trigger: BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "spatialManifestationPersistentArea";
      readonly resolution: SpatialManifestationPersistentAreaResolutionInput;
      readonly target: BattleCreatureState;
      readonly locatedEffect: LocatedAreaHazardEffect<SpatialManifestationPersistentAreaAreaHazardEffect>;
      readonly trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger;
    };

type PersistentAreaSaveDamageProcedureCandidate =
  | {
      readonly kind: "stationaryPersistentArea";
      readonly resolution: StationaryPersistentAreaResolutionInput;
      readonly target: BattleCreatureState | undefined;
      readonly locatedEffect:
        | {
            readonly effectOwnerId: CombatantId;
            readonly effect: StationaryPersistentAreaAreaHazardEffect;
          }
        | undefined;
      readonly trigger: BattleStationaryPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "translatingPersistentArea";
      readonly resolution: TranslatingPersistentAreaResolutionInput;
      readonly target: BattleCreatureState | undefined;
      readonly locatedEffect:
        | {
            readonly effectOwnerId: CombatantId;
            readonly effect: TranslatingPersistentAreaAreaHazardEffect;
          }
        | undefined;
      readonly trigger: BattleTranslatingPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "originAttachedPersistentArea";
      readonly resolution: MovingWithoutAppearancePersistentAreaResolutionInput;
      readonly target: BattleCreatureState | undefined;
      readonly locatedEffect:
        | {
            readonly effectOwnerId: CombatantId;
            readonly effect: OriginAttachedPersistentAreaAreaHazardEffect;
          }
        | undefined;
      readonly trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "casterMoveRepositionPersistentArea";
      readonly resolution: MovingWithoutAppearancePersistentAreaResolutionInput;
      readonly target: BattleCreatureState | undefined;
      readonly locatedEffect:
        | LocatedAreaHazardEffect<CasterMoveRepositionPersistentAreaAreaHazardEffect>
        | undefined;
      readonly trigger: BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger;
    }
  | {
      readonly kind: "spatialManifestationPersistentArea";
      readonly resolution: SpatialManifestationPersistentAreaResolutionInput;
      readonly target: BattleCreatureState | undefined;
      readonly locatedEffect:
        | LocatedAreaHazardEffect<SpatialManifestationPersistentAreaAreaHazardEffect>
        | undefined;
      readonly trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger;
    };

type RolledPersistentAreaHoles =
  | {
      readonly saveHole: BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole;
      readonly damageHole: BattleStationaryPersistentAreaSaveDamageRollHole;
    }
  | {
      readonly saveHole: BattleTranslatingPersistentAreaSaveDamageSavingThrowOutcomeHole;
      readonly damageHole: BattleTranslatingPersistentAreaSaveDamageRollHole;
    }
  | {
      readonly saveHole: BattleOriginAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole;
      readonly damageHole: BattleOriginAttachedPersistentAreaSaveDamageRollHole;
    }
  | {
      readonly saveHole: BattleCasterMoveRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole;
      readonly damageHole: BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole;
    }
  | {
      readonly saveHole: BattleSourceTurnStrikePersistentAreaSaveDamageSavingThrowOutcomeHole;
      readonly damageHole: BattleSourceTurnStrikePersistentAreaSaveDamageRollHole;
    };

/** A procedure with the holes it asks for, by how its damage comes about. */
type PersistentAreaProcedureHoles =
  | ({
      readonly kind: "rolledDamage";
      readonly procedure: RolledPersistentAreaSaveDamageProcedure;
    } & RolledPersistentAreaHoles)
  | {
      readonly kind: "fixedDamage";
      readonly procedure: SpatialManifestationPersistentAreaSaveDamageProcedure;
      readonly saveHole: BattleSpatialManifestationPersistentAreaSaveDamageSavingThrowOutcomeHole;
      /** The curse dice the damage takes, when the creature has any. */
      readonly damageHole: BattleSpatialManifestationPersistentAreaSaveDamageRollHole | null;
    };

type PersistentAreaReportRefusal = {
  readonly tag: "refused";
  readonly message: string;
};
/** The report depends on a fact it lacks; the table can make it again with it. */
type PersistentAreaReportFactsMissing = {
  readonly tag: "tableFactsMissing";
  readonly message: string;
};

type PersistentAreaProcedureParseResult =
  | {
      readonly tag: "parsed";
      readonly procedure: ParsedPersistentAreaReport;
    }
  | (PersistentAreaReportFactsMissing & {
      readonly procedure: ParsedPersistentAreaReport;
    })
  | PersistentAreaReportRefusal;

/** What the table reports about a standing area, with the area it names. */
export type PersistentAreaReport = PersistentAreaSaveDamageProcedureCandidate;

export function resolvePersistentAreaReport(
  report: PersistentAreaReport,
): BattleResolutionResult {
  const { resolution } = report;
  const allowedFillIssue = persistentAreaAllowedFillIssue(
    resolution,
    persistentAreaProcedureName(report.kind),
  );
  if (allowedFillIssue !== null) {
    return allowedFillIssue;
  }
  const parsed = parsePersistentAreaSaveDamageProcedure(report);
  if (parsed.tag !== "parsed") {
    return invalidResult(resolution.state, "staleSubject", parsed.message);
  }
  return (
    persistentAreaReportFirstFillIssue(report) ??
    resolveParsedPersistentAreaSaveDamage(parsed.procedure)
  );
}

/**
 * A report's fills begin with the answer to its first question. Without it the
 * others answer something else, such as the neighbouring report of the same
 * area, and keeping them would refuse the right answers that follow.
 */
function persistentAreaReportFirstFillIssue(
  report: PersistentAreaReport,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const { fills, state } = report.resolution;
  const first = persistentAreaReportHole(report);
  return fills.length === 0 ||
    first === null ||
    fills.some(({ holeId }) => holeId === first.holeId)
    ? null
    : invalidResult(
        state,
        "invalidFill",
        `${persistentAreaProcedureName(report.kind)} save received a fill for an unrelated hole.`,
      );
}

/**
 * What the report asks for first, or null when it isn't open: its trigger is
 * spent this turn, say, or the area spares the creature.
 */
export function persistentAreaReportHole(
  report: PersistentAreaReport,
): PersistentAreaSaveDamageSaveHole | PersistentAreaSaveDamageRollHole | null {
  const parsed = parsePersistentAreaSaveDamageProcedure(report);
  if (parsed.tag === "refused") return null;
  const { saveHole, damageHole } = persistentAreaProcedureHoles(
    parsed.procedure,
    { kind: "standalone" },
  );
  return persistentAreaDamageWithoutSaveTrigger(parsed.procedure) === undefined
    ? saveHole
    : damageHole;
}

export function stationaryPersistentAreaReport(
  resolution: StationaryPersistentAreaResolutionInput,
): PersistentAreaReport {
  const locatedEffect = persistentAreaSaveDamageEffectForRef(
    resolution.state,
    resolution.subject.areaMembershipTrigger.effectRef,
    "stationary",
  );
  return {
    kind: "stationaryPersistentArea",
    resolution,
    target: resolution.state.combatants.get(resolution.subject.actorId),
    locatedEffect,
    trigger: persistentAreaTriggerFromMembershipFact(
      resolution.subject.areaMembershipTrigger,
    ),
  };
}

export function translatingPersistentAreaReport(
  resolution: TranslatingPersistentAreaResolutionInput,
): PersistentAreaReport {
  const locatedEffect = persistentAreaSaveDamageEffectForRef(
    resolution.state,
    resolution.subject.areaMembershipTrigger.effectRef,
    "sourceTurnTranslation",
  );
  return {
    kind: "translatingPersistentArea",
    resolution,
    target: resolution.state.combatants.get(resolution.subject.actorId),
    locatedEffect,
    trigger: persistentAreaTriggerFromMembershipFact(
      resolution.subject.areaMembershipTrigger,
    ),
  };
}

/**
 * A creature's save against an Emanation attached to its caster, for an
 * occurrence the table reports: the Emanation moving into its space, the
 * creature entering it, or the creature ending its turn there.
 */
export function originAttachedPersistentAreaReport(
  resolution: MovingWithoutAppearancePersistentAreaResolutionInput,
): PersistentAreaReport {
  return {
    kind: "originAttachedPersistentArea",
    resolution,
    target: resolution.state.combatants.get(resolution.subject.actorId),
    locatedEffect: persistentAreaSaveDamageEffectForRef(
      resolution.state,
      resolution.subject.areaMembershipTrigger.effectRef,
      "originAttached",
    ),
    trigger: persistentAreaTriggerFromMembershipFact(
      resolution.subject.areaMembershipTrigger,
    ),
  };
}

/**
 * The save a caster forces on a creature it sees against the pack it moves,
 * for an occurrence the table reports: the pack coming within reach of
 * the creature, the creature entering the area around the pack, or the
 * creature ending its turn there.
 */
export function casterMovedPersistentAreaReport(
  resolution: MovingWithoutAppearancePersistentAreaResolutionInput,
): PersistentAreaReport {
  const { areaMembershipTrigger } = resolution.subject;
  return {
    kind: "casterMoveRepositionPersistentArea",
    resolution,
    target: resolution.state.combatants.get(resolution.subject.actorId),
    locatedEffect: persistentAreaSaveDamageEffectForRef(
      resolution.state,
      areaMembershipTrigger.effectRef,
      "casterMoveReposition",
    ),
    trigger: persistentAreaTriggerFromMembershipFact(areaMembershipTrigger),
  };
}

/**
 * An enemy's save against a manifestation its caster put in a space, for an
 * occurrence the table reports: the enemy entering the area for the
 * first time on a turn, or starting its turn there.
 */
export function spatialManifestationReport(
  resolution: SpatialManifestationPersistentAreaResolutionInput,
): PersistentAreaReport {
  const { areaMembershipTrigger } = resolution.subject;
  return {
    kind: "spatialManifestationPersistentArea",
    resolution,
    target: resolution.state.combatants.get(resolution.subject.actorId),
    locatedEffect: persistentAreaSaveDamageEffectForRef(
      resolution.state,
      areaMembershipTrigger.effectRef,
      "spatialManifestation",
    ),
    trigger: Match.value(areaMembershipTrigger).pipe(
      byPersistentAreaMembershipTriggerKind(
        "enemyFirstEntryOnTurn",
        () => "entersArea" as const,
      ),
      byPersistentAreaMembershipTriggerKind(
        "enemyTurnStartInArea",
        () => "startsTurnInArea" as const,
      ),
      Match.exhaustive,
    ),
  };
}

function persistentAreaAppearanceTriggerMatchesCastOccurrence(
  state: BattleState,
  trigger:
    | BattleStationaryPersistentAreaMembershipTrigger
    | BattleTranslatingPersistentAreaMembershipTrigger,
  effect:
    | StationaryPersistentAreaAreaHazardEffect
    | TranslatingPersistentAreaAreaHazardEffect,
): boolean {
  return (
    trigger.kind === "appearsInArea" &&
    effect.appearanceOccurrence.actorId === currentActorId(state) &&
    effect.appearanceOccurrence.round === state.initiative.round
  );
}

export function resolveTranslatingPersistentAreaMovementSaveDamageSequence(input: {
  readonly advancedState: BattleState;
  readonly parent: ReplayParentContinuation;
  readonly requests: readonly StartTurnPersistentAreaSaveDamageRequest[];
  readonly turnBoundaryRequest: {
    readonly occurrence: BattleTurnBoundaryStartTurnOccurrence;
  };
  readonly replayPlan: TranslatingPersistentAreaMovementReplayPlan;
}): TranslatingPersistentAreaMovementSaveDamageSequenceResult {
  const saveHoleIds = new Set<BattleHoleId>();
  const damageHoleIds = new Set<BattleHoleId>();
  const concentrationHoleIds = new Set<BattleHoleId>();
  const dispositionHoleIds = new Set<BattleHoleId>();
  const damageRepeatSaveHoleIds = new Set<BattleHoleId>();
  let parentPositionMatched = Match.value(input.replayPlan).pipe(
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "turnBoundaryReplay",
      () => true,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAtCheckpoint",
      () => false,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAfterCheckpoint",
      () => true,
    ),
    Match.exhaustive,
  );
  let state = input.advancedState;

  for (const [requestIndex, request] of input.requests.entries()) {
    const step = resolveStartTurnPersistentAreaSaveDamageRequest({
      state,
      parent: input.parent,
      request,
      turnBoundaryRequest: input.turnBoundaryRequest,
      replayPlan: input.replayPlan,
      isFirstRequest: requestIndex === 0,
    });
    if (step.tag === "stopped") break;
    if (step.tag === "skipped") continue;
    if (step.tag === "result") return step;
    state = step.state;
    addPersistentAreaResolvedHoleIds(
      {
        saveHoleIds,
        damageHoleIds,
        concentrationHoleIds,
        dispositionHoleIds,
        damageRepeatSaveHoleIds,
      },
      step.holeIds,
    );
    parentPositionMatched ||= step.matchedHandledPosition;
  }

  if (!parentPositionMatched) {
    return invalidTranslatingPersistentAreaMovementSaveDamageSequence(
      input.parent,
    );
  }
  return {
    tag: "resolved",
    state,
    saveHoleIds,
    damageHoleIds,
    concentrationHoleIds,
    dispositionHoleIds,
    damageRepeatSaveHoleIds,
  };
}

// A creature that another casting of the spell outranks the moving one for,
// or that already saved this turn against such a casting holding it, makes no
// save against the moving area ("Combining Spell Effects", ASSUMPTIONS.md
// A107). Asked when its turn in the sequence comes, so a casting that ended
// earlier in the sequence no longer counts.
function translatingPersistentAreaRequestSetAside(
  state: BattleState,
  request: TranslatingPersistentAreaMovementSaveDamageRequest,
): boolean {
  return (
    sameSpellAreaOverlap({
      state,
      effectRef: request.effect.effectRef,
      saverId: request.subject.actorId,
      membership: request.subject.sameSpellAreaMembership,
    }).tag === "setAside"
  );
}

type StartTurnPersistentAreaRequestInput<
  Request extends StartTurnPersistentAreaSaveDamageRequest,
> = {
  readonly state: BattleState;
  readonly parent: ReplayParentContinuation;
  readonly request: Request;
  readonly turnBoundaryRequest: {
    readonly occurrence: BattleTurnBoundaryStartTurnOccurrence;
  };
  readonly replayPlan: TranslatingPersistentAreaMovementReplayPlan;
  readonly isFirstRequest: boolean;
};

/** The parent whose question a request's own question becomes. */
function startTurnPersistentAreaRequestParent(
  input: StartTurnPersistentAreaRequestInput<StartTurnPersistentAreaSaveDamageRequest>,
): ReplayParentContinuation {
  const resumedRequestParent = () =>
    replayParentContinuationFor({
      state: input.state,
      subject: input.parent.subject,
      fills: input.parent.fills,
    });
  return Match.value(input.replayPlan).pipe(
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "turnBoundaryReplay",
      () => input.parent,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAtCheckpoint",
      resumedRequestParent,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAfterCheckpoint",
      resumedRequestParent,
    ),
    Match.exhaustive,
  );
}

function resolveStartTurnPersistentAreaSaveDamageRequest(
  input: StartTurnPersistentAreaRequestInput<StartTurnPersistentAreaSaveDamageRequest>,
): TranslatingPersistentAreaMovementRequestStep {
  const { request } = input;
  return request.kind === "strike"
    ? resolveSourceTurnStrikeRequest({ ...input, request })
    : resolveTranslatingPersistentAreaMovementSaveDamageRequest({
        ...input,
        request,
      });
}

// The strike's save and damage against the creature the table named.
function resolveSourceTurnStrikeRequest(
  input: StartTurnPersistentAreaRequestInput<SourceTurnStrikeSaveDamageRequest>,
): PersistentAreaSaveDamageStep {
  const { state, parent, request, replayPlan, turnBoundaryRequest } = input;
  const requestParent = startTurnPersistentAreaRequestParent(input);
  const locatedEffect = persistentAreaSaveDamageEffectForRef(
    state,
    request.effect.effectRef,
    "sourceTurnStrike",
  );
  const target = state.combatants.get(request.targetId);
  if (locatedEffect === undefined || target === undefined) {
    return {
      tag: "result",
      result: projectReplayChildResult(
        requestParent,
        invalidResult(
          state,
          "staleSubject",
          "What strikes at the start of this turn, or the creature it strikes, is no longer available.",
        ),
      ),
    };
  }
  return resolvePersistentAreaSaveDamageStep({
    procedure: {
      kind: "sourceTurnStrikePersistentArea",
      resolution: { state, subject: parent.subject, fills: parent.fills },
      target,
      locatedEffect,
    },
    context: {
      kind: "replayParent",
      parent: requestParent,
      replayPlan,
      startTurnOccurrence: turnBoundaryRequest.occurrence,
      occurrence: {
        kind: "persistentAreaStrikeSaveDamage",
        effectRef: request.effect.effectRef,
        targetId: request.targetId,
      },
    },
  });
}

function resolveTranslatingPersistentAreaMovementSaveDamageRequest(
  input: StartTurnPersistentAreaRequestInput<TranslatingPersistentAreaMovementSaveDamageRequest>,
): TranslatingPersistentAreaMovementRequestStep {
  const requestParent = startTurnPersistentAreaRequestParent(input);
  const locatedActiveEffect = persistentAreaSaveDamageEffectForRef(
    input.state,
    input.request.effect.effectRef,
    "sourceTurnTranslation",
  );
  if (!input.isFirstRequest && locatedActiveEffect === undefined) {
    return { tag: "stopped" };
  }
  if (translatingPersistentAreaRequestSetAside(input.state, input.request)) {
    return { tag: "skipped" };
  }
  const parsed = parsePersistentAreaSaveDamageProcedure({
    kind: "translatingPersistentArea",
    resolution: {
      state: input.state,
      subject: input.request.subject,
      fills: input.parent.fills,
    },
    target: input.state.combatants.get(input.request.subject.actorId),
    locatedEffect: locatedActiveEffect,
    trigger: persistentAreaTriggerFromMembershipFact(
      input.request.subject.areaMembershipTrigger,
    ),
  });
  if (parsed.tag !== "parsed") {
    return {
      tag: "result",
      result: projectReplayChildResult(
        requestParent,
        invalidResult(input.state, "staleSubject", parsed.message),
      ),
    };
  }
  return resolvePersistentAreaSaveDamageStep({
    procedure: parsed.procedure,
    context: {
      kind: "replayParent",
      parent: requestParent,
      replayPlan: input.replayPlan,
      startTurnOccurrence: input.turnBoundaryRequest.occurrence,
      occurrence: {
        kind: "persistentAreaTranslationSaveDamageSequence",
        effectRef: input.request.effect.effectRef,
        targetId: input.request.subject.actorId,
      },
    },
  });
}

function addPersistentAreaResolvedHoleIds(
  target: {
    readonly saveHoleIds: Set<BattleHoleId>;
    readonly damageHoleIds: Set<BattleHoleId>;
    readonly concentrationHoleIds: Set<BattleHoleId>;
    readonly dispositionHoleIds: Set<BattleHoleId>;
    readonly damageRepeatSaveHoleIds: Set<BattleHoleId>;
  },
  holeIds: PersistentAreaResolvedHoleIds,
): void {
  if (holeIds.save !== null) target.saveHoleIds.add(holeIds.save);
  if (holeIds.damage !== null) target.damageHoleIds.add(holeIds.damage);
  for (const holeId of holeIds.reductions) target.damageHoleIds.add(holeId);
  for (const holeId of holeIds.concentration) {
    target.concentrationHoleIds.add(holeId);
  }
  for (const holeId of holeIds.disposition) {
    target.dispositionHoleIds.add(holeId);
  }
  for (const holeId of holeIds.damageRepeatSaves) {
    target.damageRepeatSaveHoleIds.add(holeId);
  }
}

function sameTranslatingPersistentAreaMovementSaveDamagePosition(
  left: BattleStartTurnOccurrenceSequenceCheckpoint,
  right: BattleStartTurnOccurrenceSequenceCheckpoint,
): boolean {
  return (
    left.kind === right.kind &&
    sameTurnStartEntry(left.entry, right.entry) &&
    sameStartTurnOccurrenceSequence(left.sequence, right.sequence) &&
    sameStartTurnSourceTurn(left.sourceTurn, right.sourceTurn) &&
    sameTranslatingPersistentAreaMovementChild(left.child, right.child) &&
    sameReadonlyArray(
      left.completedPrefixHoleIds,
      right.completedPrefixHoleIds,
    ) &&
    sameRoundDurationCohort(left.roundDurationCohort, right.roundDurationCohort)
  );
}

function sameTurnStartEntry(
  left: BattleTurnStartEntry,
  right: BattleTurnStartEntry,
): boolean {
  return left.kind === "endTurn"
    ? right.kind === "endTurn" && left.endingActorId === right.endingActorId
    : right.kind === left.kind;
}

function sameReadonlyArray<T>(
  left: readonly T[],
  right: readonly T[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function sameStartTurnOccurrenceSequence(
  left: BattleStartTurnOccurrenceSequenceCheckpoint["sequence"],
  right: BattleStartTurnOccurrenceSequenceCheckpoint["sequence"],
): boolean {
  return Match.value(left).pipe(
    Match.when(
      { kind: "single" },
      ({ occurrenceId }) =>
        right.kind === "single" && occurrenceId === right.occurrenceId,
    ),
    Match.when(
      { kind: "ordered" },
      ({ occurrenceIds }) =>
        right.kind === "ordered" &&
        sameReadonlyArray(occurrenceIds, right.occurrenceIds),
    ),
    Match.exhaustive,
  );
}

function sameStartTurnSourceTurn(
  left: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
  right: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
): boolean {
  return left.actorId === right.actorId && left.round === right.round;
}

function sameTranslatingPersistentAreaMovementChild(
  left: BattleStartTurnOccurrenceSequenceCheckpoint["child"],
  right: BattleStartTurnOccurrenceSequenceCheckpoint["child"],
): boolean {
  return (
    left.kind === right.kind &&
    left.effectRef === right.effectRef &&
    left.targetId === right.targetId
  );
}

function sameRoundDurationCohort(
  left: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"],
  right: BattleStartTurnOccurrenceSequenceCheckpoint["roundDurationCohort"],
): boolean {
  return (
    sameReadonlyArray(left.activeEffectRefs, right.activeEffectRefs) &&
    sameReadonlyArray(left.lightEmitterRefs, right.lightEmitterRefs)
  );
}

function invalidTranslatingPersistentAreaMovementSaveDamageSequence(
  parent: ReplayParentContinuation,
): TranslatingPersistentAreaMovementSaveDamageSequenceResult {
  return {
    tag: "result",
    result: invalidResult(
      parent.state,
      "staleSubject",
      "translating persistent area movement damage could not continue from its current start-turn boundary.",
    ),
  };
}

function persistentAreaAllowedFillIssue(
  resolution: BattleResolutionInput,
  procedureName: PersistentAreaProcedureName,
): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  return resolution.fills.some(
    (fill) =>
      fill.kind !== "savingThrowOutcome" &&
      fill.kind !== "rolledDice" &&
      fill.kind !== "concentrationSavingThrow" &&
      fill.kind !== "attackDamageDisposition",
  )
    ? invalidResult(
        resolution.state,
        "invalidFill",
        `${procedureName} save accepts only save, damage, damage disposition, and Concentration fills.`,
      )
    : null;
}

/** The caster's sight facts a save subject carries, if any. */
function persistentAreaCasterSightFacts(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): ObserverSightSpatialFacts | undefined {
  const subject = candidate.resolution.subject;
  return "casterSightFacts" in subject ? subject.casterSightFacts : undefined;
}

const CASTER_SIGHT_REFUSALS = {
  needsSpatialFacts:
    "Whether the caster sees this area's save target depends on its senses' range and cover: supply casterSightFacts.",
  byTremorsense:
    "The caster only locates this area's save target with Tremorsense, which isn't sight.",
  notLocated: "The caster cannot see this area's save target.",
} as const satisfies Record<
  Exclude<ObserverLocationDecision["tag"], "bySight">,
  string
>;

type CasterSightPersistentAreaCandidate = Extract<
  PersistentAreaSaveDamageProcedureCandidate,
  {
    readonly kind:
      | "originAttachedPersistentArea"
      | "casterMoveRepositionPersistentArea";
  }
>;

// Whether only creatures the caster sees save against this area: a pack the
// caster moves (Conjure Animals' "a creature you can see"), or an Emanation
// whose spell says so.
function persistentAreaNeedsCasterSight(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): candidate is CasterSightPersistentAreaCandidate {
  return (
    candidate.kind === "casterMoveRepositionPersistentArea" ||
    (candidate.kind === "originAttachedPersistentArea" &&
      candidate.locatedEffect?.effect.targetVisibility === "caster_can_see")
  );
}

/**
 * Why the caster's sight refuses this save target, if it does. Only an area
 * authored for targets the caster can see asks; its caster's senses and the
 * table's spatial facts go through the shared sight decision.
 */
function persistentAreaSaveTargetSightIssue(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): PersistentAreaReportRefusal | PersistentAreaReportFactsMissing | null {
  const sightFacts = persistentAreaCasterSightFacts(candidate);
  if (
    !persistentAreaNeedsCasterSight(candidate) ||
    candidate.locatedEffect === undefined
  ) {
    return sightFacts === undefined
      ? null
      : refusedReport(
          "Caster sight facts apply only to an area whose save targets the caster must see.",
        );
  }
  const geometryIssue = persistentAreaCasterGeometryIssue(
    candidate,
    sightFacts,
  );
  if (geometryIssue !== null) return refusedReport(geometryIssue);
  const location = casterSightOfTarget({
    state: candidate.resolution.state,
    casterId: candidate.locatedEffect.effect.sourceCombatantId,
    saverId: candidate.resolution.subject.actorId,
    ...optionalProperty(
      "battleObserverSenses",
      candidate.resolution.battleObserverSenses,
    ),
    sightFacts,
  });
  if (location.tag === "bySight") return null;
  return {
    tag: location.tag === "needsSpatialFacts" ? "tableFactsMissing" : "refused",
    message: CASTER_SIGHT_REFUSALS[location.tag],
  };
}

// Why the caster's view of the target contradicts the target being in the
// area. Around the caster itself, the view gives the target's distance from
// the area's origin; a pack stands elsewhere, so there it says nothing.
function persistentAreaCasterGeometryIssue(
  candidate: CasterSightPersistentAreaCandidate,
  sightFacts: ObserverSightSpatialFacts | undefined,
): string | null {
  if (candidate.kind === "casterMoveRepositionPersistentArea") return null;
  if (candidate.locatedEffect === undefined)
    return "The Emanation is no longer available.";
  const caster = candidate.resolution.state.combatants.get(
    candidate.locatedEffect.effect.sourceCombatantId,
  );
  const bound =
    caster === undefined
      ? undefined
      : boundPersistentAreaSaveDamageEffect(
          caster,
          candidate.locatedEffect.effect,
        );
  if (
    bound?.kind !== "originAttached" ||
    bound.facts.targeting.kind !== "selfOriginEmanation"
  )
    return "The Emanation caster is no longer available.";
  return casterSightSpatialIssue(sightFacts, bound.facts.targeting.radiusFeet);
}

function refusedReport(message: string): PersistentAreaReportRefusal {
  return { tag: "refused", message };
}

function parsePersistentAreaSaveDamageProcedure(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): PersistentAreaProcedureParseResult {
  const name = persistentAreaProcedureName(candidate.kind);
  const membershipTrigger = candidate.resolution.subject.areaMembershipTrigger;
  if (
    candidate.locatedEffect === undefined ||
    candidate.locatedEffect.effect.areaId !== membershipTrigger.areaId
  ) {
    return refusedReport(`${name} save is no longer available.`);
  }
  const sightIssue = persistentAreaSaveTargetSightIssue(candidate);
  if (sightIssue?.tag === "refused") return sightIssue;
  const kindIssue = persistentAreaCandidateKindIssue(candidate);
  if (kindIssue !== null) return refusedReport(`${name} ${kindIssue}`);
  if (!isParsedPersistentAreaSaveDamageProcedure(candidate)) {
    return refusedReport(`${name} save target is no longer available.`);
  }
  const alreadyAffectedIssue = persistentAreaAlreadyAffectedIssue(candidate);
  if (alreadyAffectedIssue !== null) {
    return refusedReport(`${name} ${alreadyAffectedIssue}`);
  }
  return persistentAreaProcedureAfterOverlap(candidate, sightIssue);
}

/** The report as it stands beside other castings of the spell over the creature. */
function persistentAreaProcedureAfterOverlap(
  procedure: ParsedPersistentAreaReport,
  sightIssue: PersistentAreaReportFactsMissing | null,
): PersistentAreaProcedureParseResult {
  const overlap = sameSpellAreaOverlap({
    state: procedure.resolution.state,
    effectRef: procedure.locatedEffect.effect.effectRef,
    saverId: procedure.resolution.subject.actorId,
    membership: procedure.resolution.subject.sameSpellAreaMembership,
    ...optionalProperty(
      "withoutSaveTrigger",
      persistentAreaDamageWithoutSaveTrigger(procedure),
    ),
    ...optionalProperty(
      "battleObserverSenses",
      procedure.resolution.battleObserverSenses,
    ),
  });
  if (overlap.tag === "setAside") return refusedReport(overlap.message);
  const factsMissing =
    sightIssue ?? (overlap.tag === "factsMissing" ? overlap : null);
  return factsMissing === null
    ? { tag: "parsed", procedure }
    : {
        tag: "tableFactsMissing",
        procedure,
        message: factsMissing.message,
      };
}

// Wall of Fire asks for a save only as it appears. A creature that enters it,
// or ends its turn by it, takes the damage without one. Undefined when the
// trigger asks for a save.
function persistentAreaDamageWithoutSaveTrigger(
  procedure: ParsedPersistentAreaSaveDamageProcedure,
): DamageWithoutSaveTrigger | undefined {
  if (
    procedure.kind !== "stationaryPersistentArea" ||
    procedure.locatedEffect.effect.hazard.kind !==
      "damageWithoutSaveAfterAppearance"
  ) {
    return undefined;
  }
  const { kind } = procedure.resolution.subject.areaMembershipTrigger;
  return kind === "appearsInArea" ? undefined : kind;
}

// An area asks a creature for one save a turn, whichever trigger comes first.
// A wall's damage without a save is apart from that: entering it and ending a
// turn by it each deal the damage once a turn (ASSUMPTIONS.md A152).
function persistentAreaAlreadyAffectedIssue(
  procedure: ParsedPersistentAreaReport,
): string | null {
  const { effect } = procedure.locatedEffect;
  const targetId = procedure.resolution.subject.actorId;
  const withoutSaveTrigger = persistentAreaDamageWithoutSaveTrigger(procedure);
  if (effect.lifecycle === "stationary" && withoutSaveTrigger !== undefined) {
    return effect.damagedWithoutSaveThisTurn[withoutSaveTrigger].includes(
      targetId,
    )
      ? "already damaged this target for the same reason this turn."
      : null;
  }
  return effect.savedThisTurn.includes(targetId)
    ? "save was already resolved for this target this turn."
    : null;
}

// Why a located candidate can't save for this occurrence: an appearance save
// outside the area's cast occurrence, an Emanation's origin or a creature its
// caster left unaffected, a pack that hasn't moved, or a manifestation's own
// caster. Null when it can.
function persistentAreaCandidateKindIssue(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): string | null {
  return Match.value(candidate).pipe(
    byPersistentAreaProcedureKind(
      "stationaryPersistentArea",
      (stationary) =>
        persistentAreaHarmlessAfterAppearanceIssue(stationary) ??
        persistentAreaAppearanceIssue(stationary),
    ),
    byPersistentAreaProcedureKind("translatingPersistentArea", (translating) =>
      persistentAreaAppearanceIssue(translating),
    ),
    byPersistentAreaProcedureKind(
      "originAttachedPersistentArea",
      // The Emanation's origin isn't in it, and the creatures its caster
      // designated are unaffected by it.
      ({ locatedEffect, resolution }) =>
        locatedEffect !== undefined &&
        (locatedEffect.effect.sourceCombatantId ===
          resolution.subject.actorId ||
          locatedEffect.effect.unaffectedCreatureIds.includes(
            resolution.subject.actorId,
          ))
          ? "leaves this creature unaffected."
          : null,
    ),
    // "a creature you can see" leaves nobody out but by sight. The pack comes
    // near a creature only on a turn its caster moved it.
    byPersistentAreaProcedureKind(
      "casterMoveRepositionPersistentArea",
      ({ locatedEffect, trigger }) =>
        trigger === "movesIntoSpace" &&
        Number(locatedEffect?.effect.movedFeetThisTurn) === 0
          ? "hasn't moved this turn."
          : null,
    ),
    byPersistentAreaProcedureKind(
      "spatialManifestationPersistentArea",
      ({ locatedEffect, resolution }) =>
        locatedEffect?.effect.sourceCombatantId === resolution.subject.actorId
          ? "affects its caster's enemies, not its caster."
          : null,
    ),
    Match.exhaustive,
  );
}

// Wind Wall asks for a save only as it appears, and harms nobody after that.
function persistentAreaHarmlessAfterAppearanceIssue({
  locatedEffect,
  resolution,
}: Extract<
  PersistentAreaSaveDamageProcedureCandidate,
  { readonly kind: "stationaryPersistentArea" }
>): string | null {
  return locatedEffect?.effect.hazard.kind ===
    "deflectingWindAfterAppearance" &&
    resolution.subject.areaMembershipTrigger.kind !== "appearsInArea"
    ? "harms a creature only as it appears."
    : null;
}

function persistentAreaAppearanceIssue(
  candidate: Extract<
    PersistentAreaSaveDamageProcedureCandidate,
    {
      readonly kind: "stationaryPersistentArea" | "translatingPersistentArea";
    }
  >,
): string | null {
  const membershipTrigger = candidate.resolution.subject.areaMembershipTrigger;
  return membershipTrigger.kind === "appearsInArea" &&
    candidate.locatedEffect !== undefined &&
    !persistentAreaAppearanceTriggerMatchesCastOccurrence(
      candidate.resolution.state,
      membershipTrigger,
      candidate.locatedEffect.effect,
    )
    ? "appearance save is outside its cast occurrence."
    : null;
}

// The candidate as a parsed procedure of its kind, once its effect is located.
// A candidate whose effect and target the battle still has.
function isParsedPersistentAreaSaveDamageProcedure(
  candidate: PersistentAreaSaveDamageProcedureCandidate,
): candidate is PersistentAreaSaveDamageProcedureCandidate &
  ParsedPersistentAreaReport {
  return (
    candidate.locatedEffect !== undefined && candidate.target !== undefined
  );
}

function resolveParsedPersistentAreaSaveDamage(
  procedure: ParsedPersistentAreaSaveDamageProcedure,
): BattleResolutionResult {
  const step = resolvePersistentAreaSaveDamageStep({
    procedure,
    context: { kind: "standalone" },
  });
  return Match.value(step).pipe(
    Match.when({ tag: "result" }, ({ result }) => result),
    Match.when({ tag: "resolved" }, ({ state }) => ({
      tag: "resolved" as const,
      state,
      snapshot: snapshotBattle(state),
    })),
    Match.exhaustive,
  );
}

function resolvePersistentAreaSaveDamageStep(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
}): PersistentAreaSaveDamageStep {
  const { procedure, context } = input;
  const holes = persistentAreaProcedureHoles(procedure, context);
  const { saveHole, damageHole } = holes;
  const procedureName = persistentAreaProcedureName(procedure.kind);
  if (persistentAreaDamageWithoutSaveTrigger(procedure) !== undefined) {
    return resolvePersistentAreaDamage({
      holes,
      context,
      procedureName,
      save: {
        saveOutcome: null,
        damageFills: persistentAreaDamageFills(procedure, damageHole),
        matchedHandledPosition: false,
      },
      saveDamageResult: "full",
    });
  }
  const saveStage = resolvePersistentAreaSaveStage({
    procedure,
    context,
    saveHole,
    damageHole,
    procedureName,
  });
  if (saveStage.tag === "result") return saveStage;
  const saved = { holes, context, procedureName, save: saveStage.value };
  const saveDamageResult = persistentAreaSaveDamageResult(
    procedure,
    saveStage.value.saveOutcome,
  );
  return saveDamageResult === "none" && holes.kind === "rolledDamage"
    ? resolvePersistentAreaUnharmed({ ...saved, holes })
    : resolvePersistentAreaDamage({ ...saved, saveDamageResult });
}

type PersistentAreaSaved<
  Holes extends PersistentAreaProcedureHoles = PersistentAreaProcedureHoles,
> = {
  readonly holes: Holes;
  readonly context: PersistentAreaResolutionContext;
  readonly procedureName: PersistentAreaProcedureName;
  readonly save: Extract<
    ReturnType<typeof resolvePersistentAreaSaveStage>,
    { readonly value: unknown }
  >["value"];
};

// A creature the area damages, after its save or without one.
type PersistentAreaDamaging = Omit<PersistentAreaSaved, "save"> & {
  readonly saveDamageResult: SaveDamageResult;
  readonly save: Omit<PersistentAreaSaved["save"], "saveOutcome"> & {
    /** Null when the area damages the creature without a save. */
    readonly saveOutcome: BattleSavingThrowOutcome | null;
  };
};

function resolvePersistentAreaDamage(
  input: PersistentAreaDamaging,
): PersistentAreaSaveDamageStep {
  const { holes, context, procedureName, save } = input;
  const { procedure, saveHole, damageHole } = holes;
  const { resolution, target } = procedure;
  const { effect } = procedure.locatedEffect;
  const damageStage = resolvePersistentAreaDamageStage({
    holes,
    context,
    damageFills: save.damageFills,
    saveDamageResult: input.saveDamageResult,
  });
  if (damageStage.tag === "result") return damageStage;
  const concentrationStage = resolvePersistentAreaConcentrationStage({
    procedure,
    context,
    procedureName,
    adjustedDamage: damageStage.value.adjustedDamage,
  });
  if (concentrationStage.tag === "result") return concentrationStage;
  const damageRepeatSaveStage = resolvePersistentAreaDamageRepeatSaveStage({
    procedure,
    context,
    damageOccurrenceHoleId: persistentAreaDamageOccurrenceHoleId(holes),
    adjustedDamage: damageStage.value.adjustedDamage,
  });
  if (damageRepeatSaveStage.tag === "result") return damageRepeatSaveStage;
  const dispositionStage = resolvePersistentAreaDispositionStage({
    procedure,
    context,
    damageOccurrenceHoleId: persistentAreaDamageOccurrenceHoleId(holes),
    adjustedDamage: damageStage.value.adjustedDamage,
  });
  if (dispositionStage.tag === "result") return dispositionStage;

  const holeIds = persistentAreaResolvedHoleIds({
    saveHole: save.saveOutcome === null ? null : saveHole,
    damageHole,
    reductionHoleIds: damageStage.value.reductionHoleIds,
    concentrationHoleIds: concentrationStage.value.holeIds,
    dispositionHoleIds: dispositionStage.value.holeIds,
    damageRepeatSaveHoles: damageRepeatSaveStage.value.holes,
  });
  const consumedFillIssue = persistentAreaConsumedFillIssue({
    procedure,
    context,
    procedureName,
    holeIds,
  });
  if (consumedFillIssue !== null) return consumedFillIssue;

  const afterDamage = applyPreparedSlotSpellDamage(
    resolution.state,
    target.combatantId,
    damageStage.value.adjustedDamage,
    {
      saveGatedConditionDamageRepeatSave: damageRepeatSaveStage.value.context,
      damageSourceId: effect.sourceCombatantId,
      damageDisposition: damageDispositionForTarget(
        dispositionStage.value.hole === null
          ? []
          : [dispositionStage.value.hole],
        dispositionStage.value.fills,
        target.combatantId,
      ),
      sharedDamageDispositions: dispositionStage.value.shared,
      ...concentrationStage.value.answers,
      spatialFacts: [],
    },
  );
  return {
    tag: "resolved",
    state: stateAfterPersistentAreaRestraint(
      procedure,
      save.saveOutcome,
      stateAfterPersistentAreaSaveDamage(damageStage.value, afterDamage),
    ),
    holeIds,
    matchedHandledPosition: save.matchedHandledPosition,
  };
}

function persistentAreaDamageOccurrenceHoleId({
  saveHole,
  damageHole,
}: PersistentAreaProcedureHoles): BattleHoleId {
  return (damageHole ?? saveHole).holeId;
}

// How much of the area's damage a creature takes after its save. Evasion
// changes only a save that halves the damage.
function persistentAreaSaveDamageResult(
  {
    locatedEffect: { effect },
    resolution: { state },
    target,
  }: ParsedPersistentAreaSaveDamageProcedure,
  { succeeded }: BattleSavingThrowOutcome,
): SaveDamageResult {
  if (persistentAreaHarmlessOnSuccess(effect)) {
    return succeeded ? "none" : "full";
  }
  return halfDamageSaveResult({
    state,
    target,
    ability: effect.save.ability,
    savingThrowSucceeded: succeeded,
  });
}

function persistentAreaHarmlessOnSuccess(
  effect: ParsedPersistentAreaSaveDamageProcedure["locatedEffect"]["effect"],
): boolean {
  return (
    effect.lifecycle === "casterMoveReposition" ||
    effect.lifecycle === "sourceTurnStrike" ||
    (effect.lifecycle === "stationary" &&
      effect.hazard.kind === "damageAndRestrained")
  );
}

// A save that leaves the creature unharmed: no damage roll is asked for, and
// only the turn's one save is used up.
function resolvePersistentAreaUnharmed(
  input: PersistentAreaSaved<
    Extract<PersistentAreaProcedureHoles, { readonly kind: "rolledDamage" }>
  >,
): PersistentAreaSaveDamageStep {
  const { procedure, saveHole } = input.holes;
  const holeIds: PersistentAreaResolvedHoleIds = {
    save: saveHole.holeId,
    damage: null,
    reductions: [],
    concentration: [],
    disposition: [],
    damageRepeatSaves: [],
  };
  return (
    persistentAreaConsumedFillIssue({ ...input, procedure, holeIds }) ?? {
      tag: "resolved",
      state: stateAfterRolledPersistentAreaSave(
        procedure,
        procedure.resolution.state,
      ),
      holeIds,
      matchedHandledPosition: input.save.matchedHandledPosition,
    }
  );
}

// The Restrained condition a failed save against Black Tentacles gives "until
// the spell ends". The damage comes first, so a caster its own tentacles make
// lose Concentration has ended the spell and is not held.
function stateAfterPersistentAreaRestraint(
  procedure: ParsedPersistentAreaSaveDamageProcedure,
  saveOutcome: BattleSavingThrowOutcome | null,
  state: BattleState,
): BattleState {
  const { effect } = procedure.locatedEffect;
  const target = state.combatants.get(procedure.target.combatantId);
  if (
    saveOutcome?.succeeded !== false ||
    effect.lifecycle !== "stationary" ||
    effect.hazard.kind !== "damageAndRestrained" ||
    target === undefined ||
    uniqueAreaHazardPersistentAreaEffect(state, effect.effectRef) ===
      undefined ||
    conditionApplicationPreventedByConditionImmunity(
      state,
      target,
      "restrained",
    )
  ) {
    return state;
  }
  return applyAreaRestraintUntilEscape(state, target.combatantId, effect);
}

function persistentAreaResolvedHoleIds(input: {
  readonly saveHole: PersistentAreaSaveDamageSaveHole | null;
  readonly damageHole: PersistentAreaSaveDamageRollHole;
  readonly reductionHoleIds: readonly BattleHoleId[];
  readonly concentrationHoleIds: readonly BattleHoleId[];
  readonly dispositionHoleIds: readonly BattleHoleId[];
  readonly damageRepeatSaveHoles: Extract<
    ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
    { readonly tag: "ok" }
  >["holes"];
}): PersistentAreaResolvedHoleIds {
  return {
    save: input.saveHole === null ? null : input.saveHole.holeId,
    damage: input.damageHole === null ? null : input.damageHole.holeId,
    reductions: input.reductionHoleIds,
    concentration: input.concentrationHoleIds,
    disposition: input.dispositionHoleIds,
    damageRepeatSaves: input.damageRepeatSaveHoles.map((hole) => hole.holeId),
  };
}

type PersistentAreaStage<Value> =
  | { readonly tag: "resolved"; readonly value: Value }
  | Extract<PersistentAreaSaveDamageStep, { readonly tag: "result" }>;

type PersistentAreaDamageFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

type PersistentAreaDispositionFill = Extract<
  BattleFill,
  { readonly kind: "attackDamageDisposition" }
>;

function persistentAreaDamageFills(
  { resolution }: ParsedPersistentAreaSaveDamageProcedure,
  damageHole: PersistentAreaSaveDamageRollHole,
): readonly PersistentAreaDamageFill[] {
  return resolution.fills.filter(
    (fill): fill is PersistentAreaDamageFill =>
      fill.kind === "rolledDice" && fill.holeId === damageHole?.holeId,
  );
}

function resolvePersistentAreaSaveStage(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
  readonly saveHole: PersistentAreaSaveDamageSaveHole;
  readonly damageHole: PersistentAreaSaveDamageRollHole;
  readonly procedureName: PersistentAreaProcedureName;
}): PersistentAreaStage<{
  readonly saveOutcome: BattleSavingThrowOutcome;
  readonly damageFills: readonly PersistentAreaDamageFill[];
  readonly matchedHandledPosition: boolean;
}> {
  const { resolution } = input.procedure;
  const targetId = input.procedure.target.combatantId;
  const { effect } = input.procedure.locatedEffect;
  const saveFills = resolution.fills.filter(
    (
      fill,
    ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
      fill.kind === "savingThrowOutcome" &&
      fill.holeId === input.saveHole.holeId,
  );
  const damageFills = persistentAreaDamageFills(
    input.procedure,
    input.damageHole,
  );
  /* v8 ignore start -- @preserve -- Malformed fill set: each discovered persistent-area save hole can be answered only once. */
  if (saveFills.length > 1) {
    return persistentAreaStepResult(
      input.context,
      invalidResult(
        resolution.state,
        "invalidFill",
        `${input.procedureName} save received duplicate fills.`,
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  const saveFill = savingThrowOutcomeFillForHole(saveFills, input.saveHole);
  if (saveFill === undefined) {
    return persistentAreaStepResult(
      input.context,
      persistentAreaNeedsHolesResult(
        input.context,
        resolution.state,
        resolution.subject,
        [input.saveHole],
      ),
    );
  }
  const parsedSave = parseSingleTargetPersistentAreaSave(
    saveFill,
    targetId,
    input.procedureName,
  );
  /* v8 ignore start -- @preserve -- Malformed fill: the save outcome must answer the discovered single-target hole for the triggering actor. */
  if (parsedSave.tag === "invalid") {
    return persistentAreaStepResult(
      input.context,
      invalidResult(resolution.state, "invalidFill", parsedSave.message),
    );
  }
  /* v8 ignore stop -- @preserve */
  const replayPosition = persistentAreaReplayPosition(input.context);
  const matchedHandledPosition =
    replayPosition !== undefined &&
    persistentAreaHandledPositionMatches(input.context, replayPosition);
  if (!parsedSave.outcome.succeeded) {
    const reactionWindow = maybeOpenInterruptWindow(
      resolution.state,
      {
        trigger: "saveFailed",
        targetId,
        sourceProcedureRef: effect.sourceProcedureRef,
        continuation: persistentAreaInterruptContinuation(
          input.context,
          resolution,
          replayPosition,
        ),
      },
      persistentAreaHandledInterruptTrigger(
        input.context,
        "handledSaveFailedOccurrence" in resolution
          ? resolution.handledSaveFailedOccurrence
          : undefined,
        targetId,
        effect.sourceProcedureRef,
        matchedHandledPosition,
      ),
    );
    if (reactionWindow !== null) {
      return persistentAreaStepResult(input.context, reactionWindow);
    }
  }
  return {
    tag: "resolved",
    value: {
      saveOutcome: parsedSave.outcome,
      damageFills,
      matchedHandledPosition,
    },
  };
}

/** What an area's damage to a creature comes to, and what its area records. */
type PersistentAreaDamage =
  | {
      readonly kind: "rolledDamage";
      readonly procedure: RolledPersistentAreaSaveDamageProcedure;
      readonly damageFill: PersistentAreaDamageFill;
      readonly adjustedDamage: LoweredDamageTaken;
      readonly reductionHoleIds: readonly BattleHoleId[];
    }
  | {
      readonly kind: "fixedDamage";
      readonly procedure: SpatialManifestationPersistentAreaSaveDamageProcedure;
      readonly adjustedDamage: LoweredDamageTaken;
      readonly reductionHoleIds: readonly BattleHoleId[];
      /** What the spell deals, whatever the creature takes of it. */
      readonly damageDealt: number;
    };

type PersistentAreaDamageStageInput<
  Kind extends PersistentAreaProcedureHoles["kind"],
> = {
  readonly holes: Extract<
    PersistentAreaProcedureHoles,
    { readonly kind: Kind }
  >;
  readonly context: PersistentAreaResolutionContext;
  readonly damageFills: readonly PersistentAreaDamageFill[];
  /** What a save leaves of the spell's own damage, never of the curses'. */
  readonly afterSave: (damage: number) => number;
};

function resolvePersistentAreaDamageStage(input: {
  readonly holes: PersistentAreaProcedureHoles;
  readonly context: PersistentAreaResolutionContext;
  readonly damageFills: readonly PersistentAreaDamageFill[];
  readonly saveDamageResult: SaveDamageResult;
}): PersistentAreaStage<PersistentAreaDamage> {
  const { holes, context, damageFills, saveDamageResult } = input;
  /* v8 ignore start -- @preserve -- Malformed fill set: each discovered persistent-area damage hole can be answered only once. */
  if (damageFills.length > 1) {
    return persistentAreaStepResult(
      context,
      invalidResult(
        holes.procedure.resolution.state,
        "invalidFill",
        "A persistent area's damage received duplicate fills.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  const afterSave = (damage: number): number =>
    applySaveDamageResult(damage, saveDamageResult);
  return holes.kind === "fixedDamage"
    ? resolvePersistentAreaFixedDamageStage({
        holes,
        context,
        damageFills,
        afterSave,
      })
    : resolvePersistentAreaRolledDamageStage({
        holes,
        context,
        damageFills,
        afterSave,
      });
}

function resolvePersistentAreaRolledDamageStage({
  holes: { procedure, damageHole },
  context,
  damageFills,
  afterSave,
}: PersistentAreaDamageStageInput<"rolledDamage">): PersistentAreaStage<PersistentAreaDamage> {
  const { resolution, target } = procedure;
  const damageFill = rolledDiceFillForHole(damageFills, damageHole);
  if (damageFill === undefined) {
    return persistentAreaNeedsDamageRoll(procedure, context, damageHole);
  }
  const damageRoll = persistentAreaDamageRoll(
    procedure.locatedEffect.effect,
    target.combatantId,
  );
  const damageIssue = laterSpellDamageRollIssue(
    resolution.state,
    damageRoll,
    damageFill,
  );
  if (damageIssue !== null) {
    return persistentAreaStepResult(
      context,
      invalidResult(resolution.state, "invalidFill", damageIssue),
    );
  }
  const damage = {
    state: resolution.state,
    target,
    damageRoll,
    fill: damageFill,
    afterSave,
  };
  const reduction = resolvePersistentAreaReductionStage(
    procedure,
    context,
    laterSpellDamageReductionStep({ ...damage, fills: resolution.fills }),
  );
  if (reduction.tag === "result") return reduction;
  return {
    tag: "resolved",
    value: {
      kind: "rolledDamage",
      procedure,
      damageFill,
      reductionHoleIds: reduction.value,
      adjustedDamage: laterSpellDamage({
        ...damage,
        reductionRolls: spellDamageReductionRolls(resolution.fills),
      }),
    },
  };
}

/**
 * The die of the creature's Resistance spell against the area's damage, if the
 * spell protects it (spells.md:4632).
 */
function resolvePersistentAreaReductionStage(
  { resolution }: ParsedPersistentAreaSaveDamageProcedure,
  context: PersistentAreaResolutionContext,
  step: LaterSpellDamageReductionStep,
): PersistentAreaStage<readonly BattleHoleId[]> {
  if (step.tag === "needsHole")
    return persistentAreaStepResult(
      context,
      persistentAreaNeedsHolesResult(
        context,
        resolution.state,
        resolution.subject,
        [step.hole],
      ),
    );
  if (step.tag === "invalid")
    return persistentAreaStepResult(
      context,
      invalidResult(resolution.state, "invalidFill", step.issue),
    );
  return { tag: "resolved", value: step.holes.map((hole) => hole.holeId) };
}

function resolvePersistentAreaFixedDamageStage({
  holes: { procedure, damageHole },
  context,
  damageFills,
  afterSave,
}: PersistentAreaDamageStageInput<"fixedDamage">): PersistentAreaStage<PersistentAreaDamage> {
  const { resolution, target } = procedure;
  const curseFill =
    damageHole === null ? null : rolledDiceFillForHole(damageFills, damageHole);
  if (damageHole !== null && curseFill === undefined) {
    return persistentAreaNeedsDamageRoll(procedure, context, damageHole);
  }
  const fixedDamage = spatialManifestationFixedDamage(
    procedure.locatedEffect.effect,
    target.combatantId,
  );
  const damageIssue =
    curseFill == null
      ? null
      : laterFixedSpellDamageIssue(resolution.state, fixedDamage, curseFill);
  if (damageIssue !== null) {
    return persistentAreaStepResult(
      context,
      invalidResult(resolution.state, "invalidFill", damageIssue),
    );
  }
  const damage = {
    state: resolution.state,
    target,
    fixedDamage,
    curseFill: curseFill ?? null,
    afterSave,
  };
  const reduction = resolvePersistentAreaReductionStage(
    procedure,
    context,
    laterFixedSpellDamageReductionStep({ ...damage, fills: resolution.fills }),
  );
  if (reduction.tag === "result") return reduction;
  const { dealt, taken } = laterFixedSpellDamageAmounts({
    ...damage,
    reductionRolls: spellDamageReductionRolls(resolution.fills),
  });
  return {
    tag: "resolved",
    value: {
      kind: "fixedDamage",
      procedure,
      adjustedDamage: taken,
      reductionHoleIds: reduction.value,
      damageDealt: dealt,
    },
  };
}

function persistentAreaNeedsDamageRoll(
  { resolution }: ParsedPersistentAreaSaveDamageProcedure,
  context: PersistentAreaResolutionContext,
  damageHole: NonNullable<PersistentAreaSaveDamageRollHole>,
): Extract<PersistentAreaSaveDamageStep, { readonly tag: "result" }> {
  return persistentAreaStepResult(
    context,
    persistentAreaNeedsHolesResult(
      context,
      resolution.state,
      resolution.subject,
      [damageHole],
    ),
  );
}

function resolvePersistentAreaConcentrationStage(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
  readonly procedureName: PersistentAreaProcedureName;
  readonly adjustedDamage: DamageTaken;
}): PersistentAreaStage<{
  readonly answers: DamageConcentrationAnswers;
  readonly holeIds: readonly BattleHoleId[];
}> {
  const { resolution, target } = input.procedure;
  const concentration = damageLifecycleConcentrationAnswers({
    state: resolution.state,
    target,
    damageAmount: input.adjustedDamage.damageAmount,
    fills: resolution.fills,
    holeOf: (hole) =>
      persistentAreaConcentrationSavingThrowHole(hole, input.context),
  });
  /* v8 ignore start -- @preserve -- Malformed fill set: each concentrating creature that takes the damage has one Concentration save hole. */
  if (concentration.tag === "duplicateFill") {
    return persistentAreaStepResult(
      input.context,
      invalidResult(
        resolution.state,
        "invalidFill",
        `${input.procedureName} save received duplicate Concentration save fills.`,
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (concentration.tag === "needsHoles") {
    return persistentAreaStepResult(
      input.context,
      persistentAreaNeedsHolesResult(
        input.context,
        resolution.state,
        resolution.subject,
        concentration.holes,
      ),
    );
  }
  return { tag: "resolved", value: concentration };
}

function resolvePersistentAreaDamageRepeatSaveStage(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
  /** The hole that identifies this damage: its roll's, or its save's. */
  readonly damageOccurrenceHoleId: BattleHoleId;
  readonly adjustedDamage: DamageTaken;
}): PersistentAreaStage<
  Extract<
    ReturnType<typeof resolveSaveGatedConditionDamageRepeatSave>,
    { readonly tag: "ok" }
  >
> {
  const { resolution, target } = input.procedure;
  const repeatSave = resolveSaveGatedConditionDamageRepeatSave({
    state: resolution.state,
    target,
    damageAmount: input.adjustedDamage.damageAmount,
    fills: resolution.fills.filter(
      (
        fill,
      ): fill is Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> =>
        fill.kind === "savingThrowOutcome",
    ),
    damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: input.damageOccurrenceHoleId,
      targetId: target.combatantId,
    }),
  });
  return Match.value(repeatSave).pipe(
    Match.when({ tag: "invalid" }, ({ message }) =>
      persistentAreaStepResult(
        input.context,
        invalidResult(resolution.state, "invalidFill", message),
      ),
    ),
    Match.when({ tag: "needsHoles" }, ({ missingHoles }) =>
      persistentAreaStepResult(
        input.context,
        persistentAreaNeedsHolesResult(
          input.context,
          resolution.state,
          resolution.subject,
          missingHoles,
        ),
      ),
    ),
    Match.when({ tag: "ok" }, (resolved) => ({
      tag: "resolved" as const,
      value: resolved,
    })),
    Match.exhaustive,
  );
}

function resolvePersistentAreaDispositionStage(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
  /** The hole that identifies this damage: its roll's, or its save's. */
  readonly damageOccurrenceHoleId: BattleHoleId;
  readonly adjustedDamage: DamageTaken;
}): PersistentAreaStage<{
  readonly hole: ReturnType<typeof zeroHitPointReplacementDispositionHole>;
  readonly fills: readonly PersistentAreaDispositionFill[];
  /** What the creatures that share the damage answered. */
  readonly shared: SharedDamageDispositions;
  readonly holeIds: readonly BattleHoleId[];
}> {
  const { resolution, target } = input.procedure;
  const { effect } = input.procedure.locatedEffect;
  const hole = zeroHitPointReplacementDispositionHole({
    state: resolution.state,
    damageSourceId: effect.sourceCombatantId,
    target,
    damageAmount: input.adjustedDamage.damageAmount,
  });
  const fills =
    hole === null
      ? []
      : resolution.fills.filter(
          (fill): fill is PersistentAreaDispositionFill =>
            fill.kind === "attackDamageDisposition" &&
            fill.holeId === hole.holeId,
        );
  const issue = damageDispositionFillsValidation({
    holes: hole === null ? [] : [hole],
    fills,
  });
  if (issue !== null) {
    return persistentAreaStepResult(
      input.context,
      invalidResult(resolution.state, "invalidFill", issue),
    );
  }
  if (hole !== null && damageDispositionFillFor(fills, hole) === undefined) {
    return persistentAreaStepResult(
      input.context,
      persistentAreaNeedsHolesResult(
        input.context,
        resolution.state,
        resolution.subject,
        [hole],
      ),
    );
  }
  const shared = checkSharedDamageDispositions({
    state: resolution.state,
    target,
    damageAmount: input.adjustedDamage.damageAmount,
    damageEventHoleId: input.damageOccurrenceHoleId,
    fills: resolution.fills,
  });
  if (shared.tag !== "ok") {
    return persistentAreaStepResult(
      input.context,
      shared.tag === "invalid"
        ? invalidResult(resolution.state, "invalidFill", shared.message)
        : persistentAreaNeedsHolesResult(
            input.context,
            resolution.state,
            resolution.subject,
            shared.holes,
          ),
    );
  }
  return {
    tag: "resolved",
    value: {
      hole,
      fills,
      shared: shared.dispositions,
      holeIds: [...fills, ...shared.fills].map(({ holeId }) => holeId),
    },
  };
}

function persistentAreaConsumedFillIssue(input: {
  readonly procedure: ParsedPersistentAreaSaveDamageProcedure;
  readonly context: PersistentAreaResolutionContext;
  readonly procedureName: PersistentAreaProcedureName;
  readonly holeIds: PersistentAreaResolvedHoleIds;
}): Extract<PersistentAreaSaveDamageStep, { readonly tag: "result" }> | null {
  const consumedHoleIds = new Set<BattleHoleId>();
  if (input.holeIds.save !== null) consumedHoleIds.add(input.holeIds.save);
  if (input.holeIds.damage !== null) consumedHoleIds.add(input.holeIds.damage);
  for (const holeId of [
    ...input.holeIds.reductions,
    ...input.holeIds.concentration,
    ...input.holeIds.disposition,
    ...input.holeIds.damageRepeatSaves,
  ]) {
    consumedHoleIds.add(holeId);
  }
  /* v8 ignore start -- @preserve -- Malformed fill set: every supplied fill must answer a hole derived for this exact replay subject. */
  if (
    persistentAreaContextOwnsAllFills(input.context) &&
    input.procedure.resolution.fills.some(
      (fill) => !consumedHoleIds.has(fill.holeId),
    )
  ) {
    return persistentAreaStepResult(
      input.context,
      invalidResult(
        input.procedure.resolution.state,
        "invalidFill",
        `${input.procedureName} save received a fill for an unrelated hole.`,
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

const byPersistentAreaResolutionContextKind = Match.discriminator("kind");

function persistentAreaSourceTurnTranslationReplaySourceTurn(
  replayPlan: TranslatingPersistentAreaMovementReplayPlan,
): BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"] {
  return Match.value(replayPlan).pipe(
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "turnBoundaryReplay",
      ({ sourceTurn }) => sourceTurn,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAtCheckpoint",
      ({ checkpoint }) => checkpoint.sourceTurn,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAfterCheckpoint",
      ({ checkpoint }) => checkpoint.sourceTurn,
    ),
    Match.exhaustive,
  );
}

function persistentAreaSourceTurnTranslationReplayEntry(
  replayPlan: TranslatingPersistentAreaMovementReplayPlan,
): BattleTurnStartEntry {
  return Match.value(replayPlan).pipe(
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "turnBoundaryReplay",
      ({ entry }) => entry,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAtCheckpoint",
      ({ checkpoint }) => checkpoint.entry,
    ),
    byTranslatingPersistentAreaMovementReplayPlanKind(
      "advancedPrefixAfterCheckpoint",
      ({ checkpoint }) => checkpoint.entry,
    ),
    Match.exhaustive,
  );
}

function persistentAreaStepResult(
  context: PersistentAreaResolutionContext,
  result: BattleResolutionResult,
): Extract<PersistentAreaSaveDamageStep, { readonly tag: "result" }> {
  return {
    tag: "result",
    result: Match.value(context).pipe(
      byPersistentAreaResolutionContextKind("standalone", () => result),
      byPersistentAreaResolutionContextKind("replayParent", ({ parent }) =>
        projectReplayChildResult(parent, result),
      ),
      Match.exhaustive,
    ),
  };
}

function persistentAreaNeedsHolesResult<
  const Subject extends BattleSubject,
  const Holes extends ReadonlyNonEmptyArray<BattleOrdinaryHole>,
>(
  context: PersistentAreaResolutionContext,
  state: BattleState,
  subject: Subject,
  holes: Holes,
): BattleOrdinaryNeedsHolesResult<Holes, Subject> {
  if (context.kind === "standalone") {
    return needsHolesResult(state, subject, holes);
  }
  return turnBoundaryNeedsHolesResult({
    kind: "incomingStartTurnOccurrence",
    state,
    subject,
    entry: persistentAreaSourceTurnTranslationReplayEntry(context.replayPlan),
    sourceTurn: persistentAreaSourceTurnTranslationReplaySourceTurn(
      context.replayPlan,
    ),
    occurrence: context.startTurnOccurrence,
    holes,
  });
}

function persistentAreaReplayPosition(
  context: PersistentAreaResolutionContext,
): BattleStartTurnOccurrenceSequenceCheckpoint | undefined {
  return Match.value(context).pipe(
    byPersistentAreaResolutionContextKind("standalone", () => undefined),
    byPersistentAreaResolutionContextKind(
      "replayParent",
      ({ occurrence, replayPlan }) =>
        Match.value(replayPlan).pipe(
          byTranslatingPersistentAreaMovementReplayPlanKind(
            "turnBoundaryReplay",
            ({
              completedPrefixHoleIds,
              entry,
              roundDurationCohort,
              sequence,
              sourceTurn,
            }) => ({
              kind: "startTurnOccurrenceSequence" as const,
              entry,
              sequence,
              completedPrefixHoleIds,
              roundDurationCohort,
              sourceTurn,
              child: occurrence,
            }),
          ),
          byTranslatingPersistentAreaMovementReplayPlanKind(
            "advancedPrefixAtCheckpoint",
            ({ checkpoint }) => ({ ...checkpoint, child: occurrence }),
          ),
          byTranslatingPersistentAreaMovementReplayPlanKind(
            "advancedPrefixAfterCheckpoint",
            ({ checkpoint }) => ({ ...checkpoint, child: occurrence }),
          ),
          Match.exhaustive,
        ),
    ),
    Match.exhaustive,
  );
}

function persistentAreaHandledPositionMatches(
  context: PersistentAreaResolutionContext,
  position: BattleStartTurnOccurrenceSequenceCheckpoint,
): boolean {
  return Match.value(context).pipe(
    byPersistentAreaResolutionContextKind("standalone", () => false),
    byPersistentAreaResolutionContextKind("replayParent", ({ replayPlan }) =>
      Match.value(replayPlan).pipe(
        byTranslatingPersistentAreaMovementReplayPlanKind(
          "turnBoundaryReplay",
          () => false,
        ),
        byTranslatingPersistentAreaMovementReplayPlanKind(
          "advancedPrefixAtCheckpoint",
          ({ checkpoint }) =>
            sameTranslatingPersistentAreaMovementSaveDamagePosition(
              checkpoint,
              position,
            ),
        ),
        byTranslatingPersistentAreaMovementReplayPlanKind(
          "advancedPrefixAfterCheckpoint",
          () => false,
        ),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

function persistentAreaInterruptContinuation(
  context: PersistentAreaResolutionContext,
  resolution: BattleResolutionInput,
  replayPosition: BattleStartTurnOccurrenceSequenceCheckpoint | undefined,
) {
  return Match.value(context).pipe(
    byPersistentAreaResolutionContextKind("standalone", () => ({
      kind: "replay" as const,
      subject: resolution.subject,
      fills: resolution.fills,
    })),
    byPersistentAreaResolutionContextKind("replayParent", ({ parent }) => {
      if (replayPosition === undefined) {
        return {
          kind: "replay" as const,
          subject: parent.subject,
          fills: parent.fills,
        };
      }
      return replayParentProcedureAt(parent, replayPosition);
    }),
    Match.exhaustive,
  );
}

function persistentAreaHandledInterruptTrigger(
  context: PersistentAreaResolutionContext,
  standaloneHandledOccurrence:
    | Extract<
        BattleHandledInterruptOccurrence,
        { readonly trigger: "saveFailed" }
      >
    | undefined,
  targetId: CombatantId,
  sourceProcedureRef: TranslatingPersistentAreaAreaHazardEffect["sourceProcedureRef"],
  matchedHandledPosition: boolean,
): BattleInterruptTrigger | undefined {
  return Match.value(context).pipe(
    byPersistentAreaResolutionContextKind("standalone", () =>
      standaloneHandledOccurrence?.targetId === targetId &&
      standaloneHandledOccurrence.sourceProcedureRef === sourceProcedureRef
        ? "saveFailed"
        : undefined,
    ),
    byPersistentAreaResolutionContextKind("replayParent", () =>
      matchedHandledPosition ? "saveFailed" : undefined,
    ),
    Match.exhaustive,
  );
}

function persistentAreaContextOwnsAllFills(
  context: PersistentAreaResolutionContext,
): boolean {
  return Match.value(context).pipe(
    byPersistentAreaResolutionContextKind("standalone", () => true),
    byPersistentAreaResolutionContextKind("replayParent", () => false),
    Match.exhaustive,
  );
}

const byPersistentAreaProcedureKind = Match.discriminator("kind");

function persistentAreaProcedureHoles(
  procedure: ParsedPersistentAreaSaveDamageProcedure,
  context: PersistentAreaResolutionContext,
): PersistentAreaProcedureHoles {
  if (procedure.kind !== "spatialManifestationPersistentArea") {
    return {
      kind: "rolledDamage",
      procedure,
      ...rolledPersistentAreaProcedureHoles(procedure, context),
    };
  }
  const { resolution, locatedEffect, trigger } = procedure;
  return {
    kind: "fixedDamage",
    procedure,
    saveHole: spatialManifestationSavingThrowOutcomeHole(
      resolution.state,
      resolution.subject.actorId,
      locatedEffect.effect,
      trigger,
    ),
    damageHole: spatialManifestationCurseDamageRollHole(
      resolution.state,
      resolution.subject.actorId,
      locatedEffect.effect,
      trigger,
    ),
  };
}

function rolledPersistentAreaProcedureHoles(
  procedure: RolledPersistentAreaSaveDamageProcedure,
  context: PersistentAreaResolutionContext,
): RolledPersistentAreaHoles {
  return Match.value(procedure).pipe(
    byPersistentAreaProcedureKind(
      "stationaryPersistentArea",
      (stationaryPersistentArea) => ({
        saveHole: stationaryPersistentAreaSaveDamageSavingThrowOutcomeHole(
          stationaryPersistentArea.resolution.state,
          stationaryPersistentArea.resolution.subject.actorId,
          stationaryPersistentArea.locatedEffect.effect,
          stationaryPersistentArea.trigger,
        ),
        damageHole: stationaryPersistentAreaSaveDamageDamageRollHole(
          stationaryPersistentArea.resolution.state,
          stationaryPersistentArea.resolution.subject.actorId,
          stationaryPersistentArea.locatedEffect.effect,
          stationaryPersistentArea.trigger,
        ),
      }),
    ),
    byPersistentAreaProcedureKind(
      "translatingPersistentArea",
      (translatingPersistentArea) => ({
        saveHole: translatingPersistentAreaSaveDamageSavingThrowOutcomeHole(
          translatingPersistentArea.resolution.state,
          translatingPersistentArea.resolution.subject.actorId,
          translatingPersistentArea.locatedEffect.effect,
          translatingPersistentArea.trigger,
          context.kind === "replayParent"
            ? persistentAreaSourceTurnTranslationReplaySourceTurn(
                context.replayPlan,
              )
            : undefined,
        ),
        damageHole: translatingPersistentAreaSaveDamageDamageRollHole(
          translatingPersistentArea.resolution.state,
          translatingPersistentArea.resolution.subject.actorId,
          translatingPersistentArea.locatedEffect.effect,
          translatingPersistentArea.trigger,
          context.kind === "replayParent"
            ? persistentAreaSourceTurnTranslationReplaySourceTurn(
                context.replayPlan,
              )
            : undefined,
        ),
      }),
    ),
    byPersistentAreaProcedureKind(
      "originAttachedPersistentArea",
      (originAttachedPersistentArea) => ({
        saveHole: originAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole(
          originAttachedPersistentArea.resolution.state,
          originAttachedPersistentArea.resolution.subject.actorId,
          originAttachedPersistentArea.locatedEffect.effect,
          originAttachedPersistentArea.trigger,
        ),
        damageHole: originAttachedPersistentAreaSaveDamageDamageRollHole(
          originAttachedPersistentArea.resolution.state,
          originAttachedPersistentArea.resolution.subject.actorId,
          originAttachedPersistentArea.locatedEffect.effect,
          originAttachedPersistentArea.trigger,
        ),
      }),
    ),
    byPersistentAreaProcedureKind(
      "casterMoveRepositionPersistentArea",
      ({ resolution, locatedEffect, trigger }) => ({
        saveHole: casterMoveRepositionSavingThrowOutcomeHole(
          resolution.state,
          resolution.subject.actorId,
          locatedEffect.effect,
          trigger,
        ),
        damageHole: casterMoveRepositionDamageRollHole(
          resolution.state,
          resolution.subject.actorId,
          locatedEffect.effect,
          trigger,
        ),
      }),
    ),
    byPersistentAreaProcedureKind(
      "sourceTurnStrikePersistentArea",
      ({ resolution, target, locatedEffect: { effect } }) => ({
        saveHole: sourceTurnStrikeSavingThrowOutcomeHole(
          resolution.state,
          target.combatantId,
          effect,
        ),
        damageHole: sourceTurnStrikeDamageRollHole(
          resolution.state,
          target.combatantId,
          effect,
        ),
      }),
    ),
    Match.exhaustive,
  );
}

// The state after the damage, with the area's record of the save and of the
// modifier its damage roll took, or of the damage a manifestation dealt.
function stateAfterPersistentAreaSaveDamage(
  damage: PersistentAreaDamage,
  state: BattleState,
): BattleState {
  if (damage.kind === "rolledDamage") {
    return stateWithLaterSpellDamageRollAbilityModifierUses(
      stateAfterRolledPersistentAreaSave(damage.procedure, state),
      persistentAreaDamageRollSource(damage.procedure.locatedEffect.effect),
      damage.damageFill,
    );
  }
  const { resolution, locatedEffect } = damage.procedure;
  return stateAfterSpatialManifestationPersistentAreaSave(state, {
    targetId: resolution.subject.actorId,
    effectOwnerId: locatedEffect.effectOwnerId,
    effectRef: locatedEffect.effect.effectRef,
    damageDealt: damage.damageDealt,
    endsAfterTotalDamage: locatedEffect.effect.endsAfterTotalDamage,
  });
}

function stateAfterRolledPersistentAreaSave(
  procedure: RolledPersistentAreaSaveDamageProcedure,
  state: BattleState,
): BattleState {
  return Match.value(procedure).pipe(
    byPersistentAreaProcedureKind(
      "stationaryPersistentArea",
      ({ resolution, locatedEffect }) => {
        const withoutSaveTrigger =
          persistentAreaDamageWithoutSaveTrigger(procedure);
        if (withoutSaveTrigger !== undefined) {
          return markStationaryPersistentAreaDamagedWithoutSaveThisTurn(
            state,
            resolution.subject.actorId,
            withoutSaveTrigger,
            locatedEffect,
          );
        }
        // The active effect alone is stored back, without the save, damage
        // and hazard read from its execution.
        const {
          save: _save,
          damage: _damage,
          hazard: _hazard,
          ...effect
        } = locatedEffect.effect;
        return markStationaryPersistentAreaAreaHazardSavedThisTurn(
          state,
          resolution.subject.actorId,
          { effectOwnerId: locatedEffect.effectOwnerId, effect },
        );
      },
    ),
    byPersistentAreaProcedureKind(
      "translatingPersistentArea",
      (translatingPersistentArea) =>
        markTranslatingPersistentAreaAreaHazardSavedThisTurn(
          state,
          translatingPersistentArea.resolution.subject.actorId,
          translatingPersistentArea.locatedEffect,
        ),
    ),
    byPersistentAreaProcedureKind(
      "originAttachedPersistentArea",
      ({ resolution, locatedEffect }) => {
        // The active effect alone is stored back, without the save and damage
        // read from its execution.
        const {
          save: _save,
          damage: _damage,
          ...effect
        } = locatedEffect.effect;
        return markOriginAttachedPersistentAreaAreaHazardSavedThisTurn(
          state,
          resolution.subject.actorId,
          { effectOwnerId: locatedEffect.effectOwnerId, effect },
        );
      },
    ),
    byPersistentAreaProcedureKind(
      "casterMoveRepositionPersistentArea",
      ({ resolution, locatedEffect }) => {
        // The active effect alone is stored back, without the save and damage
        // read from its execution.
        const {
          save: _save,
          damage: _damage,
          ...effect
        } = locatedEffect.effect;
        return markCasterMoveRepositionPersistentAreaSavedThisTurn(
          state,
          resolution.subject.actorId,
          { effectOwnerId: locatedEffect.effectOwnerId, effect },
        );
      },
    ),
    byPersistentAreaProcedureKind(
      "sourceTurnStrikePersistentArea",
      ({ target, locatedEffect }) => {
        // The active effect alone is stored back, without the save and damage
        // read from its execution.
        const {
          save: _save,
          damage: _damage,
          ...effect
        } = locatedEffect.effect;
        return markSourceTurnStrikeSavedThisTurn(state, target.combatantId, {
          effectOwnerId: locatedEffect.effectOwnerId,
          effect,
        });
      },
    ),
    Match.exhaustive,
  );
}

function persistentAreaProcedureName(
  kind: ParsedPersistentAreaSaveDamageProcedure["kind"],
): PersistentAreaProcedureName {
  return Match.value(kind).pipe(
    Match.when(
      "stationaryPersistentArea",
      () => "stationary persistent area" as const,
    ),
    Match.when(
      "translatingPersistentArea",
      () => "translating persistent area" as const,
    ),
    Match.when(
      "originAttachedPersistentArea",
      () => "origin-attached persistent area" as const,
    ),
    Match.when(
      "casterMoveRepositionPersistentArea",
      () => "caster-moved persistent area" as const,
    ),
    Match.when(
      "sourceTurnStrikePersistentArea",
      () => "source-turn strike" as const,
    ),
    Match.when(
      "spatialManifestationPersistentArea",
      () => "spatial-manifestation persistent area" as const,
    ),
    Match.exhaustive,
  );
}

type ParsedSingleTargetSave =
  | { readonly tag: "parsed"; readonly outcome: BattleSavingThrowOutcome }
  | { readonly tag: "invalid"; readonly message: string };

function parseSingleTargetPersistentAreaSave(
  fill: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
  targetId: CombatantId,
  procedureName: PersistentAreaProcedureName,
): ParsedSingleTargetSave {
  if ("area" in fill.value) {
    return {
      tag: "invalid",
      message: `${procedureName} Saving Throw outcome must not include area facts.`,
    };
  }
  const [outcome, ...additionalOutcomes] = savingThrowOutcomesThatStand(
    fill.value,
  ).outcomes;
  if (
    outcome === undefined ||
    additionalOutcomes.length > 0 ||
    outcome.targetId !== targetId
  ) {
    return {
      tag: "invalid",
      message: `${procedureName} Saving Throw outcome must match the triggering target.`,
    };
  }
  return { tag: "parsed", outcome };
}

// The persistent area effects a membership trigger can resolve against: the
// areas that give a save when they appear, the Emanations attached to their
// casters, the packs their casters move, and the manifestations that stay
// where they appeared; and what strikes at the start of its caster's turns.
type AreaHazardPersistentAreaSaveDamageEffect =
  | PersistentAreaSaveDamageOccurrence
  | OriginAttachedPersistentAreaSaveDamageActiveEffect
  | CasterMoveRepositionPersistentAreaSaveDamageActiveEffect
  | SourceTurnStrikePersistentAreaSaveDamageActiveEffect
  | SpatialManifestationPersistentAreaSaveDamageActiveEffect;

type AreaHazardLifecycle =
  AreaHazardPersistentAreaSaveDamageEffect["lifecycle"];

type LocatedAreaHazardEffect<Effect> = {
  readonly effectOwnerId: CombatantId;
  readonly effect: Effect;
};

// The one active effect with this ref, with the save and damage read from its
// caster's execution, when it has the expected lifecycle.
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "stationary",
):
  | LocatedAreaHazardEffect<StationaryPersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "sourceTurnTranslation",
):
  | LocatedAreaHazardEffect<TranslatingPersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "originAttached",
):
  | LocatedAreaHazardEffect<OriginAttachedPersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "casterMoveReposition",
):
  | LocatedAreaHazardEffect<CasterMoveRepositionPersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "sourceTurnStrike",
):
  | LocatedAreaHazardEffect<SourceTurnStrikePersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: "spatialManifestation",
):
  | LocatedAreaHazardEffect<SpatialManifestationPersistentAreaAreaHazardEffect>
  | undefined;
function persistentAreaSaveDamageEffectForRef(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
  expectedLifecycle: AreaHazardLifecycle,
):
  | LocatedAreaHazardEffect<
      | PersistentAreaAreaHazardEffect
      | SpatialManifestationPersistentAreaAreaHazardEffect
    >
  | undefined {
  const located = uniqueAreaHazardPersistentAreaEffect(state, effectRef);
  if (located?.effect.lifecycle !== expectedLifecycle) return undefined;
  const source = state.combatants.get(located.effect.sourceCombatantId);
  if (source === undefined) return undefined;
  // An Emanation stays with its caster, including behind a barrier or off the battlefield.
  if (
    expectedLifecycle === "originAttached" &&
    (creatureIsEnclosed(source) || combatantIsAwayFromBattlefield(source))
  )
    return undefined;
  const effect = areaHazardEffectWithFacts(
    boundPersistentAreaSaveDamageEffect(source, located.effect),
  );
  return effect === undefined
    ? undefined
    : { effectOwnerId: located.effectOwnerId, effect };
}

function areaHazardEffectWithFacts(
  bound: ReturnType<typeof boundPersistentAreaSaveDamageEffect>,
):
  | PersistentAreaAreaHazardEffect
  | SpatialManifestationPersistentAreaAreaHazardEffect
  | undefined {
  if (bound === undefined) return undefined;
  return Match.value(bound).pipe(
    Match.discriminatorsExhaustive("kind")({
      stationary: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: facts.damage,
        hazard: facts.hazard,
      }),
      sourceTurnTranslation: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: facts.damage,
      }),
      // The caster chose the damage type at casting.
      originAttached: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: { expr: facts.damage.expr, damageType: effect.damageType },
      }),
      casterMoveReposition: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: facts.damage,
      }),
      sourceTurnStrike: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: facts.damage,
      }),
      spatialManifestation: ({ effect, facts }) => ({
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        damage: facts.damage,
        endsAfterTotalDamage: facts.lifecycle.endsAfterTotalDamage,
      }),
      collisionReposition: () => undefined,
      directedReposition: () => undefined,
    }),
  );
}

// The only active effect with this ref, or nothing when none or more than one
// has it, or when it is not a membership-triggered persistent area.
function uniqueAreaHazardPersistentAreaEffect(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
):
  | LocatedAreaHazardEffect<AreaHazardPersistentAreaSaveDamageEffect>
  | undefined {
  let located:
    | LocatedAreaHazardEffect<AreaHazardPersistentAreaSaveDamageEffect>
    | undefined;
  for (const [effectOwnerId, combatant] of state.combatants) {
    for (const candidate of combatant.activeEffects) {
      if (candidate.effectRef !== effectRef) continue;
      if (located !== undefined) return undefined;
      if (!isAreaHazardPersistentAreaSaveDamage(candidate)) {
        return undefined;
      }
      located = { effectOwnerId, effect: candidate };
    }
  }
  return located;
}

function isAreaHazardPersistentAreaSaveDamage(
  effect: BattleActiveEffect,
): effect is AreaHazardPersistentAreaSaveDamageEffect {
  if (effect.kind !== "persistentAreaSaveDamage") return false;
  return Match.value(effect.lifecycle).pipe(
    Match.when("stationary", () => true),
    Match.when("sourceTurnTranslation", () => true),
    Match.when("originAttached", () => true),
    Match.when("casterMoveReposition", () => true),
    Match.when("spatialManifestation", () => true),
    Match.when("sourceTurnStrike", () => true),
    Match.when("collisionReposition", () => false),
    Match.when("directedReposition", () => false),
    Match.exhaustive,
  );
}

function persistentAreaTriggerFromMembershipFact(
  trigger: BattleStationaryPersistentAreaMembershipTrigger,
): BattleStationaryPersistentAreaSaveDamageTrigger;
function persistentAreaTriggerFromMembershipFact(
  trigger: MovingWithoutAppearancePersistentAreaResolutionInput["subject"]["areaMembershipTrigger"],
): BattleOriginAttachedPersistentAreaSaveDamageTrigger;
function persistentAreaTriggerFromMembershipFact(
  trigger: BattleTranslatingPersistentAreaMembershipTrigger,
): BattleTranslatingPersistentAreaSaveDamageTrigger;
function persistentAreaTriggerFromMembershipFact(
  trigger:
    | BattleStationaryPersistentAreaMembershipTrigger
    | BattleTranslatingPersistentAreaMembershipTrigger,
):
  | BattleStationaryPersistentAreaSaveDamageTrigger
  | BattleTranslatingPersistentAreaSaveDamageTrigger {
  return Match.value(trigger).pipe(
    byPersistentAreaMembershipTriggerKind(
      "appearsInArea",
      () => "appearsInArea" as const,
    ),
    byPersistentAreaMembershipTriggerKind(
      "areaMovesIntoSpace",
      () => "movesIntoSpace" as const,
    ),
    byPersistentAreaMembershipTriggerKind(
      "firstEntryOnTurn",
      () => "entersArea" as const,
    ),
    byPersistentAreaMembershipTriggerKind(
      "turnEndInArea",
      () => "endsTurnInArea" as const,
    ),
    Match.exhaustive,
  );
}

const byPersistentAreaMembershipTriggerKind = Match.discriminator("kind");

type PersistentAreaHazardTriggerLabel =
  | "appearance"
  | "area-translation"
  | "entry"
  | "end-turn";

function persistentAreaSavingThrowHoleFacts<
  Save extends
    | StationaryPersistentAreaAreaHazardEffect["save"]
    | TranslatingPersistentAreaAreaHazardEffect["save"]
    | OriginAttachedPersistentAreaAreaHazardEffect["save"]
    | CasterMoveRepositionPersistentAreaAreaHazardEffect["save"]
    | SourceTurnStrikePersistentAreaAreaHazardEffect["save"]
    | SpatialManifestationPersistentAreaAreaHazardEffect["save"],
>(
  state: BattleState,
  targetId: CombatantId,
  effect: SpellSaveEffect<Save>,
  context: Pick<SavingThrowContext, "avoidsConditions"> = {},
): Pick<
  BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole,
  | "areaChoices"
  | "targetRollModes"
  | "targetBonuses"
  | "targetAutomaticFailures"
  | "targetAutomaticSuccesses"
> & {
  readonly ability: Save["ability"];
  readonly dc: DcSource;
} {
  const { save } = effect;
  return {
    ability: save.ability,
    dc: saveDcForQuestion(state, effect, save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: save.ability,
        against: SPELL_MAGICAL_EFFECT_SOURCE,
        ...context,
      },
      [targetId],
    ),
  };
}

// A host can make a report for another creature than the one it was shown with,
// so the first question of a report has the same id for each creature. Whatever
// is asked after it names the creature in its id: an answer may name none.
export function stationaryPersistentAreaSaveDamageSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: StationaryPersistentAreaAreaHazardEffect,
  trigger: BattleStationaryPersistentAreaSaveDamageTrigger,
): BattleStationaryPersistentAreaSaveDamageSavingThrowOutcomeHole {
  const key = `battle:stationary-persistent-area-save-damage-save:${effect.effectRef}:${trigger}${persistentAreaAppearanceOccurrenceKey(effect, trigger)}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${persistentAreaHazardTriggerLabel(trigger)} ${effect.save.ability.toUpperCase()} save`,
    persistentAreaSaveDamage: {
      topology: "stationary",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(
      state,
      targetId,
      effect,
      effect.hazard.kind === "damageAndRestrained"
        ? { avoidsConditions: ["restrained"] }
        : {},
    ),
  };
}

function stationaryPersistentAreaSaveDamageDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: StationaryPersistentAreaAreaHazardEffect,
  trigger: BattleStationaryPersistentAreaSaveDamageTrigger,
): BattleStationaryPersistentAreaSaveDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  // A creature that enters a wall takes its damage without a save. That first
  // question can't name the creature, so its id changes with each report.
  const occurrence =
    trigger === "entersArea" &&
    effect.hazard.kind === "damageWithoutSaveAfterAppearance"
      ? `${currentActorId(state)}:${state.initiative.round}:${effect.damagedWithoutSaveThisTurn.firstEntryOnTurn.length}`
      : targetId;
  const key = `battle:stationary-persistent-area-save-damage-damage:${occurrence}:${effect.effectRef}:${trigger}${persistentAreaAppearanceOccurrenceKey(effect, trigger)}:${expr}`;
  return laterSpellDamageRollHole<BattleStationaryPersistentAreaSaveDamageRollHole>(
    state,
    persistentAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${persistentAreaHazardTriggerLabel(trigger)} damage (${expr})`,
      persistentAreaSaveDamage: {
        topology: "stationary",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function persistentAreaHazardTriggerLabel(
  trigger: BattleStationaryPersistentAreaSaveDamageTrigger,
): PersistentAreaHazardTriggerLabel;
function persistentAreaHazardTriggerLabel(
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
): PersistentAreaHazardTriggerLabel;
function persistentAreaHazardTriggerLabel(
  trigger:
    | BattleStationaryPersistentAreaSaveDamageTrigger
    | BattleTranslatingPersistentAreaSaveDamageTrigger,
): PersistentAreaHazardTriggerLabel {
  return Match.value(trigger).pipe(
    Match.when("appearsInArea", () => "appearance" as const),
    Match.when("movesIntoSpace", () => "area-translation" as const),
    Match.when("entersArea", () => "entry" as const),
    Match.when("endsTurnInArea", () => "end-turn" as const),
    Match.exhaustive,
  );
}

function persistentAreaAppearanceOccurrenceKey(
  effect:
    | StationaryPersistentAreaAreaHazardEffect
    | TranslatingPersistentAreaAreaHazardEffect,
  trigger:
    | BattleStationaryPersistentAreaSaveDamageTrigger
    | BattleTranslatingPersistentAreaSaveDamageTrigger,
): string {
  return trigger === "appearsInArea"
    ? `:${effect.appearanceOccurrence.actorId}:${effect.appearanceOccurrence.round}`
    : "";
}

export function translatingPersistentAreaSaveDamageSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: TranslatingPersistentAreaAreaHazardEffect,
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
  sourceTurn?: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
): BattleTranslatingPersistentAreaSaveDamageSavingThrowOutcomeHole {
  // One start of a turn asks for every creature the area moved onto.
  const creature = sourceTurn === undefined ? "" : `${targetId}:`;
  const key = `battle:translating-persistent-area-save-damage-save:${creature}${effect.effectRef}:${trigger}${persistentAreaAppearanceOccurrenceKey(effect, trigger)}${persistentAreaSourceTurnTranslationSourceTurnKey(trigger, sourceTurn)}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${persistentAreaHazardTriggerLabel(trigger)} CON save`,
    persistentAreaSaveDamage: {
      topology: "translating",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(state, targetId, effect),
  };
}

export function startTurnPersistentAreaSavingThrowHoleId(
  checkpoint: BattleStartTurnOccurrenceSequenceCheckpoint,
): BattleHoleId {
  const { child, sourceTurn } = checkpoint;
  return child.kind === "persistentAreaStrikeSaveDamage"
    ? holeId(
        sourceTurnStrikeHoleKeyOf("save", {
          targetId: child.targetId,
          effectRef: child.effectRef,
          sourceTurn,
        }),
      )
    : holeId(
        `battle:translating-persistent-area-save-damage-save:${child.targetId}:${child.effectRef}:movesIntoSpace:${sourceTurn.actorId}:${Number(sourceTurn.round)}`,
      );
}

/** The key of what one strike asks for: its caster's turn tells it from others. */
function sourceTurnStrikeHoleKeyOf(
  asked: "save" | "damage",
  strike: {
    readonly targetId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly sourceTurn: BattleTurnAnchor;
  },
): string {
  const { targetId, effectRef, sourceTurn } = strike;
  return `battle:source-turn-strike-persistent-area-save-damage-${asked}:${targetId}:${effectRef}:${sourceTurn.actorId}:${Number(sourceTurn.round)}`;
}

function sourceTurnStrikeSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: SourceTurnStrikePersistentAreaAreaHazardEffect,
): BattleSourceTurnStrikePersistentAreaSaveDamageSavingThrowOutcomeHole {
  const key = sourceTurnStrikeHoleKeyOf("save", {
    targetId,
    effectRef: effect.effectRef,
    sourceTurn: currentTurnAnchor(state),
  });
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `start-turn strike ${effect.save.ability.toUpperCase()} save`,
    persistentAreaSaveDamage: {
      topology: "sourceTurnStrike",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(state, targetId, effect),
  };
}

function sourceTurnStrikeDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: SourceTurnStrikePersistentAreaAreaHazardEffect,
): BattleSourceTurnStrikePersistentAreaSaveDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  const key = `${sourceTurnStrikeHoleKeyOf("damage", {
    targetId,
    effectRef: effect.effectRef,
    sourceTurn: currentTurnAnchor(state),
  })}:${expr}`;
  return laterSpellDamageRollHole<BattleSourceTurnStrikePersistentAreaSaveDamageRollHole>(
    state,
    persistentAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `start-turn strike ${effect.damage.damageType} damage (${expr})`,
      persistentAreaSaveDamage: {
        topology: "sourceTurnStrike",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function translatingPersistentAreaSaveDamageDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: TranslatingPersistentAreaAreaHazardEffect,
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
  sourceTurn?: BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"],
): BattleTranslatingPersistentAreaSaveDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  const key = `battle:translating-persistent-area-save-damage-damage:${targetId}:${effect.effectRef}:${trigger}${persistentAreaAppearanceOccurrenceKey(effect, trigger)}${persistentAreaSourceTurnTranslationSourceTurnKey(trigger, sourceTurn)}:${expr}`;
  return laterSpellDamageRollHole<BattleTranslatingPersistentAreaSaveDamageRollHole>(
    state,
    persistentAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${persistentAreaHazardTriggerLabel(trigger)} damage (${expr})`,
      persistentAreaSaveDamage: {
        topology: "translating",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

export function originAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: OriginAttachedPersistentAreaAreaHazardEffect,
  trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger,
): BattleOriginAttachedPersistentAreaSaveDamageSavingThrowOutcomeHole {
  const key = `battle:origin-attached-persistent-area-save-damage-save:${effect.effectRef}:${trigger}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${persistentAreaHazardTriggerLabel(trigger)} WIS save`,
    persistentAreaSaveDamage: {
      topology: "originAttached",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(state, targetId, effect),
  };
}

function originAttachedPersistentAreaSaveDamageDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: OriginAttachedPersistentAreaAreaHazardEffect,
  trigger: BattleOriginAttachedPersistentAreaSaveDamageTrigger,
): BattleOriginAttachedPersistentAreaSaveDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  const key = `battle:origin-attached-persistent-area-save-damage-damage:${targetId}:${effect.effectRef}:${trigger}:${expr}`;
  return laterSpellDamageRollHole<BattleOriginAttachedPersistentAreaSaveDamageRollHole>(
    state,
    persistentAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${persistentAreaHazardTriggerLabel(trigger)} ${effect.damage.damageType} damage (${expr})`,
      persistentAreaSaveDamage: {
        topology: "originAttached",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function casterMoveRepositionSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: CasterMoveRepositionPersistentAreaAreaHazardEffect,
  trigger: BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger,
): BattleCasterMoveRepositionPersistentAreaSaveDamageSavingThrowOutcomeHole {
  const key = `battle:caster-move-reposition-persistent-area-save-damage-save:${effect.effectRef}:${trigger}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${persistentAreaHazardTriggerLabel(trigger)} DEX save`,
    persistentAreaSaveDamage: {
      topology: "casterMoveReposition",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(state, targetId, effect),
  };
}

function casterMoveRepositionDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: CasterMoveRepositionPersistentAreaAreaHazardEffect,
  trigger: BattleCasterMoveRepositionPersistentAreaSaveDamageTrigger,
): BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole {
  const expr = `${effect.damage.expr.dice}d${effect.damage.expr.dieSize}`;
  const key = `battle:caster-move-reposition-persistent-area-save-damage-damage:${targetId}:${effect.effectRef}:${trigger}:${expr}`;
  return laterSpellDamageRollHole<BattleCasterMoveRepositionPersistentAreaSaveDamageRollHole>(
    state,
    persistentAreaDamageRoll(effect, targetId),
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${persistentAreaHazardTriggerLabel(trigger)} ${effect.damage.damageType} damage (${expr})`,
      persistentAreaSaveDamage: {
        topology: "casterMoveReposition",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
    },
  );
}

function spatialManifestationTriggerLabel(
  trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger,
): "entry" | "start-turn" {
  return trigger === "entersArea" ? "entry" : "start-turn";
}

function spatialManifestationSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: SpatialManifestationPersistentAreaAreaHazardEffect,
  trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger,
): BattleSpatialManifestationPersistentAreaSaveDamageSavingThrowOutcomeHole {
  const key = `battle:spatial-manifestation-persistent-area-save-damage-save:${effect.effectRef}:${trigger}`;
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${spatialManifestationTriggerLabel(trigger)} DEX save`,
    persistentAreaSaveDamage: {
      topology: "spatialManifestation",
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      areaId: effect.areaId,
      trigger,
      save: effect.save,
    },
    ...persistentAreaSavingThrowHoleFacts(state, targetId, effect),
  };
}

// The manifestation's damage is fixed, so only its caster's curses on the
// creature are rolled: there is no roll without one.
function spatialManifestationCurseDamageRollHole(
  state: BattleState,
  targetId: CombatantId,
  effect: SpatialManifestationPersistentAreaAreaHazardEffect,
  trigger: BattleSpatialManifestationPersistentAreaSaveDamageTrigger,
): BattleSpatialManifestationPersistentAreaSaveDamageRollHole | null {
  const riders = spellCurseDamageRiders(
    state,
    effect.sourceCombatantId,
    targetId,
  );
  if (riders.length === 0) return null;
  const key = `battle:spatial-manifestation-persistent-area-save-damage-damage:${targetId}:${effect.effectRef}:${trigger}`;
  const { amount, damageType } = effect.damage;
  return withSpellCurseDamageRiders<BattleSpatialManifestationPersistentAreaSaveDamageRollHole>(
    {
      kind: "rolledDice",
      holeId: holeId(key),
      holeInstanceKey: holeInstanceKey(key),
      label: `${spatialManifestationTriggerLabel(trigger)} ${damageType} damage (${amount})`,
      persistentAreaSaveDamage: {
        topology: "spatialManifestation",
        targetId,
        effectRef: effect.effectRef,
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
        areaId: effect.areaId,
        trigger,
        damage: effect.damage,
      },
      critical: false,
      spellTargetDamageRiders: riders,
    },
    riders,
  );
}

function persistentAreaSourceTurnTranslationSourceTurnKey(
  trigger: BattleTranslatingPersistentAreaSaveDamageTrigger,
  sourceTurn:
    | BattleStartTurnOccurrenceSequenceCheckpoint["sourceTurn"]
    | undefined,
): string {
  return trigger === "movesIntoSpace" && sourceTurn !== undefined
    ? `:${sourceTurn.actorId}:${Number(sourceTurn.round)}`
    : "";
}

function persistentAreaConcentrationSavingThrowHole(
  base: BattleConcentrationSavingThrowHole,
  context: PersistentAreaResolutionContext,
): BattleConcentrationSavingThrowHole {
  if (context.kind === "standalone") return base;
  const sourceTurn = persistentAreaSourceTurnTranslationReplaySourceTurn(
    context.replayPlan,
  );
  const key = `battle:translatingPersistentArea-movement-concentration:${sourceTurn.actorId}:${Number(sourceTurn.round)}:${context.occurrence.effectRef}:${context.occurrence.targetId}:${base.combatantId}`;
  return {
    ...base,
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
  };
}
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
