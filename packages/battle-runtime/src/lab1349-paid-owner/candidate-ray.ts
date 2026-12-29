import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import { damageAmount } from "@dnd/shared/types";
import type {
  BattleAttackRollResult,
  BattleCreatureState,
  BattleInterruptRouteOptions,
  BattleRolledDiceFill,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../battle-state-execution.ts";
import { recordAttackRollDefenseHit } from "../battle-reducer/attack-roll-defense.ts";
import { attackRollThatStands } from "../battle-reducer/d20-test-rolls-that-stand.ts";
import { attackRollAfterAcceptedReductions } from "../battle-reducer/reaction-lowered-rolls.ts";
import {
  isSpellHitDependentFill,
  maybeOpenSpellAttackHitReactionWindow,
} from "../battle-reducer/spell-attack-hit-window.ts";
import { spellReplayContinuation } from "../battle-reducer/spell-reaction-continuation.ts";
import { resolveOrderedHit } from "../ordered-hit.ts";
import { armorClassAgainstAttack } from "../battle-reducer/armor-class-collector.ts";
import { prepareAttackRollInput } from "../battle-reducer/attack-roll-admission.ts";
import { spellAttackRollHitIsCritical } from "../battle-reducer/attack-resolution.ts";
import {
  attackRollModeMatches,
  consumeHelpAttackForAttackRoll,
  recordAttackRollOngoingFeatures,
  requiredSpellAttackRollMode,
} from "../battle-reducer/attack-roll.ts";
import {
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
  spellAttackRollAfterRollDecisions,
} from "../battle-reducer/attack-roll-after-roll-decisions.ts";
import { zeroHitPointReplacementDispositionHole } from "../battle-reducer/attack-damage-apply.ts";
import { resolveAnyAttackHitUsesForSubject } from "../battle-reducer/attack-hit-uses.ts";
import { cantripHitPushOfferFor } from "../battle-reducer/cantrip-hit-push.ts";
import {
  SINGLE_ATTACK_KEY,
  spellHitTargetDamageRiders,
} from "../battle-reducer/spell-emanation-target-damage.ts";
import { ATTACK_ROLL_HOLE_ID } from "../battle-reducer/battle-runtime-protocol.ts";
import { snapshotBattle } from "../battle-reducer/battle-snapshot.ts";
import {
  breakBattleConcentration,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
} from "../battle-reducer/damage-apply.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageAmountByTypeAfterTargetAdjustments,
} from "../battle-reducer/damage-helpers.ts";
import {
  resolveDamageRelationshipApplication,
  type DamageRelationshipApplicationResolution,
} from "../battle-reducer/damage-relationship-decisions.ts";
import { needsHolesResult } from "../battle-reducer/needs-holes-result.ts";
import { reactionSpellTargetFactsForAfterDamage } from "../battle-reducer/reaction-triggered-spells.ts";
import { heldReadiedSpellInvocation } from "../battle-reducer/readied-initial-holes.ts";
import { readiedSpellAttackWard } from "../battle-reducer/readied-spell-attack-ward.ts";
import {
  announcingReleaseEnd,
  releaseTargetIsOutOfReach,
} from "../battle-reducer/readied-spell-out-of-reach.ts";
import { invalidResult } from "../battle-reducer/result-helpers.ts";
import {
  spellAttackDamageRollAbilityModifierOptions,
  spellAttackDamageWithRollOptionsWithoutReroll,
} from "../battle-reducer/spell-attack-damage-roll-options.ts";
import { castResultWithSpellDamageRollAbilityModifierUses } from "../battle-reducer/spell-damage-roll-ability-modifier-uses.ts";
import { withSpellDamageRollAbilityModifierOptions } from "../battle-reducer/spell-damage-roll-ability-modifier.ts";
import { openSpellAttackAfterDamageWindow } from "../battle-reducer/spell-attack-after-damage-window.ts";
import { spellAttackRollHits } from "../battle-reducer/spell-attack-roll-hits.ts";
import { spellAttackRerollUnsupportedIssue } from "../battle-reducer/spell-reroll-issues.ts";
import { applyCreatureSpellAttackHitEffects } from "../battle-reducer/spells-active-effects.ts";
import {
  spellDamageApplication,
  spellDamageTypes,
} from "../battle-reducer/spells-damage-fills.ts";
import {
  selectedSpellAttackDamageProcedure,
  type SelectedSpellAttackDamageProcedureResult,
  spellAttackRollHole,
  spellDamageByTypeForTarget,
  spellDamageHole,
  spellTargetAdmission,
  spellTargetHole,
  validateSpellDamageFill,
} from "../battle-reducer/spells-holes-fills.ts";
import { spellFillSet } from "../battle-reducer/spells-resolve-fill-set.ts";
import {
  readiedSpellTargetSelection,
  type ReadiedCreatureSpellFillSet,
} from "../battle-reducer/spells-resolve-readied-target.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "../battle-reducer/staged-condition-repeat-save.ts";
import {
  executeCandidateAttack,
  type CandidateAttackDefenseReturn,
  type CandidateAttackRequest,
  type DamageApplicationRequest,
} from "./candidate-attack-execution.ts";

type ReleaseSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "releaseReadiedSpell" }
>;

type ReleaseInput = BattleResolutionInputForSubject<ReleaseSubject>;
type AttackSpell = Extract<
  ReturnType<typeof heldReadiedSpellInvocation>,
  { readonly procedure: "spellAttackDamage" }
>;
type FixedAttackSpell = Extract<
  SelectedSpellAttackDamageProcedureResult<AttackSpell>,
  { readonly tag: "ok" }
>["invocation"];
type CandidateRelease = {
  readonly input: ReleaseInput;
  readonly options: BattleInterruptRouteOptions;
  readonly casterId: ReleaseSubject["readiedSpellCasterId"];
  readonly spell: FixedAttackSpell;
  readonly invalid: (message: string) => ReturnType<typeof invalidResult>;
};
type TargetedRelease = CandidateRelease & {
  readonly answers: ReadiedCreatureSpellFillSet;
  readonly target: BattleCreatureState;
  readonly cover: NonNullable<ReturnType<typeof spellTargetAdmission>>["cover"];
};
type ReleaseHit = TargetedRelease & {
  readonly rolledState: BattleState;
  readonly critical: boolean;
  readonly hit: BattleAttackRollResult;
};
type RolledDamage = ReleaseHit & {
  readonly damageState: BattleState;
  readonly damagingSpell: FixedAttackSpell;
  readonly damage: BattleRolledDiceFill;
  readonly amount: number;
};

export function resolveCandidateReadiedSpell(
  input: ReleaseInput,
  options: BattleInterruptRouteOptions,
): BattleResolutionResult {
  return admitReadiedAttack(input, options, rollAttack);
}

export function resolveCoreReadiedSpell(
  input: ReleaseInput,
  options: BattleInterruptRouteOptions,
): BattleResolutionResult {
  return admitReadiedAttack(input, options, runCoreAttack);
}

function admitReadiedAttack(
  input: ReleaseInput,
  options: BattleInterruptRouteOptions,
  attack: (release: TargetedRelease) => BattleResolutionResult,
): BattleResolutionResult {
  const { state, subject } = input;
  const casterId = subject.readiedSpellCasterId;
  const held = state.readiedSpells.get(casterId);
  if (held?.procedureRef !== subject.procedureRef)
    return invalidResult(
      state,
      "staleSubject",
      "No matching readied spell is currently being held.",
    );

  const spell = selectCandidateSpell(
    heldReadiedSpellInvocation(state, casterId, held),
  );
  if (spell === undefined)
    return invalidResult(
      state,
      "unsupportedSubject",
      "Candidate release requires a fixed ranged spell attack cantrip against one creature.",
    );
  return chooseTarget(
    {
      input,
      options,
      casterId,
      spell,
      invalid: (message) => invalidResult(state, "invalidFill", message),
    },
    attack,
  );
}

function selectCandidateSpell(
  invocation: ReturnType<typeof heldReadiedSpellInvocation>,
): FixedAttackSpell | undefined {
  if (
    invocation?.procedure !== "spellAttackDamage" ||
    invocation.attackKind !== "ranged_spell_attack" ||
    invocation.targeting.kind !== "singleCombatant" ||
    invocation.spellRuleFacts.level !== 0
  )
    return undefined;
  const selected = selectedSpellAttackDamageProcedure(invocation, undefined);
  return selected.tag === "ok" ? selected.invocation : undefined;
}

function chooseTarget(
  release: CandidateRelease,
  attack: (release: TargetedRelease) => BattleResolutionResult,
): BattleResolutionResult {
  const { input, casterId, spell, invalid } = release;
  const { state, subject, fills } = input;
  const targetHole = spellTargetHole(state, casterId, spell);
  if (fills.some((fill) => releaseTargetIsOutOfReach([targetHole], fill)))
    return {
      ...invalid(
        "The readied spell's target is out of its range or behind Total Cover.",
      ),
      reactionCannotReachTarget: true,
    };

  const answers = spellFillSet(
    fills,
    spell,
    spell.sourceProcedureRef,
    casterId,
    state,
  );
  if (answers.tag === "invalid") return invalid(answers.message);
  const selection = readiedSpellTargetSelection(answers, spell);
  if (selection.tag === "none")
    return needsHolesResult(state, subject, [
      announcingReleaseEnd(targetHole, [targetHole]),
    ]);
  if (selection.tag !== "creature")
    return invalid("The readied spell must target one creature.");
  const { targetId, targetSpatialFacts } = selection.fillSet;
  const target = state.combatants.get(targetId);
  const admission = spellTargetAdmission(
    state,
    casterId,
    targetId,
    spell,
    targetSpatialFacts,
  );
  if (target === undefined || admission === null)
    return invalid(
      "Readied spell target must be a combatant within the selected spell's supported range.",
    );

  const ward = readiedSpellAttackWard({
    input: {
      ...input,
      subject: {
        tag: "actionSpell",
        actorId: casterId,
        procedureRef: subject.procedureRef,
        mode: { tag: "cast" },
      },
    },
    invocation: spell,
    targetId,
    targetSpatialFacts,
  });
  if (ward !== null)
    return invalid(
      "Candidate release does not cover a target ward that requires a save or redirection.",
    );

  return attack({
    ...release,
    answers: selection.fillSet,
    target,
    cover: admission.cover,
  });
}

type ReadyRoll = Extract<
  ReturnType<
    typeof prepareAttackRollInput<
      NonNullable<ReadiedCreatureSpellFillSet["attackRoll"]>
    >
  >,
  { readonly tag: "ready" }
>;
type AttackStep<T> =
  | { readonly tag: "ready"; readonly value: T }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

function prepareRoll(release: TargetedRelease): AttackStep<ReadyRoll> {
  const { input, casterId, spell, invalid, answers, target } = release;
  const { state, subject } = input;
  const { targetSpatialFacts } = answers;
  const mode = requiredSpellAttackRollMode(
    state,
    casterId,
    target,
    spell,
    targetSpatialFacts,
    answers.targetEnemyProximity,
    input.battleObserverSenses,
  );
  const roll = prepareAttackRollInput({
    errorState: state,
    requiredRollMode: mode,
    attackRoll: answers.attackRoll,
    requestRoll: (mode) =>
      needsHolesResult(state, subject, [
        spellAttackRollHole(state, casterId, spell, mode),
      ]),
  });
  if (roll.tag === "result") return roll;
  if (!attackRollResultIsValid(roll.attackRoll))
    return stop(
      invalid(
        "Spell attack roll result is outside the d20 attack-roll protocol.",
      ),
    );
  const rerollIssue = spellAttackRerollUnsupportedIssue(roll.attackRoll);
  if (rerollIssue !== null) return stop(invalid(rerollIssue));
  if (!attackRollModeMatches(roll.attackRoll, roll.requiredRollMode))
    return stop(
      invalid(
        "Readied spell attack roll mode does not match the current attack-roll rule.",
      ),
    );
  if (roll.attackRoll.missToHitReplacementProcedureRef !== undefined)
    return stop(
      invalid(
        "Candidate release does not cover an attack roll miss-to-hit replacement.",
      ),
    );

  return { tag: "ready", value: roll };
}

function stop<T>(result: BattleResolutionResult): AttackStep<T> {
  return { tag: "result", result };
}

function rollAttack(release: TargetedRelease): BattleResolutionResult {
  const roll = prepareRoll(release);
  if (roll.tag === "result") return roll.result;
  const hit = assessAttack(release, roll.value);
  if (hit.tag === "result") return hit.result;
  const prepared = prepareAttackSettlement(
    release,
    hit.value,
    hit.value.wouldHit(release.input.state),
  );
  if (prepared.tag === "result") return prepared.result;
  return finishAppliedDamage(
    prepared.value.release,
    resolveDamageRelationshipApplication(prepared.value.damageInput),
  );
}

type AttackRollUses = Exclude<
  ReturnType<typeof spellAttackRollAfterRollDecisions>,
  { readonly tag: "invalid" | "decisionsRequired" }
>;

type AssessedAttack = {
  readonly roll: BattleAttackRollResult;
  readonly use: AttackRollUses | null;
  readonly wouldHit: (state: BattleState) => boolean;
};

type PreparedAttackDamage = {
  readonly release: RolledDamage;
  readonly damageInput: Parameters<
    typeof resolveDamageRelationshipApplication
  >[0];
};

function* attackValue<T>(
  step: AttackStep<T>,
  durable = false,
): Generator<CandidateAttackRequest, T, unknown> {
  if (step.tag === "ready") return step.value;
  yield {
    kind: "return",
    result:
      durable && step.result.tag === "needsHoles"
        ? {
            ...step.result,
            checkpointBoundary: DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
          }
        : step.result,
  };
  throw new Error("A suspended attack cannot advance without an answer.");
}

function* finishCoreAttack(
  result: BattleResolutionResult,
): Generator<CandidateAttackRequest, BattleResolutionResult, unknown> {
  if (
    result.tag === "needsHoles" &&
    result.frontier.kind !== "interruptDecision"
  ) {
    yield { kind: "return", result };
    throw new Error("A suspended attack cannot advance without an answer.");
  }
  return (yield {
    kind: "awaitNativeWindow",
    result,
  }) as BattleResolutionResult;
}

function runCoreAttack(entry: TargetedRelease): BattleResolutionResult {
  let release = entry;
  let defended: AssessedAttack | undefined;
  let settledHit: BattleResolutionResult | undefined;
  let preparedDamage: PreparedAttackDamage | undefined;
  const program = resolveOrderedHit<
    CandidateAttackRequest,
    AssessedAttack,
    BattleResolutionResult
  >({
    *roll() {
      return yield* attackValue(prepareCoreAttack(release));
    },
    *wouldHit(roll) {
      return (
        (yield {
          kind: "read",
          query: (state) => {
            if (defended === undefined) return roll.wouldHit(state);
            const target = state.combatants.get(entry.answers.targetId);
            if (target === undefined) return false;
            const capturedAC = armorClassAgainstAttack(
              entry.input.state,
              entry.target,
              entry.cover,
            );
            console.info("post-defense AC control", {
              capturedAC,
              liveAC: armorClassAgainstAttack(state, target, entry.cover),
              total: defended.roll.total,
              reactionAvailable: target.reactionAvailable,
            });
            return spellAttackRollHits(target, defended.roll, capturedAC);
          },
        }) === true
      );
    },
    *defend(roll) {
      const defense = openCoreAttackDefense(release, roll);
      if (defense === null) return;
      const { native, attackHit } = (yield {
        kind: "awaitNativeWindow",
        result: defense,
      }) as CandidateAttackDefenseReturn;
      if (attackHit.damageReductions !== undefined) {
        yield* attackValue(
          stop(
            release.invalid(
              "The selected readied spell does not support attack damage reductions.",
            ),
          ),
        );
      }
      const { state } = native;
      const target = state.combatants.get(release.answers.targetId);
      if (target === undefined)
        throw new Error("The defended readied spell target is unavailable.");
      release = {
        ...release,
        input: { ...release.input, state },
        target,
        invalid: (message) => invalidResult(state, "invalidFill", message),
      };
      defended = assessedAttack(release, attackHit.roll, null);
    },
    *miss(roll) {
      const missed = prepareAttackSettlement(release, defended ?? roll, false);
      if (missed.tag === "ready") throw new Error("A miss prepared damage.");
      return yield* finishCoreAttack(missed.result);
    },
    *items(roll) {
      return [
        {
          name: "damage",
          *resolve() {
            const prepared = yield* attackValue(
              prepareAttackSettlement(release, defended ?? roll, true),
              (defended ?? roll).use === null,
            );
            preparedDamage = prepared;
            const result = (yield damageApplicationRequest(
              prepared.release,
            )) as DamageRelationshipApplicationResolution;
            settledHit = finishAppliedDamage(prepared.release, result);
          },
        },
      ];
    },
    *order() {
      throw new Error("The fixed cantrip has only its damage to order.");
    },
    *finish() {
      if (settledHit === undefined) throw new Error("Damage was not settled.");
      return yield* finishCoreAttack(settledHit);
    },
  });
  return executeCandidateAttack(program, entry.input.state, (request) => {
    const prepared = preparedDamage;
    preparedDamage = undefined;
    if (prepared === undefined)
      throw new Error("No damage was prepared for this attack request.");
    const { casterId, answers, amount } = prepared.release;
    if (
      request.sourceId !== casterId ||
      request.targetId !== answers.targetId ||
      request.amount !== amount
    )
      throw new Error("Damage request does not match the prepared attack.");
    return resolveDamageRelationshipApplication(prepared.damageInput);
  });
}

function prepareCoreAttack(
  release: TargetedRelease,
): AttackStep<AssessedAttack> {
  const { input, options, answers, invalid } = release;
  if (options.handledInterruptOccurrence?.trigger === "attackHit") {
    if (
      answers.attackRoll == null ||
      options.pendingAttackDamageReductions !== undefined
    )
      return stop(
        invalid(
          "The defended readied spell requires its accepted attack roll and does not support attack damage reductions.",
        ),
      );
    const roll = attackRollThatStands(
      attackRollAfterAcceptedReductions({
        state: input.state,
        subject: input.subject,
        holeId: ATTACK_ROLL_HOLE_ID,
        attackRoll: answers.attackRoll,
      }),
    );
    return { tag: "ready", value: assessedAttack(release, roll, null) };
  }

  const roll = prepareRoll(release);
  return roll.tag === "result" ? roll : assessAttack(release, roll.value);
}

function openCoreAttackDefense(release: TargetedRelease, roll: AssessedAttack) {
  if (roll.use === null) return null;
  const { input, casterId, target, spell } = release;
  return maybeOpenSpellAttackHitReactionWindow({
    stateBeforeRoll: input.state,
    stateAfterRoll: stateAfterReleaseAttackRoll(release, roll.use, false),
    attackerId: casterId,
    target,
    roll: roll.roll,
    attackKind: spell.attackKind,
    damageTypes: spellDamageTypes(spell),
    dependentFills: input.fills.filter(isSpellHitDependentFill),
    continuation: spellReplayContinuation(input),
    handledInterruptTrigger: undefined,
    battleObserverSenses: input.battleObserverSenses,
  });
}

function damageApplicationRequest(
  release: RolledDamage,
): DamageApplicationRequest {
  return {
    kind: "applyDamage",
    sourceId: release.casterId,
    targetId: release.answers.targetId,
    amount: release.amount,
  };
}

function assessAttack(
  release: TargetedRelease,
  { attackRoll, requiredRollMode }: ReadyRoll,
): AttackStep<AssessedAttack> {
  const { input, casterId, spell, invalid, target, cover } = release;
  const { state, subject } = input;
  const ac = armorClassAgainstAttack(state, target, cover);
  const afterRoll = spellAttackRollAfterRollDecisions({
    state,
    subject,
    attackerId: casterId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll,
    requiredRollMode,
    misses: (attackRoll) => !spellAttackRollHits(target, attackRoll, ac),
  });
  if (afterRoll.tag === "invalid") return stop(invalid(afterRoll.issue));
  if (afterRoll.tag === "decisionsRequired")
    return stop(
      needsHolesResult(state, subject, [
        attackRollHoleAskedAfterRoll(
          spellAttackRollHole(state, casterId, spell, requiredRollMode),
          afterRoll.ask,
        ),
      ]),
    );

  return {
    tag: "ready",
    value: assessedAttack(release, afterRoll.roll, afterRoll),
  };
}

function assessedAttack(
  { answers, cover }: TargetedRelease,
  roll: BattleAttackRollResult,
  use: AttackRollUses | null,
): AssessedAttack {
  return {
    roll,
    use,
    wouldHit(current) {
      const defender = current.combatants.get(answers.targetId);
      return (
        defender !== undefined &&
        spellAttackRollHits(
          defender,
          roll,
          armorClassAgainstAttack(current, defender, cover),
        )
      );
    },
  };
}

function stateAfterReleaseAttackRoll(
  { input, casterId, answers }: TargetedRelease,
  use: AttackRollUses,
  hit: boolean,
): BattleState {
  return consumeHelpAttackForAttackRoll(
    recordAttackRollOngoingFeatures(
      battleStateAfterAttackRollAfterRollUses(input.state, use.uses),
      casterId,
      answers.targetId,
      use.activation,
      answers.targetRelationshipFacts,
      hit,
    ),
    casterId,
    answers.targetId,
  );
}

function prepareAttackSettlement(
  release: TargetedRelease,
  attack: AssessedAttack,
  hit: boolean,
): AttackStep<PreparedAttackDamage> {
  const { casterId, spell, invalid, answers, target } = release;
  const { targetSpatialFacts, targetId } = answers;
  const rolledState =
    attack.use === null
      ? recordAttackRollDefenseHit(release.input.state, casterId, targetId, hit)
      : stateAfterReleaseAttackRoll(release, attack.use, hit);
  // Each question returns the same base. Runtime owns the accepted answers;
  // this local value is only published when the release can settle.
  if (!hit) {
    const released = finishRelease(rolledState, casterId);
    if (
      answers.damageRoll !== undefined ||
      answers.concentrationSavingThrows.length > 0
    )
      return stop(
        invalid(
          "A missed readied spell attack cannot deal damage or prompt a Concentration save.",
        ),
      );
    return stop({
      tag: "resolved",
      state: released,
      snapshot: snapshotBattle(released),
    });
  }

  const critical = spellAttackRollHitIsCritical({
    battle: rolledState,
    roll: attack.roll,
    hit,
    attackerId: casterId,
    target,
    invocation: spell,
    targetSpatialFacts,
  });
  return rollDamage({ ...release, rolledState, critical, hit: attack.roll });
}

function rollDamage(release: ReleaseHit): AttackStep<PreparedAttackDamage> {
  const { input, casterId, spell, invalid, answers, rolledState, critical } =
    release;
  const { state, subject } = input;
  const { targetSpatialFacts, targetId } = answers;
  const riders = spellHitTargetDamageRiders({
    resolution: input,
    state: rolledState,
    attackerId: casterId,
    targetId,
    hit: true,
    attackKey: SINGLE_ATTACK_KEY,
  });
  if (riders.tag === "result" || riders.riders.length > 0)
    return stop(
      invalid(
        "Candidate release does not cover an additional spell damage rider.",
      ),
    );
  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: rolledState,
    subject,
    invalidFillState: state,
    actorId: casterId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit: true,
    criticalHit: critical,
    fills: answers.triggeredUseFills,
    meleeHit: null,
    ...cantripHitPushOfferFor({
      invocation: spell,
      casterId,
      targetId,
      targetSpatialFacts,
    }),
  });
  if (hitUses.tag === "result" || hitUses.shovePushes.length > 0)
    return stop(
      invalid(
        "Candidate release does not cover a triggered hit use requiring a question or push.",
      ),
    );
  return damageRollAnswer(release, hitUses.state);
}

function damageRollAnswer(
  release: ReleaseHit,
  damageState: BattleState,
): AttackStep<PreparedAttackDamage> {
  const {
    input,
    casterId,
    spell,
    invalid,
    answers,
    rolledState,
    critical,
    target,
  } = release;
  const { state, subject } = input;
  const caster = rolledState.combatants.get(casterId);
  const damage = answers.damageRoll;
  if (damage === undefined)
    return stop(
      needsHolesResult(state, subject, [
        withSpellDamageRollAbilityModifierOptions(
          spellDamageHole(spell, critical),
          spellAttackDamageRollAbilityModifierOptions(caster, spell),
        ),
      ]),
    );
  const damageIssue = validateSpellDamageFill(damage, spell, critical);
  if (damageIssue !== null) return stop(invalid(damageIssue));
  const optionsApplied = spellAttackDamageWithRollOptionsWithoutReroll(
    caster,
    spell,
    damage,
  );
  if (optionsApplied.tag === "invalid")
    return stop(invalid(optionsApplied.message));
  const damagingSpell = optionsApplied.invocation;
  const byType = spellDamageByTypeForTarget(
    damageState,
    damagingSpell,
    damage,
    "full",
    [],
    critical,
  );
  if (
    answers.sourceDamageRollPenaltyRolls.length > 0 ||
    applyAvailableSourceDamageRollPenalty(
      damageState.combatants.get(casterId),
      byType,
      damage.holeId,
      undefined,
    ).tag !== "ok" ||
    applyAvailableSpellDamageReduction(target, byType, undefined).tag !== "ok"
  )
    return stop(
      invalid(
        "Candidate release does not cover damage roll penalties or reductions.",
      ),
    );
  const amount = damageAmountByTypeAfterTargetAdjustments(
    damageState,
    target,
    byType,
  );
  return answerDamageConsequences({
    ...release,
    damageState,
    damagingSpell,
    damage,
    amount,
  });
}

function answerDamageConsequences(
  release: RolledDamage,
): AttackStep<PreparedAttackDamage> {
  const {
    input,
    casterId,
    invalid,
    answers,
    target,
    damageState,
    damage,
    amount,
  } = release;
  const { state, subject } = input;
  const concentration = damageLifecycleConcentrationSavingThrowFillCheck({
    state: damageState,
    target,
    damageAmount: amount,
    fills: answers.concentrationSavingThrows,
  });
  if (concentration.tag === "invalid")
    return stop(invalid(concentration.message));
  if (concentration.tag === "needsHoles")
    return stop(needsHolesResult(state, subject, concentration.holes));

  const disposition = zeroHitPointReplacementDispositionHole({
    state: damageState,
    damageSourceId: casterId,
    target,
    damageAmount: amount,
  });
  if (disposition !== null || answers.damageDispositions.length > 0)
    return stop(
      invalid(
        "Candidate release does not cover a choice about reducing the target to zero Hit Points.",
      ),
    );

  const occurrenceKey = saveGatedConditionDamageOccurrenceKeyForHole(
    damage.holeId,
  );
  const repeatSave =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: damageState,
      target,
      damageAmount: amount,
      fills: answers.saveGatedConditionWithRepeatDamageRepeatSaves,
      damageOccurrenceKey: occurrenceKey,
    });
  if (repeatSave.tag === "invalid") return stop(invalid(repeatSave.message));
  if (repeatSave.tag === "needsHoles")
    return stop(needsHolesResult(state, subject, repeatSave.holes));

  return prepareRayDamage(release, concentration.holes, occurrenceKey);
}

function prepareRayDamage(
  release: RolledDamage,
  concentrationHoles: Extract<
    ReturnType<typeof damageLifecycleConcentrationSavingThrowFillCheck>,
    { readonly tag: "ok" }
  >["holes"],
  occurrenceKey: ReturnType<
    typeof saveGatedConditionDamageOccurrenceKeyForHole
  >,
): AttackStep<PreparedAttackDamage> {
  const {
    input,
    casterId,
    invalid,
    answers,
    damageState,
    damagingSpell,
    damage,
    critical,
  } = release;
  const { fills } = input;
  const { targetId, targetSpatialFacts } = answers;
  const save = concentrationHoles.find((hole) => hole.combatantId === targetId);
  const application = spellDamageApplication(
    damageState,
    targetId,
    damagingSpell,
    damage,
    critical,
    {
      concentrationSavingThrow: answers.concentrationSavingThrows.find(
        (fill) => fill.holeId === save?.holeId,
      ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        answers.concentrationSavingThrows,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: answers.saveGatedConditionWithRepeatDamageRepeatSaves,
        occurrenceKey,
      },
      damageSourceId: casterId,
      spatialFacts: targetSpatialFacts,
    },
  );
  if (application === undefined)
    return stop(invalid("Candidate release cannot apply this spell damage."));
  return {
    tag: "ready",
    value: {
      release,
      damageInput: { application, damageEventHoleId: damage.holeId, fills },
    },
  };
}

function finishAppliedDamage(
  release: RolledDamage,
  applied: DamageRelationshipApplicationResolution,
): BattleResolutionResult {
  const { input, invalid, options, casterId, answers, spell, damage, amount } =
    release;
  const { state, subject } = input;
  const { targetId, targetSpatialFacts } = answers;
  if (applied.tag === "invalid") return invalid(applied.message);
  if (applied.tag === "needsHoles")
    return needsHolesResult(state, subject, applied.holes);
  const result = openSpellAttackAfterDamageWindow({
    input: {
      subject,
      handledInterruptTrigger:
        options.replayingInterruptedProcedure === true
          ? options.handledInterruptOccurrence?.trigger
          : options.handledInterruptTrigger,
    },
    state: finishRelease(
      applyCreatureSpellAttackHitEffects(
        applied.state,
        casterId,
        targetId,
        spell,
      ),
      casterId,
    ),
    primaryEvent: {
      damageSourceId: casterId,
      damagedId: targetId,
      damageAmount: damageAmount(amount),
      damageResult: { ...applied.damageResult, hit: release.hit },
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: targetSpatialFacts,
        damagedId: targetId,
        damageSourceId: casterId,
      }),
    },
    shovePushes: [],
    deferredMarkedSecondary: undefined,
  });
  return castResultWithSpellDamageRollAbilityModifierUses(result, {
    subject: { actorId: casterId, procedureRef: subject.procedureRef },
    fills: [damage],
  });
}

function finishRelease(
  state: BattleState,
  casterId: ReleaseSubject["readiedSpellCasterId"],
): BattleState {
  const readiedSpells = new Map(state.readiedSpells);
  readiedSpells.delete(casterId);
  return breakBattleConcentration({ ...state, readiedSpells }, casterId);
}
