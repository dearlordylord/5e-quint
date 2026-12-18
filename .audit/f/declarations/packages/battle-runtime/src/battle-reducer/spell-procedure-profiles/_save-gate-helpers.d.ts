import type { SpellDamageCastingFacts } from "../../procedure-execution/spell-invocation-casting-facts.ts";
import type { AuthoredSpellInvocationCastingFacts } from "../../procedure-execution/spell-invocation-casting-facts.ts";
import type { BattleSpellAdmissionSource } from "../../battle-state-execution.ts";
import { type BattleSpellExecutionSource } from "../../battle-state-execution.ts";
import {
  PositiveInteger,
  type Ability,
  type Condition,
  type DamageType,
  type ReadonlyNonEmptyArray,
  type MovementFeet,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type { CreatureType } from "@dnd/shared/game-facts";
import type {
  ActivationPhase,
  Attachment,
  TargetSelection,
} from "@dnd/surface/surface/types";
import {
  type DimIlluminationEmissionFacts,
  type SaveGateFailureEffect,
  type SpellActivationPhase,
  type SpellFailedSaveAttackRollEffect,
  type SpellFailedSaveConditionEffect,
  type SpellFailedSavePostDamageRider,
  type SpellPostSaveAreaEffect,
  type SpellSavingThrowRollModeRule,
  type SpellTargeting,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { type SpellAdmissionContext } from "./profile.ts";
import type { CombatantId } from "../../identity.ts";
import type {
  SaveGatedConditionSpellTargeting,
  SaveGatedDamageSpellTargeting,
} from "../../procedure-execution/spell-invocation-vocabulary.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsEvidence,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import type { BattleSpellProcedureKey } from "../../character-execution.ts";
type SpellMechanicsSource = Pick<BattleSpellAdmissionSource, "mechanics">;
type SaveGatedConditionImmunitySpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedConditionImmunity";
  }
>;
/** Immutable linear targeting facts projected from authored selection data. */
export type SaveGateTargetCountFacts = {
  readonly base: PositiveInteger;
  readonly baseLevel: SpellSlotLevel;
  readonly perSlotAboveBase: PositiveInteger;
};
/** Targeting shape retained by save-gate mechanics, without authored input. */
export type SaveGateConditionTargetingFacts =
  | {
      readonly kind: "targetList";
      readonly count: SaveGateTargetCountFacts;
    }
  | Exclude<
      SaveGatedConditionSpellTargeting,
      {
        readonly kind: "targetList";
      }
    >;
export type SaveGateConditionSpell = {
  readonly phase: Extract<
    ActivationPhase,
    {
      readonly kind: "save_gate";
    }
  >;
  readonly targeting: SaveGateConditionTargetingFacts;
  readonly targetCreatureTypes: readonly CreatureType[] | null;
  readonly effect: SpellFailedSaveConditionEffect;
  readonly saveRollModeRule: SpellSavingThrowRollModeRule | null;
};
type SaveGatedConditionEffectExpirationFact =
  | "spellDuration"
  | "endOfCasterNextTurn";
type SaveGatedConditionEffectRepeatFact = "endOfTargetTurn" | null;
type SaveGatedConditionEffectFacts =
  | {
      readonly kind: "fixed";
      readonly condition: Condition;
      readonly escape: Extract<
        SpellFailedSaveConditionEffect,
        {
          readonly kind: "fixed";
        }
      >["escape"];
      readonly turnStartDamage: Extract<
        SpellFailedSaveConditionEffect,
        {
          readonly kind: "fixed";
        }
      >["turnStartDamage"];
      readonly expiration: SaveGatedConditionEffectExpirationFact;
      readonly repeatSave: SaveGatedConditionEffectRepeatFact;
    }
  | {
      readonly kind: "choice";
      readonly choices: Extract<
        SpellFailedSaveConditionEffect,
        {
          readonly kind: "choice";
        }
      >["choices"];
      readonly escape: Extract<
        SpellFailedSaveConditionEffect,
        {
          readonly kind: "choice";
        }
      >["escape"];
      readonly turnStartDamage: Extract<
        SpellFailedSaveConditionEffect,
        {
          readonly kind: "choice";
        }
      >["turnStartDamage"];
      readonly expiration: SaveGatedConditionEffectExpirationFact;
      readonly repeatSave: SaveGatedConditionEffectRepeatFact;
    };
export type SaveGatedConditionMechanicsFacts = {
  readonly ability: SaveGateConditionSpell["phase"]["ability"];
  readonly dc: SaveGateConditionSpell["phase"]["dc"];
  readonly targeting: SaveGateConditionSpell["targeting"];
  readonly targetCreatureTypes: SaveGateConditionSpell["targetCreatureTypes"];
  readonly effect: SaveGatedConditionEffectFacts;
  readonly saveRollModeRule: SaveGateConditionSpell["saveRollModeRule"];
};
/** Apply contextual spell-slot scaling to immutable targeting facts. */
export declare function saveGatedConditionTargetingFromFacts(
  facts: Extract<
    SaveGateConditionTargetingFacts,
    {
      readonly kind: "targetList";
    }
  >,
  slotLevel: SpellSlotLevel,
): Extract<
  SaveGatedConditionSpellTargeting,
  {
    readonly kind: "targetList";
  }
> & {
  readonly maxTargets: PositiveInteger;
};
export declare function saveGatedConditionTargetingFromFacts(
  facts: SaveGateConditionTargetingFacts,
  slotLevel: SpellSlotLevel,
): SaveGatedConditionSpellTargeting;
export type SaveGatedConditionMechanicsProjection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<SaveGatedConditionMechanicsIssue>;
    }
  | {
      readonly tag: "supported";
      readonly facts: SaveGatedConditionMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };
type SaveGatedConditionMechanicsIssue = Omit<
  SpellProcedureAdmissionIssue<"saveGatedCondition">,
  "failedFact"
> & {
  readonly failedFact: SaveGatedConditionFailedFact;
};
declare const SAVE_GATED_CONDITION_FAILED_FACTS: readonly [
  {
    readonly failedFact: "level";
    readonly message: "Save-gated condition has an unsupported spell level.";
  },
  {
    readonly failedFact: "castingTime";
    readonly message: "Save-gated condition requires an action casting time.";
  },
  {
    readonly failedFact: "range";
    readonly message: "Save-gated condition has an unsupported spell range.";
  },
  {
    readonly failedFact: "duration";
    readonly message: "Save-gated condition has an unsupported duration value.";
  },
  {
    readonly failedFact: "durationExtension";
    readonly message: "Save-gated condition has an unsupported duration extension.";
  },
  {
    readonly failedFact: "durationEnding";
    readonly message: "Save-gated condition has an unsupported duration ending.";
  },
  {
    readonly failedFact: "missingPhase";
    readonly message: "Save-gated condition is missing its activation phase.";
  },
  {
    readonly failedFact: "extraPhase";
    readonly message: "Save-gated condition has an unsupported additional phase.";
  },
  {
    readonly failedFact: "phaseAbility";
    readonly message: "Save-gated condition has an unsupported saving-throw ability.";
  },
  {
    readonly failedFact: "phaseDc";
    readonly message: "Save-gated condition has an unsupported saving-throw DC.";
  },
  {
    readonly failedFact: "phaseAttachment";
    readonly message: "Save-gated condition has an unsupported target attachment.";
  },
  {
    readonly failedFact: "successOutcome";
    readonly message: "Save-gated condition has an unsupported successful-save outcome.";
  },
  {
    readonly failedFact: "failedSaveEffect";
    readonly message: "Save-gated condition has an unsupported failed-save effect.";
  },
  {
    readonly failedFact: "missingRepeat";
    readonly message: "Save-gated condition is missing its required repeat save.";
  },
  {
    readonly failedFact: "extraRepeat";
    readonly message: "Save-gated condition has an unsupported additional repeat save.";
  },
  {
    readonly failedFact: "repeatSave";
    readonly message: "Save-gated condition has an unsupported repeat save.";
  },
];
type SaveGatedConditionFailedFact =
  (typeof SAVE_GATED_CONDITION_FAILED_FACTS)[number]["failedFact"];
export type SaveGatedConditionImmunityMechanicsFacts = {
  readonly ability: SaveGatedConditionImmunitySpellInvocation["ability"];
  readonly dc: SaveGatedConditionImmunitySpellInvocation["dc"];
  readonly targeting: SaveGatedConditionImmunitySpellInvocation["targeting"];
  readonly targetCreatureTypes: typeof AREA_CONDITION_IMMUNITY_TARGET_CREATURE_TYPES;
};
export type SaveGatedConditionImmunityMechanicsProjection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<SaveGatedConditionImmunityMechanicsIssue>;
    }
  | {
      readonly tag: "supported";
      readonly facts: SaveGatedConditionImmunityMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };
type SaveGatedConditionImmunityMechanicsIssue = Omit<
  SpellProcedureAdmissionIssue<"saveGatedConditionImmunity">,
  "failedFact"
> & {
  readonly failedFact: SaveGatedConditionImmunityFailedFact;
};
declare const SAVE_GATED_CONDITION_IMMUNITY_FAILED_FACTS: readonly [
  {
    readonly failedFact: "level";
    readonly message: "Save-gated condition immunity has an unsupported spell level.";
  },
  {
    readonly failedFact: "castingTime";
    readonly message: "Save-gated condition immunity requires an action casting time.";
  },
  {
    readonly failedFact: "range";
    readonly message: "Save-gated condition immunity has an unsupported spell range.";
  },
  {
    readonly failedFact: "duration";
    readonly message: "Save-gated condition immunity has an unsupported duration value.";
  },
  {
    readonly failedFact: "durationExtension";
    readonly message: "Save-gated condition immunity has an unsupported duration extension.";
  },
  {
    readonly failedFact: "durationEnding";
    readonly message: "Save-gated condition immunity has an unsupported duration ending.";
  },
  {
    readonly failedFact: "missingPhase";
    readonly message: "Save-gated condition immunity is missing its activation phase.";
  },
  {
    readonly failedFact: "extraPhase";
    readonly message: "Save-gated condition immunity has an unsupported additional phase.";
  },
  {
    readonly failedFact: "phaseAbility";
    readonly message: "Save-gated condition immunity has an unsupported saving-throw ability.";
  },
  {
    readonly failedFact: "phaseDc";
    readonly message: "Save-gated condition immunity has an unsupported saving-throw DC.";
  },
  {
    readonly failedFact: "phaseAttachment";
    readonly message: "Save-gated condition immunity has an unsupported target attachment.";
  },
  {
    readonly failedFact: "successOutcome";
    readonly message: "Save-gated condition immunity has an unsupported successful-save outcome.";
  },
  {
    readonly failedFact: "conditionImmunityEffect";
    readonly message: "Save-gated condition immunity is missing a required condition-immunity effect.";
  },
  {
    readonly failedFact: "failedSaveEffect";
    readonly message: "Save-gated condition immunity has an unsupported failed-save effect.";
  },
  {
    readonly failedFact: "missingRepeat";
    readonly message: "Save-gated condition immunity is missing its required repeat save.";
  },
  {
    readonly failedFact: "extraRepeat";
    readonly message: "Save-gated condition immunity has an unsupported additional repeat save.";
  },
  {
    readonly failedFact: "repeatSave";
    readonly message: "Save-gated condition immunity has an unsupported repeat save.";
  },
];
type SaveGatedConditionImmunityFailedFact =
  (typeof SAVE_GATED_CONDITION_IMMUNITY_FAILED_FACTS)[number]["failedFact"];
type SaveGatedAttackRollAdvantageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedAttackRollAdvantage";
  }
>;
export type SaveGatedAttackRollAdvantageMechanicsFacts = {
  readonly ability: SaveGatedAttackRollAdvantageInvocation["ability"];
  readonly dc: SaveGatedAttackRollAdvantageInvocation["dc"];
  readonly targeting: SaveGateAttackRollAdvantageSpell["targeting"];
  readonly illumination: SaveGatedAttackRollAdvantageInvocation["illumination"];
};
export type SaveGatedAttackRollAdvantageMechanicsProjection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<SaveGatedAttackRollAdvantageMechanicsIssue>;
    }
  | {
      readonly tag: "supported";
      readonly facts: SaveGatedAttackRollAdvantageMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };
type SaveGatedAttackRollAdvantageMechanicsIssue = Omit<
  SpellProcedureAdmissionIssue<"saveGatedAttackRollAdvantage">,
  "failedFact"
> & {
  readonly failedFact: SaveGatedAttackRollAdvantageFailedFact;
};
declare const SAVE_GATED_ATTACK_ROLL_ADVANTAGE_FAILED_FACTS: readonly [
  {
    readonly failedFact: "level";
    readonly message: "Save-gated attack-roll advantage has an unsupported spell level.";
  },
  {
    readonly failedFact: "castingTime";
    readonly message: "Save-gated attack-roll advantage requires an action casting time.";
  },
  {
    readonly failedFact: "range";
    readonly message: "Save-gated attack-roll advantage has an unsupported spell range.";
  },
  {
    readonly failedFact: "duration";
    readonly message: "Save-gated attack-roll advantage has an unsupported duration value.";
  },
  {
    readonly failedFact: "durationExtension";
    readonly message: "Save-gated attack-roll advantage has an unsupported duration extension.";
  },
  {
    readonly failedFact: "durationEnding";
    readonly message: "Save-gated attack-roll advantage has an unsupported duration ending.";
  },
  {
    readonly failedFact: "missingPhase";
    readonly message: "Save-gated attack-roll advantage is missing its activation phase.";
  },
  {
    readonly failedFact: "extraPhase";
    readonly message: "Save-gated attack-roll advantage has an unsupported additional phase.";
  },
  {
    readonly failedFact: "phaseAbility";
    readonly message: "Save-gated attack-roll advantage has an unsupported saving-throw ability.";
  },
  {
    readonly failedFact: "phaseDc";
    readonly message: "Save-gated attack-roll advantage has an unsupported saving-throw DC.";
  },
  {
    readonly failedFact: "phaseAttachment";
    readonly message: "Save-gated attack-roll advantage has an unsupported target attachment.";
  },
  {
    readonly failedFact: "successOutcome";
    readonly message: "Save-gated attack-roll advantage has an unsupported successful-save outcome.";
  },
  {
    readonly failedFact: "attackRollAdvantageEffect";
    readonly message: "Save-gated attack-roll advantage is missing its attack-roll advantage effect.";
  },
  {
    readonly failedFact: "invisibleSuppressionEffect";
    readonly message: "Save-gated attack-roll advantage is missing its Invisible-condition suppression effect.";
  },
  {
    readonly failedFact: "illuminationEffect";
    readonly message: "Save-gated attack-roll advantage is missing its illumination effect.";
  },
  {
    readonly failedFact: "failedSaveEffect";
    readonly message: "Save-gated attack-roll advantage has an unsupported failed-save effect.";
  },
  {
    readonly failedFact: "missingRepeat";
    readonly message: "Save-gated attack-roll advantage is missing its required repeat save.";
  },
  {
    readonly failedFact: "extraRepeat";
    readonly message: "Save-gated attack-roll advantage has an unsupported additional repeat save.";
  },
  {
    readonly failedFact: "repeatSave";
    readonly message: "Save-gated attack-roll advantage has an unsupported repeat save.";
  },
];
type SaveGatedAttackRollAdvantageFailedFact =
  (typeof SAVE_GATED_ATTACK_ROLL_ADVANTAGE_FAILED_FACTS)[number]["failedFact"];
type AbilityD20TestRollModeSaveGateInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "abilityD20TestRollModeSaveGate";
  }
>;
export type AbilityD20TestRollModeSaveGateMechanicsFacts = {
  readonly ability: AbilityD20TestRollModeSaveGateInvocation["ability"];
  readonly dc: AbilityD20TestRollModeSaveGateInvocation["dc"];
  readonly targeting: AbilityD20TestRollModeSaveGateInvocation["targeting"];
};
export type AbilityD20TestRollModeSaveGateMechanicsProjection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<AbilityD20TestRollModeSaveGateMechanicsIssue>;
    }
  | {
      readonly tag: "supported";
      readonly facts: AbilityD20TestRollModeSaveGateMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };
type AbilityD20TestRollModeSaveGateMechanicsIssue = Omit<
  SpellProcedureAdmissionIssue<"abilityD20TestRollModeSaveGate">,
  "failedFact"
> & {
  readonly failedFact: AbilityD20TestRollModeSaveGateFailedFact;
};
declare const ABILITY_D20_TEST_ROLL_MODE_SAVE_GATE_FAILED_FACTS: readonly [
  {
    readonly failedFact: "level";
    readonly message: "Ability D20 test roll mode save gate has an unsupported spell level.";
  },
  {
    readonly failedFact: "castingTime";
    readonly message: "Ability D20 test roll mode save gate requires an action casting time.";
  },
  {
    readonly failedFact: "range";
    readonly message: "Ability D20 test roll mode save gate has an unsupported spell range.";
  },
  {
    readonly failedFact: "duration";
    readonly message: "Ability D20 test roll mode save gate has an unsupported duration value.";
  },
  {
    readonly failedFact: "durationExtension";
    readonly message: "Ability D20 test roll mode save gate has an unsupported duration extension.";
  },
  {
    readonly failedFact: "durationEnding";
    readonly message: "Ability D20 test roll mode save gate has an unsupported duration ending.";
  },
  {
    readonly failedFact: "missingPhase";
    readonly message: "Ability D20 test roll mode save gate is missing its activation phase.";
  },
  {
    readonly failedFact: "extraPhase";
    readonly message: "Ability D20 test roll mode save gate has an unsupported additional phase.";
  },
  {
    readonly failedFact: "phaseAbility";
    readonly message: "Ability D20 test roll mode save gate has an unsupported saving-throw ability.";
  },
  {
    readonly failedFact: "phaseDc";
    readonly message: "Ability D20 test roll mode save gate has an unsupported saving-throw DC.";
  },
  {
    readonly failedFact: "phaseAttachment";
    readonly message: "Ability D20 test roll mode save gate has an unsupported target attachment.";
  },
  {
    readonly failedFact: "successOutcome";
    readonly message: "Ability D20 test roll mode save gate has an unsupported successful-save outcome.";
  },
  {
    readonly failedFact: "d20DisadvantageEffect";
    readonly message: "Ability D20 test roll mode save gate is missing its Strength D20 Disadvantage effect.";
  },
  {
    readonly failedFact: "damagePenaltyEffect";
    readonly message: "Ability D20 test roll mode save gate is missing its damage-roll penalty effect.";
  },
  {
    readonly failedFact: "failedSaveEffect";
    readonly message: "Ability D20 test roll mode save gate has an unsupported failed-save effect.";
  },
  {
    readonly failedFact: "missingRepeat";
    readonly message: "Ability D20 test roll mode save gate is missing its required repeat save.";
  },
  {
    readonly failedFact: "extraRepeat";
    readonly message: "Ability D20 test roll mode save gate has an unsupported additional repeat save.";
  },
  {
    readonly failedFact: "repeatSave";
    readonly message: "Ability D20 test roll mode save gate has an unsupported repeat save.";
  },
];
type AbilityD20TestRollModeSaveGateFailedFact =
  (typeof ABILITY_D20_TEST_ROLL_MODE_SAVE_GATE_FAILED_FACTS)[number]["failedFact"];
export type SaveGateAttackRollAdvantageSpell = {
  readonly phase: Extract<
    ActivationPhase,
    {
      readonly kind: "save_gate";
    }
  >;
  readonly targeting: Extract<
    SpellTargeting,
    {
      readonly kind: "pointOriginCube";
    }
  >;
  readonly effect: SpellFailedSaveAttackRollEffect;
  readonly illumination: DimIlluminationEmissionFacts;
};
type SaveGatedDamageInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedDamage";
  }
>;
type SaveGatedConditionInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedCondition";
  }
>;
type SaveGateFailedSaveEffects = NonNullable<
  ReturnType<typeof supportedSaveGateFailedSaveEffects>
>;
type SaveGateDamageEffect = Extract<
  SaveGateFailureEffect,
  {
    readonly kind: "damage";
  }
>;
type SaveGatedDamageEffect = SaveGateDamageEffect & {
  readonly damageType: DamageType;
};
type SaveGatedDamageFailedSaveEffects = Omit<
  SaveGateFailedSaveEffects,
  "damage" | "additionalDamageComponents"
> & {
  readonly damage: SaveGatedDamageEffect;
  readonly additionalDamageComponents: readonly SaveGatedDamageEffect[];
};
/**
 * Static save-gate facts retained after the authored mechanics graph is
 * admitted. Damage amounts remain typed Surface facts because their final
 * dice expression depends on the dynamic slot or character level.
 */
export type SaveGatedDamageMechanicsFacts = {
  readonly castingTime: SaveGatedDamageInvocation["castingTime"];
  readonly ability: SaveGatedDamageInvocation["ability"];
  readonly dc: SaveGatedDamageInvocation["dc"];
  readonly targeting: SaveGatedDamageInvocation["targeting"];
  readonly rangeFeet: SaveGatedDamageInvocation["rangeFeet"];
  readonly saveRollModeRule: SaveGatedDamageInvocation["saveRollModeRule"];
  readonly saveCoverBenefit: SaveGatedDamageInvocation["saveCoverBenefit"];
  readonly successDamage: SaveGatedDamageInvocation["successDamage"];
  readonly failedSaveEffects: SaveGatedDamageFailedSaveEffects;
  readonly postSaveAreaEffect: SpellPostSaveAreaEffect | null;
};
type SaveGatedDamageMechanicsIssue = Omit<
  SpellProcedureAdmissionIssue<"saveGatedDamage">,
  "failedFact"
> & {
  readonly failedFact: SaveGateFailedFact;
};
declare const SAVE_GATE_FAILED_FACTS: readonly [
  {
    readonly failedFact: "castingTime";
    readonly message: "Save-gated damage requires a supported action or after-damage Reaction casting time.";
  },
  {
    readonly failedFact: "reactionTrigger";
    readonly message: "Reaction save-gated damage requires a damage-taken trigger whose range is within the spell's range.";
  },
  {
    readonly failedFact: "interruptsTrigger";
    readonly message: "Reaction save-gated damage resolves after its triggering damage.";
  },
  {
    readonly failedFact: "level";
    readonly message: "Reaction save-gated damage requires a level-1 spell.";
  },
  {
    readonly failedFact: "duration";
    readonly message: "Reaction save-gated damage requires an instantaneous duration.";
  },
  {
    readonly failedFact: "phaseAbility";
    readonly message: "Reaction save-gated damage requires a Dexterity Saving Throw.";
  },
  {
    readonly failedFact: "phaseDc";
    readonly message: "Reaction save-gated damage requires the caster's spell save DC.";
  },
  {
    readonly failedFact: "repeatSave";
    readonly message: "Reaction save-gated damage does not support repeat saves.";
  },
  {
    readonly failedFact: "phaseAttachment";
    readonly message: "Save-gated damage has an unsupported target attachment.";
  },
  {
    readonly failedFact: "range";
    readonly message: "Save-gated damage has an unsupported spell range for its target shape.";
  },
  {
    readonly failedFact: "extraPhase";
    readonly message: "Save-gated damage has an unsupported additional activation phase.";
  },
  {
    readonly failedFact: "missingPhase";
    readonly message: "Save-gated damage is missing a required activation phase.";
  },
  {
    readonly failedFact: "successOutcome";
    readonly message: "Save-gated damage has an unsupported saving-throw success outcome.";
  },
  {
    readonly failedFact: "failedSaveEffect";
    readonly message: "Save-gated damage has an unsupported failed-save effect.";
  },
  {
    readonly failedFact: "damageType";
    readonly message: "Save-gated damage has an unsupported damage type.";
  },
  {
    readonly failedFact: "requiredFacts";
    readonly message: "Save-gated damage could not retain its required narrowed facts.";
  },
];
type SaveGateFailedFact = (typeof SAVE_GATE_FAILED_FACTS)[number]["failedFact"];
type StaticFactsWithoutCommonKeys<StaticFacts extends object> = {
  readonly [K in Extract<
    keyof StaticFacts,
    keyof SpellDefinitionRuleFacts
  >]: never;
};
type SaveGateStaticFacts<StaticFacts extends object> = StaticFacts &
  StaticFactsWithoutCommonKeys<StaticFacts>;
type SaveGatedDamageMechanicsProjection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<SaveGatedDamageMechanicsIssue>;
    }
  | {
      readonly tag: "supported";
      readonly facts: SaveGatedDamageMechanicsFacts;
      readonly evidence: SpellProcedureMechanicsEvidence;
    };
/** Build the common static owner result without widening the execution view. */
export declare function saveGateMechanicsInspection<
  P extends BattleSpellProcedureKey,
  I extends SupportedSpellInvocation,
  StaticFacts extends object,
>(input: {
  readonly source: SpellMechanicsAdmissionSource;
  readonly procedure: P;
  readonly projection:
    | {
        readonly tag: "notRepresented";
      }
    | {
        readonly tag: "unsupported";
        readonly issues: ReadonlyNonEmptyArray<SpellProcedureAdmissionIssue<P>>;
      }
    | {
        readonly tag: "supported";
        readonly facts: SaveGateStaticFacts<StaticFacts>;
        readonly evidence: SpellProcedureMechanicsEvidence;
      };
  readonly admit: (
    facts: SpellDefinitionRuleFacts & SaveGateStaticFacts<StaticFacts>,
    source: BattleSpellExecutionSource,
    ctx: SpellAdmissionContext,
  ) => readonly I[];
}): SpellProcedureMechanicsInspection<
  P,
  SpellDefinitionRuleFacts & SaveGateStaticFacts<StaticFacts>,
  I
>;
declare const AREA_CONDITION_IMMUNITY_TARGET_CREATURE_TYPES: readonly [
  "humanoid",
];
export declare function hasSaveGateRepeatSaves(
  phase: ActivationPhase | undefined,
): boolean;
export declare function supportedCantripSaveGateDamageProfile(
  input: import("../../procedure-execution/spell-invocation-casting-facts.ts").CantripSpellInvocationScalingFacts<BattleSpellAdmissionSource>,
): readonly SupportedSpellInvocation[];
export declare function supportedPreparedSaveGateDamageProfile(
  spell: BattleSpellAdmissionSource,
  castOptions: readonly import("./profile.ts").SpellAdmissionCastOption[],
): readonly SupportedSpellInvocation[];
export declare function supportedPreparedSaveGateConditionProfile(
  spell: BattleSpellAdmissionSource,
  castOptions: readonly import("./profile.ts").SpellAdmissionCastOption[],
): readonly SupportedSpellInvocation[];
/** Parse generic save-gated condition mechanics without retaining the phase. */
export declare function saveGatedConditionMechanicsFacts(
  spell: SpellMechanicsSource,
): SaveGatedConditionMechanicsProjection;
/** Build prepared invocations from one correlated static condition projection. */
export declare function saveGatedConditionInvocationsFromFacts(
  input: {
    readonly facts: SpellDefinitionRuleFacts & SaveGatedConditionMechanicsFacts;
    readonly slotLevel: SpellSlotLevel;
  } & Extract<
    AuthoredSpellInvocationCastingFacts<SaveGatedConditionInvocation["spell"]>,
    {
      readonly access: {
        readonly tag: "prepared" | "statBlockLeveled";
      };
    }
  >,
): readonly SaveGatedConditionInvocation[];
export declare function supportedSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function supportedPreparedSaveGateAttackRollAdvantageProfile(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  castOptions: readonly import("./profile.ts").SpellAdmissionCastOption[],
): readonly SupportedSpellInvocation[];
export declare function supportedPreparedAbilityD20TestRollModeSaveGateProfile(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  castOptions: readonly import("./profile.ts").SpellAdmissionCastOption[],
): readonly SupportedSpellInvocation[];
export declare function supportedPreparedSaveGateConditionImmunityProfile(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  castOptions: readonly import("./profile.ts").SpellAdmissionCastOption[],
): readonly SupportedSpellInvocation[];
/** Parse condition-immunity mechanics without retaining actor-bound effects. */
export declare function saveGatedConditionImmunityMechanicsFacts(
  spell: SpellMechanicsSource,
): SaveGatedConditionImmunityMechanicsProjection;
/** Build condition-immunity effects from static facts and actor state. */
export declare function saveGatedConditionImmunityInvocationsFromFacts(
  input: {
    readonly facts: SpellDefinitionRuleFacts &
      SaveGatedConditionImmunityMechanicsFacts;
    readonly slotLevel: SpellSlotLevel;
    readonly sourceCombatantId: CombatantId;
  } & Extract<
    AuthoredSpellInvocationCastingFacts<
      SaveGatedConditionImmunitySpellInvocation["spell"]
    >,
    {
      readonly access: {
        readonly tag: "prepared" | "statBlockLeveled";
      };
    }
  >,
): readonly SaveGatedConditionImmunitySpellInvocation[];
export declare function oneAdditionalTargetPerSpellSlotAboveBaseLevel(
  selection: TargetSelection,
  spellLevel: number,
): ((slotLevel: SpellSlotLevel) => PositiveInteger) | null;
/**
 * Project linear target-count scaling without retaining the authored
 * selection. Callers can carry this immutable fact into contextual admission
 * and derive a target list for the chosen spell slot.
 */
export declare function saveGateTargetCountFactsFromSelection(
  selection: TargetSelection,
  spellLevel: number,
): SaveGateTargetCountFacts | null;
/** Parse D20 test roll-mode mechanics without retaining actor-bound effects. */
export declare function abilityD20TestRollModeSaveGateMechanicsFacts(
  spell: SpellMechanicsSource,
): AbilityD20TestRollModeSaveGateMechanicsProjection;
/** Build D20 test roll-mode effects from static facts and actor state. */
export declare function abilityD20TestRollModeSaveGateInvocationsFromFacts(
  input: {
    readonly facts: SpellDefinitionRuleFacts &
      AbilityD20TestRollModeSaveGateMechanicsFacts;
    readonly slotLevel: SpellSlotLevel;
    readonly sourceCombatantId: CombatantId;
  } & Extract<
    AuthoredSpellInvocationCastingFacts<
      AbilityD20TestRollModeSaveGateInvocation["spell"]
    >,
    {
      readonly access: {
        readonly tag: "prepared" | "statBlockLeveled";
      };
    }
  >,
): readonly AbilityD20TestRollModeSaveGateInvocation[];
export declare function areaSaveGatedAttackRollAdvantageSpell(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
): SaveGateAttackRollAdvantageSpell | null;
/** Parse attack-roll advantage mechanics without retaining actor-bound effects. */
export declare function saveGatedAttackRollAdvantageMechanicsFacts(
  spell: SpellMechanicsSource,
): SaveGatedAttackRollAdvantageMechanicsProjection;
/** Build attack-roll advantage effects from static facts and actor state. */
export declare function saveGatedAttackRollAdvantageInvocationsFromFacts(
  input: {
    readonly facts: SpellDefinitionRuleFacts &
      SaveGatedAttackRollAdvantageMechanicsFacts;
    readonly slotLevel: SpellSlotLevel;
    readonly sourceCombatantId: CombatantId;
  } & Extract<
    AuthoredSpellInvocationCastingFacts<
      SaveGatedAttackRollAdvantageInvocation["spell"]
    >,
    {
      readonly access: {
        readonly tag: "prepared" | "statBlockLeveled";
      };
    }
  >,
): readonly SaveGatedAttackRollAdvantageInvocation[];
export declare function creatureTypeRestrictedCharmSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function humanoidCharmSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function sensoryConditionChoiceSaveGateSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function humanoidParalysisSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function creatureParalysisSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function hitPointBudgetBlindedSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function persistentAreaRestrainedSaveGateConditionSpell(
  spell: SpellMechanicsSource,
): SaveGateConditionSpell | null;
export declare function supportedSaveGateDamageProfile(
  input: SpellDamageCastingFacts<BattleSpellAdmissionSource>,
): readonly SupportedSpellInvocation[];
/** Parse the save-gate mechanics once, without access, slot, or caster state. */
export declare function saveGatedDamageMechanicsFacts(
  spell: SpellMechanicsSource,
): SaveGatedDamageMechanicsProjection;
export declare function saveGatedDamageInvocationsFromFacts(
  input: {
    readonly facts: SpellDefinitionRuleFacts & SaveGatedDamageMechanicsFacts;
  } & SpellDamageCastingFacts<SaveGatedDamageInvocation["spell"]>,
): readonly SaveGatedDamageInvocation[];
export declare function saveGateTargeting(
  attachment: Attachment,
): SaveGatedDamageSpellTargeting | null;
export declare function areaSaveGateSpellRangeFeet(
  range: BattleSpellAdmissionSource["mechanics"]["range"],
  targeting: Exclude<
    SpellTargeting,
    {
      readonly kind: "singleCombatant" | "singleCreatureOrObject";
    }
  >,
): MovementFeet | null;
export declare function supportedSaveGateFailedSaveEffects(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "save_gate";
    }
  >,
  effect: SaveGateFailureEffect,
  postSaveAreaEffect?: SpellPostSaveAreaEffect | null,
): {
  readonly damage: Extract<
    SaveGateFailureEffect,
    {
      readonly kind: "damage";
    }
  >;
  readonly additionalDamageComponents: readonly Extract<
    SaveGateFailureEffect,
    {
      readonly kind: "damage";
    }
  >[];
  readonly postDamageRiders: readonly SpellFailedSavePostDamageRider[];
  readonly conditionEffects: readonly SpellFailedSaveConditionEffect[];
  readonly abilityChoices: readonly Ability[] | null;
} | null;
export declare function supportedFailedSavePostDamageRiders(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "save_gate";
    }
  >,
  effects: readonly SaveGateFailureEffect[],
  postSaveAreaEffect?: SpellPostSaveAreaEffect | null,
): readonly SpellFailedSavePostDamageRider[] | null;
export declare function isPsychicDamageNextAttackDisadvantageRiderShape(
  spell: SpellMechanicsSource,
  phase: Extract<
    SpellActivationPhase,
    {
      readonly kind: "save_gate";
    }
  >,
): boolean;
export {};
