// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-sacred-weapon
// RAW: .references/srd-5.2.1/classes.md, Paladin, Level 3: Sacred Weapon.
import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  type BattleHole,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireHoleFromList,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("combatant:sacred-weapon-paladin");
const ogreId = combatantId("combatant:sacred-weapon-ogre");

/** An Oath of Devotion Paladin with a Longsword against an Ogre. */
function paladinBattle(level: 3 | 5): BattleRuntimeSession {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:sacred-weapon-paladin-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), level),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "class_subclass_choice") {
        return [creationChoiceOptionId("subclass_paladin_oath_of_devotion")];
      }
      if (
        source.choiceKey === "class_equipment_choice" ||
        source.choiceKey === "background_equipment_choice"
      ) {
        return [creationChoiceOptionId("option_b")];
      }
      if (source.choiceKey === "equipment_purchase") {
        return [creationChoiceOptionId("weapon_longsword")];
      }
      return undefined;
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Paladin: ${result.tag}`);
  return battleSessionFromSheets({
    battleIdText: `battle:sacred-weapon-attack-action-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:sacred-weapon-paladin-${level}`,
        combatantId: paladinId,
        build: result.build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        ogreId,
        5,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

function resolved(result: BattleRuntimeResolutionResult): BattleRuntimeSession {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected resolved, got ${result.tag}${result.tag === "invalid" ? `: ${result.message}` : ""}.`,
    );
  }
  return result.session;
}

function holes(result: BattleRuntimeResolutionResult): readonly BattleHole[] {
  if (
    result.tag !== "needsHoles" ||
    result.envelope.frontier.kind !== "holes"
  ) {
    throw new Error(
      `Expected holes, got ${result.tag}${result.tag === "invalid" ? `: ${result.message}` : ""}.`,
    );
  }
  return result.envelope.frontier.holes;
}

const sacredWeaponAct = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).find(
    (act) =>
      battleActUnitPresentation(act)?.unitId === "paladin_sacred_weapon" &&
      act.subject.tag === "unitFeatureHeldWeaponActivation",
  );

function activatesSacredWeapon(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const act = sacredWeaponAct(session);
  if (act === undefined) throw new Error("Expected Sacred Weapon.");
  return resolved(
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills: [] }),
  );
}

const longswordAttacks = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).filter(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === paladinId,
  );

/** The Longsword attack against the Ogre, up to its attack roll. */
function longswordAttackRoll(session: BattleRuntimeSession) {
  const subject = attackSubject(session, paladinId, "Longsword");
  const target = attackTargetFill(
    requireHoleFromList(
      holes(resolveBattleRuntimeSubject({ session, subject, fills: [] })),
      "targetChoice",
    ),
    paladinId,
    ogreId,
    "Longsword",
  );
  const roll = requireHoleFromList(
    holes(resolveBattleRuntimeSubject({ session, subject, fills: [target] })),
    "attackRoll",
  );
  return { subject, target, roll };
}

/** A Longsword attack that misses the Ogre. */
function missesWithLongsword(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const { subject, target, roll } = longswordAttackRoll(session);
  return resolved(
    resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [target, attackRollFill(roll, { total: 3, naturalD20: 2 })],
    }),
  );
}

// Grapple and Shove are Unarmed Strikes, so they are attacks of the action.
const nonAttackActions = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).filter(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.actorId === paladinId &&
      act.subject.action !== "attack" &&
      act.subject.action !== "grapple" &&
      act.subject.action !== "shove",
  );

// classes.md, Level 3: Sacred Weapon: "When you take the Attack action, you
// can expend one use of your Channel Divinity to imbue one Melee weapon that
// you are holding with positive energy. For 10 minutes or until you use this
// feature again, you add your Charisma modifier to attack rolls you make with
// that weapon (minimum bonus of +1)".
describe("Sacred Weapon opens the Attack action", () => {
  test.each([
    [3, 1],
    [5, 2],
  ] as const)(
    "a Paladin %i has all %i attacks of the Attack action after it, with the bonus",
    (level, attacks) => {
      const before = paladinBattle(level);
      const plainBonus = Number(longswordAttackRoll(before).roll.attackBonus);
      let session = activatesSacredWeapon(before);
      const imbuedBonus = Number(longswordAttackRoll(session).roll.attackBonus);
      expect(imbuedBonus).toBeGreaterThanOrEqual(plainBonus + 1);
      expect(nonAttackActions(session)).toEqual([]);
      expect(sacredWeaponAct(session)).toBeUndefined();
      for (let attack = 0; attack < attacks; attack += 1) {
        expect(longswordAttacks(session)).not.toEqual([]);
        expect(Number(longswordAttackRoll(session).roll.attackBonus)).toBe(
          imbuedBonus,
        );
        session = missesWithLongsword(session);
      }
      expect(longswordAttacks(session)).toEqual([]);
    },
  );

  test("a Paladin 5 who has attacked once can't start Sacred Weapon on the second attack", () => {
    const attacked = missesWithLongsword(paladinBattle(5));
    expect(longswordAttacks(attacked)).not.toEqual([]);
    expect(sacredWeaponAct(attacked)).toBeUndefined();
  });

  test("a Paladin who took another action has no Sacred Weapon", () => {
    const session = paladinBattle(3);
    const dodge = discoverBattleActs(session).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.actorId === paladinId &&
        act.subject.action === "dodge",
    );
    if (dodge === undefined) throw new Error("Expected Dodge.");
    const dodged = resolved(
      resolveBattleRuntimeSubject({
        session,
        subject: dodge.subject,
        fills: [],
      }),
    );
    expect(sacredWeaponAct(dodged)).toBeUndefined();
    expect(longswordAttacks(dodged)).toEqual([]);
  });
});
