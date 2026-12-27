import {
  attunementEndFacts,
  creatureWithoutAttunement,
} from "../attunement-end.ts";
import {
  heldConsumableIssue,
  initializeHeldConsumable,
} from "../held-consumable.ts";
import { combatantOwnConditions } from "../active-effect/condition-ledger.ts";
import {
  heldItemChargePoolInitIssue,
  initializeHeldItemChargePool,
} from "../held-item-charge-pool.ts";
import { heldItemSpellAccessInitIssue } from "../held-item-spell-access.ts";
import { traverseValidation } from "@dnd/shared/validation";
import { admitVersatileMeleeDamage } from "../weapon-melee-grip-damage.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form unit-feature.enemy-zero-hit-point-temporary-hit-points unit-feature.magic-action-area-save-damage-healing unit-feature.magic-action-healing-pool unit-feature.paladin-sacred-weapon unit-feature.potent-cantrip unit-feature.remarkable-athlete unit-feature.spell-slot-healing-modifier spell.invocation-warding-bond-linked-effect character-sheet.metamagic-battle-resource-bridge
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
// The 5 small leaf helpers (combatantCanSee, currentActorId, etc.) live in
// creature-state-leaves.ts to break the cluster_state ↔ movement_speed cycle.

import { optionalProperty } from "../optional-property.ts";
import { carriedAmmunitionStockIssues } from "../ammunition-stock.ts";
import { missingRequiredAmmunitionKinds } from "../battle-ammunition.ts";
import { statBlockAttackActionOptions } from "../stat-block-execution.ts";
import { Match, Result } from "effect";
import {
  Hp,
  movementFeet,
  type Condition,
  type ReadonlyNonEmptyArray,
  type WeaponGrip,
} from "@dnd/shared/types";
import {
  applyCondition,
  EMPTY_CONDITION_STATE,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import {
  defaultUnarmoredArmorClassBase,
  loadoutHandUse,
  loadoutHandUses,
  statBlockArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  deathSaveStateIsDead,
  resetDeathSaveRuntimeState,
} from "@dnd/shared-algebras/death-saves-algebra";
import { initiativeEntries } from "@dnd/shared-algebras/initiative-algebra";
import {
  NO_HEROIC_INSPIRATION,
  type HeroicInspiration,
} from "@dnd/shared/game-facts";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import {
  zeroHpLifecycleIsTerminal,
  type ZeroHpLifecycle,
} from "../zero-hp-lifecycle.ts";
import {
  battleCharacterExecutionScopeRef,
  type BattleCharacterExecutionScopeRef,
  battleEffectExecutionOrdinal,
  battleExecutionScopeOrdinal,
  type BattleId,
  type BattleExecutionScopeOrdinal,
  type BattleObjectId,
  type BattleStatBlockExecutionScopeRef,
  type CombatantId,
  type InitiativeScore,
} from "../identity.ts";
import type {
  BattleCreatureAdmissionInit,
  CharacterBattleCombatantInit,
  BattlePositiveHpUnconscious,
  CharacterBattleCreatureInit,
  CharacterBattleCreatureInitWeaponAttack,
} from "../battle-init.ts";
import type { CharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import {
  weaponMasteryIsSelectedForWeapon,
  type CharacterBattleWeaponMasterySelection,
} from "../character-creature-execution-facts.ts";
import {
  characterBattleResourceMaxUses,
  characterBattleActivationAlternateCostInitIssue,
  characterBattleSpellSlotForFeatureUseExchangeInitIssue,
  characterBattleSpellSlotForFeatureUseExchanges,
  characterBattleActivationAlternateCosts,
  characterBattleMetamagicInitIssue,
  characterBattleMetamagicState,
  admitCharacterBattleResources,
  admitCharacterBattleResourceProcedures,
  admitCharacterBattleResourceInit,
  characterBattleResourceInitFromAdmissionInput,
  characterBattleSpellbookRitualSpellAccessInitIssue,
  characterSpellcastingStateInitIssue,
  isHeldItemSpellAccessInit,
  characterSpellcastingExecutionState,
  characterSpellcastingState,
  classSpellcastingInits,
  grantedFeaturePreparedSpellsByClass,
  parseCharacterBattleInvocationSpellAccesses,
  parseCharacterBattleClassLevels,
  type CharacterBattleInvocationSpellAccessIssue,
  type CharacterBattleFeatureInit,
  type CharacterBattleResourceInit,
  type CharacterBattleResourceAdmissionInput,
  type AdmittedCharacterBattleResourceInit,
  type CharacterBattleResourceOwnership,
  type CharacterBattleSpellcastingStateInit,
} from "../character-battle-resources.ts";
import type {
  BattleStatBlockPresentationSource,
  CharacterBattleRuntimeContext,
} from "../battle-runtime-context.ts";
import { type CharacterBattleClassLevels } from "../character-class-level.ts";
import type { BattleDruidWildShapeKnownFormRuntime } from "../druid-wild-shape-known-form-runtime.ts";
import {
  boundUnitFeatureProcedureFactsFromProfile,
  characterExecutionFromUnits,
  characterExecutionWithHeldItem,
  type CharacterProcedureBinding,
} from "../character-execution-admission.ts";
import type { CharacterExecutionState } from "../character-execution-vocabulary.ts";
import { heldItemProcedureKind } from "../held-item-procedure.ts";
import type { BattleUnitSupportProfileIssue } from "../unit-feature-support.ts";
import {
  type BattleCreatureKnockOutLifecycle,
  type BattleCreatureState,
  type BattleHidePrerequisite,
  type BattleState,
  type BattleStateInitIssue,
  type BattleStateInitLeafIssue,
  type CharacterBattleCreatureState,
  type StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import type {
  BattleInvocationSpellAccessInitializationCause,
  BattleProjectedCombatantAdmissionLeafIssue,
} from "../battle-initialization-issue.ts";
import {
  KnockedOutOneHp,
  KnockedOutConditionState,
} from "./knocked-out-state.ts";
import {
  battleStateInitIssue,
  battleStateInitIssueMessage,
  weaponLoadoutMismatchIssue,
} from "./domain-helpers.ts";
export {
  activeConditions,
  activeOngoingFeatureOccurrencesForCombatant,
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleCreatureStateWithoutKnockOut,
  battleSubjectActorId,
  characterResourceSnapshot,
  closeLegendaryActionWindow,
  combatantCanTakeActions,
  combatantCanTakeOpportunityAttackReaction,
  combatantCanTakeReactions,
  combatantOriginSnapshot,
  combatantSnapshot,
  combatantZeroHpLifecycleSnapshot,
  consumeLegendaryActionWindow,
  isCharacterBattleCreatureState,
  isLegendaryAttackSubject,
  knockedOutConditionState,
  knockedOutOneHp,
  nonKnockOutLifecycleFields,
  normalizeEarlyEndedOngoingFeatures,
  ongoingFeatureProfileForSourceKey,
  statBlockLegendaryActionWindowIsOpen,
} from "./creature-state-execution.ts";
import { deathTimeOnEntry } from "./creature-death.ts";
import { applyInitialZeroHpLifecycle } from "./damage-apply.ts";
import { statBlockExecutionAdmissionCohort } from "../stat-block-execution.ts";
import type { StatBlockExecutionAdmission } from "../stat-block-execution-state.ts";
import { startingExhaustionLevel } from "./exhaustion.ts";
import { druidWildShapeAvailableFormsIssueForProfile } from "./druid-wild-shape.ts";
import { admitCharacterAttackExecution } from "../attack-execution.ts";
import {
  admitBattleStatBlockCombatantSource,
  statBlockInitialConditionImmunityIssue,
} from "../stat-block-combatant-admission.ts";

function isCharacterBattleCreatureInit(
  input: BattleCreatureAdmissionInit,
): input is CharacterBattleCombatantInit {
  return input.creatureInit.kind === "character";
}

function isNonEmptyReadonlyArray<T>(
  values: readonly T[],
): values is ReadonlyNonEmptyArray<T> {
  return values.length > 0;
}

function characterInitLoadoutWeaponAttackWithExecutionRefs(
  slot: "main-hand" | "off-hand",
  attack: CharacterBattleCreatureInitWeaponAttack,
  loadoutWeapon: CharacterBattleCreatureInit["selectedLoadout"][
    | "weapon"
    | "offHandWeapon"],
  weaponMasteries: readonly CharacterBattleWeaponMasterySelection[],
): Result.Result<CharacterWeaponAttackActionOption, BattleStateInitLeafIssue> {
  if (
    loadoutWeapon === undefined ||
    loadoutWeapon.unitId !== attack.weapon.weaponUnitId
  ) {
    return weaponLoadoutMismatchIssue(slot);
  }
  return characterInitWeaponAttackWithExecutionRefs({
    label: `${slot} weapon`,
    attack,
    weaponObjectId: loadoutWeapon.itemId,
    startingGrip: "grip" in loadoutWeapon ? loadoutWeapon.grip : "one_handed",
    weaponMasteries,
  });
}

/** What Battle works out for a weapon attack; battle init must not supply it. */
const DERIVED_WEAPON_ATTACK_FACTS = [
  "meleeGripDamage",
  "weaponDelivery",
  "ammunitionMagic",
] as const;

/**
 * The attack Battle binds for one owned weapon. Its Versatile damage is
 * admitted whichever slot the weapon starts in, because the weapon can be
 * equipped into the main hand later; the damage reads the grip when it
 * applies.
 */
function characterInitWeaponAttackWithExecutionRefs(input: {
  readonly label: string;
  readonly attack: CharacterBattleCreatureInitWeaponAttack;
  readonly weaponObjectId: BattleObjectId;
  readonly startingGrip: WeaponGrip;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
}): Result.Result<CharacterWeaponAttackActionOption, BattleStateInitLeafIssue> {
  const { attack } = input;
  if (DERIVED_WEAPON_ATTACK_FACTS.some((fact) => fact in attack))
    return battleStateInitIssue(
      "Character battle init weapon attacks must not supply derived grip, delivery or ammunition evidence.",
    );
  const masteryIsSelected = weaponMasteryIsSelectedForWeapon(
    attack.weapon.weaponUnitId,
    input.weaponMasteries,
  );
  if (masteryIsSelected && !("masteryProperty" in attack.weapon)) {
    return battleStateInitIssue(
      `Character battle init ${input.label} ${attack.weapon.weaponUnitId} has a selected mastery but no admitted mastery execution projection.`,
    );
  }
  const weapon =
    masteryIsSelected || !("masteryProperty" in attack.weapon)
      ? attack.weapon
      : (({ masteryProperty: _property, ...withoutMastery }) => withoutMastery)(
          attack.weapon,
        );
  const meleeGripDamage = admitVersatileMeleeDamage(weapon, input.startingGrip);
  if (Result.isFailure(meleeGripDamage))
    return battleStateInitIssue(meleeGripDamage.failure.message);
  return Result.succeed({
    ...attack,
    ...optionalProperty("meleeGripDamage", meleeGripDamage.success),
    weapon,
    weaponObjectId: input.weaponObjectId,
  });
}

function characterInitOffHandAttack(
  creatureInit: CharacterBattleCreatureInit,
): Result.Result<
  CharacterWeaponAttackActionOption | undefined,
  BattleStateInitLeafIssue
> {
  return creatureInit.offHandAttack === undefined
    ? Result.succeed(undefined)
    : characterInitLoadoutWeaponAttackWithExecutionRefs(
        "off-hand",
        creatureInit.offHandAttack,
        creatureInit.selectedLoadout.offHandWeapon,
        creatureInit.weaponMasteries,
      );
}

/**
 * The weapon attacks Battle binds at battle start: the main and off-hand
 * loadout weapons', and each other owned weapon's. Every refusal is kept.
 */
function characterInitWeaponAttacks(
  creatureInit: CharacterBattleCreatureInit,
): Result.Result<
  {
    readonly attack: CharacterWeaponAttackActionOption | null;
    readonly offHandAttack?: CharacterWeaponAttackActionOption;
    readonly otherOwnedWeaponAttacks: readonly CharacterWeaponAttackActionOption[];
  },
  ReadonlyNonEmptyArray<BattleStateInitLeafIssue>
> {
  const attack =
    creatureInit.attack === null
      ? Result.succeed(null)
      : characterInitLoadoutWeaponAttackWithExecutionRefs(
          "main-hand",
          creatureInit.attack,
          creatureInit.selectedLoadout.weapon,
          creatureInit.weaponMasteries,
        );
  const offHandAttack = characterInitOffHandAttack(creatureInit);
  const others = characterInitOtherOwnedWeaponAttacks(creatureInit);
  if (
    Result.isFailure(attack) ||
    Result.isFailure(offHandAttack) ||
    Result.isFailure(others)
  ) {
    const [firstIssue, ...remainingIssues] = [
      ...(Result.isFailure(attack) ? [attack.failure] : []),
      ...(Result.isFailure(offHandAttack) ? [offHandAttack.failure] : []),
      ...(Result.isFailure(others) ? others.failure : []),
    ];
    return Result.fail([firstIssue, ...remainingIssues]);
  }
  return Result.succeed({
    attack: attack.success,
    ...optionalProperty("offHandAttack", offHandAttack.success),
    otherOwnedWeaponAttacks: others.success,
  });
}

function selectedGearObjectIds({
  armor,
  shield,
  weapon,
  offHandWeapon,
}: CharacterBattleCreatureInit["selectedLoadout"]): readonly BattleObjectId[] {
  return [armor, shield, weapon, offHandWeapon].flatMap((item) =>
    item === undefined ? [] : [item.itemId],
  );
}

function ownedItemIdentityIssues(
  init: CharacterBattleCreatureInit,
  scopeRef: BattleCharacterExecutionScopeRef,
): BattleStateInitLeafIssue[] {
  const { heldItem, wornItems = [] } = init.selectedLoadout;
  const itemIds = [
    ...(heldItem === undefined ? [] : [heldItem]),
    ...wornItems,
  ].map(({ instanceId }) => heldItemBattleObjectId(scopeRef, instanceId));
  const otherIds = [
    ...selectedGearObjectIds(init.selectedLoadout),
    ...(init.otherOwnedWeapons ?? []).map(({ itemId }) => itemId),
  ];
  return new Set(itemIds).size < itemIds.length ||
    itemIds.some((objectId) => otherIds.includes(objectId))
    ? [
        {
          tag: "battleStateInitIssue",
          message:
            "Each held or worn item instance must have a distinct Battle object identity.",
        },
      ]
    : [];
}

/**
 * The bindings of the weapons the character owns outside its selected
 * loadout. Each is its own battle object, apart from every loadout object.
 */
function characterInitOtherOwnedWeaponAttacks(
  creatureInit: CharacterBattleCreatureInit,
): Result.Result<
  readonly CharacterWeaponAttackActionOption[],
  ReadonlyNonEmptyArray<BattleStateInitLeafIssue>
> {
  const others = creatureInit.otherOwnedWeapons ?? [];
  const loadoutObjectIds = selectedGearObjectIds(creatureInit.selectedLoadout);
  const objectIds = others.map(({ itemId }) => itemId);
  if (
    new Set(objectIds).size !== objectIds.length ||
    objectIds.some((objectId) => loadoutObjectIds.includes(objectId))
  ) {
    return Result.mapError(
      battleStateInitIssue(
        "Character battle init owned weapons outside the loadout must each be a battle object of their own.",
      ),
      (issue) => [issue] as const,
    );
  }
  return traverseValidation(others, (other) =>
    characterInitWeaponAttackWithExecutionRefs({
      label: "owned weapon",
      attack: other.attack,
      weaponObjectId: other.itemId,
      startingGrip: "one_handed",
      weaponMasteries: creatureInit.weaponMasteries,
    }),
  );
}

type CharacterWildShapeExecutionAdmission =
  | {
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly wildShape?: never;
    }
  | {
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly wildShape: {
        readonly admittedForms: readonly StatBlockExecutionAdmission<BattleDruidWildShapeKnownFormRuntime>[];
        readonly presentations: ReadonlyMap<
          BattleStatBlockExecutionScopeRef,
          BattleStatBlockPresentationSource
        >;
      };
    };

function admitCharacterWildShapeExecution(
  battleId: BattleId,
  combatantId: CombatantId,
  wildShapeForms: CharacterBattleCreatureInit["druidWildShapeAvailableForms"],
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
): CharacterWildShapeExecutionAdmission {
  const wildShapeRuntimeForms: readonly BattleDruidWildShapeKnownFormRuntime[] =
    (wildShapeForms ?? []).map(
      ({ presentation: _presentation, ...form }) => form,
    );
  const executionCohort = statBlockExecutionAdmissionCohort(
    battleId,
    combatantId,
    wildShapeRuntimeForms,
    startingScopeOrdinal,
  );
  if (wildShapeForms === undefined) {
    return {
      nextScopeOrdinal: executionCohort.nextScopeOrdinal,
    };
  }
  const wildShapePresentationsByStatBlockId = new Map(
    wildShapeForms.map((form) => [form.id, form.presentation] as const),
  );
  const wildShapePresentations = new Map<
    BattleStatBlockExecutionScopeRef,
    BattleStatBlockPresentationSource
  >();
  for (const admission of executionCohort.admissions) {
    const presentation = wildShapePresentationsByStatBlockId.get(
      admission.statBlock.id,
    );
    if (presentation !== undefined) {
      wildShapePresentations.set(admission.execution.scopeRef, presentation);
    }
  }
  return {
    nextScopeOrdinal: executionCohort.nextScopeOrdinal,
    wildShape: {
      admittedForms: executionCohort.admissions,
      presentations: wildShapePresentations,
    },
  };
}

function admittedWildShapeFormsProjection(
  admission: CharacterWildShapeExecutionAdmission,
): {
  readonly druidWildShapeAvailableForms?: readonly StatBlockExecutionAdmission<BattleDruidWildShapeKnownFormRuntime>[];
} {
  return admission.wildShape === undefined
    ? {}
    : {
        druidWildShapeAvailableForms: admission.wildShape.admittedForms,
      };
}

function wildShapePresentationsProjection(
  admission: CharacterWildShapeExecutionAdmission,
): {
  readonly druidWildShapeFormPresentations?: ReadonlyMap<
    BattleStatBlockExecutionScopeRef,
    BattleStatBlockPresentationSource
  >;
} {
  return admission.wildShape === undefined
    ? {}
    : {
        druidWildShapeFormPresentations: admission.wildShape.presentations,
      };
}

function initializeAdmittedHeldItemChargePool(
  init: CharacterBattleCreatureInit["heldItemChargePool"],
) {
  return init === undefined ? undefined : initializeHeldItemChargePool(init);
}

const ATTUNEMENT_END_INIT_FACT_KEYS = new Set([
  "armorClass",
  "unarmoredArmorClassBases",
  "speed",
  "maxHp",
  "selectedLoadout",
  "heldItemChargePool",
  "attack",
  "unarmedStrike",
  "offHandAttack",
  "otherOwnedWeapons",
  "unitFeatures",
  "resources",
  "spellcasting",
]);

function withCharacterAttunementAdmission(
  battleId: BattleId,
  input: CharacterBattleCombatantInit,
  creatureInit: CharacterBattleCreatureInit,
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
  admission: Extract<
    ReturnType<typeof battleCreatureStateAdmissionFromInit>,
    {
      readonly tag: "admitted";
      readonly runtimeContext: CharacterBattleRuntimeContext;
    }
  >,
): ReturnType<typeof battleCreatureStateAdmissionFromInit> {
  const admittedCreature = admission.creature;
  let creatureWithAttunement = admittedCreature;
  let alternateContextForAttunement: CharacterBattleRuntimeContext["spellcastingPresentationSource"];
  if (creatureInit.attunementEnd === undefined) return admission;
  if (
    Object.keys(creatureInit.attunementEnd).some(
      (key) => !ATTUNEMENT_END_INIT_FACT_KEYS.has(key),
    )
  )
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleStateInitIssue",
          message:
            "Attunement ending contains facts outside its static projection.",
        },
      ],
    };
  {
    const { attunementEnd, ...openingInit } = creatureInit;
    const alternate = battleCreatureStateAdmissionFromInit(
      battleId,
      {
        ...input,
        creatureInit: { ...openingInit, ...attunementEnd, currentHp: Hp(0) },
      },
      startingScopeOrdinal,
    );
    if (alternate.tag === "invalid") return alternate;
    if (!("runtimeContext" in alternate))
      return {
        tag: "invalid",
        issues: [
          {
            tag: "battleStateInitIssue",
            message: "Attunement ending must retain the character owner.",
          },
        ],
      };
    alternateContextForAttunement =
      alternate.runtimeContext.spellcastingPresentationSource;
    const capacityLosses = attunementCapacityLosses(
      admission.creature,
      creatureInit,
    );
    const end = attunementEndFacts(
      admittedCreature,
      alternate.creature,
      capacityLosses,
    );
    if (end === null)
      return {
        tag: "invalid",
        issues: [
          {
            tag: "battleStateInitIssue",
            message:
              "Attunement ending must preserve item and procedure identities.",
          },
        ],
      };
    creatureWithAttunement = {
      ...admittedCreature,
      origin: {
        ...admittedCreature.origin,
        attunement: { kind: "available", end },
      },
    };
  }
  return {
    ...admission,
    runtimeContext: {
      ...admission.runtimeContext,
      ...optionalProperty(
        "attunementEndSpellcastingPresentationSource",
        alternateContextForAttunement,
      ),
    },
    creature: zeroHpLifecycleIsTerminal(creatureWithAttunement)
      ? creatureWithoutAttunement(creatureWithAttunement)
      : creatureWithAttunement,
  };
}

function attunementCapacityLosses(
  creature: CharacterBattleCreatureState,
  creatureInit: CharacterBattleCreatureInit,
) {
  return creature.origin.resources.flatMap((resource, index) => {
    const uses = attunementResourceCapacityLoss(
      creatureInit.resources?.[index],
      creatureInit.attunementEnd?.resources?.[index],
      creature.origin.classLevels,
    );
    return uses === 0
      ? []
      : [{ resourcePoolRef: resource.resourcePoolRef, uses }];
  });
}

function attunementResourceCapacityLoss(
  before: CharacterBattleResourceInit | undefined,
  after: CharacterBattleResourceInit | undefined,
  classLevels: CharacterBattleCreatureState["origin"]["classLevels"],
): number {
  if (before === undefined || after === undefined) return 0;
  // A spell's free castings don't depend on what the creature is attuned to.
  if (
    before.spellAccessFreeCast !== undefined ||
    after.spellAccessFreeCast !== undefined
  )
    return 0;
  const oldMaximum = characterBattleResourceMaxUses({ ...before, classLevels });
  const newMaximum = characterBattleResourceMaxUses({ ...after, classLevels });
  return oldMaximum === undefined || newMaximum === undefined
    ? 0
    : Math.max(0, oldMaximum - newMaximum);
}

export function battleCreatureStateAdmissionFromInit(
  battleId: BattleId,
  input: BattleCreatureAdmissionInit,
  startingScopeOrdinal: BattleExecutionScopeOrdinal,
):
  | {
      readonly tag: "admitted";
      readonly creature: CharacterBattleCreatureState;
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly runtimeContext: CharacterBattleRuntimeContext;
    }
  | {
      readonly tag: "admitted";
      readonly creature: StatBlockBattleCreatureState;
      readonly nextScopeOrdinal: BattleExecutionScopeOrdinal;
      readonly statBlockPresentation: BattleStatBlockPresentationSource;
    }
  | {
      readonly tag: "invalid";
      readonly issues: ReadonlyNonEmptyArray<
        | BattleUnitSupportProfileIssue
        | BattleProjectedCombatantAdmissionLeafIssue
      >;
    } {
  const creatureInit = input.creatureInit;
  const issues = carriedAmmunitionStockIssues(
    creatureInit.kind,
    creatureInit.ammunitionStocks,
  ).map((issue) => ({
    tag: "battleStateInitIssue" as const,
    kind: "ammunitionStockInvalid" as const,
    combatantId: input.combatantId,
    ...issue,
  }));
  if (isNonEmptyReadonlyArray(issues)) return { tag: "invalid", issues };
  const maxHp = Match.value(creatureInit).pipe(
    Match.when({ kind: "character" }, ({ maxHp }) => maxHp),
    Match.when({ kind: "statBlock" }, ({ source }) =>
      Hp(source.statBlock.hp.value),
    ),
    Match.exhaustive,
  );
  if (creatureInit.currentHp > maxHp) {
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleStateInitIssue",
          message: "Battle initialization current HP exceeds max HP.",
          kind: "currentHpExceedsMaximum",
          combatantId: input.combatantId,
          currentHp: creatureInit.currentHp,
          maximumHp: maxHp,
        },
      ],
    };
  }
  const zeroHpLifecycleResult = initialZeroHpLifecycleForCreatureOrigin(
    creatureInit,
    input.combatantId,
  );
  if (Result.isFailure(zeroHpLifecycleResult)) {
    return {
      tag: "invalid",
      issues: [zeroHpLifecycleResult.failure],
    };
  }
  const zeroHpLifecycle = zeroHpLifecycleResult.success;
  const initialConditionIssue = initialConditionIssueForCreatureInit(
    creatureInit,
    input.combatantId,
  );
  if (initialConditionIssue !== null) {
    return {
      tag: "invalid",
      issues: [initialConditionIssue],
    };
  }
  const initialConditions =
    creatureInit.conditions?.reduce(
      (conditions, condition) => applyCondition(conditions, condition),
      EMPTY_CONDITION_STATE,
    ) ?? EMPTY_CONDITION_STATE;
  const base = {
    combatantId: input.combatantId,
    initiative: input.initiative,
    maxHp,
    hitPointMaximumReduction: Hp(0),
    tempHp: creatureInit.tempHp,
    ...initialKnockOutLifecycleFields(creatureInit, initialConditions),
    activeEffects: [],
    nextEffectOrdinal: battleEffectExecutionOrdinal(0),
    activeOngoingFeatureOccurrences: new Map(),
    attackRollMissToHitReplacementsUsedSinceTurnStart: [],
    concentration: null,
    dodging: false,
    hidden: null,
    zeroHpLifecycle,
    deathTime: deathTimeOnEntry({
      hp: creatureInit.currentHp,
      zeroHpLifecycle,
    }),
    exhaustionLevel: startingExhaustionLevel(creatureInit.exhaustionLevel),
    reactionAvailable: true,
    movementSpentFeet: movementFeet(0),
    ammunitionStocks: creatureInit.ammunitionStocks,
  };

  if (isCharacterBattleCreatureInit(input)) {
    const { creatureInit } = input;
    const characterScopeOrdinal = startingScopeOrdinal;
    const attackScopeOrdinal = battleExecutionScopeOrdinal(
      Number(characterScopeOrdinal) + 1,
    );
    const initWeaponAttacks = characterInitWeaponAttacks(creatureInit);
    if (Result.isFailure(initWeaponAttacks)) {
      return { tag: "invalid", issues: initWeaponAttacks.failure };
    }
    const attackExecution = admitCharacterAttackExecution({
      battleId,
      combatantId: input.combatantId,
      startingScopeOrdinal: attackScopeOrdinal,
      unarmedStrike: creatureInit.unarmedStrike,
      ...initWeaponAttacks.success,
    });
    const wildShapeAdmission = admitCharacterWildShapeExecution(
      battleId,
      input.combatantId,
      creatureInit.druidWildShapeAvailableForms,
      attackExecution.nextScopeOrdinal,
    );
    const parsedClassLevels = parseCharacterBattleClassLevels(
      creatureInit.classLevels,
    );
    if (Result.isFailure(parsedClassLevels)) {
      const [firstMessage, ...remainingMessages] =
        parsedClassLevels.failure.messages;
      return {
        tag: "invalid",
        issues: [
          { tag: "battleUnitSupportProfileIssue", message: firstMessage },
          ...remainingMessages.map((message) => ({
            tag: "battleUnitSupportProfileIssue" as const,
            message,
          })),
        ],
      };
    }
    const classLevels = parsedClassLevels.success;
    const resourceProcedureAdmissions = admitCharacterBattleResourceProcedures(
      creatureInit.resources ?? [],
      classLevels,
      creatureInit.characterUnitRefs,
    );
    if (Result.isFailure(resourceProcedureAdmissions)) {
      return {
        tag: "invalid",
        issues: resourceProcedureAdmissions.failure,
      };
    }
    const resourceAdmissionInputs = resourceProcedureAdmissions.success.map(
      ({ resource }) => resource,
    );
    const resourceInits = resourceAdmissionInputs.map(
      characterBattleResourceInitFromAdmissionInput,
    );
    const spellAccessUnits = [
      ...resourceInits,
      ...(creatureInit.unitFeatures ?? []),
    ];
    const spellcastingAdmission = characterSpellcastingInitAdmission(
      input.combatantId,
      creatureInit,
      classLevels,
      spellAccessUnits,
    );
    const resourceInitAdmission = characterResourceInitAdmission(
      creatureInit,
      resourceAdmissionInputs,
      classLevels,
    );
    const initInvariantIssues = [
      ...characterBattleInitInvariantIssues(input.combatantId, creatureInit),
      ...ownedItemIdentityIssues(
        creatureInit,
        battleCharacterExecutionScopeRef(
          battleId,
          input.combatantId,
          characterScopeOrdinal,
        ),
      ),
    ];
    const initAdmission = characterResourceInvariantAdmission(
      resourceInitAdmission,
      initInvariantIssues,
    );
    if (spellcastingAdmission.tag === "invalid") {
      return {
        tag: "invalid",
        issues: [
          ...spellcastingAdmission.issues,
          ...Result.match(initAdmission, {
            onFailure: (issues) => issues,
            onSuccess: () => [],
          }),
        ],
      };
    }
    if (Result.isFailure(initAdmission)) {
      return { tag: "invalid", issues: initAdmission.failure };
    }
    const explicitUnitFeatureProcedures = (creatureInit.unitFeatures ?? []).map(
      boundUnitFeatureProcedureFactsFromProfile,
    );
    const execution = characterExecutionFromUnits({
      battleId,
      combatantId: input.combatantId,
      scopeOrdinal: characterScopeOrdinal,
      resourceAdmissions: resourceProcedureAdmissions.success,
      unitFeatureProcedures: explicitUnitFeatureProcedures,
      unitRefs: creatureInit.characterUnitRefs,
      classLevels,
    });
    if (Result.isFailure(execution)) {
      return { tag: "invalid", issues: execution.failure };
    }
    const wildShapeAvailableFormsIssue =
      characterDruidWildShapeAvailableFormsInitIssue(
        creatureInit,
        execution.success.execution.procedureBindings,
      );
    if (
      wildShapeAvailableFormsIssue !== null &&
      Result.isFailure(wildShapeAvailableFormsIssue)
    ) {
      return {
        tag: "invalid",
        issues: [
          {
            tag: "battleUnitSupportProfileIssue",
            message: battleStateInitIssueMessage(
              wildShapeAvailableFormsIssue.failure,
            ),
          },
        ],
      };
    }
    const resourceAdmission = admitCharacterBattleResources(
      initAdmission.success,
      execution.success.execution.scopeRef,
    );
    const resources = resourceAdmission.states;
    const resourceOwnership: readonly CharacterBattleResourceOwnership[] =
      resourceAdmission.ownership;
    const metamagic = characterBattleMetamagicState(
      creatureInit.metamagic,
      resources,
      resourceOwnership,
    );
    const activationAlternateCosts = characterBattleActivationAlternateCosts(
      creatureInit.activationAlternateCosts,
      resourceOwnership,
    );
    const spellSlotForFeatureUseExchanges =
      characterBattleSpellSlotForFeatureUseExchanges(
        creatureInit.spellSlotForFeatureUseExchanges,
        resourceOwnership,
      );
    const spellcastingPresentationSource = Match.value(
      spellcastingAdmission,
    ).pipe(
      Match.when({ tag: "absent" }, () => undefined),
      Match.when({ tag: "admitted" }, ({ state }) =>
        characterSpellcastingState(
          state,
          classLevels,
          resources,
          resourceOwnership,
          execution.success.execution.scopeRef,
        ),
      ),
      Match.exhaustive,
    );
    const admittedCreature = applyInitialZeroHpLifecycle({
      ...base,
      armorClass: creatureInit.armorClass,
      size: creatureInit.size,
      origin: {
        kind: "character",
        characterId: creatureInit.characterId,
        execution: characterExecutionWithSelectedHeldItem(
          execution.success.execution,
          creatureInit,
        ),
        classLevels,
        knownLanguages: creatureInit.knownLanguages,
        d20Statistics: creatureInit.d20Statistics,
        ...admittedWildShapeFormsProjection(wildShapeAdmission),
        weaponProficiencies: creatureInit.weaponProficiencies ?? [],
        selectedLoadout: creatureInit.selectedLoadout,
        ...optionalProperty(
          "heldItemChargePool",
          initializeAdmittedHeldItemChargePool(creatureInit.heldItemChargePool),
        ),
        ...optionalProperty(
          "heldConsumable",
          initializeHeldConsumable(creatureInit.heldConsumable),
        ),
        unarmoredArmorClassBases:
          creatureInit.unarmoredArmorClassBases ??
          (() => {
            const base =
              creatureInit.armorClass.base.kind === "ability_sum"
                ? creatureInit.armorClass.base
                : defaultUnarmoredArmorClassBase();
            return { shielded: base, unshielded: base };
          })(),
        invocationFeatures: creatureInit.invocationFeatures ?? [],
        speed: creatureInit.speed,
        attack: attackExecution.execution.attack,
        unarmedStrike: attackExecution.execution.unarmedStrike,
        ...optionalProperty(
          "offHandAttack",
          attackExecution.execution.offHandAttack,
        ),
        otherOwnedWeaponAttacks:
          attackExecution.execution.otherOwnedWeaponAttacks,
        resources,
        heroicInspiration: heroicInspirationAtBattleEntry(creatureInit),
        spellDamageRollAbilityModifierUses: [],
        ...optionalProperty("metamagic", metamagic),
        ...optionalProperty(
          "activationAlternateCosts",
          activationAlternateCosts,
        ),
        ...optionalProperty(
          "spellSlotForFeatureUseExchanges",
          spellSlotForFeatureUseExchanges,
        ),
        ...(spellcastingPresentationSource === undefined
          ? {}
          : {
              spellcasting: characterSpellcastingExecutionState(
                spellcastingPresentationSource,
              ),
            }),
      } satisfies Extract<
        BattleCreatureState["origin"],
        { readonly kind: "character" }
      >,
    });
    return withCharacterAttunementAdmission(
      battleId,
      input,
      creatureInit,
      startingScopeOrdinal,
      {
        tag: "admitted",
        creature: admittedCreature,
        nextScopeOrdinal: wildShapeAdmission.nextScopeOrdinal,
        runtimeContext: {
          resourceOwnership,
          ...optionalProperty(
            "spellcastingPresentationSource",
            spellcastingPresentationSource,
          ),
          spellPresentationSources: [],
          unitProcedureOwnership: execution.success.unitProcedureOwnership,
          unitPresentationSources: creatureInit.characterUnitRefs,
          ...optionalProperty(
            "speciesLineageId",
            creatureInit.speciesLineageId,
          ),
          ...wildShapePresentationsProjection(wildShapeAdmission),
        },
      },
    );
  }

  const statBlockCreatureInit = input.creatureInit;
  const admission = admitBattleStatBlockCombatantSource({
    battleId,
    combatantId: input.combatantId,
    source: statBlockCreatureInit.source,
    startingScopeOrdinal,
  });
  if (Result.isFailure(admission)) {
    return {
      tag: "invalid",
      issues: [admission.failure],
    };
  }
  const missingAmmunitionKinds = missingRequiredAmmunitionKinds(
    statBlockAttackActionOptions(admission.success.origin.execution).map(
      (option) => option.attack,
    ),
    statBlockCreatureInit.ammunitionStocks,
  );
  if (isNonEmptyReadonlyArray(missingAmmunitionKinds)) {
    const issueForAmmunition = (ammunition: string) => ({
      tag: "battleStateInitIssue" as const,
      message: `Stat Block battle initialization requires an explicit ${ammunition} ammunition stock.`,
      kind: "ammunitionStockInvalid" as const,
      combatantId: input.combatantId,
      ammunition,
    });
    const [firstAmmunition, ...remainingAmmunition] = missingAmmunitionKinds;
    return {
      tag: "invalid",
      issues: [
        issueForAmmunition(firstAmmunition),
        ...remainingAmmunition.map(issueForAmmunition),
      ],
    };
  }
  const admittedCreature = applyInitialZeroHpLifecycle({
    ...base,
    armorClass: statBlockArmorClassState(
      admission.success.initialization.armorClass,
    ),
    size: admission.success.initialization.size,
    origin: {
      kind: "statBlock",
      ...admission.success.origin,
    },
  });
  return {
    tag: "admitted",
    creature: admittedCreature,
    nextScopeOrdinal: admission.success.cursorTransition.to,
    statBlockPresentation: statBlockCreatureInit.presentation,
  };
}

/** Why a creature can't start with its initial conditions, if it can't. */
function initialConditionIssueForCreatureInit(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  combatantId: CombatantId,
): BattleStateInitLeafIssue | null {
  return (
    initialGrappledConditionIssue(creatureInit, combatantId) ??
    initialConditionImmunityIssueForCreatureInit(creatureInit, combatantId)
  );
}

/**
 * The creature input types leave Grappled out, since a grapple needs its
 * grappler and escape DC (`BattleStartInput.initialHandGrapples`). This rejects
 * the condition from input that skipped those types, rather than starting a
 * Grappled combatant with no grapple link.
 */
function initialGrappledConditionIssue(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  combatantId: CombatantId,
): BattleStateInitLeafIssue | null {
  const conditions: readonly Condition[] = creatureInit.conditions ?? [];
  return conditions.includes("grappled")
    ? {
        tag: "battleStateInitIssue",
        message:
          "A combatant starts Grappled only through an initial grapple that names its grappler and escape DC.",
        kind: "initialGrappledWithoutGrapple",
        combatantId,
      }
    : null;
}

function initialConditionImmunityIssueForCreatureInit(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  combatantId: CombatantId,
): BattleStateInitLeafIssue | null {
  return Match.value(creatureInit).pipe(
    Match.when({ kind: "character" }, () => null),
    Match.when({ kind: "statBlock" }, ({ source, conditions }) =>
      statBlockInitialConditionImmunityIssue(source, conditions, combatantId),
    ),
    Match.exhaustive,
  );
}

export type HidePrerequisiteReferenceCombatantsIssue = {
  readonly kind: "unknownCombatant" | "selfReference";
  readonly combatantId: CombatantId;
  readonly referencedCombatantId?: CombatantId;
  readonly issue: BattleStateInitLeafIssue;
};

export function hidePrerequisitesReferenceCombatantsIssues(
  hidePrerequisites: ReadonlyMap<CombatantId, BattleHidePrerequisite>,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): readonly HidePrerequisiteReferenceCombatantsIssue[] {
  const issues: HidePrerequisiteReferenceCombatantsIssue[] = [];
  for (const [combatantId, prerequisite] of hidePrerequisites) {
    for (const referencedId of hidePrerequisiteReferencedCombatantIds(
      combatantId,
      prerequisite,
    )) {
      if (!combatants.has(referencedId)) {
        issues.push({
          kind: "unknownCombatant",
          combatantId,
          referencedCombatantId: referencedId,
          issue: {
            tag: "battleStateInitIssue",
            message: "Hide prerequisite references unknown combatant.",
          },
        });
      }
    }
    if (
      prerequisite.kind === "obscuredOnlyByCreatureOutOfEnemyLineOfSight" &&
      prerequisite.obscuringCreatureId === combatantId
    ) {
      issues.push({
        kind: "selfReference",
        combatantId,
        referencedCombatantId: combatantId,
        issue: {
          tag: "battleStateInitIssue",
          message:
            "Creature-obscurement Hide prerequisite cannot name the hiding combatant as the obscuring creature.",
        },
      });
    }
  }
  return issues;
}

export function hidePrerequisitesReferenceCombatantsIssue(
  hidePrerequisites: ReadonlyMap<CombatantId, BattleHidePrerequisite>,
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
): Result.Result<never, BattleStateInitIssue> | null {
  const [firstIssue] = hidePrerequisitesReferenceCombatantsIssues(
    hidePrerequisites,
    combatants,
  );
  return firstIssue === undefined ? null : Result.fail(firstIssue.issue);
}

export function hidePrerequisiteReferencedCombatantIds(
  combatantId: CombatantId,
  prerequisite: BattleHidePrerequisite,
): readonly CombatantId[] {
  return prerequisite.kind === "obscuredOnlyByCreatureOutOfEnemyLineOfSight"
    ? [combatantId, prerequisite.obscuringCreatureId]
    : [combatantId];
}

function characterBattleInitInvariantIssues(
  combatantId: CombatantId,
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  // Only the weapons in hand need their Ammunition's stock to start. A
  // carried Ammunition weapon may have none: it enters the battle, and its
  // attacks wait for a stock (ammunitionForAttackIsReady), even once drawn.
  const attacks = [creatureInit.attack, creatureInit.offHandAttack].flatMap(
    (attack) => {
      if (attack === null || attack === undefined) return [];
      return attack.weapon.properties.flatMap((property) =>
        property.kind === "ammunition"
          ? [{ attackType: "ranged" as const, ammunition: property.ammunition }]
          : [],
      );
    },
  );
  return [
    ...missingRequiredAmmunitionKinds(
      attacks,
      creatureInit.ammunitionStocks,
    ).map((ammunition) => ({
      tag: "battleStateInitIssue" as const,
      message: `Character battle initialization requires an explicit ${ammunition} ammunition stock.`,
      kind: "ammunitionStockInvalid" as const,
      combatantId,
      ammunition,
    })),
    ...duplicateCharacterBattleResourceUnitIssues(
      combatantId,
      creatureInit.resources ?? [],
    ),
    ...duplicateCharacterBattleFeatureUnitIssues(
      combatantId,
      creatureInit.unitFeatures ?? [],
    ),
    ...characterBattleFeatureResourceOverlapIssues(
      combatantId,
      creatureInit.resources ?? [],
      creatureInit.unitFeatures ?? [],
    ),
    ...duplicateCharacterBattleWeaponMasteryIssues(
      combatantId,
      creatureInit.weaponMasteries,
    ),
    ...characterBattleLoadoutIssues(creatureInit),
  ];
}

function characterBattleFeatureResourceOverlapIssues(
  combatantId: CombatantId,
  resources: readonly CharacterBattleResourceAdmissionInput[],
  features: readonly CharacterBattleFeatureInit[],
): BattleStateInitLeafIssue[] {
  const resourceUnitIds = new Set(
    resources.map(
      (resource) =>
        characterBattleResourceInitFromAdmissionInput(resource).unit.id,
    ),
  );
  return features.flatMap((feature, issueIndex) =>
    resourceUnitIds.has(feature.unit.id)
      ? [
          {
            tag: "battleStateInitIssue" as const,
            message: `Character battle feature unit must not also initialize a battle resource: ${feature.unit.id}`,
            kind: "characterFeatureInvalid" as const,
            combatantId,
            issueIndex,
          },
        ]
      : [],
  );
}

function duplicateCharacterBattleResourceUnitIssues(
  combatantId: CombatantId,
  resources: readonly CharacterBattleResourceAdmissionInput[],
): BattleStateInitLeafIssue[] {
  const seen = new Set<string>();
  const issues: BattleStateInitLeafIssue[] = [];
  for (const [issueIndex, admissionInput] of resources.entries()) {
    const resource =
      characterBattleResourceInitFromAdmissionInput(admissionInput);
    const key = characterBattleResourceIdentityKey(resource);
    if (seen.has(key)) {
      issues.push({
        tag: "battleStateInitIssue",
        message: `Duplicate character battle resource unit: ${resource.unit.id}`,
        kind: "characterResourceInvalid",
        combatantId,
        issueIndex,
      });
      continue;
    }
    seen.add(key);
  }
  return issues;
}

/**
 * A character resource's identity: its Unit, and for a Spell Access free cast
 * the spell it casts, since one Unit can grant free casts of several spells.
 */
function characterBattleResourceIdentityKey(
  resource: ReturnType<typeof characterBattleResourceInitFromAdmissionInput>,
): string {
  return JSON.stringify([
    resource.unit.id,
    resource.spellAccessFreeCast?.spellId ?? null,
  ]);
}

function duplicateCharacterBattleFeatureUnitIssues(
  combatantId: CombatantId,
  features: readonly CharacterBattleFeatureInit[],
): BattleStateInitLeafIssue[] {
  const seen = new Set<string>();
  const issues: BattleStateInitLeafIssue[] = [];
  for (const [issueIndex, feature] of features.entries()) {
    if (seen.has(feature.unit.id)) {
      issues.push({
        tag: "battleStateInitIssue",
        message: `Duplicate character battle feature unit: ${feature.unit.id}`,
        kind: "characterFeatureInvalid",
        combatantId,
        issueIndex,
      });
      continue;
    }
    seen.add(feature.unit.id);
  }
  return issues;
}

function duplicateCharacterBattleWeaponMasteryIssues(
  combatantId: CombatantId,
  weaponMasteries: readonly CharacterBattleWeaponMasterySelection[],
): BattleStateInitLeafIssue[] {
  const seen = new Set<UnitRecord["id"]>();
  const issues: BattleStateInitLeafIssue[] = [];
  for (const [issueIndex, weaponMastery] of weaponMasteries.entries()) {
    if (seen.has(weaponMastery.weaponUnitId)) {
      issues.push({
        tag: "battleStateInitIssue",
        message: `Duplicate character battle weapon mastery selection: ${weaponMastery.weaponUnitId}`,
        kind: "characterFeatureInvalid",
        combatantId,
        issueIndex,
      });
      continue;
    }
    seen.add(weaponMastery.weaponUnitId);
  }
  return issues;
}

function characterBattleLoadoutIssues(
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  return [
    ...characterBattleLoadoutShieldOffhandIssues(creatureInit),
    ...characterBattleLoadoutTwoHandedGripIssues(creatureInit),
    ...characterBattleLoadoutHandStateIssues(creatureInit),
    ...characterBattleHeldItemHandIssues(creatureInit),
    ...characterBattleHeldItemSpellAccessIssues(creatureInit),
  ];
}

function characterBattleHeldItemSpellAccessIssues({
  heldItemChargePool,
  spellcasting,
}: CharacterBattleCreatureInit): BattleStateInitLeafIssue[] {
  const message = heldItemSpellAccessInitIssue(
    heldItemChargePool,
    (spellcasting?.spellAccesses ?? []).filter(isHeldItemSpellAccessInit),
  );
  return message === null ? [] : [{ tag: "battleStateInitIssue", message }];
}

function characterBattleLoadoutShieldOffhandIssues(
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  const shield = creatureInit.selectedLoadout.shield;
  const offHandWeapon = creatureInit.selectedLoadout.offHandWeapon;
  return shield !== undefined && offHandWeapon !== undefined
    ? [
        {
          tag: "battleStateInitIssue",
          message:
            "Character battle loadout cannot wield shield and off-hand weapon.",
        },
      ]
    : [];
}

function characterBattleLoadoutTwoHandedGripIssues(
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  const shield = creatureInit.selectedLoadout.shield;
  const weapon = creatureInit.selectedLoadout.weapon;
  const offHandWeapon = creatureInit.selectedLoadout.offHandWeapon;
  if (
    weapon?.grip === "two_handed" &&
    (shield !== undefined || offHandWeapon !== undefined)
  ) {
    return [
      {
        tag: "battleStateInitIssue",
        message: "Two-handed weapon grip requires both hands free.",
      },
    ];
  }
  return [];
}

function characterExecutionWithSelectedHeldItem(
  execution: CharacterExecutionState,
  creatureInit: Pick<
    CharacterBattleCreatureInit,
    "heldConsumable" | "heldItemChargePool" | "selectedLoadout"
  >,
): CharacterExecutionState {
  const { heldItem } = creatureInit.selectedLoadout;
  const kind = heldItemProcedureKind(creatureInit);
  return kind === undefined || heldItem === undefined
    ? execution
    : characterExecutionWithHeldItem(execution, {
        kind,
        instanceId: heldItem.instanceId,
      });
}

function characterBattleHeldItemHandIssues(
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  const { heldItem } = creatureInit.selectedLoadout;
  const poolIssue = heldItemChargePoolInitIssue(
    heldItem,
    creatureInit.heldItemChargePool,
  );
  const itemIssue =
    poolIssue ??
    heldConsumableIssue(
      heldItem,
      creatureInit.heldItemChargePool,
      creatureInit.heldConsumable,
      "initial",
    );
  if (itemIssue !== null)
    return [{ tag: "battleStateInitIssue", message: itemIssue }];
  if (heldItem === undefined) return [];
  return loadoutHandUse(creatureInit.armorClass, heldItem.hand) === "free"
    ? []
    : [
        {
          tag: "battleStateInitIssue",
          message: `Held item instance ${heldItem.instanceId} requires the ${heldItem.hand} hand to be free.`,
        },
      ];
}

function characterBattleLoadoutHandStateIssues(
  creatureInit: CharacterBattleCreatureInit,
): BattleStateInitLeafIssue[] {
  const shield = creatureInit.selectedLoadout.shield;
  const weapon = creatureInit.selectedLoadout.weapon;
  const offHandWeapon = creatureInit.selectedLoadout.offHandWeapon;
  const expected = loadoutHandUses({
    holdsShield: shield !== undefined,
    holdsOffHandWeapon: offHandWeapon !== undefined,
    mainWeaponGrip: weapon?.grip,
  });
  if (
    creatureInit.armorClass.leftHandUse !== expected.leftHandUse ||
    creatureInit.armorClass.rightHandUse !== expected.rightHandUse
  ) {
    return [
      {
        tag: "battleStateInitIssue",
        message: "Character battle loadout must match armor-class hand state.",
      },
    ];
  }
  return [];
}

export function combatantInitiativeInsertionIndex(
  state: BattleState,
  initiative: InitiativeScore,
  tieOrderIndex?: number,
): number {
  const entries = initiativeEntries(state.initiative);
  const firstLower = entries.findIndex(
    (entry) => entry.initiative < initiative,
  );
  const orderedIndex = firstLower === -1 ? entries.length : firstLower;
  const firstTie = entries.findIndex(
    (entry) => entry.initiative === initiative,
  );
  if (firstTie === -1) return orderedIndex;
  let tieLength = 0;
  while (
    firstTie + tieLength < entries.length &&
    entries[firstTie + tieLength]?.initiative === initiative
  ) {
    tieLength += 1;
  }
  const tieIndex =
    tieOrderIndex === undefined
      ? tieLength
      : Math.max(0, Math.min(tieOrderIndex, tieLength));
  return firstTie + tieIndex;
}

function initialZeroHpLifecycleForCreatureOrigin(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  combatantId: CombatantId,
): Result.Result<ZeroHpLifecycle, BattleStateInitLeafIssue> {
  return Match.value(creatureInit).pipe(
    Match.when({ kind: "statBlock" }, () =>
      Result.succeed({ policy: "diesAtZeroHp" as const }),
    ),
    Match.when({ kind: "character" }, (characterInit) => {
      const zeroHpLifecycle = characterInit.zeroHpLifecycle ?? {
        policy: "usesDeathSavingThrows" as const,
        deathSaves: resetDeathSaveRuntimeState(),
      };
      if (Number(characterInit.currentHp) > 0) {
        if (characterInit.zeroHpLifecycle !== undefined) {
          return Result.fail({
            tag: "battleStateInitIssue" as const,
            message:
              "Positive-HP character battle initialization cannot carry zero-HP lifecycle state.",
            kind: "zeroHpLifecycleInvalid" as const,
            combatantId,
            requirement: "absentAtPositiveHp" as const,
          });
        }
        return Result.succeed(zeroHpLifecycle);
      }
      if (deathSaveStateIsDead(zeroHpLifecycle.deathSaves)) {
        return Result.fail({
          tag: "battleStateInitIssue" as const,
          message:
            "A dead character cannot enter a Battle without first being revived.",
          kind: "zeroHpLifecycleInvalid" as const,
          combatantId,
          requirement: "notDeadAtAdmission" as const,
        });
      }
      return Result.succeed(zeroHpLifecycle);
    }),
    Match.exhaustive,
  );
}

export function positiveHpUnconsciousInitIssue(
  input: BattleCreatureAdmissionInit,
): Result.Result<never, BattleStateInitIssue> | null {
  const creatureInit = input.creatureInit;
  if (
    creatureInit.kind !== "character" ||
    creatureInit.positiveHpUnconscious === undefined
  ) {
    return null;
  }
  if (Number(creatureInit.currentHp) !== 1) {
    return Result.fail({
      tag: "battleStateInitIssue" as const,
      message:
        "Knocked Out Unconscious initialization requires exactly 1 current HP.",
      kind: "positiveHpUnconsciousInvalid" as const,
      combatantId: input.combatantId,
      requirement: "oneCurrentHp" as const,
    });
  }
  if (!(creatureInit.conditions ?? []).includes("unconscious")) {
    return Result.fail({
      tag: "battleStateInitIssue" as const,
      message:
        "Knocked Out Unconscious initialization requires the Unconscious condition.",
      kind: "positiveHpUnconsciousInvalid" as const,
      combatantId: input.combatantId,
      requirement: "unconsciousCondition" as const,
    });
  }
  return null;
}

function characterResourceInvariantAdmission(
  admission: Result.Result<
    readonly AdmittedCharacterBattleResourceInit[],
    BattleStateInitLeafIssue
  >,
  invariantIssues: readonly BattleStateInitLeafIssue[],
): Result.Result<
  readonly AdmittedCharacterBattleResourceInit[],
  ReadonlyNonEmptyArray<
    BattleUnitSupportProfileIssue | BattleStateInitLeafIssue
  >
> {
  return Result.match(admission, {
    onFailure: (issue) =>
      Result.fail<
        ReadonlyNonEmptyArray<
          BattleUnitSupportProfileIssue | BattleStateInitLeafIssue
        >
      >([
        {
          tag: "battleUnitSupportProfileIssue",
          message: battleStateInitIssueMessage(issue),
        },
        ...invariantIssues,
      ]),
    onSuccess: (admitted) =>
      isNonEmptyReadonlyArray(invariantIssues)
        ? Result.fail(invariantIssues)
        : Result.succeed(admitted),
  });
}

function characterResourceInitAdmission(
  creatureInit: CharacterBattleCreatureInit,
  resources: readonly CharacterBattleResourceAdmissionInput[],
  classLevels: CharacterBattleClassLevels,
): Result.Result<
  readonly AdmittedCharacterBattleResourceInit[],
  BattleStateInitLeafIssue
> {
  const admitted: AdmittedCharacterBattleResourceInit[] = [];
  for (const resource of resources) {
    const admission = admitCharacterBattleResourceInit(resource, classLevels);
    if (Result.isFailure(admission)) {
      return battleStateInitIssue(admission.failure);
    }
    admitted.push(admission.success);
  }
  const metamagicIssue = characterBattleMetamagicInitIssue({
    metamagic: creatureInit.metamagic,
    resources: resources.map(characterBattleResourceInitFromAdmissionInput),
  });
  if (metamagicIssue !== null) {
    return battleStateInitIssue(metamagicIssue);
  }
  const alternateCostIssue = characterBattleActivationAlternateCostInitIssue({
    costs: creatureInit.activationAlternateCosts ?? [],
    resources: resources.map(characterBattleResourceInitFromAdmissionInput),
  });
  if (alternateCostIssue !== null) {
    return battleStateInitIssue(alternateCostIssue);
  }
  const exchangeIssue = characterBattleSpellSlotForFeatureUseExchangeInitIssue({
    exchanges: creatureInit.spellSlotForFeatureUseExchanges ?? [],
    resources: resources.map(characterBattleResourceInitFromAdmissionInput),
    hasSpellcasting: creatureInit.spellcasting !== undefined,
  });
  if (exchangeIssue !== null) {
    return battleStateInitIssue(exchangeIssue);
  }
  return Result.succeed(admitted);
}

/* v8 ignore start -- @preserve -- Malformed character initialization: admitted Druid Wild Shape state has at most one owning resource and threads only forms accepted by that resource profile. */
function characterDruidWildShapeAvailableFormsInitIssue(
  creatureInit: CharacterBattleCreatureInit,
  procedureBindings: readonly CharacterProcedureBinding[],
): Result.Result<never, BattleStateInitLeafIssue> | null {
  const wildShapeProfiles = procedureBindings.flatMap(({ procedure }) =>
    procedure.kind === "unitFeature" &&
    procedure.execution.kind === "druidWildShapeKnownForm"
      ? [procedure.execution]
      : [],
  );
  if (wildShapeProfiles.length > 1) {
    return battleStateInitIssue(
      "Druid Wild Shape battle initialization supports exactly one Druid Wild Shape resource.",
    );
  }
  const wildShapeProfile = wildShapeProfiles[0] ?? null;
  if (wildShapeProfile === null) {
    return creatureInit.druidWildShapeAvailableForms === undefined
      ? null
      : battleStateInitIssue(
          "Druid Wild Shape available forms require the Druid Wild Shape feature.",
        );
  }
  const issue = druidWildShapeAvailableFormsIssueForProfile(
    creatureInit.druidWildShapeAvailableForms,
    wildShapeProfile,
  );
  return issue === null ? null : battleStateInitIssue(issue);
}
/* v8 ignore stop -- @preserve */

function characterInvocationSpellAccessInitializationCause(
  accessIssue: CharacterBattleInvocationSpellAccessIssue,
): BattleInvocationSpellAccessInitializationCause {
  return Match.value(accessIssue).pipe(
    Match.discriminatorsExhaustive("tag")({
      armorOfShadowsSpellNotRepresented: ({ message }) => ({
        kind: "spellNotRepresented" as const,
        message,
      }),
      spawnedCompanionSpellNotRepresented: ({ message }) => ({
        kind: "spellNotRepresented" as const,
        message,
      }),
      armorOfShadowsMechanicsUnsupported: ({ issue }) => ({
        kind: "unsupportedMechanics" as const,
        issue,
      }),
      spawnedCompanionMechanicsUnsupported: ({ issue }) => ({
        kind: "unsupportedMechanics" as const,
        issue,
      }),
    }),
  );
}

type CharacterSpellcastingInitAdmission =
  | { readonly tag: "absent" }
  | {
      readonly tag: "invalid";
      readonly issues: ReadonlyNonEmptyArray<
        | BattleProjectedCombatantAdmissionLeafIssue
        | BattleUnitSupportProfileIssue
      >;
    }
  | {
      readonly tag: "admitted";
      readonly state: CharacterBattleSpellcastingStateInit;
    };

function characterSpellcastingInitAdmission(
  combatantId: CombatantId,
  creatureInit: CharacterBattleCreatureInit,
  classLevels: CharacterBattleClassLevels,
  spellAccessUnits: readonly (
    | CharacterBattleResourceInit
    | CharacterBattleFeatureInit
  )[],
): CharacterSpellcastingInitAdmission {
  const spellcasting = creatureInit.spellcasting;
  if (spellcasting === undefined) {
    return { tag: "absent" };
  }
  const invocationSpellAccesses = parseCharacterBattleInvocationSpellAccesses(
    spellcasting.invocationSpellAccesses,
  );
  if (invocationSpellAccesses.tag === "issues") {
    const [firstAccessIssue, ...remainingAccessIssues] =
      invocationSpellAccesses.issues;
    const initializationIssue = (
      accessIssue: (typeof invocationSpellAccesses.issues)[number],
    ): Extract<
      BattleProjectedCombatantAdmissionLeafIssue,
      { readonly kind: "characterInvocationSpellAccessInvalid" }
    > => ({
      tag: "battleAdmissionInitIssue",
      kind: "characterInvocationSpellAccessInvalid",
      combatantId,
      accessIndex: accessIssue.accessIndex,
      cause: characterInvocationSpellAccessInitializationCause(accessIssue),
    });
    return {
      tag: "invalid",
      issues: [
        initializationIssue(firstAccessIssue),
        ...remainingAccessIssues.map(initializationIssue),
      ],
    };
  }
  const spellbookRitualAccessIssue =
    characterSpellbookRitualSpellAccessAdmissionIssue(
      creatureInit,
      spellcasting,
    );
  if (spellbookRitualAccessIssue !== null) {
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleUnitSupportProfileIssue",
          message: spellbookRitualAccessIssue,
        },
      ],
    };
  }
  const sourceUnits = creatureInit.characterUnitRefs.flatMap(({ unit }) =>
    "name" in unit && "provenance" in unit ? [unit] : [],
  );
  const spellcastingStateIssue = characterSpellcastingStateInitIssue(
    spellcasting,
    spellAccessUnits,
    sourceUnits,
    classLevels,
  );
  if (spellcastingStateIssue !== null) {
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleUnitSupportProfileIssue",
          message: spellcastingStateIssue,
        },
      ],
    };
  }
  const sourceClassIssue = characterSpellcastingSourceClassIssue(
    spellcasting,
    classLevels,
  );
  if (sourceClassIssue !== null) {
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleUnitSupportProfileIssue",
          message: sourceClassIssue,
        },
      ],
    };
  }

  const featurePreparedSpells = grantedFeaturePreparedSpellsByClass(
    spellcasting,
    spellAccessUnits,
    sourceUnits,
    classLevels,
  );
  if (Result.isFailure(featurePreparedSpells)) {
    return {
      tag: "invalid",
      issues: [
        {
          tag: "battleUnitSupportProfileIssue",
          message: featurePreparedSpells.failure,
        },
      ],
    };
  }
  return {
    tag: "admitted",
    state: {
      ...spellcasting,
      featurePreparedSpells: featurePreparedSpells.success,
      bookOfShadowsSpellAccesses: spellcasting.bookOfShadowsSpellAccesses ?? [],
      invocationSpellAccesses: invocationSpellAccesses.invocationSpellAccesses,
    },
  };
}

function characterSpellbookRitualSpellAccessAdmissionIssue(
  creatureInit: CharacterBattleCreatureInit,
  spellcasting: NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
): string | null {
  const spellbookRitualAccessIssue =
    characterBattleSpellbookRitualSpellAccessInitIssue(
      spellcasting.spellbookRitualSpellAccesses,
    );
  if (spellbookRitualAccessIssue !== null) {
    return spellbookRitualAccessIssue;
  }
  if (
    spellcasting.spellbookRitualSpellAccesses.length > 0 &&
    !classSpellcastingInits(spellcasting).some(
      ({ className }) => className === "wizard",
    )
  ) {
    return "Spellbook Ritual Spell Access requires Wizard spellcasting.";
  }
  for (const access of spellcasting.spellbookRitualSpellAccesses) {
    if (
      !creatureInit.characterUnitRefs.some(
        (unitRef) => unitRef.unit.id === access.featureUnitId,
      )
    ) {
      return "Spellbook Ritual Spell Access must trace to an owner feature.";
    }
  }
  return null;
}

function characterSpellcastingSourceClassIssue(
  spellcasting: NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
  classLevels: CharacterBattleClassLevels,
): string | null {
  const classNames = classSpellcastingInits(spellcasting).map(
    ({ className }) => className,
  );
  if (new Set(classNames).size !== classNames.length)
    return "Battle spellcasting source classes must be distinct.";
  return classNames.every((className) =>
    classLevels.some((classLevel) => classLevel.className === className),
  )
    ? null
    : "Battle spellcasting source class must match a character class level.";
}

export function initialKnockOutLifecycleFields(
  creatureInit: BattleCreatureAdmissionInit["creatureInit"],
  conditions: ConditionState,
): BattleCreatureKnockOutLifecycle {
  if (
    creatureInit.kind === "character" &&
    creatureInit.positiveHpUnconscious !== undefined
  ) {
    return {
      hp: KnockedOutOneHp(creatureInit.currentHp),
      standaloneConditions: KnockedOutConditionState(conditions),
      positiveHpUnconscious: creatureInit.positiveHpUnconscious,
    };
  }

  return {
    hp: creatureInit.currentHp,
    standaloneConditions: conditions,
    positiveHpUnconscious: null,
  };
}

export function combatantKnockedOutUnconscious(
  combatant: BattleCreatureState,
): Result.Result<BattlePositiveHpUnconscious | null, BattleStateInitIssue> {
  if (combatant.positiveHpUnconscious === null) return Result.succeed(null);
  /* v8 ignore start -- @preserve -- Forged-state defense: the BattleCreatureState union couples Knocked Out metadata to branded 1 HP and KnockedOutConditionState, so parsed/constructed states cannot violate this relationship. */
  if (
    Number(combatant.hp) !== 1 ||
    !hasCondition(combatantOwnConditions(combatant), "unconscious")
  ) {
    return battleStateInitIssue(
      "BattleCreatureState invariant violated: Knocked Out Unconscious requires exactly 1 HP and the Unconscious condition.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return Result.succeed(combatant.positiveHpUnconscious);
}

/** A character init that omits Heroic Inspiration enters battle without it. */
function heroicInspirationAtBattleEntry(
  creatureInit: Pick<CharacterBattleCreatureInit, "heroicInspiration">,
): HeroicInspiration {
  return creatureInit.heroicInspiration ?? NO_HEROIC_INSPIRATION;
}
