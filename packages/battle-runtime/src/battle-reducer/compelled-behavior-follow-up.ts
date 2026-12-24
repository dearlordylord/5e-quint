// The command that carries out each option of a compelled behavior.
import type { BattleCompelledBehaviorOption } from "../active-effect/execution-vocabulary.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";

export const COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION = {
  approach: "executeCompelledApproach",
  drop: "executeCompelledDrop",
  flee: "executeCompelledFlee",
  grovel: "executeCompelledGrovel",
  halt: null,
} as const satisfies Record<
  BattleCompelledBehaviorOption,
  BattleRuntimeCommand | null
>;

type CompelledBehaviorFollowUpCommand = Exclude<
  (typeof COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION)[BattleCompelledBehaviorOption],
  null
>;

export type CompelledBehaviorFollowUpSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: CompelledBehaviorFollowUpCommand;
  }
>;

export function isCompelledBehaviorFollowUpSubject(
  subject: BattleSubject,
): subject is CompelledBehaviorFollowUpSubject {
  return (
    subject.tag === "runtimeCommand" &&
    Object.values(COMPELLED_BEHAVIOR_FOLLOW_UP_BY_OPTION).some(
      (command) => command === subject.command,
    )
  );
}
