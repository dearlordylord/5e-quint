// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SPELLCASTING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-spellcasting magic-item.held-last-charge-destruction
import {
  battleActSpellPresentation,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleRuntimeSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type AvailableBattleAct,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import { characterSheetCurrentHp } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  interruptDecisionFill,
  spellTargetAllocationFill,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "../../battle-runtime/src/battle-reducer/battle-runtime-protocol.ts";
import { characterRetainedSpellProcedureExecution } from "../../battle-runtime/src/character-execution-queries.ts";
import {
  characterSheetBattleInit,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveDruidBuild,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireCombatant,
  requireHoleFromList,
  requireSuccess,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const holderId = combatantId("wand-holder");
const enemyId = combatantId("wand-enemy");
const instanceId = OwnedItemInstanceIdSchema.make("wand:held");
const heldWand = { kind: "itemInstance", instanceId } as const;

const nonCaster = () => levelFiveLegalFighterBuild();
const wizard = (...spells: readonly string[]) =>
  levelFiveWizardBuild({ preparedSpells: spells.map(unitId) });

type Holding = {
  readonly wand: string;
  readonly charges: number;
  readonly attuned?: boolean;
};

function holding(
  build: FixtureBuild,
  { wand, charges, attuned = false }: Holding,
): FixtureBuild {
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          ...heldWand,
          definitionId: unitId(wand),
          remaining: resourceCount(charges),
        },
      ],
      loadout: { heldItem: { instanceId, hand: "left" } },
      ...(attuned ? { attunements: [heldWand] } : {}),
    },
  };
}

/** The wand's holder, and an enemy whose turn comes next. */
function wandBattle(
  holder: FixtureBuild,
  wand: Holding,
  {
    enemy = nonCaster(),
    enemyHp,
    ...holderSheet
  }: Partial<
    Pick<
      Parameters<typeof characterSheet>[0],
      "currentHp" | "druidWildShapeKnownFormStatBlockIds"
    >
  > & { readonly enemy?: FixtureBuild; readonly enemyHp?: number } = {},
) {
  const opening = characterSheet({
    characterIdText: "character:wand-holder",
    combatantId: holderId,
    build: holding(holder, wand),
    initiative: 20,
    ...holderSheet,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:charged-wand",
    characters: [
      opening,
      characterSheet({
        characterIdText: "character:wand-enemy",
        combatantId: enemyId,
        build: enemy,
        initiative: 10,
        ...(enemyHp === undefined ? {} : { currentHp: enemyHp }),
      }),
    ],
    monsters: [],
  });
  return { sheet: opening.sheet, session };
}

/** A spell cast at once, rather than Readied. */
function isCasting({ subject }: AvailableBattleAct): boolean {
  return subject.tag === "actionSpell" && subject.mode.tag === "cast";
}

function itemCasts(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return invocation?.tag === "heldItemCharges" && isCasting(act)
      ? [{ act, invocation }]
      : [];
  });
}

function castLevels(session: BattleRuntimeSession) {
  return itemCasts(session).map(({ invocation }) => invocation.castLevel);
}

function itemCastAt(
  session: BattleRuntimeSession,
  castLevel: number,
): AvailableBattleAct {
  const cast = itemCasts(session).find(
    ({ invocation }) => invocation.castLevel === castLevel,
  );
  if (cast === undefined)
    throw new Error(`Expected a level ${castLevel} casting from the wand.`);
  return cast.act;
}

/** A casting of the acting creature's own, from a Spell Slot. */
function ownCasting(session: BattleRuntimeSession): AvailableBattleAct {
  const cast = discoverBattleActs(session).find(
    (act) =>
      isCasting(act) &&
      battleActSpellPresentation(act)?.invocation.tag === "spellSlot",
  );
  if (cast === undefined) throw new Error("Expected a casting from a slot.");
  return cast;
}

/** The lowest-level casting from the wand, Readied until the enemy casts. */
function readiedCasting(session: BattleRuntimeSession): AvailableBattleAct {
  const readied = discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "actionSpell" &&
      act.subject.mode.tag === "ready" &&
      act.subject.mode.trigger === "spellCast" &&
      battleActSpellPresentation(act)?.invocation.tag === "heldItemCharges",
  );
  if (readied === undefined) throw new Error("Expected a Readied casting.");
  return readied;
}

function chargePool(session: BattleRuntimeSession) {
  return requireCharacterCombatant(session.state, holderId).origin
    .heldItemChargePool?.disposition;
}

const roll =
  (...groups: readonly (readonly number[])[]) =>
  (holes: readonly BattleHole[]) =>
    damageRollFillWithGroups(requireHoleFromList(holes, "rolledDice"), groups);

const dartsFrom =
  (casterId: CombatantId, targetId: CombatantId, count: number) =>
  (holes: readonly BattleHole[]) =>
    spellTargetAllocationFill(
      requireHoleFromList(holes, "spellTargetAllocation"),
      [{ targetId, count }],
      casterId,
    );
const darts = (count: number) => dartsFrom(holderId, enemyId, count);

/** These creatures fail their saves against an area centred on the first. */
const failedSaveOf =
  (first: CombatantId, ...others: readonly CombatantId[]) =>
  (holes: readonly BattleHole[]) => {
    const { holeId } = requireHoleFromList(holes, "savingThrowOutcome");
    const [firstOutcome, ...otherOutcomes] = [first, ...others].map(
      (targetId) => ({
        targetId,
        succeeded: false,
        withoutRoll: true as const,
      }),
    );
    if (firstOutcome === undefined) throw new Error("Expected an outcome.");
    return {
      kind: "savingThrowOutcome" as const,
      holeId,
      value: {
        area: {
          kind: "pointOriginSphereSaveDamageArea" as const,
          originAnchor: { kind: "combatant" as const, combatantId: first },
          affectedTargetIds: [first, ...others],
          objectIgnitionFacts: [],
        },
        outcomes: [firstOutcome, ...otherOutcomes],
      },
    };
  };

const failedSave = failedSaveOf(enemyId);

function castMagicMissile(session: BattleRuntimeSession, castLevel: number) {
  const count = castLevel + 2;
  return settle(session, itemCastAt(session, castLevel).subject, [
    darts(count),
    roll(Array<number>(count).fill(1)),
  ]);
}

function destructionRoll(session: BattleRuntimeSession) {
  return runtimeCommandAct(session, "rollHeldItemDestruction");
}

function rollForWand(session: BattleRuntimeSession, face: number) {
  const act = destructionRoll(session);
  if (act === undefined) throw new Error("Expected the wand's roll.");
  return settle(session, act.subject, [roll([face])]);
}

function runtimeCommandAct(
  session: BattleRuntimeSession,
  command: BattleRuntimeCommand,
) {
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
}

function canEndTurn(session: BattleRuntimeSession) {
  return runtimeCommandAct(session, "endTurn") !== undefined;
}

function startTurn(session: BattleRuntimeSession) {
  const act = runtimeCommandAct(session, "startTurn");
  if (act === undefined) throw new Error("Expected a turn to start.");
  return settle(session, act.subject, []);
}

/** The holder takes a form its hands go into, and the wand falls. */
function wildShapeDroppingWand(session: BattleRuntimeSession) {
  const shape = discoverBattleActs(session).find(({ initialHoles }) =>
    initialHoles.some(({ kind }) => kind === "wildShapeEquipmentDisposition"),
  );
  if (shape === undefined) throw new Error("Expected Wild Shape.");
  return settle(session, shape.subject, [
    (holes) => {
      const hole = requireHoleFromList(holes, "wildShapeEquipmentDisposition");
      return {
        kind: "wildShapeEquipmentDisposition",
        holeId: hole.holeId,
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: hole.candidates.map((item) => ({
            item,
            disposition: "falls",
            fallInActorSpace: {
              kind: "actorSpace",
              positionId: battleTablePositionId("wand:holder-space"),
            },
          })),
        },
      };
    },
  ]);
}

function settleSheet(
  { sheet }: Pick<ReturnType<typeof wandBattle>, "sheet">,
  battleSession: BattleRuntimeSession,
) {
  return settleCharacterSheetFromBattle({
    sheet,
    battleSession,
    combatantId: holderId,
    statBlockCatalog: srdStatBlockCatalog,
    unitLibrary,
  });
}

const magicMissiles = (charges: number): Holding => ({
  wand: "magic_item_wand_of_magic_missiles",
  charges,
});
const fireballs = (charges: number, attuned = true): Holding => ({
  wand: "magic_item_wand_of_fireballs",
  charges,
  attuned,
});

describe("a wand that casts a spell for its charges", () => {
  test("anyone casts Magic Missile from its wand, and the sheet keeps the charges left", () => {
    const battle = wandBattle(nonCaster(), magicMissiles(7));
    expect(castLevels(battle.session)).toEqual([1, 2, 3]);
    const cast = castMagicMissile(battle.session, 2);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 5 });
    // Four darts, 1d4 + 1 each.
    expect(
      requireCombatant(battle.session.state, enemyId).hp -
        requireCombatant(cast.state, enemyId).hp,
    ).toBe(8);
    // It took the Magic action.
    expect(castLevels(cast)).toEqual([]);
    expect(destructionRoll(cast)).toBeUndefined();
    expect(canEndTurn(cast)).toBe(true);

    const settled = requireSuccess(settleSheet(battle, cast));
    expect(settled.build.equipment.owned).toContainEqual({
      ...heldWand,
      definitionId: "magic_item_wand_of_magic_missiles",
      remaining: 5,
    });
    expect(characterSheetCurrentHp(settled)).toBe(
      characterSheetCurrentHp(battle.sheet),
    );
  });

  test("only the levels its charges cover are offered", () => {
    const offered = (charges: number) =>
      castLevels(wandBattle(nonCaster(), magicMissiles(charges)).session);
    expect(offered(2)).toEqual([1, 2]);
    expect(offered(1)).toEqual([1]);
    expect(offered(0)).toEqual([]);
  });

  test.each([
    ["magic_item_wand_of_fireballs", "fireball"],
    ["magic_item_wand_of_lightning_bolts", "lightning_bolt"],
  ])("%s uses its own DC and no Spell Slot", (wand, spellId) => {
    const { session } = wandBattle(wizard(spellId), {
      ...fireballs(7),
      wand,
    });
    expect(
      itemCasts(session).map(({ act, invocation }) => ({
        spellId: invocation.spellId,
        castLevel: invocation.castLevel,
        dc: requireHoleFromList(act.initialHoles, "savingThrowOutcome").dc,
      })),
    ).toEqual(
      [3, 4, 5].map((castLevel) => ({
        spellId,
        castLevel,
        dc: { kind: "fixed", dc: 15 },
      })),
    );
    // The Wizard's own casting of the same spell keeps the Wizard's DC.
    const ownCasting = discoverBattleActs(session).find((act) => {
      const invocation = battleActSpellPresentation(act)?.invocation;
      return (
        isCasting(act) &&
        invocation?.tag === "spellSlot" &&
        invocation.spellId === spellId
      );
    });
    expect(
      requireHoleFromList(ownCasting?.initialHoles ?? [], "savingThrowOutcome")
        .dc,
    ).toEqual({ kind: "caster_spell_save_dc" });
  });

  test("a Fireball from the wand grows with its charges and leaves the Spell Slots alone", () => {
    const { session } = wandBattle(wizard("fireball"), fireballs(7));
    const cast = settle(session, itemCastAt(session, 5).subject, [
      failedSave,
      roll(Array<number>(10).fill(1)),
    ]);
    expect(chargePool(cast)).toEqual({ kind: "live", remaining: 4 });
    expect(
      requireCombatant(session.state, enemyId).hp -
        requireCombatant(cast.state, enemyId).hp,
    ).toBe(10);
    const slots = ({ state }: BattleRuntimeSession) =>
      requireCharacterCombatant(state, holderId).origin.spellcasting
        ?.spellSlots;
    expect(slots(cast)).toEqual(slots(session));
  });

  test("Readying the wand's spell expends its charges at once", () => {
    const { session } = wandBattle(nonCaster(), magicMissiles(7));
    expect(
      chargePool(settle(session, readiedCasting(session).subject, [])),
    ).toEqual({
      kind: "live",
      remaining: 6,
    });
  });

  test("a holder who isn't attuned to a wand that needs it can't cast from it", () => {
    const { session } = wandBattle(wizard("fireball"), fireballs(7, false));
    expect(itemCasts(session)).toEqual([]);
    expect(chargePool(session)).toEqual({ kind: "live", remaining: 7 });
  });

  test("a wand can't enter battle without the record of the spell it casts", () => {
    const { sheet } = wandBattle(nonCaster(), magicMissiles(7));
    const missing = unitId("magic_missile");
    const result = characterSheetBattleInit({
      sheet,
      combatantId: holderId,
      displayName: "Wand holder",
      initiative: initiativeScore(20),
      ammunitionStocks: [],
      unitLibrary: {
        ...unitLibrary,
        getUnit: (id) =>
          id === missing ? Option.none() : unitLibrary.getUnit(id),
      },
      statBlockCatalog: srdStatBlockCatalog,
    });
    expect(result).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining(missing) },
    });
  });
});

function reactionProcedure(
  { state }: BattleRuntimeSession,
  procedureRef: Parameters<typeof characterRetainedSpellProcedureExecution>[1],
) {
  return characterRetainedSpellProcedureExecution(
    requireCharacterCombatant(state, enemyId).origin.execution,
    procedureRef,
  )?.procedure;
}

/** The enemy's Reactions once the darts of a Magic Missile have targets. */
function missileReactions(
  session: BattleRuntimeSession,
  { subject }: AvailableBattleAct,
) {
  const asked = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (
    asked.tag !== "needsHoles" ||
    asked.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected the darts' targets.");
  const { holes } = asked.resolution.envelope.frontier;
  const targeted = settleBattleRuntimeTransaction({
    session: asked.resolution.session,
    transaction: asked.transaction,
    operation: { kind: "ordinarySubject", subject, fills: [darts(3)(holes)] },
  });
  if (
    targeted.tag !== "needsHoles" ||
    targeted.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected the enemy's Reactions.");
  return targeted.resolution.envelope.frontier.choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" && "procedureRef" in choice.subject
      ? [reactionProcedure(session, choice.subject.procedureRef)]
      : [],
  );
}

test("Shield answers a wand's Magic Missile, but Counterspell never sees it cast", () => {
  const { session } = wandBattle(wizard("magic_missile"), magicMissiles(7), {
    enemy: wizard("shield", "counterspell"),
  });
  const fromWand = itemCastAt(session, 1);
  // Shield at each level the enemy has a Spell Slot for.
  expect(missileReactions(session, fromWand)).toEqual(
    Array(3).fill("triggeredArmorDefense"),
  );
  const fromSlot = ownCasting(session);
  // The table says who sees a casting that has components.
  const asksWhoSees = (act: AvailableBattleAct) =>
    act.initialHoles.some(
      ({ holeId }) => holeId === SPELL_CAST_REACTION_FACTS_HOLE_ID,
    );
  expect(asksWhoSees(fromSlot)).toBe(true);
  expect(asksWhoSees(fromWand)).toBe(false);
});

/**
 * What the holder's Readied Magic Missile deals to the enemy when it is
 * released as the enemy casts one of its own.
 */
function releasedDamage(enemyTurn: BattleRuntimeSession): number {
  const answers = [dartsFrom(enemyId, holderId, 3), darts(3), roll([1, 1, 1])];
  let result = settleBattleRuntimeTransaction({
    session: enemyTurn,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: ownCasting(enemyTurn).subject,
      fills: [],
    },
  });
  while (result.tag === "needsHoles") {
    const { session, envelope } = result.resolution;
    const { frontier } = envelope;
    if (frontier.kind === "interruptDecision") {
      const readied = session.state.readiedSpells.get(holderId);
      result = settleBattleRuntimeTransaction({
        session,
        transaction: result.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            frontier.decisionHole,
            readied === undefined
              ? { kind: "decline", responderId: enemyId }
              : {
                  kind: "resolve",
                  responderId: holderId,
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: readied.procedureRef,
                    fills: [],
                  },
                },
          ),
        },
      });
      continue;
    }
    const answer = answers.shift();
    if (answer === undefined) break;
    result = settleBattleRuntimeTransaction({
      session,
      transaction: result.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [answer(frontier.holes)],
      },
    });
  }
  if (result.tag === "invalid") throw new Error(result.resolution.message);
  const { state } = result.resolution.session;
  return (
    requireCombatant(enemyTurn.state, enemyId).hp -
    requireCombatant(state, enemyId).hp
  );
}

describe("a wand's last charge", () => {
  test.each([
    { face: 1, owned: [] as const, disposition: "destroyed" },
    { face: 2, owned: [0] as const, disposition: "live" },
  ])(
    "a $face on its d20 leaves the wand $disposition",
    ({ face, owned, disposition }) => {
      const battle = wandBattle(nonCaster(), magicMissiles(3));
      const spent = castMagicMissile(battle.session, 3);
      expect(chargePool(spent)).toEqual({ kind: "lastChargeSpent" });
      expect(canEndTurn(spent)).toBe(false);
      expect(settleSheet(battle, spent)).toMatchObject({
        _tag: "Failure",
        failure: { check: "activeBattleLocalState" },
      });

      const rolled = rollForWand(spent, face);
      expect(chargePool(rolled)?.kind).toBe(disposition);
      expect(destructionRoll(rolled)).toBeUndefined();
      expect(canEndTurn(rolled)).toBe(true);
      expect(
        requireSuccess(settleSheet(battle, rolled))
          .build.equipment.owned.filter(({ kind }) => kind === "itemInstance")
          .map((item) => item.kind === "itemInstance" && item.remaining),
      ).toEqual(owned);
    },
  );

  test("a saved battle keeps a destroyed wand only with the roll that destroyed it", () => {
    const rolled = rollForWand(
      castMagicMissile(wandBattle(nonCaster(), magicMissiles(3)).session, 3),
      1,
    );
    const saved = requireSuccess(retainBattleRuntimeContinuation(rolled, null));
    const restored = requireSuccess(restoreBattleRuntimeContinuation(saved));
    expect(chargePool(restored.session)).toEqual(chargePool(rolled));

    const holder = requireCharacterCombatant(rolled.state, holderId);
    const pool = holder.origin.heldItemChargePool;
    if (pool?.disposition.kind !== "destroyed")
      throw new Error("Expected a destroyed wand.");
    const fromAnotherRoll = {
      ...pool,
      disposition: {
        ...pool.disposition,
        holeId: holeId("battle:held-item-spellcasting:other"),
      },
    } as typeof pool;
    const combatants = new Map(rolled.state.combatants).set(holderId, {
      ...holder,
      origin: {
        ...holder.origin,
        heldItemChargePool: fromAnotherRoll,
      },
    });
    const ofAnotherWand = {
      ...saved,
      sessions: saved.sessions.map((session) => ({
        ...session,
        state: { ...session.state, combatants },
      })),
    };
    expect(
      Result.isFailure(restoreBattleRuntimeContinuation(ofAnotherWand)),
    ).toBe(true);
  });

  test("a spell Readied with it is still released after the wand is destroyed", () => {
    const { session } = wandBattle(nonCaster(), magicMissiles(1), {
      enemy: wizard("magic_missile"),
    });
    const readied = settle(session, readiedCasting(session).subject, []);
    expect(chargePool(readied)).toEqual({ kind: "lastChargeSpent" });
    const destroyed = rollForWand(readied, 1);
    const endTurn = runtimeCommandAct(destroyed, "endTurn");
    if (endTurn === undefined) throw new Error("Expected the turn's end.");
    const enemyTurn = settle(destroyed, endTurn.subject, []);
    expect(releasedDamage(enemyTurn)).toBe(6);
  });

  test.each([1, 2])(
    "a holder killed by their own spell still has the wand rolled for (%i)",
    (face) => {
      const battle = wandBattle(wizard("fireball"), fireballs(1), {
        currentHp: 1,
      });
      const killed = settle(
        battle.session,
        itemCastAt(battle.session, 3).subject,
        [failedSaveOf(holderId), roll(Array<number>(8).fill(6))],
      );
      expect(requireCombatant(killed.state, holderId).hp).toBe(0);
      expect(runtimeCommandAct(killed, "startTurn")?.subject.actorId).toBe(
        enemyId,
      );
      expect(chargePool(killed)).toEqual({ kind: "lastChargeSpent" });
      expect(
        requireSuccess(settleSheet(battle, rollForWand(killed, face))).build
          .equipment.owned,
      ).toHaveLength(battle.sheet.build.equipment.owned.length - (2 - face));

      // The enemy's turn can start before the roll, but not end.
      const enemyTurn = startTurn(killed);
      expect(canEndTurn(enemyTurn)).toBe(false);
      expect(
        resolveBattleRuntimeSubject({
          session: enemyTurn,
          subject: {
            tag: "runtimeCommand",
            actorId: enemyId,
            command: "endTurn",
          },
          fills: [],
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "A held item's last-charge destruction roll must be made before the turn ends.",
      });
      expect(canEndTurn(rollForWand(enemyTurn, face))).toBe(true);
    },
  );

  test("the roll is still made when the spell killed everyone", () => {
    const battle = wandBattle(wizard("fireball"), fireballs(1), {
      currentHp: 1,
      enemy: wizard(),
      enemyHp: 1,
    });
    const over = settle(battle.session, itemCastAt(battle.session, 3).subject, [
      failedSaveOf(holderId, enemyId),
      roll(Array<number>(8).fill(6)),
    ]);
    const [owed, ...otherActs] = discoverBattleActs(over);
    expect(otherActs).toEqual([]);
    if (owed === undefined) throw new Error("Expected the wand's roll.");
    const rolled = resolveBattleRuntimeSubject({
      session: over,
      subject: owed.subject,
      fills: [roll([1])(owed.initialHoles)],
    });
    expect(rolled.tag).toBe("resolved");
    expect(chargePool(rolled.session)?.kind).toBe("destroyed");
    expect(
      requireSuccess(settleSheet(battle, rolled.session)).build.equipment.owned,
    ).toHaveLength(battle.sheet.build.equipment.owned.length - 1);
  });

  test("a wand dropped before its roll leaves the ground when it is destroyed", () => {
    const battle = wandBattle(
      levelFiveDruidBuild({ preparedSpells: [] }),
      magicMissiles(1),
      {
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
      },
    );
    const dropped = wildShapeDroppingWand(castMagicMissile(battle.session, 1));
    expect(dropped.state.objectCustody.get(holderId)?.size).toBe(1);
    const destroyed = rollForWand(dropped, 1);
    expect(destroyed.state.objectCustody.has(holderId)).toBe(false);
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(
          requireSuccess(retainBattleRuntimeContinuation(destroyed, null)),
        ),
      ),
    ).toBe(true);
  });

  test("a destroyed wand takes its Attunement along", () => {
    const battle = wandBattle(wizard("fireball"), fireballs(1));
    const spent = settle(
      battle.session,
      itemCastAt(battle.session, 3).subject,
      [failedSave, roll(Array<number>(8).fill(1))],
    );
    const { equipment } = requireSuccess(
      settleSheet(battle, rollForWand(spent, 1)),
    ).build;
    expect(equipment).not.toHaveProperty("attunements");
  });
});
