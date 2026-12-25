// -*- mode: Bluespec; -*-

module battleRuntimeEldritchBlastMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import spellIndependentAttackSequenceCore.* from "../shared-algebras/proofs/rule-core/spell-independent-attack-sequence-core"

  // The replay's caster is a level 5 character.
  pure val beamCount: int =
    spellAttackSequenceAttackCount(EldritchBlastBeamSequenceProfile, 5)

  type Hole =
    | TargetChoice
    | ObjectTargetChoice
    | AttackRoll
    | SpellDamageRoll

  type EldritchBlastWitnessState = {
    qActionAvailable: bool,
    qTargetHp: int,
    qResolvedBeams: int,
    protocol: WitnessProtocol[Hole],
  }

  var qState: EldritchBlastWitnessState

  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qTargetHp: int = qState.qTargetHp
  pure def qResolvedBeams: int = qState.qResolvedBeams
  pure def openHoles: Set[Hole] = qState.protocol.holes

  pure def eldritchBlastState(
    actionAvailable: bool,
    targetHp: int,
    resolvedBeams: int,
    protocol: WitnessProtocol[Hole],
  ): EldritchBlastWitnessState = {
    qActionAvailable: actionAvailable,
    qTargetHp: targetHp,
    qResolvedBeams: resolvedBeams,
    protocol: protocol,
  }

  action init = all {
    qState' = eldritchBlastState(
      true,
      13,
      0,
      {
        holes: Set(TargetChoice, ObjectTargetChoice),
        result: WInit,
      }
    ),
  }

  // One beam with its target already named, as its rolls come in.
  pure def beamStep(attackRolls: int, hits: int, damageRolls: int): SpellAttackSequenceStep =
    spellAttackSequenceStep(EldritchBlastBeamSequenceProfile, true, 1, 1, attackRolls, hits, damageRolls)

  // The beams resolve one after another; the last one spends the action.
  pure def afterBeamStep(
    state: EldritchBlastWitnessState,
    step: SpellAttackSequenceStep,
  ): EldritchBlastWitnessState =
    match step {
      | SpellAttackSequenceNeedsDamageRoll =>
          { ...state, protocol: witnessNeedsHoles(Set(SpellDamageRoll)) }
      | SpellAttackSequenceComplete =>
          if (state.qResolvedBeams + 1 == beamCount)
            eldritchBlastState(false, state.qTargetHp, beamCount, witnessResolved(TargetChoice))
          else
            eldritchBlastState(
              state.qActionAvailable,
              state.qTargetHp,
              state.qResolvedBeams + 1,
              witnessNeedsHoles(Set(AttackRoll))
            )
      | _ => { ...state, protocol: witnessNeedsHoles(Set(AttackRoll)) }
    }

  action doFillTwoCreatureTargets = all {
    qActionAvailable,
    openHoles == Set(TargetChoice, ObjectTargetChoice),
    qState' = afterBeamStep(qState, beamStep(0, 0, 0)),
  }

  // The second beam's target is out of the range of 120 feet: it is refused as
  // it is named, and the question stays open for another target.
  action doNameSecondTargetOutOfRange = all {
    openHoles == Set(TargetChoice, ObjectTargetChoice),
    qState' = eldritchBlastState(
      qActionAvailable,
      qTargetHp,
      qResolvedBeams,
      { holes: openHoles, result: WInvalid(WInvalidFill) }
    ),
  }

  action doFillFirstAttackMiss = all {
    qActionAvailable,
    qResolvedBeams == 0,
    openHoles == Set(AttackRoll),
    qState' = afterBeamStep(qState, beamStep(1, 0, 0)),
  }

  action doFillFirstAttackHit = all {
    qActionAvailable,
    qResolvedBeams == 0,
    openHoles == Set(AttackRoll),
    qState' = afterBeamStep(qState, beamStep(1, 1, 0)),
  }

  action doFillFirstDamageLow = all {
    qActionAvailable,
    qResolvedBeams == 0,
    openHoles == Set(SpellDamageRoll),
    qState' = afterBeamStep({ ...qState, qTargetHp: qTargetHp - 4 }, beamStep(1, 1, 1)),
  }

  action doFillSecondAttackMiss = all {
    qActionAvailable,
    qResolvedBeams == 1,
    openHoles == Set(AttackRoll),
    qState' = afterBeamStep(qState, beamStep(1, 0, 0)),
  }

  action doFillSecondAttackHit = all {
    qActionAvailable,
    qResolvedBeams == 1,
    openHoles == Set(AttackRoll),
    qState' = afterBeamStep(qState, beamStep(1, 1, 0)),
  }

  action doFillSecondDamageLow = all {
    qActionAvailable,
    qResolvedBeams == 1,
    openHoles == Set(SpellDamageRoll),
    qState' = afterBeamStep({ ...qState, qTargetHp: qTargetHp - 4 }, beamStep(1, 1, 1)),
  }

  action doRejectStaleAfterResolved = all {
    not(qActionAvailable),
    openHoles == Set(),
    qState' = eldritchBlastState(
      qActionAvailable,
      qTargetHp,
      qResolvedBeams,
      witnessInvalid(TargetChoice, WStaleSubject)
    ),
  }

  action step = any {
    doFillTwoCreatureTargets,
    doNameSecondTargetOutOfRange,
    doFillFirstAttackMiss,
    doFillFirstAttackHit,
    doFillFirstDamageLow,
    doFillSecondAttackMiss,
    doFillSecondAttackHit,
    doFillSecondDamageLow,
    doRejectStaleAfterResolved,
  }
}
