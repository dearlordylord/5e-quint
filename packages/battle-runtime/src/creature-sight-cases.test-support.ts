import type { ClassName } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import type {
  BattleRuntimeSession,
  CombatantId,
  ObserverSightSpatialFacts,
} from "./index.ts";
import {
  withBlindedCombatant,
  withInvisibleCombatant,
} from "./opportunity-attack-sight.test-support.ts";

export type Sense = Parameters<typeof senseFeature>[0];
export const SENSE_RANGE_FEET = 30;

export const LIT = {
  hasSightLine: true,
  illumination: "brightLight",
} satisfies ObserverSightLineFacts;
export const DARK = {
  hasSightLine: true,
  illumination: "darkness",
} satisfies ObserverSightLineFacts;

export function at(
  distanceFeet: number,
  line: ObserverSightLineFacts,
  cover: ObserverSightSpatialFacts["cover"] = "none",
): ObserverSightSpatialFacts {
  return { distanceFeet: movementFeet(distanceFeet), cover, ...line };
}

/** An observer, a creature it chooses, and what the table says of the two. */
export type SightCase = {
  readonly name: string;
  readonly blinded?: true;
  readonly targetInvisible?: true;
  readonly sense?: Sense;
  readonly sightFacts?: ObserverSightSpatialFacts;
  /** Whether the table's facts are needed, or `false` when no facts would show the creature. */
  readonly needs: "required" | "optional" | false;
  /** Why the choice is refused; absent when it goes through. */
  readonly refused?: "factsMissing" | "notSeen";
};

export const SIGHT_CASES: readonly SightCase[] = [
  { name: "plain sight, no facts", needs: "optional" },
  { name: "plain sight, lit", sightFacts: at(5, LIT), needs: "optional" },
  {
    name: "Darkness",
    sightFacts: at(5, DARK),
    needs: "optional",
    refused: "notSeen",
  },
  {
    name: "Darkness with Darkvision",
    sense: "darkvision",
    sightFacts: at(30, DARK),
    needs: "optional",
  },
  {
    name: "fog",
    sightFacts: at(5, { ...LIT, obscuredBy: "heavyObscurement" }),
    needs: "optional",
    refused: "notSeen",
  },
  { name: "Blinded", blinded: true, needs: false },
  {
    name: "Blinded with Blindsight, place not stated",
    blinded: true,
    sense: "blindsight",
    needs: "required",
    refused: "factsMissing",
  },
  {
    name: "Blinded with Blindsight at its range, in the dark",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(30, DARK),
    needs: "required",
  },
  {
    name: "Blinded with Blindsight past its range",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(35, LIT),
    needs: "required",
    refused: "notSeen",
  },
  {
    name: "Blinded with Blindsight, creature behind Total Cover",
    blinded: true,
    sense: "blindsight",
    sightFacts: at(5, LIT, "total"),
    needs: "required",
    refused: "notSeen",
  },
  {
    name: "Blinded with Truesight, which needs working eyes",
    blinded: true,
    sense: "truesight",
    needs: false,
  },
  {
    name: "Blinded with Tremorsense, which isn't sight",
    blinded: true,
    sense: "tremorsense",
    needs: false,
  },
  { name: "Invisible creature", targetInvisible: true, needs: false },
  {
    name: "Invisible creature with Truesight, place not stated",
    targetInvisible: true,
    sense: "truesight",
    needs: "required",
    refused: "factsMissing",
  },
  {
    name: "Invisible creature with Truesight at its range",
    targetInvisible: true,
    sense: "truesight",
    sightFacts: at(30, LIT),
    needs: "required",
  },
  {
    name: "Invisible creature with Truesight, no line",
    targetInvisible: true,
    sense: "truesight",
    sightFacts: at(5, { ...LIT, hasSightLine: false }),
    needs: "required",
    refused: "notSeen",
  },
];

/** The feature that grants the case's sense to a member of the class. */
export function senseUnitRefs(sense: Sense | undefined, className: ClassName) {
  return sense === undefined
    ? []
    : [
        {
          unit: senseFeature(sense, SENSE_RANGE_FEET, className),
          supportProfiles: [],
        },
      ];
}

/** The battle with the case's conditions on the observer and the creature. */
export function withSightConditions(
  session: BattleRuntimeSession,
  sightCase: Pick<SightCase, "blinded" | "targetInvisible">,
  creatures: {
    readonly observerId: CombatantId;
    readonly targetId: CombatantId;
  },
): BattleRuntimeSession {
  const blinded =
    sightCase.blinded === true
      ? withBlindedCombatant(session.state, creatures.observerId)
      : session.state;
  return battleRuntimeSessionForTest({
    ...session,
    state:
      sightCase.targetInvisible === true
        ? withInvisibleCombatant(blinded, creatures.targetId)
        : blinded,
  });
}
