// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Ghoul, "Claw": "If the target is
// a creature that isn't an Undead or elf, it is subjected to the following
// effect. Constitution Saving Throw: DC 10. Failure: The target has the
// Paralyzed condition until the end of its next turn." Ghast, "Claw": "If the
// target is a non-Undead creature".
import { Hp, movementFeet } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  attackDamageDispositionFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleResolutionHolesForTest,
  cantripSpellInvocationRef,
  characterSeed,
  concentrationSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  resolveReadySpellForTest,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  BattleHoleSchema,
  spellSlotInvocationRef,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  battleWith,
  combatantHasCondition,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Outcomes = Parameters<typeof savingThrowOutcomeFill>[1];

const FAILED: Outcomes = [{ targetId: fighterId, succeeded: false }];
const SUCCEEDED: Outcomes = [{ targetId: fighterId, succeeded: true }];
const UNAFFECTED: Outcomes = [];

const claw = (state: BattleState, facts: readonly TargetFact[] = []) =>
  rolledAttack({ state, attackName: "Claw", notation: "static", facts });

const saveHole = (result: ReturnType<typeof resolveBattleSubject>) =>
  requireHole(result, "savingThrowOutcome");

/** The target's answer to the saving throw a Reaction attack's hit asks for. */
const saves = (outcomes: Outcomes) => (asked: BattleResolutionResult) =>
  savingThrowOutcomeFill(saveHole(asked), outcomes);

/** The monster's Claw, whose saving throw comes out as `outcomes`. */
const clawed = (
  state: BattleState,
  outcomes: Outcomes,
): BattleResolutionResult => {
  const { subject, fills, result } = claw(state);
  return resolveBattleSubject({
    state,
    subject,
    fills: [...fills, savingThrowOutcomeFill(saveHole(result), outcomes)],
  });
};

const afterTurnOf = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

const fighter = (state: BattleState) => {
  const combatant = state.combatants.get(fighterId);
  if (combatant === undefined) throw new Error("Expected the target.");
  return combatant;
};

const paralyzed = (state: BattleState) =>
  combatantHasCondition(state, "paralyzed");

const pendingReaction = (result: BattleResolutionResult) => {
  if (result.tag === "invalid") throw new Error(result.message);
  const decision = battleFrontierInterruptDecisionForState(result.state);
  if (decision === null) throw new Error("Expected a Reaction's decision.");
  return { state: result.state, decision };
};

/** The attack once the creature declines the Reaction it was offered. */
const declined = (
  result: BattleResolutionResult,
  responderId: CombatantId,
): BattleResolutionResult => {
  const { state, decision } = pendingReaction(result);
  return resolveBattleInterrupt({
    state,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "decline",
      responderId,
    }),
  });
};

describe("battle runtime: a Stat Block attack's hit calls for a saving throw", () => {
  test.each([
    ["ghast", 10],
    ["ghoul", 4],
  ])(
    "a target that fails against a %s's Claw is Paralyzed",
    (attacker, damage) => {
      const state = battleWith(attacker);
      const { result } = claw(state);
      const failed = requireResolved(clawed(state, FAILED)).state;
      const succeeded = requireResolved(clawed(state, SUCCEEDED)).state;

      expect(saveHole(result)).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: 10 },
        targetIds: [fighterId],
        statBlockAttackHitSave: { sourceCombatantId: goblinId },
      });
      expect(hpLost(state, failed)).toBe(damage);
      expect(paralyzed(failed)).toBe(true);
      expect(hpLost(state, succeeded)).toBe(damage);
      expect(paralyzed(succeeded)).toBe(false);
    },
  );

  test("a miss calls for none", () => {
    const state = battleWith("ghoul");
    const { result } = rolledAttack({
      state,
      attackName: "Claw",
      notation: "static",
      roll: MISS,
    });

    expect(hpLost(state, requireResolved(result).state)).toBe(0);
  });

  test("the damage is dealt before the saving throw is asked for", () => {
    const state = battleWith("ghoul");
    const { result } = rolledAttack({ state, attackName: "Claw" });

    if (result.tag !== "needsHoles") throw new Error("Expected holes.");
    expect(
      battleResolutionHolesForTest(result).map(({ kind }) => kind),
    ).toEqual(["rolledDice"]);
  });

  test("a saving throw by any other creature is refused", () => {
    expect(
      clawed(battleWith("ghoul"), [{ targetId: goblinId, succeeded: false }]),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("nobody decides the saving throw: a decision for it is refused", () => {
    const state = battleWith("ghoul");
    const { subject, fills, result } = claw(state);
    const decision: BattleFill = {
      kind: "triggeredUseDecision",
      holeId: holeId(
        String(saveHole(result).holeId).replace(/:save$/u, ":decision"),
      ),
      value: "decline",
    };

    expect(
      resolveBattleSubject({ state, subject, fills: [...fills, decision] }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("the snapshot keeps the condition, and the codec the hole", () => {
    const state = battleWith("ghoul");
    const hole = saveHole(claw(state).result);
    const target = snapshotRoundTrip(
      requireResolved(clawed(state, FAILED)).state,
    ).combatants.find(({ combatantId }) => combatantId === fighterId);

    expect(target?.conditions).toEqual(["incapacitated", "paralyzed"]);
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
  });
});

describe("battle runtime: whom a hit's saving throw doesn't affect", () => {
  test.each(["ghast", "ghoul"])(
    "an Undead a %s hits makes none",
    (attacker) => {
      const state = battleWith(attacker, { target: "zombie" });
      const after = requireResolved(claw(state).result).state;

      expect(hpLost(state, after)).toBeGreaterThan(0);
      expect(paralyzed(after)).toBe(false);
    },
  );

  test("the table answers for an elf the Ghoul hits with no outcome", () => {
    const state = battleWith("ghoul");
    const after = requireResolved(clawed(state, UNAFFECTED)).state;

    expect(saveHole(claw(state).result)).toMatchObject({
      statBlockAttackHitSave: { elvesAreUnaffected: true },
    });
    expect(hpLost(state, after)).toBe(4);
    expect(paralyzed(after)).toBe(false);
  });

  test("the Ghast's Claw affects elves, so it needs its outcome", () => {
    const state = battleWith("ghast");

    expect(saveHole(claw(state).result)).not.toHaveProperty(
      "statBlockAttackHitSave.elvesAreUnaffected",
    );
    expect(clawed(state, UNAFFECTED)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  /** The Ghast's battle once its Claw drops the target to 0 Hit Points. */
  const dropping = (state: BattleState) => {
    const { subject, fills, result } = claw(state);
    return resolveBattleSubject({
      state,
      subject,
      fills: [
        ...fills,
        attackDamageDispositionFill(
          requireHole(result, "attackDamageDisposition"),
          { kind: "ordinaryDamage" },
        ),
      ],
    });
  };

  test("a target the damage kills makes none", () => {
    const after = requireResolved(
      dropping(battleWith("ghast", { target: "commoner" })),
    ).state;

    expect(fighter(after).hp).toBe(0);
    expect(paralyzed(after)).toBe(false);
  });

  test("a character the damage drops to 0 Hit Points still makes it", () => {
    const start = battleWith("ghast");
    const state: BattleState = {
      ...start,
      combatants: new Map(start.combatants).set(fighterId, {
        ...fighter(start),
        hp: Hp(5),
        positiveHpUnconscious: null,
      }),
    };

    expect(saveHole(dropping(state))).toMatchObject({
      targetIds: [fighterId],
    });
  });

  test("a target immune to the condition doesn't get it", () => {
    const start = battleWith("ghoul");
    const state = battleStateWithAllocatedEffectForTest({
      state: start,
      ownerId: fighterId,
      effect: {
        kind: "conditionImmunity",
        condition: "paralyzed",
        sourceProcedureRef: attackSubject(start, "Claw").procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      },
    });

    expect(paralyzed(requireResolved(clawed(state, FAILED)).state)).toBe(false);
  });
});

describe("battle runtime: how long a hit's failed saving throw lasts", () => {
  test("until the end of the target's next turn", () => {
    const hit = requireResolved(clawed(battleWith("ghoul"), FAILED)).state;
    const fightersTurn = afterTurnOf(hit, goblinId);

    expect(paralyzed(fightersTurn)).toBe(true);
    expect(paralyzed(afterTurnOf(fightersTurn, fighterId))).toBe(false);
  });

  test("an Opportunity Attack on the target's turn lasts through its next one", () => {
    const state = afterTurnOf(battleWith("ghoul"), goblinId);
    const hit = requireResolved(
      rolledOpportunityAttack({
        state,
        attackName: "Claw",
        savingThrow: saves(FAILED),
      }),
    ).state;
    const nextTurn = afterTurnOf(afterTurnOf(hit, fighterId), goblinId);

    expect(hpLost(state, hit)).toBe(4);
    expect(paralyzed(hit)).toBe(true);
    expect(paralyzed(nextTurn)).toBe(true);
    expect(paralyzed(afterTurnOf(nextTurn, fighterId))).toBe(false);
  });

  test("a readied attack's hit calls for the saving throw too", () => {
    const state = afterTurnOf(battleWith("ghoul"), goblinId);
    const after = (outcomes: Outcomes) =>
      requireResolved(rolledReadiedAttack(state, "Claw", [], saves(outcomes)))
        .state;

    expect(paralyzed(after(FAILED))).toBe(true);
    expect(paralyzed(after(UNAFFECTED))).toBe(false);
  });
});

describe("battle runtime: what comes between a hit's damage and its saving throw", () => {
  /** A Ghoul beside a Fighter who knows Hellish Rebuke. */
  const rebukeBattle = () =>
    startBattleSessionRight({
      battleId: battleId("saving-throw-on-hit-hellish-rebuke"),
      combatants: [
        monster("ghoul", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: 60,
          maxHp: 60,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("hellish_rebuke")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
      ],
    });

  test("a Reaction to the damage comes first, while the target can still take it", () => {
    const start = rebukeBattle();
    const { result } = claw(start.state, [
      {
        kind: "damageSourceWithinReactionRange",
        reactorId: fighterId,
        damageSourceId: goblinId,
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          start,
          fighterId,
          spellSlotInvocationRef("hellish_rebuke", 2, "saveGatedDamage"),
        ),
        rangeFeet: movementFeet(60),
        reactorCanSeeSource: true,
      },
    ]);
    const { state } = pendingReaction(result);
    const asked = declined(result, fighterId);
    if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes") {
      throw new Error("Expected the saving throw.");
    }
    const after = requireResolved(
      resolveBattleSubject({
        state: asked.state,
        subject: asked.frontier.replaySubject,
        fills: [saves(FAILED)(asked)],
      }),
    ).state;

    expect(hpLost(start.state, state)).toBe(4);
    expect(paralyzed(state)).toBe(false);
    expect(hpLost(start.state, after)).toBe(4);
    expect(paralyzed(after)).toBe(true);
  });

  test("the damage's Concentration save comes first, and Paralyzed then ends Concentration", () => {
    const start = battleWith("ghoul");
    const state: BattleState = {
      ...start,
      combatants: new Map(start.combatants).set(fighterId, {
        ...fighter(start),
        concentration: {
          sourceProcedureRef: attackSubject(start, "Claw").procedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const { subject, fills, result } = claw(state);
    const kept = [
      ...fills,
      concentrationSavingThrowFill(
        requireHole(result, "concentrationSavingThrow"),
        true,
      ),
    ];
    const asked = resolveBattleSubject({ state, subject, fills: kept });
    const after = (outcomes: Outcomes) =>
      fighter(
        requireResolved(
          resolveBattleSubject({
            state,
            subject,
            fills: [...kept, savingThrowOutcomeFill(saveHole(asked), outcomes)],
          }),
        ).state,
      ).concentration;

    expect(after(SUCCEEDED)).not.toBeNull();
    expect(after(FAILED)).toBeNull();
  });
});

describe("battle runtime: a Reaction to a hit's failed saving throw", () => {
  /** The Ghoul's turn, with a Wizard's Ray of Frost readied for a failed save. */
  const readiedRayBattle = () => {
    const session = startBattleSessionRight({
      battleId: battleId("saving-throw-on-hit-readied-ray"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 30,
          attack: null,
          spellcasting: wizardSpellcasting(),
        }),
        monster("ghoul", goblinId, 20),
        characterSeed({ initiative: 10, currentHp: 60, maxHp: 60 }),
      ],
    });
    const readied = requireResolved(
      resolveReadySpellForTest({
        state: session.state,
        actorId: wizardId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          wizardId,
          cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
        ),
        trigger: "saveFailed",
      }),
    ).state;
    return afterTurnOf(readied, wizardId);
  };

  test("comes once the target is Paralyzed, and the attack then ends", () => {
    const state = readiedRayBattle();
    const result = clawed(state, FAILED);
    const window = pendingReaction(result);
    const after = requireResolved(declined(result, wizardId)).state;

    expect(window.decision.decisionHole.trigger).toBe("saveFailed");
    expect(paralyzed(window.state)).toBe(true);
    expect(hpLost(state, after)).toBe(4);
    expect(paralyzed(after)).toBe(true);
  });

  test("isn't offered at an Opportunity Attack's hit (A90)", () => {
    const state = afterTurnOf(readiedRayBattle(), goblinId);
    const after = requireResolved(
      rolledOpportunityAttack({
        state,
        attackName: "Claw",
        savingThrow: saves(FAILED),
      }),
    ).state;

    expect(hpLost(state, after)).toBe(4);
    expect(paralyzed(after)).toBe(true);
  });

  test("a saving throw that succeeds, or that an elf doesn't make, offers none", () => {
    const state = readiedRayBattle();

    expect(clawed(state, SUCCEEDED).tag).toBe("resolved");
    expect(clawed(state, UNAFFECTED).tag).toBe("resolved");
  });
});
