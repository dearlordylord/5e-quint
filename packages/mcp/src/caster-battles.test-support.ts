// Battles of several casters who can react to each other, or to a fall.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import {
  casterSheet,
  SECOND_CASTER,
  THIRD_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  castsAtWilling,
  hits,
  losesConcentration,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  tenFeet,
} from "./damage-reaction-battle.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  casts,
  OGRE,
  type Table,
} from "./damage-reaction-table.test-support.ts";

const MORE_SPELLS = [
  "chromatic_orb",
  "scorching_ray",
  "magic_missile",
  "shield",
  "fireball",
  "misty_step",
];

/** Three Sorcerers of level 5, each with Counterspell, Feather Fall and Blur. */
export const threeSorcerers = (): Battle => {
  const prepared = ["counterspell", "feather_fall", "blur", ...MORE_SPELLS];
  return battleOf({
    battleIdText: "battle:two-responders",
    characters: [
      casterSheet("class_sorcerer", CASTER, 20, prepared),
      casterSheet("class_sorcerer", SECOND_CASTER, 15, prepared),
      casterSheet("class_sorcerer", THIRD_CASTER, 10, prepared),
    ],
    monsters: [],
  });
};

export const flyingWarlock = () =>
  casterSheet("class_warlock", CASTER, 20, [
    "fly",
    "hex",
    "charm_person",
    "hellish_rebuke",
    "misty_step",
    "hold_person",
  ]);

/** A Warlock of level 5 with Fly, a Sorcerer with Feather Fall, and an Ogre. */
export const flyingWarlockSorcererAndOgre = (): Battle =>
  battleOf({
    battleIdText: "battle:fly-ends",
    characters: [
      flyingWarlock(),
      casterSheet("class_sorcerer", SECOND_CASTER, 15, [
        "feather_fall",
        "blur",
        "levitate",
        ...MORE_SPELLS,
      ]),
    ],
    monsters: [ogre(OGRE, 5)],
  });

/** A Warlock of level 5 with Fly, and two Sorcerers with Feather Fall and this spell. */
export function flyingWarlockAndTwoSorcerers(
  spell: "counterspell" | "levitate",
): Battle {
  const prepared = [spell, "feather_fall", "blur", ...MORE_SPELLS];
  return battleOf({
    battleIdText: "battle:two-see-the-fall",
    characters: [
      flyingWarlock(),
      casterSheet("class_sorcerer", SECOND_CASTER, 15, prepared),
      casterSheet("class_sorcerer", THIRD_CASTER, 10, prepared),
    ],
    monsters: [],
  });
}

const FlightEndsSchema = Schema.Struct({
  kind: Schema.Literal("grantedFlightEndDisposition"),
  targetId: Schema.String,
  fallingCreatureReactionRequests: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.String,
      reactorId: Schema.String,
      sourceProcedureRef: Schema.String,
      rangeFeet: Schema.Number,
    }),
  ),
});
/** It falls, and everybody who could react sees it from 30 feet. */
const fallsInSight: Answer = (hole) => {
  if (!Schema.is(FlightEndsSchema)(hole)) return undefined;
  const { targetId: fallingCreatureId, fallingCreatureReactionRequests } = hole;
  return {
    value: {
      kind: "cannotStopFall",
      reactionSpellTargetFacts: fallingCreatureReactionRequests.map(
        ({ rangeFeet: _asked, ...entry }) => ({
          ...entry,
          witness: {
            kind: "visibleCreatureFalls",
            fallingCreatureId,
            distanceFeet: 30,
          },
        }),
      ),
    },
  };
};

const fliesAway: Answer = (hole) =>
  hole.kind === "movement"
    ? { value: tenFeet("fly", [{ reactorId: OGRE, distanceFeet: 5 }]) }
    : undefined;

const FallTargetSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
export const slowsTheFaller: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? {
        value: { targetIds: [CASTER] },
        spatialFacts: [
          {
            ...Schema.decodeUnknownSync(FallTargetSchema)(hole)
              .targetSpatialFactRequest,
            targetId: CASTER,
          },
        ],
      }
    : undefined;

/** The Warlock flies away, and the Ogre's hit ends its Fly 30 feet from everybody. */
export async function fallsWhenFlyEnds(table: Table): Promise<Played> {
  const left = await table.act(({ label }) => label === "Move", [fliesAway]);
  await table.react(left, "opportunityAttack", [
    hits,
    rollsTwos,
    losesConcentration,
  ]);
  return table.act(() => true, [fallsInSight]);
}

/** The Warlock flies, and then ends its Concentration in the air. */
export async function fallsWhenItEndsFly(
  table: Table,
  ...whoSeesTheCasting: readonly Answer[]
): Promise<Played> {
  await table.act(casts("Use Fly."), [
    castsAtWilling(CASTER),
    ...whoSeesTheCasting,
  ]);
  await table.act(casts("End Concentration"), []);
  return table.act(() => true, [fallsInSight]);
}

/** The creature's own Feather Fall, which a report of a fall names. */
function featherFallOf({ session }: Battle, id: string): string {
  const origin = session.state.combatants.get(combatantId(id))?.origin;
  if (origin?.kind !== "character") throw new Error(`Expected ${id}.`);
  const binding = origin.execution.procedureBindings.find(({ procedure }) =>
    JSON.stringify(procedure).includes("fallingCreatureMitigationReaction"),
  );
  if (binding === undefined) throw new Error(`${id} has no Feather Fall.`);
  return binding.procedureRef;
}

/** The table reports that the first caster falls, in sight of these 30 feet away. */
export const reportOfFall = (
  battle: Battle,
  reactorIds: readonly string[],
) => ({
  subject: {
    tag: "runtimeCommand",
    actorId: CASTER,
    command: "creatureFalls",
    fallingCreatureId: CASTER,
  },
  reactionSpellTargetFacts: reactorIds.map((reactorId) => ({
    kind: "fallingCreatureMitigationTrigger",
    reactorId,
    sourceProcedureRef: featherFallOf(battle, reactorId),
    witness: {
      kind: "visibleCreatureFalls",
      fallingCreatureId: CASTER,
      distanceFeet: 30,
    },
  })),
});
