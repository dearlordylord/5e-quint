import { Result } from "effect";
import { type ResourceCount } from "@dnd/shared/types";
import type { PointPoolResource, UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
import type { CharacterBuild } from "./types.ts";
export declare const SORCERER_FONT_OF_MAGIC_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export type CharacterBuildSorcererFontOfMagicFacts = {
  readonly unitId: UnitRecord["id"];
  readonly sorceryPointPool: {
    readonly poolId: PointPoolResource["poolId"];
    readonly maximum: ResourceCount;
    readonly longRestRefillsAll: true;
  };
};
export type CharacterBuildSorcererFontOfMagicFactsIssue = {
  readonly tag: "sorcererFontOfMagicFactsIssue";
  readonly message: string;
};
export declare function characterBuildSorcererFontOfMagicFacts(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildSorcererFontOfMagicFacts | undefined,
  CharacterBuildSorcererFontOfMagicFactsIssue
>;
