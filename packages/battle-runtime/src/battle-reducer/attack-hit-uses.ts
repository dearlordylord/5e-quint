// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
import { damageAmount } from "@dnd/shared/types";
import type {
  BattleAttackHitAfterDamage,
  BattleAttackHitUsesAfterDamage,
  BattleAttackOutcomePoint,
  BattleHoleId,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  brutalStrikeHitUseEntry,
  type BrutalStrikeSelection,
} from "./brutal-strike-effect.ts";
import { openHandTechniqueHitUseEntry } from "./open-hand-technique.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { punchAndGrabHitUseEntry } from "./punch-and-grab.ts";
import { remarkableAthleteHitUseEntry } from "./remarkable-athlete-critical-movement.ts";
import { invalidResult } from "./result-helpers.ts";
import { stunningStrikeHitUseEntry } from "./stunning-strike.ts";
import {
  followUpAttackEntry,
  resolveTriggeredUsesAtPoint,
  resolveTriggeredUsesBeforeAttackDamage,
  triggeredUsesAfterAttackDamageFromOrder,
  type EarlierTriggeredUses,
  type OfferedFollowUpAttack,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
  type TriggeredUsesAfterAttackDamage,
} from "./triggered-use-stage.ts";
import {
  weaponMasteryDamageDealtUseOffered,
  weaponMasteryHitUseEntries,
  weaponMasterySapOnHit,
  type WeaponMasteryUseInput,
} from "./weapon-mastery-uses.ts";

/** The input of the uses at a weapon attack's hit point. */
export type AttackHitUsesInput = WeaponMasteryUseInput & {
  readonly hit: boolean;
  readonly criticalHit: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  /** The Brutal Strike its owner chose for this attack's roll, if any. */
  readonly brutalStrike: BrutalStrikeSelection | null;
  /** Whether the attack is part of the Attack action. */
  readonly attackAction: boolean;
  /** The follow-up attacks the hit offers (Cleave's, Horde Breaker's). */
  readonly followUpAttacks: readonly OfferedFollowUpAttack[];
};

/**
 * The uses at a weapon attack's hit point, as one stage: Remarkable Athlete,
 * Stunning Strike, Open Hand Technique, Push, Topple, Punch and Grab and
 * Brutal Strike's effect are offered with their decisions, and with the
 * attack's damage and its follow-up attacks (Cleave's, Horde Breaker's) they
 * are the things that happen at the hit, in the order the turn's creature
 * gives them (ASSUMPTIONS.md A88). The uses ordered before the damage run
 * here; Sap, which just happens and acts on nothing another use reads, comes
 * after them. The things ordered after the damage come back, to run once the
 * damage is dealt. On a miss nothing is offered, so an order, decision or
 * follow-up for this point is invalid.
 */
export function resolveAttackHitUses(input: AttackHitUsesInput):
  | (Extract<TriggeredUseBodyResult, { readonly tag: "ok" }> & {
      readonly afterDamage: TriggeredUsesAfterAttackDamage;
    })
  | Exclude<TriggeredUseBodyResult, { readonly tag: "ok" }> {
  const point = attackHitPoint(input.attackRollHoleId);
  if (!input.hit) {
    const missed = resolveTriggeredUsesAtPoint({
      state: input.state,
      fills: input.fills,
      point,
      entries: [],
    });
    return missed.tag === "ok"
      ? {
          ...missed,
          afterDamage: {
            point,
            entries: [],
            earlier: { relocatedCreatureIds: new Set() },
          },
        }
      : missed;
  }
  const result = resolveTriggeredUsesBeforeAttackDamage({
    state: input.state,
    fills: input.fills,
    point,
    entries: attackHitUseEntries(input, point),
  });
  if (result.tag !== "ok") return result;
  const sapped = weaponMasterySapOnHit({ ...input, state: result.state });
  return sapped.tag === "ok" ? { ...result, state: sapped.state } : sapped;
}

/**
 * The things at a weapon attack's hit that its order put after `resumeAfter`
 * (the damage, or a follow-up attack after it), rebuilt on the battle as it
 * stands once a Reaction to the damage, or the follow-up attack, has had its
 * turn (ASSUMPTIONS.md A90). An order that does not list `resumeAfter` is
 * invalid.
 */
export function attackHitUsesAfterDamage(
  input: AttackHitUsesInput,
  earlier: EarlierTriggeredUses,
  resumeAfter: Parameters<typeof triggeredUsesAfterAttackDamageFromOrder>[2],
): ReturnType<typeof triggeredUsesAfterAttackDamageFromOrder> {
  const point = attackHitPoint(input.attackRollHoleId);
  return triggeredUsesAfterAttackDamageFromOrder(
    {
      state: input.state,
      fills: input.fills,
      point,
      entries: attackHitUseEntries(input, point),
    },
    earlier,
    resumeAfter,
  );
}

/**
 * What a weapon attack's hit leaves for once its damage is dealt: the uses its
 * order put after the damage, or a use at its damage-dealt point (Slow). None
 * when neither is offered.
 */
export function attackHitUsesAfterDamageWork(
  input: AttackHitAfterDamageInput & {
    readonly damageDealt: Parameters<
      typeof weaponMasteryDamageDealtUseOffered
    >[0];
  },
): BattleAttackHitUsesAfterDamage | undefined {
  return input.afterDamage.entries.length === 0 &&
    !weaponMasteryDamageDealtUseOffered(input.damageDealt)
    ? undefined
    : {
        ...attackHitAfterDamage(input),
        damageAmount: damageAmount(input.damageDealt.damageAmount),
        resumeAfter: { kind: "attackDamage" },
      };
}

type AttackHitAfterDamageInput = {
  readonly afterDamage: TriggeredUsesAfterAttackDamage;
  readonly criticalHit: boolean;
  readonly brutalStrikeChosen: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/**
 * The facts of a weapon attack's hit that its work after the damage reads,
 * kept for when the attack waits before its damage is dealt.
 */
export function attackHitAfterDamage(
  input: AttackHitAfterDamageInput,
): BattleAttackHitAfterDamage {
  return {
    criticalHit: input.criticalHit,
    brutalStrikeChosen: input.brutalStrikeChosen,
    targetSpatialFacts: input.targetSpatialFacts,
    relocatedCreatureIds: [...input.afterDamage.earlier.relocatedCreatureIds],
  };
}

function attackHitPoint(
  attackRollHoleId: BattleHoleId,
): BattleAttackOutcomePoint {
  return { attackRollHoleId, outcome: "attackHit" };
}

function attackHitUseEntries(
  input: AttackHitUsesInput,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseEntry[] {
  const classFeatureInput = {
    state: input.state,
    actorId: input.attacker.combatantId,
    targetId: input.target.combatantId,
    attack: input.attack,
    grantedBy: input.grantedBy,
    fills: input.fills,
  };
  return [
    ...anyAttackHitUseEntries(
      {
        state: input.state,
        actorId: input.attacker.combatantId,
        criticalHit: input.criticalHit,
        fills: input.fills,
      },
      point,
    ),
    stunningStrikeHitUseEntry(classFeatureInput, point),
    openHandTechniqueHitUseEntry(classFeatureInput, point),
    ...weaponMasteryHitUseEntries(input, point),
    punchAndGrabHitUseEntry(
      {
        state: input.state,
        attackerId: input.attacker.combatantId,
        targetId: input.target.combatantId,
        attack: input.attack,
        attackAction: input.attackAction,
        targetSpatialFacts: input.targetSpatialFacts,
        fills: input.fills,
      },
      point,
    ),
    input.brutalStrike === null
      ? null
      : brutalStrikeHitUseEntry(
          {
            selection: input.brutalStrike,
            targetId: input.target.combatantId,
            fills: input.fills,
          },
          point,
        ),
    ...input.followUpAttacks.map(followUpAttackEntry),
  ].flatMap((entry) => (entry === null ? [] : [entry]));
}

type AnyAttackHitUseInput = {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly criticalHit: boolean;
  readonly fills: TriggeredUseFills;
};

/**
 * The uses at a hit whose trigger admits any attack roll, not only a weapon
 * attack: Remarkable Athlete ("immediately after you score a Critical Hit").
 */
function anyAttackHitUseEntries(
  input: AnyAttackHitUseInput,
  point: BattleAttackOutcomePoint,
): readonly TriggeredUseBodyEntry[] {
  const entry = remarkableAthleteHitUseEntry(input, point);
  return entry === null ? [] : [entry];
}

/**
 * The hit point of an attack roll that the weapon attack procedure does not
 * make (a spell attack, Cleave's attack): it offers the uses whose trigger
 * admits any attack roll. On a miss nothing is offered, so a decision or
 * follow-up for this point is invalid.
 */
export function resolveAnyAttackHitUses(
  input: AnyAttackHitUseInput & {
    readonly attackRollHoleId: BattleHoleId;
    readonly hit: boolean;
  },
): TriggeredUseBodyResult {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  return resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? anyAttackHitUseEntries(input, point) : [],
  });
}

/**
 * {@link resolveAnyAttackHitUses} for a subject: a question ends the command
 * with the subject's holes, and an invalid fill with `invalidFillState`, the
 * state the calling route reports for its other invalid fills at that step
 * (the state from before the command, or the state after the attack roll
 * where the route reports the roll it has recorded).
 */
export function resolveAnyAttackHitUsesForSubject(
  input: Parameters<typeof resolveAnyAttackHitUses>[0] & {
    readonly subject: BattleSubject;
    readonly invalidFillState: BattleState;
    /** Replay the interception roll against the original duplicate count until all hit uses settle. */
    readonly beforeDuplicateDestroyed?: BattleState;
  },
):
  | { readonly tag: "ok"; readonly state: BattleState }
  | {
      readonly tag: "result";
      readonly result: Exclude<
        BattleResolutionResult,
        { readonly tag: "resolved" }
      >;
    } {
  const uses = resolveAnyAttackHitUses(input);
  if (uses.tag === "invalid") {
    return {
      tag: "result",
      result: invalidResult(
        input.invalidFillState,
        "invalidFill",
        uses.message,
      ),
    };
  }
  if (uses.tag === "needsHoles") {
    return {
      tag: "result",
      result: needsHolesResult(
        input.beforeDuplicateDestroyed ?? input.state,
        input.subject,
        uses.holes,
      ),
    };
  }
  return { tag: "ok", state: uses.state };
}
