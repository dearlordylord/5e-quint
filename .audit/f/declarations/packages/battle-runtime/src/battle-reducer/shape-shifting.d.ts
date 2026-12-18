import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import type {
  BattleShapeShiftReplacementFormFacts,
  SpellShapeShiftedFormActiveEffect,
} from "../active-effect/types.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
export type {
  BattleShapeShiftReplacementFormFacts,
  SpellShapeShiftedFormActiveEffect,
};
export type BattleShapeShiftTrueFormFacts = {
  readonly kind: "combatantBaseState";
};
export type BattleShapeShiftSource =
  | {
      readonly kind: "classFeature";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    }
  | {
      readonly kind: "spellEffect";
      readonly sourceCombatantId: CombatantId;
      readonly sourceProcedureRef: SpellShapeShiftedFormActiveEffect["sourceProcedureRef"];
    };
export type BattleShapeShiftReversionOwner =
  | {
      readonly kind: "druidWildShapeActiveEffect";
      readonly effect: Extract<
        BattleActiveEffect,
        {
          readonly kind: "druidWildShapeForm";
        }
      >;
    }
  | {
      readonly kind: "spellShapeShiftActiveEffect";
      readonly targetCombatantId: CombatantId;
      readonly effect: SpellShapeShiftedFormActiveEffect;
    };
export type BattleShapeShiftRuntimeOwner = {
  readonly source: BattleShapeShiftSource;
  readonly reversionOwner: BattleShapeShiftReversionOwner;
};
export type BattleShapeShiftedRuntimeState =
  | {
      readonly kind: "trueForm";
      readonly trueForm: BattleShapeShiftTrueFormFacts;
    }
  | ({
      readonly kind: "shapeShifted";
      readonly trueForm: BattleShapeShiftTrueFormFacts;
      readonly replacementForm: BattleShapeShiftReplacementFormFacts;
    } & BattleShapeShiftRuntimeOwner);
export type BattleShapeShiftReversionResult =
  | {
      readonly tag: "trueForm";
      readonly state: BattleState;
    }
  | {
      readonly tag: "reverted";
      readonly state: BattleState;
    }
  | {
      readonly tag: "missingCombatant";
      readonly state: BattleState;
      readonly combatantId: CombatantId;
    };
export type BattleShapeShiftRuntimeReversionProjection =
  | {
      readonly tag: "alreadyTrueForm";
      readonly shapeShift: Extract<
        BattleShapeShiftedRuntimeState,
        {
          readonly kind: "trueForm";
        }
      >;
    }
  | {
      readonly tag: "revertedToTrueForm";
      readonly shapeShift: Extract<
        BattleShapeShiftedRuntimeState,
        {
          readonly kind: "trueForm";
        }
      >;
    };
export declare function trueFormRuntimeState(): Extract<
  BattleShapeShiftedRuntimeState,
  {
    readonly kind: "trueForm";
  }
>;
export declare function shapeShiftedRuntimeState(
  input: {
    readonly replacementForm: BattleShapeShiftReplacementFormFacts;
  } & BattleShapeShiftRuntimeOwner,
): Extract<
  BattleShapeShiftedRuntimeState,
  {
    readonly kind: "shapeShifted";
  }
>;
export declare function projectShapeShiftRuntimeReversion(
  shapeShift: BattleShapeShiftedRuntimeState,
): BattleShapeShiftRuntimeReversionProjection;
export declare function battleShapeShiftedRuntimeState(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): BattleShapeShiftedRuntimeState;
export declare function spellShapeShiftedRuntimeState(input: {
  readonly targetCombatantId: CombatantId;
  readonly effect: SpellShapeShiftedFormActiveEffect;
}): Extract<
  BattleShapeShiftedRuntimeState,
  {
    readonly kind: "shapeShifted";
  }
>;
export declare function combatantIsShapeShifted(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): boolean;
export declare function combatantShapeShiftingSuppressed(
  state: BattleState,
  combatantId: CombatantId,
): boolean;
export declare function revertShapeShiftedRuntimeState(input: {
  readonly state: BattleState;
  readonly shapeShift: Extract<
    BattleShapeShiftedRuntimeState,
    {
      readonly kind: "shapeShifted";
    }
  >;
}): BattleShapeShiftReversionResult;
export declare function revertShapeShiftedCombatantToTrueForm(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
}): BattleShapeShiftReversionResult;
