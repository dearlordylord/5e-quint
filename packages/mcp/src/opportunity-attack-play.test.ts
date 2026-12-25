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
// SRD 5.2.1 equipment.md, "Reach": "A Reach weapon adds 5 feet to your reach
// when you attack with it, as well as when determining your reach for
// Opportunity Attacks with it." So a creature can have two reaches.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
  SAME_NAME_ATTACKS_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import { fillBattleHoleInputSchema } from "./battle-tool-input.ts";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { workflowGuide } from "./workflow-guide.ts";
import {
  declines,
  hits,
  rolls,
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

const CHARACTER = "character";
const OGRE = "ogre";
const DEVIL = "devil";
/** Both characters have Dexterity 13 (+1) and wear no armor. */
const ARMOR_CLASS = 11;

/** A Human Soldier Fighter 1 with Strength 17 (+3), a Longsword and 11 Hit Points. */
const createsFighter = (table: Table) =>
  createsCharacter(table, {
    name: CHARACTER,
    classPath: ["class_fighter"],
    abilityScores: { str: 15, dex: 13, con: 12, int: 8, wis: 14, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:str:con",
      "option_c",
      "weapon_longsword",
    ],
  });

/** A Human Soldier Wizard 1 who has prepared Shield. */
const createsWizard = (table: Table) =>
  createsCharacter(table, {
    name: CHARACTER,
    classPath: ["class_wizard"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:str:con",
      "option_b",
      "shield",
    ],
  });

/** The character's turn is first, then each creature's. */
async function startsBattle(
  table: Table,
  characterId: string,
  creatures: Readonly<Record<string, string>> = { [OGRE]: "stat_block_ogre" },
): Promise<void> {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:opportunity-attack",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: CHARACTER,
        initiative: 20,
        ammunitionStocks: [],
      },
      ...Object.entries(creatures).map(([combatantId, statBlockId], index) => ({
        kind: "statBlock",
        statBlockId,
        combatantId,
        initiative: 10 - index,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      })),
    ],
  });
  if (refused) throw new Error(text);
}

const isMove = ({ label }: { readonly label: string }) => label === "Move";

const ReactorsSchema = Schema.Struct({
  opportunityAttackReactors: Schema.Array(
    Schema.Struct({
      reactorId: Schema.String,
      reachesFeet: Schema.Array(Schema.Number),
    }),
  ),
});

/** Walks 10 feet, and the table reports these reaches as left. */
const walks =
  (questions: Json[], left: (hole: Json) => readonly Json[]): Answer =>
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
        provokedOpportunityAttacks: left(hole),
      },
    };
  };

/** Walks straight away from beside each creature: it leaves every reach the question names. */
const walksAway = (questions: Json[], ruling: Json = {}): Answer =>
  walks(questions, (hole) =>
    Schema.decodeUnknownSync(ReactorsSchema)(
      hole,
    ).opportunityAttackReactors.flatMap(({ reactorId, reachesFeet }) =>
      reachesFeet.map((distanceFeet) => ({
        reactorId,
        distanceFeet,
        ...ruling,
      })),
    ),
  );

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

/** The creature lets its Opportunity Attack pass. */
async function letsPass(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
  responderId: string,
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: { kind: "decline", responderId },
  };
  return table.settle(
    surface === "chatgpt"
      ? await table.played("decline_reaction", { fill })
      : await table.answer(replaySubject, fill),
    [],
  );
}

const EMPTY_AFTER_DISENGAGE =
  "always when the hole has no opportunityAttackReactors";

const MovementGuidanceSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    movementInputs: Schema.Tuple([
      Schema.Struct({ instructions: Schema.Array(Schema.String) }),
    ]),
  }),
});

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
      const guide = JSON.stringify(workflowGuide(surface));
      expect(guide).toContain(OPPORTUNITY_ATTACK_REACH_INSTRUCTION);
      expect(guide).toContain(SAME_NAME_ATTACKS_INSTRUCTION);
      expect(OPPORTUNITY_ATTACK_REACH_INSTRUCTION).toContain(
        "Leave out a creature that wouldn't attack the mover, such as its ally",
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
        await startsBattle(table, await createsFighter(table));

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
            actorId: CHARACTER,
            opportunityAttackReactors: [{ reactorId: OGRE, reachesFeet: [5] }],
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
        expect(hitPointsOf(hit, CHARACTER)).toBe(11 - 8);
        expect(reactionIsAvailable(hit, OGRE)).toBe(false);
        await table.endTurn();

        // The Ogre walks away from the Fighter, who hits it with its Longsword.
        await table.act(isMove, [walksAway(questions)]);
        expect(questions[1]).toMatchObject({
          actorId: OGRE,
          opportunityAttackReactors: [
            { reactorId: CHARACTER, reachesFeet: [5] },
          ],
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
        expect(reactionIsAvailable(struck, CHARACTER)).toBe(false);

        await table.goesOn();
      });
    });

    it("asks each creature of a walk past two reaches, with Shield in the middle", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, await createsWizard(table), {
          [DEVIL]: "stat_block_bearded_devil",
          [OGRE]: "stat_block_ogre",
        });
        const questions: Json[] = [];
        const offered = await table.act(isMove, [walksAway(questions)]);
        // The Bearded Devil's Infernal Glaive reaches 10 feet.
        expect(questions).toMatchObject([
          {
            opportunityAttackReactors: [
              { reactorId: DEVIL, reachesFeet: [5, 10] },
              { reactorId: OGRE, reachesFeet: [5] },
            ],
          },
        ]);
        expect(attackNames(await offer(table))).toEqual([
          "Beard",
          "Unarmed Strike",
          "Infernal Glaive",
          "Greatclub",
          "Javelin",
        ]);

        const passed = await letsPass(table, surface, offered, DEVIL);
        expect(
          passed.operation.result.envelope.frontier.decisionHole,
        ).toMatchObject({
          trigger: "opportunityAttack",
          eligibleResponders: [OGRE],
        });
        // Shield's +5 to the Armor Class turns the Ogre's hit into a miss.
        const hit = await takesWith(table, surface, "Greatclub", [
          rolls(ARMOR_CLASS),
        ]);
        const missed = await table.react(hit, "castTriggeredReactionSpell", []);
        expect(missed.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(missed, CHARACTER)).toBe(8);
        expect(reactionIsAvailable(missed, CHARACTER)).toBe(false);
        expect(reactionIsAvailable(missed, DEVIL)).toBe(true);
        expect(reactionIsAvailable(missed, OGRE)).toBe(false);
        await table.goesOn();
      });
    });

    it("offers a mover that steps back 5 feet no attack with a 10-foot reach, and tells equal names apart", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, await createsFighter(table), {
          [DEVIL]: "stat_block_bearded_devil",
        });
        await table.act(isMove, [
          walks([], () => [{ reactorId: DEVIL, distanceFeet: 5 }]),
        ]);
        const offered = await offer(table);
        expect(attackNames(offered)).toEqual(["Beard", "Unarmed Strike"]);
        const damageSelections =
          offered.operation.result.envelope.frontier.choices
            .filter(({ presentation }) => presentation.name === "Beard")
            .map(({ choice }) =>
              JSON.stringify(choice.subject.statBlockDamageSelection),
            );
        expect(damageSelections).toHaveLength(2);
        expect(new Set(damageSelections).size).toBe(2);
        await takesWith(table, surface, "Unarmed Strike", [rolls(5)]);
        await table.goesOn();
      });
    });

    it("counts the mover's cover, and a roll that equals its Armor Class misses", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, await createsFighter(table));
        await table.act(isMove, [walksAway([], { cover: "half" })]);
        const missed = await takesWith(table, surface, "Greatclub", [
          rolls(ARMOR_CLASS),
        ]);
        expect(missed.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(missed, CHARACTER)).toBe(11);
        expect(reactionIsAvailable(missed, OGRE)).toBe(false);
        await table.goesOn();
      });
    });

    it("names nobody after Disengage, and the tools say that the answer is []", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, await createsFighter(table));
        await table.act(
          ({ label, summary }) => `${label} ${summary}`.includes("Disengage"),
          [],
        );
        const questions: Json[] = [];
        const nobody = walks(questions, () => []);
        if (surface === "chatgpt") {
          const [ready] = (await table.acts()).find(isMove)?.readyCalls ?? [];
          if (ready === undefined) throw new Error("Move has no call.");
          const asked = await table.played(ready.tool, ready.arguments);
          const { json } = await table.call("read_battle_state", {});
          expect(
            Schema.decodeUnknownSync(MovementGuidanceSchema)(
              json,
            ).chatGptBattleOperations.movementInputs[0].instructions.join(" "),
          ).toContain(EMPTY_AFTER_DISENGAGE);
          await table.settle(asked, [nobody]);
        } else {
          expect(OPPORTUNITY_ATTACK_REACH_INSTRUCTION).toContain(
            EMPTY_AFTER_DISENGAGE,
          );
          await table.act(isMove, [nobody]);
        }
        expect(questions).toHaveLength(1);
        expect(questions[0]).not.toHaveProperty("opportunityAttackReactors");
        await table.goesOn();
      });
    });

    it("refuses a distance out of reach, and the creature may let its attack pass", async () => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, await createsFighter(table));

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
          ...walksAway([], { distanceFeet })(hole),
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
        expect(
          offered.operation.result.envelope.frontier.decisionHole,
        ).toMatchObject({
          trigger: "opportunityAttack",
          eligibleResponders: [OGRE],
        });
        const passed = await letsPass(table, surface, offered, OGRE);
        expect(passed.operation.result.envelope.frontier.kind).toBe("acts");
        expect(hitPointsOf(passed, CHARACTER)).toBe(11);
        expect(reactionIsAvailable(passed, OGRE)).toBe(true);

        await table.goesOn();
      });
    });
  },
);
