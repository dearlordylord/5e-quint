// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-divine-sense
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-1258-PALADIN-DIVINE-SENSE paladin_divine_sense
// RAW: .references/srd-5.2.1/classes.md:5676, Divine Sense: "As a Bonus Action,
// you can open your awareness to detect Celestials, Fiends, and Undead. For the
// next 10 minutes or until you have the Incapacitated condition, you know the
// location of any creature of those types within 60 feet of yourself, and you
// know its creature type."
import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleCreatureState,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  applyCondition,
  EMPTY_CONDITION_STATE,
  type ConditionState,
} from "@dnd/shared-algebras/conditions-algebra";
import { ELAPSED_TIME_TICKS_PER_MINUTE } from "@dnd/shared/elapsed-time";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Hp, resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { testBattleCreatureStateWithConditions } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHoleFromList,
  runtimeResolutionHole,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("combatant:divine-sense-paladin");
const couatlId = combatantId("combatant:divine-sense-couatl");
const lemureId = combatantId("combatant:divine-sense-lemure");
const zombieId = combatantId("combatant:divine-sense-zombie");
const goblinId = combatantId("combatant:divine-sense-goblin");
const channelDivinity = unitId("paladin_channel_divinity");

function paladinSheet() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:divine-sense-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), 3),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "class_subclass_choice") {
        return [creationChoiceOptionId("subclass_paladin_oath_of_devotion")];
      }
      if (
        source.choiceKey === "class_equipment_choice" ||
        source.choiceKey === "background_equipment_choice"
      ) {
        return [creationChoiceOptionId("option_b")];
      }
      if (source.choiceKey === "equipment_purchase") {
        return [creationChoiceOptionId("weapon_longsword")];
      }
      return undefined;
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(`Paladin creation: ${result.tag}`);
  }
  return characterSheet({
    characterIdText: "character:divine-sense-paladin",
    combatantId: paladinId,
    build: result.build,
    initiative: 20,
  });
}

const monster = (id: typeof paladinId, block: string, initiative: number) =>
  monsterBattleInput(id, initiative, srdStatBlock(statBlockId(block)));

function battle(
  paladin = paladinSheet(),
  name = "battle:divine-sense",
): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: name,
    characters: [paladin],
    monsters: [
      monster(couatlId, "stat_block_couatl", 15),
      monster(lemureId, "stat_block_lemure", 14),
      monster(zombieId, "stat_block_zombie", 13),
      monster(goblinId, "stat_block_goblin_warrior", 12),
    ],
  });
}

const divineSense = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).find(
    (act) => battleActUnitPresentation(act)?.unitId === "paladin_divine_sense",
  );

function sense(session: BattleRuntimeSession) {
  const act = divineSense(session);
  if (act === undefined) throw new Error("Expected Divine Sense.");
  const result = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (result.tag !== "resolved") {
    throw new Error(`Divine Sense: ${JSON.stringify(result)}`);
  }
  return result;
}

function channelDivinityUses(session: BattleRuntimeSession) {
  const owner = session.context.characters
    .get(paladinId)
    ?.resourceOwnership.find(({ unit }) => unit.id === channelDivinity);
  return characterResources(
    requireCharacterCombatant(session.state, paladinId),
  ).find(({ resourcePoolRef }) => resourcePoolRef === owner?.resourcePoolRef)
    ?.usesRemaining;
}

const divineSenseEffects = (session: BattleRuntimeSession) =>
  requireCharacterCombatant(session.state, paladinId).activeEffects.filter(
    ({ kind }) => kind === "paladinDivineSense",
  );

function withCreature(
  session: BattleRuntimeSession,
  id: typeof paladinId,
  change: (creature: BattleCreatureState) => BattleCreatureState,
): BattleRuntimeSession {
  const creature = session.state.combatants.get(id);
  if (creature === undefined) throw new Error(`Expected ${id}.`);
  return battleRuntimeSessionForTest({
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(id, change(creature)),
    },
    context: session.context,
  });
}

const withConditions = (
  session: BattleRuntimeSession,
  id: typeof paladinId,
  conditions: ConditionState,
) =>
  withCreature(session, id, (creature) =>
    testBattleCreatureStateWithConditions(creature, conditions),
  );

function endTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected End Turn.");
  const result = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (result.tag !== "resolved") throw new Error(`End turn: ${result.tag}`);
  return result.session;
}

describe("Divine Sense", () => {
  test("a Paladin 3 spends a Bonus Action and a Channel Divinity use to sense Celestials, Fiends and Undead", () => {
    const session = battle();
    const act = divineSense(session);
    expect(act).toMatchObject({
      label: "Divine Sense",
      subject: { tag: "unitFeature", actorId: paladinId },
    });
    expect(channelDivinityUses(session)).toBe(2);

    const sensed = sense(session);
    expect(sensed.divineSense).toEqual({
      radiusFeet: 60,
      creatures: [
        { combatantId: couatlId, creatureType: "celestial" },
        { combatantId: lemureId, creatureType: "fiend" },
        { combatantId: zombieId, creatureType: "undead" },
      ],
    });
    expect(channelDivinityUses(sensed.session)).toBe(1);
    expect(sensed.session.state.currentTurnResources).toMatchObject({
      currentHasBonusAction: false,
    });
    // The Bonus Action is spent, so it can't be used again this turn.
    expect(divineSense(sensed.session)).toBeUndefined();
    expect(divineSenseEffects(sensed.session)).toMatchObject([
      {
        expiresAt: {
          kind: "duration",
          durationTicks: 10 * ELAPSED_TIME_TICKS_PER_MINUTE,
        },
      },
    ]);
  });

  test("a battle with none of the three types senses no creature", () => {
    const sensed = sense(
      battleSessionFromSheets({
        battleIdText: "battle:divine-sense-humanoids",
        characters: [paladinSheet()],
        monsters: [monster(goblinId, "stat_block_goblin_warrior", 12)],
      }),
    );
    expect(sensed.divineSense).toEqual({ radiusFeet: 60, creatures: [] });
  });

  test("a dead Undead isn't sensed, and an Invisible Fiend still is", () => {
    const dead = withCreature(battle(), zombieId, (zombie) => ({
      ...testBattleCreatureStateWithConditions(
        zombie,
        zombie.standaloneConditions,
      ),
      hp: Hp(0),
    }));
    const sensed = sense(
      withConditions(
        dead,
        lemureId,
        applyCondition(EMPTY_CONDITION_STATE, "invisible"),
      ),
    );
    expect(sensed.divineSense?.creatures).toEqual([
      { combatantId: couatlId, creatureType: "celestial" },
      { combatantId: lemureId, creatureType: "fiend" },
    ]);
  });

  test("a creature on another plane isn't sensed", () => {
    const banished = withCreature(battle(), lemureId, (lemure) => ({
      ...lemure,
      onAnotherPlane: true,
    }));
    expect(sense(banished).divineSense?.creatures).toEqual([
      { combatantId: couatlId, creatureType: "celestial" },
      { combatantId: zombieId, creatureType: "undead" },
    ]);
  });

  test("using it again a round later spends a use and starts the 10 minutes over", () => {
    const tenMinutes = 10 * ELAPSED_TIME_TICKS_PER_MINUTE;
    const timeLeft = (session: BattleRuntimeSession) =>
      divineSenseEffects(session).map(({ expiresAt }) => expiresAt);
    let session = sense(battle()).session;
    for (let turn = 0; turn < 5; turn += 1) session = endTurn(session);
    expect(timeLeft(session)).toEqual([
      { kind: "duration", durationTicks: tenMinutes - 1 },
    ]);
    const again = sense(session).session;
    expect(channelDivinityUses(again)).toBe(0);
    expect(timeLeft(again)).toEqual([
      { kind: "duration", durationTicks: tenMinutes },
    ]);
  });

  test("it isn't offered without a Channel Divinity use", () => {
    const paladin = paladinSheet();
    const spent = {
      combatantId: paladin.combatantId,
      initiative: paladin.initiative,
      sheet: {
        ...paladin.sheet,
        resourceExpenditures: [
          {
            tag: "useCountResource" as const,
            unitId: channelDivinity,
            expended: resourceCount(2),
          },
        ],
      },
    };
    const session = battle(spent, "battle:divine-sense-spent");
    expect(channelDivinityUses(session)).toBe(0);
    expect(divineSense(session)).toBeUndefined();
  });

  test("it ends when the Paladin has the Incapacitated condition", () => {
    const sensed = sense(battle()).session;
    const incapacitated = withConditions(
      sensed,
      paladinId,
      applyCondition(EMPTY_CONDITION_STATE, "incapacitated"),
    );
    expect(
      snapshotBattle(incapacitated.state)
        .combatants.find(({ combatantId: id }) => id === paladinId)
        ?.activeEffectOccurrences.map(
          ({ activeEffectKind }) => activeEffectKind,
        ),
    ).not.toContain("paladinDivineSense");
    const afterTurn = endTurn(incapacitated);
    // The condition ending doesn't bring the effect back.
    const recovered = withConditions(
      afterTurn,
      paladinId,
      EMPTY_CONDITION_STATE,
    );
    expect(divineSenseEffects(recovered)).toEqual([]);
  });

  test("knowing where an Invisible Fiend is isn't seeing it: attack rolls against it keep Disadvantage", () => {
    const sensed = sense(battle()).session;
    const invisible = withConditions(
      sensed,
      lemureId,
      applyCondition(EMPTY_CONDITION_STATE, "invisible"),
    );
    const subject = attackSubject(invisible, paladinId, "Longsword");
    const target = runtimeResolutionHole(
      resolveBattleRuntimeSubject({ session: invisible, subject, fills: [] }),
      "targetChoice",
    );
    const rolled = resolveBattleRuntimeSubject({
      session: invisible,
      subject,
      fills: [attackTargetFill(target, paladinId, lemureId, "Longsword")],
    });
    if (
      rolled.tag !== "needsHoles" ||
      rolled.envelope.frontier.kind !== "holes"
    ) {
      throw new Error(`Longsword: ${rolled.tag}`);
    }
    expect(
      requireHoleFromList(rolled.envelope.frontier.holes, "attackRoll")
        .rollMode,
    ).toBe("disadvantage");
  });
});
