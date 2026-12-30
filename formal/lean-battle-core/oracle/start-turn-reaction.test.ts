import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  expendedSlotsForSpellLevel,
  interruptDecisionFill,
  targetFill,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import {
  houndSpaceFill,
  strikeFill,
} from "../../../packages/battle-runtime/src/faithful-hound.test-support.ts";
import { spellBattleWithTargetRayOfFrost } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import {
  singleTargetSavingThrowOutcomeFill,
  spellCasterId,
  spellTargetId,
  spellRecord,
} from "../../../packages/battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  battleAreaId,
  combatantId,
} from "../../../packages/battle-runtime/src/identity.ts";
import { proficiencyBonus } from "../../../packages/shared/src/types.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Frontier = Extract<
  ReturnType<typeof settleBattleRuntimeTransaction>,
  { tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
const c = combatantId("regression-C"),
  d = combatantId("regression-D");
const areas = [
  battleAreaId("regression-hound-1"),
  battleAreaId("regression-hound-2"),
];
const serialize = (_key: string, value: unknown) =>
  value instanceof Map
    ? { map: [...value] }
    : value instanceof Set
      ? { set: [...value] }
      : value;

for (const accept of [false, true])
  test(`two hounds after ${accept ? "accepted" : "declined"} Reaction`, () => {
    let session: BattleRuntimeSession = spellBattleWithTargetRayOfFrost({
      casterClassLevels: [{ className: "wizard", level: 9 }],
      casterProficiencyBonus: proficiencyBonus(4),
      targetClassLevels: [{ className: "wizard", level: 1 }],
      preparedSpells: [spellRecord("faithful_hound")],
      spellSlots: [{ spellLevel: 4, count: 2 }],
      casterHp: 100,
      casterMaxHp: 100,
      targetHp: 100,
      targetMaxHp: 100,
      extraTargetIds: [c, d],
      extraTargetHp: 100,
      extraTargetMaxHp: 100,
    });
    let transaction: Input["transaction"] = null;
    let frontier: Frontier | null = null;
    const current = (): Frontier | null => frontier;
    const rows: unknown[] = [];
    const output = path.join(
      process.env.START_TURN_EVIDENCE!,
      accept ? "accepted.json" : "declined.json",
    );
    const write = () =>
      fs.writeFileSync(
        output,
        JSON.stringify({ accept, rows }, serialize, 2) + "\n",
      );
    const submit = (operation: Input["operation"]) => {
      const before = structuredClone({ state: session.state, transaction });
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      rows.push({ operation, before, result: structuredClone(result) });
      write();
      if (result.tag === "invalid")
        throw new Error(`Runtime refused: ${result.resolution.message}`);
      session = result.resolution.session;
      transaction = result.tag === "needsHoles" ? result.transaction : null;
      frontier =
        result.tag === "needsHoles"
          ? result.resolution.envelope.frontier
          : null;
      return result;
    };
    const offered = (predicate: (s: BattleSubject) => boolean) => {
      const act = discoverBattleActs(session).find((a) => predicate(a.subject));
      if (!act) throw new Error("Expected an offered act");
      return act.subject;
    };
    const act = (subject: BattleSubject) =>
      submit({ kind: "ordinarySubject", subject, fills: [] });
    const answer = (fill: BattleFill) => {
      if (frontier?.kind !== "holes")
        throw new Error("Expected question frontier");
      return submit({
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [fill],
      });
    };
    const hole = (): BattleHole => {
      if (frontier?.kind !== "holes" || !frontier.holes[0])
        throw new Error("Expected a question");
      return frontier.holes[0];
    };
    const end = () =>
      act(
        offered((s) => s.tag === "runtimeCommand" && s.command === "endTurn"),
      );
    const orderFill = (
      q: Extract<BattleHole, { kind: "startTurnOccurrenceOrder" }>,
    ): BattleFill => {
      const [first, second, ...rest] = q.occurrences;
      return {
        kind: q.kind,
        holeId: q.holeId,
        value: {
          occurrenceIds: [
            first.occurrenceId,
            second.occurrenceId,
            ...rest.map((o) => o.occurrenceId),
          ],
        },
      };
    };
    const settleEmptyHounds = () => {
      for (let count = 0; frontier !== null && count < 8; count++) {
        const q = hole();
        if (q.kind === "startTurnOccurrenceOrder") answer(orderFill(q));
        else if (q.kind === "persistentAreaSourceTurnStrike")
          answer(strikeFill(q, { kind: "noEnemyWithinReach" }));
        else throw new Error(`Unexpected setup question ${q.kind}`);
      }
      expect(frontier).toBeNull();
    };
    for (let index = 0; index < 2; index++) {
      if (index) {
        for (let turn = 0; turn < 4; turn++) end();
        settleEmptyHounds();
      }
      act(offered((s) => s.tag === "actionSpell" && s.mode.tag === "cast"));
      expect(hole().kind).toBe("spellAreaChoice");
      answer(houndSpaceFill(hole(), areas[index]));
      expect(frontier).toBeNull();
    }
    expect(expendedSlotsForSpellLevel(session.state, spellCasterId, 4)).toBe(2);
    end();
    const ready = offered(
      (s) =>
        s.tag === "actionSpell" &&
        s.mode.tag === "ready" &&
        s.mode.trigger === "saveFailed",
    );
    act(ready);
    expect(frontier).toBeNull();
    expect(session.state.readiedSpells.has(spellTargetId)).toBe(true);
    for (let turn = 0; turn < 3; turn++) end();
    const initial = structuredClone(session.state);
    const order = hole();
    if (order.kind !== "startTurnOccurrenceOrder")
      throw new Error("Expected source order");
    answer(orderFill(order));
    const questions: { kind: string; areaId?: string; targetId?: string }[] =
      [];
    let windows = 0,
      rayDamage = false;
    for (let step = 0; frontier !== null && step < 30; step++) {
      const pending = current();
      if (pending?.kind === "interruptDecision") {
        windows++;
        const q = pending.decisionHole;
        expect(q.trigger).toBe("saveFailed");
        expect(q.eligibleResponders).toEqual([spellTargetId]);
        const choice = pending.choices.find(
          (x) =>
            x.kind === "nestedProcedure" &&
            x.subject.command === "releaseReadiedSpell" &&
            x.subject.readiedSpellCasterId === spellTargetId,
        );
        if (
          !choice ||
          choice.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        )
          throw new Error("Expected responder's offered release");
        expect(choice.subject.actorId).toBe(spellCasterId);
        expect(choice.subject.procedureRef).toBe(
          initial.readiedSpells.get(spellTargetId)!.procedureRef,
        );
        if (windows === 1) {
          const before = structuredClone({ state: session.state, transaction });
          const operation = {
            kind: "interruptDecision",
            fill: interruptDecisionFill(q, { kind: "decline", responderId: c }),
          } as const;
          const result = settleBattleRuntimeTransaction({
            session,
            transaction,
            operation,
          });
          rows.push({
            refused: true,
            operation,
            before,
            result: structuredClone(result),
          });
          write();
          expect(result.tag).toBe("invalid");
          expect(result.resolution.session.state).toEqual(before.state);
          expect(session.state).toEqual(before.state);
          expect(transaction).toEqual(before.transaction);
        }
        const take = accept && windows === 1;
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            q,
            take
              ? {
                  kind: "resolve",
                  responderId: spellTargetId,
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: choice.subject.procedureRef,
                    fills: [],
                  },
                }
              : { kind: "decline", responderId: spellTargetId },
          ),
        });
        continue;
      }
      const q = hole();
      if (q.kind === "persistentAreaSourceTurnStrike") {
        const index = areas.indexOf(q.areaId);
        expect(index).toBeGreaterThanOrEqual(0);
        questions.push({
          kind: q.kind,
          areaId: q.areaId,
          targetId: index === 0 ? c : d,
        });
        answer(
          strikeFill(q, {
            kind: "strikesEnemyWithinReach",
            targetId: index === 0 ? c : d,
          }),
        );
      } else if (
        q.kind === "savingThrowOutcome" &&
        "persistentAreaSaveDamage" in q
      ) {
        const source = q.persistentAreaSaveDamage;
        expect(source.sourceCombatantId).toBe(spellCasterId);
        expect(source.targetId).toBe(
          areas.indexOf(source.areaId) === 0 ? c : d,
        );
        expect(
          initial.combatants
            .get(spellCasterId)!
            .activeEffects.find(
              (effect) => effect.effectRef === source.effectRef,
            ),
        ).toMatchObject({
          areaId: source.areaId,
          sourceCombatantId: spellCasterId,
        });
        questions.push({
          kind: q.kind,
          areaId: source.areaId,
          targetId: source.targetId,
        });
        answer(singleTargetSavingThrowOutcomeFill(q, source.targetId, false));
      } else if (q.kind === "targetChoice") {
        rayDamage = true;
        questions.push({ kind: q.kind, targetId: spellCasterId });
        answer(targetFill(q, spellCasterId));
      } else if (q.kind === "attackRoll") {
        questions.push({ kind: q.kind });
        answer(
          attackRollFill(q, {
            naturalD20: 15,
            total: 15 + Number(q.attackBonus),
          }),
        );
      } else if (q.kind === "rolledDice") {
        questions.push({ kind: q.kind });
        answer(damageRollFillWithGroups(q, [rayDamage ? [1] : [1, 1, 1, 1]]));
        rayDamage = false;
      } else throw new Error(`Unexpected question ${q.kind}`);
    }
    rows.push({
      initial,
      questions,
      windows,
      final: structuredClone(session.state),
      transaction,
    });
    write();
    expect(frontier).toBeNull();
    expect(transaction).toBeNull();
    expect(windows).toBe(accept ? 1 : 2);
    expect(
      questions
        .filter((q) => q.kind === "persistentAreaSourceTurnStrike")
        .map((q) => [q.areaId, q.targetId]),
    ).toEqual([
      [areas[0], c],
      [areas[1], d],
    ]);
    expect(Number(session.state.combatants.get(c)!.hp)).toBe(96);
    expect(Number(session.state.combatants.get(d)!.hp)).toBe(96);
    expect(Number(session.state.combatants.get(spellCasterId)!.hp)).toBe(
      accept ? 99 : 100,
    );
    expect(Number(session.state.combatants.get(spellTargetId)!.hp)).toBe(100);
    expect(session.state.readiedSpells.has(spellTargetId)).toBe(!accept);
    expect(session.state.combatants.get(spellTargetId)!.reactionAvailable).toBe(
      !accept,
    );
    expect(
      session.state.combatants.get(spellTargetId)!.concentration === null,
    ).toBe(accept);
    for (const id of [spellCasterId, c, d])
      expect(session.state.combatants.get(id)!.reactionAvailable).toBe(true);
    const sources = (state: BattleRuntimeSession["state"]) =>
      state.combatants
        .get(spellCasterId)!
        .activeEffects.filter(
          (e) =>
            e.kind === "persistentAreaSaveDamage" &&
            e.lifecycle === "sourceTurnStrike",
        )
        .map((e) => ({
          effectRef: e.effectRef,
          source: e.sourceCombatantId,
          areaId: e.areaId,
        }));
    const initialSources = sources(initial);
    expect(initialSources.map((s) => s.areaId)).toEqual(areas);
    expect(new Set(initialSources.map((s) => s.effectRef)).size).toBe(2);
    expect(initialSources.map((s) => s.source)).toEqual([
      spellCasterId,
      spellCasterId,
    ]);
    expect(sources(session.state)).toEqual(initialSources);
    const slow = session.state.combatants
      .get(spellCasterId)!
      .activeEffects.filter((effect) => effect.kind === "speedModifier");
    expect(slow).toHaveLength(accept ? 1 : 0);
    if (accept)
      expect(slow[0]).toMatchObject({
        sourceCombatantId: spellTargetId,
        change: { kind: "delta", deltaFeet: -10 },
        expiresAt: { kind: "startOfTurn", combatantId: spellTargetId },
      });
    expect(expendedSlotsForSpellLevel(session.state, spellCasterId, 4)).toBe(2);
    rows.push({
      snapshot: snapshotBattle(session.state),
      next: offered(
        (s) =>
          s.tag === "runtimeCommand" &&
          s.actorId === spellCasterId &&
          s.command === "endTurn",
      ),
    });
    write();
    end();
    expect(frontier).toBeNull();
    expect(session.state.combatants.get(spellTargetId)!.reactionAvailable).toBe(
      true,
    );
    expect(session.state.readiedSpells.has(spellTargetId)).toBe(false);
    expect(
      session.state.combatants.get(spellTargetId)!.concentration,
    ).toBeNull();
    expect(
      session.state.combatants
        .get(spellCasterId)!
        .activeEffects.filter((effect) => effect.kind === "speedModifier"),
    ).toHaveLength(0);
    rows.push({
      recovered: structuredClone(session.state),
      next: offered(
        (s) =>
          s.tag === "runtimeCommand" &&
          s.actorId === spellTargetId &&
          s.command === "endTurn",
      ),
    });
    write();
  });
