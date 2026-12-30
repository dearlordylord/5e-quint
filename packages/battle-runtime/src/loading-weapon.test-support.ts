import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { WeaponRecord } from "@dnd/surface/surface/types";
import { movementFeet } from "@dnd/shared/types";
import crossbowInput from "../../surface/content/weapon_light_crossbow.json";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import {
  actionSurgeResource,
  admitCharacterWeaponAttackExecutionWeapon,
  attackRollFill,
  attackTargetFill,
  battleAbilityModifier,
  battleId,
  battleObjectId,
  characterSeed,
  discoverBattleActCandidates,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { extraAttackBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";

export const firstCrossbow = battleObjectId("crossbow:first");
export const secondCrossbow = battleObjectId("crossbow:second");

/** A published Loading weapon, its ammunition and the grip it is held with. */
export type LoadingWeaponFixture = {
  readonly weapon: WeaponRecord;
  readonly ammunition: Parameters<typeof battleAmmunitionStock>[0];
  readonly grip: "one_handed" | "two_handed";
};

function lightCrossbowFixture(): LoadingWeaponFixture {
  const crossbow = decodeUnitRecordSync(crossbowInput);
  if (crossbow.kind !== "weapon") throw new Error("Expected a weapon Unit.");
  return { weapon: crossbow, ammunition: "bolt", grip: "two_handed" };
}

export function crossbowBattle(
  bolts: number,
  hasSpare = false,
  fixture: LoadingWeaponFixture = lightCrossbowFixture(),
) {
  const crossbow = fixture.weapon;
  const attackWith = (itemId: typeof firstCrossbow) => ({
    kind: "weapon" as const,
    ...admitCharacterWeaponAttackExecutionWeapon(crossbow, itemId),
    ability: "dex" as const,
    abilityModifier: battleAbilityModifier(3),
  });
  return startBattleSessionRight({
    battleId: battleId("battle:loading-weapon"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevel: 5,
        characterUnitRefs: [
          { unit: crossbow, supportProfiles: [] },
          extraAttackBattleUnitRef(),
        ],
        resources: [actionSurgeResource()],
        attack: attackWith(firstCrossbow),
        ...(hasSpare
          ? {
              otherOwnedWeapons: [
                { itemId: secondCrossbow, attack: attackWith(secondCrossbow) },
              ],
            }
          : {}),
        selectedLoadout: {
          weapon: {
            itemId: firstCrossbow,
            unitId: crossbow.id,
            grip: fixture.grip,
          },
        },
        ammunitionStocks: [battleAmmunitionStock(fixture.ammunition, bolts)],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  }).state;
}

export type AttackSubject = Extract<
  BattleSubject,
  { tag: "action"; action: "attack" }
>;

export function attackSubjects(state: BattleState) {
  return discoverBattleActCandidates(state).flatMap(({ subject }) =>
    subject.actorId === fighterId &&
    subject.tag === "action" &&
    subject.action === "attack" &&
    subject.attackAbility !== undefined
      ? [subject]
      : [],
  );
}

type CharacterAttackSubject = Extract<
  AttackSubject,
  { readonly attackAbility: unknown }
>;

export function crossbowSubject(state: BattleState): CharacterAttackSubject {
  const actor = state.combatants.get(fighterId);
  const weapon =
    actor?.origin.kind === "character" ? actor.origin.attack : null;
  if (weapon?.weaponObjectId !== firstCrossbow) {
    throw new Error("Expected the first crossbow in the active loadout.");
  }
  const subject = attackSubjects(state).find(
    (attack): attack is CharacterAttackSubject =>
      attack.attackAbility !== undefined &&
      attack.procedureRef === weapon.procedureRef &&
      attack.weaponChange === undefined,
  );
  if (!subject) throw new Error("Expected a crossbow shot.");
  return subject;
}

export function attackRollFills(
  state: BattleState,
  subject: AttackSubject,
  hit: boolean,
) {
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const targetChoice = attackTargetFill(
    target,
    fighterId,
    goblinId,
    subject,
    [],
    movementFeet(5),
  );
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [targetChoice] }),
    "attackRoll",
  );
  return [
    targetChoice,
    attackRollFill(
      roll,
      hit ? { total: 23, naturalD20: 19 } : { total: 1, naturalD20: 1 },
    ),
  ];
}

export function miss(state: BattleState, subject: AttackSubject) {
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: attackRollFills(state, subject, false),
    }),
  ).state;
}

export function boltStock(state: BattleState) {
  return state.combatants.get(fighterId)?.ammunitionStocks;
}
