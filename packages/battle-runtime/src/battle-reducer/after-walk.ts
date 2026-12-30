import type { BattleSubject } from "../battle-subjects.ts";
import {
  afterCompelledApproach,
  afterCompelledFlee,
} from "./compelled-behavior-procedures.ts";
import { afterDirectedMove } from "./directed-move-procedures.ts";
import type { AfterWalk } from "./movement-procedures.ts";

/**
 * What the step that a paused walk belongs to still does once the walk is over,
 * or undefined when the walk was all of it.
 */
export function afterWalkOf(subject: BattleSubject): AfterWalk | undefined {
  if (subject.tag !== "runtimeCommand") return undefined;
  if (subject.command === "executeCompelledApproach")
    return afterCompelledApproach(subject);
  if (subject.command === "executeCompelledFlee")
    return afterCompelledFlee(subject);
  return subject.command === "executeDirectedMove"
    ? afterDirectedMove(subject)
    : undefined;
}
