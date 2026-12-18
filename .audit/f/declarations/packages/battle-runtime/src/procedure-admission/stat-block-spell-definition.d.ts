import type {
  CastingTime,
  SpellLevel,
  SpellRecord,
  StatBlockSpellReference,
} from "@dnd/surface/surface/types";
import type { SpellDefinitionRuleFacts } from "../procedure-execution/spell-rule-facts.ts";
import type { StatBlockSpellInvocationDeltas } from "@dnd/surface/surface/types";
export type StatBlockSpellInvocationContinuation =
  | {
      readonly kind: "unrestricted";
    }
  | {
      readonly kind: "restricted";
      readonly deltas: StatBlockSpellInvocationDeltas;
    };
export type JoinedStatBlockSpellDefinition = {
  readonly definition: SpellRecord;
  readonly definitionRuleFacts: SpellDefinitionRuleFacts;
  readonly castLevel: SpellLevel;
  readonly castingTime: CastingTime;
  readonly continuation: StatBlockSpellInvocationContinuation;
};
export type StatBlockSpellDefinitionJoin =
  | {
      readonly kind: "joined";
      readonly value: JoinedStatBlockSpellDefinition;
    }
  | {
      readonly kind: "missingDefinition";
    }
  | {
      readonly kind: "definitionReferenceMismatch";
    }
  | {
      readonly kind: "missingCastingTimeOwner";
    }
  | {
      readonly kind: "invalidCastLevel";
      readonly definitionLevel: SpellLevel;
      readonly requestedLevel: SpellLevel;
    };
/**
 * Catalog admission is the only place that joins an authored spell reference.
 * The caller consumes the definition transiently to admit its profile; the
 * projected rule facts and typed continuation are safe to retain in execution.
 * RAW: monsters.md, Spellcasting — lowest possible level unless noted otherwise.
 */
export declare function joinStatBlockSpellDefinition(
  reference: StatBlockSpellReference,
  definition: SpellRecord | undefined,
): StatBlockSpellDefinitionJoin;
