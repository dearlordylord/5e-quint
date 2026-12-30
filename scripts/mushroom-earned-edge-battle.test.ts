import {
  battleActSpellPresentation,
  battleId,
  characterId,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  startBattle,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleSubject,
} from "../packages/battle-runtime/src/index.ts";
import { battleCreatureInitFromCharacterBuild } from "../packages/character-battle-runtime/src/battle-creature-init.ts";
import {
  attackDamageUsesDecided,
  attackRollFill,
  attackTargetFill,
  equipmentItemIdForTest,
  monsterBattleInput,
  ordinaryAttackDamageFills,
  requireCombatant,
  requireHole,
  requireHoleFromList,
  requireSuccess,
  savingThrowOutcomeFill,
  srdStatBlock,
} from "../packages/character-battle-runtime/src/sdk-integration.test-support.ts";
import { classLevelPathCreationPreferences } from "../packages/character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  characterBuildFeatureUnitIds,
  finalizeCharacterDraft,
} from "../packages/character-creation-runtime/src/finalization.ts";
import type { CharacterBuild } from "../packages/character-creation-runtime/src/index.ts";
import { FIENDISH_LEGACY_CHOICE_KEY } from "../packages/character-creation-runtime/src/phase1-manifest.ts";
import { rogueLevelPathScenario } from "../packages/character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "../packages/character-creation-runtime/src/support-gates.ts";
import {
  completeCreationDraftWithFill,
  manifestFixtureOptionIds,
  supportedFillForHole,
} from "../packages/character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { creationChoiceOptionId } from "../packages/character-creation-runtime/src/types.ts";
import {
  characterClassLevel,
  statBlockId,
  unitId,
  type UnitId,
} from "../packages/shared/src/game-facts.ts";
import { hasCondition } from "../packages/shared-algebras/src/conditions-algebra.ts";
import { movementFeet, PositiveInteger } from "../packages/shared/src/types.ts";
import srdPublication from "../packages/surface/publication/srd-surface.json";
import reefPublication from "../packages/surface/fixtures/hit-dice-relation.surface.json";
import { installSrdSurface } from "../packages/surface/src/surface/catalog-install.ts";
import {
  buildUnitCatalog,
  installedUnitFactsView,
  srdUnitCollection,
  type UnitCatalog,
} from "../packages/surface/src/surface/unit-catalog.ts";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  admitCollectionUnit,
  canonicalAdmission,
  clone,
  collection,
  edge,
  followup,
  reef,
  rogue,
} from "./mushroom-static-installation.test-support.ts";

const sneakAttack = unitId("rogue_sneak_attack");
const me = combatantId("combatant:reef-rogue");
const ally = combatantId("combatant:ally");
const foe = combatantId("combatant:foe");
// What the foe has left: an Ogre starts at 68 Hit Points.
const OGRE_HP = 68;

// The default Creation profile refuses the Reef class. Only this test's
// profile opens it.
const fixtureSupportProfile = {
  ...CHARACTER_CREATION_SUPPORT_PROFILE,
  progressionCapabilities: {
    classLevelFrontiers: [
      ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities
        .classLevelFrontiers,
      { classUnitId: reef, throughClassLevel: characterClassLevel(5) },
    ],
  },
};

/** Every installed Unit's facts: the SRD's and the collection's, uncited. */
function installedFacts(
  mushroom: ReturnType<typeof collection> = collectionWithClone(),
): UnitCatalog {
  const installation = installSrdSurface({
    raw: srdPublication,
    mechanicsAdmission: canonicalAdmission,
    mushroom,
    admitCollectionUnit,
  });
  if (installation.tag === "rejected")
    throw new Error(JSON.stringify(installation.issues));
  return installedUnitFactsView(installation.catalog.unitCatalog);
}

/** Edge, its Follow-up, the class, and a copy of Edge that no class grants. */
function collectionWithClone() {
  const record = reefPublication.unitCollection.units.find(
    ({ id }) => id === edge,
  );
  return collection("original", [
    { ...record, id: clone, name: "Synthetic Unearned Reef Edge" },
  ]);
}

function createdRogue(input: {
  readonly classUnitId: UnitId;
  readonly level: 1 | 5;
  readonly unitLibrary: UnitCatalog;
  readonly speciesUnitId?: UnitId;
}): CharacterBuild {
  const { classUnitId, unitLibrary } = input;
  const scenario = {
    ...rogueLevelPathScenario,
    classUnitId,
    levels: {
      ...rogueLevelPathScenario.levels,
      8: {
        choices: rogueLevelPathScenario.levels[8].choices.map((choice) =>
          choice.unitId === rogue ? { ...choice, unitId: classUnitId } : choice,
        ),
      },
    },
  };
  const draft = completeCreationDraftWithFill({
    draftId: `draft:${classUnitId}-${input.level}`,
    unitLibrary,
    supportProfile: fixtureSupportProfile,
    fillForHole: (hole) =>
      supportedFillForHole({
        hole,
        classPath: [
          classUnitId,
          ...Array.from({ length: input.level - 1 }, () => classUnitId),
        ],
        preferredOptionIdsBySource: classLevelPathCreationPreferences(
          scenario,
          8,
        ),
        standardArrayAssignment: scenario.standardArrayAssignment,
        ...(input.speciesUnitId === undefined
          ? {}
          : { speciesOptionId: creationChoiceOptionId(input.speciesUnitId) }),
        fixtureOptionIds: (source) =>
          source.choiceKey === FIENDISH_LEGACY_CHOICE_KEY
            ? [creationChoiceOptionId("chthonic")]
            : manifestFixtureOptionIds(source),
      }),
  });
  const result = finalizeCharacterDraft({
    draft,
    unitLibrary,
    supportProfile: fixtureSupportProfile,
  });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  return result.build;
}

/** The same character with a Shortsword in the other hand. */
function withOffHandShortsword(build: CharacterBuild): CharacterBuild {
  const shortsword = equipmentItemIdForTest("off", "weapon_shortsword");
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          kind: "catalogItem",
          itemId: shortsword,
          quantity: PositiveInteger(1),
        },
      ],
      loadout: {
        ...build.equipment.loadout,
        offHandWeapon: { itemId: shortsword },
      },
    },
  };
}

/** The same character holding a Quarterstaff, which isn't a Finesse weapon. */
function withQuarterstaff(build: CharacterBuild): CharacterBuild {
  const quarterstaff = equipmentItemIdForTest("main", "weapon_quarterstaff");
  return {
    ...build,
    equipment: {
      ...build.equipment,
      owned: [
        ...build.equipment.owned,
        {
          kind: "catalogItem",
          itemId: quarterstaff,
          quantity: PositiveInteger(1),
        },
      ],
      loadout: { weapon: { itemId: quarterstaff, grip: "one_handed" } },
    },
  };
}

function creatureInit(build: CharacterBuild, unitLibrary: UnitCatalog) {
  return battleCreatureInitFromCharacterBuild({
    build,
    unitLibrary,
    combatantId: me,
    characterId: characterId("character:reef-rogue"),
    displayName: "Reef Rogue",
    initiative: initiativeScore(20),
    resourceExpenditures: [],
    ammunitionStocks: [],
  });
}

function started(build: CharacterBuild, unitLibrary: UnitCatalog) {
  return startBattle({
    battleId: battleId("battle:reef-rogue"),
    combatants: [
      requireSuccess(creatureInit(build, unitLibrary)),
      monsterBattleInput(
        ally,
        15,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
      monsterBattleInput(foe, 10, srdStatBlock(statBlockId("stat_block_ogre"))),
    ],
  });
}

function settled(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): BattleRuntimeSession {
  const result = resolveBattleRuntimeSubject({ session, subject, fills });
  if (result.tag !== "resolved")
    throw new Error(`Expected a resolved subject: ${JSON.stringify(result)}`);
  return result.session;
}

/** Ends every creature's turn once, so the Rogue acts again. */
function aRoundLater(session: BattleRuntimeSession): BattleRuntimeSession {
  return [me, ally, foe].reduce(
    (next, actorId) =>
      settled(next, { tag: "runtimeCommand", command: "endTurn", actorId }, []),
    session,
  );
}

function savedAndRestored(session: BattleRuntimeSession): BattleRuntimeSession {
  const saved = requireSuccess(retainBattleRuntimeContinuation(session, null));
  return requireSuccess(
    restoreBattleRuntimeContinuation(structuredClone(saved)),
  ).session;
}

const foeHp = (session: BattleRuntimeSession) =>
  Number(requireCombatant(session.state, foe).hp);

const isProne = (session: BattleRuntimeSession) =>
  hasCondition(
    combatantConditions(session.state, requireCombatant(session.state, foe)),
    "prone",
  );

function strike(
  session: BattleRuntimeSession,
  input: {
    readonly weapon?: "Dagger" | "Shortsword" | "Quarterstaff";
    readonly weaponDie?: number;
    readonly allyBesideFoe: boolean;
    readonly rollMode?: "advantage" | "disadvantage" | "normal";
    readonly attackTotal?: number;
    /** The Unit whose extra damage the attacker takes when the hit offers it. */
    readonly take?: UnitId;
    readonly riderDice?: readonly number[];
    readonly trip?: boolean;
  },
) {
  const { state } = session;
  const weapon = input.weapon ?? "Dagger";
  const subjects = discoverBattleActs(session).flatMap(
    ({ subject, presentation }) =>
      "actorId" in subject &&
      subject.actorId === me &&
      !("weaponDelivery" in subject) &&
      presentation.kind === "attack" &&
      presentation.name === weapon
        ? [subject]
        : [],
  );
  const [subject] = subjects;
  if (subject === undefined) throw new Error(`No ${weapon} attack is offered.`);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const aimed = attackTargetFill(
    target,
    me,
    foe,
    weapon,
    input.allyBesideFoe
      ? [
          {
            kind: "attackerAllyWithin5FeetOfTarget",
            attackerId: me,
            targetId: foe,
            allyId: ally,
          },
        ]
      : [],
    movementFeet(5),
  );
  const roll = attackRollFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [aimed] }),
      "attackRoll",
    ),
    {
      total: input.attackTotal ?? 18,
      naturalD20: 13,
      ...(input.rollMode === undefined ? {} : { rollMode: input.rollMode }),
    },
  );
  const rolled = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [aimed, roll],
  });
  if (rolled.tag === "resolved")
    return {
      offered: [],
      dice: undefined,
      options: undefined,
      session: rolled.session,
    };
  const ownerOf = (procedureRef: string) =>
    session.context.characters
      .get(me)
      ?.unitProcedureOwnership.find(
        (owned) => owned.procedureRef === procedureRef,
      )?.unitId;
  const decided = attackDamageUsesDecided({
    state,
    subject,
    prefixFills: [aimed, roll],
    take: ({ useRef }) => ownerOf(useRef) === input.take,
    cunningStrikeOption: ({ options }) => {
      const trip = options.find(({ optionId }) => optionId === "trip");
      return input.trip === true && trip !== undefined
        ? {
            kind: "use",
            option: { procedureRef: trip.procedureRef, optionId: "trip" },
          }
        : { kind: "decline" };
    },
  });
  const fills = ordinaryAttackDamageFills({
    state,
    subject,
    prefixFills: decided.fills,
    damage: decided.damage,
    damageDice: [
      [input.weaponDie ?? 4],
      ...(input.riderDice === undefined ? [] : [input.riderDice]),
    ],
  });
  const damaged = resolveBattleRuntimeSubject({ session, subject, fills });
  const riders =
    "attackDamageRiders" in decided.damage
      ? (decided.damage.attackDamageRiders ?? [])
      : [];
  return {
    offered: decided.uses.map(({ useRef }) => ownerOf(useRef)),
    dice: riders.map(({ damage }) => damage),
    options: decided.cunningStrikeQuestion?.options.map(
      ({ optionId }) => optionId,
    ),
    session:
      damaged.tag === "needsHoles" && damaged.envelope.frontier.kind === "holes"
        ? settled(session, subject, [
            ...fills,
            savingThrowOutcomeFill(
              requireHoleFromList(
                damaged.envelope.frontier.holes,
                "savingThrowOutcome",
              ),
              [{ targetId: foe, succeeded: false, withoutRoll: true }],
            ),
          ])
        : settled(session, subject, fills),
  };
}

test("Creation earns Edge and leaves the installed clone unearned", () => {
  const unitLibrary = installedFacts();
  const build = createdRogue({ classUnitId: reef, level: 1, unitLibrary });
  const features = characterBuildFeatureUnitIds(build, unitLibrary);

  expect(unitLibrary.requireUnit(clone).kind).toBe("class_feature");
  expect(features).toContain(edge);
  expect(features).not.toContain(clone);
});

test("Battle refuses a class its catalog does not hold", () => {
  const unitLibrary = installedFacts();
  const build = createdRogue({ classUnitId: reef, level: 1, unitLibrary });
  const refused = creatureInit(build, srdCatalog());

  if (Result.isSuccess(refused)) throw new Error("Expected a refusal");
  expect(refused.failure).toMatchObject({
    tag: "battleCreatureInitIssue",
    reason: "characterBuildProjection",
    phase: "hitPoints",
    cause: "unknownUnit",
    unitId: reef,
  });
});

function srdCatalog() {
  const built = buildUnitCatalog({ collections: [srdUnitCollection] });
  if (built.tag === "invalid") throw new Error("SRD catalog must build");
  return built.catalog;
}

// The Dagger deals 1d4 + 2 (Dexterity 15); Edge adds 1d6 Piercing.
test("an earned Edge adds 1d6 to a hit exactly when its trigger allows", () => {
  const unitLibrary = installedFacts();
  const build = createdRogue({ classUnitId: reef, level: 1, unitLibrary });
  const session = requireSuccess(started(build, unitLibrary));
  const oneEdgeDie = [{ dice: 1, dieSize: 6, damageType: "piercing" }];

  const besideAlly = strike(session, {
    allyBesideFoe: true,
    take: edge,
    riderDice: [6],
  });
  expect(besideAlly.offered).toContain(edge);
  expect(besideAlly.dice).toEqual(oneEdgeDie);
  expect(foeHp(besideAlly.session)).toBe(OGRE_HP - (4 + 2) - 6);

  const withAdvantage = strike(session, {
    allyBesideFoe: false,
    rollMode: "advantage",
    take: edge,
    riderDice: [6],
  });
  expect(withAdvantage.offered).toContain(edge);
  expect(withAdvantage.dice).toEqual(oneEdgeDie);
  expect(foeHp(withAdvantage.session)).toBe(OGRE_HP - (4 + 2) - 6);

  const alone = strike(session, { allyBesideFoe: false, take: edge });
  expect(alone.offered).not.toContain(edge);
  expect(alone.dice).toEqual([]);
  expect(foeHp(alone.session)).toBe(OGRE_HP - (4 + 2));

  const withDisadvantage = strike(session, {
    allyBesideFoe: true,
    rollMode: "disadvantage",
    take: edge,
  });
  expect(withDisadvantage.offered).not.toContain(edge);
  expect(foeHp(withDisadvantage.session)).toBe(OGRE_HP - (4 + 2));

  // Strength 10 adds nothing to the Quarterstaff's 1d6.
  const withoutFinesse = strike(
    requireSuccess(started(withQuarterstaff(build), unitLibrary)),
    { weapon: "Quarterstaff", allyBesideFoe: true, take: edge },
  );
  expect(withoutFinesse.offered).not.toContain(edge);
  expect(foeHp(withoutFinesse.session)).toBe(OGRE_HP - 4);

  const missed = strike(session, {
    allyBesideFoe: true,
    attackTotal: 10,
    take: edge,
  });
  expect(missed.offered).toEqual([]);
  expect(foeHp(missed.session)).toBe(OGRE_HP);

  for (const { offered } of [besideAlly, withAdvantage, alone])
    expect(offered).not.toContain(clone);
});

test("the unearned clone never reaches the battle", () => {
  const unitLibrary = installedFacts();
  const session = requireSuccess(
    started(
      createdRogue({ classUnitId: reef, level: 1, unitLibrary }),
      unitLibrary,
    ),
  );
  const context = session.context.characters.get(me);

  const owned = context?.unitProcedureOwnership.map(({ unitId }) => unitId);
  expect(owned).toContain(edge);
  expect(owned).not.toContain(clone);
  const presented = context?.unitPresentationSources.map(({ unit }) => unit.id);
  expect(presented).toContain(edge);
  expect(presented).not.toContain(clone);
});

test("Edge works once per turn, and again next turn after a save and restore", () => {
  const unitLibrary = installedFacts();
  const session = requireSuccess(
    started(
      withOffHandShortsword(
        createdRogue({ classUnitId: reef, level: 1, unitLibrary }),
      ),
      unitLibrary,
    ),
  );
  // The extra attack of the Light property adds no ability modifier.
  const second = {
    weapon: "Shortsword",
    weaponDie: 3,
    allyBesideFoe: true,
    take: edge,
  } as const;

  const spent = strike(session, {
    allyBesideFoe: true,
    take: edge,
    riderDice: [6],
  });
  const restored = savedAndRestored(spent.session);
  const again = strike(restored, second);
  expect(again.offered).not.toContain(edge);
  expect(foeHp(again.session)).toBe(OGRE_HP - 12 - 3);

  const unspent = strike(session, { allyBesideFoe: true });
  const later = strike(unspent.session, { ...second, riderDice: [5] });
  expect(later.offered).toContain(edge);
  expect(foeHp(later.session)).toBe(OGRE_HP - 6 - 3 - 5);

  const nextTurn = strike(aRoundLater(savedAndRestored(again.session)), {
    allyBesideFoe: true,
    take: edge,
    riderDice: [2],
  });
  expect(nextTurn.offered).toContain(edge);
  expect(nextTurn.dice).toEqual([
    { dice: 1, dieSize: 6, damageType: "piercing" },
  ]);
  expect(foeHp(nextTurn.session)).toBe(OGRE_HP - 12 - 3 - (4 + 2) - 2);
});

// At level 5 Dexterity is 17, so the Dagger deals 1d4 + 3 and Edge 3d6.
test("Follow-up spends one of Edge's dice at level 5", () => {
  const unitLibrary = installedFacts();
  const build = createdRogue({ classUnitId: reef, level: 5, unitLibrary });
  expect(characterBuildFeatureUnitIds(build, unitLibrary)).toContain(followup);
  const session = requireSuccess(started(build, unitLibrary));

  const whole = strike(session, {
    allyBesideFoe: true,
    take: edge,
    riderDice: [6, 5, 4],
  });
  expect(whole.options).toEqual(["poison", "trip", "withdraw"]);
  expect(whole.dice).toEqual([{ dice: 3, dieSize: 6, damageType: "piercing" }]);
  expect(foeHp(whole.session)).toBe(OGRE_HP - (4 + 3) - 15);

  const tripped = strike(session, {
    allyBesideFoe: true,
    take: edge,
    trip: true,
    riderDice: [6, 5],
  });
  expect(tripped.dice).toEqual([
    { dice: 2, dieSize: 6, damageType: "piercing" },
  ]);
  expect(foeHp(tripped.session)).toBe(OGRE_HP - (4 + 3) - 11);
  expect(isProne(tripped.session)).toBe(true);
  expect(isProne(whole.session)).toBe(false);

  const withoutEdge = strike(session, { allyBesideFoe: true });
  expect(withoutEdge.options).toBeUndefined();
});

test("Battle refuses a Follow-up whose source the character never earned", () => {
  const unitLibrary = installedFacts(collection("unearned"));
  const build = createdRogue({ classUnitId: reef, level: 5, unitLibrary });
  const refused = started(build, unitLibrary);

  if (Result.isSuccess(refused)) throw new Error("Expected a refusal");
  expect(JSON.stringify(refused.failure)).toContain(
    `Cunning Strike source ${clone} must provide admissible Sneak Attack damage dice.`,
  );
});

test("a stock Rogue plays the same from the SRD catalog and beside the collection", () => {
  const played = [srdCatalog(), installedFacts()].map((unitLibrary) => {
    const session = requireSuccess(
      started(
        createdRogue({ classUnitId: rogue, level: 5, unitLibrary }),
        unitLibrary,
      ),
    );
    const hit = strike(session, {
      allyBesideFoe: true,
      take: sneakAttack,
      trip: true,
      riderDice: [6, 5],
    });
    const plain = strike(session, { allyBesideFoe: false });
    return {
      offered: hit.offered,
      dice: hit.dice,
      options: hit.options,
      hp: foeHp(hit.session),
      plainOffered: plain.offered,
      plainHp: foeHp(plain.session),
      owned: session.context.characters
        .get(me)
        ?.unitProcedureOwnership.map(({ unitId }) => unitId),
    };
  });
  const [stock, besideCollection] = played;

  expect(besideCollection).toEqual(stock);
  expect(stock).toMatchObject({
    dice: [{ dice: 2, dieSize: 6, damageType: "piercing" }],
    options: ["poison", "trip", "withdraw"],
    hp: OGRE_HP - (4 + 3) - 11,
    plainHp: OGRE_HP - (4 + 3),
  });
  expect(stock?.offered).toContain(sneakAttack);
  expect(stock?.plainOffered).not.toContain(sneakAttack);
  expect(stock?.owned).not.toContain(edge);
});

test("Battle keeps an uncited species trait as the source of its spells", () => {
  const unitLibrary = installedFacts();
  const session = requireSuccess(
    started(
      createdRogue({
        classUnitId: reef,
        level: 1,
        unitLibrary,
        speciesUnitId: unitId("species_tiefling"),
      }),
      unitLibrary,
    ),
  );

  expect(
    discoverBattleActs(session).map(
      (act) => battleActSpellPresentation(act)?.invocation.spellId,
    ),
  ).toContain("chill_touch");
});
