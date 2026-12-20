// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-nick
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  admittedWeaponMasteryUnitRef,
  assertBattleSnapshotCodecRoundTripForTest,
  attackRollFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  fighterAttackSubject,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  snapshotBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterWeaponAttackForUnit,
  testShortswordAttack,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import { ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE } from "./index.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { battleObjectId } from "./identity.ts";

// SRD 5.2.1 equipment.md, Nick: "When you make the extra attack of the Light
// property, you can make it as part of the Attack action instead of as a
// Bonus Action. You can make this extra attack only once per turn."
describe("Weapon Mastery Nick", () => {
  test("offers the off-hand Dagger's extra attack as part of the Attack action only after a Light attack", () => {
    const session = nickBattle({ nick: true });
    expect(offHandActs(session)).toEqual([]);

    const afterLightAttack = afterShortswordAttack(session);
    // One act per attack ability the Dagger can use (Finesse).
    expect(
      new Set(offHandActs(afterLightAttack).map(({ tag }) => tag)),
    ).toEqual(new Set(["attackActionOffHandAttack"]));
  });

  test("the Nick extra attack keeps the Bonus Action and the Light property's damage rule", () => {
    const afterLightAttack = afterShortswordAttack(nickBattle({ nick: true }));
    const subject = requireOffHandAct(
      afterLightAttack,
      "attackActionOffHandAttack",
    );
    const { damage, resolve } = offHandHit(afterLightAttack, subject);
    // The Light property's extra attack adds no positive ability modifier.
    expect(damage.label).toBe("weapon_dagger damage (1d4-piercing)");
    const resolved = requireResolved(
      resolve(damageRollFillWithGroups(damage, [[4]])),
    );

    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      true,
    );
    expect(
      resolved.state.currentTurnResources.lightWeaponAttackMade,
    ).toMatchObject({ extraAttackMade: true });
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(resolved.state));
    expect(resolved.snapshot.turn.lightWeaponAttackMade).toMatchObject({
      extraAttackMade: true,
    });
    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBe(
      Number(afterLightAttack.state.combatants.get(goblinId)?.hp) - 4,
    );

    const after = battleRuntimeSessionForTest({
      state: resolved.state,
      context: afterLightAttack.context,
    });
    expect(offHandActs(after)).toEqual([]);
    expect(
      resolveBattleSubject({
        state: after.state,
        subject: { ...subject, tag: "bonusAction", action: "offHandAttack" },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "unsupportedActOption" });
    expect(
      resolveBattleSubject({ state: after.state, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "unsupportedActOption" });
  });

  test("another Light attack after the Nick extra attack does not restore it", () => {
    const afterLightAttack = afterShortswordAttack(
      nickBattle({ nick: true, extraAttack: true }),
    );
    const subject = requireOffHandAct(
      afterLightAttack,
      "attackActionOffHandAttack",
    );
    const { damage, resolve } = offHandHit(afterLightAttack, subject);
    const afterNick = battleRuntimeSessionForTest({
      state: requireResolved(resolve(damageRollFillWithGroups(damage, [[1]])))
        .state,
      context: afterLightAttack.context,
    });
    const afterSecondLightAttack = afterShortswordAttack(afterNick);

    expect(
      afterSecondLightAttack.state.currentTurnResources.lightWeaponAttackMade,
    ).toMatchObject({ extraAttackMade: true });
    expect(offHandActs(afterSecondLightAttack)).toEqual([]);
  });

  test("without Nick the extra attack stays a Bonus Action, and Nick's route is refused", () => {
    const afterLightAttack = afterShortswordAttack(nickBattle({ nick: false }));
    expect(
      new Set(offHandActs(afterLightAttack).map(({ tag }) => tag)),
    ).toEqual(new Set(["bonusAction"]));
    const bonusSubject = requireOffHandAct(afterLightAttack, "bonusAction");
    expect(
      resolveBattleSubject({
        state: afterLightAttack.state,
        subject: {
          tag: "attackActionOffHandAttack",
          actorId: bonusSubject.actorId,
          procedureRef: bonusSubject.procedureRef,
          attackAbility: bonusSubject.attackAbility,
          attackDamageType: bonusSubject.attackDamageType,
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "unsupportedActOption" });

    const { damage, resolve } = offHandHit(afterLightAttack, bonusSubject);
    const resolved = requireResolved(
      resolve(damageRollFillWithGroups(damage, [[2]])),
    );
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(
      resolved.state.currentTurnResources.lightWeaponAttackMade,
    ).toMatchObject({ extraAttackMade: true });
  });
});

type OffHandSubject = Extract<
  BattleSubject,
  | { readonly tag: "attackActionOffHandAttack" }
  | { readonly tag: "bonusAction"; readonly action: "offHandAttack" }
>;

function nickBattle(input: {
  readonly nick: boolean;
  readonly extraAttack?: true;
}): BattleRuntimeSession {
  const dagger = parseSharedUnitId("weapon_dagger");
  return startBattleSessionRight({
    battleId: battleId("weapon-mastery-nick"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [
          { className: "fighter", level: input.extraAttack ? 5 : 1 },
        ],
        attack: testShortswordAttack(),
        offHandAttack: testCharacterWeaponAttackForUnit(dagger),
        characterUnitRefs: [
          ...(input.nick ? [admittedWeaponMasteryUnitRef("mastery_nick")] : []),
          ...(input.extraAttack
            ? [
                {
                  unit: unitLibrary.requireUnit("fighter_extra_attack"),
                  supportProfiles: [
                    {
                      kind: ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
                      additionalAttacks: 1,
                    } as const,
                  ],
                },
              ]
            : []),
        ],
        weaponMasteries: input.nick ? [{ weaponUnitId: dagger }] : [],
        selectedLoadout: {
          weapon: {
            itemId: battleObjectId("main:weapon_shortsword"),
            unitId: parseSharedUnitId("weapon_shortsword"),
            grip: "one_handed",
          },
          offHandWeapon: {
            itemId: battleObjectId("off:weapon_dagger"),
            unitId: dagger,
          },
        },
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

/** The Attack action's Shortsword attack, a miss: the first Light attack. */
function afterShortswordAttack(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const subject = fighterAttackSubject(session.state, "Shortsword");
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: session.state, subject, fills });
  const target = targetFill(requireHole(resolve([]), "targetChoice"), goblinId);
  const roll = requireHole(resolve([target]), "attackRoll");
  const resolved = requireResolved(
    resolve([target, attackRollFill(roll, { total: 1, naturalD20: 1 })]),
  );
  return battleRuntimeSessionForTest({
    state: resolved.state,
    context: session.context,
  });
}

function offHandActs(session: BattleRuntimeSession): readonly OffHandSubject[] {
  return discoverBattleActCandidates(session.state).flatMap(({ subject }) =>
    subject.tag === "attackActionOffHandAttack" ||
    (subject.tag === "bonusAction" && subject.action === "offHandAttack")
      ? [subject]
      : [],
  );
}

function requireOffHandAct<Tag extends OffHandSubject["tag"]>(
  session: BattleRuntimeSession,
  tag: Tag,
): Extract<OffHandSubject, { readonly tag: Tag }> {
  const subject = offHandActs(session).find(
    (candidate): candidate is Extract<OffHandSubject, { readonly tag: Tag }> =>
      candidate.tag === tag,
  );
  if (subject === undefined) throw new Error(`Expected the ${tag} act.`);
  return subject;
}

/** The off-hand attack's hit on the goblin, up to its damage roll. */
function offHandHit(session: BattleRuntimeSession, subject: OffHandSubject) {
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: session.state, subject, fills });
  const target = targetFill(requireHole(resolve([]), "targetChoice"), goblinId);
  const roll = requireHole(resolve([target]), "attackRoll");
  const hit = [target, attackRollFill(roll, { total: 18, naturalD20: 15 })];
  const damage = requireHole(resolve(hit), "rolledDice");
  return {
    damage,
    resolve: (
      damageFill: Parameters<typeof resolveBattleSubject>[0]["fills"][number],
    ) => resolve([...hit, damageFill]),
  };
}
