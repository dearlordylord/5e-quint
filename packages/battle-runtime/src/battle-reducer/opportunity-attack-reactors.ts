// SRD 5.2.1 rules-glossary.md, "Opportunity Attacks": "You can make an
// Opportunity Attack when a creature that you can see leaves your reach using
// its action, its Bonus Action, its Reaction, or one of its speeds. To make the
// Opportunity Attack, take a Reaction to make one melee attack with a weapon or
// an Unarmed Strike against the provoking creature."
// The runtime keeps no positions. The movement question names the creatures
// that could make one, and the table says whose reach the route leaves
// (ASSUMPTIONS A194).
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleMovementHole,
  BattleOpportunityAttackReactor,
  BattleOpportunityAttackThreat,
  BattleOpportunityAttackThreatReport,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { attackTargetIsLegal } from "./attack-spatial.ts";
import {
  opportunityAttackExecutionCandidates,
  opportunityAttackOptionsForReactor,
} from "./movement-speed.ts";

function opportunityAttackReactor(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
): readonly BattleOpportunityAttackReactor[] {
  const reachesFeet = [
    ...new Set(
      opportunityAttackExecutionCandidates(state, reactorId, moverId).map(
        ({ reachFeet }) => Number(reachFeet),
      ),
    ),
  ]
    .sort((shorter, longer) => shorter - longer)
    .map(movementFeet);
  return isReadonlyArrayNonEmpty(reachesFeet)
    ? [{ reactorId, reachesFeet }]
    : [];
}

/** What a movement question tells the table about Opportunity Attacks. */
export function opportunityAttackReactorsField(
  state: BattleState,
  moverId: CombatantId,
): Pick<BattleMovementHole, "opportunityAttackReactors"> {
  const reactors = [...state.combatants.keys()].flatMap((reactorId) =>
    opportunityAttackReactor(state, reactorId, moverId),
  );
  return isReadonlyArrayNonEmpty(reactors)
    ? { opportunityAttackReactors: reactors }
    : {};
}

type ReportedThreats =
  | {
      readonly tag: "ok";
      readonly threats: readonly BattleOpportunityAttackThreat[];
    }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * The threats of a report that names no attack: one for each melee attack of
 * the reactor's whose reach the mover leaves at the reported distance, so the
 * reactor chooses among them when it takes the Reaction. That reach is the
 * shortest one that covers the distance. The mover is still within a longer one.
 */
function threatsForReport(
  state: BattleState,
  moverId: CombatantId,
  report: Exclude<
    BattleOpportunityAttackThreatReport,
    BattleOpportunityAttackThreat
  >,
): ReportedThreats {
  const attacks = opportunityAttackOptionsForReactor(
    state,
    report.reactorId,
    moverId,
  );
  const reaching = attacks.filter(({ attack, selection }) =>
    attackTargetIsLegal(state, report.reactorId, moverId, attack, [
      {
        kind: "attackTargetDistance",
        actorId: report.reactorId,
        targetId: moverId,
        ...selection,
        distanceFeet: report.distanceFeet,
        ...optionalProperty("cover", report.cover),
      },
    ]),
  );
  const reachLeftFeet = Math.min(
    ...reaching.map(({ reachFeet }) => Number(reachFeet)),
  );
  return attacks.length > 0 && reaching.length === 0
    ? {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threat distance is outside the reach of each of the reactor's melee attacks, or the mover has Total Cover from the reactor.",
      }
    : {
        tag: "ok",
        threats: reaching
          .filter(({ reachFeet }) => Number(reachFeet) === reachLeftFeet)
          .map(({ selection }) => ({ ...report, ...selection })),
      };
}

/**
 * The table's reports as threats. A report that names an attack is that
 * attack's threat.
 */
export function opportunityAttackThreatsForReports(
  state: BattleState,
  moverId: CombatantId,
  reports: readonly BattleOpportunityAttackThreatReport[],
): ReportedThreats {
  const threats: BattleOpportunityAttackThreat[] = [];
  for (const report of reports) {
    if (report.procedureRef !== undefined) {
      threats.push(report);
      continue;
    }
    if (report.reactorId === moverId || !state.combatants.has(report.reactorId))
      return {
        tag: "invalid",
        message:
          "Movement Opportunity Attack threat must name another creature in the battle.",
      };
    const reported = threatsForReport(state, moverId, report);
    if (reported.tag === "invalid") return reported;
    threats.push(...reported.threats);
  }
  return { tag: "ok", threats };
}
