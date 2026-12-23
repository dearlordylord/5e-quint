import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";

// Saves that a persistent area asks for as the turn ends, which end the turn.
const TURN_ENDING_AREA_SAVE_TRIGGERS = [
  "endsTurnInArea",
  "endsTurnInLine",
  "endsTurnWithinFiveFeetOfSphere",
] as const;

/** Whether this subject ends the creature's turn. */
export function subjectEndsTurn(
  subject: BattleSubject,
  actorId: CombatantId,
): boolean {
  if (subject.tag !== "runtimeCommand" || subject.actorId !== actorId)
    return false;
  return (
    subject.command === "endTurn" ||
    ("trigger" in subject &&
      TURN_ENDING_AREA_SAVE_TRIGGERS.some(
        (trigger) => trigger === subject.trigger,
      ))
  );
}
