import { Result } from "effect";
import { type ResourceCount } from "@dnd/shared/types";
import type { UnitRecord, UseCountResource } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
import type { CharacterBuild } from "./types.ts";
import { type CharacterCreationClassFeatureFacts } from "./character-feature-projection.ts";
export declare const MONK_MONKS_FOCUS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
declare const MONK_MONKS_FOCUS_SAVE_DC_ABILITY: "wis";
type MonkFocusFeature = CharacterCreationClassFeatureFacts & {
  readonly className: "monk";
  readonly mechanics: Extract<
    CharacterCreationClassFeatureFacts["mechanics"],
    {
      readonly family: "resource_container";
    }
  > & {
    readonly resource: UseCountResource;
    readonly resetCadence: {
      readonly kind: "short_or_long_rest";
    };
    readonly effectSaveDc: {
      readonly kind: "class_feature_ability_save_dc";
      readonly base: 8;
      readonly ability: typeof MONK_MONKS_FOCUS_SAVE_DC_ABILITY;
    };
  };
};
type MonkFocusInitialOption = Pick<
  MonkFocusFeature["mechanics"]["optionSet"]["initialOptions"][number],
  "id" | "displayName"
>;
export type CharacterBuildMonksFocusFacts = {
  readonly unitId: UnitRecord["id"];
  readonly focusPointUseCount: {
    readonly maximum: ResourceCount;
    readonly shortRestRefillsAll: true;
    readonly longRestRefillsAll: true;
  };
  readonly initialOptions: readonly MonkFocusInitialOption[];
  readonly saveDc: {
    readonly base: 8;
    readonly ability: typeof MONK_MONKS_FOCUS_SAVE_DC_ABILITY;
    readonly includesProficiencyBonus: true;
  };
};
export type CharacterBuildMonksFocusFactsIssue = {
  readonly tag: "monksFocusFactsIssue";
  readonly message: string;
};
export declare function characterBuildMonksFocusFacts(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildMonksFocusFacts | undefined,
  CharacterBuildMonksFocusFactsIssue
>;
export {};
