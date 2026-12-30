// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-failed-save-hit-point-maximum-decrease
import {
  equipmentWithoutAttunement,
  ownedItemChargePoolDefinition,
  ownedConsumableDefinition,
  ownedConsumableIsIntact,
  validateRetainedCharacterEquipment,
  characterBuildEquipmentIssueMessage,
  type CharacterBuildEquipment,
  characterBuildWornItems,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type { BattleSheetHistory } from "./battle-creature-init.ts";
// KERNEL-COVERAGE: runtime-owner SHEET.FEATURE_RESOURCES.TRANSITIONS CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION CHARACTER.BATTLE.HANDOFF.SETTLEMENT CHARACTER.BATTLE.HANDOFF.IDENTITY_CONFLICTS CHARACTER.LIFECYCLE.LAYER_PROJECTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
// UNIT-PROFILE-COVERAGE: runtime-owner battle.spell-access-source-scoped-casting
import {
  admitHeldConsumable,
  cannotRightItselfAfterBattle,
  combatantKnockedOutUnconscious,
  battleObjectIsOnGround,
  characterAbilityScores,
  characterEffectiveLoadoutFromOrigin,
  heldItemBattleObjectId,
  admitCharacterBattleResourceForUnit,
  combatantHasActiveDruidWildShape,
  classFeatureSpellFreeCastGrantsForResource,
  characterBattleResourceIsPointPool,
  characterBattleResourceMaxPointsForExecutionFacts,
  characterBattleResourceMaxUsesForExecutionFacts,
  resourceFeatureExecutionFacts,
  scoreModifier,
  type BattleCreatureState,
  type BattleStateInitIssue,
  type BattleRuntimeSession,
  type CombatantId,
  type CharacterBattleResourceOwnership,
  type CharacterBattleResourceState,
  type CharacterBattleResourceExecutionFacts,
  type CharacterBattlePointPoolResourceState,
  type ResourceFeatureAdmission,
  type CharacterBattleClassLevels,
  type CharacterBattleRuntimeContext,
  type CharacterBattleSpellSlotState,
  battleStateInitIssueMessage,
  BATTLE_WITHOUT_AURAS,
  combatantOwnConditions,
  creatureReturnedToTrueForm,
} from "@dnd/battle-runtime";
import {
  CHARACTER_SHEET_KNOCKED_OUT_UNCONSCIOUS,
  characterSheetHitPointMaximum,
  characterSheetPactSlots,
  characterSheetResources,
  characterSheetSpellSlotSourceState,
  characterSheetSpellSlots,
  characterSheetHitPoints,
  characterSheetAfterEquipmentChange,
  characterSheetWithEquipment,
  isCharacterSheetPointPoolResourceUnitId,
  isCharacterSheetUseCountResourceUnitId,
  replaceCharacterSheetSpellSlotSourceState,
  replaceOrdinarySpellSlotExpenditure,
  type CharacterPactSlotExpenditure,
  type CharacterSheetPactSlotState,
  type CharacterSheet,
  type CharacterSheetBookOfShadowsPresence,
  type CharacterSheetPositiveHpUnconscious,
  type CharacterSheetPointPoolResourceUnitId,
  type CharacterSheetResourceExpenditure,
  type CharacterSheetResourceState,
  type CharacterSheetSpellSlotSourceState,
  type CharacterSheetUseCountResourceUnitId,
  type CharacterSheetZeroHpLifecycleInput,
} from "@dnd/character-sheet-runtime";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  CONDITIONS,
  Hp,
  abilityModifier,
  resourceCount,
  type ResourceCount,
  type Condition,
  type SpellSlotLevel,
  type SpellSlotPool,
} from "@dnd/shared/types";
import {
  deathSaveStateFailures,
  deathSaveStateIsDead,
  deathSaveStateIsStable,
  deathSaveStateSuccesses,
} from "@dnd/shared-algebras/death-saves-algebra";
import {
  wornItemChargesLeft,
  wornItemWithChargesLeft,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Result, Match, Option } from "effect";

import {
  CHARACTER_BATTLE_INIT_MAX_HP_EXCEEDS_BUILD_MAX_MESSAGE,
  battleCreatureInitFromCharacterBuild,
  type CharacterBuildCreatureInput,
} from "./battle-creature-init.ts";
import {
  type BattleCreatureInitIssue,
  battleCreatureInitIssueMessage,
} from "./battle-character-build-projection.ts";
import {
  characterSheetBattleHandoffCombatantMissing,
  characterSheetBattleHandoffIssuesFromStateInit,
  characterSheetBattleHandoffIssue,
  characterSheetBattleHandoffIssueFromIssue,
  type CharacterSheetBattleHandoffValidationCheck,
  type CharacterSheetBattleHandoffIssue,
} from "./battle-handoff-issue.ts";
import {
  enterBattleRuntimeRoute,
  projectCharacterSheetToBattleRoute,
  recordCharacterBattleHandoffFactsRoute,
  type CharacterBattleRouteEvent,
} from "./character-battle-route.ts";
import { settleCompanionFromBattle } from "./companion-handoff.ts";
import { settleWeaponDawnUsesFromBattle } from "./weapon-dawn-use-settlement.ts";
import {
  characterBattleInitProjectionFromInit,
  rejectBuildHitPointBattleInitRoute,
  rejectCharacterBattleInitProjectionRoute,
  unsupportedStableRecoveryBattleBoundary,
  type CharacterBattleInitProjection,
  type CharacterBattleInitProjectionIssue,
} from "./character-sheet-battle-init.ts";

function characterBattleHandoffValidationIssue(
  check: CharacterSheetBattleHandoffValidationCheck,
  message: string,
): Result.Result<never, CharacterSheetBattleHandoffIssue> {
  return characterSheetBattleHandoffIssue(
    { handoffReason: "validation", check },
    message,
  );
}

export type CharacterBattleRuntimeIssue =
  | BattleCreatureInitIssue
  | BattleStateInitIssue;

export function characterBattleRuntimeIssueMessage(
  issue: CharacterBattleRuntimeIssue,
): string {
  return issue.tag === "battleCreatureInitIssues"
    ? battleCreatureInitIssueMessage(issue)
    : issue.tag === "battleCreatureInitIssue" ||
        issue.tag === "characterBattleSpellAccessProjectionIssue" ||
        issue.tag === "battleWeaponDefinitionAdmissionIssue"
      ? issue.message
      : battleStateInitIssueMessage(issue);
}

// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.class-feature-use-count-resource
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.monk-uncanny-metabolism-initiative-recovery
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.font-of-magic-sorcery-points-to-spell-slot
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.metamagic-battle-resource-bridge
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.initiative-proficiency-and-swap
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.monk-focus-battle-options
export {
  battleCreatureInitFromCharacterBuild,
  characterBattleInitiativeItemBonus,
  characterBattleInitiativeRollMode,
  characterBattleInitiativeScore,
  characterBattleResourceInitsFromBuild,
  type CharacterBattleInitiativeProficiencyChoice,
  type CharacterBuildCreatureInput,
  type CharacterSheetBattleInit,
  type CharacterBattleAmmunitionStockInput,
  type CharacterSheetBattleInitInput,
} from "./battle-creature-init.ts";
export {
  battleCreatureInitIssue,
  characterBattleInitIssueFactFields,
  characterBattleInitIssueReasonFromFact,
  battleCreatureInitIssueFromLeaves,
  battleCreatureInitIssuesFromMessages,
  battleCreatureInitIssueLeaves,
  battleCreatureInitIssueMessage,
  battleCreatureInitIssues,
  characterBattleWeaponAttackInitProjection,
  characterBuildEquippedWeaponBattleBlockers,
  CHARACTER_WEAPON_ATTACK_SLOTS,
  characterBaseUnarmedStrikeActionOption,
  characterBattleLoadoutFromBuild,
  characterSpellcasting,
  getRequiredUnit,
  type BattleCreatureInitIssue,
  type BattleCreatureInitIssueLeaf,
  type BattleCreatureInitLeafIssue,
  type CharacterBattleInitIssueFact,
  type CharacterBattleInitIssueReason,
  type CharacterBattleSpellAccessProjectionIssue,
  type CharacterBattleRuntimeIssueMessage,
} from "./battle-character-build-projection.ts";
export {
  characterBattleSupportProjection,
  characterFeatureDamageResistances,
  characterBattleWeaponMasterySelections,
  type CharacterBattleSupportProjection,
  type BattleSupportProfileIssue,
} from "./battle-support-profiles.ts";
export type {
  CharacterSheetBattleHandoffFact,
  CharacterSheetBattleHandoffIssue,
  CharacterSheetBattleHandoffValidationCheck,
} from "./battle-handoff-issue.ts";
export {
  admitCharacterSheetCompanionToBattle,
  startBattleWithCompanionRoster,
  type CharacterSheetCompanionBattleAdmissionInput,
  type BattleRosterStartResult,
  type BattleRosterStartIssue,
  type BattleCompanionRosterOwner,
  type BattleCompanionRosterRequest,
} from "./companion-handoff.ts";
export {
  CHARACTER_BATTLE_ENCOUNTER_COMPOSITION_ROUTE_ACTIONS,
  CHARACTER_BATTLE_INIT_PROJECTION_ROUTE_ACTIONS,
  CHARACTER_BATTLE_SETTLEMENT_ROUTE_ACTIONS,
  CHARACTER_SESSION_SHEET_DERIVED_BATTLE_ACTS_ROUTE_ACTIONS,
  CHARACTER_BATTLE_ROUTE_COMPOSITION_FACTS,
  CHARACTER_BATTLE_ROUTE_FILLS,
  CHARACTER_BATTLE_ROUTE_HANDOFF_FACTS,
  CHARACTER_BATTLE_ROUTE_HOLES,
  CHARACTER_BATTLE_ROUTE_OWNERS,
  CHARACTER_BATTLE_ROUTE_SUBJECTS,
  appendCharacterBattleFeatureResourceHandoffRoute,
  characterBattleSettlementRouteStep,
  characterBattleEncounterCompositionRoute,
  characterBattleEncounterCompositionRouteStep,
  characterBattleInitProjectionRouteAfter,
  characterBattleInitProjectionRouteStep,
  characterSessionSheetDerivedBattleActsRouteStep,
  composeBattleEncounterRoute,
  enterBattleRuntimeRoute,
  initialCharacterBattleFeatureResourceHandoffRoute,
  initialCharacterBattleEncounterCompositionRoute,
  initialCharacterBattleInitProjectionRoute,
  initialCharacterBattleSettlementRoute,
  initialCharacterSessionSheetDerivedBattleActsRoute,
  projectCharacterSheetToBattleRoute,
  recordCharacterBattleHandoffFactsRoute,
  rejectCharacterBattleHandoffRoute,
  settleBattleToCharacterSheetRoute,
  type CharacterBattleEncounterCompositionRouteAction,
  type CharacterBattleInitProjectionRouteAction,
  type CharacterBattleRouteCompositionFact,
  type CharacterBattleRouteEvent,
  type CharacterBattleRouteFill,
  type CharacterBattleRouteHandoffFact,
  type CharacterBattleRouteHole,
  type CharacterBattleRouteOwner,
  type CharacterBattleRouteSubject,
  type CharacterBattleFeatureResourceRouteObservation,
  type CharacterBattleSettlementRouteAction,
  type CharacterSessionSheetDerivedBattleActsRouteAction,
} from "./character-battle-route.ts";
export { type CharacterBattleOriginFeatSelectedReferenceProjection } from "./origin-feat-selected-reference-projection.ts";

export {
  composeBattleRoster,
  type BattleRosterAdmission,
  type BattleRosterCharacterCombatant,
  type BattleRosterCharacterSource,
  type BattleRosterComposition,
  type BattleRosterEntries,
  type BattleRosterEntry,
  type BattleRosterIssue,
  type BattleRosterStatBlockCombatant,
  type BattleRosterStatBlockSource,
} from "./battle-roster-composition.ts";
export {
  characterSheetBattleInit,
  characterSheetBattleInitWithRoute,
  type CharacterBattleInitProjection,
  type CharacterBattleInitProjectionIssue,
} from "./character-sheet-battle-init.ts";

type CharacterBattleCreatureState = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >;
};

function isCharacterBattleCreatureState(
  combatant: BattleCreatureState,
): combatant is CharacterBattleCreatureState {
  return combatant.origin.kind === "character";
}

export function battleCreatureInitFromCharacterBuildWithRoute(
  input: CharacterBuildCreatureInput & {
    readonly unitLibrary: UnitCatalog;
  },
): Result.Result<
  CharacterBattleInitProjection,
  CharacterBattleInitProjectionIssue
> {
  const init = battleCreatureInitFromCharacterBuild(input);
  if (Result.isFailure(init)) {
    return Result.fail({
      ...init.failure,
      routeEvents: characterBuildInitIssueRoute(init.failure),
    });
  }
  return characterBattleInitProjectionFromInit(init.success, [
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleBuildProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "sheetToBattleInit",
      facts: ["buildHitPointMaximumInput"],
      owner: "characterBattleBuildProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleInitProjection",
    }),
  ]);
}

function characterBuildInitIssueRoute(
  issue: BattleCreatureInitIssue,
): readonly CharacterBattleRouteEvent[] {
  return issue.message ===
    CHARACTER_BATTLE_INIT_MAX_HP_EXCEEDS_BUILD_MAX_MESSAGE
    ? rejectBuildHitPointBattleInitRoute()
    : rejectCharacterBattleInitProjectionRoute();
}

function characterSheetWithBattleAttunement<History extends BattleSheetHistory>(
  sheet: CharacterSheet<History>,
  combatant: CharacterBattleCreatureState,
  unitLibrary: UnitCatalog,
) {
  if (combatant.origin.attunement?.kind !== "ended")
    return Result.succeed(sheet);
  const { attunements: _ended, ...equipment } = sheet.build.equipment;
  return characterSheetAfterEquipmentChange({ sheet, unitLibrary, equipment });
}

export function settleCharacterSheetFromBattle<
  History extends BattleSheetHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  /**
   * The nominal battle session carries the only valid state/context pairing.
   * Settlement is also used when removing a character from an active roster,
   * so the session is not required to be in a separate terminal state.
   */
  readonly battleSession: BattleRuntimeSession;
  readonly combatantId: CombatantId;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog?: StatBlockCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetBattleHandoffIssue> {
  const state = input.battleSession.state;
  const creature = state.combatants.get(input.combatantId);
  if (creature === undefined) {
    return characterSheetBattleHandoffCombatantMissing(input.combatantId);
  }
  // A form that a spell gave it ends with the battle.
  const combatant = creatureReturnedToTrueForm(creature);
  if (!isCharacterBattleCreatureState(combatant)) {
    return characterBattleHandoffValidationIssue(
      "combatantNotCharacter",
      "Battle handoff combatant is not a character.",
    );
  }
  const runtimeContext = input.battleSession.context.characters.get(
    combatant.combatantId,
  );
  if (runtimeContext === undefined) {
    return characterBattleHandoffValidationIssue(
      "runtimeContextMissing",
      "Battle handoff character has no authored runtime ownership context.",
    );
  }
  const settledCharacter = Result.flatMap(
    characterSheetWithBattleAttunement(
      input.sheet,
      combatant,
      input.unitLibrary,
    ),
    (sheet) =>
      settleBattleCombatantIntoCharacterSheet({
        ...input,
        sheet,
        combatant,
        runtimeContext,
      }),
  );
  if (Result.isFailure(settledCharacter)) return settledCharacter;
  const settledItems = Result.flatMap(
    settleHeldItemFromBattle({
      sheet: settledCharacter.success,
      state,
      combatant,
      unitLibrary: input.unitLibrary,
    }),
    (sheet) =>
      settleWornItemsFromBattle({
        sheet,
        state,
        combatant,
        unitLibrary: input.unitLibrary,
      }),
  ).pipe(
    Result.flatMap((sheet) =>
      settleWeaponDawnUsesFromBattle({ sheet, combatant }),
    ),
  );
  if (Result.isFailure(settledItems)) return settledItems;
  return settleCompanionFromBattle({
    sheet: settledItems.success,
    state,
    ownerCombatantId: combatant.combatantId,
    unitLibrary: input.unitLibrary,
    ...(runtimeContext.retainedCompanionSelection === undefined
      ? {}
      : {
          retainedCompanionSelection: runtimeContext.retainedCompanionSelection,
        }),
    ...(input.statBlockCatalog === undefined
      ? {}
      : { statBlockCatalog: input.statBlockCatalog }),
  });
}

export function validateCharacterBattleHeldItemOwnership(input: {
  readonly openingHeld: CharacterSheet<BattleSheetHistory>["build"]["equipment"]["loadout"]["heldItem"];
  readonly battleHeld: CharacterBattleCreatureState["origin"]["selectedLoadout"]["heldItem"];
}): Result.Result<void, CharacterSheetBattleHandoffIssue> {
  if (
    input.battleHeld?.instanceId !== input.openingHeld?.instanceId ||
    input.battleHeld?.hand !== input.openingHeld?.hand
  ) {
    return characterBattleHandoffValidationIssue(
      "heldItemOwnershipMismatch",
      "Battle held item does not match the Character Sheet loadout.",
    );
  }
  return Result.succeed(undefined);
}

function settleHeldItemFromBattle<History extends BattleSheetHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly state: BattleRuntimeSession["state"];
  readonly combatant: CharacterBattleCreatureState;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetBattleHandoffIssue> {
  const { sheet, combatant, state, unitLibrary } = input;
  const source = Result.flatMap(
    validateCharacterBattleHeldItem({
      origin: combatant.origin,
      equipment: sheet.build.equipment,
      unitLibrary,
    }),
    heldItemSettlement,
  );
  if (Result.isFailure(source)) return Result.fail(source.failure);
  if (source.success === undefined) return Result.succeed(sheet);
  const { copy, disposition } = source.success;
  const equipment = sheet.build.equipment;
  const objectId = heldItemBattleObjectId(
    combatant.origin.execution.scopeRef,
    copy.instanceId,
  );
  const removed = heldItemLeavesInventory(disposition);
  if (removed && state.objectCustody.get(combatant.combatantId)?.has(objectId))
    return characterBattleHandoffValidationIssue(
      "heldItemOwnershipMismatch",
      heldItemCustodyMismatchMessage(disposition),
    );
  const clearHand =
    removed || battleObjectIsOnGround(state, combatant.combatantId, objectId);
  const { heldItem: _held, ...withoutHeld } = equipment.loadout;
  const updated = {
    ...settledOwnedEquipment(equipment, copy, disposition),
    loadout: clearHand ? withoutHeld : equipment.loadout,
  };
  const checked = validateRetainedCharacterEquipment({
    build: sheet.build,
    equipment: updated,
    unitLibrary,
  });
  return Result.match(checked, {
    onFailure: (issue) =>
      characterBattleHandoffValidationIssue(
        "heldItemLoadoutInvalid",
        characterBuildEquipmentIssueMessage(issue.causes[0]),
      ),
    onSuccess: () => {
      return Result.succeed(characterSheetWithEquipment(sheet, updated));
    },
  });
}

/**
 * The items worn in the battle must be the ones its opening Sheet wears, with
 * the benefits their records give, and no more charges to throw than they
 * opened with. The battle keeps the Attunement it started with; the Sheet's may
 * have changed since.
 */
export function validateCharacterBattleWornItems(input: {
  readonly origin: CharacterBattleCreatureState["origin"];
  readonly equipment: CharacterBuildEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<void, CharacterSheetBattleHandoffIssue> {
  const { origin, equipment, unitLibrary } = input;
  const bindings = (items: readonly WornItem[]) =>
    canonicalStructuralKey(
      items.map((item) => {
        const { instanceId, unitId, benefits } = wornItemWithChargesLeft(
          item,
          resourceCount(0),
        );
        return { instanceId, unitId, benefits };
      }),
    );
  const opening = characterBuildWornItems({ equipment, unitLibrary });
  const worn = origin.selectedLoadout.wornItems ?? [];
  return Result.isSuccess(opening) &&
    bindings(opening.success) === bindings(worn) &&
    !worn.some((item, index) => {
      const opened = opening.success[index];
      return (
        opened !== undefined &&
        (wornItemChargesLeft(item) ?? 0) > (wornItemChargesLeft(opened) ?? 0)
      );
    })
    ? Result.succeed(undefined)
    : characterBattleHandoffValidationIssue(
        "wornItemOwnershipMismatch",
        "Battle worn items do not match the Character Sheet loadout.",
      );
}

/** The owned copies, without the charges that the battle threw off worn items. */
function ownedAfterThrownCharges(
  { owned }: CharacterBuildEquipment,
  wornInBattle: readonly WornItem[],
): CharacterBuildEquipment["owned"] {
  return owned.map((item) => {
    if (item.kind !== "itemInstance") return item;
    const worn = wornInBattle.find(
      ({ instanceId }) => instanceId === item.instanceId,
    );
    const remaining = worn && wornItemChargesLeft(worn);
    return remaining === undefined ? item : { ...item, remaining };
  });
}

/**
 * An item that fell to the ground in the battle is still owned, not worn, with
 * the charges it has left. A character the battle killed is no longer attuned
 * to anything.
 */
function settleWornItemsFromBattle<History extends BattleSheetHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly state: BattleRuntimeSession["state"];
  readonly combatant: CharacterBattleCreatureState;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetBattleHandoffIssue> {
  const { sheet, state, combatant, unitLibrary } = input;
  const { origin, combatantId } = combatant;
  const { equipment } = sheet.build;
  return Result.flatMap(
    validateCharacterBattleWornItems({ origin, equipment, unitLibrary }),
    () => {
      const { wornItems: _opening, ...loadout } = equipment.loadout;
      const [first, ...rest] = (
        characterEffectiveLoadoutFromOrigin(state, combatantId, origin)
          .wornItems ?? []
      ).map(({ instanceId }) => instanceId);
      return characterSheetAfterEquipmentChange({
        sheet,
        unitLibrary,
        equipment: {
          ...equipment,
          owned: ownedAfterThrownCharges(
            equipment,
            origin.selectedLoadout.wornItems ?? [],
          ),
          loadout:
            first === undefined
              ? loadout
              : { ...loadout, wornItems: [first, ...rest] },
        },
      });
    },
  );
}

type HeldItemChargePool = NonNullable<
  CharacterBattleCreatureState["origin"]["heldItemChargePool"]
>;
/** The sheet's copy of the item in hand, and what the battle has done to it. */
type HeldItemInBattle = {
  readonly copy: Extract<
    CharacterBuildEquipment["owned"][number],
    { kind: "itemInstance" }
  >;
  readonly disposition:
    | HeldItemChargePool["disposition"]
    | NonNullable<
        CharacterBattleCreatureState["origin"]["heldConsumable"]
      >["disposition"];
};
type HeldItemSettlement = {
  readonly copy: HeldItemInBattle["copy"];
  readonly disposition: Exclude<
    HeldItemInBattle["disposition"],
    { readonly kind: "lastChargeSpent" }
  >;
};

/** An item that still owes its last-charge roll can't leave the battle. */
function heldItemSettlement(
  held: HeldItemInBattle | undefined,
): Result.Result<
  HeldItemSettlement | undefined,
  CharacterSheetBattleHandoffIssue
> {
  if (held === undefined) return Result.succeed(undefined);
  const { copy, disposition } = held;
  return disposition.kind === "lastChargeSpent"
    ? characterBattleHandoffValidationIssue(
        "activeBattleLocalState",
        "Battle handoff is blocked until the held item's last-charge destruction roll is made.",
      )
    : Result.succeed({ copy, disposition });
}

function heldItemCustodyMismatchMessage(
  disposition: HeldItemSettlement["disposition"],
): string {
  return disposition.kind === "consumed"
    ? "A consumed held item also has Battle object custody."
    : "A destroyed held item also has Battle object custody.";
}

function heldItemLeavesInventory({
  kind,
}: HeldItemSettlement["disposition"]): boolean {
  return kind === "destroyed" || kind === "consumed";
}

/** The owned items after the battle; an item that is gone takes its Attunement along. */
function settledOwnedEquipment(
  equipment: CharacterBuildEquipment,
  copy: HeldItemSettlement["copy"],
  disposition: HeldItemSettlement["disposition"],
): CharacterBuildEquipment {
  const { owned } = equipment;
  return Match.value(disposition).pipe(
    Match.whenOr({ kind: "destroyed" }, { kind: "consumed" }, () => ({
      ...equipmentWithoutAttunement(equipment, {
        kind: "itemInstance",
        instanceId: copy.instanceId,
      }),
      owned: owned.filter((item) => item !== copy),
    })),
    Match.when({ kind: "intact" }, () => equipment),
    Match.when({ kind: "live" }, ({ remaining }) => ({
      ...equipment,
      owned: owned.map((item) =>
        item === copy ? { ...copy, remaining } : item,
      ),
    })),
    Match.exhaustive,
  );
}

function selectedOwnedCopy(
  equipment: CharacterBuildEquipment,
  instanceId: HeldItemInBattle["copy"]["instanceId"],
) {
  const copies = equipment.owned.filter(
    (item) => item.kind === "itemInstance" && item.instanceId === instanceId,
  );
  const copy = copies[0];
  return copies.length === 1 && copy?.kind === "itemInstance"
    ? copy
    : undefined;
}

/**
 * The item in hand must be the one its opening Sheet holds, in a state that the
 * battle can have brought that copy to. The battle may still be going on, so
 * the item may owe its last-charge roll; settling it is what waits for the roll.
 */
export function validateCharacterBattleHeldItem(input: {
  readonly origin: CharacterBattleCreatureState["origin"];
  readonly equipment: CharacterBuildEquipment;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  HeldItemInBattle | undefined,
  CharacterSheetBattleHandoffIssue
> {
  const { origin, equipment, unitLibrary } = input;
  const held = origin.selectedLoadout.heldItem;
  const ownership = validateCharacterBattleHeldItemOwnership({
    openingHeld: equipment.loadout.heldItem,
    battleHeld: held,
  });
  if (Result.isFailure(ownership)) return Result.fail(ownership.failure);
  const invalid = () =>
    characterBattleHandoffValidationIssue(
      "heldItemOwnershipMismatch",
      origin.heldConsumable === undefined
        ? "Battle held item charge pool does not match the opening owned item instance."
        : "Battle held consumable does not match the opening owned item instance.",
    );
  if (held === undefined)
    return origin.heldItemChargePool === undefined &&
      origin.heldConsumable === undefined
      ? Result.succeed(undefined)
      : invalid();
  const copy = selectedOwnedCopy(equipment, held.instanceId);
  if (copy === undefined) return invalid();
  const disposition = heldItemDispositionFromOpeningCopy(
    copy,
    origin,
    unitLibrary,
  );
  return disposition === undefined
    ? invalid()
    : Result.succeed({ copy, disposition });
}

function heldItemDispositionFromOpeningCopy(
  copy: HeldItemInBattle["copy"],
  origin: CharacterBattleCreatureState["origin"],
  unitLibrary: UnitCatalog,
): HeldItemInBattle["disposition"] | undefined {
  const { heldItemChargePool, heldConsumable } = origin;
  if (heldConsumable === undefined)
    return heldItemChargePool === undefined
      ? undefined
      : chargeDispositionOfCopy(copy, heldItemChargePool, unitLibrary);
  if (heldItemChargePool !== undefined) return undefined;
  const { disposition, ...binding } = heldConsumable;
  const admitted = ownedConsumableForBattle(copy, unitLibrary);
  return admitted !== undefined &&
    ownedConsumableIsIntact(copy) &&
    canonicalStructuralKey(admitted) === canonicalStructuralKey(binding)
    ? disposition
    : undefined;
}

function ownedConsumableForBattle(
  { definitionId, damageType }: HeldItemInBattle["copy"],
  unitLibrary: UnitCatalog,
) {
  return unitLibrary.getUnit(definitionId).pipe(
    Option.flatMap((unit) =>
      Option.fromUndefinedOr(ownedConsumableDefinition(unit)),
    ),
    Option.flatMap((definition) =>
      Result.getSuccess(
        admitHeldConsumable({ ...definition, damageType }, unitLibrary),
      ),
    ),
    Option.getOrUndefined,
  );
}

/** What became of the pool, or undefined if this copy can't have become it. */
function chargeDispositionOfCopy(
  copy: HeldItemInBattle["copy"],
  pool: HeldItemChargePool,
  unitLibrary: UnitCatalog,
): HeldItemChargePool["disposition"] | undefined {
  const admitted = Option.getOrUndefined(
    Option.map(
      unitLibrary.getUnit(copy.definitionId),
      ownedItemChargePoolDefinition,
    ),
  );
  const { disposition, ...binding } = pool;
  // The battle keeps the Attunement it started with; the sheet's may have
  // changed since, and the copy in hand is still the same one.
  const { unattuned: _unattuned, ...boundPool } = {
    unattuned: undefined,
    ...binding,
  };
  if (
    admitted === undefined ||
    copy.definitionId !== pool.definitionId ||
    copy.remaining > admitted.mechanics.pool.cap.uses ||
    canonicalStructuralKey(admitted) !== canonicalStructuralKey(boundPool)
  )
    return undefined;
  return chargeDispositionIsReachable(admitted.mechanics, disposition, copy)
    ? disposition
    : undefined;
}

/** Whether spending this copy's charges can have left it like this. */
function chargeDispositionIsReachable(
  mechanics: HeldItemChargePool["mechanics"],
  disposition: HeldItemChargePool["disposition"],
  copy: HeldItemInBattle["copy"],
): boolean {
  if (disposition.kind === "live")
    return disposition.remaining <= copy.remaining;
  if (!("activationId" in disposition))
    return (
      mechanics.family === "spellcasting_charge_pool" && copy.remaining > 0
    );
  return (
    mechanics.family === "shared_charge_pool" &&
    disposition.preSpendRemaining <= copy.remaining &&
    mechanics.activations.some(
      (activation) =>
        activation.activationId === disposition.activationId &&
        activation.chargeCost === disposition.preSpendRemaining,
    )
  );
}

function validateBattleCombatantForCharacterSheet(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: CharacterBattleCreatureState;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<Hp, CharacterSheetBattleHandoffIssue> {
  if (input.combatant.origin.characterId !== input.sheet.characterId) {
    return characterBattleHandoffValidationIssue(
      "characterIdentityMismatch",
      "Battle handoff character identity does not match Character Sheet.",
    );
  }
  const hitPointMaximum = characterSheetHitPointMaximum({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(hitPointMaximum)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(hitPointMaximum.failure),
    );
  }
  if (input.combatant.maxHp !== hitPointMaximum.success) {
    return characterBattleHandoffValidationIssue(
      "maximumHitPointMismatch",
      "Battle handoff maximum HP does not match Character Sheet.",
    );
  }
  if (input.combatant.hp > hitPointMaximum.success) {
    return characterBattleHandoffValidationIssue(
      "currentHitPointsExceedMaximum",
      "Battle handoff current HP exceeds Character Sheet maximum HP.",
    );
  }
  if (combatantHasActiveDruidWildShape(BATTLE_WITHOUT_AURAS, input.combatant)) {
    return characterBattleHandoffValidationIssue(
      "activeDruidWildShape",
      "Battle handoff while Wild Shape is active is blocked; dismiss or resolve reversion before Character Sheet handoff.",
    );
  }
  if (combatantHasActiveBattleLocalState(input.combatant)) {
    return characterBattleHandoffValidationIssue(
      "activeBattleLocalState",
      "Battle handoff while active battle effects or Concentration are present is blocked; end or resolve battle-local effects before Character Sheet handoff.",
    );
  }
  return Result.succeed(hitPointMaximum.success);
}

function settleBattleCombatantIntoCharacterSheet<
  History extends BattleSheetHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly combatant: CharacterBattleCreatureState;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog?: StatBlockCatalog;
  readonly runtimeContext: CharacterBattleRuntimeContext;
}): Result.Result<CharacterSheet<History>, CharacterSheetBattleHandoffIssue> {
  const validatedHitPointMaximum = validateBattleCombatantForCharacterSheet({
    sheet: input.sheet,
    combatant: input.combatant,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(validatedHitPointMaximum)) {
    return Result.fail(validatedHitPointMaximum.failure);
  }

  const zeroHpLifecycle =
    input.combatant.hp === 0
      ? characterZeroHpLifecycleFromBattle(input)
      : undefined;
  if (zeroHpLifecycle !== undefined && Result.isFailure(zeroHpLifecycle)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(zeroHpLifecycle.failure),
    );
  }
  const knockedOut = combatantKnockedOutUnconscious(input.combatant);
  if (Result.isFailure(knockedOut)) {
    const [firstIssue] = characterSheetBattleHandoffIssuesFromStateInit(
      knockedOut.failure,
    );
    return Result.fail(firstIssue);
  }
  const resourceExpenditures = characterResourceExpendituresFromBattle(input);
  if (Result.isFailure(resourceExpenditures)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(resourceExpenditures.failure),
    );
  }
  const bookOfShadowsPresence = bookOfShadowsPresenceFromBattle(input);
  const spellSlotState = characterSheetSpellSlotSourceStateFromBattle(input);
  if (Result.isFailure(spellSlotState)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(spellSlotState.failure),
    );
  }
  const pactSlotExpenditure =
    characterSheetPactSlotExpenditureFromBattle(input);
  if (Result.isFailure(pactSlotExpenditure)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(pactSlotExpenditure.failure),
    );
  }

  const hitPoints = characterSheetHitPoints({
    currentHp: input.combatant.hp,
    tempHp: input.combatant.tempHp,
    ...(knockedOut.success === null
      ? {}
      : {
          positiveHpUnconscious:
            characterSheetPositiveHpUnconsciousFromBattle(),
        }),
    ...(input.combatant.hp === 0 && zeroHpLifecycle !== undefined
      ? { zeroHpLifecycle: zeroHpLifecycle.success }
      : {}),
  });
  if (Result.isFailure(hitPoints)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(hitPoints.failure),
    );
  }
  const sheet: CharacterSheet<History> = {
    ...input.sheet,
    // A drain in battle lowers the maximum until the sheet restores it (a
    // Long Rest's "If your Hit Point maximum was reduced, it returns to
    // normal"). A drain can eat into a battle increase (Aid) beyond the
    // sheet's maximum; once that increase ends the creature is dead, and the
    // sheet keeps only what its own maximum held.
    hitPointMaximumReduction: Hp(
      Number(input.sheet.hitPointMaximumReduction) +
        Math.min(
          Number(input.combatant.hitPointMaximumReduction),
          Number(input.combatant.maxHp),
        ),
    ),
    hitPoints: hitPoints.success,
    exhaustionLevel: input.combatant.exhaustionLevel,
    conditions: characterSheetConditionsFromBattle(input.combatant),
    resourceExpenditures: resourceExpenditures.success,
    heroicInspiration: input.combatant.origin.heroicInspiration,
  };
  const settled =
    sheet.spellSlotExpenditures === undefined
      ? sheet
      : {
          ...sheet,
          bookOfShadowsPresence,
          pactSlotExpenditure:
            pactSlotExpenditure.success?.expended === resourceCount(0)
              ? undefined
              : pactSlotExpenditure.success,
        };
  if (spellSlotState.success === undefined) return Result.succeed(settled);
  const replaced = replaceCharacterSheetSpellSlotSourceState({
    sheet: settled,
    unitLibrary: input.unitLibrary,
    spellSlotState: spellSlotState.success,
  });
  return Result.isFailure(replaced)
    ? Result.fail(characterSheetBattleHandoffIssueFromIssue(replaced.failure))
    : Result.succeed(replaced.success);
}

function characterSheetSpellSlotSourceStateFromBattle(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: CharacterBattleCreatureState;
}): Result.Result<
  CharacterSheetSpellSlotSourceState | undefined,
  CharacterSheetBattleHandoffIssue
> {
  const battleSpellcasting = input.combatant.origin.spellcasting;
  if (battleSpellcasting === undefined) {
    return Result.succeed(undefined);
  }
  const battleSpellSlots = battleSpellSlotsFromPool(
    battleSpellcasting.spellSlots,
    "spellcasting",
  );
  const sheetSpellSlots = characterSheetSpellSlots(input.sheet);
  const sheetSlotState = characterSheetSpellSlotSourceState(input.sheet);
  if (sheetSpellSlots === undefined || sheetSlotState === undefined) {
    return battleSpellSlots.length === 0
      ? Result.succeed(undefined)
      : characterBattleHandoffValidationIssue(
          "spellSlotStateMissing",
          "Battle handoff Spell Slot state requires Character Sheet Spell Slot state.",
        );
  }

  const battleLevels = new Set<number>();
  for (const battleSlot of battleSpellSlots) {
    if (battleLevels.has(battleSlot.spellLevel)) {
      return characterBattleHandoffValidationIssue(
        "duplicateBattleSpellSlotLevel",
        "Battle handoff Spell Slot state must not duplicate spell levels.",
      );
    }
    battleLevels.add(battleSlot.spellLevel);
    if (battleSlot.expended > battleSlot.count) {
      return characterBattleHandoffValidationIssue(
        "battleSpellSlotExpenditureExceedsCount",
        "Battle handoff Spell Slot expenditure must not exceed its count.",
      );
    }
  }

  let ordinarySpellSlotExpenditures =
    sheetSlotState.ordinarySpellSlotExpenditures;
  let createdSpellSlots = sheetSlotState.createdSpellSlots;
  for (const sheetSlot of sheetSpellSlots) {
    const battleSlot = battleSpellSlots.find(
      (candidate) => candidate.spellLevel === sheetSlot.spellLevel,
    );
    if (battleSlot === undefined || battleSlot.count !== sheetSlot.count) {
      return characterBattleHandoffValidationIssue(
        "battleSpellSlotCapacityMismatch",
        "Battle handoff Spell Slot capacity must match Character Sheet Spell Slot capacity.",
      );
    }
    if (battleSlot.expended < sheetSlot.expended) {
      return characterBattleHandoffValidationIssue(
        "battleSpellSlotExpenditureRegressed",
        "Battle handoff Spell Slot expenditure cannot be lower than the pre-battle Character Sheet expenditure.",
      );
    }
    const delta = resourceCount(battleSlot.expended - sheetSlot.expended);
    if (delta === 0) continue;

    const sourceSpend = spellSlotSourceSpendForBattleDelta({
      spellLevel: sheetSlot.spellLevel,
      delta,
      totalCount: sheetSlot.count,
      ordinarySpellSlotExpenditures,
      createdSpellSlots,
    });
    if (Result.isFailure(sourceSpend)) return Result.fail(sourceSpend.failure);
    ordinarySpellSlotExpenditures =
      sourceSpend.success.ordinarySpellSlotExpenditures;
    createdSpellSlots = sourceSpend.success.createdSpellSlots;
  }

  for (const battleSlot of battleSpellSlots) {
    if (
      !sheetSpellSlots.some(
        (sheetSlot) => sheetSlot.spellLevel === battleSlot.spellLevel,
      )
    ) {
      return characterBattleHandoffValidationIssue(
        "battleSpellSlotLevelMismatch",
        "Battle handoff Spell Slot state must match Character Sheet Spell Slot levels.",
      );
    }
  }

  return Result.succeed({
    ordinarySpellSlotExpenditures,
    createdSpellSlots,
  });
}

function spellSlotSourceSpendForBattleDelta(input: {
  readonly spellLevel: SpellSlotLevel;
  readonly delta: ResourceCount;
  readonly totalCount: ResourceCount;
  readonly ordinarySpellSlotExpenditures: CharacterSheetSpellSlotSourceState["ordinarySpellSlotExpenditures"];
  readonly createdSpellSlots: CharacterSheetSpellSlotSourceState["createdSpellSlots"];
}): Result.Result<
  CharacterSheetSpellSlotSourceState,
  CharacterSheetBattleHandoffIssue
> {
  const ordinaryExpenditure = input.ordinarySpellSlotExpenditures.find(
    (slot) => slot.spellLevel === input.spellLevel,
  );
  const createdSlot = input.createdSpellSlots.find(
    (slot) => slot.spellLevel === input.spellLevel,
  );
  const createdCount = createdSlot?.count ?? resourceCount(0);
  const ordinaryCount = resourceCount(input.totalCount - createdCount);
  const ordinaryExpended = ordinaryExpenditure?.expended ?? resourceCount(0);
  const createdExpended = createdSlot?.expended ?? resourceCount(0);
  const ordinaryAvailable = ordinaryCount - ordinaryExpended;
  const createdAvailable = createdCount - createdExpended;
  const minimumCreatedSpend = Math.max(0, input.delta - ordinaryAvailable);
  if (minimumCreatedSpend > createdAvailable) {
    return characterBattleHandoffValidationIssue(
      "battleSpellSlotExpenditureExceedsAvailable",
      "Battle handoff Spell Slot expenditure exceeds available Character Sheet Spell Slots.",
    );
  }
  // Slots of one level are alike in a battle, so the ordinary ones go first: a
  // rest can give those back, but not a created one (ASSUMPTIONS.md A183).
  const createdSpend = resourceCount(minimumCreatedSpend);
  const ordinarySpend = resourceCount(input.delta - createdSpend);
  return Result.succeed({
    ordinarySpellSlotExpenditures:
      ordinarySpend === 0
        ? input.ordinarySpellSlotExpenditures
        : replaceOrdinarySpellSlotExpenditure({
            expenditures: input.ordinarySpellSlotExpenditures,
            spellLevel: input.spellLevel,
            expended: resourceCount(ordinaryExpended + ordinarySpend),
          }),
    createdSpellSlots:
      createdSpend === 0
        ? input.createdSpellSlots
        : input.createdSpellSlots.map((slot) =>
            slot.spellLevel === input.spellLevel
              ? {
                  ...slot,
                  expended: resourceCount(slot.expended + createdSpend),
                }
              : slot,
          ),
  });
}

function characterResourceExpendituresFromBattle(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: CharacterBattleCreatureState;
  readonly unitLibrary: UnitCatalog;
  readonly runtimeContext: CharacterBattleRuntimeContext;
}): Result.Result<
  readonly CharacterSheetResourceExpenditure[],
  CharacterSheetBattleHandoffIssue
> {
  const sheetResources = characterSheetResources(
    input.sheet,
    input.unitLibrary,
  );
  if (Result.isFailure(sheetResources)) {
    return Result.fail(
      characterSheetBattleHandoffIssueFromIssue(sheetResources.failure),
    );
  }
  const origin = input.combatant.origin;
  const ownedBattleResources = characterBattleResourcesWithOwnership({
    resources: origin.resources,
    ownership: input.runtimeContext.resourceOwnership,
  });
  if (Result.isFailure(ownedBattleResources)) {
    return Result.fail(ownedBattleResources.failure);
  }
  const battleResources = ownedBattleResources.success;
  const classOwnership = validateCharacterBattleResourceClassOwnership({
    resources: battleResources,
    classLevels: origin.classLevels,
  });
  if (Result.isFailure(classOwnership)) {
    return Result.fail(classOwnership.failure);
  }
  const wildShapeResource =
    druidWildShapeBattleResourceProjection(battleResources);
  if (Result.isFailure(wildShapeResource)) {
    return Result.fail(wildShapeResource.failure);
  }
  const battleOwnedResources = characterBattleResourceUnitIds({
    resources: battleResources,
    wildShapeResource: wildShapeResource.success,
  });
  const nextExpenditures = input.sheet.resourceExpenditures.filter(
    (expenditure) =>
      retainedCharacterSheetResourceExpenditure(
        expenditure,
        battleOwnedResources,
      ),
  );
  const druidWildShapeExpenditure = druidWildShapeResourceExpenditureFromBattle(
    {
      combatant: input.combatant,
      sheetResources: sheetResources.success,
      wildShapeResource: wildShapeResource.success,
    },
  );
  if (Result.isFailure(druidWildShapeExpenditure)) {
    return Result.fail(druidWildShapeExpenditure.failure);
  }
  const battleExpenditures = characterSheetResourceExpendituresByKindFromBattle(
    {
      resources: battleResources,
      classLevels: input.combatant.origin.classLevels,
      abilityScores: characterAbilityScores(input.combatant.origin),
      sheetResources: sheetResources.success,
    },
  );
  if (Result.isFailure(battleExpenditures)) {
    return Result.fail(battleExpenditures.failure);
  }
  return Result.succeed([
    ...nextExpenditures,
    ...battleExpenditures.success.freeCastExpenditures,
    ...battleExpenditures.success.useCountExpenditures,
    ...battleExpenditures.success.pointPoolExpenditures,
    ...battleExpenditures.success.healingPoolExpenditures,
    ...characterSheetResourceExpenditureArray(
      druidWildShapeExpenditure.success,
    ),
  ]);
}

type CharacterSheetBattleResourceExpenditure = Extract<
  CharacterSheetResourceExpenditure,
  {
    readonly tag:
      | "spellAccessFreeCast"
      | "useCountResource"
      | "pointPoolResource"
      | "layOnHandsHealingPool";
  }
>;

type CharacterSheetBattleFreeCastExpenditure = Extract<
  CharacterSheetBattleResourceExpenditure,
  { readonly tag: "spellAccessFreeCast" }
>;

type CharacterSheetBattleUseCountExpenditure = Extract<
  CharacterSheetBattleResourceExpenditure,
  { readonly tag: "useCountResource" }
>;

type CharacterSheetBattlePointPoolExpenditure = Extract<
  CharacterSheetBattleResourceExpenditure,
  { readonly tag: "pointPoolResource" }
>;

type CharacterSheetBattleHealingPoolExpenditure = Extract<
  CharacterSheetBattleResourceExpenditure,
  { readonly tag: "layOnHandsHealingPool" }
>;

function characterSheetResourceExpendituresByKindFromBattle(input: {
  readonly resources: readonly OwnedCharacterBattleResource[];
  readonly classLevels: CharacterBattleClassLevels;
  readonly abilityScores: CharacterBattleCreatureState["origin"]["d20Statistics"]["abilityScores"];
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  {
    readonly freeCastExpenditures: readonly CharacterSheetBattleFreeCastExpenditure[];
    readonly useCountExpenditures: readonly CharacterSheetBattleUseCountExpenditure[];
    readonly pointPoolExpenditures: readonly CharacterSheetBattlePointPoolExpenditure[];
    readonly healingPoolExpenditures: readonly CharacterSheetBattleHealingPoolExpenditure[];
  },
  CharacterSheetBattleHandoffIssue
> {
  const freeCastExpenditures: CharacterSheetBattleFreeCastExpenditure[] = [];
  const useCountExpenditures: CharacterSheetBattleUseCountExpenditure[] = [];
  const pointPoolExpenditures: CharacterSheetBattlePointPoolExpenditure[] = [];
  const healingPoolExpenditures: CharacterSheetBattleHealingPoolExpenditure[] =
    [];
  for (const resource of input.resources) {
    const expenditure = characterSheetResourceExpenditureFromBattle({
      resource,
      classLevels: input.classLevels,
      abilityScores: input.abilityScores,
      sheetResources: input.sheetResources,
    });
    if (Result.isFailure(expenditure)) {
      return Result.fail(expenditure.failure);
    }
    if (expenditure.success === null) continue;
    Match.value(expenditure.success).pipe(
      Match.discriminatorsExhaustive("tag")({
        spellAccessFreeCast: (value) => freeCastExpenditures.push(value),
        useCountResource: (value) => useCountExpenditures.push(value),
        pointPoolResource: (value) => pointPoolExpenditures.push(value),
        layOnHandsHealingPool: (value) => healingPoolExpenditures.push(value),
      }),
    );
  }
  return Result.succeed({
    freeCastExpenditures,
    useCountExpenditures,
    pointPoolExpenditures,
    healingPoolExpenditures,
  });
}

function validateCharacterBattleResourceClassOwnership(input: {
  readonly resources: readonly OwnedCharacterBattleResource[];
  readonly classLevels: CharacterBattleClassLevels;
}): Result.Result<void, CharacterSheetBattleHandoffIssue> {
  for (const resource of input.resources) {
    const unit = resource.ownership.unit;
    if (
      resource.tag === "unitResource" &&
      unit.kind === "class_feature" &&
      !input.classLevels.some(
        (classLevel) => classLevel.className === unit.className,
      )
    ) {
      return characterBattleHandoffValidationIssue(
        "classFeatureResourceClassLevelMissing",
        "Class feature battle resources require a matching class level during battle handoff.",
      );
    }
  }
  return Result.succeed(undefined);
}

/**
 * The sheet resources a battle owns: a spell's free casts by source Unit and
 * spell, and Unit resources by Unit.
 */
type CharacterBattleOwnedSheetResources = {
  readonly battleFreeCastKeys: ReadonlySet<string>;
  readonly battleUseCountResourceUnitIds: ReadonlySet<UnitRecord["id"]>;
  readonly battlePointPoolResourceUnitIds: ReadonlySet<CharacterSheetPointPoolResourceUnitId>;
  readonly battleOwnsHealingPool: boolean;
};

function freeCastResourceKey(sourceUnitId: string, spellId: string): string {
  return JSON.stringify([sourceUnitId, spellId]);
}

// The spell whose free casts a battle resource carries: a Spell Access free
// cast, or a class feature's free casts such as Favored Enemy's. The sheet
// expenditure for either is replaced by the battle's.
function battleOwnedFreeCastSpellId(
  resource: OwnedCharacterBattleResource,
): string | null {
  if (resource.tag === "spellAccessFreeCast") {
    return resource.ownership.purpose.spellId;
  }
  return classFeatureFreeCastSpellId(resource);
}

// The spell a class feature's battle resource casts for free, such as Favored
// Enemy's Hunter's Mark. Its sheet free-cast expenditure comes from this
// resource, and the battle owns it.
function classFeatureFreeCastSpellId(
  resource: OwnedCharacterBattleUnitResource,
):
  | NonNullable<
      ReturnType<typeof classFeatureSpellFreeCastGrantsForResource>
    >["freeCastGrant"]["spellId"]
  | null {
  const grants = classFeatureSpellFreeCastGrantsForResource(resource.ownership);
  return grants !== null && !characterBattleResourceIsPointPool(resource.state)
    ? grants.freeCastGrant.spellId
    : null;
}

function characterBattleResourceUnitIds(input: {
  readonly resources: readonly OwnedCharacterBattleResource[];
  readonly wildShapeResource: DruidWildShapeBattleResourceProjection;
}): CharacterBattleOwnedSheetResources {
  const battleFreeCastKeys = new Set(
    input.resources.flatMap((resource) => {
      const spellId = battleOwnedFreeCastSpellId(resource);
      return spellId === null
        ? []
        : [freeCastResourceKey(resource.ownership.unit.id, spellId)];
    }),
  );
  const battleUseCountResourceUnitIds = new Set<UnitRecord["id"]>();
  const battlePointPoolResourceUnitIds =
    new Set<CharacterSheetPointPoolResourceUnitId>();
  for (const resource of input.resources) {
    const useCountUnitId =
      characterSheetUseCountResourceUnitIdForBattleResource(resource);
    if (useCountUnitId !== null) {
      battleUseCountResourceUnitIds.add(useCountUnitId);
    }
    const pointPoolResource =
      characterBattlePointPoolResourceForSheet(resource);
    if (pointPoolResource !== null) {
      battlePointPoolResourceUnitIds.add(pointPoolResource.ownership.unit.id);
    }
  }
  if (input.wildShapeResource.tag === "present") {
    battleUseCountResourceUnitIds.add(input.wildShapeResource.unitId);
  }
  return {
    battleFreeCastKeys,
    battleUseCountResourceUnitIds,
    battlePointPoolResourceUnitIds,
    battleOwnsHealingPool: input.resources.some(
      (resource) => characterBattleHealingPoolResource(resource) !== null,
    ),
  };
}

function characterSheetResourceExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly abilityScores: CharacterBattleCreatureState["origin"]["d20Statistics"]["abilityScores"];
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  CharacterSheetBattleResourceExpenditure | null,
  CharacterSheetBattleHandoffIssue
> {
  const freeCastExpenditure =
    characterSheetSpellAccessFreeCastExpenditureFromBattle(input);
  if (Result.isFailure(freeCastExpenditure)) {
    return Result.fail(freeCastExpenditure.failure);
  }
  if (freeCastExpenditure.success !== null) {
    return Result.succeed(freeCastExpenditure.success);
  }
  if (input.resource.tag === "spellAccessFreeCast") {
    return Result.succeed(null);
  }
  const resource = input.resource;
  if (characterBattleHealingPoolResource(resource) !== null) {
    return characterSheetHealingPoolExpenditureFromBattle({
      ...input,
      resource,
    });
  }
  const pointPoolExpenditure = characterSheetPointPoolExpenditureFromBattle({
    ...input,
    resource,
  });
  if (Result.isFailure(pointPoolExpenditure)) {
    return Result.fail(pointPoolExpenditure.failure);
  }
  return pointPoolExpenditure.success === null
    ? characterSheetUnitUseCountExpenditureFromBattle({ ...input, resource })
    : Result.succeed(pointPoolExpenditure.success);
}

function characterSheetUnitUseCountExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleUnitResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly abilityScores: CharacterBattleCreatureState["origin"]["d20Statistics"]["abilityScores"];
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  Exclude<
    CharacterSheetBattleResourceExpenditure,
    { readonly tag: "pointPoolResource" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  const freeCastSpellId = classFeatureFreeCastSpellId(input.resource);
  if (freeCastSpellId !== null) {
    return characterSheetClassFeatureFreeCastExpenditureFromBattle({
      ...input,
      spellId: freeCastSpellId,
    });
  }
  if (ownedResourceIsDruidWildShape(input.resource)) {
    return Result.succeed(null);
  }
  return characterSheetUseCountExpenditureFromBattle(input);
}

function characterSheetClassFeatureFreeCastExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleUnitResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly sheetResources: readonly CharacterSheetResourceState[];
  readonly spellId: UnitRecord["id"];
}): Result.Result<
  Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "spellAccessFreeCast" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  const executionFacts = ownedResourceExecutionFacts(input.resource);
  const maxUses = characterBattleResourceMaxUsesForExecutionFacts({
    unit: input.resource.ownership.unit,
    resource: executionFacts,
    classLevels: input.classLevels,
  });
  const remaining = input.resource.state.usesRemaining;
  if (maxUses === undefined || remaining === undefined) {
    return characterBattleHandoffValidationIssue(
      "spellAccessFreeCastCapShapeInvalid",
      "Class feature free casts require a finite battle resource during battle handoff.",
    );
  }
  const sheetCount = sheetFreeCastResourceCapacity({
    sheetResources: input.sheetResources,
    sourceUnitId: input.resource.ownership.unit.id,
    spellId: input.spellId,
  });
  if (Result.isFailure(sheetCount)) return Result.fail(sheetCount.failure);
  if (
    maxUses !== sheetCount.success ||
    !characterBattleResourceExecutionFactsEqual(
      input.resource.state.resource,
      executionFacts,
    )
  ) {
    return characterBattleHandoffValidationIssue(
      "spellAccessFreeCastCapacityMismatch",
      "Spell Access free-cast battle capacity must match Character Sheet resource capacity.",
    );
  }
  const expended = maxUses - remaining;
  if (expended < 0) {
    return characterBattleHandoffValidationIssue(
      "spellAccessFreeCastRemainingUsesInvalid",
      "Spell Access free-cast remaining uses exceed the battle resource cap during battle handoff.",
    );
  }
  return Result.succeed(
    expended === 0
      ? null
      : {
          tag: "spellAccessFreeCast",
          sourceUnitId: input.resource.ownership.unit.id,
          spellId: input.spellId,
          expended: resourceCount(expended),
        },
  );
}

function characterSheetUseCountExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleUnitResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly abilityScores: CharacterBattleCreatureState["origin"]["d20Statistics"]["abilityScores"];
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "useCountResource" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  const unitId = characterSheetUseCountResourceUnitIdForBattleResource(
    input.resource,
  );
  if (unitId === null) return Result.succeed(null);
  const maxUses = characterBattleUseCountCapacity(input);
  if (
    maxUses === undefined ||
    input.resource.state.usesRemaining === undefined
  ) {
    return characterBattleHandoffValidationIssue(
      "classFeatureUseCountRemainingUsesInvalid",
      "Use-count resources must carry finite remaining uses during battle handoff.",
    );
  }
  if (
    !characterBattleResourceExecutionFactsEqual(
      input.resource.state.resource,
      ownedResourceExecutionFacts(input.resource),
    )
  ) {
    return characterBattleHandoffValidationIssue(
      "classFeatureUseCountCapacityMismatch",
      "Use-count battle capacity must match Character Sheet resource capacity.",
    );
  }
  const sheetCount = sheetUseCountResourceCapacity({
    sheetResources: input.sheetResources,
    unitId,
  });
  if (Result.isFailure(sheetCount)) return Result.fail(sheetCount.failure);
  if (maxUses !== sheetCount.success) {
    return characterBattleHandoffValidationIssue(
      "classFeatureUseCountCapacityMismatch",
      "Use-count battle capacity must match Character Sheet resource capacity.",
    );
  }
  return characterSheetUseCountExpenditureFromRemainingUses({
    unitId,
    maxUses,
    usesRemaining: input.resource.state.usesRemaining,
  });
}

function characterBattleUseCountCapacity(input: {
  readonly resource: OwnedCharacterBattleUnitResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly abilityScores: CharacterBattleCreatureState["origin"]["d20Statistics"]["abilityScores"];
}): ResourceCount | undefined {
  const resource = ownedResourceExecutionFacts(input.resource);
  const capAbilityModifier =
    resource.kind === "use_count" && resource.cap.kind === "ability_modifier"
      ? abilityModifier(
          scoreModifier(input.abilityScores[resource.cap.ability]),
        )
      : undefined;
  return characterBattleResourceMaxUsesForExecutionFacts({
    unit: input.resource.ownership.unit,
    resource,
    ...(capAbilityModifier === undefined ? {} : { capAbilityModifier }),
    classLevels: input.classLevels,
  });
}

function characterSheetUseCountExpenditureFromRemainingUses(input: {
  readonly unitId: UnitRecord["id"];
  readonly maxUses: ResourceCount;
  readonly usesRemaining: ResourceCount;
}): Result.Result<
  Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "useCountResource" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  const expended = Number(input.maxUses) - Number(input.usesRemaining);
  if (expended < 0) {
    return characterBattleHandoffValidationIssue(
      "classFeatureUseCountRemainingUsesInvalid",
      "Use-count remaining uses exceed the battle resource cap during battle handoff.",
    );
  }
  return Result.succeed(
    expended === 0
      ? null
      : {
          tag: "useCountResource",
          unitId: input.unitId,
          expended: resourceCount(expended),
        },
  );
}

function characterSheetResourceExpenditureArray(
  expenditure: CharacterSheetBattleUseCountExpenditure | undefined,
): readonly CharacterSheetBattleUseCountExpenditure[] {
  return expenditure === undefined ? [] : [expenditure];
}

function characterSheetPointPoolExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "pointPoolResource" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  const pointPoolResource = characterBattlePointPoolResourceForSheet(
    input.resource,
  );
  if (pointPoolResource === null) return Result.succeed(null);
  const resource = pointPoolResource;
  const pointPoolUnitId = resource.ownership.unit.id;
  const maxPoints = characterBattleResourceMaxPointsForExecutionFacts({
    unit: resource.ownership.unit,
    resource: ownedResourceExecutionFacts(resource),
    classLevels: input.classLevels,
  });
  if (maxPoints === undefined) {
    return characterBattleHandoffValidationIssue(
      "pointPoolRemainingPointsInvalid",
      "Class feature point-pool resources must carry finite remaining points during battle handoff.",
    );
  }
  if (
    !characterBattleResourceExecutionFactsEqual(
      resource.state.resource,
      ownedResourceExecutionFacts(resource),
    )
  ) {
    return characterBattleHandoffValidationIssue(
      "pointPoolCapacityMismatch",
      "Class feature point-pool battle capacity must match Character Sheet resource capacity.",
    );
  }
  const sheetCount = sheetPointPoolResourceCapacity({
    sheetResources: input.sheetResources,
    unitId: pointPoolUnitId,
  });
  if (Result.isFailure(sheetCount)) return Result.fail(sheetCount.failure);
  if (maxPoints !== sheetCount.success) {
    return characterBattleHandoffValidationIssue(
      "pointPoolCapacityMismatch",
      "Class feature point-pool battle capacity must match Character Sheet resource capacity.",
    );
  }
  const expended = Number(maxPoints) - Number(resource.state.pointsRemaining);
  if (expended < 0) {
    return characterBattleHandoffValidationIssue(
      "pointPoolRemainingPointsInvalid",
      "Class feature point-pool remaining points exceed the battle resource cap during battle handoff.",
    );
  }
  return expended > 0
    ? Result.succeed({
        tag: "pointPoolResource",
        unitId: pointPoolUnitId,
        expended: resourceCount(expended),
      })
    : Result.succeed(null);
}

/** The pool of healing a battle counts in points (Lay On Hands). */
function characterBattleHealingPoolResource(
  resource: OwnedCharacterBattleResource,
): OwnedCharacterBattleUnitResource | null {
  return resource.tag === "unitResource" &&
    resource.state.resource.kind === "charge_pool"
    ? resource
    : null;
}

function characterSheetHealingPoolExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleUnitResource;
  readonly classLevels: CharacterBattleClassLevels;
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  CharacterSheetBattleHealingPoolExpenditure | null,
  CharacterSheetBattleHandoffIssue
> {
  const state = input.resource.state;
  const executionFacts = ownedResourceExecutionFacts(input.resource);
  const maxPoints = characterBattleResourceMaxPointsForExecutionFacts({
    unit: input.resource.ownership.unit,
    resource: executionFacts,
    classLevels: input.classLevels,
  });
  if (maxPoints === undefined || !characterBattleResourceIsPointPool(state)) {
    return characterBattleHandoffValidationIssue(
      "pointPoolRemainingPointsInvalid",
      "A pool of healing must carry finite remaining points during battle handoff.",
    );
  }
  const sheetPool = input.sheetResources.find(
    (candidate) => candidate.tag === "layOnHandsHealingPool",
  );
  if (
    sheetPool === undefined ||
    sheetPool.count !== maxPoints ||
    !characterBattleResourceExecutionFactsEqual(state.resource, executionFacts)
  ) {
    return characterBattleHandoffValidationIssue(
      "pointPoolCapacityMismatch",
      "The battle's pool of healing must match the Character Sheet's pool.",
    );
  }
  const expended = Number(maxPoints) - Number(state.pointsRemaining);
  if (expended < 0) {
    return characterBattleHandoffValidationIssue(
      "pointPoolRemainingPointsInvalid",
      "The pool of healing has more points left than it holds during battle handoff.",
    );
  }
  return Result.succeed(
    expended === 0
      ? null
      : { tag: "layOnHandsHealingPool", expended: resourceCount(expended) },
  );
}

function characterSheetSpellAccessFreeCastExpenditureFromBattle(input: {
  readonly resource: OwnedCharacterBattleResource;
  readonly sheetResources: readonly CharacterSheetResourceState[];
}): Result.Result<
  Extract<
    CharacterSheetResourceExpenditure,
    { readonly tag: "spellAccessFreeCast" }
  > | null,
  CharacterSheetBattleHandoffIssue
> {
  if (
    input.resource.ownership.purpose.tag !== "spellAccessFreeCast" ||
    characterBattleResourceIsPointPool(input.resource.state)
  ) {
    return Result.succeed(null);
  }
  if (!isFixedUseCountBattleResourceState(input.resource.state)) {
    return characterBattleHandoffValidationIssue(
      "spellAccessFreeCastCapShapeInvalid",
      "Spell Access free casts must use a fixed battle resource cap during battle handoff.",
    );
  }
  const spellId = input.resource.ownership.purpose.spellId;
  const sheetCount = sheetFreeCastResourceCapacity({
    sheetResources: input.sheetResources,
    sourceUnitId: input.resource.ownership.unit.id,
    spellId,
  });
  if (Result.isFailure(sheetCount)) return Result.fail(sheetCount.failure);
  if (input.resource.state.resource.cap.uses !== sheetCount.success) {
    return characterBattleHandoffValidationIssue(
      "spellAccessFreeCastCapacityMismatch",
      "Spell Access free-cast battle capacity must match Character Sheet resource capacity.",
    );
  }
  const expended =
    input.resource.state.resource.cap.uses - input.resource.state.usesRemaining;
  return expended > 0
    ? Result.succeed({
        tag: "spellAccessFreeCast",
        sourceUnitId: input.resource.ownership.unit.id,
        spellId,
        expended: resourceCount(expended),
      })
    : Result.succeed(null);
}

// A sheet expenditure is kept unless battle owns its resource, because then
// the battle's remaining uses replace it.
function retainedCharacterSheetResourceExpenditure(
  expenditure: CharacterSheetResourceExpenditure,
  owned: CharacterBattleOwnedSheetResources,
): boolean {
  const { battleFreeCastKeys, battleUseCountResourceUnitIds } = owned;
  return (
    (expenditure.tag !== "spellAccessFreeCast" ||
      !battleFreeCastKeys.has(
        freeCastResourceKey(expenditure.sourceUnitId, expenditure.spellId),
      )) &&
    (expenditure.tag !== "useCountResource" ||
      !battleUseCountResourceUnitIds.has(expenditure.unitId)) &&
    retainedPointCountExpenditure(expenditure, owned)
  );
}

/** A sheet's point pool or pool of healing stays unless the battle counted it. */
function retainedPointCountExpenditure(
  expenditure: CharacterSheetResourceExpenditure,
  {
    battlePointPoolResourceUnitIds,
    battleOwnsHealingPool,
  }: CharacterBattleOwnedSheetResources,
): boolean {
  return (
    (expenditure.tag !== "layOnHandsHealingPool" || !battleOwnsHealingPool) &&
    (expenditure.tag !== "pointPoolResource" ||
      !isCharacterSheetPointPoolResourceUnitId(expenditure.unitId) ||
      !battlePointPoolResourceUnitIds.has(expenditure.unitId))
  );
}

type OwnedCharacterBattleResource =
  | {
      readonly tag: "spellAccessFreeCast";
      readonly state: CharacterBattleResourceState;
      readonly ownership: CharacterBattleResourceOwnership & {
        readonly purpose: Extract<
          CharacterBattleResourceOwnership["purpose"],
          { readonly tag: "spellAccessFreeCast" }
        >;
      };
    }
  | {
      readonly tag: "unitResource";
      readonly state: CharacterBattleResourceState;
      readonly ownership: CharacterBattleResourceOwnership & {
        readonly purpose: Extract<
          CharacterBattleResourceOwnership["purpose"],
          { readonly tag: "unitResource" }
        >;
      };
      readonly resourceAdmission:
        | {
            readonly tag: "admitted";
            readonly procedure: Extract<
              ResourceFeatureAdmission,
              { readonly tag: "admitted" }
            >["procedure"];
          }
        | {
            readonly tag: "battleResource";
            readonly executionFacts: CharacterBattleResourceExecutionFacts;
          };
    };

type OwnedCharacterBattleUnitResource = Extract<
  OwnedCharacterBattleResource,
  { readonly tag: "unitResource" }
>;

type CharacterSheetPointPoolResourceUnit = UnitRecord & {
  readonly id: CharacterSheetPointPoolResourceUnitId;
};

type CharacterSheetSupportedOwnedBattlePointPoolResource = Omit<
  OwnedCharacterBattleUnitResource,
  "state" | "ownership"
> & {
  readonly state: CharacterBattlePointPoolResourceState;
  readonly ownership: Omit<
    OwnedCharacterBattleUnitResource["ownership"],
    "unit"
  > & {
    readonly unit: CharacterSheetPointPoolResourceUnit;
  };
};

function isCharacterSheetPointPoolResourceUnit(
  unit: UnitRecord,
): unit is CharacterSheetPointPoolResourceUnit {
  return isCharacterSheetPointPoolResourceUnitId(unit.id);
}

function characterBattlePointPoolResourceForSheet(
  resource: OwnedCharacterBattleResource,
): CharacterSheetSupportedOwnedBattlePointPoolResource | null {
  if (resource.tag !== "unitResource") return null;
  if (!characterBattleResourceIsPointPool(resource.state)) return null;
  const unit = resource.ownership.unit;
  if (!isCharacterSheetPointPoolResourceUnit(unit)) return null;
  return {
    ...resource,
    state: resource.state,
    ownership: {
      ...resource.ownership,
      unit,
    },
  };
}

function ownedResourceIsDruidWildShape(
  resource: OwnedCharacterBattleUnitResource,
): boolean {
  return Match.value(resource.resourceAdmission).pipe(
    Match.discriminatorsExhaustive("tag")({
      battleResource: () => false,
      admitted: ({ procedure }) =>
        Match.value(procedure).pipe(
          Match.discriminatorsExhaustive("kind")({
            failedSavingThrowReroll: () => false,
            monkFocus: () => false,
            druidWildShape: () => true,
          }),
        ),
    }),
  );
}

function ownedResourceExecutionFacts(
  resource: OwnedCharacterBattleUnitResource,
): CharacterBattleResourceExecutionFacts {
  return Match.value(resource.resourceAdmission).pipe(
    Match.discriminatorsExhaustive("tag")({
      admitted: ({ procedure }) => resourceFeatureExecutionFacts(procedure),
      battleResource: ({ executionFacts }) => executionFacts,
    }),
  );
}

type FixedUseCountBattleResourceState = CharacterBattleResourceState & {
  readonly resource: {
    readonly kind: "use_count";
    readonly cap: { readonly kind: "fixed"; readonly uses: ResourceCount };
  };
  readonly usesRemaining: ResourceCount;
};

function isFixedUseCountBattleResourceState(
  state: CharacterBattleResourceState,
): state is FixedUseCountBattleResourceState {
  return (
    state.resource.kind === "use_count" &&
    state.resource.cap.kind === "fixed" &&
    "usesRemaining" in state
  );
}

type CharacterBattleResourceCap =
  CharacterBattleResourceState["resource"]["cap"];

function characterBattleResourceExecutionFactsEqual(
  left: CharacterBattleResourceState["resource"],
  right: CharacterBattleResourceState["resource"],
): boolean {
  return Match.value(left).pipe(
    Match.discriminatorsExhaustive("kind")({
      use_count: (resource) =>
        right.kind === "use_count" &&
        characterBattleResourceCapsEqual(resource.cap, right.cap),
      point_pool: (resource) =>
        right.kind === "point_pool" &&
        resource.poolId === right.poolId &&
        characterBattleResourceCapsEqual(resource.cap, right.cap),
      charge_pool: (resource) =>
        right.kind === "charge_pool" &&
        characterBattleResourceCapsEqual(resource.cap, right.cap),
    }),
  );
}

function characterBattleResourceCapsEqual(
  left: CharacterBattleResourceCap,
  right: CharacterBattleResourceCap,
): boolean {
  return Match.value(left).pipe(
    Match.when(
      { kind: "fixed" },
      (cap) => right.kind === "fixed" && cap.uses === right.uses,
    ),
    Match.when(
      { kind: "proficiency_bonus" },
      () => right.kind === "proficiency_bonus",
    ),
    Match.when(
      { kind: "linear_per_level" },
      (cap) =>
        right.kind === "linear_per_level" &&
        cap.axis === right.axis &&
        cap.base === right.base &&
        cap.perLevel === right.perLevel &&
        cap.startingAtLevel === right.startingAtLevel,
    ),
    Match.when(
      { kind: "threshold_tiers" },
      (cap) =>
        right.kind === "threshold_tiers" &&
        cap.axis === right.axis &&
        cap.base === right.base &&
        cap.tiers.length === right.tiers.length &&
        cap.tiers.every(
          (tier, index) =>
            tier.atLevel === right.tiers[index]?.atLevel &&
            tier.value === right.tiers[index]?.value,
        ),
    ),
    Match.when(
      { kind: "ability_modifier" },
      (cap) =>
        right.kind === "ability_modifier" &&
        cap.ability === right.ability &&
        cap.minimum === right.minimum,
    ),
    Match.when({ kind: "unlimited" }, () => right.kind === "unlimited"),
    Match.exhaustive,
  );
}

function characterBattleResourcesWithOwnership(input: {
  readonly resources: readonly CharacterBattleResourceState[];
  readonly ownership: readonly CharacterBattleResourceOwnership[];
}): Result.Result<
  readonly OwnedCharacterBattleResource[],
  CharacterSheetBattleHandoffIssue
> {
  if (input.resources.length !== input.ownership.length) {
    return characterBattleHandoffValidationIssue(
      "resourceOwnershipLengthMismatch",
      "Battle handoff resource ownership must cover every mechanical resource exactly once.",
    );
  }
  const uniqueOwnership = validateUniqueCharacterBattleResourceOwnership(
    input.ownership,
  );
  if (Result.isFailure(uniqueOwnership)) {
    return Result.fail(uniqueOwnership.failure);
  }
  const ownedResources: OwnedCharacterBattleResource[] = [];
  const seenStateRefs = new Set<string>();
  for (const state of input.resources) {
    if (seenStateRefs.has(state.resourcePoolRef)) {
      return characterBattleHandoffValidationIssue(
        "duplicateMechanicalResourcePool",
        "Battle handoff contains a duplicate mechanical resource pool reference.",
      );
    }
    seenStateRefs.add(state.resourcePoolRef);
    const ownership = input.ownership.find(
      (candidate) => candidate.resourcePoolRef === state.resourcePoolRef,
    );
    if (ownership === undefined) {
      return characterBattleHandoffValidationIssue(
        "mechanicalResourceOwnershipMissing",
        "Battle handoff mechanical resource has no authored ownership context.",
      );
    }
    if (ownership.purpose.tag === "spellAccessFreeCast") {
      ownedResources.push({
        tag: "spellAccessFreeCast",
        state,
        ownership: { ...ownership, purpose: ownership.purpose },
      });
      continue;
    }
    const ownedResource = characterBattleOwnedUnitResource({
      state,
      ownership: { ...ownership, purpose: ownership.purpose },
    });
    if (Result.isFailure(ownedResource)) {
      return Result.fail(ownedResource.failure);
    }
    ownedResources.push(ownedResource.success);
  }
  return Result.succeed(ownedResources);
}

function validateUniqueCharacterBattleResourceOwnership(
  ownershipEntries: readonly CharacterBattleResourceOwnership[],
): Result.Result<void, CharacterSheetBattleHandoffIssue> {
  const seenOwnershipRefs = new Set<string>();
  for (const ownership of ownershipEntries) {
    if (seenOwnershipRefs.has(ownership.resourcePoolRef)) {
      return characterBattleHandoffValidationIssue(
        "duplicateResourceOwnership",
        "Battle handoff resource ownership contains a duplicate resource pool reference.",
      );
    }
    seenOwnershipRefs.add(ownership.resourcePoolRef);
  }
  return Result.succeed(undefined);
}

function characterBattleOwnedUnitResource(input: {
  readonly state: CharacterBattleResourceState;
  readonly ownership: Extract<
    OwnedCharacterBattleResource,
    { readonly tag: "unitResource" }
  >["ownership"];
}): Result.Result<
  Extract<OwnedCharacterBattleResource, { readonly tag: "unitResource" }>,
  CharacterSheetBattleHandoffIssue
> {
  const unsupported = () =>
    characterBattleHandoffValidationIssue(
      "battleResourceUnitUnsupported",
      "Battle handoff unit resources must reference supported resource Units.",
    );
  return Match.value(
    admitCharacterBattleResourceForUnit(input.ownership.unit),
  ).pipe(
    Match.discriminatorsExhaustive("tag")({
      rejected: unsupported,
      admitted: (admission) =>
        Result.succeed({
          tag: "unitResource" as const,
          ...input,
          resourceAdmission: {
            tag: "admitted" as const,
            procedure: admission.procedure,
          },
        }),
      battleResource: ({ executionFacts }) =>
        Result.succeed({
          tag: "unitResource" as const,
          ...input,
          resourceAdmission: {
            tag: "battleResource" as const,
            executionFacts,
          },
        }),
      notBattleOwned: unsupported,
    }),
  );
}

// Every limited use count a battle holds belongs to the sheet. One that the
// sheet does not list fails settlement, so its spent uses can't come back
// unnoticed.
function characterSheetUseCountResourceUnitIdForBattleResource(
  resource: OwnedCharacterBattleResource,
): UnitRecord["id"] | null {
  if (resource.tag !== "unitResource") return null;
  const executionFacts = ownedResourceExecutionFacts(resource);
  return executionFacts.kind === "use_count" &&
    executionFacts.cap.kind !== "unlimited"
    ? resource.ownership.unit.id
    : null;
}

function sheetPointPoolResourceCapacity(input: {
  readonly sheetResources: readonly CharacterSheetResourceState[];
  readonly unitId: CharacterSheetPointPoolResourceUnitId;
}): Result.Result<ResourceCount, CharacterSheetBattleHandoffIssue> {
  const resource = input.sheetResources.find(
    (candidate) =>
      candidate.tag === "pointPoolResource" &&
      candidate.unitId === input.unitId,
  );
  return resource === undefined
    ? characterBattleHandoffValidationIssue(
        "pointPoolCapacityMissing",
        "Class feature point-pool battle resource requires matching Character Sheet resource capacity.",
      )
    : Result.succeed(resource.count);
}

function sheetUseCountResourceCapacity(input: {
  readonly sheetResources: readonly CharacterSheetResourceState[];
  readonly unitId: UnitRecord["id"];
}): Result.Result<ResourceCount, CharacterSheetBattleHandoffIssue> {
  const resource = input.sheetResources.find(
    (candidate) =>
      candidate.tag === "useCountResource" && candidate.unitId === input.unitId,
  );
  return resource === undefined
    ? characterBattleHandoffValidationIssue(
        "useCountCapacityMissing",
        "Use-count battle resource requires matching Character Sheet resource capacity.",
      )
    : Result.succeed(resource.count);
}

function sheetFreeCastResourceCapacity(input: {
  readonly sheetResources: readonly CharacterSheetResourceState[];
  readonly sourceUnitId: UnitRecord["id"];
  readonly spellId: UnitRecord["id"];
}): Result.Result<ResourceCount, CharacterSheetBattleHandoffIssue> {
  const resource = input.sheetResources.find(
    (candidate) =>
      candidate.tag === "spellAccessFreeCast" &&
      candidate.sourceUnitId === input.sourceUnitId &&
      candidate.spellId === input.spellId,
  );
  return resource === undefined
    ? characterBattleHandoffValidationIssue(
        "freeCastCapacityMissing",
        "Spell Access free-cast battle resource requires matching Character Sheet resource capacity.",
      )
    : Result.succeed(resource.count);
}

type DruidWildShapeBattleResourceProjection =
  | { readonly tag: "absent" }
  | {
      readonly tag: "present";
      readonly resource: Extract<
        OwnedCharacterBattleResource,
        { readonly tag: "unitResource" }
      >;
      readonly unitId: CharacterSheetUseCountResourceUnitId;
    };

function druidWildShapeBattleResourceProjection(
  battleResources: readonly OwnedCharacterBattleResource[],
): Result.Result<
  DruidWildShapeBattleResourceProjection,
  CharacterSheetBattleHandoffIssue
> {
  const resources = battleResources.filter(
    (
      resource,
    ): resource is Extract<
      OwnedCharacterBattleResource,
      { readonly tag: "unitResource" }
    > =>
      resource.tag === "unitResource" &&
      ownedResourceIsDruidWildShape(resource),
  );
  if (resources.length > 1) {
    return characterBattleHandoffValidationIssue(
      "wildShapeResourceDuplicate",
      "Battle handoff supports exactly one Druid Wild Shape resource.",
    );
  }
  const resource = resources[0];
  if (resource === undefined) return Result.succeed({ tag: "absent" });
  const unitId = resource.ownership.unit.id;
  if (!isCharacterSheetUseCountResourceUnitId(unitId)) {
    return characterBattleHandoffValidationIssue(
      "wildShapeResourceTypeInvalid",
      "Druid Wild Shape must use a Character Sheet use-count resource during battle handoff.",
    );
  }
  return Result.succeed({ tag: "present", resource, unitId });
}

function druidWildShapeResourceExpenditureFromBattle(input: {
  readonly combatant: CharacterBattleCreatureState;
  readonly sheetResources: readonly CharacterSheetResourceState[];
  readonly wildShapeResource: DruidWildShapeBattleResourceProjection;
}): Result.Result<
  CharacterSheetBattleUseCountExpenditure | undefined,
  CharacterSheetBattleHandoffIssue
> {
  if (input.wildShapeResource.tag === "absent")
    return Result.succeed(undefined);
  const { resource, unitId } = input.wildShapeResource;
  if (!("usesRemaining" in resource.state)) {
    return characterBattleHandoffValidationIssue(
      "wildShapeRemainingUsesMissing",
      "Druid Wild Shape must carry remaining uses during battle handoff.",
    );
  }
  if (
    !characterBattleResourceExecutionFactsEqual(
      resource.state.resource,
      ownedResourceExecutionFacts(resource),
    )
  ) {
    return characterBattleHandoffValidationIssue(
      "wildShapeCapacityMismatch",
      "Druid Wild Shape battle capacity must match Character Sheet resource capacity.",
    );
  }
  const maxUses = characterBattleResourceMaxUsesForExecutionFacts({
    unit: resource.ownership.unit,
    resource: ownedResourceExecutionFacts(resource),
    classLevels: input.combatant.origin.classLevels,
  });
  const sheetCount = sheetUseCountResourceCapacity({
    sheetResources: input.sheetResources,
    unitId,
  });
  if (Result.isFailure(sheetCount)) return Result.fail(sheetCount.failure);
  if (maxUses === undefined || maxUses !== sheetCount.success) {
    return characterBattleHandoffValidationIssue(
      "wildShapeCapacityMismatch",
      "Druid Wild Shape battle capacity must match Character Sheet resource capacity.",
    );
  }
  return druidWildShapeExpenditureFromRemainingUses({
    unitId,
    maxUses,
    usesRemaining: resource.state.usesRemaining,
  });
}

function druidWildShapeExpenditureFromRemainingUses(input: {
  readonly unitId: CharacterSheetUseCountResourceUnitId;
  readonly maxUses: ResourceCount;
  readonly usesRemaining: ResourceCount;
}): Result.Result<
  CharacterSheetBattleUseCountExpenditure | undefined,
  CharacterSheetBattleHandoffIssue
> {
  const expended = Number(input.maxUses) - Number(input.usesRemaining);
  if (expended < 0) {
    return characterBattleHandoffValidationIssue(
      "wildShapeRemainingUsesInvalid",
      "Druid Wild Shape remaining uses exceed the character resource cap during battle handoff.",
    );
  }
  return Result.succeed(
    expended === 0
      ? undefined
      : {
          tag: "useCountResource",
          unitId: input.unitId,
          expended: resourceCount(expended),
        },
  );
}

function characterSheetConditionsFromBattle(
  combatant: BattleCreatureState,
): CharacterSheet["conditions"] {
  // The character takes its conditions out of the battle: an aura's Immunity
  // holds only while it is in the aura, and a magic item's while it is worn.
  const conditions = combatantOwnConditions(combatant);
  const kept = CONDITIONS.filter(
    (condition): condition is Exclude<Condition, "unconscious"> =>
      condition !== "unconscious" &&
      // Petrified or 0 Hit Points bring Incapacitated along, and end it too.
      (condition === "incapacitated"
        ? conditions.directIncapacitated
        : hasCondition(conditions, condition)),
  );
  // Out of combat it rights itself, unless a condition it keeps holds its
  // Speed at 0 (ASSUMPTIONS A187).
  return cannotRightItselfAfterBattle(combatant)
    ? kept
    : kept.filter((condition) => condition !== "prone");
}

function combatantHasActiveBattleLocalState(
  combatant: BattleCreatureState,
): boolean {
  return (
    combatant.concentration != null ||
    (combatant.activeEffects?.length ?? 0) > 0 ||
    (combatant.activeOngoingFeatureOccurrences?.size ?? 0) > 0
  );
}

function battleSpellSlotsFromPool(
  spellSlots: readonly CharacterBattleSpellSlotState[],
  slotPool: SpellSlotPool,
): readonly CharacterBattleSpellSlotState[] {
  return spellSlots.filter((slot) => slot.slotPool === slotPool);
}

function characterSheetPactSlotExpenditureFromBattle(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: CharacterBattleCreatureState;
}): Result.Result<
  CharacterPactSlotExpenditure | undefined,
  CharacterSheetBattleHandoffIssue
> {
  const pactSlots = characterSheetPactSlots(input.sheet);
  const battleSpellcasting = input.combatant.origin.spellcasting;
  if (battleSpellcasting === undefined) {
    return Result.succeed(
      pactSlots === undefined ? undefined : { expended: pactSlots.expended },
    );
  }
  const battlePactSlots = battleSpellSlotsFromPool(
    battleSpellcasting.spellSlots,
    "pactMagic",
  );
  if (pactSlots === undefined && battlePactSlots.length === 0) {
    return Result.succeed(undefined);
  }
  const [battleSlot, ...otherBattleSlots] = battlePactSlots;
  if (
    pactSlots === undefined ||
    battleSlot === undefined ||
    otherBattleSlots.length > 0 ||
    !battlePactSlotContinuesSheetPactSlots(battleSlot, pactSlots)
  ) {
    return characterBattleHandoffValidationIssue(
      "pactSlotCapacityMismatch",
      "Battle handoff Pact Slot state must match Character Sheet Pact Slot capacity.",
    );
  }
  return Result.succeed({ expended: battleSlot.expended });
}

function battlePactSlotContinuesSheetPactSlots(
  battleSlot: CharacterBattleSpellSlotState,
  pactSlots: CharacterSheetPactSlotState,
): boolean {
  return (
    battleSlot.spellLevel === pactSlots.slotLevel &&
    battleSlot.count === pactSlots.count &&
    Number.isInteger(battleSlot.expended) &&
    battleSlot.expended >= pactSlots.expended &&
    battleSlot.expended <= pactSlots.count
  );
}

function bookOfShadowsPresenceFromBattle(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: CharacterBattleCreatureState;
  readonly runtimeContext: CharacterBattleRuntimeContext;
}): CharacterSheetBookOfShadowsPresence | undefined {
  return (
    input.runtimeContext.spellcastingPresentationSource
      ?.bookOfShadowsSpellAccesses[0]?.bookPresence ??
    input.sheet.bookOfShadowsPresence
  );
}

function characterSheetPositiveHpUnconsciousFromBattle(): CharacterSheetPositiveHpUnconscious {
  return CHARACTER_SHEET_KNOCKED_OUT_UNCONSCIOUS;
}

function characterZeroHpLifecycleFromBattle(input: {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly combatant: BattleCreatureState;
}): Result.Result<
  CharacterSheetZeroHpLifecycleInput,
  CharacterSheetBattleHandoffIssue
> {
  if (input.combatant.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
    return characterBattleHandoffValidationIssue(
      "zeroHpLifecycleUnsupported",
      "Battle character has unsupported zero-HP lifecycle.",
    );
  }
  const lifecycle = input.combatant.zeroHpLifecycle.deathSaves;
  if (deathSaveStateIsDead(lifecycle)) {
    return Result.succeed({
      tag: "dead",
      deathSaves: {
        successes: deathSaveStateSuccesses(lifecycle),
        failures: deathSaveStateFailures(lifecycle),
      },
    });
  }
  if (deathSaveStateIsStable(lifecycle)) {
    const stableRecoveryIssue = unsupportedStableRecoveryBattleBoundary(
      input.sheet,
    );
    if (stableRecoveryIssue !== null) {
      return characterBattleHandoffValidationIssue(
        "stableRecoveryUnsupported",
        stableRecoveryIssue,
      );
    }
    return Result.succeed({
      tag: "stable",
      recovery: {
        kind: "regains1HpAfter1d4Hours",
        elapsedBeforeRecoveryRoll: elapsedTimeTicks(0),
      },
    });
  }
  return Result.succeed({
    tag: "unstable",
    deathSaves: {
      successes: deathSaveStateSuccesses(lifecycle),
      failures: deathSaveStateFailures(lifecycle),
    },
  });
}
export {
  characterBuildClassSpellBattleSupport,
  type CharacterBuildClassSpellBattleSupport,
} from "./character-build-class-spell-battle-support.ts";
