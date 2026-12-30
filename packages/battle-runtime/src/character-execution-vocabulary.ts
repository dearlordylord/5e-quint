import type { SpellExecutionFacts } from "./battle-reducer/spell-execution-facts.ts";
import type {
  UnitFeatureProcedureExecutionSchema,
  UnitSupportProcedureExecutionSchema,
} from "./battle-reducer/procedure-execution-codecs.ts";
import type {
  BattleCharacterExecutionScopeRef,
  BattleProcedureExecutionCursor,
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
} from "./identity.ts";
import type { OwnedItemInstanceId } from "@dnd/shared/types";
import type { SpellProcedureExecution } from "./character-execution.ts";
import type { EffectOccurrenceSourceProcedure } from "./effect-occurrence-source-vocabulary.ts";
export {
  EFFECT_OCCURRENCE_SOURCE_KINDS,
  type EffectOccurrenceSourceKind,
} from "./effect-occurrence-source-vocabulary.ts";
import type { Brand, Schema } from "effect";

export type UnitFeatureProcedureExecution = Schema.Schema.Type<
  typeof UnitFeatureProcedureExecutionSchema
>;
export type UnitSupportProcedureExecution = Schema.Schema.Type<
  typeof UnitSupportProcedureExecutionSchema
>;

export type CharacterUnitProcedureSource =
  | { readonly kind: "intrinsic" }
  | {
      readonly kind: "resourcePool";
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    };

export type CharacterUnitProcedureExecution =
  | {
      readonly kind: "unitFeature";
      readonly source: CharacterUnitProcedureSource;
      readonly execution: UnitFeatureProcedureExecution;
    }
  | {
      readonly kind: "unitSupportProfile";
      readonly source: CharacterUnitProcedureSource;
      readonly execution: UnitSupportProcedureExecution;
    };

export type CharacterEffectOccurrenceSourceProcedure =
  EffectOccurrenceSourceProcedure;

/**
 * An item as the source of its own effects: in hand, one that the character can
 * use up or one with activations to spend charges on, and worn, one with
 * charges to throw.
 */
export const CHARACTER_HELD_ITEM_PROCEDURE_KINDS = [
  "heldConsumable",
  "heldChargedItem",
  "wornChargedItem",
] as const;

export type CharacterHeldItemProcedure = {
  readonly kind: (typeof CHARACTER_HELD_ITEM_PROCEDURE_KINDS)[number];
  readonly instanceId: OwnedItemInstanceId;
};

export function isCharacterHeldItemProcedure<
  Procedure extends CharacterProcedureBinding["procedure"],
>(
  procedure: Procedure,
): procedure is Extract<Procedure, CharacterHeldItemProcedure> {
  return CHARACTER_HELD_ITEM_PROCEDURE_KINDS.some(
    (kind) => kind === procedure.kind,
  );
}

export type CharacterProcedureBinding =
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterUnitProcedureExecution;
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: {
        readonly kind: "spellInvocation";
        readonly execution: SpellProcedureExecution;
      };
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: {
        readonly kind: "unavailableSpellInvocation";
        readonly execution: SpellProcedureExecution;
      };
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterEffectOccurrenceSourceProcedure;
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterHeldItemProcedure;
    };

export type CharacterProcedureBindingSnapshot =
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterUnitProcedureExecution;
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: {
        readonly kind: "spellInvocation";
        readonly executionFacts: SpellExecutionFacts;
      };
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: { readonly kind: "unavailableSpellInvocation" };
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterEffectOccurrenceSourceProcedure;
    }
  | {
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly procedure: CharacterHeldItemProcedure;
    };

type CharacterExecutionStateData = {
  readonly scopeRef: BattleCharacterExecutionScopeRef;
  readonly nextProcedureOrdinal: BattleProcedureExecutionCursor;
  readonly procedureBindings: readonly CharacterProcedureBinding[];
};
export type CharacterExecutionState = CharacterExecutionStateData &
  Brand.Brand<"CharacterExecutionState">;
