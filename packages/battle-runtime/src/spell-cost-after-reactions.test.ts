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
  requireHole,
  resolveBattleSubject,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  discoverBattleActCandidates,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { movementFeet } from "@dnd/shared/types";
import { optionalProperty } from "./optional-property.ts";
import {
  castThroughReactions,
  restoredCast,
  savedCast,
  type PendingCast,
  nobodyReacts,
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
  executeCompelledFleeMovementFill,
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
  frightened = false,
  frightenedWatcher = false,
}: {
  readonly duplicates?: boolean;
  readonly frightened?: boolean;
  readonly frightenedWatcher?: boolean;
  /** Whether the helper gives the attacker Advantage against the defender. */
  readonly helped?: boolean;
} = {}): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [
      spellRecord(mirrorImageUnitId),
      ...(frightened ? [spellRecord("fear")] : []),
    ],
    spellSlots: [
      { spellLevel: 2, count: 1 },
      ...(frightened ? [{ spellLevel: 3 as const, count: 1 }] : []),
    ],
    ...(frightened ? { targetAttack: null } : {}),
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
      preparedSpells:
        frightened || frightenedWatcher ? [spellRecord("fear")] : [],
      ...(frightened || frightenedWatcher
        ? { spellSlots: [{ spellLevel: 3 as const, count: 1 }] }
        : {}),
    }),
  });
  const flee = (state: BattleState): BattleState => {
    const act = discoverBattleActCandidates(state).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "executeCompelledFlee",
    );
    if (act === undefined) return state;
    const hole = act.initialHoles.find((hole) => hole.kind === "movement");
    if (hole === undefined) throw Error("Expected flight movement");
    return requireResolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          executeCompelledFleeMovementFill(hole, {
            distanceFeet: 25,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).state;
  };
  const pass = (state: BattleState, actorId: CombatantId): BattleState => {
    const ready = frightened && actorId === attackerId ? flee(state) : state;
    const result = endTurn({ state: ready, actorId });
    if (result.tag !== "needsHoles") return requireResolved(result).state;
    const save = requireHole(result, "savingThrowOutcome");
    return requireResolved(
      endTurn({
        state: ready,
        actorId,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: { outcomes: [], lineOfSightToSource: "withinLineOfSight" },
          },
        ],
      }),
    ).state;
  };
  const defended = duplicates
    ? requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: spellAct({ session, spellId: mirrorImageUnitId }).subject,
          fills: [],
        }),
      ).state
    : session.state;
  let watcherTurn = pass(pass(defended, defenderId), attackerId);
  if (frightened) {
    const helperTurn = pass(watcherTurn, watcherId);
    const acting = battleRuntimeSessionForTest({
      ...session,
      state: helperTurn,
    });
    const act = spellAct({ session: acting, spellId: "fear", slotLevel: 3 });
    const save = act.initialHoles.find(
      (hole) => hole.kind === "savingThrowOutcome",
    );
    if (save === undefined) throw Error("Expected Fear save");
    const fearSave = savingThrowOutcomeFill(save, [
      { targetId: attackerId, succeeded: false, withoutRoll: true },
    ]);
    const feared = requireResolved(
      resolveBattleSubject({
        state: helperTurn,
        subject: act.subject,
        fills: [
          {
            ...fearSave,
            value: {
              ...fearSave.value,
              area: {
                originAnchorId: helperId,
                affectedTargetIds: [attackerId],
              },
            },
          },
        ],
      }),
    ).state;
    watcherTurn = pass(pass(pass(feared, helperId), defenderId), attackerId);
  }
  const watched = requireResolved(
    resolveReadySpellForTest({
      state: watcherTurn,
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger: "spellCast",
    }),
  ).state;
  const afterHelper = frightenedWatcher
    ? (() => {
        const helperTurn = pass(watched, watcherId);
        const acting = battleRuntimeSessionForTest({
          ...session,
          state: helperTurn,
        });
        return castThroughReactions({
          session: acting,
          subject: spellAct({ session: acting, spellId: "fear", slotLevel: 3 })
            .subject,
          answer: (hole) => {
            if (hole.kind !== "savingThrowOutcome")
              throw Error(`Unexpected Fear question ${hole.kind}`);
            const fill = savingThrowOutcomeFill(hole, [
              { targetId: watcherId, succeeded: false, withoutRoll: true },
            ]);
            return {
              ...fill,
              value: {
                ...fill.value,
                area: {
                  originAnchorId: helperId,
                  affectedTargetIds: [watcherId],
                },
              },
            };
          },
          decide: nobodyReacts,
        }).state;
      })()
    : pass(watched, watcherId);
  const beforeFlight = pass(pass(afterHelper, helperId), defenderId);
  const attackersTurn = frightened ? flee(beforeFlight) : beforeFlight;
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
    decide,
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
  { name: "declined", decide: nobodyReacts, damage: SPIRITUAL_WEAPON_DAMAGE },
  {
    name: "declined, past Mirror Image's duplicates",
    duplicates: true,
    decide: nobodyReacts,
    damage: SPIRITUAL_WEAPON_DAMAGE,
  },
  {
    name: "a Readied spell",
    decide: releaseRay,
    damage: DIE + SPIRITUAL_WEAPON_DAMAGE,
  },
  {
    name: "declined, saved and restored at each question",
    decide: nobodyReacts,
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
      damageDice: decide === releaseRay ? [1, 1] : [1],
      decide,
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
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 0 },
      { slotPool: "spellcasting", spellLevel: 2, count: 2, expended: 1 },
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
    decide: nobodyReacts,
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
    decide: nobodyReacts,
  });

  expect(finished).toEqual({
    outcome: "settled",
    windows: [watcherId],
    damage: DIE + 2 * DIE,
  });
});

/** JSON transport of the retained graph, keeping its Map-valued runtime owners. */
function jsonRestoredCast(pending: PendingCast): PendingCast {
  const encoded = JSON.stringify(savedCast(pending), (_key, value: unknown) =>
    value instanceof Map ? { testMapEntries: [...value] } : value,
  );
  const decoded: ReturnType<typeof savedCast> = JSON.parse(
    encoded,
    (_key, value: unknown) =>
      typeof value === "object" &&
      value !== null &&
      "testMapEntries" in value &&
      Array.isArray(value.testMapEntries)
        ? new Map(value.testMapEntries)
        : value,
  );
  return restoredCast(decoded);
}

test.each([
  { hasSightLine: true, frightenedRoller: "parent" },
  { hasSightLine: false, frightenedRoller: "parent" },
  { hasSightLine: true, frightenedRoller: "watcher" },
  { hasSightLine: false, frightenedRoller: "watcher" },
] as const)(
  "a Frightened spell caster keeps its qualified roll after a casting Reaction and JSON restore: $frightenedRoller sight=$hasSightLine",
  ({ hasSightLine, frightenedRoller }) => {
    const session = watchedBattle({
      frightened: frightenedRoller === "parent",
      frightenedWatcher: frightenedRoller === "watcher",
    });
    const asked: string[] = [];
    const modes: string[] = [];
    const ordinaryAnswer = hitDefender([1, 1]);
    const { state, ...finished } = castThroughReactions({
      session,
      subject: bonusSpellAct({ session, spellId: spiritualWeaponUnitId })
        .subject,
      decide: releaseRay,
      reopen: jsonRestoredCast,
      answer: (hole) => {
        asked.push(hole.kind);
        if (hole.kind === "frightenedSourceSight") {
          expect(hole.rollerId).toBe(
            frightenedRoller === "parent" ? attackerId : watcherId,
          );
          return {
            kind: "frightenedSourceSight",
            holeId: hole.holeId,
            value: {
              sourceFacts: hole.sourceIds.map((sourceId) => ({
                sourceId,
                spatial: {
                  distanceFeet: movementFeet(30),
                  cover: "none",
                  illumination: "brightLight",
                  hasSightLine,
                },
              })),
            },
          };
        }
        if (hole.kind === "attackRoll") {
          modes.push(hole.rollMode ?? "normal");
          if (hole.rollMode === "disadvantage")
            return attackRollFill(hole, {
              total: 14,
              naturalD20: 10,
              rollMode: "disadvantage",
              rolledD20s: { first: 10, second: 15 },
            });
        }
        return ordinaryAnswer(hole);
      },
    });
    expect(finished).toEqual({ outcome: "settled", windows: [watcherId] });
    expect(
      asked.filter((kind) => kind === "frightenedSourceSight"),
    ).toHaveLength(1);
    expect(modes).toEqual(
      frightenedRoller === "parent"
        ? ["normal", hasSightLine ? "disadvantage" : "normal"]
        : [hasSightLine ? "disadvantage" : "normal", "normal"],
    );
    expect(
      asked.indexOf("frightenedSourceSight") > asked.indexOf("attackRoll"),
    ).toBe(frightenedRoller === "parent");
    const attacker = requireCombatant(state, attackerId);
    if (attacker.origin.kind !== "character") throw Error("Expected caster.");
    expect(
      attacker.origin.spellcasting?.spellSlots.find(
        (slot) => slot.spellLevel === 2,
      )?.expended,
    ).toBe(1);
    expect(state.currentTurnResources.currentHasBonusAction).toBe(false);
  },
);
