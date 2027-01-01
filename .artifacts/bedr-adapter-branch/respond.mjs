import { kernelOf } from "../bedr-authoring-resume/host.mjs";

export function* respond(rules, host, grant, path, event) {
  const instance = { ...grant, rule: grant.response };
  const selected = kernelOf(rules, {
    ...host,
    rulesInForce: () => [instance],
    *push(cause, push) {
      if (grant.plan.pushCost === "free") return yield* host.push(cause, push);
      if (grant.plan.pushCost !== "targetReaction")
        throw Error("Missing push price");
      const cost = { pay: ["reaction"] };
      if (!host.canPay(push.who, cost, instance))
        throw Error("Reaction already spent");
      yield* host.pay(cause, push.who, cost, () => host.push(cause, push));
    },
  });
  const left = yield* selected.happened([...path, grant.response], [event]);
  if (left.length) throw Error("Deferred response outside this probe");
}
