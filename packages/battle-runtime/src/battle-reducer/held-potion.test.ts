import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  DAMAGE_TYPES,
  DieRollResult,
  Hp,
  OwnedItemInstanceIdSchema,
  movementFeet,
  type DamageType,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { withMaximizedHealing } from "../beacon-of-hope.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleId,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  combatantId,
  discoverBattleActs,
  requireHole,
  resolveBattleSubject,
  spellRecord,
  startBattleSessionRight,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import { characterHeldConsumableProcedureRef } from "../character-execution-queries.ts";
import {
  admitHeldConsumable,
  heldConsumableAdmissionIssueMessage,
} from "../procedure-admission/held-consumable.ts";
import { spellAdmissionIdentity } from "../procedure-execution/spell-combining-key.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import type { BattleFill } from "../battle-state-execution.ts";
import { heldConsumableIssue } from "../held-consumable.ts";
import { BattleFillSchema } from "./battle-codecs.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";
import { d20RollModifierEffectTerms } from "./d20-roll-modifier-terms.ts";
import { applyBattleHitPointDamage } from "./damage-apply.ts";
import { damageAmountAfterTargetAdjustments } from "./damage-helpers.ts";
import { battleTablePositionId } from "../identity.ts";

const units = buildUnitCatalog({ collections: [srdUnitCollection] });
if (units.tag !== "ok") throw new Error("Expected the published Unit catalog.");
const { catalog } = units;

function heldPotion(id: string, damageType?: DamageType) {
  const definition = catalog.requireUnit(id);
  if (
    definition.kind !== "magic_item" ||
    !("mechanics" in definition) ||
    (definition.mechanics.family !== "consumable_healing" &&
      definition.mechanics.family !== "consumable_effects")
  )
    throw new Error(`Expected ${id} to be used up.`);
  const admitted = admitHeldConsumable(
    {
      definitionId: definition.id,
      mechanics: definition.mechanics,
      damageType,
    },
    catalog,
  );
  if (Result.isFailure(admitted))
    throw new Error(heldConsumableAdmissionIssueMessage(admitted.failure));
  return admitted.success;
}

const ownedItemInstanceId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);

function potionBattleFixture(
  heldConsumable = heldPotion("potion_of_healing"),
  spellcasting?: ReturnType<typeof wizardSpellcasting>,
) {
  const actorId = combatantId("potion-holder");
  const recipientId = combatantId("potion-recipient");
  const instanceId = ownedItemInstanceId("potion:held");
  const character = characterSeed({
    combatantId: actorId,
    initiative: 20,
    currentHp: 4,
    maxHp: 20,
    selectedLoadout: { heldItem: { instanceId, hand: "left" } },
    ...(spellcasting === undefined ? {} : { spellcasting }),
  });
  const session = startBattleSessionRight({
    battleId: battleId("battle:held-potion"),
    combatants: [
      {
        ...character,
        creatureInit: {
          ...character.creatureInit,
          heldConsumable,
        },
      },
      characterSeed({
        combatantId: recipientId,
        initiative: 10,
        currentHp: 0,
        maxHp: 20,
      }),
    ],
  });
  const [subject] = discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" && subject.command === "consumeHeldPotion"
      ? [subject]
      : [],
  );
  if (subject === undefined) throw new Error("Expected a held potion offer.");
  return { session, subject, actorId, recipientId, instanceId };
}

function holeOfKind<K extends "consumableRecipient" | "rolledDice">(
  resolution: BattleRuntimeTransactionResult,
  kind: K,
) {
  if (
    resolution.tag !== "needsHoles" ||
    resolution.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected a pending ${kind} hole.`);
  const [hole] = resolution.resolution.envelope.frontier.holes;
  if (hole.kind !== kind) throw new Error(`Expected a ${kind} hole.`);
  return { resolution, hole };
}

test("the held potion rejects foreign evidence and restores a living recipient at zero HP", () => {
  const { session, subject, actorId, recipientId } = potionBattleFixture();
  const openingRecipient = session.state.combatants.get(recipientId);
  if (openingRecipient === undefined)
    throw new Error("Expected the living recipient.");
  expect(
    hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, openingRecipient),
      "unconscious",
    ),
  ).toBe(true);
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableRecipient",
  );
  function supplyRecipient(id: typeof recipientId, distance: number) {
    const fill = {
      kind: "consumableRecipient",
      holeId: opening.hole.holeId,
      value: {
        recipient: {
          kind: "administer",
          targetId: id,
          distanceFeet: movementFeet(distance),
        },
        swallowed: true,
      },
    } as const satisfies BattleFill;
    return settleBattleRuntimeTransaction({
      session: opening.resolution.resolution.session,
      transaction: opening.resolution.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
  }
  const missingSwallowEvidence = Schema.decodeUnknownResult(BattleFillSchema)({
    kind: "consumableRecipient",
    holeId: opening.hole.holeId,
    value: { recipient: { kind: "drink" }, swallowed: false },
  });
  expect(Result.isFailure(missingSwallowEvidence)).toBe(true);
  expect(supplyRecipient(actorId, 0).tag).toBe("invalid");
  expect(supplyRecipient(recipientId, 6).tag).toBe("invalid");
  expect(supplyRecipient(combatantId("missing"), 5).tag).toBe("invalid");
  const rolling = holeOfKind(supplyRecipient(recipientId, 5), "rolledDice");
  function supplyRoll(fills: readonly BattleFill[]) {
    return settleBattleRuntimeTransaction({
      session: rolling.resolution.resolution.session,
      transaction: rolling.resolution.transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });
  }
  const roll = {
    kind: "rolledDice",
    holeId: rolling.hole.holeId,
    value: [{ results: [DieRollResult(1), DieRollResult(2)] }],
  } as const satisfies BattleFill;
  expect(supplyRoll([{ ...roll, holeId: opening.hole.holeId }]).tag).toBe(
    "invalid",
  );
  expect(
    supplyRoll([
      { ...roll, value: [{ results: [DieRollResult(1), DieRollResult(5)] }] },
    ]).tag,
  ).toBe("invalid");
  const settled = supplyRoll([roll]);
  if (settled.tag !== "settled") throw new Error("Expected healing to settle.");
  const recipient = settled.session.state.combatants.get(recipientId);
  if (recipient === undefined) throw new Error("Expected the recipient.");
  expect(recipient.hp).toBe(5);
  expect(
    hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, recipient),
      "unconscious",
    ),
  ).toBe(false);
  const actor = settled.session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor))
    throw new Error("Expected the holder.");
  expect(actor.hp).toBe(4);
  expect(actor.origin.heldConsumable?.disposition.kind).toBe("consumed");
});

test("a potion restores the most its dice can roll to a recipient whose healing is maximized", () => {
  const fixture = potionBattleFixture();
  const { subject, recipientId } = fixture;
  const session = battleRuntimeSessionWithState(
    fixture.session,
    withMaximizedHealing(fixture.session.state, recipientId),
  );
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableRecipient",
  );
  const rolling = holeOfKind(
    settleBattleRuntimeTransaction({
      session: opening.resolution.resolution.session,
      transaction: opening.resolution.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          {
            kind: "consumableRecipient",
            holeId: opening.hole.holeId,
            value: {
              recipient: {
                kind: "administer",
                targetId: recipientId,
                distanceFeet: movementFeet(5),
              },
              swallowed: true,
            },
          },
        ],
      },
    }),
    "rolledDice",
  );
  const settled = settleBattleRuntimeTransaction({
    session: rolling.resolution.resolution.session,
    transaction: rolling.resolution.transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        {
          kind: "rolledDice",
          holeId: rolling.hole.holeId,
          value: [{ results: [DieRollResult(1), DieRollResult(1)] }],
        },
      ],
    },
  });
  if (settled.tag !== "settled") throw new Error("Expected healing to settle.");
  expect(settled.session.state.combatants.get(recipientId)?.hp).toBe(8 + 2);
});

test("the held potion requires the exact carried vial and an available Bonus Action", () => {
  const { session, subject, actorId, instanceId } = potionBattleFixture();
  const sameCommand = ({
    subject,
  }: ReturnType<typeof discoverBattleActs>[number]) =>
    subject.tag === "runtimeCommand" && subject.command === "consumeHeldPotion";
  const foreignCopy = ownedItemInstanceId("potion:foreign");
  expect(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: { ...subject, instanceId: foreignCopy },
        fills: [],
      },
    }).tag,
  ).toBe("invalid");

  const spent = spendActivationResource(session.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent))
    throw new Error("Expected an available Bonus Action.");
  expect(
    discoverBattleActs(
      battleRuntimeSessionWithState(session, {
        ...session.state,
        currentTurnResources: spent.success,
      }),
    ).some(sameCommand),
  ).toBe(false);

  const actor = session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor))
    throw new Error("Expected the holder.");
  const onGround = battleStateWithGroundObjects(session.state, [
    {
      actorId,
      objectId: heldItemBattleObjectId(
        actor.origin.execution.scopeRef,
        instanceId,
      ),
      positionId: battleTablePositionId("potion:dropped"),
      source: { kind: "attackWeaponChange" },
    },
  ]);
  if (onGround.tag !== "applied") throw new Error(onGround.message);
  expect(
    discoverBattleActs(
      battleRuntimeSessionWithState(session, onGround.state),
    ).some(sameCommand),
  ).toBe(false);
});

type PotionFixture = ReturnType<typeof potionBattleFixture>;

/** The battle after the holder drinks the potion, or administers it. */
function afterPotion(
  { session, subject, actorId, recipientId }: PotionFixture,
  method: "drink" | "administer" = "drink",
) {
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableRecipient",
  );
  const settled = settleBattleRuntimeTransaction({
    session: opening.resolution.resolution.session,
    transaction: opening.resolution.transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        {
          kind: "consumableRecipient",
          holeId: opening.hole.holeId,
          value: {
            recipient:
              method === "drink"
                ? { kind: "drink" }
                : {
                    kind: "administer",
                    targetId: recipientId,
                    distanceFeet: movementFeet(5),
                  },
            swallowed: true,
          },
        },
      ],
    },
  });
  if (settled.tag !== "settled")
    throw new Error("Expected the potion to settle without a roll.");
  const { state } = settled.session;
  const creature = state.combatants.get(
    method === "drink" ? actorId : recipientId,
  );
  const holder = state.combatants.get(actorId);
  if (creature === undefined || !isCharacterBattleCreatureState(holder))
    throw new Error("Expected the potion's holder and recipient.");
  return { state, creature, holder, session: settled.session };
}

test.each(["drink", "administer"] as const)(
  "a potion with lasting effects works on whoever swallows it (%s)",
  (method) => {
    const fixture = potionBattleFixture(
      heldPotion("magic_item_potion_of_heroism"),
    );
    const { state, creature, holder } = afterPotion(fixture, method);
    expect(holder.origin.heldConsumable?.disposition).toEqual({
      kind: "consumed",
      round: 1,
    });
    expect(state.objectCustody.get(fixture.actorId)?.size ?? 0).toBe(0);
    expect(Number(creature.tempHp)).toBe(10);
    // SRD 5.2.1 magic-items.md, "Potion of Heroism": "For the same duration,
    // you are under the effect of the Bless spell (no Concentration required)."
    expect(creature.activeEffects).toEqual([
      expect.objectContaining({
        kind: "d20RollModifier",
        sourceCombatantId: fixture.actorId,
        sourceProcedureRef: characterHeldConsumableProcedureRef(
          holder.origin.execution,
          fixture.instanceId,
        ),
        on: ["attack_roll", "saving_throw"],
        delta: { dice: 1, dieSize: 4, sign: "+" },
        expiresAt: { kind: "duration", durationTicks: 600 },
      }),
    ]);
    expect(holder.concentration).toBeNull();
    const [other] = [...state.combatants.values()].filter(
      ({ combatantId: id }) => id !== creature.combatantId,
    );
    expect(other?.activeEffects).toEqual([]);
    expect(Number(other?.tempHp)).toBe(0);
  },
);

test("a Potion of Heroism keeps a larger buffer of Temporary Hit Points", () => {
  const fixture = potionBattleFixture(
    heldPotion("magic_item_potion_of_heroism"),
  );
  const holder = fixture.session.state.combatants.get(fixture.actorId);
  if (holder === undefined) throw new Error("Expected the holder.");
  const session = battleRuntimeSessionWithState(fixture.session, {
    ...fixture.session.state,
    combatants: new Map(fixture.session.state.combatants).set(fixture.actorId, {
      ...holder,
      tempHp: Hp(12),
    }),
  });
  expect(Number(afterPotion({ ...fixture, session }).creature.tempHp)).toBe(12);
});

test("a Potion of Heroism and a casting of Bless add one die", () => {
  const { state, creature, holder } = afterPotion(
    potionBattleFixture(heldPotion("magic_item_potion_of_heroism")),
  );
  const sourceProcedureRef =
    holder.origin.execution.procedureBindings.at(-1)?.procedureRef;
  const bless = catalog.requireUnit("bless");
  if (sourceProcedureRef === undefined)
    throw new Error("Expected the holder's potion procedure.");
  const blessed = battleStateWithAllocatedEffectForTest({
    state,
    ownerId: creature.combatantId,
    effect: {
      kind: "d20RollModifier",
      sourceCombatantId: creature.combatantId,
      sourceProcedureRef,
      spellCombiningKey: spellAdmissionIdentity(bless).spellCombiningKey,
      on: ["attack_roll", "saving_throw"],
      delta: { dice: 1, dieSize: 4, sign: "+" },
      skillFilter: { kind: "none" },
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  }).combatants.get(creature.combatantId);
  if (blessed === undefined) throw new Error("Expected the blessed creature.");
  expect(blessed.activeEffects).toHaveLength(2);
  expect(
    d20RollModifierEffectTerms(blessed, { kind: "attack_roll" }),
  ).toHaveLength(1);
});

test("a Potion of Invulnerability halves every damage type for a minute", () => {
  const { state, creature } = afterPotion(
    potionBattleFixture(heldPotion("magic_item_potion_of_invulnerability")),
  );
  const damageOf = (target: typeof creature) =>
    DAMAGE_TYPES.map((type) =>
      Number(damageAmountAfterTargetAdjustments(state, target, 9, type)),
    );
  expect(damageOf(creature)).toEqual(DAMAGE_TYPES.map(() => 4));
  let combatants = state.combatants;
  for (let round = 1; round < 10; round += 1)
    combatants = tickDurationEffects(combatants).value;
  const lastRound = combatants.get(creature.combatantId);
  const over = tickDurationEffects(combatants).value.get(creature.combatantId);
  if (lastRound === undefined || over === undefined)
    throw new Error("Expected the creature that drank.");
  expect(damageOf(lastRound)).toEqual(DAMAGE_TYPES.map(() => 4));
  expect(damageOf(over)).toEqual(DAMAGE_TYPES.map(() => 9));
});

test("a Potion of Resistance halves only the damage type of its copy", () => {
  const { state, creature } = afterPotion(
    potionBattleFixture(heldPotion("magic_item_potion_of_resistance", "cold")),
  );
  const damageOf = (type: DamageType) =>
    Number(damageAmountAfterTargetAdjustments(state, creature, 9, type));
  expect(damageOf("cold")).toBe(4);
  expect(damageOf("fire")).toBe(9);
});

function invisibleDrinker(
  spellcasting?: ReturnType<typeof wizardSpellcasting>,
) {
  const { session, creature, state } = afterPotion(
    potionBattleFixture(
      heldPotion("magic_item_potion_of_invisibility"),
      spellcasting,
    ),
  );
  const isInvisible = (battle: typeof state) => {
    const drinker = battle.combatants.get(creature.combatantId);
    if (drinker === undefined) throw new Error("Expected the drinker.");
    return hasCondition(combatantConditions(battle, drinker), "invisible");
  };
  return { session, creature, state, isInvisible };
}

test("a Potion of Invisibility ends when the creature makes an attack roll", () => {
  const { session, creature, state, isInvisible } = invisibleDrinker();
  expect(isInvisible(state)).toBe(true);
  const attack = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (attack === undefined) throw new Error("Expected an Attack action.");
  const { subject } = attack;
  const targetId = combatantId("potion-recipient");
  const target = attackTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    creature.combatantId,
    targetId,
    undefined,
    [
      {
        kind: "attackTargetCannotSeeAttacker",
        attackerId: creature.combatantId,
        targetId,
      },
    ],
  );
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "attackRoll",
  );
  expect(roll.rollMode).toBe("advantage");
  const attacked = resolveBattleSubject({
    state,
    subject,
    fills: [
      target,
      attackRollFill(roll, { total: 1, naturalD20: 1, rollMode: "advantage" }),
    ],
  });
  if (attacked.tag === "invalid") throw new Error("Expected a legal attack.");
  expect(isInvisible(attacked.state)).toBe(false);
});

test("a Potion of Invisibility ends when the creature deals damage", () => {
  const { creature, state, isInvisible } = invisibleDrinker();
  const target = state.combatants.get(combatantId("potion-recipient"));
  if (target === undefined) throw new Error("Expected the other creature.");
  const damagedBy = (
    source: { readonly damageSourceId?: typeof creature.combatantId },
    damageAmount: number,
  ) =>
    applyBattleHitPointDamage({
      state,
      target,
      damageAmount,
      deathFailuresAtZeroHp: 1,
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      ...source,
    });
  const drinker = { damageSourceId: creature.combatantId };
  expect(isInvisible(damagedBy({}, 1))).toBe(true);
  expect(isInvisible(damagedBy(drinker, 0))).toBe(true);
  expect(isInvisible(damagedBy(drinker, 1))).toBe(false);
});

test("a Potion of Invisibility ends when the creature casts a spell", () => {
  const { session, state, isInvisible } = invisibleDrinker(
    wizardSpellcasting({
      preparedSpells: [spellRecord("blur")],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    }),
  );
  expect(isInvisible(state)).toBe(true);
  const blur = discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "actionSpell",
  );
  if (blur === undefined) throw new Error("Expected a spell to cast.");
  const cast = resolveBattleSubject({
    state,
    subject: blur.subject,
    fills: [],
  });
  expect(cast.tag).toBe("resolved");
  if (cast.tag === "invalid") throw new Error("Expected a legal casting.");
  expect(isInvisible(cast.state)).toBe(false);
});

test("a held potion is offered to administer only within 5 feet", () => {
  const potion = heldPotion("magic_item_potion_of_heroism");
  const issue = (administerRangeFeet: number) =>
    heldConsumableIssue(
      { instanceId: ownedItemInstanceId("potion:held"), hand: "left" },
      undefined,
      { ...potion, administerRangeFeet: movementFeet(administerRangeFeet) },
      "initial",
    );
  expect(issue(5)).toBeNull();
  expect(issue(60)).toBe("Battle held consumable facts are invalid.");
});

test("a restored battle needs the held potion's own procedure", () => {
  const { session, actorId } = potionBattleFixture(
    heldPotion("magic_item_potion_of_heroism"),
  );
  const saved = retainBattleRuntimeContinuation(session, null);
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const archive = saved.success;
  expect(Result.isSuccess(restoreBattleRuntimeContinuation(archive))).toBe(
    true,
  );
  const holder = session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(holder))
    throw new Error("Expected the potion's holder.");
  const { execution } = holder.origin;
  const withoutProcedure = {
    ...holder,
    origin: {
      ...holder.origin,
      execution: {
        ...execution,
        procedureBindings: execution.procedureBindings.filter(
          ({ procedure }) => procedure.kind !== "heldConsumable",
        ),
      },
    },
  };
  const restored = restoreBattleRuntimeContinuation({
    ...archive,
    sessions: archive.sessions.map((entry) => ({
      ...entry,
      state: {
        ...entry.state,
        combatants: new Map(entry.state.combatants).set(
          actorId,
          withoutProcedure,
        ),
      },
    })),
  });
  expect(Result.isFailure(restored) ? restored.failure : undefined).toBe(
    "Saved Battle held consumable has no procedure of its own.",
  );
});

test("a potion with lasting effects takes no answer beyond its recipient", () => {
  const fixture = potionBattleFixture(
    heldPotion("magic_item_potion_of_invisibility"),
  );
  const { state } = fixture.session;
  const { subject } = fixture;
  const opening = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "consumableRecipient",
  );
  const recipient = {
    kind: "consumableRecipient",
    holeId: opening.holeId,
    value: { recipient: { kind: "drink" }, swallowed: true },
  } as const satisfies BattleFill;
  expect(
    resolveBattleSubject({ state, subject, fills: [recipient, recipient] }).tag,
  ).toBe("invalid");
});
