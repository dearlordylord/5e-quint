// A battle in which two Druids each cast Insect Plague over the place an Ogre
// walks into, and a Wizard with Shield stands near it.
import { Schema } from "effect";
import { createsCaster } from "./created-casters.test-support.ts";
import {
  type Answer,
  OGRE,
  type Table,
} from "./damage-reaction-table.test-support.ts";

export const FIRST_DRUID = "first-druid";
export const SECOND_DRUID = "second-druid";
export const WIZARD = "wizard";

const character = (name: string, initiative: number) => ({
  kind: "characterSession",
  characterId: `character:draft%3A${name}`,
  combatantId: name,
  initiative,
  ammunitionStocks: [],
});

export const FIRST_CLERIC = "first-cleric";
export const SECOND_CLERIC = "second-cleric";

/** The table makes two Clerics with Spirit Guardians, and starts their battle. */
export async function twoClericsAndOgre(table: Table): Promise<void> {
  for (const name of [FIRST_CLERIC, SECOND_CLERIC])
    await createsCaster(table, "cleric", {
      name,
      alsoPrefers: ["spirit_guardians"],
    });
  await startsBattle(table, [
    character(FIRST_CLERIC, 20),
    character(SECOND_CLERIC, 15),
  ]);
}

/** The spirits stay with their caster, spare nobody and look angelic. */
export const guards = (areaId: string): readonly Answer[] => [
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: "radiant" } : undefined,
  (hole) =>
    hole.kind === "spellAreaChoice"
      ? {
          value: {
            kind: "casterDesignatedSelfEmanationArea",
            areaId,
            unaffectedCreatureIds: [],
          },
        }
      : undefined,
];

/** The table makes the casters, and starts the battle with an Ogre last. */
export async function twoDruidsWizardAndOgre(table: Table): Promise<void> {
  await createsCaster(table, "druid", { name: FIRST_DRUID });
  await createsCaster(table, "druid", { name: SECOND_DRUID });
  await createsCaster(table, "wizard", { alsoPrefers: ["shield"] });
  await startsBattle(table, [
    character(FIRST_DRUID, 20),
    character(SECOND_DRUID, 15),
    character(WIZARD, 12),
  ]);
}

/** These characters against an Ogre, which acts last. */
async function startsBattle(
  table: Table,
  characters: readonly ReturnType<typeof character>[],
): Promise<void> {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:same-spell-areas",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters,
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The swarm fills a Sphere around a point the table picks. */
export const swarms =
  (areaId: string): Answer =>
  (hole) =>
    hole.kind === "spellAreaChoice"
      ? {
          value: {
            kind: "anchoredPointOriginSphereArea",
            areaId,
            originAnchor: { kind: "tableSelectedPoint" },
          },
        }
      : undefined;

const SubjectSchema = Schema.Struct({
  areaMembershipTrigger: Schema.Struct({ effectRef: Schema.String }),
});
const RegularReportsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({
              label: Schema.String,
              summary: Schema.String,
              subject: Schema.Record(Schema.String, Schema.Unknown),
              initialHoles: Schema.optionalKey(
                Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
              ),
              otherActorIds: Schema.optionalKey(Schema.Array(Schema.String)),
            }),
          ),
        }),
      }),
    }),
  }),
});
const AskedFactsSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    acts: Schema.Array(
      Schema.Struct({
        label: Schema.String,
        summary: Schema.String,
        kind: Schema.String,
        arguments: Schema.optionalKey(Schema.Struct({ actKey: Schema.String })),
        routing: Schema.optionalKey(
          Schema.Struct({ tools: Schema.Array(Schema.String) }),
        ),
        requiredArguments: Schema.optionalKey(Schema.Array(Schema.String)),
        otherCastings: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({ areaId: Schema.String, effectRef: Schema.String }),
          ),
        ),
      }),
    ),
  }),
});

/** The ChatGPT offer of the creature's report about this swarm. */
export async function chatGptReport(
  table: Table,
  label: string,
  areaId: string,
) {
  const { json } = await table.call("discover_battle_acts", {});
  const report = Schema.decodeUnknownSync(AskedFactsSchema)(
    json,
  ).chatGptBattleOperations.acts.find(
    (act) => act.label === label && act.summary.includes(`(${areaId})`),
  );
  if (report === undefined) throw new Error(`No ${label} (${areaId}).`);
  return report;
}

/**
 * The regular report that the creature entered this swarm, opened for it, and
 * the castings of the other swarms, which the table reads off their reports.
 */
export async function regularEntry(
  table: Table,
  creature: string,
  areaId: string,
) {
  const { json } = await table.call("discover_battle_acts", {});
  const reports = Schema.decodeUnknownSync(RegularReportsSchema)(
    json,
  ).operation.result.envelope.frontier.acts.filter(({ label }) =>
    label.endsWith("Enters Insect Plague"),
  );
  const forCreature = (summary: string, otherActorIds: readonly string[]) =>
    summary.includes(creature) || otherActorIds.includes(creature);
  const report = reports.find(
    ({ summary, otherActorIds = [] }) =>
      summary.includes(`(${areaId})`) && forCreature(summary, otherActorIds),
  );
  const [hole] = report?.initialHoles ?? [];
  if (report === undefined || hole === undefined)
    throw new Error(`No report of ${creature} entering ${areaId}.`);
  const others = [
    ...new Set(
      reports
        .filter(({ summary }) => !summary.includes(`(${areaId})`))
        .map(
          ({ subject }) =>
            Schema.decodeUnknownSync(SubjectSchema)(subject)
              .areaMembershipTrigger.effectRef,
        ),
    ),
  ];
  return {
    subject: { ...report.subject, actorId: creature },
    hole,
    others,
  };
}
