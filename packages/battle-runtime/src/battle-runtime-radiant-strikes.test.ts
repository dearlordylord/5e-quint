// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-damage-rider
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH1229-PALADIN-RADIANT-STRIKES paladin_radiant_strikes
// SRD 5.2.1 classes.md:5712-5714, Level 11: Radiant Strikes: "When you hit a
// target with an attack roll using a Melee weapon or an Unarmed Strike, the
// target takes an extra 1d8 Radiant damage."
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { unitId } from "@dnd/shared/game-facts";
import { Hp, movementFeet } from "@dnd/shared/types";
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActs,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  greataxeWeaponMasterySelections,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  meleeObjectTargetFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireHole,
  requireNeedsHoles,
  requireOrdinaryFrontier,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  targetFill,
  testCharacterWeaponAttackForUnit,
  testGreataxeAttack,
  testLongswordAttack,
  unitFeatureDecisionFill,
  unitLibrary,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import type { BattleFill, BattleHole, BattleSubject } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole as requireListedHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  battleAttackDamageRiderSupportForUnit,
} from "./unit-feature-support.ts";

type AttackSubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
>;
type DamageHole = Extract<BattleHole, { readonly kind: "rolledDice" }>;

const PALADIN_ELEVEN = [{ className: "paladin", level: 11 }] as const;
const RADIANT_D8 = { dice: 1, dieSize: 8, damageType: "radiant" } as const;
const FOE_BESIDE = {
  total: 25,
  naturalD20: 15,
  rollMode: "disadvantage",
} as const;

function radiantStrikesRecord() {
  const record = unitLibrary.requireUnit("paladin_radiant_strikes");
  if (record.kind !== "class_feature")
    throw new Error("Expected Radiant Strikes to be a class feature.");
  return record;
}

function radiantStrikesBattle(
  attack = testLongswordAttack(),
  ammunition: "arrow" | undefined = undefined,
) {
  const radiantStrikes = syntheticClassFeatureForTest(
    radiantStrikesRecord(),
    PALADIN_ELEVEN,
  );
  return startBattleSessionRight({
    battleId: battleId("battle-radiant-strikes"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: PALADIN_ELEVEN,
        unitFeatures: [radiantStrikes.feature],
        characterUnitRefs: [radiantStrikes.unitRef],
        attack,
        ...(ammunition === undefined
          ? {}
          : { ammunitionStocks: [battleAmmunitionStock(ammunition, 20)] }),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function hitDamage(
  state: BattleState,
  subject: AttackSubject,
  roll: Parameters<typeof attackRollFill>[1] = { total: 25, naturalD20: 15 },
): { readonly fills: readonly BattleFill[]; readonly damage: DamageHole } {
  const target = attackInitialTargetHole(state, subject);
  const rollHole = attackRollHoleAfterTarget(state, target, subject, goblinId);
  const fills = [
    attackTargetFill(target, fighterId, goblinId),
    attackRollFill(rollHole, roll),
  ];
  return {
    fills,
    damage: requireHole(
      resolveBattleSubject({ state, subject, fills }),
      "rolledDice",
    ),
  };
}

function dealt(
  state: BattleState,
  subject: AttackSubject,
  hit: ReturnType<typeof hitDamage>,
  groups: readonly (readonly number[])[],
): BattleState {
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...hit.fills, damageRollFillWithGroups(hit.damage, groups)],
    }),
  ).state;
}

function goblinHp(state: BattleState): number {
  const goblin = state.combatants.get(goblinId);
  if (goblin === undefined) throw new Error("Expected the target.");
  return goblin.hp;
}

function attackActWithDelivery(
  session: ReturnType<typeof radiantStrikesBattle>,
): AttackSubject {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === fighterId &&
      "weaponDelivery" in subject &&
      subject.weaponDelivery !== undefined,
  );
  if (act?.subject.tag !== "action" || act.subject.action !== "attack")
    throw new Error("Expected a thrown attack.");
  return act.subject;
}

/** Radiant Strikes' own record with another trigger filter. */
function radiantStrikesWithFilter(filter: unknown) {
  const { mechanics, ...record } = radiantStrikesRecord();
  if (mechanics?.family !== "on_hit_trigger")
    throw new Error("Expected Radiant Strikes to be an on-hit trigger.");
  return decodeUnitRecordSync({
    ...record,
    id: "synthetic_every_hit_strike",
    mechanics: { ...mechanics, trigger: { ...mechanics.trigger, filter } },
  });
}

describe("battle runtime: Radiant Strikes", () => {
  test("admits the authored record, and no trigger beyond a Melee weapon or an Unarmed Strike", () => {
    expect(battleAttackDamageRiderSupportForUnit(radiantStrikesRecord())).toBe(
      "attackDamageRider",
    );
    expect(
      syntheticClassFeatureForTest(radiantStrikesRecord(), PALADIN_ELEVEN)
        .unitRef.supportProfiles,
    ).toContain(ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE);
    for (const filter of [
      { anyOf: [{ attackSource: "weapon" }] },
      { anyOf: [{ attackSource: "weapon", weaponUsage: "ranged" }] },
      {
        anyOf: [
          { attackSource: "unarmed_strike" },
          { attackSource: "weapon", weaponUsage: "ranged" },
        ],
      },
    ])
      expect(
        battleAttackDamageRiderSupportForUnit(radiantStrikesWithFilter(filter)),
      ).toBe("unsupported");
  });

  test("adds 1d8 Radiant to a Longsword hit without asking, and does not spend it for the turn", () => {
    const { state } = radiantStrikesBattle();
    const subject = fighterAttackSubject(state);
    const hit = hitDamage(state, subject);
    expect(hit.damage).toMatchObject({
      critical: false,
      damageDice: {
        groups: [
          { dice: 1, dieSize: 8 },
          { dice: 1, dieSize: 8 },
        ],
      },
      attackDamageRiders: [
        { attackerId: fighterId, optional: false, damage: RADIANT_D8 },
      ],
    });
    // The Goblin Warrior has 10 Hit Points.
    const after = dealt(state, subject, hit, [[1], [2]]);
    // Longsword 1 + Strength 3, and the Radiant 2.
    expect(goblinHp(state) - goblinHp(after)).toBe(1 + 3 + 2);
    expect(after.currentTurnResources.attackDamageRidersUsedThisTurn).toEqual(
      [],
    );
  });

  test("doubles its die on a Critical Hit", () => {
    const { state } = radiantStrikesBattle();
    const subject = fighterAttackSubject(state);
    const hit = hitDamage(state, subject, { total: 25, naturalD20: 20 });
    expect(hit.damage).toMatchObject({
      critical: true,
      damageDice: {
        groups: [
          { dice: 2, dieSize: 8 },
          { dice: 2, dieSize: 8 },
        ],
      },
      attackDamageRiders: [{ damage: RADIANT_D8 }],
    });
    const after = dealt(state, subject, hit, [
      [1, 1],
      [1, 2],
    ]);
    expect(goblinHp(state) - goblinHp(after)).toBe(1 + 1 + 3 + 1 + 2);
  });

  test("adds it to a thrown Javelin, a Melee weapon, but not to a Longbow", () => {
    const javelin = radiantStrikesBattle(
      testCharacterWeaponAttackForUnit(unitId("weapon_javelin")),
    );
    expect(
      // A ranged attack with a foe within 5 feet has Disadvantage.
      hitDamage(javelin.state, attackActWithDelivery(javelin), FOE_BESIDE)
        .damage,
    ).toMatchObject({ attackDamageRiders: [{ damage: RADIANT_D8 }] });

    const longbow = radiantStrikesBattle(
      {
        ...testCharacterWeaponAttackForUnit(unitId("weapon_longbow")),
        ability: "dex",
      },
      "arrow",
    );
    expect(
      hitDamage(
        longbow.state,
        fighterAttackSubject(longbow.state, "Longbow"),
        FOE_BESIDE,
      ).damage,
    ).not.toHaveProperty("attackDamageRiders");
  });

  test("adds it to an Unarmed Strike", () => {
    const { state } = radiantStrikesBattle();
    const subject = fighterAttackSubject(state, "Unarmed Strike");
    const hit = hitDamage(state, subject);
    expect(hit.damage).toMatchObject({
      attackDamageRiders: [{ damage: RADIANT_D8 }],
    });
    // An Unarmed Strike's 1 + Strength 3, and the Radiant 2.
    expect(goblinHp(state) - goblinHp(dealt(state, subject, hit, [[2]]))).toBe(
      1 + 3 + 2,
    );
  });

  test("adds it to Cleave's attack on the second creature", () => {
    const radiantStrikes = syntheticClassFeatureForTest(
      radiantStrikesRecord(),
      PALADIN_ELEVEN,
    );
    const { state } = startBattleSessionRight({
      battleId: battleId("battle-radiant-strikes-cleave"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: PALADIN_ELEVEN,
          unitFeatures: [radiantStrikes.feature],
          characterUnitRefs: [
            ...masteryCleaveUnitRefs(),
            radiantStrikes.unitRef,
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Second Target",
          initiative: 9,
          currentHp: 40,
          maxHp: 40,
          attack: null,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const selection = attackExecutionSelectionForSubjectForTest(subject);
    const primary = hitDamage(state, subject, { total: 15, naturalD20: 10 });
    const primaryDealt = [
      ...primary.fills,
      damageRollFillWithGroups(primary.damage, [[1], [1]]),
    ];
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const used = [
      ...primaryDealt,
      unitFeatureDecisionFill(
        requireHole(resolve(primaryDealt), "unitFeatureDecision"),
        "use",
      ),
    ];
    const second = requireHole(resolve(used), "targetChoice");
    const near = second.targetSpatialFactRequest;
    if (near?.kind !== "cleaveSecondTargetWithin5FeetOfFirstTarget")
      throw new Error("Expected Cleave to ask about its second creature.");
    const targeted = [
      ...used,
      targetFill(second, skeletonId, [
        attackTargetSpatialFact(fighterId, skeletonId, selection),
        { ...near, secondTargetId: skeletonId },
      ]),
    ];
    const rolled = [
      ...targeted,
      attackRollFill(requireHole(resolve(targeted), "attackRoll"), {
        total: 15,
        naturalD20: 10,
      }),
    ];
    const damage = requireHole(resolve(rolled), "rolledDice");
    expect(damage).toMatchObject({
      attackDamageRiders: [{ optional: false, damage: RADIANT_D8 }],
    });
    const resolved = requireResolved(
      resolve([...rolled, damageRollFillWithGroups(damage, [[1], [2]])]),
    );
    // Cleave's Greataxe 1 without the Strength modifier, and the Radiant 2.
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(40 - 1 - 2));
  });

  test("adds it to an Opportunity Attack on another creature's turn", () => {
    const session = radiantStrikesBattle();
    const state = requireResolved(
      endTurn({ state: session.state, actorId: fighterId }),
    ).state;
    const moveSubject = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "move",
    } as const;
    const move = requireHole(
      resolveBattleSubject({ state, subject: moveSubject, fills: [] }),
      "movement",
    );
    const awaiting = resolveBattleSubject({
      state,
      subject: moveSubject,
      fills: [
        movementFill(move, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: fighterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                fighterAttackSubject(state),
              ),
            },
          ],
        }),
      ],
    });
    if (awaiting.tag !== "needsHoles")
      throw new Error("Expected the Opportunity Attack question.");
    const decision = battleFrontierInterruptDecisionForState(awaiting.state);
    if (decision === null)
      throw new Error("Expected the Opportunity Attack decision.");
    const choice = reactionChoiceWithSubject(decision.choices);
    const started = resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    const roll = requireHole(started, "attackRoll");
    if (started.tag !== "needsHoles")
      throw new Error("Expected the Opportunity Attack roll.");
    const reaction = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: started.state,
        subject: choice.subject,
        fills,
      });
    const hit = [attackRollFill(roll, { total: 25, naturalD20: 15 })];
    const damage = requireHole(reaction(hit), "rolledDice");
    expect(damage).toMatchObject({
      attackDamageRiders: [{ damage: RADIANT_D8 }],
    });
    const struck = requireResolved(
      reaction([...hit, damageRollFillWithGroups(damage, [[1], [2]])]),
    );
    // Longsword 1 + Strength 3, and the Radiant 2.
    expect(goblinHp(state) - goblinHp(struck.state)).toBe(1 + 3 + 2);
  });

  test("adds it to a Longsword hit on an object, since the rule says target", () => {
    const { state } = radiantStrikesBattle();
    const subject = fighterAttackSubject(state);
    const objectId = battleObjectId("radiant-strikes-door");
    const target = meleeObjectTargetFill(
      attackInitialTargetHole(state, subject),
      {
        objectId,
        armorClass: armorClass(15),
        damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
      },
    );
    const roll = attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      ),
      { total: 18, naturalD20: 13 },
    );
    const pending = requireNeedsHoles(
      resolveBattleSubject({ state, subject, fills: [target, roll] }),
    );
    const damage = requireHole(pending, "rolledDice");
    expect(damage).toMatchObject({
      attackDamageRiders: [{ damage: RADIANT_D8 }],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: pending.state,
        subject: requireOrdinaryFrontier(pending).replaySubject,
        fills: [target, roll, damageRollFillWithGroups(damage, [[4], [5]])],
      }),
    );
    // Longsword 4 + Strength 3, and the Radiant 5.
    expect(resolved.objectDamages).toEqual([
      expect.objectContaining({ objectId, nextHitPoints: Hp(30 - 12) }),
    ]);
  });

  test("adds nothing to a spell attack", () => {
    const radiantStrikes = syntheticClassFeatureForTest(
      radiantStrikesRecord(),
      PALADIN_ELEVEN,
    );
    const session = spellBattle({
      cantrips: [spellRecord("fire_bolt")],
      casterClassLevels: PALADIN_ELEVEN,
      casterSpellcastingSourceClassName: "paladin",
      casterUnitRefs: [radiantStrikes.unitRef],
      casterUnitFeatures: [radiantStrikes.feature],
    });
    const act = spellAct({ session, spellId: "fire_bolt" });
    const target = spellTargetFill(
      requireListedHole(act.initialHoles, "targetChoice"),
      "fire_bolt",
      spellCasterId,
      spellTargetId,
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });
    const roll = attackRollFill(requireHole(resolve([target]), "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const damage = requireHole(resolve([target, roll]), "rolledDice");
    expect(damage).not.toHaveProperty("attackDamageRiders");
    expect(JSON.stringify(damage)).not.toContain("radiant");
  });
});
