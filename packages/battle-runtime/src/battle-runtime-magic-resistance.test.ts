// KERNEL-COVERAGE: parity-witness BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Magic Resistance": "The satyr
// has Advantage on saving throws against spells and other magical effects."
// ASSUMPTIONS.md A136 says which saving throws those are.
import { statBlockId } from "@dnd/shared/game-facts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import { concentrationSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  strengthOrDexteritySavingThrowChoices,
  type SavingThrowAgainst,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import {
  applyCondition,
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  combatantId,
  endTurn,
  goblinId,
  magicSubject,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const magicResistance = {
  role: "rollMode",
  source: "statBlockTrait",
  mode: "advantage",
};

const base = startBattleSessionRight({
  battleId: battleId("battle-wizard-satyr"),
  combatants: [
    characterSeed({
      combatantId: wizardId,
      displayName: "Wizard",
      initiative: 20,
      attack: null,
      classLevels: [{ className: "wizard", level: 3 }],
      spellcasting: wizardSpellcasting({
        cantrips: [spellRecord("acid_splash")],
        preparedSpells: [spellRecord("blindness_deafness")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    }),
    statBlockCreatureInit({
      statBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_satyr"),
      ),
      initiative: 10,
    }),
  ],
});

const blindnessProcedureRef = requireCharacterSpellProcedureRefForTest(
  base,
  wizardId,
  spellSlotInvocationRef("blindness_deafness", 2, "saveGatedCondition"),
);

function restrained(state: BattleState): BattleState {
  const satyr = requireCombatant(state, goblinId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      goblinId,
      testBattleCreatureStateWithConditions(
        satyr,
        applyCondition(satyr.standaloneConditions, "restrained"),
      ),
    ),
  };
}

function contributions(against: SavingThrowAgainst) {
  return savingThrowContributions(
    base.state,
    requireCombatant(base.state, goblinId),
    { ability: "con", against },
  );
}

function acidSplashRollModes(state: BattleState) {
  return requireHole(
    resolveBattleSubject({
      session: battleRuntimeSessionForTest({ state, context: base.context }),
      subject: magicSubject("acid_splash"),
      fills: [],
    }),
    "savingThrowOutcome",
  ).targetRollModes;
}

describe("Magic Resistance", () => {
  test("gives Advantage on a saving throw against a spell", () => {
    expect(acidSplashRollModes(base.state)).toEqual([
      { targetId: goblinId, rollMode: "advantage" },
    ]);
  });

  test("cancels with Restrained's Disadvantage", () => {
    expect(acidSplashRollModes(restrained(base.state))).toEqual([
      { targetId: goblinId, rollMode: "normal" },
    ]);
  });

  test.each([
    { kind: "spell" },
    { kind: "magicItem" },
    { kind: "otherMagicalEffect" },
  ] as const)("reaches a saving throw against a $kind effect", (against) => {
    expect(contributions(against)).toEqual([magicResistance]);
  });

  test("doesn't reach a saving throw against a nonmagical effect", () => {
    expect(contributions(AGAINST_NONMAGICAL_EFFECT)).toEqual([]);
  });

  test("doesn't reach a Grapple or Shove", () => {
    expect(
      strengthOrDexteritySavingThrowChoices(base.state, goblinId).map(
        ({ targetRollModes }) => targetRollModes,
      ),
    ).toEqual([[], []]);
  });

  test("doesn't reach a Concentration saving throw", () => {
    const concentrating = {
      ...requireCombatant(base.state, goblinId),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-concentration",
        ),
        effectKind: "spellEffect" as const,
      },
    };
    const hole = concentrationSavingThrowHole(base.state, concentrating, 4);
    expect(hole).toMatchObject({ kind: "concentrationSavingThrow" });
    expect(hole?.rollMode).toBeUndefined();
  });

  test("reaches the saving throw against a magical condition whose source has left the battle", () => {
    const effect = {
      sourceProcedureRef: blindnessProcedureRef,
      sourceCombatantId: combatantId("departed caster"),
    };
    expect(
      contributions({
        kind: "activeEffect",
        effect: { ...effect, magical: true },
      }),
    ).toEqual([magicResistance]);
    expect(contributions({ kind: "activeEffect", effect })).toEqual([]);
  });

  test("reaches the saving throw that ends a spell's effect", () => {
    const blinded = battleStateWithAllocatedEffectForTest({
      state: base.state,
      ownerId: goblinId,
      effect: {
        kind: "condition",
        sourceProcedureRef: blindnessProcedureRef,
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
    const satyrTurn = requireResolved(
      endTurn({ state: blinded, actorId: wizardId }),
    ).state;
    const repeatSave = requireHole(
      endTurn({ state: satyrTurn, actorId: goblinId }),
      "savingThrowOutcome",
    );
    expect(repeatSave.targetRollModes).toEqual([
      { targetId: goblinId, rollMode: "advantage" },
    ]);
    expect(
      requireResolved(
        endTurn({
          state: satyrTurn,
          actorId: goblinId,
          fills: [
            savingThrowOutcomeFill(repeatSave, [
              { targetId: goblinId, succeeded: true, withoutRoll: true },
            ]),
          ],
        }),
      )
        .state.combatants.get(goblinId)
        ?.activeEffects.some(({ kind }) => kind === "condition"),
    ).toBe(false);
  });
});
