import type { BattleSpellExecutionSource } from "../../battle-state-execution.ts";
import { type ArmorClass } from "@dnd/shared-algebras/armor-class-values";
import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { PersistentArmorEffectExecutionFacts } from "../../procedure-execution/persistent-armor-effect-facts.ts";
import { CombatantId } from "../../identity.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import {
  type SpellCanonicalDurationValue,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsFacts,
} from "./spell-mechanics-admission.ts";
type PersistentArmorInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "persistentArmorEffect";
  }
>;
type PersistentArmorEffectRange = Extract<
  SpellProcedureMechanicsFacts["range"],
  {
    readonly kind: "touch";
  }
>;
type PersistentArmorEffectTimedDuration = Extract<
  SpellProcedureMechanicsFacts["duration"],
  {
    readonly kind: "timed";
  }
>;
type PersistentArmorEffectDuration = PersistentArmorEffectTimedDuration & {
  readonly value: Omit<SpellCanonicalDurationValue, "unit" | "amount"> & {
    readonly unit: "hour";
    readonly amount: SpellCanonicalDurationValue["amount"] & 8;
  };
  readonly earlyEnd: readonly [
    {
      readonly kind: "target_dons_armor";
    },
  ];
};
export type PersistentArmorEffectMechanicsFacts = Omit<
  SpellProcedureMechanicsFacts,
  "range" | "duration"
> & {
  readonly range: PersistentArmorEffectRange;
  readonly duration: PersistentArmorEffectDuration;
  readonly baseArmorClass: ArmorClass;
  readonly ability: "dex";
};
declare const PERSISTENT_ARMOR_EFFECT_FAILED_FACTS: readonly [
  "level",
  "school",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "castingTime",
  "initialPhase",
  "authoredConditionalMechanics",
  "attachment",
  "operationCount",
  "operation",
  "armorClassEffect",
];
export type PersistentArmorEffectFailedFact =
  (typeof PERSISTENT_ARMOR_EFFECT_FAILED_FACTS)[number];
export type PersistentArmorEffectMechanicsIssue = SpellProcedureAdmissionIssue<
  "persistentArmorEffect",
  PersistentArmorEffectFailedFact,
  UnitMechanicsPath
>;
export declare function persistentArmorEffectExecutionFactsFromMechanicsFacts(
  facts: PersistentArmorEffectMechanicsFacts,
): PersistentArmorEffectExecutionFacts;
export declare function admitPersistentArmorEffectInvocationSpellAccess(
  actorId: CombatantId,
  access: {
    readonly spell: BattleSpellExecutionSource;
    readonly executionFacts: PersistentArmorEffectExecutionFacts;
  },
): readonly PersistentArmorInvocation[];
export declare const persistentArmorEffectProfile: SpellProcedureDeclaration<
  "persistentArmorEffect",
  PersistentArmorInvocation,
  PersistentArmorEffectMechanicsFacts,
  PersistentArmorEffectMechanicsIssue
>;
export {};
