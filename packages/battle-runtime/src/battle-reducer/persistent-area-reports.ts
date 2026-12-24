// What the table can report about a standing damaging area: that it appeared on a
// creature or moved into its space, or that the creature entered it, or starts or
// ends its turn there. The battle knows no positions, so it offers a report for
// every creature the area could still act on now; the table makes the ones that
// happened.
import { Match } from "effect";
import type { BattleActiveEffect } from "../active-effect/types.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { combatantIdsOnBattlefield } from "./away-from-battlefield.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  casterMovedPersistentAreaReport,
  originAttachedPersistentAreaReport,
  persistentAreaReportHole,
  spatialManifestationReport,
  stationaryPersistentAreaReport,
  translatingPersistentAreaReport,
  type PersistentAreaReport,
} from "./persistent-area-save-damage.ts";
import { isPersistentAreaSubjectAllowedOutsideCurrentActorTurn } from "./persistent-spatial-spell-procedures.ts";
import { participantTakesNoTurns } from "./turn-order-advance.ts";

const APPEARING_AREA_TRIGGERS = [
  "appearsInArea",
  "firstEntryOnTurn",
  "turnEndInArea",
] as const;
const MOVING_AREA_TRIGGERS = [
  "areaMovesIntoSpace",
  "firstEntryOnTurn",
  "turnEndInArea",
] as const;
const MANIFESTATION_TRIGGERS = [
  "enemyFirstEntryOnTurn",
  "enemyTurnStartInArea",
] as const;

// One report for each moment the area acts at. Flaming Sphere and Moonbeam have
// a report of their own, `movableZoneSave`.
function areaReports(
  battle: Pick<
    PersistentAreaReport["resolution"],
    "state" | "battleObserverSenses"
  >,
  effect: BattleActiveEffect,
  actorId: CombatantId,
): readonly PersistentAreaReport[] {
  if (effect.kind !== "persistentAreaSaveDamage") return [];
  const { areaId, effectRef } = effect;
  const reported = <const Kind extends string>(kind: Kind) => ({
    ...battle,
    fills: [],
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "persistentAreaSaveDamageSave" as const,
      areaMembershipTrigger: { kind, areaId, effectRef },
    },
  });
  return Match.value(effect.lifecycle).pipe(
    Match.when("stationary", () =>
      APPEARING_AREA_TRIGGERS.map((kind) =>
        stationaryPersistentAreaReport(reported(kind)),
      ),
    ),
    Match.when("sourceTurnTranslation", () =>
      APPEARING_AREA_TRIGGERS.map((kind) =>
        translatingPersistentAreaReport(reported(kind)),
      ),
    ),
    Match.when("originAttached", () =>
      MOVING_AREA_TRIGGERS.map((kind) =>
        originAttachedPersistentAreaReport(reported(kind)),
      ),
    ),
    Match.when("casterMoveReposition", () =>
      MOVING_AREA_TRIGGERS.map((kind) =>
        casterMovedPersistentAreaReport(reported(kind)),
      ),
    ),
    Match.when("spatialManifestation", () =>
      MANIFESTATION_TRIGGERS.map((kind) =>
        spatialManifestationReport(reported(kind)),
      ),
    ),
    Match.when("collisionReposition", () => []),
    Match.when("directedReposition", () => []),
    Match.exhaustive,
  );
}

/**
 * The reports open now. A creature can be moved on another's turn, so an entry
 * is offered for every creature; the start and end of a turn are the acting
 * creature's. A report isn't offered once its trigger is spent this turn, nor
 * for a creature the area spares.
 */
export function persistentAreaReportActs(
  state: BattleState,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const battle = {
    state,
    ...optionalProperty("battleObserverSenses", battleObserverSenses),
  };
  const creatureIds = combatantIdsOnBattlefield(state).filter(
    (id) => !participantTakesNoTurns(state, id),
  );
  return [...state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .flatMap((effect) =>
      creatureIds.flatMap((id) => areaReports(battle, effect, id)),
    )
    .flatMap((report) => {
      const { subject } = report.resolution;
      if (
        subject.actorId !== currentActorId(state) &&
        !isPersistentAreaSubjectAllowedOutsideCurrentActorTurn(subject)
      ) {
        return [];
      }
      const hole = persistentAreaReportHole(report);
      return hole === null ? [] : [{ subject, initialHoles: [hole] }];
    });
}
