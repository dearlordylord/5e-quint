import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// RAW trace:
// - .references/srd-5.2.1/spells.md#Casting-Time:
//   Reaction casting time uses a spell-defined trigger.
// - .references/srd-5.2.1/playing-the-game.md#Reactions and
//   .references/srd-5.2.1/rules-glossary.md#Reaction: taking a Reaction
//   spends it until the start of the reactor's next turn, and an interrupted
//   creature can continue after the Reaction.
// - .references/srd-5.2.1/spells.md#Counterspell:
//   Counterspell interrupts a spell being cast; an ended slotted spell has no
//   effect and does not expend the triggering slot.
// - .references/srd-5.2.1/spells.md#Hellish-Rebuke:
//   Hellish Rebuke is cast in response to damage from a visible creature within
//   60 feet and resolves a Dexterity save plus Fire damage.
// - UBIQUITOUS_LANGUAGE.md: Reaction, Spell Slot, Magic Action, Saving Throw,
//   Damage Roll, and Boundary Crossing.
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.reaction-counterspell spell.reaction-hellish-rebuke
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  abilityModifier,
  attackBonus,
  DieRollResult,
  Hp,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { describe, expect, it } from "vitest";
import {
  battleFrontierInterruptDecisionForState,
  requireCharacterSpellProcedureRefForTest,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellTargetAllocationFill,
  spellSlotInvocationRef,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";

import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { reactorSeesCastingFill } from "./reaction-spell-battle.test-support.ts";
import { attackTargetFill } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  battleId,
  battleReducerStartRouteEvent,
  characterId,
  combatantId,
  characterProcedureBinding,
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleInterruptSubject,
  type BattleInterruptProcedureChoice,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";

type ReactionCastingTimeAction =
  | "doCounterspellEndsSpellCast"
  | "doCounterspellAllowsSpellCastResume"
  | "doHellishRebukeAfterDamage";

type ReactionCastingTimeTriggerKind = "none" | "spellCast" | "afterDamage";
type ReactionCastingTimeContinuationKind =
  | "none"
  | "spellCastEnded"
  | "spellCastResumed"
  | "afterDamageResolved";
type ReactionCastingTimeLastResult =
  | "init"
  | "spellCastInterruptionReactionEndedSpellCast"
  | "spellCastInterruptionReactionAllowedSpellCastResume"
  | "hellishRebukeAfterDamage";
type ReactionCastingTimeProjection = {
  readonly triggerKind: ReactionCastingTimeTriggerKind;
  readonly continuationKind: ReactionCastingTimeContinuationKind;
  readonly reactorHp: number;
  readonly triggerCreatureHp: number;
  readonly reactorReactionAvailable: boolean;
  readonly triggerCreatureFirstLevelSlotsExpended: number;
  readonly triggerCreatureFourthLevelSlotsExpended: number;
  readonly reactorSecondLevelSlotsExpended: number;
  readonly reactorThirdLevelSlotsExpended: number;
  readonly reactionWindowCleared: boolean;
  readonly lastResult: ReactionCastingTimeLastResult;
};

type ReactionCastingTimeRuntimeState = {
  readonly battle: BattleState;
  readonly triggerKind: ReactionCastingTimeTriggerKind;
  readonly continuationKind: ReactionCastingTimeContinuationKind;
  readonly lastResult: ReactionCastingTimeLastResult;
};

type ReactionCastingTimeReplaySequence = {
  readonly name: string;
  readonly actions: readonly ReactionCastingTimeAction[];
  readonly expected: ReactionCastingTimeProjection;
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error("Reaction casting time Unit catalog must build.");
}
const unitLibrary = unitCatalogResult.catalog;

const magicMissileUnitId = "magic_missile";
const counterspellUnitId = "counterspell";
const hellishRebukeUnitId = "hellish_rebuke";
const triggerCreatureId = combatantId("reaction-casting-time-trigger-creature");
const reactorId = combatantId("reaction-casting-time-reactor");
const initialHp = 30;
const counterspellSlotLevel = 3;
const hellishRebukeSlotLevel = 2;
const magicMissileFirstSlotLevel = 1;
const magicMissileFourthSlotLevel = 4;
const firstLevelMagicMissileDartCount = 3;
const fourthLevelMagicMissileDartCount = 6;
const hellishRebukeDamageRoll = [[1, 1, 1]] as const;

const replaySequences = [
  {
    name: "before-any-reaction",
    actions: [],
    expected: {
      triggerKind: "none",
      continuationKind: "none",
      reactorHp: 30,
      triggerCreatureHp: 30,
      reactorReactionAvailable: true,
      triggerCreatureFirstLevelSlotsExpended: 0,
      triggerCreatureFourthLevelSlotsExpended: 0,
      reactorSecondLevelSlotsExpended: 0,
      reactorThirdLevelSlotsExpended: 0,
      reactionWindowCleared: false,
      lastResult: "init",
    },
  },
  {
    name: "spellCastInterruptionReaction-ends-spell-cast",
    actions: ["doCounterspellEndsSpellCast"],
    expected: {
      triggerKind: "spellCast",
      continuationKind: "spellCastEnded",
      reactorHp: 30,
      triggerCreatureHp: 30,
      reactorReactionAvailable: false,
      triggerCreatureFirstLevelSlotsExpended: 0,
      triggerCreatureFourthLevelSlotsExpended: 0,
      reactorSecondLevelSlotsExpended: 0,
      reactorThirdLevelSlotsExpended: 1,
      reactionWindowCleared: true,
      lastResult: "spellCastInterruptionReactionEndedSpellCast",
    },
  },
  {
    name: "spellCastInterruptionReaction-allows-spell-cast-resume",
    actions: ["doCounterspellAllowsSpellCastResume"],
    expected: {
      triggerKind: "spellCast",
      continuationKind: "spellCastResumed",
      reactorHp: 18,
      triggerCreatureHp: 30,
      reactorReactionAvailable: false,
      triggerCreatureFirstLevelSlotsExpended: 0,
      triggerCreatureFourthLevelSlotsExpended: 1,
      reactorSecondLevelSlotsExpended: 0,
      reactorThirdLevelSlotsExpended: 1,
      reactionWindowCleared: true,
      lastResult: "spellCastInterruptionReactionAllowedSpellCastResume",
    },
  },
  {
    name: "hellish-rebuke-after-damage",
    actions: ["doHellishRebukeAfterDamage"],
    expected: {
      triggerKind: "afterDamage",
      continuationKind: "afterDamageResolved",
      reactorHp: 29,
      triggerCreatureHp: 27,
      reactorReactionAvailable: false,
      triggerCreatureFirstLevelSlotsExpended: 0,
      triggerCreatureFourthLevelSlotsExpended: 0,
      reactorSecondLevelSlotsExpended: 1,
      reactorThirdLevelSlotsExpended: 0,
      reactionWindowCleared: true,
      lastResult: "hellishRebukeAfterDamage",
    },
  },
] as const satisfies ReadonlyArray<ReactionCastingTimeReplaySequence>;

const actionByName = {
  doCounterspellEndsSpellCast: spellCastInterruptionReactionEndsSpellCast,
  doCounterspellAllowsSpellCastResume:
    spellCastInterruptionReactionAllowsSpellCastResume,
  doHellishRebukeAfterDamage: hellishRebukeAfterDamage,
} as const satisfies Readonly<
  Record<ReactionCastingTimeAction, () => ReactionCastingTimeRuntimeState>
>;

describe("Reaction casting time", () => {
  it.each(replaySequences)("$name", ({ actions, expected }) => {
    let state = initialRuntimeState();
    for (const action of actions) state = actionByName[action]();
    expect(reactionCastingTimeProjection(state)).toEqual(expected);
  });

  it("observes the Hellish Rebuke route through public reducer entrypoints", () => {
    expect(hellishRebukeAfterDamagePublicRoute()).toEqual(
      hellishRebukeAfterDamageExpectedRoute(),
    );
  });
});

function initialRuntimeState(): ReactionCastingTimeRuntimeState {
  return {
    battle: reactionCastingTimeBattle({
      triggerCreaturePreparedSpells: [srdSpellRecord(magicMissileUnitId)],
      triggerCreatureSpellSlots: [{ spellLevel: 1, count: 1 }],
      reactorPreparedSpells: [srdSpellRecord(counterspellUnitId)],
      reactorSpellSlots: [{ spellLevel: counterspellSlotLevel, count: 1 }],
    }).state,
    triggerKind: "none",
    continuationKind: "none",
    lastResult: "init",
  };
}

function spellCastInterruptionReactionEndsSpellCast(): ReactionCastingTimeRuntimeState {
  const session = reactionCastingTimeBattle({
    triggerCreaturePreparedSpells: [srdSpellRecord(magicMissileUnitId)],
    triggerCreatureSpellSlots: [{ spellLevel: 1, count: 1 }],
    reactorPreparedSpells: [srdSpellRecord(counterspellUnitId)],
    reactorSpellSlots: [{ spellLevel: counterspellSlotLevel, count: 1 }],
  });
  const awaitingReaction = startMagicMissileWithCounterspell({
    session,
    slotLevel: magicMissileFirstSlotLevel,
    dartCount: firstLevelMagicMissileDartCount,
  });
  const choice = requireCounterspellChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const resolved = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      triggeredReactionSpellDecision(reactorId, choice, [
        savingThrowOutcomeFill(save, [
          {
            targetId: triggerCreatureId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ]),
    ),
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Counterspell to end the spell cast.");
  }
  return {
    battle: resolved.state,
    triggerKind: "spellCast",
    continuationKind: "spellCastEnded",
    lastResult: "spellCastInterruptionReactionEndedSpellCast",
  };
}

function spellCastInterruptionReactionAllowsSpellCastResume(): ReactionCastingTimeRuntimeState {
  const session = reactionCastingTimeBattle({
    triggerCreaturePreparedSpells: [srdSpellRecord(magicMissileUnitId)],
    triggerCreatureSpellSlots: [
      { spellLevel: magicMissileFourthSlotLevel, count: 1 },
    ],
    reactorPreparedSpells: [srdSpellRecord(counterspellUnitId)],
    reactorSpellSlots: [{ spellLevel: counterspellSlotLevel, count: 1 }],
  });
  const awaitingReaction = startMagicMissileWithCounterspell({
    session,
    slotLevel: magicMissileFourthSlotLevel,
    dartCount: fourthLevelMagicMissileDartCount,
  });
  const choice = requireCounterspellChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const resumed = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      triggeredReactionSpellDecision(reactorId, choice, [
        savingThrowOutcomeFill(save, [
          {
            targetId: triggerCreatureId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ]),
    ),
  });
  if (resumed.tag !== "needsHoles") {
    throw new Error("Expected Counterspell save success to resume spell cast.");
  }
  if (resumed.frontier.kind !== "holes") {
    throw new Error("Expected resumed spell cast to expose a replay subject.");
  }
  const damage = requireHole(
    battleResolutionHolesForTest(resumed),
    "rolledDice",
  );
  const resolved = finishMagicMissile({
    state: resumed.state,
    subject: resumed.frontier.replaySubject,
    targetAllocationFill: awaitingReaction.targetAllocationFill,
    damage,
    dartCount: fourthLevelMagicMissileDartCount,
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected resumed spell cast to resolve.");
  }
  return {
    battle: resolved.state,
    triggerKind: "spellCast",
    continuationKind: "spellCastResumed",
    lastResult: "spellCastInterruptionReactionAllowedSpellCastResume",
  };
}

function hellishRebukeAfterDamage(): ReactionCastingTimeRuntimeState {
  const session = reactionCastingTimeBattle({
    triggerCreaturePreparedSpells: [],
    triggerCreatureSpellSlots: [],
    reactorPreparedSpells: [srdSpellRecord(hellishRebukeUnitId)],
    reactorClassName: "warlock",
    reactorSpellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: hellishRebukeSlotLevel, count: 1 },
    ],
  });
  const awaitingReaction = resolveUnarmedStrikeAgainstReactor(session);
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
  }
  const choice = requireHellishRebukeChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const damage = requireHole(choice.initialHoles, "rolledDice");
  const resolved = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      triggeredReactionSpellDecision(reactorId, choice, [
        savingThrowOutcomeFill(save, [
          {
            targetId: triggerCreatureId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damage, hellishRebukeDamageRoll),
      ]),
    ),
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Hellish Rebuke to resolve.");
  }
  return {
    battle: resolved.state,
    triggerKind: "afterDamage",
    continuationKind: "afterDamageResolved",
    lastResult: "hellishRebukeAfterDamage",
  };
}

function hellishRebukeAfterDamagePublicRoute(): readonly BattleReducerRouteEvent[] {
  const session = reactionCastingTimeBattle({
    triggerCreaturePreparedSpells: [],
    triggerCreatureSpellSlots: [],
    reactorPreparedSpells: [srdSpellRecord(hellishRebukeUnitId)],
    reactorClassName: "warlock",
    reactorSpellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: hellishRebukeSlotLevel, count: 1 },
    ],
  });
  const awaitingReaction = resolveUnarmedStrikeAgainstReactor(session);
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
  }
  const choice = requireHellishRebukeChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const damage = requireHole(choice.initialHoles, "rolledDice");
  const resolved = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      triggeredReactionSpellDecision(reactorId, choice, [
        savingThrowOutcomeFill(save, [
          {
            targetId: triggerCreatureId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damage, hellishRebukeDamageRoll),
      ]),
    ),
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Hellish Rebuke to resolve.");
  }
  return [
    battleReducerStartRouteEvent(),
    ...requireRouteEvents(
      awaitingReaction,
      "Hellish Rebuke after-damage Reaction window",
    ),
    ...requireRouteEvents(resolved, "Hellish Rebuke Reaction resolution"),
  ];
}

function hellishRebukeAfterDamageExpectedRoute(): readonly BattleReducerRouteEvent[] {
  return [
    { kind: "startBattle", owner: "battleActionEconomy" },
    {
      kind: "discoverBattleActs",
      subject: "reactionAfterDamageEffect",
      holes: ["interruptDecision"],
      owner: "battleInterruptStack",
    },
    {
      kind: "resolveBattleInterrupt",
      subject: "reactionAfterDamageEffect",
      fill: "interruptDecision",
      holes: ["rolledDice", "savingThrowOutcome"],
      owner: "battleInterruptStack",
    },
    {
      kind: "resolveBattleSubject",
      subject: "reactionAfterDamageEffect",
      fill: "savingThrowOutcome",
      holes: ["rolledDice"],
      owner: "battleSavingThrowOutcome",
    },
    {
      kind: "resolveBattleSubject",
      subject: "reactionAfterDamageEffect",
      fill: "rolledDice",
      holes: [],
      owner: "battleHitPoint",
    },
    {
      kind: "resolveBattleSubjectWithoutFill",
      subject: "reactionAfterDamageEffect",
      holes: [],
      owner: "battleSpellSlotAndActionEconomy",
    },
  ] as const satisfies readonly BattleReducerRouteEvent[];
}

function requireRouteEvents(
  result: BattleResolutionResult,
  label: string,
): readonly BattleReducerRouteEvent[] {
  if (result.routeEvents === undefined || result.routeEvents.length === 0) {
    throw new Error(`Expected public route events for ${label}.`);
  }
  return result.routeEvents;
}

type CharacterSpellcastingInit = NonNullable<
  Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["spellcasting"]
>;

function reactionCastingTimeBattle(input: {
  readonly triggerCreaturePreparedSpells: readonly SpellRecord[];
  readonly triggerCreatureSpellSlots: CharacterSpellcastingInit["spellSlots"];
  readonly reactorPreparedSpells: readonly SpellRecord[];
  readonly reactorClassName?:
    | Extract<
        CharacterSpellcastingInit["spellcastingSource"],
        { readonly tag: "classSpellcasting" }
      >["className"]
    | undefined;
  readonly reactorSpellSlots: CharacterSpellcastingInit["spellSlots"];
}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("reaction-casting-time"),
    combatants: [
      reactionCastingTimeCreature({
        combatantId: triggerCreatureId,
        displayName: "Trigger creature",
        className: "wizard",
        initiative: 20,
        spellcasting: characterSpellcasting({
          sourceClassName: "wizard",
          preparedSpells: input.triggerCreaturePreparedSpells,
          spellSlots: input.triggerCreatureSpellSlots,
        }),
      }),
      reactionCastingTimeCreature({
        combatantId: reactorId,
        displayName: "Reaction spellcaster",
        className: input.reactorClassName ?? "wizard",
        initiative: 10,
        spellcasting: characterSpellcasting({
          sourceClassName: input.reactorClassName ?? "wizard",
          preparedSpells: input.reactorPreparedSpells,
          spellSlots: input.reactorSpellSlots,
        }),
      }),
    ],
  });
}

function characterSpellcasting(input: {
  readonly sourceClassName: Extract<
    CharacterSpellcastingInit["spellcastingSource"],
    { readonly tag: "classSpellcasting" }
  >["className"];
  readonly preparedSpells: readonly SpellRecord[];
  readonly spellSlots: CharacterSpellcastingInit["spellSlots"];
}): CharacterSpellcastingInit {
  return {
    spellcastingSource: {
      tag: "classSpellcasting",
      className: input.sourceClassName,
      abilityModifier: abilityModifier(3),
    },
    proficiencyBonus: proficiencyBonus(2),
    canCastSpells: true,
    cantrips: [],
    preparedSpells: input.preparedSpells,
    featurePreparedSpells: [],
    spellAccesses: [],
    spellbookRitualSpellAccesses: [],
    invocationSpellAccesses: [],
    spellSlots: input.spellSlots,
  };
}

function reactionCastingTimeCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly className: Extract<
    CharacterSpellcastingInit["spellcastingSource"],
    { readonly tag: "classSpellcasting" }
  >["className"];
  readonly initiative: number;
  readonly spellcasting: CharacterSpellcastingInit;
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
      classLevels: [{ className: input.className, level: 7 }],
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
      spellcasting: input.spellcasting,
    },
  };
}

type NeedsHolesResult = Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
>;

type StartedMagicMissile = NeedsHolesResult & {
  readonly targetAllocationFill: Extract<
    BattleFill,
    { readonly kind: "spellTargetAllocation" }
  >;
};

function startMagicMissileWithCounterspell(input: {
  readonly session: BattleRuntimeSession;
  readonly slotLevel: number;
  readonly dartCount: number;
}): StartedMagicMissile {
  const act = magicMissileAct(input.session, input.slotLevel);
  const subject = act.subject;
  const targetAllocationResult = resolveBattleSubject({
    state: input.session.state,
    subject,
    fills: [],
  });
  if (targetAllocationResult.tag !== "needsHoles") {
    throw new Error("Expected Magic Missile target allocation hole.");
  }
  const targetAllocation = requireHole(
    battleResolutionHolesForTest(targetAllocationResult),
    "spellTargetAllocation",
  );
  const targetAllocationFill = spellTargetAllocationFill(
    targetAllocation,
    [{ targetId: reactorId, count: input.dartCount }],
    triggerCreatureId,
  );
  const castingQuestion = requireHole(act.initialHoles, "targetSpatialFacts");
  // Counterspell's trigger (spells.md): you see the caster within 60 feet.
  expect(castingQuestion).toMatchObject({
    spellCastReactionRequests: [{ rangeFeet: 60, requiresVisibleCaster: true }],
  });
  const result = resolveBattleSubject({
    state: input.session.state,
    subject,
    fills: [targetAllocationFill, reactorSeesCastingFill(castingQuestion)],
  });
  if (result.tag !== "needsHoles") {
    throw new Error("Expected Counterspell spell-cast Reaction window.");
  }
  requirePendingReactionTrigger(result, "spellCast");
  return { ...result, targetAllocationFill };
}

function finishMagicMissile(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly targetAllocationFill: Extract<
    BattleFill,
    { readonly kind: "spellTargetAllocation" }
  >;
  readonly damage: Extract<BattleHole, { readonly kind: "rolledDice" }>;
  readonly dartCount: number;
}): ReturnType<typeof resolveBattleSubject> {
  return resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: [
      input.targetAllocationFill,
      damageRollFillWithGroups(input.damage, [
        Array.from({ length: input.dartCount }, () => 1),
      ]),
    ],
  });
}

function resolveUnarmedStrikeAgainstReactor(
  session: BattleRuntimeSession,
): ReturnType<typeof resolveBattleSubject> {
  const attackAct = discoverBattleActCandidates(session.state).find(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === triggerCreatureId,
  );
  if (attackAct === undefined) {
    throw new Error("Expected Unarmed Strike attack act.");
  }
  const target = requireHole(attackAct.initialHoles, "targetChoice");
  // Hellish Rebuke's trigger (spells.md): you see the source within 60 feet.
  // The question asks once for each of the two slot levels.
  expect(target.damageTakenReactionRequests).toMatchObject([
    { rangeFeet: 60, requiresVisibleSource: true },
    { rangeFeet: 60, requiresVisibleSource: true },
  ]);
  const targetFill = attackTargetFill(
    target,
    triggerCreatureId,
    reactorId,
    damageSourceFactsAsAsked(target, {
      nearSourceId: triggerCreatureId,
      reactorIds: [reactorId],
      reactorSeesSource: true,
    }),
  );
  const awaitingAttackRoll = resolveBattleSubject({
    state: session.state,
    subject: attackAct.subject,
    fills: [targetFill],
  });
  if (awaitingAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected attack roll hole.");
  }
  const attackRoll = requireHole(
    battleResolutionHolesForTest(awaitingAttackRoll),
    "attackRoll",
  );
  const result = resolveBattleSubject({
    state: session.state,
    subject: attackAct.subject,
    fills: [
      targetFill,
      {
        kind: "attackRoll",
        holeId: attackRoll.holeId,
        value: {
          total: 15,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(13) },
        },
      },
    ],
  });
  if (result.tag === "needsHoles") {
    requirePendingReactionTrigger(result, "afterDamage");
  }
  return result;
}

function magicMissileAct(session: BattleRuntimeSession, slotLevel: number) {
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    session,
    triggerCreatureId,
    spellSlotInvocationRef(
      magicMissileUnitId,
      slotLevel,
      "repeatedDamageAllocation",
    ),
  );
  const act = discoverBattleActCandidates(session.state).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.actorId === triggerCreatureId &&
      candidate.subject.procedureRef === procedureRef,
  );
  if (act === undefined) {
    throw new Error("Expected bound Magic Missile action spell.");
  }
  return act;
}

type TriggeredReactionSpellChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: Extract<
    BattleInterruptSubject,
    { readonly command: "castTriggeredReactionSpell" }
  >;
};

function requireCounterspellChoice(
  result: NeedsHolesResult,
): TriggeredReactionSpellChoice {
  return requireTriggeredReactionSpellChoice({
    result,
    spellId: counterspellUnitId,
    procedure: "spellCastInterruptionReaction",
    slotLevel: counterspellSlotLevel,
  });
}

function requireHellishRebukeChoice(
  result: NeedsHolesResult,
): TriggeredReactionSpellChoice {
  return requireTriggeredReactionSpellChoice({
    result,
    spellId: hellishRebukeUnitId,
    procedure: "saveGatedDamage",
    slotLevel: hellishRebukeSlotLevel,
  });
}

function requireTriggeredReactionSpellChoice(input: {
  readonly result: NeedsHolesResult;
  readonly spellId: string;
  readonly procedure: string;
  readonly slotLevel: number;
}): TriggeredReactionSpellChoice {
  const choice = battleFrontierInterruptDecisionForState(
    input.result.state,
  )?.choices.find((candidate): candidate is TriggeredReactionSpellChoice => {
    if (
      candidate.kind !== "nestedProcedure" ||
      candidate.subject.command !== "castTriggeredReactionSpell" ||
      candidate.subject.reactorId !== reactorId
    ) {
      return false;
    }
    const reactor = input.result.state.combatants.get(
      candidate.subject.reactorId,
    );
    if (reactor?.origin.kind !== "character") return false;
    const binding = characterProcedureBinding(
      reactor.origin.execution,
      candidate.subject.procedureRef,
    );
    if (binding?.procedure.kind !== "spellInvocation") return false;
    const execution = binding.procedure.execution;
    return (
      execution.procedure === input.procedure &&
      "resource" in execution &&
      execution.resource.tag === "spellSlot" &&
      Number(execution.resource.slotLevel) === input.slotLevel
    );
  });
  if (choice === undefined) {
    throw new Error(`Expected ${input.spellId} Reaction choice.`);
  }
  return choice;
}

function requirePendingReactionTrigger(
  result: NeedsHolesResult,
  trigger: "spellCast" | "afterDamage",
): void {
  if (
    battleFrontierInterruptDecisionForState(result.state)?.trigger !== trigger
  ) {
    throw new Error(`Expected ${trigger} Reaction window.`);
  }
}

function triggeredReactionSpellDecision(
  reactor: CombatantId,
  choice: TriggeredReactionSpellChoice,
  fills: readonly BattleFill[],
): Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"] {
  return {
    kind: "resolve",
    responderId: reactor,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: choice.subject.procedureRef,
      fills,
    },
  };
}

function interruptDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
  value: Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"],
): Extract<BattleFill, { readonly kind: "interruptDecision" }> {
  return { kind: "interruptDecision", holeId: hole.holeId, value };
}

function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

function damageRollFillWithGroups(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  groups: readonly (readonly number[])[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [firstGroup, ...restGroups] = groups;
  if (firstGroup === undefined) {
    throw new Error("Expected at least one rolled dice group.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      rolledDiceGroup(firstGroup),
      ...restGroups.map((group) => rolledDiceGroup(group)),
    ],
  };
}

function rolledDiceGroup(
  group: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }>["value"][number] {
  const [firstResult, ...restResults] = group;
  if (firstResult === undefined) {
    throw new Error("Expected at least one die roll result.");
  }
  return {
    results: [DieRollResult(firstResult), ...restResults.map(DieRollResult)],
  };
}

function requireHole<K extends BattleHole["kind"]>(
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

function srdSpellRecord(unitId: string): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

function reactionCastingTimeProjection(
  state: ReactionCastingTimeRuntimeState,
): ReactionCastingTimeProjection {
  const snapshot = snapshotBattle(state.battle);
  const reactor = snapshot.combatants.find(
    (combatant) => combatant.combatantId === reactorId,
  );
  const triggerCreature = snapshot.combatants.find(
    (combatant) => combatant.combatantId === triggerCreatureId,
  );
  if (reactor === undefined || triggerCreature === undefined) {
    throw new Error("Expected Reaction casting time combatants.");
  }
  return {
    triggerKind: state.triggerKind,
    continuationKind: state.continuationKind,
    reactorHp: reactor.hp,
    triggerCreatureHp: triggerCreature.hp,
    reactorReactionAvailable: reactor.reactionAvailable,
    triggerCreatureFirstLevelSlotsExpended: expendedSlotsForSpellLevel(
      state.battle,
      triggerCreatureId,
      1,
    ),
    triggerCreatureFourthLevelSlotsExpended: expendedSlotsForSpellLevel(
      state.battle,
      triggerCreatureId,
      4,
    ),
    reactorSecondLevelSlotsExpended: expendedSlotsForSpellLevel(
      state.battle,
      reactorId,
      2,
    ),
    reactorThirdLevelSlotsExpended: expendedSlotsForSpellLevel(
      state.battle,
      reactorId,
      3,
    ),
    reactionWindowCleared:
      state.lastResult !== "init" &&
      battleFrontierInterruptDecisionForState(state.battle) === null,
    lastResult: state.lastResult,
  };
}

function expendedSlotsForSpellLevel(
  state: BattleState,
  combatantId: CombatantId,
  spellLevel: number,
): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant?.origin.kind !== "character") {
    throw new Error("Expected character spell slot ledger.");
  }
  return (
    combatant.origin.spellcasting?.spellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}
