// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.RANGED_CLOSE_COMBAT_ROLL_MODE
// SRD 5.2.1 "Ranged Attacks in Close Combat" for weapon and Stat Block
// attacks on creatures: one table-supplied enemy proximity fact per ranged
// attack, the same fact ranged Spell Attacks use.
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { Condition } from "@dnd/shared/types";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";
import type { BattleState, BattleTargetSpatialFact } from "./index.ts";
import { combatantId } from "./identity.ts";
import {
  applyIsolatedHpDamageForTest,
  attackExecutionSelectionForSubjectForTest,
  battleProcedureExecutionRefForTest,
  battleId,
  characterSeed,
  endTurn,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinAttackSubject,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  targetFill,
} from "./battle-runtime.test-support.ts";

import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";

type ProximityEnemy = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "rangedAttackEnemyProximity" }
>["enemies"][number];

function goblinTurn(): BattleState {
  return requireResolved(
    endTurn({ state: fighterVsGoblinBattle(), actorId: fighterId }),
  ).state;
}

function withFighterCondition(
  state: BattleState,
  condition: Condition,
): BattleState {
  const fighter = state.combatants.get(fighterId);
  if (fighter === undefined) throw new Error("Expected the fighter.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      fighterId,
      battleCreatureStateWithKnockOutPreservedConditions(
        fighter,
        applyCondition(fighter.standaloneConditions, condition),
      ),
    ),
  };
}

function fighterWithin5Feet(
  overrides: Partial<ProximityEnemy> = {},
): ProximityEnemy {
  return {
    enemyId: fighterId,
    distanceFeet: movementFeet(5),
    enemyCanSeeAttacker: true,
    ...overrides,
  };
}

function shortbowAttack(input: {
  readonly state: BattleState;
  readonly distanceFeet?: MovementFeet;
  readonly proximity: readonly BattleTargetSpatialFact[];
}) {
  const subject = goblinAttackSubject(input.state, "Shortbow");
  const hole = requireHole(
    resolveBattleSubject({ state: input.state, subject, fills: [] }),
    "targetChoice",
  );
  return resolveBattleSubject({
    state: input.state,
    subject,
    fills: [
      {
        kind: "targetChoice",
        holeId: hole.holeId,
        value: fighterId,
        spatialFacts: [
          {
            kind: "attackTargetDistance",
            actorId: goblinId,
            targetId: fighterId,
            ...attackExecutionSelectionForSubjectForTest(subject),
            distanceFeet: input.distanceFeet ?? movementFeet(5),
          },
          ...input.proximity,
        ],
      },
    ],
  });
}

function shortbowProximity(
  state: BattleState,
  enemies: readonly ProximityEnemy[],
): BattleTargetSpatialFact {
  return {
    kind: "rangedAttackEnemyProximity",
    attackerId: goblinId,
    procedureRef: goblinAttackSubject(state, "Shortbow").procedureRef,
    enemies,
  };
}

function rollModeOf(result: ReturnType<typeof resolveBattleSubject>) {
  return requireHole(result, "attackRoll").rollMode;
}

describe("battle runtime: Ranged Attacks in Close Combat", () => {
  test("a ranged weapon attack has Disadvantage when its 5-foot target can see the attacker", () => {
    const state = goblinTurn();
    expect(
      rollModeOf(
        shortbowAttack({
          state,
          proximity: [shortbowProximity(state, [fighterWithin5Feet()])],
        }),
      ),
    ).toBe("disadvantage");
  });

  test("an enemy other than the target counts, independently of the target", () => {
    const nearbyEnemyId = combatantId("synthetic-nearby-enemy");
    const state = startBattleRight({
      battleId: battleId("synthetic-third-enemy"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({ initiative: 10 }),
        characterSeed({ combatantId: nearbyEnemyId, initiative: 5 }),
      ],
    });
    expect(
      rollModeOf(
        shortbowAttack({
          state,
          distanceFeet: movementFeet(30),
          proximity: [
            shortbowProximity(state, [
              {
                enemyId: nearbyEnemyId,
                distanceFeet: movementFeet(5),
                enemyCanSeeAttacker: true,
              },
            ]),
          ],
        }),
      ),
    ).toBe("disadvantage");
  });

  test("selected defender Blindsight contributes close-combat Disadvantage only for that enemy", () => {
    const otherEnemyId = combatantId("synthetic-unseeing-adjacent-enemy");
    const session = startBattleSessionRight({
      battleId: battleId("battle:shortbow-against-blindsight"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        statBlockCreatureInit({
          combatantId: fighterId,
          initiative: 10,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_giant_bat"),
          ),
        }),
        characterSeed({ combatantId: otherEnemyId, initiative: 5 }),
      ],
    });
    const subject = goblinAttackSubject(session.state, "Shortbow");
    const discovery = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [],
    });
    if (
      discovery.tag !== "needsHoles" ||
      discovery.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected Shortbow target selection.");
    const target = discovery.envelope.frontier.holes.find(
      ({ kind }) => kind === "targetChoice",
    );
    if (target === undefined) throw new Error("Expected Shortbow target hole.");

    const targetHoleId = target.holeId;

    function modeForListedEnemy(enemyId: ProximityEnemy["enemyId"]) {
      const result = resolveBattleRuntimeSubject({
        session,
        subject,
        fills: [
          {
            kind: "targetChoice",
            holeId: targetHoleId,
            value: fighterId,
            spatialFacts: [
              {
                kind: "attackTargetDistance",
                actorId: goblinId,
                targetId: fighterId,
                ...attackExecutionSelectionForSubjectForTest(subject),
                distanceFeet: movementFeet(5),
                attackerCover: "none",
              },
              shortbowProximity(session.state, [
                fighterWithin5Feet({ enemyId, enemyCanSeeAttacker: false }),
              ]),
            ],
          },
        ],
      });
      if (
        result.tag !== "needsHoles" ||
        result.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected a scoped Shortbow roll frontier.");
      const roll = result.envelope.frontier.holes.find(
        ({ kind }) => kind === "attackRoll",
      );
      if (roll?.kind !== "attackRoll")
        throw new Error("Expected Shortbow roll hole.");
      return roll.rollMode;
    }

    expect(modeForListedEnemy(fighterId)).toBe("disadvantage");
    expect(modeForListedEnemy(otherEnemyId)).toBeUndefined();
  });

  test("a Prone target 5 feet away cancels the close-combat Disadvantage", () => {
    const state = withFighterCondition(goblinTurn(), "prone");
    expect(
      rollModeOf(
        shortbowAttack({
          state,
          proximity: [shortbowProximity(state, [fighterWithin5Feet()])],
        }),
      ),
    ).toBe("normal");
  });

  test("no qualifying enemy leaves the roll normal", () => {
    const state = goblinTurn();
    for (const enemies of [
      [],
      [fighterWithin5Feet({ enemyCanSeeAttacker: false })],
      [fighterWithin5Feet({ distanceFeet: movementFeet(10) })],
    ]) {
      expect(
        rollModeOf(
          shortbowAttack({
            state,
            distanceFeet: enemies[0]?.distanceFeet ?? movementFeet(5),
            proximity: [shortbowProximity(state, enemies)],
          }),
        ),
      ).toBeUndefined();
    }
  });

  test("an Incapacitated enemy within 5 feet doesn't impose Disadvantage", () => {
    const state = withFighterCondition(goblinTurn(), "incapacitated");
    expect(
      rollModeOf(
        shortbowAttack({
          state,
          proximity: [shortbowProximity(state, [fighterWithin5Feet()])],
        }),
      ),
    ).toBeUndefined();
  });

  test("a character who died outright within 5 feet doesn't impose Disadvantage", () => {
    const fallenId = combatantId("synthetic-fallen-enemy");
    const state = startBattleRight({
      battleId: battleId("synthetic-fallen-enemy"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({ initiative: 10 }),
        characterSeed({ combatantId: fallenId, initiative: 5 }),
      ],
    });
    const enemy = state.combatants.get(fallenId);
    if (enemy === undefined || enemy.positiveHpUnconscious !== null)
      throw new Error("Expected the enemy.");
    const fallen = applyIsolatedHpDamageForTest(
      enemy,
      Number(enemy.hp) + Number(enemy.maxHp),
      { deathFailuresAtZeroHp: 1 },
    );
    // "If you reach 0 Hit Points and don't die instantly, you have the
    // Unconscious condition" (playing-the-game.md, "Falling Unconscious").
    expect(fallen.standaloneConditions).toEqual(enemy.standaloneConditions);
    const rollMode = (battle: BattleState) =>
      rollModeOf(
        shortbowAttack({
          state: battle,
          distanceFeet: movementFeet(30),
          proximity: [
            shortbowProximity(battle, [
              {
                enemyId: fallenId,
                distanceFeet: movementFeet(5),
                enemyCanSeeAttacker: true,
              },
            ]),
          ],
        }),
      );
    expect(rollMode(state)).toBe("disadvantage");
    expect(
      rollMode({
        ...state,
        combatants: new Map(state.combatants).set(fallenId, fallen),
      }),
    ).toBeUndefined();
  });

  test("a ranged weapon attack requires exactly one proximity fact scoped to the attack", () => {
    const state = goblinTurn();
    const message =
      "Ranged attack target requires one scoped enemy proximity qualification; supply enemies: [] only after checking no enemies qualify.";
    const scoped = shortbowProximity(state, []);
    if (scoped.kind !== "rangedAttackEnemyProximity") return;
    for (const proximity of [
      [],
      [scoped, scoped],
      [
        {
          ...scoped,
          procedureRef: battleProcedureExecutionRefForTest("another-attack"),
        },
      ],
      [{ ...scoped, attackerId: fighterId }],
    ]) {
      expect(shortbowAttack({ state, proximity })).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message,
      });
    }
  });

  test.each([
    {
      name: "duplicate",
      enemies: [fighterWithin5Feet(), fighterWithin5Feet()],
      message: `Ranged attack enemy proximity list repeats combatant ${fighterId}.`,
    },
    {
      name: "self",
      enemies: [fighterWithin5Feet({ enemyId: goblinId })],
      message: `Ranged attacker ${goblinId} cannot be listed as its own nearby enemy.`,
    },
    {
      name: "unknown",
      enemies: [
        fighterWithin5Feet({ enemyId: combatantId("unknown-nearby-enemy") }),
      ],
      message:
        "Ranged attack enemy proximity list names unknown combatant unknown-nearby-enemy.",
    },
  ])(
    "names the $name enemy-list error and accepts a correction",
    ({ enemies, message }) => {
      const state = goblinTurn();
      const valid = () =>
        shortbowAttack({ state, proximity: [shortbowProximity(state, [])] });
      const before = valid();
      const refused = shortbowAttack({
        state,
        proximity: [shortbowProximity(state, enemies)],
      });
      expect(refused).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message,
        snapshot: before.snapshot,
      });
      const corrected = valid();
      requireHole(corrected, "attackRoll");
      expect(corrected).toEqual(before);
    },
  );

  test("a melee weapon attack needs no proximity fact", () => {
    const state = fighterVsGoblinBattle();
    const subject = fighterAttackSubject(state);
    const hole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    expect(hole.attack?.targetConstraint.kind).toBe("meleeReach");
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(hole, goblinId)],
    });
    expect(result).toMatchObject({ tag: "needsHoles" });
    expect(rollModeOf(result)).toBeUndefined();
  });
});
