import { unitId } from "@dnd/shared/game-facts";
import {
  OwnedItemInstanceIdSchema,
  abilityScore,
  DifficultyClass,
  Hp,
  movementFeet,
  deathSaveCount,
} from "@dnd/shared/types";
import {
  armorClass,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import type { WornItem } from "@dnd/shared-algebras/worn-item-algebra";
import { Result } from "effect";
import { expect, test } from "vitest";
import type { BattleHole, BattleFill, CombatantId } from "./index.ts";
import {
  spellAct,
  spellTargetFill,
  savingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import type {
  CharacterBattleAttunementEndInit,
  CharacterBattleCombatantInit,
} from "./battle-init.ts";
import { creatureWithoutAttunement } from "./attunement-end.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  battlePendingTransactionEnvelopeForSession,
  type BattlePendingTransaction,
} from "./battle-runtime-transaction.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { characterAbilityScores } from "./character-creature-execution-facts.ts";
import {
  abilityModifier,
  attackRollFill,
  damageRollFillWithGroups,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  resolveReadySpellForTest,
  cantripSpellInvocationRef,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  combatantId,
  deathSavingThrowFill,
  endTurn,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resource,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  testCharacterWeaponAttackForUnit,
  testLongswordAttack,
  testUnarmedStrikeDamageAttack,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";

const wearerId = combatantId("attunement-core-wearer");
const foeId = combatantId("attunement-core-foe");
const gauntlets: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("gauntlets:core"),
  unitId: unitId("magic_item_gauntlets_of_ogre_power"),
  benefits: [
    { kind: "abilityScoreFloor", ability: "str", score: abilityScore(19) },
  ],
};
const headband: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("headband:core"),
  unitId: unitId("magic_item_headband_of_intellect"),
  benefits: [
    { kind: "abilityScoreFloor", ability: "int", score: abilityScore(19) },
  ],
};
const periapt: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("periapt:core"),
  unitId: unitId("magic_item_periapt_of_proof_against_poison"),
  benefits: [{ kind: "conditionImmunity", condition: "poisoned" }],
};

type WearerWeapon = ReturnType<typeof testCharacterWeaponAttackForUnit>;

/** The core accepts calculations already compiled by its host, not a Character Sheet. */
function wearerSeed(
  boosted: boolean,
  attack: WearerWeapon = testLongswordAttack(),
  alsoCleric = false,
): CharacterBattleCombatantInit {
  const ability = abilityModifier(boosted ? 4 : 2);
  const spellcasting = wizardSpellcasting({
    preparedSpells: [spellRecord("ice_knife")],
    spellSlots: [
      { spellLevel: 1, count: 2 },
      { spellLevel: 2, count: 1 },
    ],
  });
  return characterSeed({
    combatantId: wearerId,
    initiative: 10,
    classLevels: [
      { className: "fighter", level: 1 },
      { className: "wizard", level: 1 },
      ...(alsoCleric ? [{ className: "cleric", level: 1 } as const] : []),
    ],
    currentHp: 0,
    maxHp: boosted ? 30 : 20,
    zeroHpLifecycle: {
      policy: "usesDeathSavingThrows",
      deathSaves: {
        tag: "dying",
        deathSaves: {
          successes: deathSaveCount(0),
          failures: deathSaveCount(2),
        },
      },
    },
    armorClass: {
      ...defaultArmorClassState(),
      rightHandUse: "mainWeapon",
      base: {
        kind: "ability_sum",
        source: "default_unarmored",
        abilityModifiers: ["dex"],
        base: armorClass(boosted ? 14 : 12),
      },
    },
    attack: { ...attack, abilityModifier: ability },
    unarmedStrike: {
      ...testUnarmedStrikeDamageAttack(),
      attackAbilityModifier: ability,
      damageAbilityModifier: ability,
    },
    selectedLoadout: {
      weapon: {
        itemId: battleObjectId(`main:${attack.weapon.weaponUnitId}`),
        unitId: attack.weapon.weaponUnitId,
        grip: "one_handed",
      },
      wornItems: boosted
        ? [gauntlets, headband, periapt]
        : [
            { ...gauntlets, unattuned: true },
            { ...headband, unattuned: true },
            periapt,
          ],
    },
    resources: [resource({ usesRemaining: 1 })],
    spellcasting: {
      ...spellcasting,
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: ability,
        ...(alsoCleric
          ? {
              otherClasses: [
                {
                  className: "cleric",
                  abilityModifier: abilityModifier(3),
                  cantrips: [],
                  preparedSpells: [],
                } as const,
              ],
            }
          : {}),
      },
      spellSlotExpenditures: [
        { spellLevel: 1, expended: 1 },
        { spellLevel: 2, expended: 1 },
      ],
    },
  });
}

function withoutAttunementInit(
  attack: WearerWeapon | undefined,
  alsoCleric: boolean,
): CharacterBattleAttunementEndInit {
  const natural = wearerSeed(false, attack, alsoCleric).creatureInit;
  return {
    armorClass: natural.armorClass,
    maxHp: natural.maxHp,
    speed: natural.speed,
    selectedLoadout: natural.selectedLoadout,
    attack: natural.attack,
    unarmedStrike: natural.unarmedStrike,
    ...(natural.resources === undefined
      ? {}
      : { resources: natural.resources }),
    ...(natural.spellcasting === undefined
      ? {}
      : { spellcasting: natural.spellcasting }),
  };
}

function fixture(
  attack?: WearerWeapon,
  attackWithoutAttunement = attack,
  alsoCleric = false,
) {
  const seed = wearerSeed(true, attack, alsoCleric);
  return startBattleSessionRight({
    battleId: battleId("battle:attunement-core"),
    combatants: [
      statBlockCreatureInit({ combatantId: foeId, initiative: 20 }),
      {
        ...seed,
        creatureInit: {
          ...seed.creatureInit,
          attunementEnd: withoutAttunementInit(
            attackWithoutAttunement,
            alsoCleric,
          ),
        },
      },
    ],
  });
}

function wearer(session: BattleRuntimeSession) {
  const creature = session.state.combatants.get(wearerId);
  if (creature === undefined || !isCharacterBattleCreatureState(creature))
    throw new Error("Expected the admitted wearer.");
  return creature;
}

function restoreTransaction(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction | null = null,
) {
  const retained = retainBattleRuntimeContinuation(session, transaction);
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const saved = JSON.parse(
    JSON.stringify(retained.success, (_key, value: unknown) =>
      value instanceof Map
        ? { mapEntries: [...value] }
        : value instanceof Set
          ? { setEntries: [...value] }
          : value,
    ),
    (_key, value: unknown) => {
      if (typeof value !== "object" || value === null) return value;
      if ("mapEntries" in value && Array.isArray(value.mapEntries))
        return new Map(value.mapEntries);
      if ("setEntries" in value && Array.isArray(value.setEntries))
        return new Set(value.setEntries);
      return value;
    },
  );
  const restored = restoreBattleRuntimeContinuation(saved);
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  return restored.success;
}

function jsonRestored(session: BattleRuntimeSession): BattleRuntimeSession {
  return restoreTransaction(session).session;
}

test("a fatal Death Saving Throw ends admitted item calculations without refilling resources or either slot level", () => {
  const session = jsonRestored(fixture());
  const opening = wearer(session);
  expect(opening.origin.attunement?.kind).toBe("available");
  const waiting = requireNeedsHoles(
    endTurn({ state: session.state, actorId: foeId }),
  );
  const result = requireResolved(
    endTurn({
      state: waiting.state,
      actorId: foeId,
      fills: [
        deathSavingThrowFill(requireHole(waiting, "deathSavingThrow"), 5),
      ],
    }),
  );
  const returned = jsonRestored(
    battleRuntimeSessionWithState(session, result.state),
  );
  const dead = wearer(returned);
  const natural = wearer(
    startBattleSessionRight({
      battleId: battleId("natural-control"),
      combatants: [wearerSeed(false)],
    }),
  );
  expect(dead.origin.attunement).toEqual({ kind: "ended" });
  expect(dead.maxHp).toBe(20);
  expect(dead.armorClass).toEqual(natural.armorClass);
  expect(dead.origin.attack).toMatchObject({ abilityModifier: 2 });
  expect(dead.origin.unarmedStrike).toMatchObject({
    attackAbilityModifier: 2,
    damageAbilityModifier: 2,
  });
  expect(characterAbilityScores(dead.origin).str).toBeLessThan(19);
  expect(dead.origin.selectedLoadout.wornItems).toEqual([
    { ...gauntlets, unattuned: true },
    { ...headband, unattuned: true },
    periapt,
  ]);
  expect(dead.origin.resources).toEqual(opening.origin.resources);
  expect(dead.origin.spellcasting?.spellSlots).toEqual(
    opening.origin.spellcasting?.spellSlots,
  );
  expect(dead.origin.spellcasting?.classSpellcastings).toMatchObject([
    { abilityModifier: 2 },
  ]);
  expect(
    dead.origin.execution.procedureBindings.map(
      (binding) => binding.procedureRef,
    ),
  ).toEqual(
    opening.origin.execution.procedureBindings.map(
      (binding) => binding.procedureRef,
    ),
  );
  expect(returned.state.objectCustody).toEqual(session.state.objectCustody);
  expect(jsonRestored(returned).state).toEqual(returned.state);
});

test("ending Attunement leaves a Javelin of Lightning's bolt spent", () => {
  const plain = testCharacterWeaponAttackForUnit(unitId("weapon_javelin"));
  const javelin = (boltState: "ready" | "spentUntilDawn"): WearerWeapon => ({
    ...plain,
    weapon: {
      ...plain.weapon,
      magic: {
        kind: "thrownBoltTemplate",
        templateUnitId: unitId("magic_item_javelin_of_lightning"),
        variantId: "magic_item_javelin_of_lightning",
        hitDamageType: { from: "piercing", to: "lightning" },
        bolt: {
          targetRangeFeet: movementFeet(120),
          lineWidthFeet: movementFeet(5),
          save: { ability: "dex", dc: DifficultyClass.make(13) },
          damage: { damageType: "lightning", dice: 4, dieSize: 6 },
        },
        boltState,
      },
    },
  });
  const session = fixture(javelin("spentUntilDawn"), javelin("ready"));
  const waiting = requireNeedsHoles(
    endTurn({ state: session.state, actorId: foeId }),
  );
  const { state } = requireResolved(
    endTurn({
      state: waiting.state,
      actorId: foeId,
      fills: [
        deathSavingThrowFill(requireHole(waiting, "deathSavingThrow"), 5),
      ],
    }),
  );
  const { origin } = wearer(battleRuntimeSessionWithState(session, state));
  expect(origin.attunement).toEqual({ kind: "ended" });
  // The Gauntlets' Strength is gone from the javelin, and the bolt isn't back.
  expect(origin.attack).toMatchObject({
    abilityModifier: 2,
    weapon: { magic: { boltState: "spentUntilDawn" } },
  });
});

test("the end of Attunement changes only the class whose ability the item raised", () => {
  const actor = wearer(jsonRestored(fixture(undefined, undefined, true)));
  expect(actor.origin.spellcasting?.classSpellcastings).toEqual([
    { className: "wizard", abilityModifier: 4 },
    { className: "cleric", abilityModifier: 3 },
  ]);
  expect(
    creatureWithoutAttunement(actor).origin.spellcasting?.classSpellcastings,
  ).toEqual([
    { className: "wizard", abilityModifier: 2 },
    { className: "cleric", abilityModifier: 3 },
  ]);
});

test("retained item-end facts reject a foreign binding and unknown fields before a death can consume them", () => {
  const session = fixture();
  const retained = retainBattleRuntimeContinuation(session, null);
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const actor = wearer(session);
  const attunement = actor.origin.attunement;
  if (attunement?.kind !== "available")
    throw new Error("Expected an available Attunement.");
  const procedure = attunement.end.procedures[0];
  if (procedure === undefined)
    throw new Error("Expected a recalculated spell binding.");
  for (const end of [
    { ...attunement.end, unexpectedEndOwner: true },
    {
      ...attunement.end,
      procedures: [
        {
          ...procedure,
          procedureRef: battleProcedureExecutionRefForTest("foreign:procedure"),
        },
      ],
    },
    {
      ...attunement.end,
      wornItems: [
        {
          ...headband,
          instanceId: OwnedItemInstanceIdSchema.make("foreign:copy"),
        },
      ],
    },
  ]) {
    const saved = structuredClone(retained.success);
    for (const entry of saved.sessions)
      Object.assign(entry.state, {
        combatants: new Map(entry.state.combatants).set(wearerId, {
          ...actor,
          origin: { ...actor.origin, attunement: { kind: "available", end } },
        }),
      });
    expect(Result.isFailure(restoreBattleRuntimeContinuation(saved))).toBe(
      true,
    );
  }
  expect(wearer(jsonRestored(session))).toEqual(actor);
});

test("retained item-end facts reject other spellcasting classes than the wearer's", () => {
  const session = fixture(undefined, undefined, true);
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(session, null),
  );
  const actor = wearer(session);
  const attunement = actor.origin.attunement;
  if (attunement?.kind !== "available")
    throw new Error("Expected an available Attunement.");
  const [wizard, cleric] = attunement.end.classSpellcastings ?? [];
  if (wizard === undefined || cleric === undefined)
    throw new Error("Expected both classes' recalculated Spellcasting.");
  const issueWith = (classSpellcastings: readonly (typeof wizard)[]) => {
    const saved = structuredClone(retained);
    const end = { ...attunement.end, classSpellcastings };
    for (const entry of saved.sessions)
      Object.assign(entry.state, {
        combatants: new Map(entry.state.combatants).set(wearerId, {
          ...actor,
          origin: { ...actor.origin, attunement: { kind: "available", end } },
        }),
      });
    const restored = restoreBattleRuntimeContinuation(saved);
    return Result.isFailure(restored) ? restored.failure : null;
  };

  expect(issueWith([wizard, cleric])).toBeNull();
  for (const other of [
    [wizard],
    [cleric, wizard],
    [wizard, cleric, cleric],
    [wizard, { ...cleric, className: "druid" as const }],
  ])
    expect(issueWith(other)).toBe(
      "Saved Attunement spellcasting replacement changes the wearer's classes.",
    );
});

test("a paid burst resumes after terminal readied damage ends the caster's item bond at a JSON checkpoint", () => {
  const seed = wearerSeed(true);
  const { zeroHpLifecycle: _openingDying, ...alive } = seed.creatureInit;
  const watcherId = combatantId("attunement-core-watcher");
  let session = startBattleSessionRight({
    battleId: battleId("battle:attunement-core-paid-death"),
    combatants: [
      {
        ...seed,
        creatureInit: {
          ...alive,
          currentHp: Hp(1),
          maxHp: Hp(1),
          attunementEnd: {
            ...withoutAttunementInit(undefined, false),
            maxHp: Hp(1),
          },
        },
      },
      characterSeed({
        combatantId: watcherId,
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
        }),
      }),
      statBlockCreatureInit({
        combatantId: foeId,
        initiative: 5,
        currentHp: 7,
      }),
    ],
  });
  const opening = wearer(session);
  const ready = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(unitId("ray_of_frost"), "spellAttackDamage"),
      ),
      trigger: "afterDamage",
    }),
  );
  session = battleRuntimeSessionWithState(
    session,
    requireResolved(endTurn({ state: ready.state, actorId: watcherId })).state,
  );
  let result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: spellAct({ session, spellId: "ice_knife" }).subject,
      fills: [],
    },
  });
  let sawEndedAtBurst = false;
  let released = false;
  for (let step = 0; result.tag === "needsHoles" && step < 24; step++) {
    const restored = restoreTransaction(
      result.resolution.session,
      result.transaction,
    );
    if (restored.transaction === null)
      throw new Error("Expected a retained pending cast.");
    const envelope = battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    );
    if (envelope.tag !== "valid")
      throw new Error("Expected restored paid-cast envelope.");
    const frontier = envelope.envelope.frontier;
    if (frontier.kind === "interruptDecision") {
      const window = frontier.decisionHole;
      const responderId = window.eligibleResponders[0];
      if (responderId === undefined)
        throw new Error("Expected a discovered responder.");
      const readied = restored.session.state.readiedSpells.get(watcherId);
      const release: boolean =
        !released &&
        window.trigger === "afterDamage" &&
        window.eligibleResponders.includes(watcherId) &&
        readied !== undefined;
      result = settleBattleRuntimeTransaction({
        ...restored,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            window,
            release && readied !== undefined
              ? {
                  kind: "resolve",
                  responderId: watcherId,
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: readied.procedureRef,
                    fills: [],
                  },
                }
              : { kind: "decline", responderId },
          ),
        },
      });
      released ||= release;
      continue;
    }
    if (frontier.kind !== "holes")
      throw new Error("Expected a pending cast question.");
    const hole = frontier.holes[0];
    const isRay = frontier.replaySubject.tag === "runtimeCommand";
    if (hole.kind === "savingThrowOutcome") {
      const dead = wearer(restored.session);
      expect(dead.origin.attunement).toEqual({ kind: "ended" });
      expect(dead.zeroHpLifecycle).toMatchObject({
        deathSaves: { tag: "dead" },
      });
      expect(dead.origin.spellcasting?.classSpellcastings).toMatchObject([
        { abilityModifier: 2 },
      ]);
      sawEndedAtBurst = true;
    }
    result = settleBattleRuntimeTransaction({
      ...restored,
      operation: {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [
          answer(hole, isRay ? watcherId : wearerId, isRay ? wearerId : foeId),
        ],
      },
    });
  }
  if (result.tag === "invalid") throw new Error(result.resolution.message);
  if (result.tag !== "settled")
    throw new Error(
      "Paid cast did not settle within its finite question budget.",
    );
  expect(released).toBe(true);
  expect(sawEndedAtBurst).toBe(true);
  const final = wearer(result.session);
  expect(final.origin.attunement).toEqual({ kind: "ended" });
  expect(final.origin.resources).toEqual(opening.origin.resources);
  expect(final.origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 2 },
    { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
  ]);
  expect(result.session.state.combatants.get(foeId)?.hp).toBe(4);
  expect(result.session.state.interruptStack).toEqual([]);
});

function answer(
  hole: BattleHole,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleFill {
  if (hole.kind === "targetChoice")
    return spellTargetFill(hole, "ice_knife", casterId, targetId);
  if (hole.kind === "attackRoll")
    return attackRollFill(hole, { total: 20, naturalD20: 10 });
  if (hole.kind === "savingThrowOutcome") {
    const fill = savingThrowOutcomeFill(hole, [{ targetId, succeeded: false }]);
    return {
      ...fill,
      value: {
        ...fill.value,
        area: { originAnchorId: targetId, affectedTargetIds: [targetId] },
      },
    };
  }
  if (hole.kind === "concentrationSavingThrow")
    return concentrationSavingThrowFill(hole, true);
  if (hole.kind !== "rolledDice")
    throw new Error(`Unexpected paid-cast question: ${hole.kind}`);
  const rolls = hole.label.includes("2d6-cold")
    ? [[1, 1]]
    : hole.label.includes("1d8-cold")
      ? [[3]]
      : hole.label.includes("1d10-piercing")
        ? [[1]]
        : undefined;
  if (rolls === undefined)
    throw new Error(`Unexpected damage question: ${hole.label}`);
  return damageRollFillWithGroups(hole, rolls);
}
