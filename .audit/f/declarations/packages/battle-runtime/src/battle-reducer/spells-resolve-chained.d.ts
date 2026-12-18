import { type RangedAttackEnemyProximityEvidence } from "./ranged-attack-close-combat.ts";
import type { DamageType } from "@dnd/surface/surface/types";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleAttackDamageDisposition,
  type BattleAttackDamageDispositionHole,
  type BattleConcentrationSavingThrowHole,
  type BattleCreatureState,
  type BattleDamageRelationshipDecisions,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleSpellCastReactionFact,
  type BattleTargetSpatialFact,
  type BonusActionSpellBattleResolutionInput,
  type BattleExecutableSpellInvocation,
  type TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import { DamageRelationshipDecisionsByHole } from "./damage-relationship-decisions.ts";
import { applyBattleHitPointDamage } from "./damage-apply.ts";
import { type BattleAttackTargetChoiceFill } from "./roll-trigger-relationship-facts.ts";
type ChainedSpellTargetChoiceFill = Omit<
  BattleAttackTargetChoiceFill,
  "spatialFacts"
> & {
  readonly enemyProximity: RangedAttackEnemyProximityEvidence;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
};
export type ChainedSpellStepFills = {
  readonly target: ChainedSpellTargetChoiceFill | undefined;
  readonly attackRoll:
    | Extract<
        BattleFill,
        {
          readonly kind: "attackRoll";
        }
      >
    | undefined;
  readonly damageRoll:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
};
export type ChainedSpellFillSet =
  | {
      readonly tag: "ok";
      readonly damageType:
        | Extract<
            BattleFill,
            {
              readonly kind: "damageTypeChoice";
            }
          >
        | undefined;
      readonly steps: readonly ChainedSpellStepFills[];
      /** The fills for the Triggered Uses at the hit of each step's attack roll. */
      readonly triggeredUseFills: TriggeredUseFills;
      readonly concentrationSavingThrows: readonly Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >[];
      readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
        BattleFill,
        {
          readonly kind: "savingThrowOutcome";
        }
      >[];
      readonly damageDispositions: readonly Extract<
        BattleFill,
        {
          readonly kind: "attackDamageDisposition";
        }
      >[];
      readonly sourceDamageRollPenaltyRolls: readonly Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >[];
      readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
      readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export declare function resolveChainedSpellAttackDamageAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >;
  readonly fillSet?: ChainedSpellFillSet;
  readonly opensSpellCastReactionWindow?: boolean;
  readonly spendsCastResources?: boolean;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
}): BattleResolutionResult;
export declare function resolveCompletedChainedSpell(input: {
  readonly relationships: readonly BattleFill[];
  readonly consumedRelationships: ReadonlySet<BattleFill["holeId"]>;
  readonly input: {
    readonly input:
      | ActionSpellBattleResolutionInput
      | BonusActionSpellBattleResolutionInput;
    readonly actorId: CombatantId;
    readonly invocation: Extract<
      BattleExecutableSpellInvocation,
      {
        readonly procedure: "chainedSpellAttackDamage";
      }
    >;
    readonly spendsCastResources?: boolean;
    readonly actionCostOverride?: "magicAction" | "bonusAction";
    readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  };
  readonly state: BattleState;
  readonly afterDamageEvents: readonly BattleAfterDamageEvent[];
}): BattleResolutionResult;
export declare function emptyChainedSpellStepFills(): ChainedSpellStepFills;
export declare function chainedSpellFillSet(
  fills: readonly BattleFill[],
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  actorId: CombatantId,
  state: BattleState,
): ChainedSpellFillSet;
export declare function chainedSpellStepIndexForFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "targetChoice" | "attackRoll" | "rolledDice";
    }
  >,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
): number | null;
/**
 * Whether the chain received no fill for a step after the completed one:
 * neither a step fill nor a triggered use fill at a later step's hit.
 */
export declare function chainedSpellLaterStepsAreEmpty(
  fillSet: Extract<
    ChainedSpellFillSet,
    {
      readonly tag: "ok";
    }
  >,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  completedStepIndex: number,
): boolean;
export declare function validateChainedSpellFollowUpFills(input: {
  readonly concentrationHoles: readonly BattleConcentrationSavingThrowHole[];
  readonly concentrationFills: readonly Extract<
    BattleFill,
    {
      readonly kind: "concentrationSavingThrow";
    }
  >[];
  readonly stagedConditionDamageRepeatSaveHoleIds: ReadonlySet<string>;
  readonly stagedConditionDamageRepeatSaveFills: readonly Extract<
    BattleFill,
    {
      readonly kind: "savingThrowOutcome";
    }
  >[];
  readonly damageDispositionHoles: readonly BattleAttackDamageDispositionHole[];
  readonly damageDispositionFills: readonly Extract<
    BattleFill,
    {
      readonly kind: "attackDamageDisposition";
    }
  >[];
}): string | null;
export declare function damageRollHasDuplicateD8Face(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
): boolean;
export declare function validateChainedSpellDamageFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  invocation: Extract<
    BattleExecutableSpellInvocation,
    {
      readonly procedure: "chainedSpellAttackDamage";
    }
  >,
  damageType: DamageType,
  step: {
    readonly stepIndex: number;
    readonly critical: boolean;
  },
): string | null;
type ChainedSpellDamageContext = {
  concentrationSavingThrow:
    | Extract<
        BattleFill,
        {
          readonly kind: "concentrationSavingThrow";
        }
      >
    | undefined;
  readonly damageDisposition: BattleAttackDamageDisposition;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows: readonly Extract<
    BattleFill,
    {
      readonly kind: "concentrationSavingThrow";
    }
  >[];
  readonly saveGatedConditionDamageRepeatSave: Parameters<
    typeof applyBattleHitPointDamage
  >[0]["saveGatedConditionDamageRepeatSave"];
  readonly damageSourceId: CombatantId;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
};
export declare function applyChainedSpellDamage(
  state: BattleState,
  target: BattleCreatureState,
  damageAmount: number,
  critical: boolean,
  context: ChainedSpellDamageContext,
): BattleState;
export {};
