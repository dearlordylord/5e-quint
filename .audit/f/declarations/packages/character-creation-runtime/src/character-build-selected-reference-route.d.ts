import { Result } from "effect";
import type { CharacterBuildProjection } from "./types.ts";
export type CharacterBuildSelectedReferenceRouteSubject = "selectedReference";
export type CharacterBuildSelectedReferenceRouteOwner =
  "creationSelectedReference";
export type CharacterBuildSelectedReferenceRouteFact =
  "selectedReferenceRetention";
export type CharacterCreationSelectedReferenceRouteEvent =
  | {
      readonly kind: "retainCreationSelectedReferences";
      readonly subject: CharacterBuildSelectedReferenceRouteSubject;
      readonly owner: CharacterBuildSelectedReferenceRouteOwner;
    }
  | {
      readonly kind: "recordCreationFacts";
      readonly subject: CharacterBuildSelectedReferenceRouteSubject;
      readonly facts: readonly CharacterBuildSelectedReferenceRouteFact[];
      readonly owner: CharacterBuildSelectedReferenceRouteOwner;
    };
export type CharacterBuildSelectedReferenceRoute<RouteEvent> = {
  readonly build: CharacterBuildProjection;
  readonly route: readonly (
    | RouteEvent
    | CharacterCreationSelectedReferenceRouteEvent
  )[];
};
export type CharacterBuildSelectedReferenceRouteIssue = {
  readonly tag: "noSelectedReferences";
  readonly message: string;
};
export declare function characterBuildSelectedReferencesWithRoute<
  RouteEvent,
>(input: {
  readonly build: CharacterBuildProjection;
  readonly route: readonly RouteEvent[];
}): Result.Result<
  CharacterBuildSelectedReferenceRoute<RouteEvent>,
  CharacterBuildSelectedReferenceRouteIssue
>;
export declare function recordCharacterBuildSelectedReferenceRetentionWithRoute<
  RouteEvent,
>(
  input: CharacterBuildSelectedReferenceRoute<RouteEvent>,
): CharacterBuildSelectedReferenceRoute<
  RouteEvent | CharacterCreationSelectedReferenceRouteEvent
>;
export declare function characterBuildSelectedReferenceCount(
  build: CharacterBuildProjection,
): number;
