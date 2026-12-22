// Each answer after a Reaction window replays a spell's cast from its start.
// What the cast did before its next question (Spiritual Weapon pays for itself
// at the hit, an attack roll uses up Help) happens once, on the last replay.
import { Match } from "effect";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  castThroughReactions,
  restoredCast,
  savedCast,
  type PendingCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  iceKnifeUnitId,
  mirrorImageUnitId,
  rayOfFrostUnitId,
  scorchingRayUnitId,
  spellCasterId as defenderId,
  spellTargetId as attackerId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  savingThrowOutcomeFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** Holds a Ray of Frost for a casting. */
const watcherId = combatantId("spell-cost-after-reactions-watcher");
const helperId = combatantId("spell-cost-after-reactions-helper");

/** Every damage die shows this. */
const DIE = 2;
const SPIRITUAL_WEAPON_DAMAGE = DIE + 3;

/** The attacker's second turn, with the watcher's spell held for a casting. */
function watchedBattle({
  duplicates = false,
  helped = false,
}: {
  readonly duplicates?: boolean;
  /** Whether the helper gives the attacker Advantage against the defender. */
  readonly helped?: boolean;
} = {}): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(mirrorImageUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterHp: 30,
    casterMaxHp: 30,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [
        spiritualWeaponUnitId,
        scorchingRayUnitId,
        iceKnifeUnitId,
      ].map(spellRecord),
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    extraTargetIds: [watcherId, helperId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
  });
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  const defended = duplicates
    ? requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: spellAct({ session, spellId: mirrorImageUnitId }).subject,
          fills: [],
        }),
      ).state
    : session.state;
  const watched = requireResolved(
    resolveReadySpellForTest({
      state: pass(pass(defended, defenderId), attackerId),
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger: "spellCast",
    }),
  ).state;
  const attackersTurn = pass(
    pass(pass(watched, watcherId), helperId),
    defenderId,
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: helped
      ? {
          ...attackersTurn,
          helpAttacks: [
            {
              helperId,
              allyId: attackerId,
              targetEnemyId: defenderId,
              expiresAt: { kind: "startOfTurn", combatantId: helperId },
            },
          ],
        }
      : attackersTurn,
  });
}

/**
 * Answers for spells aimed at the defender, whom they hit past any duplicates.
 * `damageDice` is how many dice each damage roll takes, in the order asked.
 */
function hitDefender(damageDice: readonly number[]) {
  const dice = damageDice.values();
  return (asked: BattleHole): BattleFill =>
    Match.value(asked).pipe(
      Match.discriminators("kind")({
        spatialMeleeSpellAttackProxyPosition: (hole) =>
          spatialMeleeSpellAttackProxyPositionFill({ hole }),
        targetChoice: (hole) => {
          const casterId = hole.spellTargetSpatialFactRequest?.casterId;
          return casterId === undefined
            ? spatialMeleeSpellAttackProxyTargetFill(
                hole,
                spiritualWeaponUnitId,
                attackerId,
                defenderId,
              )
            : spellTargetFill(hole, "", casterId, defenderId);
        },
        attackRoll: (hole) =>
          attackRollFill(hole, {
            total: 14,
            naturalD20: 10,
            ...(hole.rollMode === "advantage"
              ? {
                  rollMode: "advantage" as const,
                  rolledD20s: { first: 10, second: 3 },
                }
              : {}),
          }),
        savingThrowOutcome: (hole) =>
          savingThrowOutcomeFill(hole, [
            { targetId: defenderId, succeeded: false },
          ]),
        rolledDice: (hole) =>
          damageRollFillWithGroups(hole, [
            "duplicateHitInterceptionRoll" in hole
              ? [1, 1, 2]
              : Array.from({ length: dice.next().value ?? 0 }, () => DIE),
          ]),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
}

/** The watcher casts its Ray of Frost at the first window, the casting's. */
function releaseRay(
  responderId: CombatantId,
  state: BattleState,
): BattleInterruptDecision {
  const held = state.readiedSpells.get(responderId);
  return held === undefined
    ? { kind: "decline", responderId }
    : {
        kind: "resolve",
        responderId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: held.procedureRef,
          fills: [],
        },
      };
}

/** Casts a spell at the defender. Every attack hits past any duplicates. */
function cast({
  session,
  subject,
  damageDice,
  decide,
  reopen,
}: {
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly damageDice: readonly number[];
} & Pick<Parameters<typeof castThroughReactions>[0], "decide" | "reopen">) {
  const { state, ...finished } = castThroughReactions({
    session,
    subject,
    answer: hitDefender(damageDice),
    ...optionalProperty("decide", decide),
    ...optionalProperty("reopen", reopen),
  });
  const hitPoints = (at: BattleState) =>
    Number(requireCombatant(at, defenderId).hp);
  return {
    ...finished,
    damage: hitPoints(session.state) - hitPoints(state),
    state,
  };
}

test.each([
  { name: "declined", damage: SPIRITUAL_WEAPON_DAMAGE },
  {
    name: "declined, past Mirror Image's duplicates",
    duplicates: true,
    damage: SPIRITUAL_WEAPON_DAMAGE,
  },
  {
    name: "a Readied spell",
    decide: releaseRay,
    damage: DIE + SPIRITUAL_WEAPON_DAMAGE,
  },
  {
    name: "declined, saved and restored at each question",
    reopen: (pending: PendingCast) => restoredCast(savedCast(pending)),
    damage: SPIRITUAL_WEAPON_DAMAGE,
  },
])(
  "Spiritual Weapon is cast and paid for once after a Reaction to its casting: $name",
  ({ duplicates = false, decide, reopen, damage }) => {
    const session = watchedBattle({ duplicates });
    const { state, ...finished } = cast({
      session,
      subject: bonusSpellAct({ session, spellId: spiritualWeaponUnitId })
        .subject,
      damageDice: decide === undefined ? [1] : [1, 1],
      ...optionalProperty("decide", decide),
      ...optionalProperty("reopen", reopen),
    });

    expect(finished).toEqual({
      outcome: "settled",
      windows: [watcherId],
      damage,
    });
    const attacker = requireCombatant(state, attackerId);
    if (attacker.origin.kind !== "character") {
      throw new Error("Expected a character.");
    }
    expect(attacker.origin.spellcasting?.spellSlots).toEqual([
      { spellLevel: 1, count: 1, expended: 0 },
      { spellLevel: 2, count: 2, expended: 1 },
    ]);
    expect(state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(attacker.activeEffects.map((effect) => effect.kind)).toEqual([
      "spatialMeleeSpellAttackProxy",
    ]);
  },
);

test("only Scorching Ray's first ray uses up Help after a Reaction to its casting", () => {
  const session = watchedBattle({ helped: true });
  const { state, ...finished } = cast({
    session,
    subject: spellAct({ session, spellId: scorchingRayUnitId }).subject,
    damageDice: [2, 2, 2],
  });

  expect(finished).toEqual({
    outcome: "settled",
    windows: [watcherId],
    damage: 3 * 2 * DIE,
  });
  expect(state.helpAttacks).toEqual([]);
});

test("Ice Knife's hit deals its damage once after a Reaction to its casting", () => {
  const session = watchedBattle();
  const { state: _, ...finished } = cast({
    session,
    subject: spellAct({ session, spellId: iceKnifeUnitId, slotLevel: 1 })
      .subject,
    // The hit's roll, then the burst's.
    damageDice: [1, 2],
  });

  expect(finished).toEqual({
    outcome: "settled",
    windows: [watcherId],
    damage: DIE + 2 * DIE,
  });
});
