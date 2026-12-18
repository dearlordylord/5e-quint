import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import {
  type BattleWeaponMasterySupportProfile,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  type WeaponMasteryPropertySupportProfile,
} from "../unit-feature-execution-constants.ts";
/** An admitted Weapon Mastery of one kind. */
export type BattleWeaponMasterySupport<
  Kind extends WeaponMasteryPropertySupportProfile,
> = Extract<
  BattleWeaponMasterySupportProfile,
  {
    readonly kind: Kind;
  }
>;
export type BattleWeaponMasterySapSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_SAP_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryToppleSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryCleaveSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryPushSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_PUSH_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasterySlowSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_SLOW_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryGrazeSupport =
  | BattleWeaponMasterySupport<typeof WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE>
  | "unsupported"
  | null;
export type BattleWeaponMasteryProcedureFacts =
  BattleWeaponMasterySupportProfile;
/** The Weapon Mastery procedures whose authored shape Battle can reject. */
export type RejectableWeaponMasteryProcedure =
  | WeaponMasteryPropertySupportProfile
  | "unrecognizedWeaponMastery";
export type WeaponMasteryProcedureAdmissionIssue = {
  readonly tag: "weaponMasteryProcedureAdmissionIssue";
  readonly procedure: RejectableWeaponMasteryProcedure;
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};
export type AdmittedWeaponMasteryProcedure = {
  readonly binding: "ready";
  readonly facts: BattleWeaponMasteryProcedureFacts;
  readonly evidence: {
    readonly consumed: readonly [UnitMechanicsPath];
    readonly unowned: readonly [];
  };
};
export type BattleOwnedWeaponMasteryProcedureAdmission =
  | {
      readonly tag: "admitted";
      readonly procedure: AdmittedWeaponMasteryProcedure;
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [WeaponMasteryProcedureAdmissionIssue];
    };
export type WeaponMasteryProcedureAdmission =
  | {
      readonly tag: "notBattleOwned";
    }
  | BattleOwnedWeaponMasteryProcedureAdmission;
export declare function admitWeaponMasteryProcedure(
  unit: Extract<
    AuthoredUnitSource,
    {
      readonly kind: "mastery";
    }
  >,
): BattleOwnedWeaponMasteryProcedureAdmission;
export declare function admitWeaponMasteryProcedure(
  unit: AuthoredUnitSource,
): WeaponMasteryProcedureAdmission;
export declare function battleWeaponMasterySapSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasterySapSupport;
export declare function battleWeaponMasteryPushSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryPushSupport;
export declare function battleWeaponMasteryToppleSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryToppleSupport;
export declare function battleWeaponMasterySlowSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasterySlowSupport;
export declare function battleWeaponMasteryCleaveSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryCleaveSupport;
export declare function battleWeaponMasteryGrazeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponMasteryGrazeSupport;
