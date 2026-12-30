// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-demiplane-transport
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-turn-end-ethereal-phase
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DEMIPLANE_TRANSPORT
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
//
// Where a creature is that isn't on the battlefield: held in a harmless demiplane
// until a spell ends, on the Ethereal Plane until its next turn or the end of
// the spell, on another plane for good, or gone because the spell that brought it
// ended its stay. Nothing on the battlefield reaches it, and it reaches nothing
// there (ASSUMPTIONS.md A119 and A173).
// RAW: .references/srd-5.2.1/spells.md, "Banishment" ("One creature that you
// can see within range must succeed on a Charisma saving throw or be
// transported to a harmless demiplane for the duration. While there, the
// target has the Incapacitated condition. When the spell ends, the target
// reappears in the space it left ... If the target is an Aberration, a
// Celestial, an Elemental, a Fey, or a Fiend, the target doesn't return if the
// spell lasts for 1 minute."); "Blink" ("You can affect and be affected only by
// other creatures on the Ethereal Plane").
import { Match } from "effect";
import type {
  BattleActiveEffect,
  BattleCreatureAwayPlace,
  BattleCreatureState,
  BattleFill,
  BattleInvalidReasonCode,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { targetingSaveInterdictionNewTarget } from "./d20-test-rolls-that-stand.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import {
  summonedCreatureIsLeaving,
  type SummonedCreaturesBattle,
} from "./summoned-creatures.ts";

/**
 * Where the creature is while it isn't on the battlefield, or null on it. One
 * that has disappeared leaves the battle once the open step is over.
 */
export function awayFromBattlefieldPlace(
  state: SummonedCreaturesBattle,
  combatant: BattleCreatureState,
): BattleCreatureAwayPlace | null {
  if (summonedCreatureIsLeaving(state, combatant)) return "disappeared";
  if (combatant.onAnotherPlane === true) return "anotherPlane";
  if (combatantIsOnEtherealPlane(combatant)) return "etherealPlane";
  const transport = combatant.activeEffects
    .map(effectTransport)
    .find((candidate) => candidate !== undefined);
  return transport?.kind ?? null;
}

/** Whether a spell has the creature on the Ethereal Plane. */
export function combatantIsOnEtherealPlane({
  activeEffects,
}: BattleCreatureState): boolean {
  return activeEffects.some(
    (effect) =>
      effect.kind === "turnEndEtherealPhase" && effect.onEtherealPlane,
  );
}

function effectTransport(effect: BattleActiveEffect) {
  return effect.kind === "condition" ? effect.transport : undefined;
}

/** Whether the creature is in the battle but not on the battlefield. */
export function combatantIsOffBattlefield(
  state: SummonedCreaturesBattle,
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatant !== undefined &&
    awayFromBattlefieldPlace(state, combatant) !== null
  );
}

/** Whether a hit still has its target: a Reaction to it can take it away. */
export function hitHasTarget(
  hit: boolean,
  state: SummonedCreaturesBattle,
  target: BattleCreatureState,
): boolean {
  return hit && !combatantIsOffBattlefield(state, target);
}

/** The creature, or undefined when it isn't on the battlefield. */
export function combatantOnBattlefield(
  state: SummonedCreaturesBattle,
  combatantId: CombatantId,
): BattleCreatureState | undefined {
  const combatant = state.combatants.get(combatantId);
  return combatant === undefined || combatantIsOffBattlefield(state, combatant)
    ? undefined
    : combatant;
}

/** The battle's creatures that are on the battlefield, in the battle's order. */
export function combatantsOnBattlefield(
  state: SummonedCreaturesBattle,
): readonly BattleCreatureState[] {
  return [...state.combatants.values()].filter(
    (combatant) => !combatantIsOffBattlefield(state, combatant),
  );
}

export function combatantIdsOnBattlefield(
  state: SummonedCreaturesBattle,
): readonly CombatantId[] {
  return combatantsOnBattlefield(state).map(({ combatantId }) => combatantId);
}

export type ReportedCreaturesIssue = {
  readonly reason: Extract<
    BattleInvalidReasonCode,
    "unsupportedActOption" | "missingCombatant"
  >;
  readonly message: string;
};

/** Why the table can't report these creatures, or undefined. */
export function creaturesOnBattlefieldIssue(
  state: SummonedCreaturesBattle,
  creatureIds: readonly CombatantId[],
  reported: string,
): ReportedCreaturesIssue | undefined {
  if (!creatureIds.every((id) => state.combatants.has(id))) {
    return {
      reason: "missingCombatant",
      message: `${reported} must be in the battle.`,
    };
  }
  return creatureIds.some((id) =>
    combatantIsOffBattlefield(state, state.combatants.get(id)),
  )
    ? {
        reason: "unsupportedActOption",
        message: `${reported} must be on the battlefield.`,
      }
    : undefined;
}

/** Why these can't be the creatures inside the area, or undefined. */
export function creaturesInsideAreaIssue(
  state: SummonedCreaturesBattle,
  insideIds: readonly CombatantId[],
  area: string,
): ReportedCreaturesIssue | undefined {
  return new Set(insideIds).size !== insideIds.length
    ? {
        reason: "unsupportedActOption",
        message: `Report each creature inside ${area} once.`,
      }
    : creaturesOnBattlefieldIssue(
        state,
        insideIds,
        `The creatures inside ${area}`,
      );
}

/**
 * The creature once these of its effects have lasted their full duration: one
 * that a transport doesn't return is on another plane from now on.
 */
export function combatantAfterTransportsLastedFullDuration(
  combatant: BattleCreatureState,
  expiringEffects: readonly BattleActiveEffect[],
): BattleCreatureState {
  const creatureType = battleCreatureType(combatant);
  return expiringEffects.some((effect) =>
    effectTransport(effect)?.typesGoneAfterFullDuration.includes(creatureType),
  )
    ? { ...combatant, onAnotherPlane: true }
    : combatant;
}

/**
 * The runtime commands a creature that isn't on the battlefield can still be
 * the subject of: its turn's start and end, ending what it keeps up itself,
 * and what the table reports about areas, links and falls.
 */
const AVAILABLE_AWAY_FROM_BATTLEFIELD = {
  startTurn: true,
  endTurn: true,
  endConcentration: true,
  endOngoingFeature: true,
  reportReadyTrigger: true,
  reportEmanationAuraMembers: true,
  reportLightExposure: true,
  reportCreatureTypeWardedAreaOccupants: true,
  reportSoundlessAreaOccupants: true,
  endPersistentAreaSaveDamageForEnvironment: true,
  endBurningForEnvironment: true,
  endPersistentAreaSaveConditionEscapeForDeparture: true,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: true,
  endPersistentAreaTraitForEnvironment: true,
  linkedDefenseResistanceDamageShareSeparation: true,
  completeSuggestedActivity: true,
  resolveFallDamageLanding: true,
  resolveMeleeHitRetaliatoryDamage: true,
  resolveGrantedFlightEnd: true,
  startSpellCasting: false,
  continueSpellCasting: false,
  move: false,
  designateDirectedMove: false,
  executeDirectedMove: false,
  standFromProne: false,
  dropProne: false,
  interactWithObject: false,
  pickUpHeldWeapon: false,
  pickUpWeaponToCarry: false,
  changeWeaponAfterAttack: false,
  consumeHeldPotion: false,
  activateHeldItemCharge: false,
  // The item rolls, not the creature.
  rollHeldItemDestruction: true,
  changeWeaponGrip: false,
  exchangeSpellSlotForFeatureUse: false,
  releaseReadiedSpell: false,
  releaseReadiedMovement: false,
  releaseReadiedAction: false,
  releaseReadiedAttack: false,
  castTriggeredReactionSpell: false,
  releaseGrapple: false,
  escapeGrappleWithMovement: false,
  // An attachment ends as soon as either creature leaves the battlefield.
  detachFromCreature: false,
  endAttachment: false,
  opportunityAttack: false,
  retaliationAttack: false,
  persistentAreaSaveConditionSave: false,
  persistentAreaSaveConditionEscapeSave: false,
  persistentAreaSaveCompositeSave: false,
  persistentAreaSaveDamageSave: false,
  directionalPersistentAreaSave: false,
  directionalPersistentAreaDirectionChange: false,
  movableZoneSave: false,
  persistentAreaSaveDamageExit: false,
  movableZoneReposition: false,
  movableZoneRam: false,
  releaseSpellCreatedHeldObject: false,
  protectionRelevantEffectSave: false,
  creatureTypeWardedAreaCrossingSave: false,
  creatureTypeProtectionConditionAttempt: false,
  creatureTypeProtectionPossessionAttempt: false,
  fixedCostMovementReplacement: false,
  grantedAreaSaveDamageAction: false,
  // The phantasm is in the target's mind, but the caster has to be there.
  dealPhantasmDamage: false,
  replaceSelfTransformationMode: false,
  executeCompelledGrovel: false,
  executeCompelledDrop: false,
  executeCompelledApproach: false,
  executeCompelledFlee: false,
  controlledVerticalSuspensionAltitudeControl: false,
  creatureFalls: false,
} as const satisfies Record<BattleRuntimeCommand, boolean>;

function subjectAvailableAwayFromBattlefield(subject: BattleSubject): boolean {
  return (
    subject.tag === "runtimeCommand" &&
    AVAILABLE_AWAY_FROM_BATTLEFIELD[subject.command]
  );
}

/** Why the act's doer can't do this while off the battlefield, or null. */
export function awayFromBattlefieldSubjectIssue(
  state: SummonedCreaturesBattle,
  subject: BattleSubject,
  doerId: CombatantId,
): string | null {
  return combatantIsOffBattlefield(state, state.combatants.get(doerId)) &&
    !subjectAvailableAwayFromBattlefield(subject)
    ? "A creature that isn't on the battlefield can't act on it."
    : null;
}

type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

// The creatures that make this save, and those in its area. A creature still
// makes its own saves at the start and end of its turns.
function savingThrowFillCreatureIds(
  { value }: SavingThrowOutcomeFill,
  ownTurnActorIds: readonly CombatantId[],
): readonly CombatantId[] {
  return [
    ...("area" in value ? value.area.affectedTargetIds : []),
    ...value.outcomes
      .map(({ targetId }) => targetId)
      .filter((targetId) => !ownTurnActorIds.includes(targetId)),
  ];
}

/** The creature whose turn starts or ends, or null for any other subject. */
export function subjectOwnTurnActorId(
  subject: BattleSubject,
): CombatantId | null {
  return subject.tag === "runtimeCommand" &&
    (subject.command === "startTurn" || subject.command === "endTurn")
    ? subject.actorId
    : null;
}

/** The creatures a fill picks to be targeted or affected. */
export function fillCreatureIds(
  fill: BattleFill,
  ownTurnActorIds: readonly CombatantId[],
): readonly CombatantId[] {
  return Match.value(fill).pipe(
    Match.discriminators("kind")({
      targetChoice: ({ value }) => [value],
      spellTargetList: ({ value }) => value.targetIds,
      objectContactTargets: ({ value }) => value.targetIds,
      spellTargetAllocation: ({ value }) =>
        value.allocations.map(({ targetId }) => targetId),
      hitPointHealingDistribution: ({ value }) =>
        value.allocations.map(({ targetId }) => targetId),
      accompaniedTeleportation: ({ value }) =>
        value.companion === null ? [] : [value.companion.combatantId],
      healingPoolTouch: ({ value }) => [value.targetId],
      ongoingSpellTargetChoice: ({ value }) =>
        value.kind === "combatant" ? [value.combatantId] : [],
      targetingSaveInterdictionOutcome: ({ value }) => {
        const newTarget = targetingSaveInterdictionNewTarget(value);
        return newTarget === undefined ? [] : [newTarget.targetId];
      },
      spellAreaChoice: ({ value }) =>
        value.kind === "magicSuppressionSelfEmanation"
          ? value.auraMembership.nonOriginCombatantIds
          : [],
      persistentAreaSourceTurnTranslation: ({ value }) =>
        value.affectedCombatantIdsInResolutionOrder,
      savingThrowOutcome: (save) =>
        savingThrowFillCreatureIds(save, ownTurnActorIds),
    }),
    Match.orElse(() => []),
  );
}

/** The creature as its spell takes it to the Ethereal Plane. */
export function combatantTakenToEtherealPlane(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return combatantWithEtherealPhase(combatant, true);
}

/**
 * The creature as the start of its next turn brings it back. The end of the
 * spell needs no such step, since the spell is what has it there.
 */
export function combatantBackFromEtherealPlane(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return combatantWithEtherealPhase(combatant, false);
}

function combatantWithEtherealPhase(
  combatant: BattleCreatureState,
  onEtherealPlane: boolean,
): BattleCreatureState {
  return {
    ...combatant,
    activeEffects: combatant.activeEffects.map((effect) =>
      effect.kind === "turnEndEtherealPhase"
        ? { ...effect, onEtherealPlane }
        : effect,
    ),
  };
}

/**
 * Why the fills reach a creature that isn't on the battlefield, or null. Where
 * the subject ends or starts a turn, its fills also answer what happens as the
 * creature whose turn starts comes back.
 */
export function awayFromBattlefieldFillIssue(input: {
  readonly state: SummonedCreaturesBattle;
  readonly fills: readonly BattleFill[];
  /** The creatures whose turn the subject ends or starts. */
  readonly turnActorIds: readonly CombatantId[];
}): string | null {
  const { state, fills, turnActorIds } = input;
  const isAway = (id: CombatantId) => {
    const combatant = state.combatants.get(id);
    return combatantIsOffBattlefield(
      state,
      combatant !== undefined && turnActorIds.includes(id)
        ? combatantBackFromEtherealPlane(combatant)
        : combatant,
    );
  };
  return fills
    .flatMap((fill) => fillCreatureIds(fill, turnActorIds))
    .some(isAway)
    ? "A creature that isn't on the battlefield can't be targeted or affected."
    : null;
}
