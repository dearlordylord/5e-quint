import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  snapshotBattle,
  spellSaveDcForCaster,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { currentArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  openedPlay,
  playedThrough,
} from "../../battle-runtime/src/battle-play.test-support.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { created } from "../../character-creation-runtime/src/new-class-level-gain.test-support.ts";
import { mixedClassBuild } from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
import { characterSheetBattleInit } from "./index.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  requireSuccess,
  srdStatBlock,
  statBlockCatalog,
  unitLibrary,
  type FixtureBuild,
} from "./sdk-integration.test-support.ts";

const heroId = combatantId("mixed-class:hero");
const skeletonId = combatantId("skeleton:target");

const sheetOf = (build: FixtureBuild) =>
  characterSheet({
    characterIdText: "character:mixed-class",
    combatantId: heroId,
    initiative: 20,
    build,
  });

const battleWith = (build: FixtureBuild) =>
  battleSessionFromSheets({
    battleIdText: "battle:mixed-class",
    characters: [sheetOf(build)],
    monsters: [
      monsterBattleInput(
        skeletonId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });

/** The class feature's procedure that a battle binds for the hero. */
function featureProcedureRef(session: BattleRuntimeSession, feature: string) {
  const ref = session.context.characters
    .get(heroId)
    ?.unitProcedureOwnership.find(
      (entry) => entry.unitId === feature,
    )?.procedureRef;
  if (ref === undefined) throw new Error(`Expected ${feature}.`);
  return ref;
}

const featureAct = (session: BattleRuntimeSession, feature: string) => {
  const procedureRef = featureProcedureRef(session, feature);
  return discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
};

const spellActs = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).filter(
    (act) => battleActSpellPresentation(act) !== undefined,
  );

type Act = ReturnType<typeof discoverBattleActs>[number];

/** Takes the act, answering what the battle asks, and gives the battle after it. */
const after = (
  session: BattleRuntimeSession,
  act: Act | undefined,
  answer: Parameters<typeof playedThrough>[2] = ({ kind }) => {
    throw new Error(`Expected no question, got ${kind}.`);
  },
): BattleRuntimeSession => {
  if (act === undefined) throw new Error("The battle doesn't offer the act.");
  return playedThrough(openedPlay(session), act, answer).session;
};

/** Attacks the skeleton with an Unarmed Strike and misses. */
function missSkeleton(session: BattleRuntimeSession) {
  const attackName = "Unarmed Strike";
  const act = discoverBattleActs(session).find(
    ({ presentation, subject: { tag, ...details } }) =>
      tag === "action" &&
      presentation.kind === "attack" &&
      presentation.name === attackName &&
      !("weaponChange" in details),
  );
  return after(session, act, (hole) => {
    if (hole.kind === "targetChoice")
      return attackTargetFill(hole, heroId, skeletonId, attackName);
    if (hole.kind === "attackRoll")
      return attackRollFill(hole, { total: 1, naturalD20: 1 });
    throw new Error(`Expected a target or an attack roll, got ${hole.kind}.`);
  });
}

// SRD 5.2.1 character-creation.md "Multiclassing", "Class Features".
describe("a mixed-class character in battle", () => {
  test("a Fighter 5 / Paladin 5 makes two attacks, not three", () => {
    const session = battleWith(
      mixedClassBuild([
        ["fighter", 5],
        ["paladin", 5],
      ]),
    );
    const extraAttacks = ({ state }: BattleRuntimeSession) =>
      snapshotBattle(state).turn.actionResources;

    const first = missSkeleton(session);
    expect(extraAttacks(first)).toEqual([
      expect.objectContaining({
        source: "classFeatureExtraAttack",
        sourceOwnerId: heroId,
      }),
    ]);
    expect(extraAttacks(missSkeleton(first))).toEqual([]);
  });

  test("a Barbarian / Cleric's Rage ends Concentration and stops casting", () => {
    const session = battleWith(created(["barbarian", "cleric"]));
    const bless = spellActs(session).find(
      (act) => battleActSpellPresentation(act)?.invocation.spellId === "bless",
    );
    const blessed = after(session, bless, (hole) => {
      if (hole.kind !== "spellTargetList")
        throw new Error(`Expected Bless's targets, got ${hole.kind}.`);
      return spellTargetListFill(hole, heroId, "bless", [heroId]);
    });
    expect(
      requireCharacterCombatant(blessed.state, heroId).concentration,
    ).not.toBeNull();

    const raging = after(blessed, featureAct(blessed, "barbarian_rage"));
    expect(
      requireCharacterCombatant(raging.state, heroId).concentration,
    ).toBeNull();
    expect(spellActs(raging)).toEqual([]);
  });

  test("a Bard / Cleric's Turn Undead uses the Cleric's save DC", () => {
    const build = mixedClassBuild([
      ["bard", 2],
      ["cleric", 2],
    ]);
    const session = battleWith(build);
    const { cha, wis } = build.abilityScores;

    expect(cha).not.toBe(wis);
    expect(
      spellSaveDcForCaster(
        session.state,
        heroId,
        featureProcedureRef(session, "cleric_turn_undead"),
      ),
    ).toBe(8 + 2 + Math.floor((Number(wis) - 10) / 2));
  });
});

// SRD 5.2.1 character-creation.md "Multiclassing", "Armor Class": "If you have
// multiple ways to calculate your Armor Class, you can benefit from only one at
// a time."
describe("a mixed-class character's Armor Class formula", () => {
  const BARBARIAN = "barbarian_unarmored_defense";
  const MONK = "monk_unarmored_defense";
  const DRACONIC = "sorcerer_draconic_resilience";
  type Choices = NonNullable<
    Parameters<typeof characterSheetBattleInit>[0]["armorClassBaseChoices"]
  >;
  const classFeature = (id: string) =>
    ({ kind: "class_feature", unitId: unitId(id) }) as const;

  function battleInit(build: FixtureBuild, choices?: Choices) {
    const { sheet, combatantId: id, initiative } = sheetOf(build);
    return Result.map(
      characterSheetBattleInit({
        sheet,
        combatantId: id,
        displayName: "Mixed class",
        initiative: initiativeScore(initiative),
        ammunitionStocks: [],
        unitLibrary,
        statBlockCatalog,
        ...(choices === undefined ? {} : { armorClassBaseChoices: choices }),
      }),
      ({ creatureInit }) => currentArmorClass(creatureInit.armorClass),
    );
  }
  const refusal = (shield: "with" | "without", ...features: string[]) => ({
    failure: {
      message: `Multiple class-feature Armor Class base formulas are available ${shield} a Shield; choose one of: default_unarmored, ${features.join(", ")}.`,
    },
  });
  const bonus = (score: number) => Math.floor((score - 10) / 2);

  test("a Barbarian / Monk picks one", () => {
    const build = created(["barbarian", "monk"]);
    const { dex, con, wis } = build.abilityScores;

    expect(battleInit(build)).toMatchObject(
      refusal("without", BARBARIAN, MONK),
    );
    // Only the Barbarian's formula allows a Shield, so one choice is enough.
    const pick = (feature: string) =>
      requireSuccess(
        battleInit(build, {
          kind: "currentEquipment",
          choice: classFeature(feature),
        }),
      );
    expect(pick(BARBARIAN)).toBe(10 + bonus(dex) + bonus(con));
    expect(pick(MONK)).toBe(10 + bonus(dex) + bonus(wis));
  });

  test("a Barbarian / Draconic Sorcerer picks one with and one without a Shield", () => {
    const build = created(["barbarian", "sorcerer", "sorcerer", "sorcerer"]);
    const { dex, con, cha } = build.abilityScores;

    expect(battleInit(build)).toMatchObject(
      refusal("without", BARBARIAN, DRACONIC),
    );
    expect(
      battleInit(build, {
        kind: "currentEquipment",
        choice: classFeature(DRACONIC),
      }),
    ).toMatchObject(refusal("with", BARBARIAN, DRACONIC));
    const pick = (unshielded: string) =>
      requireSuccess(
        battleInit(build, {
          kind: "byShieldUse",
          shielded: classFeature(BARBARIAN),
          unshielded: classFeature(unshielded),
        }),
      );
    expect(pick(BARBARIAN)).toBe(10 + bonus(dex) + bonus(con));
    expect(pick(DRACONIC)).toBe(10 + bonus(dex) + bonus(cha));
  });
});
