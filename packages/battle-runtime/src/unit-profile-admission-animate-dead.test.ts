// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-ANIMATE-DEAD animate_dead
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-reanimation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_REANIMATION
//
// RAW: .references/srd-5.2.1/spells.md, "Animate Dead"; monsters.md, "Skeleton"
// and "Zombie". Rulings: ASSUMPTIONS.md A216.

import { d20Roll, movementFeet, PositiveInteger } from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  animateDeadUnitId,
  atNextTurnOf,
  beastId,
  completed,
  FORMS,
  humanoidId,
  longCastingAct,
  oneSkeleton,
  oneZombie,
  readyToComplete,
  reanimationBattle,
  skeletonId,
  withReanimated,
  zombieId,
  type Creatures,
} from "./animate-dead.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { creatureReanimationProfile } from "./battle-reducer/spell-procedure-profiles/creature-reanimation.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  has,
  order,
  settled,
  snapshotOf,
  turnEnded,
} from "./find-steed.test-support.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type AvailableBattleAct,
  type BattleFill,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  revivableCreatures,
  revivifyUnitId,
  withKilledCreature,
} from "./revivify.test-support.ts";
import { withFreshTurn } from "./resilient-sphere.test-support.ts";
import { readBack } from "./stat-block-attack-rider.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  reanimatedCreaturesFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

const ready = readyToComplete(reanimationBattle());

const creatureNamed = (index: number) => combatantId(`undead-${index}`);
const skeletons = (count: number): Creatures => {
  const skeleton = (index: number) => ({
    combatantId: creatureNamed(index),
    formOrdinal: FORMS.skeleton,
  });
  return [
    skeleton(1),
    ...Array.from({ length: count - 1 }, (_, index) => skeleton(index + 2)),
  ];
};

describe("Animate Dead", () => {
  test("is offered for casting over ten turns, and finished on the tenth", () => {
    const session = reanimationBattle();
    expect(
      maybeSpellAct({ session, spellId: animateDeadUnitId }),
    ).toBeUndefined();
    expect(longCastingAct(session, "startSpellCasting", 3)).toBeDefined();
    const act = spellAct({
      session: ready,
      spellId: animateDeadUnitId,
      slotLevel: 3,
    });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "creatureReanimation",
      slotLevel: 3,
    });
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "reanimatedCreatures",
        summonerId: spellCasterId,
        rangeFeet: 10,
        maxCreatures: 1,
        forms: [
          {
            formOrdinal: 1,
            remains: "bones",
            initiativeModifier: 3,
            ammunitionKinds: ["arrow"],
          },
          {
            formOrdinal: 2,
            remains: "corpse",
            initiativeModifier: -2,
            ammunitionKinds: [],
          },
        ],
        bodyChoices: [],
        requiresTableSpatialFact: true,
      }),
    ]);
  });

  // monsters.md: Skeleton "AC 14", "HP 13 (2d8 + 4)"; Zombie "AC 8", "HP 15
  // (2d8 + 6)".
  test.each([
    ["a Skeleton from bones", oneSkeleton, skeletonId, 14, 13],
    ["a Zombie from a corpse", oneZombie, zombieId, 8, 15],
  ] as const)("makes %s", (_name, creatures, id, armorClass, hp) => {
    const session = settled(completed(ready, creatures));
    expect(snapshotOf(session, id)).toMatchObject({
      armorClass,
      hp,
      maxHp: hp,
      summonerId: spellCasterId,
      orders: "none",
    });
    const { origin, size } = requireCombatant(session.state, id);
    expect(size).toBe("medium");
    expect(
      origin.kind === "statBlock" ? origin.mechanics.creatureType : null,
    ).toBe("undead");
  });

  test("spends the slot of the casting", () => {
    const { origin } = requireCombatant(
      withReanimated(oneSkeleton).state,
      spellCasterId,
    );
    expect(
      origin.kind === "character" ? origin.spellcasting?.spellSlots : null,
    ).toMatchObject([
      { spellLevel: 3, expended: 1 },
      { spellLevel: 4, expended: 0 },
      { spellLevel: 9, expended: 0 },
    ]);
  });

  // "You animate two additional Undead creatures for each spell slot level
  // above 3."
  test.each([
    [3, 1],
    [4, 3],
    [9, 13],
  ])("a level %i slot makes up to %i creatures", (slotLevel, count) => {
    const session = readyToComplete(reanimationBattle(), slotLevel);
    const made = settled(completed(session, skeletons(count), {}, slotLevel));
    expect(order(made)).toHaveLength(4 + count);
    expect(
      completed(session, skeletons(count + 1), {}, slotLevel),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message: `The spell makes at most ${count} creatures.`,
      },
    });
  });

  // playing-the-game.md: "make a single roll for a group of identical
  // creatures".
  test("each kind acts on its own Initiative roll and modifier", () => {
    const session = settled(
      completed(
        readyToComplete(reanimationBattle(), 4),
        [
          { combatantId: skeletonId, formOrdinal: FORMS.skeleton },
          { combatantId: creatureNamed(2), formOrdinal: FORMS.skeleton },
          { combatantId: zombieId, formOrdinal: FORMS.zombie },
        ],
        {
          initiativeRolls: [
            { formOrdinal: PositiveInteger(1), d20: d20Roll(8) },
            { formOrdinal: PositiveInteger(2), d20: d20Roll(8) },
          ],
        },
        4,
      ),
    );
    expect(
      [skeletonId, creatureNamed(2), zombieId].map(
        (id) => snapshotOf(session, id).initiative,
      ),
    ).toEqual([11, 11, 6]);
    expect(order(session)).toEqual([
      spellCasterId,
      skeletonId,
      creatureNamed(2),
      spellTargetId,
      zombieId,
      humanoidId,
      beastId,
    ]);
  });

  const [skeleton] = oneSkeleton;
  const [zombie] = oneZombie;
  const roll = (formOrdinal: number) => ({
    formOrdinal: PositiveInteger(formOrdinal),
    d20: d20Roll(10),
  });
  test.each<[string, Creatures, Parameters<typeof completed>[2], string]>([
    [
      "a form the spell doesn't have",
      [{ ...skeleton, formOrdinal: 3 }],
      { initiativeRolls: [roll(3)] },
      "Each creature must be one of the spell's forms.",
    ],
    [
      "remains 15 feet away",
      [{ ...skeleton, distanceFeet: movementFeet(15) }],
      {},
      "The remains must be within 10 feet of the caster.",
    ],
    [
      "the id of another creature",
      [{ ...skeleton, combatantId: spellTargetId }],
      {},
      "Another creature in the battle has the new creature's id.",
    ],
    [
      "a Skeleton without arrows",
      [{ ...skeleton, ammunitionStocks: [] }],
      {},
      "The creature needs an explicit arrow ammunition stock.",
    ],
    [
      "a Zombie from the body of a living creature",
      [
        {
          ...zombie,
          remains: { kind: "combatantBody", combatantId: humanoidId },
        },
      ],
      {},
      "The corpse must be one of the hole's bodies.",
    ],
    [
      "a Skeleton from a body",
      [
        {
          ...skeleton,
          remains: { kind: "combatantBody", combatantId: humanoidId },
        },
      ],
      {},
      "The body of a creature that died in the battle is a corpse, not a pile of bones.",
    ],
    [
      "the Initiative roll of a form it doesn't make",
      oneSkeleton,
      { initiativeRolls: [roll(2)] },
      "Roll Initiative once for each form among the new creatures.",
    ],
    [
      "two Initiative rolls for one form",
      oneSkeleton,
      { initiativeRolls: [roll(1), roll(1)] },
      "Roll Initiative once for each form among the new creatures.",
    ],
  ])("refuses %s and can be answered again", (_name, creatures, value, why) => {
    const refused = completed(ready, creatures, value);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message: why },
    });
    expect(refused.resolution.session.state).toBe(ready.state);
    expect(has(settled(completed(ready, oneSkeleton)), skeletonId)).toBe(true);
  });

  test("refuses the same body or the same id twice", () => {
    const session = withKilledCreature(
      readyToComplete(reanimationBattle(), 4),
      humanoidId,
    );
    const fromBody = (index: number) => ({
      combatantId: creatureNamed(index),
      formOrdinal: FORMS.zombie,
      remains: { kind: "combatantBody" as const, combatantId: humanoidId },
    });
    expect(completed(session, [fromBody(1), fromBody(2)], {}, 4)).toMatchObject(
      {
        tag: "invalid",
        resolution: { message: "Each creature must have its own remains." },
      },
    );
    expect(completed(session, [zombie, zombie], {}, 4)).toMatchObject({
      tag: "invalid",
      resolution: { message: "Each new creature must have its own id." },
    });
  });

  test("survives a save, and its creature still acts for itself", () => {
    const session = atNextTurnOf(withReanimated(oneSkeleton), skeletonId);
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(requireCombatant(restored, skeletonId)).toEqual(
      requireCombatant(session.state, skeletonId),
    );
    expect(
      discoverBattleActs(battleRuntimeSessionWithState(session, restored)),
    ).toEqual(discoverBattleActs(session));
  });

  describe("the body of a creature that died in the battle", () => {
    const withBody = (killedId = humanoidId) =>
      withKilledCreature(
        readyToComplete(
          reanimationBattle({ preparedSpells: [spellRecord(revivifyUnitId)] }),
        ),
        killedId,
      );
    const bodiesAsked = (session: typeof ready) =>
      requireHole(
        spellAct({ session, spellId: animateDeadUnitId, slotLevel: 3 })
          .initialHoles,
        "reanimatedCreatures",
      ).bodyChoices;
    const zombieOfBody: Creatures = [
      {
        ...zombie,
        remains: { kind: "combatantBody", combatantId: humanoidId },
      },
    ];

    // "a corpse of a Medium or Small Humanoid".
    test("can be used when it was a Humanoid", () => {
      expect(bodiesAsked(withBody())).toEqual([humanoidId]);
      expect(bodiesAsked(withBody(beastId))).toEqual([]);
    });

    test("becomes the Zombie, so nothing can bring its creature back", () => {
      const session = withBody();
      expect(snapshotOf(session, humanoidId).bodyReanimated).toBeUndefined();
      const reanimated = settled(completed(session, zombieOfBody));
      expect(snapshotOf(reanimated, humanoidId)).toMatchObject({
        hp: 0,
        bodyReanimated: true,
      });
      expect(snapshotOf(reanimated, zombieId).hp).toBe(15);
      // The body's creature died this turn, and only its body keeps it from
      // being brought back.
      const bodyThere = settled(completed(withBody(), oneZombie));
      expect(
        [bodyThere, reanimated].map((battle) =>
          revivableCreatures(withFreshTurn(battle)),
        ),
      ).toEqual([[humanoidId], []]);
    });

    test("can't be used by another casting", () => {
      const reanimated = settled(completed(withBody(), zombieOfBody));
      const again = readyToComplete(atNextTurnOf(reanimated, spellCasterId));
      expect(bodiesAsked(again)).toEqual([]);
    });
  });

  describe("the creatures stay", () => {
    // Nothing in the spell takes them away.
    test("without orders when their summoner dies", () => {
      const session = turnEnded(
        withKilledCreature(withReanimated(oneSkeleton), spellCasterId),
      );
      expect(snapshotBattle(session.state).currentActorId).toBe(skeletonId);
      expect(snapshotOf(session, skeletonId)).toMatchObject({
        orders: "none",
        dodging: true,
      });
    });

    test("as a body when one drops to 0 Hit Points", () => {
      const dead = withKilledCreature(withReanimated(oneSkeleton), skeletonId);
      const later = atNextTurnOf(dead, spellCasterId);
      expect(snapshotOf(later, skeletonId).hp).toBe(0);
    });
  });

  describe("against a creature with Counterspell", () => {
    const battle = reanimationBattle({
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const seen: BattleFill = {
      kind: "targetSpatialFacts",
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [counterspellSeesCasterFact(battle)],
    };
    const answeredAtOnce = (
      session: BattleRuntimeSession,
      act: AvailableBattleAct | undefined,
      fills: readonly BattleFill[],
    ) => {
      if (act === undefined) throw new Error("Expected the act.");
      return settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject: act.subject, fills },
      });
    };

    test("each turn of the casting can be answered", () => {
      expect(
        answeredAtOnce(battle, longCastingAct(battle, "startSpellCasting", 3), [
          seen,
        ]),
      ).toMatchObject({
        tag: "needsHoles",
        resolution: { envelope: { frontier: { trigger: "spellCast" } } },
      });
    });

    test("finishing it on the tenth turn isn't answered again", () => {
      const session = readyToComplete(battle);
      const act = spellAct({
        session,
        spellId: animateDeadUnitId,
        slotLevel: 3,
      });
      const finished = answeredAtOnce(session, act, [
        reanimatedCreaturesFill(
          requireHole(act.initialHoles, "reanimatedCreatures"),
          oneSkeleton,
        ),
        seen,
      ]);
      expect(has(settled(finished), skeletonId)).toBe(true);
    });
  });

  const longCastings = (session: BattleRuntimeSession) =>
    discoverBattleActs(session).flatMap(
      (act) => battleActSpellPresentation(act)?.invocation.spellId ?? [],
    );

  test("doesn't stop a battle whose caster also prepared Create Undead", () => {
    expect(
      longCastings(
        reanimationBattle({
          preparedSpells: [spellRecord("create_undead")],
          spellSlots: [{ spellLevel: 6, count: 1 }],
        }),
      ),
    ).toEqual([animateDeadUnitId]);
  });

  test("isn't offered when the battle was given no Stat Blocks for it", () => {
    expect(
      longCastings(reanimationBattle({ casterSummonableStatBlocks: [] })),
    ).toEqual([]);
  });
});

type ReanimationMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "reanimated_creature" }
>;

function admissionOf(
  change: (mechanics: ReanimationMechanics) => unknown,
  spellId = animateDeadUnitId,
) {
  const base = spellRecord(spellId);
  if (base.mechanics.family !== "reanimated_creature")
    throw new Error("Expected a spell that makes creatures out of remains.");
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_reanimation",
      name: "Synthetic Reanimation",
      provenance: { kind: "synthetic-test", section: "synthetic_reanimation" },
      mechanics: change(base.mechanics),
    }),
  );
  return creatureReanimationProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts,
  });
}

describe("creatureReanimation admission", () => {
  test("admits the mechanics whatever the spell is called", () => {
    expect(admissionOf((mechanics) => mechanics)).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          reanimation: {
            rangeFeet: 10,
            ordersWithinFeet: 60,
            forms: [
              { formOrdinal: 1, remains: "bones" },
              { formOrdinal: 2, remains: "corpse" },
            ],
          },
        },
      },
    });
  });

  test("admits a corpse-only target with only corpse forms", () => {
    expect(
      admissionOf((mechanics) => ({
        ...mechanics,
        targetKind: "corpse_of_small_or_medium_humanoid",
        menu: mechanics.menu.map((row) => ({
          ...row,
          options: row.options.filter(({ remains }) => remains === "corpse"),
        })),
      })),
    ).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          reanimation: { forms: [{ formOrdinal: 1, remains: "corpse" }] },
        },
      },
    });
  });

  test("leaves Create Undead, whose slots choose between creatures, alone", () => {
    expect(admissionOf((mechanics) => mechanics, "create_undead")).toEqual({
      tag: "notRepresented",
    });
  });

  test.each<[readonly string[], (mechanics: ReanimationMechanics) => unknown]>([
    [
      ["targetKind"],
      (mechanics) => ({
        ...mechanics,
        targetKind: "corpse_of_small_or_medium_humanoid",
      }),
    ],
    [
      ["castingTime"],
      (mechanics) => ({ ...mechanics, castingTime: { kind: "bonus_action" } }),
    ],
    [["range"], (mechanics) => ({ ...mechanics, range: { kind: "self" } })],
    [
      ["control"],
      (mechanics) => ({
        ...mechanics,
        control: { ...mechanics.control, initiative: "shared_with_caster" },
      }),
    ],
    [
      ["range", "control"],
      (mechanics) => ({
        ...mechanics,
        range: { kind: "self" },
        control: { ...mechanics.control, initiative: "shared_with_caster" },
      }),
    ],
    [
      ["duration", "nightOnly"],
      (mechanics) => ({
        ...mechanics,
        duration: { kind: "permanent" },
        nightOnly: true,
      }),
    ],
  ])("rejects another %j", (failedFacts, change) => {
    expect(admissionOf(change)).toMatchObject({
      tag: "unsupported",
      issues: failedFacts.map((failedFact) => ({ failedFact })),
    });
  });
});
