import {
  BattleSubjectSchema,
  type BattleAttackExecutionSelection,
} from "@dnd/battle-runtime";
import { Result, Schema } from "effect";

/** Which branch an attack's target fill should have had, when it had another. */
export function attackTargetDistanceBranchMessage(
  args: unknown,
): string | undefined {
  if (!isRecord(args)) return undefined;
  const decodedSubject = Schema.decodeUnknownResult(
    Schema.toType(BattleSubjectSchema),
    { onExcessProperty: "error" },
  )(args.subject);
  if (Result.isFailure(decodedSubject)) return undefined;
  const subject = decodedSubject.success;
  const fill = args.fill;
  if (
    subject.tag !== "action" ||
    subject.action !== "attack" ||
    !isAttackTargetDistanceFill(fill)
  ) {
    return undefined;
  }
  return attackTargetDistanceMessageForSelection(subject);
}

export function attackTargetDistanceMessageForSelection(
  selection: BattleAttackExecutionSelection,
): string | undefined {
  if (Array.isArray(selection.statBlockDamageSelection)) {
    return "The supplied Stat Block attack target fill does not match its required branch. Copy fill.holeId from the current target hole; set value and targetId to the chosen combatantId; copy actorId from hole.attack.actorId and procedureRef, the complete statBlockDamageSelection, and any statBlockAttackType and attackDamageType from hole.attack.selection; provide nonnegative distanceFeet; omit attackAbility.";
  }
  if (
    typeof selection.attackAbility === "string" &&
    typeof selection.attackDamageType === "string"
  ) {
    return "The supplied Character attack target fill does not match its required branch. Copy fill.holeId from the current target hole; set value and targetId to the chosen combatantId; copy actorId from hole.attack.actorId and procedureRef, attackAbility, attackDamageType, and any weaponDelivery and ammunitionMagicBonus from hole.attack.selection; provide nonnegative distanceFeet; omit statBlockDamageSelection.";
  }
  return undefined;
}

function isAttackTargetDistanceFill(fill: unknown): boolean {
  if (!isRecord(fill) || fill.kind !== "targetChoice") return false;
  if (!Array.isArray(fill.spatialFacts)) return false;
  return fill.spatialFacts.some(
    (fact) => isRecord(fact) && fact.kind === "attackTargetDistance",
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
