// What the table can report about a standing area that damages a creature or makes
// it save: that it appeared on the creature or moved into its space, or that the
// creature entered it, or starts or ends its turn there. The battle knows no positions, so it offers a report for
// every creature the area could still act on now; the table makes the ones that
// happened.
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
import { areaDamageReports } from "./persistent-area-damage-reports.ts";
import { persistentAreaReportHole } from "./persistent-area-save-damage.ts";
import { persistentAreaSaveConditionEscapeSavingThrowOutcomeHole } from "./persistent-spatial-spell-discovery.ts";
import {
  isPersistentAreaSubjectAllowedOutsideCurrentActorTurn,
  persistentAreaSaveCompositeReportHole,
  persistentAreaEntryOrStartSaveNotDueReason,
} from "./persistent-spatial-spell-procedures.ts";
import { boundPersistentAreaSaveConditionEscapeEffect } from "./persistent-spell-area-binding.ts";
import { participantTakesNoTurns } from "./turn-order-advance.ts";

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
