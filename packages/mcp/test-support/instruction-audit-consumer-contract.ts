import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
export type ObservedMcpToolResponse = Awaited<ReturnType<Client["callTool"]>>;

export type TableDiceInput =
  | {
      readonly tag: "provided";
      readonly groups: readonly { readonly results: readonly number[] }[];
    }
  | { readonly tag: "missing" };

export type BattleInputResumeRequest = {
  readonly client: Pick<Client, "callTool">;
  readonly playSessionId: string;
  readonly tableInput: TableDiceInput;
};

export type BattleInputResumeOutcome =
  | { readonly tag: "submitted"; readonly response: ObservedMcpToolResponse }
  | {
      readonly tag: "needsTableInput";
      readonly response: ObservedMcpToolResponse;
    }
  | { readonly tag: "refused"; readonly response: ObservedMcpToolResponse };

export type ResumeBattleInput = (
  request: BattleInputResumeRequest,
) => Promise<BattleInputResumeOutcome>;
