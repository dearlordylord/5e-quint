// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-healing magic-item.owned-consumable-restoration magic-item.owned-consumable-poison
// RAW: .references/srd-5.2.1/magic-items.md, "Potions of Healing" (4d4 + 4,
// 8d4 + 8 and 10d4 + 20 Hit Points), "Elixir of Health" ("the following
// conditions end on you: Blinded, Deafened, Paralyzed, and Poisoned"), "Potion
// of Vitality" ("it removes any Exhaustion levels you have and ends the
// Poisoned condition on you") and "Potion of Poison" ("you take 4d6 Poison
// damage and must succeed on a DC 13 Constitution saving throw or have the
// Poisoned condition for 1 hour").
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  EMPTY_CONDITION_STATE,
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  CONDITIONS,
  statBlockId,
  unitId,
  type Condition,
} from "@dnd/shared/game-facts";
import {
  DieRollResult,
  Hp,
  OwnedItemInstanceIdSchema,
  movementFeet,
} from "@dnd/shared/types";
import { spawnedCompanionFormEligibilityForSpell } from "@dnd/surface/surface/find-familiar-forms";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  attackDamageDispositionFill,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  battleStateWithAllocatedEffectForTest,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  initiativeScore,
  rageResource,
  requireCharacterUnitProcedureRefForTest,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  supportedBattleUnitRef,
  unitLibrary,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  statBlockCatalog,
  statBlockCreatureInit,
} from "../battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import { spawnedCompanionCurrentHitPoints } from "../companion-lifecycle-execution.ts";
import { admitCompanionToBattleRuntime } from "../companion-presentation.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "../effect-execution-ref.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import { exhaustionSpeedReductionFeet } from "./exhaustion.ts";
import { heldPotion, potionBattleFixture } from "./held-potion.test-support.ts";
import { effectiveMovementSpeed } from "./movement-speed-facts.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";

type Holder = NonNullable<Parameters<typeof potionBattleFixture>[1]>;
type Method = "drink" | "administer";
type Answer = (hole: BattleHole) => BattleFill | undefined;
type HoleOfKind<K extends BattleHole["kind"]> = Extract<
  BattleHole,
  { readonly kind: K }
>;

const POISON = "magic_item_potion_of_poison";
const ELIXIR = "magic_item_elixir_of_health";
const VITALITY = "magic_item_potion_of_vitality";

function potionBattle(
  id: string,
  holder: Holder = {},
  recipient: Holder = {},
  others: Parameters<typeof potionBattleFixture>[3] = [],
) {
  const fixture = potionBattleFixture(
    heldPotion(id),
    holder,
    { currentHp: 20, ...recipient },
    others,
  );
  return { ...fixture, state: fixture.session.state };
}
type PotionBattle = ReturnType<typeof potionBattle>;

/** Uses the potion, answering each hole in turn until nothing is asked. */
function use(
  { state, subject, recipientId }: PotionBattle,
  method: Method,
  answer: Answer = () => undefined,
) {
  const fills: BattleFill[] = [];
  const asked: BattleHole[] = [];
  for (;;) {
    const result = resolveBattleSubject({ state, subject, fills });
    if (result.tag !== "needsHoles") return { result, fills, asked };
    const [hole] = battleResolutionHolesForTest(result);
    if (hole === undefined) throw new Error("Expected a hole.");
    asked.push(hole);
    const fill =
      hole.kind === "consumableRecipient"
        ? ({
            kind: "consumableRecipient",
            holeId: hole.holeId,
            value: {
              recipient:
                method === "drink"
                  ? { kind: "drink" as const }
                  : {
                      kind: "administer" as const,
                      targetId: recipientId,
                      distanceFeet: movementFeet(5),
                    },
              swallowed: true,
            },
          } as const)
        : answer(hole);
    if (fill === undefined) return { result, fills, asked };
    fills.push(fill);
  }
}

function resolved(outcome: ReturnType<typeof use>): BattleState {
  if (outcome.result.tag !== "resolved")
    throw new Error(
      `Expected the potion to resolve, got ${outcome.result.tag}.`,
    );
  return outcome.result.state;
}

/** Rolls the poison's damage, and saves against it or not. */
function poisonAnswers(
  faces: readonly number[],
  succeeded: boolean,
  other: Answer = () => undefined,
): Answer {
  return (hole) => {
    if (hole.kind === "rolledDice" && hole.label.startsWith("Potion poison"))
      return damageRollFillWithGroups(hole, [faces]);
    if (isPoisonSave(hole))
      return savingThrowOutcomeFill(hole, [
        { targetId: hole.targetIds[0], succeeded, withoutRoll: true },
      ]);
    return other(hole);
  };
}

function isPoisonSave(
  hole: BattleHole | undefined,
): hole is Extract<
  HoleOfKind<"savingThrowOutcome">,
  { readonly targetRollModes: unknown }
> & { readonly targetIds: readonly [PotionBattle["actorId"]] } {
  return (
    hole?.kind === "savingThrowOutcome" &&
    hole.label === "Potion CON Saving Throw"
  );
}

const isPoisoned = (state: BattleState, id: PotionBattle["actorId"]) =>
  hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "poisoned",
  );

function withEffect(
  battle: PotionBattle,
  ownerId: PotionBattle["actorId"],
  effect: BattleActiveEffectOccurrenceTemplate,
): PotionBattle {
  return {
    ...battle,
    state: battleStateWithAllocatedEffectForTest({
      state: battle.state,
      ownerId,
      effect,
    }),
  };
}

const conditionEffect = (
  conditions: readonly [Condition, ...Condition[]],
  sourceCombatantId: PotionBattle["actorId"],
) =>
  ({
    kind: "condition",
    conditions,
    end: { kind: "expiry" },
    turnStartDamage: null,
    turnRestriction: null,
    speed: null,
    sourceCombatantId,
    sourceProcedureRef: battleProcedureExecutionRefForTest("condition-source"),
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
  }) as const satisfies BattleActiveEffectOccurrenceTemplate;

describe("the stronger Potions of Healing", () => {
  test.each([
    ["greater", 4, 4],
    ["superior", 8, 8],
    ["supreme", 10, 20],
  ] as const)(
    "%s restores its dice of d4s and its bonus",
    (tier, dice, flat) => {
      const battle = potionBattle(
        `magic_item_potion_of_healing_${tier}`,
        {},
        { currentHp: 0, maxHp: 100 },
      );
      const heal = (faces: readonly number[]) =>
        use(battle, "administer", (hole) =>
          hole.kind === "rolledDice"
            ? damageRollFillWithGroups(hole, [faces])
            : undefined,
        );
      const threes = heal(Array.from({ length: dice }, () => 3));
      expect(threes.asked.map(({ label }) => label)).toContain(
        `Potion healing (${dice}d4 + ${flat})`,
      );
      expect(
        Number(requireCombatant(resolved(threes), battle.recipientId).hp),
      ).toBe(3 * dice + flat);
      expect(heal([3, 3]).result.tag).toBe("invalid");
    },
  );
});

describe("an Elixir of Health", () => {
  test.each(["drink", "administer"] as const)(
    "ends Blinded, Deafened, Paralyzed and Poisoned, and no other condition (%s)",
    (method) => {
      // A creature that is Paralyzed can't drink by itself.
      const suffered = CONDITIONS.filter(
        (condition) =>
          method === "administer" ||
          ![
            "incapacitated",
            "paralyzed",
            "petrified",
            "stunned",
            "unconscious",
          ].includes(condition),
      );
      const conditions = suffered.reduce(applyCondition, EMPTY_CONDITION_STATE);
      const battle = potionBattle(ELIXIR);
      const id = method === "drink" ? battle.actorId : battle.recipientId;
      const state = {
        ...battle.state,
        combatants: new Map(battle.state.combatants).set(
          id,
          battleCreatureStateWithKnockOutPreservedConditions(
            requireCombatant(battle.state, id),
            conditions,
          ),
        ),
      };
      const after = resolved(use({ ...battle, state }, method));
      const { standaloneConditions } = requireCombatant(after, id);
      expect(
        suffered.filter(
          (condition) =>
            hasCondition(conditions, condition) &&
            !hasCondition(standaloneConditions, condition),
        ),
      ).toEqual(
        ["blinded", "deafened", "paralyzed", "poisoned"].filter((condition) =>
          suffered.some((other) => other === condition),
        ),
      );
    },
  );

  test("ends the effect behind a condition, and leaves other effects", () => {
    const opening = potionBattle(ELIXIR);
    const { actorId, recipientId } = opening;
    const battle = withEffect(
      withEffect(opening, recipientId, conditionEffect(["paralyzed"], actorId)),
      recipientId,
      conditionEffect(["frightened"], actorId),
    );
    const { activeEffects } = requireCombatant(
      resolved(use(battle, "administer")),
      recipientId,
    );
    expect(activeEffects).toMatchObject([{ conditions: ["frightened"] }]);
  });

  test("leaves Exhaustion alone, and asks nothing more", () => {
    const battle = potionBattle(ELIXIR);
    const tired = {
      ...battle,
      state: exhausted(battle.state, battle.actorId),
    };
    const outcome = use(tired, "drink");
    expect(
      requireCombatant(resolved(outcome), battle.actorId).exhaustionLevel,
    ).toBe(3);
    expect(outcome.asked.map(({ kind }) => kind)).toEqual([
      "consumableRecipient",
    ]);
    const [recipient] = outcome.fills;
    if (recipient === undefined) throw new Error("Expected the recipient.");
    expect(
      resolveBattleSubject({
        state: battle.state,
        subject: battle.subject,
        fills: [recipient, recipient],
      }).tag,
    ).toBe("invalid");
  });
});

function exhausted(
  state: BattleState,
  id: PotionBattle["actorId"],
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...requireCombatant(state, id),
      exhaustionLevel: 3,
    }),
  };
}

test("a Potion of Vitality removes every Exhaustion level and ends Poisoned", () => {
  const opening = potionBattle(VITALITY);
  const { actorId } = opening;
  const battle = withEffect(
    { ...opening, state: exhausted(opening.state, actorId) },
    actorId,
    conditionEffect(["poisoned"], actorId),
  );
  const speed = (state: BattleState) =>
    Number(
      effectiveMovementSpeed(state, requireCombatant(state, actorId), "walk"),
    );
  const after = resolved(use(battle, "drink"));
  expect(isPoisoned(battle.state, actorId)).toBe(true);
  expect(isPoisoned(after, actorId)).toBe(false);
  expect(requireCombatant(after, actorId).exhaustionLevel).toBe(0);
  expect(speed(after) - speed(battle.state)).toBe(
    exhaustionSpeedReductionFeet(3),
  );
});

describe("a Potion of Poison", () => {
  test.each(["drink", "administer"] as const)(
    "deals its damage whatever the save, and Poisons for an hour on a failure (%s)",
    (method) => {
      const battle = potionBattle(POISON, { currentHp: 20 });
      const id = method === "drink" ? battle.actorId : battle.recipientId;
      const failed = use(battle, method, poisonAnswers([1, 2, 3, 4], false));
      expect(failed.asked.map(({ kind }) => kind)).toEqual([
        "consumableRecipient",
        "rolledDice",
        "savingThrowOutcome",
      ]);
      expect(failed.asked[1]?.label).toBe("Potion poison damage (4d6)");
      expect(failed.asked[2]).toMatchObject({
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
        targetIds: [id],
      });
      const poisoned = resolved(failed);
      expect(Number(requireCombatant(poisoned, id).hp)).toBe(10);
      expect(isPoisoned(poisoned, id)).toBe(true);
      expect(poisoned.currentTurnResources.currentHasBonusAction).toBe(false);

      let { combatants } = poisoned;
      for (let tick = 1; tick < ELAPSED_TIME_TICKS_PER_HOUR; tick += 1)
        combatants = tickDurationEffects(combatants).value;
      expect(isPoisoned({ ...poisoned, combatants }, id)).toBe(true);
      combatants = tickDurationEffects(combatants).value;
      expect(isPoisoned({ ...poisoned, combatants }, id)).toBe(false);

      const saved = resolved(
        use(battle, method, poisonAnswers([1, 2, 3, 4], true)),
      );
      expect(Number(requireCombatant(saved, id).hp)).toBe(10);
      expect(isPoisoned(saved, id)).toBe(false);
    },
  );

  // monsters-A-Z.md, "Satyr": "Magic Resistance"; a magic item's save is one
  // against a magical effect (ASSUMPTIONS.md A136).
  test("asks a creature with Magic Resistance to save with Advantage", () => {
    const satyr = statBlockCreatureInit({
      statBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_satyr"),
      ),
      initiative: 5,
    });
    const battle = potionBattle(POISON, {}, {}, [satyr]);
    const { asked } = use(
      { ...battle, recipientId: satyr.combatantId },
      "administer",
      poisonAnswers([1, 2, 3, 4], true),
    );
    expect(asked.find(isPoisonSave)?.targetRollModes).toEqual([
      { targetId: satyr.combatantId, rollMode: "advantage" },
    ]);
  });

  // monsters-A-Z.md, "Aboleth": "Legendary Resistance".
  test("lets a creature with Legendary Resistance succeed on its failed save", () => {
    // The shared fixture can't answer whether a creature is in its lair.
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
    const battle = potionBattle(POISON, {}, {}, [aboleth]);
    const target = { ...battle, recipientId: aboleth.combatantId };
    const [recipient, damage, save] = use(
      target,
      "administer",
      poisonAnswers([1, 2, 3, 4], true),
    ).fills;
    if (
      recipient === undefined ||
      damage === undefined ||
      save?.kind !== "savingThrowOutcome"
    )
      throw new Error("Expected the potion's three answers.");
    const resolve = (answer: BattleFill) =>
      resolveBattleSubject({
        state: battle.state,
        subject: battle.subject,
        fills: [recipient, damage, answer],
      });
    const failed = {
      ...save,
      value: {
        ...save.value,
        outcomes: save.value.outcomes.map((outcome) => ({
          ...outcome,
          succeeded: false,
        })),
      },
    };
    const asked = resolve(failed);
    if (asked.tag !== "needsHoles")
      throw new Error("Expected the choice to succeed.");
    expect(battleResolutionHolesForTest(asked)[0]).toMatchObject({
      holeId: save.holeId,
      failedSavingThrowSuccesses: [{ rollerId: aboleth.combatantId }],
    });
    const chosen = resolve({
      ...failed,
      value: {
        ...failed.value,
        outcomes: failed.value.outcomes.map((outcome) => ({
          ...outcome,
          failedSavingThrowSuccess: { kind: "succeed" as const },
        })),
      },
    });
    if (chosen.tag !== "resolved")
      throw new Error(`Expected the choice to resolve, got ${chosen.tag}.`);
    expect(isPoisoned(chosen.state, aboleth.combatantId)).toBe(false);
  });

  test("refuses answers that belong to no question", () => {
    const battle = potionBattle(POISON, { currentHp: 20 });
    const { fills } = use(battle, "drink", poisonAnswers([1, 2, 3, 4], true));
    const [recipient, damage, save] = fills;
    if (
      recipient === undefined ||
      damage?.kind !== "rolledDice" ||
      save?.kind !== "savingThrowOutcome"
    )
      throw new Error("Expected the potion's three answers.");
    const answer = (...answers: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: battle.state,
        subject: battle.subject,
        fills: [recipient, ...answers],
      }).tag;
    expect(answer(damage, save)).toBe("resolved");
    expect(answer(damage, save, damage)).toBe("invalid");
    expect(answer(damage, damage)).toBe("invalid");
    expect(answer({ ...damage, value: [damage.value[0]] }, recipient)).toBe(
      "invalid",
    );
    expect(
      answer(
        {
          ...damage,
          weaponDamageDiceRollChoice: {
            procedureRef: battleProcedureExecutionRefForTest("weapon-dice"),
            selection: "first",
            candidates: [
              { results: [DieRollResult(1)] },
              { results: [DieRollResult(2)] },
            ],
          },
        },
        save,
      ),
    ).toBe("invalid");
    expect(
      answer(damage, {
        ...save,
        value: {
          outcomes: [
            {
              targetId: battle.recipientId,
              succeeded: true,
              withoutRoll: true,
            },
          ],
        },
      }),
    ).toBe("invalid");
    expect(
      answer(damage, {
        ...save,
        relationshipFacts: [
          {
            kind: "savingThrowTargetIsEnemy",
            actorId: battle.actorId,
            targetId: battle.actorId,
            targetIsEnemy: true,
          },
        ],
      }),
    ).toBe("invalid");
  });

  test("Resistance to Poison and Advantage against Poisoned count for a Dwarf", () => {
    const resilience = unitLibrary.requireUnit("dwarf_dwarven_resilience");
    const battle = potionBattle(
      POISON,
      {},
      { characterUnitRefs: [supportedBattleUnitRef(resilience)] },
    );
    const outcome = use(
      battle,
      "administer",
      poisonAnswers([2, 3, 4, 6], true),
    );
    expect(
      Number(requireCombatant(resolved(outcome), battle.recipientId).hp),
    ).toBe(20 - 7);
    expect(outcome.asked.find(isPoisonSave)?.targetRollModes).toEqual([
      { targetId: battle.recipientId, rollMode: "advantage" },
    ]);
  });

  test("does nothing to a creature immune to Poison and Poisoned", () => {
    const instanceId = OwnedItemInstanceIdSchema.make("periapt:one");
    const battle = potionBattle(
      POISON,
      {},
      {
        selectedLoadout: {
          wornItems: [
            {
              instanceId,
              unitId: unitId("magic_item_periapt_of_proof_against_poison"),
              benefits: [
                { kind: "conditionImmunity", condition: "poisoned" },
                { kind: "damageImmunity", damageType: "poison" },
              ],
            },
          ],
        },
      },
    );
    const { hp, activeEffects } = requireCombatant(
      resolved(use(battle, "administer", poisonAnswers([6, 6, 6, 6], false))),
      battle.recipientId,
    );
    expect(Number(hp)).toBe(20);
    expect(activeEffects).toEqual([]);
  });

  test("a creature it brings to 0 Hit Points still saves, and one it kills doesn't", () => {
    const battle = potionBattle(POISON, {}, { currentHp: 5, maxHp: 20 });
    const dying = use(battle, "administer", poisonAnswers([2, 2, 2, 2], false));
    const { recipientId } = battle;
    expect(dying.asked.some(isPoisonSave)).toBe(true);
    expect(Number(requireCombatant(resolved(dying), recipientId).hp)).toBe(0);
    expect(isPoisoned(resolved(dying), recipientId)).toBe(true);

    const frail = potionBattle(POISON, {}, { currentHp: 5, maxHp: 5 });
    const dead = use(frail, "administer", poisonAnswers([6, 6, 6, 6], false));
    expect(dead.asked.some(isPoisonSave)).toBe(false);
    expect(requireCombatant(resolved(dead), recipientId)).toMatchObject({
      activeEffects: [],
    });
    const [last] = dead.fills;
    if (last === undefined) throw new Error("Expected the recipient.");
    expect(
      resolveBattleSubject({
        state: frail.state,
        subject: frail.subject,
        fills: [...dead.fills, last],
      }).tag,
    ).toBe("invalid");
  });

  test("a familiar it brings to 0 Hit Points disappears without a save", () => {
    const battle = potionBattle(POISON);
    const familiarId = combatantId("potion-familiar");
    const findFamiliar = unitLibrary.requireUnit("find_familiar");
    const eligibility =
      findFamiliar.kind === "spell"
        ? spawnedCompanionFormEligibilityForSpell(findFamiliar)
        : null;
    const currentHp = spawnedCompanionCurrentHitPoints(Hp(2));
    if (eligibility === null || typeof currentHp === "string")
      throw new Error("Expected Find Familiar's forms and a familiar alive.");
    const { state } = Result.getOrThrow(
      admitCompanionToBattleRuntime({
        session: battle.session,
        ownerId: battle.actorId,
        companionId: familiarId,
        identity: {
          tag: "retainedBetweenBattles",
          durableCompanionId: "durable:potion-familiar",
        },
        protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
        catalog: srdStatBlockCatalog,
        formEligibility: { formAccess: "spawnedCompanion", eligibility },
        manifestation: {
          tag: "embodiedOutsideBattle",
          storedForm: {
            formAccess: "spawnedCompanion",
            formSelection: { tag: "normalNamedForm", formId: "cat" },
            resolvedStatBlockId: statBlockId("stat_block_cat"),
          },
          creatureTypeOverride: "fey",
          hitPoints: { currentHp, tempHp: Hp(0) },
          ammunitionStocks: [],
          initiative: initiativeScore(5),
          placement: { kind: "unoccupiedSpaceWithinSpellRange" },
        },
      }),
    );
    const outcome = use(
      { ...battle, state, recipientId: familiarId },
      "administer",
      poisonAnswers([1, 1, 1, 1], false),
    );
    expect(outcome.asked.map(({ kind }) => kind)).toEqual([
      "consumableRecipient",
      "rolledDice",
    ]);
    const after = resolved(outcome);
    expect(after.combatants.has(familiarId)).toBe(false);
    expect([...after.companions.values()]).toMatchObject([
      { status: "disappearedAtZeroHitPoints" },
    ]);
  });

  test("a die that lowers the damage is rolled before what the creature resists", () => {
    const opening = potionBattle(POISON);
    const { recipientId } = opening;
    const battle = withEffect(opening, recipientId, {
      kind: "spellDamageReduction",
      damageType: "poison",
      amount: { dice: 1, dieSize: 4 },
      usedThisTurn: false,
      sourceCombatantId: recipientId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("resistance"),
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    });
    const reduce =
      (face: number): Answer =>
      (hole) =>
        hole.kind === "rolledDice"
          ? damageRollFillWithGroups(hole, [[face]])
          : undefined;
    const outcome = use(
      battle,
      "administer",
      poisonAnswers([2, 2, 2, 2], true, reduce(3)),
    );
    expect(Number(requireCombatant(resolved(outcome), recipientId).hp)).toBe(
      20 - 5,
    );
    expect(
      use(battle, "administer", poisonAnswers([2, 2, 2, 2], true, reduce(5)))
        .result.tag,
    ).toBe("invalid");
  });

  test("the damage threatens Concentration before the poison's own save", () => {
    const opening = potionBattle(POISON);
    const { recipientId } = opening;
    const battle = {
      ...opening,
      state: {
        ...opening.state,
        combatants: new Map(opening.state.combatants).set(recipientId, {
          ...requireCombatant(opening.state, recipientId),
          concentration: {
            sourceProcedureRef:
              battleProcedureExecutionRefForTest("concentration"),
            effectKind: "spellEffect" as const,
          },
        }),
      },
    };
    const outcome = use(
      battle,
      "administer",
      poisonAnswers([2, 2, 2, 2], true, (hole) =>
        hole.kind === "concentrationSavingThrow"
          ? concentrationSavingThrowFill(hole, false)
          : undefined,
      ),
    );
    expect(outcome.asked.map(({ kind }) => kind)).toEqual([
      "consumableRecipient",
      "rolledDice",
      "concentrationSavingThrow",
      "savingThrowOutcome",
    ]);
    expect(
      requireCombatant(resolved(outcome), recipientId).concentration,
    ).toBeNull();
  });

  test.each(["drink", "administer"] as const)(
    "Relentless Endurance can keep the creature at 1 Hit Point (%s)",
    (method) => {
      const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
      const orc: Holder = {
        currentHp: 5,
        resources: [{ unit: endurance }],
        characterUnitRefs: [
          {
            unit: endurance,
            supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
          },
        ],
      };
      const battle =
        method === "drink"
          ? potionBattle(POISON, orc)
          : potionBattle(POISON, {}, orc);
      const { actorId, recipientId } = battle;
      const outcome = use(
        battle,
        method,
        poisonAnswers([2, 2, 2, 2], true, (hole) => {
          if (hole.kind !== "attackDamageDisposition") return undefined;
          const [, replacement] = hole.choices;
          if (replacement === undefined)
            throw new Error("Expected Relentless Endurance.");
          return attackDamageDispositionFill(hole, replacement);
        }),
      );
      const id = method === "drink" ? actorId : recipientId;
      expect(Number(requireCombatant(resolved(outcome), id).hp)).toBe(1);
      const [question] = outcome.asked.flatMap((hole) =>
        hole.kind === "attackDamageDisposition" ? [hole] : [],
      );
      expect(question?.targetId).toBe(id);
      expect(question?.attackerId).toBe(
        method === "drink" ? undefined : actorId,
      );
    },
  );

  test("giving it to a creature damages it: a charm by the giver or an ally ends", () => {
    const opening = potionBattle(POISON);
    const { actorId, recipientId } = opening;
    const charm = (sourceId: PotionBattle["actorId"]) =>
      withEffect(opening, recipientId, {
        ...conditionEffect(["charmed"], sourceId),
        end: {
          kind: "escape",
          escape: { kind: "targetDamagedByCasterOrAlly" },
        },
      });
    const byGiver = resolved(
      use(charm(actorId), "administer", poisonAnswers([1, 1, 1, 1], true)),
    );
    expect(requireCombatant(byGiver, recipientId).activeEffects).toEqual([]);

    // The table says whether the giver is on the charmer's side.
    const byOther = use(
      charm(recipientId),
      "administer",
      poisonAnswers([1, 1, 1, 1], true, (hole) =>
        hole.kind === "damageRelationshipDecisions"
          ? {
              kind: "damageRelationshipDecisions",
              holeId: hole.holeId,
              answers: [
                { questionId: hole.questions[0].questionId, answer: false },
              ],
            }
          : undefined,
      ),
    );
    expect(byOther.asked.map(({ kind }) => kind)).toContain(
      "damageRelationshipDecisions",
    );
    expect(
      requireCombatant(resolved(byOther), recipientId).activeEffects,
    ).toHaveLength(1);
  });

  test("a creature that drinks it is damaged by no creature", () => {
    const opening = potionBattle(POISON, { currentHp: 20 });
    const { actorId } = opening;
    const invisible = withEffect(opening, actorId, {
      ...conditionEffect(["invisible"], actorId),
      end: { kind: "targetAction" },
    });
    const battle = withEffect(invisible, actorId, {
      ...conditionEffect(["frightened"], actorId),
      end: { kind: "anyDamage" },
    });
    const { activeEffects } = requireCombatant(
      resolved(use(battle, "drink", poisonAnswers([1, 1, 1, 1], true))),
      actorId,
    );
    // It dealt no damage, so it stays Invisible; it took some, so its fear ends.
    expect(activeEffects).toMatchObject([{ conditions: ["invisible"] }]);
  });

  test("a raging giver is asked whether it forced an enemy's save", () => {
    const rage = unitLibrary.requireUnit("barbarian_rage");
    const battle = potionBattle(POISON, {
      classLevels: [{ className: "barbarian", level: 1 }],
      attack: null,
      resources: [rageResource()],
      characterUnitRefs: [supportedBattleUnitRef(rage)],
    });
    const { session, actorId, recipientId } = battle;
    const raging = resolveBattleSubject({
      state: session.state,
      subject: {
        tag: "unitFeature",
        actorId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          actorId,
          "barbarian_rage",
        ),
      },
      fills: [],
    });
    if (raging.tag !== "resolved") throw new Error("Expected Rage.");
    const nextTurn = {
      ...battle,
      state: {
        ...raging.state,
        currentTurnResources: session.state.currentTurnResources,
      },
    };
    const outcome = use(
      nextTurn,
      "administer",
      poisonAnswers([1, 1, 1, 1], true),
    );
    expect(outcome.asked.find(isPoisonSave)).toMatchObject({
      relationshipFactRequest: { kind: "savingThrowTargetIsEnemy", actorId },
    });
    expect(outcome.result.tag).toBe("resolved");
    const save = outcome.fills.at(-1);
    if (save?.kind !== "savingThrowOutcome")
      throw new Error("Expected the saving throw.");
    const { relationshipFacts: _facts, ...withoutFacts } = save;
    expect(
      resolveBattleSubject({
        state: nextTurn.state,
        subject: battle.subject,
        fills: [...outcome.fills.slice(0, -1), withoutFacts],
      }).tag,
    ).toBe("invalid");
    expect(recipientId).not.toBe(actorId);
  });
});
