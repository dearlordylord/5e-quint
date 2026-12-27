const SPEND_START = "function finishSelfBonusActionHealingUnitFeature(";
const SPEND_END = "\nexport function resolveOngoingFeatureUnitFeature(";
const REFILL_START = "function resetPerTurnCharacterResources(";
const SPEND = "          ? spendCharacterResourceUse(candidate)";
const REFILL = "          ? { ...resource, usedThisTurn: false }";

function replaceOnce(source, start, end, needle, replacement, declaration) {
  if (source.includes("export const resourceLedger")) throw new Error("Resource plants must be isolated, not stacked");
  const from = source.indexOf(start);
  const to = end === null ? source.length : source.indexOf(end, from + start.length);
  if (from < 0 || to < 0 || source.indexOf(start, from + start.length) !== -1) {
    throw new Error("Resource plant requires exactly one named source function");
  }
  const target = source.slice(from, to);
  const matches = target.split(needle).length - 1;
  if (matches !== 1) throw new Error(`Resource plant expected one source branch, found ${matches}`);
  return { source: source.slice(0, from) + target.replace(needle, replacement) + source.slice(to) + declaration, matches };
}

/** pool and actor are copied from the real healthy fixture, never guessed IDs. */
export function plantSecondWindResourceFault(source, { fault, actor, pool }) {
  if (typeof actor !== "string" || !actor || typeof pool !== "string" || !pool) throw new TypeError("Source plant needs actual scalar actor/pool identities");
  const quotedPool = JSON.stringify(pool), quotedActor = JSON.stringify(actor);
  if (fault === "no-payment" || fault === "extra-credit") {
    const faulty = fault === "no-payment" ? "candidate"
      : "{ ...candidate, usesRemaining: (candidate.usesRemaining + 1) as typeof candidate.usesRemaining }";
    const replacement = `          ? (candidate.resourcePoolRef === ${quotedPool} && input.subject.actorId === ${quotedActor}\n`
      + `              ? (resourceLedgerSpendProbe.reached++, ${faulty})\n`
      + "              : spendCharacterResourceUse(candidate))";
    return { ...replaceOnce(source, SPEND_START, SPEND_END, SPEND, replacement,
      "\nexport const resourceLedgerSpendProbe = { reached: 0 };\n"), probe: "resourceLedgerSpendProbe" };
  }
  if (fault === "own-turn-refill") {
    const replacement = `          ? (resource.resourcePoolRef === ${quotedPool} && combatant.combatantId === ${quotedActor}\n`
      + "              ? (resourceLedgerRefillProbe.reached++, { ...resource, usedThisTurn: false, usesRemaining: 2 as typeof resource.usesRemaining })\n"
      + "              : { ...resource, usedThisTurn: false })";
    return { ...replaceOnce(source, REFILL_START, null, REFILL, replacement,
      "\nexport const resourceLedgerRefillProbe = { reached: 0 };\n"), probe: "resourceLedgerRefillProbe" };
  }
  throw new TypeError(`Unknown Second Wind source fault: ${fault}`);
}
