import type { BattleSubject } from "../battle-subjects.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { optionalProperty } from "../optional-property.ts";
import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  damageAmount as toDamageAmount,
  type DamageAmount,
} from "@dnd/shared/types";

import type {
  BattleDamageRelationshipDecisionFill,
  BattleDamageRelationshipDecisionFacts,
  BattleDamageRelationshipDecision,
  BattleDamageRelationshipDecisionHole,
  BattleDamageRelationshipDecisions,
  BattleDamageRelationshipQuestionFacts,
  BattleAttackDamageDisposition,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleState,
  BattleTargetSpatialFact,
  BattleTemporaryHitPointChoiceHole,
  BattleTemporaryHitPointChoiceFill,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  enemyZeroHitPointTemporaryHitPointsProcedures,
  enemyZeroHitPointTemporaryHitPointsAwards,
  enemyZeroHitPointTemporaryHitPointsTriggerApplies,
} from "./enemy-zero-hit-point-temporary-hit-points.ts";
import { damageRelationshipQuestionId } from "./damage-relationship-question-id.ts";
import {
  applyHpDamage,
  prepareBattleHitPointDamage,
  finishBattleHitPointDamage,
  type BattleHitPointDamageApplication,
  type PreparedBattleHitPointDamage,
  damageReducesTargetToZeroHitPoints,
} from "./damage-apply.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";

export type DamageRelationshipDecisionParseResult =
  | {
      readonly tag: "ok";
      readonly decisionsByRelationshipHole: DamageRelationshipDecisionsByHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

type DamageRelationshipFillCheck<Decisions> =
  | {
      readonly tag: "ok";
      readonly decisions: Decisions | undefined;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [
        (
          | BattleDamageRelationshipDecisionHole
          | BattleTemporaryHitPointChoiceHole
        ),
        ...(
          | BattleDamageRelationshipDecisionHole
          | BattleTemporaryHitPointChoiceHole
        )[],
      ];
    }
  | { readonly tag: "invalid"; readonly message: string };

export type DamageRelationshipDecisionFillCheck =
  | Exclude<
      DamageRelationshipFillCheck<BattleDamageRelationshipDecisions>,
      { readonly tag: "ok" }
    >
  | {
      readonly tag: "ok";
      readonly decisions: BattleDamageRelationshipDecisions | undefined;
      readonly state: BattleState;
    };
type DamageRelationshipDecisionFacts = readonly [
  BattleDamageRelationshipDecisionFacts,
  ...BattleDamageRelationshipDecisionFacts[],
];

type DamageRelationshipApplication = {
  readonly targetId: CombatantId;
  readonly damageAmount: DamageAmount;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
};

export class DamageRelationshipDecisionsByHole {
  readonly #fills: ReadonlyMap<
    BattleHoleId,
    BattleDamageRelationshipDecisionFill
  >;

  readonly #receipts: ReadonlyMap<
    BattleHoleId,
    BattleTemporaryHitPointChoiceFill
  >;

  private constructor(
    fills: ReadonlyMap<BattleHoleId, BattleDamageRelationshipDecisionFill>,
    receipts: ReadonlyMap<BattleHoleId, BattleTemporaryHitPointChoiceFill>,
  ) {
    this.#fills = fills;
    this.#receipts = receipts;
  }

  static parse(input: {
    readonly fills: readonly BattleFill[];
    readonly damageEventHoleIds: ReadonlySet<BattleHoleId>;
    readonly owner:
      | "an Attack"
      | "a Spell"
      | "a chained Spell"
      | "a damage feature";
  }): DamageRelationshipDecisionParseResult {
    const fills = new Map<BattleHoleId, BattleDamageRelationshipDecisionFill>();
    const receipts = new Map<BattleHoleId, BattleTemporaryHitPointChoiceFill>();
    for (const fill of input.fills) {
      if (isEnemyZeroHitPointTemporaryHitPointChoice(fill)) {
        if (
          receipts.has(fill.holeId) ||
          ![...input.damageEventHoleIds].some((event) =>
            String(fill.holeId).startsWith(receiptEventPrefix(event)),
          )
        ) {
          return {
            tag: "invalid",
            message:
              "Blessing receipts must uniquely match an admitted damage event.",
          };
        }
        receipts.set(fill.holeId, fill);
        continue;
      }
      if (fill.kind !== "damageRelationshipDecisions") {
        continue;
      }
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        ![...input.damageEventHoleIds].some(
          (damageEventHoleId) =>
            relationshipHoleId(damageEventHoleId) === fill.holeId ||
            String(fill.holeId).startsWith(
              `${relationshipHoleId(damageEventHoleId)}:`,
            ),
        ) ||
        fills.has(fill.holeId)
      ) {
        return {
          tag: "invalid",
          message: `Damage relationship decisions must uniquely match ${input.owner} relationship hole.`,
        };
      }
      /* v8 ignore stop -- @preserve */
      fills.set(fill.holeId, fill);
    }
    return {
      tag: "ok",
      decisionsByRelationshipHole: new DamageRelationshipDecisionsByHole(
        fills,
        receipts,
      ),
    };
  }

  check(
    damageEventHoleId: BattleHoleId,
    hole: BattleDamageRelationshipDecisionHole | null,
    expectedHoleId = relationshipHoleId(damageEventHoleId),
  ): DamageRelationshipFillCheck<DamageRelationshipDecisionFacts> {
    if (hole === null) {
      return !this.#fills.has(expectedHoleId)
        ? { tag: "ok", decisions: undefined }
        : {
            tag: "invalid",
            message:
              "Damage relationship decisions require an emitted relationship hole.",
          };
    }
    const fill = this.#fills.get(hole.holeId);
    if (fill === undefined) {
      return { tag: "needsHoles", holes: [hole] };
    }
    const decisions = resolveDecisionAnswers(fill.answers, hole.questions);
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (decisions === null) {
      return {
        tag: "invalid",
        message:
          "Damage relationship decisions must answer every emitted question exactly once.",
      };
    }
    /* v8 ignore stop -- @preserve */
    return { tag: "ok", decisions };
  }

  receivedFills(): readonly BattleFill[] {
    return [...this.#fills.values(), ...this.#receipts.values()];
  }

  relationshipFills(
    damageEventHoleId: BattleHoleId,
  ): readonly BattleDamageRelationshipDecisionFill[] {
    const key = relationshipHoleId(damageEventHoleId);
    return [...this.#fills.values()].filter(
      (fill) =>
        fill.holeId === key || String(fill.holeId).startsWith(`${key}:`),
    );
  }

  receiptFills(
    damageEventHoleId: BattleHoleId,
  ): readonly BattleTemporaryHitPointChoiceFill[] {
    return [...this.#receipts.values()].filter((fill) =>
      String(fill.holeId).startsWith(receiptEventPrefix(damageEventHoleId)),
    );
  }

  unexpectedFillForAbsentEvent(damageEventHoleId: BattleHoleId): string | null {
    return this.relationshipFills(damageEventHoleId).length > 0 ||
      this.receiptFills(damageEventHoleId).length > 0
      ? "Damage relationship decisions require an emitted relationship hole."
      : null;
  }
}

export function damageRelationshipDecisionHole(input: {
  readonly state: BattleState;
  readonly damageEventHoleId: BattleHoleId;
  readonly damageSourceId: CombatantId;
  readonly targets: readonly DamageRelationshipApplication[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
}): BattleDamageRelationshipDecisionHole | null {
  const projectedTargets = new Map<CombatantId, BattleCreatureState>();
  const zeroHitPointTransitionTargets = new Set<CombatantId>();
  for (const application of input.targets) {
    const priorTarget =
      projectedTargets.get(application.targetId) ??
      input.state.combatants.get(application.targetId);
    if (priorTarget === undefined) {
      continue;
    }
    const damagedTarget = applyHpDamage(priorTarget, application.damageAmount, {
      deathFailuresAtZeroHp: 1,
      ...optionalProperty("damageDisposition", application.damageDisposition),
    });
    if (
      damageReducesTargetToZeroHitPoints({
        target: priorTarget,
        damageAmount: application.damageAmount,
        damageDisposition: application.damageDisposition,
      })
    ) {
      zeroHitPointTransitionTargets.add(application.targetId);
    }
    projectedTargets.set(application.targetId, damagedTarget);
  }
  const targetIds = [...new Set(input.targets.map(({ targetId }) => targetId))];
  const questions = targetIds.flatMap((targetId) =>
    damageRelationshipQuestions({
      ...input,
      targetId,
      targetTransitionsToZero: zeroHitPointTransitionTargets.has(targetId),
    }),
  );
  const questionsWithIds = questions.map((question) => ({
    ...question,
    questionId:
      question.kind === "targetDamagedByCasterOrAlly"
        ? damageRelationshipQuestionId([
            question.kind,
            input.damageSourceId,
            question.targetId,
            question.effectSourceId,
          ])
        : damageRelationshipQuestionId([
            question.kind,
            question.beneficiaryId,
            question.targetId,
            question.procedureRef,
          ]),
  }));
  const first = questionsWithIds[0];
  if (first === undefined) {
    return null;
  }
  const key = relationshipHoleKey(input.damageEventHoleId);
  return {
    kind: "damageRelationshipDecisions",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Damage event relationships",
    damageEventHoleId: input.damageEventHoleId,
    damageSourceId: input.damageSourceId,
    questions: [first, ...questionsWithIds.slice(1)],
  };
}

export type DamageRelationshipApplicationResolution =
  | Exclude<DamageRelationshipDecisionFillCheck, { readonly tag: "ok" }>
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly decisions: BattleDamageRelationshipDecisions | undefined;
      readonly consumedFills: readonly BattleFill[];
    };

export function isDamageRelationshipAnswer(fill: BattleFill): boolean {
  return (
    fill.kind === "damageRelationshipDecisions" ||
    isEnemyZeroHitPointTemporaryHitPointChoice(fill)
  );
}

export function damageRelationshipFillBelongsToEvent(
  fill: { readonly kind: string; readonly holeId: BattleHoleId },
  event: BattleHoleId,
): boolean {
  return (
    (fill.kind === "damageRelationshipDecisions" &&
      (fill.holeId === relationshipHoleId(event) ||
        String(fill.holeId).startsWith(`${relationshipHoleId(event)}:`))) ||
    (fill.kind === "temporaryHitPointChoice" &&
      String(fill.holeId).startsWith(receiptEventPrefix(event)))
  );
}

type DamageRelationshipApplicationInput = {
  readonly application: BattleHitPointDamageApplication;
  readonly damageEventHoleId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly scope?: {
    readonly kind: "targets";
    readonly targetIds: readonly CombatantId[];
  };
};

type ReceiptAdmission =
  | Exclude<DamageRelationshipDecisionFillCheck, { readonly tag: "ok" }>
  | {
      readonly tag: "ok";
      readonly decisions: BattleDamageRelationshipDecisions | undefined;
    };

function parseDamageOccurrenceAnswers(
  input: DamageRelationshipApplicationInput,
) {
  const { application, damageEventHoleId } = input;
  const targetId = application.target.combatantId;
  const targetIds = input.scope?.targetIds ?? [targetId];
  const eventFills = input.fills.filter((fill) =>
    damageRelationshipFillBelongsToEvent(fill, damageEventHoleId),
  );
  const keyForTarget = (id: CombatantId) =>
    input.scope === undefined
      ? relationshipHoleId(damageEventHoleId)
      : holeId(
          `${relationshipHoleId(damageEventHoleId)}:${JSON.stringify(id)}`,
        );
  if (
    eventFills.some((fill) =>
      fill.kind === "damageRelationshipDecisions"
        ? !targetIds.some((id) => fill.holeId === keyForTarget(id))
        : !targetIds.some((id) =>
            String(fill.holeId).startsWith(
              receiptTargetPrefix(damageEventHoleId, id),
            ),
          ),
    )
  )
    return {
      tag: "invalid",
      message:
        "Damage relationship and receipt addresses must match the actual damage occurrence targets.",
    } as const;
  const key = keyForTarget(targetId);
  const fills = eventFills.filter((fill) =>
    fill.kind === "damageRelationshipDecisions"
      ? fill.holeId === key
      : String(fill.holeId).startsWith(
          receiptTargetPrefix(damageEventHoleId, targetId),
        ),
  );
  const parsed = DamageRelationshipDecisionsByHole.parse({
    fills,
    damageEventHoleIds: new Set([damageEventHoleId]),
    owner: "a damage feature",
  });
  return parsed.tag === "ok" ? { ...parsed, key, fills } : parsed;
}

function currentDamageOccurrenceRelationshipHole(
  application: BattleHitPointDamageApplication,
  damageEventHoleId: BattleHoleId,
  key: BattleHoleId,
  damageSourceId: CombatantId,
) {
  const targets =
    application.damageAmount > 0
      ? [
          {
            targetId: application.target.combatantId,
            damageAmount: toDamageAmount(application.damageAmount),
            damageDisposition: application.damageDisposition,
          },
        ]
      : [];
  const discovered = damageRelationshipDecisionHole({
    state: application.state,
    damageEventHoleId,
    damageSourceId,
    targets,
    spatialFacts: application.spatialFacts ?? [],
  });
  return discovered === null
    ? null
    : {
        ...discovered,
        holeId: key,
        holeInstanceKey: holeInstanceKey(String(key)),
      };
}

function resolveUnattributedDamage(
  application: BattleHitPointDamageApplication,
  fills: readonly BattleFill[],
): DamageRelationshipApplicationResolution {
  if (fills.length > 0)
    return {
      tag: "invalid",
      message: "Damage relationships require an attributed damage source.",
    };
  return {
    tag: "ok",
    state: finishBattleHitPointDamage(
      prepareBattleHitPointDamage(application),
      undefined,
    ),
    decisions: undefined,
    consumedFills: [],
  };
}

function admittedNonAwardRelationships(
  facts: readonly BattleDamageRelationshipDecisionFacts[],
): BattleDamageRelationshipDecision[] {
  const admitted: BattleDamageRelationshipDecision[] = [];
  for (const decision of facts) {
    if (decision.kind === "targetDamagedByCasterOrAlly")
      admitted.push(decision);
    else if (!decision.targetIsEnemy)
      admitted.push({ ...decision, targetIsEnemy: false });
  }
  return admitted;
}

function hasUnansweredReceipt(
  fills: readonly BattleFill[],
  answered: ReadonlySet<BattleHoleId>,
): boolean {
  return fills.some(
    (fill) =>
      fill.kind === "temporaryHitPointChoice" && !answered.has(fill.holeId),
  );
}

type TemporaryHitPointAward = ReturnType<
  typeof enemyZeroHitPointTemporaryHitPointsAwards
>[number];

function temporaryHitPointReceiptHole(input: {
  readonly event: BattleHoleId;
  readonly targetId: CombatantId;
  readonly award: TemporaryHitPointAward;
  readonly beneficiary: BattleCreatureState;
}): BattleTemporaryHitPointChoiceHole {
  const { event, targetId, award, beneficiary } = input;
  const key =
    receiptTargetPrefix(event, targetId) +
    JSON.stringify([award.beneficiaryId, award.procedureRef]);
  return {
    kind: "temporaryHitPointChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Choose which Temporary Hit Points to keep",
    sourceCombatantId: award.beneficiaryId,
    sourceProcedureRef: award.procedureRef,
    recipientId: award.beneficiaryId,
    existingTemporaryHitPoints: beneficiary.tempHp,
    grantedTemporaryHitPoints: award.temporaryHitPoints,
  };
}

function admitTemporaryHitPointReceipt(
  input: Parameters<typeof temporaryHitPointReceiptHole>[0] & {
    readonly fills: readonly BattleFill[];
    readonly answered: ReadonlySet<BattleHoleId>;
  },
):
  | Exclude<ReceiptAdmission, { readonly tag: "ok" }>
  | {
      readonly tag: "ok";
      readonly choice: BattleTemporaryHitPointChoiceFill["value"];
      readonly consumed: readonly BattleHoleId[];
    } {
  if (input.beneficiary.tempHp <= 0)
    return { tag: "ok", choice: "replaceWithGranted", consumed: [] };
  const hole = temporaryHitPointReceiptHole(input);
  const fill = input.fills.find(
    (fill) =>
      fill.kind === "temporaryHitPointChoice" && fill.holeId === hole.holeId,
  );
  if (fill?.kind === "temporaryHitPointChoice")
    return { tag: "ok", choice: fill.value, consumed: [fill.holeId] };
  if (hasUnansweredReceipt(input.fills, input.answered))
    return {
      tag: "invalid",
      message:
        "Blessing receipt must match the emitted recipient and procedure.",
    };
  return { tag: "needsHoles", holes: [hole] };
}

function preparedTemporaryHitPointAwards(
  prepared: PreparedBattleHitPointDamage,
  damageSourceId: CombatantId,
  facts: readonly BattleDamageRelationshipDecisionFacts[],
) {
  const { application } = prepared;
  return enemyZeroHitPointTemporaryHitPointsAwards({
    state: prepared.state,
    damageSourceId,
    targetId: application.target.combatantId,
    targetReducedToZeroHitPoints: damageReducesTargetToZeroHitPoints({
      target: application.target,
      damageAmount: application.damageAmount,
      damageDisposition: application.damageDisposition,
    }),
    spatialFacts: application.spatialFacts ?? [],
    relationshipDecisions: facts,
  });
}

function admitPreparedDamageReceipts(input: {
  readonly prepared: PreparedBattleHitPointDamage;
  readonly event: BattleHoleId;
  readonly damageSourceId: CombatantId;
  readonly facts: readonly BattleDamageRelationshipDecisionFacts[];
  readonly fills: readonly BattleFill[];
}): ReceiptAdmission {
  const { prepared, event, damageSourceId, facts, fills } = input;
  const admitted = admittedNonAwardRelationships(facts);
  const answered = new Set<BattleHoleId>();
  const targetId = prepared.application.target.combatantId;
  for (const award of preparedTemporaryHitPointAwards(
    prepared,
    damageSourceId,
    facts,
  )) {
    const beneficiary = prepared.state.combatants.get(award.beneficiaryId);
    if (beneficiary === undefined) continue;
    const receipt = admitTemporaryHitPointReceipt({
      event,
      targetId,
      award,
      beneficiary,
      fills,
      answered,
    });
    if (receipt.tag !== "ok") return receipt;
    for (const id of receipt.consumed) answered.add(id);
    admitted.push({
      kind: "enemyZeroHitPointTemporaryHitPoints",
      targetId,
      beneficiaryId: award.beneficiaryId,
      procedureRef: award.procedureRef,
      targetIsEnemy: true,
      temporaryHitPointReceipt: { tag: "settled", choice: receipt.choice },
    });
  }
  if (hasUnansweredReceipt(fills, answered))
    return {
      tag: "invalid",
      message: "Blessing receipt requires its emitted award.",
    };
  const first = admitted[0];
  return {
    tag: "ok",
    decisions: first === undefined ? undefined : [first, ...admitted.slice(1)],
  };
}

export function resolveDamageRelationshipApplication(
  input: DamageRelationshipApplicationInput,
): DamageRelationshipApplicationResolution {
  const { application, damageEventHoleId } = input;
  const parsed = parseDamageOccurrenceAnswers(input);
  if (parsed.tag !== "ok") return parsed;
  const damageSourceId = application.damageSourceId;
  if (damageSourceId === undefined)
    return resolveUnattributedDamage(application, parsed.fills);
  const relationship = parsed.decisionsByRelationshipHole.check(
    damageEventHoleId,
    currentDamageOccurrenceRelationshipHole(
      application,
      damageEventHoleId,
      parsed.key,
      damageSourceId,
    ),
    parsed.key,
  );
  if (relationship.tag !== "ok") return relationship;
  const { relationshipDecisions: _priorDecisions, ...readyApplication } =
    application;
  const prepared = prepareBattleHitPointDamage({
    ...readyApplication,
    ...optionalProperty("relationshipDecisions", relationship.decisions),
  });
  const receipt = admitPreparedDamageReceipts({
    prepared,
    event: damageEventHoleId,
    damageSourceId,
    facts: relationship.decisions ?? [],
    fills: parsed.fills,
  });
  if (receipt.tag !== "ok") return receipt;
  return {
    tag: "ok",
    state: finishBattleHitPointDamage(prepared, receipt.decisions),
    decisions: receipt.decisions,
    consumedFills: parsed.fills,
  };
}

type PendingDamageRelationshipHoles = Extract<
  DamageRelationshipApplicationResolution,
  { readonly tag: "needsHoles" }
>["holes"];

type PendingDamageRelationshipResult =
  | ReturnType<typeof invalidResult>
  | ReturnType<
      typeof needsHolesResult<PendingDamageRelationshipHoles, BattleSubject>
    >;

export function pendingDamageRelationshipResult(
  pending: Exclude<
    DamageRelationshipApplicationResolution,
    { readonly tag: "ok" }
  >,
  input: {
    readonly errorState: BattleState;
    readonly awaitState: BattleState;
    readonly subject: BattleSubject;
  },
): PendingDamageRelationshipResult {
  return pending.tag === "invalid"
    ? invalidResult(input.errorState, "invalidFill", pending.message)
    : needsHolesResult(input.awaitState, input.subject, pending.holes);
}

export function resolveDamageRelationshipSequence<Item>(input: {
  readonly state: BattleState;
  readonly items: readonly Item[];
  readonly application: (
    state: BattleState,
    item: Item,
    index: number,
  ) => BattleHitPointDamageApplication | undefined;
  readonly damageEventHoleId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly scope: DamageRelationshipApplicationInput["scope"];
}): DamageRelationshipApplicationResolution {
  let state = input.state;
  const consumed = new Set<BattleHoleId>();
  for (const [index, item] of input.items.entries()) {
    const application = input.application(state, item, index);
    if (application === undefined) continue;
    const resolved = resolveDamageRelationshipApplication({
      application,
      damageEventHoleId: input.damageEventHoleId,
      fills: input.fills,
      ...optionalProperty("scope", input.scope),
    });
    if (resolved.tag !== "ok") return resolved;
    resolved.consumedFills.forEach((fill) => {
      consumed.add(fill.holeId);
    });
    state = resolved.state;
  }
  if (
    input.fills.some(
      (fill) =>
        damageRelationshipFillBelongsToEvent(fill, input.damageEventHoleId) &&
        !consumed.has(fill.holeId),
    )
  )
    return {
      tag: "invalid",
      message:
        "Damage relationship answers require a completed damage occurrence.",
    };
  return {
    tag: "ok",
    state,
    decisions: undefined,
    consumedFills: input.fills.filter((fill) => consumed.has(fill.holeId)),
  };
}

function relationshipHoleId(damageEventHoleId: BattleHoleId): BattleHoleId {
  return holeId(relationshipHoleKey(damageEventHoleId));
}

function relationshipHoleKey(damageEventHoleId: BattleHoleId): string {
  return `${String(damageEventHoleId)}:relationships`;
}

function damageRelationshipQuestions(input: {
  readonly state: BattleState;
  readonly damageSourceId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetTransitionsToZero: boolean;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
}): readonly BattleDamageRelationshipQuestionFacts[] {
  const questions: BattleDamageRelationshipQuestionFacts[] = [];
  const target = input.state.combatants.get(input.targetId);
  for (const effect of target?.activeEffects ?? []) {
    if (
      isConditionActiveEffectEndingBy(effect, "escape") &&
      effect.end.escape.kind === "targetDamagedByCasterOrAlly" &&
      effect.sourceCombatantId !== input.damageSourceId &&
      !questions.some(
        (question) =>
          question.kind === "targetDamagedByCasterOrAlly" &&
          question.effectSourceId === effect.sourceCombatantId,
      )
    ) {
      questions.push({
        kind: "targetDamagedByCasterOrAlly",
        targetId: input.targetId,
        effectSourceId: effect.sourceCombatantId,
      });
    }
  }
  for (const beneficiary of input.targetTransitionsToZero
    ? input.state.combatants.values()
    : []) {
    if (!isCharacterBattleCreatureState(beneficiary)) {
      continue;
    }
    for (const procedure of enemyZeroHitPointTemporaryHitPointsProcedures(
      beneficiary,
    )) {
      const { execution, procedureRef } = procedure;
      const triggerApplies = enemyZeroHitPointTemporaryHitPointsTriggerApplies({
        procedureRef,
        beneficiaryId: beneficiary.combatantId,
        damageSourceId: input.damageSourceId,
        targetId: input.targetId,
        selfTrigger: execution.temporaryHitPoints.trigger.bySelf,
        otherWithinFeet: execution.temporaryHitPoints.trigger.byOtherWithinFeet,
        spatialFacts: input.spatialFacts,
      });
      if (triggerApplies) {
        questions.push({
          kind: "enemyZeroHitPointTemporaryHitPoints",
          beneficiaryId: beneficiary.combatantId,
          targetId: input.targetId,
          procedureRef,
        });
      }
    }
  }
  return questions;
}

function resolveDecisionAnswers(
  answers: BattleDamageRelationshipDecisionFill["answers"],
  questions: BattleDamageRelationshipDecisionHole["questions"],
): DamageRelationshipDecisionFacts | null {
  if (
    answers.length !== questions.length ||
    questions.some(
      (question) =>
        answers.filter((answer) => answer.questionId === question.questionId)
          .length !== 1,
    )
  ) {
    return null;
  }
  const decisions = questions.map((question) => {
    const answer = answers.find(
      (candidate) => candidate.questionId === question.questionId,
    );
    if (question.kind === "targetDamagedByCasterOrAlly") {
      return {
        kind: question.kind,
        targetId: question.targetId,
        effectSourceId: question.effectSourceId,
        sourceIsAlly: answer?.answer === true,
      };
    }
    return {
      kind: question.kind,
      beneficiaryId: question.beneficiaryId,
      targetId: question.targetId,
      procedureRef: question.procedureRef,
      targetIsEnemy: answer?.answer === true,
    };
  });
  const first = decisions[0];
  return first === undefined ? null : [first, ...decisions.slice(1)];
}

const RECEIPT_PREFIX =
  "battle:enemy-zero-hit-point-temporary-hit-point-receipt:";

function receiptEventPrefix(event: BattleHoleId): string {
  return `${RECEIPT_PREFIX}${JSON.stringify(event)}:`;
}

export function isEnemyZeroHitPointTemporaryHitPointChoice(
  fill: BattleFill,
): fill is BattleTemporaryHitPointChoiceFill {
  return (
    fill.kind === "temporaryHitPointChoice" &&
    String(fill.holeId).startsWith(RECEIPT_PREFIX)
  );
}

function receiptTargetPrefix(
  event: BattleHoleId,
  targetId: CombatantId,
): string {
  return `${receiptEventPrefix(event)}${JSON.stringify(targetId)}:`;
}
