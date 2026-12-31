import { install } from "./candidate.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodePortableSrdSurface } from "../../packages/surface/src/surface/portable-surface.ts";
import {
  battleId,
  combatantId,
  characterSeed,
  wizardSpellcasting,
  startBattleSessionRight,
  discoverBattleActs,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  resolveBattleSubject,
  requireHole,
  spellTargetAllocationFill,
  battleFrontierInterruptDecisionForState,
  resolveBattleInterrupt,
  damageRollFillWithGroups,
  endTurn,
} from "../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import { spellAdmissionSource } from "../../packages/battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { triggeredArmorDefenseProfile as defense } from "../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/triggered-armor-defense.ts";
import { repeatedDamageAllocationProfile as darts } from "../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/repeated-damage-allocation.ts";
import { sameSpellCombiningKey as same } from "../../packages/battle-runtime/src/procedure-execution/spell-combining-key.ts";

const data = JSON.parse(
  readFileSync(
    new URL(
      "../../packages/surface/publication/srd-surface.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const read = (id: string) =>
  structuredClone(data.units.find((u) => u.id === id));
const surface = (...units) =>
  decodePortableSrdSurface({
    kind: "srd-5.2.1-surface-catalog",
    units,
    statBlocks: [data.statBlocks.find((u) => u.id === "stat_block_giant_rat")],
  });
function accepted(...units) {
  const r = surface(...units);
  assert.equal(r.tag, "accepted");
  return r.surface.units;
}
const A = read("magic_missile"),
  B = { ...A, id: "synthetic_spark", name: "Synthetic Spark" },
  S = read("shield");
function redirect(id, other = id) {
  const s = read("shield");
  s.mechanics.castingTime.trigger.triggers[1].spellId = id;
  s.mechanics.phases[0].effects[1].spellId = other;
  return s;
}
const [, a, b] = accepted(S, A, B);
const left = combatantId("left"),
  right = combatantId("right"),
  target = combatantId("target");
function seed(id, initiative, preparedSpells) {
  return characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    currentHp: 30,
    maxHp: 30,
    spellcasting: wizardSpellcasting({
      preparedSpells,
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });
}
function start(ward, sources) {
  return startBattleSessionRight({
    battleId: battleId("links"),
    combatants: [
      seed(left, 20, sources),
      seed(right, 15, sources),
      seed(target, 10, [ward]),
    ],
  });
}
function cast(session, actorId, spell, decision) {
  const ref = requireCharacterSpellProcedureRefForTest(
    session,
    actorId,
    spellSlotInvocationRef(spell.id, 1, "repeatedDamageAllocation"),
  );
  const subject = discoverBattleActs(session).find(
    (x) =>
      x.subject.tag === "actionSpell" &&
      x.subject.mode.tag === "cast" &&
      x.subject.procedureRef === ref,
  )?.subject;
  assert.ok(subject);
  const state = session.state;
  const h = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "spellTargetAllocation",
  );
  const allocation = spellTargetAllocationFill(
    h,
    [{ targetId: target, count: 3 }],
    actorId,
  );
  const pending = resolveBattleSubject({ state, subject, fills: [allocation] });
  assert.equal(pending.tag, "needsHoles");
  const choice = battleFrontierInterruptDecisionForState(
    pending.state,
  )?.choices.find(
    (x) =>
      x.kind === "nestedProcedure" &&
      x.subject.command === "castTriggeredReactionSpell" &&
      x.subject.reactorId === target,
  );
  assert.equal(
    Boolean(choice),
    ["accept", "decline"].includes(decision),
    "offer " + spell.id + " " + decision,
  );
  const roll = choice
    ? resolveBattleInterrupt({
        state: pending.state,
        fill: {
          kind: "interruptDecision",
          holeId: requireHole(pending, "interruptDecision").holeId,
          value:
            decision === "accept"
              ? {
                  kind: "resolve",
                  responderId: target,
                  choice: {
                    kind: "castTriggeredReactionSpell",
                    procedureRef: choice.subject.procedureRef,
                    fills: [],
                  },
                }
              : { kind: "decline", responderId: target },
        },
      })
    : pending;
  assert.equal(roll.tag, "needsHoles");
  const damage = damageRollFillWithGroups(requireHole(roll, "rolledDice"), [
    [1, 1, 1],
  ]);
  const done = resolveBattleSubject({
    state: roll.state,
    subject,
    fills: choice ? [damage] : [allocation, damage],
  });
  assert.equal(done.tag, "resolved");
  const { hp, armorClass, reactionAvailable } = done.snapshot.combatants.find(
    (x) => x.combatantId === target,
  );
  console.log(spell.id, decision, {
    offer: Boolean(choice),
    hp,
    armorClass,
    reactionAvailable,
  });
  assert.deepEqual(
    [hp, armorClass, reactionAvailable],
    ["decline", "absent"].includes(decision)
      ? [24, 10, true]
      : [decision === "pierce" ? 24 : 30, 15, false],
    "outcome " + spell.id + " " + decision,
  );
  return done.state;
}
function inspect(profile, spell) {
  const { mechanics, spellDefinitionRuleFacts } = spellAdmissionSource(spell);
  return profile.admitMechanics({ mechanics, spellDefinitionRuleFacts });
}
test("catalog and profile", () => {
  const lone = surface(S);
  assert.equal(lone.tag, "rejected");
  assert.equal(lone.issues[0].code, "dangling-authored-dependency");
  console.log("missing", lone.issues[0].path);
  assert.deepEqual(a.mechanics, b.mechanics);
  assert.equal(
    same(
      spellAdmissionSource(a).spellCombiningKey,
      spellAdmissionSource(b).spellCombiningKey,
    ),
    false,
  );

  const strike = read("rogue_cunning_strike"),
    sneak = read("rogue_sneak_attack");
  accepted(strike, sneak);
  strike.mechanics.trigger.sourceUnitId = B.id;
  const alias = surface(strike, { ...sneak, id: B.id });
  assert.equal(alias.tag, "rejected");
  assert.equal(alias.issues[0].code, "schema");
});
const linked = process.env.LINKED === "1";
for (const [label, units, native, candidate] of [
  ["base", [S, A, B], true, true],
  ["rename", [redirect(B.id), B], false, true],
  ["split", [redirect(B.id, A.id), A, B], false, false],
  ["dangling trigger", [redirect(B.id, A.id), A], false, false],
  ["wrong role", [S, { ...read("fire_bolt"), id: A.id }], true, false],
  ["redirect", [redirect(B.id), A, B], false, true],
]) {
  test(label, () => {
    const [ward, ...sources] = accepted(...units);
    const eligible = sources.filter(
      (x) => inspect(darts, x).tag === "supported",
    );
    assert.equal(eligible.length, label === "wrong role" ? 0 : sources.length);
    install(eligible.map((x) => spellAdmissionSource(x)));
    const result = inspect(defense, ward);
    console.log(
      label,
      result.tag,
      eligible.map((x) => x.id),
    );
    assert.equal(
      result.tag,
      (linked ? candidate : native) ? "supported" : "unsupported",
    );
    if (result.tag !== "supported" || !candidate) return;
    const named = ward.mechanics.castingTime.trigger.triggers[1].spellId;
    const fresh = () => start(ward, sources);
    for (const spell of sources) {
      const matches = !linked || spell.id === named;
      cast(fresh(), left, spell, matches ? "decline" : "absent");
      if (!matches) continue;
      for (const other of sources) {
        const session = fresh();
        const state = cast(session, left, spell, "accept");
        const next = endTurn({ state, actorId: left });
        assert.equal(next.tag, "resolved");
        cast(
          { ...session, state: next.state },
          right,
          other,
          linked && other.id !== named ? "pierce" : "active",
        );
      }
    }
  });
}
