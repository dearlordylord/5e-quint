// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-nick
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  admittedWeaponMasteryUnitRef,
  assertBattleSnapshotCodecRoundTripForTest,
  attackDamageSpellUseFill,
  attackRollFill,
  battleId,
  characterBattleFeatureInitForTest,
  characterBonusAttackSubjectForTest,
  characterSeed,
  combatantId,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFill,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  snapshotBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  spellRecord,
  supportedBattleUnitRef,
  testCharacterWeaponAttackForUnit,
  testShortswordAttack,
  testUnarmedStrikeDieAttack,
  wizardSpellcasting,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  battleUnitRefWithSupportProfiles,
  type BattleUnitRef,
  type CombatantId,
} from "./index.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  searingSmiteUnitId,
  twoWeaponFightingUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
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

  test("is offered after the Bonus Action is already spent", () => {
    const afterLightAttack = afterShortswordAttack(nickBattle({ nick: true }));
    const noBonusAction = battleRuntimeSessionForTest({
      state: {
        ...afterLightAttack.state,
        currentTurnResources: {
          ...afterLightAttack.state.currentTurnResources,
          currentHasBonusAction: false,
        },
      },
      context: afterLightAttack.context,
    });
    const subject = requireOffHandAct(
      noBonusAction,
      "attackActionOffHandAttack",
    );
    const { damage, resolve } = offHandHit(noBonusAction, subject);
    const resolved = requireResolved(
      resolve(damageRollFillWithGroups(damage, [[3]])),
    );

    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBe(
      Number(noBonusAction.state.combatants.get(goblinId)?.hp) - 3,
    );
  });

  test("with Two-Weapon Fighting, the Nick extra attack adds the ability modifier", () => {
    const afterLightAttack = afterShortswordAttack(
      nickBattle({ nick: true, unitRefs: [twoWeaponFightingUnitRef()] }),
    );
    const subject = requireOffHandAct(
      afterLightAttack,
      "attackActionOffHandAttack",
    );
    const { damage, resolve } = offHandHit(afterLightAttack, subject);
    const procedureRef = requireCharacterUnitProcedureRefForTest(
      afterLightAttack,
      fighterId,
      twoWeaponFightingUnitId,
    );
    expect(damage).toMatchObject({
      attackDamageAbilityModifierChoice: { procedureRefs: [procedureRef] },
    });
    const applied = Number(
      "attackDamageAbilityModifierChoice" in damage
        ? damage.attackDamageAbilityModifierChoice?.appliedDamageAbilityModifier
        : undefined,
    );
    expect(applied).toBeGreaterThan(0);
    const resolved = requireResolved(
      resolve(damageRollFill(damage, 2, { procedureRef, selection: "apply" })),
    );

    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBe(
      Number(afterLightAttack.state.combatants.get(goblinId)?.hp) -
        (2 + applied),
    );
  });

  test("a Martial Arts Bonus Unarmed Strike leaves the Nick extra attack available", () => {
    const afterLightAttack = afterShortswordAttack(
      nickBattle({ nick: true, monk: true }),
    );
    const strike = characterBonusAttackSubjectForTest(
      afterLightAttack.state,
      fighterId,
      "martialArtsUnarmedStrike",
    );
    const apply = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) =>
      resolveBattleSubject({
        state: afterLightAttack.state,
        subject: strike,
        fills,
      });
    const target = targetFill(requireHole(apply([]), "targetChoice"), goblinId);
    const roll = requireHole(apply([target]), "attackRoll");
    const afterStrike = battleRuntimeSessionForTest({
      state: requireResolved(
        apply([target, attackRollFill(roll, { total: 1, naturalD20: 1 })]),
      ).state,
      context: afterLightAttack.context,
    });

    expect(afterStrike.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(
      afterStrike.state.currentTurnResources.lightWeaponAttackMade,
    ).not.toHaveProperty("extraAttackMade");
    expect(new Set(offHandActs(afterStrike).map(({ tag }) => tag))).toEqual(
      new Set(["attackActionOffHandAttack"]),
    );
  });

  test("a smite cast on the Nick hit is routed like one on an Attack action hit", () => {
    const afterLightAttack = afterShortswordAttack(
      nickBattle({ nick: true, searingSmite: true }),
    );
    const subject = requireOffHandAct(
      afterLightAttack,
      "attackActionOffHandAttack",
    );
    const resolve = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) =>
      resolveBattleSubject({ state: afterLightAttack.state, subject, fills });
    const target = targetFill(
      requireHole(resolve([]), "targetChoice"),
      goblinId,
    );
    const roll = requireHole(resolve([target]), "attackRoll");
    const hit = [target, attackRollFill(roll, { total: 18, naturalD20: 15 })];
    const smite = attackDamageSpellUseFill(resolve(hit));
    const afterSmite = resolve([...hit, smite]);

    expect(afterSmite).toMatchObject({ tag: "needsHoles" });
    expect(afterSmite.tag === "needsHoles" && afterSmite.routeEvents).toEqual(
      expect.arrayContaining([
        {
          kind: "resolveBattleSubject",
          subject: "afterHitSpell",
          fill: "triggeredUseDecision",
          holes: ["rolledDice"],
          owner: "battleSpellSlotAndActionEconomy",
        },
      ]),
    );
  });

  test("a saved damage Reaction checkpoint on the Nick hit needs the turn's spent extra attack", () => {
    const session = afterShortswordAttack(
      nickBattle({ nick: true, cuttingWordsDefender: true }),
    );
    const subject = requireOffHandAct(session, "attackActionOffHandAttack");
    const { damage, fills } = offHandHit(session, subject, bardId);
    const opening = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [...fills, damageRollFillWithGroups(damage, [[4]])],
      },
    });
    if (
      opening.tag !== "needsHoles" ||
      opening.resolution.envelope.frontier.kind !== "interruptDecision"
    )
      throw new Error("Expected Cutting Words' damage Reaction window.");
    expect(
      opening.resolution.session.state.currentTurnResources
        .currentHasBonusAction,
    ).toBe(true);
    const saved = retainBattleRuntimeContinuation(
      opening.resolution.session,
      opening.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved.success)),
      ),
    ).toBe(true);

    const refunded = structuredClone(saved.success);
    const resources =
      refunded.sessions[refunded.currentSession]?.state.currentTurnResources;
    if (resources?.lightWeaponAttackMade === undefined)
      throw new Error("Expected the saved Light attack mark.");
    Object.assign(resources, {
      lightWeaponAttackMade: Object.fromEntries(
        Object.entries(resources.lightWeaponAttackMade).filter(
          ([key]) => key !== "extraAttackMade",
        ),
      ),
    });
    const rejected = restoreBattleRuntimeContinuation(refunded);
    expect(Result.isFailure(rejected) && rejected.failure).toBe(
      "Saved damage checkpoint requires the owning paid Bonus Action attack.",
    );
  });
});

type OffHandSubject = Extract<
  BattleSubject,
  | { readonly tag: "attackActionOffHandAttack" }
  | { readonly tag: "bonusAction"; readonly action: "offHandAttack" }
>;

const bardId = combatantId("nick-cutting-words-bard");

function nickBattle(input: {
  readonly nick: boolean;
  readonly extraAttack?: true;
  readonly monk?: true;
  readonly searingSmite?: true;
  readonly cuttingWordsDefender?: true;
  readonly unitRefs?: readonly BattleUnitRef[];
}): BattleRuntimeSession {
  const dagger = parseSharedUnitId("weapon_dagger");
  const martialArts = unitLibrary.requireUnit("monk_martial_arts");
  return startBattleSessionRight({
    battleId: battleId("weapon-mastery-nick"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [
          { className: "fighter", level: input.extraAttack ? 5 : 1 },
          ...(input.monk
            ? [{ className: "monk" as const, level: 1 as const }]
            : []),
          ...(input.searingSmite
            ? [{ className: "paladin" as const, level: 2 as const }]
            : []),
        ],
        ...(input.monk
          ? {
              unarmedStrike: testUnarmedStrikeDieAttack(),
              unitFeatures: [
                characterBattleFeatureInitForTest(martialArts, [
                  { className: "monk", level: classLevel(1) },
                ]),
              ],
            }
          : {}),
        ...(input.searingSmite
          ? {
              spellcasting: {
                ...wizardSpellcasting({
                  cantrips: [],
                  preparedSpells: [spellRecord(searingSmiteUnitId)],
                  spellSlots: [{ spellLevel: 1, count: 1 }],
                }),
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "paladin",
                  abilityModifier: 3,
                },
              },
            }
          : {}),
        attack: testShortswordAttack(),
        offHandAttack: testCharacterWeaponAttackForUnit(dagger),
        characterUnitRefs: [
          ...(input.nick ? [admittedWeaponMasteryUnitRef("mastery_nick")] : []),
          ...(input.monk ? [supportedBattleUnitRef(martialArts)] : []),
          ...(input.unitRefs ?? []),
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
      ...(input.cuttingWordsDefender ? [cuttingWordsBard()] : []),
    ],
  });
}

/** A Bard whose Cutting Words can answer a damage roll against it. */
function cuttingWordsBard() {
  const bard = cuttingWordsDamageOnlyUnit();
  return characterSeed({
    combatantId: bardId,
    initiative: 5,
    currentHp: 32,
    maxHp: 32,
    attack: null,
    classLevels: [{ className: "bard", level: 3 }],
    resources: [cuttingWordsResource({ unit: bard })],
    characterUnitRefs: [
      { unit: bard, supportProfiles: ["reactionRollOrDamageReduction"] },
    ],
  });
}

function twoWeaponFightingUnitRef(): BattleUnitRef {
  const unit = unitLibrary.requireUnit(twoWeaponFightingUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return unitRef.success;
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
function offHandHit(
  session: BattleRuntimeSession,
  subject: OffHandSubject,
  targetId: CombatantId = goblinId,
) {
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: session.state, subject, fills });
  const target = targetFill(requireHole(resolve([]), "targetChoice"), targetId);
  const roll = requireHole(resolve([target]), "attackRoll");
  const hit = [target, attackRollFill(roll, { total: 18, naturalD20: 15 })];
  const damage = requireHole(resolve(hit), "rolledDice");
  return {
    damage,
    fills: hit,
    resolve: (
      damageFill: Parameters<typeof resolveBattleSubject>[0]["fills"][number],
    ) => resolve([...hit, damageFill]),
  };
}
