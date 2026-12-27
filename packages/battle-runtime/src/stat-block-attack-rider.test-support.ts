import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { movementFeet, resourceCount } from "@dnd/shared/types";
import type { Condition, DamageType, MovementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type {
  CreatureAttackRollMechanics,
  StatBlockRecord,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleSnapshotSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  battleId,
  characterSeed,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  readyTriggerDescriptionForTest,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockProcedurePresentationsForStateForTest,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import {
  discoverBattleActCandidates,
  initiativeScore,
  snapshotBattle,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import type { BattleTargetChoiceHole } from "./battle-state-execution.ts";
import {
  statBlockAttackDamageSelectionUsesOnlyComponentNotation,
  type StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";

export const monster = (
  slug: string,
  combatantId: CombatantId,
  initiative: number,
  onlyItsActions = false,
  chosenDamageType?: DamageType,
) => {
  const authored = assertStatBlockForTest(
    statBlockCatalog,
    statBlockId(`stat_block_${slug}`),
  );
  const statBlock = onlyItsActions ? withOnlyItsActions(authored) : authored;
  return {
    combatantId,
    statBlock,
    unitCatalog: unitLibrary,
    initiative: initiativeScore(initiative),
    ammunitionStocks: ammunitionStocksFor(statBlock),
    conditions: [],
    // A Lich can't start without it: its uses depend on the lair.
    inLair: false,
    ...(typeof statBlock.statBlock.size === "string"
      ? {}
      : { size: "medium" as const }),
    ...(chosenDamageType === undefined ? {} : { chosenDamageType }),
  };
};

/** Twenty of each ammunition the monster's attacks use. */
const ammunitionStocksFor = ({ statBlock }: StatBlockRecord) => {
  const kinds = (statBlock.actions ?? []).flatMap((entry) =>
    entry.kind === "executable" &&
    entry.procedure.kind === "attack_roll" &&
    "ammunition" in entry.procedure &&
    entry.procedure.ammunition !== undefined
      ? [entry.procedure.ammunition]
      : [],
  );
  return [...new Set(kinds)].map((ammunition) => ({
    ammunition,
    remaining: resourceCount(20),
  }));
};

/**
 * For a monster whose other sections, or whose saving throw actions (the Iron
 * Golem's Poison Breath), the battle can't start with yet.
 */
const withOnlyItsActions = (statBlock: StatBlockRecord): StatBlockRecord => {
  const {
    bonusActions: _bonusActions,
    legendaryActions: _legendaryActions,
    actions = [],
    ...rest
  } = statBlock.statBlock;
  const [first, ...others] = actions.filter(
    (entry) => entry.kind !== "executable" || entry.procedure.kind !== "save",
  );
  if (first === undefined) throw new Error("Expected an action.");
  return {
    ...statBlock,
    statBlock: { ...rest, actions: [first, ...others] },
  };
};

/**
 * A monster, as `goblinId`, that attacks a Medium fighter or another monster,
 * as `fighterId`, beside any `others`.
 */
export const battleSessionWith = (
  attacker: string,
  options: {
    readonly target?: string;
    readonly initiative?: number;
    readonly others?: readonly ReturnType<typeof monster>[];
    readonly onlyItsActions?: boolean;
    readonly chosenDamageType?: DamageType;
    readonly targetChosenDamageType?: DamageType;
  } = {},
) =>
  startBattleSessionRight({
    battleId: battleId(`battle-attack-rider-${attacker}`),
    combatants: [
      monster(
        attacker,
        goblinId,
        options.initiative ?? 20,
        options.onlyItsActions,
        options.chosenDamageType,
      ),
      options.target === undefined
        ? characterSeed({ initiative: 10, currentHp: 200, maxHp: 200 })
        : monster(
            options.target,
            fighterId,
            10,
            false,
            options.targetChosenDamageType,
          ),
      ...(options.others ?? []),
    ],
  });

export const battleWith = (
  ...input: Parameters<typeof battleSessionWith>
): BattleState => battleSessionWith(...input).state;

/** The battle read back from its save, once `edit` changed what that holds. */
export const readBack = (
  session: BattleRuntimeSession,
  state: BattleState,
  edit?: (saved: BattleState) => void,
): Result.Result<BattleState, string> => {
  const saved = structuredClone(
    Result.getOrThrow(
      retainBattleRuntimeContinuation(
        battleRuntimeSessionWithState(session, state),
        null,
      ),
    ),
  );
  for (const retained of saved.sessions) edit?.(retained.state);
  return Result.map(
    restoreBattleRuntimeContinuation(saved),
    (restored) => restored.session.state,
  );
};

/** What the hits of the monster's attacks do, as its battle stores them. */
export const monsterHitEffects = (
  state: BattleState,
): readonly CreatureAttackRollMechanics["onHit"][number][] => {
  const origin = state.combatants.get(goblinId)?.origin;
  if (origin?.kind !== "statBlock") throw new Error("Expected the monster.");
  return origin.execution.procedureBindings.flatMap(({ procedure }) =>
    procedure.kind === "attack" ? [...procedure.attack.onHit] : [],
  );
};

/** The monster's attack subject, with the notation of each damage component. */
export const attackSubject = (
  state: BattleState,
  attackName: string,
  notation: StatBlockDamageComponentNotation = "static",
  attackerId: CombatantId = goblinId,
) =>
  ({
    tag: "action",
    actorId: attackerId,
    action: "attack",
    ...attackSelection(state, attackName, notation, attackerId),
  }) as const satisfies BattleSubject;

const attackSelection = (
  state: BattleState,
  attackName: string,
  notation: StatBlockDamageComponentNotation,
  attackerId: CombatantId = goblinId,
) => {
  const names = new Map(
    statBlockProcedurePresentationsForStateForTest(state, attackerId).flatMap(
      (presentation) =>
        "name" in presentation
          ? [[presentation.procedureRef, presentation.name] as const]
          : [],
    ),
  );
  const selection = attackActionOptionsForActor(state, attackerId)
    .flatMap((option) =>
      option.kind === "statBlockAttack" &&
      names.get(option.procedureRef) === attackName
        ? [attackExecutionSelectionForOption(option)]
        : [],
    )
    .find(({ statBlockDamageSelection }) =>
      statBlockAttackDamageSelectionUsesOnlyComponentNotation(
        statBlockDamageSelection,
        notation,
      ),
    );
  if (selection === undefined) throw new Error(`Expected ${attackName}.`);
  return selection;
};

/** The hole that asks the monster's attack for its target. */
export const attackTargetHole = (state: BattleState, attackName: string) =>
  requireHole(
    resolveBattleSubject({
      state,
      subject: attackSubject(state, attackName),
      fills: [],
    }),
    "targetChoice",
  );

export type TargetFact = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>[number];

export const HIT = { total: 25, naturalD20: 15 } as const;
export const CRITICAL_HIT = { total: 30, naturalD20: 20 } as const;
export const HIT_WITH_ADVANTAGE = { ...HIT, rollMode: "advantage" } as const;
export const MISS = { total: 2, naturalD20: 1 } as const;
type TestAttackRoll = Parameters<typeof attackRollFill>[1];

/** The attack at the fighter's place, up to and with its attack roll. */
export const rolledAttack = (input: {
  readonly state: BattleState;
  readonly attackName: string;
  /** `goblinId`'s monster, unless another one attacks. */
  readonly attackerId?: CombatantId;
  readonly targetId?: CombatantId;
  readonly facts?: readonly TargetFact[];
  readonly notation?: StatBlockDamageComponentNotation;
  readonly roll?: TestAttackRoll;
  /** How far apart the table says the two are, 5 feet when omitted. */
  readonly distanceFeet?: MovementFeet;
}) => {
  const { state, attackerId = goblinId } = input;
  const subject = attackSubject(
    state,
    input.attackName,
    input.notation ?? "rolled",
    attackerId,
  );
  const target = attackTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    attackerId,
    input.targetId ?? fighterId,
    undefined,
    input.facts ?? [],
    input.distanceFeet,
  );
  const roll = attackRollFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [target] }),
      "attackRoll",
    ),
    input.roll ?? HIT,
  );
  const fills = [target, roll];
  return {
    subject,
    fills,
    result: resolveBattleSubject({ state, subject, fills }),
  };
};

/** The battle after the attack with its printed damage. */
export const battleAfterAttack = (
  input: Omit<Parameters<typeof rolledAttack>[0], "notation">,
): BattleState =>
  requireResolved(rolledAttack({ ...input, notation: "static" }).result).state;

/** The battle once the monster has taken its Multiattack action. */
export const afterMultiattack = (state: BattleState): BattleState => {
  const multiattack = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  );
  if (multiattack === undefined) throw new Error("Expected Multiattack.");
  return requireResolved(
    resolveBattleSubject({ state, subject: multiattack.subject, fills: [] }),
  ).state;
};

export const combatantHasCondition = (
  state: BattleState,
  condition: Condition,
  combatantId: CombatantId = fighterId,
) =>
  snapshotBattle(state)
    .combatants.find((combatant) => combatant.combatantId === combatantId)
    ?.conditions.some((candidate) => candidate === condition) ?? false;

export const hpLost = (before: BattleState, after: BattleState) =>
  Number(before.combatants.get(fighterId)?.hp) -
  Number(after.combatants.get(fighterId)?.hp);

/** The battle with the fighter immune to the condition for a while. */
export const withImmunityTo = (
  state: BattleState,
  attackName: string,
  condition: Condition,
) =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: fighterId,
    effect: {
      kind: "conditionImmunity",
      condition,
      sourceProcedureRef: attackSubject(state, attackName).procedureRef,
      sourceCombatantId: fighterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });

/** The battle with the fighter concentrating on something. */
export const concentrating = (
  state: BattleState,
  attackName: string,
): BattleState => {
  const target = state.combatants.get(fighterId);
  if (target === undefined) throw new Error("Expected the target.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...target,
      concentration: {
        sourceProcedureRef: attackSubject(state, attackName).procedureRef,
        effectKind: "spellEffect",
      },
    }),
  };
};

/** Whether the fighter still concentrates. */
export const concentrates = (state: BattleState) =>
  state.combatants.get(fighterId)?.concentration !== null;

/** The battle's snapshot, encoded and read back. */
export const snapshotRoundTrip = (state: BattleState) =>
  Result.getOrThrow(
    Schema.decodeUnknownResult(BattleSnapshotSchema)(
      Schema.encodeSync(BattleSnapshotSchema)(snapshotBattle(state)),
    ),
  );

/** Refuses a hole field that the schema doesn't know, as the MCP server does. */
const encodedEnvelope = Schema.encodeSync(
  BattleCheckpointFrontierEnvelopeSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

/**
 * What a battle asks for next, encoded with its checkpoint and read back. This
 * checks that each effect a hole names is one the checkpoint holds, of the kind
 * the hole comes from.
 */
export const pendingHolesRoundTrip = (pending: BattleResolutionResult) => {
  const { frontier, snapshot } = requireNeedsHoles(pending);
  if (frontier.kind !== "holes") throw new Error("Expected pending holes.");
  const encoded = encodedEnvelope({
    checkpoint: snapshot,
    frontier: { ...frontier, continuation: { kind: "ordinaryReplay" } },
  });
  const decoded = Schema.decodeUnknownSync(
    BattleCheckpointFrontierEnvelopeSchema,
  )(encoded);
  return decoded.frontier.kind === "holes" ? decoded.frontier.holes : [];
};

/** The acts a battle offers, encoded with its checkpoint and read back. */
export const offeredActsRoundTrip = (state: BattleState) => {
  const { frontier } = Schema.decodeUnknownSync(
    BattleCheckpointFrontierEnvelopeSchema,
  )(encodedEnvelope(battleCheckpointFrontierEnvelope(state)));
  return frontier.kind === "acts" ? frontier.acts : [];
};

/** The fighter's move out of the monster's reach, with the attack it risks. */
export const provokingMove = (
  state: BattleState,
  attackName: string,
  notation: StatBlockDamageComponentNotation = "static",
): ReturnType<typeof resolveBattleSubject> => {
  const subject = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  } as const satisfies BattleSubject;
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      movementFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "movement",
        ),
        {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: goblinId,
              distanceFeet: movementFeet(5),
              ...attackSelection(state, attackName, notation),
            },
          ],
        },
      ),
    ],
  });
};

/** The fill that answers what an attack asks for after its attack roll. */
type AnswerToAttack = (asked: BattleResolutionResult) => BattleFill;

/** The battle after the monster's Opportunity Attack on the leaving fighter. */
export const battleAfterOpportunityAttack = (
  state: BattleState,
  attackName: string,
  roll: TestAttackRoll = HIT,
): BattleState =>
  requireResolved(rolledOpportunityAttack({ state, attackName, roll })).state;

/**
 * The monster's Opportunity Attack on the leaving fighter, up to and with its
 * attack roll, its `damageRoll` or its target's `savingThrow`. An attack that
 * moves its target asks for `facts` first.
 */
export const rolledOpportunityAttack = ({
  state,
  attackName,
  roll = HIT,
  facts = [],
  damageRoll,
  savingThrow,
}: {
  readonly state: BattleState;
  readonly attackName: string;
  readonly roll?: TestAttackRoll;
  /** The facts, or what the table answers to the attack's target question. */
  readonly facts?:
    | readonly TargetFact[]
    | ((question: BattleTargetChoiceHole) => readonly TargetFact[]);
  readonly damageRoll?: AnswerToAttack;
  readonly savingThrow?: AnswerToAttack;
}): ReturnType<typeof resolveBattleInterrupt> => {
  const notation = damageRoll === undefined ? "static" : "rolled";
  const selection = attackSelection(state, attackName, notation);
  const provoked = provokingMove(state, attackName, notation);
  if (provoked.tag !== "needsHoles") throw new Error("Expected the Reaction.");
  const pending = battleFrontierInterruptDecisionForState(provoked.state);
  if (pending === null) throw new Error("Expected the Reaction's decision.");
  const taken = (fills: readonly BattleFill[]) =>
    resolveBattleInterrupt({
      state: provoked.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: { kind: "opportunityAttack", selection, fills },
      }),
    });
  const asked = taken([]);
  const answered = (question: BattleTargetChoiceHole) =>
    attackTargetFill(
      question,
      goblinId,
      fighterId,
      undefined,
      typeof facts === "function" ? facts(question) : facts,
    );
  const target =
    asked.tag === "needsHoles" &&
    battleResolutionHolesForTest(asked).some(
      ({ kind }) => kind === "targetChoice",
    )
      ? [answered(requireHole(asked, "targetChoice"))]
      : [];
  const rolled = [
    ...target,
    attackRollFill(requireHole(taken(target), "attackRoll"), roll),
  ];
  const answer = damageRoll ?? savingThrow;
  return taken(
    answer === undefined ? rolled : [...rolled, answer(taken(rolled))],
  );
};

/** The battle after the monster's readied attack, on the fighter's turn. */
export const battleAfterReadiedAttack = (
  start: BattleState,
  attackName: string,
  facts: readonly TargetFact[] = [],
  roll: TestAttackRoll = HIT,
): BattleState =>
  requireResolved(
    rolledReadiedAttack(start, attackName, facts, undefined, roll),
  ).state;

/**
 * The monster's readied attack, up to and with its attack roll or its target's
 * `savingThrow`.
 */
export const rolledReadiedAttack = (
  start: BattleState,
  attackName: string,
  facts: readonly TargetFact[] = [],
  savingThrow?: AnswerToAttack,
  roll: TestAttackRoll = HIT,
): ReturnType<typeof resolveBattleInterrupt> => {
  const selection = attackSelection(start, attackName, "static");
  const state: BattleState = {
    ...start,
    readiedResponses: new Map(start.readiedResponses).set(goblinId, {
      trigger: readyTriggerDescriptionForTest("the fighter moves"),
      response: { kind: "attack", selection },
      expiresAt: { kind: "startOfTurn", combatantId: goblinId },
    }),
  };
  const triggered = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "reportReadyTrigger",
      readiedActorId: goblinId,
    },
    fills: [],
  });
  if (triggered.tag !== "needsHoles") throw new Error("Expected the trigger.");
  const pending = battleFrontierInterruptDecisionForState(triggered.state);
  if (pending === null) throw new Error("Expected the release decision.");
  const released = (fills: readonly BattleFill[]) =>
    resolveBattleInterrupt({
      state: triggered.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId: fighterId,
          procedureRef: selection.procedureRef,
          fills,
        },
      }),
    });
  const target = attackTargetFill(
    requireHole(released([]), "targetChoice"),
    goblinId,
    fighterId,
    undefined,
    facts,
  );
  const rolled = [
    target,
    attackRollFill(requireHole(released([target]), "attackRoll"), roll),
  ];
  return released(
    savingThrow === undefined
      ? rolled
      : [...rolled, savingThrow(released(rolled))],
  );
};
