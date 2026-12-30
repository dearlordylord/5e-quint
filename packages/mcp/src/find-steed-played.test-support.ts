// The battle in which a Paladin summons the steed of Find Steed, played through
// the tools.
import { Schema } from "effect";
import {
  accepted,
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  type SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

export const PALADIN = "paladin";
export const SORCERER = "sorcerer";
export const MONSTER = "monster";
export const STEED = "steed";

export const COMMON = ["background_soldier", "species_human", "option_b"];
const PALADIN_WISHES: CharacterWishes = {
  name: PALADIN,
  classPath: [
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
    "class_paladin",
  ],
  abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  options: [...COMMON, "two_and_one:str:con", "cure_wounds"],
};
export const SORCERER_WISHES: CharacterWishes = {
  name: SORCERER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  options: [
    ...COMMON,
    "two_and_one:cha:con",
    "shield",
    "ice_knife",
    "scorching_ray",
  ],
};

/** The tools make the Paladin and an ally, who act before the monster. */
async function startsBattle(
  table: Table,
  statBlockId: string,
  ally: CharacterWishes,
): Promise<void> {
  const joins = async (wishes: CharacterWishes, initiative: number) => ({
    kind: "characterSession",
    characterId: await createsCharacter(table, wishes),
    combatantId: wishes.name,
    initiative,
    ammunitionStocks: [],
  });
  await table.played("start_battle", {
    battleId: "battle:steed",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      await joins(PALADIN_WISHES, 18),
      await joins(ally, 12),
      {
        kind: "statBlock",
        statBlockId,
        combatantId: MONSTER,
        initiative: 7,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

export const plays =
  (
    surface: (typeof SURFACES)[number],
    play: (table: Table) => Promise<void>,
    { statBlockId = "stat_block_ogre", ally = SORCERER_WISHES } = {},
  ) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table, statBlockId, ally);
      await play(table);
    });

const FormsSchema = Schema.Struct({
  forms: Schema.Array(
    Schema.Struct({
      formOrdinal: Schema.Number,
      creatureType: Schema.String,
    }),
  ),
});
export const CELESTIAL = { creatureType: "celestial" };
export const FEY = { creatureType: "fey" };
export const FIEND = { creatureType: "fiend" };

/** The steed appears beside its caster, unless `value` says otherwise. */
export const appears =
  ({ creatureType }: typeof FEY, value: Json = {}): Answer =>
  (hole) =>
    hole.kind === "summonedCreaturePlacement"
      ? {
          value: {
            combatantId: STEED,
            formOrdinal: Schema.decodeUnknownSync(FormsSchema)(hole).forms.find(
              (form) => form.creatureType === creatureType,
            )?.formOrdinal,
            positionId: "beside-the-paladin",
            distanceFeet: 5,
            occupancy: "unoccupied",
            ...value,
          },
        }
      : undefined;

type Act = Parameters<Parameters<Table["act"]>[0]>[0];
/** The casting with a Spell Slot is listed first, before Faithful Steed's. */
export function findSteed(casting: "spellSlot" | "faithfulSteed") {
  let earlier = casting === "spellSlot" ? 0 : -1;
  return ({ label }: Act) => label === "Find Steed" && ++earlier === 1;
}

export const isBesideMount: Answer = (hole) =>
  hole.mountReachRequest === undefined
    ? undefined
    : { spatialFacts: [hole.mountReachRequest] };

/** Takes the act with this label. */
export const does = (
  table: Table,
  label: string,
  answers: readonly Answer[] = [],
) => table.act((act) => act.label === label, answers);

/** Ends the turn, and gives the battle at the start of the next one. */
export const nextTurn = (table: Table): Promise<Played> =>
  table.act(({ label }) => label === "End Turn", []);

const CancellationSchema = Schema.Struct({
  actionCancellation: Schema.Struct({ arguments: JsonSchema }),
});

/** Takes back the act whose question is open. */
export async function cancelsAction(table: Table): Promise<void> {
  await accepted(
    table,
    "cancel_battle_action",
    Schema.decodeUnknownSync(CancellationSchema)(
      await accepted(table, "read_battle_state", {}),
    ).actionCancellation.arguments,
  );
}

export const walksAwayFrom =
  (reactorId: string): Answer =>
  ({ kind }) =>
    kind === "movement"
      ? { value: tenFeet("walk", [{ reactorId, distanceFeet: 5 }]) }
      : undefined;

export const checkpointOf = (played: Played) =>
  played.operation.result.envelope.checkpoint;
export const creatureOf = (played: Played, id: string) =>
  checkpointOf(played).combatants.find(({ combatantId }) => combatantId === id);

export const labelsOf = ({ operation }: Played) =>
  operation.result.envelope.frontier.acts?.map(({ label }) => label);

export const conditionsOf = (played: Played, id: string) =>
  creatureOf(played, id)?.conditions;

const RangeRequestSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
/** The fact about the target, which is near enough and seen, as it is asked. */
export const isInRange = (
  hole: Json,
  targetId: string,
  change: Json = {},
): Json => {
  const { targetSpatialFactRequest } =
    Schema.decodeUnknownSync(RangeRequestSchema)(hole);
  return { ...targetSpatialFactRequest, targetId, ...change };
};

/** The table names who saves against an act, in range, with this roll. */
export const makesSave =
  (targetId: string, naturalD20: number, change?: Json): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            outcomes: [
              {
                targetId,
                succeeded: naturalD20 > 10,
                d20TestRoll: { tag: "single", naturalD20 },
              },
            ],
          },
          spatialFacts: [isInRange(hole, targetId, change)],
        }
      : undefined;
