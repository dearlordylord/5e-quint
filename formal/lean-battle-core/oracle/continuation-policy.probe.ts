import fs from "node:fs";
import path from "node:path";
import { Result } from "effect";
import { expect, test } from "vitest";
import { abilityModifier, armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { battleRuntimeSessionWithState } from "../../../packages/battle-runtime/src/battle-runtime-context.ts";
import { armorClassAgainstAttack } from "../../../packages/battle-runtime/src/battle-reducer/armor-class-collector.ts";
import { battlePendingTransactionEnvelopeForSession, retainBattleRuntimeContinuation, settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import { discoverBattleActs, type BattleFill, type BattleHole } from "../../../packages/battle-runtime/src/index.ts";
import { castReactionSpell } from "../../../packages/battle-runtime/src/spell-cast-reactions.test-support.ts";
import { attackRollFill, attackTargetFill, battleId, characterSeed, characterAttackSubjectForTest, damageRollFillWithGroups, fighterId, interruptDecisionFill, recklessAttackFeature, simultaneousEffectOrderFill, spellRecord, startBattleSessionRight, supportedBattleUnitRef, testCharacterD20Statistics, triggeredUseDecisionFill, unitFeatureDecisionFill, unitLibrary, wizardId, wizardSpellcasting } from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Step = ReturnType<typeof settleBattleRuntimeTransaction>;
type Frontier = Step["resolution"]["envelope"]["frontier"];
const replacer = (_key: string, value: unknown) => value instanceof Map ? { map: [...value] } : value instanceof Set ? { set: [...value] } : value;
const detached = <T>(value: T): T => structuredClone(value);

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
type Policy = "control" | "mixed-old" | "split-returned";
function policyHistory(retained: boolean, policy: Policy) {
  const id = `${retained ? "direct" : "replay"}-${policy}`;
  let session = initialSession();
  let transaction: Input["transaction"] = null;
  let frontier: Frontier | null = null;
  const rows: unknown[] = [];
  const observations: Record<string, unknown> = {};
  const ids = new WeakMap<object, number>(); let serial = 0;
  const identity = (x: object | null) => { if (x === null) return null; if (!ids.has(x)) ids.set(x, ++serial); return ids.get(x); };
  const subject = characterAttackSubjectForTest(session.state, fighterId, "Longsword");
  const write = () => fs.writeFileSync(path.join(process.env.CONTINUATION_POLICY_EVIDENCE!, `${id}.json`), JSON.stringify({ id, observations, rows }, replacer, 2) + "\n");
  const state = () => {
    const wizard = session.state.combatants.get(wizardId)!;
    if (wizard.origin.kind !== "character" || !wizard.origin.spellcasting) throw new Error("Expected Wizard slots");
    return { hp: Number(wizard.hp), slots: wizard.origin.spellcasting.spellSlots, reaction: wizard.reactionAvailable, activeEffects: wizard.activeEffects };
  };
  const observe = (label: string) => {
    expect(Number(state().slots[0]!.expended)).toBe(1);
    expect(state().reaction).toBe(false);
    const retained = retainBattleRuntimeContinuation(session, transaction);
    observations[label] = detached({ sessionIdentity: identity(session), transactionIdentity: identity(transaction), state: state(), frontier, prefix: Result.isSuccess(retained) ? retained.success.pending?.fills : retained.failure }); write();
  };
  const submit = (fills: readonly BattleFill[], expected?: Step["tag"], saved?: { session: Input["session"]; transaction: Input["transaction"] }) => {
    const owner = saved ?? { session, transaction };
    const operation = { kind: "ordinarySubject" as const, subject, fills };
    const result = settleBattleRuntimeTransaction({ ...owner, operation, ...(retained ? { ordinaryAttackCore: true as const } : {}) });
    rows.push(detached({ operation, submittedSessionIdentity: identity(owner.session), submittedTokenIdentity: identity(owner.transaction), usedSavedPriorObjects: saved === undefined ? false : owner.session === saved.session && owner.transaction === saved.transaction, result })); write();
    if (expected !== undefined) expect(result.tag).toBe(expected);
    if (result.tag !== "defect") { session = result.resolution.session; transaction = result.tag === "settled" ? null : result.transaction; frontier = result.tag === "settled" ? null : result.resolution.envelope.frontier; }
    return result;
  };
  const hole = <K extends BattleHole["kind"]>(kind: K): Extract<BattleHole,{ kind: K }> => {
    if (frontier?.kind !== "holes") throw new Error(`Expected ${kind}`);
    expect(frontier.holes.map(x => x.kind)).toEqual([kind]);
    return frontier.holes[0] as Extract<BattleHole,{ kind: K }>;
  };
  try {
    submit([], "needsHoles");
    submit([attackTargetFill(hole("targetChoice"), fighterId, wizardId)], "needsHoles");
    submit([unitFeatureDecisionFill(hole("unitFeatureDecision"), "use")], "needsHoles");
    const roll = hole("attackRoll"); const activation = roll.ongoingFeatureActivations?.[0];
    if (!activation) throw new Error("Expected Reckless activation");
    expect(Number(roll.attackBonus)).toBe(3);
    submit([attackRollFill(roll, { naturalD20: 12, total: 15, rollMode: "normal", activatedOngoingFeatureProcedureRef: activation.procedureRef })], "needsHoles");
    const shield = frontier as Frontier | null;
    if (shield?.kind !== "interruptDecision") throw new Error("Expected Shield interrupt");
    const shieldOperation = { kind: "interruptDecision" as const, fill: interruptDecisionFill(shield.decisionHole, castReactionSpell(wizardId, session.state)) };
    const paid = settleBattleRuntimeTransaction({ session, transaction, ...(retained ? { ordinaryAttackCore: true as const } : {}), operation: shieldOperation });
    rows.push(detached({ operation: shieldOperation, submittedSessionIdentity: identity(session), submittedTokenIdentity: identity(transaction), result: paid }));
    expect(paid.tag).toBe("needsHoles"); if (paid.tag !== "needsHoles") throw new Error("Expected paid Shield");
    session = paid.resolution.session; transaction = paid.transaction; frontier = paid.resolution.envelope.frontier;
    observe("paidShield");
    const order = simultaneousEffectOrderFill(hole("simultaneousEffectOrder"));
    const invalid: BattleFill = { kind: "concentrationSavingThrow", holeId: order.holeId, value: { succeeded: true, withoutRoll: true } };
    if (policy === "mixed-old") {
      const prior = { session, transaction }; observations.savedPrior = { sessionIdentity: identity(session), transactionIdentity: identity(transaction) };
      submit([order, invalid], "invalid"); observe("mixedReturned");
      observations.priorEnvelopeAfterInvalid = battlePendingTransactionEnvelopeForSession(prior.transaction!, prior.session); write();
      const retry = submit([order], undefined, prior);
      observations.oldRetry = retry.tag === "defect" ? { tag: retry.tag, issue: retry.issue } : { tag: retry.tag, frontier: retry.resolution.envelope.frontier }; write();
      if (retry.tag === "defect") return;
      expect(retry.tag).toBe("needsHoles");
    } else {
      submit([order], "needsHoles"); observe("acceptedOrder");
      if (policy === "split-returned") { submit([invalid], "invalid"); observe("splitReturned"); }
    }
    observe("beforeCorrection");
    const choice = hole("triggeredUseDecision"); expect(choice.actorId).toBe(fighterId);
    submit([triggeredUseDecisionFill(choice, "hamstring_blow")], "needsHoles");
    const dice = hole("rolledDice"); expect(dice.label).toMatch(/1d8\+1d10\+3/);
    submit([damageRollFillWithGroups(dice, [[3],[3]])], "settled");
    observe("completed"); observations.nextActs = discoverBattleActs(session);
    expect(state().hp).toBe(191); expect(Number(state().slots[0]!.expended)).toBe(1); expect(state().reaction).toBe(false);
  } finally { write(); }
}
for (const retained of process.env.CONTINUATION_POLICY_REPLAY_ONLY === "1" ? [false] : [false,true])
  for (const policy of ["control","mixed-old","split-returned"] as const)
    test(`${retained ? "direct" : "replay"}-${policy}`, () => policyHistory(retained,policy));
