// rules-glossary.md:1297: "If two or more things happen at the same time on a
// turn, the person at the game table—player or GM—whose turn it is decides the
// order in which those things happen."
// rules-glossary.md:453: "If the effect's creator loses Concentration, the
// effect ends."
// spells.md:810: "Whenever a target makes an attack roll or a saving throw
// before the spell ends, the target adds 1d4 to the attack roll or save."
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, it } from "vitest";

import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  concentrationSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type AvailableBattleAct,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
import {
  blessUnitId,
  coneOfColdUnitId,
  shieldOfFaithUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeBonusSpellAct,
  maybeSpellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const blessCaster = spellCasterId;
const blessed = spellTargetId;
const blaster = combatantId("cone-of-cold-blaster");

function offered(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined) throw new Error("Expected the act to be offered.");
  return act;
}

const endTurn = (play: BattlePlay) =>
  begun(play, offered(commandAct(play, "endTurn")));

/**
 * The caster of Bless blesses itself and the other creature, and the other
 * concentrates on Shield of Faith. Then Cone of Cold deals both 16 damage.
 */
function coneOfColdOnBoth(
  blessCasterHitPoints: number,
  order: readonly CombatantId[],
): BattlePlay {
  const opened = openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(blessUnitId)],
      spellSlots: [{ spellLevel: 1, count: 2 }],
      casterHp: blessCasterHitPoints,
      casterMaxHp: 60,
      targetHp: 60,
      targetMaxHp: 60,
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(shieldOfFaithUnitId)],
        spellSlots: [{ spellLevel: 1, count: 2 }],
      }),
      extraTargetIds: [blaster],
      extraTargetHp: 80,
      extraTargetMaxHp: 80,
      extraTargetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(coneOfColdUnitId)],
        spellSlots: [{ spellLevel: 5, count: 1 }],
      }),
    }),
  );
  const blessing = begun(
    opened,
    offered(maybeSpellAct({ session: opened.session, spellId: blessUnitId })),
  );
  const afterBless = endTurn(
    answered(
      blessing,
      spellTargetListFill(
        askedHole(blessing, "spellTargetList"),
        blessCaster,
        blessUnitId,
        [blessCaster, blessed],
      ),
    ),
  );
  const shielding = begun(
    afterBless,
    offered(
      maybeBonusSpellAct({
        session: afterBless.session,
        spellId: shieldOfFaithUnitId,
      }),
    ),
  );
  const afterShield = endTurn(
    answered(
      shielding,
      spellTargetFill(
        askedHole(shielding, "targetChoice"),
        shieldOfFaithUnitId,
        blessed,
        blessed,
      ),
    ),
  );
  const coning = begun(
    afterShield,
    offered(
      maybeSpellAct({
        session: afterShield.session,
        spellId: coneOfColdUnitId,
        slotLevel: 5,
      }),
    ),
  );
  const saved = answered(coning, {
    kind: "savingThrowOutcome",
    holeId: askedHole(coning, "savingThrowOutcome").holeId,
    value: {
      area: { originAnchorId: blaster, affectedTargetIds: order },
      outcomes: order.map((targetId) => ({
        targetId,
        succeeded: false,
        withoutRoll: true,
      })),
    },
  });
  return answered(
    saved,
    damageRollFillWithGroups(askedHole(saved, "rolledDice"), [
      Array.from({ length: 8 }, () => 2),
    ]),
  );
}

type ConcentrationHole = Extract<
  BattleHole,
  { readonly kind: "concentrationSavingThrow" }
>;

function concentrationSaves(play: BattlePlay): readonly ConcentrationHole[] {
  return (play.pending?.holes ?? []).map((hole) => {
    if (hole.kind !== "concentrationSavingThrow")
      throw new Error(`Expected only Concentration saves, got ${hole.kind}.`);
    return hole;
  });
}

const isBlessDie = (bonus: ConcentrationHole["targetBonuses"][number]) =>
  "sourceCombatantId" in bonus &&
  bonus.sourceCombatantId === blessCaster &&
  "delta" in bonus &&
  JSON.stringify(bonus.delta) ===
    JSON.stringify({ dice: 1, dieSize: 4, sign: "+" });

const asked = (play: BattlePlay) =>
  concentrationSaves(play).map(({ combatantId: saver, targetBonuses }) => ({
    saver,
    blessDie: targetBonuses.some(isBlessDie),
  }));

function saveOf(play: BattlePlay, saver: CombatantId): ConcentrationHole {
  const hole = concentrationSaves(play).find(
    ({ combatantId: id }) => id === saver,
  );
  if (hole === undefined) throw new Error(`Expected the save of ${saver}.`);
  return hole;
}

const save = (play: BattlePlay, saver: CombatantId, succeeded: boolean) =>
  answered(play, concentrationSavingThrowFill(saveOf(play, saver), succeeded));

const concentrates = (play: BattlePlay, id: CombatantId) =>
  requireCombatant(play.session.state, id).concentration !== null;

describe("Concentration saves that one damage asks of two creatures", () => {
  it("asks the save of the Bless caster first, and the next save has no d4 once Bless ends", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    expect(asked(struck)).toEqual([{ saver: blessCaster, blessDie: true }]);

    const failed = save(struck, blessCaster, false);
    expect(asked(failed)).toEqual([{ saver: blessed, blessDie: false }]);

    const done = save(failed, blessed, true);
    expect(done.pending).toBeNull();
    expect(concentrates(done, blessCaster)).toBe(false);
    expect(concentrates(done, blessed)).toBe(true);
  });

  it("refuses an answer to the save that waits, and keeps asking the first", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    const early = tryAnswer(struck, {
      kind: "concentrationSavingThrow",
      holeId: holeId(`battle:concentration:saving-throw:${blessed}`),
      value: { succeeded: true, withoutRoll: true },
    });
    expect(early).toMatchObject({
      tag: "refused",
      reason: "invalidFill",
      message:
        "No open question asks for this Concentration Saving Throw. Answer the current question.",
    });
    expect(asked(early.play)).toEqual([{ saver: blessCaster, blessDie: true }]);
  });

  it("keeps the d4 on the next save when the Bless caster keeps Concentration", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    const kept = save(struck, blessCaster, true);
    expect(asked(kept)).toEqual([{ saver: blessed, blessDie: true }]);
    expect(save(kept, blessed, false).pending).toBeNull();
  });

  it("asks both saves at once, with the d4, when the blessed creature saves first", () => {
    const struck = coneOfColdOnBoth(40, [blessed, blessCaster]);
    expect(asked(struck)).toEqual([
      { saver: blessed, blessDie: true },
      { saver: blessCaster, blessDie: true },
    ]);
  });

  it("asks no save of a Bless caster that the damage drops to 0, and the other save has no d4", () => {
    for (const order of [
      [blessCaster, blessed],
      [blessed, blessCaster],
    ]) {
      const struck = coneOfColdOnBoth(10, order);
      expect(asked(struck)).toEqual([{ saver: blessed, blessDie: false }]);
      const done = save(struck, blessed, true);
      expect(done.pending).toBeNull();
      expect(concentrates(done, blessCaster)).toBe(false);
    }
  });
});
