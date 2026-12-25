// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.CONSTANT_CONDITION
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.AUTOMATIC_MAGIC_DEFENSE
// RAW: .references/srd-5.2.1/monsters-A-Z.md:
// - "Invisible Stalker", "Invisibility": "The stalker has the Invisible
//   condition."
// - "Rakshasa", "Greater Magic Resistance": "The rakshasa automatically
//   succeeds on saving throws against spells and other magical effects, and the
//   attack rolls of spells automatically miss it." ASSUMPTIONS.md A153 says
//   which saving throws and attack rolls those are.
import { statBlockId } from "@dnd/shared/game-facts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  strengthOrDexteritySavingThrowChoices,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type {
  BattleSavingThrowOutcome,
  BattleState,
} from "./battle-state-execution.ts";
import {
  applyCondition,
  battleId,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterTurnWithReadiedRay,
  goblinId,
  magicSubject,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  spellSlotInvocationRef,
  startBattleRight,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleStateWithStatBlockMechanicsForTest } from "./magic-resistance.test-support.ts";
import {
  rollAttack,
  SPELL_ATTACK_ROUTE_SPELL_IDS,
  spellAttack,
} from "./spell-attack-routes.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const statBlock = (id: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(id));
const NATURAL_20 = { total: 30, naturalD20: 20 } as const;
const HIT = { total: 25, naturalD20: 15 } as const;

function withStandaloneCondition(
  state: BattleState,
  condition: Parameters<typeof applyCondition>[1],
): BattleState {
  const creature = requireCombatant(state, goblinId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      goblinId,
      testBattleCreatureStateWithConditions(
        creature,
        applyCondition(creature.standaloneConditions, condition),
      ),
    ),
  };
}

describe("Invisibility", () => {
  const stalkerFirst = startBattleRight({
    battleId: battleId("battle:invisible-stalker"),
    combatants: [
      statBlockCreatureInit({
        statBlock: statBlock("stat_block_invisible_stalker"),
        initiative: 20,
      }),
      characterSeed({ initiative: 10 }),
    ],
  });
  const isInvisible = (state: BattleState) =>
    combatantConditions(state, requireCombatant(state, goblinId)).invisible;
  const stalkerAttack = (state: BattleState) =>
    rollAttack({
      state,
      subject: statBlockAttackSubjectForTest(
        state,
        goblinId,
        "Wind Swipe",
        "actions",
      ),
      targetId: fighterId,
      distanceFeet: 5,
      attackRoll: { total: 2, naturalD20: 2 },
    });

  test("the stalker is Invisible from the start, and after it attacks", () => {
    expect(isInvisible(stalkerFirst)).toBe(true);
    const attacked = requireResolved(stalkerAttack(stalkerFirst).result).state;
    expect(isInvisible(attacked)).toBe(true);
    expect(
      isInvisible(
        requireResolved(endTurn({ state: attacked, actorId: goblinId })).state,
      ),
    ).toBe(true);
  });

  test("its attacks have Advantage, and attacks against it Disadvantage", () => {
    expect(stalkerAttack(stalkerFirst).rollMode).toBe("advantage");
    const fighterTurn = requireResolved(
      endTurn({ state: stalkerFirst, actorId: goblinId }),
    ).state;
    expect(
      rollAttack({
        state: fighterTurn,
        subject: fighterAttackSubject(fighterTurn),
        targetId: goblinId,
        distanceFeet: 5,
        attackRoll: HIT,
      }).rollMode,
    ).toBe("disadvantage");
  });

  test("a creature without the trait isn't Invisible", () => {
    const state = battleStateWithStatBlockMechanicsForTest(
      stalkerFirst,
      goblinId,
      { constantConditions: [] },
    );
    expect(isInvisible(state)).toBe(false);
    expect(stalkerAttack(state).rollMode).not.toBe("advantage");
  });
});

describe("Greater Magic Resistance on saving throws", () => {
  const base = startBattleSessionRight({
    battleId: battleId("battle:wizard-rakshasa"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("acid_splash")],
          preparedSpells: [
            spellRecord("blindness_deafness"),
            spellRecord("sleep"),
          ],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: 2, count: 1 },
          ],
        }),
      }),
      statBlockCreatureInit({
        statBlock: statBlock("stat_block_rakshasa"),
        initiative: 10,
      }),
    ],
  });
  const automaticSuccess = {
    role: "automaticSuccess",
    source: "statBlockTrait",
  };
  const acidSplash = (
    state: BattleState,
    outcome?: Parameters<typeof savingThrowOutcomeFill>[1][number],
  ) => {
    const resolve = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) =>
      resolveBattleSubject({
        session: battleRuntimeSessionForTest({ state, context: base.context }),
        subject: magicSubject("acid_splash"),
        fills,
      });
    const hole = requireHole(resolve([]), "savingThrowOutcome");
    return {
      hole,
      result:
        outcome === undefined
          ? undefined
          : resolve([savingThrowOutcomeFill(hole, [outcome])]),
    };
  };

  test("the Rakshasa succeeds on a spell's save without rolling", () => {
    const { hole, result } = acidSplash(base.state, {
      targetId: goblinId,
      succeeded: true,
      withoutRoll: true,
    });
    expect(hole).toMatchObject({
      targetRollModes: [],
      targetBonuses: [],
      targetAutomaticFailures: [],
      targetAutomaticSuccesses: [goblinId],
    });
    expect(result?.tag).toBe("resolved");
  });

  test("a rolled outcome is refused, and a failure it chooses is taken", () => {
    expect(
      acidSplash(base.state, {
        targetId: goblinId,
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
      }).result,
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: `${goblinId} automatically succeeds on this saving throw; its outcome is a success without a roll, or a failure without a roll if its player chooses to fail and the caster's Careful Spell or Sculpt Spells doesn't protect it.`,
    });
    expect(
      acidSplash(base.state, {
        targetId: goblinId,
        succeeded: false,
        withoutRoll: true,
      }).result?.tag,
    ).toBe("needsHoles");
  });

  test("Sleep takes the same outcomes from it as any other spell", () => {
    const subject = magicSubject("sleep");
    const sleep = (outcome: BattleSavingThrowOutcome) => {
      const { holeId } = requireHole(
        resolveBattleSubject({ session: base, subject, fills: [] }),
        "savingThrowOutcome",
      );
      return resolveBattleSubject({
        session: base,
        subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId,
            value: {
              area: {
                originAnchorId: wizardId,
                affectedTargetIds: [goblinId],
              },
              outcomes: [outcome],
            },
          },
        ],
      });
    };
    const isIncapacitated = (result: ReturnType<typeof sleep>) => {
      const { state } = requireResolved(result);
      return combatantConditions(state, requireCombatant(state, goblinId))
        .directIncapacitated;
    };
    expect(
      isIncapacitated(
        sleep({ targetId: goblinId, succeeded: true, withoutRoll: true }),
      ),
    ).toBe(false);
    expect(
      isIncapacitated(
        sleep({ targetId: goblinId, succeeded: false, withoutRoll: true }),
      ),
    ).toBe(true);
    expect(
      sleep({
        targetId: goblinId,
        succeeded: false,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
      }),
    ).toMatchObject({
      tag: "invalid",
      message: `${goblinId} automatically succeeds on this saving throw; its outcome is a success without a roll, or a failure without a roll if its player chooses to fail and the caster's Careful Spell or Sculpt Spells doesn't protect it.`,
    });
  });

  test("it succeeds where a condition would fail the save", () => {
    expect(
      acidSplash(withStandaloneCondition(base.state, "paralyzed")).hole,
    ).toMatchObject({
      targetAutomaticFailures: [],
      targetAutomaticSuccesses: [goblinId],
    });
  });

  test.each([
    { kind: "spell" },
    { kind: "magicItem" },
    { kind: "otherMagicalEffect" },
  ] as const)("reaches a saving throw against a $kind effect", (against) => {
    expect(
      savingThrowContributions(
        base.state,
        requireCombatant(base.state, goblinId),
        { ability: "wis", against },
      ),
    ).toEqual([automaticSuccess]);
  });

  test("doesn't reach a nonmagical effect, a Grapple or a Shove", () => {
    expect(
      savingThrowContributions(
        base.state,
        requireCombatant(base.state, goblinId),
        { ability: "wis", against: AGAINST_NONMAGICAL_EFFECT },
      ),
    ).toEqual([]);
    expect(
      strengthOrDexteritySavingThrowChoices(base.state, goblinId).filter(
        (choice) => "targetAutomaticSuccesses" in choice,
      ),
    ).toEqual([]);
  });

  test("reaches the saving throw that ends a spell's effect", () => {
    const blinded = battleStateWithAllocatedEffectForTest({
      state: base.state,
      ownerId: goblinId,
      effect: {
        kind: "condition",
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          base,
          wizardId,
          spellSlotInvocationRef("blindness_deafness", 2, "saveGatedCondition"),
        ),
        sourceCombatantId: wizardId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        conditions: ["blinded"],
        end: {
          kind: "endTurnSave",
          save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
          heightenedSpellTargetDisadvantage: null,
          damageSave: null,
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
      },
    });
    const rakshasaTurn = requireResolved(
      endTurn({ state: blinded, actorId: wizardId }),
    ).state;
    expect(
      requireHole(
        endTurn({ state: rakshasaTurn, actorId: goblinId }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({ targetAutomaticSuccesses: [goblinId] });
  });
});

describe("Greater Magic Resistance on attack rolls", () => {
  describe.each(SPELL_ATTACK_ROUTE_SPELL_IDS)("%s", (spellId) => {
    test.each([
      { id: "stat_block_rakshasa", hits: false },
      { id: "stat_block_ogre", hits: true },
    ])("a natural 20 on $id hits: $hits", ({ id, hits }) => {
      const { result } = rollAttack({
        ...spellAttack(spellId, { targetStatBlock: statBlock(id) }),
        targetId: spellTargetId,
        distanceFeet: 5,
        attackRoll: NATURAL_20,
      });
      expect(
        result.tag === "needsHoles" &&
          battleResolutionHolesForTest(result).some(
            ({ kind }) => kind === "rolledDice",
          ),
      ).toBe(hits);
    });
  });

  test.each([true, false])(
    "a readied spell's natural 20 on a creature with the trait %s",
    (automaticMagicDefense) => {
      const state = battleStateWithStatBlockMechanicsForTest(
        fighterTurnWithReadiedRay("attackHit"),
        goblinId,
        { automaticMagicDefense },
      );
      const readied = state.readiedSpells.get(wizardId);
      if (readied === undefined) throw new Error("Expected a readied spell.");
      const { result } = rollAttack({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "releaseReadiedSpell",
          readiedSpellCasterId: wizardId,
          procedureRef: readied.procedureRef,
        },
        targetId: goblinId,
        distanceFeet: 5,
        attackRoll: NATURAL_20,
      });
      expect(result.tag).toBe(
        automaticMagicDefense ? "resolved" : "needsHoles",
      );
    },
  );

  test("a weapon attack still hits the Rakshasa", () => {
    const state = startBattleRight({
      battleId: battleId("battle:fighter-rakshasa"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({
          statBlock: statBlock("stat_block_rakshasa"),
          initiative: 10,
        }),
      ],
    });
    expect(
      requireHole(
        rollAttack({
          state,
          subject: fighterAttackSubject(state),
          targetId: goblinId,
          distanceFeet: 5,
          attackRoll: HIT,
        }).result,
        "rolledDice",
      ),
    ).toMatchObject({ critical: false });
  });
});
