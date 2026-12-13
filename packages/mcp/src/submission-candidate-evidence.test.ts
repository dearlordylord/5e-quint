import { submissionBattleRepresentativeResults } from "../test-support/cross-boundary-battle.ts";

import { describe, expect, test } from "vitest";

import evaluationInventoryJson from "../../../plugins/dnd-srd-oracle/evals/evaluation-inventory.json" with { type: "json" };
import submissionSourceJson from "../../../plugins/dnd-srd-oracle/publication/submission-source.json" with { type: "json" };
import {
  buildSubmissionCandidateEvidence,
  sha256,
  validateSubmissionReviewCaseSelection,
} from "./submission-candidate-evidence.ts";

describe("submission candidate evidence", () => {
  test("collects candidate Battle evidence through named attacks and Reaction decisions", async () => {
    const cases = await submissionBattleRepresentativeResults("chatgpt");
    expect(cases.map((entry) => entry.tool)).toEqual([
      "discover_battle_acts",
      "attack",
      "provide_battle_input",
      "provide_battle_input",
      "provide_battle_input",
      "decline_reaction",
      "provide_battle_input",
    ]);
    expect(cases).toHaveLength(7);
    const regular = await submissionBattleRepresentativeResults();
    expect(regular.map((entry) => entry.tool)).toEqual([
      "discover_battle_acts",
      "fill_battle_hole",
      "fill_battle_hole",
      "fill_battle_hole",
      "fill_battle_hole",
    ]);
  });

  test("binds local candidate facts without promoting historical installed evidence", async () => {
    const first = await buildSubmissionCandidateEvidence({
      release: "a".repeat(40),
      publisherName: "Verified Publisher",
      generatedAt: "2026-09-19T20:00:00.000Z",
    });
    const second = await buildSubmissionCandidateEvidence({
      release: "a".repeat(40),
      publisherName: "Verified Publisher",
      generatedAt: "2026-09-19T21:00:00.000Z",
    });
    expect(first.fingerprint).toBe(second.fingerprint);
    expect(first.components).toEqual(second.components);
    expect(first.generatedAt).not.toBe(second.generatedAt);
    expect(first.schema).toBe("dnd.srd-oracle.submission-candidate.v3");
    expect(Object.keys(first.components).sort()).toEqual([
      "behaviorResults",
      "privacy",
      "publicMcpContract",
      "reviewPolicy",
      "submissionCaseInventory",
      "terms",
    ]);
    expect(first.fingerprint).toBe(
      sha256({
        release: first.release,
        publisherName: first.publisherName,
        components: first.components,
      }),
    );
    const selectedCases = submissionSourceJson.submissionReviewCaseIds.map(
      (id) => {
        const entry = evaluationInventoryJson.submissionReview.find(
          (item) => item.id === id,
        );
        if (entry === undefined) throw new Error("Missing submission case.");
        return entry;
      },
    );
    expect(first.components.submissionCaseInventory).toBe(
      sha256(selectedCases),
    );
    expect(first.components.submissionCaseInventory).not.toBe(
      sha256(
        selectedCases.map((entry, index) =>
          index === 0 ? { ...entry, prompt: `${entry.prompt} changed` } : entry,
        ),
      ),
    );
    expect(first.components).not.toHaveProperty("installedEvaluation");
  });

  test("requires exactly five positive and three negative unique submission cases", () => {
    expect(() =>
      validateSubmissionReviewCaseSelection({
        inventory: evaluationInventoryJson,
        source: submissionSourceJson,
      }),
    ).not.toThrow();

    for (const submissionReviewCaseIds of [
      [],
      submissionSourceJson.submissionReviewCaseIds.slice(1),
    ]) {
      expect(() =>
        validateSubmissionReviewCaseSelection({
          inventory: evaluationInventoryJson,
          source: { ...submissionSourceJson, submissionReviewCaseIds },
        }),
      ).toThrow("five positive and three negative");
    }

    const wrongKinds = structuredClone(evaluationInventoryJson);
    const firstReviewCase = wrongKinds.submissionReview[0];
    if (firstReviewCase === undefined) throw new Error("Missing review case.");
    firstReviewCase.kind = "negative";
    expect(() =>
      validateSubmissionReviewCaseSelection({
        inventory: wrongKinds,
        source: submissionSourceJson,
      }),
    ).toThrow("five positive and three negative");

    const duplicateInventory = structuredClone(evaluationInventoryJson);
    const duplicateCase = duplicateInventory.submissionReview[0];
    if (duplicateCase === undefined) throw new Error("Missing review case.");
    duplicateInventory.submissionReview.push(duplicateCase);
    expect(() =>
      validateSubmissionReviewCaseSelection({
        inventory: duplicateInventory,
        source: submissionSourceJson,
      }),
    ).toThrow("duplicate ids");
  });
});
