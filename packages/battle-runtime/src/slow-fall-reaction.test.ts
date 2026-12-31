import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.reaction-roll-or-damage-reduction
import { describe, expect, test } from "vitest";
import { classLevel } from "@dnd/shared/types";
import { Result, Schema } from "effect";

import {
  BattleCheckpointFrontierEnvelopeSchema,
  battleCheckpointFrontierEnvelope,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
  removeBattleRuntimeCombatants,
} from "./index.ts";
import { openedPlay } from "./battle-play.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  answersFall,
  fallingInSight,
  landed,
  reportsFall,
  slowFallOffered,
} from "./fall-damage.test-support.ts";
import {
  characterBattleFeatureInitForTest,
  battleId,
  characterSeed,
  combatantId,
  damageAmount,
  goblinId,
  hasCondition,
  reactionModifierUnitRefWithProfile,
  startBattleSessionRight,
  statBlockCreatureInit,
  turnStarted,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE } from "./unit-feature-support.ts";

const monkId = combatantId("slow-fall-monk");
const slowFallUnitId = "monk_slow_fall";

describe("Slow Fall Reaction", () => {
  test("offers selected Monk a fall-damage reduction Reaction when that creature falls", () => {
    const falling = fallingInSight(
      battleWithSlowFallMonk({ level: 4 }),
      monkId,
    );
    const { choice } = slowFallOffered(falling);

    expect(choice).toMatchObject({
      kind: "reactionModifier",
      responderId: monkId,
      modifier: {
        kind: "fallDamageReduction",
        reduction: { kind: "flat", amount: damageAmount(20) },
      },
      initialHoles: [],
    });
    const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
      battleCheckpointFrontierEnvelope(falling.resolution.session.state),
    );
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encoded,
        ),
      ),
    ).toBe(true);
    if (encoded.frontier.kind !== "interruptDecision") {
      throw new Error("Expected the encoded Slow Fall Reaction frontier.");
    }
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...encoded,
          frontier: {
            ...encoded.frontier,
            trigger: "attackHit",
            decisionHole: {
              ...encoded.frontier.decisionHole,
              trigger: "attackHit",
            },
          },
        }),
      ),
    ).toBe(true);
  });

  test("declining Slow Fall takes the whole damage of the fall", () => {
    const session = battleWithSlowFallMonk({ level: 4 });
    const declined = answersFall(fallingInSight(session, monkId), "declines");
    expect(requireCombatant(landed(declined, 7), monkId)).toMatchObject({
      hp: Number(requireCombatant(session.state, monkId).hp) - 7,
      reactionAvailable: true,
    });
  });

  test("spends the Monk's Reaction and reduces caller-supplied fall damage by five times Monk level", () => {
    const session = battleWithSlowFallMonk({ level: 5 });
    const slowed = answersFall(fallingInSight(session, monkId), "slows");
    const reactor = requireCombatant(slowed.session.state, monkId);
    expect(reactor.reactionAvailable).toBe(false);

    const after = landed(slowed, 28);
    expect(requireCombatant(after, monkId).hp).toBe(Number(reactor.hp) - 3);
    expect(isProne(after)).toBe(true);
  });

  test("caps fall damage at zero and prevents Falling Prone only when no fall damage remains", () => {
    const session = battleWithSlowFallMonk({ level: 4 });
    const slowed = answersFall(fallingInSight(session, monkId), "slows");
    const after = landed(slowed, 18);
    expect(requireCombatant(after, monkId).hp).toBe(
      requireCombatant(session.state, monkId).hp,
    );
    expect(isProne(after)).toBe(false);
  });

  test("does not offer Slow Fall after the Monk's Reaction has already been spent", () => {
    const session = battleWithSlowFallMonk({ level: 4 });
    const monk = requireCombatant(session.state, monkId);
    const spent = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(monkId, {
          ...monk,
          reactionAvailable: false,
        }),
      },
    });
    expect(reportsFall(spent, monkId).tag).toBe("settled");
  });

  test("a creature that leaves while Slow Fall is offered closes the offer, not the fall", () => {
    const session = battleWithSlowFallMonk({ level: 4, goblinInitiative: 5 });
    const { resolution } = fallingInSight(session, monkId);
    const without = (id: CombatantId) =>
      openedPlay(
        Result.getOrThrow(
          removeBattleRuntimeCombatants({
            session: resolution.session,
            combatantIds: [id],
          }),
        ),
      );
    expect(
      requireCombatant(landed(without(goblinId), 7), monkId),
    ).toMatchObject({
      hp: Number(requireCombatant(session.state, monkId).hp) - 7,
      reactionAvailable: true,
    });
    expect(without(monkId).session.state.interruptStack).toEqual([]);
  });

  test("a creature that leaves on its own turn leaves the fall to land before the next turn starts", () => {
    const session = battleWithSlowFallMonk({ level: 4, goblinInitiative: 15 });
    expect(currentActorId(session.state)).toBe(goblinId);
    const { resolution } = fallingInSight(session, monkId);
    const left = openedPlay(
      Result.getOrThrow(
        removeBattleRuntimeCombatants({
          session: resolution.session,
          combatantIds: [goblinId],
        }),
      ),
    );
    const after = landed(left, 7);
    expect(requireCombatant(after, monkId).hp).toBe(
      Number(requireCombatant(session.state, monkId).hp) - 7,
    );
    expect(currentActorId(after)).toBe(monkId);
    expect(turnStarted(after).currentTurnStart).toBe("started");
  });
});

function isProne(state: BattleState): boolean {
  return hasCondition(
    combatantConditions(BATTLE_WITHOUT_AURAS, requireCombatant(state, monkId)),
    "prone",
  );
}

function battleWithSlowFallMonk(input: {
  readonly level: number;
  readonly goblinInitiative?: number;
}): BattleRuntimeSession {
  const unit = unitLibrary.requireUnit(slowFallUnitId);
  return startBattleSessionRight({
    battleId: battleId(`battle-slow-fall-level-${input.level}`),
    combatants: [
      characterSeed({
        combatantId: monkId,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: input.level }],
        attack: null,
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "monk", level: classLevel(input.level) },
          ]),
        ],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            unit.id,
            REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
          ),
        ],
      }),
      ...(input.goblinInitiative === undefined
        ? []
        : [statBlockCreatureInit({ initiative: input.goblinInitiative })]),
    ],
  });
}

function requireCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}
