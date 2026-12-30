// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L2-FIND-STEED find_steed
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-summoning
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
//
// RAW: .references/srd-5.2.1/spells.md, "Find Steed" and "Otherworldly Steed".

import { movementFeet } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { creatureSummoningProfile } from "./battle-reducer/spell-procedure-profiles/creature-summoning.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  removeBattleRuntimeCombatants,
  snapshotBattle,
} from "./index.ts";
import { withKilledCreature } from "./revivify.test-support.ts";
import { readBack } from "./stat-block-attack-rider.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  POINT_IN_PLAIN_VIEW,
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  findSteedUnitId,
  steedId,
  secondSteedId,
  FORMS,
  SPELL_ATTACK_BONUS,
  type Placement,
  steedBattle,
  settled,
  castSteed,
  withSteed,
  turnEnded,
  attacked,
  order,
  snapshotOf,
  has,
  damaged,
} from "./find-steed.test-support.ts";

describe("Find Steed", () => {
  test("asks once for the steed's type and an unoccupied space within 30 feet", () => {
    const session = steedBattle();
    const act = spellAct({ session, spellId: findSteedUnitId, slotLevel: 2 });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "creatureSummoning",
      slotLevel: 2,
    });
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "summonedCreaturePlacement",
        summonerId: spellCasterId,
        rangeFeet: 30,
        forms: [
          {
            formOrdinal: 1,
            optionId: "celestial",
            creatureType: "celestial",
            size: "large",
          },
          {
            formOrdinal: 2,
            optionId: "fey",
            creatureType: "fey",
            size: "large",
          },
          {
            formOrdinal: 3,
            optionId: "fiend",
            creatureType: "fiend",
            size: "large",
          },
        ],
        requiresTableSpatialFact: true,
      }),
    ]);
  });

  // "AC 10 + 1 per spell level", "HP 5 + 10 per spell level", "Speed 60 ft.,
  // Fly 60 ft. (requires level 4+ spell)", "Melee Attack Roll: Bonus equals
  // your spell attack modifier, reach 5 ft. Hit: 1d8 plus the spell's level of
  // Radiant (Celestial), Psychic (Fey), or Necrotic (Fiend) damage."
  test.each([
    ["celestial", 2, 12, 25, ["walk"], "radiant"],
    ["fey", 2, 12, 25, ["walk"], "psychic"],
    ["fiend", 4, 14, 45, ["walk", "fly"], "necrotic"],
  ] as const)(
    "a %s steed from a level %i slot has its Stat Block's numbers",
    (creatureType, slotLevel, armorClass, hp, speeds, damageType) => {
      const session = withSteed(
        steedBattle(),
        { formOrdinal: FORMS[creatureType] },
        slotLevel,
      );
      const steed = requireCombatant(session.state, steedId);
      expect(steed).toMatchObject({ hp, maxHp: hp, size: "large" });
      if (steed.origin.kind !== "statBlock")
        throw new Error("Expected a Stat Block.");
      const { mechanics, execution } = steed.origin;
      expect(snapshotOf(session, steedId).armorClass).toBe(armorClass);
      expect(mechanics).toMatchObject({
        creatureType,
        speeds: speeds.map((kind) => ({ kind, feet: { value: 60 } })),
      });
      const [slam] = execution.procedureBindings;
      expect(slam?.procedure).toMatchObject({
        kind: "attack",
        attack: {
          attackBonus: { value: SPELL_ATTACK_BONUS },
          onHit: [
            {
              damageType,
              amount: {
                expr: { dice: 1, dieSize: 8, flat: slotLevel },
              },
            },
          ],
        },
      });
    },
  );

  test("takes the Magic action and the slot, and tells whose creature it is", () => {
    const before = steedBattle();
    const session = withSteed(before);
    const { origin } = requireCombatant(session.state, spellCasterId);
    expect(
      origin.kind === "character" ? origin.spellcasting?.spellSlots : null,
    ).toMatchObject([
      { spellLevel: 2, expended: 1 },
      { spellLevel: 4, expended: 0 },
    ]);
    expect(
      maybeSpellAct({ session, spellId: findSteedUnitId }),
    ).toBeUndefined();
    const { combatants } = snapshotBattle(session.state);
    expect(
      combatants.map((creature) => [creature.combatantId, creature.summonerId]),
    ).toEqual(
      expect.arrayContaining([
        [spellCasterId, undefined],
        [steedId, spellCasterId],
      ]),
    );
  });

  test.each<[string, Placement, string]>([
    [
      "a type the spell doesn't have",
      { formOrdinal: 4 },
      "The summoned creature must be one of the spell's forms.",
    ],
    [
      "a space 35 feet away",
      { distanceFeet: movementFeet(35) },
      "The summoned creature must appear within 30 feet of the caster.",
    ],
    // "an unoccupied space of your choice within range"
    [
      "the caster's view of a space that it needn't see",
      { casterSightFacts: POINT_IN_PLAIN_VIEW },
      "Caster sight facts apply only to a creature that appears in a space its caster must see.",
    ],
    [
      "the id of another creature",
      { combatantId: spellTargetId },
      "Another creature in the battle has the summoned creature's id.",
    ],
    [
      "the caster's own id",
      { combatantId: spellCasterId },
      "Another creature in the battle has the summoned creature's id.",
    ],
  ])("refuses %s and can be answered again", (_name, placement, message) => {
    const session = steedBattle();
    const refused = castSteed(session, placement);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message },
    });
    expect(refused.resolution.session.state).toBe(session.state);
    expect(has(withSteed(session), steedId)).toBe(true);
  });

  // "In combat, it shares your Initiative count".
  test("acts on the caster's Initiative count, directly after the caster", () => {
    const session = withSteed();
    expect(requireCombatant(session.state, steedId).initiative).toBe(
      requireCombatant(session.state, spellCasterId).initiative,
    );
    expect(order(session)).toEqual([spellCasterId, steedId, spellTargetId]);
    const steedTurn = turnEnded(session);
    expect(snapshotBattle(steedTurn.state).currentActorId).toBe(steedId);
    // 1d8 (6) plus 2 for the spell's level.
    const struck = attacked(steedTurn, steedId, spellTargetId, 6);
    expect(requireCombatant(struck.state, spellTargetId).hp).toBe(92);
    expect(snapshotBattle(turnEnded(struck).state).currentActorId).toBe(
      spellTargetId,
    );
  });

  test("survives a save, and the acts it offers are still its own", () => {
    const session = turnEnded(withSteed());
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(requireCombatant(restored, steedId)).toEqual(
      requireCombatant(session.state, steedId),
    );
    expect(
      discoverBattleActs(battleRuntimeSessionWithState(session, restored)),
    ).toEqual(discoverBattleActs(session));
  });

  // "The steed disappears if it drops to 0 Hit Points or if you die."
  describe("the steed disappears", () => {
    const goblin: StatBlockRecord = statBlockWithCreatureType("humanoid");

    test("when an attack drops it to 0 Hit Points", () => {
      const summoned = withSteed(steedBattle({ targetStatBlock: goblin }));
      const goblinTurn = turnEnded(turnEnded(damaged(summoned, steedId, 1)));
      const after = attacked(
        goblinTurn,
        spellTargetId,
        steedId,
        4,
        "ordinaryDamage",
      );
      expect(has(after, steedId)).toBe(false);
      expect(order(after)).toEqual([spellCasterId, spellTargetId]);
    });

    test("but not when an attack knocks it out at 1 Hit Point", () => {
      const summoned = withSteed(steedBattle({ targetStatBlock: goblin }));
      const goblinTurn = turnEnded(turnEnded(damaged(summoned, steedId, 1)));
      const after = attacked(goblinTurn, spellTargetId, steedId, 4, "knockOut");
      expect(snapshotOf(after, steedId).hp).toBe(1);
    });

    test("but not when an attack only wounds it", () => {
      const summoned = withSteed(steedBattle({ targetStatBlock: goblin }));
      const goblinTurn = turnEnded(turnEnded(summoned));
      expect(
        has(attacked(goblinTurn, spellTargetId, steedId, 4), steedId),
      ).toBe(true);
    });

    test("when its caster dies, but not when the caster drops to 0", () => {
      const summoned = withSteed(steedBattle({ targetStatBlock: goblin }));
      const goblinTurn = turnEnded(turnEnded(summoned));
      const down = attacked(
        damaged(goblinTurn, spellCasterId, 1),
        spellTargetId,
        spellCasterId,
        4,
        "ordinaryDamage",
      );
      expect(has(down, steedId)).toBe(true);
      const dead = turnEnded(withKilledCreature(goblinTurn, spellCasterId));
      expect(has(dead, steedId)).toBe(false);
    });

    // ASSUMPTIONS.md A215.
    test("but not when the table takes its living caster out", () => {
      const session = Result.getOrThrow(
        removeBattleRuntimeCombatants({
          session: turnEnded(withSteed()),
          combatantIds: [spellCasterId],
        }),
      );
      expect(order(session)).toEqual([steedId, spellTargetId]);
      const restored = Result.getOrThrow(readBack(session, session.state));
      const reopened = battleRuntimeSessionWithState(session, restored);
      expect(order(turnEnded(turnEnded(reopened)))).toEqual([
        steedId,
        spellTargetId,
      ]);
    });

    test("after its turn, when it is killed on that turn", () => {
      const steedTurn = withKilledCreature(turnEnded(withSteed()), steedId);
      expect(has(steedTurn, steedId)).toBe(true);
      const after = turnEnded(steedTurn);
      expect(order(after)).toEqual([spellCasterId, spellTargetId]);
      expect(snapshotBattle(after.state).currentActorId).toBe(spellTargetId);
    });
  });

  // "If you already have a steed from this spell, the steed is replaced by the
  // new one."
  describe("another casting", () => {
    const nextCasterTurn = () => turnEnded(turnEnded(turnEnded(withSteed())));

    test("replaces the steed with the new one", () => {
      const session = nextCasterTurn();
      const recast = withSteed(session, {
        combatantId: secondSteedId,
        formOrdinal: FORMS.fiend,
      });
      expect(order(recast)).toEqual([
        spellCasterId,
        secondSteedId,
        spellTargetId,
      ]);
    });

    test("can bring back a steed under the same id, at full Hit Points", () => {
      const session = damaged(nextCasterTurn(), steedId, 3);
      const recast = withSteed(session, {}, 4);
      expect(order(recast)).toEqual([spellCasterId, steedId, spellTargetId]);
      expect(requireCombatant(recast.state, steedId).hp).toBe(45);
    });
  });

  // The window is open while the old steed is still there.
  test.each(["first", "second"])(
    "the %s casting can be answered with Counterspell before the steed appears",
    (casting) => {
      const start = steedBattle({
        targetSpellcasting: counterspellTargetSpellcasting(),
      });
      const session =
        casting === "first"
          ? start
          : turnEnded(turnEnded(turnEnded(withSteed(start))));
      const act = spellAct({ session, spellId: findSteedUnitId, slotLevel: 2 });
      const window = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: act.subject,
          fills: [
            summonedCreaturePlacementFill(
              requireHole(act.initialHoles, "summonedCreaturePlacement"),
              { combatantId: secondSteedId },
            ),
            {
              kind: "targetSpatialFacts",
              holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
              spatialFacts: [counterspellSeesCasterFact(session)],
            },
          ],
        },
      });
      if (
        window.tag !== "needsHoles" ||
        window.resolution.envelope.frontier.kind !== "interruptDecision"
      )
        throw new Error("Expected Counterspell's window.");
      const { decisionHole } = window.resolution.envelope.frontier;
      expect(order(window.resolution.session)).toEqual(order(session));
      const declined = settleBattleRuntimeTransaction({
        session: window.resolution.session,
        transaction: window.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(decisionHole, {
            kind: "decline",
            responderId: spellTargetId,
          }),
        },
      });
      expect(order(settled(declined))).toEqual([
        spellCasterId,
        secondSteedId,
        spellTargetId,
      ]);
    },
  );
});

type SummoningMechanics = Extract<
  ReturnType<typeof spellRecord>["mechanics"],
  { readonly family: "spawned_creature" }
>;

function admissionOf(
  change: (mechanics: SummoningMechanics) => unknown,
  spellId = findSteedUnitId,
) {
  const base = spellRecord(spellId);
  if (base.mechanics.family !== "spawned_creature")
    throw new Error("Expected a spell that brings a creature.");
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_summons",
      name: "Synthetic Summons",
      provenance: { kind: "synthetic-test", section: "synthetic_summons" },
      mechanics: change(base.mechanics),
    }),
  );
  return creatureSummoningProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts,
  });
}

describe("creatureSummoning admission", () => {
  test("admits the mechanics whatever the spell is called", () => {
    expect(admissionOf((mechanics) => mechanics)).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          summoning: {
            rangeFeet: 30,
            departure: {
              atZeroHitPoints: true,
              whenSummonerDies: true,
              whenSummonedAgain: true,
              whenSpellEnds: false,
              spellEndsWhenDamaged: false,
            },
          },
        },
      },
    });
  });

  const lasting = (
    mechanics: SummoningMechanics,
    onSpellEnd: "disappears" | "persists",
  ) => ({
    ...mechanics,
    duration: { kind: "concentration", upTo: { unit: "minute", amount: 10 } },
    dismissal: { ...mechanics.dismissal, onSpellEnd },
  });

  test("admits a spell with Concentration whose creature disappears as it ends", () => {
    expect(
      admissionOf((mechanics) => lasting(mechanics, "disappears")),
    ).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          summoning: {
            departure: { whenSpellEnds: true },
            stay: { kind: "concentration", durationTicks: 100 },
          },
        },
      },
    });
  });

  const untilDamaged = (duration: unknown) =>
    admissionOf((mechanics) => ({
      ...mechanics,
      duration,
      dismissal: {
        onSpawnedCreatureDamage: "spell_ends",
        onSpellEnd: {
          kind: "gradual_fade",
          riderDismountGrace: { unit: "minute", amount: 1 },
        },
      },
    }));

  test("admits a timed spell that damage ends and whose creature fades", () => {
    expect(
      untilDamaged({ kind: "timed", value: { unit: "hour", amount: 1 } }),
    ).toMatchObject({
      tag: "supported",
      admitted: {
        facts: {
          summoning: {
            departure: {
              atZeroHitPoints: false,
              whenSpellEnds: true,
              fadeTicks: 10,
              spellEndsWhenDamaged: true,
            },
            stay: { kind: "duration", durationTicks: 600 },
          },
        },
      },
    });
  });

  // Such a spell can be prepared, and the battle starts without it.
  test("leaves a spell whose creature battle can't run to others", () => {
    expect(admissionOf((mechanics) => mechanics, "summon_dragon")).toEqual({
      tag: "notRepresented",
    });
  });

  test("leaves a spell that lasts until dispelled to others", () => {
    expect(untilDamaged({ kind: "permanent" })).toEqual({
      tag: "notRepresented",
    });
  });

  test.each<[string, (mechanics: SummoningMechanics) => unknown]>([
    ["dismissal", (mechanics) => lasting(mechanics, "persists")],
    [
      "castingTime",
      (mechanics) => ({ ...mechanics, castingTime: { kind: "bonus_action" } }),
    ],
    ["range", (mechanics) => ({ ...mechanics, range: { kind: "self" } })],
    [
      "control",
      (mechanics) => ({
        ...mechanics,
        control: { ...mechanics.control, initiative: "own_roll" },
      }),
    ],
    [
      "dismissal",
      (mechanics) => ({
        ...mechanics,
        dismissal: { ...mechanics.dismissal, onSpellEnd: "disappears" },
      }),
    ],
  ])("rejects another %s", (failedFact, change) => {
    expect(admissionOf(change)).toMatchObject({
      tag: "unsupported",
      issues: [{ failedFact }],
    });
  });
});
