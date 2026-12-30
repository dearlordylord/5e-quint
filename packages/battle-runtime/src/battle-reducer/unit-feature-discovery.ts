// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.legendary-action-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE
import { characterAbilityScores } from "../character-creature-execution-facts.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { Match, Result } from "effect";
import { canOpenAttackAction } from "./attack-action-start.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import {
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  characterUnitProcedure,
  type UnitFeatureProcedureExecution,
} from "../character-execution-queries.ts";
import {
  canSpendAction,
  canSpendBonusAction,
  grantUnitActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { HoleInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type CharacterLevel,
  type DifficultyClass,
  difficultyClass,
  Hp,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { characterBattleLevel } from "../character-class-level.ts";
import type { DiceExpr } from "@dnd/surface/surface/types";
import type { CharacterUnitProcedureSource } from "../character-execution-vocabulary.ts";
import {
  characterBattleResourceIsPointPool,
  resourceHasUsesRemaining,
  type CharacterBattlePointPoolResourceState,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";
import {
  CombatantId,
  type BattleObjectId,
  type BattleProcedureExecutionRef,
} from "../identity.ts";
import {
  combatantWearingArmorCategory,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
  statBlockLegendaryActionWindowIsOpen,
} from "./creature-state-execution.ts";
import { activeDruidWildShapeEffect } from "./druid-wild-shape.ts";
import { activationCostIsPayable } from "./activation-alternate-cost.ts";
import { ongoingFeatureSetAsideByWildShape } from "./creature-state-queries.ts";
import { combatantIsBloodied } from "./hit-point-maximum.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./attack-roll.ts";
import {
  OTHER_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictionMessage,
} from "./magic-suppression-magical-effect-interdiction.ts";
import { attackActionOptionsForActor } from "./attack-damage-apply.ts";
import { spellSaveDcForCaster } from "./spell-save-dc.ts";
import { ongoingFeatureLifecycleHasExtensionTrigger } from "./ongoing-feature-helpers.ts";
import { battleCreatureType, scoreModifier } from "./domain-helpers.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { combatantShapeShiftingSuppressed } from "./shape-shifting.ts";
import {
  wildShapeCanUseWornLoadoutObject,
  wildShapeEquipmentObjectRefs,
  wildShapeEquipmentThatCannotFall,
  type WildShapeLoadoutObjectRef,
} from "./wild-shape-equipment.ts";
import { attackActionOptionName } from "./statblock-attacks.ts";
import { attackTargetHole } from "./hole-helpers.ts";
import { characterEffectiveLoadout } from "./character-effective-loadout.ts";
import {
  featureFailedSaveDamageRollOpenDecisionHoles,
  NO_FEATURE_FAILED_SAVE_DAMAGE_ROLL_FILLS,
} from "./feature-failed-save-damage-roll.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleWildShapeEquipmentDispositionHole,
  BattleHealingPoolTouchHole,
  BattleHitPointHealingPoolDistributionHole,
  BattleHoleId,
  BattleState,
  BattleTargetChoiceHole,
  BattleUnitFeatureSphereFactsHole,
  BattleUnitFeatureRollHole,
  BattleUnitFeatureSavingThrowOutcomeHole,
  BattleUnitFeatureTargetSpatialFactRequest,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  attackSubjectPart,
  statBlockAttackProcedureSection,
} from "./statblock.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { magicActionRestoreOrSaveDamageActs } from "./restore-or-save-damage.ts";
import {
  creatureChoiceSight,
  targetSightRequest,
} from "./visible-creature-choice.ts";
import {
  combatantIdsReachableBy,
  combatantsReachableBy,
} from "./enclosing-barrier.ts";
import { paladinDivineSenseActs } from "./paladin-divine-sense.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";

const WILD_SHAPE_EQUIPMENT_DISPOSITION_PROTOCOL =
  "druid-wild-shape-equipment-disposition";

export type MechanicalUnitFeature<
  Kind extends UnitFeatureProcedureExecution["kind"],
> = Extract<UnitFeatureProcedureExecution, { readonly kind: Kind }>;

/** Action Surge is offered only where its action can be granted this turn. */
function extraActionCanBeGranted(
  state: BattleState,
  input: {
    readonly actorId: CombatantId;
    readonly procedureRef: BattleProcedureExecutionRef;
    readonly resource: CharacterBattleResourceState;
    readonly unitFeature: MechanicalUnitFeature<"extraActionGrant">;
  },
): boolean {
  return (
    resourceHasUsesRemaining(input.resource) &&
    !input.resource.usedThisTurn &&
    Result.isSuccess(
      grantUnitActionResource(
        state.currentTurnResources,
        input.actorId,
        input.procedureRef,
        input.unitFeature.restriction,
      ),
    )
  );
}

export function supportedUnitFeatureActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) {
    return [];
  }
  const noActionActs = paladinSacredWeaponDismissActs(actor);
  if (!combatantCanTakeActions(state, actor)) {
    return noActionActs;
  }

  const resourceActs =
    actor.origin.execution.procedureBindings.flatMap<BattleActDiscoveryCandidate>(
      (binding) => {
        const procedure = binding.procedure;
        if (
          procedure.kind !== "unitFeature" ||
          procedure.source.kind !== "resourcePool"
        ) {
          return [];
        }
        const resourcePoolRef = procedure.source.resourcePoolRef;
        const unitFeature = procedure.execution;
        const procedureRef = binding.procedureRef;
        const resource = actor.origin.resources.find(
          (candidate) => candidate.resourcePoolRef === resourcePoolRef,
        );
        if (resource === undefined) return [];
        if (
          unitFeature?.kind === "extraActionGrant" &&
          extraActionCanBeGranted(state, {
            actorId,
            procedureRef,
            resource,
            unitFeature,
          })
        ) {
          return [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId,
                procedureRef,
              },
              initialHoles: [],
            },
          ];
        }

        if (
          unitFeature?.kind === "ongoingFeature" &&
          unitFeature.activationTrigger === "bonusAction" &&
          ongoingFeatureIsAvailable(
            state,
            actor,
            resource,
            unitFeature,
            procedureRef,
          )
        ) {
          return [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId,
                procedureRef,
              },
              initialHoles: [],
            },
          ];
        }

        if (
          unitFeature?.kind === "bardicInspirationGrant" &&
          resourceHasUsesRemaining(resource) &&
          canSpendBonusAction(state.currentTurnResources) &&
          bardicInspirationGrantTargetChoices(state, actorId).length > 0
        ) {
          return [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId,
                procedureRef,
              },
              initialHoles: [
                bardicInspirationGrantTargetHole(
                  state,
                  actorId,
                  procedureRef,
                  unitFeature,
                  battleObserverSenses,
                ),
              ],
            },
          ];
        }

        if (
          unitFeature?.kind === "druidWildShapeKnownForm" &&
          canSpendBonusAction(state.currentTurnResources)
        ) {
          return druidWildShapeActsForResource(
            state,
            actor,
            resource,
            procedureRef,
          );
        }

        return unitFeature?.kind === "selfBonusActionHealing" &&
          resourceHasUsesRemaining(resource) &&
          canSpendBonusAction(state.currentTurnResources)
          ? [
              {
                subject: {
                  tag: "unitFeature" as const,
                  actorId,
                  procedureRef,
                },
                initialHoles: [
                  selfBonusActionHealingRollHole(unitFeature, procedureRef),
                ],
              },
            ]
          : [];
      },
    );
  return [
    ...resourceActs,
    ...attackActionAreaSaveDamageReplacementActs(state, actor),
    ...magicActionHealingPoolActs(state, actor),
    ...touchHealingPoolActs(state, actor),
    ...magicActionAreaSaveDamageHealingActs(state, actor),
    ...magicActionSaveGatedConditionActs(state, actor, battleObserverSenses),
    ...magicActionRestoreOrSaveDamageActs(state, actor, battleObserverSenses),
    ...paladinSacredWeaponActs(state, actor),
    ...paladinDivineSenseActs(state, actor),
    ...noActionActs,
    ...rogueSteadyAimActs(state, actor),
  ];
}

function attackActionAreaSaveDamageReplacementActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (!canSpendAction(state.currentTurnResources, "attack")) {
    return [];
  }
  return actor.origin.resources.flatMap(
    (resource): readonly BattleActDiscoveryCandidate[] => {
      const procedure =
        attackActionAreaSaveDamageReplacementProcedureForResource(
          actor,
          resource,
        );
      if (procedure === null) return [];
      return resourceHasUsesRemaining(resource)
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef: procedure.procedureRef,
              },
              initialHoles: [
                attackActionAreaSaveDamageReplacementSavingThrowHole(
                  state,
                  actor,
                  procedure.execution,
                  procedure.procedureRef,
                ),
              ],
            },
          ]
        : [];
    },
  );
}

/** A Bonus Action touch from a pool of healing that has points left (Lay On Hands). */
function touchHealingPoolActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    healingPoolTouchChoices(state, actor.combatantId).length === 0
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    (binding): readonly BattleActDiscoveryCandidate[] => {
      const { procedure, procedureRef } = binding;
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "touchHealingPool"
      ) {
        return [];
      }
      const resource = touchHealingPoolResource(actor, procedure.source);
      return resource === undefined || resource.pointsRemaining <= 0
        ? []
        : [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [
                healingPoolTouchHole(
                  state,
                  actor.combatantId,
                  resource,
                  procedureRef,
                  procedure.execution,
                ),
              ],
            },
          ];
    },
  );
}

/** The points the pool of healing that pays for a touch counts. */
function touchHealingPoolResource(
  actor: CharacterBattleCreatureState,
  source: CharacterUnitProcedureSource,
): CharacterBattlePointPoolResourceState | undefined {
  if (source.kind !== "resourcePool") return undefined;
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === source.resourcePoolRef,
  );
  return resource !== undefined && characterBattleResourceIsPointPool(resource)
    ? resource
    : undefined;
}

function magicActionHealingPoolActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId)
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    (binding): readonly BattleActDiscoveryCandidate[] => {
      const procedure = binding.procedure;
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "magicActionHealingPool"
      ) {
        return [];
      }
      const unitFeature = procedure.execution;
      const procedureRef = binding.procedureRef;
      const resource = actor.origin.resources.find(
        (candidate) =>
          candidate.resourcePoolRef ===
          unitFeature.healingPool.spends.resourcePoolRef,
      );
      const choices = magicActionHealingPoolTargetChoices(
        state,
        actor.combatantId,
      );
      return procedureRef !== undefined &&
        resource !== undefined &&
        resourceHasUsesRemaining(resource) &&
        choices.length > 0
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [
                magicActionHealingPoolDistributionHole(
                  state,
                  actor,
                  procedureRef,
                  unitFeature,
                ),
              ],
            },
          ]
        : [];
    },
  );
}

function magicActionAreaSaveDamageHealingActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId)
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    (binding): readonly BattleActDiscoveryCandidate[] => {
      if (
        binding.procedure.kind !== "unitFeature" ||
        binding.procedure.execution.kind !== "magicActionAreaSaveDamageHealing"
      ) {
        return [];
      }
      const unitFeature = binding.procedure.execution;
      const procedureRef = binding.procedureRef;
      const resource = actor.origin.resources.find(
        (candidate) =>
          candidate.resourcePoolRef ===
          unitFeature.damageHealing.spends.resourcePoolRef,
      );
      const spellSaveDc = spellSaveDcForCaster(
        state,
        actor.combatantId,
        procedureRef,
      );
      return spellSaveDc !== null &&
        resource !== undefined &&
        resourceHasUsesRemaining(resource)
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: magicActionAreaSaveDamageHealingHoles(
                state,
                actor.combatantId,
                procedureRef,
                unitFeature,
                spellSaveDc,
              ),
            },
          ]
        : [];
    },
  );
}

function magicActionSaveGatedConditionActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendAction(state.currentTurnResources, "magic") ||
    combatantInsideActiveMagicSuppressionEmanation(state, actor.combatantId)
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap(
    (binding): readonly BattleActDiscoveryCandidate[] => {
      const procedure = binding.procedure;
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "magicActionSaveGatedCondition"
      ) {
        return [];
      }
      const unitFeature = procedure.execution;
      const procedureRef = binding.procedureRef;
      const resource = actor.origin.resources.find(
        (candidate) =>
          candidate.resourcePoolRef ===
          unitFeature.condition.spends.resourcePoolRef,
      );
      const choices = magicActionSaveGatedConditionTargetChoices(
        state,
        actor.combatantId,
        unitFeature,
        battleObserverSenses,
      );
      const spellSaveDc = spellSaveDcForCaster(
        state,
        actor.combatantId,
        procedureRef,
      );
      return spellSaveDc !== null &&
        resource !== undefined &&
        resourceHasUsesRemaining(resource) &&
        choices.length > 0
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [
                magicActionSaveGatedConditionSavingThrowHole(
                  state,
                  actor.combatantId,
                  unitFeature,
                  procedureRef,
                  spellSaveDc,
                  battleObserverSenses,
                ),
                ...featureFailedSaveDamageRollOpenDecisionHoles(
                  actor,
                  procedureRef,
                  NO_FEATURE_FAILED_SAVE_DAMAGE_ROLL_FILLS,
                ),
              ],
            },
          ]
        : [];
    },
  );
}

type SacredWeaponHeldMeleeWeapon = {
  readonly itemId: BattleObjectId;
  readonly attackName: string;
};

function paladinSacredWeaponActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (!canOpenAttackAction(state.currentTurnResources, actor.combatantId)) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap((binding) => {
    const procedure = binding.procedure;
    if (
      procedure.kind !== "unitFeature" ||
      procedure.execution.kind !== "paladinSacredWeapon"
    ) {
      return [];
    }
    const unitFeature = procedure.execution;
    const procedureRef = binding.procedureRef;
    const resource = actor.origin.resources.find(
      (candidate) =>
        candidate.resourcePoolRef ===
        unitFeature.sacredWeapon.spends.resourcePoolRef,
    );
    if (
      procedureRef === undefined ||
      resource === undefined ||
      !resourceHasUsesRemaining(resource)
    ) {
      return [];
    }
    return sacredWeaponHeldMeleeWeapons(state, actor).map((weapon) => ({
      subject: {
        tag: "unitFeatureHeldWeaponActivation" as const,
        actorId: actor.combatantId,
        procedureRef,
        weaponItemId: weapon.itemId,
      },
      initialHoles: [],
    }));
  });
}

function paladinSacredWeaponDismissActs(
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  const activeProcedureRefs = new Set(
    actor.activeEffects.flatMap((effect) =>
      effect.kind === "paladinSacredWeapon" &&
      effect.sourceCombatantId === actor.combatantId
        ? [effect.sourceProcedureRef]
        : [],
    ),
  );
  return [...activeProcedureRefs].flatMap((procedureRef) => {
    const procedure = characterUnitProcedure(
      actor.origin.execution,
      procedureRef,
      CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
    );
    return procedure?.kind !== "unitFeature" ||
      procedure.execution.kind !== "paladinSacredWeapon"
      ? []
      : [
          {
            subject: {
              tag: "unitFeature" as const,
              actorId: actor.combatantId,
              procedureRef,
            },
            initialHoles: [],
          },
        ];
  });
}

export function sacredWeaponHeldMeleeWeapons(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly SacredWeaponHeldMeleeWeapon[] {
  const weapons: SacredWeaponHeldMeleeWeapon[] = [];
  const loadout = characterEffectiveLoadout(state, actor);
  const main = loadout.weapon;
  const activeWildShape = activeDruidWildShapeEffect(state, actor);
  if (
    main !== undefined &&
    actor.origin.attack?.kind === "weapon" &&
    actor.origin.attack.weaponObjectId === main.itemId &&
    wildShapeCanUseLoadoutWeaponObject({
      loadout,
      activeWildShape,
      objectKind: "mainWeapon",
      objectId: main.itemId,
    }) &&
    actor.origin.attack.weapon.usage === "melee"
  ) {
    weapons.push({
      itemId: main.itemId,
      attackName: attackActionOptionName(actor.origin.attack),
    });
  }
  const offHand = loadout.offHandWeapon;
  if (
    offHand !== undefined &&
    actor.origin.offHandAttack?.kind === "weapon" &&
    actor.origin.offHandAttack.weaponObjectId === offHand.itemId &&
    wildShapeCanUseLoadoutWeaponObject({
      loadout,
      activeWildShape,
      objectKind: "offHandWeapon",
      objectId: offHand.itemId,
    }) &&
    actor.origin.offHandAttack.weapon.usage === "melee"
  ) {
    weapons.push({
      itemId: offHand.itemId,
      attackName: attackActionOptionName(actor.origin.offHandAttack),
    });
  }
  return weapons;
}

function wildShapeCanUseLoadoutWeaponObject(input: {
  readonly loadout: CharacterBattleCreatureState["origin"]["selectedLoadout"];
  readonly activeWildShape: ReturnType<typeof activeDruidWildShapeEffect>;
  readonly objectKind: Extract<
    WildShapeLoadoutObjectRef["kind"],
    "mainWeapon" | "offHandWeapon"
  >;
  readonly objectId: BattleObjectId;
}): boolean {
  if (input.activeWildShape === null) return true;
  return wildShapeCanUseWornLoadoutObject({
    loadout: input.loadout,
    formLimbs: input.activeWildShape.formLimbs,
    equipmentDisposition: input.activeWildShape.equipmentDisposition,
    objectKind: input.objectKind,
    objectId: input.objectId,
  });
}

function rogueSteadyAimActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    Number(actor.movementSpentFeet) > 0
  ) {
    return [];
  }
  return actor.origin.execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitFeature" &&
    binding.procedure.execution.kind === "rogueSteadyAim"
      ? [
          {
            subject: {
              tag: "unitFeature" as const,
              actorId: actor.combatantId,
              procedureRef: binding.procedureRef,
            },
            initialHoles: [],
          },
        ]
      : [],
  );
}

export function druidWildShapeActsForResource(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
  procedureRef: BattleProcedureExecutionRef,
): readonly BattleActDiscoveryCandidate[] {
  const assumeActs =
    resourceHasUsesRemaining(resource) &&
    !combatantShapeShiftingSuppressed(state, actor.combatantId)
      ? (actor.origin.druidWildShapeAvailableForms ?? []).map((admission) => ({
          subject: {
            tag: "druidWildShape" as const,
            actorId: actor.combatantId,
            procedureRef,
            action: "assumeForm" as const,
            formExecutionRef: admission.execution.scopeRef,
          },
          initialHoles: wildShapeInitialEquipmentDispositionHoles(
            state,
            actor,
            admission.execution.scopeRef,
          ),
        }))
      : [];
  const dismissAct =
    activeDruidWildShapeEffect(state, actor) === null
      ? []
      : [
          {
            subject: {
              tag: "druidWildShape" as const,
              actorId: actor.combatantId,
              procedureRef,
              action: "dismiss" as const,
            },
            initialHoles: [],
          },
        ];
  return [...assumeActs, ...dismissAct];
}

function wildShapeInitialEquipmentDispositionHoles(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  formExecutionRef: BattleWildShapeEquipmentDispositionHole["formExecutionRef"],
): readonly BattleWildShapeEquipmentDispositionHole[] {
  const candidates = wildShapeEquipmentObjectRefs(state, actor);
  return [
    wildShapeEquipmentDispositionHole({
      actorId: actor.combatantId,
      formExecutionRef,
      candidates,
      cannotFall: wildShapeEquipmentThatCannotFall(actor, candidates),
    }),
  ];
}

export function wildShapeEquipmentDispositionHole(input: {
  readonly actorId: CombatantId;
  readonly formExecutionRef: BattleWildShapeEquipmentDispositionHole["formExecutionRef"];
  readonly candidates: BattleWildShapeEquipmentDispositionHole["candidates"];
  readonly cannotFall: NonNullable<
    BattleWildShapeEquipmentDispositionHole["cannotFall"]
  >;
}): BattleWildShapeEquipmentDispositionHole {
  const protocolId = wildShapeEquipmentDispositionProtocolId(input);
  return {
    holeInstanceKey: holeInstanceKey(protocolId),
    holeId: holeId(protocolId),
    kind: "wildShapeEquipmentDisposition",
    label: "Druid Wild Shape object handling and equipment disposition",
    actorId: input.actorId,
    formExecutionRef: input.formExecutionRef,
    candidates: input.candidates,
    ...(input.cannotFall.length === 0 ? {} : { cannotFall: input.cannotFall }),
  };
}

function wildShapeEquipmentDispositionProtocolId(input: {
  readonly actorId: CombatantId;
  readonly formExecutionRef: BattleWildShapeEquipmentDispositionHole["formExecutionRef"];
}): string {
  return `${WILD_SHAPE_EQUIPMENT_DISPOSITION_PROTOCOL}:${encodeURIComponent(
    input.actorId,
  )}:${encodeURIComponent(input.formExecutionRef)}`;
}

export function bardicInspirationGrantTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId)
    .filter(
      (combatant) =>
        combatant.combatantId !== actorId &&
        !combatantHasBardicInspirationDie(combatant) &&
        bardicInspirationTargetCanPerceiveSurroundings(state, combatant),
    )
    .map(({ combatantId }) => combatantId);
}

export function bardicInspirationTargetCanPerceiveSurroundings(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): boolean {
  return (
    !zeroHpLifecycleIsTerminal(combatant) &&
    !hasCondition(combatantConditions(state, combatant), "unconscious")
  );
}

function combatantHasBardicInspirationDie(
  combatant: BattleCreatureState,
): boolean {
  return combatant.activeEffects.some(
    (effect) => effect.kind === "bardicInspirationDie",
  );
}

export function bardicInspirationGrantTargetHole(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  { rangeFeet }: MechanicalUnitFeature<"bardicInspirationGrant">,
  battleObserverSenses: BattleObserverSenses | undefined,
): BattleTargetChoiceHole {
  const choices = bardicInspirationGrantTargetChoices(state, actorId);
  return {
    kind: "targetChoice",
    holeId: bardicInspirationGrantTargetHoleId(procedureRef),
    holeInstanceKey: bardicInspirationGrantTargetHoleInstanceKey(procedureRef),
    label: "Bardic Inspiration target",
    requiresTableSpatialFact: true,
    choices,
    targetSightRequest: targetSightRequest({
      kind: "targetSeesOrHearsActor",
      state,
      actorId,
      targetIds: choices,
      battleObserverSenses,
    }),
    targetSpatialFactRequest: {
      kind: "bardicInspirationTargetWithinRange",
      bardId: actorId,
      sourceProcedureRef: procedureRef,
      rangeFeet,
    },
    targetHearingFactRequest: {
      kind: "bardicInspirationTargetCanHear",
      bardId: actorId,
      sourceProcedureRef: procedureRef,
    },
  };
}

export function bardicInspirationGrantTargetHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(bardicInspirationGrantTargetProtocolId(procedureRef));
}

function bardicInspirationGrantTargetHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(bardicInspirationGrantTargetProtocolId(procedureRef));
}

function bardicInspirationGrantTargetProtocolId(
  procedureRef: BattleProcedureExecutionRef,
): string {
  return `battle:unit-feature:${procedureRef}:target`;
}

/** Every creature the Paladin can reach that can still regain Hit Points, itself too. */
export function healingPoolTouchChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId)
    .filter((combatant) => !zeroHpLifecycleIsTerminal(combatant))
    .map(({ combatantId }) => combatantId);
}

export function healingPoolTouchHole(
  state: BattleState,
  actorId: CombatantId,
  resource: CharacterBattlePointPoolResourceState,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MechanicalUnitFeature<"touchHealingPool">,
): BattleHealingPoolTouchHole {
  return {
    kind: "healingPoolTouch",
    holeId: healingPoolTouchHoleId(procedureRef),
    holeInstanceKey: holeInstanceKey(healingPoolTouchProtocolId(procedureRef)),
    label: "Lay On Hands",
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "unitFeatureTargetWithinRange",
      actorId,
      sourceProcedureRef: procedureRef,
      rangeFeet: unitFeature.rangeFeet,
    },
    healingPool: {
      sourceCombatantId: actorId,
      sourceProcedureRef: procedureRef,
      rangeFeet: unitFeature.rangeFeet,
      pointsRemaining: resource.pointsRemaining,
      conditionRemovals: unitFeature.conditionRemovals,
    },
    choices: healingPoolTouchChoices(state, actorId),
  };
}

export function healingPoolTouchHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(healingPoolTouchProtocolId(procedureRef));
}

function healingPoolTouchProtocolId(
  procedureRef: BattleProcedureExecutionRef,
): string {
  return `battle:unit-feature:${procedureRef}:healing-pool-touch`;
}

export function magicActionHealingPoolDistributionHole(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MechanicalUnitFeature<"magicActionHealingPool">,
): BattleHitPointHealingPoolDistributionHole {
  return {
    kind: "hitPointHealingDistribution",
    holeId: magicActionHealingPoolDistributionHoleId(procedureRef),
    holeInstanceKey:
      magicActionHealingPoolDistributionHoleInstanceKey(procedureRef),
    label: "Magic Action healing distribution",
    requiresTableSpatialFact: true,
    healingPool: {
      sourceCombatantId: actor.combatantId,
      sourceProcedureRef: procedureRef,
      rangeFeet: unitFeature.healingPool.rangeFeet,
      poolHitPoints: Hp(magicActionHealingPoolSize(actor, unitFeature)),
      perTargetCap: unitFeature.healingPool.perTargetCap,
    },
    targetSpatialFactRequest: {
      kind: "magicActionHealingPoolTargetWithinRange",
      actorId: actor.combatantId,
      sourceProcedureRef: procedureRef,
      rangeFeet: unitFeature.healingPool.rangeFeet,
    },
    choices: magicActionHealingPoolTargetChoices(state, actor.combatantId),
  };
}

export function magicActionHealingPoolDistributionHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(magicActionHealingPoolDistributionProtocolId(procedureRef));
}

function magicActionHealingPoolDistributionHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionHealingPoolDistributionProtocolId(procedureRef),
  );
}

function magicActionHealingPoolDistributionProtocolId(
  procedureRef: BattleProcedureExecutionRef,
): string {
  return `battle:unit-feature:${procedureRef}:hit-point-healing-distribution`;
}

function magicActionHealingPoolTargetChoices(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId)
    .filter(combatantIsBloodied)
    .filter(
      (combatant) =>
        magicalEffectTargetsInterdictionMessage({
          state,
          source: OTHER_MAGICAL_EFFECT_SOURCE,
          targetIds: [combatant.combatantId],
        }) === null,
    )
    .map((combatant) => combatant.combatantId);
}

export function magicActionHealingPoolSize(
  actor: CharacterBattleCreatureState,
  unitFeature: MechanicalUnitFeature<"magicActionHealingPool">,
): number {
  const classLevel =
    actor.origin.classLevels.find(
      (level) => level.className === unitFeature.className,
    )?.level ?? 0;
  return Number(classLevel) * unitFeature.healingPool.pool.multiplier;
}

export type AttackActionAreaSaveDamageReplacementProfile =
  MechanicalUnitFeature<"attackActionAreaSaveDamageReplacement">;

function attackActionAreaSaveDamageReplacementProcedureForResource(
  actor: CharacterBattleCreatureState,
  resource: CharacterBattleResourceState,
): {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: AttackActionAreaSaveDamageReplacementProfile;
} | null {
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitFeature" &&
      candidate.procedure.source.kind === "resourcePool" &&
      candidate.procedure.source.resourcePoolRef === resource.resourcePoolRef &&
      candidate.procedure.execution.kind ===
        "attackActionAreaSaveDamageReplacement",
  );
  return binding?.procedure.kind === "unitFeature" &&
    binding.procedure.execution.kind === "attackActionAreaSaveDamageReplacement"
    ? {
        procedureRef: binding.procedureRef,
        execution: binding.procedure.execution,
      }
    : null;
}

/** The creatures that a feature's magical effect can reach. */
function magicalEffectTargetIds(
  state: BattleState,
  actorId: CombatantId,
): readonly CombatantId[] {
  return combatantIdsReachableBy(state, actorId).filter(
    (targetId) =>
      magicalEffectTargetsInterdictionMessage({
        state,
        source: OTHER_MAGICAL_EFFECT_SOURCE,
        targetIds: [targetId],
      }) === null,
  );
}

export function attackActionAreaSaveDamageReplacementSavingThrowHole(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
  procedureRef: BattleProcedureExecutionRef,
): Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly areaInput: object }
> {
  const targetIds = magicalEffectTargetIds(state, actor.combatantId);
  return {
    kind: "savingThrowOutcome",
    holeId:
      attackActionAreaSaveDamageReplacementSavingThrowHoleId(procedureRef),
    holeInstanceKey:
      attackActionAreaSaveDamageReplacementSavingThrowHoleInstanceKey(
        procedureRef,
      ),
    label: "Area damage replacement Cone or Line Dexterity Saving Throws",
    areaInput: {
      kind: "areaMembership",
      originAnchorId: actor.combatantId,
      shapeChoices: unitFeature.breath.area.shapeChoice,
    },
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actor.combatantId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId: actor.combatantId,
          },
        }
      : {}),
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: actor.combatantId,
      damagedIds: targetIds,
      distanceIsAsked: false,
    }),
    ability: unitFeature.breath.save.ability,
    dc: {
      kind: "fixed",
      dc: attackActionAreaSaveDamageReplacementDc(actor, unitFeature),
    },
    targetIds,
    ...savingThrowTargetModifiers(
      state,
      {
        ability: unitFeature.breath.save.ability,
        against: OTHER_MAGICAL_EFFECT_SOURCE,
      },
      "everyCombatant",
    ),
  };
}

export function attackActionAreaSaveDamageReplacementSavingThrowHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    attackActionAreaSaveDamageReplacementProtocolId(
      procedureRef,
      "saving-throw-outcome",
    ),
  );
}

function attackActionAreaSaveDamageReplacementSavingThrowHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    attackActionAreaSaveDamageReplacementProtocolId(
      procedureRef,
      "saving-throw-outcome",
    ),
  );
}

export function attackActionAreaSaveDamageReplacementProtocolId(
  procedureRef: BattleProcedureExecutionRef,
  part: "saving-throw-outcome" | "damage-roll",
): string {
  return `battle:unit-feature:${procedureRef}:attack-action-area-save-damage-replacement:${part}`;
}

function attackActionAreaSaveDamageReplacementDc(
  actor: CharacterBattleCreatureState,
  unitFeature: AttackActionAreaSaveDamageReplacementProfile,
) {
  return difficultyClass(
    unitFeature.breath.save.dc.base +
      scoreModifier(
        characterAbilityScores(actor.origin)[
          unitFeature.breath.save.dc.ability
        ],
      ) +
      Number(proficiencyBonusForCharacterLevel(characterTotalLevel(actor))),
  );
}

export function characterTotalLevel(
  actor: CharacterBattleCreatureState,
): CharacterLevel {
  return characterBattleLevel(actor.origin.classLevels);
}

export type MagicActionAreaSaveDamageHealingProfile =
  MechanicalUnitFeature<"magicActionAreaSaveDamageHealing">;

export type MagicActionSaveGatedConditionProfile =
  MechanicalUnitFeature<"magicActionSaveGatedCondition">;

function magicActionSaveGatedConditionProtocolId(
  procedureRef: BattleProcedureExecutionRef,
  hole: "saving-throws",
): string {
  return `battle:unit-feature:${procedureRef}:save-gated-condition:${hole}`;
}

export function magicActionSaveGatedConditionSavingThrowHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionSaveGatedConditionProtocolId(procedureRef, "saving-throws"),
  );
}

function magicActionSaveGatedConditionSavingThrowHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionSaveGatedConditionProtocolId(procedureRef, "saving-throws"),
  );
}

export function magicActionSaveGatedConditionSavingThrowHole(
  state: BattleState,
  actorId: CombatantId,
  unitFeature: MagicActionSaveGatedConditionProfile,
  procedureRef: BattleProcedureExecutionRef,
  spellSaveDc: DifficultyClass,
  battleObserverSenses: BattleObserverSenses | undefined,
): Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly targetSpatialFactRequest: object }
> {
  const targetIds = magicActionSaveGatedConditionTargetChoices(
    state,
    actorId,
    unitFeature,
    battleObserverSenses,
  );
  return {
    kind: "savingThrowOutcome",
    holeId: magicActionSaveGatedConditionSavingThrowHoleId(procedureRef),
    holeInstanceKey:
      magicActionSaveGatedConditionSavingThrowHoleInstanceKey(procedureRef),
    label: "Magic Action condition Wisdom Saving Throws",
    targetSpatialFactRequest:
      magicActionSaveGatedConditionTargetSpatialFactRequest(
        actorId,
        procedureRef,
        unitFeature,
      ),
    ...(unitFeature.condition.targetSelection.kind ===
    "visibleCreaturesWithinRange"
      ? {
          targetSightRequest: targetSightRequest({
            kind: "actorSeesTarget",
            state,
            actorId,
            targetIds,
            battleObserverSenses,
          }),
        }
      : {}),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId,
          },
        }
      : {}),
    ability: unitFeature.condition.save.ability,
    dc: { kind: "fixed", dc: spellSaveDc },
    targetIds,
    ...savingThrowTargetModifiers(
      state,
      {
        ability: unitFeature.condition.save.ability,
        against: OTHER_MAGICAL_EFFECT_SOURCE,
        avoidsConditions: unitFeature.condition.onFail.conditions,
      },
      targetIds,
    ),
  };
}

export function magicActionSaveGatedConditionTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  unitFeature: MagicActionSaveGatedConditionProfile,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly CombatantId[] {
  const selection = unitFeature.condition.targetSelection;
  return combatantsReachableBy(state, actorId).flatMap((target) =>
    !zeroHpLifecycleIsTerminal(target) &&
    magicActionSaveGatedConditionTargetQualifies(
      state,
      actorId,
      selection,
      target,
      battleObserverSenses,
    ) &&
    magicalEffectTargetsInterdictionMessage({
      state,
      source: OTHER_MAGICAL_EFFECT_SOURCE,
      targetIds: [target.combatantId],
    }) === null
      ? [target.combatantId]
      : [],
  );
}

/**
 * Whether the creature is one the selection can choose: one the user could see
 * (Abjure Foes), or one of the named creature types, seen or not (Turn
 * Undead). The table supplies the range evidence and what sight turns on.
 */
function magicActionSaveGatedConditionTargetQualifies(
  state: BattleState,
  actorId: CombatantId,
  selection: MagicActionSaveGatedConditionProfile["condition"]["targetSelection"],
  target: BattleCreatureState,
  battleObserverSenses: BattleObserverSenses | undefined,
): boolean {
  return Match.value(selection).pipe(
    Match.discriminatorsExhaustive("kind")({
      visibleCreaturesWithinRange: () =>
        creatureChoiceSight({
          state,
          observerId: actorId,
          targetId: target.combatantId,
          battleObserverSenses,
        }).tag !== "cannotSee",
      chosenCreaturesOfTypeWithinRange: (chosen) =>
        target.combatantId !== actorId &&
        chosen.creatureTypes.includes(battleCreatureType(target)),
    }),
  );
}

function magicActionSaveGatedConditionTargetSpatialFactRequest(
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionSaveGatedConditionProfile,
): BattleUnitFeatureTargetSpatialFactRequest {
  const selection = unitFeature.condition.targetSelection;
  return {
    kind: Match.value(selection).pipe(
      Match.discriminatorsExhaustive("kind")({
        visibleCreaturesWithinRange: () =>
          "unitFeatureVisibleTargetWithinRange" as const,
        chosenCreaturesOfTypeWithinRange: () =>
          "unitFeatureTargetWithinRange" as const,
      }),
    ),
    actorId,
    sourceProcedureRef: procedureRef,
    rangeFeet: selection.rangeFeet,
  };
}

function magicActionAreaSaveDamageHealingHoles(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
  spellSaveDc: DifficultyClass,
): readonly [
  BattleUnitFeatureSavingThrowOutcomeHole,
  BattleUnitFeatureSphereFactsHole,
  BattleUnitFeatureRollHole,
  BattleTargetChoiceHole,
  BattleUnitFeatureRollHole,
] {
  return [
    magicActionAreaSaveDamageHealingSavingThrowHole(
      state,
      actorId,
      procedureRef,
      unitFeature,
      spellSaveDc,
    ),
    magicActionAreaSaveDamageHealingSphereFactsHole(
      actorId,
      procedureRef,
      unitFeature,
    ),
    magicActionAreaSaveDamageHealingDamageRollHole(procedureRef, unitFeature),
    magicActionAreaSaveDamageHealingHealingTargetHole(
      state,
      actorId,
      procedureRef,
    ),
    magicActionAreaSaveDamageHealingHealingRollHole(procedureRef, unitFeature),
  ];
}

export function magicActionAreaSaveDamageHealingSavingThrowHole(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
  spellSaveDc: DifficultyClass,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const targetIds = magicalEffectTargetIds(state, actorId);
  return {
    kind: "savingThrowOutcome",
    holeId: magicActionAreaSaveDamageHealingSavingThrowHoleId(procedureRef),
    holeInstanceKey:
      magicActionAreaSaveDamageHealingSavingThrowHoleInstanceKey(procedureRef),
    label: "Magic Action damage and healing Constitution Saving Throws",
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId,
          },
        }
      : {}),
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: actorId,
      damagedIds: targetIds,
      distanceIsAsked: false,
    }),
    ability: unitFeature.damageHealing.save.ability,
    dc: { kind: "fixed", dc: spellSaveDc },
    targetIds,
    ...savingThrowTargetModifiers(
      state,
      {
        ability: unitFeature.damageHealing.save.ability,
        against: OTHER_MAGICAL_EFFECT_SOURCE,
      },
      "everyCombatant",
    ),
  };
}

export function magicActionAreaSaveDamageHealingHealingTargetHole(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: magicActionAreaSaveDamageHealingHealingTargetHoleId(procedureRef),
    holeInstanceKey:
      magicActionAreaSaveDamageHealingHealingTargetHoleInstanceKey(
        procedureRef,
      ),
    label: "Magic Action damage and healing target",
    choices: magicalEffectTargetIds(state, actorId),
  };
}

export function magicActionAreaSaveDamageHealingDamageRollHole(
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
): BattleUnitFeatureRollHole {
  return {
    kind: "rolledDice",
    holeId: magicActionAreaSaveDamageHealingDamageRollHoleId(procedureRef),
    holeInstanceKey:
      magicActionAreaSaveDamageHealingDamageRollHoleInstanceKey(procedureRef),
    label: `Magic Action damage (${diceExprLabel(unitFeature.damageHealing.damage.amount.expr)})`,
  };
}

export function magicActionAreaSaveDamageHealingHealingRollHole(
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
): BattleUnitFeatureRollHole {
  return {
    kind: "rolledDice",
    holeId: magicActionAreaSaveDamageHealingHealingRollHoleId(procedureRef),
    holeInstanceKey:
      magicActionAreaSaveDamageHealingHealingRollHoleInstanceKey(procedureRef),
    label: `Magic Action healing (${diceExprLabel(unitFeature.damageHealing.healing.amount.expr)})`,
  };
}

export function magicActionAreaSaveDamageHealingSphereFactsHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "sphere-facts"),
  );
}

export function magicActionAreaSaveDamageHealingSphereFactsHole(
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  unitFeature: MagicActionAreaSaveDamageHealingProfile,
): BattleUnitFeatureSphereFactsHole {
  return {
    kind: "targetSpatialFacts",
    holeId: magicActionAreaSaveDamageHealingSphereFactsHoleId(procedureRef),
    holeInstanceKey: holeInstanceKey(
      magicActionAreaSaveDamageHealingProtocolId(procedureRef, "sphere-facts"),
    ),
    label: "Magic Action damage and healing Sphere membership",
    requiresTableSpatialFact: true,
    sphereFactRequest: {
      kind: "magicActionAreaSaveDamageHealingTargetsInSphere",
      actorId,
      sourceProcedureRef: procedureRef,
      originWithinRangeFeet: unitFeature.damageHealing.area.origin.rangeFeet,
      radiusFeet: unitFeature.damageHealing.area.shape.radiusFeet,
    },
  };
}

function magicActionAreaSaveDamageHealingProtocolId(
  procedureRef: BattleProcedureExecutionRef,
  hole:
    | "saving-throws"
    | "damage-roll"
    | "healing-target"
    | "healing-roll"
    | "sphere-facts",
): string {
  return `battle:unit-feature:${procedureRef}:${hole}`;
}

export function diceExprLabel(expr: DiceExpr): string {
  const flat =
    expr.flat === undefined || expr.flat === 0
      ? ""
      : expr.flat > 0
        ? `+${expr.flat}`
        : `${expr.flat}`;
  const spellcastingMod = expr.spellcastingMod === true ? "+spellcasting" : "";
  const abilityModifier =
    expr.abilityModifier === undefined ? "" : `+${expr.abilityModifier}`;
  return `${expr.dice}d${expr.dieSize}${flat}${spellcastingMod}${abilityModifier}`;
}

export function magicActionAreaSaveDamageHealingSavingThrowHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "saving-throws"),
  );
}

function magicActionAreaSaveDamageHealingSavingThrowHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "saving-throws"),
  );
}

export function magicActionAreaSaveDamageHealingDamageRollHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "damage-roll"),
  );
}

function magicActionAreaSaveDamageHealingDamageRollHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "damage-roll"),
  );
}

export function magicActionAreaSaveDamageHealingHealingTargetHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "healing-target"),
  );
}

function magicActionAreaSaveDamageHealingHealingTargetHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "healing-target"),
  );
}

export function magicActionAreaSaveDamageHealingHealingRollHoleId(
  procedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "healing-roll"),
  );
}

function magicActionAreaSaveDamageHealingHealingRollHoleInstanceKey(
  procedureRef: BattleProcedureExecutionRef,
): HoleInstanceKey {
  return holeInstanceKey(
    magicActionAreaSaveDamageHealingProtocolId(procedureRef, "healing-roll"),
  );
}

export function ongoingFeatureIsAvailable(
  state: BattleState,
  actor: BattleCreatureState,
  resource: CharacterBattleResourceState,
  unitFeature: MechanicalUnitFeature<"ongoingFeature">,
  procedureRef: BattleProcedureExecutionRef,
): boolean {
  if (unitFeature.activationTrigger === "firstAttackRoll") {
    return false;
  }
  const occurrenceKey = procedureRef;
  const activeOngoingFeature = activeOngoingFeatureOccurrencesForCombatant(
    state,
    actor,
  ).get(occurrenceKey);
  if (activeOngoingFeature !== undefined) {
    return (
      canSpendBonusAction(state.currentTurnResources) &&
      ongoingFeatureLifecycleHasExtensionTrigger(
        unitFeature.lifecycle,
        "bonusAction",
      )
    );
  }
  if (unitFeature.spendsUse && !activationCostIsPayable(actor, resource)) {
    return false;
  }
  if (
    !canSpendBonusAction(state.currentTurnResources) ||
    ongoingFeatureSetAsideByWildShape(state, unitFeature, actor)
  ) {
    return false;
  }
  return !unitFeature.lifecycle.earlyEndArmorCategories.some((category) =>
    combatantWearingArmorCategory(state, actor, category),
  );
}

export function selfBonusActionHealingRollHole(
  unitFeature: MechanicalUnitFeature<"selfBonusActionHealing">,
  procedureRef: BattleProcedureExecutionRef,
): BattleUnitFeatureRollHole {
  const id =
    unitFeature.abilityHealing === undefined
      ? selfBonusActionHealingRollProtocolId()
      : `${selfBonusActionHealingRollProtocolId()}:${procedureRef}`;
  return {
    kind: "rolledDice",
    holeId: holeId(id),
    holeInstanceKey: holeInstanceKey(id),
    label: `Self-healing (${unitFeature.dice}d${unitFeature.dieSize})`,
  };
}

export function selfBonusActionHealingRollProtocolId(): string {
  return "battle:unit-feature:self-bonus-action-healing:healing-roll";
}

export function selfBonusActionHealingRollHoleId(): BattleHoleId {
  return holeId(selfBonusActionHealingRollProtocolId());
}

export function selfBonusActionHealingRollHoleInstanceKey(): HoleInstanceKey {
  return holeInstanceKey(selfBonusActionHealingRollProtocolId());
}

export function discoverLegendaryActionActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([actorId, actor]) => {
    if (
      !statBlockLegendaryActionWindowIsOpen(state, actorId) ||
      actor.origin.kind !== "statBlock" ||
      !combatantCanTakeActions(state, actor)
    ) {
      return [];
    }
    return attackActionOptionsForActor(state, actorId)
      .filter(
        (attack) =>
          attack.kind === "statBlockAttack" &&
          statBlockAttackProcedureSection(
            state,
            actorId,
            attack.procedureRef,
          ) === "legendaryActions",
      )
      .flatMap((attack) => {
        const targetHole = attackTargetHole(state, actorId, attack);
        return targetHole.choices.length === 0
          ? []
          : [
              {
                subject: {
                  tag: "action" as const,
                  actorId,
                  action: "attack" as const,
                  ...attackSubjectPart(attack),
                },
                initialHoles: [targetHole],
              },
            ];
      });
  });
}
