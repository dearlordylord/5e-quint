import { statBlockId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { proficiencyBonus } from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";
import { expect, it } from "vitest";
import { battleAdmittedSpellPresentations } from "./battle-act-composition.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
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
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testCharacterD20Statistics,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import {
  interruptChoiceResponderId,
  type BattleFill,
  type BattleHole,
} from "./battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { shieldRay } from "./lab1349-paid-owner/rule-ray.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const RAY = combatantId("shield-touch-ray-wizard");
const TOUCH = combatantId("shield-touch-caster");
const BANDIT = combatantId("shield-touch-target");
const implementations = [
  {
    name: "Core",
    implementationId: "lab1349/touch-ready-ray-shield-quint",
    resolve: resolveCoreReadiedSpell,
  },
  { name: "Shield from its rule file", ...shieldRay },
];

const actions = {
  init: {},
  readyRay: {},
  endRayTurn: {},
  startTouch: {},
  targetTouch: {},
  rollTouch: { natural: mbtPickSchemas.int },
  releaseRay: {},
  targetRay: {},
  rollRay: { natural: mbtPickSchemas.int },
  restoreShield: {},
  refuseStaleRayRoll: {},
  acceptFreeShield: {},
  rollTouchDamage: { die: mbtPickSchemas.int },
  endTouchTurn: {},
} as const;

type Frontier = BattleCheckpointFrontierEnvelope["frontier"];
type Interrupt = Extract<Frontier, { kind: "interruptDecision" }>;
type RayRelease = Extract<
  BattleSubject,
  { tag: "runtimeCommand"; command: "releaseReadiedSpell" }
>;
type AttackFill = Extract<BattleFill, { kind: "attackRoll" }>;
type Pending = {
  readonly transaction: BattlePendingTransaction;
  readonly frontier: Exclude<Frontier, { kind: "acts" }>;
};

function actorName(id: CombatantId) {
  if (id === RAY) return "Ray wizard";
  if (id === TOUCH) return "Touch wizard";
  if (id === BANDIT) return "Bandit";
  throw Error(`Unexpected combatant ${id}.`);
}

function initialBattle() {
  const wizard = unitLibrary.requireUnit("class_wizard");
  const initiate = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation" ||
    initiate.kind !== "feat"
  ) {
    throw Error("Expected Wizard Spellcasting and Magic Initiate (Wizard).");
  }
  const shield = spellRecord("shield");
  const bandit = Option.getOrThrow(
    statBlockCatalog.getStatBlock(statBlockId("stat_block_bandit")),
  );
  const cantrips = [
    spellRecord("acid_splash"),
    spellRecord("mage_hand"),
  ] as const;
  return startBattleSessionRight({
    battleId: battleId("touch-ready-ray-shield-quint"),
    combatants: [
      characterSeed({
        combatantId: RAY,
        initiative: 20,
        maxHp: 8,
        currentHp: 8,
        attack: null,
        classLevels: [{ className: "wizard", level: 1 }],
        d20Statistics: testCharacterD20Statistics({ int: 14, con: 14 }),
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [spellRecord("ray_of_frost")],
            preparedSpells: [],
            spellSlots: [{ spellLevel: 1, count: 2 }],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: 2,
          },
        },
      }),
      characterSeed({
        combatantId: TOUCH,
        initiative: 15,
        maxHp: 28,
        currentHp: 16,
        attack: null,
        classLevels: [{ className: "wizard", level: 5 }],
        d20Statistics: testCharacterD20Statistics({
          dex: 10,
          con: 14,
          int: 16,
        }),
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("vampiric_touch")],
            spellSlots: [
              { spellLevel: 1, count: 4 },
              { spellLevel: 2, count: 3 },
              { spellLevel: 3, count: 2 },
            ],
          }),
          proficiencyBonus: proficiencyBonus(3),
          spellAccesses: [
            {
              source: {
                tag: "feat",
                sourceUnit: initiate,
                spellList: {
                  className: "wizard",
                  ...classSpellListForSpellcastingClassRecord(wizard),
                },
              },
              spellcastingAbilityModifier: 3,
              cantrips,
              levelOneSpell: shield,
            },
          ],
        },
        characterUnitRefs: [initiate, shield, ...cantrips].map((unit) => ({
          unit,
          supportProfiles: [],
        })),
        resources: [
          {
            unit: initiate,
            spellAccessFreeCast: { spellId: shield.id, count: 1 },
            usesRemaining: 1,
          },
        ],
      }),
      statBlockCreatureInit({
        combatantId: BANDIT,
        initiative: 10,
        // The SRD Bandit can be Medium or Small. This combatant is Medium.
        statBlock: {
          ...bandit,
          statBlock: { ...bandit.statBlock, size: "medium" },
        },
      }),
    ],
  });
}

function createDriver({
  implementationId,
  resolve,
}: (typeof implementations)[number]) {
  let session: BattleRuntimeSession;
  let pending: Pending | null = null;
  let touchSubject: BattleSubject | null = null;
  let raySubject: RayRelease | null = null;
  let acceptedRayRoll: AttackFill | null = null;
  let enteredRay = false;
  let selectedRay = false;

  function creature(id: CombatantId) {
    const value = session.state.combatants.get(id);
    if (value === undefined) throw Error(`Missing ${actorName(id)}.`);
    return value;
  }

  const resolveRay: BattleProcedureRoute["resolve"] = ({
    input,
    interruptRouteOptions,
  }) => {
    const { subject } = input;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedSpell" ||
      raySubject === null ||
      !sameBattleSubject(subject, raySubject)
    ) {
      throw Error("The selected Core resolver must receive the offered Ray.");
    }
    enteredRay = true;
    return resolve({ ...input, subject }, interruptRouteOptions);
  };

  const dependencies = new Map([[implementationId, resolveRay]]);

  function submit(operation: BattleRuntimeTransactionOperation) {
    return settleBattleRuntimeTransaction({
      session,
      transaction: pending?.transaction ?? null,
      operation,
      interruptProcedureDeployment: {
        dependencies,
        selectOfferedInterruptProcedure(subject) {
          if (
            subject.tag !== "runtimeCommand" ||
            subject.command !== "releaseReadiedSpell"
          )
            return undefined;
          if (
            selectedRay ||
            raySubject === null ||
            !sameBattleSubject(subject, raySubject)
          ) {
            throw Error("Only the original offered Ray may select Core.");
          }
          selectedRay = true;
          return implementationId;
        },
      },
    });
  }

  function returnedFrontier(
    transaction: BattlePendingTransaction,
    expected: Frontier,
  ): Pending {
    const view = battlePendingTransactionEnvelopeForSession(
      transaction,
      session,
    );
    if (view.tag !== "valid" || view.envelope.frontier.kind === "acts")
      throw Error("Expected a current question in the returned transaction.");
    expect(view.envelope.frontier).toEqual(expected);
    if (expected.kind === "acts")
      throw Error("No pending question was returned.");
    return { transaction, frontier: expected };
  }

  function accept(result: BattleRuntimeTransactionResult) {
    if (result.tag !== "needsHoles" && result.tag !== "settled") {
      const diagnostic =
        result.resolution.tag === "invalid" ? result.resolution.message : "";
      throw Error(
        `Expected an accepted operation, got ${result.tag}: ${diagnostic}`,
      );
    }
    session = result.resolution.session;
    pending =
      result.tag === "needsHoles"
        ? returnedFrontier(
            result.transaction,
            result.resolution.envelope.frontier,
          )
        : null;
  }

  function start(subject: BattleSubject) {
    expect(pending).toBeNull();
    accept(submit({ kind: "ordinarySubject", subject, fills: [] }));
  }

  function endTurn(actorId: CombatantId) {
    start(
      findAct(session, { tag: "runtimeCommand", command: "endTurn", actorId })
        .subject,
    );
  }

  function ordinary() {
    if (pending?.frontier.kind !== "holes")
      throw Error("Expected an ordinary question.");
    return pending.frontier;
  }

  function interrupt(): Interrupt {
    if (pending?.frontier.kind !== "interruptDecision")
      throw Error("Expected a Reaction choice.");
    return pending.frontier;
  }

  function hole<const Kind extends BattleHole["kind"]>(kind: Kind) {
    return findHole(ordinary().holes, kind);
  }

  function answer(fill: BattleFill) {
    accept(
      submit({
        kind: "ordinarySubject",
        subject: ordinary().replaySubject,
        fills: [fill],
      }),
    );
  }

  function answerAttack(natural: number, bonus: number) {
    const question = hole("attackRoll");
    expect(question.attackBonus).toBe(bonus);
    const fill = attackRollFill(question, {
      naturalD20: natural,
      total: natural + bonus,
    });
    answer(fill);
    return fill;
  }

  function shieldPayments(frontier: Interrupt) {
    const spells = battleAdmittedSpellPresentations(session);
    return frontier.choices.map((choice) => {
      if (
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "castTriggeredReactionSpell" ||
        choice.subject.reactorId !== TOUCH
      ) {
        throw Error("Expected the Touch wizard's Shield reaction choices.");
      }
      const { procedureRef } = choice.subject;
      const spell = spells.find(
        (candidate) => candidate.procedureRef === procedureRef,
      );
      if (spell?.invocation.spellId !== "shield")
        throw Error("The offered defense did not bind Shield.");
      return { procedureRef, payment: spell.invocation.tag };
    });
  }

  function questionView() {
    const frontier = pending?.frontier;
    if (frontier === undefined)
      return {
        question: "acts",
        owner: "",
        shieldPayments: "",
        triggeringRoll: 0,
      };
    if (frontier.kind === "holes") {
      const { replaySubject, holes } = frontier;
      expect(holes).toHaveLength(1);
      const touch =
        touchSubject !== null && sameBattleSubject(replaySubject, touchSubject);
      if (!touch) {
        expect(raySubject).not.toBeNull();
        expect(replaySubject).toEqual(raySubject);
      }
      return {
        question: holes[0].kind,
        owner: touch ? "Vampiric Touch" : "Ready Ray",
        shieldPayments: "",
        triggeringRoll: 0,
      };
    }

    const checkpoint = currentInterruptCheckpoint(session.state);
    if (checkpoint?.trigger !== "attackHit")
      throw Error("Expected the attack that opened this response window.");
    const owner = interruptChoiceResponderId(frontier.choices[0]);
    if (owner === RAY) {
      expect(checkpoint).toMatchObject({
        attackerId: TOUCH,
        targetId: BANDIT,
        continuation: { subject: touchSubject },
      });
    } else {
      expect(checkpoint).toMatchObject({
        attackerId: RAY,
        targetId: TOUCH,
        attackRollHoleId: acceptedRayRoll?.holeId,
        attackRoll: { total: acceptedRayRoll?.value.total },
      });
    }
    return {
      question: frontier.trigger,
      owner: actorName(owner),
      shieldPayments:
        owner === TOUCH
          ? shieldPayments(frontier)
              .map(({ payment }) => payment)
              .sort()
              .join(",")
          : "",
      triggeringRoll: Number(checkpoint.attackRoll.total),
    };
  }

  return {
    init() {
      session = initialBattle();
      pending = null;
      touchSubject = null;
      raySubject = null;
      acceptedRayRoll = null;
      enteredRay = false;
      selectedRay = false;
    },
    readyRay() {
      const procedureRef = requireCharacterSpellProcedureRefForTest(
        session,
        RAY,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      );
      start(
        findAct(session, {
          tag: "actionSpell",
          actorId: RAY,
          procedureRef,
          mode: { tag: "ready", trigger: "attackHit" },
        }).subject,
      );
    },
    endRayTurn() {
      endTurn(RAY);
    },
    startTouch() {
      const procedureRef = requireCharacterSpellProcedureRefForTest(
        session,
        TOUCH,
        spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
      );
      touchSubject = findAct(session, {
        tag: "actionSpell",
        actorId: TOUCH,
        procedureRef,
        mode: { tag: "cast" },
      }).subject;
      start(touchSubject);
    },
    targetTouch() {
      answer(
        spellTargetFill(hole("targetChoice"), "vampiric_touch", TOUCH, BANDIT),
      );
    },
    rollTouch({ natural }: { readonly natural: number }) {
      answerAttack(natural, 6);
    },
    releaseRay() {
      const frontier = interrupt();
      expect(frontier.choices).toHaveLength(1);
      const [choice] = frontier.choices;
      if (
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "releaseReadiedSpell" ||
        choice.subject.readiedSpellCasterId !== RAY
      ) {
        throw Error("Ready did not offer Ray wizard's release.");
      }
      raySubject = choice.subject;
      accept(
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "resolve",
            responderId: RAY,
            choice: {
              kind: "releaseReadiedSpell",
              procedureRef: raySubject.procedureRef,
              fills: [],
            },
          }),
        }),
      );
      expect(selectedRay).toBe(true);
      expect(enteredRay).toBe(true);
    },
    targetRay() {
      answer(spellTargetFill(hole("targetChoice"), "ray_of_frost", RAY, TOUCH));
    },
    rollRay({ natural }: { readonly natural: number }) {
      acceptedRayRoll = answerAttack(natural, 4);
    },
    restoreShield() {
      if (pending === null)
        throw Error("Expected the Shield decision to persist.");
      const before = pending.frontier;
      const beforeState = session.state;
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(session, pending.transaction),
      );
      const withoutRay = restoreBattleRuntimeContinuation(
        structuredClone(retained),
      );
      expect(Result.isFailure(withoutRay)).toBe(true);
      const restored = Result.getOrThrow(
        restoreBattleRuntimeContinuation(
          structuredClone(retained),
          undefined,
          dependencies,
        ),
      );
      if (restored.transaction === null)
        throw Error("Restoring Shield lost the pending transaction.");
      session = restored.session;
      expect(session.state).toEqual(beforeState);
      const view = battlePendingTransactionEnvelopeForSession(
        restored.transaction,
        session,
      );
      if (
        view.tag !== "valid" ||
        view.envelope.frontier.kind !== "interruptDecision"
      )
        throw Error("Restoring Ray did not recover the Shield choice.");
      expect(view.envelope.frontier).toEqual(before);
      pending = {
        transaction: restored.transaction,
        frontier: view.envelope.frontier,
      };
    },
    refuseStaleRayRoll() {
      if (acceptedRayRoll === null || raySubject === null)
        throw Error("Expected the superseded Ray attack answer.");
      const before = interrupt();
      const beforeState = session.state;
      const refused = submit({
        kind: "ordinarySubject",
        subject: raySubject,
        fills: [acceptedRayRoll],
      });
      if (refused.tag !== "invalid" || refused.transaction === null)
        throw Error(
          `Expected a recoverable refusal of the stale Ray roll, got ${refused.tag}.`,
        );
      session = refused.resolution.session;
      expect(session.state).toEqual(beforeState);
      expect(refused.resolution.envelope.frontier).toEqual(before);
      pending = returnedFrontier(
        refused.transaction,
        refused.resolution.envelope.frontier,
      );
    },
    acceptFreeShield() {
      const frontier = interrupt();
      const [shield] = shieldPayments(frontier);
      expect(shield?.payment).toBe("spellAccessFreeCast");
      if (shield === undefined)
        throw Error("Expected the offered free Shield.");
      accept(
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "resolve",
            responderId: TOUCH,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef: shield.procedureRef,
              fills: [],
            },
          }),
        }),
      );
    },
    rollTouchDamage({ die }: { readonly die: number }) {
      expect(ordinary().replaySubject).toEqual(touchSubject);
      const damage = hole("rolledDice");
      expect(damage.label).toBe("Spell damage (3d6-necrotic)");
      answer(damageRollFillWithGroups(damage, [[die, die, die]]));
    },
    endTouchTurn() {
      endTurn(TOUCH);
    },
    getState() {
      const { state } = session;
      const touch = creature(TOUCH);
      const ray = creature(RAY);
      const actor = currentActorId(state);
      if (
        touch.origin.kind !== "character" ||
        ray.origin.kind !== "character"
      ) {
        throw Error("Expected both Wizards and an active combatant.");
      }
      const touchSlots = touch.origin.spellcasting?.spellSlots;
      const first = touchSlots?.find(({ spellLevel }) => spellLevel === 1);
      const third = touchSlots?.find(({ spellLevel }) => spellLevel === 3);
      const raySlots = ray.origin.spellcasting?.spellSlots;
      const freeShield = touch.origin.resources[0]?.usesRemaining;
      if (
        touchSlots === undefined ||
        first === undefined ||
        third === undefined ||
        raySlots === undefined ||
        freeShield === undefined
      )
        throw Error("Expected the Wizards' slots and the Magic Initiate use.");
      expect(first.count - first.expended).toBeGreaterThan(0);
      const rayReady = state.readiedSpells.has(RAY);
      return {
        actor: actorName(actor),
        ...questionView(),
        actionSpent: state.currentTurnResources.actionTakenThisTurn,
        touchHp: Number(touch.hp),
        banditHp: Number(creature(BANDIT).hp),
        touchAC: Number(collectedArmorClass(state, touch)),
        raySpeedEffects: touch.activeEffects.filter(
          (effect) =>
            effect.kind === "speedModifier" && effect.sourceCombatantId === RAY,
        ).length,
        touchLevelOneSpent: Number(first.expended),
        touchLevelThreeSpent: Number(third.expended),
        touchTotalSlotsSpent: touchSlots.reduce(
          (total, slot) => total + slot.expended,
          0,
        ),
        raySlotsSpent: raySlots.reduce(
          (total, slot) => total + slot.expended,
          0,
        ),
        magicInitiateUses: Number(freeShield),
        touchReaction: touch.reactionAvailable,
        rayReaction: ray.reactionAvailable,
        touchConcentrating: touch.concentration !== null,
        rayCanRelease:
          rayReady && ray.reactionAvailable && ray.concentration !== null,
        rayFinishedHolding: !rayReady && ray.concentration === null,
      };
    },
  };
}

function quintView(raw: unknown) {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const count = (key: string) => numberFromQuintInt(view[key], key);
  const text = (key: string) => {
    const value = view[key];
    if (typeof value !== "string") throw Error(`Expected a string at ${key}.`);
    return value;
  };
  return {
    actor: text("actor"),
    question: text("question"),
    owner: text("owner"),
    shieldPayments: text("shieldPayments"),
    triggeringRoll: count("triggeringRoll"),
    actionSpent: booleanField(view, "actionSpent"),
    touchHp: count("touchHp"),
    banditHp: count("banditHp"),
    touchAC: count("touchAC"),
    raySpeedEffects: count("raySpeedEffects"),
    touchLevelOneSpent: count("touchLevelOneSpent"),
    touchLevelThreeSpent: count("touchLevelThreeSpent"),
    touchTotalSlotsSpent: count("touchTotalSlotsSpent"),
    raySlotsSpent: count("raySlotsSpent"),
    magicInitiateUses: count("magicInitiateUses"),
    touchReaction: booleanField(view, "touchReaction"),
    rayReaction: booleanField(view, "rayReaction"),
    touchConcentrating: booleanField(view, "touchConcentrating"),
    rayCanRelease: booleanField(view, "rayCanRelease"),
    rayFinishedHolding: booleanField(view, "rayFinishedHolding"),
  };
}

it.each(implementations)(
  "restores Shield against the selected Ready Ray and finishes the same Vampiric Touch ($name)",
  async (implementation) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-touch-ready-ray-shield.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, () => createDriver(implementation)),
      maxSteps: 13,
      needsAllSteps: true,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
