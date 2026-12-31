// RAW: .references/srd-5.2.1/spells.md, "Haste": "Until the spell ends, the
// target ... gains an additional action on each of its turns" and "When the
// spell ends, the target is Incapacitated and has a Speed of 0 until the end
// of its next turn". ASSUMPTIONS A4: a minute is ten whole rounds, so what
// lasts a minute is over before anyone's turn in the eleventh.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  ELAPSED_TIME_TICKS_PER_MINUTE,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleActSpellPresentation } from "../battle-act-composition.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  battleResolutionHolesForTest,
  discoverBattleActs,
  removeBattleCombatantsRight,
  resolveBattleSubject,
  spellRecord,
  turnStarted,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "../battle-runtime-transaction.ts";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  requireCombatant,
  requireHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import {
  knownWillingSpellTargetFill,
  singleTargetSavingThrowOutcomeFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { BattleSnapshotSchema } from "./battle-codecs.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  potionBattle,
  resolved,
  use,
  type PotionBattle,
} from "./held-potion.test-support.ts";
import { effectiveWalkSpeed } from "./movement-speed-facts.ts";

const HASTE = "haste";
const SLOW = "slow";

/** The potion's holder acts first; the other creature, a Wizard, acts second. */
const battleOfTwo = (): PotionBattle =>
  potionBattle(
    "magic_item_potion_of_speed",
    {},
    {
      spellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(HASTE), spellRecord(SLOW)],
        spellSlots: [{ spellLevel: 3, count: 2 }],
      }),
    },
  );

/** The battle as its players read it, and as it comes back from a save. */
function savedAndRestored(
  { session }: PotionBattle,
  state: BattleState,
): BattleState {
  Schema.decodeUnknownSync(BattleSnapshotSchema)(
    Schema.encodeSync(BattleSnapshotSchema)(snapshotBattle(state)),
  );
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      battleRuntimeSessionWithState(session, state),
      null,
    ),
  );
  return Result.getOrThrow(restoreBattleRuntimeContinuation(saved)).session
    .state;
}

/** The next turn, once the acting creature has failed any save to end Slow. */
function nextTurn(battle: PotionBattle, state: BattleState): BattleState {
  const actorId = currentActorId(state);
  const fills: BattleFill[] = [];
  for (;;) {
    const result = resolveBattleSubject({
      state,
      subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      fills,
    });
    if (result.tag === "resolved")
      return savedAndRestored(battle, result.state);
    if (result.tag !== "needsHoles" || fills.length > 0)
      throw new Error(`Expected the turn to end, got ${result.tag}.`);
    fills.push(
      singleTargetSavingThrowOutcomeFill(
        requireHole(battleResolutionHolesForTest(result), "savingThrowOutcome"),
        actorId,
        false,
      ),
    );
  }
}

/** The Wizard's turn, once it has cast a spell on these creatures. */
function wizardCasts(
  battle: PotionBattle,
  state: BattleState,
  spellId: typeof HASTE | typeof SLOW,
  targetIds: readonly CombatantId[],
): BattleState {
  const { recipientId, session } = battle;
  const act = discoverBattleActs(
    battleRuntimeSessionWithState(session, state),
  ).find(
    (candidate) =>
      battleActSpellPresentation(candidate)?.invocation.spellId === spellId &&
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast",
  );
  const [firstId] = targetIds;
  if (act === undefined || firstId === undefined)
    throw new Error(`Expected to cast ${spellId}.`);
  const fill: BattleFill =
    spellId === HASTE
      ? knownWillingSpellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          HASTE,
          recipientId,
          firstId,
        )
      : {
          kind: "savingThrowOutcome",
          holeId: requireHole(act.initialHoles, "savingThrowOutcome").holeId,
          value: {
            area: {
              kind: "saveGatedTurnConstraintBundleArea",
              originAnchorId: recipientId,
              affectedTargetIds: targetIds,
              cubeSideFeet: 40,
              affectedCreatureWitnesses: targetIds.map((targetId) => ({
                targetId,
                inCube: true,
                chosenByCaster: true,
              })),
            },
            outcomes: targetIds.map((targetId) => ({
              targetId,
              succeeded: false,
              withoutRoll: true as const,
            })),
          },
        };
  const result = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [fill],
  });
  if (result.tag !== "resolved")
    throw new Error(`Expected ${spellId} to be cast, got ${result.tag}.`);
  return result.state;
}

const spellActions = ({ currentTurnResources }: BattleState): number =>
  currentTurnResources.actionResources.filter(
    ({ source }) => source === "spellEffect",
  ).length;

function creatureFacts(state: BattleState, id: CombatantId) {
  const creature = requireCombatant(state, id);
  return {
    speed: Number(effectiveWalkSpeed(state, creature)),
    incapacitated: hasCondition(
      combatantConditions(state, creature),
      "incapacitated",
    ),
  };
}

/** What each of the creature's turns in these rounds looks like as it starts. */
function turnsOf(
  battle: PotionBattle,
  opening: BattleState,
  id: CombatantId,
  lastRound: number,
) {
  const turns: Record<
    number,
    { spellActions: number } & ReturnType<typeof creatureFacts>
  > = {};
  let state = opening;
  for (;;) {
    if (currentActorId(state) === id)
      turns[Number(state.initiative.round)] = {
        spellActions: spellActions(state),
        ...creatureFacts(state, id),
      };
    const next = nextTurn(battle, state);
    if (Number(next.initiative.round) > lastRound) return turns;
    state = next;
  }
}

const HASTED = { spellActions: 1, speed: 60, incapacitated: false };
const LETHARGIC = { spellActions: 0, speed: 0, incapacitated: true };
const ORDINARY = { spellActions: 0, speed: 30, incapacitated: false };

const throughRoundTen = (firstRound: number) =>
  Object.fromEntries(
    Array.from({ length: 11 - firstRound }, (_, turn) => [
      firstRound + turn,
      HASTED,
    ]),
  );

describe("Haste's minute ends with the tenth round", () => {
  test.each([
    {
      name: "a Potion of Speed on the creature that acts first",
      begin: (battle: PotionBattle) => resolved(use(battle, "drink")),
      target: "actorId",
      expected: { ...throughRoundTen(1), 11: ORDINARY, 12: ORDINARY },
    },
    {
      name: "a Potion of Speed on the creature that acts second",
      begin: (battle: PotionBattle) => resolved(use(battle, "administer")),
      target: "recipientId",
      expected: { ...throughRoundTen(1), 11: ORDINARY, 12: ORDINARY },
    },
    {
      name: "Haste on the creature that acts first",
      begin: (battle: PotionBattle) =>
        wizardCasts(battle, nextTurn(battle, battle.state), HASTE, [
          battle.actorId,
        ]),
      target: "actorId",
      expected: { ...throughRoundTen(2), 11: LETHARGIC, 12: ORDINARY },
    },
    {
      name: "Haste on the creature that acts second",
      begin: (battle: PotionBattle) =>
        wizardCasts(battle, nextTurn(battle, battle.state), HASTE, [
          battle.recipientId,
        ]),
      target: "recipientId",
      expected: { ...throughRoundTen(1), 11: LETHARGIC, 12: ORDINARY },
    },
  ] as const)("$name", ({ begin, target, expected }) => {
    const battle = battleOfTwo();
    expect(turnsOf(battle, begin(battle), battle[target], 12)).toEqual(
      expected,
    );
  });

  // spells.md, "Combining Spell Effects"; ASSUMPTIONS A123.
  test("leaves the action to a casting of Haste that outlasts the potion", () => {
    const battle = battleOfTwo();
    const { actorId } = battle;
    const cast = wizardCasts(battle, nextTurn(battle, battle.state), HASTE, [
      actorId,
    ]);
    // As long as Extended Spell makes it.
    const extended = {
      ...cast,
      combatants: new Map(
        [...cast.combatants].map(([id, creature]) => [
          id,
          {
            ...creature,
            activeEffects: creature.activeEffects.map((effect) =>
              "expiresAt" in effect && effect.expiresAt.kind === "concentration"
                ? ({
                    ...effect,
                    expiresAt: {
                      ...effect.expiresAt,
                      durationTicks: elapsedTimeTicks(
                        2 * ELAPSED_TIME_TICKS_PER_MINUTE,
                      ),
                    },
                  } as typeof effect)
                : effect,
            ),
          },
        ]),
      ),
    };
    const drunk = resolved(
      use({ ...battle, state: nextTurn(battle, extended) }, "drink"),
    );
    expect(turnsOf(battle, drunk, actorId, 13)).toEqual({
      ...throughRoundTen(2),
      11: HASTED,
      12: HASTED,
      13: HASTED,
    });
  });
});

// spells.md, "Haste": "gains an additional action on each of its turns".
describe("the creature whose turn it is leaves the battle", () => {
  const actorLeaves = (state: BattleState) =>
    turnStarted(
      removeBattleCombatantsRight({
        state,
        combatantIds: [currentActorId(state)],
      }),
    );

  // ASSUMPTIONS A4: the round that its leaving ends counts like any other.
  test.each([
    { leaves: 1, turns: { ...throughRoundTen(2), 11: ORDINARY, 12: ORDINARY } },
    { leaves: 10, turns: { 11: ORDINARY, 12: ORDINARY } },
  ])(
    "Haste's minute ends with the tenth round when the last in Initiative leaves in round $leaves",
    ({ leaves, turns }) => {
      const battle = battleOfTwo();
      let state = resolved(use(battle, "drink"));
      while (
        currentActorId(state) !== battle.recipientId ||
        Number(state.initiative.round) !== leaves
      )
        state = nextTurn(battle, state);

      expect(turnsOf(battle, actorLeaves(state), battle.actorId, 12)).toEqual(
        turns,
      );
    },
  );

  test("the next creature's turn has the action of a Haste that goes on", () => {
    const battle = battleOfTwo();
    const cast = wizardCasts(battle, nextTurn(battle, battle.state), HASTE, [
      battle.recipientId,
    ]);
    const left = actorLeaves(nextTurn(battle, cast));

    expect(currentActorId(left)).toBe(battle.recipientId);
    expect(spellActions(left)).toBe(1);
  });

  test("the next creature's turn has none of a Haste that its caster took along", () => {
    const battle = battleOfTwo();
    const cast = wizardCasts(battle, nextTurn(battle, battle.state), HASTE, [
      battle.actorId,
    ]);
    const left = actorLeaves(cast);

    expect(currentActorId(left)).toBe(battle.actorId);
    expect(spellActions(left)).toBe(0);
  });

  test("the next creature without Haste has no additional action", () => {
    expect(spellActions(actorLeaves(battleOfTwo().state))).toBe(0);
  });
});

// spells.md, "Slow": "On its turns, it can take either an action or a Bonus
// Action, not both", for as long as the spell lasts.
test("Slow stops limiting both creatures' turns after the tenth round", () => {
  const battle = battleOfTwo();
  const { actorId, recipientId } = battle;
  let state = wizardCasts(battle, nextTurn(battle, battle.state), SLOW, [
    actorId,
    recipientId,
  ]);
  const turns: unknown[] = [];
  while (Number(state.initiative.round) < 12) {
    state = nextTurn(battle, state);
    turns.push([
      Number(state.initiative.round),
      currentActorId(state),
      creatureFacts(state, currentActorId(state)).speed,
      state.currentTurnResources.actionOrBonusActionExclusion.kind,
    ]);
  }
  expect(turns).toEqual([
    ...[2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((round) => [
      [round, actorId, 15, "restricted"],
      [round, recipientId, 15, "restricted"],
    ]),
    [11, actorId, 30, "notRestricted"],
    [11, recipientId, 30, "notRestricted"],
    [12, actorId, 30, "notRestricted"],
  ]);
});
