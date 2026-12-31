// Takes the handwritten rules and hides every effect in them, so that the kernel
// has to play the frozen fights without reading what a rule does.
import { Schema } from "effect";
import type { Words } from "./host";
import { entries } from "./words";

entries.contract = {
  fields: Schema.Struct({ kind: Schema.Literal("contract"), says: Schema.Any }),
  tells({ says }) {
    if (says.kind === "damage") return { damage: true };
    if (says.kind === "push" || says.kind === "take") return {};
    return {
      lasts: true,
      ...(says.kind === "change" ? { changes: [says.amount] } : {}),
      ...(says.kind === "resistance" ? { changes: ["damage_taken"] } : {}),
    };
  },
  damage: () => ({ amount: "contract", type: "fire" }),
  meanwhile: ({ says }) => [says],
  *now({ says }, id, tools) {
    const { cause, push, take } = tools;
    // Only for the control in which damage doesn't say that it is damage.
    if (says.kind === "damage")
      return yield* (tools as any).hurt(id, says.amount, says.type);
    const { instance, event } = cause;
    const people: any = {
      ...event?.who,
      ...{ me: [instance.on], source: [instance.source] },
    };
    if (says.kind === "take") take(id, says.action);
    else
      yield* push(id, people[says.awayFrom][0], says.upTo, people[says.by][0]);
  },
};
const words = (says: unknown): Words => ({ kind: "contract", says });

export function masked(at: any): any {
  if (typeof at !== "object" || at === null) return at;
  if (Array.isArray(at)) return at.map(masked);
  if (at.kind === "damage" && at.dealer)
    return { kind: "host", to: at.to, words: words(at) };
  if ((at.kind === "push" || at.kind === "take") && at.who)
    return { kind: "host", to: at.who, words: words(at) };
  if (at.kind === "give" && at.effect.kind !== "option")
    return { ...at, effect: { kind: "host", words: words(at.effect) } };
  if (at.kind === "change") {
    const { while: only, ...says } = at;
    return {
      ...{ kind: "give", effect: { kind: "host", words: words(says) } },
      ...(only ? { while: only } : {}),
    };
  }
  return Object.fromEntries(
    Object.entries(at).map(([key, value]) => [key, masked(value)]),
  );
}
