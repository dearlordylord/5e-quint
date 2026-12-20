// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-CONJURE-MINOR-ELEMENTALS conjure_minor_elementals
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// RAW: .references/srd-5.2.1/spells.md, "Conjure Minor Elementals": "Until
// the spell ends, any attack you make deals an extra 2d8 damage when you hit
// a creature in the Emanation. This damage is Acid, Cold, Fire, or Lightning
// (your choice when you make the attack)." Using a Higher-Level Spell Slot:
// "The damage increases by 1d8 for each spell slot level above 4." The table
// reports the creatures in the Emanation, as for the other Emanation auras.
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { combatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { attackFillsForAttackHitReplay } from "./battle-reducer/attack-damage-events.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  attackRollFill,
  attackTargetFill,
  requireCombatant,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  characterAttackSubjectForTest,
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import conjureMinorElementalsInput from "../../surface/content/conjure_minor_elementals.json";
import {
  fireBoltUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  endTurn,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  trueStrikeInput,
} from "./unit-profile-admission.test-support.ts";

const conjureMinorElementalsUnitId = "conjure_minor_elementals";
const bystanderId = combatantId("unit-profile-conjure-minor-elementals-other");
const DAMAGE_TYPE_LABEL = "Emanation attack damage type";
const TARGET_HP = 60;

// The caster with a Longsword and Fire Bolt, the target and another creature.
function elementalsBattle(): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [
      decodeSpellRecordForTest(conjureMinorElementalsInput),
      spellRecord(scorchingRayUnitId),
    ],
    cantrips: [
      spellRecord(fireBoltUnitId),
      decodeSpellRecordForTest(trueStrikeInput),
    ],
    spellSlots: [
      { spellLevel: 2, count: 1 },
      { spellLevel: 4, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    casterWeaponProficiencies: [
      { kind: "weapon_category", category: "martial" },
    ],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    extraTargetIds: [bystanderId],
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
}

function castElementals(
  session: BattleRuntimeSession,
  slotLevel: 4 | 5 = 4,
): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest(session),
    spellId: conjureMinorElementalsUnitId,
    slotLevel,
  });
  expect(act.initialHoles).toEqual([]);
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected the spell to resolve: ${JSON.stringify(cast)}`);
  }
  return cast.state;
}

function reported(
  state: BattleState,
  memberIds: readonly CombatantId[],
): BattleState {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === spellCasterId,
  );
  if (aura === undefined) throw new Error("Expected the Emanation.");
  const result = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

// The caster's next turn: the others end theirs.
function casterNextTurn(state: BattleState): BattleState {
  let turn = state;
  do {
    const ended = endTurn({ state: turn, actorId: currentActorId(turn) });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    turn = ended.state;
  } while (currentActorId(turn) !== spellCasterId);
  return turn;
}

type HitAttempt = {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly with: "Longsword" | "Fire Bolt";
  readonly attackTotal?: number;
};

// The caster attacks the target with the Longsword or Fire Bolt; `resolve`
// answers the target and the attack roll, then the fills given.
function attackOn(session: BattleRuntimeSession, attempt: HitAttempt) {
  const turnSession = battleRuntimeSessionForTest({
    ...session,
    state: attempt.state,
  });
  const subject =
    attempt.with === "Longsword"
      ? weaponAttackSubject(turnSession, "Longsword")
      : spellAct({ session: turnSession, spellId: fireBoltUnitId }).subject;
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: attempt.state, subject, fills });
  const targetHole = requireResultHole(run([]), "targetChoice");
  const chosen =
    attempt.with === "Longsword"
      ? attackTargetFill(targetHole, spellCasterId, attempt.targetId)
      : targetFill(targetHole, attempt.targetId);
  const rollHole = requireResultHole(run([chosen]), "attackRoll");
  const total = attempt.attackTotal ?? 25;
  const rolled = attackRollFill(rollHole, {
    total,
    naturalD20: total === 1 ? 1 : 10,
  });
  return {
    resolve: (fills: readonly BattleFill[]) => run([chosen, rolled, ...fills]),
  };
}

function holesOf(result: ReturnType<typeof resolveBattleSubject>) {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected holes, got ${JSON.stringify(result)}`);
  }
  return battleResolutionHolesForTest(result);
}

function damageTypeHole(
  result: ReturnType<typeof resolveBattleSubject>,
): Extract<BattleHole, { readonly kind: "damageTypeChoice" }> {
  const hole = holesOf(result).find(
    (candidate) =>
      candidate.kind === "damageTypeChoice" &&
      candidate.label === DAMAGE_TYPE_LABEL,
  );
  if (hole?.kind !== "damageTypeChoice") {
    throw new Error(`Expected the damage type: ${JSON.stringify(result)}`);
  }
  return hole;
}

function damageTypeFill(
  hole: Extract<BattleHole, { readonly kind: "damageTypeChoice" }>,
  value: Extract<BattleFill, { readonly kind: "damageTypeChoice" }>["value"],
): BattleFill {
  return { kind: "damageTypeChoice", holeId: hole.holeId, value };
}

function hpOf(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

describe("Conjure Minor Elementals in battle", () => {
  test("casting it makes a 15-foot Emanation with no creature reported in it", () => {
    const state = castElementals(elementalsBattle());
    const [aura, ...others] = snapshotBattle(state).emanationAuras;
    expect(others).toEqual([]);
    expect(aura).toMatchObject({
      originId: spellCasterId,
      radiusFeet: 15,
      memberIds: [],
    });
  });

  test("a Longsword hit on a creature in the Emanation asks the damage type, then adds 2d8 of it", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const typeHole = damageTypeHole(attack.resolve([]));
    expect(typeHole.choices).toEqual(["acid", "cold", "fire", "lightning"]);
    const typeFill = damageTypeFill(typeHole, "fire");
    const damageHole = requireResultHole(
      attack.resolve([typeFill]),
      "rolledDice",
    );
    expect(damageHole).toMatchObject({
      spellTargetDamageRiders: [
        {
          kind: "spellEmanationTargetDamageRider",
          sourceCombatantId: spellCasterId,
          targetCombatantId: spellTargetId,
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "fire" },
        },
      ],
    });
    const hit = attack.resolve([
      typeFill,
      damageRollFillWithGroups(damageHole, [[5], [3, 4]]),
    ]);
    if (hit.tag !== "resolved") throw new Error(JSON.stringify(hit));
    expect(hpOf(hit.state, spellTargetId)).toBe(TARGET_HP - 12);
  });

  test("the damage type picked is one of the fills a replayed hit keeps", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const typeFill = damageTypeFill(damageTypeHole(attack.resolve([])), "fire");
    expect(attackFillsForAttackHitReplay([typeFill])).toEqual([typeFill]);
  });

  test("a damage type the spell doesn't offer is refused", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const typeHole = damageTypeHole(attack.resolve([]));
    expect(attack.resolve([damageTypeFill(typeHole, "radiant")])).toMatchObject(
      { tag: "invalid" },
    );
  });

  test("a damage type filled twice is refused", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const typeHole = damageTypeHole(attack.resolve([]));
    expect(
      attack.resolve([
        damageTypeFill(typeHole, "fire"),
        damageTypeFill(typeHole, "cold"),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "The Emanation's damage type was filled twice.",
    });
  });

  test("a hit on a creature not reported in the Emanation gets no extra damage", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [bystanderId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const damageHole = requireResultHole(attack.resolve([]), "rolledDice");
    expect(damageHole).not.toHaveProperty("spellTargetDamageRiders");
  });

  test("a miss asks nothing", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
      attackTotal: 1,
    });
    expect(attack.resolve([])).toMatchObject({ tag: "resolved" });
  });

  test("a Fire Bolt hit on a creature in the Emanation gets the extra damage too", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Fire Bolt",
    });
    const typeFill = damageTypeFill(damageTypeHole(attack.resolve([])), "cold");
    const damageHole = requireResultHole(
      attack.resolve([typeFill]),
      "rolledDice",
    );
    expect(damageHole).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          kind: "spellEmanationTargetDamageRider",
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "cold" },
        }),
      ],
    });
  });

  test("a level 5 slot adds 3d8", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session, 5), [spellTargetId]),
    );
    const attack = attackOn(session, {
      state,
      targetId: spellTargetId,
      with: "Longsword",
    });
    const typeFill = damageTypeFill(damageTypeHole(attack.resolve([])), "acid");
    expect(
      requireResultHole(attack.resolve([typeFill]), "rolledDice"),
    ).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          damage: { expr: { dice: 3, dieSize: 8 }, damageType: "acid" },
        }),
      ],
    });
  });

  test("the extra damage ends with Concentration", () => {
    const session = elementalsBattle();
    const ended = breakBattleConcentration(
      reported(castElementals(session), [spellTargetId]),
      spellCasterId,
    );
    expect(snapshotBattle(ended).emanationAuras).toEqual([]);
    const attack = attackOn(session, {
      state: casterNextTurn(ended),
      targetId: spellTargetId,
      with: "Longsword",
    });
    expect(
      requireResultHole(attack.resolve([]), "rolledDice"),
    ).not.toHaveProperty("spellTargetDamageRiders");
  });

  test("a True Strike hit on a creature in the Emanation asks the type and resolves", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: trueStrikeUnitId,
    });
    const spellType = act.initialHoles.find(
      (hole) => hole.kind === "damageTypeChoice",
    );
    if (spellType?.kind !== "damageTypeChoice") {
      throw new Error("Expected True Strike's damage type.");
    }
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject: act.subject, fills });
    const spellTypeFill = damageTypeFill(spellType, "radiant");
    const chosen = attackTargetFill(
      requireResultHole(run([spellTypeFill]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const rolled = attackRollFill(
      requireResultHole(run([spellTypeFill, chosen]), "attackRoll"),
      { total: 25, naturalD20: 10 },
    );
    const typeFill = damageTypeFill(
      damageTypeHole(run([spellTypeFill, chosen, rolled])),
      "lightning",
    );
    const damageHole = requireResultHole(
      run([spellTypeFill, chosen, rolled, typeFill]),
      "rolledDice",
    );
    expect(damageHole).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "lightning" },
        }),
      ],
    });
  });

  test("an Opportunity Attack hit on a creature in the Emanation gets the extra damage", () => {
    const session = elementalsBattle();
    const cast = reported(castElementals(session), [spellTargetId]);
    const ended = endTurn({ state: cast, actorId: spellCasterId });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    const targetTurn = ended.state;
    expect(currentActorId(targetTurn)).toBe(spellTargetId);
    const move = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    } as const;
    const movement = requireResultHole(
      resolveBattleSubject({ state: targetTurn, subject: move, fills: [] }),
      "movement",
    );
    const provoked = resolveBattleSubject({
      state: targetTurn,
      subject: move,
      fills: [
        movementFill(movement, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: spellCasterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  targetTurn,
                  spellCasterId,
                  "Longsword",
                ),
              ),
            },
          ],
        }),
      ],
    });
    if (provoked.tag !== "needsHoles")
      throw new Error(JSON.stringify(provoked));
    const decision = battleFrontierInterruptDecisionForState(provoked.state);
    if (decision === null || decision === undefined) {
      throw new Error("Expected the Opportunity Attack decision.");
    }
    const choice = reactionChoiceWithSubject(decision.choices);
    const started = resolveBattleInterrupt({
      state: provoked.state,
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: spellCasterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (started.tag !== "needsHoles") throw new Error(JSON.stringify(started));
    const rolled = attackRollFill(requireResultHole(started, "attackRoll"), {
      total: 25,
      naturalD20: 10,
    });
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: started.state,
        subject: choice.subject,
        fills: [rolled, ...fills],
      });
    const typeFill = damageTypeFill(damageTypeHole(run([])), "acid");
    expect(requireResultHole(run([typeFill]), "rolledDice")).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "acid" },
        }),
      ],
    });
  });

  test("each Scorching Ray that hits a creature in the Emanation asks its own type", () => {
    const session = elementalsBattle();
    const state = casterNextTurn(
      reported(castElementals(session), [spellTargetId]),
    );
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: scorchingRayUnitId,
      slotLevel: 2,
    });
    const targets = act.initialHoles.flatMap((hole) =>
      hole.kind === "targetChoice"
        ? [
            spellTargetFill(
              hole,
              scorchingRayUnitId,
              spellCasterId,
              spellTargetId,
            ),
          ]
        : [],
    );
    expect(targets).toHaveLength(3);
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [...targets, ...fills],
      });
    const firstRay = attackRollFill(requireResultHole(run([]), "attackRoll"), {
      total: 25,
      naturalD20: 10,
    });
    const firstType = damageTypeHole(run([firstRay]));
    const firstTypeFill = damageTypeFill(firstType, "fire");
    const firstDamage = requireResultHole(
      run([firstRay, firstTypeFill]),
      "rolledDice",
    );
    expect(firstDamage).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: "fire" },
        }),
      ],
    });
    const afterFirst = [
      firstRay,
      firstTypeFill,
      damageRollFillWithGroups(firstDamage, [
        [1, 1],
        [1, 1],
      ]),
    ];
    const secondRay = attackRollFill(
      requireResultHole(run(afterFirst), "attackRoll"),
      { total: 25, naturalD20: 10 },
    );
    const secondType = damageTypeHole(run([...afterFirst, secondRay]));
    expect(secondType.holeId).not.toBe(firstType.holeId);
  });
});
