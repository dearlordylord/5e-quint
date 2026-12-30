// What the table can report about a standing area that damages a creature or makes
// it save: that it appeared on the creature or moved into its space, or that the
// creature entered it, or starts or ends its turn there. The battle knows no positions, so it offers a report for
// every creature the area could still act on now; the table makes the ones that
// happened.
import { Match } from "effect";
import type { BattleActiveEffect } from "../active-effect/types.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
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
import { persistentAreaSaveConditionEscapeSavingThrowOutcomeHole } from "./persistent-spatial-spell-discovery.ts";
import {
  isPersistentAreaSubjectAllowedOutsideCurrentActorTurn,
  persistentAreaSaveCompositeReportHole,
  persistentAreaEntryOrStartSaveNotDueReason,
} from "./persistent-spatial-spell-procedures.ts";
import { boundPersistentAreaSaveConditionEscapeEffect } from "./persistent-spell-area-binding.ts";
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

const COMPOSITE_AREA_TRIGGERS = [
  "firstEntryOnTurn",
  "turnStartInArea",
] as const;
const ESCAPABLE_AREA_TRIGGERS = ["entersArea", "startsTurnInArea"] as const;

export type PersistentAreaReportSubject = Extract<
  BattleSubject,
  {
    readonly command:
      | "persistentAreaSaveDamageSave"
      | "persistentAreaSaveCompositeSave"
      | "persistentAreaSaveConditionEscapeSave";
  }
>;

export function isPersistentAreaReportSubject(
  subject: BattleSubject,
): subject is PersistentAreaReportSubject {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "persistentAreaSaveDamageSave" ||
      subject.command === "persistentAreaSaveCompositeSave" ||
      subject.command === "persistentAreaSaveConditionEscapeSave")
  );
}

type OfferedReport = {
  readonly subject: PersistentAreaReportSubject;
  readonly hole: BattleHole | null;
};

// One report for each moment the area acts at. Flaming Sphere and Moonbeam have
// a report of their own, `movableZoneSave`.
function areaDamageReports(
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
    // It strikes at the start of its caster's turn, which asks for the creature.
    Match.when("sourceTurnStrike", () => []),
    Match.when("collisionReposition", () => []),
    Match.when("directedReposition", () => []),
    Match.exhaustive,
  );
}

function areaReports(
  battle: Parameters<typeof areaDamageReports>[0],
  effect: BattleActiveEffect,
  actorId: CombatantId,
): readonly OfferedReport[] {
  const { state } = battle;
  if (effect.kind === "persistentAreaSaveDamage") {
    return areaDamageReports(battle, effect, actorId).map((report) => ({
      subject: report.resolution.subject,
      hole: persistentAreaReportHole(report),
    }));
  }
  if (effect.kind === "persistentAreaSaveComposite") {
    const { areaId, effectRef } = effect;
    return COMPOSITE_AREA_TRIGGERS.map((kind) => {
      const subject = {
        tag: "runtimeCommand",
        actorId,
        command: "persistentAreaSaveCompositeSave",
        areaMembershipTrigger: { kind, areaId, effectRef },
      } as const;
      return {
        subject,
        hole: persistentAreaSaveCompositeReportHole(state, subject),
      };
    });
  }
  if (effect.kind !== "persistentAreaSaveConditionEscape") return [];
  const area = boundPersistentAreaSaveConditionEscapeEffect(state, effect);
  if (area === undefined || area.savedThisTurn.includes(actorId)) return [];
  const { areaId, effectRef } = area;
  return ESCAPABLE_AREA_TRIGGERS.filter(
    (trigger) =>
      persistentAreaEntryOrStartSaveNotDueReason(
        state,
        area,
        actorId,
        trigger,
      ) === null,
  ).map((trigger) => ({
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "persistentAreaSaveConditionEscapeSave",
      areaId,
      effectRef,
      trigger,
    },
    hole: persistentAreaSaveConditionEscapeSavingThrowOutcomeHole(
      state,
      actorId,
      area,
      trigger,
    ),
  }));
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
    .flatMap(({ subject, hole }) =>
      hole !== null &&
      (subject.actorId === currentActorId(state) ||
        isPersistentAreaSubjectAllowedOutsideCurrentActorTurn(subject))
        ? [{ subject, initialHoles: [hole] }]
        : [],
    );
}
