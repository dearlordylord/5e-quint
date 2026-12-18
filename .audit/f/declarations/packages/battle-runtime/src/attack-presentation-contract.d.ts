export declare const ATTACK_PRESENTATION_SIMPLE_JOIN_ISSUE_REASONS: readonly [
  "characterContextMissing",
  "weaponPresentationMissing",
  "statBlockAdmissionMissing",
  "statBlockPresentationMissing",
];
export declare const ATTACK_PRESENTATION_JOIN_ISSUE_REASONS: readonly [
  "characterContextMissing",
  "weaponPresentationMissing",
  "statBlockAdmissionMissing",
  "statBlockPresentationMissing",
  "statBlockProcedurePresentationJoin",
];
export type AttackPresentationJoinIssueReason =
  (typeof ATTACK_PRESENTATION_JOIN_ISSUE_REASONS)[number];
export type AttackPresentationJoinIssue =
  | {
      readonly tag: "attackPresentationJoinIssue";
      readonly reason: (typeof ATTACK_PRESENTATION_SIMPLE_JOIN_ISSUE_REASONS)[number];
    }
  | {
      readonly tag: "attackPresentationJoinIssue";
      readonly reason: "statBlockProcedurePresentationJoin";
      readonly issues: import("@dnd/shared/types").ReadonlyNonEmptyArray<
        import("./stat-block-presentation-contract.ts").StatBlockProcedurePresentationJoinIssue
      >;
    };
