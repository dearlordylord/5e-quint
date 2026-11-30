import { describe, expect, test } from "vitest";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleObjectId,
  cantripSpellInvocationRef,
  damageRollFillWithGroups,
  endTurn,
  interruptDecisionFill,
  movementFeet,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  wizardSpellcasting,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellObjectTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

describe("single-target object Spell Attack turn bookkeeping", () => {
  test.each([
    { readied: false, hit: false, alreadyRolled: false },
    { readied: false, hit: true, alreadyRolled: false },
    { readied: true, hit: false, alreadyRolled: false },
    { readied: true, hit: true, alreadyRolled: false },
    { readied: true, hit: true, alreadyRolled: true },
  ])(
    "readied=$readied hit=$hit alreadyRolled=$alreadyRolled",
    ({ readied, hit, alreadyRolled }) => {
      const fireBolt = spellRecord("fire_bolt");
      const rayOfFrost = spellRecord("ray_of_frost");
      const session = spellBattle({
        cantrips: [fireBolt],
        targetSpellcasting: wizardSpellcasting({
          cantrips: [rayOfFrost],
          preparedSpells: [],
        }),
      });
      const cast = {
        tag: "actionSpell",
        actorId: spellCasterId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          spellCasterId,
          cantripSpellInvocationRef(fireBolt.id, "spellAttackDamage"),
        ),
        mode: { tag: "cast" },
      } satisfies BattleSubject;
      function openAttack() {
        if (!readied) {
          return {
            subject: cast,
            opened: resolveBattleSubject({
              state: session.state,
              subject: cast,
              fills: [],
            }),
          };
        }

        const held = requireResolved(
          resolveBattleSubject({
            state: session.state,
            subject: { ...cast, mode: { tag: "ready", trigger: "spellCast" } },
            fills: [],
          }),
        );
        expect(held.state.currentTurnResources.attackRollMadeThisTurn).toBe(
          false,
        );
        expect(held.state.currentTurnResources.actionResources).toEqual([]);
        const nextTurn = requireResolved(
          endTurn({ state: held.state, actorId: spellCasterId }),
        );
        const awaiting = resolveBattleSubject({
          state: {
            ...nextTurn.state,
            currentTurnResources: {
              ...nextTurn.state.currentTurnResources,
              attackRollMadeThisTurn: alreadyRolled,
            },
          },
          subject: {
            tag: "actionSpell",
            actorId: spellTargetId,
            procedureRef: requireCharacterSpellProcedureRefForTest(
              session,
              spellTargetId,
              cantripSpellInvocationRef(rayOfFrost.id, "spellAttackDamage"),
            ),
            mode: { tag: "ready", trigger: "attackHit" },
          },
          fills: [],
        });
        if (awaiting.tag === "invalid") {
          throw new Error(
            `Could not open the readied release: ${awaiting.message}`,
          );
        }
        const decision = battleFrontierInterruptDecisionForState(
          awaiting.state,
        );
        const choice = decision?.choices.find(
          (candidate) =>
            candidate.kind === "nestedProcedure" &&
            candidate.subject.command === "releaseReadiedSpell",
        );
        if (
          decision == null ||
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        ) {
          throw new Error("Expected the readied Fire Bolt release choice.");
        }
        return {
          subject: choice.subject,
          opened: resolveBattleInterrupt({
            state: awaiting.state,
            fill: interruptDecisionFill(decision.decisionHole, {
              kind: "resolve",
              responderId: spellCasterId,
              choice: {
                kind: "releaseReadiedSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [],
              },
            }),
          }),
        };
      }

      const { subject, opened: opening } = openAttack();
      const opened = requireNeedsHoles(opening);
      const objectId = battleObjectId("spell-attack-turn-object");
      const target = spellObjectTargetFill({
        hole: requireHole(opened, "objectTargetChoice"),
        objectId,
        spellId: fireBolt.id,
        casterId: spellCasterId,
        enemies: [],
        rangeFeet: movementFeet(120),
        distanceFeet: movementFeet(30),
        ignitionDisposition: { kind: "notFlammable" },
      });
      const targeted = requireNeedsHoles(
        resolveBattleSubject({ state: opened.state, subject, fills: [target] }),
      );
      const roll = requireHole(targeted, "attackRoll");
      expect(targeted.state.currentTurnResources.attackRollMadeThisTurn).toBe(
        alreadyRolled,
      );
      const rollFill = attackRollFill(
        roll,
        hit ? { total: 18, naturalD20: 12 } : { total: 1, naturalD20: 1 },
      );
      const attackResult = resolveBattleSubject({
        state: opened.state,
        subject,
        fills: [target, rollFill],
      });
      const rolled = hit
        ? requireNeedsHoles(attackResult)
        : requireResolved(attackResult);
      expect(rolled.state.currentTurnResources.attackRollMadeThisTurn).toBe(
        !readied || alreadyRolled,
      );
      const completed = requireResolved(
        hit
          ? resolveBattleSubject({
              state: readied ? rolled.state : opened.state,
              subject,
              fills: [
                target,
                rollFill,
                damageRollFillWithGroups(requireHole(rolled, "rolledDice"), [
                  [4],
                ]),
              ],
            })
          : rolled,
      );
      expect(completed.state.currentTurnResources.attackRollMadeThisTurn).toBe(
        !readied || alreadyRolled,
      );
      expect(completed.objectDamages ?? []).toEqual(
        hit ? [expect.objectContaining({ objectId })] : [],
      );
      if (readied) {
        expect(completed.state.readiedSpells.has(spellCasterId)).toBe(false);
        expect(
          completed.state.combatants.get(spellCasterId)?.reactionAvailable,
        ).toBe(false);
        expect(completed.state.interruptStack).toEqual([]);
      }
    },
  );
});
