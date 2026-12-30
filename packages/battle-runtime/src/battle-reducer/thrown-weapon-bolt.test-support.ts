// A battle in which somebody throws a Javelin of Lightning, and what a table
// answers when it becomes a bolt.
import { unitId } from "@dnd/shared/game-facts";
import { DifficultyClass, movementFeet } from "@dnd/shared/types";

import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  battleId,
  battleObjectId,
  battleTablePositionId,
  characterSeed,
  combatantId,
  findHole,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  testCharacterWeaponAttackForUnit,
  testDaggerAttack,
  unitLibrary,
} from "../battle-runtime.test-support.ts";
import type { BattleHole, BattleState } from "../battle-state-execution.ts";
import type { WeaponThrownBoltTemplateMagic } from "../character-weapon-execution-schema.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type CombatantId,
} from "../index.ts";
import { ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE } from "../unit-feature-support.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import {
  characterBoundWeaponAttacks,
  isCharacterBattleCreatureState,
} from "./creature-state-queries.ts";

export type BoltState = WeaponThrownBoltTemplateMagic["boltState"];

export const javelinUnitId = unitId("weapon_javelin");

/** The attack of a Javelin of Lightning, with its bolt ready or spent. */
export function javelinOfLightning(boltState: BoltState = "ready") {
  const attack = testCharacterWeaponAttackForUnit(javelinUnitId);
  const magic: WeaponThrownBoltTemplateMagic = {
    kind: "thrownBoltTemplate",
    templateUnitId: unitId("magic_item_javelin_of_lightning"),
    variantId: "magic_item_javelin_of_lightning",
    hitDamageType: { from: "piercing", to: "lightning" },
    bolt: {
      targetRangeFeet: movementFeet(120),
      lineWidthFeet: movementFeet(5),
      save: { ability: "dex", dc: DifficultyClass.make(13) },
      damage: { damageType: "lightning", dice: 4, dieSize: 6 },
    },
    boltState,
  };
  return {
    ...attack,
    weapon: { ...attack.weapon, magic },
  };
}

export const throwerId = combatantId("bolt-thrower");
export const targetId = combatantId("bolt-target");
export const behindId = combatantId("bolt-behind");
export const javelinId = battleObjectId("main:weapon_javelin");
export const secondJavelinId = battleObjectId("main:weapon_javelin#2");
export const offHandJavelinId = battleObjectId("off:weapon_javelin");
export const daggerId = battleObjectId("main:weapon_dagger");

type Seed = Omit<Partial<Parameters<typeof characterSeed>[0]>, "combatantId">;

export const held = (boltState?: BoltState): Seed => ({
  attack: javelinOfLightning(boltState),
  selectedLoadout: {
    weapon: { itemId: javelinId, unitId: javelinUnitId, grip: "one_handed" },
  },
});

/** A Dagger in hand and Javelins of Lightning at the belt. */
export const carried = (...boltStates: readonly BoltState[]): Seed => {
  const [first, ...others] = boltStates.map((boltState, index) => {
    const itemId = index === 0 ? javelinId : secondJavelinId;
    return { itemId, attack: javelinOfLightning(boltState) };
  });
  if (first === undefined) throw new Error("Expected a javelin to carry.");
  return {
    attack: testDaggerAttack(),
    selectedLoadout: {
      weapon: {
        itemId: daggerId,
        unitId: unitId("weapon_dagger"),
        grip: "one_handed",
      },
    },
    otherOwnedWeapons: [first, ...others],
  };
};

/** A Javelin of Lightning in hand and another at the belt. */
export const heldAndCarried = (
  inHand?: BoltState,
  atBelt?: BoltState,
): Seed => ({
  ...held(inHand),
  otherOwnedWeapons: [
    { itemId: secondJavelinId, attack: javelinOfLightning(atBelt) },
  ],
});

/** Javelins of Lightning at the belt and in the off hand, beside a Dagger. */
export function handsFull(
  atBelt: BoltState,
  inHand: BoltState = "spentUntilDawn",
): Seed {
  const belt = carried(atBelt);
  return {
    ...belt,
    offHandAttack: javelinOfLightning(inHand),
    selectedLoadout: {
      ...belt.selectedLoadout,
      offHandWeapon: { itemId: offHandJavelinId, unitId: javelinUnitId },
    },
  };
}

export const extraAttack: NonNullable<Seed["characterUnitRefs"]>[number] = {
  unit: unitLibrary.requireUnit("fighter_extra_attack"),
  supportProfiles: [
    {
      kind: ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
      additionalAttacks: 1,
    },
  ],
};

export function boltSession(
  thrower: Seed = held(),
  hitPoints = { currentHp: 60, maxHp: 60 },
): BattleRuntimeSession {
  const other = { ...hitPoints, attack: null };
  return startBattleSessionRight({
    battleId: battleId("battle:javelin-of-lightning"),
    combatants: [
      characterSeed({ initiative: 20, ...thrower, combatantId: throwerId }),
      characterSeed({ ...other, initiative: 10, combatantId: targetId }),
      characterSeed({ ...other, initiative: 5, combatantId: behindId }),
    ],
  });
}

export function bolts(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const { subject, initialHoles } = act;
    return subject.tag === "runtimeCommand" &&
      subject.command === "throwWeaponAsBolt"
      ? [{ act, subject, hole: findHole(initialHoles, "savingThrowOutcome") }]
      : [];
  });
}

export function boltOf(session: BattleRuntimeSession) {
  const [act] = bolts(session);
  if (act === undefined) throw new Error("Expected a bolt.");
  return act;
}

/** The creatures in the Line, by whether each one saved. */
export function lineFill(
  hole: BattleHole,
  saved: readonly (readonly [CombatantId, boolean])[],
  originAnchorId = throwerId,
) {
  const { value, ...fill } = savingThrowOutcomeFill(
    hole,
    saved.map(([id, succeeded]) => ({
      targetId: id,
      succeeded,
      withoutRoll: true as const,
    })),
  );
  return {
    ...fill,
    value: {
      area: { originAnchorId, affectedTargetIds: saved.map(([id]) => id) },
      outcomes: value.outcomes,
    },
  };
}

export function thrower(state: BattleState) {
  const creature = requireCombatant(state, throwerId);
  if (!isCharacterBattleCreatureState(creature))
    throw new Error("Expected a character.");
  return creature;
}

/** What each of the thrower's javelins has left, by its object. */
export function boltStates(state: BattleState) {
  return Object.fromEntries(
    characterBoundWeaponAttacks(thrower(state)).flatMap(
      ({ weaponObjectId, weapon: { magic } }) =>
        magic?.kind === "thrownBoltTemplate"
          ? [[weaponObjectId, magic.boltState]]
          : [],
    ),
  );
}

/** The javelin from the thrower's hand lies on the ground. */
export function onGround(session: BattleRuntimeSession): BattleRuntimeSession {
  const placed = battleStateWithGroundObjects(session.state, [
    {
      actorId: throwerId,
      objectId: javelinId,
      positionId: battleTablePositionId("javelin-ground"),
      source: { kind: "attackWeaponChange" },
    },
  ]);
  if (placed.tag !== "applied") throw new Error("Expected it to fall.");
  return battleRuntimeSessionWithState(session, placed.state);
}
