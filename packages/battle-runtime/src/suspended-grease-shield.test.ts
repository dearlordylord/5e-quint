import { supportedSpellActs } from "./battle-reducer/supported-spell-acts.ts";
import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { creatureRetainedSpellProcedureExecution } from "./creature-spell-procedure.ts";
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { Result } from "effect";
import { expect, it } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  findHole,
  interruptDecisionFill,
  requireResolved,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  type BattleFill,
} from "./index.ts";
import {
  spellCasterId as A,
  spellTargetId as B,
  greaseAreaId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  damageTypeChoiceFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const C = combatantId("suspended-other-wizard");
type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Settlement = ReturnType<typeof settleBattleRuntimeTransaction>;
function opening(free: boolean) {
  const wizard = unitLibrary.requireUnit("class_wizard");
  const feat = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation" ||
    feat.kind !== "feat"
  )
    throw new Error("Expected Wizard and Magic Initiate");
  const shield = spellRecord("shield");
  const cantrips = [
    spellRecord("ray_of_frost"),
    spellRecord("acid_splash"),
  ] as const;

  const first = spellBattle({
    defenderArmorClass: {
      ...defaultArmorClassState(),
      abilityModifiers: {
        ...defaultArmorClassState().abilityModifiers,
        dex: abilityModifier(5),
      },
    },
    casterHp: 24,
    casterMaxHp: 24,
    targetHp: 40,
    targetMaxHp: 40,
    preparedSpells: [spellRecord("grease"), shield],
    casterSpellAccesses: [
      {
        source: {
          tag: "feat",
          sourceUnit: feat,
          spellList: {
            className: "wizard",
            ...classSpellListForSpellcastingClassRecord(wizard),
          },
        },
        spellcastingAbilityModifier: 3,
        cantrips,
        levelOneSpell: shield,
      },
    ],
    casterUnitRefs: [feat, shield, ...cantrips].map((unit) => ({
      unit,
      supportProfiles: [],
    })),
    casterResources: [
      {
        unit: feat,
        spellAccessFreeCast: { spellId: shield.id, count: 1 },
        usesRemaining: Number(free),
      },
    ],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("chromatic_orb")],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    }),
    extraTargetIds: [C],
    extraTargetHp: 24,
    extraTargetMaxHp: 24,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("shield")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });
  const second = battleRuntimeSessionForTest({
    ...first,
    state: requireResolved(endTurn({ state: first.state, actorId: A })).state,
  });
  const orb = spellAct({
    session: second,
    spellId: "chromatic_orb",
    slotLevel: 1,
  });
  if (orb.subject.tag !== "actionSpell")
    throw new Error("Expected the offered Orb.");
  const ready = discoverBattleActCandidates(second.state).find(
    ({ subject }) =>
      subject.tag === "actionSpell" &&
      subject.procedureRef === orb.subject.procedureRef &&
      subject.mode.tag === "ready" &&
      subject.mode.trigger === "saveFailed",
  );
  if (ready === undefined)
    throw new Error("Expected the offered Ready for failed save.");
  const paid = settleBattleRuntimeTransaction({
    session: second,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: ready.subject, fills: [] },
  });
  if (paid.tag !== "settled") throw new Error("Expected to pay for Ready.");
  expect(
    paid.resolution.session.state.currentTurnResources.actionTakenThisTurn,
  ).toBe(true);
  const readied = paid.resolution.session.state;
  const third = requireResolved(endTurn({ state: readied, actorId: B })).state;
  return battleRuntimeSessionForTest({
    ...second,
    state: requireResolved(endTurn({ state: third, actorId: C })).state,
  });
}

it.each([
  [A, "accept", true],
  [A, "decline", true],
  [A, "absent", false],
  [C, "accept", true],
  [C, "decline", true],
] as const)("keeps payment context for %s %s", (victim, reply, free) => {
  let session = opening(free);
  let transaction: Input["transaction"] = null;
  let settlement: Settlement | undefined;
  const step = (operation: Input["operation"]) => {
    settlement = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (settlement.tag !== "needsHoles" && settlement.tag !== "settled")
      throw new Error(
        settlement.tag === "invalid"
          ? settlement.resolution.message
          : settlement.tag,
      );
    session = settlement.resolution.session;
    transaction =
      settlement.tag === "needsHoles" ? settlement.transaction : null;
  };
  const restore = (result: Settlement) => {
    if (result.tag !== "needsHoles" && result.tag !== "invalid")
      throw new Error("Expected a pending cast.");
    const retained = retainBattleRuntimeContinuation(
      result.resolution.session,
      result.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const restored = restoreBattleRuntimeContinuation(
      structuredClone(retained.success),
    );
    if (Result.isFailure(restored)) throw new Error(restored.failure);
    ({ session, transaction } = restored.success);
    if (transaction === null) throw new Error("Expected a restored cast.");
    expect(session.state).toEqual(result.resolution.session.state);
    expect(
      battlePendingTransactionEnvelopeForSession(transaction, session),
    ).toEqual({ tag: "valid", envelope: result.resolution.envelope });
  };
  const front = () => {
    if (settlement?.tag !== "needsHoles") throw new Error("Expected question");
    return settlement.resolution.envelope.frontier;
  };
  const holes = () => {
    const f = front();
    if (f.kind !== "holes") throw new Error("Expected ordinary question");
    return f;
  };
  const interrupt = () => {
    const f = front();
    if (f.kind !== "interruptDecision") throw new Error("Expected Reaction");
    return f;
  };
  const fill = (answer: BattleFill) =>
    step({
      kind: "ordinarySubject",
      subject: holes().replaySubject,
      fills: [answer],
    });
  const react = (
    responderId: typeof A,
    command: "releaseReadiedSpell" | "castTriggeredReactionSpell",
  ) => {
    const f = interrupt();
    const choice = f.choices.find(
      (c) => c.kind === "nestedProcedure" && c.subject.command === command,
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== command
    )
      throw new Error("Expected matching Reaction");
    step({
      kind: "interruptDecision",
      fill: interruptDecisionFill(f.decisionHole, {
        kind: "resolve",
        responderId,
        choice: {
          kind: command,
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    });
  };
  const creature = (id: typeof A) => session.state.combatants.get(id)!;
  const freeUses = () => {
    const origin = creature(A).origin;
    if (origin.kind !== "character") throw new Error("Expected character");
    return origin.resources[0]?.usesRemaining;
  };
  const slots = (id: typeof A) => {
    const o = creature(id).origin;
    if (o.kind !== "character") throw new Error("Expected character");
    return o.spellcasting!.spellSlots[0]!.expended;
  };
  expect([slots(A), slots(B), slots(C)]).toEqual([0, 1, 0]);
  expect(freeUses()).toBe(Number(free));
  expect(session.state.readiedSpells.has(B)).toBe(true);
  const grease = spellAct({ session, spellId: "grease", slotLevel: 1 });
  step({ kind: "ordinarySubject", subject: grease.subject, fills: [] });
  fill({
    kind: "savingThrowOutcome",
    holeId: findHole(holes().holes, "savingThrowOutcome").holeId,
    value: {
      area: {
        kind: "persistentAreaSaveConditionArea",
        areaId: greaseAreaId,
        originAnchorId: A,
        affectedTargetIds: [B],
      },
      outcomes: [
        {
          targetId: B,
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(2) },
        },
      ],
    },
  });
  react(B, "releaseReadiedSpell");
  fill(
    damageTypeChoiceFill(findHole(holes().holes, "damageTypeChoice"), "acid"),
  );
  fill(
    spellTargetFill(
      findHole(holes().holes, "targetChoice"),
      "chromatic_orb",
      B,
      victim,
    ),
  );
  const attack = findHole(holes().holes, "attackRoll");
  fill(
    attackRollFill(attack, {
      naturalD20: 11,
      total: 11 + Number(attack.attackBonus),
    }),
  );
  const f = front();
  const payments =
    f.kind === "interruptDecision"
      ? f.choices.flatMap((choice) => {
          if (
            choice.kind !== "nestedProcedure" ||
            choice.subject.command !== "castTriggeredReactionSpell"
          )
            return [];
          const invocation = creatureRetainedSpellProcedureExecution(
            creature(victim),
            choice.subject.procedureRef,
          );
          return invocation && "resource" in invocation
            ? [invocation.resource.tag]
            : [];
        })
      : [];
  expect(payments).toEqual(
    reply === "absent"
      ? []
      : [victim === A ? "spellAccessFreeCast" : "spellSlot"],
  );
  expect([slots(A), slots(B), slots(C)]).toEqual([0, 1, 0]);
  if (settlement === undefined) throw new Error("Expected the Orb hit.");
  restore(settlement);
  if (victim === A && reply !== "absent") {
    const asked = interrupt();
    const stale = supportedSpellActs(session.state, creature(A)).find(
      (invocation) =>
        invocation.procedure === "triggeredArmorDefense" &&
        invocation.resource.tag === "spellSlot",
    );
    if (stale === undefined)
      throw new Error("Expected A's retained slotted Shield binding.");
    const rejected = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(asked.decisionHole, {
          kind: "resolve",
          responderId: A,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: stale.sourceProcedureRef,
            fills: [],
          },
        }),
      },
    });
    expect(rejected.tag).toBe("invalid");
    if (rejected.tag !== "invalid")
      throw new Error("Expected refused slotted Shield.");
    expect(rejected.resolution.session.state).toEqual(session.state);
    expect(rejected.resolution.envelope.frontier).toEqual(asked);
    expect(rejected.transaction).toBe(transaction);
    restore(rejected);
  }
  if (reply !== "absent") {
    if (reply === "accept") react(victim, "castTriggeredReactionSpell");
    else {
      const f = interrupt();
      step({
        kind: "interruptDecision",
        fill: interruptDecisionFill(f.decisionHole, {
          kind: "decline",
          responderId: victim,
        }),
      });
    }
  }
  if (reply !== "accept")
    fill(
      damageRollFillWithGroups(findHole(holes().holes, "rolledDice"), [
        [1, 2, 3],
      ]),
    );
  expect(settlement?.tag).toBe("settled");
  expect([slots(A), slots(B), slots(C)]).toEqual([
    1,
    1,
    Number(victim === C && reply === "accept"),
  ]);
  expect([
    creature(A).reactionAvailable,
    creature(B).reactionAvailable,
    creature(C).reactionAvailable,
  ]).toEqual([
    victim !== A || reply !== "accept",
    false,
    victim !== C || reply !== "accept",
  ]);
  expect(freeUses()).toBe(
    Number(free && !(victim === A && reply === "accept")),
  );
  expect(Number(creature(victim).hp)).toBe(reply === "accept" ? 24 : 18);
  expect(Number(creature(victim === A ? C : A).hp)).toBe(24);
  expect(session.state.currentTurnResources.actionTakenThisTurn).toBe(true);
  expect(
    creature(A).activeEffects.filter(
      (e) =>
        e.kind === "persistentAreaSaveCondition" && e.areaId === greaseAreaId,
    ),
  ).toHaveLength(1);
  expect(withDerivedConditions(creature(B))?.conditions.prone).toBe(true);
  expect(session.state.readiedSpells.has(B)).toBe(false);
  const defense = creature(victim).activeEffects.filter(
    (effect) => effect.kind === "spellArmorClassBonus",
  );
  expect(defense).toHaveLength(Number(reply === "accept"));
  step({
    kind: "ordinarySubject",
    subject: { tag: "runtimeCommand", command: "endTurn", actorId: A },
    fills: [],
  });
  expect(settlement?.tag).toBe("settled");
  expect(session.state.initiative.stillToAct[0]?.creature).toBe(B);
});
