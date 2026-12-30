// KERNEL-COVERAGE: parity-witness SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt magic-item.thrown-weapon-bolt
// RAW trace: .references/srd-5.2.1/magic-items.md, "Javelin of Lightning".
// The model counts the javelins that battles spend and the dawns that give their
// bolts back; the driver passes the same dawns on a Character Sheet.
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { weaponsWithDawnUse } from "@dnd/character-creation-runtime/consumer-protocol";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";

import {
  dawn,
  javelin,
  sheetWith,
  withBoltsSpent,
} from "./dawn.test-support.ts";
import { characterSheetAtDawn } from "./dawn.ts";
import type { CharacterSheet } from "./sheet-types.ts";
import { unitLibrary } from "./test-support.test-support.ts";

const Int = Schema.toStandardSchemaV1(Schema.BigInt);
const driverSchema = {
  init: { copies: Int },
  doBattle: { spentInAll: Int },
  doDawn: { dawn: Int },
};

const StateSchema = Schema.Struct({
  qState: Schema.Struct({
    qOwned: Schema.Struct({
      spent: Schema.BigInt,
      dawns: Schema.ReadonlySet(Schema.BigInt),
    }),
    qReady: Schema.BigInt,
    qRefused: Schema.Boolean,
  }),
});

function projection(sheet: CharacterSheet, refused: boolean) {
  const { equipment } = sheet.build;
  const [use] = equipment.weaponDawnUses ?? [];
  return {
    spent: Number(use?.spentCopies ?? 0),
    dawns: new Set<string>(use?.consumedOccurrenceIds),
    ready: weaponsWithDawnUse({ equipment, unitLibrary }).map(
      ({ readyCopies }) => Number(readyCopies),
    ),
    refused,
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const { qOwned, qReady, qRefused } =
    Schema.decodeUnknownSync(StateSchema)(raw).qState;
  return {
    spent: Number(qOwned.spent),
    dawns: new Set([...qOwned.dawns].map((day) => `dawn:${day}`)),
    ready: [Number(qReady)],
    refused: qRefused,
  };
}

test(
  "a sheet's javelins get their bolts back at each dawn once, as in the model",
  async () => {
    const driver = defineDriver(driverSchema, () => {
      let sheet = sheetWith(javelin);
      let refused = false;
      return {
        init: ({ copies }) => {
          sheet = sheetWith(
            ...Array.from({ length: Number(copies) }, () => javelin),
          );
          refused = false;
        },
        doBattle: ({ spentInAll }) => {
          sheet = withBoltsSpent(sheet, Number(spentInAll));
          refused = false;
        },
        doDawn: ({ dawn: day }) => {
          const passed = characterSheetAtDawn({
            sheet,
            unitLibrary,
            occurrence: dawn(Number(day)),
            fills: [],
          });
          refused = Result.isFailure(passed);
          if (refused) return;
          const dawned = Result.getOrThrow(passed);
          if (dawned.tag !== "resolved")
            throw new Error("Expected no charge rolls.");
          ({ sheet } = dawned);
        },
        getState: () => projection(sheet, refused),
      };
    });
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "character-sheet-weapon-dawn-use.mbt.qnt",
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
