import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  parseSupportedUnitFeatureProfile,
  type CharacterBattleResourceInit,
  type CharacterBattleSpellSlotState,
  type CharacterBattleBookOfShadowsPresence,
  type CharacterBattleClassLevels,
  type CharacterBattleCreatureInit,
  type CharacterZeroHpLifecycleInit,
  type CharacterId,
  type CombatantId,
  type BattleCreatureInit,
  type InitiativeScore,
} from "@dnd/battle-runtime/consumer-protocol";
import { type CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import {
  type CharacterSheet,
  type CharacterSheetArmorClassBaseChoice,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetResourceExpenditure,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import { Hp } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import { Result } from "effect";
import { type BattleCreatureInitIssue } from "./battle-character-build-projection.ts";
import { type CharacterBattleSupportAdmission } from "./battle-support-profiles.ts";
export type BattleSheetHistory =
  | CharacterSheet["build"]["development"]
  | undefined;
export type CharacterBuildCreatureInput = {
  readonly combatantId: CombatantId;
  readonly characterId: CharacterId;
  readonly displayName: string;
  readonly build: CharacterBuildProjection;
  readonly initiative: InitiativeScore;
  readonly hitPointMaximum?: Hp;
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly conditions?: CharacterBattleCreatureInit["conditions"];
  readonly positiveHpUnconscious?: CharacterBattleCreatureInit["positiveHpUnconscious"];
  readonly zeroHpLifecycle?: CharacterZeroHpLifecycleInit;
  readonly spellSlots?: readonly CharacterBattleSpellSlotState[];
  readonly bookOfShadowsPresence?: CharacterBattleBookOfShadowsPresence;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand;
  readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
  readonly heroicInspiration?: CharacterBattleCreatureInit["heroicInspiration"];
  readonly exhaustionLevel?: CharacterBattleCreatureInit["exhaustionLevel"];
  readonly druidWildShapeAvailableForms?: readonly StatBlockRecord[];
  readonly ammunitionStocks: CharacterBattleCreatureInit["ammunitionStocks"];
  readonly armorClassBaseChoices?:
    | {
        readonly kind: "currentEquipment";
        readonly choice: CharacterSheetArmorClassBaseChoice;
      }
    | {
        readonly kind: "byShieldUse";
        readonly shielded: CharacterSheetArmorClassBaseChoice;
        readonly unshielded: CharacterSheetArmorClassBaseChoice;
      };
  readonly pactBladeBondedWeaponItemId?:
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["weapon"]
      >["itemId"]
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
      >["itemId"];
};
/** Character-build projection cannot admit a Stat Block creature. */
export type CharacterBattleCreatureInitResult = Extract<
  BattleCreatureInit,
  {
    readonly creatureInit: {
      readonly kind: "character";
    };
  }
>;
export type CharacterSheetBattleInitInput = Omit<
  CharacterBuildCreatureInput,
  | "build"
  | "characterId"
  | "hitPointMaximum"
  | "currentHp"
  | "tempHp"
  | "conditions"
  | "positiveHpUnconscious"
  | "zeroHpLifecycle"
  | "spellSlots"
  | "bookOfShadowsPresence"
  | "druidCircleLand"
  | "resourceExpenditures"
  | "heroicInspiration"
  | "exhaustionLevel"
  | "druidWildShapeAvailableForms"
> & {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog: StatBlockCatalog;
};
export type CharacterSheetBattleInit = (
  input: CharacterSheetBattleInitInput,
) => Result.Result<CharacterBattleCreatureInitResult, BattleCreatureInitIssue>;
export declare const CHARACTER_BATTLE_INIT_MAX_HP_EXCEEDS_BUILD_MAX_MESSAGE =
  "Character battle initialization max HP exceeds build-derived max HP.";
export type CharacterBattleInitiativeProficiencyChoice = "add" | "omit";
/**
 * Query selected passive Initiative facts before the caller rolls and fixes
 * turn order. This reads the build alone, before the character is in a
 * battle, so it can't see the character's conditions or effects. Once the
 * character is admitted, `requiredInitiativeRollModeForCombatant` gives the
 * whole roll mode from the ability check collector, Poisoned included.
 */
export declare function characterBattleInitiativeRollMode(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  Exclude<AttackRollMode, "disadvantage">,
  BattleCreatureInitIssue
>;
export declare function characterBattleInitiativeScore(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly rollTotal: number;
  readonly proficiencyBonusChoice: CharacterBattleInitiativeProficiencyChoice;
}): Result.Result<InitiativeScore, BattleCreatureInitIssue>;
export declare function battleCreatureInitFromCharacterBuild(
  input: CharacterBuildCreatureInput & {
    readonly unitLibrary: UnitCatalog;
  },
): Result.Result<CharacterBattleCreatureInitResult, BattleCreatureInitIssue>;
type SupportedDruidWildShapeProfile = Extract<
  NonNullable<ReturnType<typeof parseSupportedUnitFeatureProfile>>,
  {
    readonly kind: "druidWildShapeKnownForm";
  }
>;
export type CharacterBattleDruidWildShapeProjection =
  | {
      readonly tag: "absent";
    }
  | {
      readonly tag: "present";
      readonly profile: SupportedDruidWildShapeProfile;
    };
export declare function characterBattleDruidWildShapeProjection(
  unitAdmissions: CharacterBattleSupportAdmission["unitAdmissions"],
  classLevels: CharacterBattleClassLevels,
): Result.Result<
  CharacterBattleDruidWildShapeProjection,
  BattleCreatureInitIssue
>;
export declare function characterBattleResourceInitsFromBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  parsedClassLevels?: CharacterBattleClassLevels,
): Result.Result<
  readonly CharacterBattleResourceInit[],
  BattleCreatureInitIssue
>;
export {};
