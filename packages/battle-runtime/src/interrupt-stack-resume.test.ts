import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// RAW trace:
// - .references/srd-5.2.1/playing-the-game.md#Reactions: a Reaction can
//   interrupt another creature's turn and that creature can continue afterward.
// - .references/srd-5.2.1/rules-glossary.md#Reaction: one Reaction is available
//   until the start of the creature's next turn.
// - .references/srd-5.2.1/rules-glossary.md#Ready-Action: a readied spell is
//   released as a Reaction when its trigger occurs.
// - .references/srd-5.2.1/spells.md#Reaction-and-Bonus-Action-Triggers:
//   Reaction spells are cast in response to spell-defined triggers.
// - UBIQUITOUS_LANGUAGE.md: Offer, Decline, Advance, Spell Invocation, and Spell Effect.
// The three cases of a former one-step Quint replay. They witness no Quint owner:
// a model of resuming an act waits for the decision in issue #1349.
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  abilityModifier,
  attackBonus,
  Hp,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  resolveBattleSubject,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  damageRollFill,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  fighterTurnWithReadiedAcidAndSecondReadiedRay,
  battleCheckpointFrontierEnvelope,
  battleFrontierInterruptDecision,
  battleFrontierInterruptDecisionForState,
  goblinId,
  interruptDecisionFill,
  reactionChoiceWithSubject,
  savingThrowOutcomeFill,
  secondWizardId,
  targetFill,
  wizardId,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { replayContinuationFrame } from "./battle-reducer/replay-continuation.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  startBattle,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleFill,
  type BattleHole,
  type BattleInterruptProcedureChoice,
  type BattleInterruptedProcedure,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import type { BattleInterruptSubject } from "./battle-subjects.ts";

type InterruptStackResumeAction =
  | "doNestedDeclineResumesOuterInterrupt"
  | "doShieldMutationResumesInterruptedAttack"
  | "doReplayRecordedProcedureFromRoot";
type InterruptStackResumeTrigger = "none" | "attackHit";
type InterruptStackResumeHole = "none" | "rolledDice";
type InterruptStackResumeLastResult =
  | "init"
  | "nestedDeclineResumedOuter"
  | "activeEffectMutationResumed"
  | "replayFromRootResolved";
type InterruptStackResumeProjection = {
  readonly maxStackDepthObserved: number;
  readonly finalStackDepth: number;
  readonly pendingTrigger: InterruptStackResumeTrigger;
  readonly resumedHole: InterruptStackResumeHole;
  readonly activeEffectMutationSeenOnResume: boolean;
  readonly replayFromRootEquivalent: boolean;
  readonly responderReactionAvailable: boolean;
  readonly targetHp: number;
  readonly lastResult: InterruptStackResumeLastResult;
};

type NestedProcedureChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
>;
type TriggeredReactionSpellChoice = NestedProcedureChoice & {
  readonly subject: Extract<
    BattleInterruptSubject,
    {
      readonly tag: "runtimeCommand";
      readonly command: "castTriggeredReactionSpell";
    }
  >;
};

function isTriggeredReactionSpellChoice(
  choice: BattleInterruptProcedureChoice,
): choice is TriggeredReactionSpellChoice {
  return (
    choice.kind === "nestedProcedure" &&
    choice.subject.tag === "runtimeCommand" &&
    choice.subject.command === "castTriggeredReactionSpell"
  );
}

type InterruptStackResumeRuntimeState = {
  readonly battle: BattleState;
  readonly maxStackDepthObserved: number;
  readonly resumedHole: InterruptStackResumeHole;
  readonly activeEffectMutationSeenOnResume: boolean;
  readonly replayFromRootEquivalent: boolean;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  readonly lastResult: InterruptStackResumeLastResult;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error("Interrupt stack resume Unit catalog must build.");
}
const unitLibrary = unitCatalogResult.catalog;

const shieldUnitId = "shield";
const shieldAttackerId = combatantId("interrupt-stack-shield-attacker");
const shieldCasterId = combatantId("interrupt-stack-shield-caster");
const initialHp = 12;

const initialProjection: InterruptStackResumeProjection = {
  maxStackDepthObserved: 0,
  finalStackDepth: 0,
  pendingTrigger: "none",
  resumedHole: "none",
  activeEffectMutationSeenOnResume: false,
  replayFromRootEquivalent: false,
  responderReactionAvailable: true,
  targetHp: 12,
  lastResult: "init",
};

const cases: readonly {
  readonly name: string;
  readonly action: InterruptStackResumeAction;
  readonly expected: InterruptStackResumeProjection;
}[] = [
  {
    name: "a declined nested Reaction resumes the outer one",
    action: "doNestedDeclineResumesOuterInterrupt",
    expected: {
      maxStackDepthObserved: 2,
      finalStackDepth: 1,
      pendingTrigger: "attackHit",
      resumedHole: "rolledDice",
      activeEffectMutationSeenOnResume: false,
      replayFromRootEquivalent: false,
      responderReactionAvailable: true,
      targetHp: 10,
      lastResult: "nestedDeclineResumedOuter",
    },
  },
  {
    name: "Shield changes the attack that it interrupted",
    action: "doShieldMutationResumesInterruptedAttack",
    expected: {
      maxStackDepthObserved: 1,
      finalStackDepth: 0,
      pendingTrigger: "none",
      resumedHole: "none",
      activeEffectMutationSeenOnResume: true,
      replayFromRootEquivalent: false,
      responderReactionAvailable: false,
      targetHp: 12,
      lastResult: "activeEffectMutationResumed",
    },
  },
  {
    name: "a recorded attack replays from its start to the same battle",
    action: "doReplayRecordedProcedureFromRoot",
    expected: {
      maxStackDepthObserved: 0,
      finalStackDepth: 0,
      pendingTrigger: "none",
      resumedHole: "none",
      activeEffectMutationSeenOnResume: false,
      replayFromRootEquivalent: true,
      responderReactionAvailable: true,
      targetHp: 3,
      lastResult: "replayFromRootResolved",
    },
  },
];

const runtimeStateAfter = {
  doNestedDeclineResumesOuterInterrupt: nestedDeclineResumesOuterInterrupt,
  doShieldMutationResumesInterruptedAttack:
    shieldMutationResumesInterruptedAttack,
  doReplayRecordedProcedureFromRoot: replayRecordedProcedureFromRoot,
} as const satisfies Readonly<
  Record<InterruptStackResumeAction, () => InterruptStackResumeRuntimeState>
>;

describe("interrupt stack resume", () => {
  it("starts with no interrupt", () => {
    expect(interruptStackResumeProjection(initialRuntimeState())).toEqual(
      initialProjection,
    );
  });

  it.each(cases)("$name", ({ action, expected }) => {
    expect(interruptStackResumeProjection(runtimeStateAfter[action]())).toEqual(
      expected,
    );
  });
});

function initialRuntimeState(): InterruptStackResumeRuntimeState {
  return {
    battle: shieldBattle(srdSpellRecord(shieldUnitId)).state,
    maxStackDepthObserved: 0,
    resumedHole: "none",
    activeEffectMutationSeenOnResume: false,
    replayFromRootEquivalent: false,
    responderId: shieldCasterId,
    targetId: shieldCasterId,
    lastResult: "init",
  };
}

function nestedDeclineResumesOuterInterrupt(): InterruptStackResumeRuntimeState {
  const state = fighterTurnWithReadiedAcidAndSecondReadiedRay();
  const subject = fighterAttackSubject(state);
  const target = attackInitialTargetHole(state, subject);
  const attackRoll = attackRollHoleAfterTarget(state, target, subject);
  // The fixture hands over a bare state, and this play needs no presentation.
  const table = battleTable(
    battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForTest(new Map()),
    }),
  );
  table.answer(
    subject,
    targetFill(target, goblinId),
    attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
  );
  const attackDecision = requireInterruptDecision(table.state());
  const releaseChoice = reactionChoiceWithSubject(attackDecision.choices);
  if (
    releaseChoice.subject.tag !== "runtimeCommand" ||
    releaseChoice.subject.command !== "releaseReadiedSpell"
  ) {
    throw new Error("Expected a readied-spell release subject.");
  }
  const released = table.decide(
    interruptDecisionFill(attackDecision.decisionHole, {
      kind: "resolve",
      responderId: wizardId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: releaseChoice.subject.procedureRef,
        fills: [],
      },
    }),
  );
  const save = table.hole(released, "savingThrowOutcome");
  const failedOutcomes = [...table.state().combatants.keys()]
    .filter((targetId) => targetId !== wizardId)
    .slice(0, 1)
    .map((targetId) => ({
      targetId,
      succeeded: false,
      withoutRoll: true as const,
    }));
  table.answer(
    releaseChoice.subject,
    savingThrowOutcomeFill(save, failedOutcomes),
  );
  const nestedDecision = requireInterruptDecision(table.state());
  const maxStackDepthObserved = nestedDecision.stackDepth;
  const resumed = table.decide(
    interruptDecisionFill(nestedDecision.decisionHole, {
      kind: "decline",
      responderId: secondWizardId,
    }),
  );
  const resumedHole =
    resumed.kind === "holes" &&
    resumed.holes.some((hole) => hole.kind === "rolledDice")
      ? "rolledDice"
      : "none";
  return {
    battle: table.state(),
    maxStackDepthObserved,
    resumedHole,
    activeEffectMutationSeenOnResume: false,
    replayFromRootEquivalent: false,
    responderId: secondWizardId,
    targetId: goblinId,
    lastResult: "nestedDeclineResumedOuter",
  };
}

function shieldMutationResumesInterruptedAttack(): InterruptStackResumeRuntimeState {
  const session = shieldBattle(srdSpellRecord(shieldUnitId));
  const { state } = session;
  const attackAct = unarmedStrikeAct(state);
  const target = requireHoleFromArray(attackAct.initialHoles, "targetChoice");
  const targetFillForAttack = targetFill(target, shieldCasterId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: attackAct.subject,
    fills: [targetFillForAttack],
  });
  if (awaitingAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected attack target to request an Attack Roll.");
  }
  const attackRoll = requireHoleFromArray(
    battleResolutionHolesForTest(awaitingAttackRoll),
    "attackRoll",
  );
  const awaitingReaction = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: attackAct.subject,
      fills: [
        targetFillForAttack,
        attackRollFill(attackRoll, { total: 14, naturalD20: 10 }),
      ],
    },
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Shield to open an attack-hit interrupt window.");
  }
  const interrupted = awaitingReaction.resolution.session;
  const decision = requireInterruptDecision(interrupted.state);
  const maxStackDepthObserved = decision.stackDepth;
  const choice = requireShieldReactionChoice(interrupted.state);
  const settled = settleBattleRuntimeTransaction({
    session: interrupted,
    transaction: awaitingReaction.transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: shieldCasterId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    },
  });
  if (settled.tag !== "settled") {
    throw new Error("Expected Shield active effect to resume the attack.");
  }
  const resolved = settled.session;
  return {
    battle: resolved.state,
    maxStackDepthObserved,
    resumedHole: "none",
    activeEffectMutationSeenOnResume: shieldArmorClassBonusActive(
      resolved.state,
      shieldCasterId,
    ),
    replayFromRootEquivalent: false,
    responderId: shieldCasterId,
    targetId: shieldCasterId,
    lastResult: "activeEffectMutationResumed",
  };
}

function replayRecordedProcedureFromRoot(): InterruptStackResumeRuntimeState {
  const state = fighterVsGoblinBattle();
  const subject = fighterAttackSubject(state);
  const target = attackInitialTargetHole(state, subject);
  const attackRoll = attackRollHoleAfterTarget(state, target, subject);
  const recordedFills = [
    targetFill(target, goblinId),
    attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
  ] as const satisfies readonly BattleFill[];
  const continuation = {
    kind: "replay",
    subject,
    fills: recordedFills,
  } as const satisfies Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >;
  const independentNeedsDamage = resolveBattleSubject({
    state,
    subject,
    fills: recordedFills,
  });
  if (independentNeedsDamage.tag !== "needsHoles") {
    throw new Error("Expected independent root path to request damage.");
  }
  const damageHole = requireHoleFromArray(
    battleResolutionHolesForTest(independentNeedsDamage),
    "rolledDice",
  );
  const damageFill = damageRollFill(damageHole, 4);
  const completedFills = [...recordedFills, damageFill] as const;
  const independentResolved = resolveBattleSubject({
    state,
    subject,
    fills: completedFills,
  });
  const replayFrameState = {
    ...state,
    interruptStack: [
      replayContinuationFrame(continuation, { trigger: "attackHit" }),
    ],
  };
  const replayFromRoot = resolveBattleSubject({
    state: replayFrameState,
    subject,
    fills: [damageFill],
  });
  if (
    independentResolved.tag !== "resolved" ||
    replayFromRoot.tag !== "resolved"
  ) {
    throw new Error("Expected replay-from-root comparison to resolve.");
  }
  return {
    battle: independentResolved.state,
    maxStackDepthObserved: 0,
    resumedHole: "none",
    activeEffectMutationSeenOnResume: false,
    replayFromRootEquivalent: equivalentResolvedProjection(
      independentResolved,
      replayFromRoot,
    ),
    responderId: fighterId,
    targetId: goblinId,
    lastResult: "replayFromRootResolved",
  };
}

function shieldBattle(shield: SpellRecord): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("interrupt-stack-resume-shield"),
    combatants: [
      characterCreature({
        combatantId: shieldAttackerId,
        displayName: "Attacker",
        initiative: 20,
      }),
      characterCreature({
        combatantId: shieldCasterId,
        displayName: "Shield caster",
        initiative: 10,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [shield],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        },
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function characterCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly spellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [{ className: "wizard", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(initialHp),
      maxHp: Hp(initialHp),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
    },
  };
}

type AttackAct = ReturnType<typeof discoverBattleActCandidates>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
};

function unarmedStrikeAct(state: BattleState): AttackAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is AttackAct =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === shieldAttackerId,
  );
  if (act === undefined) {
    throw new Error("Expected Unarmed Strike attack act.");
  }
  return act;
}

function requireHoleFromArray<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

function requireInterruptDecision(state: BattleState) {
  const decision = battleFrontierInterruptDecisionForState(state);
  if (decision === null) throw new Error("Expected an interrupt decision.");
  return decision;
}

function requireShieldReactionChoice(
  state: BattleState,
): TriggeredReactionSpellChoice {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate): candidate is TriggeredReactionSpellChoice => {
      if (
        !isTriggeredReactionSpellChoice(candidate) ||
        candidate.subject.reactorId !== shieldCasterId
      )
        return false;
      const reactor = state.combatants.get(candidate.subject.reactorId);
      return (
        reactor?.origin.kind === "character" &&
        reactor.origin.execution.procedureBindings.some(
          (binding) =>
            binding.procedureRef === candidate.subject.procedureRef &&
            binding.procedure.kind === "spellInvocation" &&
            binding.procedure.execution.procedure === "triggeredArmorDefense",
        )
      );
    },
  );
  if (choice === undefined) {
    throw new Error("Expected Shield Reaction choice.");
  }
  return choice;
}

function shieldArmorClassBonusActive(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  return (
    state.combatants
      .get(combatantId)
      ?.activeEffects.some(
        (effect) => effect.kind === "spellArmorClassBonus",
      ) ?? false
  );
}

function srdSpellRecord(unitId: string): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

function interruptStackResumeProjection(
  state: InterruptStackResumeRuntimeState,
): InterruptStackResumeProjection {
  const snapshot = snapshotBattle(state.battle);
  const envelope = battleCheckpointFrontierEnvelope(state.battle);
  const pending = battleFrontierInterruptDecision(envelope);
  const currentFrame = state.battle.interruptStack.at(-1);
  const currentCheckpoint = currentInterruptCheckpoint(state.battle);
  const handledInterruptTrigger =
    currentFrame?.kind === "replayContinuation"
      ? currentFrame.handledInterruptOccurrence.trigger
      : undefined;
  const responder = snapshot.combatants.find(
    (combatant) => combatant.combatantId === state.responderId,
  );
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === state.targetId,
  );
  if (responder === undefined || target === undefined) {
    throw new Error("Expected interrupt stack resume combatants.");
  }
  return {
    maxStackDepthObserved: state.maxStackDepthObserved,
    finalStackDepth:
      pending?.stackDepth ??
      (envelope.frontier.kind === "holes"
        ? state.battle.interruptStack.length
        : 0),
    pendingTrigger: interruptStackResumeTrigger(
      pending?.trigger ??
        currentCheckpoint?.trigger ??
        handledInterruptTrigger ??
        "none",
    ),
    resumedHole: state.resumedHole,
    activeEffectMutationSeenOnResume: state.activeEffectMutationSeenOnResume,
    replayFromRootEquivalent: state.replayFromRootEquivalent,
    responderReactionAvailable: responder.reactionAvailable,
    targetHp: target.hp,
    lastResult: state.lastResult,
  };
}

function interruptStackResumeTrigger(
  raw: unknown,
): InterruptStackResumeTrigger {
  if (raw === "none" || raw === "attackHit") {
    return raw;
  }
  throw new Error(`Unexpected interrupt stack resume trigger ${String(raw)}.`);
}

function equivalentResolvedProjection(
  left: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  right: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
): boolean {
  const leftSnapshot = snapshotBattle(left.state);
  const rightSnapshot = snapshotBattle(right.state);
  return JSON.stringify(leftSnapshot) === JSON.stringify(rightSnapshot);
}
