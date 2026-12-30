import { LawViolation } from "./laws.mjs";

// SRD5.2.1 playing-the-game:695,1100: one Reaction until your next turn starts.
// monsters-A-Z:11143 gives Marilith one every turn;9765 gives Hydra extra OA
// Reactions. That allowance, other monsters and other payments remain uncovered.
const CLASSES = new Set(["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]);
const ORDINARY_MONSTERS = new Set(["goblin_warrior", "skeleton", "ogre", "brown_bear", "giant_eagle", "specter", "ape", "mage", "cultist_fanatic"]);
const SELECTION = ["procedureRef", "attackAbility", "attackDamageType", "weaponDelivery", "ammunitionMagicBonus", "statBlockDamageSelection", "statBlockAttackType"];
const canonical = (v) => JSON.stringify(v, (_, item) => item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]])) : item);
const selection = (v) => JSON.parse(canonical(Object.fromEntries(SELECTION.filter((key) => v?.[key] !== undefined).map((key) => [key, v[key]]))));
const sameSelection = (a, b) => canonical(selection(a)) === canonical(selection(b));
const active = (state) => state.interruptStack?.at(-1)?.frame?.activeInterrupt?.subject;
const actor = (snapshot) => snapshot.currentActorId ?? snapshot.actor;

function profile(sheet) {
  if (sheet.monster === "marilith") return "every-turn";
  if (sheet.monster ? ORDINARY_MONSTERS.has(sheet.monster) : CLASSES.has(sheet.class)) return "ordinary";
  return "uncovered";
}

function mismatch(ledger, responder, reason, transition, expected, observed) {
  return { ...ledger, mismatch: ledger.mismatch ?? { responder, reason, ordinal: ledger.ordinal,
    actor: actor(transition.afterSnapshot), round: Number(transition.afterSnapshot.round),
    choice: transition.operation.fill?.value?.choice?.kind ?? transition.operation.subject?.command ?? "ordinary",
    expected, observed } };
}

/** Opening expectation comes from the admitted sheet's rule, never its availability flag. */
export function initialReactions(roster, sheets, state, snapshot, admissions) {
  let ledger = { ordinal: 0, rows: {}, mismatch: null,
    counts: { views: 0, resolves: 0, declines: 0, debits: 0, resets: 0, refunds: 0 }, uncovered: {} };
  for (const { id } of roster) {
    const sheet = sheets[id], ownProfile = profile(sheet);
    const retaliation5 = sheet.class === "barbarian" && sheet.level >= 10
      && sheet.subclass === "barbarian_path_of_the_berserker" && sheet.weapon === "longsword";
    const shield = admissions.filter((entry) => entry.responder === id).map(({ responder, procedureRef, scopeRef, spellId, access, slotPool, slotLevel, className, classLevel }) =>
      ({ responder, procedureRef, scopeRef, spellId, access, slotPool, slotLevel, className, classLevel }));
    ledger.rows[id] = { profile: ownProfile, status: ownProfile === "uncovered" ? "uncovered" : "free", retaliation5, shield, pending: null };
    if (ownProfile === "uncovered") ledger.uncovered[`profile:${sheet.monster ?? sheet.class ?? "unknown"}`] = 1;
    else if (state.combatants.get(id)?.reactionAvailable !== true)
      ledger = mismatch(ledger, id, "opening allowance", { afterSnapshot: snapshot, operation: {} }, true, state.combatants.get(id)?.reactionAvailable);
  }
  return ledger;
}

function uncovered(ledger, id, reason) {
  const row = ledger.rows[id];
  if (!row) return ledger;
  return { ...ledger, rows: { ...ledger.rows, [id]: { ...row, status: "uncovered", pending: null } },
    uncovered: { ...ledger.uncovered, [reason]: (ledger.uncovered[reason] ?? 0) + 1 } };
}

function resetAtStart(ledger, transition) {
  const { before, after, beforeSnapshot, afterSnapshot } = transition;
  const changed = actor(beforeSnapshot) !== actor(afterSnapshot) || beforeSnapshot.round !== afterSnapshot.round;
  const started = after.currentTurnStart === "started" && (changed || before.currentTurnStart !== "started");
  if (!started) return ledger;
  for (const [id, row] of Object.entries(ledger.rows)) {
    if (row.profile === "uncovered" || row.profile !== "every-turn" && id !== actor(afterSnapshot)) continue;
    const decision = transition.operation.fill?.value;
    if (transition.operation.kind === "interruptDecision" && decision.kind === "resolve" && decision.responderId === id
      || row.pending && matchesChild(transition.operation.subject, row.pending)) {
      ledger = uncovered(ledger, id, "boundary:combined-start-and-reaction");
      continue;
    }
    ledger.rows[id] = { ...row, status: "free", pending: null };
    ledger.counts.resets++;
  }
  return ledger;
}

function explicitOtherPayments(ledger, { offered, operation }) {
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (value.effectKind === "failed_saving_throw_reaction_reroll" && value.kind === "reroll")
      ledger = uncovered(ledger, value.reactorId, "payment:failed-saving-throw-reaction-reroll");
    for (const child of Object.values(value)) visit(child);
  }
  for (const fill of operation.fills ?? []) visit(fill);
  for (const hole of offered?.holes ?? []) if (hole.kind === "movement" && hole.acceptsNotTaken)
    ledger = uncovered(ledger, hole.actorId, "payment:forced-reaction-movement");
  return ledger;
}

function matchesChild(subject, pending) {
  return subject?.command === "retaliationAttack" && subject.reactorId === pending.responder
    && subject.targetId === pending.target && sameSelection(subject, pending.selection);
}

function continueRetaliation(ledger, transition) {
  const { operation, outcome, before, after } = transition;
  if (operation.kind !== "ordinarySubject") return ledger;
  for (const [id, row] of Object.entries(ledger.rows)) {
    const pending = row.pending;
    if (!pending || !matchesChild(operation.subject, pending)) continue;
    const targetFill = operation.fills.find((fill) => fill.kind === "targetChoice");
    if (!targetFill) continue;
    const facts = (targetFill.spatialFacts ?? []).filter((fact) => fact.kind === "attackTargetDistance"
      && fact.actorId === id && fact.targetId === pending.target && sameSelection(fact, pending.selection));
    const offeredTarget = transition.offered?.holes?.filter((hole) => hole.kind === "targetChoice" && hole.holeId === targetFill.holeId) ?? [];
    if (!matchesChild(active(before), pending) || !matchesChild(transition.offered?.replaySubject, pending)
      || offeredTarget.length !== 1 || targetFill.value !== pending.target || facts.length !== 1)
      return mismatch(ledger, id, "Retaliation target lineage", transition, pending.target, targetFill.value);
    const feet = Number(facts[0].distanceFeet);
    if (![5, 10].includes(feet)) { ledger = uncovered(ledger, id, `retaliation-distance:${feet}`); continue; }
    if (feet === 10) {
      const childOpen = after.interruptStack?.some((entry) => matchesChild(entry.frame?.activeInterrupt?.subject, pending))
        || matchesChild(outcome.frontier?.replaySubject, pending);
      const rolled = operation.fills.some((fill) => fill.kind === "attackRoll");
      if (childOpen || rolled) return mismatch(ledger, id, "out-of-reach Retaliation did not close before a roll", transition, "closed", "active or rolled");
      ledger.rows[id] = { ...row, status: "free", pending: null };
      ledger.counts.refunds++;
    } else ledger.rows[id] = { ...row, status: "spent", pending: null };
  }
  return ledger;
}

function acceptDecision(ledger, transition) {
  const { offered, operation } = transition;
  if (operation.kind !== "interruptDecision") return ledger;
  const fill = operation.fill, decision = fill.value, id = decision.responderId;
  ledger.ordinal++;
  const choices = offered?.choices ?? [];
  if (offered?.kind !== "interruptDecision" || fill.holeId !== offered.decisionHole.holeId
    || !choices.some((choice) => (choice.responderId ?? choice.subject?.reactorId
      ?? (choice.subject?.command === "releaseReadiedSpell" ? choice.subject.readiedSpellCasterId : undefined)) === id))
    return mismatch(ledger, id, "accepted decision was not offered", transition, "offered responder and hole", "unmatched");
  if (decision.kind === "decline") { ledger.counts.declines++; return ledger; }
  ledger.counts.resolves++;
  const command = decision.choice.kind, row = ledger.rows[id];
  if (decision.reactionCommand) {
    ledger = uncovered(ledger, decision.reactionCommand.controllerId, "payment:commanded-controller");
    return uncovered(ledger, id, "payment:commanded-responder");
  }
  const shield = command === "castTriggeredReactionSpell" && admittedShield(row, transition);
  if (!["opportunityAttack", "retaliationAttack"].includes(command) && !shield) return uncovered(ledger, id, `payment:${command}`);
  const matching = choices.filter((choice) => choice.kind === "nestedProcedure" && choice.subject.command === command
    && choice.subject.reactorId === id && sameSelection(choice.subject, decision.choice.selection));
  if (!shield && matching.length !== 1) return mismatch(ledger, id, "accepted weapon selection was not unique", transition, 1, matching.length);
  if (!row || row.status === "uncovered") return ledger;
  if (row.status !== "free") return mismatch(ledger, id, "second accepted Reaction before reset", transition, "free", row.status);
  if (command === "retaliationAttack" && (!row.retaliation5 || decision.choice.fills.length))
    return uncovered(ledger, id, "payment:unqualified-retaliation");
  ledger.counts.debits++;
  ledger.rows[id] = { ...row, status: "spent", pending: command === "retaliationAttack"
    ? { ordinal: ledger.ordinal, responder: id, target: matching[0].subject.targetId, selection: selection(decision.choice.selection) } : null };
  return ledger;
}

function admittedShield(row, { before, offered, operation }) {
  if (!row || row.shield.length !== 1) return false;
  const admitted = row.shield[0], decision = operation.fill.value, id = decision.responderId;
  const origin = before.combatants.get(id)?.origin, frame = before.interruptStack?.at(-1)?.frame;
  const bindings = origin?.execution?.procedureBindings.filter((binding) => binding.procedureRef === admitted.procedureRef) ?? [];
  const invocation = bindings.length === 1 && bindings[0].procedure.kind === "spellInvocation" ? bindings[0].procedure.execution : null;
  // The hit may come from a Reaction attack: then `actorId` is whose turn or movement it interrupts, and `reactorId` rolls.
  const attack = frame?.continuation?.subject;
  if (admitted.spellId !== "shield" || admitted.access !== "prepared" || admitted.slotPool !== "spellcasting" || admitted.slotLevel !== 1
    || admitted.className !== "wizard" || admitted.classLevel !== 5 || origin?.kind !== "character" || origin.execution.scopeRef !== admitted.scopeRef
    || origin.classLevels.length !== 1 || origin.classLevels[0].className !== "wizard" || Number(origin.classLevels[0].level) !== 5
    || invocation?.procedure !== "triggeredArmorDefense" || invocation.spellCombiningKey !== admitted.spellId || invocation.access.tag !== admitted.access
    || invocation.resource.tag !== "spellSlot" || invocation.resource.slotPool !== admitted.slotPool || Number(invocation.resource.slotLevel) !== admitted.slotLevel
    || invocation.spellRuleFacts.castingSource.tag !== "classSpellcasting" || invocation.spellRuleFacts.castingSource.className !== admitted.className
    || frame?.trigger !== "attackHit" || frame.targetId !== id || frame.activeInterrupt || offered.decisionHole.trigger !== "attackHit"
    || typeof frame.attackRollHoleId !== "string" || (attack?.reactorId ?? attack?.actorId) !== frame.attackerId) return false;
  const subject = { tag: "runtimeCommand", actorId: attack.actorId, command: "castTriggeredReactionSpell", reactorId: id, procedureRef: admitted.procedureRef };
  const expected = { kind: "nestedProcedure", subject, initialHoles: [] };
  const chosen = { kind: "resolve", responderId: id, choice: { kind: subject.command, procedureRef: admitted.procedureRef, fills: [] } };
  return canonical(decision) === canonical(chosen)
    && offered.choices.filter((choice) => canonical(choice) === canonical(expected)).length === 1
    && frame.choices.filter((choice) => canonical(choice) === canonical(expected)).length === 1;
}

/** Pure, fork-local fold of accepted operations; states/frontiers are borrowed, never retained. */
export function advanceReactions(value, transition) {
  if (value.mismatch) return value;
  let ledger = { ...value, rows: { ...value.rows }, counts: { ...value.counts, views: value.counts.views + 1 } };
  ledger = resetAtStart(ledger, transition);
  ledger = explicitOtherPayments(ledger, transition);
  ledger = continueRetaliation(ledger, transition);
  ledger = acceptDecision(ledger, transition);
  for (const [id, row] of Object.entries(ledger.rows)) {
    if (row.status === "uncovered") continue;
    const expected = row.status === "free", observed = transition.after.combatants.get(id)?.reactionAvailable;
    if (expected !== observed) ledger = mismatch(ledger, id, "Reaction availability disagrees with accepted decisions", transition, expected, observed);
  }
  return ledger;
}

export function assertReactions(ledger) {
  if (!ledger.mismatch) return;
  const error = new LawViolation("reaction", JSON.stringify(ledger.mismatch));
  Object.assign(error, { reaction: ledger.mismatch });
  throw error;
}
