import {
  SPAWNED_COMPANION_CREATURE_TYPE_OVERRIDE_TYPES,
  type SpawnedCompanionCreatureTypeOverride,
} from "@dnd/shared/game-facts";
import type { StatBlockCatalog } from "./stat-block-catalog-contract.ts";
import type { StatBlockRecord } from "./stat-block-types.ts";
import type { SpellRecord } from "./types.ts";
export {
  SPAWNED_COMPANION_CREATURE_TYPE_OVERRIDE_TYPES,
  type SpawnedCompanionCreatureTypeOverride,
};
export declare const PACT_OF_THE_CHAIN_SPECIAL_FORM_REFS: readonly [
  {
    readonly formId: "imp";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Imp";
  },
  {
    readonly formId: "pseudodragon";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Pseudodragon";
  },
  {
    readonly formId: "quasit";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Quasit";
  },
  {
    readonly formId: "skeleton";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Skeleton";
  },
  {
    readonly formId: "sphinx_of_wonder";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Sphinx of Wonder";
  },
  {
    readonly formId: "sprite";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Sprite";
  },
  {
    readonly formId: "venomous_snake";
    readonly statBlockId: string & import("effect/Brand").Brand<"StatBlockId">;
    readonly displayName: "Venomous Snake";
  },
];
type SpawnedCreatureMechanics = Extract<
  SpellRecord["mechanics"],
  {
    readonly family: "spawned_creature";
  }
>;
type SpellMechanicsSource = {
  readonly mechanics:
    | Pick<SpawnedCreatureMechanics, "family" | "creature" | "mode">
    | {
        readonly family: Exclude<
          SpellRecord["mechanics"]["family"],
          "spawned_creature"
        >;
      };
};
type FamiliarFormCatalogCreature = Extract<
  SpawnedCreatureMechanics["creature"],
  {
    readonly kind: "familiar_form_catalog";
  }
>;
export type SpawnedCompanionNormalFormRef =
  FamiliarFormCatalogCreature["normalForms"][number];
type SpawnedCreatureModeOption = NonNullable<
  SpawnedCreatureMechanics["mode"]
>["options"][number];
export type SpawnedCompanionCreatureTypeOverrideChoice = {
  readonly optionId: SpawnedCreatureModeOption["id"];
  readonly displayName: SpawnedCreatureModeOption["displayName"];
  readonly creatureType: SpawnedCompanionCreatureTypeOverride;
};
export type SpawnedCompanionAdditionalFormEligibility = {
  readonly kind: "challengeRatingZeroBeast";
};
export type PactOfTheChainSpecialFormRef =
  (typeof PACT_OF_THE_CHAIN_SPECIAL_FORM_REFS)[number];
export type SpawnedCompanionFormSelection =
  | {
      readonly tag: "normalNamedForm";
      readonly formId: SpawnedCompanionNormalFormRef["formId"];
    }
  | {
      readonly tag: "challengeRatingZeroBeast";
      readonly statBlockId: StatBlockRecord["id"];
    };
export type PactOfTheChainSpawnedCompanionFormSelection =
  | SpawnedCompanionFormSelection
  | {
      readonly tag: "pactOfTheChainSpecialForm";
      readonly formId: PactOfTheChainSpecialFormRef["formId"];
    };
export type SpawnedCompanionFormEligibility = {
  readonly normalForms: readonly SpawnedCompanionNormalFormRef[];
  readonly additionalNormalFormEligibility: SpawnedCompanionAdditionalFormEligibility;
  readonly creatureTypeOverrideChoices: readonly SpawnedCompanionCreatureTypeOverrideChoice[];
};
export type PactOfTheChainSpawnedCompanionFormEligibility =
  SpawnedCompanionFormEligibility & {
    readonly specialForms: readonly PactOfTheChainSpecialFormRef[];
  };
export type SpawnedCompanionResolvedForm = {
  readonly statBlock: StatBlockRecord;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
};
export type SpawnedCompanionFormResolution =
  | {
      readonly tag: "resolved";
      readonly form: SpawnedCompanionResolvedForm;
    }
  | {
      readonly tag: "issue";
      readonly message: string;
    };
export declare function spawnedCompanionFormEligibilityForSpell(
  spell: SpellMechanicsSource,
): SpawnedCompanionFormEligibility | null;
export declare function pactOfTheChainSpawnedCompanionFormEligibilityForSpell(
  spell: SpellMechanicsSource,
): PactOfTheChainSpawnedCompanionFormEligibility | null;
export declare function resolveSpawnedCompanionForm(input: {
  readonly catalog: StatBlockCatalog;
  readonly eligibility: SpawnedCompanionFormEligibility;
  readonly selection: SpawnedCompanionFormSelection;
  readonly creatureTypeOverrideChoiceId: SpawnedCompanionCreatureTypeOverrideChoice["optionId"];
}): SpawnedCompanionFormResolution;
export declare function resolveSpawnedCompanionSelectedForm(input: {
  readonly catalog: StatBlockCatalog;
  readonly eligibility: SpawnedCompanionFormEligibility;
  readonly selection: SpawnedCompanionFormSelection;
  readonly creatureTypeOverride: SpawnedCompanionCreatureTypeOverride;
}): SpawnedCompanionFormResolution;
export declare function resolvePactOfTheChainSpawnedCompanionForm(input: {
  readonly catalog: StatBlockCatalog;
  readonly eligibility: PactOfTheChainSpawnedCompanionFormEligibility;
  readonly selection: PactOfTheChainSpawnedCompanionFormSelection;
  readonly creatureTypeOverrideChoiceId: SpawnedCompanionCreatureTypeOverrideChoice["optionId"];
}): SpawnedCompanionFormResolution;
export declare function isSpawnedCompanionCreatureTypeOverride(
  creatureType: unknown,
): creatureType is SpawnedCompanionCreatureTypeOverride;
