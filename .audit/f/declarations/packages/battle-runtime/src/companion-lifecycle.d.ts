import { type SpellSlotLevel } from "@dnd/shared/types";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import { Result } from "effect";
export {
  applySpawnedCompanionZeroHitPointDisappearance,
  permanentlyDismissSpawnedCompanion,
  temporarilyDismissSpawnedCompanion,
  type SpawnedCompanionLifecycleInputBase,
  type SpawnedCompanionOwnerInput,
} from "./companion-lifecycle-execution.ts";
export { retainedStoredFormForPresentCompanion } from "./companion-stored-form.ts";
import type {
  BattleAmmunitionStock,
  BattleResolutionResult,
  BattleState,
  BattleStateInitIssue,
} from "./battle-state-execution.ts";
import type { BattleStatBlockExecutionCatalog } from "./battle-state-execution.ts";
export type SpawnedCompanionReappearanceInput = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: BattleStatBlockExecutionCatalog;
  readonly initiative: InitiativeScore;
  readonly placement: Extract<
    import("./companion-state.ts").BattleCompanionPlacement,
    {
      readonly kind: "unoccupiedSpaceWithin30Feet";
    }
  >;
};
export declare function reappearTemporarilyDismissedSpawnedCompanion(
  input: SpawnedCompanionReappearanceInput,
): BattleResolutionResult;
import type {
  BattleResourcePoolExecutionRef,
  CombatantId,
  InitiativeScore,
} from "./identity.ts";
import {
  type BattleCompanionHitPoints,
  type BattleCompanionIdentity,
  type BattleCompanionPlacement,
  type BattleCompanionProtocol,
} from "./companion-state.ts";
import type {
  SpawnedCompanionCreatureTypeOverride,
  SpawnedCompanionCreatureTypeOverrideChoice,
  SpawnedCompanionFormEligibility,
  SpawnedCompanionResolvedForm,
  SpawnedCompanionFormSelection,
  PactOfTheChainSpawnedCompanionFormEligibility,
  PactOfTheChainSpawnedCompanionFormSelection,
} from "@dnd/surface/surface/find-familiar-forms";
import type { SpawnedCompanionLifecycleMechanicsFacts } from "./battle-reducer/spell-procedure-profiles/spawned-companion-lifecycle-admission.ts";
type FamiliarCombatantAdmission = {
  readonly familiarId: CombatantId;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly initiative: InitiativeScore;
  readonly placement: Extract<
    BattleCompanionPlacement,
    {
      readonly kind: "unoccupiedSpaceWithinSpellRange";
    }
  >;
};
type CompanionCastManifestation =
  | FamiliarCombatantAdmission
  | {
      readonly [Field in keyof FamiliarCombatantAdmission]?: never;
    };
export type SpawnedCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: StatBlockCatalog;
  readonly eligibility: SpawnedCompanionFormEligibility;
  readonly selection: SpawnedCompanionFormSelection;
  readonly creatureTypeOverrideChoiceId: SpawnedCompanionCreatureTypeOverrideChoice["optionId"];
};
export type WildCompanionSpend =
  | {
      readonly kind: "spellSlot";
      readonly spellLevel: SpellSlotLevel;
    }
  | {
      readonly kind: "wildShapeUse";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };
export type WildCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly catalog: StatBlockCatalog;
  readonly mechanics: SpawnedCompanionLifecycleMechanicsFacts;
  readonly selection: SpawnedCompanionFormSelection;
  readonly spend: WildCompanionSpend;
};
type CompanionBattleAdmissionStoredForm =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly formSelection: SpawnedCompanionFormSelection;
      readonly resolvedStatBlockId: StatBlockRecord["id"];
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly formSelection: PactOfTheChainSpawnedCompanionFormSelection;
      readonly resolvedStatBlockId: StatBlockRecord["id"];
    };
export type CompanionBattleAdmissionManifestation =
  | {
      readonly tag: "embodiedOutsideBattle";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
      readonly hitPoints: BattleCompanionHitPoints;
      readonly ammunitionStocks: readonly BattleAmmunitionStock[];
      readonly initiative: InitiativeScore;
      readonly placement: Extract<
        BattleCompanionPlacement,
        {
          readonly kind: "unoccupiedSpaceWithinSpellRange";
        }
      >;
    }
  | {
      readonly tag: "temporarilyDismissed";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
      readonly hitPoints: BattleCompanionHitPoints;
      readonly ammunitionStocks: readonly BattleAmmunitionStock[];
      readonly reappearanceCombatantId: CombatantId;
    }
  | {
      readonly tag: "disappearedAtZeroHitPoints";
      readonly storedForm: CompanionBattleAdmissionStoredForm;
      readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
    };
export type CompanionBattleEmbodiedAdmissionManifestation = Extract<
  CompanionBattleAdmissionManifestation,
  {
    readonly tag: "embodiedOutsideBattle";
  }
>;
export type CompanionBattleStoredAdmissionManifestation = Exclude<
  CompanionBattleAdmissionManifestation,
  {
    readonly tag: "embodiedOutsideBattle";
  }
>;
export type CompanionBattleAdmissionFormEligibility =
  | {
      readonly formAccess: "spawnedCompanion";
      readonly eligibility: SpawnedCompanionFormEligibility;
    }
  | {
      readonly formAccess: "pactOfTheChain";
      readonly eligibility: PactOfTheChainSpawnedCompanionFormEligibility;
    };
type CompanionBattleAdmissionInputBase = {
  readonly state: BattleState;
  readonly ownerId: CombatantId;
  readonly identity: Extract<
    BattleCompanionIdentity,
    {
      readonly tag: "retainedBetweenBattles";
    }
  >;
  readonly protocol: BattleCompanionProtocol;
  readonly catalog: StatBlockCatalog;
  readonly formEligibility: CompanionBattleAdmissionFormEligibility;
};
export type CompanionBattleAdmissionInput =
  | (CompanionBattleAdmissionInputBase & {
      readonly companionId: CombatantId;
      readonly manifestation: CompanionBattleEmbodiedAdmissionManifestation;
    })
  | (CompanionBattleAdmissionInputBase & {
      readonly manifestation: CompanionBattleStoredAdmissionManifestation;
    });
export declare function castSpawnedCompanion(
  input: SpawnedCompanionCastInput,
): BattleResolutionResult;
type ResolvedSpawnedCompanionCastInput = CompanionCastManifestation & {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly resolvedForm: SpawnedCompanionResolvedForm;
  readonly retainedTransition: "reject" | "sessionOwned";
};
type CompanionCastOutcome = Extract<
  BattleResolutionResult,
  {
    readonly tag: "invalid" | "resolved";
  }
>;
export declare function castResolvedSpawnedCompanion(
  input: ResolvedSpawnedCompanionCastInput,
): CompanionCastOutcome;
export declare function castWildCompanion(
  input: WildCompanionCastInput,
): BattleResolutionResult;
export declare function admitCompanionToBattle(
  input: CompanionBattleAdmissionInput,
): Result.Result<BattleState, BattleStateInitIssue>;
