// A host that plays a battle in which creatures react to damage, through an MCP
// client on either surface, and the answers of its table.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  battleId,
  combatantId,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { EQUIPMENT_PURCHASE_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import {
  classChoice,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterWeaponAttackForUnit,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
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

export const SURFACES = ["regular", "chatgpt"] as const;
type Surface = (typeof SURFACES)[number];
export type Json = Readonly<Record<string, unknown>>;

const LOCAL_HOST = { tag: "localProcess" } as const;
export const BARBARIAN = "barbarian";
export const OGRE = "ogre";
export const SATYR = "satyr";
export const FIGHTER = "fighter";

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
              reactionAvailable: Schema.Boolean,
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
export type Answer = (hole: Json) => Json | undefined;

const TakesReactionSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({ choice: Schema.Struct({ kind: Schema.String }) }),
  }),
});

/** A battle, and the saved sheets its characters return to when it ends. */
type Battle = {
  readonly session: BattleRuntimeSession;
  readonly sheets: readonly CharacterSheet[];
};

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

const battleOf = (
  input: Parameters<typeof battleSessionFromSheets>[0],
): Battle => ({
  session: battleSessionFromSheets(input),
  sheets: input.characters.flatMap(({ sheet }) =>
    hasCreationHistory(sheet) ? [sheet] : [],
  ),
});

/** A host that plays one battle through an MCP client. */
export class Table {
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
    { session, sheets }: Battle,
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
        ({ sessionStore }) => {
          for (const sheet of sheets) {
            const { battleId } = session.state;
            sessionStore.characters.set({ tag: "inBattle", sheet, battleId });
          }
          return sessionStore.storeActiveBattle(session);
        },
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
      throw new Error(
        `Not among ${acts.map(({ summary }) => summary).join("; ")}`,
      );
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
        choice:
          kind === "castTriggeredReactionSpell"
            ? { kind, procedureRef: selection.procedureRef, fills: [] }
            : { kind, selection, fills: [] },
      },
    };
    const ready = offered.chatGptBattleOperations?.readyCalls?.find((call) =>
      Schema.is(TakesReactionSchema)(call.arguments)
        ? call.arguments.fill.value.choice.kind === command
        : false,
    );
    return this.settle(
      this.#surface === "chatgpt"
        ? await this.played(ready?.tool ?? "attack", ready?.arguments ?? {})
        : await this.answer(replaySubject, fill),
      answers,
    );
  }

  async endTurn(): Promise<void> {
    await this.act(({ label }) => label === "End Turn", []);
  }

  /** The table can go on: this turn ends, and then the battle does. */
  async goesOn(): Promise<void> {
    await this.endTurn();
    const { refused, text } = await this.call("end_battle", {});
    if (refused) throw new Error(`end_battle: ${text}`);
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
export const attacksFrom =
  (
    targetId: string,
    place: number | { readonly distanceFeet: number; readonly cover: string },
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
          ...(typeof place === "number" ? { distanceFeet: place } : place),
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
export function reportsAsAsked(hole: Json): readonly Json[] {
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
export const castsAt =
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

/** The target fails the save, with Advantage where the question lists it. */
export const failsSave =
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
                d20TestRoll: hasAdvantage(hole, targetId)
                  ? {
                      tag: "multiple",
                      first: 2,
                      second: 2,
                      rollMode: "advantage",
                    }
                  : { tag: "single", naturalD20: 2 },
              },
            ],
          },
        }
      : undefined;

const hasAdvantage = (hole: Json, targetId: string): boolean =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      targetRollModes: Schema.Array(
        Schema.Struct({ targetId: Schema.String, rollMode: Schema.String }),
      ),
    }),
  )(hole).targetRollModes.some(
    (mode) => mode.targetId === targetId && mode.rollMode === "advantage",
  );

export const hits: Answer = (hole) =>
  hole.kind === "attackRoll" ? { value: rolled(hole, 25, 15) } : undefined;

/** The roll, with two equal dice when the question asks for Advantage. */
const rolled = (hole: Json, total: number, face: number): Json => ({
  total,
  d20TestRoll:
    hole.rollMode === "advantage"
      ? { tag: "multiple", first: face, second: face, rollMode: "advantage" }
      : { tag: "single", naturalD20: face },
});

export const misses: Answer = (hole) =>
  hole.kind === "attackRoll" ? { value: rolled(hole, 5, 2) } : undefined;

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});

export const rollsTwos: Answer = (hole) =>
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
export const hitsRecklessly =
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

export const usesBrutalStrike: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" && hole.label === "Use Brutal Strike"
    ? { value: "use" }
    : undefined;

export const choosesHamstringBlow: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  Array.isArray(hole.choices) &&
  hole.choices.includes("hamstring_blow")
    ? { value: "hamstring_blow" }
    : undefined;

export const keepsListedOrder: Answer = (hole) =>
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
export const rollsSpellDamage =
  (...results: readonly number[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice" ? { value: [{ results }] } : undefined;

/** Sculpt Spells protects nobody from the Evoker's area. */
export const protectsNobody: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? { value: { targetIds: [] }, spatialFacts: [] }
    : undefined;

/** Takes no optional use the attack offers. */
export const declines: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" || hole.kind === "triggeredUseDecision"
    ? { value: "decline" }
    : undefined;

const barbarian = (initiative: number, level: 9 | 10 = 10) =>
  characterSheet({
    characterIdText: "character:barbarian",
    combatantId: combatantId(BARBARIAN),
    build: createClassLevelPathBuild(
      barbarianLevelPathScenario,
      unitLibrary,
      level,
    ),
    initiative,
    unitLibrary,
  });

/** A Berserker 10 beside a Satyr, whose turn it is. */
export const berserkerAndSatyr = () =>
  battleOf({
    battleIdText: "battle:pushed",
    characters: [barbarian(1)],
    monsters: [satyr(20)],
  });

const satyr = (initiative: number) =>
  monsterBattleInput(
    combatantId(SATYR),
    initiative,
    srdStatBlock(statBlockId("stat_block_satyr")),
  );

const longswordFighterScenario = {
  ...fighterLevelPathScenario,
  levels: {
    ...fighterLevelPathScenario.levels,
    8: {
      choices: [
        ...fighterLevelPathScenario.levels[8].choices,
        classChoice(
          unitId("class_fighter"),
          EQUIPMENT_PURCHASE_CHOICE_KEY,
        )(["weapon_longsword"]),
      ],
    },
  },
};

/** A Fighter 10 with a Longsword and Tactical Master beside a Berserker 10. */
export const tacticalMasterAndBerserker = () =>
  battleOf({
    battleIdText: "battle:pushed",
    characters: [
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          10,
        ),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });

/**
 * A Barbarian 10 who holds a Pike, which character creation doesn't sell yet,
 * beside a Satyr. It has no sheet to return to, so its battle can't end.
 */
export function pikeBarbarianAndSatyr(): Battle {
  const retaliation = unitLibrary.requireUnit(unitId("barbarian_retaliation"));
  return {
    sheets: [],
    session: startBattleSessionRight({
      battleId: battleId("battle:pushed"),
      combatants: [
        statBlockCreatureInit({
          combatantId: combatantId(SATYR),
          statBlock: srdStatBlock(statBlockId("stat_block_satyr")),
          initiative: 20,
        }),
        characterSeed({
          combatantId: combatantId(BARBARIAN),
          displayName: "Berserker",
          initiative: 1,
          currentHp: 60,
          maxHp: 60,
          attack: testCharacterWeaponAttackForUnit(unitId("weapon_pike")),
          classLevels: [{ className: "barbarian", level: 10 }],
          unitFeatures: [
            characterBattleFeatureInitForTest(retaliation, [
              { className: "barbarian", level: classLevel(10) },
            ]),
          ],
          characterUnitRefs: [supportedBattleUnitRef(retaliation)],
        }),
      ],
    }),
  };
}

export function berserkerAndOgre(
  first: "barbarian" | "ogre",
  level: 9 | 10 = 10,
) {
  return battleOf({
    battleIdText: "battle:retaliation",
    characters: [barbarian(first === "barbarian" ? 20 : 1, level)],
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
export const noting =
  (questions: Json[]): Answer =>
  (hole) => {
    questions.push(hole);
    return undefined;
  };

export const casts =
  (spell: string) =>
  ({ label, summary }: typeof ActSchema.Type): boolean =>
    `${label} ${summary}`.includes(spell);

/** Whether the creature still has its Reaction. */
export const reactionIsAvailable = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.reactionAvailable;

export const offeredCommands = (played: Played): readonly unknown[] =>
  (played.operation.result.envelope.frontier.choices ?? []).map(
    ({ choice }) => choice?.subject?.command,
  );

export const CASTER = "caster";
export const WARLOCK = "warlock";

/** Thunderwave catches the Barbarian and pushes it 10 feet away. */
export const THUNDERWAVE_AREA = {
  kind: "selfOriginCubePushArea",
  originAnchorId: CASTER,
  affectedTargetIds: [BARBARIAN],
  creaturePushes: [
    {
      targetId: BARBARIAN,
      disposition: {
        kind: "pushed",
        distanceFeet: 10,
        destinationId: "ten-feet-away",
        provokesOpportunityAttacks: false,
      },
    },
  ],
  unsecuredObjectPushes: [],
  audibleBoom: { sound: "thunderous boom", audibleRadiusFeet: 300 },
};

export const FIREBALL_AREA = {
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: BARBARIAN },
  affectedTargetIds: [BARBARIAN],
  objectIgnitionFacts: [],
};

/** A caster of Hellish Rebuke with an unspent slot, on an Ogre's turn. */
export const hellishRebukeBattle = (): Battle => ({
  sheets: [],
  session: spellBattle({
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
  }),
});

/** A Berserker 10 beside a spellcaster 9, whose turn it is. */
export function berserkerAndCaster(
  scenario: typeof bardLevelPathScenario | typeof wizardLevelPathScenario,
) {
  return battleOf({
    battleIdText: "battle:retaliation-spells",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(scenario, unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });
}

/** How the ogre attacks with its Greatclub, on its own turn or as a Reaction. */
const greatclubSelection = () =>
  attackExecutionSelectionForSubjectForTest(
    attackSubject(
      berserkerAndOgre("ogre").session,
      combatantId(OGRE),
      "Greatclub",
    ),
  );

/** Walks 10 feet out of the creature's reach, which its Greatclub can answer. */
export const walksAwayFrom =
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
