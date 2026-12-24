import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import type { BattleJournaledActionSubject } from "../battle-state-execution.ts";
import { ActionJournalRun } from "./action-journal.ts";

const noWindow = (): never => {
  throw new Error("Nobody reacts in this test.");
};

/** The first run of a journaled command that is called directly, without windows. */
export function withFirstJournalRun<
  Input extends {
    readonly state: BattleState;
    readonly subject: BattleJournaledActionSubject;
    readonly fills: readonly BattleFill[];
  },
>(input: Input): Input & { readonly journalRun: ActionJournalRun } {
  const { state, subject, fills } = input;
  return {
    ...input,
    journalRun: new ActionJournalRun({
      subject,
      journal: { before: state, fills, windows: [] },
      answeredIn: state,
      atWindow: { stopped: false },
      host: { decide: noWindow, react: noWindow, commit: noWindow },
    }),
  };
}

/** A report about an area, with the first run of its command. */
export function firstRunOfReport<
  Resolution extends Parameters<typeof withFirstJournalRun>[0],
  Report,
>(
  report: (resolution: Resolution) => Report,
  resolution: Resolution,
): [Report, ActionJournalRun] {
  return [report(resolution), withFirstJournalRun(resolution).journalRun];
}
