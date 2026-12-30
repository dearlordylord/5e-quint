// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-mist-cloud-form spell.invocation-save-gated-shape-shift magic-item.owned-consumable-effects
// A creature with both a misty form and a Beast's: ASSUMPTIONS.md A174 and A221.
import { describe, expect, test } from "vitest";

import { commandAct, openedPlay } from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  afterPotion,
  potionBattle,
} from "./battle-reducer/held-potion.test-support.ts";
import { revertShapeShiftedCombatantToTrueForm } from "./battle-reducer/shape-shifting.ts";
import {
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./battle-reducer/movement-speed-facts.ts";
import {
  spellRecord,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  GASEOUS_FORM_EFFECTS,
  acted,
  effectKinds,
  fallsPending,
  gaseousFormCast,
  gaseousFormUnitId,
  landed,
  settledSession,
  turnEnded,
} from "./gaseous-form.test-support.ts";
import {
  POLYMORPH,
  catalogStatBlocks,
  creatureOf,
  formOf,
  polymorphed,
} from "./polymorph.test-support.ts";

const RAT = "stat_block_rat";
const BEAST = "spellShapeShiftedForm";

/** The holder's turn, with a potion, Polymorph and Gaseous Form. */
const opening = () =>
  potionBattle("magic_item_potion_of_gaseous_form", {
    classLevels: [{ className: "wizard", level: 7 }],
    spellcasting: {
      ...wizardSpellcasting({
        preparedSpells: [POLYMORPH, gaseousFormUnitId].map(spellRecord),
        spellSlots: [
          { spellLevel: 3, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
      shapeShiftStatBlocks: catalogStatBlocks,
    },
  });

type Opening = ReturnType<typeof opening>;

const speeds = ({ state }: BattleRuntimeSession, id: Opening["actorId"]) => {
  const creature = creatureOf({ state }, id);
  return representedMovementSpeedKinds(state, creature).map((kind) => [
    kind,
    Number(effectiveMovementSpeed(state, creature, kind)),
  ]);
};

const concentrationEnded = (session: BattleRuntimeSession) =>
  acted(session, commandAct(openedPlay(session), "endConcentration"));

describe("a misty creature that Polymorph turns into a Beast", () => {
  const ways = [
    [
      "a potion",
      (battle: Opening) => afterPotion(battle, "administer").session,
    ],
    [
      "a casting",
      ({ session, actorId, recipientId }: Opening) => {
        const { answer } = gaseousFormCast(session, [recipientId], 3, actorId);
        if (answer.tag === "refused") throw new Error(answer.message);
        return turnEnded(turnEnded(settledSession(answer.play)));
      },
    ],
  ] as const;

  test.each(ways)("loses the form that %s gave, for good", (_way, turns) => {
    const battle = opening();
    const { actorId, recipientId } = battle;
    const rat = polymorphed(turns(battle), RAT, recipientId, actorId);
    expect(formOf(rat, recipientId)).toBe(RAT);
    expect(effectKinds(rat.state, recipientId)).toEqual([BEAST]);
    expect(fallsPending(rat.state)).toEqual([recipientId]);
  });

  test("is itself, and no mist, once Polymorph ends", () => {
    const battle = opening();
    const { actorId, recipientId } = battle;
    const misty = afterPotion(battle, "administer").session;
    const rat = polymorphed(misty, RAT, recipientId, actorId);
    const back = concentrationEnded(settledSession(landed(openedPlay(rat))));
    expect(formOf(back, recipientId)).toBeNull();
    expect(effectKinds(back.state, recipientId)).toEqual([]);
    expect(speeds(back, recipientId)).toEqual([["walk", 30]]);
  });
});

describe("a Beast that swallows a Potion of Gaseous Form", () => {
  function mistyRat() {
    const battle = opening();
    const { session, actorId, recipientId } = battle;
    const rat = polymorphed(session, RAT, recipientId, actorId);
    const { session: misty } = afterPotion(
      { ...battle, session: rat },
      "administer",
    );
    return { rat, misty, recipientId };
  }

  test("is a mist over the Beast", () => {
    const { misty, recipientId } = mistyRat();
    expect(formOf(misty, recipientId)).toBe(RAT);
    expect(effectKinds(misty.state, recipientId)).toEqual([
      ...GASEOUS_FORM_EFFECTS,
      BEAST,
    ]);
    expect(speeds(misty, recipientId)).toEqual([["fly", 10]]);
  });

  test("is the Beast again when it ends the mist first", () => {
    const { rat, misty, recipientId } = mistyRat();
    const turn = turnEnded(misty);
    const beast = acted(
      turn,
      commandAct(openedPlay(turn), "endMistCloudFormWithBonusAction"),
    );
    expect(formOf(beast, recipientId)).toBe(RAT);
    expect(effectKinds(beast.state, recipientId)).toEqual([BEAST]);
    expect(speeds(beast, recipientId)).toEqual(speeds(rat, recipientId));
    expect(fallsPending(beast.state)).toEqual([recipientId]);
  });

  test("is still a mist when Polymorph ends first", () => {
    const { misty, recipientId } = mistyRat();
    const mist = concentrationEnded(misty);
    expect(formOf(mist, recipientId)).toBeNull();
    expect(creatureOf(mist, recipientId).trueForm).toBeUndefined();
    expect(effectKinds(mist.state, recipientId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(speeds(mist, recipientId)).toEqual([["fly", 10]]);
    expect(fallsPending(mist.state)).toEqual([]);
  });

  test("loses both forms to what returns it to its true form", () => {
    const { misty, recipientId } = mistyRat();
    const { state } = revertShapeShiftedCombatantToTrueForm({
      state: misty.state,
      combatantId: recipientId,
    });
    expect(formOf({ state }, recipientId)).toBeNull();
    expect(effectKinds(state, recipientId)).toEqual([]);
  });
});
