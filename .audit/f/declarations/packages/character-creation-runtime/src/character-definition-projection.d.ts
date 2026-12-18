import {
  type BackgroundCreationFacts,
  type NonSpellcastingClassCreationFacts,
  type NonWizardSpellcastingClassCreationFacts,
  type SpeciesCreationFacts,
  type SubclassCreationFacts,
  type UnitReaderResult,
  type WizardClassCreationFacts,
} from "@dnd/surface/surface/character-creation-readers";
import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import { type UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import type {
  SrdSurface,
  SrdUnitRecord,
  ClassRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
type MechanicsFacts<Fact> = Fact extends {
  readonly recordId: UnitRecord["id"];
}
  ? Omit<Fact, "recordId">
  : never;
type ClassMechanicsFacts =
  | MechanicsFacts<WizardClassCreationFacts>
  | MechanicsFacts<NonWizardSpellcastingClassCreationFacts>
  | MechanicsFacts<NonSpellcastingClassCreationFacts>;
/**
 * The Character Definition roots have different authored shapes, but they
 * share one creation-domain projection boundary. The root tag describes the
 * parsed Surface shape; it is not an authored identity or a support status.
 */
export type CharacterDefinitionProjection =
  | {
      readonly kind: "class";
      readonly facts: ClassMechanicsFacts;
    }
  | {
      readonly kind: "subclass";
      readonly facts: MechanicsFacts<SubclassCreationFacts>;
    }
  | {
      readonly kind: "background";
      readonly facts: MechanicsFacts<BackgroundCreationFacts>;
    }
  | {
      readonly kind: "species";
      readonly facts: MechanicsFacts<SpeciesCreationFacts>;
    };
export type CharacterDefinitionClassFacts = Extract<
  CharacterDefinitionProjection,
  {
    readonly kind: "class";
  }
>["facts"];
export type CharacterDefinitionSubclassFacts = Extract<
  CharacterDefinitionProjection,
  {
    readonly kind: "subclass";
  }
>["facts"];
export type CharacterDefinitionBackgroundFacts = Extract<
  CharacterDefinitionProjection,
  {
    readonly kind: "background";
  }
>["facts"];
export type CharacterDefinitionSpeciesFacts = Extract<
  CharacterDefinitionProjection,
  {
    readonly kind: "species";
  }
>["facts"];
/**
 * Project one already-decoded Character Definition Unit without consulting a
 * build, actor, session, target, resource, turn, or battle state.
 *
 * The Surface readers remain the single parser for each creation shape. This
 * function only tags their narrowed facts with the corresponding domain root;
 * it does not re-recognize authored mechanics or maintain another fact store.
 */
export declare function projectCharacterDefinition(
  unit: UnitRecord,
): UnitReaderResult<CharacterDefinitionProjection>;
export type CharacterDefinitionAdmissionIssue =
  UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>;
export type CharacterDefinitionAdmissionInput = {
  readonly unit: SrdUnitRecord;
  readonly surface: SrdSurface;
};
export type CharacterDefinitionAdmissionResult =
  | {
      readonly tag: "admitted";
      readonly execution: CharacterDefinitionProjection;
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        CharacterDefinitionAdmissionIssue,
        ...CharacterDefinitionAdmissionIssue[],
      ];
    };
/**
 * Admit one Character Definition root and its schema-declared graph before
 * creation consumes it.  The result carries the source-free projection so a
 * later aggregate admission can compose this owner with equipment, feature,
 * and spell owners without parsing the root again.
 */
export declare function admitCharacterDefinitionMechanicsGraph(
  input: CharacterDefinitionAdmissionInput,
): CharacterDefinitionAdmissionResult;
export declare function projectClassDefinitionFacts(
  unit: ClassRecord,
): CharacterDefinitionClassFacts;
export {};
