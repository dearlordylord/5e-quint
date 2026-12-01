// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// Battle checks with a named ability, including Initiative, ask one collector
// which Advantage and Disadvantage reach them. RAW:
// .references/srd-5.2.1/rules-glossary.md, "Poisoned" ("You have
// Disadvantage on attack rolls and ability checks"), "Help [Action]" ("That
// ally has Advantage on the next ability check they make with the chosen
// skill or tool"), and "Advantage" and "Disadvantage" (a roll with both has
// neither); .references/srd-5.2.1/playing-the-game.md, "Initiative" ("they
// make a Dexterity check").
import { describe, expect, test } from "vitest";

import {
  battleId,
  characterSeed,
  difficultyClass,
  fighterId,
  hidePrerequisites,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import { requiredInitiativeRollModeForCombatant } from "./battle-reducer/api-lifecycle.ts";
import { temporaryAbilityCheckRollModeInfluenceSkillCheck } from "./battle-reducer/hole-helpers.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  abilityCheckRoll,
  abilityCheckRollModeContributions,
} from "./battle-reducer/ability-check-roll-mode-collector.ts";

function fighterBattle(input: {
  readonly poisoned: boolean;
  readonly helpedWithStealth?: boolean;
}): BattleState {
  const started = startBattleSessionRight({
    battleId: battleId("ability-check-roll-mode-collector"),
    combatants: [
      characterSeed({
        initiative: 20,
        ...(input.poisoned ? { conditions: ["poisoned" as const] } : {}),
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 15,
        attack: null,
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
  return input.helpedWithStealth === true
    ? {
        ...started.state,
        helpAbilityChecks: [
          { helperId: wizardId, allyId: fighterId, skill: "stealth" },
        ],
      }
    : started.state;
}

const hide = {
  tag: "action",
  actorId: fighterId,
  action: "hide",
} satisfies BattleSubject;

function hideCheckHole(state: BattleState) {
  return requireResultHole(
    resolveBattleSubject({ state, subject: hide, fills: [] }),
    "abilityCheck",
  );
}

describe("ability check roll mode collector", () => {
  test("Poisoned gives Disadvantage on a check that ends no condition", () => {
    const state = fighterBattle({ poisoned: true });

    expect(hideCheckHole(state).rollMode).toBe("disadvantage");
    expect(
      abilityCheckRollModeContributions(state, fighterId, {
        ability: "int",
      }),
    ).toEqual([{ source: "rollerCondition", mode: "disadvantage" }]);
  });

  test("a check with no source is a plain roll", () => {
    const state = fighterBattle({ poisoned: false });

    expect(hideCheckHole(state).rollMode).toBeUndefined();
    expect(
      abilityCheckRollModeContributions(state, fighterId, {
        ability: "dex",
        skill: "stealth",
      }),
    ).toEqual([]);
  });

  test("Help's Advantage cancels Poisoned's Disadvantage and is used up", () => {
    const state = fighterBattle({ poisoned: true, helpedWithStealth: true });

    expect(hideCheckHole(state).rollMode).toBe("normal");
    const roll = abilityCheckRoll(state, fighterId, {
      ability: "dex",
      skill: "stealth",
    });
    expect(roll.rollMode).toBe("normal");
    expect(roll.stateAfterCheck.helpAbilityChecks).toEqual([]);
  });

  test("Help for another skill neither reaches the check nor is used up", () => {
    const state = fighterBattle({ poisoned: false, helpedWithStealth: true });

    const roll = abilityCheckRoll(state, fighterId, {
      ability: "wis",
      skill: "perception",
    });
    expect(roll.rollMode).toBeUndefined();
    expect(roll.stateAfterCheck.helpAbilityChecks).toEqual(
      state.helpAbilityChecks,
    );
  });

  test("Poisoned gives Disadvantage on an Influence check and on Initiative", () => {
    const poisoned = fighterBattle({ poisoned: true });
    const plain = fighterBattle({ poisoned: false });

    expect(
      temporaryAbilityCheckRollModeInfluenceSkillCheck(
        poisoned,
        fighterId,
        difficultyClass(10),
      ).hole.rollMode,
    ).toBe("disadvantage");
    expect(requiredInitiativeRollModeForCombatant(poisoned, fighterId)).toBe(
      "disadvantage",
    );
    expect(
      requiredInitiativeRollModeForCombatant(plain, fighterId),
    ).toBeUndefined();
  });
});
