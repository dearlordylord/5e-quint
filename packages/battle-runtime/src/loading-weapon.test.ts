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
import {
  damageRollFill,
  discoverBattleActCandidates,
  fighterId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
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
