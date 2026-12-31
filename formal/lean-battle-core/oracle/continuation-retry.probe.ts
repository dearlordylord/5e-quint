import fs from "node:fs";
import path from "node:path";
import { Result } from "effect";
import { afterEach, expect, test, vi } from "vitest";
import { abilityModifier, armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { battleRuntimeSessionWithState } from "../../../packages/battle-runtime/src/battle-runtime-context.ts";
import { armorClassAgainstAttack } from "../../../packages/battle-runtime/src/battle-reducer/armor-class-collector.ts";
import * as direct from "../../../packages/battle-runtime/src/ordinary-attack-core.ts";
import * as brutal from "../../../packages/battle-runtime/src/battle-reducer/brutal-strike-attack-roll.ts";
import { battlePendingTransactionEnvelopeForSession, retainBattleRuntimeContinuation, settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import { discoverBattleActs, type BattleFill, type BattleHole } from "../../../packages/battle-runtime/src/index.ts";
import { castReactionSpell } from "../../../packages/battle-runtime/src/spell-cast-reactions.test-support.ts";
import { attackRollFill, attackTargetFill, battleId, characterSeed, characterAttackSubjectForTest, damageRollFillWithGroups, fighterId, interruptDecisionFill, recklessAttackFeature, simultaneousEffectOrderFill, spellRecord, startBattleSessionRight, supportedBattleUnitRef, testCharacterD20Statistics, triggeredUseDecisionFill, unitFeatureDecisionFill, unitLibrary, wizardId, wizardSpellcasting } from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Step = ReturnType<typeof settleBattleRuntimeTransaction>;
type Frontier = Step["resolution"]["envelope"]["frontier"];
const replacer = (_key: string, value: unknown) => value instanceof Map ? { map: [...value] } : value instanceof Set ? { set: [...value] } : value;
const detached = <T>(value: T): T => structuredClone(value);
afterEach(() => vi.restoreAllMocks());
function initialSession() {
  const initial = startBattleSessionRight({ battleId: battleId("continuation-retry"), combatants: [
    characterSeed({ combatantId: fighterId, initiative: 20, currentHp: 200, maxHp: 200, classLevels: [{ className: "barbarian", level: 9 }], unitFeatures: [recklessAttackFeature()], characterUnitRefs: [supportedBattleUnitRef(unitLibrary.requireUnit("barbarian_brutal_strike"))] }),
    characterSeed({ combatantId: wizardId, initiative: 10, currentHp: 200, maxHp: 200, d20Statistics: testCharacterD20Statistics({ str: 16, dex: 10 }), spellcasting: wizardSpellcasting({ preparedSpells: [spellRecord("shield")], spellSlots: [{ spellLevel: 1, count: 1 }] }) }),
  ] });
  const target = initial.state.combatants.get(wizardId);
  if (target?.origin.kind !== "character") throw new Error("Expected Shield Wizard");
  const base = { kind: "ability_sum", base: armorClass(10), abilityModifiers: ["dex"], source: "default_unarmored" } as const;
  const session = battleRuntimeSessionWithState(initial, { ...initial.state, combatants: new Map(initial.state.combatants).set(wizardId, { ...target, armorClass: { ...target.armorClass, base, abilityModifiers: { ...target.armorClass.abilityModifiers, dex: abilityModifier(0) } }, origin: { ...target.origin, unarmoredArmorClassBases: { shielded: base, unshielded: base } } }) });
  expect(armorClassAgainstAttack(session.state, session.state.combatants.get(wizardId)!, "none")).toBe(10);
  return session;
}
function history(retained: boolean, invalidTail: boolean) {
  const id = `${retained ? "direct" : "replay"}-${invalidTail ? "invalid" : "control"}`;
  const rows: unknown[] = [];
  const route: string[] = [];
  (globalThis as typeof globalThis & { __continuationRetryRoute: string[] }).__continuationRetryRoute = route;
  const checkpoints: Record<string, unknown> = {};
  let session = initialSession();
  let transaction: Input["transaction"] = null;
  let frontier: Frontier | null = null;
  const tokens = new WeakMap<object, number>();
  let serial = 0;
  const identity = (token: object | null) => {
    if (token === null) return null;
    if (!tokens.has(token)) tokens.set(token, ++serial);
    return tokens.get(token);
  };
  const start = vi.spyOn(direct, "startOrdinaryAttackCore");
  const selection = vi.spyOn(brutal, "brutalStrikeOnAttackRoll");
  const subject = characterAttackSubjectForTest(session.state, fighterId, "Longsword");
  const output = path.join(process.env.CONTINUATION_RETRY_EVIDENCE!, `${id}.json`);
  const write = () => fs.writeFileSync(output, JSON.stringify({ id, retained, invalidTail, subject, checkpoints, rows }, replacer, 2) + "\n");
  const state = () => {
    const target = session.state.combatants.get(wizardId)!;
    if (target.origin.kind !== "character" || target.origin.spellcasting === undefined) throw new Error("Expected Shield slots");
    return { hp: Number(target.hp), slot: Number(target.origin.spellcasting.spellSlots[0]!.expended), reaction: target.reactionAvailable, brutal: session.state.currentTurnResources.brutalStrike.kind, actionSpent: session.state.currentTurnResources.actionTakenThisTurn, rolled: session.state.currentTurnResources.attackRollMadeThisTurn };
  };
  const prefix = () => {
    const kept = retainBattleRuntimeContinuation(session, transaction);
    if (Result.isFailure(kept)) throw new Error(kept.failure);
    return kept.success.pending?.fills ?? [];
  };
  const observe = (name: string) => {
    const observed = detached({ frontier, state: state(), acceptedPrefix: prefix() });
    checkpoints[name] = observed;
    write();
    return observed;
  };
  const submit = (operation: Input["operation"], expected: "needsHoles" | "invalid" | "settled" = "needsHoles") => {
    const before = { transactionIdentity: identity(transaction), state: detached(state()), frontier: detached(frontier) };
    const result = settleBattleRuntimeTransaction({ session, transaction, operation, ...(retained ? { ordinaryAttackCore: true as const } : {}) });
    rows.push({ operation: detached(operation), before, result: detached(result), returnedTransactionIdentity: identity(result.tag === "needsHoles" || result.tag === "invalid" ? result.transaction : null), routeCalls: { observed: [...route], directStart: start.mock.calls.length, brutalRollSelection: selection.mock.calls.length } });
    write();
    expect(result.tag).toBe(expected);
    if (result.tag === "defect") throw new Error(JSON.stringify(result.issue));
    session = result.resolution.session;
    transaction = result.tag === "needsHoles" || result.tag === "invalid" ? result.transaction : null;
    frontier = result.tag === "needsHoles" || result.tag === "invalid" ? result.resolution.envelope.frontier : null;
    return result;
  };
  const hole = <K extends BattleHole["kind"]>(kind: K): Extract<BattleHole, { kind: K }> => {
    expect(frontier?.kind).toBe("holes");
    if (frontier?.kind !== "holes") throw new Error(`Expected ${kind}`);
    expect(frontier.holes.map(h => h.kind)).toEqual([kind]);
    const found = frontier.holes[0];
    if (found?.kind !== kind) throw new Error(`Expected ${kind}`);
    return found as Extract<BattleHole, { kind: K }>;
  };
  const answer = (...fills: readonly BattleFill[]) => submit({ kind: "ordinarySubject", subject, fills });
  try {
    checkpoints.initial = detached(state());
    answer();
    answer(attackTargetFill(hole("targetChoice"), fighterId, wizardId));
    answer(unitFeatureDecisionFill(hole("unitFeatureDecision"), "use"));
    const asked = hole("attackRoll");
    const activation = asked.ongoingFeatureActivations?.[0];
    if (activation === undefined) throw new Error("Expected Reckless offer");
    const bonus = Number(asked.attackBonus);
    checkpoints.actualRoll = { asked, bonus, natural: 15 - bonus, total: 15 };
    expect(bonus).toBe(3);
    expect(15 - bonus).toBe(12);
    answer(attackRollFill(asked, { total: 15, naturalD20: 15 - bonus, rollMode: "normal", activatedOngoingFeatureProcedureRef: activation.procedureRef }));
    observe("shieldWindow");
    const shieldFrontier = frontier as Frontier | null;
    if (shieldFrontier?.kind !== "interruptDecision") throw new Error("Expected Shield window");
    expect(shieldFrontier.decisionHole.eligibleResponders).toEqual([wizardId]);
    submit({ kind: "interruptDecision", fill: interruptDecisionFill(shieldFrontier.decisionHole, castReactionSpell(wizardId, session.state)) });
    const orderHole = hole("simultaneousEffectOrder");
    observe("paidShield");
    expect(state()).toMatchObject({ hp: 200, slot: 1, reaction: false });
    const selectionAtPaidShield = selection.mock.calls.length;
    const order = simultaneousEffectOrderFill(orderHole);
    const beforeOrderToken = transaction;
    const ordered = submit({ kind: "ordinarySubject", subject, fills: invalidTail ? [order, { kind: "concentrationSavingThrow", holeId: order.holeId, value: { succeeded: true, withoutRoll: true } }] : [order] }, invalidTail ? "invalid" : "needsHoles");
    if (invalidTail) {
      expect(ordered).toMatchObject({ tag: "invalid", resolution: { reason: "invalidFill" } });
      expect(transaction).not.toBe(beforeOrderToken);
    }
    const returnedToken = transaction;
    const published = battlePendingTransactionEnvelopeForSession(transaction!, session);
    expect(published.tag).toBe("valid");
    const afterOrder = observe("afterOrder");
    expect(afterOrder.acceptedPrefix).toContainEqual(order);
    expect(afterOrder.acceptedPrefix.some(fill => fill.kind === "attackRoll")).toBe(true);
    expect(afterOrder.acceptedPrefix.some(fill => fill.kind === "targetChoice")).toBe(true);
    const firstQuestionKinds = afterOrder.frontier?.kind === "holes"
      ? afterOrder.frontier.holes.map(question => question.kind) : [];
    if (invalidTail) {
      checkpoints.emptyRetrySubmittedOnReturnedTransaction = identity(returnedToken);
      const returnedFrontier = frontier as Frontier | null;
      if (returnedFrontier?.kind !== "holes") throw new Error("Expected returned ordinary retry owner");
      submit({ kind: "ordinarySubject", subject: returnedFrontier.replaySubject, fills: [] });
      const afterEmptyRetry = observe("afterEmptyRetry");
      const offeredKinds = afterEmptyRetry.frontier?.kind === "holes"
        ? afterEmptyRetry.frontier.holes.map(question => question.kind) : [];
      checkpoints.retryOutcome = { offeredKinds, firstQuestionKinds };
      if (offeredKinds.length !== 1 || offeredKinds[0] !== "triggeredUseDecision") {
        write();
        expect(firstQuestionKinds).toEqual(["triggeredUseDecision"]);
        expect(offeredKinds).toEqual(["triggeredUseDecision"]);
        return checkpoints;
      }
    }
    const choice = hole("triggeredUseDecision");
    expect(choice.actorId).toBe(fighterId);
    expect(state()).toMatchObject({ hp: 200, slot: 1, reaction: false });
    checkpoints.retrySubmittedOnReturnedTransaction = identity(transaction);
    answer(triggeredUseDecisionFill(choice, "hamstring_blow"));
    observe("afterChoice");
    const dice = hole("rolledDice");
    expect(dice.label).toMatch(/1d8\+1d10\+3/);
    submit({ kind: "ordinarySubject", subject, fills: [damageRollFillWithGroups(dice, [[3], [3]])] }, "settled");
    checkpoints.final = detached({ state: state(), nextActs: discoverBattleActs(session) });
    expect(state()).toMatchObject({ hp: 191, slot: 1, reaction: false, brutal: "spent", actionSpent: true, rolled: true });
    checkpoints.routeEvidence = { observed: [...route], directStarts: start.mock.calls.length, brutalSelectionAtPaidShield: selectionAtPaidShield, brutalSelectionFinal: selection.mock.calls.length };
    expect(start.mock.calls.length > 0).toBe(retained);
    if (retained) {
      expect(selection.mock.calls.length).toBe(selectionAtPaidShield);
      expect(route).toContain("stored-answer");
      expect(route).toContain("retained-return");
    } else expect(route).toContain("ordinary-replay");
    write();
    expect(firstQuestionKinds).toEqual(["triggeredUseDecision"]);
    return checkpoints;
  } finally { write(); vi.restoreAllMocks(); }
}
for (const retained of [false, true]) for (const invalidTail of [false, true])
  test(`${retained ? "direct" : "replay"}-${invalidTail ? "invalid" : "control"}`, () => { history(retained, invalidTail); });
