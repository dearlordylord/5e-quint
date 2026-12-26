import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const real = await import(pathToFileURL(process.env.ORACLE_REAL_ENGINE).href);
export const { sdk, cc, types, gameFacts } = real;
let audit;

export function configureDodgeOmission(omit = false) {
  audit = { omit, dodges: [], injections: 0, acceptedRolls: [], refusedRolls: [] };
  return audit;
}

export const br = {
  ...real.br,
  settleBattleRuntimeTransaction(input) {
    const result = real.br.settleBattleRuntimeTransaction(input);
    const subject = input.operation.subject;
    for (const fill of input.operation.fills ?? []) {
      if (fill.kind !== "attackRoll") continue;
      if (result.tag === "invalid") audit.refusedRolls.push({ fill, reason: result.resolution.message });
      else audit.acceptedRolls.push(fill);
    }
    if (subject?.tag !== "action" || subject.action !== "dodge" || result.tag !== "settled") return result;
    const target = result.session.state.combatants.get(subject.actorId);
    assert.equal(target.dodging, true, "the real engine accepted Dodge before the plant");
    audit.dodges.push({ actorId: subject.actorId, beforePlant: target.dodging, afterPlant: !audit.omit });
    if (!audit.omit) return result;
    audit.injections++;
    const state = result.session.state;
    return {
      ...result,
      session: { ...result.session, state: { ...state,
        combatants: new Map(state.combatants).set(subject.actorId, { ...target, dodging: false }),
      } },
    };
  },
};
