// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Bone Devil, "Infernal Sting":
// "the target has the Poisoned condition until the start of the devil's next
// turn. While Poisoned, the target can't regain Hit Points." Couatl, "Bite":
// "until the end of the couatl's next turn." animals.md, Giant Vulture,
// "Gouge": "until the end of its next turn."
import { describe, expect, test } from "vitest";

import { movementFeet, type Condition } from "@dnd/shared/types";

import { isConditionActiveEffect } from "./active-effect/condition-ledger.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  applyHpHealing,
  hitPointRegainPrevented,
} from "./battle-reducer/damage-apply.ts";
import {
  applyIsolatedHpDamageForTest,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  concentrationSavingThrowFill,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  interruptDecisionFill,
  reactionModifierChoice,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  rolledDiceGroup,
  startBattleRight,
  startBattleSessionRight,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  spellSlotInvocationRef,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleWith,
  combatantHasCondition,
  HIT,
  hpLost,
  MISS,
  monster,
  rolledAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** Their Bonus Action and Legendary Actions keep these out of battles. */
const ONLY_THEIR_ACTIONS: readonly string[] = ["assassin", "lich"];

const battleAgainst = (attacker: string) =>
  battleWith(attacker, {
    onlyItsActions: ONLY_THEIR_ACTIONS.includes(attacker),
  });

/** The battle after the monster's hit on the fighter. */
const hitBy = (attacker: string, attackName: string) =>
  battleAfterAttack({ state: battleAgainst(attacker), attackName });

const afterTurnOf = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

const fighter = (state: BattleState) => {
  const combatant = state.combatants.get(fighterId);
  if (combatant === undefined) throw new Error("Expected the target.");
  return combatant;
};

const timedConditions = (state: BattleState) =>
  fighter(state).activeEffects.filter(isConditionActiveEffect);

/** The Hit Points the target has once 5 are healed. */
const healedHp = (state: BattleState) =>
  Number(applyHpHealing(state, fighter(state), 5).hp) -
  Number(fighter(state).hp);

const withFighter = (
  state: BattleState,
  change: (combatant: ReturnType<typeof fighter>) => typeof combatant,
): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(fighterId, change(fighter(state))),
});

describe("battle runtime: a Stat Block attack's hit gives a condition until a turn", () => {
  test.each([
    ["giant_centipede", "Bite", 4, ["poisoned"]],
    ["giant_vulture", "Gouge", 9, ["poisoned"]],
    ["assassin", "Shortsword", 24, ["poisoned"]],
    ["bearded_devil", "Beard", 7, ["poisoned"]],
    ["bone_devil", "Infernal Sting", 33, ["poisoned"]],
    ["cloud_giant", "Thundercloud", 18, ["incapacitated"]],
    ["couatl", "Bite", 11, ["poisoned"]],
    ["ettercap", "Bite", 7, ["poisoned"]],
    ["hill_giant", "Trash Lob", 16, ["poisoned"]],
    ["lich", "Paralyzing Touch", 15, ["paralyzed", "incapacitated"]],
    ["merrow", "Bite", 6, ["poisoned"]],
    ["oni", "Nightmare Ray", 9, ["frightened"]],
    ["quasit", "Rend", 5, ["poisoned"]],
    ["sprite", "Enchanting Bow", 1, ["charmed"]],
    ["storm_giant", "Thunderbolt", 22, ["blinded", "deafened"]],
    ["wyvern", "Sting", 35, ["poisoned"]],
  ] as const satisfies readonly (readonly [
    string,
    string,
    number,
    readonly Condition[],
  ])[])("%s: %s", (attacker, attackName, damage, conditions) => {
    const state = battleAgainst(attacker);
    const after = battleAfterAttack({ state, attackName });

    expect(hpLost(state, after)).toBe(damage);
    for (const condition of conditions) {
      expect(combatantHasCondition(after, condition)).toBe(true);
    }
  });

  test("a miss gives nothing", () => {
    const state = battleWith("couatl");
    const after = battleAfterAttack({ state, attackName: "Bite", roll: MISS });

    expect(hpLost(state, after)).toBe(0);
    expect(timedConditions(after)).toEqual([]);
  });

  test("the snapshot keeps the condition", () => {
    const target = snapshotRoundTrip(
      hitBy("bone_devil", "Infernal Sting"),
    ).combatants.find(({ combatantId }) => combatantId === fighterId);

    expect(target?.conditions).toEqual(["poisoned"]);
  });
});

describe("battle runtime: when a hit's timed condition ends", () => {
  test("at the start of the attacker's next turn", () => {
    const hit = hitBy("ettercap", "Bite");
    const fightersTurn = afterTurnOf(hit, goblinId);

    expect(combatantHasCondition(fightersTurn, "poisoned")).toBe(true);
    expect(
      combatantHasCondition(afterTurnOf(fightersTurn, fighterId), "poisoned"),
    ).toBe(false);
  });

  test("at the end of the attacker's next turn, not the one it hits in", () => {
    const hit = hitBy("couatl", "Bite");
    const nextTurn = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);

    expect(combatantHasCondition(nextTurn, "poisoned")).toBe(true);
    expect(
      combatantHasCondition(afterTurnOf(nextTurn, goblinId), "poisoned"),
    ).toBe(false);
  });

  test("at the end of the target's next turn", () => {
    const fightersTurn = afterTurnOf(hitBy("giant_vulture", "Gouge"), goblinId);

    expect(combatantHasCondition(fightersTurn, "poisoned")).toBe(true);
    expect(
      combatantHasCondition(afterTurnOf(fightersTurn, fighterId), "poisoned"),
    ).toBe(false);
  });

  test("an Opportunity Attack on the target's turn lasts through its next one", () => {
    const fightersTurn = afterTurnOf(battleWith("giant_vulture"), goblinId);
    const hit = battleAfterOpportunityAttack(fightersTurn, "Gouge");
    const monstersTurn = afterTurnOf(hit, fighterId);

    expect(combatantHasCondition(hit, "poisoned")).toBe(true);
    expect(combatantHasCondition(monstersTurn, "poisoned")).toBe(true);
    const nextTurn = afterTurnOf(monstersTurn, goblinId);
    expect(combatantHasCondition(nextTurn, "poisoned")).toBe(true);
    expect(
      combatantHasCondition(afterTurnOf(nextTurn, fighterId), "poisoned"),
    ).toBe(false);
  });

  test("an Opportunity Attack by a slower attacker ends with its turn this round", () => {
    const state = battleWith("couatl", { initiative: 5 });
    const hit = battleAfterOpportunityAttack(state, "Bite");
    const monstersTurn = afterTurnOf(hit, fighterId);

    expect(combatantHasCondition(monstersTurn, "poisoned")).toBe(true);
    expect(
      combatantHasCondition(afterTurnOf(monstersTurn, goblinId), "poisoned"),
    ).toBe(false);
  });

  test("a readied attack's condition ends at the attacker's next turn", () => {
    const fightersTurn = afterTurnOf(battleWith("ettercap"), goblinId);
    const hit = battleAfterReadiedAttack(fightersTurn, "Bite");

    expect(combatantHasCondition(hit, "poisoned")).toBe(true);
    expect(combatantHasCondition(afterTurnOf(hit, fighterId), "poisoned")).toBe(
      false,
    );
  });

  test("another hit starts the time again, with one condition at a time", () => {
    const first = hitBy("couatl", "Bite");
    const nextTurn = afterTurnOf(afterTurnOf(first, goblinId), fighterId);
    const second = battleAfterAttack({ state: nextTurn, attackName: "Bite" });

    expect(timedConditions(second)).toHaveLength(1);
    expect(
      combatantHasCondition(afterTurnOf(second, goblinId), "poisoned"),
    ).toBe(true);
  });
});

describe("battle runtime: the same condition from two monsters' hits", () => {
  const wyvernId = combatantId("wyvern");

  test("each lasts its own time, and the target has it until the last one ends", () => {
    const start = battleWith("bone_devil", {
      others: [monster("wyvern", wyvernId, 15)],
    });
    const stung = battleAfterAttack({
      state: start,
      attackName: "Infernal Sting",
    });
    const both = battleAfterAttack({
      state: afterTurnOf(stung, goblinId),
      attackerId: wyvernId,
      attackName: "Sting",
      roll: HIT,
    });
    const devilsTurn = afterTurnOf(afterTurnOf(both, wyvernId), fighterId);
    const wyvernsTurn = afterTurnOf(devilsTurn, goblinId);

    expect(timedConditions(both)).toMatchObject([
      { conditions: ["poisoned"], sourceCombatantId: goblinId },
      { conditions: ["poisoned"], sourceCombatantId: wyvernId },
    ]);
    expect(healedHp(both)).toBe(0);
    // Only the devil's poison stops healing, and it has just ended.
    expect(timedConditions(devilsTurn)).toMatchObject([
      { sourceCombatantId: wyvernId },
    ]);
    expect(combatantHasCondition(devilsTurn, "poisoned")).toBe(true);
    expect(healedHp(devilsTurn)).toBe(5);
    expect(combatantHasCondition(wyvernsTurn, "poisoned")).toBe(false);
  });
});

describe("battle runtime: what keeps a hit's timed condition from its target", () => {
  test("an immune target only takes the damage", () => {
    const state = battleWith("wyvern", { target: "zombie" });
    const after = battleAfterAttack({ state, attackName: "Sting" });

    expect(timedConditions(after)).toEqual([]);
  });

  test("immunity to one of two conditions leaves the other", () => {
    const state = battleStateWithAllocatedEffectForTest({
      state: battleWith("storm_giant"),
      ownerId: fighterId,
      effect: {
        kind: "conditionImmunity",
        condition: "blinded",
        sourceProcedureRef: attackSubject(
          battleWith("storm_giant"),
          "Thunderbolt",
        ).procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      },
    });
    const after = battleAfterAttack({ state, attackName: "Thunderbolt" });

    expect(combatantHasCondition(after, "blinded")).toBe(false);
    expect(combatantHasCondition(after, "deafened")).toBe(true);
  });

  test("Protection from Evil and Good keeps a Fiend's Frightened off", () => {
    const start = battleWith("oni");
    const state = battleStateWithAllocatedEffectForTest({
      state: start,
      ownerId: fighterId,
      effect: {
        kind: "creatureTypeProtection",
        sourceProcedureRef: attackSubject(start, "Nightmare Ray").procedureRef,
        sourceCombatantId: fighterId,
        creatureTypes: ["fiend"],
        protections: [
          {
            kind: "relevant_effect_protection",
            conditions: ["charmed", "frightened"],
            possession: "included",
            outcomes: [
              { kind: "new_applications", result: "prevented" },
              { kind: "new_saves_against_existing_effects", mode: "advantage" },
            ],
          },
        ],
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      },
    });
    const after = battleAfterAttack({ state, attackName: "Nightmare Ray" });

    expect(hpLost(state, after)).toBe(9);
    expect(combatantHasCondition(after, "frightened")).toBe(false);
  });
});

describe("battle runtime: what a hit's timed condition does", () => {
  test.each([
    ["bearded_devil", "Beard"],
    ["bone_devil", "Infernal Sting"],
  ])("a target poisoned by a %s's %s can't regain Hit Points", (...at) => {
    const hit = hitBy(...at);
    const later = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);

    expect(healedHp(hit)).toBe(0);
    expect(healedHp(later)).toBe(5);
  });

  test("a 20 on a Death Saving Throw only succeeds while the poison lasts", () => {
    const dying = withFighter(
      hitBy("bone_devil", "Infernal Sting"),
      (combatant) =>
        applyIsolatedHpDamageForTest(combatant, Number(combatant.hp), {
          deathFailuresAtZeroHp: 1,
        }),
    );
    const subject = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "endTurn",
    } as const satisfies BattleSubject;
    const after = requireResolved(
      resolveBattleSubject({
        state: dying,
        subject,
        fills: [
          deathSavingThrowFill(
            requireHole(
              resolveBattleSubject({ state: dying, subject, fills: [] }),
              "deathSavingThrow",
            ),
            20,
          ),
        ],
      }),
    ).state;

    expect(fighter(after).hp).toBe(0);
    expect(combatantHasCondition(after, "unconscious")).toBe(true);
    expect(fighter(after).zeroHpLifecycle).toMatchObject({
      deathSaves: {
        tag: "dying",
        deathSaves: { successes: 1, failures: 0 },
      },
    });
  });

  test("a poison that doesn't say so lets the target regain Hit Points", () => {
    expect(healedHp(hitBy("wyvern", "Sting"))).toBe(5);
  });

  test("the target regains Hit Points while something makes it immune to the poison", () => {
    const hit = hitBy("bone_devil", "Infernal Sting");
    const immune = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: {
        kind: "conditionImmunity",
        condition: "poisoned",
        sourceProcedureRef: attackSubject(hit, "Claw").procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "startOfTurn", combatantId: fighterId },
      },
    });

    expect(hitPointRegainPrevented(hit, fighter(hit))).toBe(true);
    expect(hitPointRegainPrevented(immune, fighter(immune))).toBe(false);
  });

  test("a Paralyzed target loses its Concentration, a Poisoned one doesn't", () => {
    const concentratingOnHit = (attacker: string, attackName: string) => {
      const start = battleAgainst(attacker);
      const { procedureRef } = attackSubject(start, attackName);
      const state = withFighter(start, (combatant) => ({
        ...combatant,
        concentration: {
          sourceProcedureRef: procedureRef,
          effectKind: "spellEffect",
        },
      }));
      const { subject, fills, result } = rolledAttack({
        state,
        attackName,
        notation: "static",
      });
      const save = concentrationSavingThrowFill(
        requireHole(result, "concentrationSavingThrow"),
        true,
      );
      return fighter(
        requireResolved(
          resolveBattleSubject({ state, subject, fills: [...fills, save] }),
        ).state,
      ).concentration;
    };

    expect(concentratingOnHit("wyvern", "Sting")).not.toBeNull();
    expect(concentratingOnHit("lich", "Paralyzing Touch")).toBeNull();
  });

  test("the next attack of a Multiattack finds the target with it", () => {
    const start = battleWith("ettercap");
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;
    const bitten = battleAfterAttack({ state: activated, attackName: "Bite" });
    const clawed = battleAfterAttack({ state: bitten, attackName: "Claw" });

    expect(combatantHasCondition(bitten, "poisoned")).toBe(true);
    expect(timedConditions(clawed)).toEqual(timedConditions(bitten));
    expect(hpLost(start, clawed)).toBe(14);
  });

  test("the target can still take a Reaction to the damage roll of the hit that Incapacitates it", () => {
    const cuttingWords = cuttingWordsDamageOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("timed-condition-cutting-words"),
      combatants: [
        monster("lich", goblinId, 20, true),
        characterSeed({
          initiative: 10,
          displayName: "Lore Bard",
          currentHp: 60,
          maxHp: 60,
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
      attackName: "Paralyzing Touch",
    });
    // 3d6 + 5: 1 + 2 + 3 + 5 = 11, then Cutting Words takes 3 off the roll.
    const awaiting = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...fills,
        damageRollFillWithGroups(requireHole(result, "rolledDice"), [
          [1, 2, 3],
        ]),
      ],
    });
    if (awaiting.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    expect(combatantHasCondition(awaiting.state, "paralyzed")).toBe(false);
    const decision = battleFrontierInterruptDecisionForState(awaiting.state);
    if (decision === null) throw new Error("Expected the decision.");
    const reaction = reactionModifierChoice(
      decision.choices,
      cuttingWords.id,
      "damageRollReduction",
    );
    const reduction = reaction.initialHoles[0];
    if (reduction === undefined) throw new Error("Expected the die.");
    const after = requireResolved(
      resolveBattleInterrupt({
        state: awaiting.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: reaction.modifier.procedureRef,
            modifierKind: "damageRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: reduction.holeId,
                value: [rolledDiceGroup([3])],
              },
            ],
          },
        }),
      }),
    ).state;

    expect(hpLost(state, after)).toBe(8);
    expect(combatantHasCondition(after, "paralyzed")).toBe(true);
  });

  test.each([
    ["wyvern", "Sting", "poisoned", true],
    ["cloud_giant", "Thundercloud", "incapacitated", false],
  ] as const)(
    "a Reaction to the damage a %s's %s dealt finds the target %s",
    (attacker, attackName, condition, offered) => {
      const start = startBattleSessionRight({
        battleId: battleId("timed-condition-hellish-rebuke"),
        combatants: [
          monster(attacker, goblinId, 20),
          characterSeed({
            initiative: 10,
            currentHp: 60,
            maxHp: 60,
            attack: null,
            spellcasting: wizardSpellcasting({
              cantrips: [],
              preparedSpells: [spellRecord("hellish_rebuke")],
              spellSlots: [{ spellLevel: 2, count: 1 }],
            }),
          }),
        ],
      });
      const { result } = rolledAttack({
        state: start.state,
        attackName,
        notation: "static",
        facts: [
          {
            kind: "damageSourceWithinReactionRange",
            reactorId: fighterId,
            damageSourceId: goblinId,
            sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
              start,
              fighterId,
              spellSlotInvocationRef("hellish_rebuke", 2, "saveGatedDamage"),
            ),
            rangeFeet: movementFeet(60),
            reactorCanSeeSource: true,
          },
        ],
      });

      expect(result.tag).toBe(offered ? "needsHoles" : "resolved");
      if (result.tag === "invalid") throw new Error("Expected the hit.");
      expect(combatantHasCondition(result.state, condition)).toBe(true);
      expect(
        battleFrontierInterruptDecisionForState(result.state) !== null,
      ).toBe(offered);
    },
  );
});
