import { asSent, shownId } from "../shown-question.test-support.ts";
import {
  expectToolContext,
  captureToolList,
} from "../../test-support/tool-context.ts";
import { classLevel } from "@dnd/shared/types";
import { REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE } from "../../../battle-runtime/src/unit-feature-support.ts";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { CHATGPT_APP_VERSION_STORAGE_LIMIT_BYTES } from "../../test-support/tool-catalog-budget.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result, Schema } from "effect";
import {
  BattleFillSchema,
  BattleHoleSchema,
  BattleSubjectSchema,
  discoverBattleActs,
  battleFrontierInterruptDecisionForState,
} from "@dnd/battle-runtime";
import { describe, expect, it } from "vitest";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { createMcpPlaySessionRoot } from "../composition-root.ts";
import {
  buildAdvertisedToolDefinitions,
  buildCanonicalToolDefinitions,
  buildCanonicalCodecToolDefinitions,
  createDndMcpProtocolServer,
} from "../protocol-server.ts";
import { CHATGPT_TOOL_PLAN } from "./operation-tool-plan.ts";
import {
  CHATGPT_EXECUTION_TOOLS,
  chatGptExecutionToolDefinitions,
} from "./tool-surface.ts";
import {
  battleId,
  characterSeed,
  statBlockCreatureInit,
  startBattleSessionRight,
  fighterAttackSubject,
  attackInitialTargetHole,
  targetFill,
  goblinId,
  battleProcedureExecutionRefForTest,
  battleEffectExecutionRefForTest,
  characterBattleFeatureInitForTest,
  reactionModifierChoice,
  reactionModifierUnitRefWithProfile,
  unitLibrary,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";

import {
  battleMovementInputGuidance,
  chatGptBattleGuidance,
} from "../../test-support/chatgpt-battle-guidance.ts";
import { jsonContentPayload } from "../tool-content.ts";
import { BattleResolutionOutputSchema } from "../battle-tool-output.ts";
import { resolveBattleActInputSchema } from "../battle-tool-input.ts";
import { ChatGptBattleExecutionArgsSchema } from "./battle-execution-schema.ts";
import {
  fighterId,
  findAct,
  readyDeclarationFillForTest,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";

const PlaySessionHandleSchema = Schema.Struct({ playSessionId: Schema.String });
const JsonTextContentSchema = Schema.Tuple([
  Schema.Struct({ type: Schema.Literal("text"), text: Schema.String }),
]);

describe("ChatGPT tool surface", () => {
  it("keeps Battle tools discoverable while rejecting execution without an active Battle", () => {
    const root = createMcpPlaySessionRoot();
    const before = root.sessionStore.snapshot();
    const otherBattle = startBattleSessionRight({
      battleId: battleId("synthetic-other-battle"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const attack = CHATGPT_EXECUTION_TOOLS.attack.handle(root, {
      subject: fighterAttackSubject(otherBattle.state),
    });
    const answer = CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
      fill: asSent(root, {
        kind: "rolledDice",
        holeId: "synthetic-hole",
        value: [{ results: [1] }],
      }),
    });
    expect(JSON.stringify(attack)).toContain("NO_ACTIVE_BATTLE");
    expect(JSON.stringify(answer)).toContain("NO_ACTIVE_BATTLE");
    expect(root.sessionStore.snapshot()).toEqual(before);
  });

  it("requires explicit falling-creature target facts only on the initial report", () => {
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(
        CHATGPT_EXECUTION_TOOLS.report_creature_fall.definition.inputSchema,
        "creature-fall input",
      ),
    );
    const subject = {
      tag: "runtimeCommand",
      command: "creatureFalls",
      actorId: fighterId,
      fallingCreatureId: goblinId,
    } as const;
    const fill = {
      kind: "rolledDice",
      holeId: "synthetic-continuation-roll",
      value: [{ results: [5] }],
    };
    for (const [input, accepted] of [
      [{ subject }, false],
      [{ subject, reactionSpellTargetFacts: [] }, true],
      [{ subject, fill }, false],
      [{ subject, fill, reactionSpellTargetFacts: [] }, false],
    ] as const) {
      const { subject: _subject, ...tableFacts } = input;
      expect(
        validate({ actKey: "act:" + "a".repeat(32), ...tableFacts }).valid,
      ).toBe(accepted);
      expect(
        Result.isSuccess(
          Schema.decodeUnknownResult(ChatGptBattleExecutionArgsSchema, {
            onExcessProperty: "error",
          })(input),
        ),
      ).toBe(accepted);
    }
    const regularValidate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(
        resolveBattleActInputSchema,
        "regular fall-report input",
      ),
    );
    expect(regularValidate({ subject }).valid).toBe(true);
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(ChatGptBattleExecutionArgsSchema)({
          subject: { tag: "action", action: "dodge", actorId: fighterId },
          reactionSpellTargetFacts: [],
        }),
      ),
    ).toBe(false);
    const root = createMcpPlaySessionRoot();
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-fall-facts"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(session))).toBe(
      true,
    );
    const before = root.sessionStore.snapshot();
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.report_creature_fall.handle(root, { subject }),
      ),
    ).toContain("INVALID_ARGUMENTS");
    expect(root.sessionStore.snapshot()).toEqual(before);
    // Neither combatant has a falling-creature mitigation Reaction, so the table can confirm an empty fact list.
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.report_creature_fall.handle(root, {
          subject,
          reactionSpellTargetFacts: [],
        }),
      ),
    ).toMatchObject({ result: { tag: "resolved" } });
  });

  it.each([
    { witness: { kind: "notAloft" }, landings: [] },
    { witness: { kind: "canStopFall", reason: "hovering" }, landings: [] },
    {
      witness: { kind: "cannotStopFall", reactionSpellTargetFacts: [] },
      landings: [
        { kind: "fallDamageLanding", targetId: fighterId, reductionAmount: 0 },
      ],
    },
  ])(
    "offers and resolves the current granted-flight disposition in MCP ($witness.kind)",
    ({ witness, landings }) => {
      const root = createMcpPlaySessionRoot();
      const battle = startBattleSessionRight({
        battleId: battleId("synthetic-chatgpt-granted-flight-end"),
        combatants: [
          characterSeed({ initiative: 20 }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const session = battleRuntimeSessionForTest({
        context: battle.context,
        state: {
          ...battle.state,
          interruptStack: [
            {
              kind: "grantedFlightEndFallCleanup",
              targetId: fighterId,
              endedGrant: {
                kind: "ongoingFeature",
                sourceKey: battleProcedureExecutionRefForTest(
                  "synthetic-ended-flight",
                ),
              },
            },
          ],
        },
      });
      expect(
        Result.isSuccess(root.sessionStore.storeActiveBattle(session)),
      ).toBe(true);
      expect(chatGptBattleGuidance(root)).toMatchObject({
        kind: "acts",
        acts: [{ readyCalls: [{ tool: "resolve_granted_flight_end" }] }],
      });
      expect(
        jsonContentPayload(
          CHATGPT_EXECUTION_TOOLS.report_creature_fall.handle(root, {
            subject: {
              tag: "runtimeCommand",
              command: "creatureFalls",
              actorId: fighterId,
              fallingCreatureId: fighterId,
            },
            reactionSpellTargetFacts: [],
          }),
        ),
      ).toMatchObject({ result: { tag: "invalid", reason: "staleSubject" } });
      const [act] = discoverBattleActs(session);
      const hole = act?.initialHoles[0];
      if (act === undefined || hole?.kind !== "grantedFlightEndDisposition") {
        throw new Error("Expected the current granted-flight disposition.");
      }
      expect(discoverBattleActs(session)).toHaveLength(1);
      expect(
        jsonContentPayload(
          CHATGPT_EXECUTION_TOOLS.resolve_granted_flight_end.handle(root, {
            subject: act.subject,
          }),
        ),
      ).toMatchObject({ result: { tag: "needsHoles" } });
      expect(
        jsonContentPayload(
          CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
            fill: asSent(root, {
              kind: hole.kind,
              holeId: shownId(root, hole.holeId),
              value: witness,
            }),
          }),
        ),
      ).toMatchObject({ result: { tag: "resolved" } });
      const current = root.sessionStore.battleState;
      if (current.tag !== "activeBattle")
        throw new Error("Expected the active battle.");
      expect(current.session.state.interruptStack).toEqual(landings);
    },
  );

  it("finishes a granted-flight fall after the Monk takes Slow Fall", () => {
    const root = createMcpPlaySessionRoot();
    const slowFall = unitLibrary.requireUnit("monk_slow_fall");
    const levels = [{ className: "monk", level: classLevel(5) }] as const;
    const started = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-slow-fall-landing"),
      combatants: [
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 20,
          attack: null,
          classLevels: levels,
          unitFeatures: [characterBattleFeatureInitForTest(slowFall, levels)],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              slowFall.id,
              REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
            ),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const session = battleRuntimeSessionForTest({
      context: started.context,
      state: {
        ...started.state,
        interruptStack: [
          {
            kind: "grantedFlightEndFallCleanup",
            targetId: fighterId,
            endedGrant: {
              kind: "ongoingFeature",
              sourceKey: battleProcedureExecutionRefForTest(
                "synthetic-ended-monk-flight",
              ),
            },
          },
        ],
      },
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(session))).toBe(
      true,
    );
    const [flight] = discoverBattleActs(session);
    const flightHole = flight?.initialHoles[0];
    if (
      flight === undefined ||
      flightHole?.kind !== "grantedFlightEndDisposition"
    ) {
      throw new Error("Expected the granted-flight disposition.");
    }
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.resolve_granted_flight_end.handle(root, {
          subject: flight.subject,
        }),
      ),
    ).toMatchObject({ result: { tag: "needsHoles" } });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, {
            kind: flightHole.kind,
            holeId: shownId(root, flightHole.holeId),
            value: { kind: "cannotStopFall", reactionSpellTargetFacts: [] },
          }),
        }),
      ),
    ).toMatchObject({ result: { tag: "needsHoles" } });
    const during = root.sessionStore.battleState;
    if (during.tag !== "activeBattle")
      throw new Error("Expected the active battle.");
    const frontier = battleFrontierInterruptDecisionForState(
      during.session.state,
    );
    if (frontier === null) throw new Error("Expected the Slow Fall Reaction.");
    const choice = reactionModifierChoice(
      frontier.choices,
      slowFall.id,
      "fallDamageReduction",
    );
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.reduce_fall_damage.handle(root, {
          fill: asSent(root, {
            kind: "interruptDecision",
            holeId: shownId(root, frontier.decisionHole.holeId),
            value: {
              kind: "resolve",
              responderId: fighterId,
              choice: {
                kind: "reactionRollOrDamageReduction",
                procedureRef: choice.modifier.procedureRef,
                modifierKind: "fallDamageReduction",
                fills: [],
              },
            },
          }),
        }),
      ),
    ).toMatchObject({ result: { tag: "resolved" } });
    const after = root.sessionStore.battleState;
    if (after.tag !== "activeBattle")
      throw new Error("Expected the active battle.");
    expect(chatGptBattleGuidance(root)).toMatchObject({
      kind: "acts",
      acts: [{ readyCalls: [{ tool: "resolve_fall_damage_landing" }] }],
    });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.report_creature_fall.handle(root, {
          subject: {
            tag: "runtimeCommand",
            command: "creatureFalls",
            actorId: fighterId,
            fallingCreatureId: fighterId,
          },
          reactionSpellTargetFacts: [],
        }),
      ),
    ).toMatchObject({ result: { tag: "invalid", reason: "staleSubject" } });
    const [landing] = discoverBattleActs(after.session);
    const landingHole = landing?.initialHoles[0];
    if (landing === undefined || landingHole?.kind !== "fallDamageLanding") {
      throw new Error("Expected the fall landing.");
    }
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.resolve_fall_damage_landing.handle(root, {
          subject: landing.subject,
        }),
      ),
    ).toMatchObject({ result: { tag: "needsHoles" } });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, {
            kind: landingHole.kind,
            holeId: shownId(root, landingHole.holeId),
            value: { kind: "rawFallDamage", amount: 28 },
          }),
        }),
      ),
    ).toMatchObject({
      result: {
        tag: "resolved",
        fallLanding: {
          targetId: fighterId,
          effectiveFallDamage: 3,
          fallingPronePrevented: false,
        },
      },
    });
    const current = root.sessionStore.battleState;
    if (current.tag !== "activeBattle")
      throw new Error("Expected the active battle.");
    expect(current.session.state.interruptStack).toEqual([]);
  });

  it("restricts Reaction modifiers to their single atomic reduction roll", () => {
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(
        CHATGPT_EXECUTION_TOOLS.reduce_attack_roll.definition.inputSchema,
        "attack-roll reduction input",
      ),
    );
    const choice = {
      kind: "reactionRollOrDamageReduction",
      procedureRef: battleProcedureExecutionRefForTest("synthetic-reduction"),
      modifierKind: "attackRollReduction",
      fills: [],
    };
    const inputForChoice = (selected: typeof choice) => ({
      fill: {
        kind: "interruptDecision",
        holeId: "synthetic-hole",
        value: {
          kind: "resolve",
          responderId: "synthetic-responder",
          choice: selected,
        },
      },
    });
    expect(validate(inputForChoice(choice)).valid).toBe(true);
    expect(
      validate(
        inputForChoice({ ...choice, modifierKind: "abilityCheckReduction" }),
      ).valid,
    ).toBe(false);
    const input = inputForChoice(choice);
    const root = createMcpPlaySessionRoot();
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-reaction-batch"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(session))).toBe(
      true,
    );
    const before = root.sessionStore.snapshot();
    for (const fills of [
      [input.fill],
      [
        {
          kind: "rolledDice",
          holeId: "synthetic-roll",
          value: [{ results: [5] }],
        },
        {
          kind: "rolledDice",
          holeId: "synthetic-second-roll",
          value: [{ results: [4] }],
        },
      ],
    ]) {
      const batched = {
        ...input,
        fill: {
          ...input.fill,
          value: {
            ...input.fill.value,
            choice: { ...choice, fills },
          },
        },
      };
      expect(
        Result.isSuccess(
          Schema.decodeUnknownResult(BattleFillSchema)(batched.fill),
        ),
      ).toBe(true);
      expect(validate(batched).valid).toBe(false);
      expect(
        JSON.stringify(
          CHATGPT_EXECUTION_TOOLS.reduce_attack_roll.handle(root, batched),
        ),
      ).toContain("INVALID_ARGUMENTS");
      expect(root.sessionStore.snapshot()).toEqual(before);
    }
  });

  it("runs the offered readied attack call and returns its fixed target's hole", () => {
    const root = createMcpPlaySessionRoot();
    const initial = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-readied-attack"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(initial))).toBe(
      true,
    );
    const readySubject = {
      tag: "action",
      action: "ready",
      actorId: fighterId,
    } as const;
    const declaration = findAct(initial, readySubject).initialHoles.find(
      (hole) => hole.kind === "readyDeclaration",
    );
    if (declaration?.kind !== "readyDeclaration")
      throw new Error("Expected a Ready declaration.");
    const response = declaration.responseChoices.find(
      (choice) => choice.kind === "attack",
    );
    if (response === undefined)
      throw new Error("Expected a readied attack choice.");
    CHATGPT_EXECUTION_TOOLS.ready_action.handle(root, {
      subject: readySubject,
    });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(
            root,
            readyDeclarationFillForTest(
              declaration,
              "the goblin moves",
              response,
            ),
          ),
        }),
      ),
    ).toMatchObject({ result: { tag: "resolved" } });
    CHATGPT_EXECUTION_TOOLS.end_turn.handle(root, {
      subject: {
        tag: "runtimeCommand",
        command: "endTurn",
        actorId: fighterId,
      },
    });
    CHATGPT_EXECUTION_TOOLS.report_ready_trigger.handle(root, {
      subject: {
        tag: "runtimeCommand",
        command: "reportReadyTrigger",
        actorId: goblinId,
        readiedActorId: fighterId,
      },
    });
    const guidance = chatGptBattleGuidance(root);
    if (guidance.kind !== "reactionDecision")
      throw new Error("Expected the readied attack offer.");
    const call = guidance.readyCalls.find((entry) => entry.tool === "attack");
    if (call === undefined)
      throw new Error("Expected the readied attack call.");

    const released = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.attack.handle(root, call.arguments),
      ),
    );
    expect(released.result.tag).toBe("needsHoles");
    if (released.envelope.frontier.kind !== "holes")
      throw new Error("Expected the readied attack's target hole.");
    expect(released.envelope.frontier.holes).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [goblinId],
        requiresTableSpatialFact: true,
        attack: expect.objectContaining({ actorId: fighterId }),
      }),
    ]);
  });

  it("selects a readied movement Reaction, then settles its separately returned hole", () => {
    const root = createMcpPlaySessionRoot();
    const initial = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-readied-movement"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(initial))).toBe(
      true,
    );
    const readySubject = {
      tag: "action",
      action: "ready",
      actorId: fighterId,
    } as const;
    const readyAct = findAct(initial, readySubject);
    const declaration = readyAct.initialHoles.find(
      (hole) => hole.kind === "readyDeclaration",
    );
    if (declaration?.kind !== "readyDeclaration")
      throw new Error("Expected a Ready declaration.");
    const response = declaration.responseChoices.find(
      (choice) => choice.kind === "movement",
    );
    if (response === undefined)
      throw new Error("Expected a readied movement choice.");
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.ready_action.handle(root, {
          subject: readySubject,
        }),
      ),
    ).toMatchObject({ result: { tag: "needsHoles" } });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(
            root,
            readyDeclarationFillForTest(
              declaration,
              "the goblin moves",
              response,
            ),
          ),
        }),
      ),
    ).toMatchObject({ result: { tag: "resolved" } });
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.end_turn.handle(root, {
          subject: {
            tag: "runtimeCommand",
            command: "endTurn",
            actorId: fighterId,
          },
        }),
      ),
    ).toMatchObject({ result: { tag: "resolved" } });
    const reportSubject = {
      tag: "runtimeCommand",
      command: "reportReadyTrigger",
      actorId: goblinId,
      readiedActorId: fighterId,
    } as const;
    const reported = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.report_ready_trigger.handle(root, {
          subject: reportSubject,
        }),
      ),
    );
    if (reported.envelope.frontier.kind !== "interruptDecision")
      throw new Error("Expected the readied Reaction offer.");
    const reactionFill = {
      kind: "interruptDecision",
      holeId: shownId(root, reported.envelope.frontier.decisionHole.holeId),
      value: {
        kind: "resolve",
        responderId: fighterId,
        choice: { kind: "releaseReadiedMovement", fills: [] },
      },
    } as const;
    const pendingReaction = root.sessionStore.snapshot();
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, reactionFill),
        }),
      ),
    ).toContain("INVALID_ARGUMENTS");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, {
            kind: "rolledDice",
            holeId: "synthetic-not-current",
            value: [{ results: [1] }],
          }),
        }),
      ),
    ).toContain("BATTLE_ORDINARY_HOLE_REQUIRED");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.attack.handle(root, {
          fill: asSent(root, reactionFill),
        }),
      ),
    ).toContain("CHATGPT_TOOL_OPERATION_MISMATCH");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.move.handle(root, {
          subject: reportSubject,
          fill: asSent(root, reactionFill),
        }),
      ),
    ).toContain("INVALID_ARGUMENTS");
    expect(root.sessionStore.snapshot()).toEqual(pendingReaction);
    const selected = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.move.handle(root, {
          fill: asSent(root, {
            kind: "interruptDecision",
            holeId: shownId(
              root,
              reported.envelope.frontier.decisionHole.holeId,
            ),
            value: {
              kind: "resolve",
              responderId: fighterId,
              choice: { kind: "releaseReadiedMovement", fills: [] },
            },
          }),
        }),
      ),
    );
    expect(selected.result.tag).toBe("needsHoles");
    if (selected.envelope.frontier.kind !== "holes")
      throw new Error("Expected the readied movement hole.");
    const hole = selected.envelope.frontier.holes.find(
      (candidate) => candidate.kind === "movement",
    );
    if (hole?.kind !== "movement") throw new Error("Expected a movement hole.");
    const guidance = chatGptBattleGuidance(root);
    expect(guidance).toMatchObject({
      kind: "ordinaryContinuation",
      routing: { kind: "available", tools: ["provide_battle_input"] },
    });
    if (guidance.kind !== "ordinaryContinuation")
      throw new Error("Expected movement guidance.");
    const movement = guidance.movementInputs[0];
    if (movement === undefined) throw new Error("Expected a movement example.");
    expect(movement.instructions.join(" ")).toContain(
      "always when opportunityAttackReactors is empty",
    );
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(movement.example),
    ).toMatchObject({
      kind: "movement",
      holeId: hole.holeId,
    });
    const movementHole = (changes: object) =>
      Schema.decodeUnknownSync(BattleHoleSchema)({ ...hole, ...changes });
    expect(
      battleMovementInputGuidance(
        selected.envelope.frontier.replaySubject,
        movementHole({ speedKinds: [] }),
      ),
    ).toEqual([]);
    expect(
      battleMovementInputGuidance(
        selected.envelope.frontier.replaySubject,
        movementHole({ movementBudgetFeet: 4 }),
      ),
    ).toEqual([]);
    expect(
      battleMovementInputGuidance(
        selected.envelope.frontier.replaySubject,
        movementHole({ speedKinds: [{ kind: "walk", movementBudgetFeet: 4 }] }),
      ),
    ).toEqual([]);
    const subject = selected.envelope.frontier.replaySubject;
    const constrainedHole = movementHole({
      brutalStrikeForcefulBlow: {
        kind: "brutalStrikeForcefulBlowStraightTowardTarget",
        targetId: fighterId,
      },
    });
    expect(battleMovementInputGuidance(subject, constrainedHole)).toEqual([]);
    for (const command of [
      "executeCompelledApproach",
      "executeCompelledFlee",
      "fixedCostMovementReplacement",
    ]) {
      const constrainedSubject = Schema.decodeUnknownSync(BattleSubjectSchema)({
        tag: "runtimeCommand",
        command,
        actorId: fighterId,
        effectRef: battleEffectExecutionRefForTest("synthetic-movement"),
      });
      expect(battleMovementInputGuidance(constrainedSubject, hole)).toEqual([]);
    }
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, movement.example),
        }),
      ),
    ).toMatchObject({
      result: { tag: "resolved" },
      envelope: { frontier: { kind: "acts" } },
    });
    expect(root.sessionStore.getPendingBattleTransaction()).toBeNull();
  });

  it("limits readied action weapon changes to Grapple and Shove tool inputs", () => {
    for (const name of ["grapple", "shove", "dash", "dodge"] as const) {
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(
          CHATGPT_EXECUTION_TOOLS[name].definition.inputSchema,
          `${name} input`,
        ),
      );
      const choice = { kind: "releaseReadiedAction", fills: [] };
      const fill = {
        kind: "interruptDecision",
        holeId: "synthetic-hole",
        value: { kind: "resolve", responderId: "synthetic-responder", choice },
      };
      expect(validate({ fill }).valid).toBe(true);
      expect(
        validate({
          fill: {
            ...fill,
            value: {
              ...fill.value,
              choice: {
                ...choice,
                weaponChange: {
                  timing: "beforeAttack",
                  change: { kind: "stow", objectId: "synthetic-weapon" },
                },
              },
            },
          },
        }).valid,
      ).toBe(name === "grapple" || name === "shove");
    }
  });

  it("limits decline to its owned Reaction decision schema", () => {
    const validator = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(
        CHATGPT_EXECUTION_TOOLS.decline_reaction.definition.inputSchema,
        "decline Reaction input",
      ),
    );
    expect(
      validator({
        fill: {
          kind: "interruptDecision",
          holeId: "synthetic-hole",
          value: { kind: "decline", responderId: "synthetic-responder" },
        },
      }).valid,
    ).toBe(true);
    expect(validator({}).valid).toBe(false);
    for (const fill of [
      {
        kind: "targetChoice",
        holeId: "synthetic-hole",
        value: "synthetic-target",
      },
      {
        kind: "interruptDecision",
        holeId: "synthetic-hole",
        value: {
          kind: "resolve",
          responderId: "synthetic-responder",
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: battleProcedureExecutionRefForTest(
              "synthetic-reduction",
            ),
            modifierKind: "attackRollReduction",
            fills: [],
          },
        },
      },
    ]) {
      expect(
        Result.isSuccess(Schema.decodeUnknownResult(BattleFillSchema)(fill)),
      ).toBe(true);
      expect(validator({ fill }).valid).toBe(false);
    }
  });

  it("advertises the complete planned tool contract with annotations", () => {
    const definitions = buildAdvertisedToolDefinitions(
      chatGptExecutionToolDefinitions,
      "hosted",
      "chatgpt",
    );
    expect(definitions.map((tool) => tool.name).sort()).toEqual(
      Object.keys(CHATGPT_TOOL_PLAN).sort(),
    );
    expect(definitions).toHaveLength(Object.keys(CHATGPT_TOOL_PLAN).length);
    const validator = createDraft2020JsonSchemaValidator();
    for (const tool of definitions) {
      expect(
        typeof validator.getValidator(
          requireJsonSchema(tool.inputSchema, `${tool.name} input`),
        ),
      ).toBe("function");
      for (const hidden of [
        "resolve_battle_act",
        "fill_battle_hole",
        "battle_lifecycle",
        "query_character_session",
        "apply_character_session_operation",
      ])
        expect(tool.description).not.toContain(hidden);
      if (tool.outputSchema !== undefined)
        expect(
          typeof validator.getValidator(
            requireJsonSchema(tool.outputSchema, `${tool.name} output`),
          ),
        ).toBe("function");
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.annotations).toEqual(
        expect.objectContaining({
          readOnlyHint: expect.any(Boolean),
          destructiveHint: expect.any(Boolean),
          idempotentHint: expect.any(Boolean),
          openWorldHint: expect.any(Boolean),
        }),
      );
    }
    const inspector = definitions.find(
      (tool) => tool.name === "inspect_stat_block",
    );
    expect(inspector?.annotations.readOnlyHint).toBe(true);
    expect(inspector?.inputSchema.properties).toHaveProperty("statBlockId");
    expect(inspector?.inputSchema.properties).not.toHaveProperty(
      "playSessionId",
    );
  });

  it("reviews the named surface with canonical routed and codec inputs", () => {
    const canonical = buildCanonicalToolDefinitions(
      chatGptExecutionToolDefinitions,
      "hosted",
      "chatgpt",
    );
    const codecs = buildCanonicalCodecToolDefinitions(
      chatGptExecutionToolDefinitions,
      "hosted",
      "chatgpt",
    );
    for (const definitions of [canonical, codecs]) {
      expect(definitions.map((definition) => definition.name).sort()).toEqual(
        Object.keys(CHATGPT_TOOL_PLAN).sort(),
      );
      for (const definition of definitions)
        expect(definition.outputSchema).toBeDefined();
    }
    const query = {
      characterId: "synthetic-character",
      query: { kind: "armorClass" },
    };
    const validator = createDraft2020JsonSchemaValidator();
    const forQuery = (definitions: typeof canonical) => {
      const definition = definitions.find(
        (candidate) => candidate.name === "query_armor_class",
      );
      expect(definition).toBeDefined();
      return validator.getValidator(
        requireJsonSchema(
          definition?.inputSchema,
          "canonical armor class query",
        ),
      );
    };
    const routed = forQuery(canonical);
    const codec = forQuery(codecs);
    expect(codec(query).valid).toBe(true);
    expect(routed(query).valid).toBe(false);
    expect(
      routed({
        ...query,
        playSessionId: "play-session:00000000-0000-4000-8000-000000000901",
      }).valid,
    ).toBe(true);
    expect(codec({ ...query, query: { kind: "spellAccess" } }).valid).toBe(
      false,
    );
    const advertisedNames = buildAdvertisedToolDefinitions()
      .map((tool) => tool.name)
      .sort();
    expect(
      buildCanonicalToolDefinitions()
        .map((tool) => tool.name)
        .sort(),
    ).toEqual(advertisedNames);
    expect(
      buildCanonicalCodecToolDefinitions()
        .map((tool) => tool.name)
        .sort(),
    ).toEqual(advertisedNames);
  });

  it("fits the repository's ChatGPT app-version tool catalog budget", () => {
    const definitions = buildAdvertisedToolDefinitions(
      chatGptExecutionToolDefinitions,
      "hosted",
      "chatgpt",
    );
    expect(Buffer.byteLength(JSON.stringify(definitions), "utf8")).toBeLessThan(
      CHATGPT_APP_VERSION_STORAGE_LIMIT_BYTES,
    );
  });

  it("routes named tools through Play Session authorization and hides generic execution tools", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const host = createDndMcpProtocolServer(undefined, undefined, {
      toolSurface: "chatgpt",
    });
    const client = new Client({ name: "chatgpt-test", version: "1" });
    try {
      await host.server.connect(serverTransport);
      await client.connect(clientTransport);
      const capture = await captureToolList(client, clientTransport);
      await expectToolContext(capture, "localProcess", "chatgpt");
      const tools = capture.result.tools.map((tool) => tool.name);
      expect(tools).toContain("attack");
      expect(tools).toContain("cast_spell");
      expect(tools).not.toContain("resolve_battle_act");
      expect(tools).not.toContain("fill_battle_hole");
      const workflow = await client.callTool({
        name: "describe_mcp_workflow",
        arguments: {},
      });
      const guide = JSON.stringify(workflow);
      expect(guide).toContain("chatGptBattleOperations");
      for (const hidden of [
        "resolve_battle_act",
        "fill_battle_hole",
        "battle_lifecycle",
        "query_character_session",
        "apply_character_session_operation",
      ])
        expect(guide).not.toContain(hidden);
      const created = await client.callTool({
        name: "create_play_session",
        arguments: {},
      });
      expect(created.content).toHaveLength(1);
      expect(created.structuredContent).toMatchObject({
        chatGptBattleOperations: { kind: "noBattle" },
      });
      const content = Schema.decodeUnknownSync(JsonTextContentSchema)(
        created.content,
      );
      expect(JSON.parse(content[0].text)).toEqual(created.structuredContent);
      const handle = Schema.decodeUnknownSync(PlaySessionHandleSchema)(
        created.structuredContent,
      );
      const wrong = await client.callTool({
        name: "query_spell_access",
        arguments: {
          playSessionId: handle.playSessionId,
          characterId: "synthetic-character",
          query: { kind: "knownForms" },
        },
      });
      expect(JSON.stringify(wrong)).toContain("INVALID_ARGUMENTS");
      const missing = await client.callTool({
        name: "query_spell_access",
        arguments: {
          playSessionId: handle.playSessionId,
          characterId: "synthetic-character",
          query: { kind: "spellAccess" },
        },
      });
      expect(JSON.stringify(missing)).toContain("UNKNOWN_CHARACTER_SESSION");
      expect(JSON.stringify(missing)).toContain("query_spell_access");
    } finally {
      await Promise.allSettled([client.close(), host.server.close()]);
    }
  });

  it("selects a named operation before admitting facts to its pending transaction", () => {
    const root = createMcpPlaySessionRoot();
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-chatgpt-battle"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    expect(Result.isSuccess(root.sessionStore.storeActiveBattle(session))).toBe(
      true,
    );
    const guidance = chatGptBattleGuidance(root);
    expect(guidance.kind).toBe("acts");
    if (guidance.kind !== "acts") throw new Error("Expected discovered acts.");
    expect(guidance.acts.length).toBeGreaterThan(0);
    for (const act of guidance.acts) {
      expect(act.kind).toBe("ready");
      if (act.kind === "ready")
        expect(act.readyCalls.length).toBeGreaterThan(0);
    }
    const subject = fighterAttackSubject(session.state);
    const fill = targetFill(
      attackInitialTargetHole(session.state, subject),
      goblinId,
    );
    const before = root.sessionStore.snapshot();
    const wrong = CHATGPT_EXECUTION_TOOLS.dash.handle(root, { subject });
    expect(JSON.stringify(wrong)).toContain("CHATGPT_TOOL_OPERATION_MISMATCH");
    expect(root.sessionStore.snapshot()).toEqual(before);
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, fill),
        }),
      ),
    ).toContain("BATTLE_CONTINUATION_REQUIRED");
    expect(root.sessionStore.snapshot()).toEqual(before);
    expect(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.attack.handle(root, { subject }),
      ),
    ).toMatchObject({ result: { tag: "needsHoles" } });
    const selected = root.sessionStore.snapshot();
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.attack.handle(root, {
          subject,
          fill: asSent(root, fill),
        }),
      ),
    ).toContain("INVALID_ARGUMENTS");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          subject,
          fill: asSent(root, fill),
        }),
      ),
    ).toContain("INVALID_ARGUMENTS");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, { ...fill, holeId: "synthetic-stale-target" }),
        }),
      ),
    ).toContain("BATTLE_FILL_HOLE_MISMATCH");
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
          fill: asSent(root, {
            kind: "attackRoll",
            holeId: shownId(root, fill.holeId),
            value: {
              total: 12,
              d20TestRoll: { tag: "single", naturalD20: 10 },
            },
          }),
        }),
      ),
    ).toContain("BATTLE_FILL_KIND_MISMATCH");
    expect(root.sessionStore.snapshot()).toEqual(selected);
    const correct = CHATGPT_EXECUTION_TOOLS.provide_battle_input.handle(root, {
      fill: asSent(root, fill),
    });
    expect(JSON.stringify(correct)).toContain("needsHoles");
    expect(root.sessionStore.getPendingBattleTransaction()).not.toBeNull();
    expect(chatGptBattleGuidance(root)).toMatchObject({
      kind: "ordinaryContinuation",
      subject,
      routing: { kind: "available", tools: ["provide_battle_input"] },
    });
    const after = root.sessionStore.snapshot();
    expect(
      JSON.stringify(
        CHATGPT_EXECUTION_TOOLS.cast_spell.handle(root, { subject }),
      ),
    ).toContain("CHATGPT_TOOL_OPERATION_MISMATCH");
    expect(root.sessionStore.snapshot()).toEqual(after);
  });

  it("publishes opaque Act keys and rejects canonical subjects at the public boundary", () => {
    for (const name of [
      "attack",
      "cast_spell",
      "ready_spell",
      "dismiss_companion",
      "disengage",
    ] as const) {
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(
          CHATGPT_EXECUTION_TOOLS[name].definition.inputSchema,
          name,
        ),
      );
      expect(validate({ actKey: "act:" + "a".repeat(32) }).valid).toBe(true);
      expect(validate({ actKey: "invented" }).valid).toBe(false);
      expect(
        validate({
          subject: {
            tag: "action",
            action: "dodge",
            actorId: "synthetic-actor",
          },
        }).valid,
      ).toBe(false);
      expect(
        validate({ actKey: "act:" + "a".repeat(32), subject: {} }).valid,
      ).toBe(false);
    }
  });
});
