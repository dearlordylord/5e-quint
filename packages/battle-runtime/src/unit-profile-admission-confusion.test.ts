// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-confusion
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-CONFUSION confusion
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { describe, expect, test } from "vitest";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import { statBlockCatalog } from "./battle-runtime.test-support.ts";

import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
  concentrationSavingThrowFill,
  monsterMultiattackStatBlock,
  requireNeedsHoles,
  requireOrdinaryFrontier,
  requireResolved,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { combatantCanTakeReactions } from "./battle-reducer/creature-state.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  battleFrontierInterruptDecisionForState,
  resolveBattleInterrupt,
} from "./index.ts";
import {
  attackAct,
  attackNames,
  canMove,
  castConfusion,
  clubbedTarget,
  confusedTargetTurn,
  confusionAct,
  confusionBattle,
  confusionUnitId,
  endTurnWithSave,
  isConfused,
  missWithAttack,
  saveFill,
  targetActs,
  targetedAttack,
  turnWithRolls,
  withState,
} from "./confusion.test-support.ts";

test("Magic Resistance applies to Confusion's initial and repeat saves", () => {
  const input = {
    targetStatBlock: assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_satyr"),
    ),
  };
  const initial = confusionAct(confusionBattle(input));
  expect(
    requireHole(initial.initialHoles, "savingThrowOutcome").targetRollModes,
  ).toContainEqual(
    expect.objectContaining({
      targetId: spellTargetId,
      rollMode: "advantage",
    }),
  );
  const turn = confusedTargetTurn(input, [9]);
  const repeat = requireResultHole(
    endTurn({ state: turn.state, actorId: spellTargetId }),
    "savingThrowOutcome",
  );
  expect(repeat.targetRollModes).toContainEqual(
    expect.objectContaining({
      targetId: spellTargetId,
      rollMode: "advantage",
    }),
  );
});
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackRollFill,
  combatantId,
  damageRollFillWithGroups,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  extraAttackBattleUnitRef,
  interruptDecisionFill,
  maybeSpellAct,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  shieldUnitId,
  singleTargetSavingThrowOutcomeFill,
  snapshotBattle,
  spellCasterId,
  spellTargetId,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission.test-support.ts";

const extraTargetId = combatantId("unit-profile-confusion-extra-target");

type Act = ReturnType<typeof discoverBattleActs>[number];

describe("Confusion's casting", () => {
  test("is offered from a level 4 slot up", () => {
    const session = confusionBattle({
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
        { spellLevel: 5, count: 1 },
      ],
    });

    expect(
      ([3, 4, 5] as const).map(
        (slotLevel) =>
          maybeSpellAct({ session, spellId: confusionUnitId, slotLevel }) !==
          undefined,
      ),
    ).toEqual([false, true, true]);
  });

  test("affects the creatures in the Sphere that fail the save, and starts Concentration", () => {
    const session = confusionBattle({ extraTargetIds: [extraTargetId] });
    const act = confusionAct(session);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(save).toMatchObject({
      label: "Spell point-origin Sphere Saving Throw outcomes",
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
      outcomeTargeting: "area",
    });

    const state = castConfusion(session, {
      failed: [spellTargetId],
      succeeded: [extraTargetId],
    });

    const target = requireCombatant(state, spellTargetId);
    expect(target.activeEffects).toEqual([
      {
        kind: "rolledTurnBehavior",
        effectRef: target.activeEffects[0]?.effectRef,
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    ]);
    expect(requireCombatant(state, extraTargetId).activeEffects).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toEqual({
      sourceProcedureRef: act.subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(combatantCanTakeReactions(state, target)).toBe(false);
    expect(
      combatantCanTakeReactions(state, requireCombatant(state, extraTargetId)),
    ).toBe(true);
  });

  test("spends the slot without Concentration when every creature saves", () => {
    const state = castConfusion(confusionBattle(), {
      succeeded: [spellTargetId],
    });

    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(state.currentTurnResources.spellSlotUsesThisTurn).toEqual([
      { kind: "committed", combatantId: spellCasterId },
    ]);
    expect(
      requireResolved(endTurn({ state, actorId: spellCasterId })).snapshot.turn
        .rolledTurnBehavior,
    ).toBeNull();
  });

  test("takes no fill besides the area's saves", () => {
    const session = confusionBattle();
    const act = confusionAct(session);

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          saveFill(act, { failed: [spellTargetId] }),
          {
            kind: "targetChoice",
            holeId: requireHole(act.initialHoles, "savingThrowOutcome").holeId,
            value: spellTargetId,
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test.each([
    ["ends", true],
    ["goes on", false],
  ])("%s when Counterspell is offered in its window", (_, counter) => {
    const session = confusionBattle({
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const act = confusionAct(session);
    const fills: BattleFill[] = [
      saveFill(act, { failed: [spellTargetId] }),
      {
        kind: "targetSpatialFacts",
        holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(session)],
      },
    ];
    const window = requireNeedsHoles(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      }),
    );

    const decided = requireResolved(
      counter
        ? reactionCast(window, [
            { targetId: spellCasterId, succeeded: false, withoutRoll: true },
          ])
        : resolveBattleInterrupt({
            state: window.state,
            fill: interruptDecisionFill(
              requireResultHole(window, "interruptDecision"),
              { kind: "decline", responderId: spellTargetId },
            ),
          }),
    );

    expect(isConfused(decided.state, spellTargetId)).toBe(!counter);
  });

  test("affects its own caster in the Sphere, whose Bonus Action goes at once", () => {
    const state = castConfusion(confusionBattle(), {
      failed: [spellCasterId],
    });

    expect(canSpendBonusAction(state.currentTurnResources)).toBe(false);
    // The caster is on the turn it cast in, so there is nothing to roll yet.
    expect(snapshotBattle(state).turn.rolledTurnBehavior).toBeNull();
    expect(canMove(state, spellCasterId)).toBe(true);
    const ended = endTurn({ state, actorId: spellCasterId });
    expect(requireResultHole(ended, "savingThrowOutcome")).toHaveProperty(
      "turnConstraintEndTurnSave.targetId",
      spellCasterId,
    );
  });
});

describe("Confusion's roll at the start of a turn", () => {
  test("asks for 1d10, and for 1d4 only on a 1", () => {
    const state = castConfusion(confusionBattle(), { failed: [spellTargetId] });
    const asked = requireNeedsHoles(endTurn({ state, actorId: spellCasterId }));
    const behavior = requireResultHole(asked, "rolledDice");
    const [effect] = requireCombatant(state, spellTargetId).activeEffects;
    expect(behavior).toMatchObject({
      label: "Turn behavior (1d10)",
      rolledTurnBehavior: {
        targetId: spellTargetId,
        effectRef: effect?.effectRef,
        sourceCombatantId: spellCasterId,
        roll: { kind: "behavior", expr: { dice: 1, dieSize: 10 } },
      },
    });
    assertHolesDecode(asked);

    const fills = [damageRollFillWithGroups(behavior, [[1]])];
    const direction = requireNeedsHoles(
      endTurn({ state, actorId: spellCasterId, fills }),
    );
    expect(battleResolutionHolesForTest(direction)).toEqual([
      expect.objectContaining({
        label: "Turn direction (1d4)",
        rolledTurnBehavior: expect.objectContaining({
          roll: { kind: "direction", expr: { dice: 1, dieSize: 4 } },
        }),
      }),
    ]);
    assertHolesDecode(direction);
  });

  test.each([
    [1, "north"],
    [2, "east"],
    [3, "south"],
    [4, "west"],
  ])("turns a %i on the direction die into %s", (face, direction) => {
    expect(
      snapshotBattle(confusedTargetTurn({}, [1, face]).state).turn
        .rolledTurnBehavior,
    ).toEqual({ kind: "moveInRolledDirection", direction });
  });

  test.each([
    [2, "noMovementOrAction"],
    [6, "noMovementOrAction"],
    [7, "oneMeleeAttackAgainstRandomCreature"],
    [8, "oneMeleeAttackAgainstRandomCreature"],
    [9, "creatureChooses"],
    [10, "creatureChooses"],
  ])("turns a %i on the d10 into %s", (face, kind) => {
    const { state } = confusedTargetTurn({}, [face]);
    expect(snapshotBattle(state).turn.rolledTurnBehavior).toEqual({ kind });
  });

  test.each([
    ["a face off the die", [[11]]],
    ["two dice", [[2, 3]]],
  ])("rejects %s", (_, groups) => {
    const state = castConfusion(confusionBattle(), { failed: [spellTargetId] });
    const roll = requireResultHole(
      endTurn({ state, actorId: spellCasterId }),
      "rolledDice",
    );
    expect(
      endTurn({
        state,
        actorId: spellCasterId,
        fills: [damageRollFillWithGroups(roll, groups)],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("is made again on the creature's next turn", () => {
    const first = confusedTargetTurn({}, [9]);
    const failed = requireResolved(
      endTurnWithSave(first.state, spellTargetId, false),
    );
    expect(failed.snapshot.turn.rolledTurnBehavior).toBeNull();
    expect(
      requireResultHole(
        endTurn({ state: failed.state, actorId: spellCasterId }),
        "rolledDice",
      ).label,
    ).toBe("Turn behavior (1d10)");
  });
});

describe("a turn under Confusion", () => {
  test("on a 1, the creature moves and takes no action", () => {
    const session = confusedTargetTurn(clubbedTarget, [1, 2]);

    expect(targetActs(session)).not.toContain("action:attack");
    expect(targetActs(session)).not.toContain("action:dodge");
    expect(targetActs(session)).toContain("command:move");
    const moved = requireResolved(moveTarget(session));
    expect(
      Number(requireCombatant(moved.state, spellTargetId).movementSpentFeet),
    ).toBe(30);
    expectActionRejected(session, "dodge");
  });

  test("on a 2 to 6, the creature neither moves nor takes an action", () => {
    const session = confusedTargetTurn(clubbedTarget, [4]);

    expect(targetActs(session)).toEqual(TURN_WITHOUT_MOVE_OR_ACTION);
    expect(canMove(session.state, spellTargetId)).toBe(false);
    expectActionRejected(session, "dodge");
    expectActionRejected(session, "attack");
    expect(moveTarget(session)).toMatchObject({
      tag: "invalid",
      message:
        "The creature rolled to neither move nor take an action this turn.",
    });
  });

  test("on a 7 or 8, the creature makes one melee attack, even with Extra Attack", () => {
    const session = confusedTargetTurn(
      { ...clubbedTarget, targetUnitRefs: [extraAttackBattleUnitRef()] },
      [7],
    );
    expect(targetActs(session)).toEqual([
      "action:attack",
      ...TURN_WITHOUT_MOVE_OR_ACTION,
    ]);
    expect(moveTarget(session)).toMatchObject({ tag: "invalid" });
    expectActionRejected(session, "dodge");

    const attacked = requireResolved(missWithAttack(session, "Club"));
    const after = battleRuntimeSessionForTest({
      ...session,
      state: attacked.state,
    });
    expect(canSpendAction(attacked.state.currentTurnResources, "attack")).toBe(
      true,
    );
    // The weapon change is part of that one attack.
    expect(targetActs(after)).toEqual([
      "command:changeWeaponAfterAttack",
      ...TURN_WITHOUT_MOVE_OR_ACTION,
    ]);
    expect(
      resolveBattleSubject({
        state: attacked.state,
        subject: attackAct(session, "Club").subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The creature rolled to not move, and take the Attack action to make one melee attack against a random creature within reach this turn.",
    });
  });

  test("on a 7 or 8, a ranged attack isn't offered or allowed", () => {
    const input = { targetAttack: zeroAbilityWeaponAttack("weapon_shortbow") };
    const free = confusedTargetTurn(input, [9]);
    const session = confusedTargetTurn(input, [8]);
    const shortbow = attackAct(free, "Shortbow");

    expect(attackNames(free)).toContain("Shortbow");
    expect(attackNames(session)).not.toContain("Shortbow");
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: shortbow.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The creature rolled to make one melee attack this turn.",
    });
  });

  test("on a 7 or 8, the attack's target is a creature and never an object", () => {
    const acceptsObject = (face: number) => {
      const session = confusedTargetTurn(clubbedTarget, [face]);
      const target = requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: attackAct(session, "Club").subject,
          fills: [],
        }),
        "targetChoice",
      );
      return target.attack?.acceptsObjectTarget ?? false;
    };

    expect([acceptsObject(9), acceptsObject(7)]).toEqual([true, false]);
  });

  test("on a 7 or 8, a monster makes one of its melee attacks and not its Multiattack", () => {
    const input = { targetStatBlock: monsterMultiattackStatBlock() };
    expect(targetActs(confusedTargetTurn(input, [9]))).toContain(
      "action:multiattack",
    );

    const session = confusedTargetTurn(input, [7]);
    expect(targetActs(session)).not.toContain("action:multiattack");
    expect(attackNames(session)).toEqual(["Scimitar", "Unarmed Strike"]);
    const attacked = requireResolved(missWithAttack(session, "Scimitar"));
    expect(
      attackNames(
        battleRuntimeSessionForTest({ ...session, state: attacked.state }),
      ),
    ).toEqual([]);
  });

  test("on a 7 or 8, the attack goes on after a Reaction to it", () => {
    const session = confusedTargetTurn(
      {
        ...clubbedTarget,
        preparedSpells: [
          spellRecord(confusionUnitId),
          spellRecord(shieldUnitId),
        ],
        spellSlots: [
          { spellLevel: 1, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      },
      [7],
    );
    const { subject, fills, roll } = targetedAttack(session, "Club");
    const window = requireNeedsHoles(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [...fills, attackRollFill(roll, { total: 12, naturalD20: 12 })],
      }),
    );

    const declined = resolveBattleInterrupt({
      state: window.state,
      fill: interruptDecisionFill(
        requireResultHole(window, "interruptDecision"),
        { kind: "decline", responderId: spellCasterId },
      ),
    });
    const damaged = resolveBattleSubject({
      state: requireNeedsHoles(declined).state,
      subject,
      fills: [
        damageRollFillWithGroups(requireResultHole(declined, "rolledDice"), [
          [1],
        ]),
      ],
    });
    expect(
      requireResultHole(damaged, "concentrationSavingThrow"),
    ).toBeDefined();
    const shielded = requireResolved(reactionCast(window));
    expect(shielded.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  });

  test("on a 9 or 10, the creature chooses, but has no Bonus Action", () => {
    const session = confusedTargetTurn(clubbedTarget, [10]);

    expect(targetActs(session)).toEqual(
      expect.arrayContaining(["action:attack", "action:dodge", "command:move"]),
    );
    expect(canSpendBonusAction(session.state.currentTurnResources)).toBe(false);
  });

  test("frees the creature for the rest of its turn when the spell ends", () => {
    const session = confusedTargetTurn(clubbedTarget, [7]);
    const state = clubEndsConcentration(session, spellCasterId);

    expect(isConfused(state, spellTargetId)).toBe(false);
    expect(canMove(state, spellTargetId)).toBe(true);
    expect(canSpendBonusAction(state.currentTurnResources)).toBe(true);
    expect(snapshotBattle(state).turn.rolledTurnBehavior).toBeNull();
  });

  test("keeps the roll while an earlier casting is still on the creature", () => {
    const session = twiceConfusedTargetTurn(clubbedTarget, 7);
    const state = clubEndsConcentration(session, extraTargetId);

    expect(
      requireCombatant(state, spellTargetId).activeEffects.map(
        ({ sourceCombatantId }) => sourceCombatantId,
      ),
    ).toEqual([spellCasterId]);
    expect(snapshotBattle(state).turn.rolledTurnBehavior).toEqual({
      kind: "oneMeleeAttackAgainstRandomCreature",
    });
    expect(canMove(state, spellTargetId)).toBe(false);
    expect(attackNames(withState(session, state))).toEqual([]);
  });

  test("on a 2 to 6, Command's compelled approach has no movement to use", () => {
    const session = turnWithRolls(commandedTarget("approach"), [3]);
    const act = compelledMoveAct(session, "executeCompelledApproach");
    expect(act.initialHoles).toEqual([]);

    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    );
    expect(
      Number(requireCombatant(state, spellTargetId).movementSpentFeet),
    ).toBe(0);
  });

  test("on a 2 to 6, Command's compelled flight goes straight to the end of the turn", () => {
    const session = turnWithRolls(commandedTarget("flee"), [3]);
    const act = compelledMoveAct(session, "executeCompelledFlee");
    expect(act.initialHoles).toEqual([]);

    expect(
      requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [],
        }),
        "savingThrowOutcome",
      ),
    ).toHaveProperty("turnConstraintEndTurnSave.targetId", spellTargetId);
  });
});

describe("Confusion's save at the end of a turn", () => {
  test("ends the spell on the creature, and Concentration with its last creature", () => {
    const { state } = confusedTargetTurn({}, [9]);
    const asked = requireNeedsHoles(endTurn({ state, actorId: spellTargetId }));
    expect(requireResultHole(asked, "savingThrowOutcome")).toMatchObject({
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
      turnConstraintEndTurnSave: {
        targetId: spellTargetId,
        sourceCombatantId: spellCasterId,
      },
    });
    assertHolesDecode(asked);

    const failed = requireResolved(
      endTurnWithSave(state, spellTargetId, false),
    ).state;
    expect(isConfused(failed, spellTargetId)).toBe(true);
    expect(
      requireCombatant(failed, spellCasterId).concentration,
    ).not.toBeNull();

    const saved = requireResolved(
      endTurnWithSave(state, spellTargetId, true),
    ).state;
    expect(isConfused(saved, spellTargetId)).toBe(false);
    expect(requireCombatant(saved, spellCasterId).concentration).toBeNull();
    expect(
      combatantCanTakeReactions(saved, requireCombatant(saved, spellTargetId)),
    ).toBe(true);
  });

  test("is made for each of two castings, which share one roll for the turn", () => {
    const { state } = twiceConfusedTargetTurn({}, 3);
    const effects = requireCombatant(state, spellTargetId).activeEffects;
    expect(effects.map(({ kind }) => kind)).toEqual([
      "rolledTurnBehavior",
      "rolledTurnBehavior",
    ]);

    const [firstSave, secondSave, ...others] = battleResolutionHolesForTest(
      requireNeedsHoles(endTurn({ state, actorId: spellTargetId })),
    ).filter((hole) => hole.kind === "savingThrowOutcome");
    if (firstSave === undefined || secondSave === undefined) {
      throw new Error("Expected a save against each casting.");
    }
    expect(others).toEqual([]);
    const secondEnded = requireResolved(
      endTurn({
        state,
        actorId: spellTargetId,
        fills: [
          singleTargetSavingThrowOutcomeFill(firstSave, spellTargetId, false),
          singleTargetSavingThrowOutcomeFill(secondSave, spellTargetId, true),
        ],
      }),
    ).state;
    expect(requireCombatant(secondEnded, spellTargetId).activeEffects).toEqual([
      effects[0],
    ]);
    expect(
      requireCombatant(secondEnded, extraTargetId).concentration,
    ).toBeNull();
  });
});

/** The target's turn after two casters confused it, the second most recently. */
function twiceConfusedTargetTurn(
  input: Parameters<typeof confusionBattle>[0],
  face: number,
): BattleRuntimeSession {
  const session = confusionBattle({
    ...input,
    extraTargetIds: [extraTargetId],
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord(confusionUnitId)],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    }),
  });
  const first = turnWithRolls(
    withState(session, castConfusion(session, { failed: [spellTargetId] })),
    [9],
  );
  const extraTurn = withState(
    session,
    requireResolved(endTurnWithSave(first.state, spellTargetId, false)).state,
  );
  const casterTurn = requireResolved(
    endTurn({
      state: castConfusion(extraTurn, { failed: [spellTargetId] }),
      actorId: extraTargetId,
    }),
  ).state;
  const effects = requireCombatant(casterTurn, spellTargetId).activeEffects;
  expect(
    requireResultHole(
      endTurn({ state: casterTurn, actorId: spellCasterId }),
      "rolledDice",
    ),
  ).toMatchObject({
    rolledTurnBehavior: { effectRef: effects[1]?.effectRef },
  });
  return turnWithRolls(withState(session, casterTurn), [face]);
}

/** The target clubs a caster, who fails the Concentration save. */
function clubEndsConcentration(
  session: BattleRuntimeSession,
  casterId: CombatantId,
): BattleState {
  const { subject, fills, roll } = targetedAttack(session, "Club", casterId);
  const hit = [...fills, attackRollFill(roll, { total: 25, naturalD20: 19 })];
  const resolve = (more: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject, fills: more });
  const damage = [
    ...hit,
    damageRollFillWithGroups(requireResultHole(resolve(hit), "rolledDice"), [
      [1],
    ]),
  ];
  return requireResolved(
    resolve([
      ...damage,
      concentrationSavingThrowFill(
        requireResultHole(resolve(damage), "concentrationSavingThrow"),
        false,
      ),
    ]),
  ).state;
}

/** Changing grip is neither a move nor an action (ASSUMPTIONS.md A65). */
const TURN_WITHOUT_MOVE_OR_ACTION = [
  "command:changeWeaponGrip",
  "command:endTurn",
];

function commandedTarget(option: "approach" | "flee"): BattleRuntimeSession {
  const session = confusionBattle();
  const state = castConfusion(session, { failed: [spellTargetId] });
  return withState(
    session,
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "compelledNextTurnBehavior",
        option,
        sourceProcedureRef: confusionAct(session).subject.procedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: spellTargetId,
          round: state.initiative.round,
        },
      },
    }),
  );
}

function compelledMoveAct(
  session: BattleRuntimeSession,
  command: "executeCompelledApproach" | "executeCompelledFlee",
): Act {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
  if (act === undefined) throw new Error(`Expected ${command}.`);
  return act;
}

function moveTarget(session: BattleRuntimeSession): BattleResolutionResult {
  const subject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "move",
  } as const;
  const hole = discoverBattleActs(session)
    .find(
      (act) =>
        act.subject.tag === "runtimeCommand" && act.subject.command === "move",
    )
    ?.initialHoles.find((candidate) => candidate.kind === "movement");
  return resolveBattleSubject({
    state: session.state,
    subject,
    fills:
      hole === undefined
        ? []
        : [
            movementFill(hole, {
              distanceFeet: 30,
              provokedOpportunityAttacks: [],
            }),
          ],
  });
}

/** The action is there when the creature chooses, and not on this turn. */
function expectActionRejected(
  session: BattleRuntimeSession,
  action: "attack" | "dodge",
): void {
  const free = confusedTargetTurn(clubbedTarget, [9]);
  const act = discoverBattleActs(free).find(
    ({ subject }) => subject.tag === "action" && subject.action === action,
  );
  if (act === undefined) throw new Error(`Expected the ${action} action.`);
  expect(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
  ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
}

/** Casts the window's Reaction spell. */
function reactionCast(
  window: ReturnType<typeof requireNeedsHoles>,
  saves: Parameters<typeof savingThrowOutcomeFill>[1] = [],
): BattleResolutionResult {
  const decision = battleFrontierInterruptDecisionForState(window.state);
  const choice = decision?.choices.find(
    (candidate) => candidate.kind === "nestedProcedure",
  );
  if (
    decision === null ||
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "castTriggeredReactionSpell"
  ) {
    throw new Error("Expected a Reaction spell in the window.");
  }
  return resolveBattleInterrupt({
    state: window.state,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "resolve",
      responderId: choice.subject.reactorId,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: choice.subject.procedureRef,
        fills:
          saves.length === 0
            ? []
            : [
                savingThrowOutcomeFill(
                  requireHole(choice.initialHoles, "savingThrowOutcome"),
                  saves,
                ),
              ],
      },
    }),
  });
}

function assertHolesDecode(result: ReturnType<typeof requireNeedsHoles>): void {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
    snapshot: result.snapshot,
    subject: requireOrdinaryFrontier(result).replaySubject,
    holes: battleResolutionHolesForTest(result),
  });
}
