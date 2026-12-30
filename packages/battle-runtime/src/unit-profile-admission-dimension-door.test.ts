// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-DIMENSION-DOOR dimension_door
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-accompanied-teleportation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
//
// RAW: .references/srd-5.2.1/spells.md, "Dimension Door": "You can also
// teleport one willing creature. The creature must be within 5 feet of you when
// you teleport, and it teleports to a space within 5 feet of your destination
// space. If you, the other creature, or both would arrive in a space occupied
// by a creature or completely filled by one or more objects, you and any
// creature traveling with you each take 4d6 Force damage, and the teleportation
// fails."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  difficultyClass,
  movementFeet,
  NonNegativeInteger,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "./antimagic-field.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { MAGIC_SUPPRESSION_TRANSIT_BLOCKING_MESSAGE } from "./battle-reducer/magic-suppression-transit-blocking.ts";
import { accompaniedTeleportationProfile } from "./battle-reducer/spell-procedure-profiles/accompanied-teleportation.ts";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  fighterId,
  goblinId,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { withDamageCurse } from "./bestow-curse.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import {
  battleExecutionScopeOrdinal,
  battleId,
  battleStatBlockExecutionScopeRef,
  battleStatBlockProcedureExecutionRef,
} from "./identity.ts";
import {
  battleAreaId,
  battleFrontierInterruptDecisionForState,
  battleTablePositionId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleMagicSuppressionTransitWitness,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleTargetSpatialFact,
  type CombatantId,
} from "./index.ts";
import {
  withCreature,
  withKilledCreature,
  withState,
} from "./revivify.test-support.ts";
import { battleSessionWith } from "./stat-block-attack-rider.test-support.ts";
import {
  orcRelentlessEnduranceUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackDamageDispositionFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  accompaniedTeleportationFill,
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  combatantId,
  resolveBattleSubject,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
} from "./unit-profile-admission.test-support.ts";

const dimensionDoorUnitId = "dimension_door";
const allyId = combatantId("unit-profile-dimension-door-ally");
const HP = 100;
/** The dice of a blocked arrival, 10 Force damage. */
const DICE = [1, 2, 3, 4];

type Teleport = Extract<
  BattleFill,
  { readonly kind: "accompaniedTeleportation" }
>["value"];
type Companion = NonNullable<Teleport["companion"]>;
type RolledDice = Extract<BattleHole, { readonly kind: "rolledDice" }>;
type DamageOrderHole = Extract<
  BattleHole,
  { readonly kind: "simultaneousDamageOrder" }
>;

function teleportBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(dimensionDoorUnitId)],
    spellSlots: [{ spellLevel: 4, count: 1 }],
    extraTargetIds: [allyId],
    casterHp: HP,
    casterMaxHp: HP,
    targetHp: HP,
    targetMaxHp: HP,
    extraTargetHp: HP,
    extraTargetMaxHp: HP,
    ...input,
  });
}

const companion = (value: Partial<Companion> = {}): Companion => ({
  combatantId: allyId,
  disposition: "willing",
  destinationId: battleTablePositionId("companion-destination"),
  distanceFromCasterFeet: movementFeet(5),
  distanceFromDestinationFeet: movementFeet(5),
  magicSuppressionTransit: [],
  ...value,
});

const BLOCKED = { companion: companion(), arrival: "blocked" } as const;

/** One casting, which takes the same teleport and more fills each time. */
function casting(
  session: BattleRuntimeSession,
  value: Partial<Teleport> = {},
  spatialFacts: readonly BattleTargetSpatialFact[] = [],
) {
  const { subject, initialHoles } = spellAct({
    session,
    spellId: dimensionDoorUnitId,
  });
  const hole = requireHole(initialHoles, "accompaniedTeleportation");
  const teleport = accompaniedTeleportationFill(hole, value, spatialFacts);
  return {
    hole,
    subject,
    resolve: (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [teleport, ...fills],
      }),
  };
}

const damageOrderFill = (
  { kind, holeId }: DamageOrderHole,
  damagedIds: DamageOrderHole["damagedIds"],
): BattleFill => ({ kind, holeId, value: { damagedIds } });

/**
 * Resolves with the fills, and says who takes the damage first if the battle
 * asks: the traveller named, or else the caster.
 */
function resolvedInOrder(
  resolve: (...fills: readonly BattleFill[]) => BattleResolutionResult,
  fills: readonly BattleFill[],
  first?: CombatantId,
): BattleResolutionResult {
  const result = resolve(...fills);
  const order =
    result.tag === "needsHoles"
      ? askedOf(result, "simultaneousDamageOrder")[0]
      : undefined;
  if (order === undefined) return result;
  const [casterId, companionId] = order.damagedIds;
  return resolve(
    ...fills,
    damageOrderFill(
      order,
      first === companionId ? [companionId, casterId] : [casterId, companionId],
    ),
  );
}

/** A blocked arrival with its one damage roll made. */
function blockedCasting(
  session: BattleRuntimeSession,
  {
    first,
    dice = [DICE],
    spatialFacts = [],
    ...value
  }: Partial<Teleport> & {
    readonly first?: CombatantId;
    readonly dice?: readonly (readonly number[])[];
    readonly spatialFacts?: readonly BattleTargetSpatialFact[];
  } = {},
) {
  const cast = casting(session, { ...BLOCKED, ...value }, spatialFacts);
  const damage = requireResultHole(cast.resolve(), "rolledDice");
  const roll = damageRollFillWithGroups(damage, dice);
  const unordered = (...fills: readonly BattleFill[]) =>
    cast.resolve(roll, ...fills);
  return {
    damage,
    /** Leaves the order of the damages to the test. */
    unordered,
    resolve: (...fills: readonly BattleFill[]) =>
      resolvedInOrder(unordered, fills, first),
  };
}

const hpOf = (state: BattleState, id: CombatantId) =>
  Number(requireCombatant(state, id).hp);

function slotSpent(state: BattleState): number | undefined {
  const { origin } = requireCombatant(state, spellCasterId);
  return origin.kind === "character"
    ? origin.spellcasting?.spellSlots[0]?.expended
    : undefined;
}

function askedOf<Kind extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: Kind,
) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected questions, got ${result.tag}.`);
  return battleResolutionHolesForTest(result).filter(
    (hole): hole is Extract<BattleHole, { readonly kind: Kind }> =>
      hole.kind === kind,
  );
}

function expectInvalid(result: BattleResolutionResult, message?: string) {
  expect(result).toMatchObject({
    tag: "invalid",
    ...(message === undefined ? {} : { message }),
  });
}

const concentrating = (session: BattleRuntimeSession, id: CombatantId) =>
  withCreature(session, id, (creature) => ({
    ...creature,
    concentration: {
      sourceProcedureRef: battleProcedureExecutionRefForTest("earlier-spell"),
      effectKind: "spellEffect",
    },
  }));

/** The caster has an Orc's Relentless Endurance. */
function enduringBattle(casterHp: number): BattleRuntimeSession {
  const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  return teleportBattle({
    casterHp,
    casterResources: [{ unit }],
    casterUnitRefs: [
      {
        unit,
        supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
      },
    ],
  });
}

function enduring(
  hole: Extract<BattleHole, { readonly kind: "attackDamageDisposition" }>,
): BattleFill {
  const choice = hole.choices.find(
    ({ kind }) => kind === "zeroHitPointReplacement",
  );
  if (choice === undefined) throw new Error("Expected the replacement.");
  return attackDamageDispositionFill(hole, choice);
}

describe("Dimension Door", () => {
  test("teleports its caster up to 500 feet for an action and a slot", () => {
    const session = teleportBattle();
    const cast = casting(session, { distanceFeet: movementFeet(500) });
    expect(
      battleActSpellPresentation(
        spellAct({ session, spellId: dimensionDoorUnitId }),
      )?.invocation,
    ).toMatchObject({ procedure: "accompaniedTeleportation", slotLevel: 4 });
    expect(cast.hole).toMatchObject({
      actorId: spellCasterId,
      maxDistanceFeet: 500,
      companion: {
        withinFeet: 5,
        arrivesWithinFeet: 5,
        choices: [spellTargetId, allyId],
      },
    });

    const resolved = requireResolved(cast.resolve());
    expect(resolved.teleports).toEqual([
      {
        kind: "accompaniedTeleportation",
        casterId: spellCasterId,
        travellerId: spellCasterId,
        sourceProcedureRef: cast.hole.sourceProcedureRef,
        destinationId: battleTablePositionId("teleport-destination"),
        spendsMovement: false,
        provokesOpportunityAttacks: false,
        transportsWornAndCarriedEquipment: true,
      },
    ]);
    expect(slotSpent(resolved.state)).toBe(1);
    expect(
      maybeSpellAct({
        session: withState(session, resolved.state),
        spellId: dimensionDoorUnitId,
      }),
    ).toBeUndefined();
    assertBattleSnapshotCodecRoundTripForTest(resolved.snapshot);
  });

  test("brings a willing creature to a space of its own", () => {
    const resolved = requireResolved(
      casting(teleportBattle(), { companion: companion() }).resolve(),
    );
    expect(
      resolved.teleports?.map((teleport) =>
        teleport.kind === "accompaniedTeleportation"
          ? [teleport.travellerId, teleport.destinationId]
          : teleport.kind,
      ),
    ).toEqual([
      [spellCasterId, battleTablePositionId("teleport-destination")],
      [allyId, battleTablePositionId("companion-destination")],
    ]);
    expect(hpOf(resolved.state, allyId)).toBe(HP);
  });

  test.each<[string, Partial<Teleport>]>([
    ["no distance at all", { distanceFeet: movementFeet(0) }],
    ["a destination past 500 feet", { distanceFeet: movementFeet(505) }],
    ["another creature's teleport", { actorId: allyId }],
    [
      "another spell's teleport",
      { sourceProcedureRef: battleProcedureExecutionRefForTest("other") },
    ],
    [
      "the caster as its own companion",
      { companion: companion({ combatantId: spellCasterId }) },
    ],
    [
      "a companion out of reach",
      {
        companion: companion({ distanceFromCasterFeet: movementFeet(10) }),
      },
    ],
    [
      "a companion arriving too far from the caster",
      {
        companion: companion({
          distanceFromDestinationFeet: movementFeet(10),
        }),
      },
    ],
    [
      "both travellers clear in one space",
      {
        destinationId: battleTablePositionId("shared"),
        companion: companion({
          destinationId: battleTablePositionId("shared"),
        }),
      },
    ],
  ])("refuses %s", (_name, value) => {
    const session = teleportBattle();
    expectInvalid(casting(session, value).resolve());
    expect(slotSpent(session.state)).toBe(0);
  });

  test.each(["clear", "blocked"] as const)(
    "refuses a %s teleport that answers another hole",
    (arrival) => {
      const session = teleportBattle();
      const { hole, subject } = casting(session);
      const teleport = accompaniedTeleportationFill(hole, { arrival }, []);
      expectInvalid(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [{ ...teleport, holeId: holeId("another-hole") }],
        }),
        "The teleport must answer the hole of the selected spell.",
      );
    },
  );

  test("refuses a damage roll when the arrival is clear", () => {
    const session = teleportBattle();
    const { damage } = blockedCasting(session);
    expectInvalid(
      casting(session).resolve(damageRollFillWithGroups(damage, [DICE])),
      "A teleport with a clear arrival asks only for its destination.",
    );
  });

  test("can't bring a dead creature along", () => {
    const { hole } = casting(withKilledCreature(teleportBattle(), allyId));
    expect(hole.companion.choices).toEqual([spellTargetId]);
  });

  describe("with a grapple that prevents teleporting", () => {
    const grappled = (targetId: CombatantId): BattleRuntimeSession => {
      const session = teleportBattle();
      return withState(session, {
        ...session.state,
        grapples: [
          {
            grapplerId: spellTargetId,
            attackProcedureRef: battleStatBlockProcedureExecutionRef(
              battleStatBlockExecutionScopeRef(
                battleId("dimension-door-grapple"),
                spellTargetId,
                battleExecutionScopeOrdinal(0),
              ),
              NonNegativeInteger(0),
            ),
            targetId,
            escapeDc: difficultyClass(13),
            reachFeet: movementFeet(5),
            preventsTeleportation: true,
          },
        ],
      });
    };

    test("isn't offered to a caster it holds", () => {
      const free = casting(teleportBattle());
      const held = grappled(spellCasterId);
      expect(
        maybeSpellAct({ session: held, spellId: dimensionDoorUnitId }),
      ).toBeUndefined();
      expectInvalid(
        resolveBattleSubject({
          state: held.state,
          subject: free.subject,
          fills: [],
        }),
        "The grapple on the caster keeps it from teleporting.",
      );
    });

    test("can't bring a creature it holds", () => {
      expect(casting(grappled(allyId)).hole.companion.choices).toEqual([
        spellTargetId,
      ]);
    });
  });

  describe("beside an Antimagic Field", () => {
    const areaId = battleAreaId("dimension-door-antimagic");
    const session = (() => {
      const outside = teleportBattle();
      return withState(
        outside,
        battleStateWithAllocatedEffectForTest({
          state: outside.state,
          ownerId: spellTargetId,
          effect: magicSuppressionEmanationEffectTemplateForTest({
            areaId,
            aura: magicSuppressionEmanationMembershipForTest({
              sourceCombatantId: spellTargetId,
              originIncluded: true,
              nonOriginCombatantIds: [],
            }),
          }),
        }),
      );
    })();
    const transit = (
      destinationInsideAura: boolean,
    ): readonly [BattleMagicSuppressionTransitWitness] => [
      {
        kind: "magicSuppressionTransit",
        sourceCombatantId: spellTargetId,
        areaId,
        originInsideAura: false,
        destinationInsideAura,
      },
    ];

    test("can't bring a creature inside it, wherever the caster lands", () => {
      const beside = casting(session, {
        magicSuppressionTransit: transit(false),
        companion: companion({
          combatantId: spellTargetId,
          magicSuppressionTransit: [
            { ...transit(true)[0], originInsideAura: true },
          ],
        }),
      });
      expect(beside.hole.companion.choices).toEqual([allyId]);
      expectInvalid(
        beside.resolve(),
        "The creature brought along must be one of the hole's choices.",
      );
    });

    test.each([
      ["caster", true, false],
      ["companion", false, true],
    ])("the %s can't teleport into it", (_name, casterIn, companionIn) => {
      expectInvalid(
        casting(session, {
          magicSuppressionTransit: transit(casterIn),
          companion: companion({
            magicSuppressionTransit: transit(companionIn),
          }),
        }).resolve(),
        MAGIC_SUPPRESSION_TRANSIT_BLOCKING_MESSAGE,
      );
    });

    test("both can teleport outside it", () => {
      requireResolved(
        casting(session, {
          magicSuppressionTransit: transit(false),
          companion: companion({ magicSuppressionTransit: transit(false) }),
        }).resolve(),
      );
    });
  });

  test("can be answered with Counterspell before anybody teleports", () => {
    const session = teleportBattle({
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const { hole, subject } = casting(session);
    const window = submitToBattle(session, null, {
      kind: "ordinarySubject",
      subject,
      fills: [
        accompaniedTeleportationFill(hole, { companion: companion() }),
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(session)],
        },
      ],
    });
    if (window.tag !== "needsHoles")
      throw new Error("Expected Counterspell's window.");
    const { session: interrupted } = window.resolution;
    const decision = battleFrontierInterruptDecisionForState(interrupted.state);
    if (decision === null) throw new Error("Expected Counterspell's window.");
    expect(decision).toMatchObject({ trigger: "spellCast" });
    const declined = submitToBattle(interrupted, window.transaction, {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    if (declined.tag !== "settled")
      throw new Error(`Expected the spell to be over, got ${declined.tag}.`);
    expect(declined.resolution.teleports).toHaveLength(2);
  });
});

describe("Dimension Door's blocked arrival", () => {
  test("deals one roll of 4d6 Force damage to both travellers, who stay put", () => {
    const session = teleportBattle();
    const { damage, resolve } = blockedCasting(session);
    expect(damage.label).toBe("Blocked arrival force damage (4d6)");
    const resolved = requireResolved(resolve());
    expect(hpOf(resolved.state, spellCasterId)).toBe(HP - 10);
    expect(hpOf(resolved.state, allyId)).toBe(HP - 10);
    expect(hpOf(resolved.state, spellTargetId)).toBe(HP);
    expect(resolved.teleports).toBeUndefined();
    expect(slotSpent(resolved.state)).toBe(1);
  });

  test("spends the action, and takes a slot of a higher level", () => {
    const session = teleportBattle({
      spellSlots: [{ spellLevel: 5, count: 1 }],
    });
    expect(session.state.currentTurnResources.actionResources).toHaveLength(1);
    const { state } = requireResolved(blockedCasting(session).resolve());
    expect(state.currentTurnResources.actionResources).toEqual([]);
    expect(slotSpent(state)).toBe(1);
  });

  test("damages the caster alone when nobody travels with it", () => {
    const { state } = requireResolved(
      blockedCasting(teleportBattle(), { companion: null }).resolve(),
    );
    expect(hpOf(state, spellCasterId)).toBe(HP - 10);
    expect(hpOf(state, allyId)).toBe(HP);
  });

  test("refuses dice the spell doesn't roll, and answers nobody asked", () => {
    const session = teleportBattle();
    const cast = blockedCasting(session);
    expectInvalid(blockedCasting(session, { dice: [[6, 6]] }).resolve());
    expectInvalid(
      cast.resolve({
        ...damageRollFillWithGroups(cast.damage, [DICE]),
        holeId: requireResultHole(
          blockedCasting(concentrating(session, spellCasterId)).resolve(),
          "concentrationSavingThrow",
        ).holeId,
      }),
    );
  });

  test("asks the caster who takes the damage first, once the damage is rolled", () => {
    const session = teleportBattle();
    const asked = blockedCasting(session).unordered();
    if (asked.tag !== "needsHoles") throw new Error("Expected the question.");
    expect(battleResolutionHolesForTest(asked)).toMatchObject([
      {
        kind: "simultaneousDamageOrder",
        label: "Choose who takes the blocked arrival's damage first",
        actorId: spellCasterId,
        damagedIds: [spellCasterId, allyId],
      },
    ]);
    // Nothing has happened yet.
    expect(asked.state.combatants).toEqual(session.state.combatants);
    assertBattleSnapshotCodecRoundTripForTest(asked.snapshot);
  });

  test.each<[string, DamageOrderHole["damagedIds"]]>([
    ["names one traveller twice", [allyId, allyId]],
    ["names both and one of them again", [spellCasterId, allyId, allyId]],
    ["names a creature that stayed behind", [spellCasterId, spellTargetId]],
  ])("refuses an order that %s", (_name, damagedIds) => {
    const { unordered } = blockedCasting(teleportBattle());
    const [order] = askedOf(unordered(), "simultaneousDamageOrder");
    if (order === undefined) throw new Error("Expected the question.");
    expectInvalid(
      unordered(damageOrderFill(order, damagedIds)),
      "The damage order must list each traveller once.",
    );
  });

  test("refuses an order when nobody travels with the caster", () => {
    const session = teleportBattle();
    const [order] = askedOf(
      blockedCasting(session).unordered(),
      "simultaneousDamageOrder",
    );
    if (order === undefined) throw new Error("Expected the question.");
    expectInvalid(
      blockedCasting(session, { companion: null }).unordered(
        damageOrderFill(order, order.damagedIds),
      ),
    );
  });

  test.each([
    ["caster", spellCasterId, allyId],
    ["companion", allyId, spellCasterId],
  ])(
    "asks each traveller for its own Concentration save, the %s first",
    (_name, first, second) => {
      const session = [spellCasterId, allyId].reduce(
        concentrating,
        teleportBattle(),
      );
      const cast = blockedCasting(session, { first });
      const firstSave = askedOf(cast.resolve(), "concentrationSavingThrow");
      expect(firstSave.map((hole) => hole.combatantId)).toEqual([first]);
      const firstFails = firstSave.map((hole) =>
        concentrationSavingThrowFill(hole, false),
      );
      const secondSave = askedOf(
        cast.resolve(...firstFails),
        "concentrationSavingThrow",
      );
      expect(secondSave.map((hole) => hole.combatantId)).toEqual([second]);
      const { state } = requireResolved(
        cast.resolve(
          ...firstFails,
          ...secondSave.map((hole) => concentrationSavingThrowFill(hole, true)),
        ),
      );
      expect(requireCombatant(state, first).concentration).toBeNull();
      expect(requireCombatant(state, second).concentration).not.toBeNull();
    },
  );

  test("lets a traveller it drops to 0 Hit Points use Relentless Endurance", () => {
    const cast = blockedCasting(enduringBattle(5));
    const hole = requireResultHole(cast.resolve(), "attackDamageDisposition");
    const { state } = requireResolved(cast.resolve(enduring(hole)));
    expect(hpOf(state, spellCasterId)).toBe(1);
    expect(hpOf(state, allyId)).toBe(HP - 10);
  });

  test("a Ray of Enfeeblement on the caster lowers the one roll once", () => {
    const session = teleportBattle();
    const cast = blockedCasting(
      withState(
        session,
        battleStateWithAllocatedEffectForTest({
          state: session.state,
          ownerId: spellCasterId,
          effect: {
            kind: "sourceDamageRollPenalty",
            sourceProcedureRef: battleProcedureExecutionRefForTest("ray"),
            sourceCombatantId: spellTargetId,
            amount: { dice: 1, dieSize: 8 },
            expiresAt: { kind: "concentration", combatantId: spellTargetId },
          },
        }),
      ),
    );
    const penalty = askedOf(cast.resolve(), "rolledDice");
    expect(penalty).toHaveLength(1);
    const { state } = requireResolved(
      cast.resolve(
        ...penalty.map((hole) => damageRollFillWithGroups(hole, [[4]])),
      ),
    );
    expect(hpOf(state, spellCasterId)).toBe(HP - 6);
    expect(hpOf(state, allyId)).toBe(HP - 6);
  });

  describe("with the caster's Bestow Curse on the companion", () => {
    const cursed = () => {
      const session = teleportBattle();
      return withState(
        session,
        withDamageCurse(session.state, {
          casterId: spellCasterId,
          targetId: allyId,
          sourceProcedureRef: battleProcedureExecutionRefForTest("curse"),
        }),
      );
    };
    const dice = [DICE, [5]];

    test("adds the curse's d8 for the companion alone", () => {
      const { state } = requireResolved(
        blockedCasting(cursed(), { dice }).resolve(),
      );
      expect(hpOf(state, spellCasterId)).toBe(HP - 10);
      expect(hpOf(state, allyId)).toBe(HP - 15);
    });

    test("lets the companion's Resistance lower the curse's damage", () => {
      const session = cursed();
      const cast = blockedCasting(
        withState(
          session,
          battleStateWithAllocatedEffectForTest({
            state: session.state,
            ownerId: allyId,
            effect: {
              kind: "spellDamageReduction",
              sourceProcedureRef:
                battleProcedureExecutionRefForTest("resistance"),
              sourceCombatantId: allyId,
              damageType: "necrotic",
              amount: { dice: 1, dieSize: 4 },
              usedThisTurn: false,
              expiresAt: { kind: "concentration", combatantId: allyId },
            },
          }),
        ),
        { dice },
      );
      const reduction: readonly RolledDice[] = askedOf(
        cast.resolve(),
        "rolledDice",
      );
      expect(reduction).toHaveLength(1);
      const { state } = requireResolved(
        cast.resolve(
          ...reduction.map((hole) => damageRollFillWithGroups(hole, [[3]])),
        ),
      );
      expect(hpOf(state, spellCasterId)).toBe(HP - 10);
      expect(hpOf(state, allyId)).toBe(HP - 12);
    });
  });

  describe("with a Warding Bond on the companion", () => {
    const bonded = (session: BattleRuntimeSession, protectorId: CombatantId) =>
      withState(
        session,
        battleStateWithAllocatedEffectForTest({
          state: session.state,
          ownerId: allyId,
          effect: {
            kind: "linkedDefenseResistanceDamageShare",
            sourceProcedureRef: battleProcedureExecutionRefForTest("bond"),
            sourceCombatantId: protectorId,
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(100),
            },
          },
        }),
      );

    test("halves its damage, and the bond's caster takes the same", () => {
      const { state } = requireResolved(
        blockedCasting(bonded(teleportBattle(), spellTargetId)).resolve(),
      );
      expect(hpOf(state, allyId)).toBe(HP - 5);
      expect(hpOf(state, spellTargetId)).toBe(HP - 5);
      expect(hpOf(state, spellCasterId)).toBe(HP - 10);
    });

    // The bond's caster has 6 Hit Points, and the roll comes to 10. Its own
    // damage drops it, which ends the bond before the companion's damage; half
    // of the companion's damage leaves it 1 Hit Point, and the bond in place.
    test.each([
      ["caster first", spellCasterId, 10],
      ["companion first", allyId, 5],
    ])(
      "a caster about to drop shares its companion's damage only in time: %s",
      (_name, first, companionLoses) => {
        const { state } = requireResolved(
          blockedCasting(
            bonded(teleportBattle({ casterHp: 6 }), spellCasterId),
            { first },
          ).resolve(),
        );
        expect(hpOf(state, allyId)).toBe(HP - companionLoses);
        expect(hpOf(state, spellCasterId)).toBe(0);
        expect(
          requireCombatant(state, allyId).activeEffects.map(({ kind }) => kind),
        ).not.toContain("linkedDefenseResistanceDamageShare");
      },
    );

    test("asks the spell's caster for a Concentration save for each damage it takes", () => {
      const cast = blockedCasting(
        bonded(concentrating(teleportBattle(), spellCasterId), spellCasterId),
      );
      const own = askedOf(cast.resolve(), "concentrationSavingThrow");
      const kept = own.map((hole) => concentrationSavingThrowFill(hole, true));
      const shared = askedOf(cast.resolve(...kept), "concentrationSavingThrow");
      expect(
        [...own, ...shared].map(({ combatantId: saver, damageAmount }) => [
          saver,
          Number(damageAmount),
        ]),
      ).toEqual([
        [spellCasterId, 10],
        [spellCasterId, 5],
      ]);
      const { state } = requireResolved(
        cast.resolve(
          ...kept,
          ...shared.map((hole) => concentrationSavingThrowFill(hole, false)),
        ),
      );
      expect(hpOf(state, spellCasterId)).toBe(HP - 15);
      expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    });

    test("offers Relentless Endurance when only both damages drop the caster to 0", () => {
      const cast = blockedCasting(bonded(enduringBattle(14), spellCasterId));
      const hole = requireResultHole(cast.resolve(), "attackDamageDisposition");
      const { state } = requireResolved(cast.resolve(enduring(hole)));
      expect(hpOf(state, spellCasterId)).toBe(1);
      expect(hpOf(state, allyId)).toBe(HP - 5);
    });
  });

  test("opens the Hellish Rebuke of a companion that sees the caster", () => {
    const session = teleportBattle({
      extraTargetSpellcasting: {
        ...counterspellTargetSpellcasting(),
        preparedSpells: [spellRecord("hellish_rebuke")],
      },
    });
    const result = blockedCasting(session, {
      spatialFacts: damageSourceFactsAsAsked(casting(session).hole, {
        nearSourceId: spellCasterId,
        reactorIds: [allyId],
        reactorSeesSource: true,
      }),
    }).resolve();
    if (result.tag !== "needsHoles")
      throw new Error("Expected Hellish Rebuke's window.");
    expect(battleFrontierInterruptDecisionForState(result.state)).toMatchObject(
      { trigger: "afterDamage" },
    );
    expect(hpOf(result.state, allyId)).toBe(HP - 10);
    assertBattleSnapshotCodecRoundTripForTest(result.snapshot);
  });
});

test("a Lich brings a creature along with the spell from its Stat Block", () => {
  const session = battleSessionWith("lich");
  const { state } = session;
  const act = discoverBattleActs(session).find(({ initialHoles }) =>
    initialHoles.some(({ kind }) => kind === "accompaniedTeleportation"),
  );
  if (act === undefined) throw new Error("Expected the Lich's spell.");
  const teleport = accompaniedTeleportationFill(
    requireHole(act.initialHoles, "accompaniedTeleportation"),
    { companion: companion({ combatantId: fighterId }) },
  );
  const cast = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: act.subject, fills });
  expect(requireResolved(cast(teleport)).teleports).toHaveLength(2);

  const blocked = {
    ...teleport,
    value: { ...teleport.value, arrival: "blocked" as const },
  };
  const roll = damageRollFillWithGroups(
    requireResultHole(cast(blocked), "rolledDice"),
    [[1, 1, 1, 1]],
  );
  const after = requireResolved(
    resolvedInOrder((...fills) => cast(blocked, roll, ...fills), []),
  ).state;
  for (const id of [goblinId, fighterId])
    expect(hpOf(after, id)).toBe(hpOf(state, id) - 4);
});

type ActivationMechanics = Extract<
  ReturnType<typeof spellRecord>["mechanics"],
  { readonly family: "activation" }
>;

function admissionOf(
  change: (mechanics: ActivationMechanics) => unknown,
  spellId = dimensionDoorUnitId,
) {
  const base = spellRecord(spellId);
  if (base.mechanics.family !== "activation")
    throw new Error("Expected activation mechanics.");
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_door",
      name: "Synthetic Door",
      provenance: { kind: "synthetic-test", section: "synthetic_door" },
      mechanics: change(base.mechanics),
    }),
  );
  return accompaniedTeleportationProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts,
  });
}

const withPhase = (
  mechanics: ActivationMechanics,
  change: (phase: ActivationMechanics["phases"][number]) => unknown,
) => ({ ...mechanics, phases: mechanics.phases.map(change) });

/** The attachment of a spell that touches a creature. */
function touchAttachment() {
  const { mechanics } = spellRecord("revivify");
  const phase =
    mechanics.family === "activation" ? mechanics.phases[0] : undefined;
  if (phase?.kind !== "direct") throw new Error("Expected Revivify's phase.");
  return phase.attachment;
}

describe("accompaniedTeleportation admission", () => {
  test("admits the mechanics whatever the spell is called", () => {
    expect(admissionOf((mechanics) => mechanics)).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          teleportation: {
            maxDistanceFeet: 500,
            companion: { withinFeet: 5, arrivesWithinFeet: 5 },
            blockedArrivalDamage: {
              expr: { dice: 4, dieSize: 6 },
              damageType: "force",
            },
          },
        },
      },
    });
  });

  test("leaves a teleport to a space the caster sees to selfTeleport", () => {
    expect(admissionOf((mechanics) => mechanics, "misty_step").tag).toBe(
      "notRepresented",
    );
  });

  test.each<[string, (mechanics: ActivationMechanics) => unknown]>([
    [
      "castingTime",
      (mechanics) => ({ ...mechanics, castingTime: { kind: "bonus_action" } }),
    ],
    [
      "range",
      (mechanics) => ({ ...mechanics, range: { kind: "point", feet: 60 } }),
    ],
    [
      "duration",
      (mechanics) => ({
        ...mechanics,
        duration: { kind: "timed", value: { amount: 1, unit: "minute" } },
      }),
    ],
    [
      "phases",
      (mechanics) => ({
        ...mechanics,
        phases: [...mechanics.phases, ...mechanics.phases],
      }),
    ],
    [
      "attachment",
      (mechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          attachment: touchAttachment(),
        })),
    ],
    [
      "effects",
      (mechanics) =>
        withPhase(mechanics, (phase) => ({
          ...phase,
          effects: [
            ...("effects" in phase ? (phase.effects ?? []) : []),
            { kind: "none" },
          ],
        })),
    ],
  ])("rejects another %s", (failedFact, change) => {
    expect(admissionOf(change)).toMatchObject({
      tag: "unsupported",
      issues: [{ failedFact }],
    });
  });
});
