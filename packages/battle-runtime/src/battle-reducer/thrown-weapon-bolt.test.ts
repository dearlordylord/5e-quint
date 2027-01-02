// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.THROWN_WEAPON_BOLT
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.thrown-weapon-bolt
// RAW: .references/srd-5.2.1/magic-items.md, "Javelin of Lightning": "Each time
// you make an attack roll with this magic weapon and hit, you can have it deal
// Lightning damage instead of Piercing damage." "When you throw this weapon at
// a target no farther than 120 feet from you, you can forgo making a ranged
// attack roll and instead turn the weapon into a bolt of lightning. This bolt
// forms a 5-foot-wide Line between you and the target. The target and each
// other creature in the Line (excluding you) makes a DC 13 Dexterity saving
// throw, taking 4d6 Lightning damage on a failed save or half as much damage on
// a successful one. Immediately after dealing this damage, the weapon reappears
// in your hand. This property can't be used again until the next dawn."
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { DieRollResult } from "@dnd/shared/types";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "../battle-runtime-transaction.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  damageRollFillWithGroups,
  resolveBattleSubject,
  statBlockCatalog,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  startBattleSessionRight,
  testShortswordAttack,
} from "../battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import { battleTable } from "../battle-table.test-support.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type CombatantId,
} from "../index.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import {
  attackActionOptionsForActor,
  damageTypesWithMagicHitDamageType,
} from "./attack-damage-apply.ts";
import {
  ownedWeaponIsHeld,
  stateWithOwnedWeaponChange,
} from "./owned-weapon-custody.ts";
import {
  behindId,
  boltOf,
  bolts,
  boltSession,
  boltStates,
  carried,
  daggerId,
  extraAttack,
  handsFull,
  held,
  heldAndCarried,
  javelinId,
  javelinOfLightning as javelin,
  javelinUnitId,
  lineFill,
  offHandJavelinId,
  onGround,
  secondJavelinId,
  targetId,
  thrower,
  throwerId,
} from "./thrown-weapon-bolt.test-support.ts";
import { withAntimagicField } from "./worn-item-detonation.test-support.ts";

/** Throws the bolt, answers the saves and deals the damage. */
function thrown(
  session: BattleRuntimeSession,
  saved: Parameters<typeof lineFill>[1] = [[targetId, false]],
  dice: readonly number[] = [1, 2, 3, 5],
) {
  const { subject, hole } = boltOf(session);
  const table = battleTable(session);
  table.answer(subject);
  const damage = table.hole(
    table.answer(subject, lineFill(hole, saved)),
    "rolledDice",
  );
  const { tag, ...result } = table.tryAnswer(
    subject,
    damageRollFillWithGroups(damage, [dice]),
  );
  if (tag !== "settled" || !("session" in result))
    throw new Error(`Expected the bolt to settle, got ${tag}.`);
  return { damage, session: result.session };
}

/** How many attacks the thrower is offered. */
function attacks(session: BattleRuntimeSession) {
  return discoverBattleActs(session).filter(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  ).length;
}

function refusal(
  session: BattleRuntimeSession,
  fills: readonly BattleFill[],
): string | undefined {
  const { subject } = boltOf(session);
  const result = resolveBattleSubject({ state: session.state, subject, fills });
  return result.tag === "invalid" ? result.message : undefined;
}

function damageTo(
  before: BattleRuntimeSession,
  after: BattleRuntimeSession,
  id: CombatantId,
) {
  return (
    requireCombatant(before.state, id).hp - requireCombatant(after.state, id).hp
  );
}

function withState(
  session: BattleRuntimeSession,
  changes: Partial<BattleState>,
) {
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    ...changes,
  });
}

function withLightningResistance(
  session: BattleRuntimeSession,
  id: CombatantId,
) {
  return battleRuntimeSessionWithState(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: id,
      effect: {
        kind: "damageResistance",
        sourceProcedureRef: battleProcedureExecutionRefForTest("resistance"),
        sourceCombatantId: id,
        damageType: "lightning",
        expiresAt: { kind: "untilDispelled" },
      },
    }),
  );
}

describe("a Javelin of Lightning thrown as a bolt", () => {
  test("asks for a DC 13 Dexterity save in a 5-foot-wide Line to a target within 120 feet", () => {
    const session = boltSession();
    expect(bolts(session)).toHaveLength(1);
    const { subject, hole } = boltOf(session);
    expect(subject).toEqual({
      tag: "runtimeCommand",
      actorId: throwerId,
      command: "throwWeaponAsBolt",
      weaponObjectId: javelinId,
    });
    expect(hole).toMatchObject({
      ability: "dex",
      dc: { kind: "fixed", dc: 13 },
      targetIds: [targetId, behindId],
      areaInput: {
        kind: "areaMembership",
        originAnchorId: throwerId,
        lineToTarget: { targetRangeFeet: 120, widthFeet: 5 },
      },
    });
  });

  test("deals 4d6 Lightning damage, half to a creature that saves, and is back in hand", () => {
    const before = boltSession();
    const { damage, session } = thrown(before, [
      [targetId, false],
      [behindId, true],
    ]);
    expect(damage.label).toBe("Thrown weapon bolt damage (4d6 lightning)");
    expect(damageTo(before, session, targetId)).toBe(11);
    expect(damageTo(before, session, behindId)).toBe(5);
    expect(damageTo(before, session, throwerId)).toBe(0);
    expect(
      ownedWeaponIsHeld(session.state, thrower(session.state), javelinId),
    ).toBe(true);
    expect(boltStates(session.state)).toEqual({
      [javelinId]: "spentUntilDawn",
    });
  });

  test("is spent for the rest of the battle, while the javelin still attacks", () => {
    const before = boltSession();
    const { session } = thrown(before);
    const nextTurn = withState(session, {
      currentTurnResources: before.state.currentTurnResources,
    });
    expect(bolts(nextTurn)).toEqual([]);
    expect(
      discoverBattleActs(nextTurn).some(
        ({ subject }) =>
          subject.tag === "action" && subject.action === "attack",
      ),
    ).toBe(true);
    expect(bolts(boltSession(held("spentUntilDawn")))).toEqual([]);
  });

  test("takes the place of one attack of the Attack action", () => {
    const single = thrown(boltSession()).session;
    expect(attacks(single)).toBe(0);
    const twice = thrown(
      boltSession({ ...held(), characterUnitRefs: [extraAttack] }),
    ).session;
    expect(attacks(twice)).toBeGreaterThan(0);
  });

  test("can be the second attack of the action, from another javelin", () => {
    const before = boltSession({
      ...heldAndCarried(),
      characterUnitRefs: [extraAttack],
    });
    const first = thrown(before).session;
    expect(bolts(first).map(({ subject }) => subject.weaponObjectId)).toEqual([
      secondJavelinId,
    ]);
    const second = thrown(first).session;
    expect(damageTo(before, second, targetId)).toBe(22);
    expect(boltStates(second.state)).toEqual({
      [javelinId]: "spentUntilDawn",
      [secondJavelinId]: "spentUntilDawn",
    });
    expect(bolts(second)).toEqual([]);
  });

  test("can be drawn for the throw, and like javelins are offered once", () => {
    const before = boltSession(carried("ready", "ready"));
    expect(bolts(before).map(({ subject }) => subject.weaponObjectId)).toEqual([
      javelinId,
    ]);
    const { session } = thrown(before);
    expect(
      ownedWeaponIsHeld(session.state, thrower(session.state), javelinId),
    ).toBe(true);
    expect(boltStates(session.state)).toEqual({
      [javelinId]: "spentUntilDawn",
      [secondJavelinId]: "ready",
    });
  });

  test("offers the carried javelin that has its bolt left", () => {
    const session = boltSession(carried("spentUntilDawn", "ready"));
    expect(bolts(session).map(({ subject }) => subject.weaponObjectId)).toEqual(
      [secondJavelinId],
    );
  });

  test("can be thrown from the other hand", () => {
    const session = boltSession({
      attack: testShortswordAttack(),
      offHandAttack: javelin("ready"),
      selectedLoadout: {
        weapon: {
          itemId: battleObjectId("main:weapon_shortsword"),
          unitId: unitId("weapon_shortsword"),
          grip: "one_handed",
        },
        offHandWeapon: {
          itemId: offHandJavelinId,
          unitId: javelinUnitId,
        },
      },
    });
    expect(boltOf(session).subject.weaponObjectId).toBe(offHandJavelinId);
    expect(boltStates(thrown(session).session.state)).toEqual({
      [offHandJavelinId]: "spentUntilDawn",
    });
  });

  test("can't be thrown without a free hand to draw it", () => {
    const session = boltSession(handsFull("ready"));
    expect(bolts(session)).toEqual([]);
  });

  test("can't be thrown while it lies on the ground", () => {
    expect(bolts(onGround(boltSession()))).toEqual([]);
  });

  test("needs an attack left, a creature able to act, its own turn and working magic", () => {
    const session = boltSession();
    const { subject } = boltOf(session);
    const actor = requireCombatant(session.state, throwerId);
    const incapacitated = withState(session, {
      combatants: new Map(session.state.combatants).set(
        throwerId,
        testBattleCreatureStateWithConditions(
          actor,
          applyCondition(actor.standaloneConditions, "incapacitated"),
        ),
      ),
    });
    for (const unavailable of [
      incapacitated,
      withAntimagicField(session, throwerId),
      thrown(session).session,
    ]) {
      expect(bolts(unavailable)).toEqual([]);
      expect(
        resolveBattleSubject({ state: unavailable.state, subject, fills: [] })
          .tag,
      ).toBe("invalid");
    }
    expect(bolts(boltSession({ ...held(), initiative: 1 }))).toEqual([]);
  });

  test("is stale for a weapon that isn't the thrower's or has no bolt", () => {
    const session = boltSession(carried("ready"));
    const { subject } = boltOf(session);
    for (const weaponObjectId of [daggerId, battleObjectId("somebody-else's")])
      expect(
        resolveBattleSubject({
          state: session.state,
          subject: { ...subject, weaponObjectId },
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        reason: "staleSubject",
        message: "The weapon can't be thrown as a bolt now.",
      });
  });

  test("doesn't reach a creature inside an Antimagic Field", () => {
    const session = withAntimagicField(boltSession(), behindId);
    const { hole } = boltOf(session);
    expect(hole).toMatchObject({ targetIds: [targetId] });
    expect(refusal(session, [lineFill(hole, [[behindId, false]])])).toBe(
      "Name each creature in the area once, from the creatures the hole lists.",
    );
    const bothShielded = withAntimagicField(session, targetId);
    expect(boltOf(bothShielded).hole).toMatchObject({ targetIds: [] });
  });

  test("can be thrown where no creature is in its Line, and is spent without a damage roll", () => {
    for (const before of [
      boltSession(),
      withAntimagicField(withAntimagicField(boltSession(), behindId), targetId),
    ]) {
      const { subject, hole } = boltOf(before);
      const table = battleTable(before);
      table.answer(subject);
      table.finish(subject, lineFill(hole, []));
      const after = battleRuntimeSessionWithState(before, table.state());
      for (const id of [targetId, behindId])
        expect(damageTo(before, after, id)).toBe(0);
      expect(
        ownedWeaponIsHeld(after.state, thrower(after.state), javelinId),
      ).toBe(true);
      expect(boltStates(after.state)).toEqual({
        [javelinId]: "spentUntilDawn",
      });
      expect(attacks(after)).toBe(0);
    }
  });

  test("is magic that a creature with Magic Resistance saves against with Advantage", () => {
    const satyr = statBlockCreatureInit({
      statBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_satyr"),
      ),
      initiative: 10,
    });
    const session = startBattleSessionRight({
      battleId: battleId("battle:javelin-and-satyr"),
      combatants: [
        characterSeed({ initiative: 20, ...held(), combatantId: throwerId }),
        satyr,
      ],
    });
    expect(boltOf(session).hole).toMatchObject({
      targetRollModes: [{ targetId: satyr.combatantId, rollMode: "advantage" }],
    });
  });

  test("deals Lightning damage, which a creature can resist", () => {
    const session = withLightningResistance(boltSession(), targetId);
    const after = thrown(session, [
      [targetId, false],
      [behindId, false],
    ]).session;
    expect(damageTo(session, after, behindId)).toBe(11);
    expect(damageTo(session, after, targetId)).toBe(5);
  });

  test("leaves one weapon change to the attack it replaced", () => {
    const { session } = thrown(boltSession(held()));
    const changes = discoverBattleActs(session).flatMap(({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "changeWeaponAfterAttack"
        ? [subject]
        : [],
    );
    expect(changes).toContainEqual(
      expect.objectContaining({
        weaponChange: expect.objectContaining({
          kind: "stow",
          objectId: javelinId,
        }),
      }),
    );
    const stowed = stateWithOwnedWeaponChange(session.state, throwerId, {
      kind: "stow",
      objectId: javelinId,
    });
    expect(stowed.tag).toBe("applied");
  });
});

describe("what a bolt refuses", () => {
  test("a Line that isn't settled by one save for each creature in it", () => {
    const session = boltSession();
    const { subject, hole } = boltOf(session);
    const save = lineFill(hole, [[targetId, false]]);
    expect(
      refusal(session, [
        {
          kind: "rolledDice",
          holeId: hole.holeId,
          value: [{ results: [DieRollResult(6)] }],
        },
      ]),
    ).toBe("The saving throws do not answer this weapon's bolt.");
    const FROM_THROWER =
      "A bolt needs the creatures in the Line from its thrower to the target.";
    expect(
      refusal(session, [{ ...save, value: { outcomes: save.value.outcomes } }]),
    ).toBe(FROM_THROWER);
    expect(
      refusal(session, [lineFill(hole, [[targetId, false]], targetId)]),
    ).toBe(FROM_THROWER);
    const roll = damageRollFillWithGroups(
      battleTable(session).hole(
        battleTable(session).answer(subject, save),
        "rolledDice",
      ),
      [[1, 2, 3, 5]],
    );
    expect(refusal(session, [lineFill(hole, []), roll])).toBe(
      "The answer does not settle the offered damage lifecycle.",
    );
    expect(refusal(session, [lineFill(hole, [[throwerId, false]])])).toBe(
      "Name each creature in the area once, from the creatures the hole lists.",
    );
    expect(refusal(session, [save, save])).toBe(
      "Roll only the damage of the item's area.",
    );
  });
});

test("a saved battle remembers that the bolt is spent", () => {
  const { session } = thrown(boltSession(carried("ready", "ready")));
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(session, null),
  );
  const restored = Result.getOrThrow(restoreBattleRuntimeContinuation(saved));
  expect(boltStates(restored.session.state)).toEqual({
    [javelinId]: "spentUntilDawn",
    [secondJavelinId]: "ready",
  });
});

describe("the Lightning damage of a Javelin of Lightning's hit", () => {
  const attackSubjects = (session: BattleRuntimeSession) =>
    discoverBattleActs(session).flatMap(({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      "attackDamageType" in subject
        ? [
            {
              subject,
              attackDamageType: subject.attackDamageType,
              thrown:
                "weaponDelivery" in subject &&
                subject.weaponDelivery === "thrown",
            },
          ]
        : [],
    );

  test("is a choice beside Piercing for a melee attack and a throw, bolt or no bolt", () => {
    for (const boltState of ["ready", "spentUntilDawn"] as const) {
      const offered = attackSubjects(boltSession(held(boltState)));
      for (const byThrow of [false, true])
        expect(
          offered
            .filter(({ thrown: isThrown }) => isThrown === byThrow)
            .map(({ attackDamageType }) => attackDamageType),
        ).toEqual(expect.arrayContaining(["piercing", "lightning"]));
    }
  });

  test("is what the hit deals", () => {
    const session = withLightningResistance(boltSession(), targetId);
    // The target's Resistance halves Lightning damage, and not Piercing.
    expect(meleeHitDamage(session, "piercing")).toBe(6 + 3);
    expect(meleeHitDamage(session, "lightning")).toBe(4);
  });

  test("isn't a choice for a wielder inside an Antimagic Field", () => {
    const session = withAntimagicField(boltSession(), throwerId);
    expect(
      attackSubjects(session).filter(
        ({ attackDamageType }) => attackDamageType === "lightning",
      ),
    ).toEqual([]);
    expect(
      attackActionOptionsForActor(session.state, throwerId).flatMap((attack) =>
        attack.kind === "weapon" && attack.weapon.damage.kind === "dice"
          ? [attack.weapon.damage.damageType]
          : [],
      ),
    ).toEqual(["piercing", "piercing"]);
  });

  test("doesn't reach a target inside an Antimagic Field", () => {
    const outside = boltSession();
    const inside = withAntimagicField(outside, targetId);
    const lightning = (session: BattleRuntimeSession) => {
      const attack = attackSubjects(session).find(
        ({ attackDamageType }) => attackDamageType === "lightning",
      );
      if (attack === undefined) throw new Error("Expected the attack.");
      return attack.subject;
    };
    const subject = lightning(inside);
    const table = battleTable(inside);
    const target = table.hole(table.answer(subject), "targetChoice");
    expect(target).toMatchObject({ choices: [behindId] });
    // The same answer is taken when the target is outside the aura.
    const before = battleTable(outside);
    const fill = attackTargetFill(
      before.hole(before.answer(subject), "targetChoice"),
      throwerId,
      targetId,
    );
    expect(before.answer(subject, fill)).toBeDefined();
    expect(
      resolveBattleSubject({ state: inside.state, subject, fills: [fill] }).tag,
    ).toBe("invalid");
    expect(meleeHitDamage(inside, "piercing")).toBe(6 + 3);
  });

  /** What a melee hit that rolls a 6 and adds 3 deals to the target. */
  function meleeHitDamage(
    session: BattleRuntimeSession,
    damageType: "piercing" | "lightning",
  ) {
    const melee = attackSubjects(session).find(
      ({ attackDamageType, thrown: isThrown }) =>
        attackDamageType === damageType && !isThrown,
    );
    if (melee === undefined) throw new Error("Expected the attack.");
    const { subject } = melee;
    const table = battleTable(session);
    const target = attackTargetFill(
      table.hole(table.answer(subject), "targetChoice"),
      throwerId,
      targetId,
    );
    const roll = table.hole(table.answer(subject, target), "attackRoll");
    const damage = table.hole(
      table.answer(
        subject,
        attackRollFill(roll, { total: 20, naturalD20: 10 }),
      ),
      "rolledDice",
    );
    const result = table.tryAnswer(
      subject,
      damageRollFillWithGroups(damage, [[6]]),
    );
    if (result.tag !== "settled" || !("session" in result))
      throw new Error(`Expected the hit to settle, got ${result.tag}.`);
    return damageTo(session, result.session, targetId);
  }

  test("joins the types another feature offers, and replaces only its own", () => {
    const { weapon } = javelin();
    expect(
      damageTypesWithMagicHitDamageType(weapon, ["piercing", "radiant"]),
    ).toEqual(["piercing", "radiant", "lightning"]);
    expect(damageTypesWithMagicHitDamageType(weapon, ["radiant"])).toEqual([
      "radiant",
    ]);
    const { magic: _, ...plain } = weapon;
    expect(damageTypesWithMagicHitDamageType(plain, ["piercing"])).toEqual([
      "piercing",
    ]);
  });
});
