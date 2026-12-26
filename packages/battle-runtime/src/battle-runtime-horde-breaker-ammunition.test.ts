import { unitId } from "@dnd/shared/game-facts";
import { classLevel, resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  huntersPreyUnitRef,
  interruptDecisionFill,
  reactionModifierUnitRef,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testCharacterWeaponAttackForUnit,
  uncannyDodgeUnit,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  sanctuaryCleric,
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { withDefense } from "./weapon-attack-routes.test-support.ts";

const HIT = { total: 18, naturalD20: 15 } as const;
const MISS = { total: 1, naturalD20: 1 } as const;

type RangedWeapon = {
  readonly weaponId: "weapon_longbow" | "weapon_light_crossbow";
  readonly name: "Longbow" | "Light Crossbow";
  readonly ammunition: "arrow" | "bolt";
};

const LONGBOW: RangedWeapon = {
  weaponId: "weapon_longbow",
  name: "Longbow",
  ammunition: "arrow",
};

const LIGHT_CROSSBOW: RangedWeapon = {
  weaponId: "weapon_light_crossbow",
  name: "Light Crossbow",
  ammunition: "bolt",
};

/**
 * A Ranger with Horde Breaker shooting a goblin, with a second target beside
 * it that can answer a hit with Uncanny Dodge when `secondTargetReacts`.
 */
function hordeBreakerShot(input: {
  readonly pieces: number;
  readonly magic?: true;
  readonly weapon?: RangedWeapon;
  readonly secondTargetReacts?: true;
  /** A Cleric's Sanctuary wards the second target. */
  readonly secondTargetWarded?: true;
}) {
  const weapon = input.weapon ?? LONGBOW;
  const started = startBattleRight({
    battleId: battleId("battle-horde-breaker-ammunition"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "ranger", level: 3 }],
        characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
        // Dexterity enough for the Longbow's Heavy property.
        d20Statistics: testCharacterD20Statistics({ str: 16, dex: 16 }),
        attack: testCharacterWeaponAttackForUnit(unitId(weapon.weaponId)),
        ammunitionStocks: [
          ...(input.magic
            ? [
                battleAmmunitionStock(weapon.ammunition, 7),
                battleAmmunitionStock(weapon.ammunition, input.pieces, {
                  kind: "bonusTemplate",
                  templateUnitId: unitId("magic_item_ammunition_1_2_or_3"),
                  variantId: "magic_item_ammunition_plus_1",
                  bonus: 1,
                }),
              ]
            : [battleAmmunitionStock(weapon.ammunition, input.pieces)]),
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
      input.secondTargetReacts
        ? characterSeed({
            combatantId: skeletonId,
            displayName: "Second Target",
            initiative: 9,
            classLevels: [{ className: "rogue", level: 5 }],
            attack: null,
            unitFeatures: [
              characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
                { className: "rogue", level: classLevel(5) },
              ]),
            ],
            characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
          })
        : statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
      ...(input.secondTargetWarded ? [sanctuaryCleric()] : []),
    ],
  });
  const state = input.secondTargetWarded
    ? withSanctuaryOn(started, skeletonId)
    : started;
  const subject = {
    ...fighterAttackSubject(state, weapon.name),
    ...(input.magic ? { ammunitionMagicBonus: 1 as const } : {}),
  };
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const resolve = (fills: readonly BattleFill[], from: BattleState = state) =>
    resolveBattleSubject({ state: from, subject, fills });
  const primaryTarget = attackTargetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    goblinId,
    selection,
  );
  const primaryRoll = requireHole(resolve([primaryTarget]), "attackRoll");
  const primaryMiss = [primaryTarget, attackRollFill(primaryRoll, MISS)];
  const primaryHit = [primaryTarget, attackRollFill(primaryRoll, HIT)];
  const damaged = () => [
    ...primaryHit,
    damageRollFillWithGroups(requireHole(resolve(primaryHit), "rolledDice"), [
      [1],
    ]),
  ];
  /** The fills up to Horde Breaker's target, once `primary` is made. */
  const targeted = (primary: readonly BattleFill[], from?: BattleState) => {
    const used = [
      ...primary,
      unitFeatureDecisionFill(
        requireHole(resolve(primary, from), "unitFeatureDecision"),
        "use",
      ),
    ];
    const target = requireHole(resolve(used, from), "targetChoice");
    return [
      ...used,
      targetFill(target, skeletonId, [
        attackTargetSpatialFact(fighterId, skeletonId, selection),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(target),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
  };
  /** The fills up to Horde Breaker's attack roll, once `primary` is made. */
  const aimed = (primary: readonly BattleFill[], from?: BattleState) => {
    const fills = targeted(primary, from);
    const roll = requireHole(resolve(fills, from), "attackRoll");
    return {
      hit: [...fills, attackRollFill(roll, HIT)],
      miss: [...fills, attackRollFill(roll, MISS)],
    };
  };
  return {
    state,
    subject,
    resolve,
    primaryHit,
    primaryMiss,
    damaged,
    targeted,
    aimed,
  };
}

function piecesLeft(state: BattleState): readonly number[] {
  return (state.combatants.get(fighterId)?.ammunitionStocks ?? []).map(
    (stock) => stock.remaining,
  );
}

describe("Horde Breaker's ammunition", () => {
  test.each(["hit", "miss"] as const)(
    "a +1 arrow on the second %s spends the last magic piece and leaves plain arrows alone",
    (outcome) => {
      const { resolve, primaryHit, damaged, aimed } = hordeBreakerShot({
        pieces: 2,
        magic: true,
      });
      const pending = resolve(primaryHit);
      if (pending.tag !== "needsHoles")
        throw new Error("Expected first damage.");
      expect(piecesLeft(pending.state)).toEqual([7, 1]);
      const second = aimed(damaged(), pending.state)[outcome];
      const fills =
        outcome === "hit"
          ? [
              ...second,
              damageRollFillWithGroups(
                requireHole(resolve(second, pending.state), "rolledDice"),
                [[1]],
              ),
            ]
          : second;
      const { state } = requireResolved(resolve(fills, pending.state));
      expect(piecesLeft(state)).toEqual([7, 0]);
    },
  );

  test("a second hit that a Mirror Image duplicate takes spends its arrow", () => {
    const { state, resolve, damaged, aimed } = hordeBreakerShot({ pieces: 2 });
    const mirrored = withDefense(state, skeletonId, "mirrorImage");
    const hit = aimed(damaged(), mirrored).hit;
    const duplicateRoll = damageRollFillWithGroups(
      requireHole(resolve(hit, mirrored), "rolledDice"),
      [[1, 2, 3]],
    );
    const after = requireResolved(
      resolve([...hit, duplicateRoll], mirrored),
    ).state;
    expect(piecesLeft(after)).toEqual([0]);
  });

  // spells.md:4709, Sanctuary: "must succeed on a Wisdom saving throw or
  // either choose a new target or lose the attack" (ASSUMPTIONS.md A202).
  test("a second shot that Sanctuary makes the Ranger lose spends no arrow", () => {
    const { resolve, damaged, targeted } = hordeBreakerShot({
      pieces: 20,
      secondTargetWarded: true,
    });
    const aimedAtWarded = targeted(damaged());
    const ward = requireHole(
      resolve(aimedAtWarded),
      "targetingSaveInterdictionOutcome",
    );
    const { state } = requireResolved(
      resolve([...aimedAtWarded, wardSaveFill(ward, "losesTheAttack")]),
    );
    expect(piecesLeft(state)).toEqual([resourceCount(19)]);
    expect(state.combatants.get(skeletonId)?.hp).toBe(
      requireCombatant(state, skeletonId).maxHp,
    );
  });

  test("a hit after a hit spends a second arrow", () => {
    const { resolve, damaged, aimed } = hordeBreakerShot({ pieces: 20 });
    const hit = aimed(damaged()).hit;
    const damage = requireHole(resolve(hit), "rolledDice");
    const { state } = requireResolved(
      resolve([...hit, damageRollFillWithGroups(damage, [[1]])]),
    );
    expect(piecesLeft(state)).toEqual([resourceCount(18)]);
  });

  test("a miss after a miss spends a second arrow", () => {
    const { resolve, primaryMiss, aimed } = hordeBreakerShot({ pieces: 20 });
    const { state } = requireResolved(resolve(aimed(primaryMiss).miss));
    expect(piecesLeft(state)).toEqual([resourceCount(18)]);
  });

  test("declining spends only the first attack's arrow", () => {
    const { resolve, primaryMiss } = hordeBreakerShot({ pieces: 20 });
    const decision = requireHole(resolve(primaryMiss), "unitFeatureDecision");
    const { state } = requireResolved(
      resolve([...primaryMiss, unitFeatureDecisionFill(decision, "decline")]),
    );
    expect(piecesLeft(state)).toEqual([resourceCount(19)]);
  });

  test("the last arrow can be the second attack's, resumed from the first hit's spent arrow", () => {
    const { resolve, primaryHit, damaged, aimed } = hordeBreakerShot({
      pieces: 2,
    });
    const pending = resolve(primaryHit);
    if (pending.tag !== "needsHoles") {
      throw new Error(`Expected the damage roll, got ${pending.tag}.`);
    }
    expect(piecesLeft(pending.state)).toEqual([resourceCount(1)]);
    const missed = aimed(damaged(), pending.state).miss;
    const { state } = requireResolved(resolve(missed, pending.state));
    expect(piecesLeft(state)).toEqual([resourceCount(0)]);
  });

  test("a Reaction to the second attack's hit leaves its last arrow spent once", () => {
    const { subject, resolve, primaryMiss, aimed } = hordeBreakerShot({
      pieces: 2,
      secondTargetReacts: true,
    });
    const window = resolve(aimed(primaryMiss).hit);
    if (window.tag !== "needsHoles") {
      throw new Error(`Expected a Reaction window, got ${window.tag}.`);
    }
    const answered = resolveBattleInterrupt({
      state: window.state,
      fill: interruptDecisionFill(requireHole(window, "interruptDecision"), {
        kind: "decline",
        responderId: skeletonId,
      }),
    });
    if (answered.tag !== "needsHoles") {
      throw new Error(`Expected the damage roll, got ${answered.tag}.`);
    }
    const damage = requireHole(answered, "rolledDice");
    const { state } = requireResolved(
      resolveBattleSubject({
        state: answered.state,
        subject,
        fills: [damageRollFillWithGroups(damage, [[1]])],
      }),
    );
    expect(piecesLeft(state)).toEqual([resourceCount(0)]);
  });

  test.each([
    { name: "no arrow is left", weapon: LONGBOW, pieces: 1 },
    { name: "the weapon is Loading", weapon: LIGHT_CROSSBOW, pieces: 20 },
  ])("isn't offered after a hit or a miss when $name", ({ weapon, pieces }) => {
    const { resolve, primaryHit, primaryMiss, damaged } = hordeBreakerShot({
      pieces,
      weapon,
    });
    const hit = resolve(primaryHit);
    if (hit.tag !== "needsHoles") {
      throw new Error(`Expected the damage roll, got ${hit.tag}.`);
    }
    expect(battleResolutionHolesForTest(hit).map(({ kind }) => kind)).toEqual([
      "rolledDice",
    ]);
    for (const fills of [damaged(), primaryMiss]) {
      const { state } = requireResolved(resolve(fills));
      expect(piecesLeft(state)).toEqual([resourceCount(pieces - 1)]);
    }
  });

  test("refuses the use when no arrow is left for it", () => {
    const armed = hordeBreakerShot({ pieces: 2 });
    const use = unitFeatureDecisionFill(
      requireHole(armed.resolve(armed.primaryMiss), "unitFeatureDecision"),
      "use",
    );
    const { resolve, primaryMiss, damaged } = hordeBreakerShot({ pieces: 1 });
    for (const fills of [damaged(), primaryMiss]) {
      expect(resolve([...fills, use])).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    }
  });
});
