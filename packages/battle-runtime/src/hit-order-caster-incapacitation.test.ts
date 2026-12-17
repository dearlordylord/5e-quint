// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
import { describe, expect, test } from "vitest";
import {
  battleResolutionHolesForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleFrontierInterruptDecisionForState,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  interruptDecisionFill,
  masteryToppleUnitRefs,
  quarterstaffWeaponMasterySelections,
  reactionChoiceWithSubject,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  resolveReadySpellForTest,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testQuarterstaffAttack,
  triggeredUseDecisionFill,
  wizardId,
  wizardSpellcasting,
  simultaneousEffectOrderFill,
  hasCondition,
} from "./battle-runtime.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { ATTACK_HIT_EFFECT_SPELL_USE_LABEL } from "./battle-reducer/attack-hit-effect-spells.ts";
import { classLevel } from "@dnd/shared/types";

describe("hit order after the attacker becomes Incapacitated", () => {
  test.each([
    ["divine_smite", 1],
    ["divine_smite", 30],
    ["ensnaring_strike", 1],
    ["ensnaring_strike", 30],
  ] as const)(
    "%s at %i HP before a Readied Ray starts casting only while conscious",
    (spellId, startingHp) => {
      const session = startBattleSessionRight({
        battleId: battleId("hit-order-caster-incapacitation"),
        combatants: [
          characterSeed({
            combatantId: wizardId,
            initiative: 30,
            attack: null,
            spellcasting: wizardSpellcasting(),
          }),
          characterSeed({
            initiative: 20,
            currentHp: startingHp,
            maxHp: 30,
            classLevels: [
              { className: "fighter", level: classLevel(1) },
              {
                className: spellId === "divine_smite" ? "paladin" : "ranger",
                level: classLevel(5),
              },
            ],
            attack: testQuarterstaffAttack(),
            characterUnitRefs: masteryToppleUnitRefs(),
            weaponMasteries: quarterstaffWeaponMasterySelections(),
            spellcasting: {
              ...wizardSpellcasting({
                preparedSpells: [spellRecord(spellId)],
              }),
              spellcastingSource: {
                tag: "classSpellcasting",
                className: spellId === "divine_smite" ? "paladin" : "ranger",
                abilityModifier: 3,
              },
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const ready = requireResolved(
        resolveReadySpellForTest({
          state: session.state,
          actorId: wizardId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            wizardId,
            cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
          ),
          trigger: "saveFailed",
        }),
      );
      const state = requireResolved(
        endTurn({ state: ready.state, actorId: wizardId }),
      ).state;
      const subject = fighterAttackSubject(state, "Quarterstaff");
      const target = attackInitialTargetHole(state, subject);
      const roll = attackRollHoleAfterTarget(state, target, subject);
      const rolled = [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 15, naturalD20: 10 }),
      ];
      const orderHole = requireHole(
        resolveBattleSubject({ state, subject, fills: rolled }),
        "simultaneousEffectOrder",
      );
      const ordered = [
        ...rolled,
        simultaneousEffectOrderFill(
          orderHole,
          spellId === "ensnaring_strike"
            ? [
                "Use Topple",
                ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
                "The attack's damage",
              ]
            : ["Use Topple", "The attack's damage"],
        ),
      ];
      const use = triggeredUseDecisionFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: ordered }),
          "triggeredUseDecision",
        ),
        "use",
      );
      const save = requireHole(
        resolveBattleSubject({ state, subject, fills: [...ordered, use] }),
        "savingThrowOutcome",
      );
      const window = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...ordered,
          use,
          savingThrowOutcomeFill(save, [
            { targetId: goblinId, succeeded: false, withoutRoll: true },
          ]),
        ],
      });
      if (window.tag !== "needsHoles")
        throw new Error(`Expected failed-save window: ${window.tag}`);
      const decision = battleFrontierInterruptDecisionForState(window.state);
      if (decision === null) throw new Error("Expected interrupt frontier");
      const release = reactionChoiceWithSubject(decision.choices);
      if (
        release.subject.tag !== "runtimeCommand" ||
        release.subject.command !== "releaseReadiedSpell"
      )
        throw new Error("Expected Readied Ray");
      const released = resolveBattleInterrupt({
        state: window.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: wizardId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: release.subject.procedureRef,
            fills: [],
          },
        }),
      });
      if (released.tag !== "needsHoles")
        throw new Error(`Expected Ray target: ${released.tag}`);
      const raySubject = release.subject;
      const rayTarget = targetFill(
        requireHole(released, "targetChoice"),
        fighterId,
      );
      const rayRoll = attackRollFill(
        requireHole(
          resolveBattleSubject({
            state: released.state,
            subject: raySubject,
            fills: [rayTarget],
          }),
          "attackRoll",
        ),
        { total: 25, naturalD20: 15 },
      );
      const rayDamage = requireHole(
        resolveBattleSubject({
          state: released.state,
          subject: raySubject,
          fills: [rayTarget, rayRoll],
        }),
        "rolledDice",
      );
      const resumed = resolveBattleSubject({
        state: released.state,
        subject: raySubject,
        fills: [rayTarget, rayRoll, damageRollFillWithGroups(rayDamage, [[8]])],
      });
      expect(resumed.tag).toBe("needsHoles");
      if (resumed.tag !== "needsHoles") return;
      expect(Number(resumed.state.combatants.get(fighterId)?.hp)).toBe(
        Math.max(0, startingHp - 8),
      );
      const spellDecision = battleResolutionHolesForTest(resumed).find(
        (hole) => hole.kind === "triggeredUseDecision",
      );
      const newFills =
        spellDecision === undefined
          ? []
          : [triggeredUseDecisionFill(spellDecision, "use")];
      const casting = resolveBattleSubject({
        state: resumed.state,
        subject,
        fills: newFills,
      });
      if (startingHp === 1) {
        if (spellDecision !== undefined) expect(casting.tag).toBe("invalid");
        const declineFills =
          spellDecision === undefined
            ? []
            : [triggeredUseDecisionFill(spellDecision, "decline")];
        const declined = resolveBattleSubject({
          state: resumed.state,
          subject,
          fills: declineFills,
        });
        const normalDamage = requireHole(declined, "rolledDice");
        const finished = requireResolved(
          resolveBattleSubject({
            state: resumed.state,
            subject,
            fills: [
              ...declineFills,
              damageRollFillWithGroups(normalDamage, [[1]]),
            ],
          }),
        );
        expect(Number(finished.state.combatants.get(fighterId)?.hp)).toBe(0);
        expect(
          resolveBattleSubject({ state: finished.state, subject, fills: [] }),
        ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
        expect(
          Number(finished.state.combatants.get(goblinId)?.hp),
        ).toBeLessThan(Number(state.combatants.get(goblinId)?.hp));
        expect(finished.snapshot.turn.bonusActionQuotaAvailable).toBe(true);
        const caster = finished.state.combatants.get(fighterId);
        if (caster?.origin.kind !== "character")
          throw new Error("Expected caster");
        expect(
          caster.origin.spellcasting?.spellSlots.map((slot) => slot.expended),
        ).toEqual([0]);
        const target = finished.state.combatants.get(goblinId);
        if (target === undefined) throw new Error("Expected target");
        expect(
          hasCondition(
            combatantConditions(BATTLE_WITHOUT_AURAS, target),
            "restrained",
          ),
        ).toBe(false);
        return;
      }
      expect(spellDecision).toBeDefined();
      const castFills =
        spellId === "ensnaring_strike"
          ? [
              ...newFills,
              savingThrowOutcomeFill(
                requireHole(casting, "savingThrowOutcome"),
                [{ targetId: goblinId, succeeded: false, withoutRoll: true }],
              ),
            ]
          : newFills;
      const atDamage = resolveBattleSubject({
        state: resumed.state,
        subject,
        fills: castFills,
      });
      const damage = requireHole(atDamage, "rolledDice");
      const finished = requireResolved(
        resolveBattleSubject({
          state: resumed.state,
          subject,
          fills: [
            ...castFills,
            damageRollFillWithGroups(
              damage,
              spellId === "divine_smite" ? [[1], [1, 1]] : [[1]],
            ),
          ],
        }),
      );
      expect(finished.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
      const caster = finished.state.combatants.get(fighterId);
      if (caster?.origin.kind !== "character")
        throw new Error("Expected caster");
      expect(
        caster.origin.spellcasting?.spellSlots.map((slot) => slot.expended),
      ).toEqual([1]);
      if (spellId === "ensnaring_strike") {
        const target = finished.state.combatants.get(goblinId);
        if (target === undefined) throw new Error("Expected target");
        expect(
          hasCondition(
            combatantConditions(BATTLE_WITHOUT_AURAS, target),
            "restrained",
          ),
        ).toBe(true);
        expect(caster.concentration).not.toBeNull();
      }
    },
  );
});
