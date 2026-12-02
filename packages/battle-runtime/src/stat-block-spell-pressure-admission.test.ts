import { readFileSync } from "node:fs";
import {
  discoverSrdStatBlocks,
  SRD_STAT_BLOCK_SOURCE_PATHS,
} from "../../../scripts/srd521-stat-block-parity.ts";
import type { StatBlockProcedurePressureSourceAuthority } from "./stat-block-procedure-pressure.ts";
import { statBlockId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { analyzeStatBlockProcedurePressure } from "./stat-block-procedure-pressure.ts";
import {
  isolatedSpellcastingAdmission,
  spellcastingIsolationBase,
} from "./stat-block-spellcasting-admission.test-support.ts";
import { unitLibrary } from "./battle-runtime.test-support.ts";

test("pressure dispositions consume canonical admission without changing structural rows", () => {
  const records = srdStatBlockCollection.statBlocks;
  const discovery = discoverSrdStatBlocks(
    SRD_STAT_BLOCK_SOURCE_PATHS.map((sourcePath) => ({
      sourcePath,
      contents: readFileSync(
        new URL(`../../../${sourcePath}`, import.meta.url),
        "utf8",
      ),
    })),
  );
  expect(discovery.issues).toEqual([]);
  const sourceAuthority: StatBlockProcedurePressureSourceAuthority = {
    identities: discovery.identities.map(({ name, occurrences }) => {
      const [first, ...remaining] = occurrences;
      if (first === undefined)
        throw new Error("Proved source discovery requires an anchor");
      return {
        name,
        anchors: [first.anchor, ...remaining.map(({ anchor }) => anchor)],
      };
    }),
  };
  const structural = analyzeStatBlockProcedurePressure(
    records,
    sourceAuthority,
    { kind: "unavailable" },
  );
  const isolationBase = spellcastingIsolationBase();
  const admitted = analyzeStatBlockProcedurePressure(records, sourceAuthority, {
    kind: "available",
    admit: (input) => {
      const result = isolatedSpellcastingAdmission({
        ...input,
        isolationBase,
        unitCatalog: unitLibrary,
      });
      return Result.mapError(result, (failure) => failure.kind);
    },
  });
  expect(
    admitted.occurrences.map(({ disposition: _disposition, ...row }) => row),
  ).toEqual(
    structural.occurrences.map(({ disposition: _disposition, ...row }) => row),
  );
  expect(admitted.occurrences).toHaveLength(2601);
  const groups = admitted.occurrences.filter(
    (row) =>
      row.kind === "spellcastingGroup" && row.disposition.kind === "executable",
  );
  expect(groups).toHaveLength(107);
  const structuralByRowId = new Map(
    structural.occurrences.map((row) => [row.rowId, row]),
  );
  const executableReferences = admitted.occurrences.filter(
    (row) =>
      row.kind === "spellReference" && row.disposition.kind === "executable",
  );
  const restrictedReferences = executableReferences.filter(({ rowId }) => {
    const disposition = structuralByRowId.get(rowId)?.disposition;
    if (
      disposition?.kind !== "missingOwner" ||
      disposition.surfaceShape.kind !== "spellReference"
    ) {
      throw new Error(`Expected structural spell-reference facts for ${rowId}`);
    }
    return disposition.surfaceShape.restrictionPresence === "present";
  });
  expect(executableReferences.length - restrictedReferences.length).toBe(101);
  expect(restrictedReferences).toMatchObject([
    {
      witness: {
        statBlockId: statBlockId("stat_block_oni"),
        location: {
          kind: "spellReference",
          section: "bonusActions",
          procedureOrdinal: 1,
          groupOrdinal: 1,
          spellOrdinal: 1,
        },
      },
      disposition: {
        kind: "executable",
        owner:
          "battle-runtime self-only at-will Stat Block condition invocation",
        runtimeShape: "spellInvocation",
      },
    },
  ]);
});
