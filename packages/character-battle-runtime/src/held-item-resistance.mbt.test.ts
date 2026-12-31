// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_ITEM_RESISTANCE
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt magic-item.held-damage-resistance
// RAW trace: .references/srd-5.2.1/magic-items.md, "Staff of Fire".
// The model halves the Fire damage that its holder takes for as long as the staff
// protects them; the driver plays the same castings and rolls in a battle.
import {
  battleActSpellPresentation,
  discoverBattleActs,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Schema } from "effect";
import { expect, test } from "vitest";

import { combatantHasDamageResistance } from "../../battle-runtime/src/battle-reducer/damage-helpers.ts";
import {
  chargePool,
  chargedItemBattle,
  endTurn,
  enemyId,
  failedSaveOf,
  failsInConeOf,
  holderId,
  isCasting,
  roll,
  runtimeCommandAct,
  takesOrdinaryDamage,
  wizard,
} from "./charged-item-sdk.test-support.ts";
import { settle } from "./potion-sdk.test-support.ts";
import { requireCombatant } from "./sdk-integration.test-support.ts";

const Int = Schema.toStandardSchemaV1(Schema.BigInt);
const Bool = Schema.toStandardSchemaV1(Schema.Boolean);
const driverSchema = {
  init: { charges: Int, attuned: Bool },
  doStaffBurningHands: {},
  doStaffFireball: { face: Int },
  doLastChargeRoll: { die: Int },
  doEndTurn: {},
  doEnemyFireball: { face: Int },
  doEnemyLightningBolt: { face: Int },
};

const StateSchema = Schema.Struct({
  qState: Schema.Struct({
    qHp: Schema.BigInt,
    qCharges: Schema.BigInt,
    qRollOwed: Schema.Boolean,
    qDestroyed: Schema.Boolean,
    qResistsFire: Schema.Boolean,
  }),
});

function projection(session: BattleRuntimeSession) {
  const holder = requireCombatant(session.state, holderId);
  const charges = chargePool(session);
  return {
    hp: Number(holder.hp),
    charges: charges?.kind === "live" ? Number(charges.remaining) : 0,
    rollOwed: charges?.kind === "lastChargeSpent",
    destroyed: charges?.kind === "destroyed",
    resistsFire: combatantHasDamageResistance(session.state, holder, "fire"),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const { qHp, qCharges, qRollOwed, qDestroyed, qResistsFire } =
    Schema.decodeUnknownSync(StateSchema)(raw).qState;
  return {
    hp: Number(qHp),
    charges: Number(qCharges),
    rollOwed: qRollOwed,
    destroyed: qDestroyed,
    resistsFire: qResistsFire,
  };
}

/** The acting creature casts the spell, from the staff or from its own slot. */
function casts(
  session: BattleRuntimeSession,
  spellId: string,
  from: "heldItemCharges" | "spellSlot",
  answers: Parameters<typeof settle>[2],
) {
  const cast = discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      isCasting(act) &&
      invocation?.tag === from &&
      invocation.spellId === spellId
    );
  });
  if (cast === undefined) throw new Error(`Expected ${spellId}.`);
  return settle(session, cast.subject, answers, [takesOrdinaryDamage]);
}

/** Seven ones and this face. */
const eightDice = (face: bigint) =>
  roll([...Array<number>(7).fill(1), Number(face)]);
/** The holder fails its save against a Fireball. */
const burned = (face: bigint) => [failedSaveOf(holderId), eightDice(face)];

test(
  "a staff halves its holder's Fire damage exactly as long as in the model",
  async () => {
    const holder = wizard();
    const enemy = wizard("fireball", "lightning_bolt");
    const battle = (charges: number, attuned: boolean) =>
      chargedItemBattle(
        holder,
        { item: "magic_item_staff_of_fire", charges, attuned },
        { enemy, currentHp: 16 },
      ).session;
    const driver = defineDriver(driverSchema, () => {
      let session = battle(1, true);
      return {
        init: ({ charges, attuned }) => {
          session = battle(Number(charges), attuned);
        },
        doStaffBurningHands: () => {
          session = casts(session, "burning_hands", "heldItemCharges", [
            failsInConeOf(holderId),
            roll([1, 1, 1]),
          ]);
        },
        doStaffFireball: ({ face }) => {
          session = casts(session, "fireball", "heldItemCharges", burned(face));
        },
        doLastChargeRoll: ({ die }) => {
          const owed = runtimeCommandAct(session, "rollHeldItemDestruction");
          if (owed === undefined) throw new Error("Expected the staff's roll.");
          session = settle(session, owed.subject, [roll([Number(die)])]);
        },
        doEndTurn: () => {
          session = endTurn(session);
        },
        doEnemyFireball: ({ face }) => {
          session = casts(session, "fireball", "spellSlot", burned(face));
        },
        doEnemyLightningBolt: ({ face }) => {
          session = casts(session, "lightning_bolt", "spellSlot", [
            failsInConeOf(enemyId, holderId),
            eightDice(face),
          ]);
        },
        getState: () => projection(session),
      };
    });
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "character-battle-held-item-resistance.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver,
      maxSteps: 8,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
