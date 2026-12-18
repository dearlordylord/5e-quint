import type { ClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import type { UnitCatalog } from "./types.ts";
import type {
  PassiveMechanics,
  UnitRecord,
  ClassSpellcastingCreation,
  PactMagicSpellcastingCreation,
  WizardSpellcastingCreation,
} from "@dnd/surface/surface/types";
export type ReadableClassSpellcasting = ClassSpellcastingCreation;
export type ListPreparedReadableSpellcasting = Extract<
  ReadableClassSpellcasting,
  {
    readonly kind:
      | "list_prepared_spellcasting_creation"
      | "list_prepared_spellcasting_progression_creation";
  }
>;
export declare function availableSpellSlotLevels(
  slots: readonly {
    readonly count: number;
    readonly spellLevel: number;
  }[],
): ReadonlySet<number>;
export declare function spellsAlwaysPreparedFromFirstClassLevel(
  facts: Pick<ClassCreationFacts, "featureGrants" | "className">,
  unitLibrary: UnitCatalog,
): ReadonlySet<UnitRecord["id"]>;
export declare function listPreparedSpellOptionsAvailableToSpellcasting(
  spellcasting: ListPreparedReadableSpellcasting,
): {
  readonly spellId: string & import("effect/Brand").Brand<"UnitId">;
  readonly spellLevel: number;
}[];
export declare function classSpellcastingCreationAtLevel(
  spellcasting: ReadableClassSpellcasting | undefined,
  classLevel: number,
): ReadableClassSpellcasting | undefined;
export declare function isListPreparedSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is ListPreparedReadableSpellcasting;
export declare function isPactMagicSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is Extract<
  ClassSpellcastingCreation,
  {
    readonly kind: "pact_magic_spellcasting_creation";
  }
>;
export declare function isWizardSpellcastingCreation(
  spellcasting: ReadableClassSpellcasting,
): spellcasting is WizardSpellcastingCreation;
export declare function wizardSpellcastingCreationAtLevel(
  spellcasting: WizardSpellcastingCreation,
  classLevel: number,
): WizardSpellcastingCreation | undefined;
export declare function pactMagicSpellcastingCreationAtLevel(
  spellcasting: PactMagicSpellcastingCreation,
  classLevel: number,
): PactMagicSpellcastingCreation | undefined;
export declare function preparedSpellIdsForClassFeatureGrant(
  grant: PassiveMechanics["grants"][number],
  classLevel: number,
): readonly UnitRecord["id"][];
