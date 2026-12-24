// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_GRAZE BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-graze
import { Result } from "effect";
import type { BattleFill } from "./index.ts";
import { classLevel, difficultyClass, movementFeet } from "@dnd/shared/types";
import { unitId as parseUnitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  attackDamageDispositionFill,
  concentrationSavingThrowFill,
  battleProcedureExecutionRefForTest,
  Hp,
  attackRollFill,
  battleId,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  battleUnitSupportProfilesForUnit,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  interruptDecisionFill,
  longswordWeaponMasterySelections,
  masterySapUnitRefs,
  masteryToppleUnitRefs,
  monksFocusResource,
  quarterstaffWeaponMasterySelections,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  savingThrowOutcomeFill,
  resolveBattleSubject,
  snapshotBattle,
  startBattleRight,
  statBlockCreatureInit,
  testGrazeWeaponAttack,
  testGrazeWeaponUnitRef,
  testLibraryWeaponAttack,
  testQuarterstaffAttack,
  triggeredUseDecisionFill,
  unitLibrary,
  withSimultaneousEffectOrder,
  withHitOrder,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { triggeredUseDecisionHoleId } from "./battle-reducer/triggered-use-stage.ts";
import { battleStunningStrikeSupportForUnit } from "./unit-feature-support.ts";
import {
  beginReaction,
  grazeSeed,
  HIT,
  MISS,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";

describe("reaction attack Graze", () => {
  test.each([
    "opportunityAttack",
    "releaseReadiedAttack",
    "retaliationAttack",
  ] as const)(
    "%s offers optional fixed miss damage without spending another Reaction",
    (kind) => {
      const { started, subject, facts, initial } = beginReaction(kind);
      expect(
        resolveBattleSubject({ state: initial, subject, fills: [] }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
      const roll = requireHole(started, "attackRoll");
      const fills = [facts, attackRollFill(roll, MISS)];
      const offered = resolveBattleSubject({
        state: started.state,
        subject,
        fills,
      });
      if (offered.tag !== "needsHoles")
        throw new Error("Expected Graze decision frontier.");
      const decision = requireHole(offered, "triggeredUseDecision");
      expect(decision).toMatchObject({ label: "Use Graze" });
      expect(offered.state.combatants.get(goblinId)?.hp).toBe(
        started.state.combatants.get(goblinId)?.hp,
      );
      if (kind === "releaseReadiedAttack")
        expect(offered.state.readiedResponses.has(fighterId)).toBe(true);
      for (const value of ["use", "decline"] as const) {
        const result = requireResolved(
          resolveBattleSubject({
            state: started.state,
            subject,
            fills: [...fills, triggeredUseDecisionFill(decision, value)],
          }),
        );
        expect(Number(result.state.combatants.get(goblinId)?.hp)).toBe(
          Number(started.state.combatants.get(goblinId)?.hp) -
            (value === "use" ? 3 : 0),
        );
        expect(
          result.snapshot.combatants.find((c) => c.combatantId === fighterId)
            ?.reactionAvailable,
        ).toBe(false);
        if (kind === "releaseReadiedAttack")
          expect(result.state.readiedResponses.has(fighterId)).toBe(false);
        expect(
          resolveBattleSubject({
            state: result.state,
            subject,
            fills: [...fills, triggeredUseDecisionFill(decision, value)],
          }),
        ).toMatchObject({ tag: "invalid" });
      }
      expect(
        resolveBattleSubject({
          state: started.state,
          subject,
          fills: [
            ...fills,
            triggeredUseDecisionFill(decision, "use"),
            triggeredUseDecisionFill(decision, "decline"),
          ],
        }),
      ).toMatchObject({ tag: "invalid" });
      const hit = resolveBattleSubject({
        state: started.state,
        subject,
        fills: [facts, attackRollFill(roll, HIT)],
      });
      if (hit.tag !== "needsHoles")
        throw new Error("Expected hit damage frontier.");
      expect(
        battleResolutionHolesForTest(hit).some((h) => h.kind === "rolledDice"),
      ).toBe(true);
      expect(
        resolveBattleSubject({
          state: started.state,
          subject,
          fills: [
            facts,
            attackRollFill(roll, HIT),
            triggeredUseDecisionFill(decision, "use"),
          ],
        }),
      ).toMatchObject({ tag: "invalid" });
    },
  );
  test("Graze reaction damage waits for Concentration without consuming damage or the Reaction twice", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      (state) => {
        const target = state.combatants.get(goblinId);
        if (target === undefined) throw new Error("Expected target.");
        return {
          ...state,
          combatants: new Map(state.combatants).set(goblinId, {
            ...target,
            concentration: {
              sourceProcedureRef: battleProcedureExecutionRefForTest(
                "reaction-graze-ward",
              ),
              effectKind: "spellEffect",
            },
          }),
        };
      },
    );
    const rolled = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), MISS),
    ];
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: started.state, subject, fills: rolled }),
      ),
      "triggeredUseDecision",
    );
    const fills = [...rolled, triggeredUseDecisionFill(decision, "use")];
    const saving = resolveBattleSubject({
      state: started.state,
      subject,
      fills,
    });
    const save = requireHole(saving, "concentrationSavingThrow");
    const resolved = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...fills, concentrationSavingThrowFill(save, false)],
      }),
    );
    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBe(
      Number(started.state.combatants.get(goblinId)?.hp) - 3,
    );
    expect(resolved.state.combatants.get(goblinId)?.concentration).toBeNull();
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === fighterId)
        ?.reactionAvailable,
    ).toBe(false);
  });

  test("Graze reaction damage can knock the target unconscious at 1 HP", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      (state) => {
        const target = state.combatants.get(goblinId);
        if (target === undefined || target.positiveHpUnconscious !== null)
          throw new Error("Expected conscious target.");
        return {
          ...state,
          combatants: new Map(state.combatants).set(goblinId, {
            ...target,
            hp: Hp(3),
          }),
        };
      },
    );
    const rolled = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), MISS),
    ];
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: started.state, subject, fills: rolled }),
      ),
      "triggeredUseDecision",
    );
    const fills = [...rolled, triggeredUseDecisionFill(decision, "use")];
    const disposition = requireHole(
      resolveBattleSubject({ state: started.state, subject, fills }),
      "attackDamageDisposition",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          ...fills,
          attackDamageDispositionFill(disposition, { kind: "knockOut" }),
        ],
      }),
    );
    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(1);
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === goblinId)
        ?.conditions,
    ).toContain("unconscious");
  });

  test("a nested after-damage Retaliation resumes the Graze miss without replaying its damage", () => {
    const unit = unitLibrary.requireUnit("barbarian_retaliation");
    const profiles = battleUnitSupportProfilesForUnit({ unit });
    if (Result.isFailure(profiles)) throw new Error(profiles.failure.message);
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      () =>
        startBattleRight({
          battleId: battleId("graze-nested-retaliation"),
          combatants: [
            characterSeed({ ...grazeSeed, initiative: 20 }),
            characterSeed({
              combatantId: goblinId,
              initiative: 10,
              classLevels: [{ className: "barbarian", level: 10 }],
              unitFeatures: [
                characterBattleFeatureInitForTest(unit, [
                  { className: "barbarian", level: classLevel(10) },
                ]),
              ],
              characterUnitRefs: [{ unit, supportProfiles: profiles.success }],
            }),
          ],
        }),
      true,
    );
    const rolled = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), {
        total: 1,
        naturalD20: 1,
      }),
    ];
    const offered = resolveBattleSubject({
      state: started.state,
      subject,
      fills: rolled,
    });
    if (offered.tag !== "needsHoles")
      throw new Error("Expected Graze decision frontier.");
    expect(battleResolutionHolesForTest(offered)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "triggeredUseDecision",
          label: "Use Graze",
        }),
      ]),
    );
    const decision = requireHole(offered, "triggeredUseDecision");
    const damaged = resolveBattleSubject({
      state: started.state,
      subject,
      fills: [...rolled, triggeredUseDecisionFill(decision, "use")],
    });
    if (damaged.tag !== "needsHoles")
      throw new Error("Expected after-damage interrupt.");
    const pending = battleFrontierInterruptDecisionForState(damaged.state);
    expect(
      pending?.choices.some(
        (c) =>
          c.kind === "nestedProcedure" &&
          c.subject.command === "retaliationAttack",
      ),
    ).toBe(true);
    if (pending == null) throw new Error("Expected nested Retaliation.");
    const resolved = requireResolved(
      resolveBattleInterrupt({
        state: damaged.state,
        fill: interruptDecisionFill(pending.decisionHole, {
          kind: "decline",
          responderId: goblinId,
        }),
      }),
    );
    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBe(
      Number(started.state.combatants.get(goblinId)?.hp) - 3,
    );
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === fighterId)
        ?.reactionAvailable,
    ).toBe(false);
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === goblinId)
        ?.reactionAvailable,
    ).toBe(true);
  });
  test("an attack without selected Graze rejects its decision instead of damaging on a miss", () => {
    const eligible = beginReaction("opportunityAttack");
    const offered = resolveBattleSubject({
      state: eligible.started.state,
      subject: eligible.subject,
      fills: [
        eligible.facts,
        attackRollFill(requireHole(eligible.started, "attackRoll"), MISS),
      ],
    });
    const decision = requireHole(offered, "triggeredUseDecision");
    const { started, subject, facts } = beginReaction("opportunityAttack", () =>
      fighterVsGoblinBattle({
        characterUnitRefs: [testGrazeWeaponUnitRef()],
        attack: testGrazeWeaponAttack(),
      }),
    );
    expect(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          facts,
          attackRollFill(requireHole(started, "attackRoll"), MISS),
          triggeredUseDecisionFill(decision, "use"),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
  });
  test.each(["opportunityAttack", "retaliationAttack"] as const)(
    "a completed %s hit cannot be replayed without Graze",
    (kind) => {
      const { started, subject, facts } = beginReaction(kind, () => {
        if (kind === "retaliationAttack") return retaliationBattle();
        return fighterVsGoblinBattle({
          characterUnitRefs: [testGrazeWeaponUnitRef()],
          attack: testGrazeWeaponAttack(),
        });
      });
      const rolled = [
        facts,
        attackRollFill(requireHole(started, "attackRoll"), HIT),
      ];
      const damage = requireHole(
        resolveBattleSubject({ state: started.state, subject, fills: rolled }),
        "rolledDice",
      );
      const fills = [...rolled, damageRollFill(damage, 2)];
      const completed = requireResolved(
        resolveBattleSubject({ state: started.state, subject, fills }),
      );
      const late = resolveBattleSubject({
        state: completed.state,
        subject,
        fills,
      });
      expect(late).toMatchObject({ tag: "invalid", reason: "staleSubject" });
      expect(late.snapshot).toEqual(completed.snapshot);
    },
  );
});

function stunningStrikeUnitRefs(): NonNullable<
  Parameters<typeof characterSeed>[0]["characterUnitRefs"]
> {
  const stunningStrike = unitLibrary.requireUnit("monk_stunning_strike");
  const support = battleStunningStrikeSupportForUnit(stunningStrike);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Stunning Strike support profile.");
  }
  return [{ unit: stunningStrike, supportProfiles: [support] }];
}

function stunningStrikeMonkBattle(): BattleState {
  return startBattleRight({
    battleId: battleId("reaction-stunning-strike"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "monk", level: 5 }],
        resources: [monksFocusResource({ usesRemaining: 2 })],
        characterUnitRefs: stunningStrikeUnitRefs(),
        attack: testQuarterstaffAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

/** The Monk's resource uses: Focus is the only resource these battles give. */
function resourceUsesRemaining(
  state: BattleState,
): readonly (number | undefined)[] {
  const monk = state.combatants.get(fighterId);
  return monk?.origin.kind === "character"
    ? monk.origin.resources.map((resource) => resource.usesRemaining)
    : [];
}

// SRD 5.2.1 equipment.md, Mastery Properties: a mastery property applies to
// any attack with the weapon, so a Reaction attack carries Topple and Sap too.
describe("reaction attack Weapon Mastery uses", () => {
  const toppleState = () =>
    fighterVsGoblinBattle({
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });

  test("an Opportunity Attack offers Topple, and its save knocks the target Prone", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      toppleState,
      false,
      "Quarterstaff",
    );
    const hitRolledFills = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: started.state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: started.state, subject, fills: hitFills }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Topple",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
    const useTopple = triggeredUseDecisionFill(decision, "use");
    const save = requireHole(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, useTopple],
      }),
      "savingThrowOutcome",
    );
    const failed = savingThrowOutcomeFill(save, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);
    const damage = requireHole(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, useTopple, failed],
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, useTopple, failed, damageRollFill(damage, 2)],
      }),
    );
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === goblinId)
        ?.conditions,
    ).toContain("prone");

    const declined = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          ...hitFills,
          triggeredUseDecisionFill(decision, "decline"),
          damageRollFill(damage, 2),
        ],
      }),
    );
    expect(
      declined.snapshot.combatants.find((c) => c.combatantId === goblinId)
        ?.conditions,
    ).not.toContain("prone");
  });

  test("an Opportunity Attack rejects a Topple decision on a miss, and a Slow decision without damage", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      toppleState,
      false,
      "Quarterstaff",
    );
    const roll = requireHole(started, "attackRoll");
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: started.state,
          subject,
          fills: [facts, attackRollFill(roll, HIT)],
        }),
      ),
      "triggeredUseDecision",
    );
    const missFills = [facts, attackRollFill(roll, MISS)];
    expect(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...missFills, triggeredUseDecisionFill(decision, "use")],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision names a use the attackHit outcome did not offer.",
    });
    expect(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          ...missFills,
          {
            kind: "triggeredUseDecision",
            holeId: triggeredUseDecisionHoleId(
              { attackRollHoleId: roll.holeId, outcome: "attackDamageDealt" },
              decision.kind === "triggeredUseDecision"
                ? decision.useRef
                : battleProcedureExecutionRefForTest("unreachable"),
            ),
            value: "use",
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A triggered use decision names a use the attackDamageDealt outcome did not offer.",
    });
  });

  test("a readied attack offers Topple at its hit", () => {
    const { started, subject, facts } = beginReaction(
      "releaseReadiedAttack",
      toppleState,
      false,
      "Quarterstaff",
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: started.state,
          subject,
          fills: [
            facts,
            attackRollFill(requireHole(started, "attackRoll"), HIT),
          ],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Topple",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
  });

  test("a Retaliation attack offers Topple at its hit", () => {
    const { started, subject, facts } = beginReaction(
      "retaliationAttack",
      () =>
        retaliationBattle({
          characterUnitRefs: masteryToppleUnitRefs(),
          weaponMasteries: quarterstaffWeaponMasterySelections(),
          attack: testQuarterstaffAttack(),
        }),
      true,
      "Quarterstaff",
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: started.state,
          subject,
          fills: [
            facts,
            attackRollFill(requireHole(started, "attackRoll"), HIT),
          ],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Topple",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
  });

  test("an Opportunity Attack offers Slow once its damage is dealt", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      () =>
        fighterVsGoblinBattle({
          characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
          weaponMasteries: [{ weaponUnitId: parseUnitId("weapon_club") }],
          attack: testLibraryWeaponAttack("weapon_club"),
        }),
      false,
      "Club",
    );
    const hitRolledFills = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: started.state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const damage = damageRollFill(
      requireHole(
        resolveBattleSubject({
          state: started.state,
          subject,
          fills: hitFills,
        }),
        "rolledDice",
      ),
      1,
    );
    const askedForSlow = resolveBattleSubject({
      state: started.state,
      subject,
      fills: [...hitFills, damage],
    });
    const decision = requireHole(askedForSlow, "triggeredUseDecision");
    expect(decision).toMatchObject({
      label: "Use Slow",
      point: { outcome: "attackDamageDealt" },
    });
    // The question keeps the state before the damage.
    if (askedForSlow.tag !== "needsHoles") {
      throw new Error("Expected the Slow decision.");
    }
    expect(askedForSlow.state.combatants.get(goblinId)?.hp).toBe(
      started.state.combatants.get(goblinId)?.hp,
    );
    const slowed = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, damage, triggeredUseDecisionFill(decision, "use")],
      }),
    );
    expect(slowed.state.combatants.get(goblinId)?.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "speedModifier",
        sourceCombatantId: fighterId,
      }),
    );
    const declined = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [
          ...hitFills,
          damage,
          triggeredUseDecisionFill(decision, "decline"),
        ],
      }),
    );
    expect(
      declined.state.combatants.get(goblinId)?.activeEffects,
    ).not.toContainEqual(expect.objectContaining({ kind: "speedModifier" }));
  });

  // SRD 5.2.1 classes.md, Stunning Strike: "Once per turn when you hit a
  // creature with a Monk weapon or an Unarmed Strike". An Opportunity Attack
  // with a Quarterstaff (a Simple Melee weapon) is such a hit.
  test("an Opportunity Attack offers Stunning Strike at its hit", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      stunningStrikeMonkBattle,
      false,
      "Quarterstaff",
    );
    const hitRolledFills = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: started.state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: started.state, subject, fills: hitFills }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Stunning Strike",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
    const use = triggeredUseDecisionFill(decision, "use");
    const save = requireHole(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, use],
      }),
      "savingThrowOutcome",
    );
    const failed = savingThrowOutcomeFill(save, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]);
    const damage = requireHole(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, use, failed],
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, use, failed, damageRollFill(damage, 1)],
      }),
    );
    expect(
      resolved.snapshot.combatants.find((c) => c.combatantId === goblinId)
        ?.conditions,
    ).toContain("stunned");
    expect(resourceUsesRemaining(started.state)).toEqual([2]);
    expect(resourceUsesRemaining(resolved.state)).toEqual([1]);
  });

  // RAW rules-glossary.md, "Grappling": the condition ends "if the grappler has
  // the Incapacitated condition". The session keeps the battle a Reaction waits
  // on, and the next answer replays the attack from it. So that battle is the one
  // before the attack, as on the Monk's own turn, and the strike shows with its
  // damage.
  test("a readied attack's Stunning Strike ends the target's grapple with its damage", () => {
    const { started, subject, facts } = beginReaction(
      "releaseReadiedAttack",
      () => ({
        ...stunningStrikeMonkBattle(),
        grapples: [
          {
            grapplerId: goblinId,
            targetId: fighterId,
            escapeDc: difficultyClass(12),
            reachFeet: movementFeet(5),
            hand: "left",
          },
        ],
      }),
      false,
      "Quarterstaff",
    );
    expect(started.state.grapples).toHaveLength(1);
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: started.state, subject, fills });
    const rolled = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hit = withSimultaneousEffectOrder(resolve(rolled), rolled);
    const used = [
      ...hit,
      triggeredUseDecisionFill(
        requireHole(resolve(hit), "triggeredUseDecision"),
        "use",
      ),
    ];
    const save = requireHole(resolve(used), "savingThrowOutcome");
    const shown = (state: BattleState) => ({
      grapples: state.grapples,
      stunned: snapshotBattle(state)
        .combatants.find(({ combatantId }) => combatantId === goblinId)
        ?.conditions.includes("stunned"),
      focus: resourceUsesRemaining(state),
      hp: Number(state.combatants.get(goblinId)?.hp),
    });
    const beforeAttack = shown(started.state);
    const strike = (succeeded: boolean) => {
      const saved = [
        ...used,
        savingThrowOutcomeFill(save, [
          { targetId: goblinId, succeeded, withoutRoll: true as const },
        ]),
      ];
      const waiting = resolve(saved);
      const damage = requireHole(waiting, "rolledDice");
      if (waiting.tag !== "needsHoles") throw new Error("Expected holes.");
      expect(shown(waiting.state)).toEqual(beforeAttack);
      return shown(
        requireResolved(
          resolveBattleSubject({
            state: waiting.state,
            subject,
            fills: [...saved, damageRollFill(damage, 4)],
          }),
        ).state,
      );
    };

    const struck = { focus: [1], hp: beforeAttack.hp - (4 + 3) };
    expect(beforeAttack).toMatchObject({ stunned: false, focus: [2] });
    expect(strike(false)).toEqual({ ...struck, grapples: [], stunned: true });
    expect(strike(true)).toEqual({
      ...struck,
      grapples: started.state.grapples,
      stunned: false,
    });
  });

  // Changes the turn's uses by hand while the window is open: a journaled move doesn't see it.
  test.fails("an Opportunity Attack offers no Stunning Strike once the Monk used it this turn", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      stunningStrikeMonkBattle,
      false,
      "Quarterstaff",
    );
    const hitRolledFills = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: started.state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({ state: started.state, subject, fills: hitFills }),
      ),
      "triggeredUseDecision",
    );
    const usedState: BattleState = {
      ...started.state,
      currentTurnResources: {
        ...started.state.currentTurnResources,
        stunningStrikesUsedThisTurn: [
          { attackerId: fighterId, procedureRef: decision.useRef },
        ],
      },
    };
    // With Stunning Strike used, the damage is the only thing at the hit, so
    // no order is asked and the damage roll comes next.
    requireHole(
      resolveBattleSubject({
        state: usedState,
        subject,
        fills: hitRolledFills,
      }),
      "rolledDice",
    );
  });

  test("a readied attack offers Stunning Strike at its hit", () => {
    const { started, subject, facts } = beginReaction(
      "releaseReadiedAttack",
      stunningStrikeMonkBattle,
      false,
      "Quarterstaff",
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: started.state,
          subject,
          fills: [
            facts,
            attackRollFill(requireHole(started, "attackRoll"), HIT),
          ],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Stunning Strike",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
  });

  test("a Retaliation attack offers Stunning Strike at its hit", () => {
    const { started, subject, facts } = beginReaction(
      "retaliationAttack",
      () =>
        retaliationBattle(
          {
            characterUnitRefs: stunningStrikeUnitRefs(),
            weaponMasteries: [],
            attack: testQuarterstaffAttack(),
          },
          {
            classLevels: [{ className: "monk", level: 5 }],
            resources: [monksFocusResource({ usesRemaining: 2 })],
          },
        ),
      true,
      "Quarterstaff",
    );
    const decision = requireHole(
      resolveBattleSubject(
        withHitOrder({
          state: started.state,
          subject,
          fills: [
            facts,
            attackRollFill(requireHole(started, "attackRoll"), HIT),
          ],
        }),
      ),
      "triggeredUseDecision",
    );
    expect(decision).toMatchObject({
      label: "Stunning Strike",
      actorId: fighterId,
      point: { outcome: "attackHit" },
    });
  });

  test("an Opportunity Attack applies Sap on a hit", () => {
    const { started, subject, facts } = beginReaction(
      "opportunityAttack",
      () =>
        fighterVsGoblinBattle({
          characterUnitRefs: masterySapUnitRefs(),
          weaponMasteries: longswordWeaponMasterySelections(),
        }),
      false,
      "Longsword",
    );
    const hitRolledFills = [
      facts,
      attackRollFill(requireHole(started, "attackRoll"), HIT),
    ];
    const hitFills = withSimultaneousEffectOrder(
      resolveBattleSubject({
        state: started.state,
        subject: subject,
        fills: hitRolledFills,
      }),
      hitRolledFills,
    );
    const damage = requireHole(
      resolveBattleSubject({ state: started.state, subject, fills: hitFills }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject,
        fills: [...hitFills, damageRollFill(damage, 1)],
      }),
    );
    expect(resolved.state.combatants.get(goblinId)?.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceCombatantId: fighterId }),
      ]),
    );
  });
});
