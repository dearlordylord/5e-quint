// Damage that several creatures take at once asks each of them the questions
// its own damage would: whoever warded the target (Warding Bond) and the
// creature a Cloaker or an Animated Rug holds.
// RAW: .references/srd-5.2.1/spells.md, "Warding Bond": "each time it takes
// damage, you take the same amount of damage"; rules-glossary.md,
// "Concentration", "Damage"; character-origins.md, "Relentless Endurance".
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp, movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  battleId,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  movementFill,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  testMovementPath,
  unitFeatureDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  battleAfterAttack,
  monster,
  rolledAttack,
} from "./stat-block-attack-rider.test-support.ts";
import {
  cloudkillUnitId,
  eldritchBlastUnitId,
  flamingSphereUnitId,
  insectPlagueUnitId,
  moonbeamUnitId,
  orcRelentlessEnduranceUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  cloudkillAreaHazardSaveAct,
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  insectPlagueAreaFill,
  insectPlagueAreaHazardSaveAct,
  moonbeamAreaFill,
  moonbeamEndTurnSaveAct,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type AreaHole = Extract<BattleHole, { readonly kind: "spellAreaChoice" }>;
type Disposition = Parameters<typeof attackDamageDispositionFill>[1];

/** Damage about to be dealt to a creature, and the dice it is rolled on. */
type Damage = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly given?: readonly BattleFill[];
  readonly damagedId?: CombatantId;
  readonly dice: readonly number[];
};

type Answers = {
  readonly concentration: boolean;
  readonly disposition?: (
    hole: Extract<BattleHole, { readonly kind: "attackDamageDisposition" }>,
  ) => Disposition;
};

/** The target with no cover from it, which a rug's Blindsight asks about. */
const inPlainView = (
  fill: Extract<BattleFill, { readonly kind: "targetChoice" }>,
): BattleFill => ({
  ...fill,
  spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
    fact.kind === "spellTarget"
      ? { ...fact, attackerCover: "none" as const }
      : fact,
  ),
});

/** Plays the damage to its end, answering each question as it is asked. */
const played = (
  { state, subject, given = [], damagedId = spellTargetId, dice }: Damage,
  { concentration, disposition }: Answers,
) => {
  const answer = (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        savingThrowOutcome: (hole): BattleFill =>
          singleTargetSavingThrowOutcomeFill(hole, damagedId, false),
        rolledDice: (hole): BattleFill =>
          damageRollFillWithGroups(hole, [dice]),
        attackRoll: (hole): BattleFill =>
          attackRollFill(hole, {
            total: 25,
            naturalD20: 15,
            ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
          }),
        targetChoice: (hole): BattleFill =>
          inPlainView(targetFill(hole, damagedId)),
        movableZoneRamMovement: (hole): BattleFill =>
          flamingSphereRamMovementFill(hole),
        persistentAreaSourceTurnTranslation: ({
          kind,
          holeId,
        }): BattleFill => ({
          kind,
          holeId,
          value: { affectedCombatantIdsInResolutionOrder: [damagedId] },
        }),
        concentrationSavingThrow: (hole): BattleFill =>
          concentrationSavingThrowFill(hole, concentration),
        // The Orc that fell starts its next turn with one.
        deathSavingThrow: (hole): BattleFill => deathSavingThrowFill(hole, 10),
        attackDamageDisposition: (hole): BattleFill =>
          attackDamageDispositionFill(
            hole,
            disposition?.(hole) ?? { kind: "ordinaryDamage" },
          ),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
  const fills = [...given];
  const asked: BattleHole[] = [];
  for (;;) {
    const result = resolveBattleSubject({ state, subject, fills });
    if (result.tag !== "needsHoles")
      return { asked, after: requireResolved(result).state };
    // Each ray's target is a creature here, not an object.
    const holes = battleResolutionHolesForTest(result).filter(
      ({ kind }) => kind !== "objectTargetChoice",
    );
    asked.push(...holes);
    fills.push(...holes.map(answer));
    if (asked.length > 30) throw new Error("The questions don't end.");
  }
};

const relentlessEndurance = {
  resources: [{ unit: unitLibrary.requireUnit(orcRelentlessEnduranceUnitId) }],
  characterUnitRefs: [
    supportedBattleUnitRef(
      unitLibrary.requireUnit(orcRelentlessEnduranceUnitId),
    ),
  ],
};

/** An Orc that casts the spell and has warded its target with Warding Bond. */
const orcsBattle = (
  spell: { readonly spellId: string; readonly slotLevel?: 2 | 5 },
  casterHp: number,
): BattleRuntimeSession => {
  const record = spellRecord(spell.spellId);
  const session = spellBattle({
    ...(spell.slotLevel === undefined
      ? { cantrips: [record] }
      : {
          preparedSpells: [record],
          spellSlots: [{ spellLevel: spell.slotLevel, count: 1 }],
        }),
    casterClassLevels: [{ className: "wizard", level: 9 }],
    casterHp,
    casterMaxHp: 100,
    targetHp: 100,
    targetMaxHp: 100,
    casterResources: relentlessEndurance.resources,
    casterUnitRefs: relentlessEndurance.characterUnitRefs,
  });
  const state = battleStateWithAllocatedEffectForTest({
    state: session.state,
    ownerId: spellTargetId,
    effect: {
      kind: "linkedDefenseResistanceDamageShare",
      sourceProcedureRef: battleProcedureExecutionRefForTest("warding-bond"),
      sourceCombatantId: spellCasterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });
  return battleRuntimeSessionForTest({ ...session, state });
};

const withState = (
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession => battleRuntimeSessionForTest({ ...session, state });

/** The battle once the Orc has cast the area spell it concentrates on. */
const areaCast = (
  spellId: string,
  slotLevel: 2 | 5,
  areaFill: (hole: AreaHole) => BattleFill,
  casterHp: number,
): BattleRuntimeSession => {
  const session = orcsBattle({ spellId, slotLevel }, casterHp);
  const act = spellAct({ session, spellId, slotLevel });
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill(requireHole(act.initialHoles, "spellAreaChoice"))],
    }),
  );
  return withState(session, state);
};

const targetsTurn = (session: BattleRuntimeSession): BattleRuntimeSession =>
  withState(
    session,
    requireResolved(endTurn({ state: session.state, actorId: spellCasterId }))
      .state,
  );

/** The Orc concentrating on a spell it cast earlier. */
const casterConcentrates = (state: BattleState): BattleState => ({
  ...state,
  combatants: new Map(state.combatants).set(spellCasterId, {
    ...requireCombatant(state, spellCasterId),
    concentration: {
      sourceProcedureRef: battleProcedureExecutionRefForTest("earlier-spell"),
      effectKind: "spellEffect",
    },
  }),
});

const rays = (
  spell: { readonly spellId: string; readonly slotLevel?: 2 },
  dice: readonly number[],
  casterHp: number,
): Damage => {
  const session = orcsBattle(spell, casterHp);
  return {
    state: casterConcentrates(session.state),
    subject: spellAct({ session, ...spell }).subject,
    dice,
  };
};

const spikeGrowthWalk = (casterHp: number): Damage => {
  const { state } = targetsTurn(
    areaCast(spikeGrowthUnitId, 2, spikeGrowthAreaFill, casterHp),
  );
  const hazard = requireCombatant(state, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "areaMovementDistanceDamage",
  );
  if (hazard === undefined) throw new Error("Expected the spikes.");
  const subject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "move",
  } as const satisfies BattleSubject;
  const distanceFeet = 5;
  const walk = movementFill(
    requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "movement",
    ),
    {
      path: testMovementPath({
        distanceFeet,
        activity: "ordinary",
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "areaMovementDistanceDamage",
            effectRef: hazard.effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: hazard.sourceProcedureRef,
            areaId: spikeGrowthAreaId,
            damageDistanceFeet: movementFeet(distanceFeet),
          },
        ],
      },
    },
  );
  return { state, subject, given: [walk], dice: [4, 4] };
};

/** Damage from an effect on the warded creature as a turn ends. */
const turnEnds = (
  actorId: CombatantId,
  casterHp: number,
  dice: readonly number[],
  effectOn: (
    state: BattleState,
  ) => Parameters<typeof battleStateWithAllocatedEffectForTest>[0]["effect"],
): Damage => {
  const session = orcsBattle({ spellId: eldritchBlastUnitId }, casterHp);
  const { state } = actorId === spellCasterId ? session : targetsTurn(session);
  return {
    state: battleStateWithAllocatedEffectForTest({
      state: casterConcentrates(state),
      ownerId: spellTargetId,
      effect: effectOn(state),
    }),
    subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
    dice,
  };
};

/** Each source of damage to a creature that the Orc has warded. */
const SOURCES: Readonly<Record<string, (casterHp: number) => Damage>> = {
  Moonbeam: (hp) => {
    const session = targetsTurn(
      areaCast(moonbeamUnitId, 2, moonbeamAreaFill, hp),
    );
    return {
      state: session.state,
      subject: moonbeamEndTurnSaveAct(session).subject,
      dice: [10, 10],
    };
  },
  "Flaming Sphere at the end of a turn": (hp) => {
    const session = targetsTurn(
      areaCast(flamingSphereUnitId, 2, flamingSphereAreaFill, hp),
    );
    return {
      state: session.state,
      subject: flamingSphereEndTurnAct(session).subject,
      dice: [6, 6],
    };
  },
  "Flaming Sphere's ram": (hp) => {
    const session = areaCast(flamingSphereUnitId, 2, flamingSphereAreaFill, hp);
    return {
      state: session.state,
      subject: flamingSphereRamAct(session).subject,
      dice: [6, 6],
    };
  },
  Cloudkill: (hp) => {
    const session = targetsTurn(
      areaCast(cloudkillUnitId, 5, cloudkillAreaFill, hp),
    );
    return {
      state: session.state,
      subject: cloudkillAreaHazardSaveAct(
        session,
        spellTargetId,
        "endsTurnInArea",
      ).subject,
      dice: [8, 8, 8, 8, 8],
    };
  },
  "Cloudkill, as it moves,": (hp) => ({
    state: targetsTurn(areaCast(cloudkillUnitId, 5, cloudkillAreaFill, hp))
      .state,
    subject: {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "endTurn",
    },
    dice: [8, 8, 8, 8, 8],
  }),
  "Insect Plague": (hp) => {
    const session = targetsTurn(
      areaCast(insectPlagueUnitId, 5, insectPlagueAreaFill, hp),
    );
    return {
      state: session.state,
      subject: insectPlagueAreaHazardSaveAct(
        session,
        spellTargetId,
        "endsTurnInArea",
      ).subject,
      dice: [10, 10, 10, 10],
    };
  },
  "Spike Growth": spikeGrowthWalk,
  "Burning, as its turn starts,": (hp) =>
    turnEnds(spellCasterId, hp, [4], () => ({
      kind: "burning",
      sourceProcedureRef: battleProcedureExecutionRefForTest("fire-source"),
      sourceCombatantId: spellTargetId,
      outlivesSource: true,
      expiresAt: { kind: "untilExtinguished" },
    })),
  "Acid Arrow, as its turn ends,": (hp) =>
    turnEnds(spellTargetId, hp, [4, 4], ({ initiative: { round } }) => ({
      kind: "spellTurnEndDamage",
      sourceProcedureRef: battleProcedureExecutionRefForTest("acid-source"),
      sourceCombatantId: spellCasterId,
      damage: { expr: { dice: 2, dieSize: 4 }, damageType: "acid" },
      castOn: { actorId: spellCasterId, round },
      expiresAt: { kind: "endOfTurn", combatantId: spellTargetId, round },
    })),
  "Eldritch Blast": (hp) => rays({ spellId: eldritchBlastUnitId }, [10], hp),
  "Scorching Ray": (hp) =>
    rays({ spellId: scorchingRayUnitId, slotLevel: 2 }, [6, 6], hp),
};

const savesAsked = (asked: readonly BattleHole[], creatureId: CombatantId) =>
  asked.filter(
    (hole) =>
      hole.kind === "concentrationSavingThrow" &&
      hole.combatantId === creatureId,
  );

const hpOf = (state: BattleState, creatureId: CombatantId) =>
  Number(requireCombatant(state, creatureId).hp);

describe("battle runtime: damage shared through Warding Bond", () => {
  test.each(Object.entries(SOURCES))(
    "%s asks whoever shares it for a Concentration save",
    (_name, damage) => {
      const dealt = damage(100);
      const kept = played(dealt, { concentration: true });
      const lost = played(dealt, { concentration: false });

      expect(savesAsked(kept.asked, spellCasterId).length).toBeGreaterThan(0);
      expect(hpOf(kept.after, spellCasterId)).toBeLessThan(100);
      expect(
        requireCombatant(kept.after, spellCasterId).concentration,
      ).not.toBeNull();
      expect(requireCombatant(lost.after, spellCasterId).concentration).toBe(
        null,
      );
    },
  );

  test("each ray asks for its own save", () => {
    const { asked } = played(
      rays({ spellId: eldritchBlastUnitId }, [10], 100),
      {
        concentration: true,
      },
    );
    const saves = savesAsked(asked, spellCasterId);

    expect(saves).toHaveLength(2);
    expect(new Set(saves.map(({ holeId }) => holeId)).size).toBe(2);
  });

  test.each(
    Object.entries(SOURCES).filter(
      // These two ask no creature, whether it shares the damage or not.
      ([name]) => name !== "Moonbeam" && !name.startsWith("Flaming Sphere"),
    ),
  )("%s offers whoever shares it Relentless Endurance", (_name, damage) => {
    const dealt = damage(2);
    const choices: Disposition[] = [];
    const stood = played(dealt, {
      concentration: true,
      disposition: ({ targetId, choices: offered }) => {
        expect(targetId).toBe(spellCasterId);
        const [replacement] = offered.filter(
          ({ kind }) => kind === "zeroHitPointReplacement",
        );
        if (replacement === undefined) throw new Error("Expected the choice.");
        choices.push(replacement);
        return replacement;
      },
    });
    const fell = played(dealt, { concentration: true });

    expect(choices).toHaveLength(1);
    expect(hpOf(fell.after, spellCasterId)).toBe(0);
    expect(hpOf(stood.after, spellCasterId)).toBeLessThanOrEqual(1);
  });
});

const druidId = combatantId("druid");

/** A monster on an Orc, beside a caster whose turn it is. */
const monsterOnOrc = (input: {
  readonly slug: "cloaker" | "animated_rug_of_smothering";
  readonly hold: (state: BattleState) => BattleState;
  readonly orcsHp: number;
  readonly orcsTurn?: (state: BattleState) => readonly BattleFill[];
}): BattleRuntimeSession => {
  const session = startBattleSessionRight({
    battleId: battleId("shared-damage-held-creature"),
    combatants: [
      monster(input.slug, goblinId, 20),
      characterSeed({
        initiative: 10,
        currentHp: 100,
        maxHp: 100,
        ...relentlessEndurance,
      }),
      characterSeed({
        combatantId: druidId,
        displayName: "Druid",
        initiative: 5,
        currentHp: 100,
        maxHp: 100,
        attack: null,
        classLevel: 5,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord(eldritchBlastUnitId)],
          preparedSpells: [spellRecord(moonbeamUnitId)],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      }),
    ],
  });
  const held = input.hold(session.state);
  const orcsTurn = requireResolved(
    endTurn({
      state: held,
      actorId: goblinId,
      fills: input.orcsTurn?.(held) ?? [],
    }),
  ).state;
  const { state } = requireResolved(
    endTurn({ state: orcsTurn, actorId: fighterId }),
  );
  const orc = requireCombatant(state, fighterId);
  if (orc.positiveHpUnconscious !== null) throw new Error("Expected it awake.");
  return withState(session, {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...orc,
      hp: Hp(input.orcsHp),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest("orcs-spell"),
        effectKind: "spellEffect",
      },
    }),
  });
};

describe("battle runtime: damage to a monster that holds a creature", () => {
  test("Moonbeam on a Cloaker asks its target for a Concentration save", () => {
    const session = monsterOnOrc({
      slug: "cloaker",
      hold: (state) => battleAfterAttack({ state, attackName: "Attach" }),
      orcsHp: 100,
    });
    const cast = spellAct({ session, spellId: moonbeamUnitId, slotLevel: 2 });
    const lit = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills: [
          moonbeamAreaFill(requireHole(cast.initialHoles, "spellAreaChoice")),
        ],
      }),
    ).state;
    const cloakersTurn = withState(
      session,
      requireResolved(endTurn({ state: lit, actorId: druidId })).state,
    );
    const { asked, after } = played(
      {
        state: cloakersTurn.state,
        subject: moonbeamEndTurnSaveAct(cloakersTurn, goblinId).subject,
        damagedId: goblinId,
        dice: [10, 10],
      },
      { concentration: false },
    );

    expect(savesAsked(asked, fighterId)).toMatchObject([
      { damageAmount: 10, dc: 10 },
    ]);
    expect(hpOf(cloakersTurn.state, goblinId) - hpOf(after, goblinId)).toBe(10);
    expect(requireCombatant(after, fighterId).concentration).toBeNull();
  });

  test("Eldritch Blast on a rug asks the creature it smothers for one per beam", () => {
    const session = monsterOnOrc({
      slug: "animated_rug_of_smothering",
      hold: (state) => {
        const { subject, fills, result } = rolledAttack({
          state,
          attackName: "Smother",
          notation: "static",
        });
        return requireResolved(
          resolveBattleSubject({
            state,
            subject,
            fills: [
              ...fills,
              unitFeatureDecisionFill(
                requireResultHole(result, "unitFeatureDecision"),
                "use",
              ),
            ],
          }),
        ).state;
      },
      orcsHp: 100,
      orcsTurn: (state) => [
        damageRollFillWithGroups(
          requireResultHole(
            endTurn({ state, actorId: goblinId }),
            "rolledDice",
          ),
          [[1, 1]],
        ),
      ],
    });
    const { asked, after } = played(
      {
        state: session.state,
        subject: spellAct({ session, spellId: eldritchBlastUnitId }).subject,
        damagedId: goblinId,
        dice: [10],
      },
      { concentration: false },
    );

    expect(savesAsked(asked, fighterId)).toMatchObject([{ damageAmount: 5 }]);
    expect(hpOf(session.state, fighterId) - hpOf(after, fighterId)).toBe(10);
    expect(requireCombatant(after, fighterId).concentration).toBeNull();
  });
});
