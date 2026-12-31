// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SAVING_THROW BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-saving-throw magic-item.held-last-charge-destruction
// RAW: .references/srd-5.2.1/magic-items.md, "Wand of Paralysis": "expend 1
// charge to cause a thin blue ray to streak from the tip toward a creature you
// can see within 60 feet of yourself. The target must succeed on a DC 15
// Constitution saving throw or have the Paralyzed condition for 1 minute. At
// the end of each of the target's turns, it repeats the save, ending the effect
// on itself on a success." "If you expend the wand's last charge, roll 1d20. On
// a 1, the wand crumbles into ashes and is destroyed."
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  ELAPSED_TIME_TICKS_PER_MINUTE,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { DieRollResult, Hp, movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "../antimagic-field.test-support.ts";
import {
  battleAreaId,
  battleId,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  initiativeScore,
  rageResource,
  removeBattleCombatantsRight,
  requireCharacterUnitProcedureRefForTest,
  requireNeedsHoles,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
} from "../battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "../battle-runtime-transaction.ts";
import { battleTable } from "../battle-table.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import {
  chargedItemActs,
  chargedItemSaveFill,
  heldChargedItemSeed,
} from "../held-charged-item.test-support.ts";
import { withUnhinderedMovement } from "../freedom-of-movement.test-support.ts";
import {
  pendingHolesRoundTrip,
  snapshotRoundTrip,
} from "../stat-block-attack-rider.test-support.ts";
import { heldItemActivationOutcome } from "../held-item-activation-outcome.ts";
import type { BattleRuntimeSession, CombatantId } from "../index.ts";
import { SpellCombiningKeySchema } from "../procedure-execution/spell-combining-key.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { removeBattleRuntimeCombatants } from "./api-lifecycle.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { resolveHeldItemChargeActivation } from "./held-item-charge-activation.ts";
import {
  fillActivation,
  recovery,
} from "./held-item-charge-activation.test-support.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";

const WAND = "magic_item_wand_of_paralysis";
const holderId = combatantId("wand-holder");
const targetId = combatantId("wand-target");

type Seed = Omit<Partial<Parameters<typeof characterSeed>[0]>, "combatantId">;
type Combatant = Parameters<
  typeof startBattleSessionRight
>[0]["combatants"][number];

function wandSession({
  charges = 7,
  holder = {},
  target = characterSeed({
    combatantId: targetId,
    initiative: 10,
    currentHp: 20,
    maxHp: 20,
  }),
  change,
}: {
  readonly charges?: number;
  readonly holder?: Seed;
  readonly target?: Combatant;
  readonly change?: Parameters<typeof heldChargedItemSeed>[3];
} = {}): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("battle:wand-of-paralysis"),
    combatants: [
      heldChargedItemSeed(
        WAND,
        charges,
        { initiative: 20, ...holder, combatantId: holderId },
        change,
      ),
      target,
    ],
  });
}

function ray(session: BattleRuntimeSession) {
  const [act, ...others] = chargedItemActs(session);
  if (act === undefined || others.length > 0)
    throw new Error("Expected the wand's one ray.");
  return act;
}

/** Answers the ray's save and, if one is asked for, the wand's d20. */
function afterRay(
  session: BattleRuntimeSession,
  succeeded: boolean,
  { d20, at = targetId }: { d20?: number; at?: CombatantId } = {},
): BattleState {
  const { subject, hole } = ray(session);
  const table = battleTable(session);
  table.answer(subject);
  const save = chargedItemSaveFill(hole, at, { succeeded });
  const answer =
    d20 === undefined
      ? save
      : damageRollFillWithGroups(
          table.hole(table.answer(subject, save), "rolledDice"),
          [[d20]],
        );
  const result = table.tryAnswer(subject, answer);
  if (result.tag !== "settled")
    throw new Error(`Expected the ray to settle, got ${result.tag}.`);
  return result.session.state;
}

function refusal(
  session: BattleRuntimeSession,
  fills: readonly BattleFill[],
): string | undefined {
  const { subject } = ray(session);
  const result = resolveBattleSubject({ state: session.state, subject, fills });
  return result.tag === "invalid" ? result.message : undefined;
}

const isParalyzed = (state: BattleState, id = targetId) =>
  hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "paralyzed",
  );

function pool(state: BattleState) {
  const holder = state.combatants.get(holderId);
  if (!isCharacterBattleCreatureState(holder))
    throw new Error("Expected the wand's holder.");
  return holder.origin.heldItemChargePool?.disposition;
}

function endTurn(
  session: BattleRuntimeSession,
  state: BattleState,
  actorId: CombatantId,
  answer?: (
    hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  ) => boolean,
): BattleState {
  const subject = {
    tag: "runtimeCommand",
    actorId,
    command: "endTurn",
  } as const;
  const input = battleRuntimeSessionWithState(session, state);
  const first = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [],
  });
  if (first.tag === "resolved" && answer === undefined) return first.state;
  if (first.tag !== "needsHoles" || answer === undefined)
    throw new Error(`Unexpected end of the turn: ${first.tag}.`);
  const [hole] = battleResolutionHolesForTest(first);
  if (hole?.kind !== "savingThrowOutcome")
    throw new Error("Expected the repeated save.");
  const second = resolveBattleSubject({
    state: input.state,
    subject,
    fills: [
      {
        kind: "savingThrowOutcome",
        holeId: hole.holeId,
        value: {
          outcomes: [
            { targetId: actorId, succeeded: answer(hole), withoutRoll: true },
          ],
        },
      },
    ],
  });
  if (second.tag !== "resolved")
    throw new Error(`Expected the turn to end, got ${second.tag}.`);
  return second.state;
}

function monster(id: string) {
  return statBlockCreatureInit({
    statBlock: assertStatBlockForTest(statBlockCatalog, statBlockId(id)),
    initiative: 10,
  });
}

function targetConcentrates(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(targetId, {
      ...requireCombatant(session.state, targetId),
      concentration: {
        effectKind: "spellEffect",
        sourceProcedureRef: battleProcedureExecutionRefForTest("held-spell"),
      },
    }),
  });
}

describe("a Wand of Paralysis", () => {
  test("asks one visible creature for a DC 15 Constitution save, for a charge and the Magic action", () => {
    const session = wandSession();
    const { hole } = ray(session);
    expect(hole).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: 15 },
      targetIds: [holderId, targetId],
      targetSpatialFactRequest: { rangeFeet: 60, actorId: holderId },
    });

    const failed = afterRay(session, false);
    expect(isParalyzed(failed)).toBe(true);
    expect(isParalyzed(failed, holderId)).toBe(false);
    expect(pool(failed)).toEqual({ kind: "live", remaining: 6 });
    expect(
      chargedItemActs(battleRuntimeSessionWithState(session, failed)),
    ).toEqual([]);

    const saved = afterRay(session, true);
    expect(isParalyzed(saved)).toBe(false);
    expect(pool(saved)).toEqual({ kind: "live", remaining: 6 });
  });

  test("paralyzes for 1 minute, and the target saves again at the end of its turns", () => {
    const session = wandSession();
    const paralyzed = afterRay(session, false);
    const targetsTurn = endTurn(session, paralyzed, holderId);
    const failedAgain = endTurn(session, targetsTurn, targetId, (hole) => {
      expect(hole).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: 15 },
      });
      return false;
    });
    expect(isParalyzed(failedAgain)).toBe(true);
    expect(
      isParalyzed(endTurn(session, targetsTurn, targetId, () => true)),
    ).toBe(false);

    let { combatants } = paralyzed;
    for (let tick = 1; tick < ELAPSED_TIME_TICKS_PER_MINUTE; tick += 1)
      combatants = tickDurationEffects(combatants).value;
    expect(isParalyzed({ ...paralyzed, combatants })).toBe(true);
    combatants = tickDurationEffects(combatants).value;
    expect(isParalyzed({ ...paralyzed, combatants })).toBe(false);
  });

  test("a second ray replaces the first one's effect, and a save against it changes nothing", () => {
    const session = wandSession();
    const once = afterRay(session, false);
    const again = battleRuntimeSessionWithState(session, {
      ...once,
      currentTurnResources: session.state.currentTurnResources,
    });
    const [first] = requireCombatant(once, targetId).activeEffects;
    const [second, ...others] = requireCombatant(
      afterRay(again, false),
      targetId,
    ).activeEffects;
    expect(others).toEqual([]);
    expect(second).toMatchObject({ kind: "condition", magical: true });
    expect(second?.effectRef).not.toBe(first?.effectRef);
    expect(
      requireCombatant(afterRay(again, true), targetId).activeEffects,
    ).toEqual([first]);
  });

  test("ends the Concentration of a creature it paralyzes", () => {
    const concentrating = targetConcentrates(wandSession());
    const concentration = (succeeded: boolean) =>
      requireCombatant(afterRay(concentrating, succeeded), targetId)
        .concentration;
    expect(concentration(false)).toBeNull();
    expect(concentration(true)).not.toBeNull();
  });

  test("can't paralyze a creature Immune to the condition", () => {
    const target = monster("stat_block_air_elemental");
    const { combatantId: at } = target;
    const state = afterRay(wandSession({ target }), false, { at });
    expect(requireCombatant(state, at).activeEffects).toEqual([]);
  });

  // monsters-A-Z.md, "Satyr": "Magic Resistance".
  test("gives a creature with Magic Resistance Advantage on every save", () => {
    const target = monster("stat_block_satyr");
    const { combatantId: id } = target;
    const session = wandSession({ target });
    const advantage = [{ targetId: id, rollMode: "advantage" }];
    expect(ray(session).hole.targetRollModes).toEqual(advantage);
    const paralyzed = afterRay(session, false, { at: id });
    const satyrsTurn = endTurn(session, paralyzed, holderId);
    const asked = endTurn(session, satyrsTurn, id, (hole) => {
      expect(hole).toMatchObject({ targetRollModes: advantage });
      return true;
    });
    expect(isParalyzed(asked, id)).toBe(false);
  });

  test("paralyzes on after its holder has left the battle, with Magic Resistance on each save", () => {
    const target = monster("stat_block_satyr");
    const { combatantId: id } = target;
    const session = wandSession({ target });
    const paralyzed = afterRay(session, false, { at: id });
    const left = removeBattleRuntimeCombatants({
      session: battleRuntimeSessionWithState(
        session,
        endTurn(session, paralyzed, holderId),
      ),
      combatantIds: [holderId],
    });
    if (Result.isFailure(left)) throw new Error("Expected the holder to go.");
    const { success: alone } = left;
    const saved = retainBattleRuntimeContinuation(alone, null);
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    const pending = requireNeedsHoles(
      resolveBattleSubject({
        state: alone.state,
        subject: { tag: "runtimeCommand", actorId: id, command: "endTurn" },
        fills: [],
      }),
    );

    expect(isParalyzed(alone.state, id)).toBe(true);
    expect(snapshotRoundTrip(alone.state)).toEqual(snapshotBattle(alone.state));
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved.success)),
      ),
    ).toBe(true);
    expect(pendingHolesRoundTrip(pending)).toEqual(
      battleResolutionHolesForTest(pending),
    );
    const freed = endTurn(alone, alone.state, id, (hole) => {
      expect(hole).toMatchObject({
        targetRollModes: [{ targetId: id, rollMode: "advantage" }],
      });
      return true;
    });
    expect(isParalyzed(freed, id)).toBe(false);
  });

  // spells.md, "Bless": "the target adds 1d4 to the attack roll or save". The
  // holder gave the target a Potion of Heroism before it went (ASSUMPTIONS A123).
  test("asks for the save of a creature whose Potion of Heroism outlasts its giver too", () => {
    const session = wandSession();
    const paralyzed = afterRay(session, false);
    const heroic = battleStateWithAllocatedEffectForTest({
      state: endTurn(session, paralyzed, holderId),
      ownerId: targetId,
      effect: {
        kind: "d20RollModifier",
        sourceCombatantId: holderId,
        sourceProcedureRef: battleProcedureExecutionRefForTest("potion"),
        spellCombiningKey: SpellCombiningKeySchema.make("bless"),
        on: ["attack_roll", "saving_throw"],
        delta: { dice: 1, dieSize: 4, sign: "+" },
        skillFilter: { kind: "none" },
        outlivesSource: true,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      },
    });
    const state = removeBattleCombatantsRight({
      state: heroic,
      combatantIds: [holderId],
    });
    const pending = requireNeedsHoles(
      resolveBattleSubject({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: targetId,
          command: "endTurn",
        },
        fills: [],
      }),
    );
    const effect = requireCombatant(state, targetId).activeEffects.find(
      ({ kind }) => kind === "d20RollModifier",
    );

    expect(pendingHolesRoundTrip(pending)).toEqual(
      battleResolutionHolesForTest(pending),
    );
    expect(battleResolutionHolesForTest(pending)).toEqual([
      expect.objectContaining({
        targetBonuses: [
          {
            kind: "rollModifier",
            targetId,
            source: "rollModifierEffect",
            effectRef: effect?.effectRef,
            delta: { dice: 1, dieSize: 4, sign: "+" },
          },
        ],
      }),
    ]);
  });

  // monsters-A-Z.md, "Rakshasa", Greater Magic Resistance: "The rakshasa
  // automatically succeeds on saving throws against spells and other magical
  // effects". ASSUMPTIONS.md A153: it may still choose to fail.
  test("a Rakshasa succeeds without a roll, unless it chooses to fail", () => {
    const target = monster("stat_block_rakshasa");
    const { combatantId: id } = target;
    const session = wandSession({ target });
    const { hole } = ray(session);
    expect(hole).toMatchObject({ targetAutomaticSuccesses: [id] });
    const rolled = chargedItemSaveFill(hole, id, { succeeded: false });
    expect(
      refusal(session, [
        {
          ...rolled,
          value: {
            outcomes: [
              {
                targetId: id,
                succeeded: false,
                d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
              },
            ],
          },
        },
      ]),
    ).toBe(
      `${id} automatically succeeds on this saving throw: give a success without a roll. Whoever plays it can also choose a failure without a roll.`,
    );
    expect(isParalyzed(afterRay(session, true, { at: id }), id)).toBe(false);

    const paralyzed = afterRay(session, false, { at: id });
    expect(isParalyzed(paralyzed, id)).toBe(true);
    const rakshasasTurn = endTurn(session, paralyzed, holderId);
    const freed = endTurn(session, rakshasasTurn, id, (repeated) => {
      expect(repeated).toMatchObject({ targetAutomaticSuccesses: [id] });
      return true;
    });
    expect(isParalyzed(freed, id)).toBe(false);
  });

  // spells.md, "Freedom of Movement": "spells and other magical effects can
  // neither reduce the target's Speed nor cause the target to have the Paralyzed
  // or Restrained conditions".
  test("can't paralyze a creature under Freedom of Movement, which keeps its Concentration", () => {
    const session = targetConcentrates(wandSession());
    const free = battleRuntimeSessionWithState(
      session,
      withUnhinderedMovement(session.state, targetId),
    );
    const failed = afterRay(free, false);
    expect(isParalyzed(failed)).toBe(false);
    expect(requireCombatant(failed, targetId).concentration).not.toBeNull();
    expect(isParalyzed(afterRay(session, false))).toBe(true);
  });

  test("can't target a dead creature, or one inside an Antimagic Field", () => {
    const session = wandSession();
    const suppressed = battleRuntimeSessionWithState(
      session,
      battleStateWithAllocatedEffectForTest({
        state: session.state,
        ownerId: targetId,
        effect: magicSuppressionEmanationEffectTemplateForTest({
          areaId: battleAreaId("wand:antimagic"),
          aura: magicSuppressionEmanationMembershipForTest({
            sourceCombatantId: targetId,
            originIncluded: true,
            nonOriginCombatantIds: [],
          }),
        }),
      }),
    );
    expect(ray(suppressed).hole.targetIds).toEqual([holderId]);

    const target = monster("stat_block_satyr");
    const withSatyr = wandSession({ target });
    const satyr = requireCombatant(withSatyr.state, target.combatantId);
    const dead = battleRuntimeSessionWithState(withSatyr, {
      ...withSatyr.state,
      combatants: new Map(withSatyr.state.combatants).set(satyr.combatantId, {
        ...satyr,
        hp: Hp(0),
      } as typeof satyr),
    });
    expect(ray(dead).hole.targetIds).toEqual([holderId]);
  });

  test("refuses an answer that isn't one listed creature's save", () => {
    const session = wandSession();
    const { hole } = ray(session);
    const fill = chargedItemSaveFill(hole, targetId, { succeeded: false });
    const { spatialFacts: _facts, ...unplaced } = fill;
    const [outcome] = fill.value.outcomes;
    if (outcome === undefined) throw new Error("Expected an outcome.");
    const TARGETS =
      "The held item targets one of the creatures its hole lists.";
    const notAnswered =
      "The saving throw does not answer this held item activation.";
    expect(refusal(session, [unplaced])).toBe(
      "The target requires the table-supplied target evidence its hole asks for.",
    );
    expect(
      refusal(session, [
        {
          ...fill,
          value: { outcomes: [outcome, { ...outcome, targetId: holderId }] },
        },
      ]),
    ).toBe(TARGETS);
    expect(refusal(session, [{ ...fill, value: { outcomes: [] } }])).toBe(
      TARGETS,
    );
    expect(
      refusal(session, [
        chargedItemSaveFill(hole, combatantId("nobody"), { succeeded: false }),
      ]),
    ).toBe(TARGETS);
    const other = ray(wandSession({ charges: 6 })).hole;
    expect(
      refusal(session, [
        chargedItemSaveFill(other, targetId, { succeeded: false }),
      ]),
    ).toBe(notAnswered);
    expect(
      refusal(session, [
        {
          kind: "rolledDice",
          holeId: hole.holeId,
          value: [{ results: [DieRollResult(20)] }],
        },
      ]),
    ).toBe(notAnswered);
  });

  test("takes cover only from the fact that answers its request", () => {
    const session = wandSession();
    const { subject, hole } = ray(session);
    const fill = chargedItemSaveFill(hole, targetId, { succeeded: false });
    const [fact] = fill.spatialFacts ?? [];
    if (fact?.kind !== "unitFeatureVisibleTargetWithinRange")
      throw new Error("Expected the target's fact.");
    const elsewhere = {
      ...fact,
      rangeFeet: movementFeet(30),
      sightFacts: {
        distanceFeet: movementFeet(5),
        cover: "total" as const,
        hasSightLine: true,
        illumination: "brightLight" as const,
      },
    };
    const table = battleTable(session);
    table.answer(subject);
    expect(
      table.tryAnswer(subject, { ...fill, spatialFacts: [fact, elsewhere] })
        .tag,
    ).toBe("settled");
  });

  test("asks a raging holder whether it forced an enemy's save", () => {
    const session = wandSession({
      holder: {
        classLevels: [{ className: "barbarian", level: 1 }],
        attack: null,
        resources: [rageResource()],
        characterUnitRefs: [
          supportedBattleUnitRef(unitLibrary.requireUnit("barbarian_rage")),
        ],
      },
    });
    const rage = resolveBattleSubject({
      state: session.state,
      subject: {
        tag: "unitFeature",
        actorId: holderId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          holderId,
          "barbarian_rage",
        ),
      },
      fills: [],
    });
    if (rage.tag !== "resolved") throw new Error("Expected Rage.");
    const raging = battleRuntimeSessionWithState(session, rage.state);
    const { hole } = ray(raging);
    expect(hole).toMatchObject({
      relationshipFactRequest: {
        kind: "savingThrowTargetIsEnemy",
        actorId: holderId,
      },
    });
    const { relationshipFacts, ...unrelated } = chargedItemSaveFill(
      hole,
      targetId,
      { succeeded: true },
    );
    expect(relationshipFacts).toHaveLength(1);
    expect(refusal(raging, [unrelated])).toBe(
      "Relationship facts must answer the saving throw's request.",
    );
    expect(isParalyzed(afterRay(raging, false))).toBe(true);
  });
});

test("an activation whose condition lasts part of a round isn't playable", () => {
  const { mechanics } = heldChargedItemSeed(WAND, 7, {
    combatantId: holderId,
    initiative: 20,
  }).creatureInit.heldItemChargePool;
  const [{ phase }] = mechanics.activations;
  if (phase.kind !== "save_gate") throw new Error("Expected the ray's save.");
  const { onFail } = phase;
  const lasting = (amount: number) =>
    heldItemActivationOutcome({
      phase: {
        ...phase,
        onFail: {
          ...onFail,
          duration: { kind: "timed", value: { unit: "round", amount } },
        },
      },
    });
  expect(lasting(3)).toMatchObject({ kind: "savingThrow", durationTicks: 3 });
  expect(lasting(0.5)).toBeUndefined();
});

// monsters-A-Z.md, "Aboleth": "Legendary Resistance".
const aboleth = {
  combatantId: combatantId("aboleth"),
  statBlock: assertStatBlockForTest(
    statBlockCatalog,
    statBlockId("stat_block_aboleth"),
  ),
  unitCatalog: unitLibrary,
  initiative: initiativeScore(5),
  inLair: false,
  ammunitionStocks: [],
  conditions: [],
};

/** The same failed save, by a creature that chooses to succeed instead. */
function withLegendaryResistance(
  fill: ReturnType<typeof chargedItemSaveFill>,
): BattleFill {
  return {
    ...fill,
    value: {
      outcomes: fill.value.outcomes.map((outcome) => ({
        ...outcome,
        failedSavingThrowSuccess: { kind: "succeed" as const },
      })),
    },
  };
}

describe("the wand's last charge", () => {
  test.each([
    { d20: 1, disposition: "destroyed" },
    { d20: 2, disposition: "live" },
  ])("a $d20 leaves the wand $disposition", ({ d20, disposition }) => {
    const session = wandSession({ charges: 1 });
    // The ray has already struck: losing the wand doesn't end the paralysis.
    const state = afterRay(session, false, { d20 });
    expect(pool(state)?.kind).toBe(disposition);
    expect(isParalyzed(state)).toBe(true);
  });

  test("takes nothing after its d20", () => {
    const session = wandSession({ charges: 1 });
    const { subject, hole } = ray(session);
    const failed = chargedItemSaveFill(hole, targetId, { succeeded: false });
    expect(
      resolveHeldItemChargeActivation({
        state: session.state,
        subject,
        fills: [failed, failed, failed],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A held item activation asks for nothing after its destruction roll.",
    });
  });

  test("a creature chooses to succeed before the d20 is rolled", () => {
    const session = wandSession({ charges: 1, target: aboleth });
    const { subject, hole } = ray(session);
    const failed = chargedItemSaveFill(hole, aboleth.combatantId, {
      succeeded: false,
    });
    const table = battleTable(session);
    table.answer(subject);
    expect(
      table.hole(table.answer(subject, failed), "savingThrowOutcome"),
    ).toMatchObject({
      holeId: hole.holeId,
      failedSavingThrowSuccesses: [{ rollerId: aboleth.combatantId }],
    });
    const chosen = withLegendaryResistance(failed);
    const roll = table.hole(table.answer(subject, chosen), "rolledDice");
    const settled = table.tryAnswer(
      subject,
      damageRollFillWithGroups(roll, [[20]]),
    );
    if (settled.tag !== "settled") throw new Error("Expected it to settle.");
    expect(isParalyzed(settled.session.state, aboleth.combatantId)).toBe(false);
  });
});

describe("a battle saved in the middle of the ray", () => {
  test("goes on from the ray's save", () => {
    const session = wandSession();
    const { subject, hole } = ray(session);
    const asked = battleTable(session).tryAnswer(subject);
    if (asked.tag !== "needsHoles") throw new Error("Expected the save.");
    const settled = fillActivation(
      recovery(asked),
      subject,
      chargedItemSaveFill(hole, targetId, { succeeded: false }),
    );
    if (settled.tag !== "settled") throw new Error("Expected it to settle.");
    expect(isParalyzed(settled.session.state)).toBe(true);
    expect(pool(settled.session.state)).toEqual({ kind: "live", remaining: 6 });
  });

  test("goes on from the choice of Legendary Resistance", () => {
    const session = wandSession({ charges: 1, target: aboleth });
    const { subject, hole } = ray(session);
    const failed = chargedItemSaveFill(hole, aboleth.combatantId, {
      succeeded: false,
    });
    const table = battleTable(session);
    table.answer(subject);
    const asked = table.tryAnswer(subject, failed);
    if (asked.tag !== "needsHoles") throw new Error("Expected the choice.");
    const rolling = fillActivation(
      recovery(asked),
      subject,
      withLegendaryResistance(failed),
    );
    if (rolling.tag !== "needsHoles") throw new Error("Expected the d20.");
    const { frontier } = rolling.resolution.envelope;
    const settled = fillActivation(
      recovery(rolling),
      subject,
      damageRollFillWithGroups(table.hole(frontier, "rolledDice"), [[20]]),
    );
    if (settled.tag !== "settled") throw new Error("Expected it to settle.");
    expect(isParalyzed(settled.session.state, aboleth.combatantId)).toBe(false);
    expect(pool(settled.session.state)).toEqual({ kind: "live", remaining: 0 });
  });
});

test("a saved battle needs the wand's own procedure", () => {
  const session = wandSession();
  const saved = retainBattleRuntimeContinuation(session, null);
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restore = (state: BattleState) =>
    restoreBattleRuntimeContinuation({
      ...saved.success,
      sessions: saved.success.sessions.map((entry) => ({ ...entry, state })),
    });
  expect(Result.isSuccess(restore(session.state))).toBe(true);

  const holder = session.state.combatants.get(holderId);
  if (!isCharacterBattleCreatureState(holder))
    throw new Error("Expected the wand's holder.");
  const { execution } = holder.origin;
  const state = {
    ...session.state,
    combatants: new Map(session.state.combatants).set(holderId, {
      ...holder,
      origin: {
        ...holder.origin,
        execution: {
          ...execution,
          procedureBindings: execution.procedureBindings.filter(
            ({ procedure }) => procedure.kind !== "heldChargedItem",
          ),
        } as typeof execution,
      },
    }),
  };
  expect(restore(state)).toMatchObject({
    failure: "Saved Battle held or worn item has no procedure of its own.",
  });
  expect(
    chargedItemActs(battleRuntimeSessionWithState(session, state)),
  ).toEqual([]);
});
