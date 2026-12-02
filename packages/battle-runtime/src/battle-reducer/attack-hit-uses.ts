// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import type {
  BattleAttackOutcomePoint,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import {
  brutalStrikeHitUseEntry,
  type BrutalStrikeSelection,
} from "./brutal-strike-effect.ts";
import { openHandTechniqueHitUseEntry } from "./open-hand-technique.ts";
import { punchAndGrabHitUseEntry } from "./punch-and-grab.ts";
import { stunningStrikeHitUseEntry } from "./stunning-strike.ts";
import {
  resolveTriggeredUsesAtPoint,
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
} from "./triggered-use-stage.ts";
import {
  weaponMasteryHitUseEntries,
  weaponMasterySapOnHit,
  type WeaponMasteryUseInput,
} from "./weapon-mastery-uses.ts";

/**
 * The uses at an attack's hit point, as one stage: Stunning Strike, Open Hand
 * Technique, Push, Topple, Punch and Grab and Brutal Strike's effect are
 * offered with their decisions, the chosen ones run in that order, and Sap,
 * which just happens, comes last. On a miss nothing is offered, so a decision
 * or follow-up for this point is invalid.
 *
 * Punch and Grab comes before Brutal Strike's effect, as its grapple came
 * before that effect when it ran after the damage: the grapple's reach is the
 * one the attack's facts gave, from before Forceful Blow's push and move. The
 * turn owner's choice of order (Simultaneous Effects) is a later step.
 */
export function resolveAttackHitUses(
  input: WeaponMasteryUseInput & {
    readonly hit: boolean;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
    /** The Brutal Strike its owner chose for this attack's roll, if any. */
    readonly brutalStrike: BrutalStrikeSelection | null;
    /** Whether the attack is part of the Attack action. */
    readonly attackAction: boolean;
  },
): TriggeredUseBodyResult {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackHit",
  } as const satisfies BattleAttackOutcomePoint;
  const result = resolveTriggeredUsesAtPoint({
    state: input.state,
    fills: input.fills,
    point,
    entries: input.hit ? attackHitUseEntries(input, point) : [],
  });
  if (result.tag !== "ok" || !input.hit) return result;
  const sapped = weaponMasterySapOnHit({ ...input, state: result.state });
  return sapped.tag === "ok"
    ? { ...sapped, shovePushes: result.shovePushes }
    : sapped;
}

function attackHitUseEntries(
  input: Parameters<typeof resolveAttackHitUses>[0],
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
  ].flatMap((entry) => (entry === null ? [] : [entry]));
}
