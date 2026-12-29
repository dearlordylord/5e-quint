import {
  attackBonus,
  difficultyClass,
  proficiencyBonus,
} from "@dnd/shared/types";
import type { WeaponProficiency } from "@dnd/surface/surface/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleId,
  characterSeed,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  fighterId,
  goblinId,
  sneakAttackFeature,
  spellRecord,
  startBattleSessionRight,
  testCharacterD20Statistics,
  testDaggerAttack,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

export const tripRayParticipants = { W: wizardId, R: fighterId, V: goblinId };

function warlockSpellcasting(count: number, proficiency: number) {
  return {
    ...wizardSpellcasting({
      className: "warlock",
      cantrips: [],
      preparedSpells: [spellRecord("hellish_rebuke")],
    }),
    proficiencyBonus: proficiencyBonus(proficiency),
    spellSlots: [{ slotPool: "pactMagic" as const, spellLevel: 1, count }],
  };
}

export function tripRayBattle(tempHp: number) {
  const { W, R, V } = tripRayParticipants;
  const rogueSeed = characterSeed({
    combatantId: R,
    displayName: "Dagger Rogue",
    initiative: 20,
    classLevels: [
      { className: "rogue", level: 5 },
      { className: "warlock", level: 1 },
    ],
    d20Statistics: testCharacterD20Statistics({ dex: 16, cha: 16 }),
    unitFeatures: [
      sneakAttackFeature({ classLevel: 5 }),
      cunningStrikeFeature(),
    ],
    characterUnitRefs: cunningStrikeUnitRefs(),
    attack: {
      ...testDaggerAttack(),
      ability: "dex",
      attackBonus: attackBonus(6),
    },
    currentHp: 30,
    maxHp: 30,
    spellcasting: warlockSpellcasting(1, 3),
  });
  const session = startBattleSessionRight({
    battleId: battleId("trip-ray-rebuke"),
    combatants: [
      characterSeed({
        combatantId: W,
        displayName: "Ray Wizard",
        initiative: 30,
        attack: null,
        d20Statistics: testCharacterD20Statistics({ int: 16 }),
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
        }),
      }),
      {
        ...rogueSeed,
        creatureInit: {
          ...rogueSeed.creatureInit,
          weaponProficiencies: [
            { kind: "weapon_category", category: "simple" },
          ] satisfies readonly WeaponProficiency[],
        },
      },
      characterSeed({
        combatantId: V,
        displayName: "Trip Victim",
        initiative: 10,
        attack: null,
        classLevels: [{ className: "warlock", level: 2 }],
        d20Statistics: testCharacterD20Statistics({ con: 18, cha: 16 }),
        currentHp: 24,
        maxHp: 24,
        tempHp,
        spellcasting: warlockSpellcasting(2, 2),
      }),
    ],
  });

  // The Rogue enters this encounter hidden, giving the Dagger hit Advantage.
  const rogue = session.state.combatants.get(R);
  if (rogue === undefined) throw Error("Expected the Dagger Rogue.");
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(R, {
        ...rogue,
        hidden: { discoveryDc: difficultyClass(16) },
      }),
    },
  });
}
