// The moments at which the table can report that a standing area damages a
// creature, or makes it save. persistent-area-reports.ts offers them, and
// turn-end-areas.ts asks which of them are due as a turn ends.
import { Match } from "effect";
import type { BattleActiveEffect } from "../active-effect/types.ts";
import type { CombatantId } from "../identity.ts";
import {
  casterMovedPersistentAreaReport,
  originAttachedPersistentAreaReport,
  spatialManifestationReport,
  stationaryPersistentAreaReport,
  translatingPersistentAreaReport,
  type PersistentAreaReport,
} from "./persistent-area-save-damage.ts";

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
export function areaDamageReports(
  battle: Pick<
    PersistentAreaReport["resolution"],
    "state" | "battleObserverSenses"
  >,
  effect: Extract<
    BattleActiveEffect,
    { readonly kind: "persistentAreaSaveDamage" }
  >,
  actorId: CombatantId,
): readonly PersistentAreaReport[] {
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
