import { Match, Result } from "effect";

export const CHARACTER_BATTLE_ROUTE_SUBJECTS = [
  "sheetToBattleInit",
  "battleToSheetSettlement",
  "handoffResourceProjection",
  "handoffFeatureResourceProjection",
  "handoffSelectedReference",
  "handoffBattleMutation",
  "handoffEncounterComposition",
  "handoffParticipantMembership",
  "handoffSubjectProfileAvailability",
  "handoffInitiativeCurrentActor",
] as const;
export type CharacterBattleRouteSubject =
  (typeof CHARACTER_BATTLE_ROUTE_SUBJECTS)[number];

export const CHARACTER_BATTLE_ROUTE_HOLES = [
  "identityMatch",
  "hitPointProjection",
  "spellResourceProjection",
  "featureResourceProjection",
  "settlementConflict",
] as const;
export type CharacterBattleRouteHole =
  (typeof CHARACTER_BATTLE_ROUTE_HOLES)[number];

export const CHARACTER_BATTLE_ROUTE_FILLS = [
  "sheetProjection",
  "battleDelta",
  "resourceDelta",
  "settlementRejection",
] as const;
export type CharacterBattleRouteFill =
  (typeof CHARACTER_BATTLE_ROUTE_FILLS)[number];

export const CHARACTER_BATTLE_ROUTE_COMPOSITION_FACTS = [
  "sheetDerivedParticipantCandidate",
  "nonSheetParticipantMembership",
  "subjectProfileAvailabilityOwnership",
  "initiativeCountOwnership",
  "stableInitiativeOrderOwnership",
  "currentActorOwnership",
] as const;
export type CharacterBattleRouteCompositionFact =
  (typeof CHARACTER_BATTLE_ROUTE_COMPOSITION_FACTS)[number];

export const CHARACTER_BATTLE_ROUTE_HANDOFF_FACTS = [
  "selectedReferenceRetention",
  "sourceExactSpellSlotDelta",
  "sourceExactPactSlotDelta",
  "featureResourceDelta",
  "settlementConflict",
  "zeroHpStableLifecycle",
  "buildHitPointMaximumInput",
] as const;
export type CharacterBattleRouteHandoffFact =
  (typeof CHARACTER_BATTLE_ROUTE_HANDOFF_FACTS)[number];

export const CHARACTER_BATTLE_ROUTE_OWNERS = [
  "characterBattleSheet",
  "characterBattleBuildProjection",
  "characterBattleInitProjection",
  "characterBattleRuntime",
  "characterBattleSettlement",
  "characterBattleResourceProjection",
  "characterBattleEncounterSetup",
  "characterBattleSubjectProfile",
  "characterBattleInitiative",
] as const;
export type CharacterBattleRouteOwner =
  (typeof CHARACTER_BATTLE_ROUTE_OWNERS)[number];

export const CHARACTER_BATTLE_INIT_PROJECTION_ROUTE_ACTIONS = [
  "doProjectSheetHitPointsArmorClassConditionsAndProfiles",
  "doProjectSheetSpellcastingAndMetamagic",
  "doProjectPurePactMagicSlot",
  "doProjectMixedSpellAndPactSlots",
  "doRejectBuildMaximumAboveBuildMaximum",
  "doRejectStableRecoveryProgressDuringInit",
] as const;
export type CharacterBattleInitProjectionRouteAction =
  (typeof CHARACTER_BATTLE_INIT_PROJECTION_ROUTE_ACTIONS)[number];

export const CHARACTER_BATTLE_ENCOUNTER_COMPOSITION_ROUTE_ACTIONS = [
  "doProjectSheetCombatantForEncounter",
  "doComposeParticipantMembership",
  "doComposeSubjectProfiles",
  "doComposeInitiativeCurrentActor",
  "doEnterComposedBattleRuntime",
] as const;
export type CharacterBattleEncounterCompositionRouteAction =
  (typeof CHARACTER_BATTLE_ENCOUNTER_COMPOSITION_ROUTE_ACTIONS)[number];

export const CHARACTER_SESSION_SHEET_DERIVED_BATTLE_ACTS_ROUTE_ACTIONS = [
  "doEnterSheetDerivedSessionBattle",
  "doSettleSheetDerivedSpellSlot",
] as const;
export type CharacterSessionSheetDerivedBattleActsRouteAction =
  (typeof CHARACTER_SESSION_SHEET_DERIVED_BATTLE_ACTS_ROUTE_ACTIONS)[number];

export const CHARACTER_BATTLE_SETTLEMENT_ROUTE_ACTIONS = [
  "doSettleHitPointsConditionsSlotsAndPreservedSheetState",
  "doSettlePurePactMagicSlotExpenditure",
  "doSettleMixedSpellAndPactSlotExpenditure",
  "doSettleFeatureResourceExpenditure",
  "doRejectAmbiguousCreatedSpellSlotSource",
  "doRejectMismatchedCharacterIdentity",
  "doRejectMaximumHpDrift",
  "doRejectActiveWildShapeHandoff",
  "doRejectActiveBattleStateHandoff",
  "doRejectStableRecoveryProgressHandoff",
  "doSettleZeroHpStableLifecycle",
] as const;
export type CharacterBattleSettlementRouteAction =
  (typeof CHARACTER_BATTLE_SETTLEMENT_ROUTE_ACTIONS)[number];

export type CharacterBattleRouteEvent =
  | {
      readonly kind: "projectCharacterSheetToBattle";
      readonly subject: CharacterBattleRouteSubject;
      readonly owner: CharacterBattleRouteOwner;
    }
  | {
      readonly kind: "enterBattleRuntime";
      readonly subject: CharacterBattleRouteSubject;
      readonly owner: CharacterBattleRouteOwner;
    }
  | {
      readonly kind: "composeBattleEncounter";
      readonly subject: CharacterBattleRouteSubject;
      readonly facts: readonly CharacterBattleRouteCompositionFact[];
      readonly owner: CharacterBattleRouteOwner;
    }
  | {
      readonly kind: "settleBattleToCharacterSheet";
      readonly subject: CharacterBattleRouteSubject;
      readonly fill: CharacterBattleRouteFill;
      readonly holes: readonly CharacterBattleRouteHole[];
      readonly owner: CharacterBattleRouteOwner;
    }
  | {
      readonly kind: "rejectCharacterBattleHandoff";
      readonly subject: CharacterBattleRouteSubject;
      readonly fill: CharacterBattleRouteFill;
      readonly holes: readonly CharacterBattleRouteHole[];
      readonly owner: CharacterBattleRouteOwner;
    }
  | {
      readonly kind: "recordCharacterBattleHandoffFacts";
      readonly subject: CharacterBattleRouteSubject;
      readonly facts: readonly CharacterBattleRouteHandoffFact[];
      readonly owner: CharacterBattleRouteOwner;
    };

export type CharacterBattleFeatureResourceRouteObservation =
  | {
      readonly tag: "layOnHands";
      readonly result: Result.Result<unknown, unknown>;
    }
  | {
      readonly tag: "featureResourceRest";
      readonly result: Result.Result<unknown, unknown>;
    }
  | {
      readonly tag: "fontOfMagicSlotToPoints";
      readonly result: Result.Result<unknown, unknown>;
    }
  | {
      readonly tag: "fontOfMagicPointsToSlot";
      readonly result: Result.Result<unknown, unknown>;
    }
  | {
      readonly tag: "uncannyMetabolism";
      readonly result: Result.Result<unknown, unknown>;
    }
  | {
      readonly tag: "metamagicBattleBridgeAccepted";
      readonly result: Result.Result<unknown, unknown>;
    };

export function projectCharacterSheetToBattleRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "projectCharacterSheetToBattle",
    subject: input.subject,
    owner: input.owner,
  };
}

export function enterBattleRuntimeRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "enterBattleRuntime",
    subject: input.subject,
    owner: input.owner,
  };
}

export function composeBattleEncounterRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly facts: readonly CharacterBattleRouteCompositionFact[];
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "composeBattleEncounter",
    subject: input.subject,
    facts: uniqueSorted(input.facts),
    owner: input.owner,
  };
}

export function rejectCharacterBattleHandoffRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly fill: CharacterBattleRouteFill;
  readonly holes: readonly CharacterBattleRouteHole[];
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "rejectCharacterBattleHandoff",
    subject: input.subject,
    fill: input.fill,
    holes: uniqueSorted(input.holes),
    owner: input.owner,
  };
}

export function settleBattleToCharacterSheetRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly fill: CharacterBattleRouteFill;
  readonly holes: readonly CharacterBattleRouteHole[];
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "settleBattleToCharacterSheet",
    subject: input.subject,
    fill: input.fill,
    holes: uniqueSorted(input.holes),
    owner: input.owner,
  };
}

export function recordCharacterBattleHandoffFactsRoute(input: {
  readonly subject: CharacterBattleRouteSubject;
  readonly facts: readonly CharacterBattleRouteHandoffFact[];
  readonly owner: CharacterBattleRouteOwner;
}): CharacterBattleRouteEvent {
  return {
    kind: "recordCharacterBattleHandoffFacts",
    subject: input.subject,
    facts: uniqueSorted(input.facts),
    owner: input.owner,
  };
}

export function initialCharacterBattleInitProjectionRoute(): readonly CharacterBattleRouteEvent[] {
  return [];
}

export function characterBattleInitProjectionRouteAfter(
  action: CharacterBattleInitProjectionRouteAction,
): readonly CharacterBattleRouteEvent[] {
  return routeThroughAction(
    CHARACTER_BATTLE_INIT_PROJECTION_ROUTE_ACTIONS,
    characterBattleInitProjectionRouteStep,
    action,
  );
}

export function characterBattleInitProjectionRouteStep(
  route: readonly CharacterBattleRouteEvent[],
  action: CharacterBattleInitProjectionRouteAction,
): readonly CharacterBattleRouteEvent[] {
  return Match.value(action).pipe(
    Match.when("doProjectSheetHitPointsArmorClassConditionsAndProfiles", () =>
      sheetHitPointsArmorClassConditionsAndProfilesRoute(route),
    ),
    Match.when("doProjectSheetSpellcastingAndMetamagic", () =>
      sheetSpellcastingAndMetamagicRoute(route),
    ),
    Match.when("doProjectPurePactMagicSlot", () =>
      purePactMagicSlotRoute(route),
    ),
    Match.when("doProjectMixedSpellAndPactSlots", () =>
      mixedSpellAndPactSlotRoute(route),
    ),
    Match.when("doRejectBuildMaximumAboveBuildMaximum", () =>
      rejectMaximumRoute(route),
    ),
    Match.when("doRejectStableRecoveryProgressDuringInit", () =>
      rejectStableRecoveryRoute(route),
    ),
    Match.exhaustive,
  );
}

export function initialCharacterBattleEncounterCompositionRoute(): readonly CharacterBattleRouteEvent[] {
  return [];
}

export function characterBattleEncounterCompositionRoute(): readonly CharacterBattleRouteEvent[] {
  return routeThroughAction(
    CHARACTER_BATTLE_ENCOUNTER_COMPOSITION_ROUTE_ACTIONS,
    characterBattleEncounterCompositionRouteStep,
    "doEnterComposedBattleRuntime",
  );
}

export function characterBattleEncounterCompositionRouteStep(
  route: readonly CharacterBattleRouteEvent[],
  action: CharacterBattleEncounterCompositionRouteAction,
): readonly CharacterBattleRouteEvent[] {
  return Match.value(action).pipe(
    Match.when("doProjectSheetCombatantForEncounter", () =>
      projectSheetCombatantForEncounterRoute(route),
    ),
    Match.when("doComposeParticipantMembership", () =>
      composeParticipantMembershipRoute(route),
    ),
    Match.when("doComposeSubjectProfiles", () =>
      composeSubjectProfilesRoute(route),
    ),
    Match.when("doComposeInitiativeCurrentActor", () =>
      composeInitiativeCurrentActorRoute(route),
    ),
    Match.when("doEnterComposedBattleRuntime", () =>
      enterComposedBattleRuntimeRoute(route),
    ),
    Match.exhaustive,
  );
}

export function initialCharacterSessionSheetDerivedBattleActsRoute(): readonly CharacterBattleRouteEvent[] {
  return [];
}

export function characterSessionSheetDerivedBattleActsRouteStep(
  route: readonly CharacterBattleRouteEvent[],
  action: CharacterSessionSheetDerivedBattleActsRouteAction,
): readonly CharacterBattleRouteEvent[] {
  return Match.value(action).pipe(
    Match.when("doEnterSheetDerivedSessionBattle", () =>
      enterSheetDerivedSessionBattleRoute(route),
    ),
    Match.when("doSettleSheetDerivedSpellSlot", () =>
      settleSheetDerivedSpellSlotRoute(route),
    ),
    Match.exhaustive,
  );
}

export function initialCharacterBattleFeatureResourceHandoffRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    projectCharacterSheetToBattleRoute({
      subject: "handoffFeatureResourceProjection",
      owner: "characterBattleSheet",
    }),
  ];
}

export function appendCharacterBattleFeatureResourceHandoffRoute(
  route: readonly CharacterBattleRouteEvent[],
  observation: CharacterBattleFeatureResourceRouteObservation,
): readonly CharacterBattleRouteEvent[] {
  return Match.value(observation).pipe(
    Match.when({ tag: "layOnHands" }, (observed) =>
      Result.isSuccess(observed.result)
        ? acceptedFeatureResourceWithHitPointRoute(route)
        : rejectedFeatureResourceRoute(route, ["featureResourceProjection"]),
    ),
    Match.when({ tag: "featureResourceRest" }, (observed) =>
      Result.isSuccess(observed.result)
        ? acceptedFeatureResourceRoute(route)
        : rejectedFeatureResourceRoute(route, ["featureResourceProjection"]),
    ),
    Match.when({ tag: "fontOfMagicSlotToPoints" }, (observed) =>
      Result.isSuccess(observed.result)
        ? acceptedSpellResourceRoute(route)
        : rejectedSpellResourceRoute(route, [
            "spellResourceProjection",
            "settlementConflict",
          ]),
    ),
    Match.when({ tag: "fontOfMagicPointsToSlot" }, (observed) =>
      Result.isSuccess(observed.result)
        ? acceptedSpellResourceRoute(route)
        : rejectedFeatureResourceRoute(route, ["featureResourceProjection"]),
    ),
    Match.when({ tag: "uncannyMetabolism" }, (observed) =>
      Result.isSuccess(observed.result)
        ? acceptedFeatureResourceWithHitPointRoute(route)
        : rejectedFeatureResourceRoute(route, ["featureResourceProjection"]),
    ),
    Match.when({ tag: "metamagicBattleBridgeAccepted" }, (observed) =>
      Result.isSuccess(observed.result)
        ? metamagicBattleBridgeRoute(route)
        : rejectedFeatureResourceRoute(route, ["featureResourceProjection"]),
    ),
    Match.exhaustive,
  );
}

export function initialCharacterBattleSettlementRoute(): readonly CharacterBattleRouteEvent[] {
  return [
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleSheet",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffBattleMutation",
      owner: "characterBattleRuntime",
    }),
  ];
}

export function characterBattleSettlementRouteStep(
  route: readonly CharacterBattleRouteEvent[],
  action: CharacterBattleSettlementRouteAction,
): readonly CharacterBattleRouteEvent[] {
  return Match.value(action).pipe(
    Match.when("doSettleHitPointsConditionsSlotsAndPreservedSheetState", () =>
      settleHitPointsConditionsSlotsAndPreservedSheetStateRoute(route),
    ),
    Match.when("doSettlePurePactMagicSlotExpenditure", () =>
      settlePurePactMagicSlotExpenditureRoute(route),
    ),
    Match.when("doSettleMixedSpellAndPactSlotExpenditure", () =>
      settleMixedSpellAndPactSlotExpenditureRoute(route),
    ),
    Match.when("doSettleFeatureResourceExpenditure", () =>
      settleFeatureResourceExpenditureRoute(route),
    ),
    Match.when("doRejectAmbiguousCreatedSpellSlotSource", () =>
      rejectAmbiguousCreatedSpellSlotSourceRoute(route),
    ),
    Match.when("doRejectMismatchedCharacterIdentity", () =>
      rejectIdentityMismatchRoute(route),
    ),
    Match.when("doRejectMaximumHpDrift", () =>
      rejectMaximumHpDriftRoute(route),
    ),
    Match.when("doRejectActiveWildShapeHandoff", () =>
      rejectSettlementConflictRoute(route),
    ),
    Match.when("doRejectActiveBattleStateHandoff", () =>
      rejectSettlementConflictRoute(route),
    ),
    Match.when("doRejectStableRecoveryProgressHandoff", () =>
      rejectSettlementConflictRoute(route),
    ),
    Match.when("doSettleZeroHpStableLifecycle", () =>
      settleZeroHpStableLifecycleRoute(route),
    ),
    Match.exhaustive,
  );
}

function routeThroughAction<const Actions extends readonly string[]>(
  actions: Actions,
  step: (
    route: readonly CharacterBattleRouteEvent[],
    action: Actions[number],
  ) => readonly CharacterBattleRouteEvent[],
  target: Actions[number],
): readonly CharacterBattleRouteEvent[] {
  return actions
    .slice(0, actions.indexOf(target) + 1)
    .reduce<readonly CharacterBattleRouteEvent[]>(step, []);
}

function sheetHitPointsArmorClassConditionsAndProfilesRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleSheet",
    }),
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleBuildProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "sheetToBattleInit",
      facts: ["buildHitPointMaximumInput"],
      owner: "characterBattleBuildProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleInitProjection",
    }),
  ];
}

function sheetSpellcastingAndMetamagicRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleSheet",
    }),
    projectCharacterSheetToBattleRoute({
      subject: "handoffFeatureResourceProjection",
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffFeatureResourceProjection",
      facts: ["featureResourceDelta"],
      owner: "characterBattleResourceProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleInitProjection",
    }),
  ];
}

function purePactMagicSlotRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactPactSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleInitProjection",
    }),
  ];
}

function mixedSpellAndPactSlotRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactPactSlotDelta", "sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleInitProjection",
    }),
  ];
}

function rejectMaximumRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "sheetToBattleInit",
      fill: "sheetProjection",
      holes: ["hitPointProjection"],
      owner: "characterBattleBuildProjection",
    }),
  ];
}

function rejectStableRecoveryRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "sheetToBattleInit",
      fill: "sheetProjection",
      holes: ["settlementConflict"],
      owner: "characterBattleInitProjection",
    }),
  ];
}

function projectSheetCombatantForEncounterRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleInitProjection",
    }),
  ];
}

function composeParticipantMembershipRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    composeBattleEncounterRoute({
      subject: "handoffParticipantMembership",
      facts: [
        "nonSheetParticipantMembership",
        "sheetDerivedParticipantCandidate",
      ],
      owner: "characterBattleEncounterSetup",
    }),
  ];
}

function composeSubjectProfilesRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    composeBattleEncounterRoute({
      subject: "handoffSubjectProfileAvailability",
      facts: ["subjectProfileAvailabilityOwnership"],
      owner: "characterBattleSubjectProfile",
    }),
  ];
}

function composeInitiativeCurrentActorRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    composeBattleEncounterRoute({
      subject: "handoffInitiativeCurrentActor",
      facts: [
        "currentActorOwnership",
        "initiativeCountOwnership",
        "stableInitiativeOrderOwnership",
      ],
      owner: "characterBattleInitiative",
    }),
  ];
}

function enterComposedBattleRuntimeRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    enterBattleRuntimeRoute({
      subject: "handoffEncounterComposition",
      owner: "characterBattleRuntime",
    }),
  ];
}

function enterSheetDerivedSessionBattleRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleInitProjection",
    }),
    composeBattleEncounterRoute({
      subject: "handoffParticipantMembership",
      facts: [
        "nonSheetParticipantMembership",
        "sheetDerivedParticipantCandidate",
      ],
      owner: "characterBattleEncounterSetup",
    }),
    composeBattleEncounterRoute({
      subject: "handoffSubjectProfileAvailability",
      facts: ["subjectProfileAvailabilityOwnership"],
      owner: "characterBattleSubjectProfile",
    }),
    composeBattleEncounterRoute({
      subject: "handoffInitiativeCurrentActor",
      facts: [
        "currentActorOwnership",
        "initiativeCountOwnership",
        "stableInitiativeOrderOwnership",
      ],
      owner: "characterBattleInitiative",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffEncounterComposition",
      owner: "characterBattleRuntime",
    }),
  ];
}

function settleSheetDerivedSpellSlotRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "battleToSheetSettlement",
      fill: "battleDelta",
      holes: ["hitPointProjection"],
      owner: "characterBattleSettlement",
    }),
    settleBattleToCharacterSheetRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes: ["spellResourceProjection"],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function acceptedFeatureResourceRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    projectCharacterSheetToBattleRoute({
      subject: "handoffFeatureResourceProjection",
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffFeatureResourceProjection",
      facts: ["featureResourceDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function acceptedFeatureResourceWithHitPointRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...acceptedFeatureResourceRoute(route),
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleSheet",
    }),
  ];
}

function rejectedFeatureResourceRoute(
  route: readonly CharacterBattleRouteEvent[],
  holes: readonly CharacterBattleRouteHole[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "handoffFeatureResourceProjection",
      fill: "resourceDelta",
      holes,
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffFeatureResourceProjection",
      facts: ["settlementConflict"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function acceptedSpellResourceRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...acceptedFeatureResourceRoute(route),
    projectCharacterSheetToBattleRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function rejectedSpellResourceRoute(
  route: readonly CharacterBattleRouteEvent[],
  holes: readonly CharacterBattleRouteHole[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes,
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["settlementConflict"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function metamagicBattleBridgeRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...acceptedFeatureResourceRoute(route),
    enterBattleRuntimeRoute({
      subject: "handoffBattleMutation",
      owner: "characterBattleRuntime",
    }),
    enterBattleRuntimeRoute({
      subject: "handoffResourceProjection",
      owner: "characterBattleRuntime",
    }),
  ];
}

function settleHitPointsConditionsSlotsAndPreservedSheetStateRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "battleToSheetSettlement",
      fill: "battleDelta",
      holes: [],
      owner: "characterBattleSettlement",
    }),
    settleBattleToCharacterSheetRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes: [],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactPactSlotDelta", "sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
    projectCharacterSheetToBattleRoute({
      subject: "sheetToBattleInit",
      owner: "characterBattleSheet",
    }),
  ];
}

function settleFeatureResourceExpenditureRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "handoffFeatureResourceProjection",
      fill: "resourceDelta",
      holes: [],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffFeatureResourceProjection",
      facts: ["featureResourceDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function settlePurePactMagicSlotExpenditureRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes: [],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactPactSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function settleMixedSpellAndPactSlotExpenditureRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "handoffResourceProjection",
      fill: "resourceDelta",
      holes: [],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["sourceExactPactSlotDelta", "sourceExactSpellSlotDelta"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function rejectAmbiguousCreatedSpellSlotSourceRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "handoffResourceProjection",
      fill: "settlementRejection",
      holes: ["spellResourceProjection", "settlementConflict"],
      owner: "characterBattleResourceProjection",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "handoffResourceProjection",
      facts: ["settlementConflict"],
      owner: "characterBattleResourceProjection",
    }),
  ];
}

function rejectIdentityMismatchRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "battleToSheetSettlement",
      fill: "settlementRejection",
      holes: ["identityMatch"],
      owner: "characterBattleSettlement",
    }),
  ];
}

function rejectMaximumHpDriftRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "battleToSheetSettlement",
      fill: "settlementRejection",
      holes: ["hitPointProjection"],
      owner: "characterBattleSettlement",
    }),
  ];
}

function rejectSettlementConflictRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    rejectCharacterBattleHandoffRoute({
      subject: "battleToSheetSettlement",
      fill: "settlementRejection",
      holes: ["settlementConflict"],
      owner: "characterBattleSettlement",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "battleToSheetSettlement",
      facts: ["settlementConflict"],
      owner: "characterBattleSettlement",
    }),
  ];
}

function settleZeroHpStableLifecycleRoute(
  route: readonly CharacterBattleRouteEvent[],
): readonly CharacterBattleRouteEvent[] {
  return [
    ...route,
    settleBattleToCharacterSheetRoute({
      subject: "battleToSheetSettlement",
      fill: "battleDelta",
      holes: [],
      owner: "characterBattleSettlement",
    }),
    recordCharacterBattleHandoffFactsRoute({
      subject: "battleToSheetSettlement",
      facts: ["zeroHpStableLifecycle"],
      owner: "characterBattleSettlement",
    }),
  ];
}

function uniqueSorted<const Value extends string>(
  values: readonly Value[],
): readonly Value[] {
  return Array.from(new Set(values)).sort();
}
