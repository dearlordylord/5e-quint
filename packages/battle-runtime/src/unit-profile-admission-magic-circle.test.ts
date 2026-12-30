// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-MAGIC-CIRCLE magic_circle
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-type-warded-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELLCASTING_LONG_CASTING_TIME
import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationEndingPath,
  spellDurationExtensionPath,
  spellDurationValuePath,
  spellMaterialComponentPath,
  spellMechanicsHeaderPath,
  spellWardedCylinderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { resolveBattleConcentrationDamage } from "./battle-reducer/damage-apply.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { creatureTypeWardedAreas } from "./battle-reducer/creature-type-warded-area.ts";
import { creatureTypeWardedAreaProfile } from "./battle-reducer/spell-procedure-profiles/creature-type-warded-area.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import {
  AFFECTED_TYPES,
  atNextTurnOf,
  beastId,
  castingAction,
  completeWard,
  fiendId,
  onlyWard,
  readyToComplete,
  settled,
  WARD_POINT,
  wardAreaId,
  wardBattle,
  wardFill,
  wardSpellId,
  withState,
  withWard,
} from "./creature-type-warded-area.test-support.ts";
import {
  sorceryPointsLeft,
  subtleSorcerer,
} from "./soundless-area.test-support.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import {
  BattleFillSchema,
  type BattleFill,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type BattleState,
} from "./index.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  maybeSpellAct,
  teleportDestinationFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  elapsedTimeTicks,
  movementFeet,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

type WardMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "magic_circle_ward" }
>;

function wardMechanics(): WardMechanics {
  const { mechanics } = spellRecord(wardSpellId);
  if (mechanics.family !== "magic_circle_ward") {
    throw new Error("Expected the warded area's mechanics.");
  }
  return mechanics;
}

function inspect(changes: Partial<WardMechanics> = {}) {
  const mechanics = { ...wardMechanics(), ...changes };
  return creatureTypeWardedAreaProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
}

function spentSlots(state: BattleState, spellLevel: number): number {
  const { origin } = requireCombatant(state, spellCasterId);
  if (origin.kind !== "character" || origin.spellcasting === undefined) {
    throw new Error("Expected a character spellcaster.");
  }
  const slot = origin.spellcasting.spellSlots.find(
    (candidate) => Number(candidate.spellLevel) === spellLevel,
  );
  if (slot === undefined) throw new Error("Expected the Spell Slot.");
  return Number(slot.expended);
}

function concentration(state: BattleState) {
  return requireCombatant(state, spellCasterId).concentration;
}

describe("creature-type warded area admission", () => {
  test("consumes every fact of the spell", () => {
    const inspection = inspect();
    if (inspection.tag !== "supported") {
      throw new Error(`Expected support, got ${inspection.tag}.`);
    }
    expect(inspection.admitted.evidence).toEqual({
      consumed: [
        spellMechanicsHeaderPath("level"),
        spellMechanicsHeaderPath("school"),
        spellMechanicsHeaderPath("range"),
        spellMechanicsHeaderPath("components"),
        spellMechanicsHeaderPath("duration"),
        spellMechanicsHeaderPath("castingTime"),
        spellMechanicsHeaderPath("family"),
        spellDurationValuePath(),
        // One more hour for each slot level from 4 to 9.
        ...[1, 2, 3, 4, 5, 6].map((tier) =>
          spellDurationExtensionPath(PositiveInteger(tier)),
        ),
        spellWardedCylinderPath("occurrence"),
        spellWardedCylinderPath("creatureTypeChoice"),
        spellWardedCylinderPath("defaultDirection"),
        spellWardedCylinderPath("reversedDirection"),
        spellMaterialComponentPath("cost"),
        spellMaterialComponentPath("consumption"),
      ],
      unowned: [],
    });
  });

  test("reports each changed fact at its path", () => {
    const base = wardMechanics();
    if (base.duration.kind !== "timed") throw new Error("Expected an hour.");
    const fixedDc = { kind: "fixed", dc: PositiveInteger(15) } as const;
    const { defaultDirection, reversedDirection } = base.direction;
    const withFixedDc = {
      ...defaultDirection.affectedCreatureCrossing,
      magicalMeans: {
        ...defaultDirection.affectedCreatureCrossing.magicalMeans,
        dc: fixedDc,
      },
    };
    const inspection = inspect({
      level: 2,
      castingTime: { kind: "action" },
      range: { kind: "self" },
      duration: {
        ...base.duration,
        earlyEnd: [{ kind: "target_dons_armor" }],
      },
      direction: {
        ...base.direction,
        defaultDirection: {
          ...defaultDirection,
          affectedCreatureCrossing: withFixedDc,
        },
        reversedDirection: {
          ...reversedDirection,
          affectedCreatureCrossing: {
            ...reversedDirection.affectedCreatureCrossing,
            magicalMeans: withFixedDc.magicalMeans,
          },
        },
      },
    });
    if (inspection.tag !== "unsupported") {
      throw new Error("Expected unsupported mechanics.");
    }
    expect(
      inspection.issues.map(({ failedFact, mechanicsPath }) => [
        failedFact,
        mechanicsPath,
      ]),
    ).toEqual([
      ["level", spellMechanicsHeaderPath("level")],
      ["castingTime", spellMechanicsHeaderPath("castingTime")],
      ["range", spellMechanicsHeaderPath("range")],
      ["durationEnding", spellDurationEndingPath(PositiveInteger(1))],
      ["crossingSaveDc", spellWardedCylinderPath("defaultDirection")],
      ["crossingSaveDc", spellWardedCylinderPath("reversedDirection")],
    ]);
  });

  test("reports a duration that isn't timed", () => {
    expect(inspect({ duration: { kind: "instantaneous" } })).toMatchObject({
      tag: "unsupported",
      issues: [
        {
          failedFact: "durationValue",
          mechanicsPath: spellDurationValuePath(),
        },
      ],
    });
  });

  test("leaves other spells alone", () => {
    const { mechanics } = spellRecord("fog_cloud");
    expect(
      creatureTypeWardedAreaProfile.admitMechanics({
        mechanics,
        spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
      }),
    ).toEqual({ tag: "notRepresented" });
  });
});

describe("a character casting a spell that takes a minute", () => {
  test("offers only the casting's first Magic action, at each slot level", () => {
    const acts = discoverBattleActs(wardBattle()).filter(
      (act) => battleActSpellPresentation(act) !== undefined,
    );
    // Whoever looks for a spell's act tells the casting's start by its subject.
    expect(
      acts.map(({ subject, label, summary }) => ({
        command: "command" in subject && subject.command,
        label,
        summary,
      })),
    ).toEqual(
      [3, 5, 8].map((level) => ({
        command: "startSpellCasting",
        label: "Start Casting Magic Circle",
        summary: `Start casting Magic Circle at level ${level} with this turn's Magic action.`,
      })),
    );
  });

  test("takes ten turns' Magic actions and Concentration, then the slot", () => {
    const first = settled(
      castingAction(wardBattle(), "startSpellCasting"),
    ).state;
    expect(concentration(first)).toMatchObject({
      effectKind: "castingSpell",
      progress: { remainingTurns: 9 },
    });
    expect(first.currentTurnResources.actionTakenThisTurn).toBe(true);

    const ready = readyToComplete(wardBattle());
    expect(spentSlots(ready.state, 3)).toBe(0);
    expect(creatureTypeWardedAreas(ready.state)).toEqual([]);
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(first));

    const { state } = settled(completeWard(ready));
    expect(spentSlots(state, 3)).toBe(1);
    expect(concentration(state)).toBeNull();
    expect(creatureTypeWardedAreas(state)).toHaveLength(1);
  });

  test("can't be finished in one action", () => {
    const session = wardBattle();
    const { subject, fill } = wardFill(readyToComplete(session));
    expect(
      resolveBattleSubject({ state: session.state, subject, fills: [fill] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "The spell has not completed its required casting time.",
    });
  });

  test("can't be finished on a turn that has spent another slot", () => {
    const ready = readyToComplete(
      wardBattle(
        {
          spellSlots: [
            { spellLevel: 2, count: 1 },
            { spellLevel: 3, count: 1 },
          ],
        },
        ["misty_step"],
      ),
    );
    const step = bonusSpellAct({ session: ready, spellId: "misty_step" });
    const { state } = requireResolved(
      resolveBattleSubject({
        state: ready.state,
        subject: step.subject,
        fills: [
          teleportDestinationFill({
            hole: requireHole(step.initialHoles, "teleportDestination"),
          }),
        ],
      }),
    );
    const offersWard = (battle: BattleState) =>
      maybeSpellAct({
        session: withState(ready, battle),
        spellId: wardSpellId,
      }) !== undefined;
    expect(offersWard(ready.state)).toBe(true);
    expect(offersWard(state)).toBe(false);
    expect(spentSlots(state, 3)).toBe(0);
  });

  test("fails without spending the slot when Concentration breaks", () => {
    const state = resolveBattleConcentrationDamage({
      state: readyToComplete(wardBattle()).state,
      combatantId: spellCasterId,
      damageAmount: 1,
      savingThrowSucceeded: false,
    });
    expect(concentration(state)).toBeNull();
    expect(spentSlots(state, 3)).toBe(0);
    expect(creatureTypeWardedAreas(state)).toEqual([]);
  });

  test("can be answered with Counterspell from its first turn", () => {
    const session = wardBattle({
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const facts: BattleFill = {
      kind: "targetSpatialFacts",
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [counterspellSeesCasterFact(session)],
    };
    const cast = castingAction(session, "startSpellCasting", 3, [facts]);
    expect(cast).toMatchObject({
      tag: "needsHoles",
      envelope: { frontier: { trigger: "spellCast" } },
      // The slot is spent when the casting ends, so none is pending.
      session: {
        state: { currentTurnResources: { spellSlotUsesThisTurn: [] } },
      },
    });
  });

  // Its components were all given in the ten Magic actions, so the option would
  // take a Sorcery Point for nothing.
  test("can't be finished with Subtle Spell", () => {
    const ready = readyToComplete(wardBattle(subtleSorcerer(2)));
    expect(
      discoverBattleActs(ready).flatMap(({ subject }) =>
        subject.tag === "actionSpell" ? [subject.metamagic] : [],
      ),
    ).toEqual([undefined]);

    const { subject, fill } = wardFill(ready);
    if (subject.tag !== "actionSpell") throw new Error("Expected a cast.");
    expect(
      resolveBattleSubject({
        state: ready.state,
        subject: {
          ...subject,
          metamagic: [{ effectKind: SUBTLE_METAMAGIC_EFFECT_KIND }],
        },
        fills: [fill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Subtle Spell isn't supported for a spell that takes a minute or more to cast.",
    });
    const { state } = settled(completeWard(ready));
    expect(sorceryPointsLeft(state, spellCasterId)).toBe(2);
  });

  test("fails without spending the slot when a turn is skipped", () => {
    const session = settled(castingAction(wardBattle(), "startSpellCasting"));
    const skipped = atNextTurnOf(
      atNextTurnOf(session, spellCasterId),
      spellCasterId,
    );
    expect(concentration(skipped.state)).toBeNull();
    expect(spentSlots(skipped.state, 3)).toBe(0);
    expect(castingAction(skipped, "continueSpellCasting").tag).toBe("invalid");
    expect(castingAction(skipped, "startSpellCasting").tag).toBe("resolved");
  });
});

describe("casting the warded area", () => {
  test("asks for a Cylinder and the creature types it can hamper", () => {
    const ready = readyToComplete(wardBattle(), 5);
    const act = spellAct({ session: ready, spellId: wardSpellId });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      {
        kind: "creatureTypeWardedCylinder",
        radiusFeet: movementFeet(10),
        heightFeet: movementFeet(20),
        rangeFeet: movementFeet(10),
        creatureTypeChoices: AFFECTED_TYPES,
      },
    );
    expect(spellHoleInvocation(ready, act.initialHoles)).toMatchObject({
      procedure: "creatureTypeWardedArea",
      rangeFeet: movementFeet(10),
      magicalCrossingSave: {
        ability: "cha",
        dc: { kind: "caster_spell_save_dc" },
      },
    });
  });

  test.each([
    { slotLevel: 3, hours: 1 },
    { slotLevel: 5, hours: 3 },
  ] as const)(
    "lasts $hours hours from a level $slotLevel slot, without Concentration",
    ({ slotLevel, hours }) => {
      const { state } = withWard(
        wardBattle(),
        {
          creatureTypes: ["undead", "fiend"],
          direction: "keepsIn",
          insideIds: [fiendId],
        },
        slotLevel,
      );
      expect(onlyWard(state)).toEqual({
        kind: "creatureTypeWardedArea",
        effectRef: expect.any(String),
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        sourceSpellLevel: slotLevel,
        areaId: wardAreaId,
        creatureTypes: ["undead", "fiend"],
        direction: "keepsIn",
        insideIds: [fiendId],
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(hours * 600),
        },
      });
      expect(concentration(state)).toBeNull();
      expect(spentSlots(state, slotLevel)).toBe(1);
    },
  );

  test("shows the ward in the snapshot", () => {
    const { state } = withWard(wardBattle(), {
      insideIds: [spellCasterId, spellTargetId],
    });
    const snapshot = snapshotBattle(state);
    expect(snapshot.creatureTypeWardedAreas).toEqual([
      {
        sourceCombatantId: spellCasterId,
        effectRef: onlyWard(state).effectRef,
        areaId: wardAreaId,
        creatureTypes: ["fiend"],
        direction: "keepsOut",
        insideIds: [spellCasterId, spellTargetId],
      },
    ]);
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
  });

  test("leaves an earlier ward standing", () => {
    const { state } = withWard(
      atNextTurnOf(withWard(wardBattle()), spellCasterId),
      { areaId: battleAreaId("second-warded-area") },
    );
    expect(creatureTypeWardedAreas(state).map(({ areaId }) => areaId)).toEqual([
      wardAreaId,
      "second-warded-area",
    ]);
  });

  test.each([
    [
      "an unseen point",
      { casterSightFacts: { ...WARD_POINT, hasSightLine: false } },
      "The caster must see the point the warded area is centered on.",
    ],
    [
      "a point out of range",
      {
        casterSightFacts: {
          ...WARD_POINT,
          distanceFeet: movementFeet(15),
        },
      },
      "The point the warded area is centered on must be within 10 feet of the caster.",
    ],
    [
      "a point behind Total Cover",
      { casterSightFacts: { ...WARD_POINT, cover: "total" } },
      "The point the warded area is centered on can't be behind Total Cover.",
    ],
    [
      "no name",
      { areaId: "" as typeof wardAreaId },
      "A warded area must have a name.",
    ],
    [
      "a type twice",
      { creatureTypes: ["fiend", "fiend"] },
      "A warded area must name each creature type once.",
    ],
    [
      "a type the spell doesn't offer",
      { creatureTypes: ["fiend", "beast"] },
      "A warded area must name creature types the spell offers.",
    ],
    [
      "a creature inside twice",
      { insideIds: [beastId, beastId] },
      "Report each creature inside a warded area once.",
    ],
    [
      "a creature that isn't there",
      { insideIds: [combatantId("nobody")] },
      "The creatures inside a warded area must be in the battle.",
    ],
  ] as const)("refuses %s", (_name, choice, message) => {
    expect(completeWard(readyToComplete(wardBattle()), choice)).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message,
    });
  });

  test("refuses the name of a ward that still stands", () => {
    const again = readyToComplete(
      atNextTurnOf(withWard(wardBattle()), spellCasterId),
    );
    expect(completeWard(again)).toMatchObject({
      tag: "invalid",
      message: "A warded area must have a name no other one has.",
    });
  });

  test("the fill round-trips", () => {
    const { fill } = wardFill(readyToComplete(wardBattle()), {
      creatureTypes: ["fey", "undead"],
      direction: "keepsIn",
      insideIds: [beastId],
    });
    const encoded = Schema.encodeSync(BattleFillSchema)(fill);
    expect(Schema.decodeUnknownSync(BattleFillSchema)(encoded)).toEqual(fill);
  });
});
