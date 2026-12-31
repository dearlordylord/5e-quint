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
  const zeroResult = resolveNonHitDamage(zero, prepare(zero));
  const zeroNotifications = observed.slice();

  const firstAdmission = prepare(spike);
  const firstResult = resolveNonHitDamage(spike, firstAdmission);
  const firstNotifications = observed.slice();
  const beforeRepeat = { state, writes, notifications: observed.length };
  const repeated = resolveNonHitDamage(spike, firstAdmission);
  assert.deepEqual(repeated, { tag: "rejected" });
  assert.equal(state, beforeRepeat.state);
  assert.equal(writes, beforeRepeat.writes);
  assert.equal(observed.length, beforeRepeat.notifications);

  const secondResult = resolveNonHitDamage(spike, prepare(spike));
  const secondNotifications = observed.slice(beforeRepeat.notifications);

  return {
    zero: { result: zeroResult, notifications: zeroNotifications },
    first: { result: firstResult, notifications: firstNotifications },
    repeated: { result: repeated, writes: beforeRepeat.writes },
    fresh: { result: secondResult, notifications: secondNotifications },
    totalWrites: writes,
  };
}

const observed = play();
console.log(JSON.stringify(observed));
const zero = { sourceId: "druid", targetId: "mover", amount: 0, hpLoss: 0 };
const absorbed = { ...zero, amount: 4 };
const unabsorbed = { ...absorbed, hpLoss: 4 };

assert.deepEqual(observed.zero, {
  result: {
    tag: "resolved",
    result: { state: { hp: 22, tempHp: 4 }, receipt: zero },
  },
  notifications: [],
});
assert.deepEqual(observed.fresh, {
  result: {
    tag: "resolved",
    result: { state: { hp: 18, tempHp: 0 }, receipt: unabsorbed },
  },
  notifications: [unabsorbed],
});
assert.equal(observed.totalWrites, 3);
assert.deepEqual(observed.first.result, {
  tag: "resolved",
  result: { state: { hp: 22, tempHp: 0 }, receipt: absorbed },
});
assert.deepEqual(
  observed.first.notifications,
  [absorbed],
  "A positive amount must notify after Temporary HP absorbs it",
);
