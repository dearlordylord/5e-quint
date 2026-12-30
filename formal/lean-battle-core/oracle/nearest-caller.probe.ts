import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  expendedSlotsForSpellLevel,
  interruptDecisionFill,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  legendaryGoblinStatBlock,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import { attackSubject } from "../../../packages/battle-runtime/src/stat-block-attack-rider.test-support.ts";
import { damageSourceFactsAsAsked } from "../../../packages/battle-runtime/src/damage-source-facts.test-support.ts";
import { combatantId } from "../../../packages/battle-runtime/src/identity.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Frontier = Extract<
  ReturnType<typeof settleBattleRuntimeTransaction>,
  { tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
const attacker = combatantId("nearest-attacker");
const warlock = combatantId("nearest-warlock");
const serialize = (_key: string, value: unknown) =>
  value instanceof Map
    ? { map: [...value] }
    : value instanceof Set
      ? { set: [...value] }
      : value;

for (const id of ["legendary-return", "declined-lr-control"] as const)
  test(id, () => {
    const accept = id === "legendary-return";
    const rows: unknown[] = [];
    const observations: Record<string, unknown> = {};
    const output = path.join(process.env.START_TURN_EVIDENCE!, `${id}.json`);
    const write = () =>
      fs.writeFileSync(
        output,
        JSON.stringify(
          { id, roles: { attacker, warlock }, observations, rows },
          serialize,
          2,
        ) + "\n",
      );
    // Explicit synthetic fixture: Goblin Warrior plus the Balor's LR trait.
    const attackerProfile = legendaryGoblinStatBlock();
    observations.profile = "Synthetic Legendary Goblin; not canonical Goblin";
    observations.attackerProfile = attackerProfile;
    let session = startBattleSessionRight({
      battleId: battleId(`nearest-caller-${id}`),
      combatants: [
        {
          ...statBlockCreatureInit({
            combatantId: attacker,
            statBlock: attackerProfile,
            initiative: 20,
            currentHp: 7,
          }),
        },
        characterSeed({
          combatantId: warlock,
          displayName: "Nearest Warlock",
          initiative: 10,
          currentHp: 19,
          maxHp: 19,
          attack: null,
          classLevels: [{ className: "warlock", level: 2 }],
          spellcasting: wizardSpellcasting({
            className: "warlock",
            cantrips: [],
            preparedSpells: [spellRecord("hellish_rebuke")],
            spellSlots: [{ spellLevel: 1, count: 2 }],
          }),
        }),
      ],
    });
    let transaction: Input["transaction"] = null;
    let frontier: Frontier | null = null;
    const detached = () => structuredClone({ session, transaction, frontier });
    const submit = (operation: Input["operation"], refused = false) => {
      const before = detached();
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      rows.push({ operation, before, result: structuredClone(result) });
      write();
      if (refused) {
        expect(result.tag).toBe("invalid");
        if (result.tag !== "invalid")
          throw new Error("Expected wrong caller refusal");
        expect(detached()).toEqual(before);
        expect(result.resolution.session).toEqual(before.session);
        expect(result.transaction).toEqual(before.transaction);
        expect(result.resolution.envelope.frontier).toEqual(before.frontier);
        return;
      }
      if (result.tag === "invalid")
        throw new Error(`Runtime refused: ${result.resolution.message}`);
      if (result.tag === "defect")
        throw new Error(`Runtime defect: ${JSON.stringify(result.issue)}`);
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
      if (f?.kind !== "holes" || !f.holes[0])
        throw new Error("Expected actual pending question");
      return f.holes[0];
    };
    const answer = (fill: BattleFill) => {
      const f = pending();
      if (f?.kind !== "holes") throw new Error("Expected selected procedure");
      submit({
        kind: "ordinarySubject",
        subject: f.replaySubject,
        fills: [fill],
      });
    };
    const hp = () => [
      Number(session.state.combatants.get(attacker)!.hp),
      Number(session.state.combatants.get(warlock)!.hp),
    ];
    const resources = () => {
      const a = session.state.combatants.get(attacker)!;
      if (a.origin.kind !== "statBlock")
        throw new Error("Expected synthetic Legendary Goblin admission");
      return {
        slots: expendedSlotsForSpellLevel(session.state, warlock, 1),
        reaction: session.state.combatants.get(warlock)!.reactionAvailable,
        attackerReaction: a.reactionAvailable,
        legendary: a.origin.execution.resourcePools.find(
          (pool) => pool.kind === "failedSavingThrowSuccess",
        )?.usesRemaining,
      };
    };
    try {
      observations.initial = detached();
      expect(hp()).toEqual([7, 19]);
      expect(attackerProfile.statBlock.savingThrowModifiers).toContainEqual({
        ability: "dex",
        modifier: 2,
      });
      expect(resources()).toEqual({
        slots: 0,
        reaction: true,
        attackerReaction: true,
        legendary: 3,
      });
      const outer = attackSubject(
        session.state,
        "Scimitar",
        "rolled",
        attacker,
      );
      observations.outer = outer;
      observations.offered = discoverBattleActs(session);
      submit({ kind: "ordinarySubject", subject: outer, fills: [] });
      const target = hole();
      expect(target.kind).toBe("targetChoice");
      answer(
        attackTargetFill(
          target,
          attacker,
          warlock,
          undefined,
          damageSourceFactsAsAsked(target, {
            nearSourceId: attacker,
            reactorIds: [warlock],
            reactorSeesSource: true,
          }),
        ),
      );
      const attack = hole();
      if (attack.kind !== "attackRoll")
        throw new Error("Expected Scimitar roll");
      expect(Number(attack.attackBonus)).toBe(4);
      answer(attackRollFill(attack, { naturalD20: 15, total: 19 }));
      answer(damageRollFillWithGroups(hole(), [[1]]));
      if (
        pending()?.kind === "holes" &&
        hole().kind === "attackDamageDisposition"
      )
        answer(attackDamageDispositionFill(hole(), { kind: "ordinaryDamage" }));
      expect(hp()).toEqual([7, 16]);
      const interrupted = pending();
      if (interrupted?.kind !== "interruptDecision")
        throw new Error("Expected Rebuke offer");
      expect(interrupted.decisionHole.trigger).toBe("afterDamage");
      const rebuke = interrupted.choices.find(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "castTriggeredReactionSpell",
      );
      if (
        rebuke?.kind !== "nestedProcedure" ||
        rebuke.subject.command !== "castTriggeredReactionSpell"
      )
        throw new Error("Expected actual Rebuke procedure");
      expect(rebuke.subject.actorId).toBe(attacker);
      expect(rebuke.subject.reactorId).toBe(warlock);
      observations.beforeReaction = detached();
      observations.rebuke = rebuke;
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(interrupted.decisionHole, {
          kind: "resolve",
          responderId: warlock,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: rebuke.subject.procedureRef,
            fills: [],
          },
        }),
      });
      const save = hole();
      if (save.kind !== "savingThrowOutcome")
        throw new Error("Expected Rebuke save");
      observations.save = save;
      expect(save).toMatchObject({
        ability: "dex",
        dc: { kind: "fixed", dc: 13 },
        sourceProcedureRef: rebuke.subject.procedureRef,
      });
      const failed = savingThrowOutcomeFill(save, [
        { targetId: attacker, succeeded: false, naturalD20: 2 },
      ]);
      answer(failed);
      const lr = hole();
      if (lr.kind !== "savingThrowOutcome")
        throw new Error("Expected same save's LR choice");
      expect(lr.holeId).toBe(save.holeId);
      expect(
        lr.failedSavingThrowSuccesses?.map((option) => option.rollerId),
      ).toEqual([attacker]);
      const retainedOuter = session.state.interruptStack.map((frame) =>
        frame.kind === "interruptCheckpoint" ? frame.frame.continuation : frame,
      );
      observations.beforeLR = detached();
      observations.beforeLRResources = resources();
      const chosen = {
        ...failed,
        value: {
          ...failed.value,
          outcomes: failed.value.outcomes.map((outcome) => ({
            ...outcome,
            failedSavingThrowSuccess: {
              kind: accept ? ("succeed" as const) : ("decline" as const),
            },
          })),
        },
      };
      answer(chosen);
      observations.afterLR = detached();
      observations.afterLRResources = resources();
      observations.afterLRHp = hp();
      write();
      // Establish fault reach before inspecting the remaining damage question.
      if (process.env.NEAREST_CALLER_FAULT_HIT_FILE) {
        const receipt = fs.existsSync(process.env.NEAREST_CALLER_FAULT_HIT_FILE)
          ? (JSON.parse(
              fs.readFileSync(
                process.env.NEAREST_CALLER_FAULT_HIT_FILE,
                "utf8",
              ),
            ) as { hits: unknown[] })
          : { hits: [] };
        observations.fault = receipt;
        write();
        if (accept) expect(receipt.hits.length).toBeGreaterThan(0);
        else expect(receipt.hits.length).toBe(0);
      }
      expect(hp()).toEqual([7, 16]);
      const returned = pending();
      expect(returned?.kind).toBe("holes");
      if (returned?.kind !== "holes")
        throw new Error("Lost B's remaining damage question");
      expect(returned.replaySubject).toEqual(rebuke.subject);
      expect(
        session.state.interruptStack.map((frame) =>
          frame.kind === "interruptCheckpoint"
            ? frame.frame.continuation
            : frame,
        ),
      ).toEqual(retainedOuter);
      expect(hole().kind).toBe("rolledDice");
      expect(resources()).toEqual({
        slots: 0,
        reaction: false,
        attackerReaction: true,
        legendary: accept ? 2 : 3,
      });
      observations.beforeWrongCaller = detached();
      submit({ kind: "ordinarySubject", subject: outer, fills: [] }, true);
      observations.afterWrongCaller = detached();
      answer(damageRollFillWithGroups(hole(), [[1, 1]]));
      expect(pending()).toBeNull();
      expect(transaction).toBeNull();
      expect(hp()).toEqual([accept ? 6 : 5, 16]);
      expect(resources()).toEqual({
        slots: 1,
        reaction: false,
        attackerReaction: true,
        legendary: accept ? 2 : 3,
      });
      const next = discoverBattleActs(session).find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.actorId === attacker &&
          subject.command === "endTurn",
      );
      expect(next).toBeDefined();
      observations.final = {
        session: detached(),
        resources: resources(),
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
