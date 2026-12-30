// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-mist-cloud-form magic-item.owned-consumable-effects
// RAW: .references/srd-5.2.1/rules-glossary.md, "Shape-Shifting" ("You revert to
// your true form if you die.").
import { deathSaveCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  answered,
  askedHole,
  openedPlay,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  deathSavingThrowFill,
  spellRecord,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  GASEOUS_FORM_EFFECTS,
  effectKinds,
  fallsPending,
  gaseousFormCast,
  gaseousFormUnitId,
  landed,
  settledSession,
} from "./gaseous-form.test-support.ts";
import {
  afterPotion,
  potionBattle,
} from "./battle-reducer/held-potion.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { hitWith } from "./polymorph.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";

/** The holder's turn, beside a creature at 0 Hit Points that nearly died. */
const besideTheDying = () =>
  potionBattle(
    "magic_item_potion_of_gaseous_form",
    {
      spellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(gaseousFormUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    },
    {
      currentHp: 0,
      zeroHpLifecycle: {
        policy: "usesDeathSavingThrows",
        deathSaves: {
          tag: "dying",
          deathSaves: {
            successes: deathSaveCount(0),
            failures: deathSaveCount(2),
          },
        },
      },
    },
  );

type Dying = ReturnType<typeof besideTheDying>;

const ways = [
  ["a potion", (battle: Dying) => afterPotion(battle, "administer").session],
  [
    "a casting",
    ({ session, actorId, recipientId }: Dying) => {
      const { answer } = gaseousFormCast(session, [recipientId], 3, actorId);
      if (answer.tag === "refused") throw new Error(answer.message);
      return settledSession(answer.play);
    },
  ],
] as const;

const failsDeathSave = (session: BattleRuntimeSession): BattlePlay => {
  const asked = turnEnded(openedPlay(session));
  return answered(
    asked,
    deathSavingThrowFill(askedHole(asked, "deathSavingThrow"), 5),
  );
};

describe.each(ways)("a creature at 0 Hit Points given %s", (_way, turns) => {
  test("turns to mist, and is itself again once a Death Saving Throw kills it", () => {
    const battle = besideTheDying();
    const { recipientId } = battle;
    const misty = turns(battle);
    expect(effectKinds(misty.state, recipientId)).toEqual(GASEOUS_FORM_EFFECTS);
    const { state } = failsDeathSave(misty).session;
    expect(
      zeroHpLifecycleIsTerminal(requireCombatant(state, recipientId)),
    ).toBe(true);
    expect(effectKinds(state, recipientId)).toEqual([]);
    expect(fallsPending(state)).toEqual([recipientId]);
    expect(requireCombatant(state, battle.actorId).concentration).toBeNull();
  });
});

test("the battle goes on once the table says where the dead creature came down", () => {
  const battle = besideTheDying();
  const died = failsDeathSave(afterPotion(battle, "administer").session);
  const { session, pending } = landed(died);
  expect(pending).toBeNull();
  expect(fallsPending(session.state)).toEqual([]);
  expect(currentActorId(session.state)).toBe(battle.actorId);
  expect(
    requireCombatant(session.state, battle.recipientId).deathTime,
  ).toMatchObject({ kind: "onTurn", actorId: battle.recipientId });
});

test("damage that kills a misty creature at 0 Hit Points ends its form", () => {
  const battle = besideTheDying();
  const { recipientId } = battle;
  const misty = afterPotion(battle, "administer").session;
  const { state } = hitWith(misty, recipientId, []).session;
  expect(zeroHpLifecycleIsTerminal(requireCombatant(state, recipientId))).toBe(
    true,
  );
  expect(effectKinds(state, recipientId)).toEqual([]);
  expect(fallsPending(state)).toEqual([recipientId]);
});
