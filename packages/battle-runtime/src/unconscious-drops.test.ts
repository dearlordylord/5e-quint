// rules-glossary.md:1507 (Unconscious): "You have the Incapacitated and Prone
// conditions, and you drop whatever you're holding. When this condition ends,
// you remain Prone."
//
// What is held: weapons in hand and an item in hand (equipment.md:2170, "A
// weapon must be held"). What is not: a Shield, "strapped to the arm" on the
// same line, which only the Utilize action doffs (equipment.md:579); natural
// weapons; an Unarmed Strike. A grapple ends with the Incapacitated condition
// (rules-glossary.md, Grappling), and Flame Blade with its Concentration.
//
// Picking a fallen weapon up is the turn's one free object interaction, and
// another takes the Utilize action (playing-the-game.md, "Interacting with
// Things"; ASSUMPTIONS A60).
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  answered,
  begun,
  openedPlay,
  playedThrough,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  battleAfterFailedSleepInitialSave,
  battleAfterGoblinFailedSleepRepeatSave,
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleObjectId,
  battleResolutionHolesForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFill,
  deathSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  requireResolved,
  shakeAwakeGoblinFromSleep,
  startBattleSessionRight,
  testBattleCreatureStateWithConditions,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testDaggerAttack,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { heldItemBattleObjectId } from "./battle-reducer/character-effective-loadout.ts";
import {
  heldPotion,
  ownedItemInstanceId,
} from "./battle-reducer/held-potion.test-support.ts";
import {
  characterEffectiveLoadout,
  discoverBattleActs,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  resolveBattleSubject,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleObjectId,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { zeroAbilityWeaponAttack } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { bonusSpellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";

type Seed = Partial<Parameters<typeof characterSeed>[0]>;

// The Fighter strikes with a Longsword, and the victim has the next turn.
const strikerId = fighterId;
const victimId = goblinId;
const swordId = battleObjectId("main:weapon_longsword");
const daggerId = battleObjectId("off:weapon_dagger");
const shieldId = battleObjectId("shield:equipment_shield");
const sword = {
  itemId: swordId,
  unitId: unitId("weapon_longsword"),
  grip: "one_handed",
} as const;

const battle = (victim: Seed) =>
  openedPlay(
    startBattleSessionRight({
      battleId: battleId("unconscious-drops"),
      combatants: [
        characterSeed({ combatantId: strikerId, initiative: 20 }),
        characterSeed({
          currentHp: 3,
          maxHp: 12,
          ...victim,
          combatantId: victimId,
          initiative: 10,
        }),
      ],
    }),
  );

type Disposition = Extract<
  BattleHole,
  { readonly kind: "attackDamageDisposition" }
>["choices"][number]["kind"];
type Fight = { readonly striker: CombatantId; readonly victim: CombatantId };

/** 8 on the die takes the victim from 3 Hit Points to 0, with too little left to kill. */
const strikes =
  (
    disposition: Disposition,
    { striker, victim }: Fight = { striker: strikerId, victim: victimId },
  ) =>
  (hole: BattleHole): BattleFill => {
    switch (hole.kind) {
      case "targetChoice":
        return attackTargetFill(hole, striker, victim);
      case "attackRoll":
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      case "rolledDice":
        return damageRollFill(hole, 8);
      case "attackDamageDisposition":
        return attackDamageDispositionFill(
          hole,
          required(
            hole.choices.find(({ kind }) => kind === disposition),
            disposition,
          ),
        );
      case "concentrationSavingThrow":
        return concentrationSavingThrowFill(hole, true);
      default:
        throw new Error(`Unexpected question ${hole.kind}.`);
    }
  };

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Expected ${what}.`);
  return value;
}

/** The attacks with a weapon that is in hand already. */
const weaponAttacks = ({ session }: BattlePlay) =>
  discoverBattleActs(session).filter(
    ({ subject, summary }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.weaponChange === undefined &&
      !summary.includes("Unarmed"),
  );
/**
 * What the attacks equip first. "Equipping a weapon includes drawing it from a
 * sheath or picking it up" (rules-glossary.md, Attack [Action]).
 */
const equippedByAttacks = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "action" &&
    subject.action === "attack" &&
    subject.weaponChange?.kind === "equip"
      ? [subject.weaponChange.objectId]
      : [],
  );
const pickUps = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" &&
    act.subject.command === "pickUpHeldWeapon"
      ? [{ act, objectId: act.subject.objectId }]
      : [],
  );
const turnEnd = ({ session }: BattlePlay): AvailableBattleAct =>
  required(
    discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === "endTurn",
    ),
    "End Turn",
  );

const struck = (
  play: BattlePlay,
  disposition: Disposition = "ordinaryDamage",
  fight?: Fight,
) =>
  playedThrough(
    play,
    required(weaponAttacks(play)[0], "a weapon attack"),
    strikes(disposition, fight),
  );

/** The striker ends its turn, and the dying victim rolls a 20: "you regain 1 Hit Point." */
const wakes = (play: BattlePlay) =>
  playedThrough(play, turnEnd(play), (hole) => deathSavingThrowFill(hole, 20));

const picksUp = (play: BattlePlay, objectId: BattleObjectId) =>
  playedThrough(
    play,
    required(
      pickUps(play).find((pickUp) => pickUp.objectId === objectId)?.act,
      `a way to pick up ${objectId}`,
    ),
    (hole) => {
      if (hole.kind !== "objectInteractionRuling")
        throw new Error(`Unexpected question ${hole.kind}.`);
      return {
        kind: "objectInteractionRuling",
        holeId: hole.holeId,
        value: { requiresUtilize: false },
      };
    },
  );

const creature = (state: BattleState, id = victimId) =>
  required(state.combatants.get(id), id);
const fallen = (state: BattleState, id = victimId) =>
  [...(state.objectCustody.get(id) ?? [])].flatMap(([objectId, custody]) =>
    custody.kind === "onGround" ? [objectId] : [],
  );
const inHand = (state: BattleState) => {
  const victim = creature(state);
  if (victim.origin.kind !== "character")
    throw new Error("Expected a character.");
  return Object.keys(
    characterEffectiveLoadout(state, { ...victim, origin: victim.origin }),
  );
};
const isUnconscious = (state: BattleState) =>
  combatantConditions(state, creature(state)).unconscious;
const stateOf = ({ session }: BattlePlay) => session.state;

/** What a host saves and opens again: the battle with its open question. */
function reopened({ session, pending }: BattlePlay): BattleState {
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(session, pending?.transaction ?? null),
  );
  const restored = restoreBattleRuntimeContinuation(structuredClone(saved));
  return Result.getOrThrow(restored).session.state;
}

describe("a character that falls to 0 Hit Points", () => {
  test("drops its weapon, and picks it up for the free interaction before it attacks", () => {
    const down = struck(battle({}));
    expect(creature(stateOf(down)).hp).toBe(0);
    expect(fallen(stateOf(down))).toEqual([swordId]);
    expect(reopened(down)).toEqual(stateOf(down));

    const up = wakes(down);
    expect(creature(stateOf(up)).hp).toBe(1);
    expect(isUnconscious(stateOf(up))).toBe(false);
    expect(weaponAttacks(up)).toEqual([]);
    expect(pickUps(up).map(({ objectId }) => objectId)).toEqual([swordId]);
    expect(new Set(equippedByAttacks(up))).toEqual(new Set([swordId]));

    const armed = picksUp(up, swordId);
    expect(fallen(stateOf(armed))).toEqual([]);
    expect(stateOf(armed).currentTurnResources).toMatchObject({
      objectInteraction: "spent",
      actionTakenThisTurn: false,
    });
    expect(weaponAttacks(armed)).toHaveLength(1);
  });

  test("still has it on the ground when the battle is saved at the question of the pick-up", () => {
    const up = wakes(struck(battle({})));
    const asked = begun(up, required(pickUps(up)[0], "a pick-up").act);
    expect(asked.pending?.holes.map(({ kind }) => kind)).toEqual([
      "objectInteractionRuling",
    ]);
    expect(fallen(reopened(asked))).toEqual([swordId]);
  });

  test("saved at its Death Saving Throw, has dropped its weapon", () => {
    const down = struck(battle({}));
    const asked = begun(down, turnEnd(down));
    expect(asked.pending?.holes.map(({ kind }) => kind)).toEqual([
      "deathSavingThrow",
    ]);
    expect(fallen(reopened(asked))).toEqual([swordId]);
    const [hole] = asked.pending?.holes ?? [];
    const up = answered(
      asked,
      deathSavingThrowFill(required(hole, "a question"), 20),
    );
    expect(weaponAttacks(up)).toEqual([]);
  });

  test("drops both weapons, and the second takes the Utilize action", () => {
    const up = wakes(
      struck(
        battle({
          selectedLoadout: {
            weapon: sword,
            offHandWeapon: {
              itemId: daggerId,
              unitId: unitId("weapon_dagger"),
            },
          },
          offHandAttack: testDaggerAttack(),
        }),
      ),
    );
    expect(new Set(fallen(stateOf(up)))).toEqual(new Set([swordId, daggerId]));
    expect(weaponAttacks(up)).toEqual([]);

    const both = picksUp(picksUp(up, swordId), daggerId);
    expect(fallen(stateOf(both))).toEqual([]);
    expect(stateOf(both).currentTurnResources).toMatchObject({
      objectInteraction: "spent",
      actionTakenThisTurn: true,
    });
    expect(weaponAttacks(both)).toEqual([]);
  });

  test("keeps the Shield on its arm", () => {
    const start = battle({
      selectedLoadout: {
        weapon: sword,
        shield: { itemId: shieldId, unitId: unitId("equipment_shield") },
      },
    });
    const down = struck(start);
    expect(inHand(stateOf(start))).toEqual(["shield", "weapon"]);
    expect(fallen(stateOf(down))).toEqual([swordId]);
    expect(inHand(stateOf(down))).toEqual(["shield"]);
  });

  test("drops the item in its hand", () => {
    const instanceId = ownedItemInstanceId("potion:held");
    const victim = characterSeed({
      combatantId: victimId,
      initiative: 10,
      currentHp: 3,
      maxHp: 12,
      selectedLoadout: {
        weapon: sword,
        heldItem: { instanceId, hand: "left" },
      },
    });
    const down = struck(
      openedPlay(
        startBattleSessionRight({
          battleId: battleId("unconscious-drops-item"),
          combatants: [
            characterSeed({ combatantId: strikerId, initiative: 20 }),
            {
              ...victim,
              creatureInit: {
                ...victim.creatureInit,
                heldConsumable: heldPotion("potion_of_healing"),
              },
            },
          ],
        }),
      ),
    );
    const { origin } = creature(stateOf(down));
    if (origin.kind !== "character") throw new Error("Expected a character.");
    expect(new Set(fallen(stateOf(down)))).toEqual(
      new Set([
        swordId,
        heldItemBattleObjectId(origin.execution.scopeRef, instanceId),
      ]),
    );
  });

  test("reports what it dropped once, with the blow that felled it", () => {
    const play = battle({});
    const { subject } = required(weaponAttacks(play)[0], "a weapon attack");
    const fills: BattleFill[] = [];
    const strike = () =>
      resolveBattleSubject({ state: stateOf(play), subject, fills });
    let result = strike();
    while (result.tag === "needsHoles") {
      const [hole] = battleResolutionHolesForTest(result);
      fills.push(strikes("ordinaryDamage")(required(hole, "a question")));
      result = strike();
    }
    const down = requireResolved(result);
    const source = { kind: "unconscious" };
    expect(down.droppedObjects).toEqual([
      { kind: "objectDropped", actorId: victimId, objectId: swordId, source },
    ]);
    expect(down.state.objectCustody.get(victimId)?.get(swordId)).toMatchObject({
      kind: "onGround",
      source,
    });
    const gripped = requireResolved(
      resolveBattleSubject({
        state: down.state,
        subject: {
          tag: "runtimeCommand",
          actorId: strikerId,
          command: "changeWeaponGrip",
          grip: "two_handed",
        },
        fills: [],
      }),
    );
    expect(gripped.droppedObjects).toBeUndefined();
  });
});

test("a character knocked out at 1 Hit Point drops its weapon", () => {
  const down = struck(battle({}), "knockOut");
  expect(creature(stateOf(down)).hp).toBe(1);
  expect(isUnconscious(stateOf(down))).toBe(true);
  expect(fallen(stateOf(down))).toEqual([swordId]);
});

// "drop to 1 Hit Point instead": never Unconscious.
test("Relentless Endurance keeps the weapon in hand", () => {
  const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
  const start = battle({
    resources: [{ unit: endurance }],
    characterUnitRefs: [supportedBattleUnitRef(endurance)],
  });
  const kept = struck(start, "zeroHitPointReplacement");
  expect(creature(stateOf(kept)).hp).toBe(1);
  expect(fallen(stateOf(kept))).toEqual([]);
});

describe("Sleep", () => {
  const input = { battle: "unconscious-drops-sleep", helperInitiative: 5 };

  test("only Incapacitated by the first save, its target keeps the weapon", () => {
    expect(fallen(battleAfterFailedSleepInitialSave(input))).toEqual([]);
  });

  test("Unconscious by the second save, it drops the weapon and wakes without it", () => {
    const asleep = battleAfterGoblinFailedSleepRepeatSave(input);
    expect(fallen(asleep)).toEqual([swordId]);
    expect(fallen(shakeAwakeGoblinFromSleep(asleep))).toEqual([swordId]);
  });
});

/** The state once the striker's turn ends with this creature Unconscious. */
const afterUnconscious = (state: BattleState): BattleState => {
  const victim = creature(state);
  return requireResolved(
    endTurn({
      state: {
        ...state,
        combatants: new Map(state.combatants).set(
          victimId,
          testBattleCreatureStateWithConditions(victim, {
            ...victim.standaloneConditions,
            unconscious: true,
            prone: true,
          }),
        ),
      },
      actorId: strikerId,
    }),
  ).state;
};

describe("a creature with nothing that it could drop", () => {
  test("a monster keeps its attacks, which its stat block doesn't put in a hand", () => {
    const { state } = startBattleSessionRight({
      battleId: battleId("unconscious-drops-monster"),
      combatants: [
        characterSeed({ combatantId: strikerId, initiative: 20 }),
        statBlockCreatureInit({ combatantId: victimId, initiative: 10 }),
      ],
    });
    expect(afterUnconscious(state).objectCustody.size).toBe(0);
  });

  // Gaseous Form: "any objects it was carrying or holding can't be dropped".
  test("a misty cloud keeps what it holds until the spell ends", () => {
    const { state } = battle({}).session;
    expect(
      fallen(afterUnconscious(withMistCloudForm(state, victimId))),
    ).toEqual([]);
    expect(fallen(afterUnconscious(state))).toEqual([swordId]);
  });
});

test("a character that enters the battle Unconscious lies beside its weapon", () => {
  const start = battle({ currentHp: 0 });
  expect(isUnconscious(stateOf(start))).toBe(true);
  expect(fallen(stateOf(start))).toEqual([swordId]);
  expect(weaponAttacks(wakes(start))).toEqual([]);
});

describe("a spell on or in the hand", () => {
  const felled = (
    spellId: "shillelagh" | "flame_blade",
    weapon: "weapon_quarterstaff" | "weapon_longsword",
  ) => {
    const session = spellBattle({
      cantrips: spellId === "shillelagh" ? [spellRecord(spellId)] : [],
      preparedSpells: spellId === "shillelagh" ? [] : [spellRecord(spellId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "druid", level: classLevel(3) }],
      casterHp: 3,
      casterMaxHp: 12,
      attack: zeroAbilityWeaponAttack(weapon),
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const cast = begun(
      openedPlay(session),
      bonusSpellAct({ session, spellId }),
    );
    const struckDown = struck(
      playedThrough(cast, turnEnd(cast), () => {
        throw new Error("Expected no question.");
      }),
      "ordinaryDamage",
      { striker: spellTargetId, victim: spellCasterId },
    );
    return { cast, up: wakes(struckDown) };
  };
  const effects = (play: BattlePlay) =>
    creature(stateOf(play), spellCasterId).activeEffects.map(
      ({ kind }) => kind,
    );

  // spells.md:4939: "The spell ends early if you cast it again or if you let go
  // of the weapon."
  test("Shillelagh ends with the grip on its weapon", () => {
    const { cast, up } = felled("shillelagh", "weapon_quarterstaff");
    expect(effects(cast)).toContain("spellWeaponAttackOverride");
    const [staffId] = fallen(stateOf(up), spellCasterId);
    const armed = picksUp(up, required(staffId, "a fallen staff"));
    expect(effects(armed)).not.toContain("spellWeaponAttackOverride");
  });

  // spells.md:2496: "If you let go of the blade, it disappears". It needs
  // Concentration, which the Incapacitated condition ends.
  test("Flame Blade is gone and leaves nothing on the ground", () => {
    const { cast, up } = felled("flame_blade", "weapon_longsword");
    expect(effects(cast)).toContain("spellCreatedHeldObject");
    expect(effects(up)).not.toContain("spellCreatedHeldObject");
    expect(fallen(stateOf(up), spellCasterId)).toHaveLength(1);
  });
});
