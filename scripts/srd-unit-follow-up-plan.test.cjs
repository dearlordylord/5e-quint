const assert = require("node:assert/strict");
const {
  followUpPlanForClaim,
  followUpPlanIssues,
  validateSrdUnitInventory,
} = require("./srd-unit-inventory.cjs");

function runSelfTest() {
  const claim = {
    followUpTasks: [{ id: "fixture-task-a" }, { id: "fixture-task-b" }],
  };
  for (const finalDisposition of [
    "level-3-follow-up-required",
    "level-4-follow-up-required",
    "class-progression-follow-up-required",
  ]) {
    const row = { id: "fixture-row", finalDisposition };
    for (const nextAction of [
      "Promote or explicitly close",
      "",
      "Display text changed",
    ]) {
      assert.deepEqual(
        followUpPlanIssues(
          { ...row, nextAction, followUpPlan: { kind: "unassigned" } },
          undefined,
        ),
        [],
      );
      assert.deepEqual(
        followUpPlanIssues(
          { ...row, nextAction, followUpPlan: followUpPlanForClaim(claim) },
          claim,
        ),
        [],
      );
      assert.equal(
        followUpPlanIssues({ ...row, nextAction }, undefined).length,
        1,
      );
    }
    for (const followUpPlan of [
      { kind: "claim-tasks", taskIds: [] },
      { kind: "claim-tasks", taskIds: ["invented-task"] },
      { kind: "claim-tasks", taskIds: ["fixture-task-a"] },
      { kind: "unassigned" },
      {
        kind: "claim-tasks",
        taskIds: ["fixture-task-a", "fixture-task-b"],
        note: "extra state",
      },
    ]) {
      assert.equal(
        followUpPlanIssues({ ...row, followUpPlan }, claim).length,
        1,
      );
    }
    assert.equal(
      followUpPlanIssues(
        { ...row, followUpPlan: followUpPlanForClaim(claim) },
        undefined,
      ).length,
      1,
    );
  }
  const row = {
    id: "fixture-row",
    candidateUnitId: "fixture-unit",
    finalDisposition: "class-progression-follow-up-required",
    nextAction: "Promote a convincing but fictional task",
    followUpPlan: {
      kind: "claim-tasks",
      taskIds: ["fixture-task-a", "fixture-task-b"],
    },
  };
  const report = { rows: [row], recommendedBatches: [] };
  const planIssues = (claims) =>
    validateSrdUnitInventory(report, claims).filter((issue) =>
      issue.includes("followUpPlan"),
    );
  assert.deepEqual(
    planIssues([{ collectionId: "srd-5.2.1", unitId: "fixture-unit", claim }]),
    [],
  );
  for (const claims of [
    [],
    [{ collectionId: "other-collection", unitId: "fixture-unit", claim }],
    [{ collectionId: "srd-5.2.1", unitId: "another-unit", claim }],
    [
      {
        collectionId: "srd-5.2.1",
        unitId: "fixture-unit",
        claim: { followUpTasks: [{ id: "changed-task" }] },
      },
    ],
  ]) {
    assert.equal(planIssues(claims).length, 1);
  }
  assert.deepEqual(followUpPlanForClaim(undefined), { kind: "unassigned" });
  assert.deepEqual(followUpPlanForClaim({ followUpTasks: [] }), {
    kind: "unassigned",
  });
  assert.deepEqual(
    followUpPlanIssues(
      { id: "fixture-complete", finalDisposition: "evidence-present" },
      undefined,
    ),
    [],
  );
  assert.equal(
    followUpPlanIssues(
      {
        id: "fixture-complete",
        finalDisposition: "evidence-present",
        followUpPlan: { kind: "unassigned" },
      },
      undefined,
    ).length,
    1,
  );
}

if (require.main === module) {
  runSelfTest();
  console.log("SRD Unit follow-up plan self-test OK.");
}
module.exports = { runSelfTest };
