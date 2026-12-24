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
    ["Concentration", { kind: "concentration", combatantId: goblinId }],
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
