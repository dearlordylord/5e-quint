export declare const RETAINED_COMPANION_PROTOCOL_TAGS: readonly [
  "ordinaryFamiliarLikeOneAtATime",
  "attackExceptionFamiliarLikeOneAtATime",
  "ownerLongRestFamiliarLikeOneAtATime",
];
export type RetainedCompanionProtocolTag =
  (typeof RETAINED_COMPANION_PROTOCOL_TAGS)[number];
export type RetainedCompanionProtocol = {
  readonly tag: RetainedCompanionProtocolTag;
};
export type RetainedCompanionProtocolFacts = {
  readonly initiative: "own";
  readonly attack:
    | {
        readonly tag: "cannotAttack";
      }
    | {
        readonly tag: "ownerForgoesAttackForReactionAttack";
      };
  readonly dismissal: {
    readonly tag: "temporaryDismissalAndReappearance";
  };
  readonly expiration:
    | {
        readonly tag: "none";
      }
    | {
        readonly tag: "ownerFinishedLongRest";
      };
  readonly formCatalog: "spawnedCompanion" | "pactOfTheChain";
};
export declare function ordinaryFamiliarLikeProtocol(): RetainedCompanionProtocol;
export declare function pactFamiliarLikeProtocol(): RetainedCompanionProtocol;
export declare function ownerLongRestExpiringFamiliarLikeProtocol(): RetainedCompanionProtocol;
export declare function isRetainedCompanionProtocolTag(
  value: unknown,
): value is RetainedCompanionProtocolTag;
export declare function isAttackExceptionRetainedCompanionProtocol(
  protocol: RetainedCompanionProtocol,
): boolean;
export declare function retainedCompanionProtocolFacts(
  protocol: RetainedCompanionProtocol,
): RetainedCompanionProtocolFacts;
