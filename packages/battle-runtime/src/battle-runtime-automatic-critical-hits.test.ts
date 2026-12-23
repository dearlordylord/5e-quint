import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet, type Condition } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";
import {
  attackRollFill,
  battleResolutionHolesForTest,
  fighterAttackSubject,
  fighterId,
  fighterTurnWithReadiedRay,
  fighterVsGoblinBattle,
  goblinAttackSubject,
  goblinId,
  goblinTurnBattle,
  requireHole,
  targetFill,
  wizardId,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import {
  chromaticOrbUnitId,
  fireBoltUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  shockingGraspUnitId,
  spellCasterId,
  spellTargetId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

// RAW: .references/srd-5.2.1/rules-glossary.md, Paralyzed and Unconscious,
// "Automatic Critical Hits.": "Any attack roll that hits you is a Critical Hit
// if the attacker is within 5 feet of you."

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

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

  describe.each([
    fireBoltUnitId,
    shockingGraspUnitId,
    scorchingRayUnitId,
    chromaticOrbUnitId,
    iceKnifeUnitId,
    spiritualWeaponUnitId,
  ])("%s", (spellId) => {
    test.each(DISTANCE_CASES)(
      "a hit on a target that is $condition with the caster $distanceFeet feet away: critical $critical",
      ({ condition, distanceFeet, critical }) => {
        expect(
          damageHoleAfterHit({
            ...spellAttack(spellId, condition),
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
        ...spellAttack(shockingGraspUnitId, "paralyzed"),
        targetId: spellTargetId,
        distanceFeet: null,
      }).hole,
    ).toMatchObject({ critical: false });
  });

  test("a miss on an adjacent Paralyzed target stays a miss", () => {
    const { state, subject } = spellAttack(fireBoltUnitId, "paralyzed");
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
      fighterTurnWithReadiedRay("attackHit"),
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

function spellAttack(
  spellId: string,
  condition: TestedCondition,
): { readonly state: BattleState; readonly subject: BattleSubject } {
  const spell = spellRecord(spellId);
  const isCantrip =
    spellId === fireBoltUnitId || spellId === shockingGraspUnitId;
  const isBonusActionSpell = spellId === spiritualWeaponUnitId;
  const session = spellBattle({
    cantrips: isCantrip ? [spell] : [],
    preparedSpells: isCantrip ? [] : [spell],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    targetConditions: [condition],
    targetHp: 60,
    targetMaxHp: 60,
  });
  const { subject } = isBonusActionSpell
    ? bonusSpellAct({ session, spellId })
    : spellAct({ session, spellId });
  return { state: session.state, subject };
}

type AttackInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly targetId: CombatantId;
  readonly distanceFeet: number | null;
};

function damageHoleAfterHit(input: AttackInput) {
  const { result, fills } = rollAttack({
    ...input,
    attackRoll: { total: 25, naturalD20: 15 },
  });
  return { hole: requireHole(result, "rolledDice"), fills };
}

/** The attack up to its roll, and what the roll leads to. */
function rollAttack(
  input: AttackInput & {
    readonly attackRoll: {
      readonly total: number;
      readonly naturalD20: number;
    };
  },
) {
  const { state, subject } = input;
  const fills: BattleFill[] = [];
  for (;;) {
    const pending = resolveBattleSubject({ state, subject, fills });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected the attack to ask for its roll.");
    const holes = battleResolutionHolesForTest(pending);
    const roll = holes.find((hole) => hole.kind === "attackRoll");
    if (roll !== undefined) {
      fills.push(
        attackRollFill(roll, {
          ...input.attackRoll,
          ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
        }),
      );
      return { result: resolveBattleSubject({ state, subject, fills }), fills };
    }
    const answers = holes.flatMap((hole): readonly BattleFill[] => {
      if (hole.kind === "spatialMeleeSpellAttackProxyPosition")
        return [spatialMeleeSpellAttackProxyPositionFill({ hole })];
      if (hole.kind === "damageTypeChoice")
        return [damageTypeChoiceFill(hole, "fire")];
      return hole.kind === "targetChoice"
        ? [targetFillAtDistance(hole, input)]
        : [];
    });
    if (answers.length === 0) throw new Error("Expected an attack roll hole.");
    fills.push(...answers);
  }
}

/** The target answer with the attacker's distance from the target stated. */
function targetFillAtDistance(
  hole: Parameters<typeof spatialMeleeSpellAttackProxyTargetFill>[0],
  { targetId, distanceFeet, subject }: AttackInput,
): TargetChoiceFill {
  const stated =
    distanceFeet === null ? {} : { distanceFeet: movementFeet(distanceFeet) };
  if (subject.tag === "bonusActionSpell") {
    // The force's reach says nothing of the caster, who makes the attack.
    const fill = spatialMeleeSpellAttackProxyTargetFill(
      hole,
      spiritualWeaponUnitId,
      spellCasterId,
      targetId,
    );
    return {
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []),
        {
          kind: "spellTarget",
          casterId: spellCasterId,
          targetId,
          sourceProcedureRef: subject.procedureRef,
          ...stated,
        },
      ],
    };
  }
  const fill = targetFill(hole, targetId);
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget" || fact.kind === "attackTargetDistance"
        ? { ...fact, ...stated }
        : fact,
    ),
  };
}
