import { expect, test } from "vitest";
import { casterSeesPoint } from "./battle-reducer/caster-sight.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import {
  applyCondition,
  EMPTY_CONDITION_STATE,
} from "@dnd/shared-algebras/conditions-algebra";
import { testBattleCreatureStateWithConditions } from "./battle-runtime.test-support.ts";

test("a point uses the shared observer consciousness facts", () => {
  const session = spellBattle({ preparedSpells: [], spellSlots: [] });
  const state = session.state;
  const caster = requireCombatant(state, spellCasterId);
  const sees = (
    conditions: Parameters<typeof testBattleCreatureStateWithConditions>[1],
  ) =>
    casterSeesPoint({
      state: {
        ...state,
        combatants: new Map(state.combatants).set(
          spellCasterId,
          testBattleCreatureStateWithConditions(caster, conditions),
        ),
      },
      casterId: spellCasterId,
      battleObserverSenses: undefined,
      sightFacts: POINT_IN_PLAIN_VIEW,
    });
  expect(sees(EMPTY_CONDITION_STATE)).toBe(true);
  expect(sees(applyCondition(EMPTY_CONDITION_STATE, "unconscious"))).toBe(
    false,
  );
});
