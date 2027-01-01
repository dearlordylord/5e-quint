// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS BATTLE.D20_TEST.ROLL_MODIFIER_TERMS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
// What a potion gave goes on after whoever administered it has left the battle
// (ASSUMPTIONS A123). A question about it names the effect, not a source that
// the battle no longer has, so the frontier's codec reads every one of them.
// RAW: .references/srd-5.2.1/magic-items.md, "Potion of Heroism": "For the same
// duration, you are under the effect of the _Bless_ spell"; "Potion of Growth"
// and "Potion of Diminution" give the "enlarge" and "reduce" effect, whose
// attacks deal 1d4 more or less damage.
import { d20Roll, DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  turnStarting,
  type BattlePlay,
} from "../battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  characterSeed,
  combatantId,
  discoverBattleActs,
} from "../battle-runtime.test-support.ts";
import type { BattleActiveEffect } from "../battle-state-execution.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { removeBattleRuntimeCombatants } from "./api-lifecycle.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  potionBattle,
  resolved,
  use,
  type Answer,
} from "./held-potion.test-support.ts";

const HEROISM = "magic_item_potion_of_heroism";
const GROWTH = "magic_item_potion_of_growth";
const DIMINUTION = "magic_item_potion_of_diminution";
const thirdId = combatantId("third");

const lastsOneHour: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? {
        kind: hole.kind,
        holeId: hole.holeId,
        value: [{ dieSize: 4, results: [DieRollResult(1)] }],
      }
    : undefined;

/** The holder gives the potion and leaves: the drinker's turn comes next. */
function giverLeft(potion: string, drinkerHp: number) {
  const battle = potionBattle(potion, {}, { currentHp: drinkerHp }, [
    characterSeed({ combatantId: thirdId, initiative: 5 }),
  ]);
  const given = resolved(use(battle, "administer", lastsOneHour));
  const session = Result.getOrThrow(
    removeBattleRuntimeCombatants({
      session: battleRuntimeSessionWithState(battle.session, given),
      combatantIds: [battle.actorId],
    }),
  );
  return { play: openedPlay(session), drinkerId: battle.recipientId };
}

const effectOf = (
  { session }: BattlePlay,
  id: Parameters<typeof requireCombatant>[1],
  kind: BattleActiveEffect["kind"],
) => {
  const effect = requireCombatant(session.state, id).activeEffects.find(
    (candidate) => candidate.kind === kind,
  );
  if (effect === undefined) throw new Error(`Expected ${kind}.`);
  return effect;
};

/** The open questions, once a client has read them with their checkpoint. */
function readQuestions(play: BattlePlay): BattlePlay {
  const { pending, session } = play;
  if (pending === null) throw new Error("Expected an open question.");
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
    snapshot: snapshotBattle(session.state),
    subject: pending.subject,
    holes: pending.holes,
  });
  return play;
}

/** The drinker attacks the third creature, and hits. */
function attackQuestions({
  play: left,
  drinkerId,
}: ReturnType<typeof giverLeft>) {
  const play = turnStarting(left);
  const act = discoverBattleActs(play.session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (act === undefined) throw new Error("Expected an attack.");
  const targeting = readQuestions(begun(play, act));
  const rolling = readQuestions(
    answered(
      targeting,
      attackTargetFill(
        askedHole(targeting, "targetChoice"),
        drinkerId,
        thirdId,
      ),
    ),
  );
  const roll = askedHole(rolling, "attackRoll");
  const hit = readQuestions(
    answered(rolling, attackRollFill(roll, { total: 25, naturalD20: 15 })),
  );
  return { roll, damage: askedHole(hit, "rolledDice") };
}

describe("a question about a potion whose giver has left", () => {
  test("names Heroism's d4 on an attack roll by its effect", () => {
    const left = giverLeft(HEROISM, 20);
    const { effectRef } = effectOf(
      left.play,
      left.drinkerId,
      "d20RollModifier",
    );

    expect(attackQuestions(left).roll.d20RollModifiers).toEqual([
      {
        source: "rollModifierEffect",
        effectRef,
        delta: { dice: 1, dieSize: 4, sign: "+" },
      },
    ]);
  });

  test.each([
    [GROWTH, "add"],
    [DIMINUTION, "subtract"],
  ])("names the d4 of %s on the damage by its effect", (potion, operation) => {
    const left = giverLeft(potion, 20);
    const { effectRef } = effectOf(
      left.play,
      left.drinkerId,
      "spellCreatureSizeChange",
    );
    const { damage } = attackQuestions(left);
    if (!("spellWeaponDamageRiders" in damage))
      throw new Error("Expected the size change's die.");

    expect(damage.spellWeaponDamageRiders).toEqual([
      expect.objectContaining({ effectRef, operation }),
    ]);
    expect(damage.spellWeaponDamageRiders?.[0]).not.toHaveProperty(
      "sourceCombatantId",
    );
  });

  test("asks for Heroism's d4 on a Death Saving Throw by its effect, and counts it", () => {
    const { play, drinkerId } = giverLeft(HEROISM, 0);
    const { effectRef } = effectOf(play, drinkerId, "d20RollModifier");
    const dying = readQuestions(turnStarting(play));
    const hole = askedHole(dying, "deathSavingThrow");

    expect(hole.d20RollModifiers).toEqual([
      expect.objectContaining({ source: "rollModifierEffect", effectRef }),
    ]);
    const saved = answered(dying, {
      kind: hole.kind,
      holeId: hole.holeId,
      value: d20Roll(8),
      d20RollModifierDice: [{ effectRef, results: [DieRollResult(2)] }],
    });
    expect(
      requireCombatant(saved.session.state, drinkerId).zeroHpLifecycle,
    ).toMatchObject({
      deathSaves: { deathSaves: { successes: 1, failures: 0 } },
    });
  });
});
