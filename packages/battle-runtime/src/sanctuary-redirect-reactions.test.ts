// Sanctuary can move an attack or a damaging spell to a new target. The answers
// given before the move arrive again with each new one, also after a Reaction
// window, and what the cast recorded there has the target already moved.
import { Match } from "effect";
import { describe, expect, test } from "vitest";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  endTurn,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  spellTargetAllocationFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { optionalProperty } from "./optional-property.ts";
import {
  castThroughReactions,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  chromaticOrbUnitId,
  fireBoltUnitId,
  iceKnifeUnitId,
  magicMissileUnitId,
  rayOfFrostUnitId,
  scorchingRayUnitId,
  spellCasterId as wardedId,
  spellTargetId as attackerId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The new target of each attack or spell. */
const replacementId = combatantId("sanctuary-redirect-replacement");
/** Holds a Ray of Frost, if the test gives it a trigger. */
const watcherId = combatantId("sanctuary-redirect-watcher");

const SACRED_FLAME = "sacred_flame";

type Ward = {
  readonly casterId: typeof wardedId | typeof replacementId;
  readonly targetId: CombatantId;
};
const OWN_WARD: Ward = { casterId: wardedId, targetId: wardedId };

/** The attacker's second turn, with the wards up. */
function wardedBattle({
  wards = [OWN_WARD],
  shield = true,
  watchedTrigger,
}: {
  readonly wards?: readonly Ward[];
  /** Whether the replacement has Shield. */
  readonly shield?: boolean;
  readonly watchedTrigger?: BattleReadiedSpellTrigger;
} = {}): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord("sanctuary")],
    targetAttack: zeroAbilityWeaponAttack("weapon_club"),
    targetSpellcasting: wizardSpellcasting({
      cantrips: [fireBoltUnitId, SACRED_FLAME].map(spellRecord),
      preparedSpells: [
        spiritualWeaponUnitId,
        scorchingRayUnitId,
        chromaticOrbUnitId,
        iceKnifeUnitId,
        magicMissileUnitId,
      ].map(spellRecord),
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    }),
    extraTargetIds: [replacementId, watcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: ["sanctuary", ...(shield ? ["shield"] : [])].map(
        spellRecord,
      ),
      spellSlots: [{ spellLevel: 1, count: 2 }],
    }),
  });
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  const ward = (state: BattleState, actorId: CombatantId) => {
    const cast = wards.find(({ casterId }) => casterId === actorId);
    if (cast === undefined) return state;
    const { subject, initialHoles } = bonusSpellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: "sanctuary",
    });
    return requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          spellTargetListFillForTest(
            requireHole(initialHoles, "spellTargetList"),
            actorId,
            cast.targetId,
          ),
        ],
      }),
    ).state;
  };
  const watch = (state: BattleState) =>
    watchedTrigger === undefined
      ? state
      : requireResolved(
          resolveReadySpellForTest({
            state,
            actorId: watcherId,
            procedureRef: requireCharacterSpellProcedureRefForTest(
              session,
              watcherId,
              cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
            ),
            trigger: watchedTrigger,
          }),
        ).state;
  const afterAttacker = pass(
    pass(ward(session.state, wardedId), wardedId),
    attackerId,
  );
  const afterReplacement = pass(
    ward(afterAttacker, replacementId),
    replacementId,
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: pass(pass(watch(afterReplacement), watcherId), wardedId),
  });
}

type TargetHole = Extract<
  BattleHole,
  { readonly kind: "targetChoice" | "spellTargetAllocation" }
>;

/** `alsoAtReplacement` is how many of an allocation's parts go there first. */
function aim(hole: TargetHole, targetId: CombatantId, alsoAtReplacement = 0) {
  if (hole.kind === "spellTargetAllocation") {
    return spellTargetAllocationFill(
      hole,
      [
        { targetId: replacementId, count: alsoAtReplacement },
        { targetId, count: hole.allocationCount - alsoAtReplacement },
      ].filter(({ count }) => count > 0),
      attackerId,
    );
  }
  if (hole.attack !== undefined) {
    return attackTargetFill(hole, attackerId, targetId);
  }
  return hole.spellTargetSpatialFactRequest === undefined
    ? spatialMeleeSpellAttackProxyTargetFill(
        hole,
        spiritualWeaponUnitId,
        attackerId,
        targetId,
      )
    : spellTargetFill(hole, "", attackerId, targetId);
}

/**
 * Aims everything at the warded creature, and moves it to the replacement when
 * Sanctuary asks. The replacement's own ward, if it has one, lets it through.
 * Each attack hits, and a save against the spell fails.
 */
function redirected(
  damageDice: readonly (readonly number[])[],
  alsoAtReplacement: number,
) {
  const dice = damageDice.values();
  let latestAim: TargetHole | undefined;
  return (asked: BattleHole): BattleFill =>
    Match.value(asked).pipe(
      Match.discriminators("kind")({
        spatialMeleeSpellAttackProxyPosition: (hole) =>
          spatialMeleeSpellAttackProxyPositionFill({ hole }),
        damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
        targetChoice: (hole) => {
          latestAim = hole;
          return aim(hole, wardedId);
        },
        spellTargetAllocation: (hole) => {
          latestAim = hole;
          return aim(hole, wardedId, alsoAtReplacement);
        },
        targetingSaveInterdictionOutcome: (hole) => {
          if (latestAim === undefined) throw new Error("Expected a target.");
          return {
            kind: "targetingSaveInterdictionOutcome" as const,
            holeId: hole.holeId,
            value:
              hole.wardedCombatantId === replacementId
                ? { succeeded: true, withoutRoll: true as const }
                : {
                    succeeded: false,
                    withoutRoll: true as const,
                    failedOutcome: {
                      kind: "newTarget" as const,
                      targetId: replacementId,
                      replacementTargetKind: hole.replacementTargetKind,
                      spatialFacts:
                        aim(latestAim, replacementId).spatialFacts ?? [],
                    },
                  },
          };
        },
        attackRoll: (hole) =>
          attackRollFill(hole, { total: 14, naturalD20: 10 }),
        savingThrowOutcome: (hole) => {
          const fill = savingThrowOutcomeFill(hole, [
            { targetId: replacementId, succeeded: false },
          ]);
          // Ice Knife bursts from the creature it was thrown at.
          return "area" in fill.value && fill.value.area !== undefined
            ? {
                ...fill,
                value: {
                  ...fill.value,
                  area: { ...fill.value.area, originAnchorId: replacementId },
                },
              }
            : fill;
        },
        rolledDice: (hole) =>
          damageRollFillWithGroups(hole, [dice.next().value ?? []]),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
}

function clubAttack(session: BattleRuntimeSession): BattleSubject {
  const attack = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (attack === undefined) throw new Error("Expected the Club attack.");
  return attack.subject;
}

const spell =
  (spellId: string, slotLevel?: number) =>
  (session: BattleRuntimeSession): BattleSubject =>
    spellAct({
      session,
      spellId,
      ...optionalProperty("slotLevel", slotLevel),
    }).subject;

const spiritualWeapon = (session: BattleRuntimeSession): BattleSubject =>
  bonusSpellAct({ session, spellId: spiritualWeaponUnitId }).subject;

function redirect({
  session,
  subject,
  damageDice,
  alsoAtReplacement = 0,
}: {
  readonly session: BattleRuntimeSession;
  readonly subject: (session: BattleRuntimeSession) => BattleSubject;
  readonly damageDice: readonly (readonly number[])[];
  readonly alsoAtReplacement?: number;
}) {
  const { state, ...finished } = castThroughReactions({
    session,
    subject: subject(session),
    answer: redirected(damageDice, alsoAtReplacement),
    decide: nobodyReacts,
  });
  const damageTo = (id: CombatantId) =>
    Number(requireCombatant(session.state, id).hp) -
    Number(requireCombatant(state, id).hp);
  return {
    ...finished,
    damage: {
      warded: damageTo(wardedId),
      replacement: damageTo(replacementId),
    },
  };
}

const RAYS = [
  [1, 1],
  [1, 1],
  [1, 1],
];

describe("an attack or spell that Sanctuary moves to a new target", () => {
  test.each([
    { name: "a Club", subject: clubAttack, damageDice: [[2]], damage: 2 },
    {
      name: "Fire Bolt",
      subject: spell(fireBoltUnitId),
      damageDice: [[2]],
      damage: 2,
    },
    {
      name: "Spiritual Weapon",
      subject: spiritualWeapon,
      damageDice: [[2]],
      damage: 5,
    },
    {
      name: "Ice Knife",
      subject: spell(iceKnifeUnitId, 1),
      damageDice: [[2], [1, 1]],
      damage: 4,
    },
    {
      name: "Chromatic Orb",
      subject: spell(chromaticOrbUnitId, 1),
      damageDice: [[1, 2, 3]],
      damage: 6,
    },
    {
      name: "Magic Missile",
      subject: spell(magicMissileUnitId, 1),
      damageDice: [[1, 1, 1]],
      // Each dart adds 1.
      damage: 6,
    },
  ])(
    "goes on after the new target declines Shield: $name",
    ({ subject, damageDice, damage }) => {
      expect(
        redirect({ session: wardedBattle(), subject, damageDice }),
      ).toEqual({
        outcome: "settled",
        windows: [replacementId],
        damage: { warded: 0, replacement: damage },
      });
    },
  );

  test("goes on after a declined Reaction to its casting", () => {
    expect(
      redirect({
        session: wardedBattle({ shield: false, watchedTrigger: "spellCast" }),
        subject: spell(chromaticOrbUnitId, 1),
        damageDice: [[1, 2, 3]],
      }),
    ).toEqual({
      outcome: "settled",
      windows: [watcherId],
      damage: { warded: 0, replacement: 6 },
    });
  });

  test("goes on after a declined Reaction to the failed save against it", () => {
    expect(
      redirect({
        session: wardedBattle({ watchedTrigger: "saveFailed" }),
        subject: spell(SACRED_FLAME),
        damageDice: [[2]],
      }),
    ).toEqual({
      outcome: "settled",
      windows: [watcherId],
      damage: { warded: 0, replacement: 2 },
    });
  });

  test("moves each of Scorching Ray's rays, with a Reaction to each hit", () => {
    expect(
      redirect({
        session: wardedBattle(),
        subject: spell(scorchingRayUnitId),
        damageDice: RAYS,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [replacementId, replacementId, replacementId],
      damage: { warded: 0, replacement: 6 },
    });
  });

  test("asks once for the save against a new target that has a ward too", () => {
    expect(
      redirect({
        session: wardedBattle({
          wards: [
            OWN_WARD,
            { casterId: replacementId, targetId: replacementId },
          ],
        }),
        subject: spell(fireBoltUnitId),
        damageDice: [[2]],
      }),
    ).toEqual({
      outcome: "settled",
      windows: [replacementId],
      damage: { warded: 0, replacement: 2 },
    });
  });

  test("moves only the warded creature's darts when Magic Missile is also aimed at the ward's caster", () => {
    const session = wardedBattle({
      wards: [{ casterId: replacementId, targetId: wardedId }],
    });

    expect(
      redirect({
        session,
        subject: spell(magicMissileUnitId, 1),
        damageDice: [[1, 1, 1]],
        alsoAtReplacement: 1,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [replacementId],
      damage: { warded: 0, replacement: 6 },
    });
  });
});

import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { interruptDecisionFill } from "./battle-runtime.test-support.ts";
test("incremental transaction refuses a different target-answer kind", () => {
  const session = wardedBattle();
  const subject = clubAttack(session);
  const answer = redirected([[2]], 0);
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  let target: Extract<BattleFill, { kind: "targetChoice" }> | undefined;
  let ward: BattleFill | undefined;
  let declined = false;
  let injected = false;
  for (let n = 0; n < 20 && latest.tag === "needsHoles"; n++) {
    const frontier = latest.resolution.envelope.frontier;
    const pending = {
      session: latest.resolution.session,
      transaction: latest.transaction,
    };
    if (frontier.kind === "interruptDecision") {
      const responderId = frontier.decisionHole.eligibleResponders[0];
      if (!responderId) throw Error("no responder");
      latest = settleBattleRuntimeTransaction({
        ...pending,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId,
          }),
        },
      });
      declined = true;
    } else {
      const fill = answer(frontier.holes[0]);
      if (fill.kind === "targetChoice") target = fill;
      if (fill.kind === "targetingSaveInterdictionOutcome") ward = fill;
      let fills: readonly BattleFill[] = [fill];
      if (declined && target && ward && !injected) {
        fills = [
          {
            kind: "spellTargetAllocation",
            holeId: target.holeId,
            value: { allocations: [{ targetId: target.value, count: 1 }] },
            spatialFacts: [],
          },
          ward,
          fill,
        ];
        injected = true;
      }
      latest = settleBattleRuntimeTransaction({
        ...pending,
        operation: {
          kind: "ordinarySubject",
          subject: frontier.replaySubject,
          fills,
        },
      });
    }
  }
  expect(injected).toBe(true);
  expect(latest.tag).toBe("invalid");
});
test("low-level cumulative replay refuses a different target-answer kind", () => {
  const session = wardedBattle();
  const subject = clubAttack(session);
  const answer = redirected([[2]], 0);
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  const accepted: BattleFill[] = [];
  let directResult: ReturnType<typeof resolveBattleSubject> | undefined;
  let target: Extract<BattleFill, { kind: "targetChoice" }> | undefined;
  let ward: BattleFill | undefined;
  let declined = false;
  let injected = false;
  for (let n = 0; n < 20 && latest.tag === "needsHoles"; n++) {
    const frontier = latest.resolution.envelope.frontier;
    const pending = {
      session: latest.resolution.session,
      transaction: latest.transaction,
    };
    if (frontier.kind === "interruptDecision") {
      const responderId = frontier.decisionHole.eligibleResponders[0];
      if (!responderId) throw Error("no responder");
      latest = settleBattleRuntimeTransaction({
        ...pending,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId,
          }),
        },
      });
      declined = true;
    } else {
      const fill = answer(frontier.holes[0]);
      if (fill.kind === "targetChoice") target = fill;
      if (fill.kind === "targetingSaveInterdictionOutcome") ward = fill;
      let fills: readonly BattleFill[] = [fill];
      if (declined && target && ward && !injected) {
        const wrong: BattleFill = {
          kind: "spellTargetAllocation",
          holeId: target.holeId,
          value: { allocations: [{ targetId: target.value, count: 1 }] },
          spatialFacts: [],
        };
        fills = [...accepted.map((f) => (f === target ? wrong : f)), fill];
        injected = true;
        const valid = resolveBattleSubject({
          state: pending.session.state,
          subject: frontier.replaySubject,
          fills: [...accepted, fill],
        });
        expect(valid.tag).toBe("resolved");
        directResult = resolveBattleSubject({
          state: pending.session.state,
          subject: frontier.replaySubject,
          fills,
        });
        break;
      }
      accepted.push(fill);
      latest = settleBattleRuntimeTransaction({
        ...pending,
        operation: {
          kind: "ordinarySubject",
          subject: frontier.replaySubject,
          fills,
        },
      });
    }
  }
  expect(injected).toBe(true);
  expect(directResult?.tag).toBe("invalid");
});
