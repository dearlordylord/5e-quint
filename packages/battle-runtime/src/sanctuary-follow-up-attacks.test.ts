// spells.md:4709, Sanctuary: "any creature who targets the warded creature
// with an attack roll or a damaging spell must succeed on a Wisdom saving
// throw or either choose a new target or lose the attack or spell."
// equipment.md:98, Cleave: "a second creature within 5 feet of the first that
// is also within your reach". classes.md:6823, Horde Breaker: "a different
// creature that is within 5 feet of the original target, that is within the
// weapon's range, and that you haven't attacked this turn".
import { describe, expect, test } from "vitest";
import { TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE } from "./battle-reducer/targeting-save-interdiction.ts";
import {
  attackDamageHoleAfterHit,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackTargetSpatialFact,
  type BattleFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  movementFeet,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  targetFill,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./index.ts";
import {
  USES,
  type Use,
  otherGoblinId,
  secondTargetFact,
  wardedSkeletonBattle,
} from "./sanctuary-follow-up-attacks.test-support.ts";
import {
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

const hp = (state: ReturnType<typeof followUpAtWarded>["state"], id: string) =>
  Number([...state.combatants.values()].find((c) => c.combatantId === id)?.hp);

const usedThisTurn = (
  state: ReturnType<typeof followUpAtWarded>["state"],
  use: (typeof USES)[number]["use"],
) =>
  use === "Cleave"
    ? state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
        fighterId,
      )
    : state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn.some(
        ({ attackerId }) => attackerId === fighterId,
      );

/**
 * The Fighter's hit on the Goblin, the use taken, and the Skeleton named as
 * its second target. The Skeleton is warded, and with `bothWarded` so is the
 * other Goblin.
 */
function followUpAtWarded(use: Use, bothWarded = false) {
  const battle = wardedSkeletonBattle(use);
  const state = bothWarded ? withSanctuaryOn(battle, otherGoblinId) : battle;
  const subject = fighterAttackSubject(state, use.weapon);
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const primaryTarget = attackInitialTargetHole(state, subject);
  const hit = { total: 25, naturalD20: 15 } as const;
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const primaryDamage = attackDamageHoleAfterHit(
    state,
    primaryTarget,
    primaryRoll,
    hit,
    subject,
    goblinId,
  );
  const primary: BattleFill[] = [
    attackTargetFill(primaryTarget, fighterId, goblinId, selection),
    attackRollFill(primaryRoll, hit),
    damageRollFillWithGroups(primaryDamage, [[1]]),
  ];
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [...primary, ...fills] });
  const decision = requireHole(resolve([]), "unitFeatureDecision");
  const used = unitFeatureDecisionFill(decision, "use");
  const targetHole = requireHole(resolve([used]), "targetChoice");
  const request = targetHole.targetSpatialFactRequest;
  if (request === undefined)
    throw new Error("Expected the second target's fact.");
  /** The facts that make a creature the second target. */
  const factsOf = (id: CombatantId, near = true, distanceFeet = 5) => [
    attackTargetSpatialFact(
      fighterId,
      id,
      selection,
      movementFeet(distanceFeet),
    ),
    ...(near ? [secondTargetFact(request, id)] : []),
  ];
  const second = targetFill(targetHole, skeletonId, factsOf(skeletonId));
  const answered = (fills: readonly BattleFill[]) =>
    resolve([used, second, ...fills]);
  return {
    state,
    targetHole,
    answered,
    factsOf,
    ward: requireHole(answered([]), "targetingSaveInterdictionOutcome"),
    hit,
  };
}

describe.each(USES)("Sanctuary against $use's attack", (use) => {
  test("asks the save, and offers the other creature beside the first target", () => {
    const { ward, targetHole } = followUpAtWarded(use);
    expect(ward).toMatchObject({
      wardedCombatantId: skeletonId,
      triggeringCombatantId: fighterId,
      triggeringTargetEventId: targetHole.holeId,
      targetSpatialFactRequest: targetHole.targetSpatialFactRequest,
    });
    expect(ward.choices).toContain(otherGoblinId);
    for (const id of [skeletonId, goblinId, fighterId]) {
      expect(ward.choices).not.toContain(id);
    }
  });

  test("is lost on a failed save, and its use is spent", () => {
    const { state, answered, ward } = followUpAtWarded(use);
    const lost = requireResolved(
      answered([wardSaveFill(ward, "losesTheAttack")]),
    );
    expect(hp(lost.state, skeletonId)).toBe(hp(state, skeletonId));
    expect(hp(lost.state, otherGoblinId)).toBe(hp(state, otherGoblinId));
    expect(usedThisTurn(lost.state, use.use)).toBe(true);
  });

  test("goes on to its roll after a passed save", () => {
    const { answered, ward } = followUpAtWarded(use);
    expect(
      requireHole(answered([wardSaveFill(ward, "passes")]), "attackRoll"),
    ).toMatchObject({ label: `${use.use} attack roll` });
  });

  test("turns to the other Goblin on a failed save, and hits it", () => {
    const { state, answered, ward, factsOf, hit } = followUpAtWarded(use);
    const moved = wardSaveFill(ward, {
      newTargetId: otherGoblinId,
      spatialFacts: factsOf(otherGoblinId),
    });
    const roll = requireHole(answered([moved]), "attackRoll");
    const rolled = [moved, attackRollFill(roll, hit)];
    const damage = requireHole(answered(rolled), "rolledDice");
    const after = requireResolved(
      answered([...rolled, damageRollFillWithGroups(damage, [[1]])]),
    );
    expect(hp(after.state, otherGoblinId)).toBeLessThan(
      hp(state, otherGoblinId),
    );
    expect(hp(after.state, skeletonId)).toBe(hp(state, skeletonId));
    expect(usedThisTurn(after.state, use.use)).toBe(true);
  });

  test("asks a second ward's save when the other Goblin is warded too, and offers neither", () => {
    const { state, answered, ward, factsOf } = followUpAtWarded(use, true);
    const moved = wardSaveFill(ward, {
      newTargetId: otherGoblinId,
      spatialFacts: factsOf(otherGoblinId),
    });
    const second = requireHole(
      answered([moved]),
      "targetingSaveInterdictionOutcome",
    );
    expect(second).toMatchObject({ wardedCombatantId: otherGoblinId });
    expect(second.holeId).not.toBe(ward.holeId);
    for (const id of [skeletonId, otherGoblinId]) {
      expect(second.choices).not.toContain(id);
    }
    const lost = requireResolved(
      answered([moved, wardSaveFill(second, "losesTheAttack")]),
    );
    for (const id of [skeletonId, otherGoblinId]) {
      expect(hp(lost.state, id)).toBe(hp(state, id));
    }
    expect(usedThisTurn(lost.state, use.use)).toBe(true);
  });

  test("refuses a new target out of reach", () => {
    const { answered, ward, factsOf } = followUpAtWarded(use);
    expect(
      answered([
        wardSaveFill(ward, {
          newTargetId: otherGoblinId,
          spatialFacts: factsOf(otherGoblinId, true, 10),
        }),
      ]),
    ).toMatchObject({ tag: "invalid" });
  });

  test("refuses a new target that isn't beside the first, the warded one, and a failure without an outcome", () => {
    const { answered, ward, factsOf } = followUpAtWarded(use);
    expect(
      answered([
        wardSaveFill(ward, {
          newTargetId: otherGoblinId,
          spatialFacts: factsOf(otherGoblinId, false),
        }),
      ]),
    ).toMatchObject({ tag: "invalid" });
    expect(
      answered([
        wardSaveFill(ward, {
          newTargetId: skeletonId,
          spatialFacts: factsOf(skeletonId),
        }),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: `${skeletonId} isn't one of the creatures that the attack or spell can target instead.`,
    });
    expect(answered([wardSaveFill(ward, "failsWithoutOutcome")])).toMatchObject(
      {
        tag: "invalid",
        message: TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE,
      },
    );
  });
});
