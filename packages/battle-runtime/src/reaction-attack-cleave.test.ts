// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// equipment.md, Cleave: "If you hit a creature with a melee attack roll using
// this weapon, you can make a melee attack roll with the weapon against a
// second creature within 5 feet of the first that is also within your reach.
// ... You can make this extra attack only once per turn." A Reaction attack is
// such a hit, on another creature's turn.
import { describe, expect, test } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterSeed,
  chosenTargetFactsForTest,
  concentrationSavingThrowFill,
  damageRollFill,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  masteryCleaveUnitRefs,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-runtime.test-support.ts";
import {
  battleId,
  damageRollFillWithGroups,
  findHole,
  endTurn,
  savingThrowOutcomeFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  beginReaction,
  HIT,
  MISS,
  retaliationBattle,
} from "./reaction-attack.test-support.ts";

const KINDS = [
  "opportunityAttack",
  "releaseReadiedAttack",
  "retaliationAttack",
] as const;
type Kind = (typeof KINDS)[number];

/** Below the second creature's Armor Class of 10. */
const CLEAVE_MISS = { total: 5, naturalD20: 3 } as const;

const cleaveSeed = {
  characterUnitRefs: masteryCleaveUnitRefs(),
  weaponMasteries: greataxeWeaponMasterySelections(),
  attack: testGreataxeAttack(),
};

const secondCreature = characterSeed({
  combatantId: skeletonId,
  displayName: "Second Creature",
  initiative: 5,
  currentHp: 10,
  maxHp: 10,
  attack: null,
});

function cleaveBattle(
  kind: Kind,
  seed: typeof cleaveSeed = cleaveSeed,
): BattleState {
  return kind === "retaliationAttack"
    ? retaliationBattle(seed, { others: [secondCreature] })
    : fighterVsGoblinBattle({ ...seed, others: [secondCreature] });
}

/** The Fighter's hit on the Goblin, with its damage rolled. */
function reactionAttackHit(kind: Kind, battle = cleaveBattle(kind)) {
  const reaction = beginReaction(kind, undefined, false, "Greataxe", battle);
  const roll = requireHole(reaction.started, "attackRoll");
  const rolled = [reaction.facts, attackRollFill(roll, HIT)];
  const damage = requireHole(
    resolveBattleSubject({
      state: reaction.started.state,
      subject: reaction.subject,
      fills: rolled,
    }),
    "rolledDice",
  );
  const fills = [...rolled, damageRollFill(damage, 4)];
  const resolve = (more: readonly BattleFill[] = []) =>
    resolveBattleSubject({
      state: reaction.started.state,
      subject: reaction.subject,
      fills: [...fills, ...more],
    });
  return { ...reaction, roll, fills, resolve };
}

/** The second creature, with what makes it Cleave's target as asked. */
function cleaveTargetFill(
  state: BattleState,
  target: Parameters<typeof chosenTargetFactsForTest>[0],
): BattleFill {
  return targetFill(target, skeletonId, [
    attackTargetSpatialFact(
      fighterId,
      skeletonId,
      attackExecutionSelectionForSubjectForTest(
        fighterAttackSubject(state, "Greataxe"),
      ),
    ),
    ...chosenTargetFactsForTest(target, skeletonId),
  ]);
}

function concentrating(state: BattleState, id: typeof goblinId): BattleState {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error(`Expected ${id}.`);
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...creature,
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          `synthetic-${id}-concentration`,
        ),
        effectKind: "spellEffect",
      },
    }),
  };
}

const hp = (state: BattleState, id: typeof goblinId) =>
  Number(state.combatants.get(id)?.hp);

describe("Cleave after a Reaction attack", () => {
  test.each(KINDS)(
    "%s offers Cleave, and its extra attack hits the second creature",
    (kind) => {
      const hit = reactionAttackHit(kind);
      const decision = requireHole(hit.resolve(), "unitFeatureDecision");
      expect(decision).toMatchObject({
        label: "Use Cleave",
        choices: ["use", "decline"],
      });

      const declined = requireResolved(
        hit.resolve([unitFeatureDecisionFill(decision, "decline")]),
      );
      expect(hp(declined.state, skeletonId)).toBe(10);
      expect(
        declined.state.currentTurnResources
          .weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([]);

      const use = unitFeatureDecisionFill(decision, "use");
      const target = requireHole(hit.resolve([use]), "targetChoice");
      const aimed = [use, cleaveTargetFill(hit.initial, target)];
      const cleaveRoll = requireHole(hit.resolve(aimed), "attackRoll");
      expect(cleaveRoll).toMatchObject({ label: "Cleave attack roll" });
      const rolled = [...aimed, attackRollFill(cleaveRoll, HIT)];
      const cleaveDamage = requireHole(hit.resolve(rolled), "rolledDice");
      const resolved = requireResolved(
        hit.resolve([...rolled, damageRollFill(cleaveDamage, 4)]),
      );
      // Cleave adds no positive ability modifier to the extra attack's damage.
      expect(hp(resolved.state, skeletonId)).toBe(6);
      expect(hp(resolved.state, goblinId)).toBeLessThan(
        hp(hit.initial, goblinId),
      );
      // The use is the Fighter's, on another creature's turn.
      expect(resolved.snapshot.currentActorId).not.toBe(fighterId);
      expect(
        resolved.state.currentTurnResources
          .weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([fighterId]);
      expect(
        resolved.snapshot.combatants.find((c) => c.combatantId === fighterId)
          ?.reactionAvailable,
      ).toBe(false);
      expect(resolved.state.readiedResponses.has(fighterId)).toBe(false);

      // A missed extra attack still spends Cleave.
      const missed = requireResolved(
        hit.resolve([...aimed, attackRollFill(cleaveRoll, CLEAVE_MISS)]),
      );
      expect(hp(missed.state, skeletonId)).toBe(10);
      expect(
        missed.state.currentTurnResources
          .weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([fighterId]);
    },
  );

  test.each(KINDS)(
    "%s offers no Cleave when the attacker used it this turn",
    (kind) => {
      const hit = reactionAttackHit(kind);
      const decision = requireHole(hit.resolve(), "unitFeatureDecision");
      const spent = {
        ...hit.started.state,
        currentTurnResources: {
          ...hit.started.state.currentTurnResources,
          weaponMasteryCleaveAttackersUsedThisTurn: [fighterId],
        },
      };
      const again = (more: readonly BattleFill[] = []) =>
        resolveBattleSubject({
          state: spent,
          subject: hit.subject,
          fills: [...hit.fills, ...more],
        });
      expect(hp(requireResolved(again()).state, skeletonId)).toBe(10);
      expect(again([unitFeatureDecisionFill(decision, "use")])).toMatchObject({
        tag: "invalid",
      });
    },
  );

  test.each(KINDS)("%s offers no Cleave on a miss", (kind) => {
    const reaction = beginReaction(
      kind,
      undefined,
      false,
      "Greataxe",
      cleaveBattle(kind),
    );
    const roll = requireHole(reaction.started, "attackRoll");
    const missed = requireResolved(
      resolveBattleSubject({
        state: reaction.started.state,
        subject: reaction.subject,
        fills: [reaction.facts, attackRollFill(roll, MISS)],
      }),
    );
    expect(hp(missed.state, skeletonId)).toBe(10);
    expect(
      missed.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([]);
  });

  test.each(KINDS)(
    "%s offers Cleave but not Horde Breaker, which is once on the attacker's own turns",
    (kind) => {
      const hit = reactionAttackHit(
        kind,
        cleaveBattle(kind, {
          ...cleaveSeed,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...masteryCleaveUnitRefs(),
          ],
        }),
      );
      const offered = hit.resolve();
      if (offered.tag !== "needsHoles") throw new Error("Expected Cleave.");
      const decision = requireHole(offered, "unitFeatureDecision");
      expect(decision).toMatchObject({ label: "Use Cleave" });
      // No order to choose between Cleave and Horde Breaker.
      expect(
        battleResolutionHolesForTest(offered).map((hole) => hole.kind),
      ).toEqual(["unitFeatureDecision"]);
      expect(
        requireResolved(
          hit.resolve([unitFeatureDecisionFill(decision, "decline")]),
        ).state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([]);
    },
  );

  test.each(KINDS)(
    "%s keeps the first creature's Concentration save out of Cleave's attack",
    (kind) => {
      const battle = concentrating(cleaveBattle(kind), goblinId);
      const reaction = beginReaction(
        kind,
        undefined,
        false,
        "Greataxe",
        battle,
      );
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: reaction.started.state,
          subject: reaction.subject,
          fills,
        });
      const roll = requireHole(reaction.started, "attackRoll");
      const rolled = [reaction.facts, attackRollFill(roll, HIT)];
      const damaged = [
        ...rolled,
        damageRollFill(requireHole(resolve(rolled), "rolledDice"), 4),
      ];
      const saved = [
        ...damaged,
        concentrationSavingThrowFill(
          requireHole(resolve(damaged), "concentrationSavingThrow"),
          true,
        ),
      ];
      const use = unitFeatureDecisionFill(
        requireHole(resolve(saved), "unitFeatureDecision"),
        "use",
      );
      const aimed = [
        ...saved,
        use,
        cleaveTargetFill(
          battle,
          requireHole(resolve([...saved, use]), "targetChoice"),
        ),
      ];
      const cleaveRolled = [
        ...aimed,
        attackRollFill(requireHole(resolve(aimed), "attackRoll"), HIT),
      ];
      const resolved = requireResolved(
        resolve([
          ...cleaveRolled,
          damageRollFill(requireHole(resolve(cleaveRolled), "rolledDice"), 4),
        ]),
      );
      expect(hp(resolved.state, skeletonId)).toBe(6);
      expect(
        resolved.state.combatants.get(goblinId)?.concentration,
      ).toMatchObject({ effectKind: "spellEffect" });
    },
  );

  test("an Opportunity Attack offers Cleave again after the Fighter used it on its own turn", () => {
    const ownTurnCleave = (state: BattleState): BattleState => {
      const subject = fighterAttackSubject(state, "Greataxe");
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({ state, subject, fills });
      const first = requireHole(resolve([]), "targetChoice");
      const aimed = [
        attackTargetFill(
          first,
          fighterId,
          goblinId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
      ];
      const rolled = [
        ...aimed,
        attackRollFill(requireHole(resolve(aimed), "attackRoll"), HIT),
      ];
      const damaged = [
        ...rolled,
        damageRollFill(requireHole(resolve(rolled), "rolledDice"), 1),
      ];
      const use = unitFeatureDecisionFill(
        requireHole(resolve(damaged), "unitFeatureDecision"),
        "use",
      );
      const second = [
        ...damaged,
        use,
        cleaveTargetFill(
          state,
          requireHole(resolve([...damaged, use]), "targetChoice"),
        ),
      ];
      const cleaveRolled = [
        ...second,
        attackRollFill(requireHole(resolve(second), "attackRoll"), HIT),
      ];
      const done = requireResolved(
        resolve([
          ...cleaveRolled,
          damageRollFill(requireHole(resolve(cleaveRolled), "rolledDice"), 1),
        ]),
      ).state;
      expect(
        done.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
      ).toEqual([fighterId]);
      return done;
    };
    const reaction = beginReaction(
      "opportunityAttack",
      ownTurnCleave,
      false,
      "Greataxe",
      cleaveBattle("opportunityAttack"),
    );
    const roll = requireHole(reaction.started, "attackRoll");
    const rolled = [reaction.facts, attackRollFill(roll, HIT)];
    const damage = requireHole(
      resolveBattleSubject({
        state: reaction.started.state,
        subject: reaction.subject,
        fills: rolled,
      }),
      "rolledDice",
    );
    // The Goblin's turn has its own once-per-turn use.
    expect(
      requireHole(
        resolveBattleSubject({
          state: reaction.started.state,
          subject: reaction.subject,
          fills: [...rolled, damageRollFill(damage, 1)],
        }),
        "unitFeatureDecision",
      ),
    ).toMatchObject({ label: "Use Cleave" });
  });

  test.each(KINDS)(
    "%s asks for the second creature's Concentration save after Cleave's damage",
    (kind) => {
      const battle = concentrating(cleaveBattle(kind), skeletonId);
      const hit = reactionAttackHit(kind, battle);
      const use = unitFeatureDecisionFill(
        requireHole(hit.resolve(), "unitFeatureDecision"),
        "use",
      );
      const aimed = [
        use,
        cleaveTargetFill(
          battle,
          requireHole(hit.resolve([use]), "targetChoice"),
        ),
      ];
      const rolled = [
        ...aimed,
        attackRollFill(requireHole(hit.resolve(aimed), "attackRoll"), HIT),
      ];
      const damaged = [
        ...rolled,
        damageRollFill(requireHole(hit.resolve(rolled), "rolledDice"), 4),
      ];
      const save = requireHole(
        hit.resolve(damaged),
        "concentrationSavingThrow",
      );
      const kept = requireResolved(
        hit.resolve([...damaged, concentrationSavingThrowFill(save, true)]),
      );
      expect(hp(kept.state, skeletonId)).toBe(6);
      expect(
        kept.state.combatants.get(skeletonId)?.concentration,
      ).toMatchObject({ effectKind: "spellEffect" });
      const broken = requireResolved(
        hit.resolve([...damaged, concentrationSavingThrowFill(save, false)]),
      );
      expect(broken.state.combatants.get(skeletonId)?.concentration).toBeNull();
    },
  );

  /** Ray of Enfeeblement gives Disadvantage on Strength-based D20 Tests. */
  const WEAKENED_HIT = { ...HIT, rollMode: "disadvantage" } as const;

  /**
   * The Wizard's Ray of Enfeeblement on the Fighter, then the Fighter's turn.
   * Each of its Strength damage rolls asks for the penalty die.
   */
  function enfeebledFighterBattle(): BattleState {
    const session = startBattleSessionRight({
      battleId: battleId("reaction-cleave-enfeebled"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Wizard",
          initiative: 30,
          classLevels: [{ className: "wizard", level: 3 }],
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("ray_of_enfeeblement")],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
        characterSeed({ initiative: 20, ...cleaveSeed }),
        statBlockCreatureInit({ initiative: 10 }),
        secondCreature,
      ],
    });
    const ray = spellAct({ session, spellId: "ray_of_enfeeblement" });
    const target = spellTargetListFill(
      findHole(ray.initialHoles, "spellTargetList"),
      wizardId,
      "ray_of_enfeeblement",
      [fighterId],
    );
    const cast = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: ray.subject,
        fills,
      });
    const save = requireHole(cast([target]), "savingThrowOutcome");
    const enfeebled = requireResolved(
      cast([
        target,
        savingThrowOutcomeFill(save, [
          { targetId: fighterId, succeeded: false, withoutRoll: true as const },
        ]),
      ]),
    ).state;
    return requireResolved(endTurn({ state: enfeebled, actorId: wizardId }))
      .state;
  }

  test.each(["opportunityAttack", "releaseReadiedAttack"] as const)(
    "%s takes its own penalty die, and Cleave's attack takes Cleave's",
    (kind) => {
      const battle = enfeebledFighterBattle();
      const reaction = beginReaction(
        kind,
        undefined,
        false,
        "Greataxe",
        battle,
      );
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: reaction.started.state,
          subject: reaction.subject,
          fills,
        });
      /** Answers a damage roll and then its penalty die. */
      const rollsWithPenalty = (fills: readonly BattleFill[]) => {
        const damaged = [
          ...fills,
          damageRollFill(requireHole(resolve(fills), "rolledDice"), 6),
        ];
        const penalty = requireHole(resolve(damaged), "rolledDice");
        expect(penalty).toHaveProperty("sourceDamageRollPenalty");
        return [...damaged, damageRollFillWithGroups(penalty, [[2]])];
      };
      const rolled = [
        reaction.facts,
        attackRollFill(
          requireHole(reaction.started, "attackRoll"),
          WEAKENED_HIT,
        ),
      ];
      const damaged = rollsWithPenalty(rolled);
      const use = unitFeatureDecisionFill(
        requireHole(resolve(damaged), "unitFeatureDecision"),
        "use",
      );
      const aimed = [
        ...damaged,
        use,
        cleaveTargetFill(
          battle,
          requireHole(resolve([...damaged, use]), "targetChoice"),
        ),
      ];
      const cleaveRolled = [
        ...aimed,
        attackRollFill(requireHole(resolve(aimed), "attackRoll"), WEAKENED_HIT),
      ];
      const resolved = requireResolved(resolve(rollsWithPenalty(cleaveRolled)));
      // 6, less the penalty die of 2, with no ability modifier.
      expect(hp(resolved.state, skeletonId)).toBe(6);
    },
  );
});
