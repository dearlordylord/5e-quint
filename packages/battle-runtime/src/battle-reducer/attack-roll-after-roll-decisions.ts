import {
  attackRollOngoingFeatureActivationProfile,
  attackRollRerollMode,
  type JudgedAttackRoll,
} from "./attack-roll.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bardic-inspiration-failed-d20-test
// Every decision an attack roll takes after its roll: its rerolls
// (attack-roll-d20-test-rerolls.ts), then the dice added to the roll the
// rerolls leave while it misses (d20-test-added-dice.ts, ASSUMPTIONS.md A68).
// The engine judges the hit with the target's Armor Class as it stands, so a
// roll that a Reaction later turns into a miss is offered the dice when the
// attack resumes (A70). Each owner of an attack roll goes through here, so the
// two stages can't be taken out of order.

import { attackRollAfterAcceptedReductions } from "./reaction-lowered-rolls.ts";

import type {
  BattleAttackRollHole,
  BattleAttackRollResult,
  BattleSpellAttackRollHole,
  BattleState,
} from "../battle-state-execution.ts";
import {
  attackRollD20TestRerolls,
  attackRollHoleWithD20TestRerollOptions,
  type AttackRollD20TestRerollInput,
  type AttackRollD20TestRerollOptions,
  type AttackRollRerollUses,
} from "./attack-roll-d20-test-rerolls.ts";
import {
  attackRollAddedDice,
  battleStateAfterD20TestAddedDieUses,
  d20TestHoleWithAddedDieOptions,
  type D20TestAddedDieOptions,
  type D20TestAddedDieUses,
} from "./d20-test-added-dice.ts";
import {
  afterRollDecisions,
  type D20TestAfterRoll,
} from "./d20-test-after-roll-decisions.ts";
import { battleStateAfterHeroicInspirationReroll } from "./heroic-inspiration-reroll.ts";

/** What an attack roll hole is asked again with: its rerolls, or once they are decided, its added dice. */
export type AttackRollAfterRollAsk =
  | {
      readonly stage: "rerolls";
      readonly options: AttackRollD20TestRerollOptions;
    }
  | {
      readonly stage: "addedDice";
      readonly options: D20TestAddedDieOptions;
    };

/** What an admitted attack roll's after-roll decisions cost its roller. */
export type AttackRollAfterRollUses = {
  readonly rerolls: AttackRollRerollUses;
  readonly addedDice: D20TestAddedDieUses;
};

/** Where an attack roll's after-roll decisions stand. */
export type AttackRollAfterRoll = D20TestAfterRoll<
  BattleAttackRollResult,
  AttackRollAfterRollAsk,
  AttackRollAfterRollUses
>;

/**
 * An attack roll after its after-roll decisions: the roll that stands, which
 * the caller judges against the target. `misses` judges a roll as it stands
 * against the same Armor Class, so the dice are offered only on a miss.
 */
export function attackRollAfterRollDecisions(
  input: AttackRollD20TestRerollInput & {
    readonly misses: (attackRoll: BattleAttackRollResult) => boolean;
  },
): AttackRollAfterRoll {
  return afterRollDecisions(
    attackRollD20TestRerolls({
      ...input,
      attackRoll: attackRollAfterAcceptedReductions({
        ...input,
        holeId: input.attackRollHoleId,
      }),
    }),
    input.attackRoll.d20TestAddedDice !== undefined,
    (attackRoll) =>
      attackRollAddedDice({
        state: input.state,
        scope: { kind: "subject", subject: input.subject },
        roll: { rollerId: input.attackerId, holeId: input.attackRollHoleId },
        attackRoll,
        misses: input.misses,
      }),
  );
}

/**
 * The after-roll decisions of a spell's attack roll, and the feature that its
 * roller activated with it (Reckless Attack). A roll that was judged before the
 * Reactions to its hit finds that feature already active.
 */
export function spellAttackRollAfterRollDecisions({
  judgedRoll,
  ...input
}: Omit<
  Parameters<typeof attackRollAfterRollDecisions>[0],
  "attackRoll" | "requiredRollMode"
> & { readonly judgedRoll: JudgedAttackRoll }) {
  const attackRoll = judgedRoll.roll;
  const procedureRef = attackRoll.activatedOngoingFeatureProcedureRef;
  const activation = attackRollOngoingFeatureActivationProfile(
    input.state,
    input.attackerId,
    "spellAttack",
    procedureRef,
    judgedRoll.hitReactionsAreDone,
  );
  if (procedureRef !== undefined && activation === null) {
    return {
      tag: "invalid" as const,
      issue: "The selected first-attack-roll feature is unavailable.",
    };
  }
  const result = attackRollAfterRollDecisions({
    ...input,
    attackRoll,
    requiredRollMode: attackRollRerollMode(judgedRoll),
  });
  return result.tag === "invalid" || result.tag === "decisionsRequired"
    ? result
    : { ...result, activation };
}

/** Spends what an admitted attack roll's after-roll decisions cost. */
export function battleStateAfterAttackRollAfterRollUses(
  state: BattleState,
  uses: AttackRollAfterRollUses,
): BattleState {
  return battleStateAfterD20TestAddedDieUses(
    battleStateAfterHeroicInspirationReroll(
      state,
      uses.rerolls.heroicInspiration,
    ),
    [uses.addedDice],
  );
}

/** The attack roll hole asked again with what its roller has to decide next. */
export function attackRollHoleAskedAfterRoll<
  T extends BattleAttackRollHole | BattleSpellAttackRollHole,
>(hole: T, ask: AttackRollAfterRollAsk): T {
  return ask.stage === "rerolls"
    ? attackRollHoleWithD20TestRerollOptions(hole, ask.options)
    : d20TestHoleWithAddedDieOptions(hole, ask.options);
}
