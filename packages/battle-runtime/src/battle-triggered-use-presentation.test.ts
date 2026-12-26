// SRD 5.2.1 classes.md:7040, Sneak Attack: "Once per turn, you can deal an
// extra 1d6 damage to one creature you hit". The hit asks whether to use it;
// the tools name the feature in that question. Divine Smite and Searing Smite
// (spells.md) are cast "immediately after hitting a target"; each names its
// spell.
import { describe, expect, test } from "vitest";
import {
  allyBesideTargetFactForTest,
  attackDamageUseHoleAfterHit,
  attackInitialTargetHole,
  attackRollHoleAfterTarget,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  combatantId,
  fighterAttackSubject,
  goblinId,
  sneakAttackFeature,
  sneakAttackUnitRefs,
  startBattleSessionRight,
  statBlockCreatureInit,
  testDaggerAttack,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import { presentedTriggeredUseHoles } from "./battle-triggered-use-presentation.ts";
import {
  attackDamageSpellUseHoles,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  divineSmiteUnitId,
  searingSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const ALLY = combatantId("named-use-ally");

/** A Rogue's Dagger hits beside an ally: the hit asks about Sneak Attack. */
function sneakAttackHit() {
  const session = startBattleSessionRight({
    battleId: battleId("battle-named-hit-use"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "rogue", level: 1 }],
        unitFeatures: [sneakAttackFeature()],
        characterUnitRefs: sneakAttackUnitRefs(),
        attack: testDaggerAttack(),
      }),
      characterSeed({
        combatantId: ALLY,
        displayName: "Ally",
        initiative: 10,
        attack: null,
      }),
      statBlockCreatureInit({ initiative: 5 }),
    ],
  });
  const { state } = session;
  const subject = fighterAttackSubject(state, "Dagger");
  const target = attackInitialTargetHole(state, subject);
  const allyBeside = [allyBesideTargetFactForTest(target, goblinId, ALLY)];
  const roll = attackRollHoleAfterTarget(
    state,
    target,
    subject,
    goblinId,
    allyBeside,
  );
  const use = attackDamageUseHoleAfterHit(
    state,
    target,
    roll,
    { total: 15, naturalD20: 10 },
    subject,
    goblinId,
    allyBeside,
  );
  if (target.kind !== "targetChoice") throw new Error("Expected a target.");
  return { session, target, use };
}

describe("the tools' text of a use a hit offers", () => {
  test("names the feature whose use joins the damage roll", () => {
    const { session, use } = sneakAttackHit();
    expect(use.label).toBe("Use with this hit's damage roll");
    expect(presentedTriggeredUseHoles(session, [use])).toEqual([
      { ...use, label: "Use Sneak Attack with this hit's damage roll" },
    ]);
  });

  test("keeps the text where it can't name one, and leaves other questions alone", () => {
    const { session, target, use } = sneakAttackHit();
    const withoutContext = battleRuntimeSessionForTest({
      state: session.state,
      context: battleRuntimeContextForTest(new Map()),
    });
    expect(presentedTriggeredUseHoles(withoutContext, [use])).toEqual([use]);
    const unowned = {
      ...use,
      useRef: battleProcedureExecutionRefForTest("unowned-use"),
    };
    expect(presentedTriggeredUseHoles(session, [unowned, target])).toEqual([
      unowned,
      target,
    ]);
  });

  test("names the spell whose use joins the damage roll", () => {
    const session = spellBattle({
      preparedSpells: [
        spellRecord(divineSmiteUnitId),
        spellRecord(searingSmiteUnitId),
      ],
      spellSlots: [{ spellLevel: 1, count: 2 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const subject = weaponAttackSubject(session, "Longsword");
    const resolve = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) => resolveBattleSubject({ state: session.state, subject, fills });
    const targetFill = attackTargetFill(
      requireResultHole(resolve([]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const rollFill = attackRollFill(
      requireResultHole(resolve([targetFill]), "attackRoll"),
      { total: 15, naturalD20: 10 },
    );
    const [first, ...rest] = attackDamageSpellUseHoles(
      resolve([targetFill, rollFill]),
    );
    if (first === undefined) throw new Error("Expected the smites offered.");
    expect(
      presentedTriggeredUseHoles(session, [first, ...rest]).map(
        ({ label }) => label,
      ),
    ).toEqual([
      "Use Divine Smite (Level 1 Spell Slot) with this hit's damage roll",
      "Use Searing Smite (Level 1 Spell Slot) with this hit's damage roll",
    ]);
  });
});
