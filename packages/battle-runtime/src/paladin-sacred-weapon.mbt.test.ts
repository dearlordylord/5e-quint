// The model decides when Sacred Weapon can be used and ended; the Battle
// Runtime plays the same choices, and what it offers is compared each time.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  defineDriver,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  paladinId,
  requireSacredWeaponAct,
  sacredWeaponDismissAct,
  sacredWeaponProjection,
  sacredWeaponSession,
  withPaladinIncapacitated,
} from "./paladin-sacred-weapon-activation.test-support.ts";
import type { BattleSubject } from "./index.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";

const actions = {
  init: {},
  uses: {},
  ends: {},
  isIncapacitated: {},
  recovers: {},
  roundPasses: {},
} as const;

function createDriver() {
  const { context, state: started } = sacredWeaponSession({});
  let state = started;
  const take = (subject: BattleSubject) => {
    const result = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest({ context, state }),
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    if (result.tag !== "settled")
      throw new Error(
        `Offered, but ${result.tag === "invalid" ? result.resolution.message : result.tag}`,
      );
    state = result.session.state;
  };
  return {
    init() {
      state = started;
    },
    uses: () => take(requireSacredWeaponAct(state).subject),
    ends() {
      const act = sacredWeaponDismissAct(state);
      if (act === undefined) throw new Error("The ending is not offered.");
      take(act.subject);
    },
    isIncapacitated() {
      state = withPaladinIncapacitated(state, true);
    },
    recovers() {
      state = withPaladinIncapacitated(state, false);
    },
    roundPasses() {
      do
        take({
          tag: "runtimeCommand",
          actorId: currentActorId(state),
          command: "endTurn",
        });
      while (currentActorId(state) !== paladinId);
    },
    getState() {
      const now = sacredWeaponProjection(state, "activated");
      return {
        useOffered: now.activationOffered,
        endOffered: sacredWeaponDismissAct(state) !== undefined,
        active: now.activeEffectCount === 1,
        usesLeft: now.channelDivinityUsesRemaining,
        actionLeft: state.currentTurnResources.actionResources.some(
          ({ source }) => source === "turn",
        ),
      };
    },
  };
}

function quintTable(raw: unknown) {
  const table = quintRecordField(quintStateRecord(raw), "table");
  return {
    useOffered: table.useOffered,
    endOffered: table.endOffered,
    active: table.active,
    usesLeft: numberFromQuintInt(table.usesLeft, "usesLeft"),
    actionLeft: table.actionLeft,
  };
}

it(
  "Sacred Weapon is used with an action and ended without one",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-paladin-sacred-weapon.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, createDriver),
      maxSteps: 14,
      stateCheck: stateCheck(quintTable, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
