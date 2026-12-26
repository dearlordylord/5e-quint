export function plantSurge(source, identity) {
  const start = source.indexOf("export function resolveExtraActionGrantUnitFeature(");
  const end = source.indexOf("\nexport function resolveSelfBonusActionHealingUnitFeature(", start);
  if (start < 0 || end < 0 || source.indexOf("export function resolveExtraActionGrantUnitFeature(", start + 1) >= 0) throw Error("expected one resolver");
  const body = source.slice(start, end), needle = "currentTurnResources: granted.success,";
  const matches = body.split(needle).length - 1;
  if (matches !== 1) throw Error(`expected one install, got ${matches}`);
  for (const key of ["actor", "procedure", "pool"]) if (typeof identity[key] !== "string" || !identity[key]) throw Error(`missing ${key}`);
  const replacement = `currentTurnResources: (() => {
    if (input.subject.actorId !== ${JSON.stringify(identity.actor)} || input.subject.procedureRef !== ${JSON.stringify(identity.procedure)} || resource.resourcePoolRef !== ${JSON.stringify(identity.pool)}) return granted.success;
    const before = input.state.currentTurnResources.actionResources;
    const after = granted.success.actionResources;
    if (after.length !== before.length + 1 || !before.every((entry, i) => entry === after[i])) throw Error("Surge plant prefix mismatch");
    const added = after[before.length];
    if (added.kind !== "action" || added.source !== "unit" || added.sourceOwnerId !== input.subject.actorId || added.sourceProcedureRef !== input.subject.procedureRef || added.restriction !== unitFeature.restriction) throw Error("Surge plant new action mismatch");
    attackSurgeProbe.reached++;
    return { ...granted.success, actionResources: [...after, { ...added }] };
  })(),`;
  return { matches, source: source.slice(0, start) + body.replace(needle, replacement) + source.slice(end) + "\nexport const attackSurgeProbe = { reached: 0 };\n" };
}
