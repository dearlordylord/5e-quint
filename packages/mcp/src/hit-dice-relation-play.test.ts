import { classLevel } from "@dnd/shared/types";
import { decodeMushroomCollections } from "@dnd/surface/surface/mushroom-collections";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import { Option, Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import publication from "../../surface/fixtures/hit-dice-relation.surface.json";
import { attacks } from "./attack-facts-answers.test-support.ts";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import {
  declines,
  failsSave,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const ROGUE = "reef-rogue";
const ALLY = "reef-ally";
const SOURCE = "synthetic_reef_edge";
const UNRELATED = "synthetic_plain_edge";
const FOLLOWUP = "synthetic_reef_followup";

function services(useUnrelatedSource: boolean) {
  const application = createMcpApplicationServices();
  const { unitLibrary } = application;
  const authored = Result.getOrThrow(
    decodeMushroomCollections(publication),
  ).unitCollection.units.map((record) =>
    decodeUnitRecordSync({
      ...record,
      provenance: { kind: "synthetic-test", section: "hit-dice-relation" },
    }),
  );
  const requireAuthored = (unitId: string) => {
    const unit = authored.find(({ id }) => id === unitId);
    if (unit === undefined) throw new Error(`Publication lacks ${unitId}.`);
    return unit;
  };
  const source = requireAuthored(SOURCE);
  const unrelated = requireAuthored(UNRELATED);
  const followup = requireAuthored(FOLLOWUP);
  const rogue = unitLibrary.requireUnit("class_rogue");
  if (rogue.kind !== "class") throw new Error("Expected the Rogue class.");
  if (
    followup.kind !== "class_feature" ||
    followup.mechanics.family !== "cunning_strike"
  ) {
    throw new Error(`Expected follow-up mechanics in ${FOLLOWUP}.`);
  }
  const configuredFollowup = useUnrelatedSource
    ? decodeUnitRecordSync({
        ...followup,
        mechanics: {
          ...followup.mechanics,
          trigger: {
            ...followup.mechanics.trigger,
            sourceUnitId: unrelated.id,
          },
        },
      })
    : followup;
  const replacements = [
    {
      ...rogue,
      featureGrants: [
        ...rogue.featureGrants.filter(
          ({ unitId }) => unitId !== "rogue_cunning_strike",
        ),
        { level: classLevel(1), unitId: source.id },
        { level: classLevel(5), unitId: unrelated.id },
        { level: classLevel(5), unitId: configuredFollowup.id },
      ],
    },
    source,
    unrelated,
    configuredFollowup,
  ];
  const byId = new Map<string, AuthoredUnitSource>(
    replacements.map((unit) => [unit.id, unit]),
  );
  return {
    ...application,
    unitLibrary: {
      getUnit: (id: string) =>
        Option.orElse(Option.fromNullishOr(byId.get(id)), () =>
          unitLibrary.getUnit(id),
        ),
      requireUnit: (id: string) => byId.get(id) ?? unitLibrary.requireUnit(id),
      listUnits: () => [
        ...unitLibrary.listUnits().filter(({ id }) => !byId.has(id)),
        ...replacements,
      ],
    },
  };
}

async function roster(table: Table, surface: (typeof SURFACES)[number]) {
  const rogueId = await createsCharacter(table, {
    name: ROGUE,
    classPath: [
      "class_rogue",
      "class_rogue",
      "class_rogue",
      "class_rogue",
      "class_rogue",
    ],
    abilityScores: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:dex:con",
      "option_a",
    ],
  });
  await accepted(
    table,
    surface === "chatgpt"
      ? "set_equipment_loadout"
      : "apply_character_session_operation",
    {
      characterId: rogueId,
      operation: {
        kind: "setEquipmentLoadout",
        loadout: {
          weapon: { itemId: "main:weapon_shortsword", grip: "one_handed" },
        },
      },
    },
  );
  const allyId = await createsCharacter(table, {
    name: ALLY,
    classPath: ["class_fighter"],
    abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
    options: ["background_soldier", "species_halfling", "two_and_one:str:con"],
  });
  return {
    battleId: "battle:hit-dice-relation",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: rogueId,
        combatantId: ROGUE,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "characterSession",
        characterId: allyId,
        combatantId: ALLY,
        initiative: 15,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  };
}

const followupHole = Schema.Struct({
  kind: Schema.Literal("cunningStrikeOption"),
  actorId: Schema.String,
  options: Schema.Array(
    Schema.Struct({
      optionId: Schema.String,
      procedureRef: Schema.String,
      sourceDamageRiderProcedureRef: Schema.String,
    }),
  ),
});
const damageRiderHole = Schema.Struct({
  kind: Schema.Literal("rolledDice"),
  attackDamageRiders: Schema.Array(
    Schema.Struct({
      procedureRef: Schema.String,
      damage: Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    }),
  ),
});

const riderDecisionHole = Schema.Struct({
  kind: Schema.Literal("triggeredUseDecision"),
  label: Schema.String,
  useRef: Schema.String,
});

const takesDamageDice: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  ["Sneak Attack", "Synthetic Reef Edge", "Synthetic Plain Edge"].some(
    (name) => hole.label === `Use ${name} with this hit's damage roll`,
  )
    ? { value: "use" }
    : undefined;

const declinesSavageAttacker: Answer = (hole) =>
  hole.label === "Use Savage Attacker with this hit's damage roll"
    ? declines(hole)
    : undefined;

function reefEdgeRef(questions: readonly Json[]) {
  const source = questions
    .filter(Schema.is(riderDecisionHole))
    .find(
      ({ label }) =>
        label === "Use Synthetic Reef Edge with this hit's damage roll",
    );
  if (source === undefined)
    throw new Error("Synthetic Reef Edge was not offered.");
  return source.useRef;
}

const trips =
  (questions: readonly Json[]): Answer =>
  (hole) => {
    if (!Schema.is(followupHole)(hole)) return undefined;
    const trip = hole.options.find(({ optionId }) => optionId === "trip");
    if (trip === undefined) throw new Error("Trip was not offered.");
    expect(hole.actorId).toBe(ROGUE);
    expect(trip.sourceDamageRiderProcedureRef).toBe(reefEdgeRef(questions));
    return {
      value: {
        kind: "use",
        option: { optionId: trip.optionId, procedureRef: trip.procedureRef },
      },
    };
  };

const rollsPaidDamage =
  (questions: readonly Json[]): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice") return undefined;
    const { attackDamageRiders } =
      Schema.decodeUnknownSync(damageRiderHole)(hole);
    const sourceRef = reefEdgeRef(questions);
    expect(attackDamageRiders).toHaveLength(3);
    expect(
      attackDamageRiders.find(({ procedureRef }) => procedureRef === sourceRef)
        ?.damage,
    ).toMatchObject({ dice: 2, dieSize: 6 });
    expect(
      attackDamageRiders
        .filter(({ procedureRef }) => procedureRef !== sourceRef)
        .map(({ damage }) => damage.dice),
    ).toEqual([3, 3]);
    return rollsTwos(hole);
  };

describe.each(SURFACES)(
  "an authored hit dice relationship on %s",
  (surface) => {
    it(
      "charges Trip to the named pool and resolves damage and the save",
      { timeout: 90_000 },
      async () => {
        await Table.open(
          surface,
          async (table) => {
            const started = await table.played(
              "start_battle",
              await roster(table, surface),
            );
            const questions: Json[] = [];
            const finished = await table.act(
              ({ label, summary }) =>
                label === "Attack" && summary.includes("Shortsword"),
              [
                noting(questions),
                attacks(OGRE, { allies: [ALLY] }),
                hits,
                trips(questions),
                takesDamageDice,
                declinesSavageAttacker,
                rollsPaidDamage(questions),
                failsSave(OGRE),
              ],
            );
            expect(
              questions.filter(({ kind }) => kind === "savingThrowOutcome"),
            ).toHaveLength(1);
            expect(
              finished.operation.result.envelope.checkpoint.combatants.find(
                ({ combatantId }) => combatantId === OGRE,
              )?.conditions,
            ).toContain("prone");
            expect(
              Number(hitPointsOf(started, OGRE)) -
                Number(hitPointsOf(finished, OGRE)),
            ).toBe(21);
            const turn = await table.act(
              ({ label }) => label === "End Turn",
              [],
            );
            expect(
              turn.operation.result.envelope.checkpoint.currentActorId,
            ).toBe(ALLY);
            expect((await table.call("end_battle", {})).refused).toBe(false);
          },
          undefined,
          services(false),
        );
      },
    );

    it(
      "refuses battle admission when the follow-up names an unrelated optional 3d6 rider",
      { timeout: 90_000 },
      async () => {
        await Table.open(
          surface,
          async (table) => {
            const result = await table.call(
              "start_battle",
              await roster(table, surface),
            );
            expect(result.refused).toBe(true);
            expect(result.text).toContain(
              `Cunning Strike source ${UNRELATED} must provide admissible Sneak Attack damage dice.`,
            );
          },
          undefined,
          services(true),
        );
      },
    );
  },
);
