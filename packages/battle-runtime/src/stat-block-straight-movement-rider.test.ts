// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Elk, "Ram": "If the target is a Large
// or smaller creature and the elk moved 20+ feet straight toward it
// immediately before the hit, the target takes an extra 3 (1d6) Bludgeoning
// damage and has the Prone condition."
import { statBlockId } from "@dnd/shared/game-facts";
import { classLevel, movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleUnitSupportProfilesForUnit,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  readyTriggerDescriptionForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  retaliationDamageSourceFactForTest,
  startBattleRight,
  statBlockCatalog,
  statBlockProcedurePresentationsForStateForTest,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  type BattleFill,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  statBlockAttackDamageSelectionUsesOnlyComponentNotation,
  type StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";

const monster = (
  slug: string,
  combatantId: CombatantId,
  initiative: number,
) => {
  const statBlock = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId(`stat_block_${slug}`),
  );
  return {
    combatantId,
    statBlock,
    unitCatalog: unitLibrary,
    initiative: initiativeScore(initiative),
    ammunitionStocks: [],
    conditions: [],
    ...(typeof statBlock.statBlock.size === "string"
      ? {}
      : { size: "medium" as const }),
  };
};

/** A monster that attacks a Medium fighter, or another monster. */
const battleWith = (
  attacker: string,
  options: { readonly target?: string; readonly initiative?: number } = {},
) =>
  startBattleRight({
    battleId: battleId(`battle-straight-movement-${attacker}`),
    combatants: [
      monster(attacker, goblinId, options.initiative ?? 20),
      options.target === undefined
        ? characterSeed({ initiative: 10, currentHp: 200, maxHp: 200 })
        : monster(options.target, fighterId, 10),
    ],
  });

const attackSelection = (
  state: BattleState,
  attackName: string,
  notation: StatBlockDamageComponentNotation,
) => {
  const names = new Map(
    statBlockProcedurePresentationsForStateForTest(state, goblinId).flatMap(
      (presentation) =>
        "name" in presentation
          ? [[presentation.procedureRef, presentation.name] as const]
          : [],
    ),
  );
  const selection = attackActionOptionsForActor(state, goblinId)
    .flatMap((option) =>
      option.kind === "statBlockAttack" &&
      names.get(option.procedureRef) === attackName
        ? [attackExecutionSelectionForOption(option)]
        : [],
    )
    .find(({ statBlockDamageSelection }) =>
      statBlockAttackDamageSelectionUsesOnlyComponentNotation(
        statBlockDamageSelection,
        notation,
      ),
    );
  if (selection === undefined) throw new Error(`Expected ${attackName}.`);
  return selection;
};

type TargetFact = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>[number];
type StraightMovementFact = Extract<
  TargetFact,
  { readonly kind: "attackerMovedStraightTowardTarget" }
>;

const movedStraight = (
  movedFeet: number,
  ids: Partial<Pick<StraightMovementFact, "attackerId" | "targetId">> = {},
): StraightMovementFact => ({
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId: fighterId,
  movedFeet: movementFeet(movedFeet),
  ...ids,
});

const HIT = { total: 25, naturalD20: 15 } as const;
const CRITICAL_HIT = { total: 30, naturalD20: 20 } as const;
const HIT_WITH_ADVANTAGE = { ...HIT, rollMode: "advantage" } as const;
const MISS = { total: 2, naturalD20: 1 } as const;
type TestAttackRoll = Parameters<typeof attackRollFill>[1];

/** The attack at the fighter's place, up to and with its attack roll. */
const rolledAttack = (input: {
  readonly state: BattleState;
  readonly attackName: string;
  readonly facts?: readonly TargetFact[];
  readonly notation?: StatBlockDamageComponentNotation;
  readonly roll?: TestAttackRoll;
}) => {
  const { state } = input;
  const subject = {
    tag: "action",
    actorId: goblinId,
    action: "attack",
    ...attackSelection(state, input.attackName, input.notation ?? "rolled"),
  } as const satisfies BattleSubject;
  const target = attackTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    goblinId,
    fighterId,
    undefined,
    input.facts ?? [],
  );
  const roll = attackRollFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "attackRoll",
    ),
    input.roll ?? HIT,
  );
  const fills = [target, roll];
  return {
    subject,
    fills,
    result: resolveBattleSubject({ state, subject, fills }),
  };
};

/** What a hit's damage roll asks for. */
const damageRollLabel = (input: Parameters<typeof rolledAttack>[0]) =>
  requireHole(rolledAttack(input).result, "rolledDice").label;

const isProne = (state: BattleState, combatantId: CombatantId = fighterId) =>
  snapshotBattle(state)
    .combatants.find((combatant) => combatant.combatantId === combatantId)
    ?.conditions.some((condition) => condition === "prone") ?? false;

const hpLost = (before: BattleState, after: BattleState) =>
  Number(before.combatants.get(fighterId)?.hp) -
  Number(after.combatants.get(fighterId)?.hp);

/** The battle's snapshot, encoded and read back. */
const snapshotRoundTrip = (state: BattleState) =>
  Result.getOrThrow(
    Schema.decodeUnknownResult(BattleSnapshotSchema)(
      Schema.encodeSync(BattleSnapshotSchema)(snapshotBattle(state)),
    ),
  );

/** The attack with its printed damage, resolved. */
const staticAttack = (
  state: BattleState,
  attackName: string,
  facts: readonly StraightMovementFact[] = [],
  roll: TestAttackRoll = HIT,
) => {
  const after = requireResolved(
    rolledAttack({ state, attackName, facts, notation: "static", roll }).result,
  ).state;
  return { damage: hpLost(state, after), prone: isProne(after), after };
};

describe("battle runtime: Stat Block riders after a straight move", () => {
  test("a hit after 20 feet straight toward the target deals the extra damage and knocks it Prone", () => {
    expect(
      staticAttack(battleWith("elk"), "Ram", [movedStraight(20)]),
    ).toMatchObject({ damage: 6 + 3, prone: true });
  });

  test.each([
    ["no stated move", []],
    ["a move of 19 feet", [movedStraight(19)]],
    [
      "another creature's move",
      [movedStraight(20, { attackerId: fighterId, targetId: goblinId })],
    ],
    [
      "a move toward another creature",
      [movedStraight(20, { targetId: goblinId })],
    ],
  ])("a hit after %s is an ordinary one", (_move, facts) => {
    expect(staticAttack(battleWith("elk"), "Ram", facts)).toMatchObject({
      damage: 6,
      prone: false,
    });
  });

  test("a miss does nothing, however far the attacker moved", () => {
    expect(
      staticAttack(battleWith("elk"), "Ram", [movedStraight(60)], MISS),
    ).toMatchObject({ damage: 0, prone: false });
  });

  test("the size limit decides the rider: a Large target escapes the Boar's Gore but not the Elk's Ram", () => {
    const facts = [movedStraight(20)];

    expect(
      staticAttack(battleWith("boar", { target: "ogre" }), "Gore", facts),
    ).toMatchObject({ damage: 4, prone: false });
    expect(
      staticAttack(battleWith("elk", { target: "ogre" }), "Ram", facts),
    ).toMatchObject({ damage: 6 + 3, prone: true });
  });

  test("a target immune to Prone still takes the extra damage", () => {
    expect(
      staticAttack(battleWith("elk", { target: "gelatinous_cube" }), "Ram", [
        movedStraight(20),
      ]),
    ).toMatchObject({ damage: 6 + 3, prone: false });
  });

  test("the damage roll asks for the extra dice, doubled on a Critical Hit", () => {
    const state = battleWith("elk");
    const attackName = "Ram";
    const facts = [movedStraight(20)];

    expect(damageRollLabel({ state, attackName })).toBe(
      "Stat Block Attack damage (1d6+3-bludgeoning)",
    );
    expect(damageRollLabel({ state, attackName, facts })).toBe(
      "Stat Block Attack damage (1d6+1d6+3-bludgeoning)",
    );
    expect(
      damageRollLabel({ state, attackName, facts, roll: CRITICAL_HIT }),
    ).toBe("Stat Block Attack damage (2d6+2d6+3-bludgeoning)");
  });

  test("the rolled extra damage adds to its own type beside a second base type", () => {
    const state = battleWith("giant_elk");
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Ram",
      facts: [movedStraight(20)],
    });
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          damageRollFillWithGroups(requireHole(result, "rolledDice"), [
            [1, 2],
            [3, 4],
            [2, 2],
          ]),
        ],
      }),
    ).state;

    expect(hpLost(state, after)).toBe(1 + 2 + 4 + (3 + 4) + (2 + 2));
    expect(isProne(after)).toBe(true);
  });

  test("the attack is made at creatures only", () => {
    const state = battleWith("elk");
    const hole = requireHole(
      resolveBattleSubject({
        state,
        subject: {
          tag: "action",
          actorId: goblinId,
          action: "attack",
          ...attackSelection(state, "Ram", "rolled"),
        },
        fills: [],
      }),
      "targetChoice",
    );

    expect(hole.attack?.acceptsObjectTarget).toBeUndefined();
  });

  test("the target hole asks for the move only when the attack needs it", () => {
    const requestedFeet = (attacker: string, attackName: string) => {
      const state = battleWith(attacker);
      return requireHole(
        resolveBattleSubject({
          state,
          subject: {
            tag: "action",
            actorId: goblinId,
            action: "attack",
            ...attackSelection(state, attackName, "rolled"),
          },
          fills: [],
        }),
        "targetChoice",
      ).attack?.straightMovementRiderMinimumFeet;
    };

    expect(requestedFeet("elk", "Ram")).toBe(movementFeet(20));
    expect(requestedFeet("minotaur_of_baphomet", "Gore (Recharge 5–6)")).toBe(
      movementFeet(10),
    );
    expect(requestedFeet("dire_wolf", "Bite")).toBeUndefined();
  });

  test("each attack of a Multiattack has its own move", () => {
    const start = battleWith("triceratops");
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;

    const charge = staticAttack(activated, "Gore", [movedStraight(20)]);
    expect(charge).toMatchObject({ damage: 19 + 9, prone: true });
    // The Prone target gives the second Gore Advantage.
    expect(
      staticAttack(charge.after, "Gore", [], HIT_WITH_ADVANTAGE).damage,
    ).toBe(19);
  });

  test("a snapshot waiting on the damage roll reads back unchanged", () => {
    const { result } = rolledAttack({
      state: battleWith("elk"),
      attackName: "Ram",
      facts: [movedStraight(20)],
    });
    if (result.tag !== "needsHoles") throw new Error("Expected the damage.");

    expect(snapshotRoundTrip(result.state)).toEqual(
      snapshotBattle(result.state),
    );
  });
});

describe("battle runtime: a Reaction to the damage of a hit after a straight move", () => {
  test("the waiting damage reads back from a snapshot and lands with its extra dice", () => {
    const retaliation = unitLibrary.requireUnit("barbarian_retaliation");
    const classLevels = [{ className: "barbarian", level: 10 }] as const;
    const state = startBattleRight({
      battleId: battleId("battle-straight-movement-retaliation"),
      combatants: [
        monster("elk", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: 100,
          maxHp: 100,
          classLevels: [...classLevels],
          unitFeatures: [
            characterBattleFeatureInitForTest(retaliation, [
              { className: "barbarian", level: classLevel(10) },
            ]),
          ],
          characterUnitRefs: [
            {
              unit: retaliation,
              supportProfiles: Result.getOrThrow(
                battleUnitSupportProfilesForUnit({ unit: retaliation }),
              ),
            },
          ],
        }),
      ],
    });
    const damaged = rolledAttack({
      state,
      attackName: "Ram",
      facts: [
        movedStraight(20),
        retaliationDamageSourceFactForTest(state, {
          reactorId: fighterId,
          damageSourceId: goblinId,
        }),
      ],
      notation: "static",
    }).result;
    if (damaged.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    const pending = battleFrontierInterruptDecisionForState(damaged.state);
    if (pending === null) throw new Error("Expected Retaliation's decision.");
    expect(snapshotRoundTrip(damaged.state)).toEqual(
      snapshotBattle(damaged.state),
    );

    const after = requireResolved(
      resolveBattleInterrupt({
        state: damaged.state,
        fill: interruptDecisionFill(pending.decisionHole, {
          kind: "decline",
          responderId: fighterId,
        }),
      }),
    ).state;
    expect(hpLost(state, after)).toBe(6 + 3);
    expect(isProne(after)).toBe(true);
  });
});

/** The monster's Opportunity Attack as the fighter leaves its reach. */
const opportunityAttack = (
  attacker: string,
  attackName: string,
  roll: TestAttackRoll,
) => {
  const state = battleWith(attacker, { initiative: 5 });
  const selection = attackSelection(state, attackName, "static");
  const move = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  } as const satisfies BattleSubject;
  const provoked = resolveBattleSubject({
    state,
    subject: move,
    fills: [
      movementFill(
        requireHole(
          resolveBattleSubject({ state, subject: move, fills: [] }),
          "movement",
        ),
        {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: goblinId,
              distanceFeet: movementFeet(5),
              ...selection,
            },
          ],
        },
      ),
    ],
  });
  if (provoked.tag !== "needsHoles") throw new Error("Expected the Reaction.");
  const pending = battleFrontierInterruptDecisionForState(provoked.state);
  if (pending === null) throw new Error("Expected the Reaction's decision.");
  const taken = (fills: readonly BattleFill[]) =>
    resolveBattleInterrupt({
      state: provoked.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: { kind: "opportunityAttack", selection, fills },
      }),
    });
  const after = requireResolved(
    taken([attackRollFill(requireHole(taken([]), "attackRoll"), roll)]),
  ).state;
  return { damage: hpLost(state, after), prone: isProne(after) };
};

/** The monster's readied attack, released on the fighter's turn. */
const readiedAttack = (
  attacker: string,
  attackName: string,
  facts: readonly StraightMovementFact[] = [],
) => {
  const start = battleWith(attacker, { initiative: 5 });
  const selection = attackSelection(start, attackName, "static");
  const state: BattleState = {
    ...start,
    readiedResponses: new Map(start.readiedResponses).set(goblinId, {
      trigger: readyTriggerDescriptionForTest("the fighter moves"),
      response: { kind: "attack", selection },
      expiresAt: { kind: "startOfTurn", combatantId: goblinId },
    }),
  };
  const triggered = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "reportReadyTrigger",
      readiedActorId: goblinId,
    },
    fills: [],
  });
  if (triggered.tag !== "needsHoles") throw new Error("Expected the trigger.");
  const pending = battleFrontierInterruptDecisionForState(triggered.state);
  if (pending === null) throw new Error("Expected the release decision.");
  const released = (fills: readonly BattleFill[]) =>
    resolveBattleInterrupt({
      state: triggered.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId: fighterId,
          procedureRef: selection.procedureRef,
          fills,
        },
      }),
    });
  const target = attackTargetFill(
    requireHole(released([]), "targetChoice"),
    goblinId,
    fighterId,
    undefined,
    facts,
  );
  const after = requireResolved(
    released([
      target,
      attackRollFill(requireHole(released([target]), "attackRoll"), HIT),
    ]),
  ).state;
  return { damage: hpLost(state, after), prone: isProne(after) };
};

describe("battle runtime: a Stat Block attack made as a Reaction applies its hit's condition", () => {
  test("a Dire Wolf's Opportunity Attack knocks its target Prone", () => {
    expect(opportunityAttack("dire_wolf", "Bite", HIT)).toEqual({
      damage: 8,
      prone: true,
    });
    expect(opportunityAttack("dire_wolf", "Bite", MISS)).toEqual({
      damage: 0,
      prone: false,
    });
  });

  test("so does its readied attack", () => {
    expect(readiedAttack("dire_wolf", "Bite")).toEqual({
      damage: 8,
      prone: true,
    });
  });

  test("a Reaction with no straight move before it is an ordinary attack", () => {
    expect(opportunityAttack("elk", "Ram", HIT)).toEqual({
      damage: 6,
      prone: false,
    });
    expect(readiedAttack("elk", "Ram")).toEqual({ damage: 6, prone: false });
  });

  test("a readied attack counts the straight move the table states", () => {
    expect(readiedAttack("elk", "Ram", [movedStraight(20)])).toEqual({
      damage: 6 + 3,
      prone: true,
    });
  });
});
