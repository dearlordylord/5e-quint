import { fallIsSlowedBySpell } from "./falling-creature.ts";
import {
  emanationAuraMembersEntry,
  emanationAuraMembersWithout,
} from "./emanation-aura.ts";
import { normalizeBattleGrapples } from "./creature-state-leaves.ts";
import {
  activeEffectSourceMatches,
  type BattleActiveEffectSource,
} from "../active-effect/source.ts";
import { barrierSeparates, combatantIsEnclosed } from "./enclosing-barrier.ts";
import { optionalProperty } from "../optional-property.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { battleSightObscurement } from "./observer-sight.ts";
export { battleSightObscurement } from "./observer-sight.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation spell.invocation-conjure-woodland-beings-moving-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-demiplane-transport
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DEMIPLANE_TRANSPORT
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// Spell active-effect application extracted from spells-holes-fills.ts.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-transformation-mode spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-dragons-breath-initial
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-insect-plague-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magical-darkness-point-origin
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy spell.invocation-glyph-stored-summon-object-placement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-emanation
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.paladin-sacred-weapon
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-gust-of-wind-line unit-feature.metamagic-heightened-save-disadvantage unit-feature.spell-save-protected-creatures
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-light spell.invocation-dancing-lights-movable-dim-light

// KERNEL-COVERAGE: runtime-owner BATTLE.COMMAND.OPTION_AND_NEXT_TURN
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAGICAL_DARKNESS_POINT_ORIGIN_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SAVE_GATED_ATTACK_ROLL_ADVANTAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DRAGONS_BREATH_INITIAL_EFFECT_STATE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE BATTLE.SPELL.ANTIMAGIC_FIELD_ONGOING_SUPPRESSION BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.TURN_BOUNDARY_EFFECT_LIFECYCLE_ORDERING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.OBJECT_LIGHT_EMITTER_LIFECYCLE BATTLE.SPELL.DANCING_LIGHTS_EMITTER_LIFECYCLE
export { applyDirectConditionSpellEffects } from "./direct-condition-lifecycle.ts";

import { currentTurnAnchor } from "./spell-casting-turn.ts";
import { givesCondition } from "../active-effect/condition-ledger.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { stateWithSoundlessAreasVacatedBy } from "./soundless-area.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import { Match } from "effect";
import { persistentAreaSaveDamageRepositionKind } from "./persistent-area-save-damage-lifecycle.ts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import {
  movementFeet,
  NonNegativeInteger,
  type Ability,
  type MovementFeet,
} from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";
import type {
  BattleEffectExecutionRef,
  BattleAreaId,
  BattleLineDirectionId,
  BattleProcedureExecutionRef,
  BattleTablePositionId,
  CombatantId,
} from "../identity.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  allocateBattleStoredLightEmitterForCreature,
  type BattleActiveEffectOccurrenceTemplate,
  type BattleSourcedEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";
import {
  activeEffectProcedureMatches,
  activeEffectHasSourceCombatant,
  activeEffectSourceRefsMatch as sourceRefsMatch,
} from "./active-effect-replacement.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterExecutionWithMovableLightReposition,
  characterExecutionWithSpellCreatedHeldObjectProcedures,
  characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import type {
  RepositionMovableLightManifestationSpellProcedureExecution,
  SpellCreatedHeldObjectSpellProcedureExecution,
  RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
} from "../character-execution.ts";
import {
  breakBattleConcentration,
  breakConcentrationIfCombatantIsIncapacitated,
} from "./damage-apply.ts";
import type {
  CombatantOwnedSpellEffectHeightenedRepeatSaveRider,
  DamagedWithoutSaveThisTurn,
  DamageWithoutSaveTrigger,
} from "../active-effect/types.ts";
import {
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
  conditionApplicationPreventedByConditionImmunity,
  conditionApplicationPreventedByCreatureTypeProtection,
  removeConditionEffect,
} from "./spell-condition-effects-helpers.ts";
import {
  type BattleActiveEffect,
  type ConditionActiveEffect,
  type ConditionEffectEnd,
  type BattleActiveEffectExpiration,
  type BattleCompelledBehaviorOption,
  type BattleCreatureState,
  type BattleMovableLight,
  type BattleIllumination,
  type BattleLightEmitter,
  type BattleIlluminationEmissionFacts,
  type BattleLightEmitterMechanicalFacts,
  type BattleLightEmitterAttachment,
  type BattleLightEmitterProjection,
  type BattleLightEmitterProjectionFact,
  type BattleMagicalDarknessAreaChoice,
  type BattleLightlyObscuredPerceptionRollMode,
  type BattleMagicalDarknessNonmagicalLightProjectionFact,
  type BattleMagicalDarknessSightProjectionFact,
  type BattleMagicalDarknessZone,
  type BattleObscurementZone,
  type BattleObjectOutline,
  type BattleSightObserver,
  type BattleSightObscurement,
  type BattleCasterDesignatedSelfEmanationAreaChoice,
  type BattleSelfEmanationAreaChoice,
  type BattleSpellAreaChoice,
  type BattleState,
  type BattleExecutableSpellInvocation,
  type BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation,
  type CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
  type BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  type BattleSourceTurnStrikePersistentAreaSaveDamageInvocation,
  type BattleSpatialManifestationPersistentAreaSaveDamageInvocation,
  type SourceTurnStrikePersistentAreaSaveDamageActiveEffect,
  type OriginAttachedPersistentAreaSaveDamageActiveEffect,
  type BattleStoredLightEmitter,
  type BattleStoredLightEmitterTemplate,
  type SpatialMeleeSpellAttackProxyRepeatTargeting,
  type SpellCreatedHeldObjectActiveEffect,
  type SpellCreatedHeldObjectState,
  type SelfTransformationModeEffectPayload,
  type SpellActiveEffectPostDamageRider,
  type SpellConditionCountedRepeatSave,
  type SpellFailedSaveConditionChoiceEffect,
  type SaveGatedConditionSpellEffect,
  type SpellFailedSaveConditionEffect,
  type SpellFailedSavePostDamageRider,
  type SpellSelectedFailedSaveConditionEffect,
  type SpellLightEmissionPostDamageRider,
  type SpellPostDamageRider,
  type SpellPostDamageRiderExpiration,
  type SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import {
  magicSuppressionOngoingSpellEffectKeys,
  isTrackedOngoingSpellLightEmitter,
  ongoingSpellEffectRefForEmitter,
  ongoingSpellEffectRefKey,
} from "./magic-suppression-ongoing-effect.ts";
import {
  CREATURE_REVEAL_EMISSION_FACTS,
  CREATURE_REVEAL_EMISSION_RADIUS_FEET,
  SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS,
  SPELL_CREATED_HELD_OBJECT_MELEE_REACH_FEET,
  STAGED_SAVE_CONDITION_AUTHORED_FACTS,
} from "./domain-constants.ts";
import {
  battleCreatureWithSpellCreatedHeldObjectHand,
  spellCreatedHeldObjectFreeHand,
} from "./spell-created-held-object.ts";
import {
  battleCreatureWithSpellActiveEffects,
  battleCreatureWithoutSpellCreatedHeldObjectHand,
} from "../active-effect/lifecycle.ts";
import {
  boundPersistentAreaSaveCompositeEffect,
  boundPersistentAreaSaveConditionEscapeEffect,
  magicalDarknessPointOriginRadiusFeet,
  persistentAreaTraitRadiusFeet,
} from "./persistent-spell-area-binding.ts";
import { spellProcedureBoundToActiveEffect } from "./spell-active-effect-binding.ts";
import {
  spellAttackRidersIncludeCreatureRevealPair,
  spellProcedureBoundToOccurrenceSource,
} from "./spell-active-effect-binding.ts";
import {
  endOfNextTurnExpiration,
  END_OF_NEXT_TURN_DURING_TURN,
} from "./spell-end-target-state.ts";

export const FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND = 60;

export type SelectFailedSaveConditionEffectResult =
  | {
      readonly tag: "selected";
      readonly effect: SpellSelectedFailedSaveConditionEffect;
    }
  | {
      readonly tag: "needsConditionChoice";
      readonly effect: SpellFailedSaveConditionChoiceEffect;
    }
  | { readonly tag: "invalidConditionChoice"; readonly message: string };

export function selectFailedSaveConditionEffect(
  effect: SaveGatedConditionSpellEffect,
  conditionChoice: SpellSelectedFailedSaveConditionEffect["condition"] | null,
): SelectFailedSaveConditionEffectResult {
  if (effect.kind === "fixed") {
    return {
      tag: "selected",
      effect: selectedConditionEffect(effect, effect.condition),
    };
  }
  if (effect.kind === "dropHeldAndDashAway") {
    return {
      tag: "selected",
      effect: {
        ...selectedEndTurnSaveConditionEffect(effect, effect.condition),
        dashesAway: true,
      },
    };
  }
  if (conditionChoice === null) {
    return { tag: "needsConditionChoice", effect };
  }
  return effect.choices.includes(conditionChoice)
    ? {
        tag: "selected",
        effect: selectedConditionEffect(effect, conditionChoice),
      }
    : {
        tag: "invalidConditionChoice",
        message: "Condition choice is not available for this spell.",
      };
}

function selectedConditionEffect(
  effect: SpellFailedSaveConditionEffect,
  condition: SpellSelectedFailedSaveConditionEffect["condition"],
): SpellSelectedFailedSaveConditionEffect {
  return effect.repeatSave === null
    ? {
        condition,
        expiresAt: effect.expiresAt,
        escape: effect.escape,
        turnStartDamage: effect.turnStartDamage,
        repeatSave: null,
        ...(effect.kind === "fixed"
          ? optionalProperty("transport", effect.transport)
          : {}),
      }
    : selectedEndTurnSaveConditionEffect(effect, condition);
}

function selectedEndTurnSaveConditionEffect(
  effect: Pick<SpellFailedSaveConditionEffect, "expiresAt"> & {
    readonly repeatSave: NonNullable<
      SpellSelectedFailedSaveConditionEffect["repeatSave"]
    >;
  },
  condition: SpellSelectedFailedSaveConditionEffect["condition"],
): SpellSelectedFailedSaveConditionEffect {
  return {
    condition,
    expiresAt: effect.expiresAt,
    escape: null,
    turnStartDamage: null,
    repeatSave: effect.repeatSave,
  };
}
export const MOVABLE_LIGHT_DIM_LIGHT_RADIUS_FEET = movementFeet(10);
export const PERCEPTION_LIGHTLY_OBSCURED_ROLL_MODE = "disadvantage" as const;
const CASTER_AREA_SPELL_ACTIVE_EFFECT_KINDS = [
  "persistentAreaSaveCondition",
  "persistentAreaTrait",
  "magicalDarknessPointOrigin",
  "persistentAreaSaveDamage",
  "areaMovementDistanceDamage",
  "persistentAreaSaveConditionEscape",
  "persistentAreaSaveComposite",
  "directionalPersistentArea",
] as const satisfies ReadonlyArray<BattleActiveEffect["kind"]>;
type CasterAreaSpellActiveEffectKind =
  (typeof CASTER_AREA_SPELL_ACTIVE_EFFECT_KINDS)[number];
type CasterAreaSpellActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: CasterAreaSpellActiveEffectKind }
>;
type CasterAreaSpellActiveEffectTemplate = Extract<
  BattleSourcedEffectOccurrenceTemplate,
  { readonly kind: CasterAreaSpellActiveEffectKind }
>;
type PersistentAreaSaveDamageEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "persistentAreaSaveDamage" }
>;
type SavedPersistentAreaSaveDamageEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly savedThisTurn: readonly CombatantId[] }
>;
type MovablePersistentAreaActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  {
    readonly lifecycle: "directedReposition";
  }
>;
type MovablePersistentAreaOccurrenceRef = Pick<
  MovablePersistentAreaActiveEffect,
  "areaId" | "effectRef" | "sourceCombatantId"
>;
type StationaryPersistentAreaSaveDamageActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "stationary" }
>;
type TranslatingPersistentAreaSaveDamageActiveEffect = Extract<
  PersistentAreaSaveDamageEffect,
  { readonly lifecycle: "sourceTurnTranslation" }
>;
type SingleSaveAreaActiveEffect =
  | SavedPersistentAreaSaveDamageEffect
  | Extract<
      BattleActiveEffect,
      {
        readonly kind:
          | "persistentAreaSaveComposite"
          | "persistentAreaSaveConditionEscape";
      }
    >;
type SingleSaveAreaHazardActiveEffect = SingleSaveAreaActiveEffect;
type MovableLightActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "movableLightManifestation" }
>;
type MovableLightEffectShape =
  | Pick<
      Extract<MovableLightActiveEffect, { readonly form: "separateLights" }>,
      "form" | "lights"
    >
  | Pick<
      Extract<
        MovableLightActiveEffect,
        { readonly form: "combinedMediumForm" }
      >,
      "form" | "light"
    >;

type SpellLightEmitterTargetAttachment = Extract<
  BattleLightEmitterAttachment,
  { readonly kind: "combatant" | "object" }
>;

export type SaveGatedAttackRollAdvantageInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "saveGatedAttackRollAdvantage" }
>;

export function saveGatedAttackRollAdvantageInvocationIsVisibilityGrantingArea(
  invocation: Pick<SaveGatedAttackRollAdvantageInvocation, "effect">,
): boolean {
  return invocation.effect.kind === "saveGatedTargetProjection";
}

export function activeFallingCreatureMitigationDescentRateCapFeetPerRound(
  combatant: BattleCreatureState,
): typeof FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND | null {
  return fallIsSlowedBySpell(combatant)
    ? FALLING_CREATURE_MITIGATION_DESCENT_RATE_CAP_FEET_PER_ROUND
    : null;
}

export function fallingCreatureMitigationLandingCleanupForCombatant(
  combatant: BattleCreatureState,
):
  | { readonly tag: "mitigated"; readonly combatant: BattleCreatureState }
  | { readonly tag: "unmitigated"; readonly combatant: BattleCreatureState } {
  const activeEffects = combatant.activeEffects.filter(
    (effect) => effect.kind !== "fallingCreatureMitigationReaction",
  );
  if (activeEffects.length === combatant.activeEffects.length) {
    return { tag: "unmitigated", combatant };
  }
  return {
    tag: "mitigated",
    combatant: battleCreatureWithSpellActiveEffects(combatant, activeEffects),
  };
}

// Spell damage the target takes when its next turn ends (Acid Arrow's hit,
// Vitriolic Sphere's failed save), cast on the current turn.
function spellTurnEndDamageEffect({
  state,
  targetId,
  ...source
}: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
} & Pick<
  Extract<BattleActiveEffect, { readonly kind: "spellTurnEndDamage" }>,
  "sourceProcedureRef" | "sourceCombatantId" | "damage"
>) {
  return {
    kind: "spellTurnEndDamage" as const,
    ...source,
    castOn: currentTurnAnchor(state),
    expiresAt: endOfNextTurnExpiration(
      state,
      targetId,
      END_OF_NEXT_TURN_DURING_TURN,
    ),
  };
}

export function applyCreatureSpellAttackHitEffects(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleState {
  if (invocation.procedure !== "spellAttackDamage") {
    return state;
  }
  if (
    invocation.postDamageRiders.length === 0 &&
    invocation.laterDamage === null
  ) {
    return state;
  }
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the admitted spell-attack target is resolved from the combatant map and remains present through post-damage active-effect application. */
  if (target == null) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  const laterDamageApplication = (() => {
    if (invocation.laterDamage === null) {
      return {
        state,
        target,
        effects: target.activeEffects,
      };
    }
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: spellTurnEndDamageEffect({
        state,
        targetId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
        damage: invocation.laterDamage,
      }),
    });
    return {
      state: {
        ...state,
        combatants: new Map(state.combatants).set(targetId, allocation.owner),
      },
      target: allocation.owner,
      effects: [...allocation.owner.activeEffects, allocation.effect],
    };
  })();
  const riderApplication = invocation.postDamageRiders
    .filter(isSpellActiveEffectPostDamageRider)
    .filter(
      (rider) =>
        rider.kind !== "condition" ||
        !conditionApplicationPreventedByConditionImmunity(
          state,
          target,
          rider.condition,
        ),
    )
    .reduce<
      typeof laterDamageApplication & {
        readonly revealEffectRef: BattleEffectExecutionRef | undefined;
      }
    >(
      (application, rider) => {
        const effects = application.effects;
        const replacedEffects = effects.filter((effect) =>
          spellPostDamageRiderReplacesActiveEffect(
            rider,
            effect,
            invocation.sourceProcedureRef,
            actorId,
          ),
        );
        const applied = spellPostDamageRiderActiveEffect({
          state: application.state,
          actorId,
          target: application.target,
          sourceProcedureRef: invocation.sourceProcedureRef,
          spellCombiningKey: invocation.spellCombiningKey,
          rider,
        });
        return {
          state: applied.state,
          target: applied.target,
          revealEffectRef:
            applied.effect.kind === "invisibleBenefitDenied"
              ? applied.effect.effectRef
              : application.revealEffectRef,
          effects: [
            ...effects.filter((effect) => !replacedEffects.includes(effect)),
            applied.effect,
          ],
        };
      },
      {
        ...laterDamageApplication,
        effects: laterDamageApplication.effects,
        revealEffectRef: undefined,
      },
    );

  return applySpellLightEmitterEffects(
    {
      ...riderApplication.state,
      combatants: new Map(riderApplication.state.combatants).set(
        targetId,
        battleCreatureWithSpellActiveEffects(
          riderApplication.target,
          riderApplication.effects,
        ),
      ),
    },
    actorId,
    { kind: "combatant", combatantId: targetId },
    invocation,
    riderApplication.revealEffectRef,
  );
}

/** The light a creature's spell effect sheds around it as it moves, if any. */
function carriedIlluminationEmitters(
  combatantId: CombatantId,
  effect: BattleActiveEffect,
): readonly BattleLightEmitter[] {
  const carried = carriedIllumination(effect);
  return carried === null
    ? []
    : [
        {
          kind: "spellLightEmitter",
          sourceProcedureRef: carried.effect.sourceProcedureRef,
          sourceCombatantId: carried.effect.sourceCombatantId,
          attachment: { kind: "combatant", combatantId },
          emission: {
            kind: "brightAndDim",
            brightRadiusFeet: carried.light.brightRadiusFeet,
            dimAdditionalFeet: carried.light.dimAdditionalFeet,
          },
          opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
          expiresAt: carried.effect.expiresAt,
        },
      ];
}

function carriedIllumination(effect: BattleActiveEffect) {
  if (effect.kind === "heldLight") return { effect, light: effect };
  if (effect.kind === "meleeHitRetaliatoryDamage")
    return { effect, light: effect.light };
  return effect.kind === "spellCreatedHeldObject" &&
    effect.objectState.kind === "held"
    ? { effect, light: effect.light }
    : null;
}

export function battleLightEmitters(
  state: BattleState,
): readonly BattleLightEmitter[] {
  const suppressedEffectKeys = magicSuppressionOngoingSpellEffectKeys(state);
  const outlineLightEmitters = [...state.combatants.values()].flatMap(
    (combatant): readonly BattleLightEmitter[] =>
      combatant.activeEffects.flatMap(
        (effect): readonly BattleLightEmitter[] =>
          effect.kind === "saveGatedTargetProjection"
            ? boundCombatantIlluminationLightEmitter(
                state,
                combatant.combatantId,
                effect,
              )
            : effect.kind === "afterHitDamageAndIllumination"
              ? boundCombatantIlluminationLightEmitter(
                  state,
                  combatant.combatantId,
                  effect,
                )
              : effect.kind === "paladinSacredWeapon"
                ? paladinSacredWeaponLightEmitters(combatant, effect)
                : effect.kind === "movableLightManifestation"
                  ? movableLightFromEffect(effect).map((light) => ({
                      kind: "spellLightEmitter" as const,
                      sourceProcedureRef: effect.sourceProcedureRef,
                      sourceCombatantId: effect.sourceCombatantId,
                      attachment: {
                        kind: "movableLight" as const,
                        lightId: light.lightId,
                        positionId: light.positionId,
                        form: effect.form,
                      },
                      emission: {
                        kind: "dim" as const,
                        radiusFeet: MOVABLE_LIGHT_DIM_LIGHT_RADIUS_FEET,
                      },
                      opaqueCoverInteraction: {
                        kind: "doesNotBlockEmission" as const,
                      },
                      expiresAt: effect.expiresAt,
                    }))
                  : carriedIlluminationEmitters(combatant.combatantId, effect),
      ),
  );
  const storedEmitters =
    suppressedEffectKeys.size === 0
      ? state.lightEmitters
      : state.lightEmitters.filter(
          (emitter) =>
            !(
              isTrackedOngoingSpellLightEmitter(emitter) &&
              suppressedEffectKeys.has(
                ongoingSpellEffectRefKey(
                  ongoingSpellEffectRefForEmitter(emitter),
                ),
              )
            ),
        );
  return [
    ...storedEmitters.map(projectStoredLightEmitter),
    ...outlineLightEmitters,
    ...state.objectOutlines.flatMap((outline) =>
      boundObjectIlluminationLightEmitter(state, outline),
    ),
  ].filter((emitter) => !emitterIsAwayFromBattlefield(state, emitter));
}

// A light that a creature off the battlefield sheds or carries is with it.
function emitterIsAwayFromBattlefield(
  state: BattleState,
  emitter: BattleLightEmitter,
): boolean {
  if (!("attachment" in emitter)) return false;
  const { attachment } = emitter;
  return (
    attachment.kind === "combatant" &&
    combatantIsAwayFromBattlefield(state.combatants.get(attachment.combatantId))
  );
}

function projectStoredLightEmitter(
  emitter: BattleStoredLightEmitter,
): BattleLightEmitter {
  if (emitter.kind === "spellLightEmitter") {
    const { effectRef, revealEffectRef, ...projection } = emitter;
    void effectRef;
    void revealEffectRef;
    return projection;
  }
  const { effectRef, ...projection } = emitter;
  void effectRef;
  return projection;
}

export function battleLightEmitterProjection(
  emitter: BattleLightEmitter,
  fact: BattleLightEmitterProjectionFact,
): BattleLightEmitterProjection | null {
  if (!lightEmitterMatchesTarget(emitter, fact)) {
    return null;
  }
  if (lightEmitterOpaqueCoverBlocksEmission(emitter, fact)) {
    return null;
  }
  const illumination = illuminationFromEmissionAtDistance(
    emitter.emission,
    fact.distanceFeet,
  );
  return illumination === "darkness" ? null : { emitter, illumination };
}

export function battleIlluminationFromLightEmitters(
  emitters: readonly BattleLightEmitter[],
  facts: readonly BattleLightEmitterProjectionFact[],
): BattleIllumination {
  const projections = emitters.flatMap((emitter) =>
    facts.flatMap((fact) => {
      const projection = battleLightEmitterProjection(emitter, fact);
      return projection === null ? [] : [projection];
    }),
  );
  if (
    projections.some((projection) => projection.illumination === "brightLight")
  ) {
    return "brightLight";
  }
  return projections.some(
    (projection) => projection.illumination === "dimLight",
  )
    ? "dimLight"
    : "darkness";
}

export function battleMagicalDarknessSightObscurement(
  zone: BattleMagicalDarknessZone,
  fact: BattleMagicalDarknessSightProjectionFact,
  observer: BattleSightObserver = { kind: "ordinarySight" },
): Extract<BattleSightObscurement, "heavilyObscured"> | null {
  if (zone.area.areaId !== fact.areaId) {
    return null;
  }
  return Match.value(observer).pipe(
    Match.when({ kind: "ordinarySight" }, () => "heavilyObscured" as const),
    Match.when({ kind: "darkvision" }, () => "heavilyObscured" as const),
    Match.exhaustive,
  );
}

export function battleMagicalDarknessNonmagicalLightIllumination(
  zone: BattleMagicalDarknessZone,
  fact: BattleMagicalDarknessNonmagicalLightProjectionFact,
): Extract<BattleIllumination, "darkness"> | null {
  return zone.area.areaId === fact.areaId ? "darkness" : null;
}

export function battlePerceptionRollModeForSight(
  illumination: BattleIllumination,
  observer: BattleSightObserver = { kind: "ordinarySight" },
): BattleLightlyObscuredPerceptionRollMode | undefined {
  return battlePerceptionRollModeForObscurement(
    battleSightObscurement(illumination, observer),
  );
}

export function battlePerceptionRollModeForObscurement(
  obscurement: BattleSightObscurement,
): BattleLightlyObscuredPerceptionRollMode | undefined {
  return Match.value(obscurement).pipe(
    Match.when("unobscured", () => undefined),
    Match.when("lightlyObscured", () => PERCEPTION_LIGHTLY_OBSCURED_ROLL_MODE),
    Match.when("heavilyObscured", () => undefined),
    Match.exhaustive,
  );
}

export function spellCreatedHeldObjectEffectsForActor(
  combatant: BattleCreatureState | undefined,
): readonly SpellCreatedHeldObjectActiveEffect[] {
  return (
    combatant?.activeEffects.filter(
      (effect): effect is SpellCreatedHeldObjectActiveEffect =>
        effect.kind === "spellCreatedHeldObject" &&
        activeEffectHasSourceCombatant(effect, combatant.combatantId),
    ) ?? []
  );
}

export function applySpellCreatedHeldObjectEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly activeEffect: SpellCreatedHeldObjectActiveEffect;
  readonly sourceExecution: SpellCreatedHeldObjectSpellProcedureExecution;
}):
  | { readonly tag: "updated"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string } {
  const actor = input.state.combatants.get(input.actorId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (actor === undefined) {
    return {
      tag: "invalid",
      message: "Spell-created held object actor is not in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const freeHand = spellCreatedHeldObjectFreeHand(input.state, input.actorId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (freeHand === undefined) {
    return {
      tag: "invalid",
      message: "Spell-created held object requires a free hand.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const activeEffects = [...actor.activeEffects, input.activeEffect];
  const nextActor = battleCreatureWithSpellCreatedHeldObjectHand(
    {
      ...actor,
      activeEffects,
    },
    freeHand,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (nextActor.origin.kind !== "character") {
    return {
      tag: "invalid",
      message: "Spell-created held object execution owner is not a character.",
    };
  }
  /* v8 ignore stop -- @preserve */
  const dynamicExecution =
    characterExecutionWithSpellCreatedHeldObjectProcedures(
      nextActor.origin.execution,
      [
        {
          spellRuleFacts: input.sourceExecution.spellRuleFacts,
          access: {
            tag: "spellEffect",
            sourceCombatantId: input.activeEffect.sourceCombatantId,
          },
          resource: { tag: "none" },
          procedure: "spellCreatedHeldObjectAttack",
          targeting: { kind: "singleCombatant" },
          damage: input.activeEffect.attack.damage,
          rangeFeet: SPELL_CREATED_HELD_OBJECT_MELEE_REACH_FEET,
          attackKind: input.activeEffect.attack.attackKind,
          attackBonus: input.activeEffect.attack.attackBonus,
          sourceEffectRef: input.activeEffect.effectRef,
          sourceHeldObjectProcedureRef: input.activeEffect.sourceProcedureRef,
        },
        {
          spellRuleFacts: input.sourceExecution.spellRuleFacts,
          access: {
            tag: "spellEffect",
            sourceCombatantId: input.activeEffect.sourceCombatantId,
          },
          resource: { tag: "none" },
          procedure: "spellCreatedHeldObjectReEvoke",
          actionCost: "bonusAction",
          sourceEffectRef: input.activeEffect.effectRef,
          sourceHeldObjectProcedureRef: input.activeEffect.sourceProcedureRef,
        },
      ],
    );
  return {
    tag: "updated",
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(input.actorId, {
        ...nextActor,
        origin: { ...nextActor.origin, execution: dynamicExecution },
      }),
    },
  };
}

type SetSpellCreatedHeldObjectStateForActorInput = {
  readonly state: BattleState;
  readonly actor: BattleCreatureState;
  readonly effect: SpellCreatedHeldObjectActiveEffect;
  readonly objectState: SpellCreatedHeldObjectState;
};

function setSpellCreatedHeldObjectStateForActor(
  input: SetSpellCreatedHeldObjectStateForActorInput & {
    readonly objectState: Extract<
      SpellCreatedHeldObjectState,
      { readonly kind: "notHeld" }
    >;
  },
): { readonly tag: "updated"; readonly state: BattleState };
function setSpellCreatedHeldObjectStateForActor(
  input: SetSpellCreatedHeldObjectStateForActorInput,
):
  | { readonly tag: "updated"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string };
function setSpellCreatedHeldObjectStateForActor(
  input: SetSpellCreatedHeldObjectStateForActorInput,
):
  | { readonly tag: "updated"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string } {
  const activeEffects = input.actor.activeEffects.map((effect) =>
    effect === input.effect
      ? { ...input.effect, objectState: input.objectState }
      : effect,
  );
  const nextActor =
    input.objectState.kind === "held"
      ? spellCreatedHeldObjectHeldActor({
          state: input.state,
          actor: { ...input.actor, activeEffects },
          actorId: input.actor.combatantId,
        })
      : {
          tag: "updated" as const,
          actor: battleCreatureWithoutSpellCreatedHeldObjectHand({
            ...input.actor,
            activeEffects,
          }),
        };
  if (nextActor.tag === "invalid") {
    return nextActor;
  }
  return {
    tag: "updated",
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(
        input.actor.combatantId,
        nextActor.actor,
      ),
    },
  };
}

export function setSpellCreatedHeldObjectState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly effect: SpellCreatedHeldObjectActiveEffect;
  readonly objectState: SpellCreatedHeldObjectState;
}):
  | { readonly tag: "updated"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string } {
  const actor = input.state.combatants.get(input.actorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: held-object procedures pass the actor that supplied the selected active effect, so it remains present for this synchronous transition. */
  if (actor === undefined) {
    return {
      tag: "invalid",
      message: "Spell-created held object actor is not in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return setSpellCreatedHeldObjectStateForActor({ ...input, actor });
}

export function releaseSpellCreatedHeldObjectState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly effectRef: BattleEffectExecutionRef;
}):
  | { readonly tag: "updated"; readonly state: BattleState }
  | { readonly tag: "invalid"; readonly message: string } {
  const actor = input.state.combatants.get(input.actorId);
  const effect = spellCreatedHeldObjectEffectsForActor(actor).find(
    (candidate) =>
      candidate.effectRef === input.effectRef &&
      activeEffectHasSourceCombatant(candidate, input.actorId),
  );
  if (actor === undefined || effect?.objectState.kind !== "held") {
    return {
      tag: "invalid",
      message: "Spell-created held object is no longer held by this actor.",
    };
  }
  return setSpellCreatedHeldObjectStateForActor({
    state: input.state,
    actor,
    effect,
    objectState: { kind: "notHeld" },
  });
}

function spellCreatedHeldObjectHeldActor(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly actor: BattleCreatureState;
}):
  | { readonly tag: "updated"; readonly actor: BattleCreatureState }
  | { readonly tag: "invalid"; readonly message: string } {
  const freeHand = spellCreatedHeldObjectFreeHand(input.state, input.actorId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (freeHand === undefined) {
    return {
      tag: "invalid",
      message: "Spell-created held object requires a free hand.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "updated",
    actor: battleCreatureWithSpellCreatedHeldObjectHand(input.actor, freeHand),
  };
}

function lightEmitterMatchesTarget(
  emitter: BattleLightEmitterMechanicalFacts,
  target: BattleLightEmitterAttachment,
): boolean {
  return Match.value(emitter).pipe(
    Match.when({ kind: "spellLightEmitter" }, (spellEmitter) =>
      lightEmitterAttachmentMatchesTarget(spellEmitter.attachment, target),
    ),
    Match.when({ kind: "unitFeatureLightEmitter" }, (unitFeatureEmitter) =>
      lightEmitterAttachmentMatchesTarget(
        unitFeatureEmitter.attachment,
        target,
      ),
    ),
    Match.when(
      { kind: "objectInvisibleRevealLightEmitter" },
      (objectEmitter) =>
        target.kind === "object" && objectEmitter.objectId === target.objectId,
    ),
    Match.exhaustive,
  );
}

function lightEmitterAttachmentMatchesTarget(
  attachment: BattleLightEmitterAttachment,
  target: BattleLightEmitterAttachment,
): boolean {
  return Match.value(attachment).pipe(
    Match.when(
      { kind: "combatant" },
      (combatantAttachment) =>
        target.kind === "combatant" &&
        combatantAttachment.combatantId === target.combatantId,
    ),
    Match.when(
      { kind: "object" },
      (objectAttachment) =>
        target.kind === "object" &&
        objectAttachment.objectId === target.objectId,
    ),
    Match.when(
      { kind: "movableLight" },
      (lightAttachment) =>
        target.kind === "movableLight" &&
        lightAttachment.lightId === target.lightId &&
        lightAttachment.positionId === target.positionId &&
        lightAttachment.form === target.form,
    ),
    Match.when(
      { kind: "area" },
      (areaAttachment) =>
        target.kind === "area" && areaAttachment.areaId === target.areaId,
    ),
    Match.exhaustive,
  );
}

function lightEmitterOpaqueCoverBlocksEmission(
  emitter: BattleLightEmitterMechanicalFacts,
  fact: BattleLightEmitterProjectionFact,
): boolean {
  return (
    fact.kind === "object" &&
    fact.opaqueCover &&
    emitter.kind === "spellLightEmitter" &&
    emitter.opaqueCoverInteraction.kind === "blocksEmission"
  );
}

function illuminationFromEmissionAtDistance(
  emission: BattleLightEmitter["emission"],
  distanceFeet: number,
): BattleIllumination {
  return Match.value(emission).pipe(
    Match.when({ kind: "dim" }, (dim) =>
      distanceFeet <= dim.radiusFeet ? "dimLight" : "darkness",
    ),
    Match.when({ kind: "bright" }, (bright) =>
      distanceFeet <= bright.radiusFeet ? "brightLight" : "darkness",
    ),
    Match.when({ kind: "brightAndDim" }, (brightAndDim) =>
      distanceFeet <= brightAndDim.brightRadiusFeet
        ? "brightLight"
        : distanceFeet <=
            brightAndDim.brightRadiusFeet + brightAndDim.dimAdditionalFeet
          ? "dimLight"
          : "darkness",
    ),
    Match.exhaustive,
  );
}

type BoundIlluminationActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind:
      | "saveGatedTargetProjection"
      | "afterHitDamageAndIllumination";
  }
>;

function boundCombatantIlluminationLightEmitter(
  state: BattleState,
  combatantId: CombatantId,
  effect: BoundIlluminationActiveEffect,
): readonly BattleLightEmitter[] {
  const procedure = spellProcedureBoundToOccurrenceSource(state, effect);
  const illumination = Match.value(effect).pipe(
    Match.when({ kind: "saveGatedTargetProjection" }, () =>
      procedure.procedure === "saveGatedAttackRollAdvantage"
        ? procedure.illumination
        : null,
    ),
    Match.when({ kind: "afterHitDamageAndIllumination" }, () =>
      procedure.procedure === "afterHitDamageAndIllumination"
        ? procedure.illumination
        : null,
    ),
    Match.exhaustive,
  );
  return illumination === null
    ? []
    : [
        projectBoundIlluminationLightEmitter({
          sourceProcedureRef: effect.sourceProcedureRef,
          sourceCombatantId: effect.sourceCombatantId,
          attachment: { kind: "combatant", combatantId },
          illumination,
          expiresAt: effect.expiresAt,
        }),
      ];
}

function paladinSacredWeaponLightEmitters(
  combatant: BattleCreatureState,
  effect: Extract<BattleActiveEffect, { readonly kind: "paladinSacredWeapon" }>,
): readonly BattleLightEmitter[] {
  if (combatant.origin.kind !== "character") {
    return [];
  }
  const procedure = characterUnitProcedure(
    combatant.origin.execution,
    effect.sourceProcedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  const execution =
    procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "paladinSacredWeapon"
      ? procedure.execution
      : undefined;
  return execution === undefined
    ? []
    : [
        {
          kind: "unitFeatureLightEmitter",
          sourceProcedureRef: effect.sourceProcedureRef,
          sourceCombatantId: effect.sourceCombatantId,
          attachment: {
            kind: "combatant",
            combatantId: combatant.combatantId,
          },
          emission: {
            kind: "brightAndDim",
            brightRadiusFeet: execution.sacredWeapon.light.brightRadiusFeet,
            dimAdditionalFeet: execution.sacredWeapon.light.dimAdditionalFeet,
          },
          opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
          expiresAt: effect.expiresAt,
        },
      ];
}

function boundObjectIlluminationLightEmitter(
  state: BattleState,
  outline: BattleObjectOutline,
): readonly BattleLightEmitter[] {
  const procedure = spellProcedureBoundToOccurrenceSource(state, outline);
  return procedure.procedure !== "saveGatedAttackRollAdvantage"
    ? []
    : [
        projectBoundIlluminationLightEmitter({
          sourceProcedureRef: outline.sourceProcedureRef,
          sourceCombatantId: outline.sourceCombatantId,
          attachment: { kind: "object", objectId: outline.objectId },
          illumination: procedure.illumination,
          expiresAt: outline.expiresAt,
        }),
      ];
}

function projectBoundIlluminationLightEmitter(input: {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly attachment: SpellLightEmitterTargetAttachment;
  readonly illumination: BattleIlluminationEmissionFacts;
  readonly expiresAt: BattleActiveEffectExpiration;
}): BattleLightEmitter {
  return {
    kind: "spellLightEmitter",
    sourceProcedureRef: input.sourceProcedureRef,
    sourceCombatantId: input.sourceCombatantId,
    attachment: input.attachment,
    emission: Match.value(input.illumination.emission).pipe(
      Match.when({ kind: "dim" }, (emission) => ({
        kind: emission.kind,
        radiusFeet: emission.radiusFeet,
      })),
      Match.when({ kind: "bright" }, (emission) => ({
        kind: emission.kind,
        radiusFeet: emission.radiusFeet,
      })),
      Match.when({ kind: "brightAndDim" }, (emission) => ({
        kind: emission.kind,
        brightRadiusFeet: emission.brightRadiusFeet,
        dimAdditionalFeet: emission.dimAdditionalFeet,
      })),
      Match.exhaustive,
    ),
    opaqueCoverInteraction: Match.value(
      input.illumination.opaqueCoverInteraction,
    ).pipe(
      Match.when({ kind: "blocksEmission" }, (interaction) => ({
        kind: interaction.kind,
      })),
      Match.when({ kind: "doesNotBlockEmission" }, (interaction) => ({
        kind: interaction.kind,
      })),
      Match.exhaustive,
    ),
    expiresAt: input.expiresAt,
  };
}

export function battleObscurementZones(
  state: BattleState,
): readonly BattleObscurementZone[] {
  return [...state.combatants.values()].flatMap(
    (combatant): readonly BattleObscurementZone[] =>
      combatant.activeEffects.flatMap(
        (effect): readonly BattleObscurementZone[] => {
          const directZone = directSpellObscurementZone(state, effect);
          return directZone.length > 0
            ? directZone
            : saveGatedSpellObscurementZone(state, effect);
        },
      ),
  );
}

function directSpellObscurementZone(
  state: BattleState,
  effect: BattleActiveEffect,
): readonly BattleObscurementZone[] {
  if (effect.kind === "persistentAreaTrait") {
    const radiusFeet = persistentAreaTraitRadiusFeet(state, effect);
    return radiusFeet === undefined
      ? []
      : [
          {
            kind: "spellObscurementZone",
            sourceProcedureRef: effect.sourceProcedureRef,
            sourceCombatantId: effect.sourceCombatantId,
            obscurement: "heavilyObscured",
            area: {
              kind: "pointOriginSphere",
              areaId: effect.areaId,
              radiusFeet,
            },
            expiresAt: effect.expiresAt,
          },
        ];
  }
  if (effect.kind !== "magicalDarknessPointOrigin") return [];
  const radiusFeet = magicalDarknessPointOriginRadiusFeet(state, effect);
  return radiusFeet === undefined
    ? []
    : [
        {
          kind: "spellMagicalDarknessZone",
          sourceProcedureRef: effect.sourceProcedureRef,
          sourceCombatantId: effect.sourceCombatantId,
          area: {
            kind: "pointOriginSphere",
            areaId: effect.areaId,
            radiusFeet,
          },
          expiresAt: effect.expiresAt,
        },
      ];
}

function saveGatedSpellObscurementZone(
  state: BattleState,
  effect: BattleActiveEffect,
): readonly BattleObscurementZone[] {
  if (effect.kind === "persistentAreaSaveConditionEscape") {
    const boundEffect = boundPersistentAreaSaveConditionEscapeEffect(
      state,
      effect,
    );
    return boundEffect === undefined
      ? []
      : [
          {
            kind: "spellObscurementZone",
            sourceProcedureRef: effect.sourceProcedureRef,
            sourceCombatantId: effect.sourceCombatantId,
            obscurement: "lightlyObscured",
            area: {
              kind: "pointOriginCube",
              areaId: effect.areaId,
              sideFeet: boundEffect.sideFeet,
            },
            expiresAt: effect.expiresAt,
          },
        ];
  }
  if (effect.kind === "persistentAreaSaveComposite") {
    const boundEffect = boundPersistentAreaSaveCompositeEffect(state, effect);
    return boundEffect === undefined
      ? []
      : [
          {
            kind: "spellObscurementZone",
            sourceProcedureRef: effect.sourceProcedureRef,
            sourceCombatantId: effect.sourceCombatantId,
            obscurement: "heavilyObscured",
            area: { ...boundEffect.targeting, areaId: effect.areaId },
            expiresAt: effect.expiresAt,
          },
        ];
  }
  return effect.kind === "persistentAreaSaveDamage"
    ? persistentAreaSaveDamageObscurementZone(state, effect)
    : [];
}

function persistentAreaSaveDamageObscurementZone(
  state: BattleState,
  effect: PersistentAreaSaveDamageEffect,
): readonly BattleObscurementZone[] {
  const procedure = spellProcedureBoundToActiveEffect(state, effect);
  if (procedure.procedure !== "persistentAreaSaveDamage") {
    return [];
  }
  const obscuredArea =
    procedure.lifecycle.kind === "stationary" &&
    procedure.targeting.kind === "pointOriginSphere"
      ? {
          obscurement: "lightlyObscured" as const,
          radiusFeet: procedure.targeting.radiusFeet,
        }
      : procedure.lifecycle.kind === "sourceTurnTranslation" &&
          procedure.targeting.kind === "pointOriginSphere"
        ? {
            obscurement: "heavilyObscured" as const,
            radiusFeet: procedure.targeting.radiusFeet,
          }
        : null;
  if (obscuredArea === null) return [];
  return [
    {
      kind: "spellObscurementZone",
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      obscurement: obscuredArea.obscurement,
      area: {
        kind: "pointOriginSphere",
        areaId: effect.areaId,
        radiusFeet: obscuredArea.radiusFeet,
      },
      expiresAt: effect.expiresAt,
    },
  ];
}

export function applySpellLightEmitterEffects(
  state: BattleState,
  actorId: CombatantId,
  attachment: SpellLightEmitterTargetAttachment,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "heldLightHurl" | "spellAttackDamage" }
  >,
  revealEffectRef?: BattleEffectExecutionRef,
): BattleState {
  if (invocation.procedure !== "spellAttackDamage") {
    return state;
  }
  const lightRiders = invocation.postDamageRiders.filter(
    isSpellLightEmissionPostDamageRider,
  );
  if (lightRiders.length === 0) {
    return state;
  }
  return lightRiders.reduce<BattleState>((currentState, rider) => {
    const owner = currentState.combatants.get(actorId);
    if (owner === undefined) {
      return currentState;
    }
    const allocation = allocateBattleStoredLightEmitterForCreature({
      owner,
      emitter: lightEmitterFromPostDamageRider(
        currentState,
        actorId,
        attachment,
        invocation,
        rider,
        revealEffectRef,
      ),
    });
    return {
      ...currentState,
      combatants: new Map(currentState.combatants).set(
        actorId,
        allocation.owner,
      ),
      lightEmitters: [
        ...currentState.lightEmitters.filter(
          (emitter) =>
            !(
              emitter.kind === "spellLightEmitter" &&
              emitter.sourceProcedureRef === invocation.sourceProcedureRef &&
              emitter.sourceCombatantId === actorId &&
              lightEmitterMatchesTarget(emitter, attachment)
            ),
        ),
        allocation.emitter,
      ],
    };
  }, state);
}

export function expireBattleLightEmitters(
  state: BattleState,
  shouldExpire: (emitter: BattleStoredLightEmitter) => boolean,
): BattleState {
  const lightEmitters = state.lightEmitters.filter(
    (emitter) => !shouldExpire(emitter),
  );
  return { ...state, lightEmitters };
}

export function tickDurationBattleLightEmitters(
  emitters: readonly BattleStoredLightEmitter[],
): readonly BattleStoredLightEmitter[] {
  return emitters.flatMap((emitter): readonly BattleStoredLightEmitter[] => {
    if (emitter.kind === "objectInvisibleRevealLightEmitter") {
      return [emitter];
    }
    if (
      emitter.revealEffectRef !== undefined ||
      emitter.expiresAt.kind !== "duration"
    ) {
      return [emitter];
    }
    const remainingTicks = Number(emitter.expiresAt.durationTicks) - 1;
    return remainingTicks <= 0
      ? []
      : [
          {
            ...emitter,
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(remainingTicks),
            },
          },
        ];
  });
}

export type MovableLightCastPlan = MovableLightEffectShape;
type MovableLightEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "movableLightManifestation" }
>;

export type MovableLightRepositionPlan =
  | {
      readonly kind: "replaceEffect";
      readonly effect: MovableLightEffect;
      readonly effectShape: MovableLightEffectShape;
    }
  | {
      readonly kind: "removeEffect";
      readonly effect: MovableLightEffect;
    };

export function applyMovableLightSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "movableLightManifestation";
      readonly operation: "create";
    }
  >,
  plan: MovableLightCastPlan,
): BattleState {
  const caster = state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: action-spell admission preserves its caster through movable-light manifestation cast application. */
  if (caster === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: caster,
    effect: {
      kind: "movableLightManifestation",
      sourceProcedureRef: invocation.sourceProcedureRef,
      sourceCombatantId: actorId,
      expiresAt: invocation.expiresAt,
      ...plan,
    },
  });
  const owner = allocation.owner;
  const activeEffect = allocation.effect;
  const effectOwner = {
    ...owner,
    activeEffects: [
      ...owner.activeEffects.filter(
        (effect) =>
          effect.kind !== "movableLightManifestation" ||
          !activeEffectSourceMatches(effect, activeEffect),
      ),
      activeEffect,
    ],
  };
  // Stat Block continuations derive from the owned live effect and retained
  // casting procedure, rather than adding Character execution bindings.
  if (owner.origin.kind === "statBlock") {
    return {
      ...state,
      combatants: new Map(state.combatants).set(actorId, effectOwner),
    };
  }
  const castingFacts = Match.value(invocation).pipe(
    Match.when({ access: { tag: "classCantrip" } }, (selected) => ({
      spellRuleFacts: selected.spellRuleFacts,
      access: selected.access,
      resource: { tag: "none" as const },
    })),
    Match.when({ access: { tag: "spellAccessCantrip" } }, (selected) => ({
      spellRuleFacts: selected.spellRuleFacts,
      access: selected.access,
      resource: { tag: "none" as const },
    })),
    Match.when({ access: { tag: "statBlockCantrip" } }, () => null),
    Match.exhaustive,
  );
  if (castingFacts === null) return state;
  const repositionExecution: RepositionMovableLightManifestationSpellProcedureExecution =
    {
      ...castingFacts,
      procedure: "movableLightManifestation",
      operation: "reposition",
      actionCost: "bonusAction",
      activeEffectRef: activeEffect.effectRef,
      sourceManifestationProcedureRef: activeEffect.sourceProcedureRef,
      maxMoveFeet: invocation.maxMoveFeet,
      rangeFeet: invocation.rangeFeet,
      spacingFeet: invocation.spacingFeet,
    };
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...effectOwner,
      origin: {
        ...owner.origin,
        execution: characterExecutionWithMovableLightReposition(
          owner.origin.execution,
          repositionExecution,
        ),
      },
    }),
  };
}

export function repositionMovableLightSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  plan: MovableLightRepositionPlan,
): BattleState {
  const caster = state.combatants.get(actorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the admitted movable-light manifestation reposition subject retains its caster while the active effect is replayed. */
  if (caster === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...state,
    combatants: new Map(state.combatants).set(actorId, {
      ...caster,
      activeEffects: caster.activeEffects.flatMap((effect) => {
        if (
          effect.kind !== "movableLightManifestation" ||
          effect.effectRef !== plan.effect.effectRef ||
          effect.sourceProcedureRef !== plan.effect.sourceProcedureRef ||
          effect.sourceCombatantId !== actorId ||
          plan.effect.sourceCombatantId !== actorId
        ) {
          return [effect];
        }
        return plan.kind === "removeEffect"
          ? []
          : [{ ...effect, ...plan.effectShape }];
      }),
    }),
  };
}

export function movableLightFromEffect(
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "movableLightManifestation" }
  >,
): readonly BattleMovableLight[] {
  return effect.form === "combinedMediumForm" ? [effect.light] : effect.lights;
}

function lightEmitterFromPostDamageRider(
  state: BattleState,
  actorId: CombatantId,
  attachment: SpellLightEmitterTargetAttachment,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spellAttackDamage" }
  >,
  rider: SpellLightEmissionPostDamageRider,
  revealEffectRef: BattleEffectExecutionRef | undefined,
): BattleStoredLightEmitterTemplate {
  const expiresAt = activeEffectExpirationForPostDamageRider(
    state,
    actorId,
    actorId,
    rider.expiresAt,
  );
  const base = {
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
  };
  if (
    rider.emission.kind === "dim" &&
    Number(rider.emission.radiusFeet) ===
      CREATURE_REVEAL_EMISSION_RADIUS_FEET &&
    expiresAt.kind === "endOfTurn" &&
    spellAttackRidersIncludeCreatureRevealPair(invocation.postDamageRiders)
  ) {
    if (attachment.kind === "object") {
      return {
        ...base,
        kind: "objectInvisibleRevealLightEmitter",
        objectId: attachment.objectId,
        emission: rider.emission,
        expiresAt,
      };
    }
    if (revealEffectRef !== undefined) {
      return {
        ...base,
        kind: "spellLightEmitter",
        attachment,
        ...CREATURE_REVEAL_EMISSION_FACTS,
        expiresAt,
        revealEffectRef,
      };
    }
  }
  return {
    ...base,
    kind: "spellLightEmitter",
    attachment,
    emission: rider.emission,
    opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
    expiresAt,
  };
}

function isSpellActiveEffectPostDamageRider(
  rider: SpellPostDamageRider,
): rider is SpellActiveEffectPostDamageRider {
  return rider.kind !== "lightEmission";
}

function isSpellLightEmissionPostDamageRider(
  rider: SpellPostDamageRider,
): rider is SpellLightEmissionPostDamageRider {
  return rider.kind === "lightEmission";
}

export type SelfTransformationModeActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "selfTransformation" }
>;

export function activeSelfTransformationModeEffect(
  combatant: BattleCreatureState | undefined,
  source?: {
    readonly sourceCombatantId: CombatantId;
  },
): SelfTransformationModeActiveEffect | undefined {
  return combatant?.activeEffects.find(
    (effect): effect is SelfTransformationModeActiveEffect =>
      effect.kind === "selfTransformation" &&
      (source === undefined ||
        activeEffectHasSourceCombatant(effect, source.sourceCombatantId)),
  );
}

export function battleCreatureCanBreatheUnderwater(
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    activeSelfTransformationModeEffect(combatant)?.mode === "aquaticAdaptation"
  );
}

export function activeSelfTransformationNaturalWeaponsEffect(
  combatant: BattleCreatureState | undefined,
):
  | Extract<
      SelfTransformationModeActiveEffect,
      { readonly mode: "naturalWeapons" }
    >
  | undefined {
  const effect = activeSelfTransformationModeEffect(combatant);
  return effect?.mode === "naturalWeapons" ? effect : undefined;
}

export function applySelfTransformationModeEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly modeEffect: SelfTransformationModeEffectPayload;
  readonly expiresAt: SelfTransformationModeActiveEffect["expiresAt"];
  readonly effectRef: BattleEffectExecutionRef;
}): BattleState {
  const actor = input.state.combatants.get(input.actorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the selected self-transformation target is admitted from the combatant map and retained through effect application. */
  if (actor === undefined) {
    return input.state;
  }
  /* v8 ignore stop -- @preserve */
  const activeEffects = [
    ...actor.activeEffects.filter(
      (effect) =>
        !(
          effect.kind === "selfTransformation" &&
          activeEffectSourceMatches(effect, input)
        ),
    ),
    {
      kind: "selfTransformation" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.sourceCombatantId,
      effectRef: input.effectRef,
      ...input.modeEffect,
      expiresAt: input.expiresAt,
    },
  ];
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.actorId,
      battleCreatureWithSpellActiveEffects(actor, activeEffects),
    ),
  };
}

type FailedSaveActiveEffectRider = Extract<
  SpellFailedSavePostDamageRider,
  {
    readonly kind:
      | "nextAttackRollByTarget"
      | "attackAndAbilityCheckRollModeEndTurnSave";
  }
>;

function isFailedSaveActiveEffectRider(
  rider: SpellFailedSavePostDamageRider,
): rider is FailedSaveActiveEffectRider {
  return (
    rider.kind === "nextAttackRollByTarget" ||
    rider.kind === "attackAndAbilityCheckRollModeEndTurnSave"
  );
}

function failedSaveActiveEffectTemplate(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >;
  readonly rider: FailedSaveActiveEffectRider;
}) {
  const { state, actorId, targetId, invocation } = input;
  const source = {
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
  };
  return Match.value(input.rider).pipe(
    Match.when({ kind: "nextAttackRollByTarget" }, ({ mode, expiresAt }) => ({
      kind: "nextAttackRollBySelf" as const,
      ...source,
      mode,
      expiresAt: activeEffectExpirationForPostDamageRider(
        state,
        actorId,
        targetId,
        expiresAt,
      ),
    })),
    Match.when(
      { kind: "attackAndAbilityCheckRollModeEndTurnSave" },
      ({ kind, mode, durationTicks }) => ({
        kind,
        ...source,
        mode,
        save: { ability: invocation.ability, dc: invocation.dc },
        damage: invocation.damage,
        spellCombiningKey: invocation.spellCombiningKey,
        castOn: currentTurnAnchor(state),
        expiresAt: {
          kind: "concentration" as const,
          combatantId: actorId,
          durationTicks,
        },
      }),
    ),
    Match.exhaustive,
  );
}

export function applyFailedSaveSpellActiveEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedDamage" }
  >,
): BattleState {
  const activeEffectRiders = invocation.failedSavePostDamageRiders.filter(
    (
      rider,
    ): rider is
      | FailedSaveActiveEffectRider
      | Extract<
          SpellFailedSavePostDamageRider,
          { readonly kind: "targetTurnEndDamage" }
        > =>
      isFailedSaveActiveEffectRider(rider) ||
      rider.kind === "targetTurnEndDamage",
  );
  if (activeEffectRiders.length === 0) {
    return state;
  }
  const sourceProcedureRef = invocation.sourceProcedureRef;
  const sourceCombatantId = actorId;
  const combatants = new Map(state.combatants);
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: validated failed-save target ids are selected from the current combatant map before post-damage riders are applied. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    let allocatedTarget = target;
    let activeEffects = target.activeEffects;
    for (const rider of activeEffectRiders) {
      if (rider.kind === "targetTurnEndDamage") {
        const allocation = allocateBattleEffectOccurrenceForCreature({
          owner: allocatedTarget,
          effect: spellTurnEndDamageEffect({
            state,
            targetId,
            sourceProcedureRef,
            sourceCombatantId,
            damage: rider.damage,
          }),
        });
        allocatedTarget = allocation.owner;
        activeEffects = [...activeEffects, allocation.effect];
        continue;
      }
      const allocation = allocateBattleEffectOccurrenceForCreature({
        owner: allocatedTarget,
        effect: failedSaveActiveEffectTemplate({
          state,
          actorId,
          targetId,
          invocation,
          rider,
        }),
      });
      allocatedTarget = allocation.owner;
      activeEffects = [
        ...activeEffects.filter(
          (effect) =>
            !(
              effect.kind === allocation.effect.kind &&
              sourceRefsMatch(effect, sourceProcedureRef, sourceCombatantId)
            ),
        ),
        allocation.effect,
      ];
    }
    combatants.set(targetId, { ...allocatedTarget, activeEffects });
  }
  return { ...state, combatants };
}

export function applyFailedSaveSpellConditionEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure:
        | "afterHitSaveGatedCondition"
        | "saveGatedCondition"
        | "saveGatedDamage";
    }
  >,
  appliedEffect: SpellSelectedFailedSaveConditionEffect,
  savingThrowDisadvantageAbilityChoice?: Ability | undefined,
  heightenedSpellTargetId: CombatantId | undefined = undefined,
): BattleState {
  const sourceProcedureRef = invocation.sourceProcedureRef;
  const sourceCombatantId = actorId;
  let nextState = state;
  for (const targetId of targetIds) {
    const target = nextState.combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: validated failed-save target ids are selected from the current combatant map before condition effects are applied. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    // A transport takes the creature away even when it can't have the condition
    // it would have there: its immunity still keeps that condition from it.
    const transport =
      appliedEffect.repeatSave === null ? appliedEffect.transport : undefined;
    if (
      transport === undefined &&
      (conditionApplicationPreventedByConditionImmunity(
        nextState,
        target,
        appliedEffect.condition,
      ) ||
        conditionApplicationPreventedByCreatureTypeProtection(
          state,
          actorId,
          target,
          appliedEffect.condition,
        ))
    ) {
      continue;
    }
    const replacing = target.activeEffects.filter(
      (activeEffect) =>
        activeEffect.kind === "condition" &&
        sourceRefsMatch(activeEffect, sourceProcedureRef, sourceCombatantId) &&
        givesCondition(activeEffect, appliedEffect.condition),
    );
    const expiresAt = activeEffectExpirationForPostDamageRider(
      state,
      actorId,
      target.combatantId,
      appliedEffect.expiresAt,
    );
    const selectedEffectTemplate = (() => {
      const base = {
        kind: "condition" as const,
        magical: true as const,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
        conditions: [appliedEffect.condition] as const,
        turnRestriction:
          appliedEffect.dashesAway === true
            ? { kind: "dashAwayFromSource" as const, lastFlight: null }
            : null,
        speed: null,
        expiresAt,
      };
      if (appliedEffect.repeatSave === null) {
        return {
          ...base,
          ...optionalProperty("transport", transport),
          end:
            appliedEffect.escape === null
              ? { kind: "expiry" as const }
              : { kind: "escape" as const, escape: appliedEffect.escape },
          turnStartDamage:
            appliedEffect.turnStartDamage === null
              ? null
              : {
                  ...appliedEffect.turnStartDamage,
                  castOn: currentTurnAnchor(state),
                },
        };
      }
      return {
        ...base,
        turnStartDamage: null,
        end: conditionRepeatSaveEnd(
          appliedEffect.repeatSave,
          savingThrowDisadvantageAbilityChoice,
          conditionRepeatSaveHeightenedRollMode(
            targetId,
            heightenedSpellTargetId,
          ),
          appliedEffect.dashesAway === true,
        ),
      };
    })();
    const selectedEffect = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: selectedEffectTemplate,
    });
    const activeEffects = [
      ...selectedEffect.owner.activeEffects.filter(
        (effect) => !replacing.includes(effect),
      ),
      selectedEffect.effect,
    ];
    nextState = {
      ...nextState,
      combatants: new Map(nextState.combatants).set(
        targetId,
        battleCreatureWithSpellActiveEffects(
          selectedEffect.owner,
          activeEffects,
        ),
      ),
    };
  }
  const targetConcentrationReconciled = targetIds.reduce(
    (nextState, targetId) =>
      breakConcentrationIfCombatantIsIncapacitated(nextState, targetId),
    stateWithoutTiesCut(nextState),
  );
  return clearSourceConcentrationIfConditionSpellHasNoEffects(
    targetConcentrationReconciled,
    actorId,
    invocation.sourceProcedureRef,
    appliedEffect,
  );
}

/**
 * A creature that leaves the battlefield, or that a barrier encloses, leaves
 * its grapples, the Emanations and the soundless areas it is in, and its own
 * Emanations lose the members they had there.
 */
export function stateWithoutTiesCut(state: BattleState): BattleState {
  const isAway = (id: CombatantId) =>
    combatantIsAwayFromBattlefield(state.combatants.get(id));
  return normalizeBattleGrapples({
    ...stateWithSoundlessAreasVacatedBy(
      state,
      (id) => isAway(id) || combatantIsEnclosed(state, id),
    ),
    emanationAuraMembers: state.emanationAuraMembers.flatMap((entry) =>
      isAway(entry.originId)
        ? []
        : emanationAuraMembersEntry(
            entry,
            entry.memberIds.filter(
              (id) =>
                !isAway(id) && !barrierSeparates(state, entry.originId, id),
            ),
          ),
    ),
  });
}

/** The ending clause of a condition effect whose target repeats the save. */
function conditionRepeatSaveEnd(
  repeatSave: NonNullable<SpellSelectedFailedSaveConditionEffect["repeatSave"]>,
  savingThrowDisadvantageAbilityChoice: Ability | undefined,
  heightenedSpellTargetDisadvantage: CombatantOwnedSpellEffectHeightenedRepeatSaveRider,
  dashesAway: boolean = false,
): Extract<
  ConditionEffectEnd,
  {
    readonly kind:
      | "countedEndTurnSave"
      | "damageSave"
      | "endTurnSave"
      | "directedMoveSave";
  }
> {
  if ("kind" in repeatSave && repeatSave.kind === "afterDirectedMove") {
    return {
      kind: "directedMoveSave",
      save: repeatSave.save,
      heightenedSpellTargetDisadvantage,
      designatedMove: null,
    };
  }
  if (isCountedSpellConditionRepeatSave(repeatSave)) {
    return {
      kind: "countedEndTurnSave",
      save: repeatSave.save,
      successes: 0,
      failures: 0,
      successThreshold: repeatSave.successThreshold,
      failureThreshold: repeatSave.failureThreshold,
      savingThrowDisadvantageAbility:
        savingThrowDisadvantageAbilityChoice ??
        repeatSave.savingThrowDisadvantageAbilities[0],
      lockedIn: false,
    };
  }
  return "kind" in repeatSave
    ? {
        kind: "damageSave",
        ...optionalProperty(
          "commandReactionCost",
          repeatSave.commandReactionCost,
        ),
        save: repeatSave.save,
        heightenedSpellTargetDisadvantage,
      }
    : {
        kind: "endTurnSave",
        save: repeatSave,
        heightenedSpellTargetDisadvantage,
        damageSave: null,
        ...(dashesAway
          ? { onlyWithoutLineOfSightToSource: true as const }
          : {}),
      };
}

function conditionRepeatSaveHeightenedRollMode(
  targetId: CombatantId,
  heightenedSpellTargetId: CombatantId | undefined,
): CombatantOwnedSpellEffectHeightenedRepeatSaveRider {
  return targetId === heightenedSpellTargetId
    ? { kind: "heightenedSpellTargetDisadvantage" }
    : null;
}

function clearSourceConcentrationIfConditionSpellHasNoEffects(
  state: BattleState,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  appliedEffect: SpellSelectedFailedSaveConditionEffect,
): BattleState {
  if (
    !spellConditionEndsWithItsLastTarget(appliedEffect) ||
    typeof appliedEffect.expiresAt !== "object" ||
    appliedEffect.expiresAt.kind !== "concentration"
  ) {
    return state;
  }
  return {
    ...state,
    combatants: combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
      state.combatants,
      {
        sourceCombatantId,
        sourceProcedureRef,
      },
    ),
  };
}

// A creature's own save ends the condition, a transport took nobody, or the
// charm that damage from the caster's side ends holds nobody.
function spellConditionEndsWithItsLastTarget(
  appliedEffect: SpellSelectedFailedSaveConditionEffect,
): boolean {
  return appliedEffect.repeatSave === null
    ? appliedEffect.transport !== undefined ||
        appliedEffect.escape?.kind === "targetDamagedByCasterOrAlly"
    : !isCountedSpellConditionRepeatSave(appliedEffect.repeatSave);
}

function isCountedSpellConditionRepeatSave(
  repeatSave: SpellSelectedFailedSaveConditionEffect["repeatSave"],
): repeatSave is SpellConditionCountedRepeatSave {
  return (
    repeatSave !== null && "kind" in repeatSave && repeatSave.kind === "counted"
  );
}

export function applyStagedSaveConditionPendingRepeatEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "stagedSaveCondition" }
  >,
): BattleState {
  const combatants = new Map(state.combatants);
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    if (target === undefined) {
      continue;
    }
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "condition" as const,
        magical: true as const,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
        conditions: [
          STAGED_SAVE_CONDITION_AUTHORED_FACTS.phase.failureEffects.condition
            .condition,
        ],
        end: {
          kind: "shake" as const,
          shakerReach: "within5Feet" as const,
          followUpSave: {
            at: endOfNextTurnExpiration(
              state,
              targetId,
              END_OF_NEXT_TURN_DURING_TURN,
            ),
            save: { ability: invocation.ability, dc: invocation.dc },
            failedSaveConditions: [
              STAGED_SAVE_CONDITION_AUTHORED_FACTS.phase.repeat.onFailAgain
                .condition,
            ],
          },
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        expiresAt: {
          kind: "concentration" as const,
          combatantId: actorId,
          durationTicks: invocation.durationTicks,
        },
      },
    });
    const activeEffects = [
      ...allocation.owner.activeEffects,
      allocation.effect,
    ];
    combatants.set(
      targetId,
      battleCreatureWithSpellActiveEffects(allocation.owner, activeEffects),
    );
  }
  const effected: BattleState = { ...state, combatants };
  return targetIds.reduce(
    (nextState, targetId) => breakBattleConcentration(nextState, targetId),
    effected,
  );
}

export function applySaveGatedConditionWithRepeatEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedConditionWithRepeat" }
  >,
  heightenedSpellTargetId: CombatantId | undefined = undefined,
): BattleState {
  const combatants = new Map(state.combatants);
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    if (target === undefined) {
      continue;
    }
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "condition" as const,
        magical: true as const,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
        conditions: [
          SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS.phase.failureEffects
            .prone.condition,
          SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS.phase.failureEffects
            .incapacitated.condition,
        ],
        end: {
          kind: "endTurnSave" as const,
          save: { ability: invocation.ability, dc: invocation.dc },
          heightenedSpellTargetDisadvantage:
            targetId === heightenedSpellTargetId
              ? { kind: "heightenedSpellTargetDisadvantage" as const }
              : null,
          damageSave: {
            rollMode:
              SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS.phase.repeats
                .onDamage.rollMode,
          },
        },
        turnStartDamage: null,
        turnRestriction: { kind: "cannotEndProneOnItself" as const },
        speed: null,
        expiresAt: {
          kind: "concentration" as const,
          combatantId: actorId,
          durationTicks: invocation.durationTicks,
        },
      },
    });
    const activeEffects = [
      ...allocation.owner.activeEffects,
      allocation.effect,
    ];
    const affectedTarget = battleCreatureWithSpellActiveEffects(
      allocation.owner,
      activeEffects,
    );
    combatants.set(targetId, affectedTarget);
  }
  const effected: BattleState = { ...state, combatants };
  const incapacitatedTargetIds = targetIds.filter((targetId) => {
    const target = combatants.get(targetId);
    return (
      target !== undefined &&
      hasCondition(combatantConditions(state, target), "incapacitated")
    );
  });
  return incapacitatedTargetIds.reduce(
    (nextState, targetId) => breakBattleConcentration(nextState, targetId),
    effected,
  );
}

export function applyPersistentAreaSaveConditionCastEffects(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area: Extract<
    BattleSpellAreaChoice,
    { readonly kind: "persistentAreaSaveConditionArea" }
  >;
  readonly failedTargetIds: readonly CombatantId[];
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveCondition" }
  >;
  readonly heightenedSpellTargetId: CombatantId | null;
}): BattleState {
  const stateWithActiveEffect = battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveCondition" as const,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.area.areaId,
      heightenedSpellTargetDisadvantage:
        input.heightenedSpellTargetId === null
          ? null
          : {
              kind: "heightenedSpellTargetDisadvantage" as const,
              targetId: input.heightenedSpellTargetId,
            },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
  return {
    ...stateWithActiveEffect,
    combatants: applyProneToCombatants(
      new Map(stateWithActiveEffect.combatants),
      input.failedTargetIds,
    ),
  };
}

function updateEffectOwnerActiveEffects(input: {
  readonly state: BattleState;
  readonly effectOwnerId: CombatantId;
  readonly update: (
    activeEffects: readonly BattleActiveEffect[],
  ) => readonly BattleActiveEffect[];
}): BattleState {
  const effectOwner = input.state.combatants.get(input.effectOwnerId);
  if (effectOwner === undefined) {
    return input.state;
  }
  const combatants = new Map(input.state.combatants).set(input.effectOwnerId, {
    ...effectOwner,
    activeEffects: input.update(effectOwner.activeEffects),
  });
  return { ...input.state, combatants };
}

function appendCombatantIdOnce(
  values: readonly CombatantId[],
  targetId: CombatantId,
): readonly CombatantId[] {
  return values.includes(targetId) ? values : [...values, targetId];
}

function battleStateAfterReplacingCasterActiveEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly activeEffect: CasterAreaSpellActiveEffectTemplate;
}): BattleState {
  return battleStateAfterReplacingActiveEffect({
    ...input,
    replaces: (activeEffect) =>
      sameCasterAreaSpellOccurrence(activeEffect, input.activeEffect),
  });
}

// The state with the effect given to the creature in place of the effects it
// replaces.
function battleStateAfterReplacingActiveEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly activeEffect: BattleActiveEffectOccurrenceTemplate;
  readonly replaces: (activeEffect: BattleActiveEffect) => boolean;
}): BattleState {
  const owner = input.state.combatants.get(input.actorId);
  if (owner === undefined) return input.state;
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner,
    effect: input.activeEffect,
  });
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.actorId, {
      ...allocation.owner,
      activeEffects: [
        ...allocation.owner.activeEffects.filter(
          (activeEffect) => !input.replaces(activeEffect),
        ),
        allocation.effect,
      ],
    }),
  };
}

const CASTER_AREA_SPELL_ACTIVE_EFFECT_KIND_SET: ReadonlySet<
  BattleActiveEffect["kind"]
> = new Set(CASTER_AREA_SPELL_ACTIVE_EFFECT_KINDS);

function isCasterAreaSpellActiveEffect(
  activeEffect: BattleActiveEffect,
): activeEffect is CasterAreaSpellActiveEffect {
  return CASTER_AREA_SPELL_ACTIVE_EFFECT_KIND_SET.has(activeEffect.kind);
}

function sameCasterAreaSpellOccurrence(
  candidate: BattleActiveEffect,
  activeEffect: CasterAreaSpellActiveEffectTemplate,
): boolean {
  return (
    isCasterAreaSpellActiveEffect(candidate) &&
    candidate.kind === activeEffect.kind &&
    activeEffectSourceMatches(candidate, activeEffect) &&
    candidate.areaId === activeEffect.areaId
  );
}

export function applyPersistentAreaTraitCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaTrait" }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaTrait" as const,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.areaId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyMagicalDarknessPointOriginCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaChoice: BattleMagicalDarknessAreaChoice;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "magicalDarknessPointOrigin" }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "magicalDarknessPointOrigin" as const,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.areaChoice.areaId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

/** The light spells whose light the new magical Darkness dispels are gone. */
export function stateAfterMagicalDarknessDispelsLight(input: {
  readonly state: BattleState;
  readonly areaChoice: BattleMagicalDarknessAreaChoice;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "magicalDarknessPointOrigin" }
  >;
}): BattleState {
  const dispelledLightEffectRefs = new Set(
    input.areaChoice.spellCreatedLightOverlaps.map(
      (overlap) => overlap.effectRef,
    ),
  );
  return {
    ...input.state,
    lightEmitters: input.state.lightEmitters.filter(
      (emitter) =>
        !(
          isTrackedOngoingSpellLightEmitter(emitter) &&
          emitter.sourceSpellLevel <=
            input.invocation.dispelledSpellCreatedLightMaxSpellLevel &&
          dispelledLightEffectRefs.has(emitter.effectRef)
        ),
    ),
  };
}

export function applyRamMovablePersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "bonusAction";
      };
    }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: persistentAreaSaveDamageRepositionKind(
        input.invocation.lifecycle,
      ),
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applySpatialMeleeSpellAttackProxyEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly forcePositionId: BattleTablePositionId;
  readonly repeatTargeting: SpatialMeleeSpellAttackProxyRepeatTargeting;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "createAndAttack";
    }
  >;
}): BattleState {
  const combatants = new Map(input.state.combatants);
  const caster = combatants.get(input.actorId);
  if (caster === undefined) {
    return input.state;
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: caster,
    effect: {
      kind: "spatialMeleeSpellAttackProxy",
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      forcePositionId: input.forcePositionId,
      repeatTargeting: input.repeatTargeting,
      startedOn: {
        actorId: input.actorId,
        round: input.state.initiative.round,
      },
      expiresAt: {
        kind: "concentration",
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
  const activeEffect = allocation.effect;
  const activeEffects = [
    ...caster.activeEffects.filter(
      (effect) =>
        !(
          effect.kind === "spatialMeleeSpellAttackProxy" &&
          activeEffectSourceMatches(effect, activeEffect)
        ),
    ),
    activeEffect,
  ];
  const owner = allocation.owner;
  const installed = Match.value(owner.origin).pipe(
    Match.discriminatorsExhaustive("kind")({
      statBlock: () => ({ ...owner, activeEffects }),
      character: (origin) => {
        const repeatExecution = {
          procedure: "spatialMeleeSpellAttackProxy" as const,
          operation: "repositionAndAttack" as const,
          activeEffectRef: activeEffect.effectRef,
          activeEffectSourceProcedureRef: activeEffect.sourceProcedureRef,
        } satisfies RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution;
        return {
          ...owner,
          activeEffects,
          origin: {
            ...origin,
            execution:
              characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack(
                origin.execution,
                repeatExecution,
              ),
          },
        };
      },
    }),
  );
  combatants.set(input.actorId, installed);
  return { ...input.state, combatants };
}

export function repositionSpatialMeleeSpellAttackProxyEffect(input: {
  readonly state: BattleState;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "spatialMeleeSpellAttackProxy";
      readonly operation: "repositionAndAttack";
    }
  >;
  readonly forcePositionId: BattleTablePositionId;
}): BattleState {
  const combatants = new Map(input.state.combatants);
  const caster = combatants.get(
    input.invocation.activeEffect.sourceCombatantId,
  );
  if (caster === undefined) {
    return input.state;
  }
  combatants.set(input.invocation.activeEffect.sourceCombatantId, {
    ...caster,
    activeEffects: caster.activeEffects.map((effect) =>
      effect.kind === "spatialMeleeSpellAttackProxy" &&
      effect.effectRef === input.invocation.activeEffect.effectRef
        ? { ...effect, forcePositionId: input.forcePositionId }
        : effect,
    ),
  });
  return { ...input.state, combatants };
}

export function applyAreaMovementDistanceDamageCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "areaMovementDistanceDamage" }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "areaMovementDistanceDamage" as const,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyMovablePersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: {
        readonly kind: "casterActionReposition";
        readonly actionCost: "magicAction";
      };
    }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: persistentAreaSaveDamageRepositionKind(
        input.invocation.lifecycle,
      ),
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      savedThisTurn: [],
      shapeShiftSuppressed: [],
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyPersistentAreaSaveConditionEscapeCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveConditionEscape" }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveConditionEscape" as const,
      castOn: currentTurnAnchor(input.state),
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.areaId,
      savedThisTurn: [],
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyPersistentAreaSaveCompositeCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveComposite" }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveComposite" as const,
      castOn: currentTurnAnchor(input.state),
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.areaId,
      savedThisTurn: [],
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyStationaryPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
    }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      appearanceOccurrence: {
        actorId: currentActing(input.state.initiative),
        round: input.state.initiative.round,
      },
      areaId: input.areaId,
      savedThisTurn: [],
      damagedWithoutSaveThisTurn: NOBODY_DAMAGED_WITHOUT_SAVE,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyTranslatingPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "sourceTurnTranslation" };
    }
  >;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      appearanceOccurrence: {
        actorId: currentActing(input.state.initiative),
        round: input.state.initiative.round,
      },
      areaId: input.areaId,
      savedThisTurn: [],
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function applyOriginAttachedPersistentAreaAreaHazardCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area:
    | BattleCasterDesignatedSelfEmanationAreaChoice
    | BattleSelfEmanationAreaChoice;
  readonly damageType: DamageType;
  readonly invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation;
}): BattleState {
  const emanation = battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.area.areaId,
      savedThisTurn: [],
      ...optionalProperty(
        "targetVisibility",
        input.invocation.lifecycle.targetVisibility,
      ),
      unaffectedCreatureIds:
        input.area.kind === "casterDesignatedSelfEmanationArea"
          ? input.area.unaffectedCreatureIds
          : [],
      damageType: input.damageType,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
  const cast = stateWithOriginAttachedCasterBonusAction(
    emanation,
    input.actorId,
    input.invocation,
  );
  return {
    ...cast,
    emanationAuraMembers: emanationAuraMembersWithout(cast, {
      originId: input.actorId,
      auraRef: input.invocation.sourceProcedureRef,
    }),
  };
}

// The standard action a moving Emanation lets its caster take as a Bonus
// Action while it lasts (Conjure Woodland Beings' Disengage): a permission
// that ends with the caster's Concentration on the spell.
function stateWithOriginAttachedCasterBonusAction(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation,
): BattleState {
  const casterBonusAction = invocation.casterBonusAction;
  if (casterBonusAction.kind === "none") return state;
  return battleStateAfterReplacingActiveEffect({
    state,
    actorId,
    activeEffect: {
      kind: "spellBonusActionStandardAction",
      action: casterBonusAction.action,
      sourceProcedureRef: invocation.sourceProcedureRef,
      sourceCombatantId: actorId,
      expiresAt: {
        kind: "concentration",
        combatantId: actorId,
        durationTicks: invocation.durationTicks,
      },
    },
    replaces: (effect) =>
      effect.kind === "spellBonusActionStandardAction" &&
      effect.sourceProcedureRef === invocation.sourceProcedureRef,
  });
}

/** Puts a manifestation, and the area around it, where its caster cast it. */
export function applySpatialManifestationPersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: BattleSpatialManifestationPersistentAreaSaveDamageInvocation;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      savedThisTurn: [],
      damageDealt: NonNegativeInteger(0),
      expiresAt: {
        kind: "duration" as const,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

/** Puts something that will strike at the start of its caster's turns where its caster cast it. */
export function applySourceTurnStrikePersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: BattleSourceTurnStrikePersistentAreaSaveDamageInvocation;
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      savedThisTurn: [],
      expiresAt: {
        kind: "duration" as const,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

/**
 * Puts a pack its caster will move, and the area around it, where its caster
 * cast it. Nobody is near it until the table reports so.
 */
export function applyCasterMoveRepositionPersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation: BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation;
}): BattleState {
  const cast = battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "persistentAreaSaveDamage" as const,
      lifecycle: input.invocation.lifecycle.kind,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      castOn: currentTurnAnchor(input.state),
      areaId: input.areaId,
      savedThisTurn: [],
      movedFeetThisTurn: movementFeet(0),
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
  return {
    ...cast,
    emanationAuraMembers: emanationAuraMembersWithout(cast, {
      originId: input.actorId,
      auraRef: input.invocation.sourceProcedureRef,
    }),
  };
}

/** Counts how far a caster moved their pack towards this turn's distance. */
export function stateAfterCasterMovesPersistentArea(
  state: BattleState,
  effect: CasterMoveRepositionPersistentAreaSaveDamageActiveEffect,
  moveFeet: MovementFeet,
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: effect.sourceCombatantId,
    update: (activeEffects) =>
      activeEffects.map((current) =>
        current.kind === "persistentAreaSaveDamage" &&
        current.lifecycle === "casterMoveReposition" &&
        current.effectRef === effect.effectRef
          ? {
              ...current,
              movedFeetThisTurn: movementFeet(
                Number(current.movedFeetThisTurn) + Number(moveFeet),
              ),
            }
          : current,
      ),
  });
}

export function applyDirectionalPersistentAreaCastEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly area: Extract<
    BattleSpellAreaChoice,
    { readonly kind: "directionalPersistentAreaArea" }
  >;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "directionalPersistentArea" }
  >;
  readonly heightenedSpellTargetId: CombatantId | null;
  readonly featureProtectedTargetIds: readonly CombatantId[];
}): BattleState {
  return battleStateAfterReplacingCasterActiveEffect({
    state: input.state,
    actorId: input.actorId,
    activeEffect: {
      kind: "directionalPersistentArea" as const,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      areaId: input.area.areaId,
      directionId: input.area.directionId,
      heightenedSpellTargetDisadvantage:
        input.heightenedSpellTargetId === null
          ? null
          : {
              kind: "heightenedSpellTargetDisadvantage" as const,
              targetId: input.heightenedSpellTargetId,
            },
      featureProtectedTargetIds: input.featureProtectedTargetIds.filter(
        (targetId) => input.area.affectedTargetIds.includes(targetId),
      ),
      castTurn: {
        actorId: input.actorId,
        round: input.state.initiative.round,
      },
      expiresAt: {
        kind: "concentration" as const,
        combatantId: input.actorId,
        durationTicks: input.invocation.durationTicks,
      },
    },
  });
}

export function replaceDirectionalPersistentAreaDirection(input: {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly effectRef: BattleEffectExecutionRef;
  readonly areaId: BattleAreaId;
  readonly directionId: BattleLineDirectionId;
}): BattleState {
  const source = input.state.combatants.get(input.sourceCombatantId);
  if (source === undefined) {
    return input.state;
  }
  const activeEffects = source.activeEffects.map((effect) =>
    effect.kind === "directionalPersistentArea" &&
    effect.effectRef === input.effectRef &&
    effect.areaId === input.areaId
      ? { ...effect, directionId: input.directionId }
      : effect,
  );
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(input.sourceCombatantId, {
      ...source,
      activeEffects,
    }),
  };
}

function isSingleSaveAreaActiveEffect(
  activeEffect: BattleActiveEffect,
): activeEffect is SingleSaveAreaActiveEffect {
  if (
    activeEffect.kind === "persistentAreaSaveComposite" ||
    activeEffect.kind === "persistentAreaSaveConditionEscape"
  ) {
    return true;
  }
  if (activeEffect.kind !== "persistentAreaSaveDamage") return false;
  return Match.value(activeEffect.lifecycle).pipe(
    Match.when("stationary", () => true),
    Match.when("sourceTurnTranslation", () => true),
    Match.when("originAttached", () => true),
    Match.when("casterMoveReposition", () => true),
    Match.when("spatialManifestation", () => true),
    Match.when("sourceTurnStrike", () => true),
    Match.when("collisionReposition", () => false),
    Match.when("directedReposition", () => true),
    Match.exhaustive,
  );
}

// The same effect when it has nothing to reset, so its owner stays unchanged.
function withoutSavesThisTurn(
  effect: SingleSaveAreaActiveEffect,
): SingleSaveAreaActiveEffect {
  return effect.savedThisTurn.length > 0
    ? { ...effect, savedThisTurn: [] as readonly CombatantId[] }
    : effect;
}

const NOBODY_DAMAGED_WITHOUT_SAVE: DamagedWithoutSaveThisTurn = {
  firstEntryOnTurn: [],
  turnEndInArea: [],
};

// A stationary area also limits the damage it deals without a save.
function withoutSavesOrDamageThisTurn(
  effect: SingleSaveAreaActiveEffect,
): SingleSaveAreaActiveEffect {
  const reset = withoutSavesThisTurn(effect);
  return reset.kind === "persistentAreaSaveDamage" &&
    reset.lifecycle === "stationary" &&
    Object.values(reset.damagedWithoutSaveThisTurn).some(
      (damaged) => damaged.length > 0,
    )
    ? { ...reset, damagedWithoutSaveThisTurn: NOBODY_DAMAGED_WITHOUT_SAVE }
    : reset;
}

function resetAllSingleSaveAreaEffectsForTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  matchesLifecycle: (effect: SingleSaveAreaActiveEffect) => boolean,
  resetForTurn: (
    effect: SingleSaveAreaActiveEffect,
  ) => SingleSaveAreaActiveEffect = withoutSavesThisTurn,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return combatantsWithUpdatedEffects(combatants, (effect) =>
    isSingleSaveAreaActiveEffect(effect) && matchesLifecycle(effect)
      ? resetForTurn(effect)
      : effect,
  );
}

// Every creature's effects updated. A creature none of whose effects changed
// stays the object it was.
function combatantsWithUpdatedEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  update: (effect: BattleActiveEffect) => BattleActiveEffect,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const next = new Map(combatants);
  for (const [id, combatant] of next) {
    const activeEffects = combatant.activeEffects.map(update);
    if (activeEffects.some((e, i) => e !== combatant.activeEffects[i])) {
      next.set(id, { ...combatant, activeEffects });
    }
  }
  return next;
}

export function resetAllMovablePersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "directedReposition",
  );
}

export function resetAllPersistentAreaSaveConditionEscapeSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) => effect.kind === "persistentAreaSaveConditionEscape",
  );
}

export function resetAllPersistentAreaSaveCompositeSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) => effect.kind === "persistentAreaSaveComposite",
  );
}

export function resetAllStationaryPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "stationary",
    withoutSavesOrDamageThisTurn,
  );
}

export function resetAllTranslatingPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "sourceTurnTranslation",
  );
}

export function resetAllOriginAttachedPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "originAttached",
  );
}

export function resetAllSpatialManifestationPersistentAreaSavedThisTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "spatialManifestation",
  );
}

/** A new turn: nothing has struck a creature on it yet. */
export function resetAllSourceTurnStrikesForTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return resetAllSingleSaveAreaEffectsForTurn(
    combatants,
    (effect) =>
      effect.kind === "persistentAreaSaveDamage" &&
      effect.lifecycle === "sourceTurnStrike",
  );
}

/** A new turn: a pack its caster moves has saved nobody and moved nowhere on it. */
export function resetAllCasterMoveRepositionPersistentAreasForTurn(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return combatantsWithUpdatedEffects(combatants, (effect) =>
    effect.kind === "persistentAreaSaveDamage" &&
    effect.lifecycle === "casterMoveReposition" &&
    (effect.savedThisTurn.length > 0 || Number(effect.movedFeetThisTurn) > 0)
      ? { ...effect, savedThisTurn: [], movedFeetThisTurn: movementFeet(0) }
      : effect,
  );
}

export function markMovablePersistentAreaSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: effect.sourceCombatantId,
    update: (activeEffects) =>
      activeEffects.map((current) =>
        movablePersistentAreaEffectMatches(current, effect)
          ? {
              ...current,
              savedThisTurn: appendCombatantIdOnce(
                current.savedThisTurn,
                targetId,
              ),
            }
          : current,
      ),
  });
}

function movablePersistentAreaEffectMatches(
  current: BattleActiveEffect,
  effect: MovablePersistentAreaOccurrenceRef,
): current is Extract<
  MovablePersistentAreaActiveEffect,
  { readonly kind: "persistentAreaSaveDamage" }
> {
  return (
    current.kind === "persistentAreaSaveDamage" &&
    current.lifecycle === "directedReposition" &&
    current.effectRef === effect.effectRef &&
    current.areaId === effect.areaId
  );
}

export function addMovablePersistentAreaShapeShiftSuppression(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: effect.sourceCombatantId,
    update: (activeEffects) =>
      activeEffects.map((current) =>
        movablePersistentAreaEffectMatches(current, effect)
          ? {
              ...current,
              shapeShiftSuppressed: appendCombatantIdOnce(
                current.shapeShiftSuppressed,
                targetId,
              ),
            }
          : current,
      ),
  });
}

export function removeMovablePersistentAreaShapeShiftSuppression(
  state: BattleState,
  targetId: CombatantId,
  effect: MovablePersistentAreaOccurrenceRef,
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: effect.sourceCombatantId,
    update: (activeEffects) =>
      activeEffects.map((current) =>
        movablePersistentAreaEffectMatches(current, effect)
          ? {
              ...current,
              shapeShiftSuppressed: current.shapeShiftSuppressed.filter(
                (combatantId) => combatantId !== targetId,
              ),
            }
          : current,
      ),
  });
}

function markSingleSaveAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: SingleSaveAreaHazardActiveEffect,
  effectOwnerId: CombatantId = effect.sourceCombatantId,
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId,
    update: (activeEffects) => {
      let updated = false;
      return activeEffects.map((current) => {
        if (
          updated ||
          !isSingleSaveAreaActiveEffect(current) ||
          current.kind !== effect.kind ||
          current.effectRef !== effect.effectRef
        ) {
          return current;
        }
        updated = true;
        // The caller's effect may carry the facts its procedure is bound to;
        // only the stored effect goes back into the state.
        return {
          ...current,
          savedThisTurn: appendCombatantIdOnce(current.savedThisTurn, targetId),
        };
      });
    },
  });
}

export function markPersistentAreaSaveConditionEscapeSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "persistentAreaSaveConditionEscape" }
  >,
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(state, targetId, effect);
}

export function markPersistentAreaSaveCompositeSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "persistentAreaSaveComposite" }
  >,
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(state, targetId, effect);
}

export function markStationaryPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: StationaryPersistentAreaSaveDamageActiveEffect;
  },
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(
    state,
    targetId,
    locatedEffect.effect,
    locatedEffect.effectOwnerId,
  );
}

/** Records that a stationary area has damaged a creature without a save this turn. */
export function markStationaryPersistentAreaDamagedWithoutSaveThisTurn(
  state: BattleState,
  targetId: CombatantId,
  trigger: DamageWithoutSaveTrigger,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: Pick<
      StationaryPersistentAreaSaveDamageActiveEffect,
      "effectRef"
    >;
  },
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: locatedEffect.effectOwnerId,
    update: (activeEffects) =>
      activeEffects.map((current) =>
        current.kind === "persistentAreaSaveDamage" &&
        current.lifecycle === "stationary" &&
        current.effectRef === locatedEffect.effect.effectRef
          ? {
              ...current,
              damagedWithoutSaveThisTurn: {
                ...current.damagedWithoutSaveThisTurn,
                [trigger]: appendCombatantIdOnce(
                  current.damagedWithoutSaveThisTurn[trigger],
                  targetId,
                ),
              },
            }
          : current,
      ),
  });
}

export function markTranslatingPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: TranslatingPersistentAreaSaveDamageActiveEffect;
  },
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(
    state,
    targetId,
    locatedEffect.effect,
    locatedEffect.effectOwnerId,
  );
}

/** Records that a creature has made its save against an origin-attached area this turn. */
export function markOriginAttachedPersistentAreaAreaHazardSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: OriginAttachedPersistentAreaSaveDamageActiveEffect;
  },
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(
    state,
    targetId,
    locatedEffect.effect,
    locatedEffect.effectOwnerId,
  );
}

/** Records that a creature has made its save against a pack its caster moves this turn. */
export function markCasterMoveRepositionPersistentAreaSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: CasterMoveRepositionPersistentAreaSaveDamageActiveEffect;
  },
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(
    state,
    targetId,
    locatedEffect.effect,
    locatedEffect.effectOwnerId,
  );
}

/** Records the creature that a strike at the start of its caster's turn asked for a save. */
export function markSourceTurnStrikeSavedThisTurn(
  state: BattleState,
  targetId: CombatantId,
  locatedEffect: {
    readonly effectOwnerId: CombatantId;
    readonly effect: SourceTurnStrikePersistentAreaSaveDamageActiveEffect;
  },
): BattleState {
  return markSingleSaveAreaHazardSavedThisTurn(
    state,
    targetId,
    locatedEffect.effect,
    locatedEffect.effectOwnerId,
  );
}

/**
 * A manifestation after a creature saved against it: the creature makes no
 * other save against it this turn, and the damage the spell dealt counts
 * towards the total it ends at. A manifestation that has reached its total is gone.
 */
export function stateAfterSpatialManifestationPersistentAreaSave(
  state: BattleState,
  input: {
    readonly targetId: CombatantId;
    readonly effectOwnerId: CombatantId;
    readonly effectRef: BattleEffectExecutionRef;
    readonly damageDealt: number;
    readonly endsAfterTotalDamage: number;
  },
): BattleState {
  return updateEffectOwnerActiveEffects({
    state,
    effectOwnerId: input.effectOwnerId,
    update: (activeEffects) =>
      activeEffects.flatMap((current) => {
        if (
          current.kind !== "persistentAreaSaveDamage" ||
          current.lifecycle !== "spatialManifestation" ||
          current.effectRef !== input.effectRef
        ) {
          return [current];
        }
        const damageDealt = NonNegativeInteger(
          current.damageDealt + input.damageDealt,
        );
        if (damageDealt >= input.endsAfterTotalDamage) return [];
        return [
          {
            ...current,
            damageDealt,
            savedThisTurn: appendCombatantIdOnce(
              current.savedThisTurn,
              input.targetId,
            ),
          },
        ];
      }),
  });
}

export function combatantsWithoutEndedAreaRestraints(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const liveRefs = new Set(
    [...combatants.values()].flatMap((owner) =>
      owner.activeEffects.map((effect) => effect.effectRef),
    ),
  );
  return new Map(
    [...combatants].map(([id, owner]) => [
      id,
      battleCreatureWithSpellActiveEffects(
        owner,
        owner.activeEffects.filter(
          (effect) =>
            effect.kind !== "condition" ||
            effect.end.kind !== "escape" ||
            effect.end.sourceAreaEffectRef === undefined ||
            liveRefs.has(effect.end.sourceAreaEffectRef),
        ),
      ),
    ]),
  );
}

/**
 * Restrains a creature that failed its save against an area spell for as long
 * as the area's own effect lasts, or until it succeeds on the Strength
 * (Athletics) check it can take an action to make. A creature the same area
 * already holds keeps one restraint, not two.
 */
export function applyAreaRestraintUntilEscape(
  state: BattleState,
  targetId: CombatantId,
  effect: Pick<
    Extract<
      BattleActiveEffect,
      { readonly kind: "persistentAreaSaveConditionEscape" }
    >,
    "effectRef" | "sourceProcedureRef" | "sourceCombatantId" | "expiresAt"
  >,
): BattleState {
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: an area spell's failed-save outcomes are validated against the current combatant map before restraint is applied. */
  if (target === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  const replacing = target.activeEffects.filter(
    (candidate) =>
      candidate.kind === "condition" &&
      candidate.end.kind === "escape" &&
      candidate.end.sourceAreaEffectRef === effect.effectRef &&
      activeEffectSourceMatches(candidate, effect) &&
      givesCondition(candidate, "restrained"),
  );
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "condition",
      magical: true,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      conditions: ["restrained"],
      end: {
        kind: "escape",
        sourceAreaEffectRef: effect.effectRef,
        escape: {
          kind: "abilityCheck",
          ability: "str",
          skill: "athletics",
          allowedActor: "target",
          successEnds: "condition",
        },
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt: effect.expiresAt,
    },
  });
  const activeEffects = [
    ...allocation.owner.activeEffects.filter(
      (candidate) => !replacing.includes(candidate),
    ),
    allocation.effect,
  ];
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      battleCreatureWithSpellActiveEffects(allocation.owner, activeEffects),
    ),
  };
}

export function removePersistentAreaSaveConditionEscapeRestrainedCondition(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly sourceAreaEffectRef: BattleEffectExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}): BattleState {
  const target = input.state.combatants.get(input.targetId);
  const effect = target?.activeEffects.find(
    (candidate): candidate is BattleActiveEffect & ConditionActiveEffect =>
      candidate.kind === "condition" &&
      candidate.end.kind === "escape" &&
      candidate.end.sourceAreaEffectRef === input.sourceAreaEffectRef &&
      activeEffectSourceMatches(candidate, input) &&
      givesCondition(candidate, "restrained"),
  );
  return effect === undefined
    ? input.state
    : removeConditionEffect(input.state, input.targetId, effect);
}

export function applyPersistentAreaSaveConditionProneToTarget(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  return applyProneToTarget(state, targetId);
}

export function applyProneToTarget(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  return {
    ...state,
    combatants: applyProneToCombatants(new Map(state.combatants), [targetId]),
  };
}

export function applyPersistentAreaSaveCompositeFailedSaveEffect(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  return breakBattleConcentration(
    applyProneToTarget(state, targetId),
    targetId,
  );
}

/**
 * Poisons a creature until its current turn ends and keeps it from actions and
 * Bonus Actions meanwhile. A creature the condition can't affect keeps both,
 * since the bar is part of being "Poisoned in this way".
 */
export function applyPoisonedWithoutActionsEffect(input: {
  readonly state: BattleState;
  readonly effect: Pick<
    BattleActiveEffectSource,
    "sourceProcedureRef" | "sourceCombatantId"
  >;
  readonly targetId: CombatantId;
}): BattleState {
  const target = input.state.combatants.get(input.targetId);
  if (
    target === undefined ||
    conditionApplicationPreventedByConditionImmunity(
      input.state,
      target,
      "poisoned",
    )
  ) {
    return input.state;
  }
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "condition" as const,
      sourceProcedureRef: input.effect.sourceProcedureRef,
      sourceCombatantId: input.effect.sourceCombatantId,
      conditions: ["poisoned"] as const,
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      turnRestriction: { kind: "noActionOrBonusAction" as const },
      speed: null,
      expiresAt: {
        kind: "endOfTurn" as const,
        combatantId: input.targetId,
        round: input.state.initiative.round,
      },
    },
  });
  return {
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      input.targetId,
      battleCreatureWithSpellActiveEffects(allocation.owner, [
        ...allocation.owner.activeEffects,
        allocation.effect,
      ]),
    ),
  };
}

export function applyCompelledNextTurnBehaviorEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "compelledNextTurnBehavior" }
  >,
  option: BattleCompelledBehaviorOption,
): BattleState {
  const sourceProcedureRef = invocation.sourceProcedureRef;
  const sourceCombatantId = actorId;
  let nextState = state;
  for (const targetId of targetIds) {
    const target = nextState.combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: Command failed-save target ids are validated against the current combatant map before pending effects are applied. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "compelledNextTurnBehavior",
        option,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
        expiresAt: endOfNextTurnExpiration(
          state,
          targetId,
          END_OF_NEXT_TURN_DURING_TURN,
        ),
      },
    });
    nextState = {
      ...nextState,
      combatants: new Map(nextState.combatants).set(targetId, {
        ...allocation.owner,
        activeEffects: [
          ...allocation.owner.activeEffects.filter(
            (effect) =>
              !(
                effect.kind === "compelledNextTurnBehavior" &&
                sourceRefsMatch(effect, sourceProcedureRef, sourceCombatantId)
              ),
          ),
          allocation.effect,
        ],
      }),
    };
  }
  return nextState;
}

export function applyExecuteCompelledGrovelProneToTarget(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "compelledNextTurnBehavior" }
  >,
): BattleState {
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: Grovel resolution receives the current target and its pending Command effect from the admitted turn-start command. */
  if (target === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      battleCreatureStateWithKnockOutPreservedConditions(
        {
          ...target,
          activeEffects: target.activeEffects.filter(
            (candidate) => candidate !== effect,
          ),
        },
        applyCondition(target.standaloneConditions, "prone"),
      ),
    ),
  };
}

function applyProneToCombatants(
  combatants: Map<CombatantId, BattleCreatureState>,
  targetIds: readonly CombatantId[],
): Map<CombatantId, BattleCreatureState> {
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: prone target ids come from validated spell or feature saving-throw outcomes over the current combatant map. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    combatants.set(
      targetId,
      battleCreatureStateWithKnockOutPreservedConditions(
        target,
        applyCondition(target.standaloneConditions, "prone"),
      ),
    );
  }
  return combatants;
}

export function applyFailedSaveAttackRollAdvantageEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  area: BattleSpellAreaChoice | undefined,
  invocation: BattleExecutableSpellInvocation<SaveGatedAttackRollAdvantageInvocation>,
): BattleState {
  const combatants = new Map(state.combatants);
  for (const targetId of targetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: outline-effect failed-save target ids are validated against the current combatant map before effects are applied. */
    if (target === undefined) {
      continue;
    }
    /* v8 ignore stop -- @preserve */
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        ...invocation.effect,
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: actorId,
      },
    });
    combatants.set(targetId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    });
  }
  return {
    ...state,
    combatants,
    objectOutlines: [
      ...state.objectOutlines,
      ...saveGatedTargetProjectionObjects(actorId, area, invocation),
    ],
  };
}

export function applySaveGatedConditionImmunityEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "saveGatedConditionImmunity" }
  >,
): BattleState {
  return targetIds.reduce((nextState, targetId) => {
    const target = nextState.combatants.get(targetId);
    /* v8 ignore start -- @preserve -- Defensive internal guard: protection-spell failed-save target ids are validated against the current combatant map before immunities are applied. */
    if (target === undefined) {
      return nextState;
    }
    /* v8 ignore stop -- @preserve */
    let allocatedTarget = target;
    const nextEffects: BattleActiveEffect[] = [];
    for (const effect of invocation.activeEffects) {
      const allocation = allocateBattleEffectOccurrenceForCreature({
        owner: allocatedTarget,
        effect: {
          ...effect,
          sourceProcedureRef: invocation.sourceProcedureRef,
          sourceCombatantId: actorId,
        },
      });
      allocatedTarget = allocation.owner;
      nextEffects.push(allocation.effect);
    }
    const activeEffects = [...allocatedTarget.activeEffects, ...nextEffects];
    return {
      ...nextState,
      combatants: new Map(nextState.combatants).set(
        targetId,
        battleCreatureWithSpellActiveEffects(allocatedTarget, activeEffects),
      ),
    };
  }, state);
}

function saveGatedTargetProjectionObjects(
  actorId: CombatantId,
  area: BattleSpellAreaChoice | undefined,
  invocation: BattleExecutableSpellInvocation<SaveGatedAttackRollAdvantageInvocation>,
): readonly BattleObjectOutline[] {
  if (
    area?.kind !== "saveGatedTargetProjectionArea" ||
    !saveGatedAttackRollAdvantageInvocationIsVisibilityGrantingArea(invocation)
  ) {
    return [];
  }
  return area.affectedObjectIds.map((objectId) => ({
    kind: "saveGatedTargetProjectionObject",
    objectId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    sourceCombatantId: actorId,
    expiresAt: { kind: "concentration", combatantId: actorId },
  }));
}

export function activeEffectKindForSpellPostDamageRider(
  rider: SpellActiveEffectPostDamageRider,
): BattleActiveEffect["kind"] {
  return Match.value(rider).pipe(
    Match.when({ kind: "speedDelta" }, () => "speedModifier" as const),
    Match.when({ kind: "condition" }, () => "condition" as const),
    Match.when(
      { kind: "opportunityAttackDenied" },
      () => "opportunityAttackDenied" as const,
    ),
    Match.when(
      { kind: "nextAttackRollAgainstTarget" },
      () => "nextAttackRollAgainstSelf" as const,
    ),
    Match.when(
      { kind: "hitPointRegainPrevented" },
      () => "hitPointRegainPrevented" as const,
    ),
    Match.when(
      { kind: "invisibleBenefitDenied" },
      () => "invisibleBenefitDenied" as const,
    ),
    Match.exhaustive,
  );
}

type SpellPostDamageRiderActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind:
      | "speedModifier"
      | "condition"
      | "opportunityAttackDenied"
      | "nextAttackRollAgainstSelf"
      | "hitPointRegainPrevented"
      | "invisibleBenefitDenied";
  }
>;

function isSpellPostDamageRiderActiveEffect(
  effect: BattleActiveEffect,
  rider: SpellActiveEffectPostDamageRider,
): effect is SpellPostDamageRiderActiveEffect {
  return effect.kind === activeEffectKindForSpellPostDamageRider(rider);
}

export function spellPostDamageRiderReplacesActiveEffect(
  rider: SpellActiveEffectPostDamageRider,
  effect: BattleActiveEffect,
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
): boolean {
  if (
    !isSpellPostDamageRiderActiveEffect(effect, rider) ||
    !activeEffectProcedureMatches(effect, sourceProcedureRef)
  ) {
    return false;
  }
  return rider.kind === "speedDelta" || effect.sourceCombatantId === actorId;
}

export function spellPostDamageRiderExpiration(
  rider: SpellActiveEffectPostDamageRider,
): SpellPostDamageRiderExpiration | undefined {
  return "expiresAt" in rider ? rider.expiresAt : undefined;
}

function spellPostDamageRiderActiveEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly target: BattleCreatureState;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellCombiningKey: SpellCombiningKey;
  readonly rider: SpellActiveEffectPostDamageRider;
}): {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly effect: BattleActiveEffect;
} {
  const expiresAt = activeEffectExpirationForPostDamageRider(
    input.state,
    input.actorId,
    input.target.combatantId,
    spellPostDamageRiderExpiration(input.rider),
  );
  const effect = Match.value(input.rider).pipe(
    Match.when({ kind: "speedDelta" }, (rider) => ({
      kind: "speedModifier" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      change: { kind: "delta" as const, deltaFeet: rider.deltaFeet },
      overlap: {
        kind: "sameSpell" as const,
        spellCombiningKey: input.spellCombiningKey,
      },
      expiresAt,
    })),
    Match.when({ kind: "condition" }, (rider) => ({
      kind: "condition" as const,
      magical: true as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      conditions: [rider.condition] as const,
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt,
    })),
    Match.when({ kind: "opportunityAttackDenied" }, () => ({
      kind: "opportunityAttackDenied" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      expiresAt,
    })),
    Match.when({ kind: "nextAttackRollAgainstTarget" }, (rider) => ({
      kind: "nextAttackRollAgainstSelf" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      mode: rider.mode,
      expiresAt,
    })),
    Match.when({ kind: "hitPointRegainPrevented" }, () => ({
      kind: "hitPointRegainPrevented" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      expiresAt,
    })),
    Match.when({ kind: "invisibleBenefitDenied" }, () => ({
      kind: "invisibleBenefitDenied" as const,
      sourceProcedureRef: input.sourceProcedureRef,
      sourceCombatantId: input.actorId,
      expiresAt,
    })),
    Match.exhaustive,
  );
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: input.target,
    effect,
  });
  return {
    state: {
      ...input.state,
      combatants: new Map(input.state.combatants).set(
        input.target.combatantId,
        allocation.owner,
      ),
    },
    target: allocation.owner,
    effect: allocation.effect,
  };
}

type PostDamageRiderExpirationInput =
  | SpellPostDamageRiderExpiration
  | Extract<
      SpellFailedSavePostDamageRider,
      { readonly kind: "nextAttackRollByTarget" }
    >["expiresAt"]
  | SpellFailedSaveConditionEffect["expiresAt"]
  | undefined;

type StructuredPostDamageRiderExpiration = Extract<
  PostDamageRiderExpirationInput,
  { readonly kind: "duration" | "concentration" }
>;

type NamedPostDamageRiderExpiration = Exclude<
  PostDamageRiderExpirationInput,
  StructuredPostDamageRiderExpiration | undefined
>;

function expirationForStructuredPostDamageRider(
  expiresAt: StructuredPostDamageRiderExpiration,
  casterId: CombatantId,
): BattleActiveEffectExpiration {
  return Match.value(expiresAt).pipe(
    Match.when({ kind: "duration" }, (duration) => duration),
    Match.when({ kind: "concentration" }, ({ durationTicks }) => ({
      kind: "concentration" as const,
      combatantId: casterId,
      durationTicks,
    })),
    Match.exhaustive,
  );
}

function expirationForNamedPostDamageRider(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  expiresAt: NamedPostDamageRiderExpiration,
): BattleActiveEffectExpiration {
  return Match.value(expiresAt).pipe(
    Match.when("startOfTargetNextTurn", () => ({
      kind: "startOfTurn" as const,
      combatantId: targetId,
    })),
    Match.when("endOfCasterNextTurn", () =>
      endOfNextTurnExpiration(state, casterId, END_OF_NEXT_TURN_DURING_TURN),
    ),
    Match.when("concentration", () => ({
      kind: "concentration" as const,
      combatantId: casterId,
    })),
    Match.when("endOfTargetNextTurn", () =>
      endOfNextTurnExpiration(state, targetId, END_OF_NEXT_TURN_DURING_TURN),
    ),
    Match.exhaustive,
  );
}

export function activeEffectExpirationForPostDamageRider(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  expiresAt: PostDamageRiderExpirationInput,
): BattleActiveEffectExpiration {
  if (expiresAt === undefined) {
    return { kind: "startOfTurn", combatantId: casterId };
  }
  if (typeof expiresAt === "object") {
    return expirationForStructuredPostDamageRider(expiresAt, casterId);
  }
  return expirationForNamedPostDamageRider(
    state,
    casterId,
    targetId,
    expiresAt,
  );
}

export function applyGrantedAreaSaveDamageActionSpellEffect(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  damageType: DamageType,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure:
        | "grantedAreaSaveDamageAction"
        | "repeatableAreaSaveDamage";
    }
  >,
  procedureRef: BattleProcedureExecutionRef,
  hostAreaId?: BattleAreaId,
): BattleState {
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the casting validates the creature it attaches the granted effect to against the current combatant map before the effect is applied. */
  if (target === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "grantedAreaSaveDamageAction",
      sourceProcedureRef: procedureRef,
      sourceCombatantId: actorId,
      damageType,
      castOn: currentTurnAnchor(state),
      ...optionalProperty("hostAreaId", hostAreaId),
      expiresAt: invocation.activeEffect.expiresAt,
    },
  });
  const activeEffects = [...allocation.owner.activeEffects, allocation.effect];
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...allocation.owner,
      activeEffects,
    }),
  };
}

export function applyTriggeredArmorDefenseSpellActiveEffect(
  state: BattleState,
  reactorId: CombatantId,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "triggeredArmorDefense" }
  >,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  /* v8 ignore start -- @preserve -- Defensive internal guard: the admitted Shield interrupt retains its reactor through active-effect application. */
  if (reactor === undefined) {
    return state;
  }
  /* v8 ignore stop -- @preserve */

  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: reactor,
    effect: {
      kind: "spellArmorClassBonus",
      sourceProcedureRef: invocation.sourceProcedureRef,
      sourceCombatantId: reactorId,
      spellCombiningKey: invocation.spellCombiningKey,
      bonus: invocation.armorClassBonus,
      negatesRepeatedDamageAllocation:
        invocation.negatesRepeatedDamageAllocation,
      expiresAt: {
        kind: "startOfTurn",
        combatantId: reactorId,
      },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
  };
}
