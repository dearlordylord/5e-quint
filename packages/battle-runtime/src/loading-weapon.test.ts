// KERNEL-COVERAGE: parity-witness BATTLE.EQUIPMENT.LOADING_WEAPON
import { Schema } from "effect";
import { expect, test } from "vitest";
import {
  acceptedAttackAmmunitionWasSpent,
  battleAmmunitionStock,
} from "./battle-ammunition.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { RuntimeActionResourceSchema } from "./battle-reducer/battle-codecs.ts";
import { attackActionOptionForSubject } from "./battle-reducer/attack-damage-apply.ts";
import { spendAttackActionForSubject } from "./battle-reducer/attack-resolution.ts";
import { attackDamageByType } from "./battle-reducer/damage-helpers.ts";
import {
  attackDamageComponents,
  weaponDamageComponent,
} from "./battle-reducer/statblock-attacks.ts";
import {
  attackRollFill,
  battleProcedureExecutionRefForTest,
  damageRollFill,
  discoverBattleActCandidates,
  fighterId,
  requireHole,
  requireResolved,
  goblinId,
  resolveBattleSubject,
  rolledDiceGroups,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { AttackDamageRider } from "./battle-state-execution.ts";
import {
  attackRollFills,
  attackSubjects,
  boltStock,
  crossbowBattle,
  crossbowSubject,
  firstCrossbow,
  miss,
  secondCrossbow,
  type AttackSubject,
  type LoadingWeaponFixture,
} from "./loading-weapon.test-support.ts";

test("one accepted crossbow fire leaves an Extra Attack for another weapon", () => {
  const state = crossbowBattle(2);
  const subject = crossbowSubject(state);
  const fired = miss(state, subject);
  expect(boltStock(fired)).toEqual([battleAmmunitionStock("bolt", 1)]);
  const continuation = fired.currentTurnResources.actionResources.find(
    (resource) => resource.source === "classFeatureExtraAttack",
  );
  if (continuation?.source !== "classFeatureExtraAttack")
    throw new Error("Expected an Extra Attack continuation.");
  const encode = Schema.encodeSync(RuntimeActionResourceSchema);
  const decode = Schema.decodeUnknownSync(RuntimeActionResourceSchema);
  expect(decode(encode(continuation))).toMatchObject({
    remainingAttacks: 1,
    firedLoadingWeaponObjectIds: [firstCrossbow],
  });
  expect(() =>
    decode({
      ...encode(continuation),
      firedLoadingWeaponObjectIds: [firstCrossbow, firstCrossbow],
    }),
  ).toThrow();
  expect(resolveBattleSubject({ state: fired, subject, fills: [] }).tag).toBe(
    "invalid",
  );
  expect(
    attackSubjects(fired).some(
      (attack) => attack.attackDamageType === "piercing",
    ),
  ).toBe(false);
  const unarmed = attackSubjects(fired).find(
    (attack) => attack.attackDamageType === "bludgeoning",
  );
  if (!unarmed) throw new Error("Expected an unarmed Extra Attack.");
  const afterUnarmed = miss(fired, unarmed);
  expect(boltStock(afterUnarmed)).toEqual([battleAmmunitionStock("bolt", 1)]);

  const surge = discoverBattleActCandidates(afterUnarmed).find(
    (act) => act.subject.tag === "unitFeature",
  );
  if (!surge) throw new Error("Expected Action Surge.");
  const surged = requireResolved(
    resolveBattleSubject({
      state: afterUnarmed,
      subject: surge.subject,
      fills: [],
    }),
  ).state;
  const nextAction = miss(surged, crossbowSubject(surged));
  expect(boltStock(nextAction)).toEqual([battleAmmunitionStock("bolt", 0)]);
});

test("a distinct owned copy of the same crossbow can fire in the same Attack action", () => {
  const state = crossbowBattle(2, true);
  const fired = miss(state, crossbowSubject(state));
  const stow = discoverBattleActCandidates(fired).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "changeWeaponAfterAttack" &&
      subject.weaponChange.kind === "stow" &&
      subject.weaponChange.objectId === firstCrossbow,
  );
  if (!stow) throw new Error("Expected to stow the first crossbow.");
  const stowed = requireResolved(
    resolveBattleSubject({ state: fired, subject: stow.subject, fills: [] }),
  ).state;
  const second = attackSubjects(stowed).find(
    (attack) =>
      attack.attackDamageType === "piercing" &&
      attack.weaponChange?.kind === "equip" &&
      attack.weaponChange.objectId === secondCrossbow,
  );
  if (!second) throw new Error("Expected to fire the other crossbow.");
  expect(
    attackSubjects(stowed).some(
      (attack) =>
        attack.attackDamageType === "piercing" &&
        attack.weaponChange?.objectId === firstCrossbow,
    ),
  ).toBe(false);
  expect(boltStock(miss(stowed, second))).toEqual([
    battleAmmunitionStock("bolt", 0),
  ]);
});

test("the accepted shot alone can resume after spending the last bolt", () => {
  const state = crossbowBattle(1, true);
  const subject = crossbowSubject(state);
  const rolls = attackRollFills(state, subject, true);
  const pending = resolveBattleSubject({ state, subject, fills: rolls });
  const damage = requireHole(pending, "rolledDice");
  if (pending.tag !== "needsHoles")
    throw new Error("Expected damage continuation.");
  expect(boltStock(pending.state)).toEqual([battleAmmunitionStock("bolt", 0)]);
  const actor = pending.state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character")
    throw new Error("Expected the crossbow wielder.");
  const otherCopy = actor.origin.otherOwnedWeaponAttacks.find(
    (attack) => attack.weaponObjectId === secondCrossbow,
  );
  if (!otherCopy) throw new Error("Expected a bound second crossbow.");
  expect(
    acceptedAttackAmmunitionWasSpent(pending.state, fighterId, otherCopy),
  ).toBe(false);
  const otherCopyAttempt = {
    ...subject,
    ...attackExecutionSelectionForOption(otherCopy),
    weaponChange: {
      kind: "equip",
      slot: "mainWeapon",
      objectId: secondCrossbow,
    },
  } as const satisfies AttackSubject;
  expect(
    resolveBattleSubject({
      state: pending.state,
      subject: otherCopyAttempt,
      fills: rolls,
    }).tag,
  ).toBe("invalid");
  const changedChoice = {
    ...subject,
    attackDamageType: "bludgeoning",
  } as const satisfies AttackSubject;
  expect(
    resolveBattleSubject({
      state: pending.state,
      subject: changedChoice,
      fills: rolls,
    }).tag,
  ).toBe("invalid");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: pending.state,
      subject,
      fills: [...rolls, damageRollFill(damage, 5)],
    }),
  );
  expect(boltStock(resolved.state)).toEqual([battleAmmunitionStock("bolt", 0)]);
  expect(
    resolveBattleSubject({ state: resolved.state, subject, fills: [] }).tag,
  ).toBe("invalid");
  expect(
    attackSubjects(resolved.state).some(
      (attack) => attack.attackDamageType === "piercing",
    ),
  ).toBe(false);
});

test("an attack prevented before its roll leaves that crossbow available for Extra Attack", () => {
  const state = crossbowBattle(1);
  const subject = crossbowSubject(state);
  const attack = attackActionOptionForSubject(state, subject);
  if (!attack) throw new Error("Expected an admitted crossbow attack.");
  const prevented = requireResolved(
    spendAttackActionForSubject(state, subject, attack, {
      kind: "attackPreventedBeforeRoll",
    }),
  ).state;
  expect(boltStock(prevented)).toEqual([battleAmmunitionStock("bolt", 1)]);
  expect(boltStock(miss(prevented, crossbowSubject(prevented)))).toEqual([
    battleAmmunitionStock("bolt", 0),
  ]);
});

function publishedLoadingWeapon(
  weaponUnitId: string,
  ammunition: LoadingWeaponFixture["ammunition"],
  grip: LoadingWeaponFixture["grip"],
): LoadingWeaponFixture {
  const weapon = unitLibrary.requireUnit(weaponUnitId);
  if (weapon.kind !== "weapon") throw new Error("Expected a weapon Unit.");
  return { weapon, ammunition, grip };
}

// The Heavy Crossbow is left out: it is Heavy, and this fixture's Dexterity
// score is below 13, so its shot needs a Disadvantage roll.
test.each([
  publishedLoadingWeapon("weapon_hand_crossbow", "bolt", "one_handed"),
  publishedLoadingWeapon("weapon_musket", "bullet", "two_handed"),
  publishedLoadingWeapon("weapon_pistol", "bullet", "one_handed"),
  publishedLoadingWeapon("weapon_blowgun", "needle", "one_handed"),
])(
  "the published $weapon.name fires one $ammunition per Attack action",
  (fixture) => {
    const state = crossbowBattle(2, false, fixture);
    const subject = crossbowSubject(state);
    const fired = miss(state, subject);
    expect(boltStock(fired)).toEqual([
      battleAmmunitionStock(fixture.ammunition, 1),
    ]);
    expect(resolveBattleSubject({ state: fired, subject, fills: [] }).tag).toBe(
      "invalid",
    );
  },
);

// SRD 5.2.1 equipment.md, Weapons table: the Blowgun deals "1 Piercing". It
// rolls no damage dice; a hit deals 1 plus the attack's damage modifier, and a
// Critical Hit doubles no dice, so it deals the same.
test.each([
  { naturalD20: 19, total: 23 },
  { naturalD20: 20, total: 24 },
])(
  "the published Blowgun hits for 1 plus its damage modifier with no damage roll (d20 $naturalD20)",
  ({ naturalD20, total }) => {
    const state = crossbowBattle(
      2,
      false,
      publishedLoadingWeapon("weapon_blowgun", "needle", "one_handed"),
    );
    const subject = crossbowSubject(state);
    const goblinHp = Number(state.combatants.get(goblinId)?.hp);
    const [targetChoice] = attackRollFills(state, subject, true);
    if (targetChoice === undefined) throw new Error("Expected a target fill.");
    const roll = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetChoice] }),
      "attackRoll",
    );
    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetChoice, attackRollFill(roll, { total, naturalD20 })],
      }),
    ).state;
    expect(Number(hit.combatants.get(goblinId)?.hp)).toBe(goblinHp - 4);
    expect(boltStock(hit)).toEqual([battleAmmunitionStock("needle", 1)]);
  },
);

// A damage rider on a Blowgun hit (Sneak Attack, Hunter's Mark) rolls only the
// rider's own dice: the Blowgun's flat 1 and the damage modifier are added once
// to the total and never to a rider's dice.
test("a damage rider on a Blowgun hit rolls only its own dice on top of the flat 1", () => {
  const state = crossbowBattle(
    2,
    false,
    publishedLoadingWeapon("weapon_blowgun", "needle", "one_handed"),
  );
  const fighter = state.combatants.get(fighterId);
  if (fighter?.origin.kind !== "character" || fighter.origin.attack === null)
    throw new Error("Expected the fighter's Blowgun attack.");
  const blowgun = fighter.origin.attack;
  const subject = crossbowSubject(state);
  const [targetChoice] = attackRollFills(state, subject, true);
  if (targetChoice === undefined) throw new Error("Expected a target fill.");
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [targetChoice] }),
    "attackRoll",
  );
  const procedureRef = battleProcedureExecutionRefForTest("blowgun-rider");
  const rider: AttackDamageRider = {
    attackerId: fighterId,
    procedureRef,
    optional: false,
    damage: { dice: 2, dieSize: 6, damageType: "piercing" },
  };
  expect(weaponDamageComponent(blowgun, true)).toBeNull();
  expect(attackDamageComponents(blowgun, false)).toEqual([]);
  expect(attackDamageComponents(blowgun, true, undefined, [rider])).toEqual([
    { expr: { dice: 4, dieSize: 6 }, damageType: "piercing" },
  ]);
  const totals = attackDamageByType(
    state,
    fighter,
    blowgun,
    procedureRef,
    {
      kind: "rolledDice",
      holeId: roll.holeId,
      value: rolledDiceGroups([[3, 4]]),
    },
    { tag: "notOffered" },
    false,
    undefined,
    [rider],
  );
  expect(totals.get("piercing")).toBe(1 + 3 + 3 + 4);
});
