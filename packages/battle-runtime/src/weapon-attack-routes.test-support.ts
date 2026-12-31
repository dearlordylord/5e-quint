// The weapon attacks a Fighter makes on a creature with Blur or Mirror Image, by
// each route: on its turn, as an Opportunity Attack, and as Horde Breaker's or
// Cleave's extra attack.
import { Match } from "effect";
import { movementFeet } from "@dnd/shared/types";
import { expect } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  damageRollFillWithGroups,
  elapsedTimeTicks,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import type { SpellRecord } from "@dnd/surface/surface/types";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";

type FollowUpAttack = "Horde Breaker" | "Cleave";
export type SpecialSense = "blindsight" | "truesight";
export const SENSE_RANGE_FEET = 30;

export function withDefense(
  state: BattleState,
  ownerId: CombatantId,
  defense: "blur" | "mirrorImage",
): BattleState {
  const source = {
    sourceProcedureRef: battleProcedureExecutionRefForTest(defense),
    sourceCombatantId: ownerId,
    expiresAt: {
      kind: "duration" as const,
      durationTicks: elapsedTimeTicks(10),
    },
  };
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId,
    effect:
      defense === "blur"
        ? {
            ...source,
            kind: "perceptionGatedAttackRollDefense",
            expiresAt: { kind: "concentration", combatantId: ownerId },
          }
        : {
            ...source,
            kind: "duplicateHitInterception",
            remainingDuplicates: 3,
          },
  });
}

/** Plays one transaction at a time, the way a host does. */
export function battleTable(initial: BattleRuntimeSession) {
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  type Operation = Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["operation"];
  const settle = (operation: Operation) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag !== "needsHoles")
      throw new Error(`Expected more holes, got ${JSON.stringify(result)}`);
    session = result.resolution.session;
    transaction = result.transaction;
    return result.resolution.envelope.frontier;
  };
  const finish = (operation: Operation) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag !== "settled")
      throw new Error(
        `Expected a settled battle, got ${JSON.stringify(result)}`,
      );
    session = result.session;
    transaction = null;
    return session.state;
  };
  type Frontier = ReturnType<typeof settle>;
  return {
    state: () => session.state,
    answer: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      settle({ kind: "ordinarySubject", subject, fills }),
    decide: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => settle({ kind: "interruptDecision", fill }),
    /** The state once the last answer leaves nothing to ask. */
    finish: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      finish({ kind: "ordinarySubject", subject, fills }),
    /** Why the battle refuses the answers; it stays where it was. */
    refusal: (subject: BattleSubject, ...fills: readonly BattleFill[]) => {
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation: { kind: "ordinarySubject", subject, fills },
      });
      if (result.tag !== "invalid")
        throw new Error(`Expected a refusal, got ${JSON.stringify(result)}`);
      return result.resolution.message;
    },
    /** The state once the last Reaction decision leaves nothing to ask. */
    finishByDeciding: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => finish({ kind: "interruptDecision", fill }),
    hole: <Kind extends BattleHole["kind"]>(frontier: Frontier, kind: Kind) => {
      if (frontier.kind !== "holes")
        throw new Error(`Expected holes, got ${frontier.kind}.`);
      return findHole(frontier.holes, kind);
    },
  };
}

export function fighterBattle(input: {
  readonly sense: SpecialSense | undefined;
  readonly defenderId: CombatantId;
  readonly defense: "blur" | "mirrorImage" | "none";
  readonly fighterInitiative?: number;
  readonly goblinInitiative?: number;
  /** The extra attack the Fighter can make after a hit. */
  readonly followUp?: FollowUpAttack;
  /** A Wizard with these spells prepared joins, on a turn after an initiative 20 Fighter. */
  readonly wizardSpells?: readonly SpellRecord[];
  /** What else the Fighter has. */
  readonly fighter?: Partial<Parameters<typeof characterSeed>[0]>;
  /** What else the Wizard has. */
  readonly wizard?: Partial<Parameters<typeof characterSeed>[0]>;
  readonly others?: readonly ReturnType<typeof characterSeed>[];
}): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle:weapon-attack-routes"),
    combatants: [
      characterSeed({
        initiative: input.fighterInitiative ?? 20,
        ...(input.followUp === "Cleave"
          ? {
              weaponMasteries: greataxeWeaponMasterySelections(),
              attack: testGreataxeAttack(),
            }
          : {}),
        characterUnitRefs: [
          ...(input.followUp === "Cleave" ? masteryCleaveUnitRefs() : []),
          ...(input.followUp === "Horde Breaker"
            ? [huntersPreyUnitRef("hordeBreaker")]
            : []),
          ...(input.sense === undefined
            ? []
            : [
                {
                  unit: senseFeature(input.sense, SENSE_RANGE_FEET, "fighter"),
                  supportProfiles: [],
                },
              ]),
        ],
        ...input.fighter,
      }),
      statBlockCreatureInit({
        combatantId: goblinId,
        initiative: input.goblinInitiative ?? 10,
      }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
      ...(input.wizardSpells !== undefined
        ? [
            characterSeed({
              combatantId: wizardId,
              displayName: "Wizard",
              initiative: 15,
              attack: null,
              spellcasting: wizardSpellcasting({
                preparedSpells: input.wizardSpells,
              }),
              ...input.wizard,
            }),
          ]
        : []),
      ...(input.others ?? []),
    ],
  });
  return battleRuntimeSessionForTest({
    ...session,
    state:
      input.defense === "none"
        ? session.state
        : withDefense(session.state, input.defenderId, input.defense),
  });
}

type BattleTable = ReturnType<typeof battleTable>;

/** A Fighter's weapon attack on its turn, up to its attack roll. */
export function weaponAttackRoll(table: BattleTable, targetId: CombatantId) {
  const subject = fighterAttackSubject(table.state(), "Longsword");
  const roll = table.hole(
    table.answer(
      subject,
      attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        fighterId,
        targetId,
      ),
    ),
    "attackRoll",
  );
  return { subject, roll };
}

/** The Fighter's Opportunity Attack on the creature whose turn it is, up to its attack roll. */
export function opportunityAttackRoll(
  table: BattleTable,
  moverId: CombatantId,
) {
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(table.state(), "Longsword"),
  );
  const move: BattleSubject = {
    tag: "runtimeCommand",
    actorId: moverId,
    command: "move",
  };
  const movement = table.hole(table.answer(move), "movement");
  table.answer(
    move,
    movementFill(movement, {
      distanceFeet: 5,
      provokedOpportunityAttacks: [
        {
          reactorId: fighterId,
          distanceFeet: movementFeet(5),
          ...selection,
        },
      ],
    }),
  );
  const pending = battleFrontierInterruptDecisionForState(table.state());
  const choice = pending?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "opportunityAttack" &&
      candidate.subject.procedureRef === selection.procedureRef,
  );
  if (pending == null || choice?.kind !== "nestedProcedure")
    throw new Error("Expected the Fighter's Opportunity Attack.");
  const roll = table.hole(
    table.decide(
      interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    ),
    "attackRoll",
  );
  return { subject: choice.subject, roll };
}

/** Horde Breaker's or Cleave's second target, after a hit on the first. */
export function followUpTargetFill(
  target: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  followUp: FollowUpAttack,
  targetId: CombatantId,
  selection: ReturnType<typeof attackExecutionSelectionForSubjectForTest>,
  firstTargetId: CombatantId = goblinId,
) {
  return targetFill(target, targetId, [
    attackTargetSpatialFact(fighterId, targetId, selection),
    followUp === "Cleave"
      ? {
          kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
          attackerId: fighterId,
          firstTargetId,
          secondTargetId: targetId,
        }
      : {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(target),
          originalTargetId: firstTargetId,
          secondTargetId: targetId,
        },
  ]);
}

/**
 * The Fighter's Horde Breaker or Cleave attack on `targetId` after a hit on
 * the Goblin, up to its attack roll. `firstHitDuplicateDice` rolls for the
 * Goblin's own Mirror Image, when it has one.
 */
export function followUpAttackRoll(
  table: BattleTable,
  followUp: FollowUpAttack,
  targetId: CombatantId,
  firstHitDuplicateDice?: readonly number[],
) {
  const cleaves = followUp === "Cleave";
  const subject = fighterAttackSubject(
    table.state(),
    cleaves ? "Greataxe" : "Longsword",
  );
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const roll = table.hole(
    table.answer(
      subject,
      attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        fighterId,
        goblinId,
      ),
    ),
    "attackRoll",
  );
  const firstHit = table.hole(
    table.answer(subject, attackRollFill(roll, { total: 15, naturalD20: 14 })),
    "rolledDice",
  );
  const damage =
    firstHitDuplicateDice === undefined
      ? firstHit
      : table.hole(
          table.answer(
            subject,
            damageRollFillWithGroups(firstHit, [firstHitDuplicateDice]),
          ),
          "rolledDice",
        );
  const decision = table.hole(
    table.answer(subject, damageRollFillWithGroups(damage, [[1]])),
    "unitFeatureDecision",
  );
  expect(decision.label).toBe(`Use ${followUp}`);
  const target = table.hole(
    table.answer(subject, unitFeatureDecisionFill(decision, "use")),
    "targetChoice",
  );
  const followUpRoll = table.hole(
    table.answer(
      subject,
      followUpTargetFill(target, followUp, targetId, selection),
    ),
    "attackRoll",
  );
  return { subject, roll: followUpRoll };
}

export const WEAPON_ATTACK_ROUTES = [
  "Attack",
  "Opportunity Attack",
  "Horde Breaker",
  "Cleave",
] as const;

/** The Fighter's attack by `route` on a Wizard, with Mirror Image by default, up to its attack roll. */
export function attackOnWizard(
  route: (typeof WEAPON_ATTACK_ROUTES)[number],
  input: {
    readonly sense?: SpecialSense | undefined;
    readonly wizardSpells?: readonly SpellRecord[];
    readonly defense?: "none";
  } = {},
) {
  const table = battleTable(
    fighterBattle({
      sense: input.sense,
      defenderId: wizardId,
      defense: input.defense ?? "mirrorImage",
      wizardSpells: input.wizardSpells ?? [],
      ...(route === "Horde Breaker" || route === "Cleave"
        ? { followUp: route }
        : {}),
      ...(route === "Opportunity Attack" ? { fighterInitiative: 1 } : {}),
    }),
  );
  return {
    table,
    ...Match.value(route).pipe(
      Match.when("Attack", () => weaponAttackRoll(table, wizardId)),
      Match.when("Opportunity Attack", () =>
        opportunityAttackRoll(table, wizardId),
      ),
      Match.whenOr("Horde Breaker", "Cleave", (followUp) =>
        followUpAttackRoll(table, followUp, wizardId),
      ),
      Match.exhaustive,
    ),
  };
}
