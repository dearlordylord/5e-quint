// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
// RAW: .references/srd-5.2.1/magic-items.md, "Potion of Gaseous Form" ("When you
// drink this potion, you gain the effect of the Gaseous Form spell for 1 hour
// (no Concentration required) or until you end the effect as a Bonus Action").
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  submitToBattle,
} from "../battle-play.test-support.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import {
  spellRecord,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  GASEOUS_FORM_EFFECTS,
  acted,
  effectKinds,
  fallsPending,
  moonbeamOn,
  sessionWithState,
  settledSession,
  turnEnded,
  withMistCloudForm,
} from "../gaseous-form.test-support.ts";
import type { CombatantId } from "../identity.ts";
import {
  discoverBattleActs,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
} from "../index.ts";
import { moonbeamUnitId } from "../unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellAct } from "../unit-profile-admission-spell-fill.test-support.ts";
import { applyBattleHitPointDamage } from "./damage-apply.ts";
import {
  afterPotion,
  potionBattle,
  type Method,
  type PotionBattle,
} from "./held-potion.test-support.ts";
import {
  effectiveMovementSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
import { revertShapeShiftedCombatantToTrueForm } from "./shape-shifting.ts";
import { tickBattleStateDurationEffects } from "./turn-boundary-lifecycle.ts";

const POTION = "magic_item_potion_of_gaseous_form";
const DISPEL_MAGIC = "dispel_magic";

const endWithBonusAction = (actorId: CombatantId) =>
  ({
    tag: "runtimeCommand",
    actorId,
    command: "endMistCloudFormWithBonusAction",
  }) as const satisfies BattleSubject;
const endWithMagicAction = (actorId: CombatantId) =>
  ({
    tag: "action",
    actorId,
    action: "endMistCloudForm",
  }) as const satisfies BattleSubject;

const speeds = (state: BattleState, id: CombatantId) => {
  const creature = requireCombatant(state, id);
  return representedMovementSpeedKinds(state, creature).map((kind) => [
    kind,
    Number(effectiveMovementSpeed(state, creature, kind)),
  ]);
};

/** The ways the creature whose turn it is can end a misty form. */
const waysToEndForm = (session: BattleRuntimeSession) =>
  discoverBattleActs(session).flatMap(({ subject }) =>
    (subject.tag === "action" && subject.action === "endMistCloudForm") ||
    (subject.tag === "runtimeCommand" &&
      subject.command === "endMistCloudFormWithBonusAction")
      ? [subject]
      : [],
  );

/** The holder's use of its potion, asked who swallows it. */
const potionAsked = (session: BattleRuntimeSession) => {
  const play = openedPlay(session);
  const act = commandAct(play, "consumeHeldPotion");
  if (act === undefined) throw new Error("Expected the held potion's act.");
  return begun(play, act);
};

/** Takes the offered act that this subject names. */
const ends = (session: BattleRuntimeSession, wanted: BattleSubject) =>
  acted(
    session,
    discoverBattleActs(session).find(({ subject }) =>
      sameBattleSubject(subject, wanted),
    ),
  );

/** Sends an act that the battle may not offer. */
const sentAnyway = (
  session: BattleRuntimeSession,
  subject: BattleSubject,
  ...fills: readonly BattleFill[]
) => submitToBattle(session, null, { kind: "ordinarySubject", subject, fills });

/** The battle once the holder has used the potion, still on its turn. */
const used = (battle: PotionBattle, method: Method = "drink") =>
  afterPotion(battle, method).session;

/** The holder's next turn, in the form the potion gave it. */
const mistyHolderTurn = (battle: PotionBattle) =>
  turnEnded(turnEnded(used(battle)));

const withMist = (session: BattleRuntimeSession, id: CombatantId) =>
  sessionWithState(session, withMistCloudForm(session.state, id));

describe("a Potion of Gaseous Form", () => {
  test.each(["drink", "administer"] as const)(
    "turns the creature that swallows it to mist without Concentration (%s)",
    (method) => {
      const battle = potionBattle(POTION);
      const { actorId, recipientId } = battle;
      const [misty, other] =
        method === "drink" ? [actorId, recipientId] : [recipientId, actorId];
      const { state } = used(battle, method);
      expect(effectKinds(state, misty)).toEqual(GASEOUS_FORM_EFFECTS);
      expect(
        requireCombatant(state, misty).activeEffects.flatMap((effect) =>
          effect.kind === "damageResistance"
            ? [effect.damageType]
            : effect.kind === "conditionImmunity"
              ? [effect.condition]
              : effect.kind === "savingThrowRollMode"
                ? [effect.ability]
                : [],
        ),
      ).toEqual([
        "bludgeoning",
        "piercing",
        "slashing",
        "prone",
        "str",
        "dex",
        "con",
      ]);
      expect(speeds(state, misty)).toEqual([["fly", 10]]);
      expect(effectKinds(state, other)).toEqual([]);
      for (const id of [misty, other])
        expect(requireCombatant(state, id).concentration).toBeNull();
    },
  );

  test("lasts an hour, and asks for a fall as it wears off", () => {
    const battle = potionBattle(POTION);
    const { actorId } = battle;
    let ticked = tickBattleStateDurationEffects(used(battle).state);
    for (let tick = 2; tick < ELAPSED_TIME_TICKS_PER_HOUR; tick += 1)
      ticked = tickBattleStateDurationEffects(ticked.value);
    expect(effectKinds(ticked.value, actorId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(ticked.flySpeedGrantEndFallCleanupFrames).toEqual([]);
    ticked = tickBattleStateDurationEffects(ticked.value);
    expect(effectKinds(ticked.value, actorId)).toEqual([]);
    expect(
      ticked.flySpeedGrantEndFallCleanupFrames.map(({ targetId }) => targetId),
    ).toEqual([actorId]);
  });

  test("survives saving and restoring the battle", () => {
    const battle = potionBattle(POTION);
    const session = used(battle);
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        Result.getOrThrow(retainBattleRuntimeContinuation(session, null)),
      ),
    );
    const effects = ({ state }: typeof session) =>
      requireCombatant(state, battle.actorId).activeEffects;
    expect(effects(restored.session)).toEqual(effects(session));
  });

  test("ends when its creature drops to 0 Hit Points", () => {
    const battle = potionBattle(POTION, { currentHp: 5 });
    const { state } = used(battle);
    const down = applyBattleHitPointDamage({
      state,
      target: requireCombatant(state, battle.actorId),
      damageAmount: 5,
      damageTypes: ["fire"],
      deathFailuresAtZeroHp: 1,
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
    });
    expect(effectKinds(down, battle.actorId)).toEqual([]);
    expect(fallsPending(down)).toEqual([battle.actorId]);
  });

  test("ends when an effect returns its creature to its true form", () => {
    const battle = potionBattle(POTION);
    const reverted = revertShapeShiftedCombatantToTrueForm({
      state: used(battle).state,
      combatantId: battle.actorId,
    });
    if (reverted.tag !== "reverted") throw new Error("Expected a reversion.");
    expect(effectKinds(reverted.state, battle.actorId)).toEqual([]);
    expect(fallsPending(reverted.state)).toEqual([battle.actorId]);
  });
});

describe("ending what the potion gave", () => {
  test("takes the creature's Bonus Action, and not a Magic action", () => {
    const battle = potionBattle(POTION);
    const { actorId } = battle;
    const session = mistyHolderTurn(battle);
    const subject = endWithBonusAction(actorId);
    expect(waysToEndForm(session)).toEqual([subject]);
    expect(sentAnyway(session, endWithMagicAction(actorId)).tag).toBe(
      "invalid",
    );

    const { state } = ends(session, subject);
    expect(effectKinds(state, actorId)).toEqual([]);
    expect(speeds(state, actorId)).toEqual([["walk", 30]]);
    expect(fallsPending(state)).toEqual([actorId]);
    expect(state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(canSpendAction(state.currentTurnResources, "magic")).toBe(true);
  });

  test("waits for the next turn after the Bonus Action that drank it", () => {
    const battle = potionBattle(POTION);
    const session = used(battle);
    expect(waysToEndForm(session)).toEqual([]);
    expect(sentAnyway(session, endWithBonusAction(battle.actorId)).tag).toBe(
      "invalid",
    );
  });

  test("is up to the creature that the potion was administered to", () => {
    const battle = potionBattle(POTION);
    const { recipientId } = battle;
    const session = turnEnded(used(battle, "administer"));
    const subject = endWithBonusAction(recipientId);
    expect(waysToEndForm(session)).toEqual([subject]);
    expect(effectKinds(ends(session, subject).state, recipientId)).toEqual([]);
  });

  test("needs a form from a potion, and no answers", () => {
    const battle = potionBattle(POTION);
    const { session, actorId } = battle;
    const cast = withMist(session, actorId);
    expect(waysToEndForm(cast)).toEqual([endWithMagicAction(actorId)]);
    const subject = endWithBonusAction(actorId);
    for (const without of [session, cast])
      expect(sentAnyway(without, subject)).toMatchObject({
        tag: "invalid",
        resolution: {
          reason: "staleSubject",
          message: "Ending the misty form is no longer available.",
        },
      });
    const { holeId, kind } = askedHole(
      potionAsked(session),
      "consumableRecipient",
    );
    expect(
      sentAnyway(mistyHolderTurn(battle), subject, {
        kind,
        holeId,
        value: { recipient: { kind: "drink" }, swallowed: true },
      }).tag,
    ).toBe("invalid");
  });

  test("leaves a casting's form, which its own Magic action ends", () => {
    const battle = potionBattle(POTION);
    const { actorId } = battle;
    const both = withMist(mistyHolderTurn(battle), actorId);
    expect(waysToEndForm(both)).toEqual([
      endWithMagicAction(actorId),
      endWithBonusAction(actorId),
    ]);
    const castLeft = ends(both, endWithBonusAction(actorId));
    expect(effectKinds(castLeft.state, actorId)).toEqual([
      "mistCloudForm",
      "specialSpeedGrant",
    ]);
    expect(fallsPending(castLeft.state)).toEqual([]);
    const potionLeft = ends(both, endWithMagicAction(actorId));
    expect(effectKinds(potionLeft.state, actorId)).toEqual(
      GASEOUS_FORM_EFFECTS,
    );
    expect(waysToEndForm(potionLeft)).toEqual([endWithBonusAction(actorId)]);
  });
});

// .references/srd-5.2.1/spells.md, "Dispel Magic": "Any ongoing spell of level 3
// or lower on the target ends." A potion is no spell (ASSUMPTIONS A123).
describe("Dispel Magic on what the potion gave", () => {
  /** The other creature's turn, with Dispel Magic, after the holder drank. */
  function dispellerTurn() {
    const battle = potionBattle(
      POTION,
      {},
      {
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(DISPEL_MAGIC)],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      },
    );
    return { ...battle, session: turnEnded(used(battle)) };
  }

  /** Casts it on the holder, and gives what the cast could be aimed at. */
  function dispels(session: BattleRuntimeSession, holderId: CombatantId) {
    const asked = begun(
      openedPlay(session),
      spellAct({ session, spellId: DISPEL_MAGIC }),
    );
    const hole = askedHole(asked, "ongoingSpellTargetChoice");
    const target = { kind: "combatant", combatantId: holderId } as const;
    const { state } = settledSession(
      answered(asked, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: target,
        spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
      }),
    );
    return { targets: hole.choices.map(({ kind }) => kind), state };
  }

  test("leaves the form, and can't be aimed at it", () => {
    const { session, actorId } = dispellerTurn();
    const { targets, state } = dispels(session, actorId);
    expect(targets).toEqual(["combatant", "combatant"]);
    expect(effectKinds(state, actorId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(fallsPending(state)).toEqual([]);
  });

  test("ends a casting's form on the same creature", () => {
    const { session, actorId } = dispellerTurn();
    const { targets, state } = dispels(withMist(session, actorId), actorId);
    expect(targets).toEqual(["combatant", "combatant", "magicalEffect"]);
    expect(effectKinds(state, actorId)).toEqual(GASEOUS_FORM_EFFECTS);
    expect(fallsPending(state)).toEqual([]);
  });
});

describe("a creature that can't shape-shift", () => {
  /** The holder's turn, in a Moonbeam that the other creature cast on it. */
  function moonlitHolder(potion: string): PotionBattle {
    const battle = potionBattle(
      potion,
      {},
      {
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(moonbeamUnitId)],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
      },
    );
    const { actorId, recipientId } = battle;
    const session = turnEnded(
      moonbeamOn(turnEnded(battle.session), recipientId, actorId),
    );
    return { ...battle, session, state: session.state };
  }

  test("isn't offered the potion, and can give it to another", () => {
    const battle = moonlitHolder(POTION);
    const { session, subject, recipientId } = battle;
    const hole = askedHole(potionAsked(session), "consumableRecipient");
    expect(hole.choices).toEqual([recipientId]);
    expect(
      sentAnyway(session, subject, {
        kind: hole.kind,
        holeId: hole.holeId,
        value: { recipient: { kind: "drink" }, swallowed: true },
      }).tag,
    ).toBe("invalid");
    // The recipient cast the Moonbeam.
    expect(effectKinds(used(battle, "administer").state, recipientId)).toEqual([
      "persistentAreaSaveDamage",
      ...GASEOUS_FORM_EFFECTS,
    ]);
  });

  test("can drink a potion that changes no shape", () => {
    const battle = moonlitHolder("magic_item_potion_of_flying");
    expect(effectKinds(used(battle).state, battle.actorId)).toEqual([
      "specialSpeedGrant",
    ]);
  });
});
