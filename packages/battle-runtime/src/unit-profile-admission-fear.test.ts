import { expectQuestionReadsReactorSenses } from "./opportunity-attack-sight.test-support.ts";
import { statBlockId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { Result } from "effect";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-FEAR fear
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-drop-held-and-dash-away
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  decodeCreatureImmunityDeclarationSync,
  decodeUnitRecordSync,
} from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import fearInput from "../../surface/content/fear.json";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackDamageDispositionFill,
  attackTargetFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleEffectExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  characterAttackSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireOrdinaryFrontier,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import { battleObjectId, battleTablePositionId } from "./identity.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleGroundObjectPlacements } from "./battle-reducer/battle-object-lifecycle.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  executeCompelledFleeMovementFill,
  notTakenFill,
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
  unitLibrary,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission.test-support.ts";

const fearUnitId = "fear";
const allyId = combatantId("fear-ally");
const longswordId = battleObjectId("main:weapon_longsword");
const ROUTE_FEET = 60;

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [spellRecord(fearUnitId)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    targetAttack: null,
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

/** Casts Fear, one save for each target, then answers the holes that follow. */
function castResult(
  session: BattleRuntimeSession,
  outcomes: readonly ReturnType<typeof outcome>[],
  ...fills: readonly BattleFill[]
): BattleResolutionResult {
  const act = spellAct({ session, spellId: fearUnitId, slotLevel: 3 });
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      savingThrowOutcomeFill(
        requireHole(act.initialHoles, "savingThrowOutcome"),
        outcomes,
      ),
      ...fills,
    ],
  });
}

function castAtTarget(session: BattleRuntimeSession = battle()): BattleState {
  return resolved(castResult(session, [outcome(spellTargetId, false)])).state;
}

function targetTurn(session?: BattleRuntimeSession): BattleState {
  return resolved(
    endTurn({ state: castAtTarget(session), actorId: spellCasterId }),
  ).state;
}

function frightened(state: BattleState, id = spellTargetId): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "frightened",
  );
}

function fearEffects(state: BattleState, id = spellTargetId) {
  return requireCombatant(state, id).activeEffects.filter(
    (effect) => effect.kind === "condition",
  );
}

function positionFill(
  hole: Extract<BattleHole, { readonly kind: "compelledDropPosition" }>,
): BattleFill {
  return {
    kind: "compelledDropPosition",
    holeId: hole.holeId,
    value: { positionId: battleTablePositionId("fear-target-space") },
  };
}

function runtimeCommands(state: BattleState): readonly string[] {
  return discoverBattleActCandidates(state).map(({ subject }) =>
    subject.tag === "runtimeCommand" ? subject.command : subject.tag,
  );
}

function fleeAct(state: BattleState) {
  for (const act of discoverBattleActCandidates(state)) {
    if (
      act.subject.tag === "runtimeCommand" &&
      act.subject.command === "executeCompelledFlee"
    ) {
      return { subject: act.subject, initialHoles: act.initialHoles };
    }
  }
  throw new Error("Expected the frightened creature's flight.");
}

type ProvokedAttacks = Parameters<
  typeof executeCompelledFleeMovementFill
>[1]["provokedOpportunityAttacks"];

function flee(
  state: BattleState,
  distanceFeet: number,
  provokedOpportunityAttacks: ProvokedAttacks = [],
): BattleResolutionResult {
  const act = fleeAct(state);
  return resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      executeCompelledFleeMovementFill(
        requireHole(act.initialHoles, "movement"),
        { distanceFeet, provokedOpportunityAttacks },
      ),
    ],
  });
}

function nowhereToMove(state: BattleState): BattleState {
  return resolved(
    resolveBattleSubject({
      state,
      subject: fleeAct(state).subject,
      fills: [
        notTakenFill(requireHole(fleeAct(state).initialHoles, "movement")),
      ],
    }),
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
  effectRef: battleEffectExecutionRefForTest("fear-restrained"),
  sourceProcedureRef: battleProcedureExecutionRefForTest("fear-restrained"),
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
    spellCombiningKey: SpellCombiningKeySchema.make("fear-slowed"),
  },
  effectRef: battleEffectExecutionRefForTest("fear-slowed"),
  sourceProcedureRef: battleProcedureExecutionRefForTest("fear-slowed"),
  sourceCombatantId: spellCasterId,
  expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
} as const satisfies BattleActiveEffect;

function withRestrained(state: BattleState): BattleState {
  return withActiveEffect(state, spellTargetId, RESTRAINED);
}

describe("Fear casting", () => {
  test("is a 30-foot Cone from the caster with a Wisdom save", () => {
    const session = battle();
    const act = spellAct({ session, spellId: fearUnitId, slotLevel: 3 });

    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "saveGatedCondition",
    });
    expect(act.initialHoles).toHaveLength(1);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(save).toMatchObject({ ability: "wis", areaChoices: [] });
    expect(spellHoleInvocation(session, [save])).toMatchObject({
      procedure: "saveGatedCondition",
      targeting: { kind: "selfOriginCone", lengthFeet: 30 },
      effect: {
        kind: "dropHeldAndDashAway",
        expiresAt: {
          kind: "concentration",
          durationTicks: elapsedTimeTicks(10),
        },
      },
    });
  });

  test("a failed save frightens the target while the caster concentrates", () => {
    const state = castAtTarget();

    expect(frightened(state)).toBe(true);
    expect(fearEffects(state)).toEqual([
      expect.objectContaining({
        conditions: ["frightened"],
        sourceCombatantId: spellCasterId,
        turnRestriction: { kind: "dashAwayFromSource", lastFlight: null },
        end: expect.objectContaining({
          kind: "endTurnSave",
          onlyWithoutLineOfSightToSource: true,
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

  test("a successful save neither frightens the target nor makes it drop anything", () => {
    const result = resolved(
      castResult(
        battle({ targetAttack: zeroAbilityWeaponAttack("weapon_longsword") }),
        [outcome(spellTargetId, true)],
      ),
    );

    expect(frightened(result.state)).toBe(false);
    expect(result).not.toHaveProperty("droppedObjects");
    expect(
      requireCombatant(result.state, spellCasterId).concentration,
    ).toBeNull();
  });
});

describe("Fear makes a creature drop what it holds", () => {
  const armed = () =>
    battle({ targetAttack: zeroAbilityWeaponAttack("weapon_longsword") });
  const failure = [outcome(spellTargetId, false)];

  test("the table says where a character's weapon falls before the spell takes hold", () => {
    const session = armed();
    const request = castResult(session, failure);
    const hole = requireResultHole(request, "compelledDropPosition");

    expect(hole).toMatchObject({
      actorId: spellTargetId,
      objectId: longswordId,
    });
    if (request.tag !== "needsHoles") throw new Error("Expected holes.");
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: request.snapshot,
      subject: requireOrdinaryFrontier(request).replaySubject,
      holes: battleResolutionHolesForTest(request),
    });

    const result = resolved(castResult(session, failure, positionFill(hole)));
    expect(result.droppedObjects).toEqual([
      expect.objectContaining({
        kind: "objectDropped",
        actorId: spellTargetId,
        objectId: longswordId,
      }),
    ]);
    expect(battleGroundObjectPlacements(result.state)).toEqual([
      expect.objectContaining({
        objectId: longswordId,
        positionId: battleTablePositionId("fear-target-space"),
      }),
    ]);
    expect(frightened(result.state)).toBe(true);
  });

  test("every creature that fails drops its own things", () => {
    const session = battle({
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
      statBlockTargets: [
        { combatantId: allyId, statBlock: statBlockRecord(), initiative: 5 },
      ],
    });
    const failures = [...failure, outcome(allyId, false)];
    const request = castResult(session, failures);
    const position = requireResultHole(request, "compelledDropPosition");
    const facts = requireResultHole(request, "heldObjectFacts");
    expect(facts).toMatchObject({ actorId: allyId });
    const club = battleObjectId("statblock:main-hand");
    const factsFill = (objectIds: readonly (typeof club)[]): BattleFill => ({
      kind: "heldObjectFacts",
      holeId: facts.holeId,
      value: { objectIds },
    });

    const result = resolved(
      castResult(session, failures, positionFill(position), factsFill([club])),
    );
    expect(result.droppedObjects).toEqual([
      expect.objectContaining({
        actorId: spellTargetId,
        objectId: longswordId,
      }),
      expect.objectContaining({ actorId: allyId, objectId: club }),
    ]);
    expect(frightened(result.state, allyId)).toBe(true);

    expect(
      castResult(
        session,
        failures,
        positionFill(position),
        factsFill([club, club]),
      ),
    ).toMatchObject({
      tag: "invalid",
      message: "Held-object facts must not name an object twice.",
    });
  });

  test("a creature that can't be Frightened still drops its things", () => {
    const goblin = statBlockRecord();
    const session = battle({
      targetStatBlock: {
        ...goblin,
        statBlock: {
          ...goblin.statBlock,
          immunities: decodeCreatureImmunityDeclarationSync({
            conditions: ["frightened"],
          }),
        },
      },
    });
    const facts = requireResultHole(
      castResult(session, failure),
      "heldObjectFacts",
    );
    const sword = battleObjectId("statblock:main-hand");
    const result = resolved(
      castResult(session, failure, {
        kind: "heldObjectFacts",
        holeId: facts.holeId,
        value: { objectIds: [sword] },
      }),
    );

    expect(result.droppedObjects).toEqual([
      expect.objectContaining({ actorId: spellTargetId, objectId: sword }),
    ]);
    expect(frightened(result.state)).toBe(false);
  });

  test("a drop answered for a creature that succeeded is refused", () => {
    const session = armed();
    const hole = requireResultHole(
      castResult(session, failure),
      "compelledDropPosition",
    );

    expect(
      castResult(session, [outcome(spellTargetId, true)], positionFill(hole))
        .tag,
    ).toBe("invalid");
  });
});

describe("Fear on each of the creature's turns", () => {
  test("the creature must flee with a Dash before anything else", () => {
    const state = targetTurn();
    const act = fleeAct(state);

    expect(runtimeCommands(state)).toEqual(["executeCompelledFlee"]);
    expect(requireHole(act.initialHoles, "movement")).toMatchObject({
      movementBudgetFeet: movementFeet(ROUTE_FEET),
    });
    expect(endTurn({ state, actorId: spellTargetId }).tag).toBe("invalid");
  });

  test("the flight takes the Dash action and leaves the rest of the turn", () => {
    const result = resolved(flee(targetTurn(), ROUTE_FEET));
    const fled = result.state;

    expect(result.routeEvents?.map(({ owner }) => owner)).toEqual([
      "battleMovementResource",
      "battleMovementResource",
      "battleActionEconomy",
      "battleInterruptStack",
      "battleActiveEffect",
    ]);
    expect(fled.currentTurnResources.actionResources).toHaveLength(0);
    expect(requireCombatant(fled, spellTargetId).movementSpentFeet).toBe(
      movementFeet(ROUTE_FEET),
    );
    expect(fled.initiative).toEqual(targetTurn().initiative);
    expect(runtimeCommands(fled)).not.toContain("executeCompelledFlee");
    expect(runtimeCommands(fled)).toContain("endTurn");
  });

  test("a flight cut short by the safest route still counts", () => {
    const fled = resolved(flee(targetTurn(), 25)).state;

    expect(fled.currentTurnResources.actionResources).toHaveLength(0);
    expect(runtimeCommands(fled)).not.toContain("executeCompelledFlee");
    expect(runtimeCommands(fled)).toContain("move");
  });

  test("with nowhere to move the creature keeps its action", () => {
    const stayed = nowhereToMove(targetTurn());

    expect(stayed.currentTurnResources.actionResources).toHaveLength(1);
    expect(runtimeCommands(stayed)).not.toContain("executeCompelledFlee");
    expect(runtimeCommands(stayed)).toContain("endTurn");
  });

  test.each([
    ["longer than the Dash allows", ROUTE_FEET + 5],
    ["that goes nowhere", 0],
  ])("refuses a route %s", (_, feet) => {
    expect(flee(targetTurn(), feet).tag).toBe("invalid");
  });

  test("a creature that can't move has its turn", () => {
    const state = withRestrained(targetTurn());

    expect(runtimeCommands(state)).not.toContain("executeCompelledFlee");
    expect(runtimeCommands(state)).toContain("endTurn");
  });

  test("a Prone creature may stand up first", () => {
    const upright = targetTurn();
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
    expect(runtimeCommands(state)).toEqual([
      "executeCompelledFlee",
      "standFromProne",
    ]);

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
    expect(requireHole(fleeAct(stood).initialHoles, "movement")).toMatchObject({
      movementBudgetFeet: movementFeet(45),
    });
  });

  test("it flees again on its next turn", () => {
    const fled = resolved(flee(targetTurn(), ROUTE_FEET)).state;
    const save = requireResultHole(
      endTurn({ state: fled, actorId: spellTargetId }),
      "savingThrowOutcome",
    );
    const casterTurn = resolved(
      endTurn({
        state: fled,
        actorId: spellTargetId,
        fills: [sightFill(save, "withinLineOfSight")],
      }),
    ).state;
    const nextTurn = resolved(
      endTurn({ state: casterTurn, actorId: spellCasterId }),
    ).state;

    expect(runtimeCommands(nextTurn)).toEqual(["executeCompelledFlee"]);
  });
});

function sightFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  lineOfSightToSource: "withinLineOfSight" | "outOfLineOfSight",
  ...outcomes: readonly ReturnType<typeof outcome>[]
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const fill = savingThrowOutcomeFill(hole, outcomes);
  return {
    ...fill,
    value: { outcomes: fill.value.outcomes, lineOfSightToSource },
  };
}

describe("Fear's save at the end of the creature's turn", () => {
  function endOfTurn() {
    const state = nowhereToMove(targetTurn());
    const finish = (...fills: readonly BattleFill[]) =>
      endTurn({ state, actorId: spellTargetId, fills });
    const request = finish();
    return {
      finish,
      request,
      save: requireResultHole(request, "savingThrowOutcome"),
    };
  }

  test("asks the table for the line of sight to the caster", () => {
    const { request, save } = endOfTurn();

    expect(save).toMatchObject({
      ability: "wis",
      conditionEndTurnSave: {
        targetId: spellTargetId,
        conditions: ["frightened"],
        onlyWithoutLineOfSightToSource: true,
      },
    });
    if (request.tag !== "needsHoles") throw new Error("Expected holes.");
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: request.snapshot,
      subject: requireOrdinaryFrontier(request).replaySubject,
      holes: battleResolutionHolesForTest(request),
    });
  });

  test("a creature that sees the caster makes no save and stays frightened", () => {
    const { finish, save } = endOfTurn();
    const { state } = resolved(finish(sightFill(save, "withinLineOfSight")));

    expect(frightened(state)).toBe(true);
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  });

  test.each([
    { succeeded: true, stillFrightened: false },
    { succeeded: false, stillFrightened: true },
  ])(
    "out of sight, a save that succeeds ($succeeded) ends the spell on it",
    ({ succeeded, stillFrightened }) => {
      const { finish, save } = endOfTurn();
      const { state } = resolved(
        finish(
          sightFill(
            save,
            "outOfLineOfSight",
            outcome(spellTargetId, succeeded),
          ),
        ),
      );

      expect(frightened(state)).toBe(stillFrightened);
      expect(
        requireCombatant(state, spellCasterId).concentration !== null,
      ).toBe(stillFrightened);
    },
  );

  test("refuses an answer that doesn't fit the line of sight", () => {
    const { finish, save } = endOfTurn();
    const saved = outcome(spellTargetId, true);

    for (const fill of [
      sightFill(save, "withinLineOfSight", saved),
      sightFill(save, "outOfLineOfSight"),
      savingThrowOutcomeFill(save, [saved]),
    ]) {
      expect(finish(fill).tag).toBe("invalid");
    }
  });
});

test("the casting's own save takes no ruling on line of sight", () => {
  const session = battle();
  const act = spellAct({ session, spellId: fearUnitId, slotLevel: 3 });

  for (const sight of ["withinLineOfSight", "outOfLineOfSight"] as const) {
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          sightFill(
            requireHole(act.initialHoles, "savingThrowOutcome"),
            sight,
            outcome(spellTargetId, false),
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "This Saving Throw doesn't depend on line of sight to its source.",
    });
  }
});

describe("Fear's flight through an Opportunity Attack", () => {
  function fleePastAlly({ targetHp = 50, routeFeet = ROUTE_FEET } = {}) {
    const state = targetTurn(battle({ extraTargetIds: [allyId], targetHp }));
    const fled = flee(state, routeFeet, [
      {
        reactorId: allyId,
        distanceFeet: movementFeet(5),
        ...attackExecutionSelectionForSubjectForTest(
          characterAttackSubjectForTest(state, allyId, "Unarmed Strike"),
        ),
      },
    ]);
    if (fled.tag !== "needsHoles") throw new Error("Expected a reaction.");
    return {
      interrupted: fled.state,
      reaction: requireResultHole(fled, "interruptDecision"),
    };
  }

  function hitByAlly(
    flight: Parameters<typeof fleePastAlly>[0] = {},
  ): BattleState {
    const { interrupted, reaction } = fleePastAlly(flight);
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
    return resolved(
      result.tag === "resolved"
        ? result
        : hit(
            attackDamageDispositionFill(
              requireResultHole(result, "attackDamageDisposition"),
              { kind: "ordinaryDamage" },
            ),
          ),
    ).state;
  }

  test("the flight's question names who could make an Opportunity Attack", () => {
    const state = targetTurn(battle({ extraTargetIds: [allyId] }));
    const hole = requireHole(fleeAct(state).initialHoles, "movement");
    expect(hole.opportunityAttackReactors).toContainEqual({
      reactorId: allyId,
      reachesFeet: [movementFeet(5)],
      factRequests: [{ field: "cover" }, { field: "moverSightFacts" }],
    });
    expectQuestionReadsReactorSenses(state, allyId, (resolve) =>
      resolve.subject(fleeAct(state).subject, []),
    );
    const fled = flee(state, ROUTE_FEET, [
      { reactorId: allyId, distanceFeet: movementFeet(5) },
    ]);
    expect(requireResultHole(fled, "interruptDecision")).toMatchObject({
      kind: "interruptDecision",
    });
  });

  test("the flight goes on after the attack is declined", () => {
    const { interrupted, reaction } = fleePastAlly();
    const { state } = resolved(
      resolveBattleInterrupt({
        state: interrupted,
        fill: interruptDecisionFill(reaction, {
          kind: "decline",
          responderId: allyId,
        }),
      }),
    );

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
      movementFeet(ROUTE_FEET),
    );
    expect(state.currentTurnResources.actionResources).toHaveLength(0);
    expect(runtimeCommands(state)).not.toContain("executeCompelledFlee");
  });

  test("the flight goes on after a hit", () => {
    const state = hitByAlly();

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId)).toMatchObject({
      hp: 49,
      movementSpentFeet: movementFeet(ROUTE_FEET),
    });
  });

  test.each([ROUTE_FEET, 30])(
    "a creature the attack drops to 0 Hit Points stays where it is, on a route of %i feet",
    (routeFeet) => {
      const state = hitByAlly({ targetHp: 1, routeFeet });

      expect(state.interruptStack).toEqual([]);
      expect(requireCombatant(state, spellTargetId)).toMatchObject({
        hp: 0,
        movementSpentFeet: movementFeet(0),
      });
      expect(runtimeCommands(state)).not.toContain("executeCompelledFlee");
    },
  );

  test("a creature left too slow for its route is asked again where it flees", () => {
    const { interrupted, reaction } = fleePastAlly();
    const { state } = resolved(
      resolveBattleInterrupt({
        state: withActiveEffect(interrupted, spellTargetId, SLOWED),
        fill: interruptDecisionFill(reaction, {
          kind: "decline",
          responderId: allyId,
        }),
      }),
    );

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(0);
    expect(state.currentTurnResources.actionResources).toHaveLength(0);
    expect(requireHole(fleeAct(state).initialHoles, "movement")).toMatchObject({
      movementBudgetFeet: movementFeet(50),
    });

    const fled = resolved(flee(state, 50)).state;
    expect(runtimeCommands(fled)).not.toContain("executeCompelledFlee");
  });

  test("a creature left too slow by an attack that also ends the spell stays where it is", () => {
    const { interrupted, reaction } = fleePastAlly();
    const { state } = resolved(
      resolveBattleInterrupt({
        state: breakBattleConcentration(
          withActiveEffect(interrupted, spellTargetId, SLOWED),
          spellCasterId,
        ),
        fill: interruptDecisionFill(reaction, {
          kind: "decline",
          responderId: allyId,
        }),
      }),
    );

    expect(state.interruptStack).toEqual([]);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(0);
    expect(runtimeCommands(state)).toContain("endTurn");
    expect(runtimeCommands(state)).not.toContain("executeCompelledFlee");
  });

  test("a flight goes on when the spell ends during the attack", () => {
    const { interrupted, reaction } = fleePastAlly();
    const { state } = resolved(
      resolveBattleInterrupt({
        state: breakBattleConcentration(interrupted, spellCasterId),
        fill: interruptDecisionFill(reaction, {
          kind: "decline",
          responderId: allyId,
        }),
      }),
    );

    expect(state.interruptStack).toEqual([]);
    expect(frightened(state)).toBe(false);
    expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
      movementFeet(ROUTE_FEET),
    );
  });
});

describe("Fear beside other compulsions", () => {
  const secondCasterId = combatantId("fear-second-caster");

  test("a creature under two castings flees once each turn", () => {
    const state = targetTurn(battle({ extraTargetIds: [secondCasterId] }));
    const [first] = fearEffects(state);
    if (first === undefined) throw new Error("Expected Fear.");
    const both = withActiveEffect(state, spellTargetId, {
      ...first,
      effectRef: battleEffectExecutionRefForTest("second-fear"),
      sourceCombatantId: secondCasterId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("second-fear"),
    });
    expect(runtimeCommands(both)).toEqual([
      "executeCompelledFlee",
      "executeCompelledFlee",
    ]);

    const act = fleeAct(both);
    const hole = requireHole(act.initialHoles, "movement");
    expect(hole.frightenedSourceIds).toEqual([secondCasterId]);
    const route = executeCompelledFleeMovementFill(hole, {
      distanceFeet: ROUTE_FEET,
      provokedOpportunityAttacks: [],
    });
    expect(
      resolveBattleSubject({
        state: both,
        subject: act.subject,
        fills: [route],
      }).tag,
    ).toBe("invalid");
    expect(
      resolveBattleSubject({
        state: both,
        subject: act.subject,
        fills: [
          {
            ...route,
            value: {
              ...route.value,
              frightenedSourceApproaches: [
                { sourceId: secondCasterId, movesCloser: true },
              ],
            },
          },
        ],
      }).tag,
    ).toBe("invalid");
    // This route goes away from the selected caster and comes no closer to
    // the other source; that separate whole-route fact is explicitly supplied.
    const fled = resolved(
      resolveBattleSubject({
        state: both,
        subject: act.subject,
        fills: [
          {
            ...route,
            value: {
              ...route.value,
              frightenedSourceApproaches: (hole.frightenedSourceIds ?? []).map(
                (sourceId) => ({ sourceId, movesCloser: false }),
              ),
            },
          },
        ],
      }),
    ).state;
    expect(runtimeCommands(fled)).not.toContain("executeCompelledFlee");
  });

  test("Command's Flee comes first and uses up the turn", () => {
    const state = targetTurn();
    const commanded = withActiveEffect(state, spellTargetId, {
      kind: "compelledNextTurnBehavior",
      effectRef: battleEffectExecutionRefForTest("fear-command"),
      sourceCombatantId: spellCasterId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("fear-command"),
      option: "flee",
      expiresAt: {
        kind: "endOfTurn",
        combatantId: spellTargetId,
        round: state.initiative.round,
      },
    });
    expect(fleeAct(commanded).subject.effectRef).toBe(
      battleEffectExecutionRefForTest("fear-command"),
    );
    expect(
      requireHole(fleeAct(commanded).initialHoles, "movement"),
    ).toMatchObject({ movementBudgetFeet: movementFeet(30) });

    expect(
      requireResultHole(flee(commanded, 30), "savingThrowOutcome"),
    ).toMatchObject({
      conditionEndTurnSave: { onlyWithoutLineOfSightToSource: true },
    });
  });

  test("a creature that has spent its action flees with the movement it has", () => {
    const state = targetTurn();
    const spent: BattleState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        actionResources: [],
      },
    };

    expect(requireHole(fleeAct(spent).initialHoles, "movement")).toMatchObject({
      movementBudgetFeet: movementFeet(30),
    });
    const fled = resolved(flee(spent, 30)).state;
    expect(runtimeCommands(fled)).not.toContain("executeCompelledFlee");
  });

  test("the spell ending ends the flight", () => {
    const freed = breakBattleConcentration(targetTurn(), spellCasterId);

    expect(frightened(freed)).toBe(false);
    expect(runtimeCommands(freed)).not.toContain("executeCompelledFlee");
  });
});

describe("Fear's save and Self-Restoration", () => {
  test.each([
    { order: "fearFirst", sight: "withinLineOfSight", freed: false },
    { order: "fearFirst", sight: "outOfLineOfSight", freed: true },
    { order: "restorationFirst", sight: "outOfLineOfSight", freed: true },
  ] as const)(
    "a Monk orders them: $order, $sight",
    ({ order, sight, freed }) => {
      const state = nowhereToMove(
        targetTurn(
          battle({
            targetClassLevels: [{ className: "monk", level: 10 }],
            targetConditions: ["poisoned"],
            targetUnitRefs: [
              {
                unit: unitLibrary.requireUnit("monk_self_restoration"),
                supportProfiles: ["selfRestorationAtTurnEnd"],
              },
            ],
          }),
        ),
      );
      const fills: BattleFill[] = [];
      const finish = () =>
        endTurn({ state, actorId: spellTargetId, fills: [...fills] });
      const ordering = requireResultHole(finish(), "endTurnOccurrenceOrder");
      const occurrences = [...ordering.occurrences].sort(
        (left, right) =>
          Number(left.kind === "selfRestoration") -
          Number(right.kind === "selfRestoration"),
      );
      const [fear, restoration] = occurrences;
      if (fear === undefined || restoration === undefined) {
        throw new Error("Expected two occurrences.");
      }
      fills.push({
        kind: "endTurnOccurrenceOrder",
        holeId: ordering.holeId,
        value: {
          occurrenceIds:
            order === "fearFirst"
              ? [fear.occurrenceId, restoration.occurrenceId]
              : [restoration.occurrenceId, fear.occurrenceId],
        },
      });
      const answerFear = () => {
        const save = requireResultHole(finish(), "savingThrowOutcome");
        fills.push(
          sight === "outOfLineOfSight"
            ? sightFill(save, sight, outcome(spellTargetId, true))
            : sightFill(save, sight),
        );
      };
      const answerRestoration = () => {
        const { holeId } = requireResultHole(finish(), "selfRestorationChoice");
        fills.push({
          kind: "selfRestorationChoice",
          holeId,
          value: { kind: "remove", condition: "poisoned" },
        });
      };
      for (const answer of order === "fearFirst"
        ? [answerFear, answerRestoration]
        : [answerRestoration, answerFear]) {
        answer();
      }

      expect(frightened(resolved(finish()).state)).toBe(!freed);
    },
  );
});

describe("Fear admission", () => {
  const [phase] = fearInput.mechanics.phases;
  if (phase === undefined) throw new Error("Expected one phase.");
  const { repeatSaves, ...phaseWithoutRepeatSave } = phase;
  const [drop, condition, dash] = phase.onFail.effects;
  const withFailedEffects = (...effects: readonly unknown[]) => ({
    ...phase,
    onFail: { ...phase.onFail, effects },
  });

  function spellWithPhase(changedPhase: object): SpellRecord {
    const unit = decodeUnitRecordSync({
      ...fearInput,
      mechanics: { ...fearInput.mechanics, phases: [changedPhase] },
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
      "a repeat save made in the caster's sight too",
      {
        ...phase,
        repeatSaves: repeatSaves.map(({ onlyWhen: _, ...save }) => save),
      },
      "repeatSave",
    ],
    ["nothing dropped", withFailedEffects(condition, dash), "failedSaveEffect"],
    [
      "another condition",
      withFailedEffects(drop, { ...condition, condition: "charmed" }, dash),
      "failedSaveEffect",
    ],
    [
      "a longer Cone",
      {
        ...phase,
        attachment: {
          ...phase.attachment,
          shape: { kind: "cone", lengthFeet: 60 },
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

describe("Fear drops only explicitly held counted thrown Gear", () => {
  const ogre = () =>
    assertStatBlockForTest(statBlockCatalog, statBlockId("stat_block_ogre"));
  function setup() {
    const session = battle({
      statBlockTargets: [
        { combatantId: allyId, statBlock: ogre(), initiative: 5 },
      ],
    });
    const failures = [outcome(allyId, false)];
    const request = castResult(session, failures);
    const hole = requireResultHole(request, "heldObjectFacts");
    const pool = hole.countedThrownGear?.[0];
    if (pool === undefined)
      throw new Error("Ogre must offer its finite Javelin pool");
    const objectId = battleObjectId("table:held-javelins");
    const fill = (quantity: number): BattleFill => ({
      kind: "heldObjectFacts",
      holeId: hole.holeId,
      value: {
        objectIds: [objectId],
        droppedThrownGear: [
          {
            objectId,
            resourcePoolRef: pool.resourcePoolRef,
            quantity: PositiveInteger(quantity),
          },
        ],
      },
    });
    return { session, failures, hole, pool, fill };
  }
  test("after Fear drops the last Javelins, later melee and ranged Javelin attacks disappear", () => {
    const { session, failures, pool, fill } = setup();
    const before = attackActionOptionsForActor(session.state, allyId).filter(
      (a) => a.kind === "statBlockAttack" && a.meleeOrRanged,
    );
    expect(before).toHaveLength(4);
    expect(
      new Set(
        before.flatMap((option) =>
          option.kind === "statBlockAttack" ? [option.attack.attackType] : [],
        ),
      ),
    ).toEqual(new Set(["melee", "ranged"]));
    const result = resolved(
      castResult(session, failures, fill(Number(pool.remaining))),
    );
    expect(
      attackActionOptionsForActor(result.state, allyId).filter(
        (a) => a.kind === "statBlockAttack" && a.meleeOrRanged,
      ),
    ).toHaveLength(0);
    expect(
      attackActionOptionsForActor(result.state, allyId).length,
    ).toBeGreaterThan(0);
  });
  test("unheld spare Javelins remain usable", () => {
    const { session, failures, pool, fill } = setup();
    expect(Number(pool.remaining)).toBeGreaterThan(1);
    const result = resolved(castResult(session, failures, fill(1)));
    const actor = requireCombatant(result.state, allyId);
    if (actor.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block");
    expect(
      actor.origin.execution.resourcePools.find(
        (p) => p.resourcePoolRef === pool.resourcePoolRef,
      ),
    ).toMatchObject({ usesRemaining: Number(pool.remaining) - 1 });
    expect(
      attackActionOptionsForActor(result.state, allyId).filter(
        (a) => a.kind === "statBlockAttack" && a.meleeOrRanged,
      ),
    ).toHaveLength(4);
  });
  test("an unrelated dropped object cannot spend a Gear pool", () => {
    const { session, failures, fill } = setup();
    const original = fill(1);
    if (original.kind !== "heldObjectFacts")
      throw new Error("Expected held object facts");
    expect(
      castResult(session, failures, {
        ...original,
        value: {
          ...original.value,
          objectIds: [battleObjectId("unrelated-object")],
        },
      }),
    ).toMatchObject({ tag: "invalid" });
  });
  test("an explicit empty witness preserves all unheld spare Gear", () => {
    const { session, failures, hole } = setup();
    const result = resolved(
      castResult(session, failures, {
        kind: "heldObjectFacts",
        holeId: hole.holeId,
        value: { objectIds: [], droppedThrownGear: [] },
      }),
    );
    expect(
      attackActionOptionsForActor(result.state, allyId).filter(
        (a) => a.kind === "statBlockAttack" && a.meleeOrRanged,
      ),
    ).toHaveLength(4);
  });
  test("overdraft and missing explicit Gear witness are rejected without changing stock", () => {
    const { session, failures, hole, pool, fill } = setup();
    expect(
      castResult(session, failures, fill(Number(pool.remaining) + 1)),
    ).toMatchObject({ tag: "invalid" });
    expect(
      castResult(session, failures, {
        kind: "heldObjectFacts",
        holeId: hole.holeId,
        value: { objectIds: [] },
      }),
    ).toMatchObject({ tag: "invalid" });
    expect(
      attackActionOptionsForActor(session.state, allyId).filter(
        (a) => a.kind === "statBlockAttack" && a.meleeOrRanged,
      ),
    ).toHaveLength(4);
  });
});

describe("Frightened checks its own source before an attack", () => {
  test("an actual Fear target attacking a third creature asks about the caster, then qualifies the roll", () => {
    const state = nowhereToMove(
      targetTurn(
        battle({
          statBlockTargets: [
            {
              combatantId: allyId,
              statBlock: statBlockRecord(),
              initiative: 5,
            },
          ],
        }),
      ),
    );
    const subject = characterAttackSubjectForTest(
      state,
      spellTargetId,
      "Unarmed Strike",
    );
    const first = resolveBattleSubject({ state, subject, fills: [] });
    const target = attackTargetFill(
      requireResultHole(first, "targetChoice"),
      spellTargetId,
      allyId,
    );
    const question = resolveBattleSubject({ state, subject, fills: [target] });
    const sight = requireResultHole(question, "frightenedSourceSight");
    expect(sight).toMatchObject({
      rollerId: spellTargetId,
      sourceIds: [spellCasterId],
    });
    const answer = (
      sourceId: CombatantId,
      hasSightLine: boolean,
    ): BattleFill => ({
      kind: "frightenedSourceSight",
      holeId: sight.holeId,
      value: {
        sourceFacts: [
          {
            sourceId,
            spatial: {
              distanceFeet: movementFeet(30),
              cover: "none",
              hasSightLine,
              illumination: "brightLight",
            },
          },
        ],
      },
    });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [target, answer(allyId, true)],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const inSight = resolveBattleSubject({
      state,
      subject,
      fills: [target, answer(spellCasterId, true)],
    });
    const roll = requireResultHole(inSight, "attackRoll");
    expect(roll.rollMode).toBe("disadvantage");
    if (inSight.tag !== "needsHoles")
      throw Error("Expected qualified pending roll");
    expect(
      resolveBattleSubject({
        state: inSight.state,
        subject,
        fills: [target, answer(spellCasterId, true)],
      }).tag,
    ).toBe("needsHoles");
    expect(
      resolveBattleSubject({
        state: inSight.state,
        subject,
        fills: [target, answer(spellCasterId, false)],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const fearful = requireCombatant(inSight.state, spellTargetId);
    const changedSourceState = {
      ...inSight.state,
      combatants: new Map(inSight.state.combatants).set(spellTargetId, {
        ...fearful,
        activeEffects: fearful.activeEffects.map((effect) =>
          effect.kind === "condition" &&
          effect.sourceCombatantId === spellCasterId
            ? { ...effect, sourceCombatantId: allyId }
            : effect,
        ),
      }),
    };
    expect(
      resolveBattleSubject({
        state: changedSourceState,
        subject,
        fills: [target, attackRollFill(roll, { total: 1, naturalD20: 1 })],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          target,
          attackRollFill(roll, {
            total: 1,
            naturalD20: 1,
            rollMode: "disadvantage",
            rolledD20s: { first: 1, second: 7 },
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const outOfSight = resolveBattleSubject({
      state,
      subject,
      fills: [target, answer(spellCasterId, false)],
    });
    expect(
      requireResultHole(outOfSight, "attackRoll").rollMode,
    ).toBeUndefined();
    const accepted = resolveBattleSubject({
      state,
      subject,
      fills: [
        target,
        answer(spellCasterId, true),
        attackRollFill(roll, {
          total: 1,
          naturalD20: 1,
          rollMode: "disadvantage",
          rolledD20s: { first: 1, second: 7 },
        }),
      ],
    });
    expect(accepted.tag).not.toBe("invalid");
  });
});

test("an accepted fear-source sight answer survives a saved pending attack and replay", () => {
  const session = battle();
  const state = nowhereToMove(targetTurn(session));
  const subject = characterAttackSubjectForTest(
    state,
    spellTargetId,
    "Unarmed Strike",
  );
  const target = attackTargetFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    spellTargetId,
    spellCasterId,
  );
  const sight = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "frightenedSourceSight",
  );
  const answer = {
    kind: "frightenedSourceSight",
    holeId: sight.holeId,
    value: {
      sourceFacts: [
        {
          sourceId: spellCasterId,
          spatial: {
            distanceFeet: movementFeet(5),
            cover: "none",
            hasSightLine: true,
            illumination: "brightLight",
          },
        },
      ],
    },
  } as const satisfies BattleFill;
  const pending = settleBattleRuntimeTransaction({
    session: battleRuntimeSessionForTest({ state, context: session.context }),
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [target, answer] },
  });
  if (pending.tag !== "needsHoles")
    throw Error(`Expected pending attack, got ${pending.tag}`);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    ),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(saved)),
  );
  const roll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [target, answer] }),
    "attackRoll",
  );
  const finished = settleBattleRuntimeTransaction({
    session: restored.session,
    transaction: restored.transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        attackRollFill(roll, {
          total: 1,
          naturalD20: 1,
          rollMode: "disadvantage",
          rolledD20s: { first: 1, second: 7 },
        }),
      ],
    },
  });
  expect(finished.tag).toBe("settled");
});
