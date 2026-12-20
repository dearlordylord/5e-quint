// A Sorcerer 6 (Charisma 16) with Elemental Affinity (Fire) and Conjure
// Minor Elementals, whose spell attacks carry the Emanation's extra Fire
// damage: the spell-attack routes' rider rolls offer the modifier as the
// Emanation casting's own use (ASSUMPTIONS.md A95).
import type { DamageType } from "@dnd/shared/types";
import conjureMinorElementalsInput from "../../surface/content/conjure_minor_elementals.json";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackRollFill,
  battleResolutionHolesForTest,
  targetFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
  syntheticElementalAffinityRecord,
} from "./elemental-affinity.test-support.ts";
import type { CombatantId } from "./identity.ts";
import {
  guidingBoltUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

export const RIDER_TARGET_HP = 80;
/** Charisma 16: the modifier is +3. */
export const CHARISMA_MODIFIER = 3;
export const FIRE_BOLT_ID = "fire_bolt";
const CONJURE_MINOR_ELEMENTALS_ID = "conjure_minor_elementals";
export const HUNTERS_MARK_ID = "hunters_mark";

type SpellAttackRoll = Parameters<typeof attackRollFill>[1];
/** A hit that isn't a Critical Hit. */
export const SPELL_ATTACK_HIT: SpellAttackRoll = { total: 25, naturalD20: 15 };
/** A Critical Hit. */
export const SPELL_ATTACK_CRITICAL: SpellAttackRoll = {
  total: 30,
  naturalD20: 20,
};

export type RolledDiceHole = Extract<
  BattleHole,
  { readonly kind: "rolledDice" }
>;
export type RolledDiceFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

/**
 * The caster's battle: Fire Bolt, Guiding Bolt, Ice Knife, Scorching Ray and
 * Conjure Minor Elementals, with a slot of each level they take.
 */
export function riderBattle(
  affinity: DamageType = "fire",
): BattleRuntimeSession {
  return spellBattle({
    cantrips: [spellRecord(FIRE_BOLT_ID)],
    preparedSpells: [
      decodeSpellRecordForTest(conjureMinorElementalsInput),
      spellRecord(guidingBoltUnitId),
      spellRecord(iceKnifeUnitId),
      spellRecord(scorchingRayUnitId),
    ],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
      { spellLevel: 4, count: 1 },
    ],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(affinity)],
    targetHp: RIDER_TARGET_HP,
    targetMaxHp: RIDER_TARGET_HP,
  });
}

/**
 * The caster with a synthetic Force Elemental Affinity, Fire Bolt and
 * Hunter's Mark (Force), so only the mark's roll qualifies.
 */
export function markRiderBattle(): BattleRuntimeSession {
  return spellBattle({
    cantrips: [spellRecord(FIRE_BOLT_ID)],
    preparedSpells: [spellRecord(HUNTERS_MARK_ID)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [
      elementalAffinityUnitRef(
        "force",
        syntheticElementalAffinityRecord("force"),
      ),
    ],
    targetHp: RIDER_TARGET_HP,
    targetMaxHp: RIDER_TARGET_HP,
  });
}

/** Ends turns until the given creature is next to act. */
export function turnOf(state: BattleState, actorId: CombatantId): BattleState {
  let turn = state;
  do {
    const ended = endTurn({ state: turn, actorId: currentActorId(turn) });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    turn = ended.state;
  } while (currentActorId(turn) !== actorId);
  return turn;
}

/**
 * Casts Conjure Minor Elementals; the table reports the members in it (the
 * target by default).
 */
export function castElementals(
  session: BattleRuntimeSession,
  memberIds: readonly CombatantId[] = [spellTargetId],
): BattleState {
  const act = spellAct({
    session,
    spellId: CONJURE_MINOR_ELEMENTALS_ID,
    slotLevel: 4,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") throw new Error(JSON.stringify(cast));
  const aura = snapshotBattle(cast.state).emanationAuras.find(
    (candidate) => candidate.originId === spellCasterId,
  );
  if (aura === undefined) throw new Error("Expected the Emanation.");
  const reported = resolveBattleSubject({
    state: cast.state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(cast.state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
  if (reported.tag !== "resolved") throw new Error(JSON.stringify(reported));
  return reported.state;
}

/**
 * Conjure Minor Elementals cast with the target in it, then the caster's next
 * turn, so its action and spell rules are fresh.
 */
export function withElementals(session: BattleRuntimeSession): BattleState {
  return turnOf(castElementals(session), spellCasterId);
}

/**
 * Casts Hunter's Mark (or moves it) onto the target with the caster's Bonus
 * Action: the state and the casting.
 */
export function castMark(
  session: BattleRuntimeSession,
  state: BattleState,
  targetId: CombatantId,
) {
  const act = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: HUNTERS_MARK_ID,
  });
  const marked = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill(requireHole(act.initialHoles, "targetChoice"), targetId),
    ],
  });
  if (marked.tag !== "resolved") throw new Error(JSON.stringify(marked));
  return { state: marked.state, procedureRef: act.subject.procedureRef };
}

/** The procedure the caster's Conjure Minor Elementals casting runs. */
export function elementalsRefOf(state: BattleState) {
  return snapshotBattle(state).emanationAuras[0]?.auraRef;
}

/** The modifiers a damage roll hole offers. */
export function offeredModifiers(
  hole: RolledDiceHole,
): readonly BattleSpellDamageRollAbilityModifierOption[] {
  return "spellDamageRollAbilityModifiers" in hole
    ? (hole.spellDamageRollAbilityModifiers ?? [])
    : [];
}

/** The damage roll with the given options chosen, echoed as offered. */
export function withModifiers(
  roll: RolledDiceFill,
  options: readonly BattleSpellDamageRollAbilityModifierOption[],
): RolledDiceFill {
  const [first, ...rest] = options.map((option) => ({
    procedureRef: option.procedureRef,
    groupIndex: option.groupIndex,
    ...(option.riderSourceProcedureRef === undefined
      ? {}
      : { riderSourceProcedureRef: option.riderSourceProcedureRef }),
  }));
  if (first === undefined) throw new Error("Expected a modifier to choose.");
  return { ...roll, spellDamageRollAbilityModifiers: [first, ...rest] };
}

/** The castings the caster's modifier uses name, in the order recorded. */
export function castingsUsed(state: BattleState) {
  const caster = requireCombatant(state, spellCasterId);
  return (
    caster.origin.kind === "character"
      ? caster.origin.spellDamageRollAbilityModifierUses
      : []
  ).map((use) => use.casting.spellProcedureRef);
}

export function hpOf(state: BattleState, id: CombatantId = spellTargetId) {
  return Number(requireCombatant(state, id).hp);
}

/**
 * Fire Bolt hitting the target in the Emanation, the caster choosing the
 * Emanation's damage type, up to the damage roll hole.
 */
export function fireBoltHit(
  session: BattleRuntimeSession,
  state: BattleState,
  elementalsType: DamageType = "fire",
) {
  const turn = battleRuntimeSessionForTest({ ...session, state });
  const act = spellAct({ session: turn, spellId: FIRE_BOLT_ID });
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    FIRE_BOLT_ID,
    spellCasterId,
    spellTargetId,
  );
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: act.subject, fills });
  const attackRoll = attackRollFill(
    requireResultHole(run([target]), "attackRoll"),
    SPELL_ATTACK_HIT,
  );
  const typeChoice = requireResultHole(
    run([target, attackRoll]),
    "damageTypeChoice",
  );
  const type: BattleFill = {
    kind: "damageTypeChoice",
    holeId: typeChoice.holeId,
    value: elementalsType,
  };
  const damage = requireResultHole(
    run([target, attackRoll, type]),
    "rolledDice",
  );
  return {
    damage,
    procedureRef: act.subject.procedureRef,
    resolve: (roll: RolledDiceFill) => run([target, attackRoll, type, roll]),
  };
}

/** How a test answers each damage roll hole, given the holes before it. */
export type DamageRollAnswer = (
  hole: RolledDiceHole,
  earlier: readonly RolledDiceHole[],
) => RolledDiceFill;

/**
 * Resolves the caster's spell at the target in the Emanation: each attack
 * hits, the Emanation's damage is `elementalsType`, the target fails each
 * save, and `damage` answers each damage roll. Returns the result and the
 * damage roll holes in the order they came.
 */
export function castAnswering(input: {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly spellId: string;
  readonly slotLevel?: number;
  readonly damage: DamageRollAnswer;
  readonly elementalsType?: DamageType;
  readonly attackRoll?: SpellAttackRoll;
}) {
  const turn = battleRuntimeSessionForTest({
    ...input.session,
    state: input.state,
  });
  const act = spellAct({
    session: turn,
    spellId: input.spellId,
    ...(input.slotLevel === undefined ? {} : { slotLevel: input.slotLevel }),
  });
  return {
    ...resolveAnswering({
      state: input.state,
      subject: act.subject,
      damage: input.damage,
      elementalsType: input.elementalsType ?? "fire",
      attackRoll: input.attackRoll ?? SPELL_ATTACK_HIT,
    }),
    procedureRef: act.subject.procedureRef,
  };
}

/** Resolves the subject, answering its holes as `castAnswering` says. */
export function resolveAnswering(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly damage: DamageRollAnswer;
  readonly elementalsType: DamageType;
  readonly attackRoll: SpellAttackRoll;
}) {
  const fills: BattleFill[] = [];
  const damageHoles: RolledDiceHole[] = [];
  for (let step = 0; step < 40; step += 1) {
    const result = resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills,
    });
    if (result.tag !== "needsHoles") return { result, damageHoles };
    const hole = battleResolutionHolesForTest(result).find(
      (candidate) => candidate.kind !== "objectTargetChoice",
    );
    if (hole === undefined) throw new Error("Expected a hole to answer.");
    if (hole.kind === "rolledDice") {
      fills.push(input.damage(hole, damageHoles));
      damageHoles.push(hole);
    } else {
      fills.push(answerHole(hole, input.elementalsType, input.attackRoll));
    }
  }
  throw new Error("Expected the spell to resolve.");
}

/**
 * The fill for a hole other than a damage roll: the target, a hit, the
 * Emanation's damage type, the target failing its save.
 */
export function answerHole(
  hole: BattleHole,
  elementalsType: DamageType,
  attackRoll: SpellAttackRoll = SPELL_ATTACK_HIT,
): BattleFill {
  if (hole.kind === "targetChoice") {
    return spellTargetFill(hole, "", spellCasterId, spellTargetId);
  }
  if (hole.kind === "attackRoll") return attackRollFill(hole, attackRoll);
  if (hole.kind === "damageTypeChoice") {
    return {
      kind: "damageTypeChoice",
      holeId: hole.holeId,
      value: elementalsType,
    };
  }
  if (hole.kind === "savingThrowOutcome") {
    return {
      kind: "savingThrowOutcome",
      holeId: hole.holeId,
      value: {
        area: {
          originAnchorId: spellTargetId,
          affectedTargetIds: [spellTargetId],
        },
        outcomes: [
          { targetId: spellTargetId, succeeded: false, withoutRoll: true },
        ],
      },
    };
  }
  throw new Error(`Unexpected ${hole.kind} hole.`);
}
