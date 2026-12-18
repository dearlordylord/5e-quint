import { Result } from "effect";
import { type DamageDieSize } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "./types.ts";
import type { CharacterBuild } from "./types.ts";
import { MONK_MONKS_FOCUS_UNIT_ID } from "./monk-focus.ts";
export declare const MONK_UNCANNY_METABOLISM_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const MONK_MARTIAL_ARTS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export type CharacterBuildMonkUncannyMetabolismFacts = {
  readonly unitId: typeof MONK_UNCANNY_METABOLISM_UNIT_ID;
  readonly trigger: "roll_initiative";
  readonly optional: boolean;
  readonly oncePerLongRestUse: {
    readonly resetCadence: {
      readonly kind: "long_rest";
    };
  };
  readonly focusRecovery: {
    readonly resourceUnitId: typeof MONK_MONKS_FOCUS_UNIT_ID;
    readonly recoversAllExpended: true;
  };
  readonly healing: {
    readonly target: "self";
    readonly martialArtsDieSourceUnitId: UnitRecord["id"];
    readonly martialArtsDie: {
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
    };
    readonly monkLevelBonus: number;
  };
};
export type CharacterBuildMonkUncannyMetabolismFactsIssue = {
  readonly tag: "monkUncannyMetabolismFactsIssue";
  readonly message: string;
};
export declare function characterBuildMonkUncannyMetabolismFacts(input: {
  readonly build: Pick<CharacterBuild, "progression" | "features">;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildMonkUncannyMetabolismFacts | undefined,
  CharacterBuildMonkUncannyMetabolismFactsIssue
>;
