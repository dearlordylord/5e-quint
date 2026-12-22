// Plays a caster's attacks and spells on a creature that has Bestow Curse's
// damage curse, and on the same creature with another curse, so a test reads
// what the damage curse alone adds.
import {
  bestowCurseUnitId,
  curse,
  curseBattle,
  damageCurse,
  wisdomCurse,
  withFreshTurn,
} from "./bestow-curse.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

export const CURSED_HP = 100;
/** What each of the curse's d8s rolls. */
export const CURSE_DIE = 5;

export type RolledDiceHole = Extract<
  BattleHole,
  { readonly kind: "rolledDice" }
>;
export type RolledDiceFill = Extract<
  BattleFill,
  { readonly kind: "rolledDice" }
>;

/** The curse's dice a damage roll hole asks for after its own. */
export function curseRidersOf(hole: RolledDiceHole) {
  return "spellTargetDamageRiders" in hole
    ? (hole.spellTargetDamageRiders ?? []).filter(
        (rider) => rider.kind === "spellCurseDamageRider",
      )
    : [];
}

/** The damage roll with its own dice, then each curse's. */
export function damageRollWithCurses(
  hole: RolledDiceHole,
  ownGroups: readonly (readonly number[])[],
): RolledDiceFill {
  const dice = "critical" in hole && hole.critical ? 2 : 1;
  return damageRollFillWithGroups(hole, [
    ...ownGroups.map((group) => [...group]),
    ...curseRidersOf(hole).map(() => Array<number>(dice).fill(CURSE_DIE)),
  ]);
}

/**
 * The caster's turn, with the target cursed by an earlier casting. From a level
 * 5 slot up, it needs no Concentration.
 */
export function cursedBattle(
  curseOnTarget: "damage" | "wisdom",
  input: Partial<Parameters<typeof curseBattle>[0]> = {},
  curseSlotLevel = 5,
): BattleRuntimeSession {
  const session = curseBattle({
    casterHp: CURSED_HP,
    casterMaxHp: CURSED_HP,
    targetHp: CURSED_HP,
    targetMaxHp: CURSED_HP,
    extraTargetHp: CURSED_HP,
    extraTargetMaxHp: CURSED_HP,
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    spellSlots: ([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((spellLevel) => ({
      spellLevel,
      count: 2,
    })),
    ...input,
    preparedSpells: [
      spellRecord(bestowCurseUnitId),
      ...(input.preparedSpells ?? []),
    ],
  });
  return withFreshTurn(
    curse(
      session,
      curseOnTarget === "damage" ? damageCurse : wisdomCurse,
      curseSlotLevel,
    ),
  );
}

type AttackOutcome = "hit" | "critical" | "miss";
const ATTACK_ROLLS: Record<
  AttackOutcome,
  Parameters<typeof attackRollFill>[1]
> = {
  hit: { total: 25, naturalD20: 15 },
  critical: { total: 25, naturalD20: 20 },
  miss: { total: 3, naturalD20: 3 },
};

/** How a scene answers the holes of one attack or spell. */
export type SceneAnswers = {
  /** Each damage roll's own dice, in the order the rolls are asked. */
  readonly ownDice: readonly (readonly (readonly number[])[])[];
  readonly attack?: AttackOutcome;
  readonly saves?: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
  }[];
  readonly actorId?: CombatantId;
  readonly targetId?: CombatantId;
  /** A fill for a hole that needs more than the answers above. */
  readonly answer?: (hole: BattleHole) => BattleFill | undefined;
};

export type PlayedScene = {
  readonly state: BattleState;
  readonly fills: readonly BattleFill[];
  /** Every damage roll that was asked, in order. */
  readonly damageHoles: readonly RolledDiceHole[];
  /** Resolves the same subject with other fills. */
  readonly resolve: (fills: readonly BattleFill[]) => BattleResolutionResult;
};

function answerHole(hole: BattleHole, answers: SceneAnswers): BattleFill {
  const actorId = answers.actorId ?? spellCasterId;
  const targetId = answers.targetId ?? spellTargetId;
  if (hole.kind === "targetChoice") {
    return hole.attack === undefined
      ? spellTargetFill(hole, "", actorId, targetId)
      : attackTargetFill(hole, actorId, targetId);
  }
  if (hole.kind === "attackRoll") {
    return attackRollFill(hole, ATTACK_ROLLS[answers.attack ?? "hit"]);
  }
  if (hole.kind === "savingThrowOutcome") {
    return savingThrowOutcomeFill(
      hole,
      (answers.saves ?? [{ targetId, succeeded: false }]).map((save) => ({
        ...save,
        withoutRoll: true as const,
      })),
    );
  }
  throw new Error(`Unexpected ${hole.kind} hole.`);
}

/** Resolves the subject, answering each hole it asks. */
export function playScene(
  state: BattleState,
  subject: BattleSubject,
  answers: SceneAnswers,
): PlayedScene {
  const fills: BattleFill[] = [];
  const damageHoles: RolledDiceHole[] = [];
  const resolve = (answered: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: answered });
  for (let step = 0; step < 40; step += 1) {
    const result = resolve(fills);
    if (result.tag === "resolved") {
      return { state: result.state, fills, damageHoles, resolve };
    }
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    const holes = battleResolutionHolesForTest(result);
    const custom = holes.flatMap((hole) => answers.answer?.(hole) ?? [])[0];
    const hole = holes[0];
    if (custom !== undefined) {
      fills.push(custom);
    } else if (hole?.kind === "rolledDice") {
      const own = answers.ownDice[damageHoles.length];
      if (own === undefined) throw new Error("Expected no more damage rolls.");
      fills.push(damageRollWithCurses(hole, own));
      damageHoles.push(hole);
    } else if (hole !== undefined) {
      fills.push(answerHole(hole, answers));
    }
  }
  throw new Error("Expected the scene to resolve.");
}

export function hpOf(state: BattleState, id: CombatantId = spellTargetId) {
  return Number(requireCombatant(state, id).hp);
}

export type Darts = readonly {
  readonly targetId: CombatantId;
  readonly count: number;
}[];

/** Magic Missile's darts, each rolled as a 2, with no Reaction to the cast. */
export function magicMissileAnswers(allocations: Darts): SceneAnswers {
  return {
    ownDice: [allocations.map(({ count }) => Array<number>(count).fill(2))],
    answer: (hole) => {
      if (hole.kind === "targetSpatialFacts") {
        return {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [],
        };
      }
      return hole.kind === "spellTargetAllocation"
        ? {
            kind: "spellTargetAllocation",
            holeId: hole.holeId,
            value: { allocations },
            spatialFacts: allocations.map(({ targetId }) => ({
              kind: "spellTarget" as const,
              casterId: spellCasterId,
              targetId,
              sourceProcedureRef: hole.sourceProcedureRef,
            })),
          }
        : undefined;
    },
  };
}
