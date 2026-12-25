// SRD 5.2.1 rules-glossary.md, "Opportunity Attacks": "You can make an
// Opportunity Attack when a creature that you can see leaves your reach using
// its action, its Bonus Action, its Reaction, or one of its speeds. To make the
// Opportunity Attack, take a Reaction to make one melee attack with a weapon or
// an Unarmed Strike against the provoking creature. The attack occurs right
// before the creature leaves your reach."
// The table makes a Human Soldier Fighter 1 with the creation tools and starts
// a battle with an Ogre 5 feet away. The Fighter walks 10 feet away on its
// turn, and the Ogre walks 10 feet away on its turn. Each time the movement
// question names the creature whose reach the walk can leave, and the tools
// offer that creature its Opportunity Attack with each of its melee attacks.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import {
  OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import { fillBattleHoleInputSchema } from "./battle-tool-input.ts";
import { workflowGuide } from "./workflow-guide.ts";
import {
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const FIGHTER = "fighter";
const OGRE = "ogre";

const ChoicesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      creationInputs: Schema.Array(
        Schema.Struct({ holeId: Schema.String, fillSchema: Schema.Unknown }),
      ),
    }),
  }),
});
const OptionsSchema = Schema.Struct({
  properties: Schema.Struct({
    optionIds: Schema.Struct({
      minItems: Schema.Number,
      items: Schema.Union([
        Schema.Struct({ enum: Schema.Array(Schema.String) }),
        Schema.Struct({
          anyOf: Schema.Array(
            Schema.Struct({ enum: Schema.Array(Schema.String) }),
          ),
        }),
      ]),
    }),
  }),
});
const FinalizedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      finalization: Schema.Struct({ tag: Schema.Literal("ready") }),
    }),
  }),
});

/**
 * The Fighter's picks: the starting gold, spent on a Longsword. Each other
 * question takes its first options.
 */
const FIGHTER_PICKS: Readonly<Record<string, readonly string[]>> = {
  class_equipment_choice: ["option_c"],
  equipment_purchase: ["weapon_longsword"],
  background_ability_score_increase: ["two_and_one:str:con"],
};

/** A Human Soldier Fighter 1 with Strength 17 (+3) and 11 Hit Points. */
async function createsFighter(table: Table): Promise<void> {
  const draftId = "draft:fighter";
  await table.call("create_character_draft", { draftId });
  let fills: readonly Json[] = [
    initialProgressionFill(["class_fighter"]),
    {
      kind: "choice",
      holeId: "cc:draft:draft.background",
      optionIds: ["background_soldier"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.species",
      optionIds: ["species_human"],
    },
    {
      kind: "abilityScores",
      holeId: "cc:draft:draft.abilityScoreGeneration",
      method: "standardArray",
      value: { str: 15, dex: 13, con: 12, int: 8, wis: 14, cha: 10 },
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.languages",
      optionIds: ["Dwarvish", "Goblin"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.alignment",
      optionIds: ["lawful_good"],
    },
  ];
  for (let revision = 0; fills.length > 0; revision += 1) {
    const { refused, text, json } = await table.call(
      "apply_character_creation_choices",
      { draftId, expectedRevision: revision, fills },
    );
    if (refused) throw new Error(text);
    fills = Schema.decodeUnknownSync(ChoicesSchema)(
      json,
    ).operation.result.creationInputs.map(({ holeId, fillSchema }) => {
      const { optionIds } =
        Schema.decodeUnknownSync(OptionsSchema)(fillSchema).properties;
      const options =
        "enum" in optionIds.items
          ? optionIds.items.enum
          : optionIds.items.anyOf.flatMap((member) => member.enum);
      const pick = Object.entries(FIGHTER_PICKS).find(([key]) =>
        holeId.endsWith(key),
      )?.[1];
      return {
        kind: "choice",
        holeId,
        optionIds: pick ?? options.slice(0, optionIds.minItems),
      };
    });
  }
  const { json } = await table.call("finalize_character", { draftId });
  Schema.decodeUnknownSync(FinalizedSchema)(json);
}

async function startsBattle(table: Table): Promise<void> {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:opportunity-attack",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: "character:draft%3Afighter",
        combatantId: FIGHTER,
        initiative: 20,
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
  });
  if (refused) throw new Error(text);
}

const isMove = ({ label }: { readonly label: string }) => label === "Move";

const ReactorsSchema = Schema.Struct({
  opportunityAttackReactors: Schema.Array(
    Schema.Struct({ reactorId: Schema.String, reachFeet: Schema.Number }),
  ),
});

/**
 * Walks 10 feet straight away. The two creatures stand 5 feet apart, so the
 * walk leaves the reach of each creature the question names.
 */
const walksAway =
  (questions: Json[], distanceFeet = 5): Answer =>
  (hole) => {
    if (hole.kind !== "movement") return undefined;
    questions.push(hole);
    return {
      value: {
        speedKind: "walk",
        path: [
          {
            distanceFeet: 10,
            activity: "ordinary",
            difficultTerrain: "none",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
          },
        ],
        provokedOpportunityAttacks: Schema.decodeUnknownSync(ReactorsSchema)(
          hole,
        ).opportunityAttackReactors.map(({ reactorId }) => ({
          reactorId,
          distanceFeet,
        })),
      },
    };
  };

const ordinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const OfferedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          trigger: Schema.Literal("opportunityAttack"),
          decisionHole: Schema.Struct({
            holeId: Schema.String,
            eligibleResponders: Schema.Array(Schema.String),
          }),
          choices: Schema.Array(
            Schema.Struct({
              choice: Schema.Struct({
                subject: Schema.Record(Schema.String, Schema.Unknown),
              }),
              presentation: Schema.Struct({ name: Schema.String }),
            }),
          ),
        }),
      }),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      readyCalls: Schema.Array(
        Schema.Struct({
          tool: Schema.String,
          arguments: Schema.Record(Schema.String, Schema.Unknown),
        }),
      ),
    }),
  ),
});

/** The Opportunity Attack the tools offer, as the table reads it. */
async function offer(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OfferedSchema)(json);
}

/** The names of the attacks the reactor can choose from. */
const attackNames = (offered: typeof OfferedSchema.Type) => [
  ...new Set(
    offered.operation.result.envelope.frontier.choices.map(
      ({ presentation }) => presentation.name,
    ),
  ),
];

const SelectionSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({
      choice: Schema.Struct({ selection: Schema.Unknown }),
    }),
  }),
});

/**
 * The reactor takes its Opportunity Attack with the first offered attack of
 * this name, and the table answers what follows.
 */
async function takesWith(
  table: Table,
  surface: (typeof SURFACES)[number],
  name: string,
  answers: readonly Answer[],
): Promise<Played> {
  const offered = await offer(table);
  const { decisionHole, choices } = offered.operation.result.envelope.frontier;
  const chosen = choices.find(({ presentation }) => presentation.name === name);
  if (chosen === undefined) throw new Error(`${name} isn't offered.`);
  const {
    tag: _tag,
    actorId: _actorId,
    command: _command,
    reactorId,
    targetId: _targetId,
    distanceFeet: _distanceFeet,
    cover: _cover,
    ...selection
  } = chosen.choice.subject;
  if (surface === "chatgpt") {
    const ready = offered.chatGptBattleOperations?.readyCalls.find(
      ({ arguments: args }) =>
        Schema.is(SelectionSchema)(args) &&
        JSON.stringify(args.fill.value.choice.selection) ===
          JSON.stringify(selection),
    );
    if (ready === undefined) throw new Error(`${name} has no call.`);
    return table.settle(
      await table.played(ready.tool, ready.arguments),
      answers,
    );
  }
  const { replaySubject } = (await table.played("read_battle_state", {}))
    .operation.result.envelope.frontier;
  return table.settle(
    await table.answer(replaySubject, {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: reactorId,
        choice: { kind: "opportunityAttack", selection, fills: [] },
      },
    }),
    answers,
  );
}

const InstructionsSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    inputs: Schema.Tuple([
      Schema.Struct({ instructions: Schema.Array(Schema.String) }),
    ]),
  }),
});

describe.each(SURFACES)(
  "an Opportunity Attack on the %s surface",
  (surface) => {
    it("is explained by describe_mcp_workflow and the fill_battle_hole input", () => {
      expect(JSON.stringify(workflowGuide(surface))).toContain(
        "opportunityAttackReactors",
      );
      expect(JSON.stringify(fillBattleHoleInputSchema)).toContain(
        OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
      );
      expect(JSON.stringify(fillBattleHoleInputSchema)).toContain(
        OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
      );
    });

    it("is offered on each walk out of reach, from the act to the end of the battle", async () => {
      await Table.open(surface, async (table) => {
        await createsFighter(table);
        await startsBattle(table);

        // The Fighter walks away from the Ogre, which hits it with its Greatclub.
        const questions: Json[] = [];
        if (surface === "chatgpt") {
          const [ready] = (await table.acts()).find(isMove)?.readyCalls ?? [];
          if (ready === undefined) throw new Error("Move has no call.");
          const asked = await table.played(ready.tool, ready.arguments);
          const { json } = await table.call("read_battle_state", {});
          expect(
            Schema.decodeUnknownSync(InstructionsSchema)(json)
              .chatGptBattleOperations.inputs[0].instructions,
          ).toContain(OPPORTUNITY_ATTACK_REACH_INSTRUCTION);
          await table.settle(asked, [walksAway(questions)]);
        } else {
          await table.act(isMove, [walksAway(questions)]);
        }
        expect(questions).toMatchObject([
          {
            actorId: FIGHTER,
            opportunityAttackReactors: [{ reactorId: OGRE, reachFeet: 5 }],
          },
        ]);
        const ogreOffer = await offer(table);
        expect(
          ogreOffer.operation.result.envelope.frontier.decisionHole
            .eligibleResponders,
        ).toEqual([OGRE]);
        expect(attackNames(ogreOffer)).toEqual([
          "Greatclub",
          "Javelin",
          "Unarmed Strike",
        ]);
        // 2 + 2 + 4 Bludgeoning damage.
        const hit = await takesWith(table, surface, "Greatclub", [
          hits,
          rollsTwos,
          ordinaryDamage,
        ]);
        expect(hit.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(hit, FIGHTER)).toBe(11 - 8);
        expect(reactionIsAvailable(hit, OGRE)).toBe(false);
        await table.endTurn();

        // The Ogre walks away from the Fighter, who hits it with its Longsword.
        await table.act(isMove, [walksAway(questions)]);
        expect(questions[1]).toMatchObject({
          actorId: OGRE,
          opportunityAttackReactors: [{ reactorId: FIGHTER, reachFeet: 5 }],
        });
        const fighterOffer = await offer(table);
        expect(attackNames(fighterOffer)).toEqual([
          "Longsword",
          "Unarmed Strike",
        ]);
        // 2 + 3 Slashing damage, without the Soldier's Savage Attacker.
        const struck = await takesWith(table, surface, "Longsword", [
          hits,
          declines,
          rollsTwos,
          ordinaryDamage,
        ]);
        expect(struck.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(struck, OGRE)).toBe(68 - 5);
        expect(reactionIsAvailable(struck, FIGHTER)).toBe(false);

        await table.goesOn();
      });
    });

    it("refuses a distance out of reach, and the creature may let its attack pass", async () => {
      await Table.open(surface, async (table) => {
        await createsFighter(table);
        await startsBattle(table);

        const move = (await table.acts()).find(isMove);
        const [ready] = move?.readyCalls ?? [];
        if (move === undefined) throw new Error("Move isn't offered.");
        const replaySubject = surface === "chatgpt" ? undefined : move.subject;
        const [hole] =
          surface === "chatgpt" && ready !== undefined
            ? ((await table.played(ready.tool, ready.arguments)).operation
                .result.envelope.frontier.holes ?? [])
            : (move.initialHoles ?? []);
        if (hole === undefined) throw new Error("Move asks nothing.");
        const walk = (distanceFeet: number) => ({
          kind: hole.kind,
          holeId: hole.holeId,
          ...walksAway([], distanceFeet)(hole),
        });

        // 10 feet is out of the Ogre's 5-foot reach.
        const { text } = await table.call(
          surface === "chatgpt" ? "provide_battle_input" : "fill_battle_hole",
          surface === "chatgpt"
            ? { fill: walk(10) }
            : { subject: replaySubject, fill: walk(10) },
        );
        expect(text).toContain(
          "Movement Opportunity Attack threat distance is outside the reach of each of the reactor's melee attacks",
        );

        const offered = await table.settle(
          await table.answer(replaySubject, walk(5)),
          [],
        );
        const { decisionHole } = offered.operation.result.envelope.frontier;
        expect(decisionHole).toMatchObject({
          trigger: "opportunityAttack",
          eligibleResponders: [OGRE],
        });
        const fill = {
          kind: "interruptDecision",
          holeId: decisionHole?.holeId,
          value: { kind: "decline", responderId: OGRE },
        };
        const passed = await table.settle(
          surface === "chatgpt"
            ? await table.played("decline_reaction", { fill })
            : await table.answer(
                offered.operation.result.envelope.frontier.replaySubject,
                fill,
              ),
          [],
        );
        expect(passed.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(passed, FIGHTER)).toBe(11);
        expect(reactionIsAvailable(passed, OGRE)).toBe(true);

        await table.goesOn();
      });
    });
  },
);
