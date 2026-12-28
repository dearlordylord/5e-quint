// The table's answers to where the lights of a spell go.
import { battleTablePositionId, type BattleFill } from "@dnd/battle-runtime";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { beyond, world, type Asked } from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

type BattleMovableLightPlacementValue = Extract<
  BattleFill,
  { readonly kind: "movableLightPlacement" }
>["value"];

type Lights = Asked<"movableLightPlacement">;

const SEPARATE_LIGHTS = 4;

function placement(
  question: Lights,
  distance: MovementFeet,
): BattleMovableLightPlacementValue {
  const sibling = movementFeet(Math.min(5, question.spacingFeet));
  const light = (index: number) => ({
    positionId: battleTablePositionId(`light-${index}`),
    distanceFromCasterFeet: distance,
    nearestSiblingDistanceFeet: sibling,
  });
  const moved = movementFeet(Math.min(5, question.maxMoveFeet));
  if (question.mode === "cast")
    return question.form === "combinedMediumForm"
      ? { mode: "cast", form: question.form, light: light(0) }
      : {
          mode: "cast",
          form: question.form,
          lights: Array.from({ length: SEPARATE_LIGHTS }, (_, i) => light(i)),
        };
  const repositioned = question.activeLightIds.map((lightId, index) => ({
    ...light(index),
    lightId,
    moveDistanceFeet: moved,
  }));
  return question.form === "combinedMediumForm" && repositioned[0]
    ? { mode: "reposition", form: question.form, light: repositioned[0] }
    : { mode: "reposition", form: "separateLights", lights: repositioned };
}

export function movableLightPlacement(question: Lights): Handling {
  const at = (distance: MovementFeet): BattleFill => ({
    kind: "movableLightPlacement",
    holeId: question.holeId,
    value: placement(question, distance),
  });
  return world(
    [at(movementFeet(Math.min(10, question.rangeFeet)))],
    [at(beyond(question.rangeFeet))],
  );
}
