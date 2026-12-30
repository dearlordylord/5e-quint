import { movementFeet } from "@dnd/shared/types";
import type { BattleHole, BattleTargetSpatialFact } from "./index.ts";

type SeparationHole = Extract<
  BattleHole,
  { readonly linkedEffectSeparation: object }
>;

/** How far apart the table says the two creatures of the question are. */
export function linkedCreaturesDistance(
  request: SeparationHole["linkedEffectSeparation"],
  distanceFeet: number,
): Extract<
  BattleTargetSpatialFact,
  { readonly kind: "linkedEffectCreaturesDistance" }
> {
  const { maxDistanceFeet: _limit, ...asked } = request;
  return { ...asked, distanceFeet: movementFeet(distanceFeet) };
}
