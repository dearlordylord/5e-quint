import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { combatantId, type BattleRuntimeSession } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { attackExecutionSelectionForSubjectForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  attackSubject,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

const SURFACES = ["regular", "chatgpt"] as const;
type Surface = (typeof SURFACES)[number];
type Json = Readonly<Record<string, unknown>>;

const LOCAL_HOST = { tag: "localProcess" } as const;
const BARBARIAN = "barbarian";
const OGRE = "ogre";

const JsonSchema = Schema.Record(Schema.String, Schema.Unknown);
const ReadyCallSchema = Schema.Struct({
  tool: Schema.String,
  arguments: JsonSchema,
});
const ActSchema = Schema.Struct({
  label: Schema.String,
  summary: Schema.String,
  subject: Schema.optionalKey(JsonSchema),
  initialHoles: Schema.optionalKey(Schema.Array(JsonSchema)),
  readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
});
const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          acts: Schema.optionalKey(Schema.Array(ActSchema)),
          replaySubject: Schema.optionalKey(JsonSchema),
          holes: Schema.optionalKey(Schema.Array(JsonSchema)),
          decisionHole: Schema.optionalKey(
            Schema.Struct({
              holeId: Schema.String,
              trigger: Schema.String,
              eligibleResponders: Schema.Array(Schema.String),
            }),
          ),
          choices: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                choice: Schema.optionalKey(
                  Schema.Struct({ subject: Schema.optionalKey(JsonSchema) }),
                ),
              }),
            ),
          ),
        }),
        checkpoint: Schema.Struct({
          currentActorId: Schema.String,
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              hp: Schema.Number,
              movement: Schema.Struct({ speedFeet: Schema.Number }),
            }),
          ),
        }),
      }),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.optionalKey(Schema.Array(ActSchema)),
      readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
    }),
  ),
});
type Played = typeof PlayedSchema.Type;
/** What the table answers to a question, or nothing if it isn't asked that. */
type Answer = (hole: Json) => Json | undefined;

/** A host that plays one battle through an MCP client. */
class Table {
  readonly #surface: Surface;
  readonly #client: Client;
  #playSessionId = "";
  /** What a regular host is playing, which it names with each answer. */
  #subject: Json | undefined;

  private constructor(surface: Surface, client: Client) {
    this.#surface = surface;
    this.#client = client;
  }

  static async play(
    surface: Surface,
    session: BattleRuntimeSession,
    game: (table: Table) => Promise<void>,
  ): Promise<void> {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const host = createDndMcpProtocolServer(
      createMcpApplicationServices(),
      undefined,
      { toolSurface: surface, requestIdentity: LOCAL_HOST },
    );
    const client = new Client({ name: "retaliation", version: "0.1.0" });
    await host.server.connect(serverTransport);
    await client.connect(clientTransport);
    const table = new Table(surface, client);
    try {
      const { json } = await table.call("create_play_session", {});
      table.#playSessionId = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(json).playSessionId;
      const dealt = await host.playSessions.run(
        Schema.decodeUnknownSync(PlaySessionIdSchema)(table.#playSessionId),
        LOCAL_HOST,
        (root) => root.sessionStore.storeActiveBattle(session),
      );
      expect(Result.isSuccess(dealt)).toBe(true);
      await game(table);
    } finally {
      await client.close();
      await host.server.close();
    }
  }

  async call(name: string, args: Json) {
    const result = Schema.decodeUnknownSync(
      Schema.Struct({
        isError: Schema.optionalKey(Schema.Boolean),
        content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
      }),
    )(
      await this.#client.callTool({
        name,
        arguments:
          this.#playSessionId === ""
            ? args
            : { playSessionId: this.#playSessionId, ...args },
      }),
    );
    const [{ text }] = result.content;
    const json: unknown = JSON.parse(text);
    return { refused: result.isError === true, text, json };
  }

  async played(name: string, args: Json): Promise<Played> {
    const { refused, text, json } = await this.call(name, args);
    if (refused) throw new Error(`${name}: ${text}`);
    return Schema.decodeUnknownSync(PlayedSchema)(json);
  }

  async acts() {
    const played = await this.played("discover_battle_acts", {});
    return (
      played.chatGptBattleOperations?.acts ??
      played.operation.result.envelope.frontier.acts ??
      []
    );
  }

  /** Sends an answer to an open question as this surface does. */
  answer(replaySubject: Json | undefined, fill: Json) {
    const subject = replaySubject ?? this.#subject;
    this.#subject = subject;
    return this.#surface === "chatgpt"
      ? this.played("provide_battle_input", { fill })
      : this.played("fill_battle_hole", { subject, fill });
  }

  /**
   * Takes the act and answers what it asks, until it is resolved or a Reaction
   * is offered.
   */
  async act(
    match: (act: typeof ActSchema.Type) => boolean,
    answers: readonly Answer[],
  ): Promise<Played> {
    const acts = await this.acts();
    const act = acts.find(match);
    if (act === undefined) {
      throw new Error(`Not among ${acts.map(({ label }) => label).join("; ")}`);
    }
    const [ready] = act.readyCalls ?? [];
    if (this.#surface === "chatgpt") {
      if (ready === undefined) throw new Error(`${act.label} has no call.`);
      return this.settle(
        await this.played(ready.tool, ready.arguments),
        answers,
      );
    }
    this.#subject = act.subject;
    const { subject, initialHoles = [] } = act;
    return this.settle(
      initialHoles.length === 0
        ? await this.played("resolve_battle_act", { subject })
        : await this.answer(subject, answered(initialHoles, answers)),
      answers,
    );
  }

  async settle(started: Played, answers: readonly Answer[]): Promise<Played> {
    let played = started;
    for (;;) {
      const { envelope, result } = played.operation.result;
      const { frontier } = envelope;
      if (result?.tag === "invalid") throw new Error(JSON.stringify(result));
      if (frontier.kind !== "holes") return played;
      played = await this.answer(
        frontier.replaySubject,
        answered(frontier.holes ?? [], answers),
      );
    }
  }

  /** Takes the first Reaction of this kind that is offered. */
  async react(
    offered: Played,
    command: string,
    answers: readonly Answer[],
  ): Promise<Played> {
    const { decisionHole, choices, replaySubject } =
      offered.operation.result.envelope.frontier;
    const subject = choices
      ?.map(({ choice }) => choice?.subject)
      .find((candidate) => candidate?.command === command);
    if (decisionHole === undefined || subject === undefined) {
      throw new Error(`${command} isn't offered.`);
    }
    const {
      tag: _tag,
      actorId: _actorId,
      reactorId,
      targetId: _targetId,
      distanceFeet: _distanceFeet,
      command: kind,
      ...selection
    } = subject;
    const fill = {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: reactorId,
        choice: { kind, selection, fills: [] },
      },
    };
    const ready = offered.chatGptBattleOperations?.readyCalls?.find(
      ({ tool }) => tool === "attack",
    );
    return this.settle(
      this.#surface === "chatgpt"
        ? await this.played("attack", ready?.arguments ?? { fill })
        : await this.answer(replaySubject, fill),
      answers,
    );
  }

  async endTurn(): Promise<void> {
    await this.act(({ label }) => label === "End Turn", []);
  }
}

function answered(holes: readonly Json[], answers: readonly Answer[]): Json {
  for (const hole of holes) {
    for (const answer of answers) {
      const fill = answer(hole);
      if (fill !== undefined) {
        return { kind: hole.kind, holeId: hole.holeId, ...fill };
      }
    }
  }
  throw new Error(`Nobody answers ${JSON.stringify(holes)}`);
}

const AttackTargetHoleSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: JsonSchema,
    targetConstraint: Schema.Struct({ kind: Schema.String }),
  }),
});

/** Names the attack's target and answers the facts its question asks for. */
const attacksFrom =
  (
    targetId: string,
    distanceFeet: number,
    reports: (hole: Json) => readonly Json[] = () => [],
  ): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice" || hole.attack === undefined)
      return undefined;
    const { attack } = Schema.decodeUnknownSync(AttackTargetHoleSchema)(hole);
    return {
      value: targetId,
      spatialFacts: [
        {
          kind: "attackTargetDistance",
          actorId: attack.actorId,
          targetId,
          distanceFeet,
          ...attack.selection,
        },
        ...(attack.targetConstraint.kind === "rangedRange"
          ? [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: attack.actorId,
                procedureRef: attack.selection.procedureRef,
                enemies: [],
              },
            ]
          : []),
        ...reports(hole),
      ],
    };
  };

const ReactionRequestsSchema = Schema.Struct({
  damageTakenReactionRequests: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.String,
      reactorId: Schema.String,
      damageSourceId: Schema.String,
      sourceProcedureRef: Schema.String,
      rangeFeet: Schema.Number,
      requiresVisibleSource: Schema.Boolean,
    }),
  ),
});

/** Reports every damage source the question asks about as near and seen. */
function reportsAsAsked(hole: Json): readonly Json[] {
  return Schema.decodeUnknownSync(ReactionRequestsSchema)(
    hole,
  ).damageTakenReactionRequests.map(
    ({ requiresVisibleSource: _asked, ...fact }) => ({
      ...fact,
      reactorCanSeeSource: true,
    }),
  );
}

/** Chooses a spell's target within its range, and reports what `reports` says. */
const castsAt =
  (targetId: string, reports: (hole: Json) => readonly Json[]): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice" || hole.attack !== undefined)
      return undefined;
    const { casterId, sourceProcedureRef } = Schema.decodeUnknownSync(
      Schema.Struct({
        spellTargetSpatialFactRequest: Schema.Struct({
          casterId: Schema.String,
          sourceProcedureRef: Schema.String,
        }),
      }),
    )(hole).spellTargetSpatialFactRequest;
    return {
      value: targetId,
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
        ...reports(hole),
      ],
    };
  };

/**
 * The target fails the save. An area's Dexterity save has Advantage from the
 * Barbarian's Danger Sense.
 */
const failsSave =
  (targetId: string, area?: Json): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            ...(area === undefined ? {} : { area }),
            outcomes: [
              {
                targetId,
                succeeded: false,
                d20TestRoll:
                  area === undefined
                    ? { tag: "single", naturalD20: 2 }
                    : {
                        tag: "multiple",
                        first: 2,
                        second: 2,
                        rollMode: "advantage",
                      },
              },
            ],
          },
        }
      : undefined;

const hits: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 25, d20TestRoll: { tag: "single", naturalD20: 15 } } }
    : undefined;

/** Misses, with two equal dice when the question asks for Advantage. */
const misses: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? {
        value: {
          total: 5,
          d20TestRoll:
            hole.rollMode === "advantage"
              ? { tag: "multiple", first: 2, second: 2, rollMode: "advantage" }
              : { tag: "single", naturalD20: 2 },
        },
      }
    : undefined;

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});

const rollsTwos: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? {
        value: Schema.decodeUnknownSync(DiceSchema)(hole).damageDice.groups.map(
          ({ dice }) => ({
            results: Array<number>(dice).fill(2),
          }),
        ),
      }
    : undefined;

const RecklessRollHoleSchema = Schema.Struct({
  ongoingFeatureActivations: Schema.NonEmptyArray(
    Schema.Struct({ procedureRef: Schema.String }),
  ),
});

/** Hits with Reckless Attack, which the roll's question has to offer. */
const hitsRecklessly =
  (rollMode: "advantage" | "normal"): Answer =>
  (hole) => {
    if (hole.kind !== "attackRoll") return undefined;
    const [{ procedureRef }] = Schema.decodeUnknownSync(RecklessRollHoleSchema)(
      hole,
    ).ongoingFeatureActivations;
    return {
      value: {
        total: 25,
        d20TestRoll:
          rollMode === "advantage"
            ? { tag: "multiple", first: 15, second: 15, rollMode }
            : { tag: "single", naturalD20: 15 },
        activatedOngoingFeatureProcedureRef: procedureRef,
      },
    };
  };

const usesBrutalStrike: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" && hole.label === "Use Brutal Strike"
    ? { value: "use" }
    : undefined;

const choosesHamstringBlow: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  Array.isArray(hole.choices) &&
  hole.choices.includes("hamstring_blow")
    ? { value: "hamstring_blow" }
    : undefined;

const keepsListedOrder: Answer = (hole) =>
  hole.kind === "simultaneousEffectOrder"
    ? {
        value: {
          effects: Schema.decodeUnknownSync(
            Schema.Struct({
              effects: Schema.Array(
                Schema.Struct({
                  kind: Schema.String,
                  useRef: Schema.optionalKey(Schema.String),
                }),
              ),
            }),
          )(hole).effects,
        },
      }
    : undefined;

/** Rolls a spell's damage, whose question asks for no dice groups. */
const rollsSpellDamage =
  (...results: readonly number[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice" ? { value: [{ results }] } : undefined;

/** Sculpt Spells protects nobody from the Evoker's area. */
const protectsNobody: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? { value: { targetIds: [] }, spatialFacts: [] }
    : undefined;

/** Takes no optional use the attack offers. */
const declines: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" || hole.kind === "triggeredUseDecision"
    ? { value: "decline" }
    : undefined;

function berserkerAndOgre(first: "barbarian" | "ogre", level: 9 | 10 = 10) {
  return battleSessionFromSheets({
    battleIdText: "battle:retaliation",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: combatantId(BARBARIAN),
        build: createClassLevelPathBuild(
          barbarianLevelPathScenario,
          unitLibrary,
          level,
        ),
        initiative: first === "barbarian" ? 20 : 1,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

/** The questions of these answers' game, for what an attack offered. */
const noting =
  (questions: Json[]): Answer =>
  (hole) => {
    questions.push(hole);
    return undefined;
  };

const casts =
  (spell: string) =>
  ({ label, summary }: typeof ActSchema.Type): boolean =>
    `${label} ${summary}`.includes(spell);

const offeredCommands = (played: Played): readonly unknown[] =>
  (played.operation.result.envelope.frontier.choices ?? []).map(
    ({ choice }) => choice?.subject?.command,
  );

const CASTER = "caster";
const WARLOCK = "warlock";

const FIREBALL_AREA = {
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: BARBARIAN },
  affectedTargetIds: [BARBARIAN],
  objectIgnitionFacts: [],
};

/** A caster of Hellish Rebuke with an unspent slot, on an Ogre's turn. */
const hellishRebukeBattle = () =>
  spellBattle({
    casterId: combatantId(WARLOCK),
    preparedSpells: [spellRecord("hellish_rebuke")],
    casterMaxHp: 30,
    casterHp: 30,
    statBlockTargets: [
      {
        combatantId: combatantId(OGRE),
        statBlock: srdStatBlock(statBlockId("stat_block_ogre")),
        initiative: 30,
      },
    ],
  });

/** A Berserker 10 beside a spellcaster 9, whose turn it is. */
function berserkerAndCaster(
  scenario: typeof bardLevelPathScenario | typeof wizardLevelPathScenario,
) {
  return battleSessionFromSheets({
    battleIdText: "battle:retaliation-spells",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(scenario, unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: combatantId(BARBARIAN),
        build: createClassLevelPathBuild(
          barbarianLevelPathScenario,
          unitLibrary,
          10,
        ),
        initiative: 1,
        unitLibrary,
      }),
    ],
    monsters: [],
  });
}

/** How the ogre attacks with its Greatclub, on its own turn or as a Reaction. */
const greatclubSelection = () =>
  attackExecutionSelectionForSubjectForTest(
    attackSubject(berserkerAndOgre("ogre"), combatantId(OGRE), "Greatclub"),
  );

/** Walks 10 feet out of the creature's reach, which its Greatclub can answer. */
const walksAwayFrom =
  (reactorId: string): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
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
            provokedOpportunityAttacks: [
              { reactorId, distanceFeet: 5, ...greatclubSelection() },
            ],
          },
        }
      : undefined;

// .references/srd-5.2.1/classes.md:365 (Retaliation): "When you take damage
// from a creature that is within 5 feet of you, you can take a Reaction to make
// one melee attack against that creature, using a weapon or an Unarmed Strike."
describe.each(SURFACES)("Retaliation on the %s surface", (surface) => {
  const ogreAttacks = (table: Table, weapon: string, distanceFeet: number) =>
    table.act(
      ({ summary }) => summary.includes(weapon),
      [attacksFrom(BARBARIAN, distanceFeet), hits, rollsTwos, declines],
    );

  it("is offered after a hit the table reports from 5 feet, and strikes back", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const offered = await ogreAttacks(table, "with Greatclub", 5);
      expect(offeredCommands(offered)).toContain("retaliationAttack");
      const struck = await table.react(offered, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const [before, after] = [offered, struck].map(
        (played) =>
          played.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId: id }) => id === OGRE,
          )?.hp,
      );
      expect(Number(after)).toBeLessThan(Number(before));
    });
  });

  it("is not offered after a hit the table reports from 10 feet", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const thrown = await ogreAttacks(
        table,
        "with Javelin as a ranged attack",
        10,
      );
      expect(offeredCommands(thrown)).toEqual([]);
      expect(thrown.operation.result.result).toEqual({ tag: "resolved" });
    });
  });

  it("is not offered to a Barbarian 9", async () => {
    await Table.play(surface, berserkerAndOgre("ogre", 9), async (table) => {
      expect(
        offeredCommands(await ogreAttacks(table, "with Greatclub", 5)),
      ).toEqual([]);
    });
  });

  it("is offered after an Opportunity Attack hits the Barbarian", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      expect(offeredCommands(provoked)).toContain("opportunityAttack");
      const hit = await table.react(provoked, "opportunityAttack", [
        attacksFrom(BARBARIAN, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(offeredCommands(hit)).toContain("retaliationAttack");
    });
  });

  // .references/srd-5.2.1/classes.md:274 (Reckless Attack): "When you make your
  // first attack roll on your turn, you can decide to attack recklessly."
  // classes.md:308 (Brutal Strike): "If you use Reckless Attack, you can forgo
  // any Advantage on one Strength-based attack roll of your choice on your turn."
  it("takes Reckless Attack and Brutal Strike on the Barbarian's own turn", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      const hit = await table.react(provoked, "opportunityAttack", [
        attacksFrom(BARBARIAN, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const retaliated = await table.react(hit, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        usesBrutalStrike,
        hitsRecklessly("normal"),
        keepsListedOrder,
        choosesHamstringBlow,
        rollsTwos,
        declines,
      ]);
      expect(retaliated.operation.result.result?.tag).toBe("resolved");
      const speeds =
        retaliated.operation.result.envelope.checkpoint.combatants.map(
          ({ combatantId: id, movement }) => [id, movement.speedFeet],
        );
      expect(speeds).toContainEqual([OGRE, 25]);

      // Reckless Attack lasts, and Brutal Strike's one roll of the turn is used.
      const questions: Json[] = [];
      await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [noting(questions), attacksFrom(OGRE, 5), misses, declines],
      );
      expect(questions).toContainEqual(
        expect.objectContaining({ kind: "attackRoll", rollMode: "advantage" }),
      );
      expect(questions.map(({ label }) => label)).not.toContain(
        "Use Brutal Strike",
      );
    });
  });

  it("leaves no Reckless Attack for the turn's later attacks when that first roll went without it", async () => {
    await Table.play(surface, berserkerAndOgre("barbarian"), async (table) => {
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAwayFrom(OGRE)],
      );
      const plainly = [attacksFrom(BARBARIAN, 5), hits, rollsTwos, declines];
      const hit = await table.react(provoked, "opportunityAttack", plainly);
      await table.react(hit, "retaliationAttack", [
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      const questions: Json[] = [];
      await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        [noting(questions), attacksFrom(OGRE, 5), misses, declines],
      );
      const roll = questions.find(({ kind }) => kind === "attackRoll");
      expect(roll).not.toHaveProperty("ongoingFeatureActivations");
      expect(roll).not.toHaveProperty("rollMode");
    });
  });

  it("does not take Reckless Attack off the Barbarian's turn", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const offered = await ogreAttacks(table, "with Greatclub", 5);
      const questions: Json[] = [];
      await table.react(offered, "retaliationAttack", [
        noting(questions),
        attacksFrom(OGRE, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(questions.map(({ label }) => label)).not.toContain(
        "Use Brutal Strike",
      );
      const roll = questions.find(({ kind }) => kind === "attackRoll");
      expect(roll).not.toHaveProperty("ongoingFeatureActivations");
    });
  });

  it.each([
    ["is offered", "near", reportsAsAsked, ["retaliationAttack"]],
    ["is not offered", "nowhere near", () => [], []],
  ] as const)(
    "%s after Vicious Mockery from a caster the table reports %s",
    async (_offer, _where, reports, commands) => {
      const battle = berserkerAndCaster(bardLevelPathScenario);
      await Table.play(surface, battle, async (table) => {
        const mocked = await table.act(casts("Vicious Mockery"), [
          castsAt(BARBARIAN, reports),
          failsSave(BARBARIAN),
          rollsSpellDamage(2, 2),
        ]);
        expect([...new Set(offeredCommands(mocked))]).toEqual(commands);
      });
    },
  );

  it("is offered after a Fireball when the table answers the area question", async () => {
    const battle = berserkerAndCaster(wizardLevelPathScenario);
    await Table.play(surface, battle, async (table) => {
      const burns: Answer = (hole) => {
        const answer = failsSave(BARBARIAN, FIREBALL_AREA)(hole);
        return answer && { ...answer, spatialFacts: reportsAsAsked(hole) };
      };
      const offered = await table.act(casts("Fireball"), [
        protectsNobody,
        burns,
        rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
      ]);
      expect(offeredCommands(offered)).toContain("retaliationAttack");
    });
  });

  it("refuses a source within 5 feet that the attack reports 10 feet away, and stays open", async () => {
    await Table.play(surface, berserkerAndOgre("ogre"), async (table) => {
      const near = (hole: Json): readonly Json[] => [
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: BARBARIAN,
          damageSourceId: OGRE,
          sourceProcedureRef: Schema.decodeUnknownSync(
            Schema.Struct({
              attack: Schema.Struct({
                selection: Schema.Struct({ procedureRef: Schema.String }),
              }),
            }),
          )(hole).attack.selection.procedureRef,
          rangeFeet: 5,
          reactorCanSeeSource: true,
        },
      ];
      const throwsFromTenFeet = (reports: (hole: Json) => readonly Json[]) => [
        attacksFrom(BARBARIAN, 10, reports),
        hits,
        rollsTwos,
        declines,
      ];
      await expect(
        table.act(
          ({ summary }) => summary.includes("with Javelin as a ranged attack"),
          throwsFromTenFeet(near),
        ),
      ).rejects.toThrow(
        "ogre is reported 10 feet from barbarian, so it can't be within 5 feet",
      );
      const thrown = await table.settle(
        await table.played("read_battle_state", {}),
        throwsFromTenFeet(() => []),
      );
      expect(thrown.operation.result.result?.tag).toBe("resolved");
    });
  });
});

// .references/srd-5.2.1/spells.md (Hellish Rebuke): a Reaction "which you take in
// response to taking damage from a creature that you can see within 60 feet of
// yourself". An attack's distance doesn't say whether the caster sees it.
describe.each(SURFACES)("Hellish Rebuke on the %s surface", (surface) => {
  const ogreHits = async (
    table: Table,
    reports: (hole: Json) => readonly Json[],
  ) =>
    table.act(
      ({ summary }) => summary.includes("with Greatclub"),
      [attacksFrom(WARLOCK, 5, reports), hits, rollsTwos, declines],
    );

  it("is offered after an attack whose question asked for sight of the attacker", async () => {
    await Table.play(surface, hellishRebukeBattle(), async (table) => {
      const offered = await ogreHits(table, reportsAsAsked);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    });
  });

  it("is not offered when the table says nothing", async () => {
    await Table.play(surface, hellishRebukeBattle(), async (table) => {
      expect(offeredCommands(await ogreHits(table, () => []))).toEqual([]);
    });
  });
});
