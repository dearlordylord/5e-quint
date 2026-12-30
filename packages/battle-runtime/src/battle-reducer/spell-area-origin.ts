import { Match, Result } from "effect";
import type { CombatantId } from "../identity.ts";
import type {
  BattleSpellAreaChoice,
  BattleSpellAreaOriginAnchor,
  BattleState,
} from "../battle-state-execution.ts";
import { combatantOnBattlefield } from "./away-from-battlefield.ts";

type CombatantAnchoredArea = Extract<
  BattleSpellAreaChoice,
  { readonly originAnchorId: CombatantId }
>;

export function combatantAnchoredAreaOriginIs(
  area: BattleSpellAreaChoice,
  combatantId: CombatantId,
): area is CombatantAnchoredArea {
  return "originAnchorId" in area && area.originAnchorId === combatantId;
}

/** Where the table says that an area starts, before anything checks it. */
const spellAreaOriginAnchor = (
  area: BattleSpellAreaChoice,
): BattleSpellAreaOriginAnchor =>
  "originAnchor" in area
    ? area.originAnchor
    : { kind: "combatant", combatantId: area.originAnchorId };

/**
 * Why this isn't the burst around the creature a spell's attack was made
 * against. A familiar or steed that the attack dropped has disappeared:
 * the burst still starts where it was, and it makes no save.
 */
export function primaryTargetBurstAreaIssue(
  state: BattleState,
  area: BattleSpellAreaChoice,
  targetId: CombatantId | undefined,
): string | null {
  if (!spellAreaOriginMatchesCombatant(spellAreaOriginAnchor(area), targetId))
    return "attack-burst damage burst area must originate from the primary target.";
  return targetId !== undefined &&
    combatantOnBattlefield(state, targetId) !== undefined &&
    !area.affectedTargetIds.includes(targetId)
    ? "attack-burst damage burst area must include the primary target."
    : null;
}

export function admitSpellAreaOrigin(
  state: BattleState,
  area: BattleSpellAreaChoice,
): Result.Result<BattleSpellAreaOriginAnchor, string> {
  return Match.value(spellAreaOriginAnchor(area)).pipe(
    Match.when({ kind: "tableSelectedPoint" }, (anchor) =>
      Result.succeed(anchor),
    ),
    Match.when({ kind: "combatant" }, (anchor) =>
      state.combatants.has(anchor.combatantId)
        ? Result.succeed(anchor)
        : Result.fail(
            "Save-gate spell area origin anchor must be a combatant in this battle.",
          ),
    ),
    Match.exhaustive,
  );
}

export function spellAreaOriginMatchesCombatant(
  origin: BattleSpellAreaOriginAnchor,
  combatantId: CombatantId | undefined,
): boolean {
  return Match.value(origin).pipe(
    Match.when(
      { kind: "combatant" },
      (anchor) => anchor.combatantId === combatantId,
    ),
    Match.when({ kind: "tableSelectedPoint" }, () => false),
    Match.exhaustive,
  );
}
