import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";
import type { BattleSpellExecutionSource } from "../battle-state-execution.ts";
import { type PersistentArmorEffectExecutionFacts } from "../procedure-execution/persistent-armor-effect-facts.ts";
import { type PersistentArmorEffectMechanicsIssue } from "../battle-reducer/spell-procedure-profiles/persistent-armor-effect.ts";
export type { PersistentArmorEffectExecutionFacts } from "../procedure-execution/persistent-armor-effect-facts.ts";
type PersistentArmorEffectSpellSource = Pick<
  BattleSpellExecutionSource,
  "id" | "name" | "spellCombiningKey" | "spellDefinitionRuleFacts"
>;
export type PersistentArmorEffectAdmission = {
  readonly spell: PersistentArmorEffectSpellSource;
  readonly executionFacts: PersistentArmorEffectExecutionFacts;
};
export type PersistentArmorEffectSpellInspection =
  | {
      readonly tag: "notRepresented";
    }
  | {
      readonly tag: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<PersistentArmorEffectMechanicsIssue>;
    }
  | {
      readonly tag: "admitted";
      readonly admission: PersistentArmorEffectAdmission;
    };
export declare function inspectPersistentArmorEffectSpell(
  spell: SpellRecord,
): PersistentArmorEffectSpellInspection;
