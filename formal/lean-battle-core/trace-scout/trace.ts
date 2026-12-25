/**
 * Lean-vocabulary adapter over the production TS engine. Prints one JSON line
 * per Lean input: the input, the TS fills it became, and the state after it.
 */
import { br, sdk, startSession, FIGHTER, CLERIC, SKELETON, GOBLIN } from "./scenario.ts";

const IDS = [FIGHTER, CLERIC, SKELETON, GOBLIN]; // Lean CreatureId = roster index
const TEAM = ["party", "party", "foes", "foes"];
const WEAPON = ["Longsword", "Mace", "Shortsword", "Scimitar"];
// Dexterity save modifiers of the monsters (SRD stat blocks): the caller, not
// the engine, decides whether a saving throw succeeds.
const DEX_SAVE: Record<number, number> = { 2: 3, 3: 2 };
/** Faces the adapter supplies for death saves, which Lean does not model. */
const DEATH_SAVE_FACE = 10;

type Input =
  | { kind: "command"; command: "attack" | "sacredFlame"; target: number }
  | { kind: "command"; command: "secondWind" | "endTurn" }
  | { kind: "d20"; face: number }
  | { kind: "dice"; total: number };

type Pending = { subject: any; fills: any[]; holes: any[]; target?: number; command: string };

let session: any = startSession();
let pending: Pending | null = null;
let extras: unknown[] = []; // TS inputs the adapter answered on its own

const actorIndex = () => IDS.indexOf(br.snapshotBattle(session.state).currentActorId);
const acts = () => br.discoverBattleActs(session);
const holeOf = (kind: string) => sdk.requireHoleFromList(pending!.holes, kind);

/** Run one TS resolution; on needsHoles keep the frontier, auto-answering non-Lean holes. */
function drive(p: Pending): string {
  for (;;) {
    const r = p.command === "endTurn"
      ? br.endBattleRuntimeTurn({ session, actorId: p.subject.actorId, fills: p.fills })
      : br.resolveBattleRuntimeSubject({ session, subject: p.subject, fills: p.fills });
    if (r.tag === "invalid") throw new Error(`invalid: ${r.reason} ${r.message}`);
    session = r.session;
    if (r.tag === "resolved") {
      pending = null;
      return "resolved";
    }
    const f = r.envelope.frontier;
    const holes = f.kind === "holes" ? f.holes : [f.decisionHole];
    const [h] = holes;
    let auto: any = null;
    if (h.kind === "attackDamageDisposition") auto = { kind: h.kind, holeId: h.holeId, value: { kind: "ordinaryDamage" } };
    else if (h.kind === "triggeredUseDecision") auto = { kind: h.kind, holeId: h.holeId, value: "decline" };
    else if (h.kind === "deathSavingThrow")
      auto = { kind: h.kind, holeId: h.holeId, value: { d20TestRoll: { tag: "single", naturalD20: DEATH_SAVE_FACE } } };
    if (auto === null) {
      pending = { ...p, holes };
      return "needsHoles";
    }
    extras.push({ hole: h.kind, fill: auto.value });
    p = { ...p, fills: [...p.fills, auto] };
  }
}

const sameSubject = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);

function command(input: Extract<Input, { kind: "command" }>): string {
  if (pending !== null) throw new Error("unexpectedInput: a roll is awaited");
  const actor = actorIndex();
  const actorId = IDS[actor];
  if (input.command === "endTurn")
    return drive({ subject: { tag: "runtimeCommand", actorId, command: "endTurn" }, fills: [], holes: [], command: "endTurn" });
  if (input.command === "secondWind") {
    const act = acts().find((a: any) => a.subject.tag === "unitFeature" && a.initialHoles[0]?.label === "Self-healing (1d10)");
    if (!act) throw new Error("featureUnavailable: secondWind");
    pending = { subject: act.subject, fills: [], holes: act.initialHoles, command: "secondWind" };
    return "needsHoles";
  }
  const targetId = IDS[input.target];
  if (input.command === "attack") {
    const subject = sdk.attackSubject(session, actorId, WEAPON[actor]);
    const act = acts().find((a: any) => sameSubject(a.subject, subject));
    const fill = sdk.attackTargetFill(sdk.requireHoleFromList(act.initialHoles, "targetChoice"), actorId, targetId, WEAPON[actor]);
    return drive({ subject, fills: [fill], holes: [], target: input.target, command: "attack" });
  }
  const act = acts().find((a: any) => br.battleActSpellPresentation(a)?.invocation.spellId === "sacred_flame");
  if (!act) throw new Error("featureUnavailable: sacredFlame");
  const hole = sdk.requireHoleFromList(act.initialHoles, "targetChoice");
  const fill = {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [{ kind: "spellTarget", casterId: actorId, targetId, sourceProcedureRef: act.subject.procedureRef }],
  };
  return drive({ subject: act.subject, fills: [fill], holes: [], target: input.target, command: "sacredFlame" });
}

function d20(face: number): string {
  if (pending === null) throw new Error("unexpectedInput: no roll awaited");
  const h = pending.holes[0];
  let fill: any;
  if (h.kind === "attackRoll") {
    // The TS attack-roll fill carries the total; the hole supplies the bonus.
    fill = sdk.attackRollFill(h, { naturalD20: face, total: face + h.attackBonus });
  } else if (h.kind === "savingThrowOutcome") {
    const dc = br.spellSaveDcForCaster(session.state, pending.subject.actorId);
    fill = sdk.savingThrowOutcomeFill(h, [{
      targetId: IDS[pending.target!],
      succeeded: face + DEX_SAVE[pending.target!] >= dc,
      d20TestRoll: { tag: "single", naturalD20: face },
    }]);
  } else throw new Error(`unexpectedInput: awaiting ${h.kind}`);
  return drive({ ...pending, fills: [...pending.fills, fill] });
}

/** Split a Lean dice total into the individual die results TS requires. */
function splitTotal(groups: readonly { dice: number; dieSize: number }[], total: number): number[][] {
  let extra = total - groups.reduce((n, g) => n + g.dice, 0);
  if (extra < 0) throw new Error("diceOutOfBounds");
  const out = groups.map((g) =>
    Array.from({ length: g.dice }, () => {
      const add = Math.min(extra, g.dieSize - 1);
      extra -= add;
      return 1 + add;
    }),
  );
  if (extra > 0) throw new Error("diceOutOfBounds");
  return out;
}

function dice(total: number): string {
  const h = holeOf("rolledDice");
  // Second Wind's hole carries no dice groups: 1d10.
  let groups = h.damageDice?.groups ?? [{ dice: 1, dieSize: 10 }];
  const fill = sdk.damageRollFillWithGroups(h, splitTotal(groups, total));
  return drive({ ...pending!, fills: [...pending!.fills, fill] });
}

function awaiting() {
  const snap = br.snapshotBattle(session.state);
  if (pending !== null) {
    const h = pending.holes[0];
    const target = pending.target;
    if (h.kind === "attackRoll") return { kind: "attackRoll", target };
    if (h.kind === "savingThrowOutcome") return { kind: "saveRoll", target };
    if (h.kind === "rolledDice") {
      if (pending.command === "secondWind") return { kind: "secondWindRoll" };
      if (pending.command === "sacredFlame") return { kind: "spellDamageRoll", target };
      return { kind: "damageRoll", target, critical: h.critical === true };
    }
    return { kind: `UNMAPPED:${h.kind}` };
  }
  // TS has no battle-over state (termination is a Table Decision): derived here.
  for (const [team, winner] of [["party", "foes"], ["foes", "party"]]) {
    if (!snap.combatants.some((c: any) => TEAM[IDS.indexOf(c.combatantId)] === team && c.hp > 0))
      return { kind: "finished", winner };
  }
  return { kind: "command" };
}

function observe() {
  const snap = br.snapshotBattle(session.state);
  const order = snap.turnOrder.map((id: string) => IDS.indexOf(id));
  const actor = actorIndex();
  return {
    creatures: IDS.map((id, i) => {
      const c = snap.combatants.find((x: any) => x.combatantId === id);
      const z = c.zeroHpLifecycle;
      // `deathSaves.tag === "dying"` is also the value of a healthy character.
      const dead = z.policy === "diesAtZeroHp" ? z.dead : z.deathSaves.tag === "dead";
      const secondWindUses = i === 0 ? c.origin.resources[0].usesRemaining : 0;
      return {
        id: i,
        name: id,
        hp: c.hp,
        maxHp: c.maxHp,
        tempHp: c.tempHp,
        life: dead ? "dead" : c.hp > 0 ? "alive" : "dying",
        armorClass: c.armorClass,
        secondWindUses,
        conditions: c.conditions,
        // TS tracks action and Bonus Action for the current actor only.
        budget: {
          action: i === actor ? snap.turn.actionResources.length > 0 : null,
          bonusAction: i === actor ? snap.turn.bonusActionQuotaAvailable : null,
          reaction: c.reactionAvailable,
        },
      };
    }),
    order,
    turn: order.indexOf(actor),
    round: snap.round,
    awaiting: awaiting(),
  };
}

let step = 0;
function emit(input: Input | null, result: string) {
  console.log(JSON.stringify({ step: step++, input, ...(extras.length ? { adapterFills: extras } : {}), result, state: observe() }));
  extras = [];
}

function apply(input: Input) {
  const result =
    input.kind === "command" ? command(input) : input.kind === "d20" ? d20(input.face) : dice(input.total);
  emit(input, result);
  // Lean: a dying creature takes no turns. TS gives it a turn (death save), so
  // the adapter ends that turn and reports it as its own, input-less line.
  const s = observe();
  if (pending === null && s.awaiting.kind === "command" && s.creatures[actorIndex()].life === "dying") {
    extras.push({ autoEndTurnOfDying: actorIndex() });
    emit(null, command({ kind: "command", command: "endTurn" }));
  }
}

const attack = (target: number): Input => ({ kind: "command", command: "attack", target });
const flame = (target: number): Input => ({ kind: "command", command: "sacredFlame", target });
const end: Input = { kind: "command", command: "endTurn" };
const roll = (face: number): Input => ({ kind: "d20", face });
const sum = (total: number): Input => ({ kind: "dice", total });

const SCRIPT: Input[] = [
  // round 1
  { kind: "command", command: "secondWind" }, sum(6), attack(2), roll(15), sum(5), end,
  flame(3), roll(4), sum(6), end,
  attack(0), roll(12), sum(2), end,
  attack(0), roll(2), end,
  // round 2
  attack(2), roll(1), end,
  flame(2), roll(15), end,
  attack(1), roll(3), end,
  attack(0), roll(4), end,
  // round 3
  end,
  attack(3), roll(3), end,
  end,
  attack(1), roll(20), sum(9), end,
  // round 4: goblin dies, the dying cleric's turn is auto-ended
  attack(3), roll(14), sum(4), end,
  end,
  // round 5: skeleton dies
  attack(2), roll(17), sum(6),
];

emit(null, "start");
for (const input of SCRIPT) apply(input);
