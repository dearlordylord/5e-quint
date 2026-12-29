import { supportedSpellActs } from "./battle-reducer/supported-spell-acts.ts";
import {
  abilityModifier,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import { creatureRetainedSpellProcedureExecution } from "./creature-spell-procedure.ts";
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { Result } from "effect";
import { expect } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  discoverBattleActCandidates,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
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
function endSetupTurn(session: BattleRuntimeSession, actorId: CombatantId) {
  const ended = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId },
      fills: [],
    },
  });
  if (ended.tag !== "settled") throw new Error("The setup turn must end.");
  return ended.resolution.session;
}

function opening(free: boolean, freeGrease: boolean) {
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
  const grease = spellRecord("grease");
  const featSpell = freeGrease ? grease : shield;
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
    preparedSpells: [grease, shield],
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
        levelOneSpell: featSpell,
      },
    ],
    casterUnitRefs: [feat, featSpell, ...cantrips].map((unit) => ({
      unit,
      supportProfiles: [],
    })),
    casterResources: [
      {
        unit: feat,
        spellAccessFreeCast: { spellId: featSpell.id, count: 1 },
        usesRemaining: Number(free || freeGrease),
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
  const second = endSetupTurn(first, A);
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
  const third = endSetupTurn(paid.resolution.session, B);
  return endSetupTurn(third, C);
}

export type OrbDefender = "A" | "C";

export function suspendedGreaseGame(
  target: OrbDefender,
  freeShield: boolean,
  freeGrease = false,
) {
  const victim = target === "A" ? A : C;
  let session = opening(freeShield, freeGrease);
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
  const restore = () => {
    const result = settlement;
    if (result === undefined) throw new Error("Expected a pending cast.");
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
    if (settlement?.tag !== "needsHoles" && settlement?.tag !== "invalid")
      throw new Error("Expected question");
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
    responderId: CombatantId,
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
  const creature = (id: CombatantId) => {
    const current = session.state.combatants.get(id);
    if (current === undefined) throw new Error("Expected a combatant.");
    return current;
  };
  const freeUses = () => {
    const origin = creature(A).origin;
    if (origin.kind !== "character") throw new Error("Expected character");
    const uses = origin.resources[0]?.usesRemaining;
    if (uses === undefined) throw new Error("Expected A's Magic Initiate use.");
    return uses;
  };
  const slots = (id: CombatantId) => {
    const o = creature(id).origin;
    if (o.kind !== "character") throw new Error("Expected character");
    const slot = o.spellcasting?.spellSlots[0];
    if (slot === undefined) throw new Error("Expected first-level slots.");
    return slot.expended;
  };

  function startGrease() {
    // Grease must have the slotted binding even when the selected cast is free.
    const slotted = spellAct({ session, spellId: "grease", slotLevel: 1 });
    const selected = freeGrease
      ? discoverBattleActs(session).find((act) => {
          if (
            act.subject.tag !== "actionSpell" ||
            act.subject.mode.tag !== "cast"
          )
            return false;
          const invocation = battleActSpellPresentation(act)?.invocation;
          return (
            invocation?.spellId === "grease" &&
            invocation.tag === "spellAccessFreeCast"
          );
        })
      : slotted;
    if (selected === undefined)
      throw new Error("Expected the offered free Grease.");
    step({ kind: "ordinarySubject", subject: selected.subject, fills: [] });
  }

  function failSave() {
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
  }

  function chooseOrbType() {
    fill(
      damageTypeChoiceFill(findHole(holes().holes, "damageTypeChoice"), "acid"),
    );
  }

  function targetOrb() {
    fill(
      spellTargetFill(
        findHole(holes().holes, "targetChoice"),
        "chromatic_orb",
        B,
        victim,
      ),
    );
  }

  function hitWithOrb() {
    const attack = findHole(holes().holes, "attackRoll");
    fill(
      attackRollFill(attack, {
        naturalD20: 11,
        total: 11 + Number(attack.attackBonus),
      }),
    );
  }

  function rejectSlottedShield() {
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
    settlement = rejected;
  }

  function declineShield() {
    const f = interrupt();
    step({
      kind: "interruptDecision",
      fill: interruptDecisionFill(f.decisionHole, {
        kind: "decline",
        responderId: victim,
      }),
    });
  }

  function damageWithOrb() {
    fill(
      damageRollFillWithGroups(findHole(holes().holes, "rolledDice"), [
        [1, 2, 3],
      ]),
    );
  }

  function endGreaseTurn() {
    step({
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: A },
      fills: [],
    });
  }

  function shieldPayments(): string[] {
    if (settlement?.tag !== "needsHoles" && settlement?.tag !== "invalid")
      return [];
    const f = front();
    if (f.kind !== "interruptDecision") return [];
    return f.choices.flatMap((choice) => {
      if (
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "castTriggeredReactionSpell"
      )
        return [];
      const invocation = creatureRetainedSpellProcedureExecution(
        creature(choice.subject.reactorId),
        choice.subject.procedureRef,
      );
      if (invocation === undefined || !("resource" in invocation))
        throw new Error("Expected Shield's offered payment.");
      return [invocation.resource.tag];
    });
  }

  function observedFrontier(): string {
    if (settlement === undefined || settlement.tag === "settled")
      return "resolved";
    const f = front();
    if (f.kind === "interruptDecision") return f.trigger;
    return f.kind === "holes"
      ? f.holes.map((hole) => hole.kind).join(",")
      : f.kind;
  }

  function shieldEffects(id: CombatantId) {
    return creature(id).activeEffects.filter(
      (effect) => effect.kind === "spellArmorClassBonus",
    ).length;
  }

  function observe() {
    const actor = session.state.initiative.stillToAct[0]?.creature;
    return {
      actor:
        actor === A ? "A" : actor === B ? "B" : actor === C ? "C" : "unknown",
      frontier: observedFrontier(),
      shieldPayments: shieldPayments().join(","),
      hpA: Number(creature(A).hp),
      hpC: Number(creature(C).hp),
      slotsA: slots(A),
      slotsB: slots(B),
      slotsC: slots(C),
      magicInitiateUses: freeUses(),
      reactionA: creature(A).reactionAvailable,
      reactionB: creature(B).reactionAvailable,
      reactionC: creature(C).reactionAvailable,
      isOrbReady: session.state.readiedSpells.has(B),
      actionSpent: session.state.currentTurnResources.actionTakenThisTurn,
      greaseAreas: creature(A).activeEffects.filter(
        (effect) =>
          effect.kind === "persistentAreaSaveCondition" &&
          effect.areaId === greaseAreaId,
      ).length,
      proneB: withDerivedConditions(creature(B))?.conditions.prone ?? false,
      shieldsA: shieldEffects(A),
      shieldsC: shieldEffects(C),
    };
  }

  return {
    startGrease,
    failSave,
    releaseOrb: () => react(B, "releaseReadiedSpell"),
    chooseOrbType,
    targetOrb,
    hitWithOrb,
    restore,
    rejectSlottedShield,
    acceptShield: () => react(victim, "castTriggeredReactionSpell"),
    declineShield,
    damageWithOrb,
    endGreaseTurn,
    observe,
  };
}
