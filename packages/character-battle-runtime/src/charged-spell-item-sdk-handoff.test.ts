// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_SPELLCASTING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-spellcasting magic-item.held-last-charge-destruction
import {
  battleActSpellPresentation,
  battleTablePositionId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleRuntimeSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type AvailableBattleAct,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleRuntimeTransactionResult,
  type CombatantId,
} from "@dnd/battle-runtime";
import { characterSheetCurrentHp } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { abilityScore, movementFeet } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  interruptDecisionFill,
  requireResolved,
  resolveBattleInterrupt,
  spellTargetAllocationFill,
  transactionHoleForTest,
  transactionNextAnswerForTest,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  executeCompelledFleeMovementFill,
  notTakenFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "../../battle-runtime/src/battle-reducer/battle-runtime-protocol.ts";
import { characterRetainedSpellProcedureExecution } from "../../battle-runtime/src/character-execution-queries.ts";
import {
  allyId,
  chargePool,
  chargedItemBattle,
  drops,
  endTurn,
  enemyId,
  fails,
  failsInConeOf,
  heldItem,
  holderId,
  isCasting,
  itemCasts,
  nonCaster,
  orders,
  ownCasting,
  roll,
  runtimeCommandAct,
  targetsEnemy,
  wizard,
  type Holding,
} from "./charged-item-sdk.test-support.ts";
import {
  characterSheetBattleInit,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import { settle } from "./potion-sdk.test-support.ts";
import {
  levelFiveClericBuild,
  levelFiveDruidBuild,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  requireCharacterCombatant,
  requireCombatant,
  requireHoleFromList,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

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

/** A melee attack the creature whose turn it is could make. */
function meleeAttackOf(session: BattleRuntimeSession) {
  const attack = discoverBattleActs(session).flatMap(
    ({ subject, initialHoles }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      initialHoles.some(
        (hole) =>
          hole.kind === "targetChoice" &&
          hole.attack?.targetConstraint.kind === "meleeReach",
      )
        ? [attackExecutionSelectionForSubjectForTest(subject)]
        : [],
  )[0];
  if (attack === undefined) throw new Error("Expected a melee attack.");
  return attack;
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
  { sheet }: Pick<ReturnType<typeof chargedItemBattle>, "sheet">,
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
  item: "magic_item_wand_of_magic_missiles",
  charges,
});
const fireballs = (charges: number, attuned = true): Holding => ({
  item: "magic_item_wand_of_fireballs",
  charges,
  attuned,
});

describe("a wand that casts a spell for its charges", () => {
  test("anyone casts Magic Missile from its wand, and the sheet keeps the charges left", () => {
    const battle = chargedItemBattle(nonCaster(), magicMissiles(7));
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
      ...heldItem,
      definitionId: "magic_item_wand_of_magic_missiles",
      remaining: 5,
    });
    expect(characterSheetCurrentHp(settled)).toBe(
      characterSheetCurrentHp(battle.sheet),
    );
  });

  test("only the levels its charges cover are offered", () => {
    const offered = (charges: number) =>
      castLevels(
        chargedItemBattle(nonCaster(), magicMissiles(charges)).session,
      );
    expect(offered(2)).toEqual([1, 2]);
    expect(offered(1)).toEqual([1]);
    expect(offered(0)).toEqual([]);
  });

  test.each([
    ["magic_item_wand_of_fireballs", "fireball"],
    ["magic_item_wand_of_lightning_bolts", "lightning_bolt"],
  ])("%s uses its own DC and no Spell Slot", (wand, spellId) => {
    const build = wizard(spellId);
    const { session } = chargedItemBattle(
      {
        ...build,
        abilityScores: { ...build.abilityScores, int: abilityScore(16) },
      },
      { ...fireballs(7), item: wand },
    );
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
    ).toEqual({ kind: "fixed", dc: 14 });
  });

  test("a Fireball from the wand grows with its charges and leaves the Spell Slots alone", () => {
    const { session } = chargedItemBattle(wizard("fireball"), fireballs(7));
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
    const { session } = chargedItemBattle(nonCaster(), magicMissiles(7));
    expect(
      chargePool(settle(session, readiedCasting(session).subject, [])),
    ).toEqual({
      kind: "live",
      remaining: 6,
    });
  });

  test("a holder who isn't attuned to a wand that needs it can't cast from it", () => {
    const { session } = chargedItemBattle(
      wizard("fireball"),
      fireballs(7, false),
    );
    expect(itemCasts(session)).toEqual([]);
    expect(chargePool(session)).toEqual({ kind: "live", remaining: 7 });
  });

  test("a wand can't enter battle without the record of the spell it casts", () => {
    const { sheet } = chargedItemBattle(nonCaster(), magicMissiles(7));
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

type InterruptFrontier = Extract<
  Extract<
    BattleRuntimeTransactionResult,
    { readonly tag: "needsHoles" }
  >["resolution"]["envelope"]["frontier"],
  { readonly kind: "interruptDecision" }
>;
type Reaction = Parameters<typeof interruptDecisionFill>[1];

/**
 * A casting that Reactions can interrupt, answered as far as these fills go.
 * Without a Reaction to choose it stops at the Reactions.
 */
function castThroughReactions(
  opening: BattleRuntimeSession,
  { subject }: Pick<AvailableBattleAct, "subject">,
  answers: readonly Parameters<typeof settle>[2][number][],
  react?: (
    frontier: InterruptFrontier,
    session: BattleRuntimeSession,
  ) => Reaction,
): BattleRuntimeTransactionResult {
  const remaining = [...answers];
  let result = settleBattleRuntimeTransaction({
    session: opening,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  while (result.tag === "needsHoles") {
    const { session, envelope } = result.resolution;
    const { frontier } = envelope;
    if (frontier.kind === "interruptDecision") {
      if (react === undefined) return result;
      result = settleBattleRuntimeTransaction({
        session,
        transaction: result.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            frontier.decisionHole,
            react(frontier, session),
          ),
        },
      });
      continue;
    }
    const answer = remaining.shift();
    if (answer === undefined) return result;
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
  return result;
}

function interruptFrontier(
  result: BattleRuntimeTransactionResult,
): InterruptFrontier {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected the Reactions to a casting.");
  return result.resolution.envelope.frontier;
}

function settledSession(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "settled")
    throw new Error(`Expected a settled casting, got ${result.tag}.`);
  return result.session;
}

/** The enemy's Reactions once the darts of a Magic Missile have targets. */
function missileReactions(
  session: BattleRuntimeSession,
  act: AvailableBattleAct,
) {
  return interruptFrontier(
    castThroughReactions(session, act, [darts(3)]),
  ).choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" && "procedureRef" in choice.subject
      ? [reactionProcedure(session, choice.subject.procedureRef)]
      : [],
  );
}

/** The first spell this creature can answer the casting with. */
const castsReaction =
  (responderId: CombatantId) =>
  ({ choices }: InterruptFrontier): Reaction => {
    const [choice] = choices;
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    )
      throw new Error("Expected a Reaction spell.");
    return {
      kind: "resolve",
      responderId,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: choice.subject.procedureRef,
        fills: [],
      },
    };
  };

test("Shield answers a wand's Magic Missile, but Counterspell never sees it cast", () => {
  const { session } = chargedItemBattle(
    wizard("magic_missile"),
    magicMissiles(7),
    {
      enemy: wizard("shield", "counterspell"),
    },
  );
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
  const { state } = settledSession(
    castThroughReactions(
      enemyTurn,
      ownCasting(enemyTurn),
      [
        dartsFrom(enemyId, holderId, 3),
        darts(3),
        roll([1, 1, 1]),
        roll([1, 1, 1]),
      ],
      (_, session) => {
        const readied = session.state.readiedSpells.get(holderId);
        return readied === undefined
          ? { kind: "decline", responderId: enemyId }
          : {
              kind: "resolve",
              responderId: holderId,
              choice: {
                kind: "releaseReadiedSpell",
                procedureRef: readied.procedureRef,
                fills: [],
              },
            };
      },
    ),
  );
  return (
    requireCombatant(enemyTurn.state, enemyId).hp -
    requireCombatant(state, enemyId).hp
  );
}

/**
 * The enemy's turn after the holder's own Fireball, cast with the last charge,
 * killed the holder.
 */
function enemyTurnAfterHolderDied(session: BattleRuntimeSession) {
  return startTurn(
    settle(session, itemCastAt(session, 3).subject, [
      failedSaveOf(holderId),
      roll(Array<number>(8).fill(6)),
    ]),
  );
}

const ROLL_BEFORE_TURN_ENDS =
  "A held item's last-charge destruction roll must be made before the turn ends.";

describe("a wand's last charge", () => {
  test.each([
    { face: 1, owned: [] as const, disposition: "destroyed" },
    { face: 2, owned: [0] as const, disposition: "live" },
  ])(
    "a $face on its d20 leaves the wand $disposition",
    ({ face, owned, disposition }) => {
      const battle = chargedItemBattle(nonCaster(), magicMissiles(3));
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
      castMagicMissile(
        chargedItemBattle(nonCaster(), magicMissiles(3)).session,
        3,
      ),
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
    const { session } = chargedItemBattle(nonCaster(), magicMissiles(1), {
      enemy: wizard("magic_missile"),
    });
    const readied = settle(session, readiedCasting(session).subject, []);
    expect(chargePool(readied)).toEqual({ kind: "lastChargeSpent" });
    const destroyed = rollForWand(readied, 1);
    expect(releasedDamage(endTurn(destroyed))).toBe(6);
  });

  test.each([1, 2])(
    "a holder killed by their own spell still has the wand rolled for (%i)",
    (face) => {
      const battle = chargedItemBattle(wizard("fireball"), fireballs(1), {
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
        message: ROLL_BEFORE_TURN_ENDS,
      });
      expect(canEndTurn(rollForWand(enemyTurn, face))).toBe(true);
    },
  );

  test.each([
    { option: "grovel", command: "executeCompelledGrovel" },
    { option: "drop", command: "executeCompelledDrop" },
    { option: "flee", command: "executeCompelledFlee" },
    { option: "approach", command: "executeCompelledApproach" },
  ] as const)(
    "a creature ordered to $option obeys, which can end its turn, after the roll",
    ({ option, command }) => {
      const { session } = chargedItemBattle(wizard("fireball"), fireballs(1), {
        currentHp: 1,
        ally: levelFiveClericBuild({ preparedSpells: [unitId("command")] }),
      });
      const enemyTurn = enemyTurnAfterHolderDied(
        endTurn(
          settle(session, ownCasting(session).subject, [
            targetsEnemy("command", allyId),
            orders(option),
            fails,
          ]),
        ),
      );
      expect(runtimeCommandAct(enemyTurn, command)).toBeUndefined();

      const rolled = rollForWand(enemyTurn, 2);
      const obeys = runtimeCommandAct(rolled, command);
      if (obeys === undefined) throw new Error("Expected the order.");
      const obey = (battle: BattleRuntimeSession) =>
        resolveBattleRuntimeSubject({
          session: battle,
          subject: obeys.subject,
          fills: [],
        });
      expect(obey(enemyTurn)).toMatchObject({
        tag: "invalid",
        message: ROLL_BEFORE_TURN_ENDS,
      });
      expect(obey(rolled).tag).not.toBe("invalid");
    },
  );

  test("an order already being obeyed is carried out before the roll", () => {
    const { session } = chargedItemBattle(nonCaster(), magicMissiles(3), {
      ally: levelFiveClericBuild({ preparedSpells: [unitId("command")] }),
    });
    const holderTurn = endTurn(
      settle(session, ownCasting(session).subject, [
        targetsEnemy("command", allyId),
        orders("flee"),
        fails,
      ]),
    );
    const enemyTurn = endTurn(holderTurn);
    const flight = runtimeCommandAct(enemyTurn, "executeCompelledFlee");
    if (flight === undefined) throw new Error("Expected the order.");
    const asked = settleBattleRuntimeTransaction({
      session: enemyTurn,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: flight.subject,
        fills: [],
      },
    });
    const fled = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(asked),
      operation: {
        kind: "ordinarySubject",
        subject: flight.subject,
        fills: [
          executeCompelledFleeMovementFill(
            transactionHoleForTest(asked, "movement"),
            {
              distanceFeet: 30,
              provokedOpportunityAttacks: [
                {
                  reactorId: holderId,
                  distanceFeet: movementFeet(5),
                  ...meleeAttackOf(holderTurn),
                },
              ],
            },
          ),
        ],
      },
    });
    const { decisionHole } = interruptFrontier(fled);
    // No item casts a spell as a Reaction yet, so the wand's last charge is
    // spent by hand while the flight waits on the holder's Reaction.
    const { session: waiting } = transactionNextAnswerForTest(fled);
    const holder = requireCharacterCombatant(waiting.state, holderId);
    const pool = holder.origin.heldItemChargePool;
    if (pool === undefined) throw new Error("Expected the wand.");
    const spent = {
      ...waiting.state,
      combatants: new Map(waiting.state.combatants).set(holderId, {
        ...holder,
        origin: {
          ...holder.origin,
          heldItemChargePool: {
            ...pool,
            disposition: { kind: "lastChargeSpent" },
          } as typeof pool,
        },
      }),
    };
    expect(
      destructionRoll(battleRuntimeSessionWithState(waiting, spent)),
    ).toBeUndefined();

    const { state: obeyed } = requireResolved(
      resolveBattleInterrupt({
        state: spent,
        fill: interruptDecisionFill(decisionHole, {
          kind: "decline",
          responderId: holderId,
        }),
      }),
    );
    expect(
      chargePool(
        rollForWand(battleRuntimeSessionWithState(waiting, obeyed), 2),
      ),
    ).toEqual({ kind: "live", remaining: 0 });
  });

  test("a creature flees from Fear, which leaves it the rest of its turn, before the roll", () => {
    const { session } = chargedItemBattle(wizard("fireball"), fireballs(1), {
      currentHp: 1,
      ally: wizard("fear"),
    });
    const enemyTurn = enemyTurnAfterHolderDied(
      endTurn(
        settle(session, ownCasting(session).subject, [
          failsInConeOf(allyId),
          drops,
          drops,
        ]),
      ),
    );
    const flight = runtimeCommandAct(enemyTurn, "executeCompelledFlee");
    if (flight === undefined) throw new Error("Expected the enemy to flee.");
    const cornered = resolveBattleRuntimeSubject({
      session: enemyTurn,
      subject: flight.subject,
      fills: [
        notTakenFill(requireHoleFromList(flight.initialHoles, "movement")),
      ],
    });
    expect(cornered.tag).toBe("resolved");
    expect(canEndTurn(cornered.session)).toBe(false);
    expect(canEndTurn(rollForWand(cornered.session, 2))).toBe(true);
  });

  test("the roll waits for a spell that is half cast", () => {
    const { session } = chargedItemBattle(wizard("fireball"), fireballs(1), {
      currentHp: 1,
      ally: wizard("shield"),
      enemy: wizard("magic_missile"),
    });
    const enemyTurn = enemyTurnAfterHolderDied(endTurn(session));
    const owed = destructionRoll(enemyTurn);
    if (owed === undefined) throw new Error("Expected the wand's roll.");
    const missile = ownCasting(enemyTurn);
    const targets = dartsFrom(enemyId, allyId, 3);
    const declines = () => ({ kind: "decline", responderId: allyId }) as const;
    for (const halfCast of [
      castThroughReactions(enemyTurn, missile, [targets]),
      castThroughReactions(enemyTurn, missile, [targets], declines),
    ]) {
      if (halfCast.tag !== "needsHoles")
        throw new Error("Expected an unfinished casting.");
      const { session: during } = halfCast.resolution;
      expect(destructionRoll(during)).toBeUndefined();
      const fills = [roll([1])(owed.initialHoles)];
      const early = resolveBattleRuntimeSubject({
        session: during,
        subject: owed.subject,
        fills,
      });
      expect(early.tag).toBe("invalid");
      expect(chargePool(early.session)).toEqual({ kind: "lastChargeSpent" });
      expect(
        settleBattleRuntimeTransaction({
          session: during,
          transaction: halfCast.transaction,
          operation: { kind: "ordinarySubject", subject: owed.subject, fills },
        }).tag,
      ).toBe("invalid");
    }

    const cast = settledSession(
      castThroughReactions(
        enemyTurn,
        missile,
        [targets, roll([1, 1, 1])],
        declines,
      ),
    );
    expect(chargePool(rollForWand(cast, 1))?.kind).toBe("destroyed");
  });

  test.each([
    { shield: "declined", damage: 6 },
    { shield: "cast", damage: 0 },
  ])(
    "is spent once on a Magic Missile, with Shield $shield",
    ({ shield, damage }) => {
      const { session } = chargedItemBattle(nonCaster(), magicMissiles(1), {
        enemy: wizard("shield"),
      });
      const cast = settledSession(
        castThroughReactions(
          session,
          itemCastAt(session, 1),
          [darts(3), roll([1, 1, 1])],
          shield === "cast"
            ? castsReaction(enemyId)
            : () => ({ kind: "decline", responderId: enemyId }),
        ),
      );
      expect(
        requireCombatant(session.state, enemyId).hp -
          requireCombatant(cast.state, enemyId).hp,
      ).toBe(damage);
      expect(chargePool(cast)).toEqual({ kind: "lastChargeSpent" });
      expect(
        discoverBattleActs(cast).filter(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "rollHeldItemDestruction",
        ),
      ).toHaveLength(1);
      const rolled = rollForWand(cast, 2);
      expect(chargePool(rolled)).toEqual({ kind: "live", remaining: 0 });
      expect(destructionRoll(rolled)).toBeUndefined();
    },
  );

  test("the roll is still made when the spell killed everyone", () => {
    const battle = chargedItemBattle(wizard("fireball"), fireballs(1), {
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
    const battle = chargedItemBattle(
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
    const battle = chargedItemBattle(wizard("fireball"), fireballs(1));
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
