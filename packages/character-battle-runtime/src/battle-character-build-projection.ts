// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.unarmed-strike-damage-type-choice
// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.martial-arts-attack-projection spell.invocation-marked-damage-rider
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
// UNIT-PROFILE-COVERAGE: runtime-owner battle.spell-access-source-scoped-casting
import {
  scoreModifier,
  type CharacterBattleHeldItemSpellAccessInit,
  type CharacterBattleSpeciesTraitSpellAccessInit,
  type CharacterBattleSpellAccessInit,
  type CharacterBattleSpellListFact,
  type CharacterBattleSpellSlotState,
  type CharacterBattleSpellbookRitualSpellAccessInit,
  type CharacterBattleInvocationFeature,
  type CharacterBattleClassLevelInit,
  type CharacterBattleWeaponMasterySelection,
  type CharacterBattleClassSpellcastingInit,
  type CharacterBattleFeaturePreparedSpellInit,
  type CharacterBattleDruidCircleLandSpellInit,
  type CharacterBattleBookOfShadowsSpellAccessInit,
  type CharacterBattleBookOfShadowsPresence,
  type CharacterBattleInvocationSpellAccessInit,
  type CharacterUnarmedStrikeActionOption,
  type CharacterWeaponAttackDamageTypeChoices,
  type CharacterBattleLoadoutRef,
  type CharacterBattleCreatureInitWeaponAttack,
  type CharacterBattleCreatureInit,
  type CharacterBattleOtherOwnedWeaponInit,
  type BattleStateInitIssue,
  martialArtsAttackProjectionProfileForUnit,
  unarmedStrikeAlternateDamageTypeForUnit,
  spellBattleSupport,
  bindCharacterWeaponExecutionWeapon,
  admitVersatileMeleeDamage,
  battleObjectId,
  characterBattleCreatureInitWeaponAttack,
  type CharacterWeaponMagic,
  type WeaponBonusTemplateMagic,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  admitWeaponDefinition,
  type AdmittedWeaponDefinition,
} from "@dnd/battle-runtime/weapon-definition-admission";
import {
  admitAmmunitionMagicTemplateVariant,
  admitWeaponMagicTemplateVariant,
} from "@dnd/battle-runtime/weapon-magic-template-admission";
import type { CharacterBuildProficiencies } from "@dnd/character-creation-runtime";

import {
  AGONIZING_BLAST_INVOCATION_OPTION,
  ARMOR_OF_SHADOWS_INVOCATION_OPTION,
  DEVILS_SIGHT_INVOCATION_OPTION,
  ELDRITCH_SPEAR_INVOCATION_OPTION,
  REPELLING_BLAST_INVOCATION_OPTION,
  characterBuildArmorTraining,
  characterBuildCastsSpells,
  characterBuildEquipmentLoadoutIssueMessage,
  characterBuildHeldItemLoadoutIssue,
  characterBuildWornItemIssueMessage,
  characterBuildWornItems,
  characterBuildProficiencies,
  characterCreationIssueMessage,
  characterBuildFeatureUnitIds,
  characterBuildSpellcastingSlotCapacity,
  characterBuildSpeciesTraitSpellAccesses,
  equipmentIsAttunedToItem,
  loadoutItemIsAttuned,
  ownedItemChargePoolDefinition,
  spareWeaponIsAttuned,
  unattunedTemplateMagic,
  parseCharacterBuildMagicInitiateSpellAccesses,
  classUnitIdToClassName,
  computeTotalLevel,
  characterEquipmentItemSourceFromId,
  eldritchInvocationId,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildProjection,
  type CharacterBuildMagicInitiateSpellAccessIssue,
  type CharacterBuildProjectionCause,
  type CharacterBuildProjectionIssue,
  type CharacterBuildMagicInitiateSpellAccess,
  type CharacterEquipmentItemId,
  type CharacterBuildSpellcastingSource,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  druidCircleLandPreparedSpellAccessForBuild,
  type CharacterSheetDruidCircleLand,
  characterSheetSelectedEquipmentFacts,
  characterSheetUnarmoredArmorClassBase,
  characterSheetSpellbookRitualAccessesForBuild,
  type CharacterSheetArmorClassBaseChoice,
  type CharacterSheetResourceExpenditure,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import type { ArmorClassBaseSource } from "@dnd/shared-algebras/armor-class-algebra";
import { traverseValidation } from "@dnd/shared/validation";
import { isMonkWeapon } from "@dnd/shared-algebras/martial-arts-algebra";
import { weaponMatchesProficiency } from "@dnd/shared-algebras/weapon-proficiency-algebra";
import {
  abilityModifier as battleAbilityModifier,
  attackBonus as battleAttackBonus,
  characterLevel,
  classLevel,
  type AbilityModifier,
  proficiencyBonusForCharacterLevel,
  resourceCount,
  spellSlotLevel,
  type ReadonlyNonEmptyArray,
  type WeaponGrip,
} from "@dnd/shared/types";
import type {
  Ability,
  ClassName,
  DamageType,
  SpellRecord,
  UnitRecord,
  WeaponProficiency,
  WeaponRecord,
} from "@dnd/surface/surface/types";
import { unitOwnsCircleSpellRecovery } from "@dnd/surface/surface/types";
import { spellHasTopLevelRitualTag } from "@dnd/surface/surface/types";
import {
  allCantripsFromAnyClassSpellList,
  allLeveledSpellsFromAnyClassSpellList,
  ammunitionMagicVariantIssueMessage,
  classSpellListForSpellcastingClassRecord,
  magicTemplateVariantIssueMessage,
  resolveAmmunitionMagicTemplateVariant,
  resolveMagicTemplateVariant,
  spellcastingClassRecordForClassName,
  type MagicTemplateVariantResolution,
} from "@dnd/surface/surface/unit-catalog-core";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import { statBlockId } from "@dnd/shared/game-facts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { battleFeaturePreparedSpellAccesses } from "./battle-feature-prepared-spell-accesses.ts";
import {
  battleWeaponDefinitionAdmissionIssues,
  characterBattleWeaponMasterySelections,
  type BattleSupportProfileIssue,
  type BattleWeaponDefinitionAdmissionIssue,
} from "./battle-support-profiles.ts";
import { Result, Match, Option } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import {
  classSpellChoiceIsRuntimeDetached,
  omitRuntimeDetachedClassSpellChoices,
  type ClassSpellChoiceKind,
} from "./class-spell-choice-projection.ts";
import {
  ownedWeaponCopyObjectId,
  weaponStockKey,
} from "./owned-weapon-object-id.ts";
import { weaponsWithDawnUses } from "./weapon-dawn-use-init.ts";

export type CharacterBattleRuntimeIssueMessage = (
  issue: BattleCreatureInitIssue | BattleStateInitIssue,
) => string;

type CharacterBattleBuildProjectionPhase =
  | "derivedState"
  | "hitPoints"
  | "proficiencies"
  | "classLevels"
  | "supportProfiles"
  | "resources"
  | "spellcasting"
  | "species"
  | "armorClass"
  | "equipment"
  | "druidWildShape"
  | "metamagic";

type CharacterBattleBuildProjectionReasonFor<
  Cause extends CharacterBuildProjectionCause = CharacterBuildProjectionCause,
> = Cause extends CharacterBuildProjectionCause
  ? {
      readonly kind: "characterBuildProjection";
      readonly phase: CharacterBattleBuildProjectionPhase;
      readonly cause: Cause["tag"];
    } & Omit<Cause, "tag" | "reason"> &
      (Cause extends { readonly reason: infer CauseReason }
        ? { readonly causeReason: CauseReason }
        : Record<never, never>)
  : never;

export type CharacterBattleInitIssueReason =
  | {
      readonly kind: "characterBuildProjection";
      readonly phase: CharacterBattleBuildProjectionPhase;
    }
  | CharacterBattleBuildProjectionReasonFor
  | {
      readonly kind: "characterBattleInput";
      readonly field: "initiative" | "hitPointMaximum" | "currentHp";
      readonly constraint:
        | "integer"
        | "positive"
        | "notAboveBuildMaximum"
        | "notAboveMaximum";
    }
  | {
      readonly kind: "characterBattleInitialConditions";
      readonly constraint:
        | "grappledNeedsInitialGrapple"
        | "exhaustionLevelBelowLethal";
    }
  | {
      readonly kind: "characterBattleInvariant";
      readonly invariant:
        | "characterOriginRequired"
        | "distinctResourceUnits"
        | "distinctFeatureUnits"
        | "distinctWeaponMasteries"
        | "loadoutMatchesArmorClass";
    }
  | {
      readonly kind: "characterBattleResourceProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleSupportProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleClassLevelsProjection";
      readonly issueIndex: number;
    }
  | {
      readonly kind: "characterBattleSpellProjection";
      readonly issueIndex: number;
    };

type CharacterBattleInitIssueFactFor<
  Reason extends CharacterBattleInitIssueReason =
    CharacterBattleInitIssueReason,
> = Reason extends CharacterBattleInitIssueReason
  ? Omit<Reason, "kind"> & { readonly reason: Reason["kind"] }
  : never;

export type CharacterBattleInitIssueFact = CharacterBattleInitIssueFactFor;

export function characterBattleInitIssueFactFields(
  reason: CharacterBattleInitIssueReason,
): CharacterBattleInitIssueFact {
  return Match.value(reason).pipe(
    Match.discriminatorsExhaustive("kind")({
      characterBuildProjection: (matched) => {
        const { kind, ...fields } = matched;
        return { ...fields, reason: kind };
      },
      characterBattleInput: ({ kind, field, constraint }) => ({
        reason: kind,
        field,
        constraint,
      }),
      characterBattleInitialConditions: ({ kind, constraint }) => ({
        reason: kind,
        constraint,
      }),
      characterBattleInvariant: ({ kind, invariant }) => ({
        reason: kind,
        invariant,
      }),
      characterBattleResourceProjection: ({ kind, issueIndex }) => ({
        reason: kind,
        issueIndex,
      }),
      characterBattleSupportProjection: ({ kind, issueIndex }) => ({
        reason: kind,
        issueIndex,
      }),
      characterBattleClassLevelsProjection: ({ kind, issueIndex }) => ({
        reason: kind,
        issueIndex,
      }),
      characterBattleSpellProjection: ({ kind, issueIndex }) => ({
        reason: kind,
        issueIndex,
      }),
    }),
  );
}

export function characterBattleInitIssueReasonFromFact(
  fact: CharacterBattleInitIssueFact,
): CharacterBattleInitIssueReason {
  return Match.value(fact).pipe(
    Match.discriminatorsExhaustive("reason")({
      characterBuildProjection: (matched) => {
        const { reason, ...fields } = matched;
        return { kind: reason, ...fields };
      },
      characterBattleInput: ({ reason, field, constraint }) => ({
        kind: reason,
        field,
        constraint,
      }),
      characterBattleInitialConditions: ({ reason, constraint }) => ({
        kind: reason,
        constraint,
      }),
      characterBattleInvariant: ({ reason, invariant }) => ({
        kind: reason,
        invariant,
      }),
      characterBattleResourceProjection: ({ reason, issueIndex }) => ({
        kind: reason,
        issueIndex,
      }),
      characterBattleSupportProjection: ({ reason, issueIndex }) => ({
        kind: reason,
        issueIndex,
      }),
      characterBattleClassLevelsProjection: ({ reason, issueIndex }) => ({
        kind: reason,
        issueIndex,
      }),
      characterBattleSpellProjection: ({ reason, issueIndex }) => ({
        kind: reason,
        issueIndex,
      }),
    }),
  );
}

export type BattleCreatureInitLeafIssue = {
  readonly tag: "battleCreatureInitIssue";
  readonly message: string;
} & CharacterBattleInitIssueFact;

type CharacterBattleSpellAccessProjectionIssueBase = {
  readonly tag: "characterBattleSpellAccessProjectionIssue";
  readonly message: string;
};

export type CharacterBattleSpellAccessProjectionIssue =
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly accessIndex: number;
      readonly featUnitId: UnitRecord["id"];
      readonly cause:
        | "missingSourceUnit"
        | "unsupportedSourceUnit"
        | "missingSpellListSource";
    })
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly accessIndex: number;
      readonly featUnitId: UnitRecord["id"];
      readonly cause: "invalidSpellSelection";
      readonly issueIndex: number;
    })
  | (CharacterBattleSpellAccessProjectionIssueBase & {
      readonly issueIndex: number;
      readonly cause: "invalidBuildSpellAccess";
    });

export type BattleCreatureInitIssueLeaf =
  | BattleCreatureInitLeafIssue
  | CharacterBattleSpellAccessProjectionIssue
  | CharacterBattleWeaponDefinitionIssue;

export type CharacterBattleWeaponDefinitionIssue =
  BattleWeaponDefinitionAdmissionIssue;

export type BattleCreatureInitIssue =
  | BattleCreatureInitIssueLeaf
  | {
      readonly tag: "battleCreatureInitIssues";
      /** Presentation-only summary; the independently checkable facts remain in `issues`. */
      readonly message: string;
      readonly issues: readonly [
        BattleCreatureInitIssueLeaf,
        BattleCreatureInitIssueLeaf,
        ...BattleCreatureInitIssueLeaf[],
      ];
    };

export function battleCreatureInitIssue(
  message: string,
  reason: CharacterBattleInitIssueReason = {
    kind: "characterBuildProjection",
    phase: "derivedState",
  },
): Result.Result<never, BattleCreatureInitLeafIssue> {
  return Result.fail({
    tag: "battleCreatureInitIssue",
    message,
    ...characterBattleInitIssueFactFields(reason),
  });
}

export function battleCreatureInitIssueFromCharacterBuildProjection(
  issue: CharacterBuildProjectionIssue,
  phase: CharacterBattleBuildProjectionPhase,
): BattleCreatureInitLeafIssue {
  const { tag: cause, ...causeFields } = issue.cause;
  const reason =
    issue.cause.tag === "invalidChoiceOption"
      ? {
          kind: "characterBuildProjection" as const,
          phase,
          cause,
          causeReason: issue.cause.reason,
          optionId: issue.cause.optionId,
        }
      : {
          kind: "characterBuildProjection" as const,
          phase,
          cause,
          ...causeFields,
        };
  return {
    tag: "battleCreatureInitIssue",
    message: characterCreationIssueMessage(issue),
    ...characterBattleInitIssueFactFields(reason),
  };
}

export function battleCreatureInitIssuesFromCharacterBuildProjection(
  issues: ReadonlyNonEmptyArray<CharacterBuildProjectionIssue>,
  phase: CharacterBattleBuildProjectionPhase,
): Result.Result<never, BattleCreatureInitIssue> {
  const [first, ...rest] = issues;
  return battleCreatureInitIssueFromLeaves([
    battleCreatureInitIssueFromCharacterBuildProjection(first, phase),
    ...rest.map((issue) =>
      battleCreatureInitIssueFromCharacterBuildProjection(issue, phase),
    ),
  ]);
}

export function battleCreatureInitIssues(
  first: BattleCreatureInitIssueLeaf,
  second: BattleCreatureInitIssueLeaf,
  ...rest: ReadonlyArray<BattleCreatureInitIssueLeaf>
): Result.Result<
  never,
  Extract<BattleCreatureInitIssue, { tag: "battleCreatureInitIssues" }>
> {
  return Result.fail({
    tag: "battleCreatureInitIssues",
    message: [first, second, ...rest]
      .map(battleCreatureInitIssueMessage)
      .join("; "),
    issues: [first, second, ...rest],
  });
}

export function battleCreatureInitIssueFromLeaves(
  issues: ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf>,
): Result.Result<never, BattleCreatureInitIssue> {
  const [first, second, ...rest] = issues;
  return second === undefined
    ? Result.fail(first)
    : battleCreatureInitIssues(first, second, ...rest);
}

export function battleSupportProfileIssueLeaves(
  issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue>,
): ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf> {
  const project = (
    issue: BattleSupportProfileIssue,
    issueIndex: number,
  ): BattleCreatureInitIssueLeaf =>
    issue.tag === "battleWeaponDefinitionAdmissionIssue"
      ? issue
      : {
          tag: "battleCreatureInitIssue",
          message: issue.message,
          ...characterBattleInitIssueFactFields({
            kind: "characterBattleSupportProjection",
            issueIndex,
          }),
        };
  const [first, ...rest] = issues.map(project);
  return [first, ...rest];
}

export function battleSupportProfileIssuesToBattleCreatureInitIssue(
  issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue>,
): Result.Result<never, BattleCreatureInitIssue> {
  return battleCreatureInitIssueFromLeaves(
    battleSupportProfileIssueLeaves(issues),
  );
}

export function battleCreatureInitIssuesFromMessages(
  messages: readonly string[],
  reasonForIndex: (index: number) => CharacterBattleInitIssueReason,
): Result.Result<never, BattleCreatureInitIssue> {
  const leaves = messages.map((message, index) => ({
    tag: "battleCreatureInitIssue" as const,
    message,
    ...characterBattleInitIssueFactFields(reasonForIndex(index)),
  }));
  if (!isReadonlyArrayNonEmpty(leaves)) {
    return battleCreatureInitIssue(
      "Character battle initialization produced no projection issue facts.",
      reasonForIndex(0),
    );
  }
  return battleCreatureInitIssueFromLeaves(leaves);
}

export function battleCreatureInitIssueLeaves(
  issue: BattleCreatureInitIssue,
): ReadonlyNonEmptyArray<BattleCreatureInitIssueLeaf> {
  if (issue.tag !== "battleCreatureInitIssues") return [issue];
  const [firstIssue, ...restIssues] = issue.issues;
  const firstLeaves = battleCreatureInitIssueLeaves(firstIssue);
  return [...firstLeaves, ...restIssues.flatMap(battleCreatureInitIssueLeaves)];
}

export function battleCreatureInitIssueMessage(
  issue: BattleCreatureInitIssue,
): string {
  return issue.tag === "battleCreatureInitIssues"
    ? issue.issues.map(battleCreatureInitIssueMessage).join("; ")
    : issue.message;
}

export function characterUnarmoredArmorClassBases(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly shieldedBaseChoice?: CharacterSheetArmorClassBaseChoice;
  readonly unshieldedBaseChoice?: CharacterSheetArmorClassBaseChoice;
}): Result.Result<
  {
    readonly shielded: Extract<
      ArmorClassBaseSource,
      { readonly kind: "ability_sum" }
    >;
    readonly unshielded: Extract<
      ArmorClassBaseSource,
      { readonly kind: "ability_sum" }
    >;
  },
  BattleCreatureInitIssue
> {
  const shielded = characterSheetUnarmoredArmorClassBase({
    build: input.build,
    unitLibrary: input.unitLibrary,
    ...(input.shieldedBaseChoice === undefined
      ? {}
      : { baseChoice: input.shieldedBaseChoice }),
    wieldingShield: true,
  });
  if (Result.isFailure(shielded)) {
    return battleCreatureInitIssue(shielded.failure.message);
  }
  const unshielded = characterSheetUnarmoredArmorClassBase({
    build: input.build,
    unitLibrary: input.unitLibrary,
    ...(input.unshieldedBaseChoice === undefined
      ? {}
      : { baseChoice: input.unshieldedBaseChoice }),
    wieldingShield: false,
  });
  return Result.isFailure(unshielded)
    ? battleCreatureInitIssue(unshielded.failure.message)
    : Result.succeed({
        shielded: shielded.success,
        unshielded: unshielded.success,
      });
}

export type CharacterBattleWeaponAttackInitProjection = {
  readonly attack: CharacterBattleCreatureInitWeaponAttack | null;
  readonly offHandAttack: CharacterBattleCreatureInitWeaponAttack | undefined;
  readonly otherOwnedWeapons: readonly CharacterBattleOtherOwnedWeaponInit[];
};

export const CHARACTER_WEAPON_ATTACK_SLOTS = ["main", "offHand"] as const;

type CharacterWeaponLoadoutRequest = {
  readonly itemId: CharacterEquipmentItemId;
  /** Whether this copy of the item is the one the character is attuned to. */
  readonly attuned: boolean;
} & (
  | { readonly slot: "main"; readonly grip: WeaponGrip }
  | { readonly slot: "offHand" }
);

type CharacterWeaponLoadoutProjection =
  | {
      readonly slot: "main";
      readonly attack: CharacterBattleCreatureInitWeaponAttack | null;
    }
  | {
      readonly slot: "offHand";
      readonly attack: CharacterBattleCreatureInitWeaponAttack;
    };

function characterWeaponLoadoutRequests(
  build: CharacterBuildProjection,
): readonly CharacterWeaponLoadoutRequest[] {
  const loadoutWeapon = build.equipment.loadout.weapon;
  const offHandLoadoutWeapon = build.equipment.loadout.offHandWeapon;
  return [
    ...(loadoutWeapon === undefined
      ? []
      : [
          {
            slot: "main" as const,
            itemId: loadoutWeapon.itemId,
            attuned: loadoutItemIsAttuned(build.equipment, "weapon"),
            grip: loadoutWeapon.grip,
          },
        ]),
    ...(offHandLoadoutWeapon === undefined
      ? []
      : [
          {
            slot: "offHand" as const,
            itemId: offHandLoadoutWeapon.itemId,
            attuned: loadoutItemIsAttuned(build.equipment, "offHandWeapon"),
          },
        ]),
  ];
}

type CharacterBattleWeaponAttackInitProjectionInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
  readonly classLevels: readonly CharacterBattleClassLevelInit[];
  readonly pactBladeBondedWeaponItemId?: CharacterEquipmentItemId;
};

export function characterBattleWeaponAttackInitProjection(
  input: CharacterBattleWeaponAttackInitProjectionInput,
): Result.Result<
  CharacterBattleWeaponAttackInitProjection,
  BattleCreatureInitIssue
> {
  const proficiencies = characterBuildProficiencies(
    input.build,
    input.unitLibrary,
  );
  if (Result.isFailure(proficiencies)) {
    return battleCreatureInitIssuesFromCharacterBuildProjection(
      proficiencies.failure,
      "proficiencies",
    );
  }
  return characterBattleWeaponAttackInitProjectionFromWeaponProficiencies(
    input,
    characterWeaponProficiencies(proficiencies.success),
  );
}

export function characterWeaponProficiencies(
  proficiencies: CharacterBuildProficiencies,
): readonly WeaponProficiency[] {
  return [
    ...proficiencies.weapon.map((category) => ({
      kind: "weapon_category" as const,
      category,
    })),
    ...proficiencies.weaponPropertyFilters,
  ];
}

export function characterBattleWeaponAttackInitProjectionFromWeaponProficiencies(
  input: CharacterBattleWeaponAttackInitProjectionInput,
  weaponProficiencies: readonly WeaponProficiency[],
): Result.Result<
  CharacterBattleWeaponAttackInitProjection,
  BattleCreatureInitIssue
> {
  const projections = traverseValidation(
    characterWeaponLoadoutRequests(input.build),
    (request) =>
      projectCharacterWeaponLoadoutRequest(
        { ...input, weaponProficiencies },
        request,
      ),
  );
  if (Result.isFailure(projections)) {
    const [firstFailure, ...remainingFailures] = projections.failure;
    const [firstIssue, ...remainingFirstIssueLeaves] =
      battleCreatureInitIssueLeaves(firstFailure);
    return battleCreatureInitIssueFromLeaves([
      firstIssue,
      ...remainingFirstIssueLeaves,
      ...remainingFailures.flatMap(battleCreatureInitIssueLeaves),
    ]);
  }
  const attack = projections.success.find(
    ({ slot }) => slot === "main",
  )?.attack;
  const offHandAttack = projections.success.find(
    (
      projection,
    ): projection is Extract<
      CharacterWeaponLoadoutProjection,
      { readonly slot: "offHand" }
    > => projection.slot === "offHand",
  )?.attack;
  return Result.map(
    characterOtherOwnedWeapons({ ...input, weaponProficiencies }),
    (otherOwnedWeapons) =>
      weaponsWithDawnUses(input.build.equipment, {
        attack: attack ?? null,
        offHandAttack,
        otherOwnedWeapons,
      }),
  );
}

type CharacterWeaponAttackProjectionInput =
  CharacterBattleWeaponAttackInitProjectionInput & {
    readonly weaponProficiencies: readonly WeaponProficiency[];
  };

/**
 * One battle object for each copy of an owned weapon the selected loadout
 * doesn't hold, with the attack Battle binds for it. The loadout holds the
 * first copy of an item it names, whose battle object is the item itself;
 * the other copies are `<item>#2`, `<item>#3` and so on. A weapon Battle
 * can't execute stays out of the battle, as it would anywhere but a hand;
 * any other projection failure is the character's, and is kept.
 */
function characterOtherOwnedWeapons(
  input: CharacterWeaponAttackProjectionInput,
): Result.Result<
  readonly CharacterBattleOtherOwnedWeaponInit[],
  BattleCreatureInitIssue
> {
  const { weapon, offHandWeapon } = input.build.equipment.loadout;
  const heldItemIds = [weapon?.itemId, offHandWeapon?.itemId].flatMap(
    (itemId) => (itemId === undefined ? [] : [itemId]),
  );
  const ownedStock = ownedWeaponStock(input.build);
  const copies = traverseValidation(ownedStock, (stock) =>
    ownedWeaponSpareCopies(input, stock, {
      underItsId: heldItemIds.filter((itemId) => itemId === stock.itemId)
        .length,
      // One hand's id can name a copy that is owned under the other hand's.
      underTheOtherHandsId: heldItemIds.filter(
        (itemId) =>
          !ownedStock.some((owned) => owned.itemId === itemId) &&
          weaponStockKey(itemId) === weaponStockKey(stock.itemId),
      ).length,
    }),
  );
  if (Result.isFailure(copies)) {
    const [firstFailure, ...remainingFailures] = copies.failure;
    return battleCreatureInitIssueFromLeaves([
      ...battleCreatureInitIssueLeaves(firstFailure),
      ...remainingFailures.flatMap(battleCreatureInitIssueLeaves),
    ]);
  }
  return Result.succeed(copies.success.flat());
}

type OwnedWeaponStock = {
  readonly itemId: CharacterEquipmentItemId;
  readonly quantity: number;
};

/**
 * The owned weapon items with their quantities summed by item id, since
 * separate owned entries (a catalog item and an authored catalog item, say)
 * can name the same item.
 */
function ownedWeaponStock(
  build: CharacterBuildProjection,
): readonly OwnedWeaponStock[] {
  const quantities = new Map<CharacterEquipmentItemId, number>();
  for (const item of build.equipment.owned) {
    if (!isOwnedWeaponItem(item)) continue;
    quantities.set(
      item.itemId,
      (quantities.get(item.itemId) ?? 0) + Number(item.quantity),
    );
  }
  return [...quantities].map(([itemId, quantity]) => ({ itemId, quantity }));
}

function isOwnedWeaponItem(
  item: CharacterBuildProjection["equipment"]["owned"][number],
): item is Extract<
  CharacterBuildProjection["equipment"]["owned"][number],
  { readonly kind: "catalogItem" | "authoredCatalogItem" }
> {
  if (item.kind !== "catalogItem" && item.kind !== "authoredCatalogItem")
    return false;
  const { slot } = characterEquipmentItemSourceFromId(item.itemId);
  return slot === "main" || slot === "off";
}

function ownedWeaponSpareCopies(
  input: CharacterWeaponAttackProjectionInput,
  stock: OwnedWeaponStock,
  held: { readonly underItsId: number; readonly underTheOtherHandsId: number },
): Result.Result<
  readonly CharacterBattleOtherOwnedWeaponInit[],
  BattleCreatureInitIssue
> {
  const spareCopies = Math.max(
    stock.quantity - held.underItsId - held.underTheOtherHandsId,
    0,
  );
  if (spareCopies === 0) return Result.succeed([]);
  const request = {
    slot: "main",
    itemId: stock.itemId,
    attuned: spareWeaponIsAttuned(input.build.equipment, stock.itemId),
    grip: "one_handed",
  } as const satisfies CharacterWeaponLoadoutRequest;
  const unit = getRequiredUnit(
    input.unitLibrary,
    characterEquipmentItemSourceFromId(stock.itemId).unitId,
  );
  if (Result.isFailure(unit))
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(unit.failure),
    );
  if (Result.isFailure(characterWeaponBattleUse({ ...input, request })))
    return Result.succeed([]);
  return Result.map(
    ownedWeaponCopyAttacks(input, request, held.underItsId === 0),
    (attacks) =>
      attacks === null
        ? []
        : Array.from({ length: spareCopies }, (_, index) => ({
            itemId: ownedWeaponCopyObjectId(
              stock.itemId,
              held.underItsId + index + 1,
            ),
            attack: index === 0 ? attacks.firstCopy : attacks.otherCopies,
          })),
  );
}

/**
 * The attacks for an item's spare copies. A Pact of the Blade bond names an
 * item, and the bonded weapon is that item's first copy: held by the loadout
 * when it names the item, otherwise the first spare. No other copy is bonded.
 * Attunement names one copy the same way.
 */
function ownedWeaponCopyAttacks(
  input: CharacterWeaponAttackProjectionInput,
  request: CharacterWeaponLoadoutRequest,
  firstCopyIsSpare: boolean,
): Result.Result<
  {
    readonly firstCopy: CharacterBattleCreatureInitWeaponAttack;
    readonly otherCopies: CharacterBattleCreatureInitWeaponAttack;
  } | null,
  BattleCreatureInitIssue
> {
  const { pactBladeBondedWeaponItemId: _bond, ...unbondedInput } = input;
  const otherCopies = projectCharacterWeaponLoadoutRequest(unbondedInput, {
    ...request,
    attuned: false,
  });
  if (Result.isFailure(otherCopies)) return Result.fail(otherCopies.failure);
  const firstCopy = firstCopyIsSpare
    ? projectCharacterWeaponLoadoutRequest(input, request)
    : otherCopies;
  if (Result.isFailure(firstCopy)) return Result.fail(firstCopy.failure);
  const first = firstCopy.success.attack;
  const other = otherCopies.success.attack;
  return Result.succeed(
    first === null || other === null
      ? null
      : { firstCopy: first, otherCopies: other },
  );
}

export function characterBattleLoadoutFromBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBattleLoadoutRef, BattleCreatureInitLeafIssue> {
  const { loadout } = input.build.equipment;
  const ownedItems = ownedItemLoadoutFromBuild(input);
  if (Result.isFailure(ownedItems)) return Result.fail(ownedItems.failure);
  const armorUnitId = characterBuildEquipmentItemUnitId(loadout.armor);
  const shieldUnitId = characterBuildEquipmentItemUnitId(loadout.shield);
  const weaponUnitId = characterBuildEquipmentItemUnitId(
    loadout.weapon?.itemId,
  );
  const offHandWeaponUnitId = characterBuildEquipmentItemUnitId(
    loadout.offHandWeapon?.itemId,
  );

  return Result.match(characterSheetSelectedEquipmentFacts(input), {
    onFailure: ({ message }) => battleCreatureInitIssue(message),
    onSuccess: ({ armor: armorFacts, shield: shieldFacts }) =>
      Result.succeed({
        ...ownedItems.success,
        ...(loadout.armor == null || armorUnitId == null
          ? {}
          : {
              armor: {
                itemId: battleObjectId(loadout.armor),
                unitId: armorUnitId,
                ...armorFacts,
              },
            }),
        ...(loadout.shield == null || shieldUnitId == null
          ? {}
          : {
              shield: {
                itemId: battleObjectId(loadout.shield),
                unitId: shieldUnitId,
                ...shieldFacts,
              },
            }),
        ...(loadout.weapon == null || weaponUnitId == null
          ? {}
          : {
              weapon: {
                itemId: battleObjectId(loadout.weapon.itemId),
                unitId: weaponUnitId,
                grip: loadout.weapon.grip,
              },
            }),
        ...(loadout.offHandWeapon == null || offHandWeaponUnitId == null
          ? {}
          : {
              offHandWeapon: {
                itemId: battleObjectId(loadout.offHandWeapon.itemId),
                unitId: offHandWeaponUnitId,
              },
            }),
      }),
  });
}

/** The held item and the worn magic items, which are owned item instances. */
function ownedItemLoadoutFromBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  Pick<CharacterBattleLoadoutRef, "heldItem" | "wornItems">,
  BattleCreatureInitLeafIssue
> {
  const { equipment } = input.build;
  const heldItemIssue = characterBuildHeldItemLoadoutIssue(equipment);
  if (heldItemIssue !== undefined)
    return battleCreatureInitIssue(
      characterBuildEquipmentLoadoutIssueMessage(heldItemIssue),
    );
  const wornItems = characterBuildWornItems({
    equipment,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(wornItems))
    return battleCreatureInitIssue(
      characterBuildWornItemIssueMessage(wornItems.failure[0]),
    );
  const { heldItem } = equipment.loadout;
  const [firstWorn, ...otherWorn] = wornItems.success;
  return Result.succeed({
    ...(heldItem === undefined ? {} : { heldItem }),
    ...(firstWorn === undefined
      ? {}
      : { wornItems: [firstWorn, ...otherWorn] }),
  });
}

function characterBuildEquipmentItemUnitId(
  itemId:
    | NonNullable<CharacterBuildProjection["equipment"]["loadout"]["armor"]>
    | NonNullable<CharacterBuildProjection["equipment"]["loadout"]["shield"]>
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["weapon"]
      >["itemId"]
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
      >["itemId"]
    | undefined,
): UnitRecord["id"] | undefined {
  if (itemId == null) {
    return undefined;
  }

  return characterEquipmentItemSourceFromId(itemId).unitId;
}

export function characterPactBladeBondedWeaponItemId(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly itemId:
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["weapon"]
      >["itemId"]
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
      >["itemId"]
    | undefined;
}): Result.Result<
  | NonNullable<
      CharacterBuildProjection["equipment"]["loadout"]["weapon"]
    >["itemId"]
  | NonNullable<
      CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
    >["itemId"]
  | undefined,
  BattleCreatureInitIssue
> {
  if (input.itemId === undefined) {
    return Result.succeed(undefined);
  }
  if (!hasPactOfTheBlade(input.build)) {
    return battleCreatureInitIssue(
      "Pact of the Blade bond requires selected pact_of_the_blade invocation ownership.",
    );
  }
  const loadoutItemIds = [
    input.build.equipment.loadout.weapon?.itemId,
    input.build.equipment.loadout.offHandWeapon?.itemId,
  ];
  if (!loadoutItemIds.some((itemId) => itemId === input.itemId)) {
    return battleCreatureInitIssue(
      "Pact of the Blade bond must reference a wielded loadout weapon.",
    );
  }
  if (
    !input.build.equipment.owned.some(
      (item) =>
        (item.kind === "catalogItem" || item.kind === "authoredCatalogItem") &&
        item.itemId === input.itemId,
    )
  ) {
    return battleCreatureInitIssue(
      "Pact of the Blade bond must reference owned equipment.",
    );
  }
  const weaponUnitId = characterEquipmentItemSourceFromId(input.itemId).unitId;
  const unit = getRequiredUnit(input.unitLibrary, weaponUnitId);
  if (Result.isFailure(unit)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(unit.failure),
    );
  }
  if (
    unit.success.kind !== "weapon" ||
    unit.success.usage !== "melee" ||
    (unit.success.category !== "simple" &&
      unit.success.category !== "martial") ||
    unit.success.damage.kind !== "dice"
  ) {
    return battleCreatureInitIssue(
      "Pact of the Blade bond must reference a Simple or Martial Melee weapon with dice damage.",
    );
  }
  return Result.succeed(input.itemId);
}

function projectCharacterWeaponLoadoutRequest(
  input: CharacterBattleWeaponAttackInitProjectionInput & {
    readonly weaponProficiencies: readonly WeaponProficiency[];
  },
  request: CharacterWeaponLoadoutRequest,
): Result.Result<CharacterWeaponLoadoutProjection, BattleCreatureInitIssue> {
  return Result.flatMap(
    characterWeaponDefinitionForBattle({
      request,
      unitLibrary: input.unitLibrary,
    }),
    (
      admitted,
    ): Result.Result<
      CharacterWeaponLoadoutProjection,
      BattleCreatureInitIssue
    > => {
      if (admitted.definition === null)
        return Result.succeed({ slot: "main", attack: null });
      const { weapon, definition, magic } = admitted.definition;
      const boundWeapon = bindCharacterWeaponExecutionWeapon({
        weaponUnitId: weapon.id,
        definition,
        weaponMasteries: input.weaponMasteries,
        magic,
      });
      if (Result.isFailure(boundWeapon)) {
        return battleCreatureInitIssueFromLeaves(
          battleWeaponDefinitionAdmissionIssues(weapon.id, boundWeapon.failure),
        );
      }
      const versatileDamage =
        request.slot === "main"
          ? admitVersatileMeleeDamage(boundWeapon.success, request.grip)
          : Result.succeed(undefined);
      if (Result.isFailure(versatileDamage))
        return battleCreatureInitIssue(versatileDamage.failure.message);
      const executionWeapon = boundWeapon.success;

      const weaponAttackAbilitySelection =
        characterWeaponAttackAbilitySelection(executionWeapon, input.build);
      const weaponAttackAbility = weaponAttackAbilitySelection.selected;
      const isProficient = input.weaponProficiencies.some((proficiency) =>
        weaponMatchesProficiency(executionWeapon, proficiency),
      );
      const baseAttack = {
        ...characterBattleCreatureInitWeaponAttack({
          kind: "weapon",
          weapon: executionWeapon,
          ability: weaponAttackAbility.ability,
          abilityModifier: weaponAttackAbility.modifier,
          ...(isProficient
            ? {
                attackBonus: battleAttackBonus(
                  Number(weaponAttackAbility.modifier) +
                    Number(
                      proficiencyBonusForCharacterLevel(
                        characterBuildLevel(input.build),
                      ),
                    ),
                ),
              }
            : {}),
          ...(weaponAttackAbilitySelection.tiedAlternate === undefined
            ? {}
            : {
                alternateAbilityChoices: [
                  characterWeaponAttackAbilityChoice(
                    weaponAttackAbilitySelection.tiedAlternate,
                    input.build,
                    isProficient,
                  ),
                ],
              }),
        }),
        ability: weaponAttackAbility.ability,
      } as const satisfies PhysicalAbilityWeaponAttack;
      const martialArts = martialArtsAttackProjectionForBuild({
        build: input.build,
        unitLibrary: input.unitLibrary,
        classLevels: input.classLevels,
      });
      if (Result.isFailure(martialArts)) {
        return battleCreatureInitIssue(
          battleCreatureInitIssueMessage(martialArts.failure),
        );
      }
      const projectedAttack = characterMartialArtsWeaponAttack(
        baseAttack,
        weapon,
        input.build,
        martialArts.success,
      );
      return Result.succeed({
        slot: admitted.slot,
        attack: pactBladeWeaponAttack(
          projectedAttack,
          input.build,
          request.itemId,
          input.pactBladeBondedWeaponItemId,
        ),
      });
    },
  );
}

type PhysicalWeaponAttackAbility = {
  readonly ability: "str" | "dex";
  readonly modifier: AbilityModifier;
};

type CharacterWeaponAttackAbilityChoice = NonNullable<
  CharacterBattleCreatureInitWeaponAttack["alternateAbilityChoices"]
>[number];

function characterWeaponAttackAbilitySelection(
  weapon: Pick<WeaponRecord, "usage" | "properties">,
  build: CharacterBuildProjection,
): {
  readonly selected: PhysicalWeaponAttackAbility;
  readonly tiedAlternate?: PhysicalWeaponAttackAbility;
} {
  const strength = {
    ability: "str" as const,
    modifier: battleAbilityModifier(scoreModifier(build.abilityScores.str)),
  };
  const dexterity = {
    ability: "dex" as const,
    modifier: battleAbilityModifier(scoreModifier(build.abilityScores.dex)),
  };
  const considered =
    weapon.properties?.some(({ kind }) => kind === "finesse") === true
      ? ([strength, dexterity] as const)
      : Match.value(weapon.usage).pipe(
          Match.when("melee", () => [strength] as const),
          Match.when("ranged", () => [dexterity] as const),
          Match.exhaustive,
        );
  // Product policy: prefer the strongest legal STR/DEX projection. Preserve a
  // distinct execution choice only when the modifiers tie; the MCP workflow
  // guide publishes this policy rather than presenting it as a RAW mandate.
  const selected = considered.reduce((preferred, candidate) =>
    candidate.modifier >= preferred.modifier ? candidate : preferred,
  );
  const tiedAlternate = considered.find(
    (candidate) =>
      candidate !== selected && candidate.modifier === selected.modifier,
  );
  return {
    selected,
    ...(tiedAlternate === undefined ? {} : { tiedAlternate }),
  };
}

function characterWeaponAttackAbilityChoice(
  choice: PhysicalWeaponAttackAbility,
  build: CharacterBuildProjection,
  isProficient: boolean,
): CharacterWeaponAttackAbilityChoice {
  return {
    ability: choice.ability,
    abilityModifier: choice.modifier,
    attackBonus: battleAttackBonus(
      Number(choice.modifier) +
        (isProficient
          ? Number(
              proficiencyBonusForCharacterLevel(characterBuildLevel(build)),
            )
          : 0),
    ),
    damageAbilityModifier: choice.modifier,
  };
}

type CharacterBattleWeaponDefinition = {
  readonly weapon: WeaponRecord;
  readonly definition: AdmittedWeaponDefinition;
  /** Undefined for a nonmagical weapon. */
  readonly magic?: CharacterWeaponMagic | undefined;
};

type CharacterWeaponDefinitionProjection =
  | {
      readonly slot: "main";
      readonly definition: CharacterBattleWeaponDefinition | null;
    }
  | {
      readonly slot: "offHand";
      readonly definition: CharacterBattleWeaponDefinition;
    };

function characterWeaponDefinitionForBattle(input: {
  readonly request: CharacterWeaponLoadoutRequest;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterWeaponDefinitionProjection,
  BattleCreatureInitIssue
> {
  const source = characterEquipmentItemSourceFromId(input.request.itemId);
  const unit = getRequiredUnit(input.unitLibrary, source.unitId);
  if (Result.isFailure(unit)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(unit.failure),
    );
  }
  if (unit.success.kind !== "weapon") {
    return Match.value(input.request.slot).pipe(
      Match.when("offHand", () =>
        battleCreatureInitIssue(
          "Off-hand weapon loadout must reference a Weapon Unit.",
        ),
      ),
      Match.when("main", () =>
        Result.succeed({ slot: "main" as const, definition: null }),
      ),
      Match.exhaustive,
    );
  }
  const weapon = unit.success;
  const magic = characterWeaponMagicForBattle({
    weapon,
    magicVariantId: source.magicVariantId,
    attuned: input.request.attuned,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(magic)) return Result.fail(magic.failure);
  return Match.value(
    admitWeaponDefinition({
      weapon,
      unitCatalog: input.unitLibrary,
    }),
  ).pipe(
    Match.when({ tag: "rejected" }, ({ issues }) =>
      battleCreatureInitIssueFromLeaves(
        battleWeaponDefinitionAdmissionIssues(weapon.id, issues),
      ),
    ),
    Match.when({ tag: "admitted" }, (definition) =>
      Result.succeed({
        slot: input.request.slot,
        definition: {
          weapon,
          definition,
          magic: magic.success,
        },
      }),
    ),
    Match.exhaustive,
  );
}

/** The magic template variant an owned weapon item carries, admitted for Battle. */
function characterWeaponMagicForBattle(input: {
  readonly weapon: WeaponRecord;
  readonly magicVariantId: string | undefined;
  readonly attuned: boolean;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterWeaponMagic | undefined, BattleCreatureInitIssue> {
  if (input.magicVariantId === undefined) return Result.succeed(undefined);
  const resolved = resolveMagicTemplateVariant({
    item: input.weapon,
    variantId: input.magicVariantId,
    unitCatalog: input.unitLibrary,
  });
  const unattuned = Result.isSuccess(resolved)
    ? unattunedTemplateMagic(resolved.success, input.attuned)
    : undefined;
  if (unattuned !== undefined) return Result.succeed(unattuned);
  return magicTemplateVariantForBattle(
    Result.mapError(resolved, magicTemplateVariantIssueMessage),
    admitWeaponMagicTemplateVariant,
    () => input.weapon.id,
  );
}

/** The magic template variant a stock of ammunition carries, admitted for Battle. */
export function ammunitionMagicForBattle(
  variantId: string | undefined,
  unitCatalog: UnitCatalog,
): Result.Result<
  WeaponBonusTemplateMagic | undefined,
  BattleCreatureInitIssue
> {
  if (variantId === undefined) return Result.succeed(undefined);
  return magicTemplateVariantForBattle(
    Result.mapError(
      resolveAmmunitionMagicTemplateVariant({ variantId, unitCatalog }),
      ammunitionMagicVariantIssueMessage,
    ),
    admitAmmunitionMagicTemplateVariant,
    ({ template }) => template.id,
  );
}

function magicTemplateVariantForBattle<Magic extends CharacterWeaponMagic>(
  resolved: Result.Result<MagicTemplateVariantResolution, string>,
  admit: (
    resolution: MagicTemplateVariantResolution,
  ) => Result.Result<
    Magic,
    Result.Result.Failure<ReturnType<typeof admitWeaponMagicTemplateVariant>>
  >,
  refusedUnitId: (
    resolution: MagicTemplateVariantResolution,
  ) => UnitRecord["id"],
): Result.Result<Magic, BattleCreatureInitIssue> {
  if (Result.isFailure(resolved))
    return battleCreatureInitIssue(resolved.failure);
  const admitted = admit(resolved.success);
  return Result.isFailure(admitted)
    ? battleCreatureInitIssueFromLeaves(
        battleWeaponDefinitionAdmissionIssues(
          refusedUnitId(resolved.success),
          admitted.failure,
        ),
      )
    : Result.succeed(admitted.success);
}

type CharacterEquippedWeaponBattleBlocker = {
  readonly slot: CharacterWeaponLoadoutRequest["slot"];
  readonly itemId: CharacterEquipmentItemId;
  readonly weaponUnitId: UnitRecord["id"];
  readonly messages: readonly [string, ...string[]];
  readonly weaponDefinitionAdmittedOwnedAlternatives: readonly CharacterEquipmentItemId[];
};

/**
 * The Spell Accesses a build casts from outside a class's Spellcasting: its
 * Magic Initiate feats, then its species traits.
 */
function projectCharacterBattleSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const parsed = parseCharacterBattleMagicInitiateSpellAccesses(input);
  if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
  const magicInitiate =
    projectCharacterBattleMagicInitiateSpellAccessesForCasting({
      ...input,
      accesses: parsed.success,
    });
  if (Result.isFailure(magicInitiate)) {
    return Result.fail(magicInitiate.failure);
  }
  const speciesTrait = projectCharacterBattleSpeciesTraitSpellAccesses(input);
  if (Result.isFailure(speciesTrait)) return Result.fail(speciesTrait.failure);
  const heldItem = projectCharacterBattleHeldItemSpellAccesses(input, [
    ...magicInitiate.success,
    ...speciesTrait.success,
  ]);
  if (Result.isFailure(heldItem)) return Result.fail(heldItem.failure);
  return Result.succeed([
    ...magicInitiate.success,
    ...speciesTrait.success,
    ...heldItem.success,
  ]);
}

/** The unit whose charges cast spells, when the build holds such an item. */
function heldSpellcastingItem(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): CharacterBattleHeldItemSpellAccessInit["source"]["sourceUnit"] | undefined {
  const { loadout, owned } = input.build.equipment;
  const item = owned.find(
    (candidate): candidate is CharacterBuildOwnedItemInstance =>
      candidate.kind === "itemInstance" &&
      candidate.instanceId === loadout.heldItem?.instanceId,
  );
  if (item === undefined) return undefined;
  return input.unitLibrary.getUnit(item.definitionId).pipe(
    Option.flatMap((unit) =>
      Option.fromUndefinedOr(ownedItemChargePoolDefinition(unit)),
    ),
    Option.flatMap(({ definitionId, mechanics }) =>
      mechanics.family === "spellcasting_charge_pool"
        ? Option.some({ id: definitionId, mechanics })
        : Option.none(),
    ),
    Option.getOrUndefined,
  );
}

/**
 * The spells the item in hand casts. They are there whether or not the holder
 * is attuned: its charge pool says whether the holder can expend charges.
 */
function projectCharacterBattleHeldItemSpellAccesses(
  input: {
    readonly build: CharacterBuildProjection;
    readonly unitLibrary: UnitCatalog;
  },
  ownAccesses: readonly CharacterBattleSpellAccessInit[],
): Result.Result<
  readonly CharacterBattleHeldItemSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const sourceUnit = heldSpellcastingItem(input);
  if (sourceUnit === undefined) return Result.succeed([]);
  return spellRecordsForIds(
    input.unitLibrary,
    sourceUnit.mechanics.castings.map(({ spellId }) => spellId),
  ).pipe(
    Result.map((spells) => [
      {
        source: { tag: "heldItem", sourceUnit },
        spellcastingAbilityModifier: highestSpellcastingAbilityModifier(
          input.build,
          ownAccesses,
        ),
        spells,
      },
    ]),
  );
}

/**
 * The modifier a spell cast from an item uses. The holder chooses between the
 * spellcasting abilities that its classes, feats and species traits give it, and
 * the highest is never a worse choice. Without one, it is +0 (SRD 5.2.1
 * magic-items.md, "Spells Cast from Items"; ASSUMPTIONS A156).
 */
function highestSpellcastingAbilityModifier(
  { abilityScores, spellcasting }: CharacterBuildProjection,
  ownAccesses: readonly CharacterBattleSpellAccessInit[],
): number {
  const modifiers = [
    ...(spellcasting?.sources ?? []).map(({ spellcastingAbility }) =>
      Number(
        battleAbilityModifier(
          scoreModifier(abilityScores[spellcastingAbility]),
        ),
      ),
    ),
    ...ownAccesses.map(
      ({ spellcastingAbilityModifier }) => spellcastingAbilityModifier,
    ),
  ];
  return modifiers.length === 0 ? 0 : Math.max(...modifiers);
}

/**
 * Whether Battle can use the weapon a loadout request names, for the
 * character's selected Weapon Masteries: its definition is admitted, and any
 * mastery selected for it is supported.
 */
function characterWeaponBattleUse(input: {
  readonly request: CharacterWeaponLoadoutRequest;
  readonly unitLibrary: UnitCatalog;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
}): Result.Result<
  CharacterWeaponDefinitionProjection,
  BattleCreatureInitIssue
> {
  const admitted = characterWeaponDefinitionForBattle(input);
  if (Result.isFailure(admitted) || admitted.success.definition === null) {
    return admitted;
  }
  const { weapon, definition, magic } = admitted.success.definition;
  const bound = bindCharacterWeaponExecutionWeapon({
    weaponUnitId: weapon.id,
    definition,
    weaponMasteries: input.weaponMasteries,
    magic,
  });
  return Result.isFailure(bound)
    ? battleCreatureInitIssueFromLeaves(
        battleWeaponDefinitionAdmissionIssues(weapon.id, bound.failure),
      )
    : admitted;
}

export function characterBuildEquippedWeaponBattleBlockers(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterEquippedWeaponBattleBlocker[],
  BattleCreatureInitIssue
> {
  const weaponMasteries = characterBattleWeaponMasterySelections(
    input.build,
    input.unitLibrary,
  );
  if (Result.isFailure(weaponMasteries)) {
    return battleSupportProfileIssuesToBattleCreatureInitIssue(
      weaponMasteries.failure,
    );
  }
  const blockers = characterWeaponLoadoutRequests(
    input.build,
  ).flatMap<CharacterEquippedWeaponBattleBlocker>((request) => {
    const source = characterEquipmentItemSourceFromId(request.itemId);
    const admission = characterWeaponBattleUse({
      request,
      unitLibrary: input.unitLibrary,
      weaponMasteries: weaponMasteries.success,
    });
    if (Result.isSuccess(admission)) return [];
    return [
      {
        slot: request.slot,
        itemId: request.itemId,
        weaponUnitId: source.unitId,
        messages: [battleCreatureInitIssueMessage(admission.failure)],
        weaponDefinitionAdmittedOwnedAlternatives:
          input.build.equipment.owned.flatMap((item) => {
            if (
              item.kind !== "catalogItem" &&
              item.kind !== "authoredCatalogItem"
            )
              return [];
            const candidate = characterEquipmentItemSourceFromId(item.itemId);
            if (candidate.slot !== source.slot) return [];
            const alternative = characterWeaponBattleUse({
              request: {
                ...request,
                itemId: item.itemId,
                attuned: equipmentIsAttunedToItem(input.build.equipment, {
                  kind: "catalogItem",
                  itemId: item.itemId,
                }),
              },
              unitLibrary: input.unitLibrary,
              weaponMasteries: weaponMasteries.success,
            });
            return Result.isSuccess(alternative) &&
              alternative.success.definition !== null
              ? [item.itemId]
              : [];
          }),
      },
    ];
  });
  return Result.succeed(blockers);
}

function characterMartialArtsWeaponAttack(
  baseAttack: PhysicalAbilityWeaponAttack,
  weapon: Extract<UnitRecord, { readonly kind: "weapon" }>,
  build: CharacterBuildProjection,
  martialArts: MartialArtsAttackProjection | null,
): PhysicalAbilityWeaponAttack {
  return martialArts === null || !isMonkWeapon(weapon)
    ? baseAttack
    : martialArtsWeaponAttack(baseAttack, build);
}

export function characterBaseUnarmedStrikeActionOption(
  build: CharacterBuildProjection,
  unitLibrary?: UnitCatalog,
  classLevels: readonly CharacterBattleClassLevelInit[] = [],
): Result.Result<CharacterUnarmedStrikeActionOption, BattleCreatureInitIssue> {
  const strengthModifier = battleAbilityModifier(
    scoreModifier(build.abilityScores.str),
  );
  const buildProficiencyBonus = proficiencyBonusForCharacterLevel(
    characterBuildLevel(build),
  );
  const baseAttack = {
    kind: "unarmedStrike",
    effect: {
      kind: "damage",
      damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
    },
    attackAbility: "str",
    attackAbilityModifier: strengthModifier,
    attackBonus: battleAttackBonus(
      Number(strengthModifier) + Number(buildProficiencyBonus),
    ),
    damageAbilityModifier: strengthModifier,
  } as const satisfies CharacterUnarmedStrikeActionOption;
  if (unitLibrary === undefined) return Result.succeed(baseAttack);
  const martialArts = martialArtsAttackProjectionForBuild({
    build,
    unitLibrary,
    classLevels,
  });
  if (Result.isFailure(martialArts)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(martialArts.failure),
    );
  }
  const alternateDamageType = unarmedStrikeAlternateDamageTypeForBuild(
    build,
    unitLibrary,
  );
  if (Result.isFailure(alternateDamageType)) {
    return Result.fail(alternateDamageType.failure);
  }
  const attack =
    martialArts.success === null
      ? baseAttack
      : martialArtsUnarmedStrike(baseAttack, build, martialArts.success);
  return Result.succeed(
    alternateDamageType.success === null
      ? attack
      : { ...attack, alternateDamageType: alternateDamageType.success },
  );
}

/** The damage type an earned feature lets the Unarmed Strike deal instead. */
function unarmedStrikeAlternateDamageTypeForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  NonNullable<CharacterUnarmedStrikeActionOption["alternateDamageType"]> | null,
  BattleCreatureInitIssue
> {
  for (const featureUnitId of characterBuildFeatureUnitIds(
    build,
    unitLibrary,
  )) {
    const unit = getRequiredUnit(unitLibrary, featureUnitId);
    if (Result.isFailure(unit)) return Result.fail(unit.failure);
    const damageType = unarmedStrikeAlternateDamageTypeForUnit(unit.success);
    if (damageType !== null) return Result.succeed(damageType);
  }
  return Result.succeed(null);
}

type MartialArtsAttackProjection = NonNullable<
  ReturnType<typeof martialArtsAttackProjectionProfileForUnit>
>;

const PACT_OF_THE_BLADE_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_blade");
const PACT_OF_THE_CHAIN_INVOCATION_ID =
  eldritchInvocationId("pact_of_the_chain");
const PACT_OF_THE_TOME_INVOCATION_ID = eldritchInvocationId("pact_of_the_tome");
const ELDRITCH_MIND_INVOCATION_ID = eldritchInvocationId("eldritch_mind");
const WARLOCK_CLASS_NAME = "warlock" as const satisfies ClassName;
const PACT_OF_THE_CHAIN_SPELL_ID = "find_familiar";
const PACT_OF_THE_BLADE_ADDITIONAL_DAMAGE_TYPE_CHOICES = [
  "necrotic",
  "psychic",
  "radiant",
] as const satisfies ReadonlyArray<DamageType>;

type PhysicalAbilityWeaponAttack = CharacterBattleCreatureInitWeaponAttack & {
  readonly ability: "str" | "dex";
};

function pactBladeDamageTypeChoices(
  weaponDamageType: DamageType,
): CharacterWeaponAttackDamageTypeChoices {
  if (weaponDamageType === "necrotic") {
    return [weaponDamageType, "psychic", "radiant"];
  }
  if (weaponDamageType === "psychic") {
    return [weaponDamageType, "necrotic", "radiant"];
  }
  if (weaponDamageType === "radiant") {
    return [weaponDamageType, "necrotic", "psychic"];
  }
  return [
    weaponDamageType,
    ...PACT_OF_THE_BLADE_ADDITIONAL_DAMAGE_TYPE_CHOICES,
  ];
}

function pactBladeWeaponAttack(
  attack: PhysicalAbilityWeaponAttack,
  build: CharacterBuildProjection,
  itemId: CharacterEquipmentItemId,
  pactBladeBondedWeaponItemId: CharacterEquipmentItemId | undefined,
): CharacterBattleCreatureInitWeaponAttack {
  if (
    !isPactBladeBondedWeaponAttack(
      attack,
      itemId,
      pactBladeBondedWeaponItemId,
    ) ||
    !hasPactOfTheBlade(build)
  ) {
    return attack;
  }

  const charismaModifier = battleAbilityModifier(
    scoreModifier(build.abilityScores.cha),
  );
  const characterProficiency = proficiencyBonusForCharacterLevel(
    characterBuildLevel(build),
  );
  const charismaAttack = {
    ability: "cha" as const,
    abilityModifier: charismaModifier,
    attackBonus: battleAttackBonus(
      Number(charismaModifier) + Number(characterProficiency),
    ),
    damageAbilityModifier: charismaModifier,
  };
  const existingAlternates = (attack.alternateAbilityChoices ?? []).map(
    (choice) => ({
      ...choice,
      attackBonus: battleAttackBonus(
        Number(choice.abilityModifier) + Number(characterProficiency),
      ),
      damageAbilityModifier: choice.abilityModifier,
    }),
  );
  const alternateAbilityChoices: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice> =
    isReadonlyArrayNonEmpty(existingAlternates)
      ? [existingAlternates[0], ...existingAlternates.slice(1), charismaAttack]
      : [charismaAttack];
  return {
    ...attack,
    attackBonus: battleAttackBonus(
      Number(attack.abilityModifier) + Number(characterProficiency),
    ),
    damageAbilityModifier: attack.abilityModifier,
    alternateAbilityChoices,
    damageTypeChoices: pactBladeDamageTypeChoices(
      attack.weapon.damage.damageType,
    ),
  };
}

function isPactBladeBondedWeaponAttack(
  attack: PhysicalAbilityWeaponAttack,
  itemId: CharacterEquipmentItemId,
  pactBladeBondedWeaponItemId: CharacterEquipmentItemId | undefined,
): boolean {
  return (
    pactBladeBondedWeaponItemId === itemId &&
    attack.weapon.usage === "melee" &&
    attack.weapon.damage.kind === "dice" &&
    (attack.weapon.category === "simple" ||
      attack.weapon.category === "martial")
  );
}

function hasPactOfTheBlade(build: CharacterBuildProjection): boolean {
  return hasSelectedEldritchInvocation(build, PACT_OF_THE_BLADE_INVOCATION_ID);
}

export function characterInvocationFeatures(
  build: CharacterBuildProjection,
): readonly CharacterBattleInvocationFeature[] {
  return [
    ...(hasSelectedEldritchInvocation(build, ELDRITCH_MIND_INVOCATION_ID)
      ? [{ tag: "eldritchMind" as const }]
      : []),
    ...(hasSelectedEldritchInvocation(
      build,
      DEVILS_SIGHT_INVOCATION_OPTION.invocationId,
    )
      ? [
          {
            tag: "normalSightInTheDark" as const,
            rangeFeet:
              DEVILS_SIGHT_INVOCATION_OPTION.normalSightInTheDarkRangeFeet,
          },
        ]
      : []),
    ...cantripsTiedToInvocation(
      build,
      AGONIZING_BLAST_INVOCATION_OPTION.invocationId,
    ).map((spellId) => ({
      tag: "cantripDamageAbilityModifier" as const,
      className: WARLOCK_CLASS_NAME,
      spellId,
      ability: AGONIZING_BLAST_INVOCATION_OPTION.damageRollAbility,
    })),
    ...cantripsTiedToInvocation(
      build,
      ELDRITCH_SPEAR_INVOCATION_OPTION.invocationId,
    ).map((spellId) => ({
      tag: "cantripRangeIncreasePerClassLevel" as const,
      className: WARLOCK_CLASS_NAME,
      spellId,
      feetPerClassLevel:
        ELDRITCH_SPEAR_INVOCATION_OPTION.rangeIncreaseFeetPerWarlockLevel,
    })),
    ...cantripsTiedToInvocation(
      build,
      REPELLING_BLAST_INVOCATION_OPTION.invocationId,
    ).map((spellId) => ({
      tag: "cantripHitPush" as const,
      className: WARLOCK_CLASS_NAME,
      spellId,
      largestTargetSize: REPELLING_BLAST_INVOCATION_OPTION.largestPushedSize,
      upToFeet: REPELLING_BLAST_INVOCATION_OPTION.pushUpToFeet,
    })),
  ];
}

/** The Warlock cantrips the build tied a repeatable invocation to. */
function cantripsTiedToInvocation(
  build: CharacterBuildProjection,
  invocationId: ReturnType<typeof eldritchInvocationId>,
): readonly UnitRecord["id"][] {
  return build.features.flatMap((feature) =>
    feature.kind === "selectedEldritchInvocation" &&
    feature.selection.kind === "repeatable" &&
    feature.selection.invocationId === invocationId &&
    feature.selection.repeatableChoice.kind === "knownWarlockCantrip"
      ? [feature.selection.repeatableChoice.cantripId]
      : [],
  );
}

function hasSelectedEldritchInvocation(
  build: CharacterBuildProjection,
  invocationId: ReturnType<typeof eldritchInvocationId>,
): boolean {
  return build.features.some(
    (feature) =>
      feature.kind === "selectedEldritchInvocation" &&
      feature.selection.invocationId === invocationId,
  );
}

function hasSelectedWarlockEldritchInvocation(
  build: CharacterBuildProjection,
  input: {
    readonly unitLibrary: UnitCatalog;
    readonly invocationId: ReturnType<typeof eldritchInvocationId>;
  },
): boolean {
  return build.features.some((feature) => {
    if (
      feature.kind !== "selectedEldritchInvocation" ||
      feature.selection.invocationId !== input.invocationId
    ) {
      return false;
    }
    const source = input.unitLibrary.getUnit(feature.selectedFromUnitId);
    if (Option.isNone(source) || source.value.kind !== "class_feature") {
      return false;
    }
    const mechanics = source.value.mechanics;
    return (
      mechanics.family === "feature_choice" &&
      mechanics.optionSource.kind === "class_feature_options" &&
      mechanics.optionSource.className === "warlock" &&
      mechanics.optionSource.optionKind === "eldritch_invocation"
    );
  });
}

function martialArtsAttackProjectionForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly classLevels: readonly CharacterBattleClassLevelInit[];
}): Result.Result<MartialArtsAttackProjection | null, BattleCreatureInitIssue> {
  if (!martialArtsLoadoutConditionHolds(input)) {
    return Result.succeed(null);
  }
  const classLevels = input.classLevels.map((entry) => ({
    className: entry.className,
    level: classLevel(entry.level),
  }));
  for (const featureUnitId of characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  )) {
    const unit = getRequiredUnit(input.unitLibrary, featureUnitId);
    if (Result.isFailure(unit)) {
      return battleCreatureInitIssue(
        battleCreatureInitIssueMessage(unit.failure),
      );
    }
    const profile = martialArtsAttackProjectionProfileForUnit(
      unit.success,
      classLevels,
    );
    if (profile !== null) {
      return Result.succeed(profile);
    }
  }
  return Result.succeed(null);
}

function martialArtsLoadoutConditionHolds(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): boolean {
  const loadout = input.build.equipment.loadout;
  if (loadout.armor !== undefined || loadout.shield !== undefined) {
    return false;
  }
  const weaponUnitIds = [
    characterBuildEquipmentItemUnitId(loadout.weapon?.itemId),
    characterBuildEquipmentItemUnitId(loadout.offHandWeapon?.itemId),
  ].filter((unitId): unitId is UnitRecord["id"] => unitId !== undefined);
  return weaponUnitIds.every((unitId) => {
    const unit = input.unitLibrary.getUnit(unitId);
    return Option.isSome(unit) && unit.value.kind === "weapon"
      ? isMonkWeapon(unit.value)
      : false;
  });
}

function martialArtsWeaponAttack(
  attack: PhysicalAbilityWeaponAttack,
  build: CharacterBuildProjection,
): PhysicalAbilityWeaponAttack {
  const chosen = martialArtsChosenAbility(
    build,
    attack.ability,
    attack.abilityModifier,
  );
  return {
    ...attack,
    ability: chosen.ability,
    abilityModifier: chosen.modifier,
    ...(attack.attackBonus === undefined
      ? {}
      : {
          attackBonus: battleAttackBonus(
            Number(chosen.modifier) +
              Number(
                proficiencyBonusForCharacterLevel(characterBuildLevel(build)),
              ),
          ),
        }),
    damageAbilityModifier: chosen.modifier,
  };
}

function martialArtsUnarmedStrike(
  attack: CharacterUnarmedStrikeActionOption & {
    readonly attackAbility: Ability;
  },
  build: CharacterBuildProjection,
  projection: MartialArtsAttackProjection,
): CharacterUnarmedStrikeActionOption {
  const chosen = martialArtsChosenAbility(
    build,
    attack.attackAbility,
    attack.attackAbilityModifier,
  );
  const proficiency = proficiencyBonusForCharacterLevel(
    characterBuildLevel(build),
  );
  const damageReplacement = projection.martialArts.damageReplacement;
  const effect = {
    kind: "damage" as const,
    damage: {
      kind: "mechanicalReplacement" as const,
      dice: damageReplacement.dice,
      dieSize: damageReplacement.dieSize,
      damageType: "bludgeoning" as const,
    },
  };
  return {
    ...attack,
    effect,
    attackAbility: chosen.ability,
    attackAbilityModifier: chosen.modifier,
    attackBonus: battleAttackBonus(
      Number(chosen.modifier) + Number(proficiency),
    ),
    damageAbilityModifier: chosen.modifier,
  };
}

function martialArtsChosenAbility<FallbackAbility extends Ability>(
  build: CharacterBuildProjection,
  fallbackAbility: FallbackAbility,
  fallbackModifier: AbilityModifier,
): {
  readonly ability: "dex" | FallbackAbility;
  readonly modifier: AbilityModifier;
} {
  const dexModifier = battleAbilityModifier(
    scoreModifier(build.abilityScores.dex),
  );
  return dexModifier >= fallbackModifier
    ? { ability: "dex", modifier: dexModifier }
    : { ability: fallbackAbility, modifier: fallbackModifier };
}

function spellcastingAllowedByArmorTraining(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<boolean, BattleCreatureInitIssue> {
  const armor =
    build.equipment.loadout.armor == null
      ? undefined
      : getRequiredUnit(
          unitLibrary,
          characterEquipmentItemSourceFromId(build.equipment.loadout.armor)
            .unitId,
        );
  if (armor !== undefined && Result.isFailure(armor)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(armor.failure),
    );
  }
  const armorTraining = characterBuildArmorTraining(build, unitLibrary);
  if (Result.isFailure(armorTraining)) {
    return battleCreatureInitIssuesFromMessages(
      armorTraining.failure.map(characterCreationIssueMessage),
      () => ({
        kind: "characterBuildProjection",
        phase: "proficiencies",
      }),
    );
  }
  return Result.succeed(
    armor?.success.kind !== "armor" ||
      armorTraining.success.includes(armor.success.category),
  );
}

function parseCharacterBattleMagicInitiateSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBuildMagicInitiateSpellAccess[],
  BattleCreatureInitIssue
> {
  const parsed = parseCharacterBuildMagicInitiateSpellAccesses({
    value: input.build.magicInitiateSpellAccesses,
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isSuccess(parsed)) return Result.succeed(parsed.success);
  const spellAccessIssues = characterBattleSpellAccessProjectionIssues(
    parsed.failure,
    input.build,
  );
  return isReadonlyArrayNonEmpty(spellAccessIssues)
    ? battleCreatureInitIssueFromLeaves(spellAccessIssues)
    : battleCreatureInitIssue(
        "Character Battle Spell Access projection contains invalid selections.",
        { kind: "characterBuildProjection", phase: "spellcasting" },
      );
}

function projectCharacterBattleMagicInitiateSpellAccessesForCasting(input: {
  readonly build: CharacterBuildProjection;
  readonly accesses: readonly CharacterBuildMagicInitiateSpellAccess[];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const projected = projectCharacterBattleMagicInitiateSpellAccesses(input);
  if (Result.isSuccess(projected)) return Result.succeed(projected.success);
  return isReadonlyArrayNonEmpty(projected.failure)
    ? battleCreatureInitIssueFromLeaves(projected.failure)
    : battleCreatureInitIssue(
        "Character Battle Spell Access projection contains invalid selections.",
        { kind: "characterBuildProjection", phase: "spellcasting" },
      );
}

export function characterSpellcasting(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly bookOfShadowsPresence?: CharacterBattleBookOfShadowsPresence;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand;
  readonly spellSlots?: readonly CharacterBattleSpellSlotState[];
  readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
  readonly statBlockCatalog?: StatBlockCatalog;
}): Result.Result<
  NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
  BattleCreatureInitIssue
> {
  const { build, unitLibrary } = input;
  const projectedSpellAccesses = projectCharacterBattleSpellAccesses({
    build,
    unitLibrary,
  });
  if (Result.isFailure(projectedSpellAccesses)) {
    return Result.fail(projectedSpellAccesses.failure);
  }
  const canCastSpells = characterBattleSpellcastingCanCast(
    input,
    projectedSpellAccesses.success,
  );
  if (Result.isFailure(canCastSpells)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(canCastSpells.failure),
    );
  }
  const classSpellcastings = characterBattleClassSpellcastings(input);
  if (Result.isFailure(classSpellcastings)) {
    return Result.fail(classSpellcastings.failure);
  }
  const additionalSpellAccesses = characterBattleAdditionalSpellAccesses({
    build,
    spellcastingSources: build.spellcasting?.sources ?? [],
    unitLibrary,
    bookOfShadowsPresence: input.bookOfShadowsPresence,
    druidCircleLand: input.druidCircleLand,
  });
  if (Result.isFailure(additionalSpellAccesses)) {
    return Result.fail(additionalSpellAccesses.failure);
  }

  const spellSlots =
    input.spellSlots ?? characterBuildUnexpendedSpellSlots(build);

  return Result.succeed({
    ...classSpellcastingInitFields(classSpellcastings.success),
    ...summonableStatBlockFields(
      classSpellcastings.success,
      additionalSpellAccesses.success,
      input.statBlockCatalog,
    ),
    ...shapeShiftStatBlockFields(
      classSpellcastings.success,
      additionalSpellAccesses.success,
      input.statBlockCatalog,
    ),
    proficiencyBonus: proficiencyBonusForCharacterLevel(
      characterBuildLevel(build),
    ),
    canCastSpells: canCastSpells.success,
    featurePreparedSpells:
      additionalSpellAccesses.success.featurePreparedSpells,
    ...additionalSpellAccesses.success.circleSpellcasting,
    spellAccesses: projectedSpellAccesses.success,
    spellbookRitualSpellAccesses:
      additionalSpellAccesses.success.spellbookRitualSpellAccesses,
    bookOfShadowsSpellAccesses:
      additionalSpellAccesses.success.bookOfShadowsSpellAccesses,
    invocationSpellAccesses:
      additionalSpellAccesses.success.invocationSpellAccesses,
    spellSlots: spellSlots.map((slot) => ({
      slotPool: slot.slotPool,
      spellLevel: slot.spellLevel,
      count: slot.count,
    })),
    spellSlotExpenditures: spellSlots.map((slot) => ({
      slotPool: slot.slotPool,
      spellLevel: slot.spellLevel,
      expended: slot.expended,
    })),
  });
}

/** The Stat Blocks named by the spells that its classes and their features prepare. */
function summonableStatBlockFields(
  classSpellcastings: Result.Result.Success<
    ReturnType<typeof characterBattleClassSpellcastings>
  >,
  {
    featurePreparedSpells,
    circleSpellcasting,
  }: Result.Result.Success<
    ReturnType<typeof characterBattleAdditionalSpellAccesses>
  >,
  statBlockCatalog: StatBlockCatalog | undefined,
): { readonly summonableStatBlocks?: readonly StatBlockRecord[] } {
  const summonableStatBlocks = spellSummonableStatBlocks(
    [
      ...classSpellcastings.flatMap(({ preparedSpells }) => preparedSpells),
      ...featurePreparedSpells.map(({ spell }) => spell),
      ...(circleSpellcasting.druidCircleLandSpells?.spells ?? []),
    ],
    statBlockCatalog,
  );
  return summonableStatBlocks.length === 0 ? {} : { summonableStatBlocks };
}

/** The Stat Blocks that these spells name for the creatures they make or bring. */
function spellSummonableStatBlocks(
  spells: readonly SpellRecord[],
  statBlockCatalog: StatBlockCatalog | undefined,
): readonly StatBlockRecord[] {
  if (statBlockCatalog === undefined) return [];
  const monsterIds = new Set(
    spells.flatMap(({ mechanics }) => spellMonsterIds(mechanics)),
  );
  return [...monsterIds].flatMap((monsterId) =>
    Option.toArray(statBlockCatalog.getStatBlock(statBlockId(monsterId))),
  );
}

function spellMonsterIds(
  mechanics: SpellRecord["mechanics"],
): readonly string[] {
  if (mechanics.family === "reanimated_creature")
    return mechanics.menu.flatMap(({ options }) =>
      options.map(({ monsterId }) => monsterId),
    );
  return mechanics.family === "spawned_creature" &&
    mechanics.creature.kind === "catalog_ref"
    ? [mechanics.creature.monsterId]
    : [];
}

/** The Stat Blocks that a spell among these takes its forms from, if any does. */
function shapeShiftStatBlockFields(
  classes: readonly CharacterBattleClassSpellcastingInit[],
  additional: Pick<
    NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
    "featurePreparedSpells"
  > & {
    readonly circleSpellcasting: Pick<
      NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
      "druidCircleLandSpells"
    >;
  },
  statBlockCatalog: StatBlockCatalog | undefined,
): { readonly shapeShiftStatBlocks?: readonly StatBlockRecord[] } {
  const spells: readonly SpellRecord[] = [
    ...classes.flatMap(({ preparedSpells }) => preparedSpells),
    ...(additional.featurePreparedSpells ?? []).map(({ spell }) => spell),
    ...(additional.circleSpellcasting.druidCircleLandSpells?.spells ?? []),
  ];
  return statBlockCatalog !== undefined && spells.some(givesFormFromCatalog)
    ? { shapeShiftStatBlocks: statBlockCatalog.listStatBlocks() }
    : {};
}

function givesFormFromCatalog({ mechanics }: SpellRecord): boolean {
  return (
    mechanics.family === "activation" &&
    mechanics.phases.some(
      (phase) =>
        phase.kind === "save_gate" &&
        phase.onFail.kind === "transform_target" &&
        phase.onFail.newForm.kind === "catalog_ref",
    )
  );
}

/** The Spell Slots the build gives after a Long Rest, from each slot pool. */
function characterBuildUnexpendedSpellSlots(
  build: CharacterBuildProjection,
): readonly CharacterBattleSpellSlotState[] {
  const pactMagic = build.spellcasting?.slotPools.pactMagic;
  return [
    ...characterBuildSpellcastingSlotCapacity(build).map((slot) => ({
      slotPool: "spellcasting" as const,
      spellLevel: spellSlotLevel(slot.spellLevel),
      count: resourceCount(slot.count),
      expended: resourceCount(0),
    })),
    ...(pactMagic === undefined
      ? []
      : [
          {
            slotPool: "pactMagic" as const,
            spellLevel: spellSlotLevel(pactMagic.slotLevel),
            count: resourceCount(pactMagic.count),
            expended: resourceCount(0),
          },
        ]),
  ];
}

/** Each class that gives the build spells. */
function characterBattleClassSpellcastings(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleClassSpellcastingInit[],
  BattleCreatureInitIssue
> {
  const { build, unitLibrary } = input;
  if (build.spellcasting === undefined) return Result.succeed([]);
  return Result.all(
    build.spellcasting.sources.map((source) =>
      characterBattleClassSpellcasting({ build, source, unitLibrary }),
    ),
  );
}

/** The first class's spells stand beside its source, which holds the others. */
function classSpellcastingInitFields(
  classes: readonly CharacterBattleClassSpellcastingInit[],
): Pick<
  NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
  "spellcastingSource" | "cantrips" | "preparedSpells"
> {
  const [first, ...otherClasses] = classes;
  if (first === undefined) {
    return {
      spellcastingSource: { tag: "spellAccessOnly" },
      cantrips: [],
      preparedSpells: [],
    };
  }
  const { className, abilityModifier, cantrips, preparedSpells } = first;
  return {
    spellcastingSource: {
      tag: "classSpellcasting",
      className,
      abilityModifier,
      ...(otherClasses.length === 0 ? {} : { otherClasses }),
    },
    cantrips,
    preparedSpells,
  };
}

/**
 * Whether a build casts spells in battle: through a class's Spellcasting,
 * through spells a feat or species trait grants outside it, or from the item
 * in its hand.
 */
export function characterBattleBuildCastsSpells(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<boolean, BattleCreatureInitIssue> {
  if (heldSpellcastingItem(input) !== undefined) return Result.succeed(true);
  const castsSpells = characterBuildCastsSpells(input);
  return Result.isFailure(castsSpells)
    ? battleCreatureInitIssue(castsSpells.failure.message)
    : Result.succeed(castsSpells.success);
}

function characterBattleSpellcastingCanCast(
  input: {
    readonly build: CharacterBuildProjection;
    readonly unitLibrary: UnitCatalog;
  },
  spellAccesses: readonly CharacterBattleSpellAccessInit[],
): Result.Result<boolean, BattleCreatureInitIssue> {
  if (input.build.spellcasting === undefined && spellAccesses.length === 0) {
    return battleCreatureInitIssue(
      "Character build does not have spellcasting.",
    );
  }
  return spellcastingAllowedByArmorTraining(input.build, input.unitLibrary);
}

/** The class a build's spellcasting source is for, its ability and spells. */
function characterBattleClassSpellcasting(input: {
  readonly build: CharacterBuildProjection;
  readonly source: CharacterBuildSpellcastingSource;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBattleClassSpellcastingInit,
  BattleCreatureInitIssue
> {
  const { build, source, unitLibrary } = input;
  const className = classUnitIdToClassName({
    unitLibrary,
    classUnitId: source.sourceUnitId,
  });
  if (Result.isFailure(className)) {
    return battleCreatureInitIssue(
      "Battle spellcasting projection requires a class spellcasting source.",
    );
  }
  const cantrips = battleProjectedSpellRecordsForIds({
    unitLibrary,
    spellIds: source.cantrips,
    selectionKind: "cantrip",
  });
  const preparedSpells = battleProjectedSpellRecordsForIds({
    unitLibrary,
    spellIds: source.preparedSpells,
    selectionKind: "leveledSpell",
  });
  const issues = [cantrips, preparedSpells].flatMap((projection) =>
    Result.isFailure(projection)
      ? [battleCreatureInitIssueMessage(projection.failure)]
      : [],
  );
  return Result.isFailure(cantrips) || Result.isFailure(preparedSpells)
    ? isReadonlyArrayNonEmpty(issues)
      ? battleCreatureInitIssuesFromMessages(issues, () => ({
          kind: "characterBuildProjection",
          phase: "spellcasting",
        }))
      : battleCreatureInitIssue(
          "Character battle spell records projection failed.",
          { kind: "characterBuildProjection", phase: "spellcasting" },
        )
    : Result.succeed({
        className: className.success,
        abilityModifier: battleAbilityModifier(
          scoreModifier(build.abilityScores[source.spellcastingAbility]),
        ),
        cantrips: cantrips.success,
        preparedSpells: preparedSpells.success,
      });
}

function characterBattleAdditionalSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly spellcastingSources: ReadonlyArray<
    NonNullable<CharacterBuildProjection["spellcasting"]>["sources"][number]
  >;
  readonly unitLibrary: UnitCatalog;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
  readonly bookOfShadowsPresence?:
    | CharacterBattleBookOfShadowsPresence
    | undefined;
}): Result.Result<
  {
    readonly circleSpellcasting: Pick<
      NonNullable<CharacterBattleCreatureInit["spellcasting"]>,
      "druidCircleLandSpells"
    >;
    readonly featurePreparedSpells: readonly CharacterBattleFeaturePreparedSpellInit[];
    readonly invocationSpellAccesses: readonly CharacterBattleInvocationSpellAccessInit[];
    readonly spellbookRitualSpellAccesses: readonly CharacterBattleSpellbookRitualSpellAccessInit[];
    readonly bookOfShadowsSpellAccesses: readonly CharacterBattleBookOfShadowsSpellAccessInit[];
  },
  BattleCreatureInitIssue
> {
  const circleSpellcasting = circlePreparedSpellAccess(input);
  if (Result.isFailure(circleSpellcasting))
    return Result.fail(circleSpellcasting.failure);
  const featurePreparedSpells = featurePreparedSpellAccess({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(featurePreparedSpells)) {
    return Result.fail(featurePreparedSpells.failure);
  }
  const invocationSpellAccesses = invocationSpellAccess({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(invocationSpellAccesses)) {
    return Result.fail(invocationSpellAccesses.failure);
  }
  const spellbookRitualSpellAccesses = spellbookRitualSpellAccess({
    build: input.build,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(spellbookRitualSpellAccesses)) {
    return Result.fail(spellbookRitualSpellAccesses.failure);
  }
  const bookOfShadowsSpellAccesses = bookOfShadowsSpellAccess({
    build: input.build,
    spellcastingSources: input.spellcastingSources,
    unitLibrary: input.unitLibrary,
    featurePreparedSpells: featurePreparedSpells.success,
    ...(input.bookOfShadowsPresence === undefined
      ? {}
      : { bookOfShadowsPresence: input.bookOfShadowsPresence }),
  });
  if (Result.isFailure(bookOfShadowsSpellAccesses)) {
    return Result.fail(bookOfShadowsSpellAccesses.failure);
  }
  return Result.succeed({
    circleSpellcasting: circleSpellcasting.success,
    featurePreparedSpells: featurePreparedSpells.success,
    invocationSpellAccesses: invocationSpellAccesses.success,
    spellbookRitualSpellAccesses: spellbookRitualSpellAccesses.success,
    bookOfShadowsSpellAccesses: bookOfShadowsSpellAccesses.success,
  });
}

function characterBattleSpellAccessProjectionIssues(
  issues: readonly CharacterBuildMagicInitiateSpellAccessIssue[],
  build: CharacterBuildProjection,
): readonly CharacterBattleSpellAccessProjectionIssue[] {
  return issues.map((issue, issueIndex) => {
    const accessIndex = issue.index;
    const access =
      accessIndex === undefined
        ? undefined
        : build.magicInitiateSpellAccesses[accessIndex];
    return access === undefined || accessIndex === undefined
      ? {
          tag: "characterBattleSpellAccessProjectionIssue",
          issueIndex,
          cause: "invalidBuildSpellAccess",
          message: issue.message,
        }
      : {
          tag: "characterBattleSpellAccessProjectionIssue",
          accessIndex,
          featUnitId: access.featUnitId,
          cause: "invalidSpellSelection",
          issueIndex,
          message: issue.message,
        };
  });
}

function projectCharacterBattleMagicInitiateSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly accesses: readonly CharacterBuildProjection["magicInitiateSpellAccesses"][number][];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleSpellAccessInit[],
  readonly CharacterBattleSpellAccessProjectionIssue[]
> {
  const projected: CharacterBattleSpellAccessInit[] = [];
  const issues: CharacterBattleSpellAccessProjectionIssue[] = [];
  for (const [accessIndex, access] of input.accesses.entries()) {
    const projection = projectCharacterBattleMagicInitiateSpellAccess({
      build: input.build,
      access,
      accessIndex,
      unitLibrary: input.unitLibrary,
    });
    if (Result.isFailure(projection)) issues.push(...projection.failure);
    else projected.push(projection.success);
  }
  return issues.length > 0 ? Result.fail(issues) : Result.succeed(projected);
}

function projectCharacterBattleMagicInitiateSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly access: CharacterBuildProjection["magicInitiateSpellAccesses"][number];
  readonly accessIndex: number;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBattleSpellAccessInit,
  readonly CharacterBattleSpellAccessProjectionIssue[]
> {
  const sourceUnit = input.unitLibrary.getUnit(input.access.featUnitId);
  if (Option.isNone(sourceUnit)) {
    return Result.fail([
      {
        tag: "characterBattleSpellAccessProjectionIssue",
        accessIndex: input.accessIndex,
        featUnitId: input.access.featUnitId,
        cause: "missingSourceUnit",
        message: `Magic Initiate Spell Access source Unit is missing: ${input.access.featUnitId}.`,
      },
    ]);
  }
  if (
    sourceUnit.value.kind !== "feat" ||
    sourceUnit.value.mechanics.family !== "magic_initiate"
  ) {
    return Result.fail([
      {
        tag: "characterBattleSpellAccessProjectionIssue",
        accessIndex: input.accessIndex,
        featUnitId: input.access.featUnitId,
        cause: "unsupportedSourceUnit",
        message: `Magic Initiate Spell Access source Unit must be a magic_initiate feat: ${input.access.featUnitId}.`,
      },
    ]);
  }
  const spellListClassRecord = spellcastingClassRecordForClassName({
    className: sourceUnit.value.mechanics.spellList,
    unitLibrary: input.unitLibrary,
  });
  if (spellListClassRecord === undefined) {
    return Result.fail([
      {
        tag: "characterBattleSpellAccessProjectionIssue",
        accessIndex: input.accessIndex,
        featUnitId: input.access.featUnitId,
        cause: "missingSpellListSource",
        message: `Magic Initiate Spell Access canonical spell list source is missing: ${sourceUnit.value.mechanics.spellList}.`,
      },
    ]);
  }
  const spells = spellRecordsForIds(input.unitLibrary, [
    input.access.cantrips[0],
    input.access.cantrips[1],
    input.access.levelOneSpell,
  ] as const);
  if (Result.isFailure(spells)) {
    const issues = battleCreatureInitIssueLeaves(spells.failure).map(
      (issue, issueIndex) => ({
        tag: "characterBattleSpellAccessProjectionIssue" as const,
        accessIndex: input.accessIndex,
        featUnitId: input.access.featUnitId,
        cause: "invalidSpellSelection" as const,
        issueIndex,
        message: battleCreatureInitIssueMessage(issue),
      }),
    );
    return Result.fail(
      isReadonlyArrayNonEmpty(issues)
        ? issues
        : [
            {
              tag: "characterBattleSpellAccessProjectionIssue" as const,
              accessIndex: input.accessIndex,
              featUnitId: input.access.featUnitId,
              cause: "invalidSpellSelection" as const,
              issueIndex: 0,
              message: "Character battle spell selection projection failed.",
            },
          ],
    );
  }
  const spellList: CharacterBattleSpellListFact = {
    className: spellListClassRecord.className,
    ...classSpellListForSpellcastingClassRecord(spellListClassRecord),
  };
  return Result.succeed({
    source: {
      tag: "feat",
      sourceUnit: sourceUnit.value,
      spellList,
    },
    spellcastingAbilityModifier: Number(
      battleAbilityModifier(
        scoreModifier(
          input.build.abilityScores[input.access.spellcastingAbility],
        ),
      ),
    ),
    cantrips: [spells.success[0], spells.success[1]],
    levelOneSpell: spells.success[2],
  });
}

// One battle Spell Access per species trait Spell Access of the build, cast
// with the ability chosen for the trait's lineage.
function projectCharacterBattleSpeciesTraitSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleSpeciesTraitSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const accesses = characterBuildSpeciesTraitSpellAccesses(input);
  /* v8 ignore next 6 -- @preserve -- Finalization retained the species lineage fact only after matching the installed trait's rosters. */
  if (Result.isFailure(accesses)) {
    return battleCreatureInitIssue(accesses.failure.message, {
      kind: "characterBuildProjection",
      phase: "spellcasting",
    });
  }
  const projected: CharacterBattleSpeciesTraitSpellAccessInit[] = [];
  for (const access of accesses.success) {
    const sourceUnit = input.unitLibrary.getUnit(access.sourceUnitId);
    /* v8 ignore next 9 -- @preserve -- The build's species trait Spell Accesses come from its installed species traits. */
    if (
      Option.isNone(sourceUnit) ||
      sourceUnit.value.kind !== "species_trait"
    ) {
      return battleCreatureInitIssue(
        `Species trait Spell Access source Unit must be an installed species trait: ${access.sourceUnitId}.`,
        { kind: "characterBuildProjection", phase: "spellcasting" },
      );
    }
    const spells = spellRecordsForIds(
      input.unitLibrary,
      access.grants.map((grant) => grant.spellId),
    );
    if (Result.isFailure(spells)) return Result.fail(spells.failure);
    const spellsWithPreparation = access.grants.map((grant) => ({
      spell: spellRecordForValidatedId(spells.success, grant.spellId),
      preparation: grant.preparation,
    }));
    projected.push({
      source: {
        tag: "speciesTrait",
        sourceUnit: sourceUnit.value,
        grantSelection: access.grantSelection,
      },
      spellcastingAbilityModifier: Number(
        battleAbilityModifier(
          scoreModifier(input.build.abilityScores[access.spellcastingAbility]),
        ),
      ),
      cantrips: spellsWithPreparation.flatMap(({ spell, preparation }) =>
        preparation === "learnedCantrip" ? [spell] : [],
      ),
      alwaysPreparedSpells: spellsWithPreparation.flatMap(
        ({ spell, preparation }) =>
          preparation === "alwaysPrepared" ? [spell] : [],
      ),
    });
  }
  return Result.succeed(projected);
}

function spellbookRitualSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleSpellbookRitualSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const projectSource = (
    source: CharacterBuildSpellcastingSource,
  ): CharacterBuildSpellcastingSource => ({
    ...source,
    spellbook: omitRuntimeDetachedClassSpellChoices({
      unitLibrary: input.unitLibrary,
      spellIds: source.spellbook,
      choiceKind: "leveledSpell",
    }),
  });
  const spellcasting = input.build.spellcasting;
  const ritualProjectionBuild =
    spellcasting === undefined
      ? input.build
      : {
          ...input.build,
          spellcasting: {
            ...spellcasting,
            sources: [
              projectSource(spellcasting.sources[0]),
              ...spellcasting.sources.slice(1).map(projectSource),
            ] as const,
          },
        };
  const accesses = characterSheetSpellbookRitualAccessesForBuild({
    ...input,
    build: ritualProjectionBuild,
  });
  if (Result.isFailure(accesses)) {
    return battleCreatureInitIssue(accesses.failure.message);
  }
  const spells = spellRecordsForIds(
    input.unitLibrary,
    accesses.success.map((access) => access.spell.unitId),
  );
  if (Result.isFailure(spells)) return Result.fail(spells.failure);
  return Result.succeed(
    accesses.success.map((access) => ({
      tag: "spellbookRitual",
      spell: spellRecordForValidatedId(spells.success, access.spell.unitId),
      featureUnitId: access.featureUnitId,
    })),
  );
}

function spellRecordForValidatedId(
  spells: readonly SpellRecord[],
  unitId: UnitRecord["id"],
): SpellRecord {
  const spell = spells.find((candidate) => candidate.id === unitId);
  if (spell === undefined) {
    throw new Error(`Validated spell record missing for ${unitId}.`);
  }
  return spell;
}

function bookOfShadowsSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly spellcastingSources: ReadonlyArray<
    NonNullable<CharacterBuildProjection["spellcasting"]>["sources"][number]
  >;
  readonly unitLibrary: UnitCatalog;
  readonly featurePreparedSpells: readonly CharacterBattleFeaturePreparedSpellInit[];
  readonly bookOfShadowsPresence?: CharacterBattleBookOfShadowsPresence;
}): Result.Result<
  readonly CharacterBattleBookOfShadowsSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const accesses = input.spellcastingSources.flatMap((source) => {
    const access = source.bookOfShadows;
    return access === undefined ? [] : [{ source, access }];
  });
  if (accesses.length === 0) {
    return Result.succeed([]);
  }
  if (input.bookOfShadowsPresence === undefined) {
    return battleCreatureInitIssue(
      "Book of Shadows Spell Access requires Book of Shadows presence state.",
    );
  }
  if (
    !hasSelectedWarlockEldritchInvocation(input.build, {
      unitLibrary: input.unitLibrary,
      invocationId: PACT_OF_THE_TOME_INVOCATION_ID,
    })
  ) {
    return battleCreatureInitIssue(
      "Book of Shadows Spell Access requires Pact of the Tome.",
    );
  }
  if (accesses.length !== 1) {
    return battleCreatureInitIssue(
      "Character Battle supports one Book of Shadows Spell Access source.",
    );
  }
  const { source, access } = accesses[0];
  const sourceClassName = classUnitIdToClassName({
    unitLibrary: input.unitLibrary,
    classUnitId: source.sourceUnitId,
  });
  if (
    Result.isFailure(sourceClassName) ||
    sourceClassName.success !== "warlock"
  ) {
    return battleCreatureInitIssue(
      "Book of Shadows Spell Access must be attached to the Warlock spellcasting source.",
    );
  }
  const selectedSpellIds = [...access.cantrips, ...access.ritualSpells];
  if (new Set(selectedSpellIds).size !== selectedSpellIds.length) {
    return battleCreatureInitIssue(
      "Book of Shadows Spell Access selections must be distinct.",
    );
  }
  const alreadyPrepared = new Set([
    ...source.cantrips,
    ...source.preparedSpells,
    ...input.featurePreparedSpells.map((featureSpell) => featureSpell.spell.id),
  ]);
  if (selectedSpellIds.some((spellId) => alreadyPrepared.has(spellId))) {
    return battleCreatureInitIssue(
      "Book of Shadows Spell Access cannot select spells the character already has prepared or known.",
    );
  }
  if (
    !allCantripsFromAnyClassSpellList({
      spellIds: access.cantrips,
      unitLibrary: input.unitLibrary,
    })
  ) {
    return battleCreatureInitIssue(
      "Book of Shadows cantrips must come from class spell lists.",
    );
  }
  if (
    !allLeveledSpellsFromAnyClassSpellList({
      spells: access.ritualSpells.map((spellId) => ({
        spellId,
        spellLevel: 1,
      })),
      unitLibrary: input.unitLibrary,
    })
  ) {
    return battleCreatureInitIssue(
      "Book of Shadows Ritual spells must be level-1 spells from class spell lists.",
    );
  }
  const cantrips = spellRecordsForIds(input.unitLibrary, access.cantrips);
  if (Result.isFailure(cantrips)) {
    return battleCreatureInitIssue(cantrips.failure.message);
  }
  const ritualSpells = spellRecordsForIds(
    input.unitLibrary,
    access.ritualSpells,
  );
  if (Result.isFailure(ritualSpells)) {
    return battleCreatureInitIssue(ritualSpells.failure.message);
  }
  if (cantrips.success.some((spell) => spell.mechanics.level !== 0)) {
    return battleCreatureInitIssue(
      "Book of Shadows cantrip selections must be cantrip Spell Definitions.",
    );
  }
  if (
    ritualSpells.success.some(
      (spell) =>
        spell.mechanics.level !== 1 || !spellHasTopLevelRitualTag(spell),
    )
  ) {
    return battleCreatureInitIssue(
      "Book of Shadows Ritual selections must be level-1 ritual-tagged Spell Definitions.",
    );
  }
  return Result.succeed([
    {
      tag: access.tag,
      bookPresence: input.bookOfShadowsPresence,
      cantrips: cantrips.success,
      ritualSpells: ritualSpells.success,
      spellcastingFocus: access.spellcastingFocus,
    },
  ]);
}

function invocationSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleInvocationSpellAccessInit[],
  BattleCreatureInitIssue
> {
  const accesses: CharacterBattleInvocationSpellAccessInit[] = [];
  if (
    hasSelectedEldritchInvocation(
      input.build,
      ARMOR_OF_SHADOWS_INVOCATION_OPTION.invocationId,
    )
  ) {
    const access = invocationSpellAccessForSpell({
      unitLibrary: input.unitLibrary,
      spellId: ARMOR_OF_SHADOWS_INVOCATION_OPTION.slotFreeSelfCastSpellId,
      tag: "armorOfShadowsMageArmor",
    });
    if (Result.isFailure(access)) {
      return Result.fail(access.failure);
    }
    accesses.push(access.success);
  }
  if (
    hasSelectedEldritchInvocation(input.build, PACT_OF_THE_CHAIN_INVOCATION_ID)
  ) {
    const access = invocationSpellAccessForSpell({
      unitLibrary: input.unitLibrary,
      spellId: authoredUnitId(PACT_OF_THE_CHAIN_SPELL_ID),
      tag: "pactOfTheChainSpawnedCompanion",
    });
    if (Result.isFailure(access)) {
      return Result.fail(access.failure);
    }
    accesses.push(access.success);
  }
  return Result.succeed(accesses);
}

function invocationSpellAccessForSpell(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellId: UnitRecord["id"];
  readonly tag: CharacterBattleInvocationSpellAccessInit["tag"];
}): Result.Result<
  CharacterBattleInvocationSpellAccessInit,
  BattleCreatureInitIssue
> {
  const spell = getRequiredUnit(input.unitLibrary, input.spellId);
  if (Result.isFailure(spell)) {
    return battleCreatureInitIssue(spell.failure.message);
  }
  if (spell.success.kind !== "spell") {
    return battleCreatureInitIssue(`Expected spell Unit: ${input.spellId}`);
  }
  return Result.succeed({ tag: input.tag, spell: spell.success });
}

function circlePreparedSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<
  { readonly druidCircleLandSpells?: CharacterBattleDruidCircleLandSpellInit },
  BattleCreatureInitIssue
> {
  // Build-only callers do not own a retained land choice.
  if (input.druidCircleLand === undefined) {
    return buildOwnsCircleSpellRecovery(input)
      ? battleCreatureInitIssue(
          "Natural Recovery requires a retained Circle Spells land choice.",
        )
      : Result.succeed({});
  }
  const access = druidCircleLandPreparedSpellAccessForBuild({
    build: input.build,
    circleLand: input.druidCircleLand,
    unitLibrary: input.unitLibrary,
  });
  if (Result.isFailure(access))
    return battleCreatureInitIssue(access.failure.message);
  if (access.success === undefined) return Result.succeed({});
  const { sourceUnitId, land, spellIds } = access.success;
  const spells: SpellRecord[] = [];
  for (const spellId of spellIds) {
    const spell = getRequiredUnit(input.unitLibrary, spellId);
    if (Result.isFailure(spell))
      return battleCreatureInitIssue(spell.failure.message);
    if (spell.success.kind !== "spell") {
      return battleCreatureInitIssue(`Expected spell Unit: ${spellId}`);
    }
    spells.push(spell.success);
  }
  return Result.succeed({
    druidCircleLandSpells: { sourceUnitId, land, spells },
  });
}

function buildOwnsCircleSpellRecovery(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): boolean {
  return characterBuildFeatureUnitIds(input.build, input.unitLibrary).some(
    (unitId) => {
      const unit = input.unitLibrary.getUnit(unitId);
      return Option.isSome(unit) && unitOwnsCircleSpellRecovery(unit.value);
    },
  );
}

function featurePreparedSpellAccess(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  readonly CharacterBattleFeaturePreparedSpellInit[],
  BattleCreatureInitIssue
> {
  const featurePreparedSpells: CharacterBattleFeaturePreparedSpellInit[] = [];
  for (const access of battleFeaturePreparedSpellAccesses(input)) {
    for (const spellId of access.spellIds) {
      const spell = getRequiredUnit(input.unitLibrary, spellId);
      if (Result.isFailure(spell)) {
        return battleCreatureInitIssue(spell.failure.message);
      }
      if (spell.success.kind !== "spell") {
        return battleCreatureInitIssue(`Expected spell Unit: ${spellId}`);
      }
      if (battleCanAdmitSpell(spell.success)) {
        featurePreparedSpells.push({
          sourceUnitId: access.sourceUnitId,
          spell: spell.success,
        });
      }
    }
  }
  return Result.succeed(featurePreparedSpells);
}

function battleCanAdmitSpell(spell: SpellRecord): boolean {
  return spellBattleSupport(spell.mechanics).tag !== "rejected";
}

function characterBuildLevel(build: CharacterBuildProjection) {
  return characterLevel(computeTotalLevel(build.progression));
}

function spellRecordsForIds<const UnitIds extends readonly UnitRecord["id"][]>(
  unitLibrary: UnitCatalog,
  unitIds: UnitIds,
): Result.Result<
  { readonly [Index in keyof UnitIds]: SpellRecord },
  BattleCreatureInitIssue
> {
  const spells: SpellRecord[] = [];
  const issues: string[] = [];
  for (const unitId of unitIds) {
    const unit = getRequiredUnit(unitLibrary, unitId);
    if (Result.isFailure(unit)) {
      issues.push(unit.failure.message);
      continue;
    }
    if (unit.success.kind !== "spell") {
      issues.push(`Expected spell Unit: ${unitId}`);
      continue;
    }
    spells.push(unit.success);
  }
  if (isReadonlyArrayNonEmpty(issues)) {
    return battleCreatureInitIssuesFromMessages(issues, () => ({
      kind: "characterBuildProjection",
      phase: "spellcasting",
    }));
  }
  // Every input id contributes exactly one record unless the function returns
  // a typed lookup/kind issue, so this projection preserves tuple length.
  return Result.succeed(
    spells as { readonly [Index in keyof UnitIds]: SpellRecord },
  );
}

function battleProjectedSpellRecordsForIds(input: {
  readonly unitLibrary: UnitCatalog;
  readonly spellIds: readonly UnitRecord["id"][];
  readonly selectionKind: ClassSpellChoiceKind;
}): Result.Result<readonly SpellRecord[], BattleCreatureInitIssue> {
  const spells: SpellRecord[] = [];
  const issues: string[] = [];
  for (const spellId of input.spellIds) {
    const unit = input.unitLibrary.getUnit(spellId);
    if (Option.isNone(unit)) {
      if (
        classSpellChoiceIsRuntimeDetached({
          unitLibrary: input.unitLibrary,
          spellId,
          choiceKind: input.selectionKind,
        })
      ) {
        continue;
      }
      issues.push(`Unknown Unit id: ${spellId}`);
      continue;
    }
    if (unit.value.kind !== "spell") {
      issues.push(`Expected spell Unit: ${spellId}`);
      continue;
    }
    spells.push(unit.value);
  }
  return isReadonlyArrayNonEmpty(issues)
    ? battleCreatureInitIssuesFromMessages(issues, () => ({
        kind: "characterBuildProjection",
        phase: "spellcasting",
      }))
    : Result.succeed(spells);
}

export function getRequiredUnit(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
): Result.Result<UnitRecord, BattleCreatureInitIssue> {
  const unit = unitLibrary.getUnit(unitId);
  return Option.isSome(unit)
    ? Result.succeed(unit.value)
    : battleCreatureInitIssue(`Unknown Unit id: ${unitId}`);
}
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
