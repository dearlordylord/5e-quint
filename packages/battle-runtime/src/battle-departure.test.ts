// What a creature keeps, and what the table is told, when a battle is over for
// it (ASSUMPTIONS.md A183).
import {
  ELAPSED_TIME_TICKS_PER_DAY,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { CONDITIONS } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { combatantOwnConditions } from "./active-effect/condition-ledger.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import { battleDeparture } from "./battle-departure.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { creatureAfterBattle } from "./battle-reducer/battle-departure.ts";
import {
  isCoveringEffect,
  withExhaustionLevelsGained,
} from "./battle-reducer/monster-holds.ts";
import {
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battleSessionWith,
  rolledAttack,
} from "./stat-block-attack-rider.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

type ConditionTemplate = Extract<
  BattleActiveEffectOccurrenceTemplate,
  { readonly kind: "condition" }
>;

const rug = battleSessionWith("animated_rug_of_smothering");
const smotherAttack = rolledAttack({
  state: rug.state,
  attackName: "Smother",
  notation: "static",
});
/** An Animated Rug smothers the fighter. */
const smothered = requireResolved(
  resolveBattleSubject({
    state: rug.state,
    subject: smotherAttack.subject,
    fills: [
      ...smotherAttack.fills,
      unitFeatureDecisionFill(
        requireHole(smotherAttack.result, "unitFeatureDecision"),
        "use",
      ),
    ],
  }),
).state;
const [{ attackProcedureRef: rugProcedureRef }] = smothered.grapples as [
  Extract<(typeof smothered.grapples)[number], { attackProcedureRef: unknown }>,
];

const untilDispelled = { kind: "untilDispelled" } as const;
const expiry = { kind: "expiry" } as const;

/** The fighter's conditions after the battle, if this effect was on it. */
const keptOf = (
  effect: Pick<ConditionTemplate, "conditions" | "end" | "expiresAt">,
) => {
  const state = battleStateWithAllocatedEffectForTest({
    state: rug.state,
    ownerId: fighterId,
    effect: {
      kind: "condition",
      sourceCombatantId: goblinId,
      sourceProcedureRef: rugProcedureRef,
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      ...effect,
    } as ConditionTemplate,
  });
  const after = combatantOwnConditions(
    creatureAfterBattle(requireCombatant(state, fighterId)),
  );
  return CONDITIONS.filter((condition) => hasCondition(after, condition));
};

describe("the conditions a character keeps after the battle", () => {
  test("one without a set end stays", () => {
    expect(
      keptOf({
        conditions: ["blinded"],
        end: expiry,
        expiresAt: untilDispelled,
      }),
    ).toEqual(["blinded"]);
  });

  // The sheet has no clock that would end it.
  test.each([
    [
      "a day",
      {
        kind: "duration",
        durationTicks: elapsedTimeTicks(ELAPSED_TIME_TICKS_PER_DAY),
      },
    ],
    [
      "Concentration",
      {
        kind: "concentration",
        combatantId: goblinId,
        durationTicks: elapsedTimeTicks(3),
      },
    ],
    ["a turn", { kind: "startOfTurn", combatantId: goblinId }],
  ] as const)(
    "one that lasts for %s is left to the table",
    (_time, expiresAt) => {
      expect(
        keptOf({ conditions: ["blinded"], end: expiry, expiresAt }),
      ).toEqual([]);
    },
  );

  // The sheet can't end it when the creature takes damage.
  test("one that damage also ends is left to the table", () => {
    expect(
      keptOf({
        conditions: ["blinded"],
        end: { kind: "anyDamage" },
        expiresAt: untilDispelled,
      }),
    ).toEqual([]);
  });

  test("of one with a dependent condition, the first stays", () => {
    expect(
      keptOf({
        conditions: ["poisoned", "blinded"],
        end: { kind: "dependentConditionEndsOnDamage" },
        expiresAt: untilDispelled,
      }),
    ).toEqual(["poisoned"]);
  });

  test("Unconscious and Grappled are left to the table", () => {
    expect(
      keptOf({
        conditions: ["blinded", "unconscious", "grappled"],
        end: expiry,
        expiresAt: untilDispelled,
      }),
    ).toEqual(["blinded"]);
  });
});

describe("the time left that the table is told", () => {
  // The Animated Rug has its turn, in round 1.
  const itsTurn = { kind: "endOfTurn", combatantId: goblinId } as const;
  const notItsTurn = { kind: "endOfTurn", combatantId: fighterId } as const;
  const ticks = (days: number, rest: number) =>
    elapsedTimeTicks(days * ELAPSED_TIME_TICKS_PER_DAY + rest);

  test.each([
    [{ kind: "duration", durationTicks: ticks(1, 0) }, "1 day"],
    [{ kind: "duration", durationTicks: ticks(0, 1) }, "1 round"],
    [{ kind: "duration", durationTicks: ticks(1, 601) }, "1 day 1 hour"],
    [
      {
        kind: "concentration",
        combatantId: goblinId,
        durationTicks: ticks(0, 1),
      },
      "up to 1 round, while Concentration lasts",
    ],
    [
      {
        kind: "concentration",
        combatantId: goblinId,
        durationTicks: ticks(0, 10),
      },
      "up to 1 minute, while Concentration lasts",
    ],
    [
      { kind: "startOfTurn", combatantId: goblinId },
      `until the start of Animated Rug of Smothering's next turn`,
    ],
    [
      { ...itsTurn, round: 1 },
      `until the end of Animated Rug of Smothering's current turn`,
    ],
    [
      { ...itsTurn, round: 2 },
      `until the end of Animated Rug of Smothering's next turn`,
    ],
    [{ ...notItsTurn, round: 1 }, `until the end of Fighter's next turn`],
    [
      { ...notItsTurn, round: 2 },
      `until the end of Fighter's turn in the next round`,
    ],
    [{ ...itsTurn, round: 4 }, "3 rounds"],
    [
      { kind: "startOfSourceTurn" },
      "until the start of its source's next turn",
    ],
    [{ kind: "untilDispelled" }, "until dispelled"],
    [{ kind: "untilExtinguished" }, "until the fire is put out"],
    [{ kind: "untilDetached" }, "until it detaches"],
    [{ kind: "untilGrappleEnds" }, "until the grapple ends"],
  ] as const)("of an effect that ends by %o", (expiresAt, timeLeft) => {
    const state = battleStateWithAllocatedEffectForTest({
      state: rug.state,
      ownerId: fighterId,
      effect: {
        kind: "condition",
        sourceCombatantId: goblinId,
        sourceProcedureRef: rugProcedureRef,
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        conditions: ["blinded"],
        end: expiry,
        expiresAt,
      } as ConditionTemplate,
    });
    expect(
      battleDeparture({
        session: battleRuntimeSessionWithState(rug, state),
        itemName: () => undefined,
      }).lastingEffects,
    ).toMatchObject([{ name: "Smother", conditions: ["blinded"], timeLeft }]);
  });
});

describe("a creature that suffocates when the battle is over for it", () => {
  const fighter = requireCombatant(smothered, fighterId);
  /** It had a level of its own before the rug gave it two. */
  const suffocating = {
    ...smothered,
    combatants: new Map(smothered.combatants).set(fighterId, {
      ...fighter,
      exhaustionLevel: 3 as const,
      activeEffects: fighter.activeEffects.map((effect) =>
        isCoveringEffect(effect)
          ? withExhaustionLevelsGained(effect, 2)
          : effect,
      ),
    }),
  };
  const smother = {
    on: { combatantId: fighterId },
    from: { combatantId: goblinId },
    timeLeft: "until the grapple ends",
    conditions: ["grappled", "restrained", "blinded"],
    exhaustionLevelsEnded: 2,
  };

  // rules-glossary.md, "Suffocation": "When a creature can breathe again, it
  // removes all levels of Exhaustion it gained from suffocating."
  test("loses the levels that suffocating gave it, and no others", () => {
    expect(
      creatureAfterBattle(requireCombatant(suffocating, fighterId))
        .exhaustionLevel,
    ).toBe(1);
  });

  test.each([
    ["the battle ends", undefined],
    [
      "the rug is removed",
      removeBattleCombatantsRight({
        state: suffocating,
        combatantIds: [goblinId],
      }),
    ],
    [
      "the fighter is removed",
      removeBattleCombatantsRight({
        state: suffocating,
        combatantIds: [fighterId],
      }),
    ],
  ])("the table is told once what the rug did, when %s", (_when, remaining) => {
    const { lastingEffects } = battleDeparture({
      session: battleRuntimeSessionWithState(rug, suffocating),
      ...(remaining === undefined ? {} : { remaining }),
      itemName: () => undefined,
    });
    expect(lastingEffects).toMatchObject([{ name: "Smother", ...smother }]);
    expect(lastingEffects).toHaveLength(1);
  });
});
