// Independent checks on raw engine transactions, not on the Lean comparison.
export class LawViolation extends Error {
  constructor(law, detail) {
    super(`${law}: ${detail}`);
    this.law = law;
  }
}

const fail = (law, detail) => { throw new LawViolation(law, detail); };
const sameRef = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** SRD "Aid" raises the maximum. Castings of one spell don't combine ("Combining Spell Effects"), so the largest of each spell counts. */
function hitPointMaximum(c) {
  const increases = new Map();
  for (const e of c.activeEffects) {
    if (e.kind !== "hitPointMaximumIncrease") continue;
    const spell = JSON.stringify(e.spellCombiningKey);
    increases.set(spell, Math.max(increases.get(spell) ?? 0, Number(e.amount)));
  }
  const raised = [...increases.values()].reduce((a, b) => a + b, 0);
  return Math.max(0, Number(c.maxHp) + raised - Number(c.hitPointMaximumReduction));
}

export function checkState(state) {
  for (const [id, c] of state.combatants) {
    for (const [name, value] of [["hp", c.hp], ["tempHp", c.tempHp]]) {
      if (!Number.isFinite(Number(value)) || Number(value) < 0) fail("hp-bounds", `${id}.${name}=${value}`);
    }
    // Negated, so that a maximum that cannot be read fails too.
    if (!(Number(c.hp) <= hitPointMaximum(c))) fail("hp-bounds", `${id}.hp exceeds maximum`);
    for (const effect of c.activeEffects) checkEffect(state, id, effect);
    for (const resource of c.origin.resources ?? []) {
      if (Number(resource.usesRemaining) < 0) fail("resources", `${id} has negative uses`);
    }
    for (const pool of c.origin.execution?.resourcePools ?? []) {
      if (pool.usesRemaining !== undefined && (Number(pool.usesRemaining) < 0 || Number(pool.usesRemaining) > Number(pool.usesMax))) {
        fail("resources", `${id}.${pool.kind} is outside its use limit`);
      }
    }
    for (const slot of c.origin.spellcasting?.spellSlots ?? []) {
      if (Number(slot.expended) < 0 || Number(slot.expended) > Number(slot.count)) fail("resources", `${id} has a negative spell slot`);
    }
  }
  for (const effect of [...state.lightEmitters, ...state.objectOutlines]) checkEffect(state, "object", effect);
}

function checkEffect(state, owner, effect) {
  const expiry = effect.expiresAt;
  if (expiry?.durationTicks !== undefined && Number(expiry.durationTicks) <= 0) {
    fail("duration", `${owner}.${effect.kind} remains with ${expiry.durationTicks} ticks`);
  }
  if (expiry?.kind !== "concentration") return;
  const caster = state.combatants.get(expiry.combatantId);
  if (!caster?.concentration || !sameRef(caster.concentration.sourceProcedureRef, effect.sourceProcedureRef)) {
    fail("concentration-cleanup", `${owner}.${effect.kind} outlives its concentration source`);
  }
}

/** `stepStart`: the battle before the whole command. A Reaction that the engine finds unable to reach its target is given back ("not taken after all"),
in a later transaction than the one that spent it. So who had it when the command began may have it again. */
export function checkTransition(before, after, operation, beforeSnapshot, afterSnapshot, stepStart = before) {
  checkState(after);
  const subject = operation.subject;
  const starts = subject?.command === "startTurn" ? subject.actorId : null;
  const changedActor = beforeSnapshot.currentActorId !== afterSnapshot.currentActorId || beforeSnapshot.round !== afterSnapshot.round;
  for (const [id, c] of after.combatants) {
    const old = before.combatants.get(id);
    if (!old || old.reactionAvailable || !c.reactionAvailable || stepStart.combatants.get(id)?.reactionAvailable) continue;
    const ownTurn = starts === id || changedActor && afterSnapshot.currentActorId === id;
    const reactive = c.origin.kind === "statBlock" && c.origin.mechanics.reactionOnEveryTurn;
    if (!ownTurn && !(reactive && changedActor)) fail("reaction", `${id} regains a spent Reaction before its turn`);
  }
}

export function checkRoll(state, hole, actualMode, actorId, activationMode) {
  const target = hole.targetId ?? hole.actorId;
  const modes = [activationMode ?? hole.rollMode,
    ...(hole.targetRollModes ?? []).filter((m) => m.targetId === undefined || m.targetId === target).map((m) => m.rollMode)];
  if (modes.includes("advantage") && modes.includes("disadvantage") && actualMode !== "normal") {
    fail("advantage-cancellation", `conflicting sources produce ${actualMode}`);
  }
  if (hole.kind === "attackRoll" && Number(state.combatants.get(actorId)?.hp) === 0) {
    fail("downed-attack", `${actorId} rolls an attack at 0 Hit Points`);
  }
}

export function checkQuestionCount(count, maximum = 80) {
  if (count > maximum) fail("termination", `${count} question batches exceed command bound ${maximum}`);
}

const effectsOf = (state) => [...state.combatants.values()].flatMap((c) => c.activeEffects)
  .concat(state.lightEmitters, state.objectOutlines);

export function checkCommand(before, after, beforeSnapshot, afterSnapshot, command) {
  if (command !== "end") return;
  const retained = effectsOf(after);
  const elapsed = Number(afterSnapshot.round) - Number(beforeSnapshot.round);
  for (const old of effectsOf(before)) {
    const expiry = old.expiresAt;
    const remaining = retained.find((e) => sameRef(e.effectRef, old.effectRef));
    if (!remaining || old.effectRef === undefined) continue;
    // The boundary that the effect names now: the command may have renewed it.
    const until = remaining.expiresAt;
    const endedTurn = until?.kind === "endOfTurn" && until.combatantId === beforeSnapshot.currentActorId
      && Number(until.round) <= Number(beforeSnapshot.round);
    const startedTurn = until?.kind === "startOfTurn" && until.combatantId === afterSnapshot.currentActorId;
    if (endedTurn || startedTurn) fail("duration", `${old.kind} remains after its named turn boundary`);
    if (elapsed > 0 && expiry?.durationTicks !== undefined
      && Number(remaining.expiresAt.durationTicks) > Number(expiry.durationTicks) - elapsed) {
      fail("duration", `${old.kind} failed to count down at the round boundary`);
    }
  }
}

export function attackCapacity(state, sheet) {
  const hasExtra = sheet.features?.some((f) => /(?:^|-)(?:extra-attack|thirsting-blade)$/.test(f))
    || ["fighter", "barbarian", "monk", "paladin", "ranger"].includes(sheet.class) && sheet.level >= 5;
  const extra = !hasExtra ? 0 : sheet.class === "fighter" && sheet.level >= 20 ? 3 : sheet.class === "fighter" && sheet.level >= 11 ? 2 : 1;
  return state.currentTurnResources.actionResources.reduce((total, resource) => {
    if (resource.source === "classFeatureExtraAttack") return total + Number(resource.remainingAttacks);
    if (resource.source === "spellEffect") return total + 1;
    if (resource.source === "turn") return total + 1 + extra;
    if (resource.source !== "unit") return total;
    if (resource.restriction.kind === "none") return total + 1 + extra;
    if (resource.restriction.kind === "exclude") return total + (resource.restriction.actions.includes("attack") ? 0 : 1 + extra);
    const attack = resource.restriction.actions.find((a) => a.action === "attack");
    if (!attack) return total;
    return total + (attack.attackLimit.kind === "attack_count" ? Number(attack.attackLimit.count) : 1 + extra);
  }, 0);
}

export function checkAttackAction(before, after, beforeSnapshot, afterSnapshot, command, sheet) {
  if (!["attack", "attack-again"].includes(command.split(" ")[0]) || sheet.monster
    || beforeSnapshot.actor !== afterSnapshot.actor || beforeSnapshot.round !== afterSnapshot.round) return;
  if (attackCapacity(after, sheet) >= attackCapacity(before, sheet)) {
    fail("attack-budget", "an Attack action attack did not consume one attack from its turn budget");
  }
}
