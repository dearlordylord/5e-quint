import { describe, expect, test } from "vitest";
import { srdStatBlockCollection } from "../packages/surface/src/surface/stat-block-catalog.ts";

import {
  collectRestrictedInvocationClassificationRows,
  currentRestrictedInvocationDeltaEvidence,
  validateRestrictedInvocationDeltaEvidence,
} from "./stat-block-restricted-invocation-deltas.ts";

describe("restricted Stat Block invocation delta evidence", () => {
  test("proves the reconciliation-row bijection and aggregate classification", () => {
    const result = currentRestrictedInvocationDeltaEvidence(process.cwd());
    if (result.tag === "invalid") {
      throw new Error(JSON.stringify(result.issues));
    }

    expect(result.evidence).toMatchObject({
      reconciliation: {
        occurrenceCount: 2728,
        familyCount: 34,
        residualRowCount: 19,
        residualRecordCount: 18,
        executableRestrictedRowCount: 1,
        initializationOwnedRowCount: 2,
        tableWorldContinuationRowCount: 1,
        restrictedInvocationDisposition: "missingOwner",
      },
      classification: {
        rowCount: 23,
        recordCount: 21,
        deltaVocabularyCount: 11,
        deltaOccurrenceCount: 49,
      },
    });
    expect(result.evidence.classification.deltaKindCounts).toEqual([
      { kind: "transformation_form_creature_type_limit", count: 12 },
      { kind: "temporary_hit_points", count: 12 },
      { kind: "concentration_requirement", count: 12 },
      { kind: "effect_termination", count: 2 },
      { kind: "created_substance_substitution", count: 1 },
      { kind: "duration_override", count: 2 },
      { kind: "target_limit", count: 3 },
      { kind: "movement_trace_suppression", count: 1 },
      { kind: "appearance_options", count: 1 },
      { kind: "armor_class_already_includes_effect", count: 2 },
      { kind: "application_timing", count: 1 },
    ]);

    const serialized = JSON.stringify(result.evidence);
    for (const forbidden of [
      "rowId",
      "statBlockId",
      "spellId",
      "authoredExpression",
      "provenance",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  test("detects missing and multiply classified row evidence", () => {
    const rows = collectRestrictedInvocationClassificationRows(
      srdStatBlockCollection.statBlocks,
    );
    const oniRowId =
      'stat-block-248:{"kind":"spellReference","section":"bonusActions","procedureOrdinal":1,"groupOrdinal":1,"spellOrdinal":1}';
    const initializationRows = rows
      .filter(
        ({ deltas }) =>
          deltas.length === 1 &&
          deltas[0].kind === "armor_class_already_includes_effect",
      )
      .map(({ rowId }) => rowId);
    const continuationRowId =
      'stat-block-157:{"kind":"spellReference","section":"actions","procedureOrdinal":5,"groupOrdinal":2,"spellOrdinal":1}';
    const residualFamily = {
      state: "missingOwner",
      occurrenceCount: 19,
      statBlockCount: 18,
      memberRowIds: rows
        .map(({ rowId }) => rowId)
        .filter(
          (id) =>
            id !== oniRowId &&
            id !== continuationRowId &&
            !initializationRows.includes(id),
        ),
    };
    const reconciliation = {
      reconciliationOccurrenceCount: 2728,
      reconciliationFamilyCount: 34,
      tableWorldContinuationFamily: {
        state: "tableWorldContinuation",
        occurrenceCount: 1,
        statBlockCount: 1,
        memberRowIds: [continuationRowId],
      },
      initializationFamily: {
        state: "initializationOwned",
        occurrenceCount: 2,
        statBlockCount: 2,
        memberRowIds: initializationRows,
      },
      residualFamily,
      executableFamily: {
        state: "executable",
        occurrenceCount: 1,
        statBlockCount: 1,
        memberRowIds: [oniRowId],
      },
    };

    const staleDenominator = validateRestrictedInvocationDeltaEvidence({
      ...reconciliation,
      reconciliationOccurrenceCount: 2712,
      rows,
    });
    expect(staleDenominator).toMatchObject({
      tag: "invalid",
      issues: expect.arrayContaining([
        { kind: "reconciliationOccurrenceCountMismatch", actual: 2712 },
      ]),
    });

    const wrongContinuation = validateRestrictedInvocationDeltaEvidence({
      ...reconciliation,
      tableWorldContinuationFamily: {
        ...reconciliation.tableWorldContinuationFamily,
        memberRowIds: [oniRowId],
      },
      rows,
    });
    expect(wrongContinuation).toMatchObject({
      tag: "invalid",
      issues: expect.arrayContaining([
        { kind: "tableWorldContinuationRestrictedFamilyMismatch" },
      ]),
    });

    const missing = validateRestrictedInvocationDeltaEvidence({
      ...reconciliation,
      residualFamily: {
        ...residualFamily,
        memberRowIds: residualFamily.memberRowIds.slice(1),
      },
      rows,
    });
    expect(missing).toMatchObject({
      tag: "invalid",
      issues: expect.arrayContaining([
        expect.objectContaining({ kind: "unexpectedClassificationRow" }),
      ]),
    });

    const first = rows[0];
    if (first === undefined) {
      throw new Error("Expected restricted invocation rows.");
    }
    const duplicate = validateRestrictedInvocationDeltaEvidence({
      ...reconciliation,
      rows: [...rows, first],
    });
    expect(duplicate).toMatchObject({
      tag: "invalid",
      issues: expect.arrayContaining([
        expect.objectContaining({ kind: "duplicateClassificationRow" }),
      ]),
    });
  });
});
