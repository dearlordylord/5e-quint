// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Otyugh, "Bite": "the target has
// the Poisoned condition. Whenever the Poisoned target finishes a Long Rest, it
// is subjected to the following effect." Death Dog, "Bite": "Constitution
// Saving Throw: DC 12. First Failure: The target has the Poisoned condition.
// While Poisoned, the target's Hit Point maximum doesn't return to normal when
// finishing a Long Rest, and it repeats the save every 24 hours that elapse".
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { effectiveHitPointMaximum } from "./battle-reducer/hit-point-maximum.ts";
import {
  battleAfterConditionRemoval,
  battleAfterEndingConditionContributions,
} from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  attackTargetFill,
  concentrationSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import {
  BattleHoleSchema,
  discoverBattleActCandidates,
  type BattleResolutionResult,
  type BattleState,
} from "./index.ts";
import {
  attackSubject,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleWith,
  combatantHasCondition,
  concentrates,
  concentrating,
  hpLost,
  MISS,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";

const BITE = "Bite";
const OTYUGH_DAMAGE = 12;
const DEATH_DOG_DAMAGE = 4;

const saveFill = (asked: BattleResolutionResult, succeeded: boolean) =>
  savingThrowOutcomeFill(requireHole(asked, "savingThrowOutcome"), [
    { targetId: fighterId, succeeded },
  ]);

const afterDeathDogBite = (
  state: BattleState,
  succeeded = false,
): BattleState => {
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

const afterOtyughBite = (state: BattleState): BattleState =>
  battleAfterAttack({ state, attackName: BITE });

const isPoisoned = (state: BattleState) =>
  combatantHasCondition(state, "poisoned");

const fighter = (state: BattleState) => {
  const target = state.combatants.get(fighterId);
  if (target === undefined) throw new Error("Expected the target.");
  return target;
};

const hitPointMaximum = (state: BattleState) =>
  Number(effectiveHitPointMaximum(fighter(state)));

const afterRound = (state: BattleState): BattleState =>
  [goblinId, fighterId].reduce(
    (current, actorId) =>
      requireResolved(endTurn({ state: current, actorId })).state,
    state,
  );

const afterMultiattack = (state: BattleState): BattleState => {
  const multiattack = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  )?.subject;
  if (multiattack === undefined) throw new Error("Expected Multiattack.");
  return requireResolved(
    resolveBattleSubject({ state, subject: multiattack, fills: [] }),
  ).state;
};

describe("battle runtime: a hit's Poisoned that outlasts the battle", () => {
  test.each([
    ["otyugh", OTYUGH_DAMAGE, afterOtyughBite],
    ["death_dog", DEATH_DOG_DAMAGE, afterDeathDogBite],
  ] as const)("no turn ends the %s's", (attacker, damage, bite) => {
    const state = battleWith(attacker);
    const hit = bite(state);
    const later = Array.from({ length: 12 }).reduce<BattleState>(
      (current) => afterRound(current),
      hit,
    );

    expect(isPoisoned(hit)).toBe(true);
    expect(hpLost(state, hit)).toBe(damage);
    expect(isPoisoned(later)).toBe(true);
    expect(hpLost(hit, later)).toBe(0);
    expect(hitPointMaximum(later)).toBe(hitPointMaximum(state));
  });

  test.each([
    [
      "otyugh",
      {
        timedConditionRiders: [
          {
            condition: "poisoned",
            expiresAt: "after_battle",
            laterSave: {
              ability: "con",
              dc: 15,
              comes: { kind: "afterEachLongRest" },
              failureHitPointMaximumDecrease: { dice: 1, dieSize: 10 },
            },
          },
        ],
      },
    ],
    [
      "death_dog",
      {
        savingThrowRider: {
          onFailure: {
            timedCondition: {
              condition: "poisoned",
              expiresAt: "after_battle",
              laterSave: {
                ability: "con",
                dc: 12,
                comes: { kind: "every", amount: 24, unit: "hour" },
                failureHitPointMaximumDecrease: { dice: 1, dieSize: 10 },
              },
            },
          },
        },
      },
    ],
  ] as const)(
    "the %s's attack roll tells the table which save comes after the battle",
    (attacker, onHit) => {
      const state = battleWith(attacker);
      const subject = attackSubject(state, BITE);
      const hole = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            attackTargetFill(
              requireHole(
                resolveBattleSubject({ state, subject, fills: [] }),
                "targetChoice",
              ),
              goblinId,
              fighterId,
            ),
          ],
        }),
        "attackRoll",
      );

      expect(hole).toMatchObject({ attack: { attack: { onHit } } });
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(hole),
        ),
      ).toEqual(hole);
    },
  );

  test("a miss, or a success on the Death Dog's save, gives nothing", () => {
    const missed = battleAfterAttack({
      state: battleWith("otyugh"),
      attackName: BITE,
      roll: MISS,
    });
    const state = battleWith("death_dog");
    const saved = afterDeathDogBite(state, true);

    expect(isPoisoned(missed)).toBe(false);
    expect(isPoisoned(saved)).toBe(false);
    expect(hpLost(state, saved)).toBe(DEATH_DOG_DAMAGE);
  });

  test("another failed save against a Bite leaves the Hit Point maximum alone", () => {
    const start = battleWith("death_dog");
    const bitten = afterDeathDogBite(
      afterDeathDogBite(afterMultiattack(start)),
    );

    expect(hpLost(start, bitten)).toBe(2 * DEATH_DOG_DAMAGE);
    expect(isPoisoned(bitten)).toBe(true);
    expect(hitPointMaximum(bitten)).toBe(hitPointMaximum(start));
    expect(
      isPoisoned(battleAfterConditionRemoval(bitten, fighterId, "poisoned")),
    ).toBe(false);
  });

  test("what ends Poisoned ends it", () => {
    const hit = afterOtyughBite(battleWith("otyugh"));

    for (const freed of [
      battleAfterConditionRemoval(hit, fighterId, "poisoned"),
      battleAfterEndingConditionContributions(hit, fighterId, ["poisoned"]),
    ]) {
      expect(isPoisoned(freed)).toBe(false);
      expect(isPoisoned(afterRound(freed))).toBe(false);
    }
  });

  test.each([
    ["otyugh", OTYUGH_DAMAGE, afterOtyughBite],
    ["death_dog", DEATH_DOG_DAMAGE, afterDeathDogBite],
  ] as const)(
    "a target immune to Poisoned takes only the %s's damage",
    (attacker, damage, bite) => {
      const state = withImmunityTo(battleWith(attacker), BITE, "poisoned");
      const hit = bite(state);

      expect(hpLost(state, hit)).toBe(damage);
      expect(fighter(hit).standaloneConditions).toEqual(
        fighter(state).standaloneConditions,
      );
    },
  );

  test("Poisoned doesn't end Concentration", () => {
    const state = concentrating(battleWith("otyugh"), BITE);
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: BITE,
      notation: "static",
    });
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fills,
          concentrationSavingThrowFill(
            requireHole(result, "concentrationSavingThrow"),
            true,
          ),
        ],
      }),
    ).state;

    expect(isPoisoned(hit)).toBe(true);
    expect(concentrates(hit)).toBe(true);
  });

  test("Opportunity Attacks and readied attacks poison too", () => {
    const otyughsTurnOver = requireResolved(
      endTurn({ state: battleWith("otyugh"), actorId: goblinId }),
    ).state;
    const deathDogsTurnOver = requireResolved(
      endTurn({ state: battleWith("death_dog"), actorId: goblinId }),
    ).state;
    const savingThrow = (asked: BattleResolutionResult) =>
      saveFill(asked, false);

    for (const hit of [
      battleAfterOpportunityAttack(otyughsTurnOver, BITE),
      battleAfterReadiedAttack(otyughsTurnOver, BITE),
      requireResolved(
        rolledOpportunityAttack({
          state: deathDogsTurnOver,
          attackName: BITE,
          savingThrow,
        }),
      ).state,
      requireResolved(
        rolledReadiedAttack(deathDogsTurnOver, BITE, [], savingThrow),
      ).state,
    ]) {
      expect(isPoisoned(hit)).toBe(true);
    }
  });

  test("the snapshot keeps the condition", () => {
    const target = snapshotRoundTrip(
      afterOtyughBite(battleWith("otyugh")),
    ).combatants.find(({ combatantId }) => combatantId === fighterId);

    expect(target?.conditions).toEqual(["poisoned"]);
  });
});

describe("battle runtime: the Otyugh's Multiattack", () => {
  test("gives one Bite and two Tentacles", () => {
    const start = battleWith("otyugh");
    const after = ["Tentacle", "Tentacle"].reduce(
      (state, attackName) => battleAfterAttack({ state, attackName }),
      afterOtyughBite(afterMultiattack(start)),
    );

    expect(isPoisoned(after)).toBe(true);
    expect(combatantHasCondition(after, "grappled")).toBe(true);
    expect(hpLost(start, after)).toBe(3 * OTYUGH_DAMAGE);
  });
});
