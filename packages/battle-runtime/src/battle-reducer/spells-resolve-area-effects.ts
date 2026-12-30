// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation spell.invocation-conjure-woodland-beings-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
import { battleAfterAreaPushes } from "./mounted-combat.ts";
import { spellFillSetTargetSelection } from "./spells-resolve-fill-set.ts";
import * as Result from "effect/Result";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-fog-cloud-obscurement spell.invocation-flaming-sphere-hazard-ram spell.invocation-moonbeam-movable-zone
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spike-growth-movement-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-gust-of-wind-line
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-web-restraint-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-sleet-storm-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-insect-plague-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-cloudkill-area-hazard
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magical-darkness-point-origin
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage unit-feature.spell-save-protected-creatures
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FOG_CLOUD_OBSCUREMENT_LIFECYCLE BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAGICAL_DARKNESS_POINT_ORIGIN_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE BATTLE.SPELL.GUST_OF_WIND_LINE_LIFECYCLE BATTLE.SPELL.SPIKE_GROWTH_MOVEMENT_HAZARD
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE
import { optionalProperty } from "../optional-property.ts";
import { Match } from "effect";
import type { DamageType } from "@dnd/shared/types";
import { bindStoredSpellProcedureExecutionFacts } from "../character-execution-queries.ts";
import type { SpellProcedureExecution } from "../character-execution.ts";
import type {
  ActionSpellBattleResolutionInput,
  BonusActionSpellBattleResolutionInput,
  BattleMagicalDarknessAreaChoice,
  BattleCasterDesignatedSelfEmanationAreaChoice,
  BattleDamageTypeChoiceHole,
  BattleSelfEmanationAreaChoice,
  BattleExecutableSpellInvocation,
  BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation,
  BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  BattleSourceTurnStrikePersistentAreaSaveDamageInvocation,
  BattleSpatialManifestationPersistentAreaSaveDamageInvocation,
  BattleSpellAreaIdentityChoice,
  BattleSpellAreaChoice,
  BattleResolutionResult,
  BattleState,
  BattleTrackedOngoingSpellLightEmitter,
} from "../battle-state-execution.ts";
import type { GlyphStoredAreaOngoingProcedure } from "../glyph-stored-spell-invocation.ts";
import type { BattleAreaId, CombatantId } from "../identity.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  applyRamMovablePersistentAreaCastEffect,
  applyAreaMovementDistanceDamageCastEffect,
  applyPersistentAreaTraitCastEffect,
  applyDirectionalPersistentAreaCastEffect,
  applyMagicalDarknessPointOriginCastEffect,
  stateAfterMagicalDarknessDispelsLight,
  applyTranslatingPersistentAreaAreaHazardCastEffect,
  applyOriginAttachedPersistentAreaAreaHazardCastEffect,
  applyCasterMoveRepositionPersistentAreaCastEffect,
  applySourceTurnStrikePersistentAreaCastEffect,
  applySpatialManifestationPersistentAreaCastEffect,
  applyStationaryPersistentAreaAreaHazardCastEffect,
  applyMovablePersistentAreaCastEffect,
  applyPersistentAreaSaveCompositeCastEffect,
  applyPersistentAreaSaveConditionEscapeCastEffect,
} from "./spells-active-effects.ts";
import {
  spellDamageTypeChoiceHole,
  spellSavingThrowOutcomeHole,
} from "./spells-damage-fills.ts";
import { spellAreaChoiceHole } from "./spells-holes-fills.ts";
import { spendSpellCastResources } from "./spells-resolve-resources.ts";
import { maybeOpenSpellCastReactionWindow } from "./spell-cast-reaction-window.ts";
import { casterSeesPoint } from "./caster-sight.ts";
import { maybeOpenInterruptWindow } from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  isStoredGlyphSpellRelease,
  spellSaveSelectionState,
  resolveSavingThrowOutcomes,
} from "./spells-resolve-save-gates.ts";
import { validateDirectionalPersistentAreaAreaPushFacts } from "./directional-area-push-facts.ts";
import type { SpellFillSet } from "./spells-resolve-fill-set.ts";
import { failedSavingThrowTargetIds } from "./saving-throw-outcomes.ts";
import { isTrackedOngoingSpellLightEmitter } from "./magic-suppression-ongoing-effect.ts";
import { spellAreaChoiceHoleWithOverlaps } from "./spell-area-overlap-choices.ts";
import {
  castDarknessAndLightAffectEachOther,
  sunlightDispelsCastDarkness,
} from "./sunlight-and-darkness.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";

const byProcedure = Match.discriminator("procedure");

export type StoredGlyphAreaOngoingSpellInvocation = Extract<
  SpellProcedureExecution,
  { readonly procedure: GlyphStoredAreaOngoingProcedure }
>;
type StoredGlyphCenteredSpellAreaChoice = Extract<
  BattleSpellAreaIdentityChoice,
  {
    readonly kind:
      | "persistentAreaTraitArea"
      | "magicalDarknessArea"
      | "pointOriginSphereDiameterArea"
      | "anchoredPointOriginSphereArea"
      | "anchoredPointOriginCylinderArea"
      | "anchoredPointOriginGroundSquareArea"
      | "anchoredPointOriginWallArea"
      | "pointOriginCubeArea";
  }
>;
type AreaOngoingSpellReleaseResource =
  | {
      readonly kind: "ordinarySpellCast";
      readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
    }
  | {
      readonly kind: "storedGlyphSpellRelease";
      readonly selfOriginAreaAnchorId: CombatantId;
    };

/** Who puts the area in its place: the caster, or the glyph that stores the spell. */
const areaOriginOf = (resource: AreaOngoingSpellReleaseResource | undefined) =>
  resource?.kind === "storedGlyphSpellRelease" ? "triggeredGlyph" : "caster";

function ordinarySpellCastResource(
  metamagicApplications:
    | readonly CharacterBattleMetamagicOptionFact[]
    | undefined,
): AreaOngoingSpellReleaseResource {
  return metamagicApplications === undefined
    ? { kind: "ordinarySpellCast" }
    : { kind: "ordinarySpellCast", metamagicApplications };
}

function areaOngoingSpellFillSetHasUnrelatedFills(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): boolean {
  const optionalFills = [
    fillSet.targetId,
    fillSet.objectTarget,
    fillSet.targetAllocation,
    fillSet.targetList,
    fillSet.attackRoll,
    fillSet.savingThrowOutcomes,
    fillSet.skillChoice,
    fillSet.targetAbilityChoices,
    fillSet.abilityChoice,
    fillSet.compelledBehaviorOptionChoice,
    fillSet.damageTypeChoice,
    fillSet.damageRoll,
    fillSet.movement,
    fillSet.attackBurstDamageRoll,
    fillSet.healingRoll,
  ];
  const repeatedFills = [
    fillSet.concentrationSavingThrows,
    fillSet.damageDispositions,
    fillSet.spellDamageReductionRolls,
  ];
  return (
    optionalFills.some((fill) => fill !== undefined) ||
    repeatedFills.some((fills) => fills.length > 0)
  );
}

function areaOngoingSpellReleaseResourceState(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly resource: AreaOngoingSpellReleaseResource;
}): Extract<BattleResolutionResult, { readonly tag: "resolved" | "invalid" }> {
  if (input.resource.kind === "storedGlyphSpellRelease") {
    return {
      tag: "resolved",
      state: input.state,
      snapshot: snapshotBattle(input.state),
    };
  }
  return spendSpellCastResources({
    state: input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: input.state,
    ...optionalProperty(
      "metamagicApplications",
      input.resource.metamagicApplications,
    ),
  });
}

function resolveAreaOngoingSpellEffect(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly resource: AreaOngoingSpellReleaseResource;
  readonly applyEffect: (state: BattleState) => BattleState;
}): BattleResolutionResult {
  const resourced = areaOngoingSpellReleaseResourceState(input);
  if (resourced.tag === "invalid") {
    return resourced;
  }
  const nextState = input.applyEffect(resourced.state);
  return {
    tag: "resolved",
    state: nextState,
    snapshot: snapshotBattle(nextState),
  };
}

function invalidStoredGlyphAreaCenterResult(input: {
  readonly state: BattleState;
  readonly areaChoice: StoredGlyphCenteredSpellAreaChoice;
  readonly releaseResource: AreaOngoingSpellReleaseResource | undefined;
}): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  if (input.releaseResource?.kind !== "storedGlyphSpellRelease") {
    return null;
  }
  if (
    "originAnchor" in input.areaChoice &&
    input.areaChoice.originAnchor.kind === "combatant" &&
    input.areaChoice.originAnchor.combatantId ===
      input.releaseResource.selfOriginAreaAnchorId
  ) {
    return null;
  }
  return invalidResult(
    input.state,
    "invalidFill",
    "Stored glyph area release must use a spell area centered on the triggering creature.",
  );
}

export function resolveStoredGlyphAreaOngoingSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: StoredGlyphAreaOngoingSpellInvocation;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly selfOriginAreaAnchorId: CombatantId;
}): BattleResolutionResult {
  const releaseResource = {
    kind: "storedGlyphSpellRelease",
    selfOriginAreaAnchorId: input.selfOriginAreaAnchorId,
  } as const;
  const invocation = bindStoredSpellProcedureExecutionFacts(
    input.invocation,
    input.input.subject.procedureRef,
  );
  if (invocation.procedure === "persistentAreaSaveDamage") {
    return Match.value(invocation).pipe(
      Match.when({ lifecycle: { kind: "stationary" } }, (invocation) =>
        resolveStationaryPersistentAreaAreaHazardSpellAct({
          ...input,
          invocation,
          releaseResource,
        }),
      ),
      Match.when(
        { lifecycle: { kind: "sourceTurnTranslation" } },
        (invocation) =>
          resolveTranslatingPersistentAreaAreaHazardSpellAct({
            ...input,
            invocation,
            releaseResource,
          }),
      ),
      // A glyph's stored spell is centered on the creature that triggered
      // it; a caster-origin Emanation has no such release here.
      Match.when({ lifecycle: { kind: "originAttached" } }, () =>
        invalidResult(
          input.input.state,
          "unsupportedSubject",
          "A glyph can't release a spell whose Emanation moves with its caster.",
        ),
      ),
      // A glyph stores no such spell: a manifestation stands in a space its
      // caster picks, not around the creature that triggered the glyph.
      Match.whenOr(
        { lifecycle: { kind: "spatialManifestation" } },
        { lifecycle: { kind: "casterMoveReposition" } },
        { lifecycle: { kind: "sourceTurnStrike" } },
        () =>
          invalidResult(
            input.input.state,
            "unsupportedSubject",
            "A glyph can't release a spell that puts a manifestation in a space.",
          ),
      ),
      Match.when(
        {
          lifecycle: {
            kind: "casterActionReposition",
            actionCost: "bonusAction",
          },
        },
        (invocation) =>
          resolveRamMovablePersistentAreaSpellAct({
            ...input,
            invocation,
            releaseResource,
          }),
      ),
      Match.when(
        {
          lifecycle: {
            kind: "casterActionReposition",
            actionCost: "magicAction",
          },
        },
        (invocation) =>
          resolveMovablePersistentAreaSpellAct({
            ...input,
            invocation,
            releaseResource,
          }),
      ),
      Match.exhaustive,
    );
  }
  return Match.value(invocation).pipe(
    byProcedure("persistentAreaTrait", (invocation) =>
      resolvePersistentAreaTraitSpellAct({
        ...input,
        invocation,
        releaseResource,
      }),
    ),
    byProcedure("magicalDarknessPointOrigin", (invocation) =>
      resolveMagicalDarknessPointOriginSpellAct({
        ...input,
        invocation,
        releaseResource,
      }),
    ),
    byProcedure("areaMovementDistanceDamage", (invocation) =>
      resolveAreaMovementDistanceDamageSpellAct({
        ...input,
        invocation,
        releaseResource,
      }),
    ),
    byProcedure("persistentAreaSaveConditionEscape", (invocation) =>
      resolvePersistentAreaSaveConditionEscapeSpellAct({
        ...input,
        invocation,
        releaseResource,
      }),
    ),
    byProcedure("directionalPersistentArea", (invocation) =>
      resolveDirectionalPersistentAreaSpellAct({
        ...input,
        invocation,
        releaseResource,
      }),
    ),
    Match.exhaustive,
  );
}

export function resolvePersistentAreaTraitSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaTrait" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "persistent-area trait uses one table-supplied fog area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "persistentAreaTraitArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "persistent-area trait area id must be a non-empty fog area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyPersistentAreaTraitCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

export function resolveMagicalDarknessPointOriginSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "magicalDarknessPointOrigin" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Darkness uses one table-supplied magical Darkness area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHoleWithOverlaps(input.input.state, input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "magicalDarknessArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Darkness area id must be a non-empty magical Darkness area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }
  const invalidOverlap = magicalDarknessAreaChoiceInvalidReason(
    input.input.state,
    areaChoice,
    input.invocation,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (invalidOverlap !== null) {
    return invalidResult(input.input.state, "invalidFill", invalidOverlap);
  }
  /* v8 ignore stop -- @preserve */

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (resourcedState) => {
      const state = stateAfterMagicalDarknessDispelsLight({
        state: resourcedState,
        areaChoice,
        invocation: input.invocation,
      });
      const lights = trackedOngoingSpellLightEmittersByEffectRef(state);
      const appearsInSunlight = areaChoice.spellCreatedLightOverlaps.some(
        ({ effectRef }) => {
          const light = lights.get(effectRef);
          return (
            light !== undefined &&
            sunlightDispelsCastDarkness(state, light, input.invocation)
          );
        },
      );
      if (!appearsInSunlight) {
        return applyMagicalDarknessPointOriginCastEffect({
          state,
          actorId: input.actorId,
          areaChoice,
          invocation: input.invocation,
        });
      }
      // The sunlight it appeared in dispels it. A glyph's release has no
      // Concentration to end.
      return input.releaseResource?.kind === "storedGlyphSpellRelease"
        ? state
        : breakBattleConcentration(state, input.actorId);
    },
  });
}

function magicalDarknessAreaChoiceInvalidReason(
  state: ActionSpellBattleResolutionInput["state"],
  areaChoice: BattleMagicalDarknessAreaChoice,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "magicalDarknessPointOrigin" }
  >,
): string | null {
  const trackedEmitters = trackedOngoingSpellLightEmittersByEffectRef(state);
  for (const overlap of areaChoice.spellCreatedLightOverlaps) {
    const emitter = trackedEmitters.get(overlap.effectRef);
    if (emitter === undefined) {
      return "Darkness spell-light overlap must reference a tracked ongoing spell light.";
    }
    if (!castDarknessAndLightAffectEachOther(state, emitter, invocation)) {
      return "A Darkness overlap must name spell-created light that the Darkness dispels, or sunlight that dispels the Darkness.";
    }
  }
  return null;
}

function trackedOngoingSpellLightEmittersByEffectRef(
  state: ActionSpellBattleResolutionInput["state"],
): ReadonlyMap<
  BattleTrackedOngoingSpellLightEmitter["effectRef"],
  BattleTrackedOngoingSpellLightEmitter
> {
  return new Map(
    state.lightEmitters.flatMap((emitter) =>
      isTrackedOngoingSpellLightEmitter(emitter)
        ? [[emitter.effectRef, emitter]]
        : [],
    ),
  );
}

export function resolveRamMovablePersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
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
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable sphere uses one table-supplied sphere area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "pointOriginSphereDiameterArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable sphere area id must be a non-empty sphere area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyRamMovablePersistentAreaCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

export function resolveAreaMovementDistanceDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "areaMovementDistanceDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "area movement-distance damage uses one table-supplied sphere area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "anchoredPointOriginSphereArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "area movement-distance damage area id must be a non-empty sphere area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyAreaMovementDistanceDamageCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

export function resolveMovablePersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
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
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable cylinder uses one table-supplied cylinder area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "anchoredPointOriginCylinderArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Movable cylinder area id must be a non-empty cylinder area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyMovablePersistentAreaCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

export function resolvePersistentAreaSaveConditionEscapeSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveConditionEscape" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape uses one table-supplied cube area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "pointOriginCubeArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "PersistentAreaSaveConditionEscape area id must be a non-empty cube area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;
  const invalidStoredGlyphCenter = invalidStoredGlyphAreaCenterResult({
    state: input.input.state,
    areaChoice,
    releaseResource: input.releaseResource,
  });
  if (invalidStoredGlyphCenter !== null) {
    return invalidStoredGlyphCenter;
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyPersistentAreaSaveConditionEscapeCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

function persistentAreaSaveCompositeAreaChoiceKind(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveComposite" }
  >,
): "anchoredPointOriginCylinderArea" | "anchoredPointOriginSphereArea" {
  return Match.value(invocation.targeting.kind).pipe(
    Match.when(
      "pointOriginCylinder",
      () => "anchoredPointOriginCylinderArea" as const,
    ),
    Match.when(
      "pointOriginSphere",
      () => "anchoredPointOriginSphereArea" as const,
    ),
    Match.exhaustive,
  );
}

export function resolvePersistentAreaSaveCompositeSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "persistentAreaSaveComposite" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "persistent-area save-composite uses one table-supplied area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  // The first test narrows the choice to the kinds that carry an area id.
  if (
    !(
      input.fillSet.areaChoice.kind === "anchoredPointOriginCylinderArea" ||
      input.fillSet.areaChoice.kind === "anchoredPointOriginSphereArea"
    ) ||
    input.fillSet.areaChoice.kind !==
      persistentAreaSaveCompositeAreaChoiceKind(input.invocation) ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "persistent-area save-composite area must have an id and the shape its spell creates.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource: ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyPersistentAreaSaveCompositeCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

type StationaryPersistentAreaSpellInvocation = Extract<
  BattleExecutableSpellInvocation,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "stationary" };
  }
>;

// Why the table's area can't be the one this spell's hole asks for, if so.
function stationaryPersistentAreaChoiceIssue(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: StationaryPersistentAreaSpellInvocation;
  readonly areaChoice: BattleSpellAreaIdentityChoice;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const { areaChoice } = input;
  const { state } = input.input;
  if (input.invocation.targeting.kind === "pointOriginGroundSquare") {
    return visibleGroundSquareChoiceIssue(input);
  }
  if (
    input.invocation.targeting.kind === "pointOriginWall" ||
    input.invocation.targeting.kind === "pointOriginDeflectingWall"
  ) {
    return areaChoice.kind === "anchoredPointOriginWallArea"
      ? invalidStoredGlyphAreaCenterResult({
          state,
          areaChoice,
          releaseResource: input.releaseResource,
        })
      : invalidResult(state, "invalidFill", "The area must be a wall.");
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  return areaChoice.kind !== "anchoredPointOriginSphereArea" ||
    areaChoice.areaId.length === 0
    ? invalidResult(
        state,
        "invalidFill",
        "stationary persistent area area id must be a non-empty sphere area.",
      )
    : null;
  /* v8 ignore stop -- @preserve */
}

// Black Tentacles fills "a 20-foot square on ground that you can see", so its
// caster must see the ground it picks. A glyph that releases the spell centers
// the square on the creature that triggered it instead, and nobody picks.
function visibleGroundSquareChoiceIssue(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly areaChoice: BattleSpellAreaIdentityChoice;
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): Extract<BattleResolutionResult, { readonly tag: "invalid" }> | null {
  const { areaChoice, releaseResource } = input;
  const { state } = input.input;
  if (releaseResource?.kind === "storedGlyphSpellRelease") {
    return areaChoice.kind === "anchoredPointOriginGroundSquareArea"
      ? invalidStoredGlyphAreaCenterResult({
          state,
          areaChoice,
          releaseResource,
        })
      : invalidResult(
          state,
          "invalidFill",
          "A stored ground-square spell must be centered on the triggering creature.",
        );
  }
  if (areaChoice.kind !== "unanchoredPointOriginGroundSquareArea") {
    return invalidResult(
      state,
      "invalidFill",
      "The area must be a ground square with the caster's view of it.",
    );
  }
  return casterSeesPoint({
    state,
    casterId: input.actorId,
    battleObserverSenses: input.input.battleObserverSenses,
    sightFacts: areaChoice.casterSightFacts,
  })
    ? null
    : invalidResult(
        state,
        "invalidFill",
        "The caster must see the ground the area fills.",
      );
}

export function resolveStationaryPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "stationary" };
    }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet) ||
    (input.fillSet.areaChoice !== undefined &&
      !("areaId" in input.fillSet.areaChoice))
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "stationary persistent area uses one table-supplied area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(
        input.invocation,
        areaOriginOf(input.releaseResource),
      ),
    ]);
  }
  const areaChoice = input.fillSet.areaChoice;
  const areaIssue = stationaryPersistentAreaChoiceIssue({
    ...input,
    areaChoice,
  });
  if (areaIssue !== null) return areaIssue;

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyStationaryPersistentAreaAreaHazardCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

export function resolveTranslatingPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "persistentAreaSaveDamage";
      readonly lifecycle: { readonly kind: "sourceTurnTranslation" };
    }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "TranslatingPersistentArea uses one table-supplied sphere area fill.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (input.fillSet.areaChoice === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.areaChoice.kind !== "anchoredPointOriginSphereArea" ||
    input.fillSet.areaChoice.areaId.length === 0
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "TranslatingPersistentArea area id must be a non-empty sphere area.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const areaChoice = input.fillSet.areaChoice;

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      applyTranslatingPersistentAreaAreaHazardCastEffect({
        state,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

// The caster's designated self-Emanation, when its fill names the area and
// each creature it leaves unaffected once, among the battle's other creatures
// (an Emanation's origin isn't in its area).
function parsedCasterDesignatedSelfEmanation(
  state: BattleState,
  actorId: CombatantId,
  area: NonNullable<
    Extract<SpellFillSet, { readonly tag: "ok" }>["areaChoice"]
  >,
):
  | {
      readonly tag: "ok";
      readonly area: BattleCasterDesignatedSelfEmanationAreaChoice;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  if (
    area.kind !== "casterDesignatedSelfEmanationArea" ||
    area.areaId.length === 0
  )
    return {
      tag: "invalid",
      message:
        "The spell's area is a casterDesignatedSelfEmanationArea: its areaId, and the unaffectedCreatureIds the caster designates.",
    };
  const ids = area.unaffectedCreatureIds;
  return new Set(ids).size === ids.length &&
    !ids.includes(actorId) &&
    ids.every((id) => state.combatants.has(id))
    ? { tag: "ok", area }
    : {
        tag: "invalid",
        message:
          "Designate each unaffected creature once, among the battle's other creatures.",
      };
}

// The caster's self-Emanation, when its fill names the area and, for a spell
// whose caster designates unaffected creatures, each one once among the
// battle's other creatures.
function parsedOriginAttachedSelfEmanation(
  state: BattleState,
  actorId: CombatantId,
  area: NonNullable<
    Extract<SpellFillSet, { readonly tag: "ok" }>["areaChoice"]
  >,
  unaffectedCreatures: BattleOriginAttachedPersistentAreaSaveDamageInvocation["lifecycle"]["unaffectedCreatures"],
):
  | {
      readonly tag: "ok";
      readonly area:
        | BattleCasterDesignatedSelfEmanationAreaChoice
        | BattleSelfEmanationAreaChoice;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  return Match.value(unaffectedCreatures).pipe(
    Match.when("casterDesignatesAtCasting", () =>
      parsedCasterDesignatedSelfEmanation(state, actorId, area),
    ),
    Match.when("noneDesignated", () =>
      area.kind === "selfEmanationArea" && area.areaId.length > 0
        ? { tag: "ok" as const, area }
        : {
            tag: "invalid" as const,
            message: "A moving Emanation uses one self-Emanation area fill.",
          },
    ),
    Match.exhaustive,
  );
}

// The damage type the casting deals: the one the caster picked, when the
// spell offers a choice, or the spell's own. The fill-set parser already
// refuses a pick for a spell whose damage type is fixed.
function originAttachedCastDamageType(
  invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation,
  damageTypeChoice: Extract<
    SpellFillSet,
    { readonly tag: "ok" }
  >["damageTypeChoice"],
):
  | { readonly tag: "ok"; readonly damageType: DamageType }
  | { readonly tag: "needsChoice"; readonly hole: BattleDamageTypeChoiceHole }
  | { readonly tag: "invalid"; readonly message: string } {
  return Match.value(invocation.damage).pipe(
    Match.when({ kind: "fixed" }, ({ damageType }) => ({
      tag: "ok" as const,
      damageType,
    })),
    Match.when({ kind: "castingChoice" }, (damage) => {
      if (damageTypeChoice === undefined)
        return {
          tag: "needsChoice" as const,
          hole: spellDamageTypeChoiceHole({ ...invocation, damage }),
        };
      const damageType = damage.damageTypeChoices.find(
        (choice) => choice === damageTypeChoice.value,
      );
      return damageType === undefined
        ? {
            tag: "invalid" as const,
            message: "The damage type must be one the spell offers.",
          }
        : { tag: "ok" as const, damageType };
    }),
    Match.exhaustive,
  );
}

export function resolveOriginAttachedPersistentAreaAreaHazardSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: BattleOriginAttachedPersistentAreaSaveDamageInvocation;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  const { state } = input.input;
  const { areaChoice } = input.fillSet;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    areaOngoingSpellFillSetHasUnrelatedFills({
      ...input.fillSet,
      damageTypeChoice: undefined,
    })
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "A moving Emanation uses its area and damage type fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const damageType = originAttachedCastDamageType(
    input.invocation,
    input.fillSet.damageTypeChoice,
  );
  // Each answer is judged as it is given, before the other question is asked:
  // once accepted it can't be given again.
  if (damageType.tag === "invalid")
    return invalidResult(state, "invalidFill", damageType.message);
  if (areaChoice === undefined) {
    return needsHolesResult(state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
      ...(damageType.tag === "needsChoice" ? [damageType.hole] : []),
    ]);
  }
  const area = parsedOriginAttachedSelfEmanation(
    state,
    input.actorId,
    areaChoice,
    input.invocation.lifecycle.unaffectedCreatures,
  );
  if (area.tag === "invalid")
    return invalidResult(state, "invalidFill", area.message);
  if (damageType.tag === "needsChoice") {
    return needsHolesResult(state, input.input.subject, [damageType.hole]);
  }
  return resolveAreaOngoingSpellEffect({
    state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource: ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (next) =>
      applyOriginAttachedPersistentAreaAreaHazardCastEffect({
        state: next,
        actorId: input.actorId,
        area: area.area,
        damageType: damageType.damageType,
        invocation: input.invocation,
      }),
  });
}

// Without Concentration a caster can have several manifestations standing, so
// each needs an area id of its own: an effect replaces its caster's earlier one
// of the same casting and area id.
function casterManifestationHoldsArea(
  state: BattleState,
  casterId: CombatantId,
  areaId: BattleAreaId,
): boolean {
  return (
    state.combatants
      .get(casterId)
      ?.activeEffects.some(
        (effect) =>
          effect.kind === "persistentAreaSaveDamage" &&
          (effect.lifecycle === "spatialManifestation" ||
            effect.lifecycle === "sourceTurnStrike") &&
          effect.areaId === areaId,
      ) === true
  );
}

/**
 * Casts a spell that puts a manifestation in an unoccupied space its caster
 * can see (Guardian of Faith, Faithful Hound, Conjure Animals). The table
 * places it, and says what the caster's view of the space is.
 */
export function resolveSpatialManifestationPersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation:
    | BattleSpatialManifestationPersistentAreaSaveDamageInvocation
    | BattleSourceTurnStrikePersistentAreaSaveDamageInvocation
    | BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult {
  const { state, battleObserverSenses } = input.input;
  const { areaChoice } = input.fillSet;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaOngoingSpellFillSetHasUnrelatedFills(input.fillSet)) {
    return invalidResult(
      state,
      "invalidFill",
      "A manifestation in a space uses its area fill alone.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (areaChoice === undefined) {
    return needsHolesResult(state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  if (areaChoice.kind !== "unoccupiedSpaceOriginEmanationArea") {
    return invalidResult(
      state,
      "invalidFill",
      "A manifestation in a space uses one unoccupied-space-origin Emanation area fill.",
    );
  }
  if (
    !casterSeesPoint({
      state,
      casterId: input.actorId,
      battleObserverSenses,
      sightFacts: areaChoice.casterSightFacts,
    })
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "The caster must see the unoccupied space the manifestation appears in.",
    );
  }
  const { rangeFeet } = input.invocation;
  if (areaChoice.casterSightFacts.distanceFeet > rangeFeet) {
    return invalidResult(
      state,
      "invalidFill",
      `The space the manifestation appears in must be within ${rangeFeet} feet of the caster.`,
    );
  }
  if (casterManifestationHoldsArea(state, input.actorId, areaChoice.areaId)) {
    return invalidResult(
      state,
      "invalidFill",
      "Another manifestation of the caster already has this area id.",
    );
  }
  const reactionWindow = maybeOpenSpellCastReactionWindow(input, [], {
    kind: "magicAction",
  });
  if (reactionWindow !== null) return reactionWindow;
  return resolveAreaOngoingSpellEffect({
    state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource: ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (next) =>
      stateWithCastManifestation({
        state: next,
        actorId: input.actorId,
        areaId: areaChoice.areaId,
        invocation: input.invocation,
      }),
  });
}

function stateWithCastManifestation({
  invocation,
  ...cast
}: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly areaId: BattleAreaId;
  readonly invocation:
    | BattleSpatialManifestationPersistentAreaSaveDamageInvocation
    | BattleSourceTurnStrikePersistentAreaSaveDamageInvocation
    | BattleCasterMoveRepositionPersistentAreaSaveDamageInvocation;
}): BattleState {
  return Match.value(invocation).pipe(
    Match.when({ lifecycle: { kind: "spatialManifestation" } }, (guardian) =>
      applySpatialManifestationPersistentAreaCastEffect({
        ...cast,
        invocation: guardian,
      }),
    ),
    Match.when({ lifecycle: { kind: "sourceTurnStrike" } }, (striker) =>
      applySourceTurnStrikePersistentAreaCastEffect({
        ...cast,
        invocation: striker,
      }),
    ),
    Match.when({ lifecycle: { kind: "casterMoveReposition" } }, (pack) =>
      applyCasterMoveRepositionPersistentAreaCastEffect({
        ...cast,
        invocation: pack,
      }),
    ),
    Match.exhaustive,
  );
}

export function resolveDirectionalPersistentAreaSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "directionalPersistentArea" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly releaseResource?: AreaOngoingSpellReleaseResource;
}): BattleResolutionResult {
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.targetId !== undefined ||
    input.fillSet.objectTarget !== undefined ||
    input.fillSet.targetAllocation !== undefined ||
    input.fillSet.targetList !== undefined ||
    input.fillSet.areaChoice !== undefined ||
    input.fillSet.attackRoll !== undefined ||
    input.fillSet.skillChoice !== undefined ||
    input.fillSet.targetAbilityChoices !== undefined ||
    input.fillSet.abilityChoice !== undefined ||
    input.fillSet.compelledBehaviorOptionChoice !== undefined ||
    input.fillSet.damageTypeChoice !== undefined ||
    input.fillSet.concentrationSavingThrows.length > 0 ||
    input.fillSet.damageDispositions.length > 0 ||
    input.fillSet.damageRoll !== undefined ||
    input.fillSet.movement !== undefined ||
    input.fillSet.spellDamageReductionRolls.length > 0 ||
    input.fillSet.attackBurstDamageRoll !== undefined ||
    input.fillSet.healingRoll !== undefined
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "directional persistent area uses one Line-area Saving Throw fill.",
    );
  }
  /* v8 ignore stop -- @preserve */

  const metamagicSelections = spellSaveSelectionState({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    fills: input.input.fills,
    metamagicApplications: input.metamagicApplications,
    targetId: undefined,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (metamagicSelections.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      metamagicSelections.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (metamagicSelections.tag === "needsHoles") {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      metamagicSelections.holes,
    );
  }
  const savingThrowHole = spellSavingThrowOutcomeHole(
    input.input.state,
    input.actorId,
    input.invocation,
    {
      metamagicSelections: metamagicSelections,
      targetSelection: spellFillSetTargetSelection(input.fillSet),
    },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowOutcomes = input.fillSet.savingThrowOutcomes;
  const savingThrowValidation = resolveSavingThrowOutcomes({
    value: savingThrowOutcomes,
    invocation: input.invocation,
    state: input.input.state,
    actorId: input.actorId,
    targetId: undefined,
    targetListIds: undefined,
    metamagicSelections,
    options:
      input.releaseResource?.kind === "storedGlyphSpellRelease"
        ? {
            selfOriginAreaAnchorId:
              input.releaseResource.selfOriginAreaAnchorId,
          }
        : {},
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !("area" in savingThrowValidation.success) ||
    savingThrowValidation.success.area.kind !== "directionalPersistentAreaArea"
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "directional persistent area requires Line area and direction facts.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const area: Extract<
    BattleSpellAreaChoice,
    { readonly kind: "directionalPersistentAreaArea" }
  > = savingThrowValidation.success.area;
  const failedTargetIds = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  const areaValidation = validateDirectionalPersistentAreaAreaPushFacts({
    area,
    failedTargetIds,
    pushDistanceFeet: input.invocation.pushDistanceFeet,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (areaValidation !== null) {
    return invalidResult(input.input.state, "invalidFill", areaValidation);
  }
  /* v8 ignore stop -- @preserve */
  if (failedTargetIds.length > 0) {
    const saveFailedReactionWindow = maybeOpenInterruptWindow(
      input.input.state,
      {
        trigger: "saveFailed",
        targetId: failedTargetIds[0]!,
        sourceProcedureRef: input.invocation.sourceProcedureRef,
        continuation: spellReplayContinuation(input.input),
      },
      input.input.handledInterruptTrigger,
    );
    if (saveFailedReactionWindow !== null) {
      return saveFailedReactionWindow;
    }
  }

  return resolveAreaOngoingSpellEffect({
    state: input.input.state,
    actorId: input.actorId,
    invocation: input.invocation,
    resource:
      input.releaseResource ??
      ordinarySpellCastResource(input.metamagicApplications),
    applyEffect: (state) =>
      battleAfterAreaPushes(
        applyDirectionalPersistentAreaCastEffect({
          state,
          actorId: input.actorId,
          area,
          invocation: input.invocation,
          heightenedSpellTargetId:
            metamagicSelections.heightenedSpellTargetId ?? null,
          featureProtectedTargetIds:
            metamagicSelections.featureProtectedTargetIds,
        }),
        area,
      ),
  });
}
