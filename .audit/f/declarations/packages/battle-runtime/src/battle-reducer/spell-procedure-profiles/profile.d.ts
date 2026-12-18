import type { CombatantConditionsBattle } from "../combatant-conditions.ts";
import {
  type CantripSpellInvocationScalingFacts,
  type AuthoredCantripCastingFacts,
  type AuthoredLeveledCastingFacts,
} from "../../procedure-execution/spell-invocation-casting-facts.ts";
export {
  admittedSpellInvocationCastingFacts,
  admittedCantripCastingFacts,
  admittedLeveledCastingFacts,
  type CantripSpellInvocationScalingFacts,
  type AuthoredCantripCastingFacts,
  type AuthoredLeveledCastingFacts,
} from "../../procedure-execution/spell-invocation-casting-facts.ts";
import type { SpellCasterRequirements } from "./spell-caster-requirements.ts";
import type { BattleSpellAdmissionSource } from "../../battle-state-execution.ts";
import { type AttackBonus } from "@dnd/shared/types";
import type { SpellLevel } from "@dnd/surface/surface/types";
import type { SpellSlotLevel } from "@dnd/shared/types";
import type {
  BattleMagicSuppressionOngoingSpellEffectRef,
  BattleCreatureState,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
export { SpellRuleExecutionFactsSchema } from "../../procedure-execution/spell-rule-facts.ts";
import type {
  BattleResourcePoolExecutionRef,
  CombatantId,
} from "../../identity.ts";
import type { CharacterBattleSpellcastingExecutionState } from "../../character-battle-resource-execution.ts";
import type {
  CantripSpellAccess,
  SpellAccessFreeCastInvocationResource,
  SpellSlotInvocationResource,
  StatBlockSpellInvocationResource,
} from "../../procedure-execution/spell-invocation-vocabulary.ts";
import type { BattleSpellProcedureKey } from "../../character-execution.ts";
import type { SpellProcedureExecutionDeclaration } from "./execution-profile.ts";
import type {
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsAdmissionDeclaration,
} from "./spell-mechanics-admission.ts";
export * from "./execution-profile.ts";
export * from "./spell-mechanics-admission.ts";
export type CharacterSpellAdmissionActor = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    {
      readonly kind: "character";
    }
  > & {
    readonly spellcasting: CharacterBattleSpellcastingExecutionState & {
      readonly canCastSpells: true;
    };
  };
};
export type StatBlockSpellAdmissionActor = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    {
      readonly kind: "statBlock";
    }
  >;
};
export type SpellAdmissionActor =
  | CharacterSpellAdmissionActor
  | StatBlockSpellAdmissionActor;
export type SpellAdmissionBattleTurn = {
  readonly currentActorId: CombatantId;
  readonly round: BattleState["initiative"]["round"];
};
export type SpellAdmissionBattleProjection = {
  readonly turn: SpellAdmissionBattleTurn;
  readonly suppressedOngoingSpellEffectKeys: ReadonlySet<string>;
  readonly conditionFacts: CombatantConditionsBattle;
};
type SpellAdmissionBattleContext = {
  readonly battle: SpellAdmissionBattleProjection | undefined;
};
export type CharacterSpellAdmissionContext = SpellAdmissionBattleContext & {
  readonly kind: "character";
  readonly spellCastOptions: readonly CharacterSpellAdmissionCastOption[];
  readonly actor: CharacterSpellAdmissionActor;
  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").CharacterSpellCastingSource;
};
export type StatBlockSpellAdmissionContext = SpellAdmissionBattleContext & {
  readonly kind: "statBlock";
  readonly actor: StatBlockSpellAdmissionActor;
  readonly targetLimit?: "self";
  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").StatBlockSpellCastingSource;
  readonly payment:
    | {
        readonly kind: "atWill";
        readonly castLevel: SpellLevel;
      }
    | {
        readonly kind: "limited";
        readonly castLevel: SpellLevel;
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      };
};
export type SpellAdmissionContext =
  | CharacterSpellAdmissionContext
  | StatBlockSpellAdmissionContext;
export declare function cantripSpellInvocationScalingFacts<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "spellDefinitionRuleFacts"
  >,
>(
  spell: S,
  ctx: SpellAdmissionContext,
): CantripSpellInvocationScalingFacts<S> | null;
/**
 * The spell with its range increased by the caster's features when it is cast
 * as a cantrip of their class: "When you cast a Druid cantrip with a range of
 * 10 feet or greater, the spell's range increases by 300 feet" (SRD 5.2.1
 * classes.md: Improved Elemental Fury). A range that grows with level grows
 * at every tier. The increased range is the spell's range for every procedure
 * that admits it.
 */
export declare function classCantripRangeIncreasedSpell<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "mechanics" | "spellDefinitionRuleFacts"
  >,
>(spell: S, actor: CharacterSpellAdmissionActor): S;
export declare function cantripSpellInvocationFacts<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "spellDefinitionRuleFacts"
  >,
>(spell: S, ctx: SpellAdmissionContext): AuthoredCantripCastingFacts<S> | null;
export declare function leveledSpellInvocationOptions<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "spellDefinitionRuleFacts"
  >,
>(
  spell: S,
  ctx: SpellAdmissionContext,
): readonly {
  readonly spellLevel: SpellSlotLevel;
  readonly facts: AuthoredLeveledCastingFacts<S>;
}[];
export declare function cantripSpellInvocationResource(
  ctx: SpellAdmissionContext,
): import("../../procedure-execution/spell-invocation-vocabulary.ts").CantripSpellInvocationResource;
export type CharacterSpellAdmissionCastOption = {
  readonly spellLevel: SpellSlotLevel;
  readonly payment:
    | {
        readonly tag: "slot";
      }
    | {
        readonly tag: "spellAccessFreeCast";
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      };
};
export type SpellAdmissionCastOption =
  | CharacterSpellAdmissionCastOption
  | {
      readonly spellLevel: SpellSlotLevel;
      readonly payment:
        | {
            readonly tag: "statBlockAtWill";
          }
        | {
            readonly tag: "statBlockLimited";
            readonly resourcePoolRef: BattleResourcePoolExecutionRef;
          };
    };
export declare function spellAdmissionCastOptions(
  ctx: SpellAdmissionContext,
): readonly SpellAdmissionCastOption[];
export declare function cantripSpellAccessFor(
  castingSource: BattleSpellAdmissionSource["castingSource"],
): CantripSpellAccess;
export declare function spellInvocationResourceForCastOption(
  option: SpellAdmissionCastOption,
):
  | SpellSlotInvocationResource
  | SpellAccessFreeCastInvocationResource
  | StatBlockSpellInvocationResource<SpellSlotLevel>;
export declare function spellAdmissionBattleTurn(
  ctx: SpellAdmissionContext,
): SpellAdmissionBattleTurn | undefined;
export declare function spellAdmissionOngoingSpellEffectSuppressed(
  ctx: SpellAdmissionContext,
  effect: BattleMagicSuppressionOngoingSpellEffectRef,
): boolean;
export declare function spellAdmissionBattleProjection(
  state: BattleState | undefined,
): SpellAdmissionBattleProjection | undefined;
export type SpellInvocationAdmittedByRegisteredProcedure<
  P extends BattleSpellProcedureKey,
> = {
  readonly [I in SupportedSpellInvocation as I["procedure"]]: P extends I["procedure"]
    ? I
    : never;
}[SupportedSpellInvocation["procedure"]];
export type AdmittedSpellFacts<
  Admission extends (
    source: import("./spell-mechanics-admission.ts").SpellMechanicsAdmissionSource,
  ) => import("./spell-mechanics-admission.ts").SpellMechanicsInspectionView,
> = Extract<
  ReturnType<Admission>,
  {
    readonly tag: "supported";
  }
>["admitted"]["facts"];
export type SpellProcedureAdmissionDeclaration<
  P extends BattleSpellProcedureKey,
  I extends SpellInvocationAdmittedByRegisteredProcedure<P>,
  Facts extends object = SpellProcedureMechanicsFacts,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = {
  readonly casterRequirements: (facts: Facts) => SpellCasterRequirements;
  /**
   * Static authored-mechanics admission.  This is required at the declaration
   * boundary so every authored profile must migrate before the canonical
   * static view can claim complete/partial roots. Contextual admission is
   * bound by the supported result and therefore consumes correlated facts and
   * a mechanics-free execution source.
   */
  readonly admitMechanics: SpellProcedureMechanicsAdmissionDeclaration<
    P,
    Facts,
    I,
    Issue
  >["admitMechanics"];
};
export type SpellProcedureDeclaration<
  P extends BattleSpellProcedureKey,
  I extends SpellInvocationAdmittedByRegisteredProcedure<P>,
  Facts extends object = SpellProcedureMechanicsFacts,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = SpellProcedureAdmissionDeclaration<P, I, Facts, Issue> &
  SpellProcedureExecutionDeclaration<P>;
export type SynthesizedSpellProcedureDeclaration<
  P extends BattleSpellProcedureKey,
> = {
  readonly admission: "synthesized";
} & SpellProcedureExecutionDeclaration<P>;
export declare function spellAdmissionAttackBonus(
  ctx: SpellAdmissionContext,
): AttackBonus | null;
export declare function spellAdmissionActionCost<
  Cost extends "magicAction" | "bonusAction",
>(ctx: CharacterSpellAdmissionContext, nativeCost: Cost): Cost;
export declare function spellAdmissionActionCost(
  ctx: SpellAdmissionContext,
  nativeCost: "magicAction" | "bonusAction",
): "magicAction" | "bonusAction";
