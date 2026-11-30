module statBlockSelfOnlyAtWillConditionMbt {
  type Stage = | Initial | ReactionRejected | TargetRejected | Cast | Resumed | Ended
  type Projection = {
    actionAvailable: bool,
    bonusAvailable: bool,
    casterInvisible: bool,
    otherInvisible: bool,
    sourceMatches: bool,
  }
  var qStage: Stage
  var qProjection: Projection

  pure def projection(bonusAvailable: bool, active: bool): Projection = {
    actionAvailable: true, bonusAvailable: bonusAvailable,
    casterInvisible: active, otherInvisible: false, sourceMatches: active,
  }

  action init = all { qStage' = Initial, qProjection' = projection(true, false) }
  action rejectReaction = all {
    qStage == Initial, qStage' = ReactionRejected, qProjection' = projection(true, false),
  }
  action rejectTarget = all {
    qStage == ReactionRejected, qStage' = TargetRejected, qProjection' = projection(true, false),
  }
  action castSelf = all {
    qStage == TargetRejected, qStage' = Cast, qProjection' = projection(false, true),
  }
  action resumeAndRejectRepeat = all {
    qStage == Cast, qStage' = Resumed, qProjection' = projection(false, true),
  }
  action endConcentration = all {
    qStage == Resumed, qStage' = Ended, qProjection' = projection(false, false),
  }
  action step = any { rejectReaction, rejectTarget, castSelf, resumeAndRejectRepeat, endConcentration }
}
