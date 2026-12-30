// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WEAPON_BONUS_TEMPLATE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.weapon-bonus-template magic-item.ammunition-bonus-template
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-nick
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.LOADING_WEAPON
import { creatureTakingDamage } from "../active-effect/lifecycle.ts";
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import { loadingWeaponFireAllowedForAttackAction } from "./loading-weapon.ts";
import { loadoutWeaponSlot } from "./battle-object-lifecycle.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ACTION.ATTACK_WEAPON_CHANGE BATTLE.ATTACK.THROWN_WEAPON_ATTACK
import { Match } from "effect";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties stat-block.multiattack unit-feature.druid-wild-shape-known-form unit-feature.light-extra-attack-damage-ability-modifier unit-feature.martial-arts-attack-projection unit-feature.paladin-sacred-weapon spell.invocation-weapon-attack-override spell.invocation-magic-weapon-enhancement spell.invocation-self-transformation-mode spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.ATTACK_BRANCHES BATTLE.DAMAGE.DISPOSITION_AND_ZERO_HP BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MULTIATTACK
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SELF_TRANSFORMATION_MODE BATTLE.SPELL.WEAPON_HOSTED_ATTACK_AND_RIDERS

import { attackDamageDiceRequest } from "./attack-damage-dice-request.ts";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";
import {
  abilityModifier,
  attackBonus,
  type AbilityModifier,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
  type AttackRollResult,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { isMonkWeapon } from "@dnd/shared-algebras/martial-arts-algebra";
import type { HoleInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type BattleObjectId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import type { AttackWeaponChange, BattleSubject } from "../battle-subjects.ts";
import {
  offeredOtherOwnedWeaponAttacks,
  ownedWeaponChangeAttackQuery,
} from "./owned-weapon-custody.ts";
import type {
  BattleEquipmentQuery,
  BattleObjectCustodyQuery,
} from "./object-custody-queries.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
  type UnitFeatureProcedureExecution,
} from "../character-execution-queries.ts";
import { isPresentSpawnedCompanionCombatant } from "../spawned-companion-state.ts";
import {
  attackExecutionSelectionForOption,
  boundAttackExecutionSelectionKey,
  boundAttackExecutionSelectionMatchesOption,
  unboundAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BoundCharacterUnarmedStrikeActionOption,
  BoundCharacterWeaponAttackActionOption,
  BoundSupportedAttackActionOption,
  CharacterWeaponAttackAbilityChoice,
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackActionOption,
  CharacterWeaponAttackExecutionWeapon,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { attackDamageAbilityModifierChoiceProcedureRefs } from "./attack-damage-ability-modifier-choice.ts";
import {
  LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
  MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
} from "../unit-feature-execution-constants.ts";
import {
  type AttackDamageRider,
  type BattleAttackDamageDisposition,
  type BattleActiveEffect,
  type BattleAttackDamageDispositionHole,
  type BattleCreatureState,
  type BattleDamageRollHole,
  type BattleFill,
  type BattleHoleId,
  type BattleState,
  type CharacterBattleCreatureState,
  type WeaponAttackDamageEnhancementBonus,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
} from "../battle-state-execution.ts";
import {
  ATTACK_DAMAGE_DISPOSITION_HOLE_ID,
  ATTACK_DAMAGE_DISPOSITION_HOLE_INSTANCE,
  type HpDamageProjection,
} from "./battle-runtime-protocol.ts";
import {
  hasStatBlockMultiattackContinuationResource,
  statBlockMultiattackActionResourceMatchesProcedure,
} from "./action-resource-kinds.ts";
import { weaponAttackDamageEnhancementBonus } from "./spell-modifier-binding.ts";
import { attackDamageDieFloorChoiceProcedureRefs } from "./attack-damage-die-floor-choice.ts";
import {
  damageAllowsKnockOut,
  hpDamageProjection,
  projectPositiveHpDamageOutcome,
  zeroHitPointReplacementCapabilities,
} from "./damage-apply.ts";
import {
  attackActionOptionName,
  attackAbilityAndDamageTypeOptions,
  characterWeaponAttackDeliveryOptions,
  attackCanCarryKnockOutChoice,
  attackDamageComponents,
  statBlockUnarmedStrikeDamageTypeOptions,
  unarmedStrikeDamageTypeOptions,
  weaponAttackDamageExpression,
} from "./statblock-attacks.ts";
import {
  ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED,
  type AttackSpellDamageRollAbilityModifierOffer,
  attackSpellDamageRollAbilityModifierOptions,
} from "./attack-spell-damage-roll-ability-modifier.ts";
import { withSpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
import {
  HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID,
} from "./domain-constants.ts";
import { activeSelfTransformationNaturalWeaponsEffect } from "./spells-active-effects.ts";
import { scoreModifier } from "./domain-helpers.ts";
import { combatantHasSaveGatedTurnConstraintAttackCap } from "./save-gated-turn-constraint-turn-resources.ts";
import { statBlockAttackActionOptions } from "./statblock.ts";
import {
  statBlockProcedureBinding,
  statBlockProcedureResourcesAvailable,
} from "../stat-block-execution-state.ts";
import {
  acceptedAttackAmmunitionWasSpent,
  ammunitionForAttackIsReady,
  ammunitionMagicBonusInEffect,
  weaponAttackAmmunitionOptions,
} from "../battle-ammunition.ts";
import { sameBattleSubject } from "../battle-subjects.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import {
  activeDruidWildShape,
  activeDruidWildShapeEffect,
} from "./druid-wild-shape.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import {
  monkWeaponAttackOfForm,
  unarmedStrikeOfForm,
  unarmedStrikeWithRaisedStrength,
  weaponAttackWithAbilityScoresInEffect,
  weaponAttackWithRaisedStrength,
} from "./character-attack-ability-scores.ts";
import {
  wildShapeEquipmentDispositionWearsKind,
  wildShapeFormLimbsCanHandleObjects,
  wildShapeWornLoadoutObjectForUse,
  type WildShapeEffectiveLoadoutWornKind,
  type WildShapeLoadoutObjectRef,
  type WildShapeWornLoadoutObjectRef,
} from "./wild-shape-equipment.ts";
import { battleObjectIsOnGround } from "./object-custody-queries.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { abilityScoreToMod } from "@dnd/shared-algebras/ability-score-algebra";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";
import {
  combatantHandUses,
  weaponIsHeldWithTwoHands,
} from "./creature-state-leaves.ts";
import {
  characterEffectiveLoadoutFromOrigin,
  loadoutWeaponIsStowed,
} from "./character-effective-loadout.ts";
import { weaponAttackIsThrown } from "./thrown-weapon-attack.ts";

export function attackDamageHole(
  attack: SupportedAttackActionOption,
  critical = false,
  attackRoll?: AttackRollResult,
  attackDamageRiders: readonly AttackDamageRider[] = [],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
  ongoingDamageModifier = 0,
  weaponDamageDiceRollChoiceProcedureRefs: readonly BattleProcedureExecutionRef[] = [],
  eligibleAttackDamageDieFloorChoiceProcedureRefs: readonly BattleProcedureExecutionRef[] = [],
  spellDamageRollAbilityModifierOffer: AttackSpellDamageRollAbilityModifierOffer = ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED,
): BattleDamageRollHole {
  const expression = weaponAttackDamageExpression(
    attack,
    critical,
    attackRoll,
    [],
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
    ongoingDamageModifier,
  );
  const name = attackActionOptionName(attack);
  const damageDieFloorProcedureRefs = attackDamageDieFloorChoiceProcedureRefs(
    eligibleAttackDamageDieFloorChoiceProcedureRefs,
  );
  const spellDamageRollAbilityModifiers =
    attackSpellDamageRollAbilityModifierOptions(
      spellDamageRollAbilityModifierOffer,
      attackDamageComponents(
        attack,
        critical,
        attackRoll,
        attackDamageRiders,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
      ),
    );
  return withSpellDamageRollAbilityModifierOptions<BattleDamageRollHole>(
    {
      kind: "rolledDice",
      holeId: attackDamageHoleId(
        attack,
        critical,
        attackRoll,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
        ongoingDamageModifier,
      ),
      holeInstanceKey: holeInstanceKey(
        `battle:attack:damage-result:${expression}`,
      ),
      label: `${name} damage (${weaponAttackDamageExpression(
        attack,
        critical,
        attackRoll,
        attackDamageRiders,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
        ongoingDamageModifier,
      )})`,
      attack: unboundAttackActionOption(attack),
      critical,
      damageDice: attackDamageDiceRequest({
        attack,
        critical,
        ...optionalProperty("attackRoll", attackRoll),
        attackDamageRiders,
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
      }),
      ...nonEmptyArrayProperty("attackDamageRiders", attackDamageRiders),
      ...nonEmptyArrayProperty(
        "spellWeaponDamageRiders",
        spellWeaponDamageRiders,
      ),
      ...nonEmptyArrayProperty(
        "spellTargetDamageRiders",
        spellTargetDamageRiders,
      ),
      ...nonEmptyArrayProperty(
        "weaponDamageDiceRollChoiceProcedureRefs",
        weaponDamageDiceRollChoiceProcedureRefs,
      ),
      ...(damageDieFloorProcedureRefs === null
        ? {}
        : {
            attackDamageDieFloorChoiceProcedureRefs:
              damageDieFloorProcedureRefs,
          }),
      ...attackDamageAbilityModifierChoiceProperty(attack),
    },
    spellDamageRollAbilityModifiers,
  );
}

/** The weapon attack's choice of ability modifier for its damage, if any. */
function attackDamageAbilityModifierChoiceProperty(
  attack: SupportedAttackActionOption,
): Pick<BattleDamageRollHole, "attackDamageAbilityModifierChoice"> {
  return attack.kind !== "weapon" ||
    attack.attackDamageAbilityModifierChoice === undefined
    ? {}
    : {
        attackDamageAbilityModifierChoice:
          attack.attackDamageAbilityModifierChoice,
      };
}

export function attackDamageDispositionHole(input: {
  readonly state: BattleState;
  readonly attack: SupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): BattleAttackDamageDispositionHole | null {
  const choices: BattleAttackDamageDisposition[] = [
    { kind: "ordinaryDamage" },
    ...zeroHitPointReplacementChoices(
      input.state,
      input.target,
      input.damageAmount,
    ),
    ...(attackCanCarryKnockOutChoice(input.attack) &&
    damageAllowsKnockOut(input.target, input.damageAmount)
      ? [{ kind: "knockOut" } as const]
      : []),
  ];
  return choices.length > 1
    ? {
        kind: "attackDamageDisposition",
        damageOccurrence: { kind: "untrackedDamage" },
        holeId: ATTACK_DAMAGE_DISPOSITION_HOLE_ID,
        holeInstanceKey: ATTACK_DAMAGE_DISPOSITION_HOLE_INSTANCE,
        label: "Attack damage disposition",
        attackerId: input.attackerId,
        targetId: input.target.combatantId,
        choices,
      }
    : null;
}

type ZeroHitPointReplacementDispositionInput = {
  readonly state: BattleState;
  /** The creature that deals the damage, if any does. */
  readonly damageSourceId?: CombatantId;
  readonly target: BattleCreatureState;
  readonly holeKey?: {
    readonly holeId: BattleHoleId;
    readonly holeInstanceKey: HoleInstanceKey;
    readonly label: string;
  };
};

export function zeroHitPointReplacementDispositionHole({
  damageAmount,
  ...input
}: ZeroHitPointReplacementDispositionInput & {
  readonly damageAmount: number;
}): BattleAttackDamageDispositionHole | null {
  return zeroHitPointReplacementDispositionHoleForProjection({
    ...input,
    target: creatureTakingDamage(input.target, damageAmount),
    projection: hpDamageProjection(input.target, damageAmount),
  });
}

/** The same choice for any loss of Hit Points, damage or not. */
export function zeroHitPointReplacementDispositionHoleForProjection(
  input: ZeroHitPointReplacementDispositionInput & {
    readonly projection: HpDamageProjection;
  },
): BattleAttackDamageDispositionHole | null {
  const choices: BattleAttackDamageDisposition[] = [
    { kind: "ordinaryDamage" },
    ...zeroHitPointReplacementChoicesForProjection(
      input.state,
      input.target,
      input.projection,
    ),
  ];
  return choices.length > 1
    ? {
        kind: "attackDamageDisposition",
        damageOccurrence: { kind: "untrackedDamage" },
        holeId:
          input.holeKey?.holeId ??
          damageDispositionHoleIdForTarget(input.target.combatantId),
        holeInstanceKey:
          input.holeKey?.holeInstanceKey ??
          damageDispositionHoleInstanceForTarget(input.target.combatantId),
        label: input.holeKey?.label ?? "Damage disposition",
        ...optionalProperty("attackerId", input.damageSourceId),
        targetId: input.target.combatantId,
        choices,
      }
    : null;
}

export function attackBurstDamageDispositionHoleKey(
  part: "attack" | "burst",
  targetId: CombatantId,
): {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly label: string;
} {
  return {
    holeId: holeId(
      `battle:attack-burst:${part}:damage-disposition:${targetId}`,
    ),
    holeInstanceKey: holeInstanceKey(
      `battle:attack-burst:${part}:damage-disposition:${targetId}`,
    ),
    label:
      part === "attack"
        ? "Attack-burst initial damage disposition"
        : "Attack-burst secondary damage disposition",
  };
}

export function damageDispositionHoleIdForTarget(
  targetId: CombatantId,
): BattleHoleId {
  return holeId(`battle:damage-disposition:${targetId}`);
}

export function damageDispositionHoleInstanceForTarget(
  targetId: CombatantId,
): HoleInstanceKey {
  return holeInstanceKey(`battle:damage-disposition:${targetId}`);
}

type BattleDamageDispositionFill = Extract<
  BattleFill,
  { readonly kind: "attackDamageDisposition" }
>;

export function damageDispositionFillFor(
  fills: readonly BattleDamageDispositionFill[],
  hole: BattleAttackDamageDispositionHole,
): BattleDamageDispositionFill | undefined {
  return fills.find((fill) => fill.holeId === hole.holeId);
}

export function damageDispositionFillsValidation(input: {
  readonly holes: readonly BattleAttackDamageDispositionHole[];
  readonly fills: readonly BattleDamageDispositionFill[];
}): string | null {
  const holeIds = new Set(input.holes.map((hole) => hole.holeId));
  if (input.fills.some((fill) => !holeIds.has(fill.holeId))) {
    return "Damage disposition is only valid when damage offers a disposition choice.";
  }
  const invalidFill = input.holes.some((hole) => {
    const fill = damageDispositionFillFor(input.fills, hole);
    return (
      fill !== undefined &&
      !hole.choices.some((choice) =>
        damageDispositionChoicesEqual(choice, fill.value),
      )
    );
  });
  return invalidFill
    ? "Damage disposition must match one of the currently offered choices."
    : null;
}

export function damageDispositionForTarget(
  holes: readonly BattleAttackDamageDispositionHole[],
  fills: readonly BattleDamageDispositionFill[],
  targetId: CombatantId,
): BattleAttackDamageDisposition {
  const hole = holes.find((candidate) => candidate.targetId === targetId);
  return hole === undefined
    ? { kind: "ordinaryDamage" }
    : (damageDispositionFillFor(fills, hole)?.value ?? {
        kind: "ordinaryDamage",
      });
}

export function damageDispositionFillValidation(input: {
  readonly hole: BattleAttackDamageDispositionHole | null;
  readonly filled: boolean;
  readonly value: BattleAttackDamageDisposition;
}): string | null {
  if (input.hole === null) {
    return input.filled
      ? "Damage disposition is only valid when damage offers a disposition choice."
      : null;
  }
  if (!input.filled) {
    return null;
  }
  return input.hole.choices.some((choice) =>
    damageDispositionChoicesEqual(choice, input.value),
  )
    ? null
    : "Damage disposition must match one of the currently offered choices.";
}

export function damageDispositionChoicesEqual(
  a: BattleAttackDamageDisposition,
  b: BattleAttackDamageDisposition,
): boolean {
  if (a.kind !== b.kind) return false;
  return a.kind === "zeroHitPointReplacement" &&
    b.kind === "zeroHitPointReplacement"
    ? a.procedureRef === b.procedureRef
    : true;
}

export function zeroHitPointReplacementChoices(
  state: BattleState,
  target: BattleCreatureState,
  damageAmount: number,
): readonly BattleAttackDamageDisposition[] {
  return zeroHitPointReplacementChoicesForProjection(
    state,
    creatureTakingDamage(target, damageAmount),
    hpDamageProjection(target, damageAmount),
  );
}

function zeroHitPointReplacementChoicesForProjection(
  state: BattleState,
  target: BattleCreatureState,
  projection: HpDamageProjection,
): readonly BattleAttackDamageDisposition[] {
  if (
    projectPositiveHpDamageOutcome({ state, target, projection }).kind !==
      "ordinaryDropToZero" ||
    projection.hitPointMaximumDeathTestKills ||
    target.origin.kind !== "character"
  ) {
    return [];
  }
  return zeroHitPointReplacementCapabilities(target.origin).map(
    (capability) => ({
      kind: "zeroHitPointReplacement" as const,
      procedureRef: capability.procedureRef,
    }),
  );
}

const ATTACK_DAMAGE_HOLE_ID_PREFIX = "battle:attack:damage-result:";

/**
 * Whether a fill answers a weapon attack's damage roll hole, the attack's own
 * or a follow-up attack's (Cleave's, Horde Breaker's): its spell rolls'
 * modifier uses are recorded for their own castings, not for a spell that
 * hosts the attack (True Strike).
 */
export function answersWeaponAttackDamageRollHole(fill: BattleFill): boolean {
  return (
    fill.kind === "rolledDice" &&
    (fill.holeId.startsWith(ATTACK_DAMAGE_HOLE_ID_PREFIX) ||
      fill.holeId === WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID ||
      fill.holeId === HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID)
  );
}

export function attackDamageHoleId(
  attack: SupportedAttackActionOption,
  critical = false,
  attackRoll?: AttackRollResult,
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
  ongoingDamageModifier = 0,
): BattleHoleId {
  return holeId(
    `${ATTACK_DAMAGE_HOLE_ID_PREFIX}${weaponAttackDamageExpression(
      attack,
      critical,
      attackRoll,
      [],
      spellWeaponDamageRiders,
      spellTargetDamageRiders,
      ongoingDamageModifier,
    )}`,
  );
}

/** The attack that the subject makes, also once what gave it has ended. */
export function attackActionOptionForSubject(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
): BoundSupportedAttackActionOption | undefined {
  const wasAlreadyFired = attackWasAlreadyFired(
    state,
    subject,
    subject.actorId,
  );
  return (
    subjectContinuationPhaseFor(state, subject).acceptedAttack ??
    attackActionOptions(state, subject.actorId, wasAlreadyFired).find(
      (attack) =>
        boundAttackExecutionSelectionMatchesOption(subject, attack) &&
        (wasAlreadyFired(attack) ||
          loadingWeaponFireAllowedForAttackAction(
            state.currentTurnResources,
            subject.actorId,
            attack,
          )),
    )
  );
}

/**
 * Whether the subject being continued already spent what the attack uses up:
 * the attack goes on to its damage, even with its last ammunition or weapon.
 */
function attackWasAlreadyFired(
  state: BattleState,
  subject: BattleSubject,
  attackerId: CombatantId,
): (attack: BoundSupportedAttackActionOption) => boolean {
  const phase = state.subjectResolutionPhase;
  const sameContinuation =
    phase.kind === "subjectContinuation" &&
    sameBattleSubject(phase.subject, subject);
  return (attack) =>
    sameContinuation &&
    acceptedAttackAmmunitionWasSpent(state, attackerId, attack);
}

/** The reactor's attacks, with the one this reaction has already made. */
export function attackActionOptionsForReaction(
  state: BattleState,
  subject: BattleSubject,
  reactorId: CombatantId,
): readonly BoundSupportedAttackActionOption[] {
  return attackActionOptions(
    state,
    reactorId,
    attackWasAlreadyFired(state, subject, reactorId),
  );
}

export function attackActionOptionsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BoundSupportedAttackActionOption[] {
  return attackActionOptions(state, actorId, () => false);
}

function attackActionOptions(
  state: BattleState,
  actorId: CombatantId,
  wasAlreadyFired: (attack: BoundSupportedAttackActionOption) => boolean,
): readonly BoundSupportedAttackActionOption[] {
  if (isPresentSpawnedCompanionCombatant(state, actorId)) {
    return [];
  }
  const actor = state.combatants.get(actorId);
  const ammunitionReady = (attack: BoundSupportedAttackActionOption) =>
    wasAlreadyFired(attack) || ammunitionForAttackIsReady(state, actor, attack);
  if (isCharacterBattleCreatureState(actor)) {
    const wildShape = activeDruidWildShape(state, actor);
    if (wildShape !== null) {
      return [
        ...statBlockAttackActionOptions(wildShape.admission.execution)
          .filter((option) =>
            statBlockProcedureResourcesAvailable(
              wildShape.admission.execution,
              option.procedureRef,
            ),
          )
          .flatMap((option): readonly BoundSupportedAttackActionOption[] =>
            statBlockProcedureBinding(
              wildShape.admission.execution,
              option.procedureRef,
            )?.procedure.kind === "unarmedStrike"
              ? (monkUnarmedStrikesInForm(state, actor, wildShape) ??
                statBlockUnarmedStrikeDamageTypeOptions(
                  option,
                  actor.origin.unarmedStrike.alternateDamageType,
                ))
              : [option],
          ),
        ...uniqueAttackExecutionSelectionOptions(
          wildShapeWornWeaponAttackOptions(state, actor, wildShape.effect),
        ),
      ].filter(ammunitionReady);
    }
    return characterAttackActionOptions(state, actor, state).filter(
      ammunitionReady,
    );
  }

  if (actor?.origin.kind === "statBlock") {
    const origin = actor.origin;
    const hasMultiattackContinuation =
      hasStatBlockMultiattackContinuationResource(
        state.currentTurnResources.actionResources,
        actorId,
        origin.execution,
      );
    return statBlockAttackActionOptions(origin.execution).filter(
      (option) =>
        option.procedureRef !== undefined &&
        statBlockProcedureResourcesAvailable(
          origin.execution,
          option.procedureRef,
        ) &&
        (!hasMultiattackContinuation ||
          (option.procedureRef !== undefined &&
            state.currentTurnResources.actionResources.some((resource) =>
              statBlockMultiattackActionResourceMatchesProcedure(
                resource,
                actorId,
                origin.execution,
                option.procedureRef,
              ),
            ))) &&
        ammunitionReady(option),
    );
  }

  return [];
}

/** A prospective change needs custody and hands, not an invented landing fact. */
export function attackActionOptionsAfterWeaponChange(
  state: BattleState,
  actorId: CombatantId,
  change: AttackWeaponChange,
): readonly BoundSupportedAttackActionOption[] {
  const query = ownedWeaponChangeAttackQuery(state, actorId, change);
  return query.tag === "invalid"
    ? []
    : characterAttackActionOptions(state, query.actor, query.equipment).filter(
        (attack) =>
          ammunitionForAttackIsReady(query.equipment, query.actor, attack),
      );
}

function characterAttackActionOptions(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  equipment: BattleEquipmentQuery,
): readonly BoundSupportedAttackActionOption[] {
  return [
    ...mainWeaponAttackOptions(state, actor, equipment),
    ...carriedThrownWeaponAttackOptions(state, actor, equipment),
    ...unarmedStrikeOptions(state, actor),
  ];
}

/** The character's Unarmed Strike now, once for each damage type it can deal. */
function unarmedStrikeOptions(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BoundCharacterUnarmedStrikeActionOption[] {
  return unarmedStrikeDamageTypeOptions(
    unarmedStrikeWithActiveSelfTransformationOverride(
      actor,
      unarmedStrikeWithRaisedStrength(state, actor),
    ),
  );
}

/** The attacks a character's main weapon can make now. */
function mainWeaponAttackOptions(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  equipment: BattleEquipmentQuery,
): readonly BoundSupportedAttackActionOption[] {
  const main = actor.origin.attack;
  if (main == null) return [];
  const deliveries = loadoutWeaponDeliveries(
    equipment,
    actor,
    main.weaponObjectId,
  );
  if (deliveries === null) return [];
  return uniqueAttackExecutionSelectionOptions(
    weaponAttackOptionsForActor(
      state,
      actor,
      main,
      mainHandWeaponItemIdForAttack(equipment, actor, main),
      { kind: "ordinary" },
      equipment,
    ).filter(deliveries),
  );
}

/**
 * Which attacks a loadout weapon can make where it is now: every attack while
 * it's in hand, and only its throws while it's sheathed or stowed and a hand
 * is free. SRD 5.2.1 equipment.md "Thrown": "you can draw that weapon as part
 * of the attack", so the draw belongs to the throw, not to the Attack
 * action's one weapon change, and the weapon leaves the hand as it flies. A
 * weapon on the ground is picked up, not drawn, so it makes no attack.
 */
function loadoutWeaponDeliveries(
  equipment: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
  weaponObjectId: BattleObjectId,
): ((attack: BoundCharacterWeaponAttackActionOption) => boolean) | null {
  const custody = equipment.objectCustody
    .get(actor.combatantId)
    ?.get(weaponObjectId);
  if (custody === undefined) return () => true;
  return Match.value(custody.kind).pipe(
    Match.when("stowed", () =>
      creatureHasFreeHand(equipment, actor) ? weaponAttackIsThrown : null,
    ),
    Match.when("onGround", () => null),
    Match.exhaustive,
  );
}

function creatureHasFreeHand(
  state: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
): boolean {
  const hands = combatantHandUses(state, actor, state.grapples);
  return hands.left === "free" || hands.right === "free";
}

/**
 * The throws of the weapons a character carries outside its loadout. SRD
 * 5.2.1 equipment.md "Thrown": "you can draw that weapon as part of the
 * attack", so a carried Thrown weapon is drawn into a free hand and thrown
 * without the Attack action's weapon change. One on the ground is picked
 * up, not drawn.
 */
function carriedThrownWeaponAttackOptions(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  equipment: BattleEquipmentQuery,
): readonly BoundSupportedAttackActionOption[] {
  if (!creatureHasFreeHand(equipment, actor)) return [];
  return offeredOtherOwnedWeaponAttacks(equipment, actor).flatMap((carried) =>
    battleObjectIsOnGround(equipment, actor.combatantId, carried.weaponObjectId)
      ? []
      : uniqueAttackExecutionSelectionOptions(
          weaponAttackOptionsForActor(
            state,
            actor,
            carried,
            carried.weaponObjectId,
            { kind: "ordinary" },
            equipment,
          ).filter(weaponAttackIsThrown),
        ),
  );
}

function uniqueAttackExecutionSelectionOptions(
  candidates: readonly BoundSupportedAttackActionOption[],
): readonly BoundSupportedAttackActionOption[] {
  const selectionKeys = new Set<string>();
  return candidates.filter((candidate) => {
    const selectionKey = boundAttackExecutionSelectionKey(
      attackExecutionSelectionForOption(candidate),
    );
    if (selectionKeys.has(selectionKey)) return false;
    selectionKeys.add(selectionKey);
    return true;
  });
}

export function offHandAttackActionOptionsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BoundCharacterWeaponAttackActionOption[] {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return [];
  const activeWildShapeEffect = activeDruidWildShapeEffect(state, actor);
  const main = actor.origin.attack;
  const offHand = actor.origin.offHandAttack;
  if (main === null || offHand === undefined) return [];
  // The Light extra attack needs the off-hand weapon in hand, not the main one:
  // a thrown main-hand Dagger has already made the Light attack it follows.
  // A stowed one is drawn as part of its throw.
  const offHandDeliveries = loadoutWeaponDeliveries(
    state,
    actor,
    offHand.weaponObjectId,
  );
  if (offHandDeliveries === null) return [];
  if (
    activeWildShapeEffect !== null &&
    (wildShapeWornLoadoutWeaponObjectForAttack(
      actor,
      activeWildShapeEffect,
      "mainWeapon",
      main,
    ) === undefined ||
      wildShapeWornLoadoutWeaponObjectForAttack(
        actor,
        activeWildShapeEffect,
        "offHandWeapon",
        offHand,
      ) === undefined)
  ) {
    return [];
  }
  if (
    main.kind !== "weapon" ||
    !isLightMeleeWeapon(main.weapon) ||
    !isLightMeleeWeapon(offHand.weapon)
  ) {
    return [];
  }
  const offHandAttack =
    activeWildShapeEffect === null
      ? offHand
      : weaponAttackOfForm(state, actor, offHand);
  return weaponAttackOptionsForActor(
    state,
    actor,
    offHandAttack,
    offHandWeaponItemIdForAttack(state, actor, offHand),
    {
      kind: "lightExtraAttack",
      procedureRefs:
        characterLightExtraAttackDamageAbilityModifierSupportProcedureRefs(
          actor,
        ),
    },
  )
    .filter(offHandDeliveries)
    .filter((attack) => ammunitionForAttackIsReady(state, actor, attack));
}

/**
 * The option for another attack with the weapon of a Light property extra
 * attack (Horde Breaker's "another attack with the same weapon", Cleave's
 * attack "with the weapon"). The Light property's rule on the ability modifier
 * belongs to its own extra attack, so the off-hand weapon's ordinary option for
 * the same delivery, ability and damage type takes its place.
 */
export function offHandWeaponOrdinaryAttackOption(
  state: BattleState,
  actorId: CombatantId,
  extraAttack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const offHand = actor.origin.offHandAttack;
  if (offHand === undefined) return undefined;
  const activeWildShapeEffect = activeDruidWildShapeEffect(state, actor);
  const selection = attackExecutionSelectionForOption(extraAttack);
  return weaponAttackOptionsForActor(
    state,
    actor,
    activeWildShapeEffect === null
      ? offHand
      : weaponAttackOfForm(state, actor, offHand),
    offHandWeaponItemIdForAttack(state, actor, offHand),
  ).find((attack) =>
    boundAttackExecutionSelectionMatchesOption(selection, attack),
  );
}

function wildShapeWornWeaponAttackOptions(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  effect: NonNullable<ReturnType<typeof activeDruidWildShapeEffect>>,
): readonly BoundCharacterWeaponAttackActionOption[] {
  return [
    ...(actor.origin.attack === null
      ? []
      : wildShapeWornWeaponAttackOption({
          state,
          actor,
          effect,
          objectKind: "mainWeapon",
          attack: actor.origin.attack,
        })),
  ];
}

function wildShapeWornWeaponAttackOption(input: {
  readonly state: BattleState;
  readonly actor: CharacterBattleCreatureState;
  readonly effect: NonNullable<ReturnType<typeof activeDruidWildShapeEffect>>;
  readonly objectKind: Extract<
    WildShapeLoadoutObjectRef["kind"],
    "mainWeapon" | "offHandWeapon"
  >;
  readonly attack: BoundCharacterWeaponAttackActionOption;
}): readonly BoundCharacterWeaponAttackActionOption[] {
  const item = wildShapeWornLoadoutWeaponObjectForAttack(
    input.actor,
    input.effect,
    input.objectKind,
    input.attack,
  );
  // A worn weapon thrown in this form rests on the ground until picked up.
  return item === undefined ||
    battleObjectIsOnGround(input.state, input.actor.combatantId, item.objectId)
    ? []
    : [
        ...weaponAttackOptionsForActor(
          input.state,
          input.actor,
          weaponAttackOfForm(input.state, input.actor, input.attack),
          item.objectId,
        ),
      ];
}

/** The weapon's attack with the scores of its attacker's Wild Shape form. */
function weaponAttackOfForm(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption {
  return isMonkWeapon(attack.weapon) &&
    martialArtsInEffect(state, actor) !== undefined
    ? monkWeaponAttackOfForm(state, actor, attack)
    : weaponAttackWithAbilityScoresInEffect(state, actor, attack);
}

function wildShapeWornLoadoutWeaponObjectForAttack(
  actor: CharacterBattleCreatureState,
  effect: NonNullable<ReturnType<typeof activeDruidWildShapeEffect>>,
  objectKind: Extract<
    WildShapeLoadoutObjectRef["kind"],
    "mainWeapon" | "offHandWeapon"
  >,
  attack: CharacterWeaponAttackActionOption,
): WildShapeWornLoadoutObjectRef | undefined {
  return wildShapeWornLoadoutObjectForUse({
    loadout: actor.origin.selectedLoadout,
    formLimbs: effect.formLimbs,
    equipmentDisposition: effect.equipmentDisposition,
    objectKind,
    objectId: attack.weaponObjectId,
  });
}

function isCharacterBattleCreatureState(
  actor: BattleCreatureState | undefined,
): actor is CharacterBattleCreatureState {
  return actor?.origin.kind === "character";
}

type WeaponAttackAbilityMode =
  | { readonly kind: "ordinary" }
  | {
      readonly kind: "lightExtraAttack";
      readonly procedureRefs: readonly BattleProcedureExecutionRef[];
    };

function weaponAttackOptionsForActor(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
  abilityMode: WeaponAttackAbilityMode = { kind: "ordinary" },
  equipment: BattleEquipmentQuery = state,
): readonly BoundCharacterWeaponAttackActionOption[] {
  return characterWeaponAttackDeliveryOptions(
    weaponAttackWithRaisedStrength(state, actor, attack),
  )
    .filter((delivery) =>
      weaponAttackHasRequiredHands(equipment, actor, delivery),
    )
    .flatMap((delivery) =>
      weaponAttackAmmunitionOptions(delivery, actor.ammunitionStocks),
    )
    .flatMap((delivery) => {
      const projected = weaponAttackWithActiveSpellEffects(
        state,
        actor,
        weaponAttackWithMeleeGripAndMartialArtsDamage(
          equipment,
          actor,
          delivery,
        ),
        attachedWeaponItemId,
      );
      const withAbilityMode = Match.value(abilityMode).pipe(
        Match.when({ kind: "ordinary" }, () => projected),
        Match.when({ kind: "lightExtraAttack" }, ({ procedureRefs }) =>
          lightExtraAttackWithAbilityChoices(projected, procedureRefs),
        ),
        Match.exhaustive,
      );
      return attackAbilityAndDamageTypeOptions(withAbilityMode);
    });
}

/** Two-Handed applies to every delivery, including a weapon drawn for a throw. */
function weaponAttackHasRequiredHands(
  equipment: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): boolean {
  if (!attack.weapon.properties.some(({ kind }) => kind === "two_handed"))
    return true;
  if (weaponIsHeldWithTwoHands(equipment, actor, attack.weaponObjectId))
    return true;
  const loadout = characterEffectiveLoadoutFromOrigin(
    equipment,
    actor.combatantId,
    actor.origin,
  );
  if (
    loadoutWeaponSlot(loadout, attack.weaponObjectId) !== null ||
    !weaponAttackIsThrown(attack)
  )
    return false;
  const hands = combatantHandUses(equipment, actor, equipment.grapples);
  return hands.left === "free" && hands.right === "free";
}

function lightExtraAttackWithAbilityChoices(
  attack: BoundCharacterWeaponAttackActionOption,
  procedureRefs: readonly BattleProcedureExecutionRef[],
): BoundCharacterWeaponAttackActionOption {
  const { attackDamageAbilityModifierChoice: _choice, ...withoutChoice } =
    attack;
  if (attack.weapon.damage.kind === "flat") {
    return offHandFlatDamageExtraAttack(
      withoutChoice,
      procedureRefs.length > 0,
    );
  }
  return {
    ...withoutChoice,
    damageAbilityModifier: lightPropertyDamageAbilityModifierForAttack(
      attack,
      procedureRefs.length > 0,
    ),
    ...lightPropertyAttackDamageAbilityModifierChoice(attack, procedureRefs),
    ...(attack.alternateAbilityChoices === undefined
      ? {}
      : {
          alternateAbilityChoices: lightPropertyAlternateAbilityChoices(
            attack.alternateAbilityChoices,
            procedureRefs,
          ),
        }),
  };
}

/**
 * The Light property's extra attack with a flat-damage weapon. Its damage is
 * fixed, so no damage roll carries the Two-Weapon Fighting choice to add the
 * ability modifier: with that style the modifier is added, since declining it
 * would only deal less damage. Without the style, only a negative modifier is.
 */
function offHandFlatDamageExtraAttack(
  attack: Omit<
    BoundCharacterWeaponAttackActionOption,
    "attackDamageAbilityModifierChoice"
  >,
  hasTwoWeaponFightingSupport: boolean,
): BoundCharacterWeaponAttackActionOption {
  const damageAbilityModifier = (modifier: AbilityModifier): AbilityModifier =>
    hasTwoWeaponFightingSupport
      ? modifier
      : extraAttackNegativeOnlyDamageAbilityModifier(modifier);
  return {
    ...attack,
    damageAbilityModifier: damageAbilityModifier(
      attack.damageAbilityModifier ?? attack.abilityModifier,
    ),
    ...(attack.alternateAbilityChoices === undefined
      ? {}
      : {
          alternateAbilityChoices: mapReadonlyNonEmptyArray(
            attack.alternateAbilityChoices,
            ({
              attackDamageAbilityModifierChoice: _choiceDamageChoice,
              ...choice
            }) => ({
              ...choice,
              damageAbilityModifier: damageAbilityModifier(
                choice.damageAbilityModifier,
              ),
            }),
          ),
        }),
  };
}

function weaponAttackWithMeleeGripAndMartialArtsDamage(
  state: MartialArtsGearQuery,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption {
  const gripDamage = meleeGripDamageForAttack(state, actor, attack);
  const martialArts = isMonkWeapon(attack.weapon)
    ? martialArtsInEffect(state, actor)
    : undefined;
  const damage =
    martialArts === undefined
      ? gripDamage
      : weaponDamageWithMartialArtsDie(
          gripDamage,
          martialArts.damageReplacement,
        );
  return damage === attack.weapon.damage
    ? attack
    : { ...attack, weapon: { ...attack.weapon, damage } };
}

function meleeGripDamageForAttack(
  state: BattleObjectCustodyQuery,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): CharacterWeaponAttackActionOption["weapon"]["damage"] {
  if (
    attack.weaponDelivery !== undefined ||
    attack.weapon.usage !== "melee" ||
    attack.meleeGripDamage === undefined
  )
    return attack.weapon.damage;
  const mainWeapon = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  ).weapon;
  return mainWeapon?.itemId === attack.weaponObjectId &&
    mainWeapon.grip === "two_handed"
    ? attack.meleeGripDamage.damage
    : attack.weapon.damage;
}

function weaponDamageWithMartialArtsDie(
  damage: CharacterWeaponAttackActionOption["weapon"]["damage"],
  replacement: MartialArtsAttackProjection["damageReplacement"],
): CharacterWeaponAttackActionOption["weapon"]["damage"] {
  return damage.kind === "dice" &&
    damage.dice === 1 &&
    damage.dieSize < replacement.dieSize
    ? { ...damage, dice: replacement.dice, dieSize: replacement.dieSize }
    : damage;
}

function weaponAttackWithActiveSpellEffects(
  state: BattleState,
  actor: BattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): BoundCharacterWeaponAttackActionOption;
function weaponAttackWithActiveSpellEffects(
  state: BattleState,
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption;
function weaponAttackWithActiveSpellEffects(
  state: BattleState,
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption {
  return weaponAttackWithWeaponAttackDamageEnhancement(
    state,
    actor.combatantId,
    weaponAttackWithMagicHitDamageType(
      state,
      actor.combatantId,
      weaponAttackWithActiveSacredWeapon(
        actor,
        weaponAttackWithActiveSpellOverride(
          actor,
          attack,
          attachedWeaponItemId,
        ),
        attachedWeaponItemId,
      ),
    ),
    attachedWeaponItemId,
  );
}

/**
 * The magic weapon's own damage type joins the types its hit can deal, unless
 * its wielder is inside an Antimagic Field. For the target, see
 * `attackMayTarget`.
 */
function weaponAttackWithMagicHitDamageType(
  state: BattleState,
  attackerId: CombatantId,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption;
function weaponAttackWithMagicHitDamageType(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
): CharacterWeaponAttackActionOption;
function weaponAttackWithMagicHitDamageType(
  state: BattleState,
  attackerId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
): CharacterWeaponAttackActionOption {
  const { damage } = attack.weapon;
  if (
    damage.kind !== "dice" ||
    combatantInsideActiveMagicSuppressionEmanation(state, attackerId)
  )
    return attack;
  const choices = attack.damageTypeChoices ?? [damage.damageType];
  const offered = damageTypesWithMagicHitDamageType(attack.weapon, choices);
  const [first, second, ...others] = offered;
  return second === undefined || offered.length === choices.length
    ? attack
    : { ...attack, damageTypeChoices: [first, second, ...others] };
}

/**
 * The damage types a hit with the weapon can deal: these, and the type its
 * magic deals in the place of one of them. SRD 5.2.1 magic-items.md "Javelin
 * of Lightning": "Each time you make an attack roll with this magic weapon and
 * hit, you can have it deal Lightning damage instead of Piercing damage."
 */
export function damageTypesWithMagicHitDamageType(
  { magic }: CharacterWeaponAttackExecutionWeapon,
  damageTypes: ReadonlyNonEmptyArray<DamageType>,
): ReadonlyNonEmptyArray<DamageType> {
  if (magic?.kind !== "thrownBoltTemplate") return damageTypes;
  const { from, to } = magic.hitDamageType;
  return damageTypes.includes(from) && !damageTypes.includes(to)
    ? [...damageTypes, to]
    : damageTypes;
}

function weaponAttackWithActiveSacredWeapon(
  actor: BattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): BoundCharacterWeaponAttackActionOption;
function weaponAttackWithActiveSacredWeapon(
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption;
function weaponAttackWithActiveSacredWeapon(
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption {
  if (
    actor.origin.kind !== "character" ||
    attachedWeaponItemId === undefined ||
    attack.weapon.damage.kind !== "dice"
  ) {
    return attack;
  }
  const effect = actor.activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "paladinSacredWeapon" }
    > =>
      candidate.kind === "paladinSacredWeapon" &&
      candidate.sourceCombatantId === actor.combatantId &&
      candidate.weaponItemId === attachedWeaponItemId,
  );
  if (effect === undefined) {
    return attack;
  }
  const procedure = characterUnitProcedure(
    actor.origin.execution,
    effect.sourceProcedureRef,
    CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  );
  const profile =
    procedure?.kind === "unitFeature" &&
    procedure.execution.kind === "paladinSacredWeapon"
      ? procedure.execution
      : undefined;
  if (profile === undefined) {
    return attack;
  }
  const sacredWeaponAttackBonus = Math.max(
    profile.sacredWeapon.attackRollBonus.minimum,
    scoreModifier(characterAbilityScores(actor.origin).cha),
  );
  return {
    ...attack,
    attackBonus: attackBonus(
      Number(
        attack.attackBonus ?? attackBonus(Number(attack.abilityModifier)),
      ) + sacredWeaponAttackBonus,
    ),
    ...(attack.alternateAbilityChoices === undefined
      ? {}
      : {
          alternateAbilityChoices: sacredWeaponAbilityChoices(
            attack.alternateAbilityChoices,
            sacredWeaponAttackBonus,
          ),
        }),
    ...(profile.sacredWeapon.hitDamageTypeChoice.includes("radiant") &&
    attack.weapon.damage.damageType !== "radiant"
      ? {
          damageTypeChoices: [
            attack.weapon.damage.damageType,
            "radiant",
          ] as const,
        }
      : {}),
  };
}

function sacredWeaponAbilityChoices(
  choices: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>,
  sacredWeaponAttackBonus: number,
): ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice> {
  const [first, ...rest] = choices;
  return [
    sacredWeaponAbilityChoice(first, sacredWeaponAttackBonus),
    ...rest.map((choice) =>
      sacredWeaponAbilityChoice(choice, sacredWeaponAttackBonus),
    ),
  ];
}

function sacredWeaponAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
  sacredWeaponAttackBonus: number,
): CharacterWeaponAttackAbilityChoice {
  return {
    ...choice,
    attackBonus: attackBonus(
      Number(choice.attackBonus) + sacredWeaponAttackBonus,
    ),
  };
}

function weaponAttackWithActiveSpellOverride(
  actor: BattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): BoundCharacterWeaponAttackActionOption;
function weaponAttackWithActiveSpellOverride(
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption;
function weaponAttackWithActiveSpellOverride(
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption {
  if (
    attachedWeaponItemId === undefined ||
    !weaponAttackCanUseActiveSpellOverride(attack)
  ) {
    return attack;
  }
  const effect = activeSpellWeaponAttackOverrideEffectForWeapon(
    actor,
    attachedWeaponItemId,
  );
  if (effect === undefined) {
    return attack;
  }
  return {
    ...attack,
    abilityModifier: effect.spellcastingAbilityModifier,
    attackBonus: effect.attackBonus,
    damageAbilityModifier: effect.spellcastingAbilityModifier,
    damageTypeChoices: effect.damageTypeChoices,
    alternateAbilityChoices: [
      {
        ability: attack.ability,
        abilityModifier: attack.abilityModifier,
        attackBonus:
          attack.attackBonus ?? attackBonus(Number(attack.abilityModifier)),
        damageAbilityModifier:
          attack.damageAbilityModifier ?? attack.abilityModifier,
      },
      ...(attack.alternateAbilityChoices ?? []),
    ],
    weapon: {
      ...attack.weapon,
      damage: {
        ...attack.weapon.damage,
        dice: effect.damage.expr.dice,
        dieSize: effect.damage.expr.dieSize,
      },
    },
  };
}

export function weaponAttackUsesActiveSpellOverride(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || attack.kind !== "weapon") {
    return false;
  }
  const attachedWeaponItemId = heldWeaponItemIdForAttack(
    state,
    actorId,
    attack,
  );
  if (
    attachedWeaponItemId === undefined ||
    !weaponAttackCanUseActiveSpellOverride(attack)
  ) {
    return false;
  }
  return (
    activeSpellWeaponAttackOverrideEffectForWeapon(
      actor,
      attachedWeaponItemId,
    ) !== undefined
  );
}

type SpellWeaponAttackOverrideShape = CharacterWeaponAttackActionOption & {
  readonly weapon: CharacterWeaponAttackActionOption["weapon"] & {
    readonly damage: Extract<
      CharacterWeaponAttackActionOption["weapon"]["damage"],
      { readonly kind: "dice" }
    >;
    readonly usage: "melee";
  };
};

function weaponAttackCanUseActiveSpellOverride(
  attack: CharacterWeaponAttackActionOption,
): attack is SpellWeaponAttackOverrideShape {
  return (
    attack.weapon.damage.kind === "dice" && attack.weapon.usage === "melee"
  );
}

function activeSpellWeaponAttackOverrideEffectForWeapon(
  actor: BattleCreatureState,
  attachedWeaponItemId: BattleObjectId,
):
  | Extract<BattleActiveEffect, { readonly kind: "spellWeaponAttackOverride" }>
  | undefined {
  return actor.activeEffects.find(
    (
      candidate,
    ): candidate is Extract<
      BattleActiveEffect,
      { readonly kind: "spellWeaponAttackOverride" }
    > =>
      isSpellWeaponAttackOverrideEffect(candidate) &&
      candidate.sourceCombatantId === actor.combatantId &&
      candidate.weaponItemId === attachedWeaponItemId,
  );
}

/**
 * Adds the bonus the weapon has now, from its own magic or from Magic Weapon,
 * and the bonus of the magic ammunition it fires, to its attack and damage
 * rolls. Every attack made with a weapon goes through here, an attack a spell
 * hosts (True Strike) included.
 */
export function weaponAttackWithWeaponAttackDamageEnhancement(
  state: BattleState,
  holderCombatantId: CombatantId,
  attack: BoundCharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): BoundCharacterWeaponAttackActionOption;
export function weaponAttackWithWeaponAttackDamageEnhancement(
  state: BattleState,
  holderCombatantId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption;
export function weaponAttackWithWeaponAttackDamageEnhancement(
  state: BattleState,
  holderCombatantId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): CharacterWeaponAttackActionOption {
  const bonus =
    weaponBonusInEffect(
      state,
      holderCombatantId,
      attack,
      attachedWeaponItemId,
    ) + (ammunitionMagicBonusInEffect(attack) ?? 0);
  if (bonus === 0) {
    return attack;
  }
  return {
    ...attack,
    attackBonus: attackBonus(
      Number(
        attack.attackBonus ?? attackBonus(Number(attack.abilityModifier)),
      ) + bonus,
    ),
    damageBonus: (attack.damageBonus ?? 0) + bonus,
    ...(attack.alternateAbilityChoices === undefined
      ? {}
      : {
          alternateAbilityChoices: enhancedWeaponAlternateAbilityChoices(
            attack.alternateAbilityChoices,
            bonus,
          ),
        }),
  };
}

function weaponBonusInEffect(
  state: BattleState,
  holderCombatantId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
  attachedWeaponItemId: BattleObjectId | undefined,
): number {
  // Magic Weapon refuses a magic weapon, so at most one of these applies.
  const bonus =
    weaponMagicBonusInEffect(attack.weapon) ??
    (attachedWeaponItemId === undefined
      ? null
      : battleWeaponItemWeaponAttackDamageEnhancementBonus(
          state,
          holderCombatantId,
          attachedWeaponItemId,
        ));
  return bonus ?? 0;
}

/**
 * The bonus a magic weapon's template adds to its attack and damage rolls
 * now. SRD 5.2.1 magic-items.md "Weapon, +1, +2, or +3": "You have a bonus to
 * attack rolls and damage rolls made with this magic weapon." A weapon whose
 * wielder lacks the Attunement it requires adds nothing. Nothing suppresses
 * the bonus yet; Antimagic Field's suppression of magic items would.
 */
export function weaponMagicBonusInEffect(
  weapon: CharacterWeaponAttackExecutionWeapon,
): WeaponAttackDamageEnhancementBonus | null {
  return weapon.magic?.kind === "bonusTemplate" ? weapon.magic.bonus : null;
}

function enhancedWeaponAlternateAbilityChoices(
  choices: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>,
  bonus: number,
): ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice> {
  const [first, ...rest] = choices;
  return [
    enhancedWeaponAbilityChoice(first, bonus),
    ...rest.map((choice) => enhancedWeaponAbilityChoice(choice, bonus)),
  ];
}

function enhancedWeaponAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
  bonus: number,
): CharacterWeaponAttackAbilityChoice {
  return {
    ...choice,
    attackBonus: attackBonus(Number(choice.attackBonus) + bonus),
  };
}

function isSpellWeaponAttackOverrideEffect(
  effect: BattleActiveEffect,
): effect is Extract<
  BattleActiveEffect,
  { readonly kind: "spellWeaponAttackOverride" }
> {
  return effect.kind === "spellWeaponAttackOverride";
}

type WeaponAttackDamageEnhancementEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "weaponAttackDamageEnhancement" }
>;

type WeaponAttackDamageEnhancementExclusion = {
  readonly exceptSourceCombatantId?: CombatantId;
  readonly exceptSourceProcedureRef?: BattleProcedureExecutionRef;
};

export function battleWeaponItemHasWeaponAttackDamageEnhancement(
  state: BattleState,
  holderCombatantId: CombatantId,
  weaponItemId: BattleObjectId,
  exclusion: WeaponAttackDamageEnhancementExclusion = {},
): boolean {
  return (
    battleWeaponItemWeaponAttackDamageEnhancementBonus(
      state,
      holderCombatantId,
      weaponItemId,
      exclusion,
    ) !== null
  );
}

export function battleWeaponItemWeaponAttackDamageEnhancementBonus(
  state: BattleState,
  holderCombatantId: CombatantId,
  weaponItemId: BattleObjectId,
  exclusion: WeaponAttackDamageEnhancementExclusion = {},
): WeaponAttackDamageEnhancementBonus | null {
  const bonuses = [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (
        !isWeaponAttackDamageEnhancementEffect(effect) ||
        effect.holderCombatantId !== holderCombatantId ||
        effect.weaponItemId !== weaponItemId ||
        weaponAttackDamageEnhancementEffectExcluded(effect, exclusion)
      ) {
        return [];
      }
      const bonus = weaponAttackDamageEnhancementBonus(state, effect);
      return bonus === undefined ? [] : [bonus];
    }),
  );
  return bonuses.reduce<WeaponAttackDamageEnhancementBonus | null>(
    (highest, bonus) => (highest === null || bonus > highest ? bonus : highest),
    null,
  );
}

function isWeaponAttackDamageEnhancementEffect(
  effect: BattleActiveEffect,
): effect is WeaponAttackDamageEnhancementEffect {
  return effect.kind === "weaponAttackDamageEnhancement";
}

function weaponAttackDamageEnhancementEffectExcluded(
  effect: WeaponAttackDamageEnhancementEffect,
  exclusion: WeaponAttackDamageEnhancementExclusion,
): boolean {
  return (
    exclusion.exceptSourceCombatantId !== undefined &&
    effect.sourceCombatantId === exclusion.exceptSourceCombatantId &&
    (exclusion.exceptSourceProcedureRef === undefined ||
      effect.sourceProcedureRef === exclusion.exceptSourceProcedureRef)
  );
}

function mainHandWeaponItemIdForAttack(
  state: BattleObjectCustodyQuery,
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
): BattleObjectId | undefined {
  if (
    actor.origin.kind !== "character" ||
    actor.origin.attack?.kind !== "weapon" ||
    actor.origin.attack !== attack
  ) {
    return undefined;
  }
  const mainHandWeapon = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  ).weapon;
  return mainHandWeapon !== undefined &&
    mainHandWeapon.itemId === attack.weaponObjectId
    ? mainHandWeapon.itemId
    : undefined;
}

function offHandWeaponItemIdForAttack(
  state: BattleState,
  actor: BattleCreatureState,
  attack: CharacterWeaponAttackActionOption,
): BattleObjectId | undefined {
  if (
    !isCharacterBattleCreatureState(actor) ||
    actor.origin.offHandAttack !== attack
  ) {
    return undefined;
  }
  return offHandLoadoutWeaponItemId(state, actor, attack.weaponObjectId);
}

/**
 * The off-hand weapon's battle object when it is the given weapon, in hand
 * or sheathed: a stowed off-hand weapon is drawn as part of its throw.
 */
function offHandLoadoutWeaponItemId(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  weaponObjectId: BattleObjectId,
): BattleObjectId | undefined {
  const offHandWeapon = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  ).offHandWeapon;
  if (offHandWeapon?.itemId === weaponObjectId) return offHandWeapon.itemId;
  return actor.origin.selectedLoadout.offHandWeapon?.itemId ===
    weaponObjectId &&
    loadoutWeaponIsStowed(state, actor.combatantId, weaponObjectId)
    ? weaponObjectId
    : undefined;
}

function lightPropertyAlternateAbilityChoices(
  choices: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>,
  twoWeaponFightingSupportProcedureRefs: readonly BattleProcedureExecutionRef[],
): ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice> {
  const [first, ...rest] = choices;
  return [
    lightPropertyAbilityChoice(first, twoWeaponFightingSupportProcedureRefs),
    ...rest.map((choice) =>
      lightPropertyAbilityChoice(choice, twoWeaponFightingSupportProcedureRefs),
    ),
  ];
}

function lightPropertyAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
  twoWeaponFightingSupportProcedureRefs: readonly BattleProcedureExecutionRef[],
): CharacterWeaponAttackAbilityChoice {
  const {
    attackDamageAbilityModifierChoice: _choiceDamageAbilityModifierChoice,
    ...choiceWithoutDamageAbilityModifierChoice
  } = choice;
  return {
    ...choiceWithoutDamageAbilityModifierChoice,
    damageAbilityModifier:
      lightPropertyDamageAbilityModifierForAbilityChoice(choice),
    ...lightPropertyAttackDamageAbilityModifierChoiceForAbilityChoice(
      choice,
      twoWeaponFightingSupportProcedureRefs,
    ),
  };
}

function lightPropertyDamageAbilityModifierForAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
): AbilityModifier {
  return extraAttackNegativeOnlyDamageAbilityModifier(
    choice.damageAbilityModifier,
  );
}

/**
 * The Light property's extra attack doesn't add the ability modifier to its
 * damage "unless that modifier is negative" (SRD 5.2.1 equipment.md, Light).
 */
function extraAttackNegativeOnlyDamageAbilityModifier(
  modifier: AbilityModifier,
): AbilityModifier {
  return modifier < 0 ? modifier : abilityModifier(0);
}

function lightPropertyDamageAbilityModifierForAttack(
  attack: CharacterWeaponAttackActionOption,
  hasTwoWeaponFightingSupport: boolean,
): AbilityModifier {
  return lightPropertyDamageAbilityModifier({
    abilityModifier: attack.abilityModifier,
    damageAbilityModifier: attack.damageAbilityModifier,
    hasTwoWeaponFightingSupport,
  });
}

function lightPropertyDamageAbilityModifier(input: {
  readonly abilityModifier: AbilityModifier;
  readonly damageAbilityModifier: AbilityModifier | undefined;
  readonly hasTwoWeaponFightingSupport: boolean;
}): AbilityModifier {
  if (
    input.hasTwoWeaponFightingSupport &&
    input.damageAbilityModifier !== undefined
  ) {
    return input.damageAbilityModifier;
  }
  return extraAttackNegativeOnlyDamageAbilityModifier(
    input.damageAbilityModifier ?? input.abilityModifier,
  );
}

function lightPropertyAttackDamageAbilityModifierChoice(
  attack: CharacterWeaponAttackActionOption,
  procedureRefs: readonly BattleProcedureExecutionRef[],
): Pick<
  CharacterWeaponAttackActionOption,
  "attackDamageAbilityModifierChoice"
> {
  const nonEmptyProcedureRefs =
    attackDamageAbilityModifierChoiceProcedureRefs(procedureRefs);
  if (
    nonEmptyProcedureRefs === null ||
    attack.damageAbilityModifier !== undefined ||
    attack.abilityModifier <= 0
  ) {
    return {};
  }
  return {
    attackDamageAbilityModifierChoice: {
      procedureRefs: nonEmptyProcedureRefs,
      appliedDamageAbilityModifier: attack.abilityModifier,
      declinedDamageAbilityModifier: abilityModifier(0),
    },
  };
}

function lightPropertyAttackDamageAbilityModifierChoiceForAbilityChoice(
  choice: CharacterWeaponAttackAbilityChoice,
  procedureRefs: readonly BattleProcedureExecutionRef[],
): Pick<
  CharacterWeaponAttackAbilityChoice,
  "attackDamageAbilityModifierChoice"
> {
  const nonEmptyProcedureRefs =
    attackDamageAbilityModifierChoiceProcedureRefs(procedureRefs);
  if (nonEmptyProcedureRefs === null || choice.damageAbilityModifier <= 0) {
    return {};
  }
  return {
    attackDamageAbilityModifierChoice: {
      procedureRefs: nonEmptyProcedureRefs,
      appliedDamageAbilityModifier: choice.damageAbilityModifier,
      declinedDamageAbilityModifier: abilityModifier(0),
    },
  };
}

function characterLightExtraAttackDamageAbilityModifierSupportProcedureRefs(
  actor: CharacterBattleCreatureState,
): readonly BattleProcedureExecutionRef[] {
  return actor.origin.execution.procedureBindings.flatMap((binding) =>
    (binding.procedure.kind === "unitFeature" ||
      binding.procedure.kind === "unitSupportProfile") &&
    typeof binding.procedure.execution === "object" &&
    binding.procedure.execution.kind ===
      LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE
      ? [binding.procedureRef]
      : [],
  );
}

export function martialArtsBonusUnarmedStrikeActionOptionsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BoundCharacterUnarmedStrikeActionOption[] {
  const actor = state.combatants.get(actorId);
  if (
    !isCharacterBattleCreatureState(actor) ||
    martialArtsInEffect(state, actor) === undefined
  ) {
    return [];
  }
  const wildShape = activeDruidWildShape(state, actor);
  return wildShape === null
    ? unarmedStrikeOptions(state, actor)
    : (monkUnarmedStrikesInForm(state, actor, wildShape) ?? []);
}

/**
 * The Unarmed Strikes that a character with Martial Arts makes in a Wild Shape
 * form, where it keeps its class features (classes.md:3580): its own strikes
 * with the form's scores (ASSUMPTIONS.md A198). Null for any other character,
 * whose form makes the Unarmed Strike of its stat block.
 */
function monkUnarmedStrikesInForm(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  wildShape: ActiveDruidWildShape,
): readonly BoundCharacterUnarmedStrikeActionOption[] | null {
  const proficiencyBonus = formProficiencyBonus(wildShape);
  if (
    proficiencyBonus === null ||
    martialArtsAttackProjectionForActor(actor) === undefined
  ) {
    return null;
  }
  const martialArtsDie = martialArtsInEffect(state, actor)?.damageReplacement;
  return unarmedStrikeOptions(state, actor).map((strike) =>
    unarmedStrikeOfForm(state, actor, strike, {
      proficiencyBonus,
      martialArtsDie,
    }),
  );
}

/**
 * The form's Proficiency Bonus. The form's own Unarmed Strike adds it to the
 * form's Strength modifier, as its stat block's attacks do.
 */
function formProficiencyBonus(wildShape: ActiveDruidWildShape): number | null {
  const { execution, statBlock } = wildShape.admission;
  for (const { procedure } of execution.procedureBindings) {
    if (procedure.kind === "unarmedStrike") {
      return (
        procedure.attack.attackBonus.value -
        abilityScoreToMod(statBlock.statBlock.abilityScores.str)
      );
    }
  }
  return null;
}

function unarmedStrikeWithActiveSelfTransformationOverride(
  actor: BattleCreatureState,
  unarmedStrike: BoundCharacterUnarmedStrikeActionOption,
): BoundCharacterUnarmedStrikeActionOption;
function unarmedStrikeWithActiveSelfTransformationOverride(
  actor: BattleCreatureState,
  unarmedStrike: CharacterUnarmedStrikeActionOption,
): CharacterUnarmedStrikeActionOption;
function unarmedStrikeWithActiveSelfTransformationOverride(
  actor: BattleCreatureState,
  unarmedStrike: CharacterUnarmedStrikeActionOption,
): CharacterUnarmedStrikeActionOption {
  const effect = activeSelfTransformationNaturalWeaponsEffect(actor);
  if (effect === undefined) {
    return unarmedStrike;
  }
  return {
    ...unarmedStrike,
    effect: {
      kind: "damage",
      damage: {
        kind: "procedureReplacement",
        sourceProcedureRef: effect.sourceProcedureRef,
        dice: effect.naturalWeaponFacts.damage.dice,
        dieSize: effect.naturalWeaponFacts.damage.dieSize,
        damageType: effect.naturalWeaponDamageType,
      },
    },
    attackAbility: "spellcasting",
    attackAbilityModifier:
      effect.naturalWeaponFacts.spellcastingAbilityModifier,
    attackBonus: effect.naturalWeaponFacts.attackBonus,
    damageAbilityModifier:
      effect.naturalWeaponFacts.spellcastingAbilityModifier,
  };
}

export function offHandAttackPrerequisiteMet(
  state: BattleState,
  actorId: CombatantId,
  offHand: CharacterWeaponAttackActionOption,
): boolean {
  const offHandItemId = offHandWeaponItemIdForActor(state, actorId, offHand);
  if (offHandItemId === undefined) return false;
  const priorLightAttack = state.currentTurnResources.lightWeaponAttackMade;
  return (
    priorLightAttack !== undefined &&
    priorLightAttack.extraAttackMade !== true &&
    priorLightAttack.weaponItemId !== offHandItemId
  );
}

/**
 * The Nick Weapon Mastery that lets the off-hand weapon's Light extra attack
 * be made as part of the Attack action: the off-hand weapon's own mastery
 * property is Nick, and the attacker's Nick procedure is bound. A slowed
 * creature "can make only one attack if it takes the Attack action" (SRD 5.2.1
 * spells.md, "Slow"), so it has no extra attack as part of that action.
 */
export function offHandAttackNickProcedureRef(
  state: BattleState,
  actorId: CombatantId,
  offHand: CharacterWeaponAttackActionOption,
): BattleProcedureExecutionRef | undefined {
  const actor = state.combatants.get(actorId);
  if (
    !isCharacterBattleCreatureState(actor) ||
    !("masteryProperty" in offHand.weapon) ||
    offHand.weapon.masteryProperty !== "nick" ||
    combatantHasSaveGatedTurnConstraintAttackCap(state, actor)
  )
    return undefined;
  return actor.origin.execution.procedureBindings.find(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  )?.procedureRef;
}

export function heldWeaponItemIdForAttack(
  state: BattleState,
  actorId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
): BattleObjectId {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") return attack.weaponObjectId;
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  );
  const mainWeapon = loadout.weapon;
  if (mainWeapon !== undefined && mainWeapon.itemId === attack.weaponObjectId) {
    return mainWeapon.itemId;
  }
  const offHandWeapon = loadout.offHandWeapon;
  if (
    offHandWeapon !== undefined &&
    offHandWeapon.itemId === attack.weaponObjectId
  ) {
    return offHandWeapon.itemId;
  }
  return attack.weaponObjectId;
}

export function offHandWeaponItemIdForActor(
  state: BattleState,
  actorId: CombatantId,
  offHand: CharacterWeaponAttackActionOption,
): BattleObjectId | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  return offHandLoadoutWeaponItemId(state, actor, offHand.weaponObjectId);
}

export function isLightMeleeWeapon(
  weapon: CharacterWeaponAttackActionOption["weapon"],
): boolean {
  return (
    weapon.usage === "melee" &&
    weapon.properties.some((property) => property.kind === "light")
  );
}

type MartialArtsAttackProjection = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "martialArtsAttackProjection" }
>["martialArts"];

/** What decides whether a character's gear lets it use Martial Arts. */
type MartialArtsGearQuery = BattleObjectCustodyQuery &
  CombatantConditionsBattle;

/**
 * The character's Martial Arts while its gear allows them. This is the one
 * answer for its Unarmed Strikes in a Wild Shape form, its Bonus Unarmed Strike
 * and the Monk weapons it wields.
 */
function martialArtsInEffect(
  state: MartialArtsGearQuery,
  actor: CharacterBattleCreatureState,
): MartialArtsAttackProjection | undefined {
  const martialArts = martialArtsAttackProjectionForActor(actor);
  return martialArts !== undefined && gearAllowsMartialArts(state, actor)
    ? martialArts
    : undefined;
}

function martialArtsAttackProjectionForActor(
  actor: BattleCreatureState,
): MartialArtsAttackProjection | undefined {
  if (actor.origin.kind !== "character") return undefined;
  for (const binding of actor.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      procedure.kind === "unitFeature" &&
      procedure.execution.kind ===
        MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE
    )
      return procedure.execution.martialArts;
  }
  return undefined;
}

/**
 * classes.md, "Martial Arts": "while you are unarmed or wielding only Monk
 * weapons and you aren't wearing armor or wielding a Shield." In a Wild Shape
 * form only what the form wears counts, and a weapon only where the form's
 * limbs can wield it: "Equipment that merges with the form has no effect while
 * you're in that form" (classes.md, "Wild Shape").
 */
function gearAllowsMartialArts(
  state: MartialArtsGearQuery,
  actor: CharacterBattleCreatureState,
): boolean {
  const { origin } = actor;
  const loadout = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    origin,
  );
  const form = activeDruidWildShapeEffect(state, actor);
  const formWears = (kind: WildShapeEffectiveLoadoutWornKind) =>
    form === null ||
    wildShapeEquipmentDispositionWearsKind(form.equipmentDisposition, kind);
  const formHandlesObjects =
    form === null || wildShapeFormLimbsCanHandleObjects(form.formLimbs);
  const noOtherWeapon = (
    kind: "mainWeapon" | "offHandWeapon",
    held: { readonly itemId: BattleObjectId } | undefined,
    attack: BoundCharacterWeaponAttackActionOption | null | undefined,
  ) =>
    held === undefined ||
    !formHandlesObjects ||
    !formWears(kind) ||
    (attack != null &&
      held.itemId === attack.weaponObjectId &&
      isMonkWeapon(attack.weapon));
  return (
    (loadout.armor === undefined || !formWears("armor")) &&
    (loadout.shield === undefined || !formWears("shield")) &&
    noOtherWeapon("mainWeapon", loadout.weapon, origin.attack) &&
    noOtherWeapon("offHandWeapon", loadout.offHandWeapon, origin.offHandAttack)
  );
}
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
