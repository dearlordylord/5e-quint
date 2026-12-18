import { Result } from "effect";
import { type ResourceCount } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { CharacterBuild, UnitCatalog } from "./types.ts";
import { type CharacterBuildSorcererFontOfMagicFacts } from "./sorcerer-font-of-magic.ts";
import { type SorcererMetamagicOptionId } from "./types.ts";
import { type CharacterCreationClassFeatureFacts } from "./character-feature-projection.ts";
export declare const SORCERER_METAMAGIC_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
type SorcererMetamagicMechanics = Extract<
  CharacterCreationClassFeatureFacts["mechanics"],
  {
    readonly family: "metamagic_options";
  }
>;
type SorcererMetamagicOption = SorcererMetamagicMechanics["options"][number];
export type CharacterBuildSorcererMetamagicOptionFact = {
  readonly optionId: SorcererMetamagicOptionId;
  readonly sorceryPointCost: ResourceCount;
  readonly stackingMode: SorcererMetamagicOption["stackingMode"];
  readonly effectKind: SorcererMetamagicOption["effectKind"];
};
export type CharacterBuildSorcererMetamagicFacts = {
  readonly unitId: UnitRecord["id"];
  readonly ownerClassLevel: number;
  readonly choiceCount: number;
  readonly knownOptions: readonly CharacterBuildSorcererMetamagicOptionFact[];
  readonly selectionRepeatability: "unique";
  readonly sorceryPointResource: {
    readonly resourceUnitId: UnitRecord["id"];
    readonly poolId: CharacterBuildSorcererFontOfMagicFacts["sorceryPointPool"]["poolId"];
  };
  readonly spellUseLimit: "one_per_spell_unless_option_allows_stacking";
};
export type CharacterBuildSorcererMetamagicFactsIssue = {
  readonly tag: "sorcererMetamagicFactsIssue";
  readonly message: string;
};
type CharacterBuildSorcererMetamagicFactsInput = {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
};
export declare function characterBuildSorcererMetamagicFacts(
  input: CharacterBuildSorcererMetamagicFactsInput,
): Result.Result<
  CharacterBuildSorcererMetamagicFacts | undefined,
  CharacterBuildSorcererMetamagicFactsIssue
>;
export declare function parseSorcererMetamagicOptionId(
  optionId: string,
): Result.Result<
  SorcererMetamagicOptionId,
  CharacterBuildSorcererMetamagicFactsIssue
>;
export {};
