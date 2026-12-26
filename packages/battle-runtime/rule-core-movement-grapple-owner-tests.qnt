// SRD 5.2.1: Your Turn; Grappling (Ending a Grapple); Unarmed Strike.
// The initial target save belongs to the Fighter's attempt, not the target's
// later action to escape. Both procedures happen to expose GrappleOutcome.
module ruleCoreMovementGrappleOwnerTests {
  import ruleCoreMovementMbt.* from "./rule-core-movement.mbt"
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  // Same fixed fixture as init, choosing one hand deterministically so the
  // initial attempt is admitted without relying on a random grip selection.
  action initOneHanded = all {
    qCurrentActor' = fighterActor,
    qMovementSpentFeet' = 0,
    qDashBonusFeet' = 0,
    qProne' = true,
    qDisengaged' = false,
    qActionAvailable' = true,
    qGrappleActive' = false,
    qGrappleEscapeDc' = 0,
    qMainWeaponGrip' = "one_handed",
    qMainWeaponDamageDieSize' = 8,
    qProtocol' = witnessProtocolForProjection(Set(), WInit),
    qPendingOpportunityAttack' = false,
    qComponentRoute' = componentRouteEvidence,
  }

  run test_initial_success_blocked_during_escape_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleSuccess)
      .expect(qGrappleActive and not(qActionAvailable))
      .then(doStartGrappledTargetTurn)
      .then(doDiscoverEscapeGrapple)
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)
      .then(doResolveGrappleSuccess.fail())
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)

  run test_initial_failure_blocked_during_escape_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleSuccess)
      .expect(qGrappleActive and not(qActionAvailable))
      .then(doStartGrappledTargetTurn)
      .then(doDiscoverEscapeGrapple)
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)
      .then(doResolveGrappleFailure.fail())
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)

  run test_initial_success_reachable_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleSuccess)
      .expect(qCurrentActor == fighterActor and qGrappleActive and qGrappleEscapeDc == 10 and not(qActionAvailable) and openHoles == Set())

  run test_initial_failure_reachable_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleFailure)
      .expect(qCurrentActor == fighterActor and not(qGrappleActive) and qGrappleEscapeDc == 0 and not(qActionAvailable) and openHoles == Set())

  run test_escape_success_reachable_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleSuccess)
      .expect(qGrappleActive and not(qActionAvailable))
      .then(doStartGrappledTargetTurn)
      .then(doDiscoverEscapeGrapple)
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)
      .then(doResolveEscapeSuccess)
      .expect(qCurrentActor == grappledTargetActor and not(qGrappleActive) and qGrappleEscapeDc == 0 and not(qActionAvailable) and openHoles == Set())

  run test_escape_failure_reachable_Test =
    initOneHanded
      .then(doDiscoverGrapple)
      .then(doSelectGrappleTarget)
      .expect(qCurrentActor == fighterActor and openHoles == Set("GrappleOutcome") and qActionAvailable)
      .then(doResolveGrappleSuccess)
      .expect(qGrappleActive and not(qActionAvailable))
      .then(doStartGrappledTargetTurn)
      .then(doDiscoverEscapeGrapple)
      .expect(qCurrentActor == grappledTargetActor and openHoles == Set("GrappleOutcome") and qGrappleActive and qActionAvailable)
      .then(doResolveEscapeFailure)
      .expect(qCurrentActor == grappledTargetActor and qGrappleActive and qGrappleEscapeDc == 10 and not(qActionAvailable) and openHoles == Set())
}
