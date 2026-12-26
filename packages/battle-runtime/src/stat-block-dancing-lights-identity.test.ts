import { statBlockId } from "@dnd/shared/game-facts";
import { srdSurface } from "@dnd/surface/surface/surface-catalog";
import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import { StatBlockExecutionSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import { startBattle } from "./battle-start.ts";
import {
  battleId,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { BattleProcedureExecutionRef, combatantId } from "./identity.ts";
import {
  statBlockSpellProcedure,
  statBlockSpellProcedureInvocations,
} from "./stat-block-spell-invocation-selection.ts";
import { restoreAuthoredStatBlockExecutionAdmission } from "./stat-block-execution.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { isStatBlockSpellCastProcedureExecution } from "./stat-block-spell-invocation-dispatch.ts";

function greenHagBattle() {
  const statBlock = srdSurface.statBlocks.find(
    (record) => record.id === statBlockId("stat_block_green_hag"),
  );
  if (statBlock === undefined) throw new Error("Expected Green Hag record");
  const actorId = combatantId("green-hag");
  const started = startBattle({
    battleId: battleId("green-hag-dancing-lights"),
    combatants: [
      statBlockCreatureInit({
        combatantId: actorId,
        initiative: 20,
        statBlock,
      }),
    ],
  });
  if (Result.isFailure(started)) throw new Error("Expected Green Hag battle");
  const actor = started.success.state.combatants.get(actorId);
  if (actor?.origin.kind !== "statBlock")
    throw new Error("Expected Stat Block actor");
  return {
    actor,
    actorId,
    statBlock,
    session: started.success,
    execution: actor.origin.execution,
  };
}

it("saves and restores the real Green Hag with both independently selectable Dancing Lights forms", () => {
  const { execution, session, actorId, statBlock } = greenHagBattle();
  const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
    execution,
  );
  const decoded = Schema.decodeUnknownSync(StatBlockExecutionSnapshotSchema)(
    JSON.parse(JSON.stringify(encoded)),
  );
  const lights = statBlockSpellProcedureInvocations(execution).filter(
    (invocation) =>
      invocation.procedure === "movableLightManifestation" &&
      invocation.operation === "create",
  );
  expect(lights.map((invocation) => invocation.form).sort()).toEqual([
    "combinedMediumForm",
    "separateLights",
  ]);
  expect(
    new Set(lights.map((invocation) => invocation.sourceProcedureRef)).size,
  ).toBe(2);
  for (const invocation of lights) {
    expect(
      statBlockSpellProcedure(execution, invocation.sourceProcedureRef),
    ).toEqual(invocation);
  }
  const restored = restoreAuthoredStatBlockExecutionAdmission({
    state: session.state,
    actorId,
    statBlock,
    unitCatalog: unitLibrary,
    snapshot: decoded,
  });
  expect(Result.isSuccess(restored)).toBe(true);
  if (Result.isFailure(restored))
    throw new Error("Expected restored Green Hag");
  expect(
    statBlockSpellProcedureInvocations(restored.success.execution),
  ).toEqual(statBlockSpellProcedureInvocations(execution));
});

function changeLightDispatch(
  encoded: unknown,
  change: (executions: unknown[]) => unknown[],
) {
  const saved: unknown = JSON.parse(JSON.stringify(encoded));
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null) return;
    const executions: unknown = Reflect.get(node, "executions");
    if (
      Array.isArray(executions) &&
      executions.some(
        (entry: unknown) =>
          typeof entry === "object" &&
          entry !== null &&
          Reflect.get(entry, "procedure") === "movableLightManifestation",
      )
    ) {
      Reflect.set(node, "executions", change(executions));
      return;
    }
    for (const child of Object.values(node)) visit(child);
  };
  visit(saved);
  return saved;
}

it.each(["duplicate form", "reposition", "missing form"])(
  "rejects persisted light dispatch corruption: %s",
  (corruption) => {
    const { execution } = greenHagBattle();
    const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
      execution,
    );
    const forged = changeLightDispatch(encoded, (executions) => {
      const first: unknown = executions[0];
      if (typeof first !== "object" || first === null)
        throw new Error("Expected light execution");
      if (corruption === "duplicate form") return [first, first];
      if (corruption === "reposition")
        Reflect.set(first, "operation", "reposition");
      else Reflect.deleteProperty(first, "form");
      return executions;
    });
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockExecutionSnapshotSchema)(forged),
      ),
    ).toBe(true);
  },
);

it("refuses to restore a unique subset that omits the other authored light form", () => {
  const { execution, session, actorId, statBlock } = greenHagBattle();
  const encoded = Schema.encodeSync(StatBlockExecutionSnapshotSchema)(
    execution,
  );
  const saved = changeLightDispatch(encoded, (executions) =>
    executions.slice(0, 1),
  );
  const snapshot = Schema.decodeUnknownSync(StatBlockExecutionSnapshotSchema)(
    saved,
  );
  expect(
    Result.isFailure(
      restoreAuthoredStatBlockExecutionAdmission({
        state: session.state,
        actorId,
        statBlock,
        unitCatalog: unitLibrary,
        snapshot,
      }),
    ),
  ).toBe(true);
});

it("requires an ordered, complete creation selector in canonical light references", () => {
  const { execution } = greenHagBattle();
  const lights = statBlockSpellProcedureInvocations(execution).filter(
    (invocation) =>
      invocation.procedure === "movableLightManifestation" &&
      invocation.operation === "create",
  );
  for (const light of lights) {
    expect(
      Schema.is(BattleProcedureExecutionRef)(light.sourceProcedureRef),
    ).toBe(true);
    const wire: Record<string, unknown> = JSON.parse(light.sourceProcedureRef);
    const { operation: _operation, form: _form, ...oldRef } = wire;
    const invalid = [
      JSON.stringify(oldRef),
      JSON.stringify({ ...oldRef, operation: "create" }),
      JSON.stringify({ ...oldRef, form: light.form }),
      JSON.stringify({ ...wire, operation: "reposition" }),
      JSON.stringify({ ...wire, form: "unknown" }),
      JSON.stringify({ ...wire, procedure: "afterHitDamage" }),
      JSON.stringify({ ...wire, extra: true }),
      JSON.stringify(Object.fromEntries(Object.entries(wire).reverse())),
      light.sourceProcedureRef.replace(/}$/, ',"form":"separateLights"}'),
    ];
    for (const reference of invalid)
      expect(Schema.is(BattleProcedureExecutionRef)(reference)).toBe(false);
  }
});

it("never admits repositioning as an initial Stat Block casting", () => {
  const { execution } = greenHagBattle();
  const lights = statBlockSpellProcedureInvocations(execution).filter(
    (invocation) =>
      invocation.procedure === "movableLightManifestation" &&
      invocation.operation === "create",
  );
  expect(lights).toHaveLength(2);
  for (const light of lights) {
    expect(isStatBlockSpellCastProcedureExecution(light)).toBe(true);
    const forged = { ...light };
    Reflect.set(forged, "operation", "reposition");
    expect(isStatBlockSpellCastProcedureExecution(forged)).toBe(false);
  }
});
