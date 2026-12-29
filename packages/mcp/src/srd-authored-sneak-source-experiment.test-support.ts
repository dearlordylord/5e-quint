import { Option, Schema } from "effect";
import { describe, expect, it } from "vitest";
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
const SOURCE = "rogue_slate_sneak_attack";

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
  hole.label === "Use Slate Sneak Attack with this hit's damage roll"
    ? { value: "use" }
    : undefined;

const declinesSavageAttacker: Answer = (hole) =>
  hole.label === "Use Savage Attacker with this hit's damage roll"
    ? declines(hole)
    : undefined;

function slateEdgeRef(questions: readonly Json[]) {
  const source = questions
    .filter(Schema.is(riderDecisionHole))
    .find(
      ({ label }) =>
        label === "Use Slate Sneak Attack with this hit's damage roll",
    );
  if (source === undefined)
    throw new Error("Slate Sneak Attack was not offered.");
  return source.useRef;
}

const trips =
  (questions: readonly Json[]): Answer =>
  (hole) => {
    if (!Schema.is(followupHole)(hole)) return undefined;
    const trip = hole.options.find(({ optionId }) => optionId === "trip");
    if (trip === undefined) throw new Error("Trip was not offered.");
    expect(hole.actorId).toBe(ROGUE);
    expect(trip.sourceDamageRiderProcedureRef).toBe(slateEdgeRef(questions));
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
    const sourceRef = slateEdgeRef(questions);
    expect(attackDamageRiders).toHaveLength(1);
    expect(
      attackDamageRiders.find(({ procedureRef }) => procedureRef === sourceRef)
        ?.damage,
    ).toMatchObject({ dice: 2, dieSize: 6 });
    return rollsTwos(hole);
  };

describe.each(SURFACES)(
  "an authored hit dice relationship on %s",
  (surface) => {
    it(
      "publishes and plays Trip with the renamed Sneak Attack Unit",
      { timeout: 90_000 },
      async () => {
        const services = createMcpApplicationServices();
        const source = services.unitLibrary.requireUnit(SOURCE);
        const rogue = services.unitLibrary.requireUnit("class_rogue");
        const followup = services.unitLibrary.requireUnit("rogue_cunning_strike");
        expect(source.provenance.kind).toBe("srd-5.2.1");
        expect(rogue).toMatchObject({
          featureGrants: expect.arrayContaining([{ level: 1, unitId: SOURCE }]),
        });
        expect(followup).toMatchObject({
          mechanics: { trigger: { sourceUnitId: SOURCE } },
        });
        expect(Option.isNone(services.unitLibrary.getUnit("rogue_sneak_attack"))).toBe(true);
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
            ).toBe(9);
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
          services,
        );
      },
    );
  },
);
