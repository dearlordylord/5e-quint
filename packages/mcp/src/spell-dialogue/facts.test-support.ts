// What the table's answers are made of: who it picks, what they see, and how an
// answer is handed to the walk.
import {
  battleAreaId,
  battleTablePositionId,
  combatantId,
  type BattleFill,
  type CombatantId,
  type ObserverSightSpatialFacts,
} from "@dnd/battle-runtime";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Array as Arr } from "effect";
import { spellTargetId } from "../../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import type { Handling } from "./handling.test-support.ts";
import type { Question } from "./position.test-support.ts";

export type Asked<Kind extends Question["kind"]> = Extract<
  Question,
  { readonly kind: Kind }
>;

export const CASTER = combatantId("caster");
/** The creature the table picks first: a Humanoid, whom most spells accept. */
export const PICKED: CombatantId = spellTargetId;
const OTHERS_BY_PREFERENCE: readonly CombatantId[] = [
  PICKED,
  combatantId("ogre"),
  combatantId("bystander"),
  combatantId("wolf"),
];

const rankOf = (id: CombatantId): number => {
  const rank = OTHERS_BY_PREFERENCE.indexOf(id);
  return rank === -1 ? OTHERS_BY_PREFERENCE.length : rank;
};
/** The choices in the order the table tries them, the caster last. */
export const inPreference = (
  choices: readonly CombatantId[],
): readonly CombatantId[] => [
  ...[...choices.filter((id) => id !== CASTER)].sort(
    (left, right) => rankOf(left) - rankOf(right),
  ),
  ...choices.filter((id) => id === CASTER),
];

export const AREA_ID = battleAreaId("table-area");
export const POSITION_ID = battleTablePositionId("table-position");
export const NEAR_FEET = movementFeet(5);
/** Not within 5 feet, where an enemy would hinder a ranged attack. */
export const NEARBY_FEET = movementFeet(10);
export const nearWithin = (range: MovementFeet): MovementFeet =>
  movementFeet(Math.min(NEARBY_FEET, range));
export const beyond = (range: MovementFeet): MovementFeet =>
  movementFeet(range + NEAR_FEET);

export const SEEN = {
  hasSightLine: true,
  illumination: "brightLight",
} as const;
export const UNSEEN = {
  hasSightLine: false,
  illumination: "darkness",
  obscuredBy: "heavyObscurement",
} as const;
export const viewOfPoint = (
  sight: typeof SEEN | typeof UNSEEN,
): ObserverSightSpatialFacts => ({
  distanceFeet: movementFeet(20),
  cover: "none",
  ...sight,
});

export const NOT_ASKED_HERE: Handling = { about: "notAskedHere" };

/** Answers the engine all has to take. */
export const anything = (answers: readonly BattleFill[]): Handling =>
  Arr.isReadonlyArrayNonEmpty(answers)
    ? { about: "anything", answers }
    : NOT_ASKED_HERE;
/** Answers that lead to different plays. */
export const eitherPlay = (answers: readonly BattleFill[]): Handling =>
  Arr.isReadonlyArrayNonEmpty(answers)
    ? { about: "anything", answers, branches: true }
    : NOT_ASKED_HERE;
export const world = (
  fits: readonly BattleFill[],
  ruledOut: readonly BattleFill[],
  offered: readonly BattleFill[] = [],
): Handling =>
  Arr.isReadonlyArrayNonEmpty(fits)
    ? { about: "world", fits, ruledOut, offered }
    : NOT_ASKED_HERE;
