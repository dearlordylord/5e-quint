// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-HOLY-AURA holy_aura
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// RAW: .references/srd-5.2.1/spells.md, "Holy Aura": "For the duration, you
// emit an aura in a 30-foot Emanation. While in the aura, creatures of your
// choice have Advantage on all saving throws, and other creatures have
// Disadvantage on attack rolls against them." The table reports the chosen
// creatures in the aura, the caster among them if it chose itself, and only
// attackers it didn't report have Disadvantage (ASSUMPTIONS A101).
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import holyAuraInput from "../../surface/content/holy_aura.json";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import type { CombatantId } from "./identity.ts";
import { combatantId } from "./identity.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { deathSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  attackRollModeContributions,
  type AttackRollModeContribution,
} from "./battle-reducer/attack-roll-mode-collector.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  requireCombatant,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  damageRollFill,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  statBlockCatalog,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { syntheticSpellcastingProcedureEntry } from "./stat-block-spellcasting-procedure.test-support.ts";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { EMANATION_AURA_MELEE_HIT_SAVE_LABEL } from "./battle-reducer/emanation-aura-melee-hit-save.ts";
import { STAT_BLOCK_ATTACK_HIT_SAVE_LABEL } from "./battle-reducer/stat-block-hit-saving-throw.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  endTurn,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const holyAuraUnitId = "holy_aura";
const allyId = combatantId("unit-profile-holy-aura-ally");
const attackerId = combatantId("unit-profile-holy-aura-attacker");

function holyAuraSpellRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(holyAuraInput);
  expect(unit.kind).toBe("spell");
  return unit as SpellRecord;
}

// The caster, an enemy target, then an ally, and a stat-block attacker of
// the creature type given.
function holyAuraBattle(input?: {
  readonly allyHp?: number;
  readonly attackerType?: StatBlockRecord["statBlock"]["creatureType"];
  readonly attackerCastsSpells?: true;
  readonly attackerStatBlock?: StatBlockRecord;
  /** Whether the caster can answer damage with Hellish Rebuke. */
  readonly casterRebukes?: true;
}) {
  return spellBattle({
    preparedSpells: [
      holyAuraSpellRecord(),
      ...(input?.casterRebukes ? [spellRecord("hellish_rebuke")] : []),
    ],
    spellSlots: [
      ...(input?.casterRebukes ? [{ spellLevel: 1, count: 1 } as const] : []),
      { spellLevel: 8, count: 1 },
    ],
    extraTargetIds: [allyId],
    ...(input?.allyHp === undefined ? {} : { extraTargetHp: input.allyHp }),
    ...(input?.attackerType === undefined
      ? {}
      : {
          statBlockTargets: [
            {
              combatantId: attackerId,
              statBlock:
                input.attackerStatBlock ??
                (input.attackerCastsSpells === undefined
                  ? statBlockWithCreatureType(input.attackerType)
                  : spellcastingStatBlock(input.attackerType)),
              initiative: 19,
            },
          ],
        }),
  });
}

// A stat block of the creature type that can cast a melee spell attack
// cantrip (Chill Touch) and a ranged one (Fire Bolt) at will.
function spellcastingStatBlock(
  creatureType: StatBlockRecord["statBlock"]["creatureType"],
): StatBlockRecord {
  const base = statBlockWithCreatureType(creatureType);
  const entry = syntheticSpellcastingProcedureEntry();
  const [group] = entry.procedure.groups;
  if (group?.kind !== "at_will") throw new Error("Expected at-will fixture.");
  const spells = [
    { spellId: unitId("chill_touch") },
    { spellId: unitId("fire_bolt") },
  ] as const;
  return {
    ...base,
    statBlock: {
      ...base.statBlock,
      actions: [
        {
          ...entry,
          procedure: { ...entry.procedure, groups: [{ ...group, spells }] },
        },
        ...(base.statBlock.actions ?? []),
      ],
    },
  };
}

function castHolyAura(session: BattleRuntimeSession): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest(session),
    spellId: holyAuraUnitId,
    slotLevel: 8,
  });
  expect(act.initialHoles).toEqual([]);
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected Holy Aura to resolve: ${JSON.stringify(cast)}`);
  }
  return cast.state;
}

function reportMembers(state: BattleState, memberIds: readonly CombatantId[]) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === spellCasterId,
  );
  if (aura === undefined) throw new Error("Expected the aura.");
  return resolveBattleSubject({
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
}

function reported(
  state: BattleState,
  memberIds: readonly CombatantId[],
): BattleState {
  const result = reportMembers(state, memberIds);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function saveRollMode(state: BattleState, id: CombatantId) {
  return savingThrowRollModeFromContributions(
    savingThrowContributions(state, requireCombatant(state, id), {
      ability: "wis",
      against: AGAINST_NONMAGICAL_EFFECT,
    }),
  );
}

function meleeRollModes(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): readonly AttackRollModeContribution[] {
  return attackRollModeContributions(state, {
    attackerId,
    target: { kind: "creature", creature: requireCombatant(state, targetId) },
    means: {
      kind: "attack",
      attack: firstMeleeAttack(state, attackerId),
      opportunityAttack: false,
    },
    ranged: { longRange: false, closeCombat: false },
    targetSpatialFacts: [],
  });
}

const ATTACK_DAMAGE_LABEL = "The attack's damage";

// The battle on the attacker's turn: the creatures before it end their turns.
function attackerTurn(state: BattleState): BattleState {
  let turn = state;
  while (currentActorId(turn) !== attackerId) {
    const ended = endTurn({ state: turn, actorId: currentActorId(turn) });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    turn = ended.state;
  }
  return turn;
}

type MeleeHitAnswers = {
  readonly order: readonly string[];
  readonly saveSucceeds: boolean;
  readonly attackName?: "Scimitar" | "Shortbow" | "Claw";
  readonly spellId?: "chill_touch" | "fire_bolt";
  readonly extraFills?: readonly BattleFill[];
};

// The attacker hits the target with its Scimitar, or with the weapon or
// spell the answers name; each question the hit asks is answered, and the
// holes asked are kept.
function attackerHits(
  session: BattleRuntimeSession,
  state: BattleState,
  targetId: CombatantId,
  answers: MeleeHitAnswers,
) {
  const turn = attackerTurn(state);
  const turnSession = battleRuntimeSessionForTest({ ...session, state: turn });
  const subject =
    answers.spellId === undefined
      ? statBlockAttackAct(
          turnSession,
          attackerId,
          answers.attackName ?? "Scimitar",
        ).subject
      : spellAct({ session: turnSession, spellId: answers.spellId }).subject;
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: turn, subject, fills });
  const targetHole = requireResultHole(resolve([]), "targetChoice");
  const chosenTarget =
    answers.spellId === undefined
      ? attackTargetFill(targetHole, attackerId, targetId)
      : targetFill(targetHole, targetId);
  const rollHole = requireResultHole(resolve([chosenTarget]), "attackRoll");
  const fills: BattleFill[] = [
    ...(answers.extraFills ?? []),
    chosenTarget,
    attackRollFill(rollHole, {
      total: 30,
      naturalD20: 15,
      ...(rollHole.rollMode === undefined
        ? {}
        : { rollMode: rollHole.rollMode }),
    }),
  ];
  const asked: BattleHole[] = [rollHole];
  for (let step = 0; step < 8; step += 1) {
    const result = resolve(fills);
    if (result.tag !== "needsHoles") return { result, asked };
    const [hole] = battleResolutionHolesForTest(result);
    if (hole === undefined) throw new Error("Expected a hole.");
    asked.push(hole);
    fills.push(answer(hole, answers));
  }
  throw new Error("The hit asked too many questions.");
}

function answer(hole: BattleHole, answers: MeleeHitAnswers): BattleFill {
  if (hole.kind === "simultaneousEffectOrder")
    return simultaneousEffectOrderFill(hole, answers.order);
  if (hole.kind === "savingThrowOutcome" && "targetIds" in hole)
    return savingThrowOutcomeFill(
      hole,
      hole.targetIds.map((targetId) => ({
        targetId,
        succeeded: answers.saveSucceeds,
      })),
    );
  if (hole.kind === "rolledDice") return damageRollFill(hole, 1);
  if (hole.kind === "concentrationSavingThrow")
    return concentrationSavingThrowFill(hole, false);
  throw new Error(`Unexpected hole ${hole.kind}.`);
}

function blinded(state: BattleState, id: CombatantId): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, id)),
    "blinded",
  );
}

const auraDisadvantage = {
  source: "emanationAura",
  mode: "disadvantage",
} as const;

describe("Holy Aura", () => {
  test("is cast with no fills as a 30-foot Emanation with nobody chosen yet", () => {
    const state = castHolyAura(holyAuraBattle());
    expect(snapshotBattle(state).emanationAuras).toEqual([
      expect.objectContaining({
        originId: spellCasterId,
        radiusFeet: movementFeet(30),
        active: true,
        memberIds: [],
      }),
    ]);
    expect(saveRollMode(state, spellCasterId)).toBeUndefined();
    expect(saveRollMode(state, allyId)).toBeUndefined();
  });

  test("the chosen creatures the table reports, the caster among them, have Advantage on saving throws", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellCasterId,
      allyId,
    ]);
    expect(saveRollMode(state, spellCasterId)).toBe("advantage");
    expect(saveRollMode(state, allyId)).toBe("advantage");
    expect(saveRollMode(state, spellTargetId)).toBeUndefined();
    expect(saveRollMode(reported(state, [allyId]), spellCasterId)).toBe(
      undefined,
    );
  });

  test("a chosen creature's Death Saving Throw has Advantage", () => {
    const state = reported(castHolyAura(holyAuraBattle({ allyHp: 0 })), [
      allyId,
    ]);
    expect(
      deathSavingThrowHole(state, requireCombatant(state, allyId)).rollMode,
    ).toBe("advantage");
    expect(
      deathSavingThrowHole(reported(state, []), requireCombatant(state, allyId))
        .rollMode,
    ).toBeUndefined();
  });

  test("an attacker the caster didn't choose has Disadvantage against a chosen creature", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [allyId]);
    expect(meleeRollModes(state, spellTargetId, allyId)).toContainEqual(
      auraDisadvantage,
    );
    expect(meleeRollModes(state, allyId, spellTargetId)).not.toContainEqual(
      auraDisadvantage,
    );
  });

  test("a chosen attacker has no Disadvantage against another chosen creature (A101)", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellTargetId,
      allyId,
    ]);
    expect(meleeRollModes(state, spellTargetId, allyId)).not.toContainEqual(
      auraDisadvantage,
    );
  });

  test("a caster the table didn't report has Disadvantage against a creature it chose (A101)", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [allyId]);
    expect(meleeRollModes(state, spellCasterId, allyId)).toContainEqual(
      auraDisadvantage,
    );
  });

  test("a caster the table reported has no Disadvantage against another chosen creature (A101)", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellCasterId,
      allyId,
    ]);
    expect(meleeRollModes(state, spellCasterId, allyId)).not.toContainEqual(
      auraDisadvantage,
    );
  });

  test("the table can report the caster, but not a creature twice", () => {
    const state = castHolyAura(holyAuraBattle());
    expect(reportMembers(state, [spellCasterId])).toMatchObject({
      tag: "resolved",
    });
    expect(reportMembers(state, [allyId, allyId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
  });

  test("the grants end with the spell", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellCasterId,
      allyId,
    ]);
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(saveRollMode(ended, allyId)).toBeUndefined();
    expect(meleeRollModes(ended, spellTargetId, allyId)).not.toContainEqual(
      auraDisadvantage,
    );
    expect(snapshotBattle(ended).emanationAuras).toEqual([]);
  });
});

describe("Holy Aura's saving throw for a Fiend or Undead that hits a chosen creature", () => {
  const saveFirst = [EMANATION_AURA_MELEE_HIT_SAVE_LABEL, ATTACK_DAMAGE_LABEL];

  test("a Fiend that fails the saving throw is Blinded", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [allyId]);
    const { result, asked } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(blinded(result.state, attackerId)).toBe(true);
    expect(asked).toContainEqual(
      expect.objectContaining({
        kind: "savingThrowOutcome",
        ability: "con",
        targetIds: [attackerId],
        auraOriginId: spellCasterId,
      }),
    );
  });

  test("an Undead that succeeds isn't Blinded", () => {
    const session = holyAuraBattle({ attackerType: "undead" });
    const state = reported(castHolyAura(session), [allyId]);
    const { result } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: true,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(blinded(result.state, attackerId)).toBe(false);
  });

  test("the saving throw comes after the damage when the attacker orders it so", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [allyId]);
    const { result } = attackerHits(session, state, allyId, {
      order: [ATTACK_DAMAGE_LABEL, EMANATION_AURA_MELEE_HIT_SAVE_LABEL],
      saveSucceeds: false,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(blinded(result.state, attackerId)).toBe(true);
  });

  test("a hit whose damage ends the spell first still calls for the saving throw (A102)", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [spellCasterId]);
    const { result, asked } = attackerHits(session, state, spellCasterId, {
      order: [ATTACK_DAMAGE_LABEL, EMANATION_AURA_MELEE_HIT_SAVE_LABEL],
      saveSucceeds: false,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(asked.map((hole) => hole.kind)).toContain(
      "concentrationSavingThrow",
    );
    expect(snapshotBattle(result.state).emanationAuras).toEqual([]);
    expect(blinded(result.state, attackerId)).toBe(true);
  });

  test.each([
    ["Scimitar", "with nobody to react to the damage", undefined, 0],
    ["Scimitar", "with a Reaction to the damage declined", true, 1],
    ["Claw", "with a Reaction to the damage declined", true, 1],
  ] as const)(
    "a host that gives one answer at a time gets that saving throw too, a %s %s",
    (attackName, _name, casterRebukes, windows) => {
      const session = holyAuraBattle({
        ...(attackName === "Scimitar"
          ? { attackerType: "fiend" }
          : {
              attackerType: "undead",
              attackerStatBlock: assertStatBlockForTest(
                statBlockCatalog,
                statBlockId("stat_block_ghoul"),
              ),
            }),
        ...(casterRebukes ? { casterRebukes } : {}),
      });
      const turnSession = battleRuntimeSessionForTest({
        ...session,
        state: attackerTurn(reported(castHolyAura(session), [spellCasterId])),
      });
      const answers = {
        order:
          attackName === "Scimitar"
            ? [ATTACK_DAMAGE_LABEL, EMANATION_AURA_MELEE_HIT_SAVE_LABEL]
            : [
                EMANATION_AURA_MELEE_HIT_SAVE_LABEL,
                ATTACK_DAMAGE_LABEL,
                STAT_BLOCK_ATTACK_HIT_SAVE_LABEL,
              ],
        saveSucceeds: false,
      };
      const cast = castThroughReactions({
        session: turnSession,
        subject: statBlockAttackAct(turnSession, attackerId, attackName)
          .subject,
        answer: (hole) => {
          if (hole.kind === "attackRoll")
            return attackRollFill(hole, {
              total: 30,
              naturalD20: 15,
              ...(hole.rollMode === undefined
                ? {}
                : { rollMode: hole.rollMode }),
            });
          if (hole.kind !== "targetChoice") return answer(hole, answers);
          return attackTargetFill(
            hole,
            attackerId,
            spellCasterId,
            (hole.damageTakenReactionRequests ?? []).map(
              ({ requiresVisibleSource: _sight, ...fact }) => ({
                ...fact,
                reactorCanSeeSource: true,
              }),
            ),
          );
        },
        reopen: reopenedCast,
      });
      expect(cast).toMatchObject({ outcome: "settled" });
      expect(cast.windows).toHaveLength(windows);
      expect(snapshotBattle(cast.state).emanationAuras).toEqual([]);
      expect(blinded(cast.state, attackerId)).toBe(true);
      expect(
        hasCondition(
          combatantConditions(
            cast.state,
            requireCombatant(cast.state, spellCasterId),
          ),
          "paralyzed",
        ),
      ).toBe(attackName === "Claw");
    },
  );

  test("a Blinded attacker stays Blinded when the hit's damage then ends the spell", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [spellCasterId]);
    const { result } = attackerHits(session, state, spellCasterId, {
      order: [EMANATION_AURA_MELEE_HIT_SAVE_LABEL, ATTACK_DAMAGE_LABEL],
      saveSucceeds: false,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(snapshotBattle(result.state).emanationAuras).toEqual([]);
    expect(blinded(result.state, attackerId)).toBe(true);
  });

  test("the attacker is Blinded until the end of its next turn", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [allyId]);
    const { result } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    const ownTurnEnded = endTurn({ state: result.state, actorId: attackerId });
    if (ownTurnEnded.tag !== "resolved")
      throw new Error("Expected the turn end.");
    expect(blinded(ownTurnEnded.state, attackerId)).toBe(true);
    const nextTurnEnded = attackerTurn(ownTurnEnded.state);
    const ended = endTurn({ state: nextTurnEnded, actorId: attackerId });
    if (ended.tag !== "resolved") throw new Error("Expected the turn end.");
    expect(blinded(ended.state, attackerId)).toBe(false);
  });

  describe("a Ghoul's Claw, whose hit calls for the target's saving throw too", () => {
    const clawAt = (order: readonly string[]) => {
      const session = holyAuraBattle({
        attackerType: "undead",
        attackerStatBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_ghoul"),
        ),
      });
      const state = reported(castHolyAura(session), [allyId]);
      return attackerHits(session, state, allyId, {
        attackName: "Claw",
        order,
        saveSucceeds: false,
      });
    };

    test.each([
      [saveFirst[0], saveFirst[1], STAT_BLOCK_ATTACK_HIT_SAVE_LABEL],
      [saveFirst[1], saveFirst[0], STAT_BLOCK_ATTACK_HIT_SAVE_LABEL],
      [saveFirst[1], STAT_BLOCK_ATTACK_HIT_SAVE_LABEL, saveFirst[0]],
    ])("asks for both in the order given: %s, %s, %s", (...order) => {
      const { result } = clawAt(order);
      if (result.tag !== "resolved") throw new Error(JSON.stringify(result));

      expect(blinded(result.state, attackerId)).toBe(true);
      expect(
        hasCondition(
          combatantConditions(
            result.state,
            requireCombatant(result.state, allyId),
          ),
          "paralyzed",
        ),
      ).toBe(true);
    });

    test("the target's can't come before the damage (A118)", () => {
      expect(
        clawAt([
          STAT_BLOCK_ATTACK_HIT_SAVE_LABEL,
          ATTACK_DAMAGE_LABEL,
          EMANATION_AURA_MELEE_HIT_SAVE_LABEL,
        ]).result,
      ).toMatchObject({ tag: "invalid" });
    });
  });

  test("nobody decides the saving throw: a decision for it is invalid", () => {
    const session = holyAuraBattle({ attackerType: "fiend" });
    const state = reported(castHolyAura(session), [allyId]);
    const { asked } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
    });
    const saveHole = asked.find((hole) => hole.kind === "savingThrowOutcome");
    if (saveHole === undefined || !("auraRef" in saveHole)) {
      throw new Error("Expected the aura's saving throw.");
    }
    const decision = {
      kind: "triggeredUseDecision",
      holeId: holeId(String(saveHole.holeId).replace(/:save$/u, ":decision")),
      value: "decline",
    } as const;
    const withDecision = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
      extraFills: [decision],
    });
    expect(withDecision.result).toMatchObject({ tag: "invalid" });
  });

  test("a Fiend's melee spell attack that hits calls for the saving throw", () => {
    const session = holyAuraBattle({
      attackerType: "fiend",
      attackerCastsSpells: true,
    });
    const state = reported(castHolyAura(session), [allyId]);
    const { result, asked } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
      spellId: "chill_touch",
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(blinded(result.state, attackerId)).toBe(true);
    expect(asked).toContainEqual(
      expect.objectContaining({
        kind: "savingThrowOutcome",
        targetIds: [attackerId],
        auraOriginId: spellCasterId,
      }),
    );
  });

  test("a Fiend's ranged spell attack calls for no saving throw", () => {
    const session = holyAuraBattle({
      attackerType: "fiend",
      attackerCastsSpells: true,
    });
    const state = reported(castHolyAura(session), [allyId]);
    const { result, asked } = attackerHits(session, state, allyId, {
      order: saveFirst,
      saveSucceeds: false,
      spellId: "fire_bolt",
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(blinded(result.state, attackerId)).toBe(false);
    expect(asked.map((hole) => hole.kind)).not.toContain("savingThrowOutcome");
  });

  test("a Humanoid attacker, a ranged attack roll, or a hit on a creature not chosen calls for no saving throw", () => {
    const humanoid = holyAuraBattle({ attackerType: "humanoid" });
    const { asked } = attackerHits(
      humanoid,
      reported(castHolyAura(humanoid), [allyId]),
      allyId,
      { order: saveFirst, saveSucceeds: false },
    );
    expect(asked.map((hole) => hole.kind)).not.toContain("savingThrowOutcome");
    const fiend = holyAuraBattle({ attackerType: "fiend" });
    const ranged = attackerHits(
      fiend,
      reported(castHolyAura(fiend), [allyId]),
      allyId,
      { order: saveFirst, saveSucceeds: false, attackName: "Shortbow" },
    );
    expect(ranged.asked.map((hole) => hole.kind)).toContain("rolledDice");
    expect(ranged.asked.map((hole) => hole.kind)).not.toContain(
      "savingThrowOutcome",
    );
    const notChosen = attackerHits(fiend, castHolyAura(fiend), allyId, {
      order: saveFirst,
      saveSucceeds: false,
    });
    expect(notChosen.asked.map((hole) => hole.kind)).not.toContain(
      "savingThrowOutcome",
    );
  });
});
