// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH1229-PALADIN-RADIANT-STRIKES paladin_radiant_strikes
import {
  battleActUnitPresentation,
  battleTablePositionId,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
} from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  attackDamageUsesDecided,
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  monsterBattleInput,
  ordinaryAttackDamageFills,
  requireHoleFromList,
  runtimeResolutionHole,
  savingThrowOutcomeFill,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
  withEmanationAuraMembers,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("combatant:created-paladin");
const ogreId = combatantId("combatant:created-paladin-ogre");
const wizardId = combatantId("combatant:created-paladin-wizard");
const nearAllyId = combatantId("combatant:created-paladin-near-ally");
const farAllyId = combatantId("combatant:created-paladin-far-ally");

function createdPaladin(level: 9 | 10 | 11, initiative: number) {
  return characterSheet({
    characterIdText: "character:created-paladin",
    combatantId: paladinId,
    build: createClassLevelPathBuild(
      paladinLevelPathScenario,
      unitLibrary,
      level,
    ),
    initiative,
  });
}

function channelDivinity(
  sheet: ReturnType<typeof createdPaladin>["sheet"],
): unknown {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" &&
      resource.unitId === unitId("paladin_channel_divinity"),
  );
}

function abjureFoesBattle(paladin: ReturnType<typeof createdPaladin>) {
  return battleSessionFromSheets({
    battleIdText: "battle:created-paladin-abjure-foes",
    characters: [paladin],
    monsters: [
      monsterBattleInput(
        ogreId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

function abjureFoesAct(session: BattleRuntimeSession) {
  return discoverBattleActs(session).find(
    (act) => battleActUnitPresentation(act)?.unitId === "paladin_abjure_foes",
  );
}

function useAbjureFoes(session: BattleRuntimeSession) {
  const act = abjureFoesAct(session);
  if (act === undefined) throw new Error("Expected earned Abjure Foes.");
  const hole = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
  if (
    !("targetSpatialFactRequest" in hole) ||
    hole.targetSpatialFactRequest === undefined
  )
    throw new Error("Expected the visibility and range request.");
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      {
        ...savingThrowOutcomeFill(hole, [
          { targetId: ogreId, succeeded: false, withoutRoll: true },
        ]),
        spatialFacts: [{ ...hole.targetSpatialFactRequest, targetId: ogreId }],
      },
    ],
  });
  if (resolved.tag !== "resolved")
    throw new Error(`Abjure Foes: ${resolved.tag}`);
  return { subject: act.subject, session: resolved.session };
}

function endTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected to end the turn.");
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (resolved.tag !== "resolved") throw new Error(`End turn: ${resolved.tag}`);
  return resolved.session;
}

function frightened(session: BattleRuntimeSession, id: CombatantId) {
  const combatant = session.state.combatants.get(id);
  if (combatant === undefined) throw new Error(`Expected ${id}.`);
  return hasCondition(
    combatantConditions(session.state, combatant),
    "frightened",
  );
}

function settle(
  paladin: ReturnType<typeof createdPaladin>,
  session: BattleRuntimeSession,
) {
  return {
    ...paladin,
    sheet: requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: paladin.sheet,
        battleSession: session,
        combatantId: paladinId,
        unitLibrary,
      }),
    ),
  };
}

test("a created Paladin 9 spends Channel Divinity on Abjure Foes as a Magic action until none is left", () => {
  const paladin = createdPaladin(9, 20);
  expect(channelDivinity(paladin.sheet)).toMatchObject({
    count: 2,
    expended: 0,
  });

  const opening = abjureFoesBattle(paladin);
  expect(opening.state.currentTurnResources.actionResources).toHaveLength(1);
  const first = useAbjureFoes(opening);
  expect(first.session.state.currentTurnResources.actionResources).toEqual([]);
  expect(frightened(first.session, ogreId)).toBe(true);

  const afterFirst = settle(paladin, first.session);
  expect(channelDivinity(afterFirst.sheet)).toMatchObject({
    count: 2,
    expended: 1,
  });

  const last = useAbjureFoes(abjureFoesBattle(afterFirst));
  const nextTurn = endTurn(endTurn(last.session));
  expect(nextTurn.state.currentTurnResources.actionResources).toHaveLength(1);
  expect(abjureFoesAct(nextTurn)).toBeUndefined();
  expect(
    resolveBattleRuntimeSubject({
      session: nextTurn,
      subject: last.subject,
      fills: [],
    }),
  ).toMatchObject({ tag: "invalid" });
  expect(channelDivinity(settle(afterFirst, nextTurn).sheet)).toMatchObject({
    count: 2,
    expended: 2,
  });
});

test("a created Paladin 10's Aura of Courage keeps an ally within 10 feet from being Frightened, not one at 15 feet", () => {
  const ally = (id: CombatantId, initiative: number) =>
    characterSheet({
      characterIdText: id,
      combatantId: id,
      build: levelFiveWizardBuild({ preparedSpells: [] }),
      initiative,
    });
  const session = battleSessionFromSheets({
    battleIdText: "battle:created-paladin-aura-of-courage",
    characters: [
      characterSheet({
        characterIdText: "character:created-paladin-wizard",
        combatantId: wizardId,
        build: levelFiveWizardBuild({ preparedSpells: [unitId("fear")] }),
        initiative: 20,
      }),
      createdPaladin(10, 15),
      ally(nearAllyId, 10),
      ally(farAllyId, 5),
    ],
    monsters: [],
  });
  const aura = snapshotBattle(session.state).emanationAuras.find(
    ({ originId }) => originId === paladinId,
  );
  if (aura === undefined) throw new Error("Expected the Paladin's aura.");
  // The table judges distance: it reports the allies the aura's radius reaches.
  const feetFromPaladin = [
    [nearAllyId, 10],
    [farAllyId, 15],
  ] as const;
  const inAura = withEmanationAuraMembers(
    session,
    paladinId,
    feetFromPaladin
      .filter(([, feet]) => feet <= aura.radiusFeet)
      .map(([id]) => id),
  );

  const fear = spellSlotActForProcedure(
    inAura,
    "fear",
    3,
    "saveGatedCondition",
  );
  const save = areaSavingThrowOutcomeFill(
    requireHoleFromList(fear.initialHoles, "savingThrowOutcome"),
    wizardId,
    [nearAllyId, farAllyId].map((targetId) => ({
      targetId,
      succeeded: false,
      withoutRoll: true,
    })),
  );
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({
      session: inAura,
      subject: fear.subject,
      fills,
    });
  // A failed save also drops held objects, which Aura of Courage leaves alone.
  const dropping = submit([save]);
  if (
    dropping.tag !== "needsHoles" ||
    dropping.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Fear drop positions: ${dropping.tag}`);
  const cast = submit([
    save,
    ...dropping.envelope.frontier.holes.map((hole): BattleFill => {
      if (hole.kind !== "compelledDropPosition")
        throw new Error(`Unexpected Fear hole: ${hole.kind}`);
      return {
        kind: "compelledDropPosition",
        holeId: hole.holeId,
        value: { positionId: battleTablePositionId("fear-drop") },
      };
    }),
  ]);
  if (cast.tag !== "resolved") throw new Error(`Fear: ${cast.tag}`);

  expect(frightened(cast.session, nearAllyId)).toBe(false);
  expect(frightened(cast.session, farAllyId)).toBe(true);
});

function ogreHp(session: BattleRuntimeSession): number {
  const ogre = session.state.combatants.get(ogreId);
  if (ogre === undefined) throw new Error("Expected the Ogre.");
  return ogre.hp;
}

/**
 * One Dagger hit on the Ogre: the extra damage the hit adds, and the
 * battle after the weapon's d4 and each extra die roll a 1.
 */
function daggerHit(session: BattleRuntimeSession) {
  const subject = attackSubject(session, paladinId, "Dagger");
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject, fills });
  const target = attackTargetFill(
    runtimeResolutionHole(resolve([]), "targetChoice"),
    paladinId,
    ogreId,
    "Dagger",
  );
  const roll = attackRollFill(
    runtimeResolutionHole(resolve([target]), "attackRoll"),
    {
      total: 25,
      naturalD20: 15,
    },
  );
  // The Soldier's Savage Attacker is offered too; decline it.
  const { damage, fills } = attackDamageUsesDecided({
    state: session.state,
    subject,
    prefixFills: [target, roll],
  });
  const riders =
    "attackDamageRiders" in damage ? (damage.attackDamageRiders ?? []) : [];
  const dealt = resolve(
    ordinaryAttackDamageFills({
      state: session.state,
      subject,
      prefixFills: fills,
      damage,
      damageDice: [[1], ...riders.map(() => [1])],
    }),
  );
  if (dealt.tag !== "resolved") throw new Error(`Dagger: ${dealt.tag}`);
  const after = dealt.session;
  return {
    riders: riders.map(({ optional, damage: extra }) => ({
      optional,
      ...extra,
    })),
    damageDealt: ogreHp(session) - ogreHp(after),
    session: after,
  };
}

test("a created Paladin 11 adds 1d8 Radiant to both Dagger hits of its Attack action, and a Paladin 10 adds none", () => {
  const radiant = [
    { optional: false, dice: 1, dieSize: 8, damageType: "radiant" },
  ];
  const ten = daggerHit(abjureFoesBattle(createdPaladin(10, 20)));
  expect(ten.riders).toEqual([]);

  const eleven = daggerHit(abjureFoesBattle(createdPaladin(11, 20)));
  expect(eleven.riders).toEqual(radiant);
  expect(eleven.damageDealt).toBe(ten.damageDealt + 1);
  // Extra Attack: the Attack action's second hit deals it again.
  const second = daggerHit(eleven.session);
  expect(second.riders).toEqual(radiant);
  expect(second.damageDealt).toBe(eleven.damageDealt);
});

test("a created Paladin 11 has three Channel Divinity uses: a Short Rest regains one, a Long Rest all", () => {
  const paladin = createdPaladin(11, 20);
  expect(channelDivinity(paladin.sheet)).toMatchObject({
    count: 3,
    expended: 0,
  });
  let spent = paladin;
  for (const expended of [1, 2, 3]) {
    spent = settle(spent, useAbjureFoes(abjureFoesBattle(spent)).session);
    expect(channelDivinity(spent.sheet)).toMatchObject({
      count: 3,
      expended,
    });
  }
  expect(abjureFoesAct(abjureFoesBattle(spent))).toBeUndefined();

  const shortRest = requireResultSuccess(
    startShortRest({ sheet: spent.sheet }),
  );
  const afterShortRest = requireResultSuccess(
    completeShortRest({
      completion: requireResultSuccess(
        finishShortRest({
          rest: shortRest,
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(channelDivinity(afterShortRest)).toMatchObject({
    count: 3,
    expended: 2,
  });
  const longRest = requireResultSuccess(
    startLongRest({ sheet: spent.sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const afterLongRest = requireResultSuccess(
    completeLongRest({
      completion: requireResultSuccess(
        finishLongRest({
          rest: longRest,
          restedTicks: longRest.requiredRestTicks,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(channelDivinity(afterLongRest)).toMatchObject({
    count: 3,
    expended: 0,
  });
});
