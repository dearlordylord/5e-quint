// -*- mode: Bluespec; -*-

// RAW trace:
// - .references/srd-5.2.1/character-creation.md#Record Class Features:
//   class features can offer choices during character creation.
// - .references/srd-5.2.1/character-creation.md#Gaining a Level: new class
//   features can offer choices during level advancement.
// - packages/character-creation-runtime/VOCABULARY.md: Character Draft,
//   Creation Hole, Creation Fill, Support Profile, and Finalization Gate.
// - UBIQUITOUS_LANGUAGE.md: Proficiency, Ability Scores, Equipment, and Spell
//   Ownership Terms.
module characterCreationRuntimeRouteMbt {
  import characterCreationReducerRoute.* from "./character-creation-reducer-route"

  type RuntimeRouteStage =
    | RuntimeDraftOpen
    | RuntimeInitialManifestFilled
    | RuntimeInitialChoicesFilled
    | RuntimeAbilityScoresFilled
    | RuntimeManifestChoicesFilled
    | RuntimePurchaseFilled
    | RuntimeFinalized
    | RuntimeRejected

  type RuntimeRouteState = {
    stage: RuntimeRouteStage,
    qRoute: List[CharacterCreationRouteEvent],
    // Which draft of openDraftStep this is. The driver does not see it.
    draft: int,
  }

  var qState: RuntimeRouteState

  pure def qRoute: List[CharacterCreationRouteEvent] = qState.qRoute

  pure val initialDraftRoute: List[CharacterCreationRouteEvent] =
    List(
      routeCreateCharacterDraft(CharacterDraftOwner),
      routeDiscoverCreationHoles(
        CreationDraftStateRouteSubject,
        Set(
          CreationDraftStructureHoleFamily,
          CreationProgressionHoleFamily,
          CreationAbilityScoreHoleFamily,
        ),
        CreationHoleFrontierOwner,
      ),
    )

  pure def applyFillBatchRoute(
    route: List[CharacterCreationRouteEvent],
    fills: Set[CharacterCreationRouteFillFamily],
    holes: Set[CharacterCreationRouteHoleFamily],
    owner: CharacterCreationRouteOwnerGroup,
  ): List[CharacterCreationRouteEvent] =
    route
      .append(
        routeApplyCreationFillBatch(
          CreationFillBatchRouteSubject,
          fills,
          holes,
          owner,
        )
      )
      .append(
        routeDiscoverCreationHoles(
          CreationOptionDiscoveryRouteSubject,
          holes,
          CreationHoleFrontierOwner,
        )
      )

  pure def recordCreationFactsRoute(
    route: List[CharacterCreationRouteEvent],
    subject: CharacterCreationRouteSubjectFamily,
    facts: Set[CharacterCreationRouteFactFamily],
    owner: CharacterCreationRouteOwnerGroup,
  ): List[CharacterCreationRouteEvent] =
    route.append(routeRecordCreationFacts(subject, facts, owner))

  pure def finalizeRoute(
    route: List[CharacterCreationRouteEvent],
  ): List[CharacterCreationRouteEvent] =
    route
      .append(
        routeProjectCharacterBuildFacts(
          CreationBuildProjectionRouteSubject,
          CharacterBuildOwner,
        )
      )
      .append(
        routeRecordCreationFacts(
          CreationBuildProjectionRouteSubject,
          Set(
            CreationBuildProjectionInputFact,
            CreationHitPointMaximumBuildInputFact,
          ),
          CharacterBuildOwner,
        )
      )
      .append(
        routeFinalizeCharacterDraft(
          CreationFinalizationRouteSubject,
          CharacterBuildOwner,
        )
      )

  pure def stageHoleFamilies(
    stage: RuntimeRouteStage,
  ): Set[CharacterCreationRouteHoleFamily] = match stage {
    | RuntimeDraftOpen =>
        Set(CreationProgressionHoleFamily, CreationDraftStructureHoleFamily, CreationAbilityScoreHoleFamily)
    | RuntimeInitialManifestFilled =>
        Set(CreationUnitChoiceHoleFamily, CreationEquipmentSelectionHoleFamily)
    | RuntimeInitialChoicesFilled =>
        Set(
          CreationAbilityScoreHoleFamily,
          CreationUnitChoiceHoleFamily,
          CreationEquipmentSelectionHoleFamily,
        )
    | RuntimeAbilityScoresFilled =>
        Set(CreationProgressionHoleFamily, CreationDraftStructureHoleFamily)
    | RuntimeManifestChoicesFilled =>
        Set(CreationEquipmentSelectionHoleFamily)
    | RuntimePurchaseFilled =>
        Set(CreationLoadoutHoleFamily)
    | RuntimeFinalized =>
        Set()
    | RuntimeRejected =>
        Set()
  }

  action recordRoute(
    stage: RuntimeRouteStage,
    route: List[CharacterCreationRouteEvent],
  ): bool = all {
    qState' = qState.with("stage", stage).with("qRoute", route),
  }

  pure def openDraft(draft: int): RuntimeRouteState =
    { stage: RuntimeDraftOpen, qRoute: initialDraftRoute, draft: draft }

  action init = qState' = openDraft(0)

  action doFillInitialManifest = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeInitialManifestFilled,
      applyFillBatchRoute(
        qRoute,
        Set(CreationProgressionFill, CreationChoiceSetFill, CreationAbilityScoreAssignmentFill),
        Set(CreationUnitChoiceHoleFamily, CreationEquipmentSelectionHoleFamily),
        CharacterDraftOwner,
      ),
    ),
  }

  action doFillInitialChoicesOnly = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeInitialChoicesFilled,
      recordCreationFactsRoute(
        applyFillBatchRoute(
          qRoute,
          Set(CreationProgressionFill, CreationChoiceSetFill),
          Set(
            CreationAbilityScoreHoleFamily,
            CreationUnitChoiceHoleFamily,
            CreationEquipmentSelectionHoleFamily,
          ),
          CharacterDraftOwner,
        ),
        CreationDraftStateRouteSubject,
        Set(CreationPartialFillDraftFact),
        CharacterDraftOwner,
      ),
    ),
  }

  action doFillAbilityScoresOnly = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeAbilityScoresFilled,
      recordCreationFactsRoute(
        applyFillBatchRoute(
          qRoute,
          Set(CreationAbilityScoreAssignmentFill),
          Set(CreationProgressionHoleFamily, CreationDraftStructureHoleFamily),
          CharacterDraftOwner,
        ),
        CreationDraftStateRouteSubject,
        Set(CreationPartialFillDraftFact),
        CharacterDraftOwner,
      ),
    ),
  }

  action doFillManifestChoices = all {
    qState.stage == RuntimeInitialManifestFilled,
    recordRoute(
      RuntimeManifestChoicesFilled,
      applyFillBatchRoute(
        qRoute,
        Set(CreationChoiceSetFill, CreationEquipmentSelectionFill),
        Set(CreationEquipmentSelectionHoleFamily),
        CreationSupportProfileAdmissionOwner,
      ),
    ),
  }

  action doFillManifestPurchase = all {
    qState.stage == RuntimeManifestChoicesFilled,
    recordRoute(
      RuntimePurchaseFilled,
      applyFillBatchRoute(
        qRoute,
        Set(CreationEquipmentSelectionFill),
        Set(CreationLoadoutHoleFamily),
        CreationSupportProfileAdmissionOwner,
      ),
    ),
  }

  action doFillManifestLoadout = all {
    qState.stage == RuntimePurchaseFilled,
    recordRoute(
      RuntimeFinalized,
      finalizeRoute(
        applyFillBatchRoute(
          qRoute,
          Set(CreationLoadoutSelectionFill),
          Set(),
          CharacterDraftOwner,
        )
      ),
    ),
  }

  action doRejectStaleInitialManifest = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeRejected,
      recordCreationFactsRoute(
        applyFillBatchRoute(
          qRoute,
          Set(CreationProgressionFill, CreationChoiceSetFill, CreationAbilityScoreAssignmentFill),
          Set(
            CreationDraftStructureHoleFamily,
            CreationProgressionHoleFamily,
            CreationAbilityScoreHoleFamily,
          ),
          CharacterDraftOwner,
        ),
        CreationFillBatchRouteSubject,
        Set(CreationStaleFillRejectionFact),
        CharacterDraftOwner,
      ),
    ),
  }

  action doRejectDuplicateLanguage = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationChoiceSetFill),
        Set(
          CreationDraftStructureHoleFamily,
          CreationProgressionHoleFamily,
          CreationAbilityScoreHoleFamily,
        ),
        CharacterDraftOwner,
      ),
    ),
  }

  action doRejectDuplicateFill = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationChoiceSetFill),
        Set(
          CreationDraftStructureHoleFamily,
          CreationProgressionHoleFamily,
          CreationAbilityScoreHoleFamily,
        ),
        CharacterDraftOwner,
      ),
    ),
  }

  action doRejectTooFewLanguages = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationChoiceSetFill),
        Set(
          CreationDraftStructureHoleFamily,
          CreationProgressionHoleFamily,
          CreationAbilityScoreHoleFamily,
        ),
        CharacterDraftOwner,
      ),
    ),
  }

  action doRejectWrongKindPrimaryClass = all {
    qState.stage == RuntimeDraftOpen,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationAbilityScoreAssignmentFill),
        Set(
          CreationDraftStructureHoleFamily,
          CreationProgressionHoleFamily,
          CreationAbilityScoreHoleFamily,
        ),
        CharacterDraftOwner,
      ),
    ),
  }

  action doRejectClosedInitialProgressionHole = all {
    not(stageHoleFamilies(qState.stage).contains(CreationProgressionHoleFamily)),
    qState.stage != RuntimeRejected,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationProgressionFill),
        stageHoleFamilies(qState.stage),
        CreationHoleFrontierOwner,
      ),
    ),
  }

  action doRejectUnknownLoadoutArmor = all {
    qState.stage != RuntimePurchaseFilled,
    qState.stage != RuntimeRejected,
    recordRoute(
      RuntimeRejected,
      applyFillBatchRoute(
        qRoute,
        Set(CreationLoadoutSelectionFill),
        stageHoleFamilies(qState.stage),
        CreationHoleFrontierOwner,
      ),
    ),
  }

  action step = any {
    doFillInitialManifest,
    doFillInitialChoicesOnly,
    doFillAbilityScoresOnly,
    doFillManifestChoices,
    doFillManifestPurchase,
    doFillManifestLoadout,
    doRejectStaleInitialManifest,
    doRejectDuplicateLanguage,
    doRejectDuplicateFill,
    doRejectTooFewLanguages,
    doRejectWrongKindPrimaryClass,
    doRejectClosedInitialProgressionHole,
    doRejectUnknownLoadoutArmor,
  }

  // The manifest path, which random samples rarely follow to its end. Each
  // stage enables one of these.
  action manifestPathStep = any {
    doFillInitialManifest,
    doFillManifestChoices,
    doFillManifestPurchase,
    doFillManifestLoadout,
  }

  action doStartNextDraft = all {
    qState.stage == RuntimeRejected,
    qState' = openDraft(qState.draft + 1),
  }

  // One draft for each branch that leaves the longest path of step at once. Quint
  // keeps the longest traces, so step alone never replays these branches.
  action openDraftStep = any {
    all { qState.draft == 0, doFillInitialChoicesOnly },
    all { qState.draft == 0, doRejectClosedInitialProgressionHole },
    all { qState.draft == 1, doFillAbilityScoresOnly },
    all {
      qState.stage == RuntimeAbilityScoresFilled,
      doRejectUnknownLoadoutArmor,
    },
    all { qState.draft == 2, doRejectStaleInitialManifest },
    all { qState.draft == 3, doRejectDuplicateLanguage },
    all { qState.draft == 4, doRejectDuplicateFill },
    all { qState.draft == 5, doRejectTooFewLanguages },
    all { qState.draft == 6, doRejectWrongKindPrimaryClass },
    all { qState.draft < 6, doStartNextDraft },
  }
}
