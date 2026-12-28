// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Stirge "Proboscis", Cloaker
// "Attach" and Darkmantle "Crush"; rules-glossary.md, "Suffocation [Hazard]".
// The readings of them are in ASSUMPTIONS.md A154.
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import { battleAfterCreatureDies } from "./battle-reducer/damage-apply.ts";
import { damageTakenByTarget } from "./battle-reducer/damage-helpers.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
} from "./battle-runtime.test-support.ts";
import {
  BattleFillSchema,
  combatantId,
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  afterMultiattack,
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  combatantHasCondition,
  concentrates,
  concentrating,
  HIT_WITH_ADVANTAGE,
  hpLost,
  MISS,
  monster,
  offeredActsRoundTrip,
  pendingHolesRoundTrip,
  rolledAttack,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";
import { normalizeBattleMonsterHolds } from "./battle-reducer/monster-holds.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";
import {
  abilityCheckFill,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  orcRelentlessEnduranceUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";
import {
  castDeathWard,
  damageProtections,
  deathWardClericSeed,
} from "./death-ward.test-support.ts";

const PROBOSCIS = "Proboscis";
const ATTACH = "Attach";
const TAIL = "Tail";
const CRUSH = "Crush";
type Attacker = "stirge" | "cloaker" | "darkmantle";
const ATTACK = {
  stirge: PROBOSCIS,
  cloaker: ATTACH,
  darkmantle: CRUSH,
} as const satisfies Record<Attacker, string>;
const helperId = combatantId("helper");
const DETACH_DC = { cloaker: 14, darkmantle: 13 } as const;

/** The monster, then the fighter it attacks, then another fighter. */
const battle = (
  attacker: Attacker,
  target:
    | {
        readonly seed: Partial<Parameters<typeof characterSeed>[0]>;
        readonly character?: typeof characterSeed;
      }
    | { readonly monster: string } = { seed: {} },
): BattleState =>
  startBattleRight({
    battleId: battleId("battle-attach"),
    combatants: [
      monster(attacker, goblinId, 20),
      "monster" in target
        ? monster(target.monster, fighterId, 10)
        : (target.character ?? characterSeed)({
            initiative: 10,
            currentHp: 200,
            maxHp: 200,
            ...target.seed,
          }),
      characterSeed({
        combatantId: helperId,
        displayName: "Helper",
        initiative: 5,
        currentHp: 200,
        maxHp: 200,
      }),
    ],
  });

const attached = (
  attacker: Attacker,
  roll?: Parameters<typeof battleAfterAttack>[0]["roll"],
  state: BattleState = battle(attacker),
): BattleState =>
  battleAfterAttack({
    state,
    attackName: ATTACK[attacker],
    ...(roll === undefined ? {} : { roll }),
  });

const attachments = (state: BattleState, creatureId: CombatantId = fighterId) =>
  (state.combatants.get(creatureId)?.activeEffects ?? []).flatMap((effect) =>
    effect.kind === "attachedMonster" ? [effect] : [],
  );

const isAttached = (state: BattleState) => attachments(state).length > 0;

test.each([
  ["the creature it is on", fighterId, false],
  ["the monster", goblinId, false],
  ["another creature", helperId, true],
] as const)(
  "a barrier that appears around %s ends an attachment across it",
  (_, enclosedId, stays) => {
    const enclosed = withEnclosingBarrier(attached("stirge"), enclosedId);
    expect(isAttached(normalizeBattleMonsterHolds(enclosed))).toBe(stays);
  },
);

const exhaustion = (state: BattleState) =>
  requireCombatant(state, fighterId).exhaustionLevel;

const afterTurnOf = (
  state: BattleState,
  actorId: CombatantId,
  fills: readonly BattleFill[] = [],
): BattleState => requireResolved(endTurn({ state, actorId, fills })).state;

/** The start of the monster's next turn, with the damage it does then. */
const monstersNextTurn = (state: BattleState): BattleState =>
  afterTurnOf(afterTurnOf(afterTurnOf(state, goblinId), fighterId), helperId);

type Way = "detachCreature" | "detachFromCreature" | "endAttachment";

const offers = (state: BattleState, way: Way) =>
  discoverBattleActCandidates(state).filter(
    ({ subject }) =>
      (subject.tag === "action" && subject.action === way) ||
      (subject.tag === "runtimeCommand" && subject.command === way),
  );

const offer = (state: BattleState, way: Way) => {
  const [act] = offers(state, way);
  if (act === undefined) throw new Error(`Expected ${way}.`);
  return act;
};

const taken = (
  state: BattleState,
  way: Way,
  fills: readonly BattleFill[] = [],
): BattleResolutionResult =>
  resolveBattleSubject({ state, subject: offer(state, way).subject, fills });

const detacherInReach = (actorId: CombatantId) => ({
  kind: "monsterDetacherWithin5Feet" as const,
  actorId,
  targetId: goblinId,
});

/** Detaching with a check of this total, by another creature if in reach. */
const detachedWithCheck = (
  state: BattleState,
  total: number,
  facts?: readonly ReturnType<typeof detacherInReach>[],
) =>
  taken(state, "detachCreature", [
    abilityCheckFill(
      requireHole(taken(state, "detachCreature"), "abilityCheck"),
      total,
      facts,
    ),
  ]);

const targetsOf = (state: BattleState, attackName: string) => {
  const hole = attackTargetHole(state, attackName);
  return hole.kind === "targetChoice" ? hole.choices : [];
};

const attacksOffered = (state: BattleState) =>
  discoverBattleActCandidates(state).flatMap(({ subject }) =>
    subject.tag === "action" && subject.action === "attack"
      ? [subject.procedureRef]
      : [],
  );

describe("battle runtime: a hit that attaches the monster", () => {
  test.each([
    ["stirge", 6],
    ["cloaker", 13],
    ["darkmantle", 6],
  ] as const)("the %s's attack attaches it", (attacker, damage) => {
    const state = battle(attacker);
    const hit = attached(attacker);

    expect(hpLost(state, hit)).toBe(damage);
    expect(attachments(hit)).toMatchObject([
      {
        sourceCombatantId: goblinId,
        sourceProcedureRef: attackSubject(state, ATTACK[attacker]).procedureRef,
        expiresAt: { kind: "untilDetached" },
      },
    ]);
    expect(snapshotRoundTrip(hit)).toEqual(snapshotBattle(hit));
  });

  test.each(["stirge", "cloaker", "darkmantle"] as const)(
    "a %s's miss doesn't",
    (attacker) => {
      expect(isAttached(attached(attacker, MISS))).toBe(false);
    },
  );

  test("the cloaker attaches only to a Large or smaller creature", () => {
    const attachedTo = (target: string) =>
      isAttached(
        attached("cloaker", undefined, battle("cloaker", { monster: target })),
      );

    expect(attachedTo("ogre")).toBe(true);
    expect(attachedTo("hill_giant")).toBe(false);
  });

  test("an Opportunity Attack and a readied attack attach it too", () => {
    const state = afterTurnOf(battle("stirge"), goblinId);

    expect(isAttached(battleAfterOpportunityAttack(state, PROBOSCIS))).toBe(
      true,
    );
    expect(isAttached(battleAfterReadiedAttack(state, PROBOSCIS))).toBe(true);
  });

  test("it can't attach to an object", () => {
    expect(
      attackTargetHole(battle("stirge"), PROBOSCIS).attack?.acceptsObjectTarget,
    ).not.toBe(true);
  });
});

describe("battle runtime: what an attached monster can do", () => {
  test("a stirge can't make its Proboscis attack again", () => {
    const state = battle("stirge");
    const hit = attached("stirge");
    const { procedureRef } = attackSubject(state, PROBOSCIS);
    const next = drained(hit, [2, 3]);

    expect(attacksOffered(state)).toContain(procedureRef);
    expect(attacksOffered(next)).not.toContain(procedureRef);
  });

  test("a cloaker attaches to no one else, but its Tail hits anyone", () => {
    const hit = monstersNextTurn(attached("cloaker"));

    expect(targetsOf(hit, ATTACH)).toEqual([fighterId]);
    expect(targetsOf(hit, TAIL)).toEqual(
      expect.arrayContaining([fighterId, helperId]),
    );
  });

  test("its Multiattack goes on after it has attached", () => {
    const state = battle("cloaker");
    const first = battleAfterAttack({
      state: afterMultiattack(state),
      attackName: ATTACH,
    });
    // Blinded, the target gives it Advantage.
    const second = battleAfterAttack({
      state: first,
      attackName: TAIL,
      roll: HIT_WITH_ADVANTAGE,
    });

    expect(isAttached(second)).toBe(true);
    expect(hpLost(first, second)).toBeGreaterThan(0);
    expect(offers(first, "detachFromCreature")).toHaveLength(1);
  });

  test("a darkmantle attacks only its target, with Advantage", () => {
    const hit = monstersNextTurn(attached("darkmantle"));
    const { result } = rolledAttack({
      state: hit,
      attackName: CRUSH,
      roll: HIT_WITH_ADVANTAGE,
    });

    expect(targetsOf(hit, CRUSH)).toEqual([fighterId]);
    expect(result.tag).toBe("needsHoles");
    expect(attachments(hit)[0]?.covering).toBeUndefined();
    const again = attached("darkmantle", HIT_WITH_ADVANTAGE, hit);
    expect(attachments(again)).toHaveLength(1);
    expect(attachments(again)[0]?.covering).toEqual({
      condition: "blinded",
      exhaustionLevelsGained: 0,
    });
  });

  test("a darkmantle can't grapple or shove anyone else either", () => {
    const hit = monstersNextTurn(attached("darkmantle"));
    const targetsBy = (state: BattleState, action: "grapple" | "shove") =>
      discoverBattleActCandidates(state).flatMap(({ subject, initialHoles }) =>
        subject.tag === "action" && subject.action === action
          ? initialHoles.flatMap((hole) =>
              hole.kind === "targetChoice" ? hole.choices : [],
            )
          : [],
      );

    for (const action of ["grapple", "shove"] as const) {
      expect(targetsBy(battle("darkmantle"), action)).toContain(helperId);
      expect(targetsBy(hit, action)).toEqual([fighterId]);
    }
  });

  test("it can't move until it is off", () => {
    for (const attacker of ["stirge", "cloaker", "darkmantle"] as const) {
      const state = battle(attacker);
      const canMove = (at: BattleState) =>
        discoverBattleActCandidates(at).some(
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === "move",
        );

      expect(canMove(state)).toBe(true);
      expect(canMove(attached(attacker))).toBe(false);
      expect(
        canMove(
          requireResolved(taken(attached(attacker), "detachFromCreature"))
            .state,
        ),
      ).toBe(true);
    }
  });

  test("a darkmantle's Speed is 0 while it is attached", () => {
    const speed = (state: BattleState) =>
      Number(effectiveWalkSpeed(state, requireCombatant(state, goblinId)));

    expect(speed(battle("darkmantle"))).toBe(10);
    expect(speed(attached("darkmantle"))).toBe(0);
    expect(speed(attached("cloaker"))).toBe(speed(battle("cloaker")));
  });
});

/** The stirge's next turn, with the 2d4 it drains rolled. */
const drained = (
  state: BattleState,
  dice: readonly [number, number],
): BattleState => {
  const before = afterTurnOf(afterTurnOf(state, goblinId), fighterId);
  const asked = endTurn({ state: before, actorId: helperId });
  return afterTurnOf(before, helperId, [
    damageRollFillWithGroups(requireHole(asked, "rolledDice"), [dice]),
  ]);
};

describe("battle runtime: a stirge's drain", () => {
  test("its target takes 2d4 Necrotic damage as the stirge's turn starts", () => {
    const hit = attached("stirge");
    const before = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);
    const pending = requireNeedsHoles(
      endTurn({ state: before, actorId: helperId }),
    );
    const asked = requireHole(pending, "rolledDice");

    expect(asked).toMatchObject({
      spellTurnStartDamage: {
        targetId: fighterId,
        sourceCombatantId: goblinId,
        trigger: { kind: "attachedMonster" },
        damage: { expr: { dice: 2, dieSize: 4 }, damageType: "necrotic" },
      },
    });
    expect(pendingHolesRoundTrip(pending)).toEqual([asked]);
    expect(hpLost(hit, before)).toBe(0);
    expect(hpLost(hit, drained(hit, [2, 3]))).toBe(5);
    expect(hpLost(hit, drained(drained(hit, [2, 3]), [4, 4]))).toBe(13);
  });

  test("a Concentration saving throw follows it", () => {
    const hit = concentrating(attached("stirge"), PROBOSCIS);
    const before = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);
    const drain = damageRollFillWithGroups(
      requireHole(endTurn({ state: before, actorId: helperId }), "rolledDice"),
      [[2, 3]],
    );
    const save = requireHole(
      endTurn({ state: before, actorId: helperId, fills: [drain] }),
      "concentrationSavingThrow",
    );

    for (const succeeded of [true, false]) {
      const after = afterTurnOf(before, helperId, [
        drain,
        concentrationSavingThrowFill(save, succeeded),
      ]);
      expect(concentrates(after)).toBe(succeeded);
    }
  });

  test("a stirge that is off drains nothing", () => {
    const off = requireResolved(
      taken(attached("stirge"), "endAttachment"),
    ).state;

    expect(hpLost(off, monstersNextTurn(off))).toBe(0);
  });
});

/** The fighter's Longsword hit on the monster, up to its damage roll. */
const struck = (state: BattleState, extra: readonly BattleFill[] = []) => {
  const subject = fighterAttackSubject(state);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireHole(resolve([]), "targetChoice"),
    fighterId,
    goblinId,
  );
  const asked = requireHole(resolve([target]), "attackRoll");
  const roll = attackRollFill(asked, {
    total: 25,
    naturalD20: 15,
    ...(asked.kind === "attackRoll" && asked.rollMode === "disadvantage"
      ? { rollMode: "disadvantage" as const }
      : {}),
  });
  const damage = damageRollFillWithGroups(
    requireHole(resolve([target, roll]), "rolledDice"),
    [[6]],
  );
  return resolve([target, roll, damage, ...extra]);
};

const monsterHpLost = (before: BattleState, after: BattleState) =>
  Number(before.combatants.get(goblinId)?.hp) -
  Number(after.combatants.get(goblinId)?.hp);

describe("battle runtime: a cloaker on its target", () => {
  test("the target is Blinded until the cloaker is off", () => {
    const hit = attached("cloaker");
    const off = requireResolved(taken(hit, "detachFromCreature")).state;

    expect(combatantHasCondition(hit, "blinded")).toBe(true);
    expect(combatantHasCondition(off, "blinded")).toBe(false);
    expect(
      combatantHasCondition(
        attached(
          "cloaker",
          undefined,
          withImmunityTo(battle("cloaker"), ATTACH, "blinded"),
        ),
        "blinded",
      ),
    ).toBe(false);
  });

  test("it halves the damage it takes, and the target takes the same", () => {
    const free = afterTurnOf(battle("cloaker"), goblinId);
    const full = monsterHpLost(free, requireResolved(struck(free)).state);
    const turn = afterTurnOf(attached("cloaker"), goblinId);
    const after = requireResolved(struck(turn)).state;

    expect(full % 2).toBe(1);
    expect(monsterHpLost(turn, after)).toBe(Math.floor(full / 2));
    expect(hpLost(turn, after)).toBe(Math.floor(full / 2));
    expect(isAttached(after)).toBe(true);
  });

  test("it halves damage of two types once, not each type", () => {
    const turn = afterTurnOf(attached("cloaker"), goblinId);

    expect(
      damageTakenByTarget(
        turn,
        requireCombatant(turn, goblinId),
        new Map([
          ["slashing", 7],
          ["radiant", 5],
        ]),
      ),
    ).toEqual({ damageAmount: 6, damageTypes: ["slashing", "radiant"] });
  });

  test("the target's own Resistance doesn't lower what it takes", () => {
    const turn = afterTurnOf(attached("cloaker"), goblinId);
    const resistant = battleStateWithAllocatedEffectForTest({
      state: turn,
      ownerId: fighterId,
      effect: {
        kind: "damageResistance",
        damageType: "slashing",
        sourceProcedureRef: attackSubject(battle("cloaker"), ATTACH)
          .procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });

    expect(hpLost(resistant, requireResolved(struck(resistant)).state)).toBe(
      hpLost(turn, requireResolved(struck(turn)).state),
    );
  });

  test("whoever warded the target takes the shared damage too", () => {
    const turn = afterTurnOf(attached("cloaker"), goblinId);
    const warded = battleStateWithAllocatedEffectForTest({
      state: turn,
      ownerId: fighterId,
      effect: {
        kind: "linkedDefenseResistanceDamageShare",
        sourceProcedureRef: attackSubject(battle("cloaker"), ATTACH)
          .procedureRef,
        sourceCombatantId: helperId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });
    const after = requireResolved(struck(warded)).state;
    const helpersHp = (state: BattleState) =>
      Number(requireCombatant(state, helperId).hp);

    expect(hpLost(warded, after)).toBeGreaterThan(0);
    expect(helpersHp(warded) - helpersHp(after)).toBe(hpLost(warded, after));
  });

  test("the shared damage risks the target's Concentration", () => {
    const turn = afterTurnOf(
      concentrating(attached("cloaker"), ATTACH),
      goblinId,
    );
    const save = requireHole(struck(turn), "concentrationSavingThrow");

    for (const succeeded of [true, false]) {
      expect(
        concentrates(
          requireResolved(
            struck(turn, [concentrationSavingThrowFill(save, succeeded)]),
          ).state,
        ),
      ).toBe(succeeded);
    }
  });

  test("a blow that would drop its target offers Relentless Endurance", () => {
    const orc = { unit: unitLibrary.requireUnit(orcRelentlessEnduranceUnitId) };
    const hit = attached(
      "cloaker",
      undefined,
      battle("cloaker", {
        seed: {
          currentHp: 15,
          resources: [orc],
          characterUnitRefs: [
            {
              ...orc,
              supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
            },
          ],
        },
      }),
    );
    const turn = afterTurnOf(hit, goblinId);
    const asked = requireHole(struck(turn), "attackDamageDisposition");
    if (asked.kind !== "attackDamageDisposition") return failNoEffect();
    const after = asked.choices.map((choice) => {
      const { state } = requireResolved(
        struck(turn, [attackDamageDispositionFill(asked, choice)]),
      );
      return [choice.kind, requireCombatant(state, fighterId).hp];
    });

    expect(asked.targetId).toBe(fighterId);
    expect(pendingHolesRoundTrip(struck(turn))).toEqual([asked]);
    expect(after).toEqual([
      ["ordinaryDamage", 0],
      ["zeroHitPointReplacement", 1],
    ]);
  });

  test("a blow lands in full once its target is dead", () => {
    const free = afterTurnOf(battle("cloaker"), goblinId);
    const full = monsterHpLost(free, requireResolved(struck(free)).state);
    const turn = afterTurnOf(attached("cloaker"), goblinId);
    const cloaker = requireCombatant(turn, goblinId);
    const target = requireCombatant(turn, fighterId);
    const taken = (state: BattleState) =>
      damageTakenByTarget(state, cloaker, new Map([["slashing", full]]))
        .damageAmount;

    expect(taken(turn)).toBe(Math.floor(full / 2));
    expect(taken(battleAfterCreatureDies(turn, target))).toBe(full);
  });

  test("the blow that kills it still hurts the target, then it is off", () => {
    const free = afterTurnOf(battle("cloaker"), goblinId);
    const full = monsterHpLost(free, requireResolved(struck(free)).state);
    const turn = afterTurnOf(attached("cloaker"), goblinId);
    const cloaker = requireCombatant(turn, goblinId);
    const nearlyDead: BattleState = {
      ...turn,
      combatants: new Map(turn.combatants).set(goblinId, {
        ...cloaker,
        hp: Hp(1),
        positiveHpUnconscious: null,
      }),
    };
    const killed = attackDamageDispositionFill(
      requireHole(struck(nearlyDead), "attackDamageDisposition"),
      { kind: "ordinaryDamage" },
    );
    const after = requireResolved(struck(nearlyDead, [killed])).state;

    expect(hpLost(nearlyDead, after)).toBe(Math.floor(full / 2));
    expect(isAttached(after)).toBe(false);
    expect(combatantHasCondition(after, "blinded")).toBe(false);
  });
});

describe("battle runtime: a darkmantle that covers its target", () => {
  const covered = (state?: BattleState) =>
    attached("darkmantle", HIT_WITH_ADVANTAGE, state);

  test("a hit with Advantage covers a Medium or smaller creature", () => {
    const hit = covered();

    expect(attachments(hit)[0]?.covering).toBeDefined();
    expect(combatantHasCondition(hit, "blinded")).toBe(true);
    expect(snapshotRoundTrip(hit)).toEqual(snapshotBattle(hit));
    expect(combatantHasCondition(attached("darkmantle"), "blinded")).toBe(
      false,
    );
    const onOgre = covered(battle("darkmantle", { monster: "ogre" }));
    expect(isAttached(onOgre)).toBe(true);
    expect(combatantHasCondition(onOgre, "blinded")).toBe(false);
  });

  test("the creature gains a level of Exhaustion as each of its turns ends", () => {
    const hit = covered();
    const once = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);
    const twice = afterTurnOf(
      afterTurnOf(afterTurnOf(once, helperId), goblinId),
      fighterId,
    );

    expect(exhaustion(afterTurnOf(hit, goblinId))).toBe(0);
    expect(exhaustion(once)).toBe(1);
    expect(exhaustion(twice)).toBe(2);
    expect(snapshotRoundTrip(twice)).toEqual(snapshotBattle(twice));
  });

  test("it loses those levels, and only those, once it is uncovered", () => {
    const hit = covered();
    const tired: BattleState = {
      ...hit,
      combatants: new Map(hit.combatants).set(fighterId, {
        ...requireCombatant(hit, fighterId),
        exhaustionLevel: 2,
      }),
    };
    const twice = monstersNextTurn(monstersNextTurn(tired));

    expect(exhaustion(twice)).toBe(4);
    expect(
      exhaustion(requireResolved(taken(twice, "detachFromCreature")).state),
    ).toBe(2);
  });

  test("under two of them it suffocates once, until neither covers it", () => {
    const [first] = attachments(covered());
    if (first === undefined) return failNoEffect();
    const { effectRef: _effectRef, ...copied } = first;
    const both = battleStateWithAllocatedEffectForTest({
      state: covered(),
      ownerId: fighterId,
      effect: { ...copied, sourceCombatantId: helperId },
    });
    const once = afterTurnOf(afterTurnOf(both, goblinId), fighterId);
    const underOne = requireResolved(taken(once, "endAttachment")).state;
    const underNone = requireResolved(taken(underOne, "endAttachment")).state;

    expect(exhaustion(once)).toBe(1);
    expect(attachments(underOne)).toHaveLength(1);
    expect(exhaustion(underOne)).toBe(1);
    expect(exhaustion(underNone)).toBe(0);
  });

  test("it dies at the sixth level, and keeps only its earlier levels", () => {
    const hit = covered();
    const nearly: BattleState = {
      ...hit,
      combatants: new Map(hit.combatants).set(fighterId, {
        ...requireCombatant(hit, fighterId),
        exhaustionLevel: 4,
      }),
    };
    const last = afterTurnOf(monstersNextTurn(nearly), goblinId);
    const after = afterTurnOf(last, fighterId);
    const dead = requireCombatant(after, fighterId);

    expect(dead.hp).toBe(0);
    expect(zeroHpLifecycleIsTerminal(dead)).toBe(true);
    expect(isAttached(after)).toBe(false);
    expect(exhaustion(last)).toBe(5);
    expect(exhaustion(after)).toBe(4);
  });

  test("Death Ward negates that death once, and ends", () => {
    const warded = castDeathWard(
      battle("darkmantle", {
        seed: { initiative: 30 },
        character: deathWardClericSeed,
      }),
      fighterId,
      fighterId,
    ).state;
    const hit = covered(afterTurnOf(warded, fighterId));
    const nearly: BattleState = {
      ...hit,
      combatants: new Map(hit.combatants).set(fighterId, {
        ...requireCombatant(hit, fighterId),
        exhaustionLevel: 5,
      }),
    };
    const afterItsTurn = (state: BattleState) =>
      afterTurnOf(
        afterTurnOf(afterTurnOf(state, goblinId), helperId),
        fighterId,
      );
    const spared = afterItsTurn(nearly);

    expect(damageProtections(nearly, fighterId)).toHaveLength(1);
    expect(requireCombatant(spared, fighterId)).toMatchObject({
      hp: requireCombatant(nearly, fighterId).hp,
      exhaustionLevel: 5,
    });
    expect(attachments(spared)[0]?.covering?.exhaustionLevelsGained).toBe(0);
    expect(damageProtections(spared, fighterId)).toEqual([]);
    expect(
      zeroHpLifecycleIsTerminal(
        requireCombatant(afterItsTurn(spared), fighterId),
      ),
    ).toBe(true);
  });

  test("a creature immune to Exhaustion doesn't gain any", () => {
    const hit = covered(battle("darkmantle", { monster: "skeleton" }));
    const after = afterTurnOf(afterTurnOf(hit, goblinId), fighterId);

    expect(combatantHasCondition(hit, "blinded")).toBe(true);
    expect(exhaustion(after)).toBe(0);
  });

  test("Greater Magic Resistance doesn't stop it", () => {
    const hit = covered(battle("darkmantle", { monster: "rakshasa" }));

    expect(exhaustion(afterTurnOf(afterTurnOf(hit, goblinId), fighterId))).toBe(
      1,
    );
  });
});

describe("battle runtime: detaching a monster", () => {
  test("it detaches itself for 5 feet of its movement", () => {
    for (const attacker of ["stirge", "cloaker", "darkmantle"] as const) {
      const hit = attached(attacker);
      const off = requireResolved(taken(hit, "detachFromCreature")).state;

      expect(offer(hit, "detachFromCreature")).toMatchObject({
        subject: { actorId: goblinId, targetId: fighterId },
        initialHoles: [],
      });
      expect(isAttached(off)).toBe(false);
      expect(offers(off, "detachFromCreature")).toEqual([]);
      expect(requireCombatant(off, goblinId).movementSpentFeet).toBe(5);
    }
  });

  test("not without that movement, and not on another's turn", () => {
    const hit = attached("darkmantle");
    const monsterWith = (movementSpentFeet: 25 | 30): BattleState => ({
      ...hit,
      combatants: new Map(hit.combatants).set(goblinId, {
        ...requireCombatant(hit, goblinId),
        movementSpentFeet: movementFeet(movementSpentFeet),
      }),
    });
    const { subject } = offer(hit, "detachFromCreature");

    expect(offers(monsterWith(25), "detachFromCreature")).toHaveLength(1);
    expect(offers(monsterWith(30), "detachFromCreature")).toEqual([]);
    expect(
      resolveBattleSubject({ state: monsterWith(30), subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(offers(afterTurnOf(hit, goblinId), "detachFromCreature")).toEqual(
      [],
    );
  });

  test("the stirge's target takes it off with an action and no check", () => {
    const turn = afterTurnOf(attached("stirge"), goblinId);
    const off = requireResolved(taken(turn, "detachCreature")).state;

    expect(offer(turn, "detachCreature").initialHoles).toEqual([]);
    expect(isAttached(off)).toBe(false);
    expect(
      discoverBattleActCandidates(off).some(
        ({ subject }) => subject.tag === "action" && subject.action === "dodge",
      ),
    ).toBe(false);
  });

  test.each(["stirge", "cloaker", "darkmantle"] as const)(
    "a battle with an attached %s can be saved on any turn",
    (attacker) => {
      const onMonstersTurn = attached(attacker, HIT_WITH_ADVANTAGE);
      const onTargetsTurn = afterTurnOf(onMonstersTurn, goblinId);
      const onHelpersTurn = afterTurnOf(onTargetsTurn, fighterId);

      expect(offers(onTargetsTurn, "detachCreature")).toHaveLength(1);
      for (const state of [onMonstersTurn, onTargetsTurn, onHelpersTurn]) {
        expect(offeredActsRoundTrip(state).length).toBeGreaterThan(0);
      }
    },
  );

  test("another creature takes it off if the table puts it in reach", () => {
    const turn = afterTurnOf(
      afterTurnOf(attached("stirge"), goblinId),
      fighterId,
    );
    const pending = requireNeedsHoles(taken(turn, "detachCreature"));
    const hole = requireHole(pending, "targetSpatialFacts");
    const answered = (actorId: CombatantId) =>
      taken(turn, "detachCreature", [
        {
          kind: "targetSpatialFacts",
          holeId: hole.holeId,
          spatialFacts: [detacherInReach(actorId)],
        },
      ]);

    expect(hole).toMatchObject({
      requiresTableSpatialFact: true,
      attachedMonsterReachRequest: detacherInReach(helperId),
    });
    expect(pendingHolesRoundTrip(pending)).toEqual([hole]);
    expect(isAttached(requireResolved(answered(helperId)).state)).toBe(false);
    expect(answered(fighterId)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test.each(["cloaker", "darkmantle"] as const)(
    "the %s's target needs a Strength (Athletics) check",
    (attacker) => {
      const turn = afterTurnOf(attached(attacker), goblinId);
      const dc = DETACH_DC[attacker];
      const pending = requireNeedsHoles(taken(turn, "detachCreature"));
      const failed = requireResolved(detachedWithCheck(turn, dc - 1)).state;
      const off = requireResolved(detachedWithCheck(turn, dc)).state;

      expect(requireHole(pending, "abilityCheck")).toMatchObject({
        ability: "str",
        skill: "athletics",
        dc,
      });
      expect(requireHole(pending, "abilityCheck")).not.toHaveProperty(
        "helperReachRequest",
      );
      expect(pendingHolesRoundTrip(pending)).toEqual(
        offer(turn, "detachCreature").initialHoles,
      );
      expect(isAttached(failed)).toBe(true);
      expect(offers(failed, "detachCreature")).toEqual([]);
      expect(isAttached(off)).toBe(false);
    },
  );

  test("another creature in reach can pull a cloaker off", () => {
    const turn = afterTurnOf(
      afterTurnOf(attached("cloaker"), goblinId),
      fighterId,
    );
    const dc = DETACH_DC.cloaker;
    const pending = requireNeedsHoles(taken(turn, "detachCreature"));
    const hole = requireHole(pending, "abilityCheck");
    const fill = abilityCheckFill(hole, dc, [detacherInReach(helperId)]);

    expect(hole).toMatchObject({
      helperReachRequest: detacherInReach(helperId),
    });
    expect(pendingHolesRoundTrip(pending)).toEqual([hole]);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
    expect(
      isAttached(requireResolved(taken(turn, "detachCreature", [fill])).state),
    ).toBe(false);
    expect(detachedWithCheck(turn, dc)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("only the darkmantle's target can detach it", () => {
    const fightersTurn = afterTurnOf(attached("darkmantle"), goblinId);
    const helpersTurn = afterTurnOf(fightersTurn, fighterId);

    expect(offers(fightersTurn, "detachCreature")).toHaveLength(1);
    expect(offers(helpersTurn, "detachCreature")).toEqual([]);
    expect(
      resolveBattleSubject({
        state: helpersTurn,
        subject: {
          tag: "action",
          actorId: helperId,
          action: "detachCreature",
          targetId: fighterId,
          effectRef: attachments(helpersTurn)[0]?.effectRef ?? failNoEffect(),
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("the table can rule that the two are apart, on any turn", () => {
    const hit = attached("cloaker");
    const turn = afterTurnOf(hit, goblinId);

    for (const state of [hit, turn]) {
      const off = requireResolved(taken(state, "endAttachment")).state;
      expect(isAttached(off)).toBe(false);
      expect(offers(off, "endAttachment")).toEqual([]);
      expect(requireCombatant(off, goblinId).movementSpentFeet).toBe(
        requireCombatant(state, goblinId).movementSpentFeet,
      );
    }
  });

  test("a way that asks for nothing takes no fills", () => {
    const hit = attached("stirge");
    const fill = damageRollFillWithGroups(
      requireHole(
        endTurn({
          state: afterTurnOf(afterTurnOf(hit, goblinId), fighterId),
          actorId: helperId,
        }),
        "rolledDice",
      ),
      [[1, 1]],
    );

    for (const [state, way] of [
      [hit, "detachFromCreature"],
      [hit, "endAttachment"],
      [afterTurnOf(hit, goblinId), "detachCreature"],
      [afterTurnOf(afterTurnOf(hit, goblinId), fighterId), "detachCreature"],
    ] as const) {
      expect(taken(state, way, [fill])).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    }
  });

  test("a monster that is off already can't be detached again", () => {
    const hit = attached("stirge");
    const turn = afterTurnOf(hit, goblinId);
    const off = requireResolved(taken(hit, "endAttachment")).state;

    for (const [state, way] of [
      [hit, "detachFromCreature"],
      [hit, "endAttachment"],
      [turn, "detachCreature"],
    ] as const) {
      expect(
        resolveBattleSubject({
          state: state === hit ? off : afterTurnOf(off, goblinId),
          subject: offer(state, way).subject,
          fills: [],
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    }
  });

  test("one of the two leaving the battle ends it", () => {
    const covered = attached("darkmantle", HIT_WITH_ADVANTAGE);
    const tired = monstersNextTurn(covered);
    const without = (removed: CombatantId) =>
      Result.getOrThrow(
        removeCombatantsFromBattle({
          state: afterTurnOf(afterTurnOf(tired, goblinId), fighterId),
          combatantIds: [removed],
        }),
      );
    const freed = without(goblinId);

    expect(exhaustion(tired)).toBe(1);
    expect(isAttached(freed)).toBe(false);
    expect(exhaustion(freed)).toBe(0);
    expect(offers(without(fighterId), "endAttachment")).toEqual([]);
  });

  test.each([
    ["the monster", goblinId],
    ["its target", fighterId],
  ])("%s leaving the battlefield ends it", (_name, awayId) => {
    const tired = monstersNextTurn(attached("darkmantle", HIT_WITH_ADVANTAGE));
    const combatants = new Map(tired.combatants).set(awayId, {
      ...requireCombatant(tired, awayId),
      onAnotherPlane: true,
    });
    const after = afterTurnOf({ ...tired, combatants }, goblinId);

    expect(exhaustion(tired)).toBe(1);
    expect(isAttached(after)).toBe(false);
    expect(exhaustion(after)).toBe(0);
  });
});

const failNoEffect = (): never => {
  throw new Error("Expected the attachment.");
};
