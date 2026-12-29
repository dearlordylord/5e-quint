// Damage from a fall: the table reports the fall and what it deals, and the
// creature takes it when it lands.
import { describe, expect, test } from "vitest";
import { Hp, damageAmount } from "@dnd/shared/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import {
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  concentrationSavingThrowFill,
  fighterId,
  goblinId,
  hasCondition,
  startBattleSessionRight,
  statBlockCreatureInit,
  statBlockCatalog,
} from "./battle-runtime.test-support.ts";
import {
  answered,
  askedHole,
  openedPlay,
  submitToBattle,
  tryAnswer,
} from "./battle-play.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  fallen,
  landed,
  landing,
  lands,
  rawFallDamageFill,
} from "./fall-damage.test-support.ts";
import {
  battleCheckpointFrontierEnvelope,
  type BattleCreatureState,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { withResistanceEffect } from "./unit-profile-admission-spell-fill.test-support.ts";

type Seed = Omit<Parameters<typeof characterSeed>[0], "initiative">;

function battle(fighter: Seed = {}, stat?: string): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("fall-damage"),
    combatants: [
      characterSeed({ initiative: 20, maxHp: 20, currentHp: 20, ...fighter }),
      statBlockCreatureInit({
        initiative: 10,
        ...(stat === undefined
          ? {}
          : {
              statBlock: assertStatBlockForTest(
                statBlockCatalog,
                statBlockId(stat),
              ),
            }),
      }),
    ],
  });
}

/** The battle in a state that no play of this file leads to. */
function changed(
  session: BattleRuntimeSession,
  change: (state: BattleState) => BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: change(session.state),
  });
}

/** The battle with the monster as the fighter's familiar. */
function againstFamiliar(): BattleRuntimeSession {
  return changed(battle({}, "stat_block_bat"), (state) => ({
    ...state,
    companions: new Map([
      [
        fighterId,
        {
          status: "present",
          formAccess: "spawnedCompanion",
          ownerId: fighterId,
          identity: { tag: "battleOnly" },
          protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
          creatureTypeOverride: "fey",
          combatantId: goblinId,
          placement: { kind: "unoccupiedSpaceWithinSpellRange" },
        },
      ],
    ]),
  }));
}

function creature(state: BattleState, id: CombatantId): BattleCreatureState {
  const found = state.combatants.get(id);
  if (found === undefined) throw new Error(`Expected ${id}.`);
  return found;
}

function isProne(state: BattleState, id: CombatantId): boolean {
  return hasCondition(
    combatantConditions(BATTLE_WITHOUT_AURAS, creature(state, id)),
    "prone",
  );
}

function landingOf(targetId: CombatantId): BattleSubject {
  return {
    tag: "runtimeCommand",
    command: "resolveFallDamageLanding",
    actorId: fighterId,
    targetId,
  };
}

const loses = (
  session: BattleRuntimeSession,
  id: CombatantId,
  amount: number,
) => {
  const after = landed(fallen(session, id), amount);
  return (
    Number(creature(session.state, id).hp) - Number(creature(after, id).hp)
  );
};

describe("Damage from a fall", () => {
  test("is the one thing a reported fall asks for, and leaves the creature Prone", () => {
    const play = fallen(battle(), fighterId);
    const { frontier } = battleCheckpointFrontierEnvelope(play.session.state);
    expect(frontier).toMatchObject({
      kind: "acts",
      acts: [
        {
          subject: landingOf(fighterId),
          initialHoles: [{ kind: "fallDamageLanding", targetId: fighterId }],
        },
      ],
    });
    expect(
      submitToBattle(play.session, null, {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          command: "endTurn",
          actorId: fighterId,
        },
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", resolution: { reason: "staleSubject" } });

    const after = landed(play, 7);
    expect(creature(after, fighterId).hp).toBe(13);
    expect(isProne(after, fighterId)).toBe(true);
    expect(after.interruptStack).toEqual([]);
  });

  test("tells the host what the creature took, and whether it stayed up", () => {
    const { session } = fallen(battle(), fighterId);
    const open = landing(fallen(battle(), fighterId));
    const hole = askedHole(open, "fallDamageLanding");
    const outcome = (amount: number) =>
      submitToBattle(session, null, {
        kind: "ordinarySubject",
        subject: landingOf(fighterId),
        fills: [rawFallDamageFill(hole, amount)],
      });
    expect(outcome(7)).toMatchObject({
      tag: "settled",
      resolution: {
        fallLanding: {
          targetId: fighterId,
          effectiveFallDamage: 7,
          fallingPronePrevented: false,
        },
      },
    });
    expect(outcome(0)).toMatchObject({
      tag: "settled",
      resolution: {
        fallLanding: { effectiveFallDamage: 0, fallingPronePrevented: true },
      },
    });
  });

  test("doesn't make a creature Prone that a short fall leaves unhurt", () => {
    const after = landed(fallen(battle(), fighterId), 0);
    expect(creature(after, fighterId).hp).toBe(20);
    expect(isProne(after, fighterId)).toBe(false);
  });

  test("comes off Temporary Hit Points first, which still counts as damage", () => {
    const after = landed(fallen(battle({ tempHp: 5 }), fighterId), 4);
    expect(creature(after, fighterId)).toMatchObject({ hp: 20, tempHp: 1 });
    expect(isProne(after, fighterId)).toBe(true);
  });

  test("asks for the die of a spell that lowers it, and takes no other answer", () => {
    const session = changed(battle(), (state) =>
      withResistanceEffect(state, fighterId, "bludgeoning", false),
    );
    const asked = lands(fallen(session, fighterId), 9);
    const die = askedHole(asked, "rolledDice");
    expect(die).toMatchObject({
      spellDamageReduction: { targetId: fighterId, damageType: "bludgeoning" },
    });
    expect(
      tryAnswer(asked, damageRollFillWithGroups(die, [[5]])),
    ).toMatchObject({ tag: "refused", reason: "invalidFill" });

    const lowered = answered(asked, damageRollFillWithGroups(die, [[4]]));
    expect(lowered.pending).toBeNull();
    expect(creature(lowered.session.state, fighterId).hp).toBe(15);
    // The spell lowers one damage a turn, so a second fall isn't asked about.
    expect(
      creature(landed(fallen(lowered.session, fighterId), 9), fighterId).hp,
    ).toBe(6);
  });

  test("takes a familiar it drops to 0 Hit Points out of the battle", () => {
    const after = landed(fallen(againstFamiliar(), goblinId), 60);
    expect(after.combatants.has(goblinId)).toBe(false);
    expect(after.interruptStack).toEqual([]);
  });

  test("still lands a creature after the familiar that fell with it is gone", () => {
    const falling = changed(againstFamiliar(), (state) => ({
      ...state,
      interruptStack: [fighterId, goblinId].map((targetId) => ({
        kind: "fallDamageLanding" as const,
        targetId,
        reductionAmount: damageAmount(0),
      })),
    }));
    const first = lands(openedPlay(falling), 60);
    expect(first.session.state.combatants.has(goblinId)).toBe(false);
    expect(creature(landed(first, 7), fighterId).hp).toBe(13);
  });

  test("is halved by Resistance to Bludgeoning, down to no damage and no Prone", () => {
    const session = battle({}, "stat_block_awakened_tree");
    expect(loses(session, goblinId, 9)).toBe(4);
    const falling = fallen(session, goblinId);
    expect(isProne(landed(falling, 9), goblinId)).toBe(true);

    expect(loses(session, goblinId, 1)).toBe(0);
    expect(isProne(landed(falling, 1), goblinId)).toBe(false);
  });

  test("hurts a creature immune to the Prone condition without giving it", () => {
    const session = battle({}, "stat_block_air_elemental");
    expect(loses(session, goblinId, 10)).toBe(5);
    const after = landed(fallen(session, goblinId), 10);
    expect(
      hasCondition(creature(after, goblinId).standaloneConditions, "prone"),
    ).toBe(false);
  });

  test.each([
    { succeeded: true, title: "keeps" },
    { succeeded: false, title: "loses" },
  ])(
    "asks for a Concentration save, and the creature $title it",
    ({ succeeded }) => {
      const session = changed(battle(), (state) => ({
        ...state,
        combatants: new Map(state.combatants).set(fighterId, {
          ...creature(state, fighterId),
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-fall-concentration",
            ),
            effectKind: "spellEffect" as const,
          },
        }),
      }));
      const asked = lands(fallen(session, fighterId), 7);
      const hole = askedHole(asked, "concentrationSavingThrow");
      expect(hole).toMatchObject({ combatantId: fighterId });
      const saved = answered(
        asked,
        concentrationSavingThrowFill(hole, succeeded),
      );
      expect(saved.pending).toBeNull();
      const fighter = creature(saved.session.state, fighterId);
      expect(fighter.hp).toBe(13);
      expect(fighter.concentration !== null).toBe(succeeded);
      // An unhurt creature isn't asked.
      expect(lands(fallen(session, fighterId), 0).pending).toBeNull();
    },
  );

  test("knocks a character out at 0 Hit Points, and kills a monster", () => {
    const hurt = landed(fallen(battle({ currentHp: 6 }), fighterId), 12);
    expect(creature(hurt, fighterId)).toMatchObject({
      hp: Hp(0),
      zeroHpLifecycle: {
        policy: "usesDeathSavingThrows",
        deathSaves: { tag: "dying", deathSaves: { failures: 0 } },
      },
    });
    const after = landed(fallen(battle(), goblinId), 60);
    expect(creature(after, goblinId)).toMatchObject({
      hp: Hp(0),
      zeroHpLifecycle: { policy: "diesAtZeroHp" },
    });
  });

  test("costs a character at 0 Hit Points a failed Death Saving Throw", () => {
    const down = lands(fallen(battle({ currentHp: 6 }), fighterId), 6);
    const again = landed(fallen(down.session, fighterId), 3);
    expect(creature(again, fighterId).zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });
  });

  test("refuses a landing nobody fell to, and answers it didn't ask for", () => {
    const { session } = fallen(battle(), fighterId);
    const fallenGoblin = landing(fallen(battle(), goblinId));
    const goblins = askedHole(fallenGoblin, "fallDamageLanding");
    const open = landing(fallen(battle(), fighterId));
    const fill = rawFallDamageFill(askedHole(open, "fallDamageLanding"), 7);
    const wrong = rawFallDamageFill(goblins, 7);
    const submitted = (
      at: BattleRuntimeSession,
      targetId: CombatantId,
      fills: readonly (typeof fill)[],
    ) =>
      submitToBattle(at, null, {
        kind: "ordinarySubject",
        subject: landingOf(targetId),
        fills,
      });
    expect(submitted(battle(), fighterId, [])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "staleSubject" },
    });
    expect(submitted(session, goblinId, [wrong])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "staleSubject" },
    });
    for (const fills of [[wrong], [fill, fill], [fill, wrong]])
      expect(submitted(session, fighterId, fills)).toMatchObject({
        tag: "invalid",
        resolution: { reason: "invalidFill" },
      });
    // rules-glossary.md:800: "to a maximum of 20d6".
    const asked = askedHole(open, "fallDamageLanding");
    expect(tryAnswer(open, rawFallDamageFill(asked, 121))).toMatchObject({
      tag: "refused",
      message: "A fall deals at most 20d6 damage, which is 120.",
    });
    expect(tryAnswer(open, rawFallDamageFill(asked, 120)).tag).toBe("accepted");
    expect(tryAnswer(open, wrong)).toMatchObject({
      tag: "refused",
      reason: "invalidFill",
    });
  });
});
