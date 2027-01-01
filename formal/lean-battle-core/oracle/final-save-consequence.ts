import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { attackBonus } from "../../../packages/shared/src/types.ts";
import { statBlockId } from "../../../packages/shared/src/game-facts.ts";
import { assertStatBlockForTest } from "../../../packages/surface/src/surface/stat-block-catalog.test-support.ts";
import { optionalCombatantConditions } from "../../../packages/battle-runtime/src/condition-ledger.test-support.ts";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  masteryToppleUnitRefs,
  quarterstaffWeaponMasterySelections,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testQuarterstaffAttack,
  triggeredUseDecisionFill,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
} from "../../../packages/battle-runtime/src/index.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Frontier = Extract<
  ReturnType<typeof settleBattleRuntimeTransaction>,
  { tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
const balorId = combatantId("final-save-balor");
const directory = process.env.FINAL_SAVE_EVIDENCE;
if (directory === undefined) throw new Error("Set FINAL_SAVE_EVIDENCE.");
const serialize = (_key: string, value: unknown) =>
  value instanceof Map ? { map: [...value] } : value;

for (const mode of [
  "immediate-success",
  "accepted-resistance",
  "declined-resistance",
] as const)
  test(`Topple ${mode} preserves the hit and gates Prone`, () => {
    const rows: unknown[] = [];
    const observations: Record<string, unknown> = {};
    const write = () =>
      fs.writeFileSync(
        path.join(directory, `${mode}.json`),
        JSON.stringify({ mode, observations, rows }, serialize, 2) + "\n",
      );
    const fighter = characterSeed({
      initiative: 20,
      classLevel: 17,
      currentHp: 40,
      maxHp: 40,
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: { ...testQuarterstaffAttack(), attackBonus: attackBonus(9) },
    });
    let session = startBattleSessionRight({
      battleId: battleId(`final-save-${mode}`),
      combatants: [
        {
          ...fighter,
          creatureInit: {
            ...fighter.creatureInit,
            weaponProficiencies: [
              { kind: "weapon_category", category: "simple" },
            ] as const,
          },
        },
        statBlockCreatureInit({
          combatantId: balorId,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_balor"),
          ),
          initiative: 15,
          currentHp: 100,
        }),
      ],
    });
    let transaction: Input["transaction"] = null;
    let frontier: Frontier | null = null;
    const detached = () => structuredClone({ session, transaction, frontier });
    const submit = (operation: Input["operation"]) => {
      const before = detached();
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      rows.push({ operation, before, result: structuredClone(result) });
      write();
      if (result.tag === "invalid") throw new Error(result.resolution.message);
      if (result.tag === "defect")
        throw new Error(JSON.stringify(result.issue));
      session = result.resolution.session;
      transaction = result.tag === "needsHoles" ? result.transaction : null;
      frontier =
        result.tag === "needsHoles"
          ? result.resolution.envelope.frontier
          : null;
    };
    const pending = (): Frontier | null => frontier;
    const hole = (): BattleHole => {
      const f = pending();
      if (
        f?.kind !== "holes" ||
        f.holes.length !== 1 ||
        f.holes[0] === undefined
      )
        throw new Error(`Expected one question, got ${JSON.stringify(f)}`);
      return f.holes[0];
    };
    const answer = (fill: BattleFill) => {
      const f = pending();
      if (f?.kind !== "holes")
        throw new Error("Expected a selected procedure.");
      submit({
        kind: "ordinarySubject",
        subject: f.replaySubject,
        fills: [fill],
      });
    };
    const status = () => {
      const target = session.state.combatants.get(balorId)!;
      if (target.origin.kind !== "statBlock")
        throw new Error("Expected admitted Balor.");
      return {
        attackerHp: Number(session.state.combatants.get(fighterId)!.hp),
        targetHp: Number(target.hp),
        prone: optionalCombatantConditions(target)?.prone,
        legendaryUses: target.origin.execution.resourcePools.find(
          (pool) => pool.kind === "failedSavingThrowSuccess",
        )?.usesRemaining,
        attackerReaction:
          session.state.combatants.get(fighterId)!.reactionAvailable,
        targetReaction: target.reactionAvailable,
        actionTaken: session.state.currentTurnResources.actionTakenThisTurn,
        bonusAction: session.state.currentTurnResources.currentHasBonusAction,
      };
    };
    const resisted = mode === "accepted-resistance";
    const failed = mode === "declined-resistance";
    try {
      observations.initial = detached();
      observations.initialStatus = status();
      expect(status()).toMatchObject({
        attackerHp: 40,
        targetHp: 100,
        prone: false,
        legendaryUses: 3,
        attackerReaction: true,
        targetReaction: true,
        actionTaken: false,
        bonusAction: true,
      });
      const subject = fighterAttackSubject(session.state, "Quarterstaff");
      const act = discoverBattleActs(session).find(
        (candidate) =>
          JSON.stringify(candidate.subject) === JSON.stringify(subject),
      );
      expect(act).toBeDefined();
      observations.offeredAttack = act;
      submit({ kind: "ordinarySubject", subject, fills: [] });
      answer(attackTargetFill(hole(), fighterId, balorId));
      const attack = hole();
      expect(attack.kind).toBe("attackRoll");
      if (attack.kind !== "attackRoll")
        throw new Error("Expected attack roll.");
      expect(Number(attack.attackBonus)).toBe(9);
      answer(attackRollFill(attack, { naturalD20: 12, total: 21 }));
      answer(
        simultaneousEffectOrderFill(hole(), [
          "Use Topple",
          "The attack's damage",
        ]),
      );
      answer(triggeredUseDecisionFill(hole(), "use"));
      const save = hole();
      expect(save.kind).toBe("savingThrowOutcome");
      if (save.kind !== "savingThrowOutcome")
        throw new Error("Expected Topple save.");
      observations.save = save;
      expect(save).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: 17 },
      });
      expect(save.failedSavingThrowSuccesses).toBeUndefined();
      const rolled = savingThrowOutcomeFill(save, [
        {
          targetId: balorId,
          succeeded: mode === "immediate-success",
          naturalD20: mode === "immediate-success" ? 12 : 2,
        },
      ]);
      answer(rolled);
      if (mode !== "immediate-success") {
        const choice = hole();
        expect(choice.kind).toBe("savingThrowOutcome");
        if (choice.kind !== "savingThrowOutcome")
          throw new Error("Expected LR choice.");
        expect(choice.holeId).toBe(save.holeId);
        expect(
          choice.failedSavingThrowSuccesses?.map((option) => option.rollerId),
        ).toEqual([balorId]);
        observations.offer = { checkpoint: detached(), status: status() };
        expect(status()).toMatchObject({
          prone: false,
          legendaryUses: 3,
          targetHp: 100,
        });
        answer({
          ...rolled,
          value: {
            ...rolled.value,
            outcomes: rolled.value.outcomes.map((outcome) => ({
              ...outcome,
              failedSavingThrowSuccess: {
                kind: resisted ? ("succeed" as const) : ("decline" as const),
              },
            })),
          },
        });
      }
      observations.afterSave = { checkpoint: detached(), status: status() };
      write();
      expect(hole().kind).toBe("rolledDice");
      expect(status()).toMatchObject({
        attackerHp: 40,
        targetHp: 100,
        prone: false,
        legendaryUses: 3,
        attackerReaction: true,
        targetReaction: true,
      });
      answer(damageRollFillWithGroups(hole(), [[2]]));
      if (
        pending()?.kind === "holes" &&
        hole().kind === "attackDamageDisposition"
      )
        answer(attackDamageDispositionFill(hole(), { kind: "ordinaryDamage" }));
      expect(pending()).toBeNull();
      expect(transaction).toBeNull();
      expect(status()).toEqual({
        attackerHp: 40,
        targetHp: 95,
        prone: failed,
        legendaryUses: resisted ? 2 : 3,
        attackerReaction: true,
        targetReaction: true,
        actionTaken: true,
        bonusAction: true,
      });
      const next = discoverBattleActs(session).find(
        ({ subject: candidate }) =>
          candidate.tag === "runtimeCommand" &&
          candidate.actorId === fighterId &&
          candidate.command === "endTurn",
      );
      expect(next).toBeDefined();
      observations.final = {
        status: status(),
        checkpoint: detached(),
        snapshot: snapshotBattle(session.state),
        next,
      };
      write();
    } catch (error) {
      observations.error =
        error instanceof Error
          ? { message: error.message, stack: error.stack }
          : String(error);
      write();
      throw error;
    }
  });
