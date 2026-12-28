import { expectActsDecode } from "./movement-question-facts.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-COMPULSION compulsion
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-directed-movement
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DIRECTED_MOVEMENT
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import compulsionInput from "../../surface/content/compulsion.json";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleEffectExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterAttackSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireOrdinaryFrontier,
} from "./battle-runtime.test-support.ts";
import { ordinaryMovementPath } from "./battle-reducer/movement-path.ts";
import { battleLineDirectionId } from "./identity.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  battleCheckpointFrontierEnvelope,
} from "./index.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import {
  combatantId,
  directedMoveDirectionChoiceFill,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  executeDirectedMoveMovementFill,
  inspectRegisteredSpellMechanicsForTest,
  interruptDecisionFill,
  movementDeltaFeet,
  movementFeet,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleInterrupt,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
  spellTargetListFill,
} from "./unit-profile-admission.test-support.ts";

const compulsionUnitId = "compulsion";
const allyId = combatantId("compulsion-ally");
const SPEED_FEET = 30;
const NORTH = battleLineDirectionId("compulsion-north");
const EAST = battleLineDirectionId("compulsion-east");

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(compulsionUnitId)],
    spellSlots: [{ spellLevel: 4, count: 1 }],
    targetHp: 50,
    targetMaxHp: 50,
    ...input,
  });
}

function resolved(result: BattleResolutionResult) {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${JSON.stringify(battleResolutionHolesForTest(result))}.`,
    );
  }
  return result;
}

function outcome(targetId: CombatantId, succeeded: boolean) {
  return { targetId, succeeded, withoutRoll: true } as const;
}

/** Casts Compulsion at the creatures named, one save for each. */
function castAt(
  session: BattleRuntimeSession,
  outcomes: readonly ReturnType<typeof outcome>[],
): BattleState {
  const act = spellAct({ session, spellId: compulsionUnitId, slotLevel: 4 });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    compulsionUnitId,
    outcomes.map(({ targetId }) => targetId),
  );
  const cast = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets, ...fills],
    });
  const save = requireResultHole(cast(), "savingThrowOutcome");
  return resolved(cast(savingThrowOutcomeFill(save, outcomes))).state;
}

function castOnTarget(session: BattleRuntimeSession = battle()): BattleState {
  return castAt(session, [outcome(spellTargetId, false)]);
}

function actOf<Command extends "designateDirectedMove" | "executeDirectedMove">(
  state: BattleState,
  command: Command,
) {
  for (const { subject, initialHoles } of discoverBattleActCandidates(state)) {
    if (subject.tag === "runtimeCommand" && subject.command === command) {
      return { subject, initialHoles };
    }
  }
  throw new Error(`Expected ${command}.`);
}

/** The act that says the creature has nowhere to go in the direction. */
function nowhereToGoAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "executeDirectedMove" &&
      subject.route === "nowhereToGo",
  );
  if (act === undefined) throw new Error("Expected the nowhere-to-go act.");
  return act;
}

function designate(state: BattleState, directionId = NORTH): BattleState {
  const act = actOf(state, "designateDirectedMove");
  return resolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        directedMoveDirectionChoiceFill(
          requireHole(act.initialHoles, "directedMoveDirectionChoice"),
          directionId,
        ),
      ],
    }),
  ).state;
}

function turnEnded(state: BattleState, actorId: CombatantId): BattleState {
  return resolved(endTurn({ state, actorId })).state;
}

/** The target's turn, after the caster cast the spell and named a direction. */
function directedTurn(session?: BattleRuntimeSession): BattleState {
  return turnEnded(designate(castOnTarget(session)), spellCasterId);
}

function charmed(state: BattleState, id = spellTargetId): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "charmed",
  );
}

function conditionEffects(state: BattleState, id = spellTargetId) {
  return requireCombatant(state, id).activeEffects.filter(
    (effect) => effect.kind === "condition",
  );
}

function designatedMoves(state: BattleState) {
  return conditionEffects(state).map(({ end }) =>
    end.kind === "directedMoveSave" ? end.designatedMove : null,
  );
}

function runtimeCommands(state: BattleState): readonly string[] {
  return discoverBattleActCandidates(state).map(({ subject }) =>
    subject.tag === "runtimeCommand" ? subject.command : subject.tag,
  );
}

type ProvokedAttacks = Parameters<
  typeof executeDirectedMoveMovementFill
>[1]["provokedOpportunityAttacks"];

function directedMove(
  state: BattleState,
  {
    distanceFeet = SPEED_FEET,
    directionId = NORTH,
    provokedOpportunityAttacks = [],
  }: {
    readonly distanceFeet?: number;
    readonly directionId?: typeof NORTH;
    readonly provokedOpportunityAttacks?: ProvokedAttacks;
  } = {},
) {
  const act = actOf(state, "executeDirectedMove");
  const question = requireHole(act.initialHoles, "movement");
  expect(question.factRequests).toContainEqual({
    kind: "directedMove",
    required: true,
    directionId: NORTH,
  });
  const route = executeDirectedMoveMovementFill(question, {
    distanceFeet,
    directionId,
    provokedOpportunityAttacks,
  });
  return (...fills: readonly BattleFill[]): BattleResolutionResult =>
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [route, ...fills],
    });
}

function movedAndSaved(state: BattleState, succeeded: boolean): BattleState {
  const move = directedMove(state);
  const save = requireResultHole(move(), "savingThrowOutcome");
  return resolved(
    move(savingThrowOutcomeFill(save, [outcome(spellTargetId, succeeded)])),
  ).state;
}

function withActiveEffect(
  state: BattleState,
  id: CombatantId,
  effect: BattleActiveEffect,
): BattleState {
  const combatant = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...combatant,
      activeEffects: [...combatant.activeEffects, effect],
    }),
  };
}

const RESTRAINED = {
  kind: "condition",
  effectRef: battleEffectExecutionRefForTest("compulsion-restrained"),
  sourceProcedureRef: battleProcedureExecutionRefForTest(
    "compulsion-restrained",
  ),
  sourceCombatantId: spellCasterId,
  conditions: ["restrained"],
  turnStartDamage: null,
  turnRestriction: null,
  speed: null,
  expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
  end: { kind: "expiry" },
} as const satisfies BattleActiveEffect;

const SLOWED = {
  kind: "speedModifier",
  change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
  overlap: {
    kind: "sameSpell",
    spellCombiningKey: SpellCombiningKeySchema.make("compulsion-slowed"),
  },
  effectRef: battleEffectExecutionRefForTest("compulsion-slowed"),
  sourceProcedureRef: battleProcedureExecutionRefForTest("compulsion-slowed"),
  sourceCombatantId: spellCasterId,
  expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
} as const satisfies BattleActiveEffect;

describe("Compulsion casting", () => {
  test("lets the caster choose any number of creatures within 30 feet for a Wisdom save", () => {
    const session = battle({ extraTargetIds: [allyId] });
    const act = spellAct({ session, spellId: compulsionUnitId, slotLevel: 4 });

    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "saveGatedCondition",
    });
    const targets = requireHole(act.initialHoles, "spellTargetList");
    expect(targets).toMatchObject({ minTargets: 1, maxTargets: 3 });
    expect(spellHoleInvocation(session, [targets])).toMatchObject({
      procedure: "saveGatedCondition",
      rangeFeet: movementFeet(30),
      ability: "wis",
      targeting: {
        kind: "targetList",
        minTargets: 1,
        maxTargets: "allLegalTargets",
      },
      effect: {
        kind: "fixed",
        condition: "charmed",
        expiresAt: {
          kind: "concentration",
          durationTicks: elapsedTimeTicks(10),
        },
        repeatSave: { kind: "afterDirectedMove", save: { ability: "wis" } },
      },
    });
  });

  test("charms each creature that fails while the caster concentrates", () => {
    const state = castAt(battle({ extraTargetIds: [allyId] }), [
      outcome(spellTargetId, false),
      outcome(allyId, true),
    ]);

    expect(charmed(state)).toBe(true);
    expect(charmed(state, allyId)).toBe(false);
    expect(conditionEffects(state)).toEqual([
      expect.objectContaining({
        conditions: ["charmed"],
        sourceCombatantId: spellCasterId,
        end: expect.objectContaining({
          kind: "directedMoveSave",
          designatedMove: null,
        }),
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      }),
    ]);
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  });

  test("a casting everyone saves against leaves nothing to concentrate on", () => {
    const state = castAt(battle(), [outcome(spellTargetId, true)]);

    expect(charmed(state)).toBe(false);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(runtimeCommands(state)).not.toContain("designateDirectedMove");
  });
});

describe("Compulsion's direction", () => {
  test("costs the caster's Bonus Action, on the turn it casts the spell too", () => {
    const cast = castOnTarget();
    const act = actOf(cast, "designateDirectedMove");
    expect(
      requireHole(act.initialHoles, "directedMoveDirectionChoice"),
    ).toMatchObject({ targetIds: [spellTargetId] });

    const state = designate(cast);
    expect(runtimeCommands(state)).not.toContain("designateDirectedMove");
    expect(conditionEffects(state)).toEqual([
      expect.objectContaining({
        end: expect.objectContaining({
          designatedMove: {
            directionId: NORTH,
            onTurn: {
              combatantId: spellTargetId,
              round: cast.initiative.round,
            },
          },
        }),
      }),
    ]);
  });

  test("asks for the direction it needs", () => {
    const state = castOnTarget();
    const result = resolveBattleSubject({
      state,
      subject: actOf(state, "designateDirectedMove").subject,
      fills: [],
    });

    requireResultHole(result, "directedMoveDirectionChoice");
    if (result.tag !== "needsHoles") throw new Error("Expected holes.");
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: result.snapshot,
      subject: requireOrdinaryFrontier(result).replaySubject,
      holes: battleResolutionHolesForTest(result),
    });
  });

  test("is refused once the Bonus Action is spent", () => {
    const cast = castOnTarget();
    const { subject } = actOf(cast, "designateDirectedMove");

    expect(
      resolveBattleSubject({ state: designate(cast), subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("directs every creature still Charmed", () => {
    const state = turnEnded(
      designate(
        castAt(battle({ extraTargetIds: [allyId] }), [
          outcome(spellTargetId, false),
          outcome(allyId, false),
        ]),
      ),
      spellCasterId,
    );
    expect(runtimeCommands(state)).toContain("executeDirectedMove");

    const allyTurn = turnEnded(movedAndSaved(state, false), spellTargetId);
    expect(actOf(allyTurn, "executeDirectedMove").subject).toMatchObject({
      actorId: allyId,
      directionId: NORTH,
    });
  });

  test("leaves a creature its own turn when the caster names none", () => {
    const state = turnEnded(castOnTarget(), spellCasterId);

    expect(charmed(state)).toBe(true);
    expect(runtimeCommands(state)).not.toContain("executeDirectedMove");
    expect(runtimeCommands(state)).toContain("move");
    expect(charmed(turnEnded(state, spellTargetId))).toBe(true);
  });
});

describe("a creature's directed move", () => {
  test("comes before its other movement and the end of its turn", () => {
    const state = directedTurn();
    const act = actOf(state, "executeDirectedMove");

    expect(act.subject).toMatchObject({ directionId: NORTH });
    expect(requireHole(act.initialHoles, "movement")).toMatchObject({
      movementBudgetFeet: movementFeet(SPEED_FEET),
    });
    const commands = runtimeCommands(state);
    expect(commands).not.toContain("move");
    expect(commands).not.toContain("endTurn");
    expect(commands).toContain("action");
    expect(endTurn({ state, actorId: spellTargetId })).toMatchObject({
      tag: "invalid",
      message:
        "A creature directed to move must make that move before it moves in another way or ends its turn.",
    });
  });

  test("asks for the repeat save where the creature ends up", () => {
    expectActsDecode(directedTurn());
    const request = directedMove(directedTurn())();
    const save = requireResultHole(request, "savingThrowOutcome");

    expect(save).toMatchObject({
      ability: "wis",
      conditionDirectedMoveSave: {
        targetId: spellTargetId,
        sourceCombatantId: spellCasterId,
        conditions: ["charmed"],
      },
    });
    if (request.tag !== "needsHoles") throw new Error("Expected holes.");
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: request.snapshot,
      subject: requireOrdinaryFrontier(request).replaySubject,
      holes: battleResolutionHolesForTest(request),
    });
  });

  test.each([
    { succeeded: true, stillCharmed: false },
    { succeeded: false, stillCharmed: true },
  ])(
    "a repeat save that succeeds ($succeeded) ends the spell on the creature",
    ({ succeeded, stillCharmed }) => {
      const state = movedAndSaved(directedTurn(), succeeded);

      expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
        movementFeet(SPEED_FEET),
      );
      expect(charmed(state)).toBe(stillCharmed);
      expect(
        requireCombatant(state, spellCasterId).concentration !== null,
      ).toBe(stillCharmed);
      expect(runtimeCommands(state)).not.toContain("executeDirectedMove");
      expect(runtimeCommands(state)).toContain("endTurn");
    },
  );

  test("a safest route shorter than its Speed leaves it the rest of its movement", () => {
    const move = directedMove(directedTurn(), { distanceFeet: 10 });
    const save = requireResultHole(move(), "savingThrowOutcome");
    const state = resolved(
      move(savingThrowOutcomeFill(save, [outcome(spellTargetId, false)])),
    ).state;

    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
      movementFeet(10),
    );
    expect(runtimeCommands(state)).not.toContain("executeDirectedMove");
    expect(runtimeCommands(state)).toContain("move");
  });

  test("with nowhere to go it stays, makes no save and has its turn", () => {
    const state = directedTurn();
    const act = nowhereToGoAct(state);
    expect(act.initialHoles).toEqual([]);
    const stayed = resolved(
      resolveBattleSubject({ state, subject: act.subject, fills: [] }),
    ).state;

    expect(charmed(stayed)).toBe(true);
    expect(requireCombatant(stayed, spellTargetId).movementSpentFeet).toBe(0);
    expect(runtimeCommands(stayed)).not.toContain("executeDirectedMove");
    expect(runtimeCommands(stayed)).toContain("move");
    expect(runtimeCommands(stayed)).toContain("endTurn");
  });

  test("is offered with a route to give, and with nowhere to go", () => {
    const envelope = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
      battleCheckpointFrontierEnvelope(directedTurn()),
    );
    const { frontier } = envelope;
    if (frontier.kind !== "acts") throw new Error("Expected acts.");
    const decodes = (acts: typeof frontier.acts) =>
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...envelope,
          frontier: { ...frontier, acts },
        }),
      );
    const withRoute = (route: "safestRoute" | "nowhereToGo") =>
      frontier.acts.map((act) =>
        act.subject.tag === "runtimeCommand" &&
        act.subject.command === "executeDirectedMove"
          ? { ...act, subject: { ...act.subject, route } }
          : act,
      );

    expect(decodes(frontier.acts)).toBe(true);
    // Only the act with a route has a movement hole.
    expect(decodes(withRoute("safestRoute"))).toBe(false);
    expect(decodes(withRoute("nowhereToGo"))).toBe(false);
  });

  test("asks for the route when it is submitted without one", () => {
    const state = directedTurn();
    const { subject, initialHoles } = actOf(state, "executeDirectedMove");
    const request = resolveBattleSubject({ state, subject, fills: [] });

    if (request.tag !== "needsHoles") throw new Error("Expected holes.");
    expect(battleResolutionHolesForTest(request)).toEqual(initialHoles);
    expect(designatedMoves(request.state)).toEqual(designatedMoves(state));
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: request.snapshot,
      subject: requireOrdinaryFrontier(request).replaySubject,
      holes: battleResolutionHolesForTest(request),
    });
  });

  test("refuses a route from a creature with nowhere to go", () => {
    const state = directedTurn();
    const route = executeDirectedMoveMovementFill(
      requireHole(actOf(state, "executeDirectedMove").initialHoles, "movement"),
      {
        distanceFeet: SPEED_FEET,
        directionId: NORTH,
        provokedOpportunityAttacks: [],
      },
    );

    expect(
      resolveBattleSubject({
        state,
        subject: nowhereToGoAct(state).subject,
        fills: [route],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("refuses a route beyond its Speed or in another direction", () => {
    const state = directedTurn();

    for (const route of [
      { distanceFeet: SPEED_FEET + 5 },
      { directionId: EAST },
    ]) {
      expect(directedMove(state, route)().tag).toBe("invalid");
    }
  });

  test("refuses an ordinary route for it, and its route for ordinary movement", () => {
    const state = directedTurn();
    const act = actOf(state, "executeDirectedMove");
    const { holeId } = requireHole(act.initialHoles, "movement");
    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          {
            kind: "movement",
            holeId,
            value: {
              speedKind: "walk",
              path: ordinaryMovementPath(movementFeet(SPEED_FEET)),
              provokedOpportunityAttacks: [],
            },
          },
        ],
      }).tag,
    ).toBe("invalid");

    const free = turnEnded(castOnTarget(), spellCasterId);
    const move = discoverBattleActCandidates(free).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "move",
    );
    if (move === undefined) throw new Error("Expected Move.");
    expect(
      resolveBattleSubject({
        state: free,
        subject: move.subject,
        fills: [
          executeDirectedMoveMovementFill(
            requireHole(move.initialHoles, "movement"),
            {
              distanceFeet: 10,
              directionId: NORTH,
              provokedOpportunityAttacks: [],
            },
          ),
        ],
      }).tag,
    ).toBe("invalid");
  });

  test("a creature that can't move has its turn and makes no save", () => {
    const state = withActiveEffect(directedTurn(), spellTargetId, RESTRAINED);

    expect(runtimeCommands(state)).not.toContain("executeDirectedMove");
    expect(charmed(turnEnded(state, spellTargetId))).toBe(true);
  });

  test("a Prone creature may stand up first", () => {
    const upright = directedTurn();
    const target = requireCombatant(upright, spellTargetId);
    const state: BattleState = {
      ...upright,
      combatants: new Map(upright.combatants).set(
        spellTargetId,
        battleCreatureStateWithKnockOutPreservedConditions(
          target,
          applyCondition(target.standaloneConditions, "prone"),
        ),
      ),
    };

    expect(runtimeCommands(state)).toContain("standFromProne");
    const stood = resolved(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "standFromProne",
        },
        fills: [],
      }),
    ).state;
    expect(
      requireHole(actOf(stood, "executeDirectedMove").initialHoles, "movement"),
    ).toMatchObject({ movementBudgetFeet: movementFeet(15) });
  });

  test("lasts one turn: the caster directs the creature again next round", () => {
    const casterTurn = turnEnded(
      movedAndSaved(directedTurn(), false),
      spellTargetId,
    );
    expect(runtimeCommands(turnEnded(casterTurn, spellCasterId))).not.toContain(
      "executeDirectedMove",
    );

    const again = turnEnded(designate(casterTurn, EAST), spellCasterId);
    expect(actOf(again, "executeDirectedMove").subject).toMatchObject({
      directionId: EAST,
    });
  });

  test("is gone with the spell", () => {
    const freed = breakBattleConcentration(directedTurn(), spellCasterId);

    expect(charmed(freed)).toBe(false);
    expect(runtimeCommands(freed)).not.toContain("executeDirectedMove");
    expect(runtimeCommands(freed)).toContain("endTurn");
  });

  test("is owed to each caster, the second with the movement the first left", () => {
    const secondCasterId = combatantId("compulsion-second-caster");
    const state = directedTurn(battle({ extraTargetIds: [secondCasterId] }));
    const [first] = conditionEffects(state);
    if (first === undefined) throw new Error("Expected Compulsion.");
    const both = withActiveEffect(state, spellTargetId, {
      ...first,
      effectRef: battleEffectExecutionRefForTest("second-compulsion"),
      sourceCombatantId: secondCasterId,
      sourceProcedureRef:
        battleProcedureExecutionRefForTest("second-compulsion"),
    });

    const move = directedMove(both, { distanceFeet: 10 });
    const save = requireResultHole(move(), "savingThrowOutcome");
    const { state: moved } = resolved(
      move(savingThrowOutcomeFill(save, [outcome(spellTargetId, true)])),
    );
    expect(charmed(moved)).toBe(true);
    expect(runtimeCommands(moved)).not.toContain("endTurn");
    expect(
      requireHole(actOf(moved, "executeDirectedMove").initialHoles, "movement"),
    ).toMatchObject({ movementBudgetFeet: movementFeet(20) });
  });

  test("waits for Command's order", () => {
    const state = directedTurn();
    const commanded = withActiveEffect(state, spellTargetId, {
      kind: "compelledNextTurnBehavior",
      effectRef: battleEffectExecutionRefForTest("compulsion-command"),
      sourceCombatantId: spellCasterId,
      sourceProcedureRef:
        battleProcedureExecutionRefForTest("compulsion-command"),
      option: "flee",
      expiresAt: {
        kind: "endOfTurn",
        combatantId: spellTargetId,
        round: state.initiative.round,
      },
    });

    expect(runtimeCommands(commanded)).toEqual(["executeCompelledFlee"]);
  });
});

describe("a directed move through an Opportunity Attack", () => {
  function movePastAlly({ targetHp = 50 } = {}) {
    const state = directedTurn(battle({ extraTargetIds: [allyId], targetHp }));
    const moved = directedMove(state, {
      provokedOpportunityAttacks: [
        {
          reactorId: allyId,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(
            characterAttackSubjectForTest(state, allyId, "Unarmed Strike"),
          ),
        },
      ],
    })();
    if (moved.tag !== "needsHoles") throw new Error("Expected a reaction.");
    return {
      interrupted: moved.state,
      reaction: requireResultHole(moved, "interruptDecision"),
    };
  }

  function declined(
    { reaction }: ReturnType<typeof movePastAlly>,
    state: BattleState,
  ) {
    return resolveBattleInterrupt({
      state,
      fill: interruptDecisionFill(reaction, {
        kind: "decline",
        responderId: allyId,
      }),
    });
  }

  function hitByAlly(
    flight: Parameters<typeof movePastAlly>[0] = {},
  ): BattleResolutionResult {
    const { interrupted, reaction } = movePastAlly(flight);
    const choice = reactionChoiceWithSubject(
      battleFrontierInterruptDecisionForState(interrupted)!.choices,
    );
    const attack = resolveBattleInterrupt({
      state: interrupted,
      fill: interruptDecisionFill(reaction, {
        kind: "resolve",
        responderId: allyId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (attack.tag !== "needsHoles") throw new Error("Expected an attack.");
    const roll = attackRollFill(requireResultHole(attack, "attackRoll"), {
      total: 20,
      naturalD20: 15,
    });
    const hit = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: attack.state,
        subject: choice.subject,
        fills: [roll, ...fills],
      });
    const result = hit();
    return result.tag === "needsHoles" &&
      battleResolutionHolesForTest(result).some(
        ({ kind }) => kind === "attackDamageDisposition",
      )
      ? hit(
          attackDamageDispositionFill(
            requireResultHole(result, "attackDamageDisposition"),
            { kind: "ordinaryDamage" },
          ),
        )
      : result;
  }

  test("goes on to the repeat save after the attack is declined", () => {
    const window = movePastAlly();
    const afterDecline = declined(window, window.interrupted);
    const save = requireResultHole(afterDecline, "savingThrowOutcome");
    if (afterDecline.tag !== "needsHoles") throw new Error("Expected holes.");
    const { state } = resolved(
      resolveBattleSubject({
        state: afterDecline.state,
        subject: requireOrdinaryFrontier(afterDecline).replaySubject,
        fills: [savingThrowOutcomeFill(save, [outcome(spellTargetId, true)])],
      }),
    );

    expect(state.interruptStack).toEqual([]);
    expect(charmed(state)).toBe(false);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
      movementFeet(SPEED_FEET),
    );
  });

  test("goes on to the repeat save after a hit", () => {
    const save = requireResultHole(hitByAlly(), "savingThrowOutcome");

    expect(save).toMatchObject({
      conditionDirectedMoveSave: { targetId: spellTargetId },
    });
  });

  test("a creature the attack drops to 0 Hit Points stays where it is", () => {
    const { state } = resolved(hitByAlly({ targetHp: 1 }));

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId)).toMatchObject({
      hp: 0,
      movementSpentFeet: movementFeet(0),
    });
    expect(runtimeCommands(state)).not.toContain("executeDirectedMove");
  });

  test("a creature left too slow for its route is asked again where it goes", () => {
    const window = movePastAlly();
    const { state } = resolved(
      declined(
        window,
        withActiveEffect(window.interrupted, spellTargetId, SLOWED),
      ),
    );

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(0);
    expect(
      requireHole(actOf(state, "executeDirectedMove").initialHoles, "movement"),
    ).toMatchObject({ movementBudgetFeet: movementFeet(20) });
  });

  test("the move goes on, without a save, when the spell ends during the attack", () => {
    const window = movePastAlly();
    const { state } = resolved(
      declined(
        window,
        breakBattleConcentration(window.interrupted, spellCasterId),
      ),
    );

    expect(state.interruptStack).toEqual([]);
    expect(charmed(state)).toBe(false);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
      movementFeet(SPEED_FEET),
    );
  });
});

describe("Compulsion admission", () => {
  const [phase] = compulsionInput.mechanics.phases;
  if (phase === undefined) throw new Error("Expected one phase.");
  const { repeatSaves: _repeatSaves, ...phaseWithoutRepeatSave } = phase;
  const [condition, movement] = phase.onFail.effects;
  const withFailedEffects = (...effects: readonly unknown[]) => ({
    ...phase,
    onFail: { ...phase.onFail, effects },
  });

  function spellWithPhase(changedPhase: object): SpellRecord {
    const unit = decodeUnitRecordSync({
      ...compulsionInput,
      mechanics: { ...compulsionInput.mechanics, phases: [changedPhase] },
    });
    if (unit.kind !== "spell") throw new Error("Expected a Spell record.");
    return unit;
  }

  test("accepts the record as written", () => {
    expect(
      inspectRegisteredSpellMechanicsForTest(spellWithPhase(phase)).tag,
    ).toBe("admitted");
  });

  test.each([
    ["no repeat save", phaseWithoutRepeatSave, "missingRepeat"],
    [
      "a repeat save at the end of the turn",
      {
        ...phase,
        repeatSaves: [
          { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
        ],
      },
      "repeatSave",
    ],
    [
      "another condition",
      withFailedEffects({ ...condition, condition: "paralyzed" }, movement),
      "failedSaveEffect",
    ],
    [
      "a third effect",
      withFailedEffects(condition, movement, movement),
      "failedSaveEffect",
    ],
    [
      "a set number of targets",
      {
        ...phase,
        attachment: {
          ...phase.attachment,
          value: {
            kind: "target",
            selection: {
              mode: "choose_up_to",
              count: 3,
              targetKinds: ["creature"],
            },
          },
        },
      },
      "phaseAttachment",
    ],
  ])("refuses a record with %s", (_, changedPhase, failedFact) => {
    const inspection = inspectRegisteredSpellMechanicsForTest(
      spellWithPhase(changedPhase),
    );

    expect(inspection.tag).toBe("rejected");
    if (inspection.tag !== "rejected") return;
    expect(inspection.issues).toContainEqual(
      expect.objectContaining({ procedure: "saveGatedCondition", failedFact }),
    );
  });
});
