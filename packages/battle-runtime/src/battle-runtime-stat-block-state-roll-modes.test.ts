// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.ROLL_MODE_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
// RAW:
// - .references/srd-5.2.1/animals.md, "Boar", Bloodied Fury: "While Bloodied,
//   the boar has Advantage on attack rolls." "Giant Boar": "The boar has
//   Advantage on melee attack rolls while it is Bloodied."
// - .references/srd-5.2.1/monsters-A-Z.md, "Berserker", Bloodied Frenzy:
//   "While Bloodied, the berserker has Advantage on attack rolls and saving
//   throws." "Sahuagin Warrior", Blood Frenzy: "Advantage on attack rolls
//   against any creature that doesn't have all its Hit Points." "Steam
//   Mephit", Blurred Form: "Attack rolls against the mephit are made with
//   Disadvantage unless the mephit has the Incapacitated condition."
// - .references/srd-5.2.1/rules-glossary.md, "Bloodied": "half its Hit Points
//   or fewer remaining".
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import {
  attackRollModeContributions,
  type AttackRollModeTarget,
} from "./battle-reducer/attack-roll-mode-collector.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { concentrationSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  attackExecutionSelectionForOption,
  type SupportedAttackActionOption,
} from "./battle-action-options.ts";
import { statBlockAttackActionOptions } from "./stat-block-execution-state.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  attackTargetFill,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  fighterId,
  goblinId,
  requireHole,
  resolveBattleSubject,
  startBattleRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  testRangedCleaveLongbowAttack,
} from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const creatureId = goblinId;
const objectId = battleObjectId("synthetic-state-roll-mode-target");
const objectTarget: AttackRollModeTarget = {
  kind: "object",
  objectId,
  attackerCanSeeObject: true,
};
const traitAdvantage = { source: "statBlockTrait", mode: "advantage" } as const;
const traitDisadvantage = {
  source: "statBlockTrait",
  mode: "disadvantage",
} as const;

/** The SRD creature, first in Initiative, and a Fighter. */
function battleWith(
  id: string,
  input: { readonly currentHp?: number; readonly tempHp?: number } = {},
): BattleState {
  const record = assertStatBlockForTest(statBlockCatalog, statBlockId(id));
  return startBattleRight({
    battleId: battleId("battle-state-roll-modes"),
    combatants: [
      statBlockCreatureInit({
        combatantId: creatureId,
        // The Berserker's size is the table's choice of Medium or Small.
        statBlock: {
          ...record,
          statBlock: { ...record.statBlock, size: "medium" },
        },
        initiative: 20,
        ...input,
      }),
      characterSeed({ initiative: 10 }),
    ],
  });
}

function withHp(
  state: BattleState,
  id: typeof creatureId,
  hp: number,
): BattleState {
  const creature = requireCombatant(state, id);
  if (creature.positiveHpUnconscious !== null) {
    throw new Error("Expected a creature that isn't Knocked Out.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, { ...creature, hp: Hp(hp) }),
  };
}

function contributionsFor(input: {
  readonly state: BattleState;
  readonly attackerId?: typeof creatureId;
  readonly attack?: SupportedAttackActionOption;
  readonly target?: AttackRollModeTarget;
}) {
  const { state, attackerId = creatureId } = input;
  return attackRollModeContributions(state, {
    attackerId,
    target: input.target ?? {
      kind: "creature",
      creature: requireCombatant(
        state,
        attackerId === creatureId ? fighterId : creatureId,
      ),
    },
    means: {
      kind: "attack",
      attack: input.attack ?? firstMeleeAttack(state, attackerId),
      opportunityAttack: false,
    },
    targetSpatialFacts: [],
    ranged: { longRange: false, closeCombat: false },
  });
}

/** The roll mode the Stat Block's first attack on the Fighter asks for. */
function askedRollMode(state: BattleState) {
  const { origin } = requireCombatant(state, creatureId);
  if (origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block creature.");
  }
  const [attack] = statBlockAttackActionOptions(origin.execution);
  if (attack === undefined) throw new Error("Expected a Stat Block attack.");
  const subject: BattleSubject = {
    tag: "action",
    actorId: creatureId,
    action: "attack",
    ...attackExecutionSelectionForOption(attack),
  };
  const targetHole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  return requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [attackTargetFill(targetHole, creatureId, fighterId)],
    }),
    "attackRoll",
  ).rollMode;
}

describe("Bloodied Fury", () => {
  test("gives the Boar Advantage from half its 13 Hit Points down", () => {
    expect(
      contributionsFor({
        state: battleWith("stat_block_boar", { currentHp: 7 }),
      }),
    ).toEqual([]);
    expect(
      contributionsFor({
        state: battleWith("stat_block_boar", { currentHp: 6 }),
      }),
    ).toEqual([traitAdvantage]);
  });

  test("counts Hit Points without Temporary Hit Points", () => {
    expect(
      contributionsFor({
        state: battleWith("stat_block_boar", { currentHp: 6, tempHp: 10 }),
      }),
    ).toEqual([traitAdvantage]);
  });

  test("gives the Boar Advantage on any attack roll, against an object too", () => {
    const state = battleWith("stat_block_boar", { currentHp: 6 });
    expect(contributionsFor({ state, target: objectTarget })).toEqual([
      traitAdvantage,
    ]);
    expect(
      contributionsFor({ state, attack: testRangedCleaveLongbowAttack() }),
    ).toContainEqual(traitAdvantage);
  });

  test("gives the Giant Boar Advantage on melee attack rolls only", () => {
    const state = battleWith("stat_block_giant_boar", { currentHp: 21 });
    expect(contributionsFor({ state })).toEqual([traitAdvantage]);
    expect(
      contributionsFor({ state, attack: testRangedCleaveLongbowAttack() }),
    ).not.toContainEqual(traitAdvantage);
  });
});

describe("Bloodied Frenzy", () => {
  const bloodied = battleWith("stat_block_berserker", { currentHp: 33 });
  const notBloodied = battleWith("stat_block_berserker", { currentHp: 34 });

  test("gives the Berserker Advantage on attack rolls while Bloodied", () => {
    expect(askedRollMode(notBloodied)).toBeUndefined();
    expect(askedRollMode(bloodied)).toBe("advantage");
  });

  test("gives it Advantage on every saving throw while Bloodied", () => {
    const rollModes = (state: BattleState, ability: "str" | "wis") =>
      savingThrowTargetModifiers(
        state,
        { ability, against: AGAINST_NONMAGICAL_EFFECT },
        [creatureId],
      ).targetRollModes;
    for (const ability of ["str", "wis"] as const) {
      expect(rollModes(notBloodied, ability)).toEqual([]);
      expect(rollModes(bloodied, ability)).toEqual([
        { targetId: creatureId, rollMode: "advantage" },
      ]);
    }
  });

  test("reaches a Concentration saving throw", () => {
    const concentrationRollMode = (state: BattleState) =>
      concentrationSavingThrowHole(
        state,
        {
          ...requireCombatant(state, creatureId),
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-concentration",
            ),
            effectKind: "spellEffect",
          },
        },
        4,
      )?.rollMode;
    expect(concentrationRollMode(notBloodied)).toBeUndefined();
    expect(concentrationRollMode(bloodied)).toBe("advantage");
  });
});

describe("Blood Frenzy", () => {
  const state = battleWith("stat_block_sahuagin_warrior");
  const fighterMaximum = Number(requireCombatant(state, fighterId).maxHp);

  test("gives the Sahuagin Warrior Advantage against a creature missing Hit Points", () => {
    expect(askedRollMode(state)).toBeUndefined();
    expect(askedRollMode(withHp(state, fighterId, fighterMaximum - 1))).toBe(
      "advantage",
    );
  });

  test("doesn't look at the Sahuagin Warrior's own Hit Points", () => {
    expect(contributionsFor({ state: withHp(state, creatureId, 1) })).toEqual(
      [],
    );
  });

  test("doesn't reach an object", () => {
    expect(contributionsFor({ state, target: objectTarget })).toEqual([]);
  });
});

describe("Blurred Form", () => {
  const state = battleWith("stat_block_steam_mephit");

  test("gives attack rolls against the Steam Mephit Disadvantage", () => {
    expect(contributionsFor({ state, attackerId: fighterId })).toEqual([
      traitDisadvantage,
    ]);
  });

  test("ends while the Steam Mephit is Incapacitated", () => {
    const mephit = requireCombatant(state, creatureId);
    const incapacitated: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(
        creatureId,
        testBattleCreatureStateWithConditions(
          mephit,
          applyCondition(mephit.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    expect(
      contributionsFor({ state: incapacitated, attackerId: fighterId }),
    ).toEqual([]);
  });

  test("doesn't change the Steam Mephit's own attack rolls", () => {
    expect(contributionsFor({ state })).toEqual([]);
  });
});
