// An area that catches a creature and the one it warded with Warding Bond
// damages the first twice: its own damage and what it takes with the other.
// Each damage asks its own questions, on the Hit Points the ones before left.
// RAW: .references/srd-5.2.1/spells.md, "Warding Bond": "each time it takes
// damage, you take the same amount of damage"; rules-glossary.md,
// "Concentration": "If you take damage, you must succeed on a Constitution
// saving throw to maintain Concentration"; character-origins.md, "Relentless
// Endurance": "When you are reduced to 0 Hit Points but not killed outright,
// you can drop to 1 Hit Point instead."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  addGlyphDurableOccurrence,
  admitGlyphDurableOccurrenceMechanics,
  releaseGlyphExplosiveRune,
} from "./battle-reducer/glyph-durable-occurrence.ts";
import { fillsOfKind } from "./battle-reducer/damage-lifecycle-answers.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  endTurn,
  requireResolved,
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import type { BattleSpellAreaChoice } from "./battle-state-execution.ts";
import { exhaleOnConcentratingCaster } from "./dragons-breath-exhale.test-support.ts";
import { glyphDurableOccurrenceEffectFromCompletedInscription } from "./glyph-durable-occurrence-admission.ts";
import {
  battleAreaId,
  battleSpellEffectOccurrenceId,
  battleTablePositionId,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { parseBattleSpellEffectLevel } from "./procedure-execution/spell-effect-level.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";
import {
  cloudkillUnitId,
  fireballUnitId,
  glyphOfWardingUnitId,
  iceKnifeUnitId,
  orcRelentlessEnduranceUnitId,
  spellCasterId as orcId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const wardedId = combatantId("warded-ally");

type Caught = readonly [CombatantId, CombatantId];
const ORDERS = {
  "the Orc first": [orcId, wardedId],
  "the ally first": [wardedId, orcId],
} as const satisfies Readonly<Record<string, Caught>>;

type Step =
  | { readonly tag: "asks"; readonly holes: readonly BattleHole[] }
  | { readonly tag: "done"; readonly after: BattleState };

/** An area that catches both, and the dice its damage shows. */
type Area = {
  readonly resolve: (fills: readonly BattleFill[]) => Step;
  /** What the save's answer says of the area, where it says anything. */
  readonly membership?: BattleSpellAreaChoice;
  readonly dice: readonly number[];
};

/** An Orc that has the spell, and full Hit Points unless told otherwise. */
const orc = (casterHp: number) => {
  const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  return {
    casterHp,
    casterMaxHp: 100,
    casterResources: [{ unit }],
    casterUnitRefs: [
      {
        unit,
        supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
      },
    ],
    targetHp: 100,
    targetMaxHp: 100,
    extraTargetIds: [wardedId],
    extraTargetHp: 100,
    extraTargetMaxHp: 100,
  } satisfies Parameters<typeof spellBattle>[0];
};

const warded = (state: BattleState): BattleState =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: wardedId,
    effect: {
      kind: "linkedDefenseResistanceDamageShare",
      sourceProcedureRef: battleProcedureExecutionRefForTest("warding-bond"),
      sourceCombatantId: orcId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });

/** The Orc concentrating on a spell it cast earlier. */
const concentrating = (state: BattleState): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(orcId, {
    ...requireCombatant(state, orcId),
    concentration: {
      sourceProcedureRef: battleProcedureExecutionRefForTest("earlier-spell"),
      effectKind: "spellEffect",
    },
  }),
});

const ofSubject =
  (state: BattleState, subject: BattleSubject): Area["resolve"] =>
  (fills) => {
    const result = resolveBattleSubject({ state, subject, fills });
    return result.tag === "needsHoles"
      ? { tag: "asks", holes: battleResolutionHolesForTest(result) }
      : { tag: "done", after: requireResolved(result).state };
  };

const dragonsBreath = (caught: Caught, orcsHp: number): Area => {
  const { state, subject } = exhaleOnConcentratingCaster(orc(orcsHp));
  return {
    resolve: ofSubject(warded(state), subject),
    membership: { originAnchorId: spellTargetId, affectedTargetIds: caught },
    dice: [2, 2, 2],
  };
};

const fireball = (caught: Caught, orcsHp: number): Area => {
  const session = spellBattle({
    ...orc(orcsHp),
    preparedSpells: [spellRecord(fireballUnitId)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
  });
  return {
    resolve: ofSubject(
      warded(concentrating(session.state)),
      spellAct({ session, spellId: fireballUnitId, slotLevel: 3 }).subject,
    ),
    membership: {
      kind: "pointOriginSphereSaveDamageArea",
      originAnchor: { kind: "combatant", combatantId: orcId },
      affectedTargetIds: caught,
      objectIgnitionFacts: [],
    },
    dice: [1, 1, 1, 1, 1, 1, 1, 1],
  };
};

/** The shard misses the Orc's ally, and then explodes. */
const iceKnife = (caught: Caught, orcsHp: number): Area => {
  const session = spellBattle({
    ...orc(orcsHp),
    preparedSpells: [spellRecord(iceKnifeUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
  });
  return {
    resolve: ofSubject(
      warded(concentrating(session.state)),
      spellAct({ session, spellId: iceKnifeUnitId, slotLevel: 1 }).subject,
    ),
    membership: { originAnchorId: wardedId, affectedTargetIds: caught },
    dice: [2, 2],
  };
};

/** The Orc's own Cloudkill, moving over it as its turn starts. */
const movingCloudkill = (_caught: Caught, orcsHp: number): Area => {
  const session = spellBattle({
    ...orc(orcsHp),
    casterClassLevels: [{ className: "wizard", level: 9 }],
    preparedSpells: [spellRecord(cloudkillUnitId)],
    spellSlots: [{ spellLevel: 5, count: 1 }],
  });
  const act = spellAct({ session, spellId: cloudkillUnitId, slotLevel: 5 });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        cloudkillAreaFill(requireHole(act.initialHoles, "spellAreaChoice")),
      ],
    }),
  ).state;
  const alliesTurn = [orcId, spellTargetId].reduce(
    (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
    cast,
  );
  return {
    resolve: ofSubject(warded(alliesTurn), {
      tag: "runtimeCommand",
      actorId: wardedId,
      command: "endTurn",
    }),
    dice: [2, 2, 2, 2, 2],
  };
};

const explosiveRune = (caught: Caught, orcsHp: number): Area => {
  const { mechanics } = spellRecord(glyphOfWardingUnitId);
  const admission = admitGlyphDurableOccurrenceMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
  if (admission.tag !== "supported") throw new Error("Expected the glyph.");
  const profile = admission.admitted.facts.profile.release.explosiveRune;
  const sourceSpellLevel = parseBattleSpellEffectLevel(3);
  if (sourceSpellLevel === null) throw new Error("Expected a level.");
  const sourceEffectId = battleSpellEffectOccurrenceId("glyph:both-caught");
  const coveredAreaId = battleAreaId("glyph-area");
  const inscribed = glyphDurableOccurrenceEffectFromCompletedInscription({
    admission: admission.admitted,
    witness: {
      kind: "completedGlyphInscription",
      sourceEffectId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("glyph"),
      sourceCombatantId: orcId,
      sourceSpellLevel,
      release: { kind: "explosiveRune", damageType: "thunder" },
      anchor: { kind: "surface", areaId: battleAreaId("glyph-surface") },
      coveredAreaId,
      castLocationId: battleTablePositionId("glyph-cast-location"),
    },
  });
  if (inscribed.tag !== "created") throw new Error("Expected the glyph.");
  const added = addGlyphDurableOccurrence({
    state: warded(
      concentrating(
        spellBattle({ ...orc(orcsHp), preparedSpells: [], spellSlots: [] })
          .state,
      ),
    ),
    effect: inscribed.effect,
  });
  if (added.tag !== "added") throw new Error("Expected the glyph.");
  const { state } = added;
  const glyph = requireCombatant(state, orcId).activeEffects.find(
    (effect) => effect.kind === "glyphDurableOccurrence",
  );
  if (glyph === undefined) throw new Error("Expected the glyph.");
  return {
    resolve: (fills) => {
      const [damageRoll] = fillsOfKind(fills, "rolledDice");
      const released = releaseGlyphExplosiveRune({
        state,
        profile,
        witness: {
          kind: "tableWitnessedGlyphExplosiveRuneRelease",
          triggerOccurrence: {
            kind: "tableWitnessedGlyphTriggerOccurrence",
            effectRef: glyph.effectRef,
            sourceEffectId,
          },
          coveredAreaId,
          areaMembership: {
            kind: "creaturesInArea",
            affectedTargetIds: caught,
            savingThrowOutcomes: fillsOfKind(fills, "savingThrowOutcome"),
            ...(damageRoll === undefined ? {} : { damageRoll }),
            spellDamageReductionRolls: [],
            concentrationSavingThrows: fillsOfKind(
              fills,
              "concentrationSavingThrow",
            ),
            damageDispositions: fillsOfKind(fills, "attackDamageDisposition"),
            saveGatedConditionWithRepeatDamageRepeatSaves: [],
          },
        },
      });
      if (released.tag === "needsHoles")
        return { tag: "asks", holes: released.holes };
      if (released.tag !== "released")
        throw new Error(`The rune wasn't released: ${released.tag}.`);
      return { tag: "done", after: released.state };
    },
    dice: [2, 2, 2, 2, 2],
  };
};

/** Each area, with what a creature in it takes: half that, if warded. */
const AREAS: Readonly<
  Record<
    string,
    {
      readonly damage: number;
      readonly on: (caught: Caught, orcsHp: number) => Area;
    }
  >
> = {
  "Dragon's Breath": { damage: 6, on: dragonsBreath },
  "Explosive Rune": { damage: 10, on: explosiveRune },
  "a moving Cloudkill": { damage: 10, on: movingCloudkill },
  Fireball: { damage: 8, on: fireball },
  "Ice Knife": { damage: 4, on: iceKnife },
};

type Answers = {
  /** Whether each Concentration save succeeds, in the order they're asked. */
  readonly saves: readonly boolean[];
  readonly endures: boolean;
};

const savingThrowFill = (
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  area: BattleSpellAreaChoice | undefined,
  caught: Caught,
): BattleFill => {
  // A cloud asks each creature it reaches in turn.
  const savers: readonly CombatantId[] =
    "persistentAreaSaveDamage" in hole
      ? [hole.persistentAreaSaveDamage.targetId]
      : caught;
  const outcomes = savers.map(
    (targetId) => ({ targetId, succeeded: false, withoutRoll: true }) as const,
  );
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    value: area === undefined ? { outcomes } : { area, outcomes },
  };
};

/** Plays the area to its end, answering each question as it is asked. */
const played = (
  { resolve, membership, dice }: Area,
  caught: Caught,
  { saves, endures }: Answers,
) => {
  const asked: BattleHole[] = [];
  const savesLeft = [...saves];
  const answer = (hole: BattleHole): BattleFill => {
    if (hole.kind === "savingThrowOutcome")
      return savingThrowFill(hole, membership, caught);
    if (hole.kind === "targetChoice") return targetFill(hole, wardedId);
    if (hole.kind === "attackRoll") {
      return attackRollFill(hole, {
        total: 2,
        naturalD20: 2,
        ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
      });
    }
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [dice]);
    if (hole.kind === "persistentAreaSourceTurnTranslation") {
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: { affectedCombatantIdsInResolutionOrder: caught },
      };
    }
    if (hole.kind === "concentrationSavingThrow")
      return concentrationSavingThrowFill(hole, savesLeft.shift() ?? true);
    // An Orc that the cloud dropped starts its turn with one.
    if (hole.kind === "deathSavingThrow") return deathSavingThrowFill(hole, 10);
    if (hole.kind === "attackDamageDisposition") {
      const wanted = endures ? "zeroHitPointReplacement" : "ordinaryDamage";
      const choice = hole.choices.find(({ kind }) => kind === wanted);
      if (choice === undefined) throw new Error("Expected the choice.");
      return attackDamageDispositionFill(hole, choice);
    }
    throw new Error(`Unexpected question: ${hole.kind}.`);
  };
  const fills: BattleFill[] = [];
  for (;;) {
    const step = resolve(fills);
    if (step.tag === "done") return { asked, after: step.after };
    asked.push(...step.holes);
    fills.push(...step.holes.map(answer));
    if (asked.length > 30) throw new Error("The questions don't end.");
  }
};

const ofKind = <Kind extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  wanted: Kind,
) =>
  holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: Kind }> =>
      hole.kind === wanted,
  );

const orcsHpIn = (state: BattleState) =>
  Number(requireCombatant(state, orcId).hp);

const cases = Object.entries(AREAS).flatMap(([name, area]) =>
  Object.entries(ORDERS).map(
    ([order, caught]) => [name, order, area, caught] as const,
  ),
);

/** The areas that ask about each drop to 0 on the state it happens in. */
const inTurn = cases.filter(
  ([name]) => name !== "Fireball" && name !== "Ice Knife",
);

describe("battle runtime: an area's own and shared damage to one creature", () => {
  test.each(cases)(
    "%s, %s, asks for a Concentration save for each",
    (_name, _order, { damage, on }, caught) => {
      const area = on(caught, 100);
      const kept = played(area, caught, { saves: [true, true], endures: true });
      const saves = ofKind(kept.asked, "concentrationSavingThrow");

      expect(saves.map(({ combatantId: saver }) => saver)).toEqual([
        orcId,
        orcId,
      ]);
      expect(new Set(saves.map(({ holeId }) => holeId)).size).toBe(2);
      expect(
        saves
          .map(({ damageAmount }) => Number(damageAmount))
          .sort((a, b) => b - a),
      ).toEqual([damage, damage / 2]);
      expect(orcsHpIn(kept.after)).toBe(100 - damage - damage / 2);
      expect(requireCombatant(kept.after, orcId).concentration).not.toBeNull();
      for (const failed of [
        [true, false],
        [false, true],
      ]) {
        const { after } = played(area, caught, {
          saves: failed,
          endures: true,
        });
        expect(requireCombatant(after, orcId).concentration).toBeNull();
      }
    },
  );

  test.each(inTurn)(
    "%s, %s, offers Relentless Endurance when only both drop it to 0",
    (_name, _order, { damage, on }, caught) => {
      const area = on(caught, damage + damage / 2 - 1);
      const answers = { saves: [], endures: true };
      const stood = played(area, caught, answers);
      const fell = played(area, caught, { ...answers, endures: false });

      expect(
        ofKind(stood.asked, "attackDamageDisposition").map(
          ({ targetId }) => targetId,
        ),
      ).toEqual([orcId]);
      expect(orcsHpIn(stood.after)).toBe(1);
      expect(orcsHpIn(fell.after)).toBe(0);
    },
  );

  test.each(Object.entries(ORDERS))(
    "Fireball, %s, asks no second save once the first fails (A229)",
    (_order, caught) => {
      const { asked, after } = played(fireball(caught, 100), caught, {
        saves: [false],
        endures: true,
      });

      expect(ofKind(asked, "concentrationSavingThrow")).toHaveLength(1);
      expect(requireCombatant(after, orcId).concentration).toBeNull();
    },
  );

  test.each(inTurn)(
    "%s, %s, asks once when either would drop it to 0, for it endures once",
    (_name, _order, { damage, on }, caught) => {
      const { asked, after } = played(on(caught, damage / 2), caught, {
        saves: [],
        endures: true,
      });

      expect(ofKind(asked, "attackDamageDisposition")).toHaveLength(1);
      expect(orcsHpIn(after)).toBe(0);
    },
  );
});
