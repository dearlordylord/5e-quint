// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Worg, "Bite": "the next attack
// roll made against the target before the start of the worg's next turn has
// Advantage." Pirate Captain, "Rapier": "the pirate has Advantage on the next
// attack roll it makes before the end of this turn." Balor, "Lightning Blade":
// "the target can't take Reactions until the start of the balor's next turn."
// Frost Giant, "Great Bow": "If the target is a creature, its Speed decreases
// by 10 feet until the end of its next turn."
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleObjectId,
  characterSeed,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  snapshotBattle,
  spellSlotInvocationRef,
  type BattleActiveEffect,
  type BattleFill,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleWith,
  HIT,
  HIT_WITH_ADVANTAGE,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The Balor's Bonus Action keeps it out of battles. */
const battleAgainst = (
  attacker: string,
  options: Parameters<typeof battleWith>[1] = {},
) => battleWith(attacker, { onlyItsActions: true, ...options });

const afterTurnOf = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

const creature = (state: BattleState, combatantId: CombatantId) => {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) throw new Error("Expected the creature.");
  return combatant;
};

const effectsOf = (
  state: BattleState,
  combatantId: CombatantId,
  kind: BattleActiveEffect["kind"],
) =>
  creature(state, combatantId).activeEffects.filter(
    (effect) => effect.kind === kind,
  );

/** The mode of the monster's roll with the attack, as the battle asks for it. */
const rollModeOf = (state: BattleState, attackName: string) =>
  requireHole(
    resolveBattleSubject({
      state,
      subject: attackSubject(state, attackName),
      fills: [
        attackTargetFill(
          attackTargetHole(state, attackName),
          goblinId,
          fighterId,
        ),
      ],
    }),
    "attackRoll",
  ).rollMode;

/** The balor's move out of the fighter's reach, with the attack it risks. */
const balorsProvokingMove = (state: BattleState) => {
  const option = attackActionOptionsForActor(state, fighterId)[0];
  if (option === undefined) throw new Error("Expected the fighter's attack.");
  const subject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const satisfies BattleSubject;
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      movementFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "movement",
        ),
        {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: fighterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForOption(option),
            },
          ],
        },
      ),
    ],
  });
};

const activatedMultiattack = (state: BattleState) => {
  const multiattack = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  )?.subject;
  if (multiattack === undefined) throw new Error("Expected Multiattack.");
  return requireResolved(
    resolveBattleSubject({ state, subject: multiattack, fills: [] }),
  ).state;
};

describe("battle runtime: a hit gives the next attack roll against its target Advantage", () => {
  const againstFighter = (state: BattleState) =>
    effectsOf(state, fighterId, "nextAttackRollAgainstSelf");
  const bitten = (options?: Parameters<typeof battleWith>[1]) =>
    battleAfterAttack({
      state: battleAgainst("worg", options),
      attackName: "Bite",
    });

  test("a hit does, a miss doesn't", () => {
    const start = battleAgainst("worg");

    expect(hpLost(start, bitten())).toBe(7);
    expect(againstFighter(bitten())).toMatchObject([
      { mode: "advantage", sourceCombatantId: goblinId },
    ]);
    expect(
      againstFighter(
        battleAfterAttack({ state: start, attackName: "Bite", roll: MISS }),
      ),
    ).toEqual([]);
  });

  test("it lasts through the target's turn and ends at the worg's next one", () => {
    const fightersTurn = afterTurnOf(bitten(), goblinId);

    expect(againstFighter(fightersTurn)).toHaveLength(1);
    expect(againstFighter(afterTurnOf(fightersTurn, fighterId))).toEqual([]);
  });

  test("the next attack roll against the target has it, whoever makes it, and uses it up", () => {
    // The worg's own Opportunity Attack is the next one, hit or miss.
    const fightersTurn = afterTurnOf(bitten(), goblinId);

    expect(
      againstFighter(
        battleAfterOpportunityAttack(fightersTurn, "Bite", {
          ...MISS,
          rollMode: "advantage",
        }),
      ),
    ).toEqual([]);
    // A hit with it gives the next roll Advantage in turn.
    const bittenAgain = battleAfterOpportunityAttack(
      fightersTurn,
      "Bite",
      HIT_WITH_ADVANTAGE,
    );
    expect(againstFighter(bittenAgain)).toHaveLength(1);
    expect(againstFighter(afterTurnOf(bittenAgain, fighterId))).toEqual([]);
  });

  test("the snapshot keeps it", () => {
    expect(snapshotRoundTrip(bitten())).toEqual(snapshotBattle(bitten()));
  });
});

describe("battle runtime: a hit gives its attacker's next attack roll Advantage", () => {
  const byPirate = (state: BattleState) =>
    effectsOf(state, goblinId, "nextAttackRollBySelf");
  const start = () => activatedMultiattack(battleAgainst("pirate_captain"));

  test("the next attack of the Multiattack has it, and only that one", () => {
    const hit = battleAfterAttack({ state: start(), attackName: "Rapier" });
    expect(hpLost(start(), hit)).toBe(13);
    expect(rollModeOf(start(), "Rapier")).toBeUndefined();
    expect(rollModeOf(hit, "Pistol")).toBe("advantage");

    const shot = battleAfterAttack({
      state: hit,
      attackName: "Pistol",
      roll: HIT_WITH_ADVANTAGE,
    });
    expect(byPirate(shot)).toEqual([]);
    expect(rollModeOf(shot, "Rapier")).toBeUndefined();
  });

  test("a hit with it gives the attack after that Advantage too", () => {
    const first = battleAfterAttack({ state: start(), attackName: "Rapier" });
    const second = battleAfterAttack({
      state: first,
      attackName: "Rapier",
      roll: HIT_WITH_ADVANTAGE,
    });

    expect(byPirate(second)).toHaveLength(1);
    expect(rollModeOf(second, "Rapier")).toBe("advantage");
  });

  test("a miss gives nothing", () => {
    expect(
      byPirate(
        battleAfterAttack({ state: start(), attackName: "Rapier", roll: MISS }),
      ),
    ).toEqual([]);
  });

  test("it ends with the turn", () => {
    const hit = battleAfterAttack({ state: start(), attackName: "Rapier" });

    expect(byPirate(afterTurnOf(hit, goblinId))).toEqual([]);
  });

  test("a hit on another creature's turn gives it until that turn ends", () => {
    const fightersTurn = afterTurnOf(battleAgainst("pirate_captain"), goblinId);
    const hit = battleAfterOpportunityAttack(fightersTurn, "Rapier");

    expect(byPirate(hit)).toHaveLength(1);
    expect(byPirate(afterTurnOf(hit, fighterId))).toEqual([]);
  });

  test("a hit on an object gives it as well", () => {
    const state = start();
    const subject = attackSubject(state, "Rapier");
    const objectId = battleObjectId("door");
    const target: BattleFill = {
      kind: "objectTargetChoice",
      holeId: attackTargetHole(state, "Rapier").holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId: goblinId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: armorClass(15),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        },
      ],
    };
    const attackDoor = (roll: Parameters<typeof attackRollFill>[1]) =>
      requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            target,
            attackRollFill(
              requireHole(
                resolveBattleSubject({ state, subject, fills: [target] }),
                "attackRoll",
              ),
              roll,
            ),
          ],
        }),
      ).state;

    expect(byPirate(attackDoor(HIT))).toHaveLength(1);
    expect(rollModeOf(attackDoor(HIT), "Pistol")).toBe("advantage");
    expect(byPirate(attackDoor(MISS))).toEqual([]);
  });
});

describe("battle runtime: a hit keeps its target from taking Reactions", () => {
  const denied = (state: BattleState) =>
    effectsOf(state, fighterId, "reactionsDenied");
  const struck = (options?: Parameters<typeof battleWith>[1]) =>
    battleAfterAttack({
      state: battleAgainst("balor", options),
      attackName: "Lightning Blade",
    });

  test("from the hit to the start of the balor's next turn", () => {
    const fightersTurn = afterTurnOf(struck(), goblinId);

    expect(hpLost(battleAgainst("balor"), struck())).toBe(21 + 22);
    expect(denied(fightersTurn)).toHaveLength(1);
    expect(denied(afterTurnOf(fightersTurn, fighterId))).toEqual([]);
    expect(
      denied(
        battleAfterAttack({
          state: battleAgainst("balor"),
          attackName: "Lightning Blade",
          roll: MISS,
        }),
      ),
    ).toEqual([]);
  });

  test("the target can't make an Opportunity Attack until then", () => {
    const start = battleAgainst("balor");
    const later = afterTurnOf(afterTurnOf(struck(), goblinId), fighterId);

    expect(balorsProvokingMove(start).tag).toBe("needsHoles");
    // With no Reaction to offer, the move just happens.
    expect(balorsProvokingMove(struck()).tag).toBe("resolved");
    expect(balorsProvokingMove(later).tag).toBe("needsHoles");
  });

  test("two hits count as one", () => {
    const first = struck();
    const second = battleAfterOpportunityAttack(
      afterTurnOf(first, goblinId),
      "Lightning Blade",
    );

    expect(denied(second)).toHaveLength(1);
  });

  test("the snapshot keeps it", () => {
    expect(snapshotRoundTrip(struck())).toEqual(snapshotBattle(struck()));
  });

  test("a Reaction to the damage it dealt comes too late", () => {
    const rebuking = startBattleSessionRight({
      battleId: battleId("short-lived-hellish-rebuke"),
      combatants: [
        monster("balor", goblinId, 20, true),
        characterSeed({
          initiative: 10,
          currentHp: 100,
          maxHp: 100,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("hellish_rebuke")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
      ],
    });
    const attacked = (attackName: string) =>
      rolledAttack({
        state: rebuking.state,
        attackName,
        notation: "static",
        facts: [
          {
            kind: "damageSourceWithinReactionRange",
            reactorId: fighterId,
            damageSourceId: goblinId,
            sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
              rebuking,
              fighterId,
              spellSlotInvocationRef("hellish_rebuke", 2, "saveGatedDamage"),
            ),
            rangeFeet: movementFeet(60),
            reactorCanSeeSource: true,
          },
        ],
      }).result.tag;

    expect(attacked("Flame Whip")).toBe("needsHoles");
    expect(attacked("Lightning Blade")).toBe("resolved");
  });

  test("a Reaction to its damage roll comes before it", () => {
    const cuttingWords = cuttingWordsDamageOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("short-lived-cutting-words"),
      combatants: [
        monster("balor", goblinId, 20, true),
        characterSeed({
          initiative: 10,
          currentHp: 100,
          maxHp: 100,
          classLevels: [{ className: "bard", level: 3 }],
          attack: null,
          resources: [cuttingWordsResource({ unit: cuttingWords })],
          characterUnitRefs: [
            {
              unit: cuttingWords,
              supportProfiles: ["reactionRollOrDamageReduction"],
            },
          ],
        }),
      ],
    });
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Lightning Blade",
    });
    const awaiting = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...fills,
        damageRollFillWithGroups(requireHole(result, "rolledDice"), [
          [1, 2, 3],
          [1, 2, 3, 4],
        ]),
      ],
    });
    if (awaiting.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    const decision = battleFrontierInterruptDecisionForState(awaiting.state);
    if (decision === null) throw new Error("Expected the decision.");
    expect(denied(awaiting.state)).toEqual([]);

    // Declined, the resumed hit deals its damage and what comes with it.
    const after = requireResolved(
      resolveBattleInterrupt({
        state: awaiting.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "decline",
          responderId: fighterId,
        }),
      }),
    ).state;
    expect(hpLost(state, after)).toBe(6 + 8 + 10);
    expect(denied(after)).toHaveLength(1);
  });

  test("the balor's Multiattack is one blade and one whip", () => {
    const start = activatedMultiattack(battleAgainst("balor"));
    const after = ["Lightning Blade", "Flame Whip"].reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      start,
    );

    expect(denied(after)).toHaveLength(1);
    expect(hpLost(start, after)).toBeGreaterThan(21 + 22);
  });
});

describe("battle runtime: a hit decreases its target's Speed", () => {
  const speed = (state: BattleState) =>
    Number(effectiveWalkSpeed(state, creature(state, fighterId)));

  test.each([
    ["frost_giant", "Great Bow", 17 + 7],
    ["merfolk_skirmisher", "Ocean Spear", 3 + 2],
  ])("%s's %s, by 10 feet", (attacker, attackName, damage) => {
    const start = battleAgainst(attacker);
    const hit = battleAfterAttack({ state: start, attackName });

    expect(hpLost(start, hit)).toBe(damage);
    expect(speed(start) - speed(hit)).toBe(10);
    expect(
      speed(battleAfterAttack({ state: start, attackName, roll: MISS })),
    ).toBe(speed(start));
  });

  test("to the end of the target's next turn", () => {
    const start = battleAgainst("frost_giant");
    const fightersTurn = afterTurnOf(
      battleAfterAttack({ state: start, attackName: "Great Bow" }),
      goblinId,
    );

    expect(speed(start) - speed(fightersTurn)).toBe(10);
    expect(speed(afterTurnOf(fightersTurn, fighterId))).toBe(speed(start));
  });

  test("a hit on the target's own turn lasts through its next one", () => {
    const fightersTurn = afterTurnOf(
      battleAgainst("merfolk_skirmisher"),
      goblinId,
    );
    for (const hit of [
      battleAfterOpportunityAttack(fightersTurn, "Ocean Spear"),
      battleAfterReadiedAttack(fightersTurn, "Ocean Spear"),
    ]) {
      const nextTurn = afterTurnOf(afterTurnOf(hit, fighterId), goblinId);

      expect(speed(fightersTurn) - speed(nextTurn)).toBe(10);
      expect(speed(afterTurnOf(nextTurn, fighterId))).toBe(speed(fightersTurn));
    }
  });

  test("two hits of the frost giant's Multiattack each decrease it", () => {
    const start = activatedMultiattack(battleAgainst("frost_giant"));
    const twice = ["Great Bow", "Great Bow"].reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      start,
    );

    expect(speed(start) - speed(twice)).toBe(20);
    expect(snapshotRoundTrip(twice)).toEqual(snapshotBattle(twice));
  });
});
