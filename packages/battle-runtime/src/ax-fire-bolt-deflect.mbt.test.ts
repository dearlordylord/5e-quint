import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, test } from "vitest";
import {
  defineDriver,
  stateCheck,
  quintRecordField,
  quintStateRecord,
  numberFromQuintInt,
  booleanField,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { fireBoltDeflect } from "./ax-fire-bolt-deflect.test-support.ts";
for (const restore of [false, true]) {
  const driver = defineDriver(
    { init: {}, doDecline: {}, doDeclineTarget: {}, doSaved: {}, doFailed: {} },
    () => {
      let observed = { monkHp: 60, thirdHp: 60, focus: 1, reaction: true };
      return {
        init: () => {
          observed = { monkHp: 60, thirdHp: 60, focus: 1, reaction: true };
        },
        doDecline: () => {
          observed = fireBoltDeflect("decline", restore);
        },
        doDeclineTarget: () => {
          observed = fireBoltDeflect("declineTarget", restore);
        },
        doSaved: () => {
          observed = fireBoltDeflect("saved", restore);
        },
        doFailed: () => {
          observed = fireBoltDeflect("failed", restore);
        },
        getState: () => observed,
      };
    },
  );
  const check = stateCheck(
    (raw) => {
      const s = quintRecordField(quintStateRecord(raw), "s");
      return {
        monkHp: numberFromQuintInt(s["monkHp"], "monkHp"),
        thirdHp: numberFromQuintInt(s["thirdHp"], "thirdHp"),
        focus: numberFromQuintInt(s["focus"], "focus"),
        reaction: booleanField(s, "reaction"),
      };
    },
    (expected, actual) => {
      expect(actual).toEqual(expected);
      return true;
    },
  );
  test(
    `Fire Bolt Deflect Quint→TS (${restore ? "restore" : "live"})`,
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-fire-bolt-deflect.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver,
        stateCheck: check,
        maxSteps: 4,
        needsAllSteps: true,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
}
