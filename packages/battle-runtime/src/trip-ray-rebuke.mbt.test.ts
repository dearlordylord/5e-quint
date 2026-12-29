import { selectedD20TestNaturalD20 } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { Result } from "effect";
import { expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  cantripSpellInvocationRef,
  damageRollFillWithGroups,
  fighterAttackSubject,
  findAct,
  findHole,
  hasCondition,
  interruptDecisionFill,
  requireCharacterUnitProcedureRefForTest,
  savingThrowOutcomeFill,
  targetFill,
  triggeredUseDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  snapshotBattle,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
} from "./battle-state-execution.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  tripRayBattle,
  tripRayParticipants,
} from "./trip-ray-rebuke.test-support.ts";

const actions = {
  initNoTempHp: {},
  initPartialTempHp: {},
  initFullTempHp: {},
  doReadyRay: {},
  doWizardEndTurn: {},
  doOpenDagger: {},
  doTargetDagger: {},
  doHitDagger: {},
  doTakeSneakAttack: {},
  doPayTrip: {},
  doRollDaggerDamage: {
    dagger: mbtPickSchemas.int,
    sneakFirst: mbtPickSchemas.int,
    sneakSecond: mbtPickSchemas.int,
  },
  doFailTrip: {},
  doReleaseRay: {},
  doTargetRay: {},
  doRestoreRay: {},
  doRejectRay: {},
  doHitRay: {},
  doRollRayDamage: { cold: mbtPickSchemas.int },
  doDeclineRayResponse: {},
  doRebukeDagger: {
    fireFirst: mbtPickSchemas.int,
    fireSecond: mbtPickSchemas.int,
  },
  doDeclineRebukeResponse: {},
  doRogueEndTurn: {},
} as const;

const { W, R, V } = tripRayParticipants;
const implementationId = "lab1349/trip-ray-rebuke-mbt";

const resolveRay: BattleProcedureRoute["resolve"] = ({
  input,
  interruptRouteOptions,
}) => {
  const { subject } = input;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the Wizard's accepted Ready Ray.");
  return resolveCoreReadiedSpell({ ...input, subject }, interruptRouteOptions);
};

function role(id: CombatantId | undefined) {
  if (id === W) return "W";
  if (id === R) return "R";
  if (id === V) return "V";
  throw new Error(`Unknown battle participant ${id}.`);
}

function driver() {
  return defineDriver(actions, () => {
    let session: BattleRuntimeSession;
    let transaction: BattlePendingTransaction | null = null;
    let ray: Extract<
      BattleSubject,
      { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
    >;

    function accept(result: BattleRuntimeTransactionResult) {
      if (result.tag !== "settled" && result.tag !== "needsHoles") {
        const message =
          result.resolution.tag === "invalid" ? result.resolution.message : "";
        throw new Error(
          `Expected an accepted operation, got ${result.tag}: ${message}`,
        );
      }
      session = result.resolution.session;
      transaction = result.tag === "settled" ? null : result.transaction;
    }

    function submit(operation: BattleRuntimeTransactionOperation) {
      accept(
        settleBattleRuntimeTransaction({ session, transaction, operation }),
      );
    }

    function start(subject: BattleSubject) {
      expect(transaction).toBeNull();
      submit({ kind: "ordinarySubject", subject, fills: [] });
    }

    function frontier() {
      if (transaction === null) return null;
      const current = battlePendingTransactionEnvelopeForSession(
        transaction,
        session,
      );
      if (current.tag !== "valid")
        throw new Error(`Expected the current frontier, got ${current.tag}.`);
      return current.envelope.frontier;
    }

    function ordinary() {
      const next = frontier();
      if (next?.kind !== "holes")
        throw new Error(`Expected ordinary holes, got ${next?.kind}.`);
      return next;
    }

    function hole<const Kind extends BattleHole["kind"]>(kind: Kind) {
      return findHole(ordinary().holes, kind);
    }

    function answer(fills: readonly BattleFill[]) {
      submit({
        kind: "ordinarySubject",
        subject: ordinary().replaySubject,
        fills,
      });
    }

    function interrupt(responder: CombatantId) {
      const next = frontier();
      if (next?.kind !== "interruptDecision")
        throw new Error(
          `Expected ${role(responder)}'s Reaction, got ${next?.kind}.`,
        );
      const [choice, ...others] = next.choices;
      expect(others).toEqual([]);
      expect(interruptChoiceResponderId(choice)).toBe(responder);
      if (choice.kind !== "nestedProcedure")
        throw new Error("Expected an offered spell.");
      return { next, choice };
    }

    function decline(responder: CombatantId) {
      const { next } = interrupt(responder);
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(next.decisionHole, {
          kind: "decline",
          responderId: responder,
        }),
      });
    }

    return {
      initNoTempHp: () => {
        session = tripRayBattle(0);
      },
      initPartialTempHp: () => {
        session = tripRayBattle(10);
      },
      initFullTempHp: () => {
        session = tripRayBattle(18);
      },
      doReadyRay: () =>
        start(
          findAct(session, {
            tag: "actionSpell",
            actorId: W,
            invocation: cantripSpellInvocationRef(
              "ray_of_frost",
              "spellAttackDamage",
            ),
            mode: { tag: "ready", trigger: "saveFailed" },
          }).subject,
        ),
      doWizardEndTurn: () =>
        start(
          findAct(session, {
            tag: "runtimeCommand",
            command: "endTurn",
            actorId: W,
          }).subject,
        ),
      doOpenDagger: () =>
        start(
          findAct(session, fighterAttackSubject(session.state, "Dagger"))
            .subject,
        ),
      doTargetDagger() {
        const target = hole("targetChoice");
        const ordinaryTarget = targetFill(target, V);
        answer([
          {
            ...ordinaryTarget,
            spatialFacts: [
              ...(ordinaryTarget.spatialFacts ?? []),
              ...damageSourceFactsAsAsked(target, {
                nearSourceId: R,
                reactorIds: [V],
                reactorSeesSource: true,
              }),
            ],
          },
        ]);
      },
      doHitDagger() {
        const attack = hole("attackRoll");
        expect(attack.attackBonus).toBe(6);
        answer([
          attackRollFill(attack, {
            naturalD20: 9,
            total: 15,
            rollMode: "advantage",
          }),
        ]);
      },
      doTakeSneakAttack() {
        const question = hole("triggeredUseDecision");
        expect(question.useRef).toBe(
          requireCharacterUnitProcedureRefForTest(
            session,
            R,
            "rogue_sneak_attack",
          ),
        );
        answer([triggeredUseDecisionFill(question, "use")]);
      },
      doPayTrip() {
        const question = hole("cunningStrikeOption");
        const option = question.options.find(
          ({ optionId }) => optionId === "trip",
        );
        if (option === undefined) throw new Error("Expected the offered Trip.");
        answer([
          {
            kind: "cunningStrikeOption",
            holeId: question.holeId,
            value: {
              kind: "use",
              option: { optionId: "trip", procedureRef: option.procedureRef },
            },
          },
        ]);
      },
      doRollDaggerDamage({ dagger, sneakFirst, sneakSecond }) {
        const question = hole("rolledDice");
        if (!("damageDice" in question) || !("attackDamageRiders" in question))
          throw new Error(
            "Expected the Dagger and Sneak Attack damage groups.",
          );
        expect(question.damageDice.groups).toEqual([
          { dice: 1, dieSize: 4 },
          { dice: 2, dieSize: 6 },
        ]);
        expect(question.attackDamageRiders).toMatchObject([
          {
            procedureRef: requireCharacterUnitProcedureRefForTest(
              session,
              R,
              "rogue_sneak_attack",
            ),
            damage: { dice: 2, dieSize: 6 },
          },
        ]);
        answer([
          damageRollFillWithGroups(question, [
            [dagger],
            [sneakFirst, sneakSecond],
          ]),
        ]);
      },
      doFailTrip() {
        const save = hole("savingThrowOutcome");
        expect(save).toMatchObject({
          ability: "dex",
          dc: { kind: "fixed", dc: 14 },
          targetIds: [V],
        });
        answer([
          savingThrowOutcomeFill(save, [
            { targetId: V, succeeded: false, withoutRoll: true },
          ]),
        ]);
      },
      doReleaseRay() {
        const { next, choice } = interrupt(W);
        if (choice.subject.command !== "releaseReadiedSpell")
          throw new Error("Expected the offered Ready Ray release.");
        ray = choice.subject;
        accept(
          settleBattleRuntimeTransactionWithProcedure({
            session,
            transaction,
            operation: {
              kind: "interruptDecision",
              fill: interruptDecisionFill(next.decisionHole, {
                kind: "resolve",
                responderId: W,
                choice: {
                  kind: "releaseReadiedSpell",
                  procedureRef: ray.procedureRef,
                  fills: [],
                },
              }),
            },
            procedure: { subject: ray, implementationId, resolve: resolveRay },
          }),
        );
      },
      doTargetRay() {
        expect(ordinary().replaySubject).toEqual(ray);
        const question = hole("targetChoice");
        const target = spellTargetFill(question, "ray_of_frost", W, R);
        answer([
          {
            ...target,
            spatialFacts: [
              ...(target.spatialFacts ?? []),
              ...damageSourceFactsAsAsked(question, {
                nearSourceId: W,
                reactorIds: [R, V],
                reactorSeesSource: true,
              }).filter(({ reactorId }) => reactorId === R),
            ],
          },
        ]);
      },
      doRestoreRay() {
        expect(ordinary().replaySubject).toEqual(ray);
        const before = hole("attackRoll");
        const active = currentInterruptCheckpoint(
          session.state,
        )?.activeInterrupt;
        expect(active).toMatchObject({
          procedureRouteId: expect.any(String),
          subject: ray,
        });
        const retained = Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        );
        expect(
          restoreBattleRuntimeContinuation(structuredClone(retained)),
        ).toMatchObject({
          _tag: "Failure",
          failure: "The selected procedure dependency is unavailable.",
        });
        const restored = Result.getOrThrow(
          restoreBattleRuntimeContinuation(
            structuredClone(retained),
            undefined,
            new Map([[implementationId, resolveRay]]),
          ),
        );
        expect(restored.session.state).toEqual(session.state);
        expect(restored.transaction).not.toBeNull();
        ({ session, transaction } = restored);
        expect(ordinary().replaySubject).toEqual(ray);
        expect(hole("attackRoll")).toEqual(before);
      },
      doRejectRay() {
        const question = hole("attackRoll");
        const before = session.state;
        const rejected = settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: {
            kind: "ordinarySubject",
            subject: ordinary().replaySubject,
            fills: [attackRollFill(question, { total: 15.5, naturalD20: 15 })],
          },
        });
        if (rejected.tag !== "invalid" || rejected.transaction === null)
          throw new Error(
            `Expected a fractional roll refusal with a pending transaction, got ${rejected.tag}.`,
          );
        expect(rejected.resolution.message).toContain(
          "outside the d20 attack-roll protocol",
        );
        session = rejected.resolution.session;
        transaction = rejected.transaction;
        expect(session.state).toEqual(before);
        expect(ordinary().replaySubject).toEqual(ray);
        expect(hole("attackRoll")).toEqual(question);
      },
      doHitRay() {
        const question = hole("attackRoll");
        expect(question.attackBonus).toBe(5);
        answer([attackRollFill(question, { total: 20, naturalD20: 15 })]);
      },
      doRollRayDamage({ cold }) {
        const question = hole("rolledDice");
        expect(question.label).toBe("Spell damage (1d8-cold)");
        answer([damageRollFillWithGroups(question, [[cold]])]);
      },
      doDeclineRayResponse: () => decline(R),
      doRebukeDagger({ fireFirst, fireSecond }) {
        const { next, choice } = interrupt(V);
        if (choice.subject.command !== "castTriggeredReactionSpell")
          throw new Error("Expected the victim's offered Hellish Rebuke.");
        expect(choice.initialHoles.map(({ kind }) => kind)).toEqual([
          "savingThrowOutcome",
          "rolledDice",
        ]);
        const save = findHole(choice.initialHoles, "savingThrowOutcome");
        const dice = findHole(choice.initialHoles, "rolledDice");
        expect(save).toMatchObject({
          ability: "dex",
          dc: { kind: "fixed", dc: 13 },
        });
        const trigger = currentInterruptCheckpoint(session.state);
        if (trigger?.trigger !== "afterDamage")
          throw new Error("Expected the damage that triggered Rebuke.");
        expect(trigger).toMatchObject({ damageSourceId: R, damagedId: V });
        const targetId = trigger.damageSourceId;
        expect(dice.label).toBe("Spell damage (2d10-fire)");
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(next.decisionHole, {
            kind: "resolve",
            responderId: V,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [
                {
                  ...savingThrowOutcomeFill(save, [
                    { targetId, succeeded: true, withoutRoll: true },
                  ]),
                  spatialFacts: damageSourceFactsAsAsked(save, {
                    nearSourceId: V,
                    reactorIds: [R],
                    reactorSeesSource: true,
                  }),
                },
                damageRollFillWithGroups(dice, [[fireFirst, fireSecond]]),
              ],
            },
          }),
        });
      },
      doDeclineRebukeResponse: () => decline(R),
      doRogueEndTurn: () =>
        start(
          findAct(session, {
            tag: "runtimeCommand",
            command: "endTurn",
            actorId: R,
          }).subject,
        ),
      getState() {
        const state = session.state;
        const next = frontier();
        const checkpoint = currentInterruptCheckpoint(state);
        const damage =
          next?.kind === "interruptDecision" &&
          checkpoint?.trigger === "afterDamage"
            ? checkpoint.damageResult
            : undefined;
        const receipt =
          damage === undefined
            ? {
                source: "",
                target: "",
                amount: 0,
                hpLoss: 0,
                hitTotal: 0,
                hitNaturalD20: 0,
              }
            : {
                source: role(damage.sourceId),
                target: role(damage.targetId),
                amount: damage.amount,
                hpLoss: damage.hpLoss,
                hitTotal: damage.hit?.total ?? 0,
                hitNaturalD20:
                  damage.hit === undefined
                    ? 0
                    : selectedD20TestNaturalD20(damage.hit.d20TestRoll),
              };

        const rogue = creature(session, R);
        const victim = creature(session, V);
        const wizard = creature(session, W);
        const slots = (actor: typeof rogue) => {
          const spellcasting = actor.origin.spellcasting;
          if (spellcasting === undefined)
            throw new Error("Expected spell slot pools.");
          return spellcasting.spellSlots.reduce(
            (sum, { expended }) => sum + expended,
            0,
          );
        };
        return {
          actor: role(snapshotBattle(state).currentActorId),
          frontier:
            next?.kind === "interruptDecision"
              ? [
                  next.trigger,
                  ...next.choices.map((choice) =>
                    [
                      role(interruptChoiceResponderId(choice)),
                      choice.kind === "nestedProcedure"
                        ? choice.subject.command
                        : choice.kind,
                    ].join(":"),
                  ),
                ].join(":")
              : next?.kind === "holes"
                ? next.holes.map(({ kind }) => kind).join(",")
                : "settled",
          rogueHp: rogue.hp,
          rogueSpeedDelta: rogue.activeEffects.reduce(
            (sum, effect) =>
              effect.kind === "speedModifier" &&
              effect.change.kind === "delta" &&
              effect.sourceCombatantId === W
                ? sum + effect.change.deltaFeet
                : sum,
            0,
          ),
          warlockHp: victim.hp,
          warlockTempHp: victim.tempHp,
          wizardReady: state.readiedSpells.has(W),
          wizardConcentrating: wizard.concentration !== null,
          wizardReaction: wizard.reactionAvailable,
          rogueReaction: rogue.reactionAvailable,
          warlockReaction: victim.reactionAvailable,
          wizardSlots: slots(wizard),
          rogueSlots: slots(rogue),
          warlockSlots: slots(victim),
          actionSpent: state.currentTurnResources.actionTakenThisTurn,
          prone: hasCondition(
            combatantConditions(BATTLE_WITHOUT_AURAS, victim),
            "prone",
          ),
          receipt,
        };
      },
    };
  });
}

function creature(session: BattleRuntimeSession, id: CombatantId) {
  const actor = session.state.combatants.get(id);
  if (actor?.origin.kind !== "character")
    throw new Error(`Expected character ${id}.`);
  return { ...actor, origin: actor.origin };
}

function decodeView(raw: unknown) {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const receipt = quintRecordField(view, "receipt");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: view.actor,
    frontier: view.frontier,
    rogueHp: count("rogueHp"),
    rogueSpeedDelta: count("rogueSpeedDelta"),
    warlockHp: count("warlockHp"),
    warlockTempHp: count("warlockTempHp"),
    wizardReady: booleanField(view, "wizardReady"),
    wizardConcentrating: booleanField(view, "wizardConcentrating"),
    wizardReaction: booleanField(view, "wizardReaction"),
    rogueReaction: booleanField(view, "rogueReaction"),
    warlockReaction: booleanField(view, "warlockReaction"),
    wizardSlots: count("wizardSlots"),
    rogueSlots: count("rogueSlots"),
    warlockSlots: count("warlockSlots"),
    actionSpent: booleanField(view, "actionSpent"),
    prone: booleanField(view, "prone"),
    receipt: {
      source: receipt.source,
      target: receipt.target,
      amount: numberFromQuintInt(receipt.amount, "amount"),
      hpLoss: numberFromQuintInt(receipt.hpLoss, "hpLoss"),
      hitTotal: numberFromQuintInt(receipt.hitTotal, "hitTotal"),
      hitNaturalD20: numberFromQuintInt(receipt.hitNaturalD20, "hitNaturalD20"),
    },
  };
}

it.each(["initNoTempHp", "initPartialTempHp", "initFullTempHp"] as const)(
  "matches Quint for Trip, restored Core Ray and Hellish Rebuke (%s)",
  async (init) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-trip-ray-rebuke.mbt.qnt",
      ),
      init,
      step: "step",
      driver: driver(),
      maxSteps: 19,
      needsAllSteps: true,
      stateCheck: stateCheck(decodeView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
