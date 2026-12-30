// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SIPHONING_ATTACK_REPEAT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-siphoning-attack-repeat
// Spell target holes and target legality validation extracted from spells-holes-fills.ts.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-contact-damage
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy spell.invocation-glyph-stored-summon-object-placement
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-magical-effect-interdiction
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-range-increase
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-object-light spell.invocation-dancing-lights-movable-dim-light
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_MAGICAL_EFFECT_INTERDICTION BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE BATTLE.SPELL.CHAINED_ATTACK_SEQUENCE BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.OBJECT_LIGHT_EMITTER_LIFECYCLE BATTLE.SPELL.DANCING_LIGHTS_EMITTER_LIFECYCLE

import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { optionalProperty } from "../optional-property.ts";
import { spellAttackFactRequests } from "./attack-target-fact-requests.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import {
  directTargetCover,
  type DirectTargetCover,
} from "@dnd/shared-algebras/cover-algebra";
import { spellAttackHasSiphoningRepeat } from "../creature-spell-procedure.ts";
import { linkedDefenseCastFactRequests } from "./linked-defense-damage-share.ts";
import { spellDamageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { SIZES, type MovementFeet, type Size } from "@dnd/shared/types";
import { Match, Result } from "effect";
import {
  type BattleObjectContactTargetsHole,
  type BattleExecutableSpellInvocation,
  type BattleHoleId,
  type BattleCompelledBehaviorOption,
  type BattleCompelledBehaviorOptionChoiceHole,
  type BattleMovableLightPlacementHole,
  type BattleSelfTransformationModeChoiceHole,
  type BattleSpellTargetAllocation,
  type BattleSpatialMeleeSpellAttackProxyPosition,
  type BattleSpellAreaChoiceHole,
  type BattleSpatialMeleeSpellAttackProxyPositionHole,
  type BattleSpellTargetAllocationHole,
  type BattleSpellTargetListHole,
  type BattleSpellTargetListSpatialFact,
  type BattleState,
  type BattleTeleportDestinationHole,
  type BattleWeaponEnhancementTargetItemHole,
  type BattleObjectLightTargetFactRequest,
  type BattleObjectTargetChoiceHole,
  type BattleSpellObjectTargetSpatialFactRequest,
  type BattleChosenTargetFactRequest,
  type BattleForceTargetFactRequest,
  type BattleTargetChoiceHole,
  type BattleTargetSpatialFact,
  type BattleSpellCurseChoiceHole,
  type TargetListSpellInvocation,
  type BattleFill,
  type BattleNotTakenFill,
} from "../battle-state-execution.ts";
import {
  ATTACK_TARGET_HOLE_ID,
  ATTACK_TARGET_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import { COMPELLED_BEHAVIOR_OPTIONS } from "./domain-constants.ts";
import {
  distantSpellRangeModifierForApplications,
  type DistantSpellRangeModifierFact,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";
import {
  legalRepeatedDamageAllocationInvocationFacts,
  repeatedDamageAllocationAdmissionFactsForInvocation,
  repeatedDamageAllocationInvocationCanAffectTargets,
  repeatedDamageAllocationInvocationFacts,
  repeatedDamageAllocationTargetCardinality,
} from "./spell-procedure-profiles/repeated-damage-allocation-facts.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import {
  type BattleObjectId,
  type BattleProcedureExecutionRef,
  type BattleTablePositionId,
  type CombatantId,
} from "../identity.ts";
import {
  spellSpeaksToItsTarget,
  spellTargetHasNonSpatialPrerequisites,
} from "./spell-target-prerequisites.ts";
import {
  spellTargetCouldBeSeen,
  spellTargetSightIssue,
} from "./spell-target-sight.ts";
import { targetSightRequest } from "./visible-creature-choice.ts";
import {
  singleTargetSpellRangeFeet,
  spellAttackSequencePartName,
} from "./spells-execution-facts.ts";
import {
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;

type SingleCreatureOrObjectSpellAttackDamageInvocation = Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure:
      | "heldLightHurl"
      | "spellAttackSequence"
      | "spellAttackDamage";
  }
>;
type SpellAttackSequenceInvocation = Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "spellAttackSequence" }
>;
type SpellAttackSequenceObjectTargetHoleInvocation =
  SpellAttackSequenceInvocation;
type SingleObjectSpellInvocation =
  | Exclude<
      SingleCreatureOrObjectSpellAttackDamageInvocation,
      { readonly procedure: "spellAttackSequence" }
    >
  | SpellAttackSequenceObjectTargetHoleInvocation
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage";
      }
    >
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectLight";
      }
    >;

type MechanicalTargetListSpellInvocation =
  import("../battle-state-execution.ts").TargetListSpellInvocationOf<RuntimeSpellProcedure>;
type WeaponAttackDamageEnhancementSpellExecution = Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "weaponAttackDamageEnhancement" }
>;

export type SpellTargetLegalityOptions = {
  readonly spatialMeleeSpellAttackProxyPositionId?: BattleTablePositionId;
  /**
   * Where the spell's attack originates. A chained leap originates at the
   * previous target (A59), so the caster's `spellTarget` distance and cover
   * don't refuse it; the leap fact's own range and cover do.
   */
  readonly attackOrigin?: "caster" | "previousTarget";
};
export type ObjectLightTargetFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "spellObjectLightTarget"
      | "spellDistantObjectLightTarget"
      | "spellTouchedObjectTarget"
      | "spellDistantTouchedObjectTarget";
  }
>;
type ObjectTargetSightFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellObjectTargetSight" }
>;
type ObjectIgnitionFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellObjectIgnition" }
>;
type ManufacturedMetalObjectTargetFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellManufacturedMetalObjectTarget" }
>;
type ObjectLightInvocation = BattleExecutableSpellInvocation<
  Extract<RuntimeSpellProcedure, { readonly procedure: "objectLight" }>
>;

/** The answer that a spell's attack, which its caster needn't make, isn't made. */
export function isTargetNotTaken(fill: BattleFill): fill is BattleNotTakenFill {
  return fill.kind === "notTaken" && fill.holeId === ATTACK_TARGET_HOLE_ID;
}

function spellTargetFactRequest(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): Pick<
  BattleTargetChoiceHole,
  | "spellTargetSpatialFactRequest"
  | "targetSpatialFactRequest"
  | "acceptsNotTaken"
> {
  if (invocation.procedure === "spatialMeleeSpellAttackProxy") {
    // SRD 5.2.1 "Spiritual Weapon": "you can immediately make one melee spell
    // attack against one creature within 5 feet of the force".
    return {
      acceptsNotTaken: true,
      targetSpatialFactRequest: spatialMeleeSpellAttackProxyTargetFactRequest(
        actorId,
        invocation,
      ),
    };
  }
  if (invocation.procedure === "fallingCreatureMitigationReaction") return {};
  const { spellTargetSpatialFactRequest: request } =
    ordinarySpellTargetSpatialFactRequest(actorId, invocation);
  return request === undefined
    ? {}
    : {
        spellTargetSpatialFactRequest: {
          ...request,
          ...(spellInvocationRequiresKnownWillingTarget(invocation)
            ? { requiresKnownWillingTarget: true as const }
            : {}),
          ...(spellSavesOnlyUnwillingTargets(invocation)
            ? { asksWhetherTargetIsWilling: true as const }
            : {}),
        },
      };
}

/** The creatures that the caster can choose before the table places them. */
function spellTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): readonly CombatantId[] {
  return combatantIdsReachableBy(state, actorId).filter((id) =>
    spellTargetCanBeChosen(state, actorId, id, invocation),
  );
}

/** What of a target doesn't depend on where the table places it. */
function spellTargetCanBeChosen(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    spellTargetHasNonSpatialPrerequisites(
      state,
      actorId,
      targetId,
      invocation,
    ) &&
    (!spellTargetMustBeSeen(invocation) ||
      spellTargetCouldBeSeen(state, actorId, targetId, invocation))
  );
}

/** The question's request for what the caster sees of its targets, if it must see them. */
function spellTargetSightRequestField(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  targetIds: readonly CombatantId[],
): Pick<BattleTargetChoiceHole, "targetSightRequest"> {
  return spellTargetMustBeSeen(invocation)
    ? {
        targetSightRequest: targetSightRequest({
          kind: "actorSeesTarget",
          state,
          actorId,
          targetIds,
          battleObserverSenses: undefined,
        }),
      }
    : {};
}

export function spellTargetHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): BattleTargetChoiceHole {
  const choices = spellTargetChoices(state, actorId, invocation).filter((id) =>
    spatialMeleeSpellAttackProxyRepeatTargetingAllows(invocation, id),
  );
  return {
    kind: "targetChoice",
    holeId: ATTACK_TARGET_HOLE_ID,
    holeInstanceKey: ATTACK_TARGET_HOLE_INSTANCE,
    label: `Spell target`,
    procedureRef: invocation.sourceProcedureRef,
    requiresTableSpatialFact: true,
    ...spellTargetFactRequest(actorId, invocation),
    ...spellTargetSightRequestField(state, actorId, invocation, choices),
    ...spellAttackFactRequests(state, actorId, invocation, choices),
    ...(invocation.procedure === "linkedDefenseResistanceDamageShare"
      ? {
          linkedEffectFactRequests: linkedDefenseCastFactRequests(
            actorId,
            invocation,
          ),
        }
      : {}),
    ...spellDamageTakenReactionRequestsField(state, {
      casterId: actorId,
      invocation,
      targetIds: choices,
      distanceIsAsked: spellAttackRequiresExactDistance(invocation),
    }),
    ...(spellTargetRequiresAttackRollRelationshipFact(invocation) &&
    ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId: actorId,
          },
        }
      : {}),
    choices,
  };
}

type InterdictionRequestField =
  | "spellTargetSpatialFactRequest"
  | "spellLeapTargetSpatialFactRequest"
  | "spellAttackFactRequests"
  | "damageTakenReactionRequests";

/** What the question for a warded target's replacement asks as the first one did, and the creatures it offers. */
export const spellTargetInterdictionRequests = (
  hole: Pick<
    BattleTargetChoiceHole,
    InterdictionRequestField | "targetSpatialFactRequest" | "choices"
  >,
): Pick<BattleTargetChoiceHole, InterdictionRequestField> & {
  readonly targetSpatialFactRequest?: BattleForceTargetFactRequest;
  readonly targetChoices: readonly CombatantId[];
} => ({
  targetChoices: hole.choices,
  ...(hole.targetSpatialFactRequest?.kind ===
  "spatialMeleeSpellAttackProxyTargetWithinReach"
    ? { targetSpatialFactRequest: hole.targetSpatialFactRequest }
    : {}),
  ...optionalProperty(
    "spellTargetSpatialFactRequest",
    hole.spellTargetSpatialFactRequest,
  ),
  ...optionalProperty(
    "spellLeapTargetSpatialFactRequest",
    hole.spellLeapTargetSpatialFactRequest,
  ),
  ...optionalProperty("spellAttackFactRequests", hole.spellAttackFactRequests),
  ...optionalProperty(
    "damageTakenReactionRequests",
    hole.damageTakenReactionRequests,
  ),
});

export function spellTargetRequiresAttackRollRelationshipFact(
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    invocation.procedure === "spellAttackDamage" ||
    invocation.procedure === "spellAttackSequence" ||
    invocation.procedure === "heldLightHurl" ||
    invocation.procedure === "spellCreatedHeldObjectAttack" ||
    invocation.procedure === "spatialMeleeSpellAttackProxy" ||
    invocation.procedure === "weaponAttackOverride" ||
    invocation.procedure === "spellHostedWeaponAttack" ||
    invocation.procedure === "attackBurstSaveDamage" ||
    invocation.procedure === "chainedSpellAttackDamage"
  );
}

function spatialMeleeSpellAttackProxyRepeatTargetingAllows(
  invocation: RuntimeSpellProcedure,
  targetId: CombatantId,
): boolean {
  return (
    invocation.procedure !== "spatialMeleeSpellAttackProxy" ||
    invocation.operation !== "repositionAndAttack" ||
    invocation.repeatTargeting.kind === "unrestricted" ||
    invocation.repeatTargeting.combatantId === targetId
  );
}

export function spatialMeleeSpellAttackProxyPositionHole(
  invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "spatialMeleeSpellAttackProxy" }
  >,
): BattleSpatialMeleeSpellAttackProxyPositionHole {
  const mode =
    invocation.operation === "createAndAttack" ? "cast" : "reposition";
  const maxDistanceFeet =
    invocation.operation === "createAndAttack"
      ? invocation.rangeFeet
      : invocation.repeatMoveMaxFeet;
  const key = `battle:spatial-melee-spell-attack-proxy-force-position:${invocation.procedure}:${mode}`;
  return {
    kind: "spatialMeleeSpellAttackProxyPosition",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: mode === "cast" ? `Spell force position` : `Spell force reposition`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    mode,
    maxDistanceFeet,
    requiresTableSpatialFact: true,
  };
}

export function spatialMeleeSpellAttackProxyPositionInvalidReason(
  forcePosition: BattleSpatialMeleeSpellAttackProxyPosition,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spatialMeleeSpellAttackProxy" }
  >,
): string | null {
  if (invocation.operation === "createAndAttack") {
    if (forcePosition.mode !== "cast") {
      return "spatial melee spell-attack proxy cast requires a cast force-position fill.";
    }
    if (
      !Number.isInteger(forcePosition.distanceFromCasterFeet) ||
      forcePosition.distanceFromCasterFeet < 0 ||
      forcePosition.distanceFromCasterFeet > invocation.rangeFeet
    ) {
      return "spatial melee spell-attack proxy force placement must be within the spell range.";
    }
    return null;
  }
  if (forcePosition.mode !== "reposition") {
    return "spatial melee spell-attack proxy repeat attack requires a reposition fill.";
  }
  if (
    !Number.isInteger(forcePosition.moveDistanceFeet) ||
    forcePosition.moveDistanceFeet < 0 ||
    forcePosition.moveDistanceFeet > invocation.repeatMoveMaxFeet
  ) {
    return "spatial melee spell-attack proxy force movement exceeds the spell's maximum.";
  }
  return null;
}

export function spellAttackSequencePartTargetHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "spellAttackSequence" }
    >
  >,
  partIndex: number,
): BattleTargetChoiceHole {
  const holeKey = spellAttackSequencePartTargetHoleKey(invocation, partIndex);
  const partName = spellAttackSequencePartName();
  const choices = spellTargetChoices(state, actorId, invocation);
  return {
    kind: "targetChoice",
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell ${partName} ${partIndex + 1} target`,
    procedureRef: invocation.sourceProcedureRef,
    requiresTableSpatialFact: true,
    spellTargetSpatialFactRequest: {
      casterId: actorId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      rangeFeet: invocation.rangeFeet,
      visibility: "notSpecifiedByProcedure",
      requiresExactDistance: true,
      requiresEnemyProximityQualification: true,
    },
    ...spellAttackFactRequests(state, actorId, invocation, choices),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId: actorId,
          },
        }
      : {}),
    ...spellDamageTakenReactionRequestsField(state, {
      casterId: actorId,
      invocation,
      targetIds: choices,
      distanceIsAsked: spellAttackRequiresExactDistance(invocation),
    }),
    choices,
  };
}

export function spellAttackSequencePartTargetHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
): BattleHoleId {
  return holeId(spellAttackSequencePartTargetHoleKey(invocation, partIndex));
}

function spellAttackSequencePartTargetHoleKey(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
): string {
  return `battle:spell:attack-sequence-part-target:${invocation.procedure}:${partIndex}`;
}

export function spellObjectTargetHole(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SingleObjectSpellInvocation>,
  distantRange: DistantSpellRangeModifierFact | null = null,
): BattleObjectTargetChoiceHole {
  const holeKey = `battle:spell:object-target:${invocation.procedure}`;
  return {
    kind: "objectTargetChoice",
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell object target`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    requiresTableSpatialFact: true,
    ...("attackKind" in invocation
      ? {
          spellObjectTargetSpatialFactRequest:
            spellObjectAttackSpatialFactRequest(actorId, invocation),
        }
      : {}),
    ...(invocation.procedure === "objectContactDamage"
      ? {
          targetSpatialFactRequest: {
            kind: "spellManufacturedMetalObjectTarget",
            casterId: actorId,
            sourceProcedureRef: invocation.sourceProcedureRef,
            rangeFeet: invocation.rangeFeet,
            casterCanSeeObject: true,
          },
        }
      : {}),
    ...(invocation.procedure === "objectLight"
      ? {
          targetSpatialFactRequest: objectLightTargetFactRequest(
            actorId,
            invocation,
            distantRange,
          ),
        }
      : {}),
  };
}

/**
 * The table facts a spell attack against an object asks for. SRD "Unseen
 * Attackers and Targets": an attack roll against a target you can't see has
 * Disadvantage, so every such attack asks whether the caster can see the
 * object; the engine never infers sight from geometry. A ranged spell attack
 * also asks for the exact distance and the enemies near the caster.
 */
function spellObjectAttackSpatialFactRequest(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<SingleObjectSpellInvocation, { readonly attackKind: unknown }>
  >,
): BattleSpellObjectTargetSpatialFactRequest {
  const sightRequest = {
    casterId: actorId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    rangeFeet: invocation.rangeFeet,
    requiresAttackerSight: true,
    ...(spellAttackIgnitesObject(invocation)
      ? { requiresObjectIgnition: true as const }
      : {}),
  } as const;
  return spellAttackRequiresExactDistance(invocation)
    ? {
        ...sightRequest,
        requiresExactDistance: true,
        requiresEnemyProximityQualification: true,
      }
    : sightRequest;
}

export function spellAttackSequencePartObjectTargetHole(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SpellAttackSequenceObjectTargetHoleInvocation>,
  partIndex: number,
): BattleObjectTargetChoiceHole {
  const holeKey = spellAttackSequencePartObjectTargetHoleKey(
    invocation,
    partIndex,
  );
  const partName = spellAttackSequencePartName();
  return {
    kind: "objectTargetChoice",
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell ${partName} ${partIndex + 1} object target`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    requiresTableSpatialFact: true,
    spellObjectTargetSpatialFactRequest: spellObjectAttackSpatialFactRequest(
      actorId,
      invocation,
    ),
  };
}

export function spellAttackSequencePartObjectTargetHoleId(
  invocation: SpellAttackSequenceInvocation,
  partIndex: number,
): BattleHoleId {
  return holeId(
    spellAttackSequencePartObjectTargetHoleKey(invocation, partIndex),
  );
}

function spellAttackSequencePartObjectTargetHoleKey(
  invocation: SpellAttackSequenceInvocation,
  partIndex: number,
): string {
  return `battle:spell:attack-sequence-part-object-target:${invocation.procedure}:${partIndex}`;
}

export function spellObjectTargetHoleId(
  invocation: SingleObjectSpellInvocation,
): BattleHoleId {
  return holeId(`battle:spell:object-target:${invocation.procedure}`);
}

export function weaponAttackDamageEnhancementTargetItemHole(
  invocation: BattleExecutableSpellInvocation<WeaponAttackDamageEnhancementSpellExecution>,
): BattleWeaponEnhancementTargetItemHole {
  const holeKey = `battle:spell:weapon-attack-damage-enhancement-target-item:${invocation.procedure}`;
  return {
    kind: "weaponAttackDamageEnhancementTargetItem",
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell target item`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    requiresTableItemFact: true,
  };
}

export function weaponAttackDamageEnhancementTargetItemHoleId(
  invocation: WeaponAttackDamageEnhancementSpellExecution,
): BattleHoleId {
  return holeId(
    `battle:spell:weapon-attack-damage-enhancement-target-item:${invocation.procedure}`,
  );
}

export function spellObjectContactTargetsHole(input: {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
      }
    >
  >;
  readonly requiresObjectWithinRange: boolean;
}): BattleObjectContactTargetsHole {
  const holeIdForSelection = spellObjectContactTargetsHoleId({
    procedure: input.invocation.procedure,
    objectId: input.objectId,
  });
  return {
    kind: "objectContactTargets",
    holeId: holeIdForSelection,
    holeInstanceKey: holeInstanceKey(holeIdForSelection),
    label: `Spell contact creatures`,
    objectContact: {
      sourceCombatantId: input.sourceCombatantId,
      sourceProcedureRef: objectContactDamageSourceProcedureRef(
        input.invocation,
      ),
      objectId: input.objectId,
      rangeFeet:
        input.invocation.procedure === "objectContactDamageRepeat"
          ? input.invocation.activeEffect.rangeFeet
          : input.invocation.rangeFeet,
      requiresObjectWithinRange: input.requiresObjectWithinRange,
      requestsHoldingOrWearing: true,
    },
    choices: combatantIdsReachableBy(
      input.state,
      input.sourceCombatantId,
    ).filter(
      (targetId) =>
        magicalEffectTargetsInterdictionMessage({
          state: input.state,
          source: SPELL_MAGICAL_EFFECT_SOURCE,
          targetIds: [targetId],
        }) === null,
    ),
    requiresTableSpatialFact: true,
  };
}

export function objectContactDamageSourceProcedureRef(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
      }
    >
  >,
): BattleProcedureExecutionRef {
  return invocation.procedure === "objectContactDamageRepeat"
    ? invocation.activeEffect.sourceProcedureRef
    : invocation.sourceProcedureRef;
}

export function spellObjectContactTargetsHoleId(input: {
  readonly procedure: "objectContactDamage" | "objectContactDamageRepeat";
  readonly objectId: BattleObjectId;
}): BattleHoleId {
  return holeId(
    `battle:spell:object-contact-targets:${input.procedure}:${input.objectId}`,
  );
}

export function spellMovableLightPlacementHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "movableLightManifestation" }
    >
  >,
  form: BattleMovableLightPlacementHole["form"],
  activeLightIds: readonly BattleMovableLightPlacementHole["activeLightIds"][number][],
): BattleMovableLightPlacementHole {
  const mode = invocation.operation === "reposition" ? "reposition" : "cast";
  const holeKey = `battle:spell:movable-light-placement:${invocation.procedure}:${invocation.operation}:${form}`;
  return {
    kind: "movableLightPlacement",
    holeId: holeId(holeKey),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell placement`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    mode,
    form,
    activeLightIds,
    rangeFeet: invocation.rangeFeet,
    maxMoveFeet: invocation.maxMoveFeet,
    spacingFeet: invocation.spacingFeet,
    requiresTableSpatialFact: true,
  };
}

export function spellMovableLightPlacementHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "movableLightManifestation" }
  >,
  form: BattleMovableLightPlacementHole["form"],
): BattleHoleId {
  return holeId(
    `battle:spell:movable-light-placement:${invocation.procedure}:${invocation.operation}:${form}`,
  );
}

export function spellTargetAllocationHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "repeatedDamageAllocation" }
  >,
): BattleHoleId {
  return holeId(`battle:spell:target-allocation:${invocation.procedure}`);
}

export function spellTargetAllocationHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "repeatedDamageAllocation" }
    >
  >,
): BattleSpellTargetAllocationHole {
  const holeKey = `battle:spell:target-allocation:${invocation.procedure}`;
  const choices = spellTargetChoices(state, actorId, invocation);
  return {
    kind: "spellTargetAllocation",
    holeId: spellTargetAllocationHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell target allocation`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    allocationCount: repeatedDamageAllocationTargetCardinality(
      repeatedDamageAllocationAdmissionFactsForInvocation(invocation),
    ).maximumTargetCount,
    requiresTableSpatialFact: true,
    spellTargetSpatialFactRequest: {
      casterId: actorId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      rangeFeet: invocation.rangeFeet,
      visibility: "requiresSight",
      asksForCover: true,
    },
    ...spellTargetSightRequestField(state, actorId, invocation, choices),
    ...spellDamageTakenReactionRequestsField(state, {
      casterId: actorId,
      invocation,
      targetIds: choices,
      distanceIsAsked: spellAttackRequiresExactDistance(invocation),
    }),
    choices,
  };
}

export function spellTargetListHoleId(
  invocation: Pick<RuntimeSpellProcedure, "procedure">,
): BattleHoleId {
  return holeId(`battle:spell:target-list:${invocation.procedure}`);
}

export function spellTargetListHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
): BattleSpellTargetListHole {
  const holeKey = `battle:spell:target-list:${invocation.procedure}`;
  const choices = spellTargetChoices(state, actorId, invocation);
  return {
    kind: "spellTargetList",
    holeId: spellTargetListHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell targets`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    minTargets: invocation.targeting.minTargets,
    maxTargets: targetListHoleMaxTargets(invocation, choices.length),
    spatialTargeting:
      invocation.targeting.kind === "pointOriginSphereTargetList"
        ? {
            kind: "pointOriginSphere",
            radiusFeet: invocation.targeting.area.radiusFeet,
          }
        : { kind: "individualTargets" },
    requiresTableSpatialFact: true,
    ...spellTargetListFactRequest(actorId, invocation),
    ...spellTargetSightRequestField(state, actorId, invocation, choices),
    ...spellDamageTakenReactionRequestsField(state, {
      casterId: actorId,
      invocation,
      targetIds: choices,
      distanceIsAsked: spellAttackRequiresExactDistance(invocation),
    }),
    ...(spellInvocationRequiresKnownWillingTarget(invocation)
      ? { requiresKnownWillingTargets: true as const }
      : {}),
    ...(spellSpeaksToItsTarget(invocation)
      ? {
          targetHearingFactRequest: targetHearingFactRequest(
            actorId,
            invocation,
          ),
        }
      : {}),
    ...(targetListTargetingRequiresCaster(invocation.targeting)
      ? { requiresCasterAmongTargets: true as const }
      : {}),
    ...("saveRollModeRule" in invocation &&
    invocation.saveRollModeRule?.kind === "hostileTarget"
      ? {
          relationshipFactRequest: {
            kind: "spellTargetIsHostileToCaster" as const,
            casterId: actorId,
            sourceProcedureRef: invocation.sourceProcedureRef,
          },
        }
      : {}),
    choices,
  };
}

/** The spell speaks to its target, which must hear and understand the caster. */
const targetHearingFactRequest = (
  casterId: CombatantId,
  { sourceProcedureRef }: BattleExecutableSpellInvocation,
): BattleChosenTargetFactRequest<"spellTargetHearsAndUnderstandsCaster"> => ({
  kind: "spellTargetHearsAndUnderstandsCaster",
  casterId,
  sourceProcedureRef,
});

function spellTargetListFactRequest(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
): Pick<
  BattleSpellTargetListHole,
  | "spellTargetSpatialFactRequest"
  | "targetSpatialFactRequest"
  | "sphereTargetsFactRequest"
> {
  if (invocation.targeting.kind === "pointOriginSphereTargetList")
    return {
      sphereTargetsFactRequest: {
        kind: "spellTargetsInPointOriginSphere",
        casterId: actorId,
        sourceProcedureRef: invocation.sourceProcedureRef,
        radiusFeet: invocation.targeting.area.radiusFeet,
      },
    };
  return invocation.procedure === "fallingCreatureMitigationReaction"
    ? {
        targetSpatialFactRequest: fallingCreatureTargetFactRequest(
          actorId,
          invocation,
        ),
      }
    : ordinarySpellTargetSpatialFactRequest(actorId, invocation);
}

/**
 * Haste, Magic Missile, Enlarge/Reduce and Levitate, whose text needs a target
 * "you can see". Resilient Sphere's doesn't: "a Large or smaller creature or
 * object within range".
 */
const PROCEDURES_THAT_SEE_THEIR_TARGET = [
  "compositeTargetBuffWithAftermath",
  "repeatedDamageAllocation",
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
] as const satisfies readonly RuntimeSpellProcedure["procedure"][];

/** The spells whose text says that their caster can see the target. */
const spellTargetMustBeSeen = (
  invocation: BattleExecutableSpellInvocation,
): boolean =>
  ("visibility" in invocation && invocation.visibility === "caster_can_see") ||
  PROCEDURES_THAT_SEE_THEIR_TARGET.some(
    (procedure) => procedure === invocation.procedure,
  ) ||
  spellSpeaksToItsTarget(invocation);

/**
 * How far from the caster a stated distance may put the target. A familiar can
 * deliver a Touch attack from anywhere, and then the caster's distance only
 * tells what it sees.
 */
function spellTargetFarthestFeet(
  invocation: BattleExecutableSpellInvocation,
): MovementFeet | null {
  return "attackKind" in invocation &&
    invocation.attackKind === "melee_spell_attack"
    ? null
    : spellTargetRangeFeet(invocation);
}

/** How far the spell reaches a target that its caster names, if it names one. */
function spellTargetRangeFeet(
  invocation: BattleExecutableSpellInvocation,
): MovementFeet | null {
  return "rangeFeet" in invocation
    ? invocation.rangeFeet
    : singleTargetSpellRangeFeet(invocation.spellRuleFacts.range);
}

function ordinarySpellTargetSpatialFactRequest(
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): Pick<BattleSpellTargetListHole, "spellTargetSpatialFactRequest"> {
  const rangeFeet = spellTargetRangeFeet(invocation);
  return rangeFeet === null
    ? {}
    : {
        spellTargetSpatialFactRequest: {
          casterId: actorId,
          sourceProcedureRef: invocation.sourceProcedureRef,
          rangeFeet,
          visibility: spellTargetMustBeSeen(invocation)
            ? ("requiresSight" as const)
            : ("notSpecifiedByProcedure" as const),
          ...("attackKind" in invocation
            ? {}
            : { asksForCover: true as const }),
          ...(spellAttackRequiresExactDistance(invocation)
            ? {
                requiresExactDistance: true as const,
                requiresEnemyProximityQualification: true as const,
              }
            : spellAttackHasSiphoningRepeat(invocation)
              ? { requiresExactDistance: true as const }
              : {}),
          ...(invocation.procedure === "reviveDeadCreature"
            ? { requiresSpiritDecision: true as const }
            : {}),
        },
      };
}

export function spellAttackRequiresExactDistance(
  invocation: RuntimeSpellProcedure,
): invocation is RuntimeSpellProcedure & {
  readonly attackKind: "ranged_spell_attack";
  readonly rangeFeet: MovementFeet;
} {
  // Spell Attacks expose one canonical maximum range, unlike ordinary ranged
  // weapon attacks' normal/long bands. The exact table distance is therefore
  // checked against this single range; close-combat Disadvantage is handled by
  // the separate rangedAttackEnemyProximity fact.
  return (
    "attackKind" in invocation &&
    invocation.attackKind === "ranged_spell_attack" &&
    "rangeFeet" in invocation
  );
}

export function targetListTargetingHasFixedMaximum(
  targeting: TargetListSpellInvocation["targeting"],
): targeting is TargetListSpellInvocation["targeting"] & {
  readonly maxTargets: number;
} {
  return (
    "maxTargets" in targeting && targeting.maxTargets !== "allLegalTargets"
  );
}

function targetListTargetingRequiresCaster(
  targeting: TargetListSpellInvocation["targeting"],
): boolean {
  return targeting.kind === "selfAndChosenLegalTargets";
}

function targetListHoleMaxTargets(
  invocation: MechanicalTargetListSpellInvocation,
  choiceCount: number,
): number {
  return targetListTargetingHasFixedMaximum(invocation.targeting)
    ? invocation.targeting.maxTargets
    : choiceCount;
}

export function compelledBehaviorOptionChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "compelledNextTurnBehavior" }
    >
  >,
): BattleCompelledBehaviorOptionChoiceHole {
  const holeKey = `battle:spell:compelled-behavior-option:${invocation.procedure}`;
  return {
    kind: "compelledBehaviorOptionChoice",
    holeId: compelledBehaviorOptionChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Compelled-behavior option`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: compelledBehaviorOptionChoices(invocation),
  };
}

/** The spell's options, or those that the item casting it is limited to. */
function compelledBehaviorOptionChoices({
  spellRuleFacts: { castingSource },
}: Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "compelledNextTurnBehavior" }
>): readonly BattleCompelledBehaviorOption[] {
  const printed =
    castingSource.tag === "spellAccess"
      ? castingSource.printedOptions
      : undefined;
  return printed === undefined
    ? COMPELLED_BEHAVIOR_OPTIONS
    : COMPELLED_BEHAVIOR_OPTIONS.filter((option) => printed.includes(option));
}

export function compelledBehaviorOptionChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "compelledNextTurnBehavior" }
  >,
): BattleHoleId {
  return holeId(
    `battle:spell:compelled-behavior-option:${invocation.procedure}`,
  );
}

export function spellCurseChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "saveGatedCurse" }>
  >,
): BattleSpellCurseChoiceHole {
  return {
    kind: "spellCurseChoice",
    holeId: spellCurseChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:curse-choice:${invocation.procedure}`,
    ),
    label: "Curse",
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: invocation.curses,
  };
}

export function spellCurseChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "saveGatedCurse" }
  >,
): BattleHoleId {
  return holeId(`battle:spell:curse-choice:${invocation.procedure}`);
}

export function selfTransformationModeChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "selfTransformationMode" }
    >
  >,
): BattleSelfTransformationModeChoiceHole {
  const holeKey = `battle:spell:self-transformation-mode:${invocation.procedure}`;
  return {
    kind: "selfTransformationModeChoice",
    holeId: selfTransformationModeChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell mode`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: invocation.modeChoices,
  };
}

export function selfTransformationModeChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "selfTransformationMode" }
  >,
): BattleHoleId {
  return holeId(
    `battle:spell:self-transformation-mode:${invocation.procedure}`,
  );
}

export function spellAreaChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "persistentAreaTrait"
          | "magicalDarknessPointOrigin"
          | "creatureTypeWardedArea"
          | "sunlightEmission"
          | "soundlessArea"
          | "magicSuppressionEmanation"
          | "magicSuppressionOngoingSpellEffect"
          | "persistentAreaSaveDamage"
          | "areaMovementDistanceDamage"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveComposite"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveDamage"
          | "persistentAreaSaveConditionEscape"
          | "repeatableAreaSaveDamage";
      }
    >
  >,
  chosenBy: "caster" | "triggeredGlyph" = "caster",
): BattleSpellAreaChoiceHole {
  const holeKey = `battle:spell:area-choice:${invocation.procedure}`;
  return {
    kind: "spellAreaChoice",
    holeId: spellAreaChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell area`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    area:
      invocation.procedure === "creatureTypeWardedArea"
        ? { ...invocation.targeting, rangeFeet: invocation.rangeFeet }
        : invocation.targeting,
    ...(spellAreaNeedsCasterSight(invocation, chosenBy)
      ? { requiresCasterSight: true as const }
      : {}),
  };
}

/**
 * Whether the caster picks a point or a space that it must see: Call Lightning
 * "at a point you can see", Black Tentacles "on ground that you can see",
 * Guardian of Faith "in an unoccupied space that you can see". A glyph centers
 * its spell on the creature that triggered it, and nobody picks.
 */
export function spellAreaNeedsCasterSight(
  invocation: Parameters<typeof spellAreaChoiceHole>[0],
  chosenBy: "caster" | "triggeredGlyph",
): boolean {
  return (
    invocation.procedure === "repeatableAreaSaveDamage" ||
    invocation.procedure === "creatureTypeWardedArea" ||
    invocation.targeting.kind === "unoccupiedSpaceOriginEmanation" ||
    (invocation.targeting.kind === "pointOriginGroundSquare" &&
      chosenBy === "caster")
  );
}

export function spellAreaChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "persistentAreaTrait"
        | "magicalDarknessPointOrigin"
        | "creatureTypeWardedArea"
        | "sunlightEmission"
        | "soundlessArea"
        | "magicSuppressionEmanation"
        | "magicSuppressionOngoingSpellEffect"
        | "persistentAreaSaveDamage"
        | "areaMovementDistanceDamage"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveComposite"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveDamage"
        | "persistentAreaSaveConditionEscape"
        | "repeatableAreaSaveDamage";
    }
  >,
): BattleHoleId {
  return holeId(`battle:spell:area-choice:${invocation.procedure}`);
}

export function spellTeleportDestinationHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "selfTeleport" }>
  >,
  actorId: CombatantId,
): BattleTeleportDestinationHole {
  const holeKey = spellTeleportDestinationHoleKey(invocation, actorId);
  return {
    kind: "teleportDestination",
    holeId: spellTeleportDestinationHoleId(invocation, actorId),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: `Spell destination`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    actorId,
    maxDistanceFeet: invocation.maxDistanceFeet,
    requiresTableSpatialFact: true,
  };
}

export function spellTeleportDestinationHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "selfTeleport" }
  >,
  actorId: CombatantId,
): BattleHoleId {
  return holeId(spellTeleportDestinationHoleKey(invocation, actorId));
}

function spellTeleportDestinationHoleKey(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "selfTeleport" }
  >,
  actorId: CombatantId,
): string {
  return `battle:spell:teleport-destination:${actorId}:${invocation.procedure}`;
}

export function spellTargetAdmission(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
  options: SpellTargetLegalityOptions = {},
): { readonly cover: DirectTargetCover } | null {
  const admission = spellTargetNonDispositionAdmission(
    state,
    actorId,
    targetId,
    invocation,
    facts,
    options,
  );
  if (
    admission === null ||
    (spellInvocationRequiresKnownWillingTarget(invocation) &&
      !spellTargetIsKnownWilling(actorId, targetId, invocation, facts))
  )
    return null;
  return admission;
}

export function spellTargetIsLegal(
  ...args: Parameters<typeof spellTargetAdmission>
): boolean {
  return spellTargetAdmission(...args) !== null;
}

/**
 * Why a target that {@link spellTargetAdmission} refuses is refused: its answer
 * doesn't say that it is willing, Total Cover blocks it, or the procedure's reason.
 */
export function spellTargetRefusal(
  otherwise: string,
  ...args: Parameters<typeof spellTargetAdmission>
): string {
  const [state, actorId, targetId, invocation, facts, options] = args;
  if (
    spellInvocationRequiresKnownWillingTarget(invocation) &&
    spellTargetSatisfiesNonDispositionRequirements(...args)
  )
    return "Spell target must be willing: its answer needs a spellTargetKnownWilling fact.";
  if (
    spellTargetNonDispositionAdmission(...args) === null &&
    spellTargetNonDispositionAdmission(
      state,
      actorId,
      targetId,
      invocation,
      facts.map((fact) => {
        if (
          (fact.kind !== "spellTarget" &&
            fact.kind !== "spatialMeleeSpellAttackProxyTargetWithinReach") ||
          fact.cover !== "total"
        )
          return fact;
        const { cover: _cover, ...withoutCover } = fact;
        return withoutCover;
      }),
      options,
    ) !== null
  )
    return "Total Cover prevents directly targeting this spell target.";
  return (
    spellTargetSightRefusal(state, actorId, targetId, invocation, facts) ??
    spellTargetDistanceRefusal(actorId, targetId, invocation, facts, options) ??
    otherwise
  );
}

/**
 * Why the caster can't see the target that its spell needs to see, or null. A
 * target that the spell can't take at all is refused for that.
 */
function spellTargetSightRefusal(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return spellTargetMustBeSeen(invocation) &&
    spellTargetHasNonSpatialPrerequisites(state, actorId, targetId, invocation)
    ? spellTargetSightIssue(state, actorId, targetId, invocation, facts)
    : null;
}

/** Says of a target that the table puts past the spell's range how far it is, or null. */
function spellTargetDistanceRefusal(
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
  options: SpellTargetLegalityOptions = {},
): string | null {
  const fact = facts.find(
    (candidate) =>
      candidate.kind === "spellTarget" &&
      candidate.casterId === actorId &&
      candidate.targetId === targetId,
  );
  return fact?.kind === "spellTarget" &&
    statedDistanceIsPastRange(fact, invocation, options)
    ? `The spellTarget fact puts ${targetId} at ${fact.distanceFeet} feet, past the spell's supported range of ${spellTargetFarthestFeet(invocation)} feet.`
    : null;
}

/** A leap's range is counted from the target before it, not from the caster. */
function statedDistanceIsPastRange(
  {
    distanceFeet,
  }: Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>,
  invocation: BattleExecutableSpellInvocation,
  { attackOrigin }: SpellTargetLegalityOptions,
): boolean {
  const rangeFeet = spellTargetFarthestFeet(invocation);
  return (
    attackOrigin !== "previousTarget" &&
    distanceFeet !== undefined &&
    rangeFeet !== null &&
    distanceFeet > rangeFeet
  );
}

function spellTargetNonDispositionAdmission(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
  options: SpellTargetLegalityOptions = {},
): { readonly cover: DirectTargetCover } | null {
  if (!spellTargetCanBeChosen(state, actorId, targetId, invocation)) {
    return null;
  }
  const fact = facts.find((fact) =>
    spellTargetSpatialFactMatches(fact, actorId, targetId, invocation, options),
  );
  if (
    fact === undefined ||
    spellTargetSightRefusal(state, actorId, targetId, invocation, facts) !==
      null
  )
    return null;
  const cover =
    options.attackOrigin === "previousTarget"
      ? "none"
      : directTargetCover("cover" in fact ? fact.cover : undefined);
  return cover === null ? null : { cover };
}

function spellTargetSatisfiesNonDispositionRequirements(
  ...args: Parameters<typeof spellTargetNonDispositionAdmission>
): boolean {
  return spellTargetNonDispositionAdmission(...args) !== null;
}

/**
 * Whether a caster's spellTarget fact names this caster, target and spell, and
 * lets the spell target it directly: a target with Total Cover can't be.
 */
function spellTargetFactAdmitsTarget(
  fact: Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>,
  actorId: CombatantId,
  targetId: CombatantId,
  sourceProcedureRef: BattleExecutableSpellInvocation["sourceProcedureRef"],
  attackOrigin: SpellTargetLegalityOptions["attackOrigin"],
): boolean {
  return (
    fact.casterId === actorId &&
    fact.targetId === targetId &&
    fact.sourceProcedureRef === sourceProcedureRef &&
    (attackOrigin === "previousTarget" ||
      directTargetCover(fact.cover) !== null)
  );
}

export function spellTargetSpatialFactMatches(
  fact: BattleTargetSpatialFact,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  options: SpellTargetLegalityOptions = {},
): boolean {
  const sourceProcedureRef = invocation.sourceProcedureRef;
  if (invocation.procedure === "spatialMeleeSpellAttackProxy") {
    return spatialMeleeSpellAttackProxyTargetFactMatches(
      fact,
      actorId,
      targetId,
      invocation,
      options,
    );
  }
  if (invocation.procedure === "fallingCreatureMitigationReaction") {
    return fallingCreatureTargetFactMatches(
      fact,
      actorId,
      targetId,
      invocation,
    );
  }
  if (fact.kind !== "spellTarget") {
    return false;
  }
  if (
    !spellTargetFactAdmitsTarget(
      fact,
      actorId,
      targetId,
      sourceProcedureRef,
      options.attackOrigin,
    )
  ) {
    return false;
  }
  return spellTargetFactMatchesProcedureRange(fact, invocation, options);
}

function spellTargetFactMatchesProcedureRange(
  fact: Extract<BattleTargetSpatialFact, { readonly kind: "spellTarget" }>,
  invocation: BattleExecutableSpellInvocation,
  options: SpellTargetLegalityOptions,
): boolean {
  if (
    spellAttackRequiresExactDistance(invocation) ||
    spellAttackHasSiphoningRepeat(invocation)
  ) {
    return (
      fact.distanceFeet !== undefined &&
      (options.attackOrigin === "previousTarget" ||
        fact.distanceFeet <= invocation.rangeFeet)
    );
  }
  if (statedDistanceIsPastRange(fact, invocation, options)) return false;
  return !(
    invocation.procedure === "directHitPointRestoration" &&
    invocation.targeting.kind === "pointOriginSphereTargetList"
  );
}

type SpatialMeleeSpellAttackProxyInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "spatialMeleeSpellAttackProxy" }
>;

/**
 * What the table has to confirm of the force's target. The fact adds the
 * target and the position that the table gave the force.
 */
function spatialMeleeSpellAttackProxyTargetFactRequest(
  casterId: CombatantId,
  invocation: SpatialMeleeSpellAttackProxyInvocation,
): BattleForceTargetFactRequest {
  return {
    kind: "spatialMeleeSpellAttackProxyTargetWithinReach",
    casterId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    reachFeet: invocation.forceReachFeet,
  };
}

function spatialMeleeSpellAttackProxyTargetFactMatches(
  fact: BattleTargetSpatialFact,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: SpatialMeleeSpellAttackProxyInvocation,
  options: SpellTargetLegalityOptions,
): boolean {
  const forcePositionId = options.spatialMeleeSpellAttackProxyPositionId;
  return (
    factAnswersRequest(
      fact,
      spatialMeleeSpellAttackProxyTargetFactRequest(actorId, invocation),
    ) &&
    fact.targetId === targetId &&
    directTargetCover(fact.cover) !== null &&
    (forcePositionId === undefined || fact.forcePositionId === forcePositionId)
  );
}

type FallingCreatureMitigationInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "fallingCreatureMitigationReaction" }
>;

function fallingCreatureTargetFactRequest(
  casterId: CombatantId,
  invocation: FallingCreatureMitigationInvocation,
): BattleChosenTargetFactRequest<"fallingCreatureTargetWithinRange"> {
  return {
    kind: "fallingCreatureTargetWithinRange",
    casterId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    rangeFeet: invocation.rangeFeet,
  };
}

function fallingCreatureTargetFactMatches(
  fact: BattleTargetSpatialFact,
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: FallingCreatureMitigationInvocation,
): boolean {
  return (
    factAnswersRequest(
      fact,
      fallingCreatureTargetFactRequest(actorId, invocation),
    ) && fact.targetId === targetId
  );
}

type SpellObjectTargetTableFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellObjectTarget" }
>;

export type AdmittedSpellObjectTargetFact = Omit<
  SpellObjectTargetTableFact,
  "cover"
> & {
  readonly cover: DirectTargetCover;
};

export function spellObjectTargetFact(
  facts: readonly SpellObjectTargetTableFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<SingleCreatureOrObjectSpellAttackDamageInvocation>,
): AdmittedSpellObjectTargetFact | null {
  for (const fact of facts) {
    const admitted = admitSpellObjectTargetFact(
      fact,
      actorId,
      objectId,
      invocation,
    );
    if (admitted !== null) return admitted;
  }
  return null;
}

function admitSpellObjectTargetFact(
  fact: SpellObjectTargetTableFact,
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<SingleCreatureOrObjectSpellAttackDamageInvocation>,
): AdmittedSpellObjectTargetFact | null {
  if (
    fact.casterId !== actorId ||
    fact.objectId !== objectId ||
    fact.sourceProcedureRef !== invocation.sourceProcedureRef ||
    fact.rangeFeet !== invocation.rangeFeet ||
    (spellAttackRequiresExactDistance(invocation) &&
      fact.distanceFeet > invocation.rangeFeet)
  )
    return null;
  const cover = directTargetCover(fact.cover);
  return cover === null ? null : { ...fact, cover };
}

const SPELL_OBJECT_TARGET_SIGHT_FAILURES = [
  "missing",
  "foreign",
  "duplicate",
] as const;
type SpellObjectTargetSightFailure =
  (typeof SPELL_OBJECT_TARGET_SIGHT_FAILURES)[number];
const [missingObjectSight, foreignObjectSight, duplicateObjectSight] =
  SPELL_OBJECT_TARGET_SIGHT_FAILURES;

/** Admit the one table answer directed at this spell's selected object. */
export function admitSpellObjectTargetSight(input: {
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly casterId: CombatantId;
  readonly objectId: BattleObjectId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}): Result.Result<ObjectTargetSightFact, SpellObjectTargetSightFailure> {
  const [fact, ...others] = input.facts.filter(
    (candidate) => candidate.kind === "spellObjectTargetSight",
  );
  if (fact === undefined) return Result.fail(missingObjectSight);
  if (others.length > 0) return Result.fail(duplicateObjectSight);
  if (
    fact.casterId !== input.casterId ||
    fact.objectId !== input.objectId ||
    fact.sourceProcedureRef !== input.sourceProcedureRef
  )
    return Result.fail(foreignObjectSight);
  return Result.succeed(fact);
}

export function spellObjectTargetSightFailureMessage(
  failure: SpellObjectTargetSightFailure,
): string {
  return Match.value(failure).pipe(
    Match.when(
      "missing",
      () =>
        "Spell object target must include a matching table-supplied object sight fact.",
    ),
    Match.when(
      "foreign",
      () =>
        "Spell object sight fact must name the selected caster, object, and spell procedure.",
    ),
    Match.when(
      "duplicate",
      () =>
        "Spell object target must include exactly one table-supplied object sight fact.",
    ),
    Match.exhaustive,
  );
}

type IgnitingSpellAttack = BattleExecutableSpellInvocation<
  Extract<RuntimeSpellProcedure, { readonly procedure: "spellAttackDamage" }>
>;

/** Whether the spell's hit sets a flammable object on fire that nobody wears or carries. */
export const spellAttackIgnitesObject = (
  invocation: BattleExecutableSpellInvocation,
): invocation is IgnitingSpellAttack =>
  invocation.procedure === "spellAttackDamage" &&
  invocation.objectHitEffect.kind === "igniteFlammableUnattended";

export function spellObjectIgnitionFact(
  facts: readonly ObjectIgnitionFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: IgnitingSpellAttack,
): ObjectIgnitionFact | null {
  return (
    facts.find(
      (fact) =>
        fact.casterId === actorId &&
        fact.objectId === objectId &&
        fact.sourceProcedureRef === invocation.sourceProcedureRef,
    ) ?? null
  );
}

export function spellManufacturedMetalObjectTargetFact(
  facts: readonly ManufacturedMetalObjectTargetFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "objectContactDamage" }
    >
  >,
): ManufacturedMetalObjectTargetFact | null {
  return (
    facts.find(
      (fact) =>
        fact.casterId === actorId &&
        fact.objectId === objectId &&
        fact.sourceProcedureRef === invocation.sourceProcedureRef &&
        fact.rangeFeet === invocation.rangeFeet &&
        fact.casterCanSeeObject,
    ) ?? null
  );
}

export function spellObjectLightTargetFact(
  facts: readonly ObjectLightTargetFact[],
  actorId: CombatantId,
  objectId: BattleObjectId,
  invocation: ObjectLightInvocation,
  applications?: readonly SpellMetamagicApplicationFact[],
): ObjectLightTargetFact | null {
  const { maxSize, ...request } = {
    maxSize: undefined,
    ...objectLightTargetFactRequest(
      actorId,
      invocation,
      distantSpellRangeModifierForApplications(applications),
    ),
  };
  return (
    facts.find(
      (fact) =>
        factAnswersRequest(fact, request) &&
        fact.objectId === objectId &&
        (maxSize === undefined ||
          ("size" in fact &&
            objectSizeIsAtMost(fact.size, maxSize) &&
            fact.wornOrCarried.kind !== "someoneElse")),
    ) ?? null
  );
}

/**
 * What the table has to confirm of the object that Light or Continual Flame
 * makes glow. Light's fact adds the size, up to `maxSize`, and who wears or
 * carries the object. `distantRange` is set when Distant Spell changes the cast.
 */
function objectLightTargetFactRequest(
  casterId: CombatantId,
  { targeting: { object }, sourceProcedureRef }: ObjectLightInvocation,
  distantRange: DistantSpellRangeModifierFact | null,
): BattleObjectLightTargetFactRequest {
  const about = { casterId, sourceProcedureRef };
  if (object.kind === "touchedObject")
    return distantRange === null
      ? { kind: "spellTouchedObjectTarget", ...about }
      : {
          kind: "spellDistantTouchedObjectTarget",
          ...about,
          rangeFeet: distantRange.rangeFeet,
        };
  const { maxSize } = object;
  return distantRange === null
    ? { kind: "spellObjectLightTarget", ...about, maxSize }
    : {
        kind: "spellDistantObjectLightTarget",
        ...about,
        rangeFeet: distantRange.rangeFeet,
        maxSize,
      };
}

function objectSizeIsAtMost(objectSize: Size, maxSize: Size): boolean {
  return SIZES.indexOf(objectSize) <= SIZES.indexOf(maxSize);
}

export function validateSpellTargetAllocation(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "repeatedDamageAllocation" }
    >
  >,
  allocations: readonly BattleSpellTargetAllocation[],
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  /* v8 ignore start -- @preserve -- Malformed raw allocation fill: the repeated-damage allocation choice cannot be submitted without at least one selected target. */
  if (allocations.length === 0) {
    return "Spell target allocation must include at least one target.";
  }
  /* v8 ignore stop -- @preserve */
  const seen = new Set<CombatantId>();
  for (const allocation of allocations) {
    /* v8 ignore start -- @preserve -- Malformed raw allocation entry: allocation choices author repeated-effect counts as positive integers; this rejects forged numeric values. */
    if (!Number.isInteger(allocation.count) || allocation.count <= 0) {
      return "Spell target allocation entries must assign a positive integer count.";
    }
    /* v8 ignore stop -- @preserve */
    /* v8 ignore start -- @preserve -- Malformed duplicate allocation: target selection combines all repeated effects for one combatant into one entry. */
    if (seen.has(allocation.targetId)) {
      return "Spell target allocation must combine repeated effects for the same target into one entry.";
    }
    /* v8 ignore stop -- @preserve */
    seen.add(allocation.targetId);
    /* v8 ignore start -- @preserve -- Malformed allocation target: discovery admits only battle members satisfying the selected spell's spatial targeting facts. */
    if (
      !spellTargetIsLegal(
        state,
        actorId,
        allocation.targetId,
        invocation,
        facts,
      )
    ) {
      return spellTargetRefusal(
        "Spell target allocation entries must be combatants within the selected spell's supported range.",
        state,
        actorId,
        allocation.targetId,
        invocation,
        facts,
      );
    }
    /* v8 ignore stop -- @preserve */
  }
  const allocatedCount = allocations.reduce(
    (total, allocation) => total + allocation.count,
    0,
  );
  const invocationFacts = repeatedDamageAllocationInvocationFacts({
    invocation,
    targetCount: allocations.length,
    targetsAreValid: true,
  });
  const targetCardinality =
    repeatedDamageAllocationTargetCardinality(invocationFacts);
  /* v8 ignore start -- @preserve -- Malformed allocation cardinality: discovery constructs invocation facts from an admitted target count within the rule-core bounds. */
  if (!legalRepeatedDamageAllocationInvocationFacts(invocationFacts)) {
    return `Spell target allocation must choose between ${targetCardinality.minimumTargetCount} and ${targetCardinality.maximumTargetCount} target entries.`;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Contradictory allocation facts: every target was individually admitted above, so the rule-core projection cannot report an unaffectable set. */
  if (!repeatedDamageAllocationInvocationCanAffectTargets(invocationFacts)) {
    return "Spell target allocation entries must be combatants within the selected spell's supported range.";
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed allocation total: the discovered hole fixes the exact number of repeated effects that must be distributed. */
  if (allocatedCount !== targetCardinality.maximumTargetCount) {
    return `Spell target allocation must assign exactly ${targetCardinality.maximumTargetCount} repeated effects.`;
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

export function validateSpellTargetList(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
  targetIds: readonly CombatantId[],
  facts: readonly BattleSpellTargetListSpatialFact[],
): string | null {
  if (targetIds.length < invocation.targeting.minTargets) {
    return `Spell must target at least ${invocation.targeting.minTargets} creature.`;
  }
  if (
    targetListTargetingHasFixedMaximum(invocation.targeting) &&
    targetIds.length > invocation.targeting.maxTargets
  ) {
    return `Spell can target at most ${invocation.targeting.maxTargets} creatures.`;
  }
  if (
    targetListTargetingRequiresCaster(invocation.targeting) &&
    !targetIds.includes(actorId)
  ) {
    return `Spell must include the caster among its targets.`;
  }
  const antimagicInterdiction = magicalEffectTargetsInterdictionMessage({
    state,
    source: SPELL_MAGICAL_EFFECT_SOURCE,
    targetIds,
  });
  if (antimagicInterdiction !== null) {
    return antimagicInterdiction;
  }
  const seen = new Set<CombatantId>();
  const entryIssue = validateSpellTargetListEntries(
    state,
    actorId,
    invocation,
    targetIds,
    facts,
    seen,
  );
  if (entryIssue !== null) return entryIssue;
  const areaIssue = validateSpellTargetListArea(
    state,
    actorId,
    invocation,
    targetIds,
    facts,
  );
  if (areaIssue !== null) return areaIssue;
  return null;
}

function validateSpellTargetListEntries(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
  targetIds: readonly CombatantId[],
  facts: readonly BattleSpellTargetListSpatialFact[],
  seen: Set<CombatantId>,
): string | null {
  for (const targetId of targetIds) {
    const issue = validateSpellTargetListEntry(
      state,
      actorId,
      invocation,
      targetId,
      facts,
      seen,
    );
    if (issue !== null) return issue;
  }
  return null;
}

function validateSpellTargetListEntry(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
  targetId: CombatantId,
  facts: readonly BattleSpellTargetListSpatialFact[],
  seen: Set<CombatantId>,
): string | null {
  if (seen.has(targetId)) return "Spell target list must not repeat a target.";
  seen.add(targetId);
  if (
    invocation.targeting.kind !== "pointOriginSphereTargetList" &&
    !spellTargetSatisfiesNonDispositionRequirements(
      state,
      actorId,
      targetId,
      invocation,
      facts,
    )
  ) {
    return spellTargetRefusal(
      "Spell targets must be combatants within the selected spell's supported range.",
      state,
      actorId,
      targetId,
      invocation,
      facts,
    );
  }
  if (
    spellInvocationRequiresKnownWillingTarget(invocation) &&
    !spellTargetIsKnownWilling(actorId, targetId, invocation, facts)
  ) {
    return "Spell targets must be willing: the answer needs a spellTargetKnownWilling fact for each one except the caster.";
  }
  if (
    spellSpeaksToItsTarget(invocation) &&
    !facts.some(
      (fact) =>
        factAnswersRequest(
          fact,
          targetHearingFactRequest(actorId, invocation),
        ) && fact.targetId === targetId,
    )
  ) {
    return "The spell's target must hear and understand the caster.";
  }
  return null;
}

function validateSpellTargetListArea(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<MechanicalTargetListSpellInvocation>,
  targetIds: readonly CombatantId[],
  facts: readonly BattleSpellTargetListSpatialFact[],
): string | null {
  if (
    invocation.procedure !== "directHitPointRestoration" ||
    invocation.targeting.kind !== "pointOriginSphereTargetList"
  ) {
    return null;
  }
  const expectedRadiusFeet = invocation.targeting.area.radiusFeet;
  const matchingAreaFacts = facts.filter(
    (fact) =>
      fact.kind === "spellTargetsInPointOriginSphere" &&
      fact.casterId === actorId &&
      fact.sourceProcedureRef === invocation.sourceProcedureRef &&
      fact.areaId.length > 0 &&
      fact.radiusFeet === expectedRadiusFeet &&
      sameCombatantIdSet(fact.targetIds, targetIds),
  );
  if (matchingAreaFacts.length !== 1) {
    return "Area healing targets must share one selected point-origin Sphere.";
  }
  for (const targetId of targetIds) {
    if (
      !spellTargetHasNonSpatialPrerequisites(
        state,
        actorId,
        targetId,
        invocation,
      )
    ) {
      return "Spell targets must be combatants within the selected spell's supported range.";
    }
  }
  return null;
}

export function sameCombatantIdSet(
  left: readonly CombatantId[],
  right: readonly CombatantId[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const leftIds = new Set(left);
  const rightIds = new Set(right);
  if (leftIds.size !== left.length || rightIds.size !== right.length) {
    return false;
  }
  return left.every((id) => rightIds.has(id));
}

/** Enlarge/Reduce, Levitate and Resilient Sphere: a willing creature makes no saving throw. */
const SAVES_ONLY_UNWILLING_TARGETS = [
  "creatureSizeIncrease",
  "creatureSizeDecrease",
  "controlledVerticalSuspension",
  "enclosingBarrier",
] as const satisfies readonly RuntimeSpellProcedure["procedure"][];
export type UnwillingTargetSaveInvocation = Extract<
  RuntimeSpellProcedure,
  { readonly procedure: (typeof SAVES_ONLY_UNWILLING_TARGETS)[number] }
>;

const spellSavesOnlyUnwillingTargets = ({
  procedure,
}: RuntimeSpellProcedure): boolean =>
  SAVES_ONLY_UNWILLING_TARGETS.some((spared) => spared === procedure);

export function spellInvocationRequiresKnownWillingTarget(
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    invocation.procedure === "persistentArmorEffect" ||
    invocation.procedure === "creatureTypeProtection" ||
    invocation.procedure === "linkedDefenseResistanceDamageShare" ||
    invocation.procedure === "grantedAreaSaveDamageAction" ||
    invocationHasWillingTargetList(invocation)
  );
}

function invocationHasWillingTargetList(
  invocation: RuntimeSpellProcedure,
): boolean {
  return (
    "targeting" in invocation &&
    invocation.targeting.kind === "targetList" &&
    "requiredTargetDisposition" in invocation.targeting &&
    invocation.targeting.requiredTargetDisposition === "willing"
  );
}

export function spellTargetIsKnownWilling(
  actorId: CombatantId,
  targetId: CombatantId,
  invocation?: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[] = [],
): boolean {
  const sourceProcedureRef = invocation?.sourceProcedureRef;
  return (
    actorId === targetId ||
    (invocation !== undefined &&
      facts.some(
        (fact) =>
          fact.kind === "spellTargetKnownWilling" &&
          fact.casterId === actorId &&
          fact.targetId === targetId &&
          fact.sourceProcedureRef === sourceProcedureRef,
      ))
  );
}

/**
 * Cover for an authorized stored release, whose retargeting contract can omit
 * ordinary caster-to-target facts. This does not admit the target itself.
 */
export function storedSpellTargetCover(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): DirectTargetCover | null {
  for (const fact of facts) {
    if (
      (fact.kind === "spellTarget" ||
        fact.kind === "spatialMeleeSpellAttackProxyTargetWithinReach") &&
      spellTargetSpatialFactMatches(fact, actorId, targetId, invocation, {})
    ) {
      return directTargetCover(fact.cover);
    }
  }
  return "none";
}
