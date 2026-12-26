// The Reaction spell battles shared by the identity table and the route replay.
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  spellTargetAllocationFill,
} from "./battle-runtime.test-support.ts";
import { Result } from "effect";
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
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import {
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  resolveBattleInterrupt,
  spellSlotInvocationRef,
  startBattle,
  type AvailableBattleAct,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleInterruptSubject,
  type BattleInterruptProcedureChoice,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { attackTargetFill } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

export type NeedsHolesResult = Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
>;

export type StartedMagicMissile = NeedsHolesResult & {
  readonly targetAllocationFill: Extract<
    BattleFill,
    { readonly kind: "spellTargetAllocation" }
  >;
};

export type ReactionSpellUnitId = "shield" | "hellish_rebuke" | "counterspell";

export type SrdSpellUnitId = ReactionSpellUnitId | "magic_missile";

export type AttackAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >;
};

export const reactorId = combatantId(
  "reaction-spell-selected-identity-reactor",
);

export const triggerCreatureId = combatantId(
  "reaction-spell-selected-identity-trigger-creature",
);

export const counterspellUnitId = "counterspell";

export const hellishRebukeUnitId = "hellish_rebuke";

export const magicMissileUnitId = "magic_missile";

export const counterspellSlotLevel = 3;

export const hellishRebukeSlotLevel = 2;

export const magicMissileSlotLevel = 1;

export const magicMissileDartCount = 3;

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("Reaction spell selected identity Unit catalog must build.");
}

export const unitLibrary = unitCatalogResult.catalog;

export function srdSpellRecord(unitId: SrdSpellUnitId): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

export function reactionSpellBattle(spell: SpellRecord): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId(`reaction-spell-selected-identity-${spell.id}`),
    combatants: [
      reactionSpellCreature({
        combatantId: triggerCreatureId,
        displayName: "Reaction spell trigger creature",
        initiative: 20,
      }),
      reactionSpellCreature({
        combatantId: reactorId,
        displayName: "Reaction spell caster",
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
          preparedSpells: [spell],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [
            { spellLevel: 1, count: 2 },
            { spellLevel: 2, count: 1 },
          ],
        },
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function counterspellBattle(
  input: {
    readonly magicMissileSlotLevel?: number | undefined;
  } = {},
): BattleRuntimeSession {
  const triggerSpellSlotLevel =
    input.magicMissileSlotLevel ?? magicMissileSlotLevel;
  const result = startBattle({
    battleId: battleId("reaction-spell-selected-identity-counterspell"),
    combatants: [
      reactionSpellCreature({
        combatantId: triggerCreatureId,
        displayName: "Reaction spell trigger creature",
        initiative: 20,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [srdSpellRecord(magicMissileUnitId)],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [{ spellLevel: triggerSpellSlotLevel, count: 1 }],
        },
      }),
      reactionSpellCreature({
        combatantId: reactorId,
        displayName: "Reaction spell caster",
        initiative: 10,
        classLevel: 5,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [srdSpellRecord(counterspellUnitId)],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [{ spellLevel: counterspellSlotLevel, count: 1 }],
        },
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function reactionSpellCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly classLevel?: number | undefined;
  readonly spellcasting?: Extract<
    CharacterBattleCreatureInit,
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
      classLevels: [{ className: "wizard", level: input.classLevel ?? 3 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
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

export function startMagicMissileWithCounterspell(input: {
  readonly session: BattleRuntimeSession;
  readonly slotLevel?: number | undefined;
  readonly dartCount?: number | undefined;
}): StartedMagicMissile {
  const dartCount = input.dartCount ?? magicMissileDartCount;
  const { subject, initialHoles } = magicMissileAct(input.session.state);
  const targetAllocationResult = resolveBattleSubject({
    state: input.session.state,
    subject,
    fills: [],
  });
  if (targetAllocationResult.tag !== "needsHoles") {
    throw new Error("Expected Magic Missile target allocation hole.");
  }
  const allocation = requireHole(
    battleResolutionHolesForTest(targetAllocationResult),
    "spellTargetAllocation",
  );
  const targetAllocationFill = spellTargetAllocationFill(
    allocation,
    [{ targetId: reactorId, count: dartCount }],
    triggerCreatureId,
  );
  const result = resolveBattleSubject({
    state: input.session.state,
    subject,
    fills: [
      targetAllocationFill,
      reactorSeesCastingFill(requireHole(initialHoles, "targetSpatialFacts")),
    ],
  });
  if (result.tag !== "needsHoles") {
    throw new Error(
      result.tag === "invalid"
        ? `Expected Counterspell Reaction window, got ${result.reason}: ${result.message}.`
        : `Expected Counterspell Reaction window, got ${result.tag}.`,
    );
  }
  return { ...result, targetAllocationFill };
}

export function reactorSeesCastingFill(
  hole: Extract<BattleHole, { readonly kind: "targetSpatialFacts" }>,
): Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> {
  if (!("spellCastReactionRequests" in hole)) {
    throw new Error("Expected a question about Reactions to the casting.");
  }
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: hole.spellCastReactionRequests.map(
      ({ requiresVisibleCaster: _asked, ...request }) => ({
        ...request,
        reactorCanSeeCaster: true,
      }),
    ),
  };
}

export function magicMissileAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.actorId === triggerCreatureId,
  );
  if (act === undefined) {
    throw new Error("Expected bound Magic Missile action spell.");
  }
  return act;
}

export function resolveAttackRollOnly(input: {
  readonly session: BattleRuntimeSession;
  readonly attackRollTotal: number;
  readonly includeHellishRebukeTriggerFact: boolean;
}): ReturnType<typeof resolveBattleSubject> {
  const attackAct = discoverBattleActCandidates(input.session.state).find(
    (act): act is AttackAct =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === triggerCreatureId,
  );
  if (attackAct === undefined) {
    throw new Error("Expected Unarmed Strike attack act.");
  }
  const target = requireHole(attackAct.initialHoles, "targetChoice");
  const targetFilled = attackTargetFill(
    target,
    triggerCreatureId,
    reactorId,
    input.includeHellishRebukeTriggerFact
      ? damageSourceFactsAsAsked(target, {
          nearSourceId: triggerCreatureId,
          reactorIds: [reactorId],
          reactorSeesSource: true,
        })
      : [],
  );
  const awaitingAttackRoll = resolveBattleSubject({
    state: input.session.state,
    subject: attackAct.subject,
    fills: [targetFilled],
  });
  if (awaitingAttackRoll.tag !== "needsHoles") {
    throw new Error("Expected attack target to request an Attack Roll.");
  }
  const attackRoll = requireHole(
    battleResolutionHolesForTest(awaitingAttackRoll),
    "attackRoll",
  );
  return resolveBattleSubject({
    state: input.session.state,
    subject: attackAct.subject,
    fills: [
      targetFilled,
      {
        kind: "attackRoll",
        holeId: attackRoll.holeId,
        value: {
          total: input.attackRollTotal,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(13) },
        },
      },
    ],
  });
}

export type TriggeredReactionSpellChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: Extract<
    BattleInterruptSubject,
    { readonly command: "castTriggeredReactionSpell" }
  >;
};

export function resolveShieldReactionChoice(
  awaitingReaction: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
): ReturnType<typeof resolveBattleInterrupt> {
  const reactionChoice = battleFrontierInterruptDecisionForState(
    awaitingReaction.state,
  )?.choices.find((choice): choice is TriggeredReactionSpellChoice => {
    if (
      choice.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell" ||
      choice.subject.reactorId !== reactorId
    )
      return false;
    return true;
  });
  if (reactionChoice === undefined) {
    throw new Error("Expected Shield Reaction spell choice.");
  }
  return resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      requireHole(
        battleResolutionHolesForTest(awaitingReaction),
        "interruptDecision",
      ),
      {
        kind: "resolve",
        responderId: reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: reactionChoice.subject.procedureRef,
          fills: [],
        },
      },
    ),
  });
}

export function requireCounterspellChoice(
  result: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
): TriggeredReactionSpellChoice {
  const choice = battleFrontierInterruptDecisionForState(
    result.state,
  )?.choices.find((candidate): candidate is TriggeredReactionSpellChoice => {
    if (
      candidate.kind !== "nestedProcedure" ||
      candidate.subject.command !== "castTriggeredReactionSpell" ||
      candidate.subject.reactorId !== reactorId
    )
      return false;
    return true;
  });
  if (choice === undefined) {
    throw new Error("Expected Counterspell level 3 Reaction choice.");
  }
  return choice;
}

export function requireHellishRebukeChoice(
  session: BattleRuntimeSession,
  result: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
): TriggeredReactionSpellChoice {
  const levelTwoCast = requireCharacterSpellProcedureRefForTest(
    session,
    reactorId,
    spellSlotInvocationRef(
      hellishRebukeUnitId,
      hellishRebukeSlotLevel,
      "saveGatedDamage",
    ),
  );
  const choice = battleFrontierInterruptDecisionForState(
    result.state,
  )?.choices.find((candidate): candidate is TriggeredReactionSpellChoice => {
    if (
      candidate.kind !== "nestedProcedure" ||
      candidate.subject.command !== "castTriggeredReactionSpell" ||
      candidate.subject.reactorId !== reactorId ||
      candidate.subject.procedureRef !== levelTwoCast
    )
      return false;
    return true;
  });
  if (choice === undefined) {
    throw new Error("Expected Hellish Rebuke level 2 Reaction choice.");
  }
  return choice;
}

export function requireHole<K extends BattleHole["kind"]>(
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
