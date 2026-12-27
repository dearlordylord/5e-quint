// Countercharm: a Reaction that has a failed save against Charmed or Frightened
// rolled again. SRD 5.2.1 classes.md, Bard, Level 7: "If you or a creature
// within 30 feet of you fails a saving throw ... you can take a Reaction to
// cause the save to be rerolled, and the new roll has Advantage."
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
  FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE,
} from "./battle-reducer/failed-saving-throw-reaction-reroll.ts";
import {
  requireHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import {
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  type BattleState,
} from "./battle-state-execution.ts";
import { combatantConditions } from "./index.ts";
import type { CombatantId } from "./identity.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleUnitRefWithSupportProfiles,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const unit = unitLibrary.requireUnit("bard_countercharm");
const countercharm = Result.getOrThrow(
  battleUnitRefWithSupportProfiles({ unitRef: { unitId: unit.id }, unit }),
);
const bard7 = [{ className: "bard", level: 7 }] as const;

/** A Bard 7 casts Charm Person on another Bard 7: either of them can counter it. */
function charm() {
  const session = spellBattle({
    preparedSpells: [spellRecord("charm_person")],
    casterClassLevels: bard7,
    casterUnitRefs: [countercharm],
    targetClassLevels: bard7,
    targetUnitRefs: [countercharm],
  });
  const act = spellAct({ session, spellId: "charm_person", slotLevel: 1 });
  const targets = spellTargetListFill(
    requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
      "spellTargetList",
    ),
    spellCasterId,
    "charm_person",
    [spellTargetId],
  );
  const save = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets],
    }),
    "savingThrowOutcome",
  );
  const rollMode = save.targetRollModes[0]?.rollMode;
  const answer = (
    state: BattleState,
    succeeded: boolean,
    d20TestRerolls?: Parameters<
      typeof savingThrowOutcomeFill
    >[1][number]["d20TestRerolls"],
  ) =>
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targets,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded,
            d20TestRoll:
              rollMode === "advantage"
                ? {
                    tag: "multiple",
                    first: DieRollResult(3),
                    second: DieRollResult(2),
                    rollMode,
                  }
                : { tag: "single", naturalD20: DieRollResult(3) },
            ...(d20TestRerolls === undefined ? {} : { d20TestRerolls }),
          },
        ]),
      ],
    });
  return { state: session.state, answer };
}

const advantageRoll = {
  tag: "multiple",
  first: DieRollResult(18),
  second: DieRollResult(4),
  rollMode: "advantage",
} as const;
const singleRoll = { tag: "single", naturalD20: DieRollResult(18) } as const;

const reroll = (
  reactorId: CombatantId,
  input: {
    readonly succeeded?: boolean;
    readonly withinRange?: true;
    readonly roll?: typeof advantageRoll | typeof singleRoll;
  } = {},
) =>
  ({
    kind: "reroll",
    effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
    reactorId,
    ...(input.withinRange === undefined
      ? {}
      : { reactorWithinRange: input.withinRange }),
    replacement: {
      succeeded: input.succeeded ?? true,
      d20TestRoll: input.roll ?? advantageRoll,
    },
  }) as const;
const decline = {
  kind: "decline",
  effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
} as const;

const reactionOf = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).reactionAvailable;

const withoutReaction = (
  state: BattleState,
  ids: readonly CombatantId[],
): BattleState => ({
  ...state,
  combatants: new Map(
    [...state.combatants].map(([id, creature]) => [
      id,
      ids.includes(id) ? { ...creature, reactionAvailable: false } : creature,
    ]),
  ),
});

describe("Countercharm on a failed save", () => {
  test("is offered to each Bard that has its Reaction, with what the table must state", () => {
    const { state, answer } = charm();
    expect(
      requireHole(answer(state, false), "savingThrowOutcome"),
    ).toMatchObject({
      failedSavingThrowReactionRerolls: [
        {
          reactorId: spellCasterId,
          rangeFeet: 30,
          reactorWithinRangeFact: "required",
          newRollMode: "advantage",
        },
        {
          reactorId: spellTargetId,
          reactorWithinRangeFact: "notRequired",
          newRollMode: "advantage",
        },
      ],
    });
    expect(
      requireHole(
        answer(withoutReaction(state, [spellCasterId]), false),
        "savingThrowOutcome",
      ),
    ).toMatchObject({
      failedSavingThrowReactionRerolls: [{ reactorId: spellTargetId }],
    });
  });

  test.each([
    [
      "the roller's own Bard rerolls",
      [reroll(spellTargetId)],
      false,
      spellTargetId,
    ],
    [
      "the other Bard rerolls",
      [reroll(spellCasterId, { withinRange: true })],
      false,
      spellCasterId,
    ],
    [
      "the new roll fails too and stands",
      [reroll(spellTargetId, { succeeded: false })],
      true,
      spellTargetId,
    ],
    ["the offer is declined", [decline], true, undefined],
  ] as const)("when %s", (_case, decisions, charmed, spender) => {
    const { state, answer } = charm();
    const result = answer(state, false, decisions);
    if (result.tag !== "resolved") throw new Error(result.tag);
    const target = requireCombatant(result.state, spellTargetId);
    expect(
      hasCondition(combatantConditions(result.state, target), "charmed"),
    ).toBe(charmed);
    for (const id of [spellCasterId, spellTargetId])
      expect(reactionOf(result.state, id)).toBe(id !== spender);
  });

  test.each([
    [
      "on a save that succeeded",
      true,
      reroll(spellTargetId),
      FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE,
    ],
    [
      "by another Bard without the range fact",
      false,
      reroll(spellCasterId),
      FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
    ],
    [
      "by the roller with a range fact",
      false,
      reroll(spellTargetId, { withinRange: true }),
      FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE,
    ],
    [
      "with one d20 where Advantage is due",
      false,
      reroll(spellTargetId, { roll: singleRoll }),
      FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE,
    ],
  ])("is refused %s", (_case, succeeded, decision, message) => {
    const { state, answer } = charm();
    expect(answer(state, succeeded, [decision])).toMatchObject({
      tag: "invalid",
      message,
    });
  });

  test.each([
    ["taken", reroll(spellTargetId)],
    ["declined", decline],
  ])("can't be %s once nobody has a Reaction", (_case, decision) => {
    const { state, answer } = charm();
    const spent = withoutReaction(state, [spellCasterId, spellTargetId]);
    expect(answer(spent, false).tag).toBe("resolved");
    expect(answer(spent, false, [decision])).toMatchObject({
      tag: "invalid",
      message: FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE,
    });
  });
});
