import assert from "node:assert/strict";

import {
  resolveNonHitDamage,
  type AppliedNonHitDamage,
  type NonHitDamageHost,
  type NonHitDamageRequest,
} from "../../../../../packages/battle-runtime/src/non-hit-damage.ts";

type Target = Readonly<{ hp: number; tempHp: number }>;
type Applied = AppliedNonHitDamage<string, number, Target>;
type Request = NonHitDamageRequest<string, number>;

function play() {
  const observed: Applied["receipt"][] = [];
  let state: Target = { hp: 22, tempHp: 4 };
  let writes = 0;

  function prepare(
    proposal: Request,
  ): NonHitDamageHost<string, number, Target, Applied> {
    let prepared: Request | undefined = proposal;
    return {
      applyOnce(request) {
        if (
          prepared === undefined ||
          request.sourceId !== prepared.sourceId ||
          request.targetId !== prepared.targetId ||
          request.amount !== prepared.amount
        ) {
          return undefined;
        }
        const { sourceId, targetId, amount } = prepared;
        prepared = undefined;
        const tempLoss = Math.min(state.tempHp, amount);
        const hpLoss = Math.min(state.hp, amount - tempLoss);
        state = { hp: state.hp - hpLoss, tempHp: state.tempHp - tempLoss };
        writes++;
        return { state, receipt: { sourceId, targetId, amount, hpLoss } };
      },
      withoutResponse(applied) {
        return applied;
      },
      respondToDamage(applied) {
        observed.push(applied.receipt);
        return applied;
      },
    };
  }

  const zero = { sourceId: "druid", targetId: "mover", amount: 0 };
  const spike = { ...zero, amount: 4 };
  const zeroReceipt = { ...zero, hpLoss: 0 };
  const absorbed = { ...spike, hpLoss: 0 };
  const unabsorbed = { ...spike, hpLoss: 4 };

  function checkApplication(
    stage: string,
    result: ReturnType<
      typeof resolveNonHitDamage<string, number, Target, Applied>
    >,
    expectedApplied: Applied,
    expectedNotifications: readonly Applied["receipt"][],
    expectedWrites: number,
    missingNotificationMessage?: string,
  ) {
    console.log(
      JSON.stringify({ stage, result, notifications: observed, writes }),
    );
    assert.deepEqual(state, expectedApplied.state);
    assert.deepEqual(result, { tag: "resolved", result: expectedApplied });
    assert.equal(writes, expectedWrites);
    assert.deepEqual(
      observed,
      expectedNotifications,
      missingNotificationMessage,
    );
  }

  checkApplication(
    "zero",
    resolveNonHitDamage(zero, prepare(zero)),
    { state: { hp: 22, tempHp: 4 }, receipt: zeroReceipt },
    [],
    1,
  );

  const firstAdmission = prepare(spike);
  checkApplication(
    "absorbed",
    resolveNonHitDamage(spike, firstAdmission),
    { state: { hp: 22, tempHp: 0 }, receipt: absorbed },
    [absorbed],
    2,
    "A positive amount must notify after Temporary HP absorbs it",
  );

  const beforeRepeat = { state, writes, notifications: observed.length };
  const repeated = resolveNonHitDamage(spike, firstAdmission);
  console.log(JSON.stringify({ stage: "repeat", result: repeated, writes }));
  assert.deepEqual(repeated, { tag: "rejected" });
  assert.equal(state, beforeRepeat.state);
  assert.equal(writes, beforeRepeat.writes);
  assert.equal(observed.length, beforeRepeat.notifications);

  checkApplication(
    "fresh",
    resolveNonHitDamage(spike, prepare(spike)),
    { state: { hp: 18, tempHp: 0 }, receipt: unabsorbed },
    [absorbed, unabsorbed],
    3,
  );
}

play();
