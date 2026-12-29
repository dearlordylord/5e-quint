import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  suspendedGreaseGame,
  type OrbDefender,
} from "./suspended-grease-shield.test-support.ts";

const actions = {
  initFreeAccept: {},
  initFreeDecline: {},
  initFreeUnavailable: {},
  initOtherAccept: {},
  initOtherDecline: {},
  initFreeGreaseSlottedShield: {},
  doStartGrease: {},
  doFailSave: {},
  doReleaseOrb: {},
  doChooseOrbType: {},
  doTargetOrb: {},
  doHitWithOrb: {},
  doRestore: {},
  doRejectSlottedShield: {},
  doRestoreRetry: {},
  doAcceptShield: {},
  doDeclineShield: {},
  doDamageWithOrb: {},
  doEndGreaseTurn: {},
} as const;

function driver(target: OrbDefender, freeShield: boolean, freeGrease: boolean) {
  return defineDriver(actions, () => {
    let game: ReturnType<typeof suspendedGreaseGame>;
    const init = () => {
      game = suspendedGreaseGame(target, freeShield, freeGrease);
    };
    return {
      initFreeAccept: init,
      initFreeDecline: init,
      initFreeUnavailable: init,
      initOtherAccept: init,
      initOtherDecline: init,
      initFreeGreaseSlottedShield: init,
      doStartGrease: () => game.startGrease(),
      doFailSave: () => game.failSave(),
      doReleaseOrb: () => game.releaseOrb(),
      doChooseOrbType: () => game.chooseOrbType(),
      doTargetOrb: () => game.targetOrb(),
      doHitWithOrb: () => game.hitWithOrb(),
      doRestore: () => game.restore(),
      doRejectSlottedShield: () => game.rejectSlottedShield(),
      doRestoreRetry: () => game.restore(),
      doAcceptShield: () => game.acceptShield(),
      doDeclineShield: () => game.declineShield(),
      doDamageWithOrb: () => game.damageWithOrb(),
      doEndGreaseTurn: () => game.endGreaseTurn(),
      getState: () => {
        const { isOrbReady, ...view } = game.observe();
        return { ...view, canReleaseOrb: isOrbReady && view.reactionB };
      },
    };
  });
}

function decodeView(raw: unknown) {
  const scene = quintRecordField(quintStateRecord(raw), "scene");
  const view = quintRecordField(scene, "view");
  const count = (field: string) => numberFromQuintInt(view[field], field);
  return {
    actor: view["actor"],
    frontier: view["frontier"],
    shieldPayments: view["shieldPayments"],
    hpA: count("hpA"),
    hpC: count("hpC"),
    slotsA: count("slotsA"),
    slotsB: count("slotsB"),
    slotsC: count("slotsC"),
    magicInitiateUses: count("magicInitiateUses"),
    reactionA: booleanField(view, "reactionA"),
    reactionB: booleanField(view, "reactionB"),
    reactionC: booleanField(view, "reactionC"),
    canReleaseOrb: booleanField(view, "canReleaseOrb"),
    actionSpent: booleanField(view, "actionSpent"),
    greaseAreas: count("greaseAreas"),
    proneB: booleanField(view, "proneB"),
    shieldsA: count("shieldsA"),
    shieldsC: count("shieldsC"),
  };
}

it.each([
  ["initFreeAccept", "A", true, false, 11],
  ["initFreeDecline", "A", true, false, 12],
  ["initFreeUnavailable", "A", false, false, 9],
  ["initOtherAccept", "C", true, false, 9],
  ["initOtherDecline", "C", true, false, 10],
  ["initFreeGreaseSlottedShield", "A", false, true, 9],
] as const)(
  "matches Quint for Shield during suspended Grease (%s)",
  async (init, target, freeShield, freeGrease, maxSteps) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-suspended-grease-shield.mbt.qnt",
      ),
      init,
      step: "step",
      driver: driver(target, freeShield, freeGrease),
      maxSteps,
      needsAllSteps: true,
      stateCheck: stateCheck(decodeView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
