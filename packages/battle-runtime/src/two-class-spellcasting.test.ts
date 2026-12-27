// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
import { statBlockId } from "@dnd/shared/game-facts";
import { classLevel, proficiencyBonus } from "@dnd/shared/types";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog-core";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { expect, test } from "vitest";

import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  battleId,
  DieRollResult,
  characterBattleFeatureInitForTest,
  characterSeed,
  endTurn,
  fighterId,
  goblinId,
  innateSorceryResource,
  rangerFavoredEnemyResource,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  spellRecord,
  spellSaveDcForCaster,
  startBattle,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleFill,
  type BattleState,
} from "./index.ts";
import type { CharacterBattleSpellcastingInit } from "./character-battle-resources.ts";
import {
  savingThrowOutcomeFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  casterClass,
  castsOf,
  twoClassCaster,
  type Session,
} from "./two-class-spellcasting.test-support.ts";

/** The save DCs among the spell's acts, each once. */
function saveDcsOf(session: Session, spellId: string, state?: BattleState) {
  return [
    ...new Set(
      castsOf(session, spellId).map(({ procedureRef }) =>
        spellSaveDcForCaster(state ?? session.state, fighterId, procedureRef),
      ),
    ),
  ];
}

test("chosen cross-list spells cast as the secondary class, paying slots only for leveled spells", () => {
  const feature = unitLibrary.requireUnit("bard_magical_discoveries");
  const fireball = spellRecord("fireball");
  const flame = spellRecord("sacred_flame");
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("wizard", -1),
      casterClass("bard", 4),
      {
        classLevels: [
          { className: "wizard", level: classLevel(1) },
          { className: "bard", level: classLevel(6) },
        ],
        characterUnitRefs: [feature, unitLibrary.requireUnit("class_bard")].map(
          (unit) => ({ unit, supportProfiles: [] }),
        ),
      },
      {
        proficiencyBonus: proficiencyBonus(3),
        spellSlots: [{ spellLevel: 3, count: 3 }],
        featurePreparedSpells: [
          {
            sourceUnitId: feature.id,
            chosen: {
              spellIds: [fireball.id, flame.id],
              spellLists: (["cleric", "druid", "wizard"] as const).map(
                (className) => {
                  const list = classSpellListForClassName({
                    unitLibrary,
                    className,
                  });
                  if (list === undefined)
                    throw new Error("Expected canonical spell list");
                  return { className, ...list };
                },
              ),
            },
            spells: [fireball, flame],
          },
        ],
      },
    ),
  );
  const fire = castsOf(session, "fireball")[0];
  if (fire === undefined) throw new Error("Expected selected Fireball");
  expect(fire.invocation).toMatchObject({
    tag: "spellSlot",
    source: { tag: "classSpellcasting", className: "bard" },
  });
  const subject = {
    tag: "actionSpell",
    actorId: fighterId,
    procedureRef: fire.procedureRef,
    mode: { tag: "cast" },
  } as const;
  const save = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
    "savingThrowOutcome",
  );
  expect(save.dc).toEqual({ kind: "fixed", dc: 15 });
  const saveFill: BattleFill = {
    kind: "savingThrowOutcome",
    holeId: save.holeId,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "combatant", combatantId: goblinId },
        affectedTargetIds: [goblinId],
        objectIgnitionFacts: [],
      },
      outcomes: [{ targetId: goblinId, succeeded: true, withoutRoll: true }],
    },
  };
  const dice = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [saveFill] }),
    "rolledDice",
  );
  let state = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        saveFill,
        {
          kind: "rolledDice",
          holeId: dice.holeId,
          value: [{ results: [1, 1, 1, 1, 1, 1, 1, 1].map(DieRollResult) }],
        },
      ],
    }),
  ).state;
  state = requireResolved(endTurn({ state, actorId: fighterId })).state;
  state = requireResolved(endTurn({ state, actorId: goblinId })).state;
  const sacred = castsOf(
    battleRuntimeSessionForTest({ state, context: session.context }),
    "sacred_flame",
  )[0];
  if (sacred === undefined) throw new Error("Expected selected Sacred Flame");
  expect(sacred.invocation).toMatchObject({
    tag: "cantrip",
    source: { tag: "classSpellcasting", className: "bard" },
  });
  const sacredSubject = { ...subject, procedureRef: sacred.procedureRef };
  const target = spellTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject: sacredSubject, fills: [] }),
      "targetChoice",
    ),
    "sacred_flame",
    fighterId,
    goblinId,
  );
  const sacredSave = requireHole(
    resolveBattleSubject({ state, subject: sacredSubject, fills: [target] }),
    "savingThrowOutcome",
  );
  expect(sacredSave.dc).toEqual({ kind: "fixed", dc: 15 });
  state = requireResolved(
    resolveBattleSubject({
      state,
      subject: sacredSubject,
      fills: [
        target,
        savingThrowOutcomeFill(sacredSave, [
          { targetId: goblinId, succeeded: true, withoutRoll: true },
        ]),
      ],
    }),
  ).state;
  const caster = state.combatants.get(fighterId);
  expect(
    caster?.origin.kind === "character" &&
      caster.origin.spellcasting?.spellSlots,
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 3, count: 3, expended: 1 },
  ]);
});

test("each class's spell uses that class's ability for its save DC", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("cleric", 1, { cantrips: [spellRecord("sacred_flame")] }),
      casterClass("wizard", 3, { cantrips: [spellRecord("acid_splash")] }),
    ),
  );

  expect(saveDcsOf(session, "sacred_flame")).toEqual([11]);
  expect(saveDcsOf(session, "acid_splash")).toEqual([13]);
  // The character has two spell save DCs, so none without a spell to go by.
  expect(spellSaveDcForCaster(session.state, fighterId)).toBeNull();
});

test("a spell prepared through both classes is offered once for each", () => {
  const spells = { preparedSpells: [spellRecord("charm_person")] };
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("druid", 1, spells),
      casterClass("wizard", 3, spells),
    ),
  );

  expect(
    castsOf(session, "charm_person").map(({ invocation }) => invocation),
  ).toMatchObject([
    {
      tag: "spellSlot",
      source: { tag: "classSpellcasting", className: "druid" },
    },
    {
      tag: "spellSlot",
      source: { tag: "classSpellcasting", className: "wizard" },
    },
  ]);
  expect(saveDcsOf(session, "charm_person")).toEqual([11, 13]);
});

test("a readied spell keeps its class through a saved battle until its release", () => {
  const spells = { preparedSpells: [spellRecord("burning_hands")] };
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("sorcerer", 1, spells),
      casterClass("wizard", 3, spells),
    ),
  );
  const wizardCast = castsOf(session, "burning_hands").find(
    ({ invocation }) =>
      invocation.tag === "spellSlot" &&
      invocation.source.tag === "classSpellcasting" &&
      invocation.source.className === "wizard",
  );
  if (wizardCast === undefined) throw new Error("Expected the Wizard's cast.");
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: fighterId,
      procedureRef: wizardCast.procedureRef,
      trigger: "attackHit",
    }),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      Result.getOrThrow(
        retainBattleRuntimeContinuation(
          battleRuntimeSessionForTest({
            state: readied.state,
            context: session.context,
          }),
          null,
        ),
      ),
    ),
  ).session;
  const { state } = requireResolved(
    endTurn({ state: restored.state, actorId: fighterId }),
  );
  const release = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "releaseReadiedSpell",
    readiedSpellCasterId: fighterId,
    procedureRef: wizardCast.procedureRef,
  } as const;

  const save = requireHole(
    resolveBattleSubject({ state, subject: release, fills: [] }),
    "savingThrowOutcome",
  );
  expect(save).toMatchObject({
    dc: { kind: "fixed", dc: 13 },
    sourceProcedureRef: wizardCast.procedureRef,
  });
  expect(spellSaveDcForCaster(state, fighterId, wizardCast.procedureRef)).toBe(
    13,
  );
  const caster = state.combatants.get(fighterId);
  expect(
    caster?.origin.kind === "character" &&
      caster.origin.spellcasting?.spellSlots,
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 },
  ]);
});

const favoredEnemyHuntersMark = {
  sourceUnitId: unitLibrary.requireUnit("ranger_favored_enemy").id,
  spell: spellRecord("hunters_mark"),
};

test("a spell a class feature prepares belongs to that feature's class", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("wizard", 3),
      casterClass("ranger", 1),
      { resources: [rangerFavoredEnemyResource()] },
      { featurePreparedSpells: [favoredEnemyHuntersMark] },
    ),
  );

  expect(
    castsOf(session, "hunters_mark").map(({ invocation }) => invocation),
  ).toMatchObject([
    { source: { tag: "classSpellcasting", className: "ranger" } },
    { source: { tag: "classSpellcasting", className: "ranger" } },
  ]);
});

const clericLevels = [
  { className: "wizard", level: classLevel(1) },
  { className: "cleric", level: classLevel(2) },
] as const;
const turnUndead = unitLibrary.requireUnit("cleric_turn_undead");
const turnUndeadSeed = {
  classLevels: clericLevels,
  unitFeatures: [characterBattleFeatureInitForTest(turnUndead, clericLevels)],
  resources: [
    {
      unit: unitLibrary.requireUnit("cleric_channel_divinity"),
      usesRemaining: 2,
    },
  ],
};

test.each([
  {
    feature: "Turn Undead",
    className: "cleric",
    seed: turnUndeadSeed,
    spellcasting: {},
    issue:
      "A class feature's spell save DC requires that class's Spellcasting.",
  },
  {
    feature: "Favored Enemy",
    className: "ranger",
    seed: { resources: [rangerFavoredEnemyResource()] },
    spellcasting: { featurePreparedSpells: [favoredEnemyHuntersMark] },
    issue: "Feature-prepared spells require their class's Spellcasting.",
  },
  {
    feature: "Armor of Shadows",
    className: "warlock",
    seed: {},
    spellcasting: {
      invocationSpellAccesses: [
        {
          tag: "armorOfShadowsMageArmor",
          spell: spellRecord("mage_armor"),
        },
      ],
    },
    issue: "Armor of Shadows and Book of Shadows require Warlock spellcasting.",
  },
  {
    feature: "Book of Shadows",
    className: "warlock",
    seed: {},
    spellcasting: {
      bookOfShadowsSpellAccesses: [
        {
          tag: "bookOfShadows",
          bookPresence: { tag: "onPerson" },
          cantrips: [
            spellRecord("poison_spray"),
            spellRecord("chill_touch"),
            spellRecord("starry_wisp"),
          ],
          ritualSpells: [
            spellRecord("detect_magic"),
            spellRecord("detect_poison_and_disease"),
          ],
          spellcastingFocus: "book_of_shadows",
        },
      ],
    },
    issue: "Armor of Shadows and Book of Shadows require Warlock spellcasting.",
  },
] as const)(
  "$feature is refused when only another class's Spellcasting is listed",
  ({ className, seed, spellcasting, issue }) => {
    const start = (
      listed: Parameters<typeof twoClassCaster>[3] = {},
    ): ReturnType<typeof startBattle> =>
      startBattle(
        twoClassCaster(
          casterClass("wizard", 3),
          casterClass(className, 1),
          seed,
          { ...spellcasting, ...listed },
        ),
      );
    expect(Result.isSuccess(start())).toBe(true);

    const onlyWizard = start({
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: 3,
      },
    });
    expect(
      Result.isFailure(onlyWizard) &&
        battleInitializationIssueMessage(onlyWizard.failure),
    ).toContain(issue);
  },
);

const paladinLevels = [{ className: "paladin", level: classLevel(9) }] as const;
const druidLevels = [{ className: "druid", level: classLevel(3) }] as const;

test.each([
  { feature: "Turn Undead", className: "cleric", seed: turnUndeadSeed },
  {
    feature: "Divine Spark",
    className: "cleric",
    seed: {
      ...turnUndeadSeed,
      unitFeatures: [
        characterBattleFeatureInitForTest(
          unitLibrary.requireUnit("cleric_divine_spark"),
          clericLevels,
        ),
      ],
    },
  },
  {
    feature: "Abjure Foes",
    className: "paladin",
    seed: {
      classLevels: paladinLevels,
      unitFeatures: [
        characterBattleFeatureInitForTest(
          unitLibrary.requireUnit("paladin_abjure_foes"),
          paladinLevels,
        ),
      ],
      resources: [
        {
          unit: unitLibrary.requireUnit("paladin_channel_divinity"),
          usesRemaining: 2,
        },
      ],
    },
  },
  {
    feature: "Land's Aid",
    className: "druid",
    seed: {
      classLevels: druidLevels,
      unitFeatures: [
        characterBattleFeatureInitForTest(
          unitLibrary.requireUnit("druid_lands_aid"),
          druidLevels,
        ),
      ],
      resources: [
        { unit: unitLibrary.requireUnit("druid_wild_shape"), usesRemaining: 2 },
      ],
      druidWildShapeAvailableForms: ["cat", "rat", "spider", "wolf"].map(
        (form) =>
          assertStatBlockForTest(
            statBlockCatalog,
            statBlockId(`stat_block_${form}`),
          ),
      ),
    },
  },
] as const)(
  "$feature is refused without any class's Spellcasting",
  ({ className, seed }) => {
    const issueWith = (
      spellcasting: Pick<
        CharacterBattleSpellcastingInit,
        "spellcastingSource" | "spellSlots"
      >,
    ) => {
      const started = startBattle({
        battleId: battleId("save-dc-without-spellcasting"),
        combatants: [
          characterSeed({
            initiative: 20,
            attack: null,
            ...seed,
            spellcasting: {
              ...wizardSpellcasting({ cantrips: [], preparedSpells: [] }),
              ...spellcasting,
            },
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      return Result.isFailure(started)
        ? battleInitializationIssueMessage(started.failure)
        : null;
    };

    expect(
      issueWith({
        spellcastingSource: {
          tag: "classSpellcasting",
          className,
          abilityModifier: 3,
        },
        spellSlots: [{ spellLevel: 1, count: 2 }],
      }),
    ).toBeNull();
    expect(
      issueWith({
        spellcastingSource: { tag: "spellAccessOnly" },
        spellSlots: [],
      }),
    ).toBe(
      "A class feature's spell save DC requires that class's Spellcasting.",
    );
  },
);

test("Circle Spells belong to the Druid's Spellcasting", () => {
  const circleSpells = unitLibrary.requireUnit(
    "druid_circle_of_the_land_spells",
  );
  const classLevels = [
    { className: "wizard", level: classLevel(1) },
    { className: "druid", level: classLevel(3) },
  ] as const;
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("wizard", 3),
      casterClass("druid", 1),
      {
        classLevels,
        characterUnitRefs: [{ unit: circleSpells, supportProfiles: [] }],
      },
      {
        druidCircleLandSpells: {
          sourceUnitId: circleSpells.id,
          land: "arid",
          spells: ["blur", "burning_hands", "fire_bolt"].map(spellRecord),
        },
      },
    ),
  );

  expect(saveDcsOf(session, "burning_hands")).toEqual([11]);
  for (const spellId of ["burning_hands", "fire_bolt"]) {
    const sources = castsOf(session, spellId).map(
      ({ invocation }) => "source" in invocation && invocation.source,
    );
    expect(sources).toContainEqual({
      tag: "classSpellcasting",
      className: "druid",
    });
    expect(new Set(sources.map((source) => JSON.stringify(source))).size).toBe(
      1,
    );
  }
});

/** Magic Initiate (Wizard) with Charisma +2, whose level 1 spell is Burning Hands. */
function magicInitiateBurningHands() {
  const magicInitiate = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  const wizard = unitLibrary.requireUnit("class_wizard");
  if (
    magicInitiate.kind !== "feat" ||
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation"
  ) {
    throw new Error("Expected the Magic Initiate and Wizard units.");
  }
  const burningHands = spellRecord("burning_hands");
  return {
    resource: {
      unit: magicInitiate,
      spellAccessFreeCast: { spellId: burningHands.id, count: 1 },
      usesRemaining: 1,
    },
    spellAccess: {
      source: {
        tag: "feat",
        sourceUnit: magicInitiate,
        spellList: {
          className: wizard.className,
          ...classSpellListForSpellcastingClassRecord(wizard),
        },
      },
      spellcastingAbilityModifier: 2,
      cantrips: [spellRecord("acid_splash"), spellRecord("light")],
      levelOneSpell: burningHands,
    },
  } as const;
}

test("a Magic Initiate spell's save DC uses the feat's ability", () => {
  const { resource, spellAccess } = magicInitiateBurningHands();
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("cleric", 1, { cantrips: [spellRecord("sacred_flame")] }),
      casterClass("druid", 3),
      { resources: [resource] },
      { spellAccesses: [spellAccess] },
    ),
  );

  expect(saveDcsOf(session, "sacred_flame")).toEqual([11]);
  expect(saveDcsOf(session, "acid_splash")).toEqual([12]);
  expect(saveDcsOf(session, "burning_hands")).toEqual([12]);
});

/** The save DC of each way to cast the spell without a slot. */
function freeCastSaveDcsOf(session: Session, spellId: string) {
  const procedureRefs = new Set(
    castsOf(session, spellId).flatMap(({ invocation, procedureRef }) =>
      invocation.tag === "spellAccessFreeCast" ? [procedureRef] : [],
    ),
  );
  return [...procedureRefs].map((procedureRef) =>
    spellSaveDcForCaster(session.state, fighterId, procedureRef),
  );
}

test("Magic Initiate's free cast is the feat's, not that of a class that prepares the spell", () => {
  const { resource, spellAccess } = magicInitiateBurningHands();
  const spells = { preparedSpells: [spellRecord("burning_hands")] };
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("sorcerer", 1, spells),
      casterClass("wizard", 3, spells),
      { resources: [resource] },
      { spellAccesses: [spellAccess] },
    ),
  );

  expect(freeCastSaveDcsOf(session, "burning_hands")).toEqual([12]);
  // With a slot, the spell is cast through either class or the feat.
  expect(new Set(saveDcsOf(session, "burning_hands"))).toEqual(
    new Set([11, 12, 13]),
  );
});

test("a class feature's free cast is that of its own class", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("wizard", 3, {
        preparedSpells: [spellRecord("hunters_mark")],
      }),
      casterClass("ranger", 1),
      { resources: [rangerFavoredEnemyResource()] },
      { featurePreparedSpells: [favoredEnemyHuntersMark] },
    ),
  );
  const classesCasting = (tag: "spellSlot" | "spellAccessFreeCast") =>
    castsOf(session, "hunters_mark").flatMap(({ invocation }) =>
      invocation.tag === tag && invocation.source.tag === "classSpellcasting"
        ? [invocation.source.className]
        : [],
    );

  expect(classesCasting("spellAccessFreeCast")).toEqual(["ranger"]);
  expect(classesCasting("spellSlot")).toEqual(["wizard", "ranger"]);
});

test("Turn Undead uses the Cleric's spell save DC", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("wizard", 3),
      casterClass("cleric", 1),
      turnUndeadSeed,
    ),
  );

  expect(
    spellSaveDcForCaster(
      session.state,
      fighterId,
      requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        turnUndead.id,
      ),
    ),
  ).toBe(11);
});

test("Innate Sorcery raises the save DC of Sorcerer spells only", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("sorcerer", 3, {
        cantrips: [spellRecord("acid_splash")],
        preparedSpells: [spellRecord("hideous_laughter")],
      }),
      casterClass("cleric", 1, { cantrips: [spellRecord("sacred_flame")] }),
      { resources: [innateSorceryResource()] },
    ),
  );
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: {
        tag: "unitFeature",
        actorId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "sorcerer_innate_sorcery",
        ),
      },
      fills: [],
    }),
  );

  expect(saveDcsOf(session, "acid_splash", state)).toEqual([14]);
  expect(saveDcsOf(session, "sacred_flame", state)).toEqual([11]);
  const raised = { kind: "fixed", dc: 14 };
  expect(laughterQuestionDcs(session, "sorcerer", state)).toEqual([
    raised,
    raised,
  ]);
});

/**
 * The DCs in the questions a Hideous Laughter through that class asks: the
 * Goblin's save against the casting, then the one at the end of its turn.
 */
function laughterQuestionDcs(
  session: Session,
  className: "bard" | "sorcerer" | "wizard",
  state: BattleState = session.state,
) {
  const spellId = "hideous_laughter";
  const cast = castsOf(session, spellId).find(
    ({ invocation }) =>
      "source" in invocation &&
      invocation.source.tag === "classSpellcasting" &&
      invocation.source.className === className,
  );
  if (cast === undefined) throw new Error(`Expected the ${className}'s cast.`);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state,
      subject: {
        tag: "actionSpell",
        actorId: fighterId,
        procedureRef: cast.procedureRef,
        mode: { tag: "cast" },
      },
      fills,
    });
  const target = spellTargetListFill(
    requireHole(resolve([]), "spellTargetList"),
    fighterId,
    spellId,
    [goblinId],
  );
  const save = requireHole(resolve([target]), "savingThrowOutcome");
  const laughing = requireResolved(
    resolve([
      target,
      savingThrowOutcomeFill(save, [
        { targetId: goblinId, succeeded: false, withoutRoll: true },
      ]),
    ]),
  ).state;
  const goblinTurn = requireResolved(
    endTurn({ state: laughing, actorId: fighterId }),
  ).state;
  const repeatSave = requireHole(
    endTurn({ state: goblinTurn, actorId: goblinId }),
    "savingThrowOutcome",
  );
  return [save.dc, repeatSave.dc];
}

test.each([
  { className: "bard", dc: 11 },
  { className: "wizard", dc: 13 },
] as const)(
  "a save against the $className's spell asks for DC $dc, also when it repeats",
  ({ className, dc }) => {
    const spells = { preparedSpells: [spellRecord("hideous_laughter")] };
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("bard", 1, spells),
        casterClass("wizard", 3, spells),
      ),
    );

    expect(laughterQuestionDcs(session, className)).toEqual([
      { kind: "fixed", dc },
      { kind: "fixed", dc },
    ]);
  },
);

test("a class can't give spells twice", () => {
  const started = startBattle(
    twoClassCaster(casterClass("wizard", 3), casterClass("wizard", 1), {
      classLevels: [{ className: "wizard", level: classLevel(1) }],
    }),
  );

  expect(
    Result.isFailure(started) &&
      battleInitializationIssueMessage(started.failure),
  ).toContain("Battle spellcasting source classes must be distinct.");
});

test("Divine Spark's save DC is the Cleric's beside a Wizard's", () => {
  const divineSpark = unitLibrary.requireUnit("cleric_divine_spark");
  const session = startBattleSessionRight(
    twoClassCaster(casterClass("cleric", 1), casterClass("wizard", 3), {
      ...turnUndeadSeed,
      unitFeatures: [
        characterBattleFeatureInitForTest(divineSpark, clericLevels),
      ],
    }),
  );

  expect(
    spellSaveDcForCaster(
      session.state,
      fighterId,
      requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        divineSpark.id,
      ),
    ),
  ).toBe(11);
});
