// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-summoning
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
//
// A creature that stays only while its spell lasts.
// RAW: .references/srd-5.2.1/spells.md, "Giant Insect": "The creature
// disappears when it drops to 0 Hit Points or when the spell ends." The spell
// here is Find Steed with Concentration for up to 3 rounds and without its
// limit of one steed, so that only the end of the spell takes the steed away.

import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  answered as answeredPlay,
  askedHole,
  begun,
  openedPlay,
} from "./battle-play.test-support.ts";
import { battleDeparture } from "./battle-departure.ts";
import {
  abilityCheckFill,
  concentrationSavingThrowFill,
  transactionHoleForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  actOf,
  answered,
  attacked,
  castSteed,
  damaged,
  findSteedUnitId,
  has,
  order,
  secondSteedId,
  settled,
  steedBattle,
  steedId,
  turnEnded,
} from "./find-steed.test-support.ts";
import { settledSession } from "./gaseous-form.test-support.ts";
import {
  removeBattleRuntimeCombatants,
  snapshotBattle,
  type BattleRuntimeSession,
} from "./index.ts";
import { readBack } from "./stat-block-attack-rider.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";

const LASTING_STEED = "synthetic_lasting_steed";

function lastingSteed() {
  const base = spellRecord(findSteedUnitId);
  if (base.mechanics.family !== "spawned_creature")
    throw new Error("Expected a spell that brings a creature.");
  const { control, dismissal, ...mechanics } = base.mechanics;
  if (control === undefined) throw new Error("Expected the steed's control.");
  const { oneAtATime: _oneAtATime, ...lastingControl } = control;
  return decodeSpellRecordForTest({
    ...base,
    id: LASTING_STEED,
    name: "Lasting Steed",
    provenance: { kind: "synthetic-test", section: LASTING_STEED },
    mechanics: {
      ...mechanics,
      duration: { kind: "concentration", upTo: { unit: "round", amount: 3 } },
      control: lastingControl,
      dismissal: { ...dismissal, onSpellEnd: "disappears" },
    },
  });
}

const battle = (input: Parameters<typeof steedBattle>[0] = {}) =>
  steedBattle({ preparedSpells: [lastingSteed()], ...input });

const summoned = (session = battle(), slotLevel = 2) =>
  settled(castSteed(session, {}, slotLevel, LASTING_STEED));

const concentration = ({ state }: BattleRuntimeSession) =>
  requireCombatant(state, spellCasterId).concentration;

const concentrationEnded = (session: BattleRuntimeSession) =>
  settled(
    answered(
      session,
      actOf(
        session,
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "endConcentration",
      ),
      [],
    ),
  );

const currentActorOf = ({ state }: BattleRuntimeSession) =>
  snapshotBattle(state).currentActorId;

describe("a creature that its spell keeps in the battle", () => {
  test("carries the spell, at the level it was cast", () => {
    const session = summoned(battle(), 4);
    expect(requireCombatant(session.state, steedId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "spellBroughtCreature",
        sourceCombatantId: spellCasterId,
        sourceSpellLevel: 4,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: 3,
        },
      }),
    ]);
    expect(concentration(session)).not.toBeNull();
  });

  test("disappears when its caster ends Concentration", () => {
    const after = concentrationEnded(summoned());
    expect(order(after)).toEqual([spellCasterId, spellTargetId]);
  });

  test("stays for as long as the spell can last, and no longer", () => {
    let session = summoned();
    const rounds: boolean[] = [];
    while (has(session, steedId)) {
      rounds.push(has(session, steedId));
      session = turnEnded(turnEnded(turnEnded(session)));
      expect(currentActorOf(session)).toBe(spellCasterId);
    }
    expect(rounds).toHaveLength(3);
    expect(concentration(session)).toBeNull();
  });

  test("disappears as its caster concentrates on another spell", () => {
    const again = turnEnded(turnEnded(turnEnded(summoned())));
    const after = settled(
      castSteed(again, { combatantId: secondSteedId }, 2, LASTING_STEED),
    );
    expect(order(after)).toEqual([spellCasterId, secondSteedId, spellTargetId]);
  });

  test("ends its own turn by striking its caster down", () => {
    const steedTurn = turnEnded(damaged(summoned(), spellCasterId, 1));
    const after = attacked(
      steedTurn,
      steedId,
      spellCasterId,
      4,
      "ordinaryDamage",
      [
        (result) =>
          concentrationSavingThrowFill(
            transactionHoleForTest(result, "concentrationSavingThrow"),
            true,
          ),
      ],
    );
    expect(concentration(after)).toBeNull();
    expect(order(after)).toEqual([spellCasterId, spellTargetId]);
    expect(currentActorOf(after)).toBe(spellTargetId);
  });

  test("goes with a caster whom the table takes out of the battle", () => {
    const session = turnEnded(summoned());
    const left = Result.getOrThrow(
      removeBattleRuntimeCombatants({ session, combatantIds: [spellCasterId] }),
    );
    expect(order(left)).toEqual([spellTargetId]);
  });

  test("can be taken out alone, and the caster goes on concentrating", () => {
    const left = Result.getOrThrow(
      removeBattleRuntimeCombatants({
        session: summoned(),
        combatantIds: [steedId],
      }),
    );
    expect(order(left)).toEqual([spellCasterId, spellTargetId]);
    expect(concentration(left)).not.toBeNull();
  });

  test("survives a save", () => {
    const session = summoned();
    const restored = Result.getOrThrow(readBack(session, session.state));
    expect(requireCombatant(restored, steedId)).toEqual(
      requireCombatant(session.state, steedId),
    );
  });

  test("is named with its spell as the battle ends", () => {
    const { lastingEffects } = battleDeparture({
      session: summoned(),
      itemName: () => undefined,
    });
    expect(lastingEffects).toEqual([
      expect.objectContaining({ name: "Lasting Steed" }),
      expect.objectContaining({ name: "Lasting Steed" }),
    ]);
  });
});

// "Any ongoing spell of level 3 or lower on the target ends. For each ongoing
// spell of level 4 or higher on the target, make an ability check using your
// spellcasting ability (DC 10 plus that spell's level)."
describe("Dispel Magic on a creature that its spell keeps in the battle", () => {
  const dispelled = (slotLevel: number) => {
    const session = turnEnded(
      turnEnded(
        summoned(
          battle({
            targetSpellcasting: wizardSpellcasting({
              preparedSpells: [spellRecord("dispel_magic")],
              spellSlots: [{ spellLevel: 3, count: 1 }],
            }),
          }),
          slotLevel,
        ),
      ),
    );
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: "dispel_magic" }),
    );
    const hole = askedHole(asked, "ongoingSpellTargetChoice");
    const target = { kind: "combatant", combatantId: steedId } as const;
    return answeredPlay(asked, {
      kind: hole.kind,
      holeId: hole.holeId,
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    });
  };

  test("takes it away with the spell", () => {
    const after = settledSession(dispelled(2));
    expect(has(after, steedId)).toBe(false);
    expect(concentration(after)).toBeNull();
  });

  test.each([
    { total: 14, stays: false },
    { total: 13, stays: true },
  ])("needs a check of 14 at level 4: $total", ({ total, stays }) => {
    const aimed = dispelled(4);
    const after = settledSession(
      answeredPlay(
        aimed,
        abilityCheckFill(askedHole(aimed, "spellcastingAbilityCheck"), {
          total,
          naturalD20: 10,
        }),
      ),
    );
    expect(has(after, steedId)).toBe(stays);
  });
});
