// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.CONDITION_UNTIL_END_TURN_SAVE_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Pit Fiend, "Bite":
// "Constitution Saving Throw: DC 21. Failure: The target has the Poisoned
// condition. While Poisoned, the target can't regain Hit Points and takes 21
// (6d6) Poison damage at the start of each of its turns, and it repeats the
// save at the end of each of its turns, ending the effect on itself on a
// success. After 1 minute, it succeeds automatically."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { Hp, Index, OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { battleStateWithGroundObjects } from "./battle-reducer/battle-object-lifecycle.ts";
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import { hitPointRegainPrevented } from "./battle-reducer/damage-apply.ts";
import {
  battleAfterConditionRemoval,
  battleAfterEndingConditionContributions,
} from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  battleId,
  battleResolutionHolesForTest,
  battleTablePositionId,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinId,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  resource,
  savingThrowOutcomeFill,
  startBattleRight,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
} from "./index.ts";
import {
  attackSubject,
  battleAfterAttack,
  battleWith,
  combatantHasCondition,
  concentrates,
  concentrating,
  hpLost,
  monster,
  pendingHolesRoundTrip,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";

const BITE = "Bite";
const POISON_DICE = [6, 5, 4, 3, 2, 1] as const;
const POISON_DAMAGE = 21;
const LEAST_POISON_DICE = [1, 1, 1, 1, 1, 1] as const;

const pitFiend = () => battleWith("pit_fiend");

const saveFill = (asked: BattleResolutionResult, succeeded: boolean) =>
  savingThrowOutcomeFill(requireHole(asked, "savingThrowOutcome"), [
    { targetId: fighterId, succeeded },
  ]);

const afterBite = (state: BattleState, succeeded = false): BattleState => {
  const { subject, fills, result } = rolledAttack({
    state,
    attackName: BITE,
    notation: "static",
  });
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...fills, saveFill(result, succeeded)],
    }),
  ).state;
};

const poisonRoll = (
  asked: BattleResolutionResult,
  dice: readonly number[] = POISON_DICE,
) => damageRollFillWithGroups(requireHole(asked, "rolledDice"), [dice]);

/** The end of the Pit Fiend's turn, with the poison's roll as the target's starts. */
const targetsTurn = (
  state: BattleState,
  dice: readonly number[] = POISON_DICE,
): BattleState =>
  requireResolved(
    endTurn({
      state,
      actorId: goblinId,
      fills: [poisonRoll(endTurn({ state, actorId: goblinId }), dice)],
    }),
  ).state;

/** The end of the target's turn, with the save it repeats then. */
const afterRepeatedSave = (
  state: BattleState,
  succeeded: boolean,
): BattleState =>
  requireResolved(
    endTurn({
      state,
      actorId: fighterId,
      fills: [saveFill(endTurn({ state, actorId: fighterId }), succeeded)],
    }),
  ).state;

/** The battle after this many rounds in which the target fails its save. */
const afterFailedRounds = (state: BattleState, rounds: number): BattleState =>
  Array.from({ length: rounds }).reduce<BattleState>(
    (current) =>
      afterRepeatedSave(targetsTurn(current, LEAST_POISON_DICE), false),
    state,
  );

const isPoisoned = (state: BattleState) =>
  combatantHasCondition(state, "poisoned");

const canRegainHitPoints = (state: BattleState) => {
  const target = state.combatants.get(fighterId);
  if (target === undefined) throw new Error("Expected the target.");
  return !hitPointRegainPrevented(state, target);
};

/** The Hit Points the fighter's Second Wind gives it on its turn. */
const hitPointsFromSecondWind = (state: BattleState) => {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) => subject.tag === "unitFeature",
  );
  if (act === undefined) throw new Error("Expected Second Wind.");
  const { subject } = act;
  const roll = damageRollFillWithGroups(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "rolledDice",
    ),
    [[5]],
  );
  return hpLost(
    requireResolved(resolveBattleSubject({ state, subject, fills: [roll] }))
      .state,
    state,
  );
};

const biteEffects = (state: BattleState) =>
  state.combatants
    .get(fighterId)
    ?.activeEffects.filter(({ kind }) => kind === "condition") ?? [];

/** A turn of the monster's that ends with nothing asked of the target. */
const expectNoPoison = (state: BattleState) => {
  const after = requireResolved(endTurn({ state, actorId: goblinId })).state;

  expect(hpLost(state, after)).toBe(0);
  requireResolved(endTurn({ state: after, actorId: fighterId }));
};

describe("battle runtime: a hit's condition with a save at the end of each turn", () => {
  test("a failure Poisons the target, which can't regain Hit Points", () => {
    const state = pitFiend();
    const hit = afterBite(state);

    expect(hpLost(state, hit)).toBe(18);
    expect(isPoisoned(hit)).toBe(true);
    expect(canRegainHitPoints(hit)).toBe(false);
    expect(
      snapshotRoundTrip(hit).combatants.find(
        ({ combatantId }) => combatantId === fighterId,
      )?.conditions,
    ).toEqual(["poisoned"]);
  });

  test("a success leaves the damage alone", () => {
    const state = pitFiend();
    const hit = afterBite(state, true);

    expect(hpLost(state, hit)).toBe(18);
    expect(isPoisoned(hit)).toBe(false);
    expect(canRegainHitPoints(hit)).toBe(true);
    expectNoPoison(hit);
  });

  test("the poison deals its damage at the start of each of the target's turns", () => {
    const hit = afterBite(pitFiend());
    const pending = endTurn({ state: hit, actorId: goblinId });
    const asked = requireHole(pending, "rolledDice");

    expect(pendingHolesRoundTrip(pending)).toEqual([asked]);
    expect(asked).toMatchObject({
      label: "Turn-start damage (6d6)",
      spellTurnStartDamage: {
        targetId: fighterId,
        sourceCombatantId: goblinId,
        sourceProcedureRef: attackSubject(hit, BITE).procedureRef,
        trigger: { kind: "condition", conditions: ["poisoned"] },
        damage: { expr: { dice: 6, dieSize: 6 }, damageType: "poison" },
      },
    });
    const first = targetsTurn(hit);
    const second = targetsTurn(afterRepeatedSave(first, false));
    expect(hpLost(hit, first)).toBe(POISON_DAMAGE);
    expect(hpLost(hit, second)).toBe(2 * POISON_DAMAGE);
  });

  test("the roll takes no spell's modifier", () => {
    const hit = afterBite(pitFiend());
    const asked = endTurn({ state: hit, actorId: goblinId });

    expect(requireHole(asked, "rolledDice")).not.toHaveProperty(
      "spellDamageRollAbilityModifiers",
    );
    expect(
      endTurn({
        state: hit,
        actorId: goblinId,
        fills: [
          {
            ...poisonRoll(asked),
            spellDamageRollAbilityModifiers: [
              {
                procedureRef: attackSubject(hit, BITE).procedureRef,
                groupIndex: Index(0),
              },
            ],
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a success at the end of its turn frees the target, and a failure doesn't", () => {
    const turn = targetsTurn(afterBite(pitFiend()));

    expect(
      requireHole(
        endTurn({ state: turn, actorId: fighterId }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 21 },
      conditionEndTurnSave: { targetId: fighterId, conditions: ["poisoned"] },
    });
    expect(isPoisoned(afterRepeatedSave(turn, false))).toBe(true);
    const freed = afterRepeatedSave(turn, true);
    expect(isPoisoned(freed)).toBe(false);
    expect(canRegainHitPoints(freed)).toBe(true);
    expectNoPoison(freed);
  });

  test("the target succeeds automatically after 1 minute", () => {
    const hit = afterBite(pitFiend());
    const nineRounds = afterFailedRounds(hit, 9);
    const minute = afterFailedRounds(nineRounds, 1);

    expect(isPoisoned(nineRounds)).toBe(true);
    expect(hpLost(hit, minute)).toBe(60);
    expect(isPoisoned(minute)).toBe(false);
    expect(canRegainHitPoints(minute)).toBe(true);
    expectNoPoison(minute);
  });

  test("another failure starts the minute again, with one poison", () => {
    const later = afterFailedRounds(afterBite(pitFiend()), 2);
    const again = afterBite(later);

    expect(biteEffects(later)).toMatchObject([
      { expiresAt: { kind: "duration", durationTicks: 8 } },
    ]);
    expect(biteEffects(again)).toMatchObject([
      { expiresAt: { kind: "duration", durationTicks: 10 } },
    ]);
    expect(hpLost(again, targetsTurn(again))).toBe(POISON_DAMAGE);
  });

  test("ending Poisoned ends the damage and the repeated save", () => {
    const hit = afterBite(pitFiend());

    for (const freed of [
      battleAfterConditionRemoval(hit, fighterId, "poisoned"),
      battleAfterEndingConditionContributions(hit, fighterId, ["poisoned"]),
    ]) {
      expect(canRegainHitPoints(freed)).toBe(true);
      expectNoPoison(freed);
    }
  });

  test("a target immune to Poisoned takes only the Bite's damage", () => {
    const state = withImmunityTo(pitFiend(), BITE, "poisoned");
    const hit = afterBite(state);

    expect(hpLost(state, hit)).toBe(18);
    expect(biteEffects(hit)).toEqual([]);
    expectNoPoison(hit);
  });

  test("an Immunity to Poisoned that comes later stops the damage while it lasts", () => {
    const immune = withImmunityTo(afterBite(pitFiend()), BITE, "poisoned");
    const turn = requireResolved(
      endTurn({ state: immune, actorId: goblinId }),
    ).state;

    expect(hpLost(immune, turn)).toBe(0);
    expect(canRegainHitPoints(immune)).toBe(true);
    expect(biteEffects(afterRepeatedSave(turn, false))).toHaveLength(1);
    expect(biteEffects(afterRepeatedSave(turn, true))).toEqual([]);
  });

  // SRD 5.2.1 magic-items.md, "Periapt of Proof against Poison": "While you
  // wear it, you have Immunity to the Poisoned condition and Poison damage."
  test("an Immunity from a worn item that has effect again stops the damage and lets the target heal", () => {
    const periapt = {
      instanceId: OwnedItemInstanceIdSchema.make("periapt:one"),
      unitId: unitId("magic_item_periapt_of_proof_against_poison"),
      benefits: [
        { kind: "conditionImmunity", condition: "poisoned" },
        { kind: "damageImmunity", damageType: "poison" },
      ],
    } as const;
    const start = startBattleRight({
      battleId: battleId("battle-poison-and-periapt"),
      combatants: [
        monster("pit_fiend", goblinId, 20),
        characterSeed({
          initiative: 10,
          currentHp: 200,
          maxHp: 200,
          attack: null,
          selectedLoadout: { wornItems: [periapt] },
          resources: [resource()],
        }),
      ],
    });
    const wearer = start.combatants.get(fighterId);
    if (wearer?.origin.kind !== "character")
      throw new Error("Expected the periapt's wearer.");
    const dropped = battleStateWithGroundObjects(start, [
      {
        actorId: fighterId,
        objectId: heldItemBattleObjectId(
          wearer.origin.execution.scopeRef,
          periapt.instanceId,
        ),
        positionId: battleTablePositionId("periapt-ground"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    if (dropped.tag !== "applied") throw new Error("Expected it to fall.");
    const hit = afterBite(dropped.state);
    const wornAgain: BattleState = {
      ...hit,
      objectCustody: start.objectCustody,
    };
    const turn = requireResolved(
      endTurn({ state: wornAgain, actorId: goblinId }),
    ).state;

    expect(isPoisoned(hit)).toBe(true);
    expect(hitPointsFromSecondWind(targetsTurn(hit))).toBe(0);
    expect(isPoisoned(turn)).toBe(false);
    expect(hpLost(wornAgain, turn)).toBe(0);
    expect(hitPointsFromSecondWind(turn)).toBeGreaterThan(0);
  });

  test("a Petrified target isn't affected until the stone ends", () => {
    const hit = afterBite(pitFiend());
    const petrified = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: {
        kind: "condition",
        conditions: ["petrified"],
        end: { kind: "expiry" },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        sourceProcedureRef: attackSubject(hit, BITE).procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(1) },
      },
    });
    const petrifiedTurn = requireResolved(
      endTurn({ state: petrified, actorId: goblinId }),
    ).state;

    expect(isPoisoned(petrified)).toBe(false);
    expect(hpLost(petrified, petrifiedTurn)).toBe(0);

    const freed = afterRepeatedSave(petrifiedTurn, false);
    expect(isPoisoned(freed)).toBe(true);
    expect(hpLost(freed, targetsTurn(freed))).toBe(POISON_DAMAGE);
  });

  test("the poison's damage can bring the target to 0 Hit Points", () => {
    const hit = afterBite(pitFiend());
    const target = hit.combatants.get(fighterId);
    if (target === undefined) throw new Error("Expected the target.");
    const weakened = {
      ...hit,
      combatants: new Map(hit.combatants).set(fighterId, {
        ...target,
        hp: Hp(POISON_DAMAGE),
        positiveHpUnconscious: null,
      }),
    };
    const down = targetsTurn(weakened);

    expect(down.combatants.get(fighterId)?.hp).toBe(0);
    expect(combatantHasCondition(down, "unconscious")).toBe(true);
    expect(isPoisoned(down)).toBe(true);
  });

  test("two monsters' Bites each poison and are each saved against", () => {
    const hit = afterBite(pitFiend());
    const bite = biteEffects(hit)[0];
    if (bite?.kind !== "condition") throw new Error("Expected the poison.");
    const { effectRef: _effectRef, ...effect } = bite;
    const both = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: { ...effect, sourceCombatantId: fighterId },
    });
    const order = requireHole(
      endTurn({ state: both, actorId: goblinId }),
      "startTurnOccurrenceOrder",
    );
    const [first, second] = order.occurrences;
    const fills: BattleFill[] = [
      {
        kind: "startTurnOccurrenceOrder",
        holeId: order.holeId,
        value: { occurrenceIds: [first.occurrenceId, second.occurrenceId] },
      },
    ];
    fills.push(poisonRoll(endTurn({ state: both, actorId: goblinId, fills })));
    fills.push(poisonRoll(endTurn({ state: both, actorId: goblinId, fills })));
    const turn = requireResolved(
      endTurn({ state: both, actorId: goblinId, fills }),
    ).state;

    expect(biteEffects(both)).toHaveLength(2);
    expect(hpLost(both, turn)).toBe(2 * POISON_DAMAGE);
    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(endTurn({ state: turn, actorId: fighterId })),
      ).filter(({ kind }) => kind === "savingThrowOutcome"),
    ).toHaveLength(2);
  });

  test("Resistance halves the poison's damage", () => {
    const hit = afterBite(pitFiend());
    const resistant = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: {
        kind: "damageResistance",
        damageType: "poison",
        sourceProcedureRef: attackSubject(hit, BITE).procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });

    expect(hpLost(resistant, targetsTurn(resistant))).toBe(10);
  });

  test("Poisoned keeps Concentration, which each turn's damage tests", () => {
    const state = concentrating(afterBite(pitFiend()), BITE);
    const roll = poisonRoll(endTurn({ state, actorId: goblinId }));
    const asked = endTurn({ state, actorId: goblinId, fills: [roll] });
    const after = (succeeded: boolean) =>
      requireResolved(
        endTurn({
          state,
          actorId: goblinId,
          fills: [
            roll,
            concentrationSavingThrowFill(
              requireHole(asked, "concentrationSavingThrow"),
              succeeded,
            ),
          ],
        }),
      ).state;

    expect(concentrates(state)).toBe(true);
    expect(requireHole(asked, "concentrationSavingThrow")).toMatchObject({
      dc: 10,
    });
    expect(concentrates(after(true))).toBe(true);
    expect(concentrates(after(false))).toBe(false);
  });

  test("an Opportunity Attack and a readied attack poison too", () => {
    const state = requireResolved(
      endTurn({ state: pitFiend(), actorId: goblinId }),
    ).state;
    const savingThrow = (asked: BattleResolutionResult) =>
      saveFill(asked, false);

    for (const attack of [
      rolledOpportunityAttack({ state, attackName: BITE, savingThrow }),
      rolledReadiedAttack(state, BITE, [], savingThrow),
    ]) {
      const hit = requireResolved(attack).state;
      expect(isPoisoned(hit)).toBe(true);
      expect(
        battleResolutionHolesForTest(
          requireNeedsHoles(endTurn({ state: hit, actorId: fighterId })),
        ).map(({ kind }) => kind),
      ).toEqual(["savingThrowOutcome"]);
    }
  });
});

describe("battle runtime: the Pit Fiend's Multiattack", () => {
  test("gives one Bite, two Devilish Claws and one Fiery Mace", () => {
    const start = pitFiend();
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;
    const after = ["Devilish Claw", "Devilish Claw", "Fiery Mace"].reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      afterBite(activated),
    );

    expect(isPoisoned(after)).toBe(true);
    expect(hpLost(start, after)).toBe(18 + 2 * 26 + 43);
  });
});
