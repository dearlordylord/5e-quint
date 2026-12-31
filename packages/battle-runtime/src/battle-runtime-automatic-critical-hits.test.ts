import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";
import {
  fighterAttackSubject,
  fighterId,
  fighterTurnWithReadiedRay,
  fighterVsGoblinBattle,
  goblinAttackSubject,
  goblinId,
  goblinTurnBattle,
  requireHole,
  wizardId,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import {
  rollAttack,
  SPELL_ATTACK_ROUTE_SPELL_IDS,
  spellAttack,
  type AttackInput,
} from "./spell-attack-routes.test-support.ts";
import {
  fireBoltUnitId,
  shockingGraspUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

// RAW: .references/srd-5.2.1/rules-glossary.md, Paralyzed and Unconscious,
// "Automatic Critical Hits.": "Any attack roll that hits you is a Critical Hit
// if the attacker is within 5 feet of you."

const CONDITIONS = ["paralyzed", "unconscious", "stunned"] as const;
type TestedCondition = (typeof CONDITIONS)[number];

const DISTANCE_CASES = CONDITIONS.flatMap((condition) =>
  [5, 10].map((distanceFeet) => ({
    condition,
    distanceFeet,
    critical: condition !== "stunned" && distanceFeet === 5,
  })),
);

describe("Automatic Critical Hits on Paralyzed and Unconscious creatures", () => {
  test.each(DISTANCE_CASES)(
    "a weapon hit on a target that is $condition from $distanceFeet feet: critical $critical",
    ({ condition, distanceFeet, critical }) => {
      const state = withCondition(goblinTurnBattle(), fighterId, condition);
      expect(
        damageHoleAfterHit({
          state,
          subject: goblinAttackSubject(state, "Shortbow"),
          targetId: fighterId,
          distanceFeet,
        }).hole,
      ).toMatchObject({ critical });
    },
  );

  test("a melee weapon hit on an adjacent Paralyzed target is critical", () => {
    const state = withCondition(fighterVsGoblinBattle(), goblinId, "paralyzed");
    expect(
      damageHoleAfterHit({
        state,
        subject: fighterAttackSubject(state),
        targetId: goblinId,
        distanceFeet: 5,
      }).hole,
    ).toMatchObject({ critical: true });
  });

  describe.each(SPELL_ATTACK_ROUTE_SPELL_IDS)("%s", (spellId) => {
    test.each(DISTANCE_CASES)(
      "a hit on a target that is $condition with the caster $distanceFeet feet away: critical $critical",
      ({ condition, distanceFeet, critical }) => {
        expect(
          damageHoleAfterHit({
            ...spellAttackOn(spellId, condition),
            targetId: spellTargetId,
            distanceFeet,
          }).hole,
        ).toMatchObject({ critical });
      },
    );
  });

  test("a melee spell attack without a stated distance is not an automatic Critical Hit", () => {
    expect(
      damageHoleAfterHit({
        ...spellAttackOn(shockingGraspUnitId, "paralyzed"),
        targetId: spellTargetId,
        distanceFeet: null,
      }).hole,
    ).toMatchObject({ critical: false });
  });

  test("a miss on an adjacent Paralyzed target stays a miss", () => {
    const { state, subject } = spellAttackOn(fireBoltUnitId, "paralyzed");
    const { result } = rollAttack({
      state,
      subject,
      targetId: spellTargetId,
      distanceFeet: 5,
      attackRoll: { total: 4, naturalD20: 2 },
    });
    expect(result.tag).toBe("resolved");
    if (result.tag !== "resolved") return;
    expect(requireCombatant(result.state, spellTargetId).hp).toBe(
      requireCombatant(state, spellTargetId).hp,
    );
  });

  test("a readied spell released at an adjacent Paralyzed target takes the critical damage dice", () => {
    const state = withCondition(
      fighterTurnWithReadiedRay("saveFailed"),
      goblinId,
      "paralyzed",
    );
    const readied = state.readiedSpells.get(wizardId);
    if (readied === undefined)
      throw new Error("Expected the Wizard to hold a readied spell.");
    const subject: BattleSubject = {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "releaseReadiedSpell",
      readiedSpellCasterId: wizardId,
      procedureRef: readied.procedureRef,
    };
    const { hole, fills } = damageHoleAfterHit({
      state,
      subject,
      targetId: goblinId,
      distanceFeet: 5,
    });
    expect(hole).toMatchObject({ critical: true });
    const released = resolveBattleSubject({
      state,
      subject,
      fills: [...fills, damageRollFillWithGroups(hole, [[2, 3]])],
    });
    expect(released.tag).toBe("resolved");
    if (released.tag !== "resolved") return;
    expect(Number(requireCombatant(released.state, goblinId).hp)).toBe(
      Number(requireCombatant(state, goblinId).hp) - 5,
    );
  });
});

function withCondition(
  state: BattleState,
  id: CombatantId,
  condition: Condition,
): BattleState {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      id,
      battleCreatureStateWithKnockOutPreservedConditions(
        creature,
        applyCondition(creature.standaloneConditions, condition),
      ),
    ),
  };
}

function spellAttackOn(spellId: string, condition: TestedCondition) {
  return spellAttack(spellId, {
    targetConditions: [condition],
    targetHp: 60,
    targetMaxHp: 60,
  });
}

function damageHoleAfterHit(input: AttackInput) {
  const { result, fills } = rollAttack({
    ...input,
    attackRoll: { total: 25, naturalD20: 15 },
  });
  return { hole: requireHole(result, "rolledDice"), fills };
}
