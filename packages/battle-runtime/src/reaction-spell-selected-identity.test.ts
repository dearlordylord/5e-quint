import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  interruptDecisionFill,
  resolveBattleInterrupt,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle, type BattleState, type CombatantId } from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  reactionSpellBattle,
  srdSpellRecord,
  counterspellUnitId,
  resolveAttackRollOnly,
  resolveShieldReactionChoice,
  hellishRebukeUnitId,
  requireHellishRebukeChoice,
  requireHole,
  reactorId,
  triggerCreatureId,
  counterspellBattle,
  startMagicMissileWithCounterspell,
  requireCounterspellChoice,
} from "./reaction-spell-battle.test-support.ts";

// UNIT-IDENTITY-EVIDENCE: selected-identity-replay reaction-interruption shield hellish_rebuke counterspell
// UNIT-IDENTITY-REPLAY: reaction-interruption shield doResolveShieldReactionSpellHit
// UNIT-IDENTITY-REPLAY: reaction-interruption hellish_rebuke doResolveHellishRebukeFailedSavingThrow
// UNIT-IDENTITY-REPLAY: reaction-interruption counterspell doResolveCounterspellMagicMissileCast

type ReactionSpellProjection = {
  readonly reactorHp: number;
  readonly triggerCreatureHp: number;
  readonly reactorArmorClass: number;
  readonly reactorReactionAvailable: boolean;
  readonly triggerCreatureFirstLevelSlotsExpended: number;
  readonly firstLevelSlotsExpended: number;
  readonly secondLevelSlotsExpended: number;
  readonly thirdLevelSlotsExpended: number;
  readonly lastResult: "init" | "resolved";
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Reaction spell selected identity replay",
  taskId: "reaction-interruption",
  initialProjection: projectReactionSpellState(
    reactionSpellBattle(srdSpellRecord("shield")).state,
    "init",
  ),
  expectedInitialProjection: {
    reactorHp: 12,
    triggerCreatureHp: 12,
    reactorArmorClass: 10,
    reactorReactionAvailable: true,
    triggerCreatureFirstLevelSlotsExpended: 0,
    firstLevelSlotsExpended: 0,
    secondLevelSlotsExpended: 0,
    thirdLevelSlotsExpended: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "shield",
      procedures: [
        {
          projectionAfter: {
            reactorHp: 12,
            triggerCreatureHp: 12,
            reactorArmorClass: 15,
            reactorReactionAvailable: false,
            triggerCreatureFirstLevelSlotsExpended: 0,
            firstLevelSlotsExpended: 1,
            secondLevelSlotsExpended: 0,
            thirdLevelSlotsExpended: 0,
            lastResult: "resolved",
          },
          actionName: "doResolveShieldReactionSpellHit",
          discover: () => resolveShieldReactionSpellHit(),
        },
      ],
    },
    {
      unitId: "hellish_rebuke",
      procedures: [
        {
          projectionAfter: {
            reactorHp: 11,
            triggerCreatureHp: 9,
            reactorArmorClass: 10,
            reactorReactionAvailable: false,
            triggerCreatureFirstLevelSlotsExpended: 0,
            firstLevelSlotsExpended: 0,
            secondLevelSlotsExpended: 1,
            thirdLevelSlotsExpended: 0,
            lastResult: "resolved",
          },
          actionName: "doResolveHellishRebukeFailedSavingThrow",
          discover: () => resolveHellishRebukeFailedSavingThrow(),
        },
      ],
    },
    {
      unitId: counterspellUnitId,
      procedures: [
        {
          projectionAfter: {
            reactorHp: 12,
            triggerCreatureHp: 12,
            reactorArmorClass: 10,
            reactorReactionAvailable: false,
            triggerCreatureFirstLevelSlotsExpended: 0,
            firstLevelSlotsExpended: 0,
            secondLevelSlotsExpended: 0,
            thirdLevelSlotsExpended: 1,
            lastResult: "resolved",
          },
          actionName: "doResolveCounterspellMagicMissileCast",
          discover: () => resolveCounterspellMagicMissileCast(),
        },
      ],
    },
  ],
});

function resolveShieldReactionSpellHit(): ReactionSpellProjection {
  const session = reactionSpellBattle(srdSpellRecord("shield"));
  const awaitingReaction = resolveAttackRollOnly({
    session,
    attackRollTotal: 14,
    includeHellishRebukeTriggerFact: false,
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Shield attack hit Reaction window.");
  }
  return projectResolvedReaction(resolveShieldReactionChoice(awaitingReaction));
}

function resolveHellishRebukeFailedSavingThrow(): ReactionSpellProjection {
  const session = reactionSpellBattle(srdSpellRecord(hellishRebukeUnitId));
  const awaitingReaction = resolveAttackRollOnly({
    session,
    attackRollTotal: 15,
    includeHellishRebukeTriggerFact: true,
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Hellish Rebuke after-damage Reaction window.");
  }
  const choice = requireHellishRebukeChoice(session, awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  const damage = requireHole(choice.initialHoles, "rolledDice");
  return projectResolvedReaction(
    resolveBattleInterrupt({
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
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: triggerCreatureId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
              damageRollFillWithGroups(damage, [[1, 1, 1]]),
            ],
          },
        },
      ),
    }),
  );
}

function resolveCounterspellMagicMissileCast(): ReactionSpellProjection {
  const session = counterspellBattle();
  const awaitingReaction = startMagicMissileWithCounterspell({ session });
  const choice = requireCounterspellChoice(awaitingReaction);
  const save = requireHole(choice.initialHoles, "savingThrowOutcome");
  return projectResolvedReaction(
    resolveBattleInterrupt({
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
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: triggerCreatureId,
                  succeeded: false,
                  withoutRoll: true,
                },
              ]),
            ],
          },
        },
      ),
    }),
  );
}

function projectResolvedReaction(
  result: ReturnType<typeof resolveBattleInterrupt>,
): ReactionSpellProjection {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected Reaction spell to resolve, got ${result.tag === "invalid" ? result.message : result.tag}.`,
    );
  }
  return projectReactionSpellState(result.state, "resolved");
}

function projectReactionSpellState(
  state: BattleState,
  lastResult: ReactionSpellProjection["lastResult"],
): ReactionSpellProjection {
  const snapshot = snapshotBattle(state);
  const reactor = snapshot.combatants.find(
    (combatant) => combatant.combatantId === reactorId,
  );
  const triggerCreature = snapshot.combatants.find(
    (combatant) => combatant.combatantId === triggerCreatureId,
  );
  if (reactor === undefined || triggerCreature === undefined) {
    throw new Error("Expected Reaction spell selected identity combatants.");
  }
  return {
    reactorHp: reactor.hp,
    triggerCreatureHp: triggerCreature.hp,
    reactorArmorClass: reactor.armorClass,
    reactorReactionAvailable: reactor.reactionAvailable,
    triggerCreatureFirstLevelSlotsExpended: expendedSlotsForSpellLevel(
      state,
      triggerCreatureId,
      1,
    ),
    firstLevelSlotsExpended: expendedSlotsForSpellLevel(state, reactorId, 1),
    secondLevelSlotsExpended: expendedSlotsForSpellLevel(state, reactorId, 2),
    thirdLevelSlotsExpended: expendedSlotsForSpellLevel(state, reactorId, 3),
    lastResult,
  };
}

function expendedSlotsForSpellLevel(
  state: BattleState,
  candidateId: CombatantId,
  spellLevel: number,
): number {
  const combatant = state.combatants.get(candidateId);
  if (combatant?.origin.kind !== "character") {
    throw new Error("Expected Reaction spell caster character origin.");
  }
  return (
    combatant.origin.spellcasting?.spellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}
