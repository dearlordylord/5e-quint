import { isDeepStrictEqual } from "node:util";
import { Schema } from "effect";
import { discoverBattleActs } from "../battle-act-composition.ts";
import {
  completeContinuedBattleSubject,
  snapshotBattle,
} from "../battle-execution-composition.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "../battle-runtime-context.ts";
import { currentBattleCheckpointFrontierEnvelope } from "../battle-session-execution.ts";
import {
  settleBattleRuntimeTransaction,
  openBattleRuntimeInvocation,
  stepBattleRuntimeInvocation,
  type BattleRuntimeInvocation,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import { BattleFillSchema } from "../battle-reducer/battle-codecs.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  spellAttackRollHole,
  spellDamageHole,
  validateSpellDamageFill,
  spellDamageApplication,
  applyLinkedSpellSelfHealing,
} from "../battle-reducer/spells-damage-fills.ts";
import { applyBattleHitPointDamage } from "../battle-reducer/damage-apply.ts";
import { attackRollIsCriticalHit } from "../battle-reducer/attack-resolution.ts";
import type { CombatantId } from "../identity.ts";
import { ask, refuse, type Rule } from "./engine.ts";
import {
  resolvePaidSiphoningAttack,
  siphoningInvocation,
} from "./admission.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Pending = Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>;
type NativeFrontier = Pending["resolution"]["envelope"]["frontier"];
type Question = {
  who: CombatantId;
  frontier:
    | Extract<NativeFrontier, { kind: "interruptDecision" }>
    | {
        kind: "holes";
        replaySubject: BattleSubject;
        holes: readonly BattleHole[];
      };
};
const isFill = Schema.is(BattleFillSchema);

function operationForNativeReply(
  pending: Extract<NativeFrontier, { kind: "interruptDecision" | "holes" }>,
  fill: BattleFill,
): Input["operation"] | undefined {
  if (pending.kind === "interruptDecision") {
    if (
      fill.kind !== "interruptDecision" ||
      fill.holeId !== pending.decisionHole.holeId
    )
      return;
    return { kind: "interruptDecision", fill };
  }
  if (
    !pending.holes.some(
      (hole) => hole.kind === fill.kind && hole.holeId === fill.holeId,
    )
  )
    return;
  return {
    kind: "ordinarySubject",
    subject: pending.replaySubject,
    fills: [fill],
  };
}

export function composeCaller() {
  return (initial: BattleRuntimeSession, subject: BattleSubject) => {
    let session = initial;
    const events: { readonly kind: "nativeInvocationReturned" }[] = [];
    const setWorld = (world: BattleState) => {
      session = battleRuntimeSessionWithState(session, world);
    };
    const question = (hole: BattleHole): Question => ({
      who: subject.actorId,
      frontier: { kind: "holes", replaySubject: subject, holes: [hole] },
    });
    function* nativeWindow(
      opening: Pending & { invocation: BattleRuntimeInvocation },
    ): Rule<BattleState, Question> {
      session = opening.resolution.session;
      let transaction: Input["transaction"] =
        process.env.LAB_SKIP_ENTRY_REGISTRATION === "1"
          ? null
          : opening.transaction;
      let frontier = opening.resolution.envelope.frontier;
      for (;;) {
        if (frontier.kind !== "holes" && frontier.kind !== "interruptDecision")
          return yield* refuse(
            "Native child stopped without returning to its caller",
          );
        const pending = frontier;
        const who =
          pending.kind === "interruptDecision"
            ? interruptChoiceResponderId(pending.choices[0])
            : (pending.holes.find(
                (hole) => hole.kind === "concentrationSavingThrow",
              )?.combatantId ??
              (pending.replaySubject.tag === "runtimeCommand" &&
              pending.replaySubject.command === "releaseReadiedSpell"
                ? pending.replaySubject.readiedSpellCasterId
                : pending.replaySubject.actorId));
        if (who === undefined) return yield* refuse("No native responder");
        const result = yield* ask({ who, frontier: pending }, (raw) => {
          if (!isFill(raw)) return;
          const operation = operationForNativeReply(pending, raw);
          if (operation === undefined) return;
          const next = stepBattleRuntimeInvocation({
            session,
            transaction,
            operation,
            invocation: opening.invocation,
          });
          if (next.tag !== "needsHoles" && next.tag !== "returnedToInvocation")
            console.info(
              "Explicit invocation refusal",
              next.tag,
              "issue" in next ? next.issue : undefined,
              next.resolution.session.state.subjectResolutionPhase,
              next.resolution.session.state.interruptStack.length,
            );
          return next.tag === "returnedToInvocation" ||
            next.tag === "needsHoles"
            ? next
            : undefined;
        });
        if (result.tag === "returnedToInvocation") {
          events.push({ kind: "nativeInvocationReturned" });
          return result.session.state;
        }
        session = result.resolution.session;
        transaction = result.transaction;
        frontier = result.resolution.envelope.frontier;
      }
    }

    function* rule(): Rule<{ dealt: number }, Question> {
      if (
        (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") ||
        subject.mode.tag !== "cast"
      )
        return yield* refuse("Expected an initial spell cast");
      const offered = discoverBattleActs(initial).find((act) =>
        sameBattleSubject(act.subject, subject),
      );
      const targetHole = offered?.initialHoles.find(
        (hole) => hole.kind === "targetChoice",
      );
      const invocation = siphoningInvocation(initial.state, subject);
      if (!targetHole || !invocation)
        return yield* refuse("Expected an offered fixed siphoning spell");
      const target = yield* ask(question(targetHole), (raw) =>
        isFill(raw) &&
        raw.kind === "targetChoice" &&
        raw.holeId === targetHole.holeId
          ? raw
          : undefined,
      );
      const attackHole = spellAttackRollHole(
        initial.state,
        subject.actorId,
        invocation,
      );
      const initialAttack = yield* ask(question(attackHole), (raw) =>
        isFill(raw) &&
        raw.kind === "attackRoll" &&
        raw.holeId === attackHole.holeId &&
        raw.value.d20TestRerolls === undefined &&
        raw.value.d20TestRoll.tag === "single" &&
        raw.value.total ===
          raw.value.d20TestRoll.naturalD20 + (attackHole.attackBonus ?? 0)
          ? raw
          : undefined,
      );
      const initialOutcome = resolvePaidSiphoningAttack(
        initial.state,
        subject,
        target,
        initialAttack,
      );
      if (!initialOutcome) return yield* refuse("Invalid initial spell attack");
      const { attack, outcome } =
        initialOutcome.tag === "afterRollQuestion"
          ? yield* ask(question(initialOutcome.hole), (raw) => {
              if (
                !isFill(raw) ||
                raw.kind !== "attackRoll" ||
                raw.holeId !== initialOutcome.hole.holeId ||
                !isDeepStrictEqual(
                  { ...raw.value, d20TestRerolls: undefined },
                  { ...initialAttack.value, d20TestRerolls: undefined },
                )
              )
                return;
              const outcome = resolvePaidSiphoningAttack(
                initial.state,
                subject,
                target,
                raw,
              );
              return outcome && outcome.tag !== "afterRollQuestion"
                ? { attack: raw, outcome }
                : undefined;
            })
          : { attack: initialAttack, outcome: initialOutcome };
      if (outcome.tag === "miss") {
        setWorld(outcome.state);
        return { dealt: 0 };
      }
      if (outcome.window === null)
        return yield* refuse("Expected a paid opening hit with a Reaction");
      setWorld(outcome.window.state);
      const envelope = currentBattleCheckpointFrontierEnvelope(session);
      if (envelope.frontier.kind !== "interruptDecision")
        return yield* refuse("Expected the native Ray release frontier");
      const opening = openBattleRuntimeInvocation({
        session: initial,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [target, attack],
        },
        resolution: {
          tag: "needsHoles",
          session,
          envelope: {
            checkpoint: envelope.checkpoint,
            frontier: envelope.frontier,
          },
        },
      });
      if (opening.tag !== "needsHoles" || !("invocation" in opening))
        return yield* refuse(`Candidate entry refused: ${opening.tag}`);
      const closed = yield* nativeWindow(opening);
      if (closed.interruptStack.length !== 0)
        return yield* refuse("Unexpected residual child ownership");
      setWorld(closed);

      const critical = attackRollIsCriticalHit(outcome.roll);
      const damageHole = spellDamageHole(invocation, critical);
      const damage = yield* ask(question(damageHole), (raw) =>
        isFill(raw) &&
        raw.kind === "rolledDice" &&
        validateSpellDamageFill(raw, invocation, critical) === null
          ? raw
          : undefined,
      );
      const application = spellDamageApplication(
        session.state,
        target.value,
        invocation,
        damage,
        critical,
        {
          damageSourceId: subject.actorId,
          spatialFacts: target.spatialFacts ?? [],
          concentrationSavingThrow: undefined,
          linkedDefenseResistanceDamageShareConcentrationSavingThrows: [],
          saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        },
      );
      if (!application) return yield* refuse("Cannot apply spell damage");
      const healed = applyLinkedSpellSelfHealing(
        applyBattleHitPointDamage(application),
        {
          casterId: subject.actorId,
          dealtDamage: application.damageAmount,
        },
      );
      const world: BattleState = {
        ...healed,
        subjectResolutionPhase: { kind: "subjectSelection" },
      };
      const complete = completeContinuedBattleSubject({
        inputState: session.state,
        result: {
          tag: "resolved",
          state: world,
          snapshot: snapshotBattle(world),
        },
        subject,
        battleObserverSenses: undefined,
      });
      if (complete.tag !== "resolved")
        return yield* refuse("Cannot complete the owning cast");
      setWorld(complete.state);
      return { dealt: application.damageAmount };
    }
    return { rule: rule(), read: () => session.state, events: () => events };
  };
}
