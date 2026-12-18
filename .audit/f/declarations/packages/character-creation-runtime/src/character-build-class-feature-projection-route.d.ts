import { Result } from "effect";
import {
  type CharacterBuildMonkUncannyMetabolismFacts,
  type CharacterBuildMonkUncannyMetabolismFactsIssue,
} from "./monk-uncanny-metabolism.ts";
import {
  type CharacterBuildMonksFocusFacts,
  type CharacterBuildMonksFocusFactsIssue,
} from "./monk-focus.ts";
import {
  type CharacterBuildSorcererFontOfMagicFacts,
  type CharacterBuildSorcererFontOfMagicFactsIssue,
} from "./sorcerer-font-of-magic.ts";
import {
  type CharacterBuildSorcererMetamagicFacts,
  type CharacterBuildSorcererMetamagicFactsIssue,
} from "./sorcerer-metamagic.ts";
import type {
  CharacterBuildProjection,
  CharacterBuildResource,
  UnitCatalog,
} from "./types.ts";
export type CharacterBuildProjectionRouteSubject = "buildProjection";
export type CharacterBuildProjectionRouteOwner = "characterBuild";
export type CharacterBuildProjectionRouteFact = "buildProjectionInput";
export type CharacterCreationBuildProjectionRouteEvent =
  | {
      readonly kind: "projectCharacterBuildFacts";
      readonly subject: CharacterBuildProjectionRouteSubject;
      readonly owner: CharacterBuildProjectionRouteOwner;
    }
  | {
      readonly kind: "recordCreationFacts";
      readonly subject: CharacterBuildProjectionRouteSubject;
      readonly facts: readonly CharacterBuildProjectionRouteFact[];
      readonly owner: CharacterBuildProjectionRouteOwner;
    };
export type CharacterBuildClassFeatureFactsProjection = {
  readonly resources: readonly CharacterBuildResource[];
  readonly monksFocus: CharacterBuildMonksFocusFacts | undefined;
  readonly monkUncannyMetabolism:
    | CharacterBuildMonkUncannyMetabolismFacts
    | undefined;
  readonly sorcererFontOfMagic:
    | CharacterBuildSorcererFontOfMagicFacts
    | undefined;
  readonly sorcererMetamagic: CharacterBuildSorcererMetamagicFacts | undefined;
};
export type CharacterBuildClassFeatureFactsProjectionIssue =
  | CharacterBuildMonksFocusFactsIssue
  | CharacterBuildMonkUncannyMetabolismFactsIssue
  | CharacterBuildSorcererFontOfMagicFactsIssue
  | CharacterBuildSorcererMetamagicFactsIssue;
export type CharacterBuildClassFeatureFactsProjectionRoute<RouteEvent> = {
  readonly build: CharacterBuildProjection;
  readonly facts: CharacterBuildClassFeatureFactsProjection;
  readonly route: readonly (
    | RouteEvent
    | CharacterCreationBuildProjectionRouteEvent
  )[];
};
export type CharacterBuildProjectionRoute<RouteEvent> = {
  readonly build: CharacterBuildProjection;
  readonly route: readonly (
    | RouteEvent
    | CharacterCreationBuildProjectionRouteEvent
  )[];
};
export declare function characterBuildProjectionWithRoute<RouteEvent>(input: {
  readonly build: CharacterBuildProjection;
  readonly route: readonly RouteEvent[];
}): CharacterBuildProjectionRoute<RouteEvent>;
export declare function characterBuildClassFeatureFactsProjectionWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildClassFeatureFactsProjectionRoute<RouteEvent>,
  CharacterBuildClassFeatureFactsProjectionIssue
>;
