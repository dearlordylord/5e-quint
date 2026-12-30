// A battle played the way a host plays it, one answer at a time, for the hunt
// for Reactions that spoil what they interrupt. With `saved`, the battle is
// saved and loaded at every question and every Reaction window.
import { movementFeet } from "@dnd/shared/types";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  findHole,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyDeclarationFillForTest,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  testLongswordAttack,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  admitBattleRuntimeTransactionOperation,
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  interruptChoiceResponderId,
  type BattleInterruptProcedureChoice,
  type BattleInterruptProcedureSelection,
} from "./battle-state-execution.ts";
import {
  sameBattleSubject,
  type BattleReadyResponse,
} from "./battle-subjects.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { reopenedCast } from "./spell-cast-reactions.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Needs = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;
type Transaction = Parameters<
  typeof settleBattleRuntimeTransaction
>[0]["transaction"];
type Hole<Kind extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: Kind }
>;
type Facts = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>;

/** Everybody the question asks about is near and sees the source of the harm. */
export const damageFacts = (hole: BattleHole): Facts =>
  "damageTakenReactionRequests" in hole
    ? (hole.damageTakenReactionRequests ?? []).map(
        ({ requiresVisibleSource: _asked, ...fact }) => ({
          ...fact,
          reactorCanSeeSource: true,
        }),
      )
    : [];

/** Everybody who could counter the casting is near and sees the caster. */
export const castingFacts = (hole: BattleHole): Facts =>
  "spellCastReactionRequests" in hole &&
  hole.spellCastReactionRequests !== undefined
    ? hole.spellCastReactionRequests.map(
        ({ requiresVisibleCaster: _asked, ...fact }) => ({
          ...fact,
          reactorCanSeeCaster: true,
        }),
      )
    : [];

type Pending = Pick<Needs, "transaction" | "resolution">;

/**
 * Takes what the battle offers now, and what that opens, as far as it needs no
 * more than a walk of 5 feet: every pass, every report of a Ready trigger and
 * every readied step or action. The battle has to accept each of them.
 */
const offersThatFail = (
  { resolution: { session, envelope }, transaction }: Pending,
  path: string,
  reported: ReadonlySet<CombatantId> = new Set(),
): readonly string[] => {
  const { frontier } = envelope;
  const take = (
    what: string,
    operation: BattleRuntimeTransactionOperation,
    reportedNow = reported,
  ): readonly string[] => {
    const result: BattleRuntimeTransactionResult =
      settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
    const taken = `${path} > ${what}`;
    if (result.tag === "defect") return [`${taken}: ${result.issue.tag}`];
    if (result.tag === "invalid")
      return [`${taken}: ${result.resolution.message}`];
    return result.tag === "needsHoles"
      ? offersThatFail(result, taken, reportedNow)
      : [];
  };
  // A trigger is reported over a Reaction window that isn't its own. One that
  // its creature ignored can be reported again, so each is reported once here.
  const reports = discoverBattleActs(session).flatMap(({ subject }) => {
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "reportReadyTrigger" ||
      reported.has(subject.readiedActorId)
    )
      return [];
    const report = { kind: "ordinarySubject", subject, fills: [] } as const;
    return admitBattleRuntimeTransactionOperation({
      transaction,
      operation: report,
    }).tag === "admitted"
      ? take(
          `report ${subject.readiedActorId}'s trigger`,
          report,
          new Set([...reported, subject.readiedActorId]),
        )
      : [];
  });
  if (frontier.kind === "holes") {
    const { replaySubject, holes } = frontier;
    const [asked, another] = holes;
    return asked?.kind === "movement" &&
      another === undefined &&
      replaySubject.tag === "runtimeCommand" &&
      replaySubject.command === "releaseReadiedMovement"
      ? [
          ...reports,
          ...take("step", {
            kind: "ordinarySubject",
            subject: replaySubject,
            fills: [
              movementFill(asked, {
                distanceFeet: 5,
                provokedOpportunityAttacks: [],
              }),
            ],
          }),
        ]
      : reports;
  }
  const { choices, decisionHole } = frontier;
  const passes = [...new Set(choices.map(interruptChoiceResponderId))].flatMap(
    (responderId) =>
      take(`${responderId} passes`, {
        kind: "interruptDecision",
        fill: interruptDecisionFill(decisionHole, {
          kind: "decline",
          responderId,
        }),
      }),
  );
  const releases = choices.flatMap((choice) => {
    if (choice.kind !== "nestedProcedure") return [];
    const { command } = choice.subject;
    if (
      command !== "releaseReadiedMovement" &&
      command !== "releaseReadiedAction"
    )
      return [];
    const responderId = interruptChoiceResponderId(choice);
    return take(`${responderId} takes ${command}`, {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decisionHole, {
        kind: "resolve",
        responderId,
        choice: { kind: command, fills: [] },
      }),
    });
  });
  return [...reports, ...passes, ...releases];
};

type Frontier = Needs["resolution"]["envelope"]["frontier"];
const frontierOf = (
  transaction: NonNullable<Transaction>,
  session: BattleRuntimeSession,
): Frontier => {
  const view = battlePendingTransactionEnvelopeForSession(transaction, session);
  if (view.tag !== "valid" || view.envelope.frontier.kind === "acts")
    throw new Error("The battle doesn't wait for this act.");
  return view.envelope.frontier;
};

export function huntTable(
  initial: BattleRuntimeSession,
  saved: boolean,
  triesEveryOffer = true,
  /** The act that waits for an answer when the table takes the battle over. */
  begun: Transaction = null,
) {
  let session = initial;
  let transaction = begun;
  let frontier = begun === null ? null : frontierOf(begun, initial);
  let moves: readonly {
    readonly moverId: CombatantId;
    readonly feet: number;
  }[] = [];
  const log: string[] = [];

  const choiceName = (choice: BattleInterruptProcedureChoice) =>
    `${interruptChoiceResponderId(choice)}:${
      choice.kind === "reactionModifier"
        ? choice.modifier.kind
        : choice.subject.command
    }`;
  /** What the battle waits for, in one line. */
  const asks = (): string => {
    if (frontier === null) return "nothing";
    if (frontier.kind === "interruptDecision")
      return `${frontier.decisionHole.trigger}? ${[
        ...new Set(frontier.choices.map(choiceName)),
      ].join(" ")}`;
    return frontier.holes.map(({ kind }) => kind).join("+");
  };
  const settle = (operation: BattleRuntimeTransactionOperation) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag === "invalid") throw new Error(result.resolution.message);
    if (result.tag === "defect")
      throw new Error(`Defect: ${JSON.stringify(result.issue)}`);
    if (result.tag === "settled") {
      session = result.session;
      transaction = null;
      frontier = null;
      moves = (result.resolution.movements ?? []).map(
        ({ moverId, movementCostFeet }) => ({
          moverId,
          feet: Number(movementCostFeet),
        }),
      );
    } else {
      session = result.resolution.session;
      transaction = result.transaction;
      frontier = result.resolution.envelope.frontier;
      const failing = triesEveryOffer ? offersThatFail(result, asks()) : [];
      if (failing.length > 0)
        throw new Error(`Offered, but can't be taken:\n${failing.join("\n")}`);
      if (saved)
        ({ session, transaction } = reopenedCast({
          session,
          transaction: result.transaction,
        }));
    }
    log.push(asks());
  };
  /** Why the battle refuses it, or null when it would take it. Nothing changes. */
  const refusal = (operation: BattleRuntimeTransactionOperation) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    return result.tag === "invalid"
      ? result.resolution.message
      : result.tag === "defect"
        ? "defect"
        : null;
  };
  const holes = () => {
    if (frontier?.kind !== "holes")
      throw new Error(`Expected a question, got ${asks()}.`);
    return frontier;
  };
  const hole = <Kind extends BattleHole["kind"]>(kind: Kind) =>
    findHole(holes().holes, kind);
  const answer = (...fills: readonly BattleFill[]) =>
    settle({
      kind: "ordinarySubject",
      subject: holes().replaySubject,
      fills,
    });
  const windowNow = () => {
    if (frontier?.kind !== "interruptDecision")
      throw new Error(`Expected a Reaction window, got ${asks()}.`);
    return frontier;
  };
  const choiceOf = (responderId: CombatantId, command: string) => {
    const choice = windowNow().choices.find(
      (candidate) => choiceName(candidate) === `${responderId}:${command}`,
    );
    if (choice === undefined)
      throw new Error(`No ${command} for ${responderId} in ${asks()}.`);
    return choice;
  };
  const nearFacts = (
    actorId: CombatantId,
    targetId: CombatantId,
    selection: Parameters<typeof attackTargetDistanceSpatialFact>[2],
    more: Facts,
    feet = 5,
  ): BattleFill => ({
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        actorId,
        targetId,
        selection,
        movementFeet(feet),
      ),
      ...more,
    ],
  });
  const selectionFor = (
    choice: BattleInterruptProcedureChoice,
    options: ReactionOptions,
  ): BattleInterruptProcedureSelection => {
    const fills = options.fills?.(choice.initialHoles) ?? [];
    if (choice.kind === "reactionModifier")
      return {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        fills,
      };
    const { subject } = choice;
    if (subject.command === "opportunityAttack")
      return opportunityAttackProcedureSelectionForTest(choice, fills);
    if (subject.command === "releaseReadiedAttack") {
      const { targetId, targetFeet } = options;
      const readied = session.state.readiedResponses.get(subject.reactorId);
      if (targetId === undefined || readied?.response.kind !== "attack")
        throw new Error("Expected a readied attack and its target.");
      const { selection } = readied.response;
      return {
        kind: "releaseReadiedAttack",
        targetId,
        procedureRef: selection.procedureRef,
        fills: [
          nearFacts(subject.reactorId, targetId, selection, [], targetFeet),
          ...fills,
        ],
      };
    }
    if (
      subject.command === "castTriggeredReactionSpell" ||
      subject.command === "releaseReadiedSpell"
    )
      return {
        kind: subject.command,
        procedureRef: subject.procedureRef,
        fills: [
          ...choice.initialHoles.flatMap((asked): readonly BattleFill[] =>
            asked.kind === "targetSpatialFacts"
              ? [
                  {
                    kind: "targetSpatialFacts",
                    holeId: asked.holeId,
                    spatialFacts: castingFacts(asked),
                  },
                ]
              : [],
          ),
          ...fills,
        ],
      };
    return {
      kind: subject.command,
      fills,
    } as BattleInterruptProcedureSelection;
  };
  const decision = (
    responderId: CombatantId,
    command: string,
    options: ReactionOptions = {},
  ): BattleRuntimeTransactionOperation => ({
    kind: "interruptDecision",
    fill: interruptDecisionFill(windowNow().decisionHole, {
      kind: "resolve",
      responderId,
      choice: selectionFor(choiceOf(responderId, command), options),
    }),
  });
  const begin = (subject: BattleSubject, ...fills: readonly BattleFill[]) => {
    const act = discoverBattleActs(session).find((candidate) =>
      sameBattleSubject(candidate.subject, subject),
    );
    // Reactions to a casting are asked about with the act itself.
    const facts = (act?.initialHoles ?? []).flatMap(
      (asked): readonly BattleFill[] =>
        asked.kind === "targetSpatialFacts" &&
        "spellCastReactionRequests" in asked
          ? [
              {
                kind: "targetSpatialFacts",
                holeId: asked.holeId,
                spatialFacts: castingFacts(asked),
              },
            ]
          : [],
    );
    settle({ kind: "ordinarySubject", subject, fills: [...facts, ...fills] });
  };

  const go = (feet: number, ...leaves: readonly CombatantId[]) =>
    answer(
      movementFill(hole("movement"), {
        distanceFeet: feet,
        provokedOpportunityAttacks: leaves.map((reactorId) => ({
          reactorId,
          distanceFeet: movementFeet(5),
        })),
      }),
    );

  return {
    log,
    asks,
    holes,
    hole,
    begin,
    answer,
    refusal,
    session: () => session,
    /** The battle with the act that waits for an answer, as a save keeps it. */
    pending: () => {
      if (transaction === null) throw new Error("Nothing waits for an answer.");
      return { session, transaction };
    },
    state: () => session.state,
    hp: (id: CombatantId) => Number(session.state.combatants.get(id)?.hp),
    creature: (id: CombatantId) => {
      const found = session.state.combatants.get(id);
      if (found === undefined) throw new Error(`No creature ${id}.`);
      return found;
    },
    acts: () => discoverBattleActs(session),
    window: windowNow,
    take: (
      responderId: CombatantId,
      command: string,
      options?: ReactionOptions,
    ) => {
      settle(decision(responderId, command, options));
      // Asked when somebody could answer the damage with a Reaction.
      if (command === "opportunityAttack" && asks() === "targetChoice") {
        const target = hole("targetChoice");
        answer(
          attackTargetFill(
            target,
            responderId,
            target.choices[0] as CombatantId,
            undefined,
            damageFacts(target),
          ),
        );
      }
    },
    pass: (responderId: CombatantId) =>
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(windowNow().decisionHole, {
          kind: "decline",
          responderId,
        }),
      }),
    endTurn: (actorId: CombatantId) =>
      settle({
        kind: "ordinarySubject",
        subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
        fills: [],
      }),
    /** The attack up to the answer to its roll. */
    attack: (
      attackerId: CombatantId,
      weapon: string,
      targetId: CombatantId,
      total: number,
      feet = 5,
    ) => {
      const { origin } =
        session.state.combatants.get(attackerId) ??
        (() => {
          throw new Error("No attacker.");
        })();
      begin(
        origin.kind === "character"
          ? characterAttackSubjectForTest(session.state, attackerId, weapon)
          : statBlockAttackSubjectForTest(
              session.state,
              attackerId,
              weapon,
              "actions",
            ),
      );
      const target = hole("targetChoice");
      answer(
        attackTargetFill(
          target,
          attackerId,
          targetId,
          undefined,
          damageFacts(target),
          movementFeet(feet),
        ),
      );
      answer(
        attackRollFill(hole("attackRoll"), {
          total,
          naturalD20: 9,
          ...rollModeOf(hole("attackRoll")),
        }),
      );
    },
    roll: (total: number, naturalD20 = 9) =>
      answer(
        attackRollFill(hole("attackRoll"), {
          total,
          naturalD20,
          ...rollModeOf(hole("attackRoll")),
        }),
      ),
    damage: (...groups: readonly (readonly number[])[]) =>
      answer(damageRollFillWithGroups(hole("rolledDice"), groups)),
    ordinaryDamage: () =>
      answer(
        attackDamageDispositionFill(hole("attackDamageDisposition"), {
          kind: "ordinaryDamage",
        }),
      ),
    keepsConcentration: (succeeded: boolean) =>
      answer(
        concentrationSavingThrowFill(
          hole("concentrationSavingThrow"),
          succeeded,
        ),
      ),
    /** The saving throw of one creature, or of everybody in an area. */
    save: (
      saved: CombatantId | ReadonlyMap<CombatantId, boolean>,
      succeeded = false,
      areaOriginId?: CombatantId,
    ) => {
      const asked = hole("savingThrowOutcome");
      const outcomes =
        typeof saved === "string" ? new Map([[saved, succeeded]]) : saved;
      const fill = savingThrowOutcomeFill(
        asked,
        [...outcomes].map(([targetId, withstood]) =>
          withstood
            ? { targetId, succeeded: true, naturalD20: 18 }
            : { targetId, succeeded: false, withoutRoll: true },
        ),
      );
      const facts = damageFacts(asked);
      answer({
        ...fill,
        ...(facts.length === 0 ? {} : { spatialFacts: facts }),
        ...(areaOriginId === undefined
          ? {}
          : {
              value: {
                ...fill.value,
                area: {
                  originAnchorId: areaOriginId,
                  affectedTargetIds: [...outcomes.keys()],
                },
              },
            }),
      });
    },
    /** Takes the Ready action with the first response that `wanted` accepts. */
    ready: (
      actorId: CombatantId,
      wanted: (response: BattleReadyResponse) => boolean,
    ) => {
      begin({ tag: "action", actorId, action: "ready" });
      const declaration = hole("readyDeclaration");
      const response = declaration.responseChoices.find(wanted);
      if (response === undefined) throw new Error("No such response.");
      answer(readyDeclarationFillForTest(declaration, "it moves", response));
    },
    /** The creature whose turn it is does what the other one waits for. */
    trigger: (actorId: CombatantId, readiedActorId: CombatantId) =>
      begin({
        tag: "runtimeCommand",
        actorId,
        command: "reportReadyTrigger",
        readiedActorId,
      }),
    spellTarget: (casterId: CombatantId, targetId: CombatantId) => {
      const target = hole("targetChoice");
      const fill = spellTargetFill(target, "", casterId, targetId);
      answer({
        ...fill,
        spatialFacts: [...(fill.spatialFacts ?? []), ...damageFacts(target)],
      });
    },
    /** Casts the spell the battle offers, up to its first own question. */
    cast: (
      spellId: string,
      mode: "cast" | "ready" = "cast",
      trigger?: string,
    ) => {
      const act = discoverBattleActs(session).find(
        (candidate) =>
          (candidate.subject.tag === "actionSpell" ||
            candidate.subject.tag === "bonusActionSpell") &&
          battleActSpellPresentation(candidate)?.invocation.spellId === spellId,
      );
      if (
        act?.subject.tag !== "actionSpell" &&
        act?.subject.tag !== "bonusActionSpell"
      )
        throw new Error(`${spellId} is not offered.`);
      if (mode === "cast") return begin(act.subject);
      const { procedureRef } = act.subject;
      const ready = discoverBattleActs(session).find(
        ({ subject }) =>
          subject.tag === "actionSpell" &&
          subject.procedureRef === procedureRef &&
          subject.mode.tag === "ready" &&
          subject.mode.trigger === trigger,
      );
      if (ready === undefined) throw new Error(`${spellId} can't be readied.`);
      begin(ready.subject);
    },
    /** The spells that the battle offers now. */
    offeredSpells: () =>
      [
        ...new Set(
          discoverBattleActs(session).flatMap((act) => {
            const shown = battleActSpellPresentation(act);
            return shown === undefined ? [] : [shown.invocation.spellId];
          }),
        ),
      ].sort(),
    /** A walk that leaves the reach of each of these creatures. */
    walk: (
      actorId: CombatantId,
      feet: number,
      ...leaves: readonly CombatantId[]
    ) => {
      begin({ tag: "runtimeCommand", actorId, command: "move" });
      go(feet, ...leaves);
    },
    /** The answer to a movement question that is already asked. */
    go,
    /** The movements that the last finished act tells the table of. */
    moves: () => moves,
    feetSpent: (id: CombatantId) =>
      Number(session.state.combatants.get(id)?.movementSpentFeet),
  };
}

type ReactionOptions = {
  readonly targetId?: CombatantId;
  readonly targetFeet?: number;
  readonly fills?: (holes: readonly BattleHole[]) => readonly BattleFill[];
};

const rollModeOf = (hole: Hole<"attackRoll">) =>
  "rollMode" in hole && hole.rollMode !== undefined
    ? { rollMode: hole.rollMode }
    : {};

export type HuntTable = ReturnType<typeof huntTable>;

// Who takes part. Everybody unarmored has Armor Class 10.
export const A = combatantId("A");
export const B = combatantId("B");
export const C = combatantId("C");
export const D = combatantId("D");

type Seed = Parameters<typeof characterSeed>[0];
/** What a character has besides its place in the order and its Hit Points. */
export type Traits = Partial<Seed>;

export const person = (
  id: CombatantId,
  initiative: number,
  hitPoints: number,
  more: Traits = {},
) =>
  characterSeed({
    combatantId: id,
    displayName: String(id),
    currentHp: hitPoints,
    maxHp: hitPoints,
    attack: null,
    ...more,
    initiative,
  });

export const spells = (
  prepared: readonly string[],
  spellLevel: 1 | 2 | 3 = 1,
  cantrips: readonly string[] = [],
  count = 2,
): Traits => ({
  spellcasting: wizardSpellcasting({
    cantrips: cantrips.map((id) => spellRecord(id)),
    preparedSpells: prepared.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count }],
  }),
});

export const longsword: Traits = { attack: testLongswordAttack() };

export const battleOf = (
  saved: boolean,
  ...combatants: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) =>
  huntTable(
    startBattleSessionRight({ battleId: battleId("hunt"), combatants }),
    saved,
  );

/** The slots that the creature has expended. */
export const slotsSpent = (table: HuntTable, id: CombatantId): number => {
  const { origin } = table.creature(id);
  return origin.kind === "character"
    ? (origin.spellcasting?.spellSlots ?? []).reduce(
        (sum, { expended }) => sum + expended,
        0,
      )
    : 0;
};

export const PLAYS = [
  ["played through", false],
  ["saved and loaded at every pause", true],
] as const;
