-- Shared authoring shapes for standalone Stat Block content.
--
-- Stat Block procedure effects are intentionally local to this authoring
-- context. They include printed flat damage modifiers and turn-owner-relative
-- condition expiration facts that are not part of the spell Effect superset.
-- The publication command's `--omit-empty` flag removes optional sentinels.

let DiceExpr : Type =
      { dice : Natural, dieSize : Natural, flat : Optional Integer }

let Amount : Type =
      { kind : Text
      , expr : Optional DiceExpr
      , static : Optional Natural
      }

let defaultAmount : Amount =
      { kind = "", expr = None DiceExpr, static = None Natural }

let ConditionExpiration : Type =
      < source_next_turn_start
      | source_next_turn_end
      | target_next_turn_end
      >

let ConditionExpirationRecord : Type = { kind : Text }

let sourceNextTurnStart : ConditionExpiration =
      ConditionExpiration.source_next_turn_start

let sourceNextTurnEnd : ConditionExpiration =
      ConditionExpiration.source_next_turn_end

let targetNextTurnEnd : ConditionExpiration =
      ConditionExpiration.target_next_turn_end

let conditionExpirationRecord :
      ConditionExpiration -> ConditionExpirationRecord =
      λ(expiration : ConditionExpiration) ->
        merge
          { source_next_turn_start = { kind = "source_next_turn_start" }
          , source_next_turn_end = { kind = "source_next_turn_end" }
          , target_next_turn_end = { kind = "target_next_turn_end" }
          }
          expiration

let ExtraDamage : Type = { damageType : Text, amount : Amount }

let AlternativeDamageCondition : Type =
      < source_is_bloodied
      | target_is_bloodied
      | target_is_grappled_by_source
      | source_moved_straight_toward_target : { minimumMovementFeet : Natural }
      >

let AlternativeDamageConditionRecord : Type =
      { kind : Text, minimumMovementFeet : Optional Natural }

let sourceIsBloodied : AlternativeDamageCondition =
      AlternativeDamageCondition.source_is_bloodied

let targetIsBloodied : AlternativeDamageCondition =
      AlternativeDamageCondition.target_is_bloodied

let targetIsGrappledBySource : AlternativeDamageCondition =
      AlternativeDamageCondition.target_is_grappled_by_source

let sourceMovedStraightTowardTarget =
      AlternativeDamageCondition.source_moved_straight_toward_target

let alternativeDamageConditionRecord :
      AlternativeDamageCondition -> AlternativeDamageConditionRecord =
      λ(condition : AlternativeDamageCondition) ->
        merge
          { source_is_bloodied =
              { kind = "source_is_bloodied"
              , minimumMovementFeet = None Natural
              }
          , target_is_bloodied =
              { kind = "target_is_bloodied"
              , minimumMovementFeet = None Natural
              }
          , target_is_grappled_by_source =
              { kind = "target_is_grappled_by_source"
              , minimumMovementFeet = None Natural
              }
          , source_moved_straight_toward_target =
              λ(move : { minimumMovementFeet : Natural }) ->
                { kind = "source_moved_straight_toward_target"
                , minimumMovementFeet = Some move.minimumMovementFeet
                }
          }
          condition

let AlternativeDamage : Type =
      { when : AlternativeDamageConditionRecord, amount : Amount }

let ForcedMovementDistance : Type = { kind : Text, feet : Natural }

let ConditionDuration : Type = { unit : Text, amount : Natural }

let ConditionForDuration : Type =
      { condition : Text, duration : ConditionDuration }

let WhileAffected : Type =
      { condition : Optional Text
      , endsEarlyOn : Optional Text
      , preventsHitPointRegain : Optional Bool
      , turnStartDamage : Optional ExtraDamage
      , longRestKeepsHitPointMaximumReduced : Optional Bool
      }

let defaultWhileAffected : WhileAffected =
      { condition = None Text
      , endsEarlyOn = None Text
      , preventsHitPointRegain = None Bool
      , turnStartDamage = None ExtraDamage
      , longRestKeepsHitPointMaximumReduced = None Bool
      }

let WoundStanch : Type =
      { cost : Text, actor : Text, ability : Text, skill : Text, dc : Natural }

let HitPointMaximumDecrease : Type = { hitPointMaximumDecrease : Amount }

let SavingThrowFailure : Type =
      { kind : Text
      , condition : Optional Text
      , expiresAt : Optional ConditionExpirationRecord
      , repeatsSaveAt : Optional ConditionExpirationRecord
      , onSecondFailure : Optional ConditionForDuration
      , duration : Optional ConditionDuration
      , whileAffected : Optional WhileAffected
      , wound : Optional Text
      , onePerCreature : Optional Bool
      , turnStartHitPointLoss : Optional Amount
      , closesOnSpellHealing : Optional Bool
      , stanch : Optional WoundStanch
      , repeatsSaveEvery : Optional ConditionDuration
      , onSubsequentFailure : Optional HitPointMaximumDecrease
      , hitPointMaximumDecrease : Optional Amount
      , lastsUntil : Optional Text
      }

let defaultSavingThrowFailure : SavingThrowFailure =
      { kind = ""
      , condition = None Text
      , expiresAt = None ConditionExpirationRecord
      , repeatsSaveAt = None ConditionExpirationRecord
      , onSecondFailure = None ConditionForDuration
      , duration = None ConditionDuration
      , whileAffected = None WhileAffected
      , wound = None Text
      , onePerCreature = None Bool
      , turnStartHitPointLoss = None Amount
      , closesOnSpellHealing = None Bool
      , stanch = None WoundStanch
      , repeatsSaveEvery = None ConditionDuration
      , onSubsequentFailure = None HitPointMaximumDecrease
      , hitPointMaximumDecrease = None Amount
      , lastsUntil = None Text
      }

let conditionUntil :
      { condition : Text, expiresAt : ConditionExpiration } ->
        SavingThrowFailure =
      λ(input : { condition : Text, expiresAt : ConditionExpiration }) ->
        defaultSavingThrowFailure
        //  { kind = "apply_condition"
            , condition = Some input.condition
            , expiresAt = Some (conditionExpirationRecord input.expiresAt)
            }

let conditionUntilRepeatedSave :
      { condition : Text, onSecondFailure : ConditionForDuration } ->
        SavingThrowFailure =
      λ(input : { condition : Text, onSecondFailure : ConditionForDuration }) ->
        defaultSavingThrowFailure
        //  { kind = "apply_condition_until_repeated_save"
            , condition = Some input.condition
            , repeatsSaveAt = Some (conditionExpirationRecord targetNextTurnEnd)
            , onSecondFailure = Some input.onSecondFailure
            }

let conditionForDuration :
      { condition : Text
      , duration : ConditionDuration
      , conditionUntilDamage : Text
      } ->
        SavingThrowFailure =
      λ ( input
        : { condition : Text
          , duration : ConditionDuration
          , conditionUntilDamage : Text
          }
        ) ->
        defaultSavingThrowFailure
        //  { kind = "apply_condition_for_duration"
            , condition = Some input.condition
            , duration = Some input.duration
            , whileAffected = Some
                (     defaultWhileAffected
                  //  { condition = Some input.conditionUntilDamage
                      , endsEarlyOn = Some "any_damage"
                      }
                )
            }

let PrintedDice : Type = { dice : Natural, dieSize : Natural, static : Natural }

let printedDiceAmount : PrintedDice -> Amount =
      λ(printed : PrintedDice) ->
            defaultAmount
        //  { kind = "fixed"
            , expr = Some
              { dice = printed.dice
              , dieSize = printed.dieSize
              , flat = None Integer
              }
            , static = Some printed.static
            }

let ConditionUntilEndTurnSaveInput : Type =
      { condition : Text
      , duration : ConditionDuration
      , turnStartDamage :
          { damageType : Text
          , dice : Natural
          , dieSize : Natural
          , static : Natural
          }
      }

let conditionUntilEndTurnSave :
      ConditionUntilEndTurnSaveInput -> SavingThrowFailure =
      λ(input : ConditionUntilEndTurnSaveInput) ->
        defaultSavingThrowFailure
        //  { kind = "apply_condition_until_end_turn_save"
            , condition = Some input.condition
            , repeatsSaveAt = Some { kind = "target_each_turn_end" }
            , duration = Some input.duration
            , whileAffected = Some
                (     defaultWhileAffected
                  //  { preventsHitPointRegain = Some True
                      , turnStartDamage = Some
                        { damageType = input.turnStartDamage.damageType
                        , amount =
                            printedDiceAmount
                              input.turnStartDamage.{ dice, dieSize, static }
                        }
                      }
                )
            }

let InfernalWoundInput : Type =
      { duration : ConditionDuration
      , turnStartHitPointLoss : PrintedDice
      , stanchDc : Natural
      }

let infernalWound : InfernalWoundInput -> SavingThrowFailure =
      λ(input : InfernalWoundInput) ->
        defaultSavingThrowFailure
        //  { kind = "receive_wound"
            , wound = Some "infernal"
            , onePerCreature = Some True
            , duration = Some input.duration
            , turnStartHitPointLoss = Some
                (printedDiceAmount input.turnStartHitPointLoss)
            , closesOnSpellHealing = Some True
            , stanch = Some
              { cost = "action"
              , actor = "target_or_creature_within_5_feet"
              , ability = "wis"
              , skill = "medicine"
              , dc = input.stanchDc
              }
            }

let ConditionUntilTimedSaveInput : Type =
      { condition : Text
      , repeatsSaveEvery : ConditionDuration
      , hitPointMaximumDecrease : PrintedDice
      }

let conditionUntilTimedSave :
      ConditionUntilTimedSaveInput -> SavingThrowFailure =
      λ(input : ConditionUntilTimedSaveInput) ->
        defaultSavingThrowFailure
        //  { kind = "apply_condition_until_timed_save"
            , condition = Some input.condition
            , repeatsSaveEvery = Some input.repeatsSaveEvery
            , whileAffected = Some
                (     defaultWhileAffected
                  //  { longRestKeepsHitPointMaximumReduced = Some True }
                )
            , onSubsequentFailure = Some
              { hitPointMaximumDecrease =
                  printedDiceAmount input.hitPointMaximumDecrease
              }
            }

let TurnStartDamage : Type = { damageType : Text, amount : Amount }

let CoversTarget : Type =
      { when : Text
      , maxCreatureSize : Text
      , condition : Text
      , suffocating : Bool
      }

let WhileAttached : Type =
      { sourceAttacks : Text
      , targetCondition : Optional Text
      , turnStartDamage : Optional TurnStartDamage
      , halvesDamageAndTargetTakesTheSame : Optional Bool
      , coversTarget : Optional CoversTarget
      , sourceMovesOnlyWithTarget : Optional Bool
      }

let Smothering : Type =
      { replacesHitDamage : Text
      , sourceAttacks : Text
      , condition : Text
      , suffocating : Bool
      , turnStartDamage : TurnStartDamage
      , halvesDamageAndTargetTakesTheSame : Bool
      }

let DetachCheck : Type = { ability : Text, skill : Text, dc : Natural }

let Detach : Type =
      { sourceMovementFeet : Natural
      , action : { actor : Text, check : Optional DetachCheck }
      }

let Effect : Type =
      { kind : Text
      , damageType : Optional Text
      , amount : Optional Amount
      , resistanceNotGrantedBy : Optional Text
      , alternative : Optional AlternativeDamage
      , condition : Optional Text
      , expiresAt : Optional ConditionExpirationRecord
      , preventsHitPointRegain : Optional Bool
      , maxCreatureSize : Optional Text
      , minimumMovementFeet : Optional Natural
      , extraDamage : Optional ExtraDamage
      , escapeDc : Optional Natural
      , creatureLimit : Optional Natural
      , conditionWhileGrappled : Optional Text
      , barredProcedureOrdinal : Optional Natural
      , escapeCheckRollMode : Optional Text
      , preventsTeleportation : Optional Bool
      , smothering : Optional Smothering
      , grantedAttackProcedureOrdinal : Optional Natural
      , direction : Optional Text
      , distance : Optional ForcedMovementDistance
      , appliesTo : Optional Text
      , creaturesAreUnaffected : Optional Bool
      , flammableObjects : Optional Text
      , feet : Optional Natural
      , ability : Optional Text
      , dc : Optional Natural
      , unaffectedCreatureTypes : Optional (List Text)
      , elvesAreUnaffected : Optional Bool
      , onFail : Optional SavingThrowFailure
      , onFailByFiveOrMore : Optional SavingThrowFailure
      , savesAt : Optional { kind : Text }
      , when : Optional { kind : Text, types : Optional (List Text) }
      , whileAttached : Optional WhileAttached
      , detach : Optional Detach
      }

let defaultEffect : Effect =
      { kind = ""
      , damageType = None Text
      , amount = None Amount
      , resistanceNotGrantedBy = None Text
      , alternative = None AlternativeDamage
      , condition = None Text
      , expiresAt = None ConditionExpirationRecord
      , preventsHitPointRegain = None Bool
      , maxCreatureSize = None Text
      , minimumMovementFeet = None Natural
      , extraDamage = None ExtraDamage
      , escapeDc = None Natural
      , creatureLimit = None Natural
      , conditionWhileGrappled = None Text
      , barredProcedureOrdinal = None Natural
      , escapeCheckRollMode = None Text
      , preventsTeleportation = None Bool
      , smothering = None Smothering
      , grantedAttackProcedureOrdinal = None Natural
      , direction = None Text
      , distance = None ForcedMovementDistance
      , appliesTo = None Text
      , creaturesAreUnaffected = None Bool
      , flammableObjects = None Text
      , feet = None Natural
      , ability = None Text
      , dc = None Natural
      , unaffectedCreatureTypes = None (List Text)
      , elvesAreUnaffected = None Bool
      , onFail = None SavingThrowFailure
      , onFailByFiveOrMore = None SavingThrowFailure
      , savesAt = None { kind : Text }
      , when = None { kind : Text, types : Optional (List Text) }
      , whileAttached = None WhileAttached
      , detach = None Detach
      }

let NonEmpty = λ(element : Type) -> { first : element, rest : List element }

let AtLeastTwo =
      λ(element : Type) ->
        { first : element, second : element, rest : List element }

let nonEmptyToList =
      λ(element : Type) ->
      λ(input : NonEmpty element) ->
        [ input.first ] # input.rest

let SpeedDistance : Type = { feet : Natural }

let FlySpeed : Type =
      < hovering : SpeedDistance | ordinary : SpeedDistance >

let SpeedAlternative : Type =
      < burrow : SpeedDistance
      | climb : SpeedDistance
      | fly : FlySpeed
      | swim : SpeedDistance
      | walk : SpeedDistance
      >

let SpeedAlternativeRecord : Type =
      { feet : { kind : Text, value : Natural }
      , hover : Optional Bool
      , kind : Text
      }

let ordinarySpeedAlternative =
      λ(kind : Text) ->
      λ(input : SpeedDistance) ->
        { feet = { kind = "literal", value = input.feet }
        , hover = None Bool
        , kind
        }

let speedAlternative : SpeedAlternative -> SpeedAlternativeRecord =
      λ(input : SpeedAlternative) ->
        merge
          { burrow = ordinarySpeedAlternative "burrow"
          , climb = ordinarySpeedAlternative "climb"
          , fly =
              λ(fly : FlySpeed) ->
                merge
                  { hovering =
                      λ(input : SpeedDistance) ->
                        { feet = { kind = "literal", value = input.feet }
                        , hover = Some True
                        , kind = "fly"
                        }
                  , ordinary =
                      λ(input : SpeedDistance) ->
                        { feet = { kind = "literal", value = input.feet }
                        , hover = None Bool
                        , kind = "fly"
                        }
                  }
                  fly
          , swim = ordinarySpeedAlternative "swim"
          , walk = ordinarySpeedAlternative "walk"
          }
          input

let speedAlternativesToRecords :
      AtLeastTwo SpeedAlternative -> List SpeedAlternativeRecord =
      λ(input : AtLeastTwo SpeedAlternative) ->
        [ speedAlternative input.first, speedAlternative input.second ]
        # List/fold
            SpeedAlternative
            input.rest
            (List SpeedAlternativeRecord)
            ( λ(alternative : SpeedAlternative) ->
              λ(alternatives : List SpeedAlternativeRecord) ->
                [ speedAlternative alternative ] # alternatives
            )
            ([] : List SpeedAlternativeRecord)

let SpeedEntry : Type =
      { alternatives : Optional (List SpeedAlternativeRecord)
      , feet : Optional { kind : Text, value : Natural }
      , hover : Optional Bool
      , kind : Text
      }

let speed : SpeedAlternative -> SpeedEntry =
      λ(input : SpeedAlternative) ->
        let alternative = speedAlternative input

        in  { alternatives = None (List SpeedAlternativeRecord)
            , feet = Some alternative.feet
            , hover = alternative.hover
            , kind = alternative.kind
            }

let gmSpeedChoice : AtLeastTwo SpeedAlternative -> SpeedEntry =
      λ(input : AtLeastTwo SpeedAlternative) ->
        { alternatives = Some (speedAlternativesToRecords input)
        , feet = None { kind : Text, value : Natural }
        , hover = None Bool
        , kind = "gm_choice"
        }

let Vulnerabilities : Type =
      < fixed : NonEmpty Text
      | qualified : { damageTypes : NonEmpty Text, qualifier : Text }
      >

let vulnerabilityList =
      λ(input : Vulnerabilities) ->
        merge
          { fixed =
              λ(damageTypes : NonEmpty Text) ->
                { kind = "fixed"
                , damageTypes = nonEmptyToList Text damageTypes
                , qualifier = None Text
                }
          , qualified =
              λ(qualified : { damageTypes : NonEmpty Text, qualifier : Text }) ->
                { kind = "qualified"
                , damageTypes = nonEmptyToList Text qualified.damageTypes
                , qualifier = Some qualified.qualifier
                }
          }
          input

let RolledAmountInput : Type =
      { dice : Natural
      , dieSize : Natural
      , flat : Optional Integer
      , static : Natural
      }

let rolledAmount : RolledAmountInput -> Amount =
      λ(input : RolledAmountInput) ->
        defaultAmount
        //  { kind = "fixed"
            , expr = Some input.{ dice, dieSize, flat }
            , static = Some input.static
            }

let staticAmount : Natural -> Amount =
      λ(static : Natural) ->
        defaultAmount // { kind = "fixed", static = Some static }

let DamageInput : Type =
      { damageType : Text
      , dice : Natural
      , dieSize : Natural
      , flat : Optional Integer
      , static : Natural
      }

let damage : DamageInput -> Effect =
      λ(input : DamageInput) ->
        defaultEffect
        //  { amount = Some (rolledAmount input.(RolledAmountInput))
            , damageType = Some input.damageType
            , kind = "damage"
            }

let damageUnaffectedByUnderwaterResistance : DamageInput -> Effect =
      λ(input : DamageInput) ->
        damage input // { resistanceNotGrantedBy = Some "being_underwater" }

let damageOfChosenResistanceType : RolledAmountInput -> Effect =
      λ(input : RolledAmountInput) ->
        defaultEffect
        //  { amount = Some (rolledAmount input)
            , kind = "damage_of_chosen_resistance_type"
            }

let StaticDamageInput : Type = { damageType : Text, static : Natural }

let staticDamage : StaticDamageInput -> Effect =
      λ(input : StaticDamageInput) ->
        defaultEffect
        //  { amount = Some (staticAmount input.static)
            , damageType = Some input.damageType
            , kind = "damage"
            }

let advantageDamage : DamageInput -> Effect =
      λ(input : DamageInput) ->
        defaultEffect
        //  { amount = Some (rolledAmount input.(RolledAmountInput))
            , damageType = Some input.damageType
            , kind = "conditional_bonus_damage"
            , when = Some
                { kind = "attack_roll_had_advantage"
                , types = None (List Text)
                }
            }

let DamageWithAlternativeInput : Type =
      { damageType : Text
      , printed : Amount
      , alternative : Amount
      , when : AlternativeDamageCondition
      }

let damageWithAlternative : DamageWithAlternativeInput -> Effect =
      λ(input : DamageWithAlternativeInput) ->
        defaultEffect
        //  { alternative = Some
                { when = alternativeDamageConditionRecord input.when
                , amount = input.alternative
                }
            , amount = Some input.printed
            , damageType = Some input.damageType
            , kind = "damage_with_alternative"
            }

let applyCondition :
      { condition : Text, expiresAt : ConditionExpiration } -> Effect =
      λ(input : { condition : Text, expiresAt : ConditionExpiration }) ->
        defaultEffect
        //  { condition = Some input.condition
            , expiresAt = Some (conditionExpirationRecord input.expiresAt)
            , kind = "apply_condition"
            }

let applyConditionPreventingHitPointRegain :
      { condition : Text, expiresAt : ConditionExpiration } -> Effect =
      λ(input : { condition : Text, expiresAt : ConditionExpiration }) ->
        applyCondition input // { preventsHitPointRegain = Some True }

let conditionIfSize : { condition : Text, maxCreatureSize : Text } -> Effect =
      λ(input : { condition : Text, maxCreatureSize : Text }) ->
        defaultEffect
        //  { condition = Some input.condition
            , kind = "apply_condition_if_target_size_at_most"
            , maxCreatureSize = Some input.maxCreatureSize
            }

let StraightMovementRiderInput : Type =
      { minimumMovementFeet : Natural
      , maxCreatureSize : Text
      , condition : Text
      , extraDamage : Optional DamageInput
      }

let straightMovementRider : StraightMovementRiderInput -> Effect =
      λ(input : StraightMovementRiderInput) ->
        defaultEffect
        //  { condition = Some input.condition
            , extraDamage =
                merge
                  { None = None ExtraDamage
                  , Some =
                      λ(extra : DamageInput) ->
                        Some
                          { damageType = extra.damageType
                          , amount = rolledAmount extra.(RolledAmountInput)
                          }
                  }
                  input.extraDamage
            , kind = "straight_movement_rider"
            , maxCreatureSize = Some input.maxCreatureSize
            , minimumMovementFeet = Some input.minimumMovementFeet
            }

let StraightMovementRiderGrantingAttackInput : Type =
      StraightMovementRiderInput ⩓ { grantedAttackProcedureOrdinal : Natural }

let straightMovementRiderGrantingAttack :
      StraightMovementRiderGrantingAttackInput -> Effect =
      λ(input : StraightMovementRiderGrantingAttackInput) ->
        straightMovementRider input.(StraightMovementRiderInput)
        //  { grantedAttackProcedureOrdinal = Some
                input.grantedAttackProcedureOrdinal
            }

let GrappleTargetInput : Type =
      { escapeDc : Natural
      , maxCreatureSize : Optional Text
      , creatureLimit : Natural
      , conditionWhileGrappled : Optional Text
      , barredProcedureOrdinal : Optional Natural
      , escapeCheckRollMode : Optional Text
      , preventsTeleportation : Optional Bool
      , smothering : Optional Smothering
      }

let defaultGrappleTarget =
      { creatureLimit = 1
      , conditionWhileGrappled = None Text
      , barredProcedureOrdinal = None Natural
      , escapeCheckRollMode = None Text
      , preventsTeleportation = None Bool
      , smothering = None Smothering
      }

let smothering : { condition : Text, turnStartDamage : DamageInput } -> Optional Smothering =
      λ(input : { condition : Text, turnStartDamage : DamageInput }) ->
        Some
          { replacesHitDamage = "attacker_may_choose"
          , sourceAttacks = "cannot_repeat_this_attack"
          , condition = input.condition
          , suffocating = True
          , turnStartDamage =
            { damageType = input.turnStartDamage.damageType
            , amount = rolledAmount input.turnStartDamage.(RolledAmountInput)
            }
          , halvesDamageAndTargetTakesTheSame = True
          }

let grappleTarget : GrappleTargetInput -> Effect =
      λ(input : GrappleTargetInput) ->
        defaultEffect
        //  { kind = "grapple_target"
            , escapeDc = Some input.escapeDc
            , maxCreatureSize = input.maxCreatureSize
            , creatureLimit = Some input.creatureLimit
            , conditionWhileGrappled = input.conditionWhileGrappled
            , barredProcedureOrdinal = input.barredProcedureOrdinal
            , escapeCheckRollMode = input.escapeCheckRollMode
            , preventsTeleportation = input.preventsTeleportation
            , smothering = input.smothering
            }

let upToFeet : Natural -> ForcedMovementDistance =
      λ(feet : Natural) -> { kind = "up_to", feet }

let exactlyFeet : Natural -> ForcedMovementDistance =
      λ(feet : Natural) -> { kind = "exactly", feet }

let ForcedMovementInput : Type =
      { distance : ForcedMovementDistance, maxCreatureSize : Optional Text }

let forcedMovement : Text -> ForcedMovementInput -> Effect =
      λ(direction : Text) ->
      λ(input : ForcedMovementInput) ->
        defaultEffect
        //  { kind = "forced_movement"
            , direction = Some direction
            , distance = Some input.distance
            , maxCreatureSize = input.maxCreatureSize
            }

let pushTarget : ForcedMovementInput -> Effect =
      forcedMovement "straight_away_from_source"

let pullTarget : ForcedMovementInput -> Effect =
      forcedMovement "straight_toward_source"

let decreaseHitPointMaximumByDamageTaken : { damageType : Text } -> Effect =
      λ(input : { damageType : Text }) ->
        defaultEffect
        //  { kind = "decrease_hit_point_maximum_by_damage_taken"
            , damageType = Some input.damageType
            }

let nextAttackRollAgainstTargetAdvantage : Effect =
          defaultEffect
      //  { kind = "next_attack_roll_advantage"
          , appliesTo = Some "rolls_against_target"
          , expiresAt = Some { kind = "source_next_turn_start" }
          }

let nextAttackRollBySourceAdvantage : Effect =
          defaultEffect
      //  { kind = "next_attack_roll_advantage"
          , appliesTo = Some "rolls_by_source"
          , expiresAt = Some { kind = "current_turn_end" }
          }

let preventReactions : Effect =
          defaultEffect
      //  { kind = "prevent_reactions"
          , expiresAt = Some { kind = "source_next_turn_start" }
          }

let decreaseSpeed : { feet : Natural } -> Effect =
      λ(input : { feet : Natural }) ->
        defaultEffect
        //  { kind = "decrease_speed"
            , feet = Some input.feet
            , expiresAt = Some { kind = "target_next_turn_end" }
            }

let startBurning : Effect =
      defaultEffect // { kind = "start_burning", flammableObjects = Some "any" }

let startBurningUnlessWornOrCarried : Effect =
          defaultEffect
      //  { kind = "start_burning"
          , flammableObjects = Some "not_worn_or_carried"
          }

let startBurningObjectUnlessWornOrCarried : Effect =
          startBurningUnlessWornOrCarried
      //  { creaturesAreUnaffected = Some True }

let defaultWhileAttached =
      { targetCondition = None Text
      , turnStartDamage = None TurnStartDamage
      , halvesDamageAndTargetTakesTheSame = None Bool
      , coversTarget = None CoversTarget
      , sourceMovesOnlyWithTarget = None Bool
      }

let detachCheck : Natural -> Optional DetachCheck =
      λ(dc : Natural) -> Some { ability = "str", skill = "athletics", dc }

let AttachAndDrainInput : Type =
      { damageType : Text, turnStartDamage : PrintedDice, detachFeet : Natural }

let attachAndDrain : AttachAndDrainInput -> Effect =
      λ(input : AttachAndDrainInput) ->
        defaultEffect
        //  { kind = "attach_to_target"
            , whileAttached = Some
                (     defaultWhileAttached
                  //  { sourceAttacks = "cannot_repeat_this_attack"
                      , turnStartDamage = Some
                        { damageType = input.damageType
                        , amount = printedDiceAmount input.turnStartDamage
                        }
                      }
                )
            , detach = Some
              { sourceMovementFeet = input.detachFeet
              , action =
                { actor = "target_or_creature_within_5_feet"
                , check = None DetachCheck
                }
              }
            }

let AttachAndShareDamageInput : Type =
      { maxCreatureSize : Text
      , targetCondition : Text
      , detachFeet : Natural
      , detachDc : Natural
      }

let attachAndShareDamage : AttachAndShareDamageInput -> Effect =
      λ(input : AttachAndShareDamageInput) ->
        defaultEffect
        //  { kind = "attach_to_target"
            , maxCreatureSize = Some input.maxCreatureSize
            , whileAttached = Some
                (     defaultWhileAttached
                  //  { sourceAttacks =
                          "repeats_this_attack_only_against_target"
                      , targetCondition = Some input.targetCondition
                      , halvesDamageAndTargetTakesTheSame = Some True
                      }
                )
            , detach = Some
              { sourceMovementFeet = input.detachFeet
              , action =
                { actor = "target_or_creature_within_5_feet"
                , check = detachCheck input.detachDc
                }
              }
            }

let AttachAndCoverInput : Type =
      { maxCoveredCreatureSize : Text
      , coveredCondition : Text
      , detachFeet : Natural
      , detachDc : Natural
      }

let attachAndCover : AttachAndCoverInput -> Effect =
      λ(input : AttachAndCoverInput) ->
        defaultEffect
        //  { kind = "attach_to_target"
            , whileAttached = Some
                (     defaultWhileAttached
                  //  { sourceAttacks = "attacks_only_target_with_advantage"
                      , coversTarget = Some
                        { when = "attack_roll_had_advantage"
                        , maxCreatureSize = input.maxCoveredCreatureSize
                        , condition = input.coveredCondition
                        , suffocating = True
                        }
                      , sourceMovesOnlyWithTarget = Some True
                      }
                )
            , detach = Some
              { sourceMovementFeet = input.detachFeet
              , action =
                { actor = "target", check = detachCheck input.detachDc }
              }
            }

let nextAttackRollDisadvantage : { expiresAt : ConditionExpiration } -> Effect =
      λ(input : { expiresAt : ConditionExpiration }) ->
        defaultEffect
        //  { kind = "next_attack_roll_disadvantage"
            , expiresAt = Some (conditionExpirationRecord input.expiresAt)
            }

let TargetSavingThrowInput : Type =
      { ability : Text
      , dc : Natural
      , unaffectedCreatureTypes : Optional (List Text)
      , elvesAreUnaffected : Optional Bool
      , onFail : SavingThrowFailure
      , onFailByFiveOrMore : Optional SavingThrowFailure
      }

let targetSavingThrow : TargetSavingThrowInput -> Effect =
      λ(input : TargetSavingThrowInput) ->
        defaultEffect
        //  { kind = "target_saving_throw"
            , ability = Some input.ability
            , dc = Some input.dc
            , unaffectedCreatureTypes = input.unaffectedCreatureTypes
            , elvesAreUnaffected = input.elvesAreUnaffected
            , onFail = Some input.onFail
            , onFailByFiveOrMore = input.onFailByFiveOrMore
            }

let ConditionUntilLongRestSaveInput : Type =
      { condition : Text
      , ability : Text
      , dc : Natural
      , hitPointMaximumDecrease : PrintedDice
      }

let conditionUntilLongRestSave : ConditionUntilLongRestSaveInput -> Effect =
      λ(input : ConditionUntilLongRestSaveInput) ->
        defaultEffect
        //  { kind = "apply_condition_until_long_rest_save"
            , condition = Some input.condition
            , savesAt = Some { kind = "target_finishes_long_rest" }
            , ability = Some input.ability
            , dc = Some input.dc
            , onFail = Some
                (     defaultSavingThrowFailure
                  //  { kind = "decrease_hit_point_maximum"
                      , hitPointMaximumDecrease = Some
                          (printedDiceAmount input.hitPointMaximumDecrease)
                      , lastsUntil = Some "condition_ends"
                      }
                )
            }

let Range : Type = { normal : Natural, long : Natural }

let Area : Type =
      { kind : Text
      , lengthFeet : Optional Natural
      , radiusFeet : Optional Natural
      , widthFeet : Optional Natural
      }

let cone : { lengthFeet : Natural } -> Area =
      λ(input : { lengthFeet : Natural }) ->
        { kind = "cone"
        , lengthFeet = Some input.lengthFeet
        , radiusFeet = None Natural
        , widthFeet = None Natural
        }

let line : { lengthFeet : Natural, widthFeet : Natural } -> Area =
      λ(input : { lengthFeet : Natural, widthFeet : Natural }) ->
        { kind = "line"
        , lengthFeet = Some input.lengthFeet
        , radiusFeet = None Natural
        , widthFeet = Some input.widthFeet
        }

let ResourceRefs : Type =
      { kind : Text
      , ordinals : Optional (List Natural)
      }

let noneRefs : ResourceRefs =
      { kind = "none", ordinals = None (List Natural) }

let someRefs : NonEmpty Natural -> ResourceRefs =
      λ(ordinals : NonEmpty Natural) ->
        { kind = "some", ordinals = Some (nonEmptyToList Natural ordinals) }

let ResourceLimit : Type =
      { kind : Text
      , minimumRoll : Optional Natural
      , rest : Optional Text
      , uses : Optional Natural
      }

let recharge : { minimumRoll : Natural } -> ResourceLimit =
      λ(input : { minimumRoll : Natural }) ->
        { kind = "recharge"
        , minimumRoll = Some input.minimumRoll
        , rest = None Text
        , uses = None Natural
        }

let daily : { uses : Natural } -> ResourceLimit =
      λ(input : { uses : Natural }) ->
        { kind = "daily"
        , minimumRoll = None Natural
        , rest = None Text
        , uses = Some input.uses
        }

let rest : ResourceLimit =
      { kind = "recharge_after_rest"
      , minimumRoll = None Natural
      , rest = Some "short_or_long"
      , uses = None Natural
      }

let Resource : Type =
      { ordinal : Natural, ownership : Text, limit : ResourceLimit }

let resource : Resource -> Resource = λ(input : Resource) -> input

let nonEmptyMap =
      λ(source : Type) ->
      λ(target : Type) ->
      λ(project : source -> target) ->
      λ(input : NonEmpty source) ->
        [ project input.first ]
        # List/fold
            source
            input.rest
            (List target)
            ( λ(item : source) ->
              λ(items : List target) -> [ project item ] # items
            )
            ([] : List target)

let CreatureType : Type =
      < aberration
      | beast
      | celestial
      | construct
      | dragon
      | elemental
      | fey
      | fiend
      | giant
      | humanoid
      | monstrosity
      | ooze
      | plant
      | undead
      >

let creatureTypeText : CreatureType -> Text =
      λ(input : CreatureType) ->
        merge
          { aberration = "aberration"
          , beast = "beast"
          , celestial = "celestial"
          , construct = "construct"
          , dragon = "dragon"
          , elemental = "elemental"
          , fey = "fey"
          , fiend = "fiend"
          , giant = "giant"
          , humanoid = "humanoid"
          , monstrosity = "monstrosity"
          , ooze = "ooze"
          , plant = "plant"
          , undead = "undead"
          }
          input

let Size : Type = < tiny | small | medium | large | huge | gargantuan >

let sizeText : Size -> Text =
      λ(input : Size) ->
        merge
          { tiny = "tiny"
          , small = "small"
          , medium = "medium"
          , large = "large"
          , huge = "huge"
          , gargantuan = "gargantuan"
          }
          input

let DurationUnit : Type = < round | minute | hour | day >

let durationUnitText : DurationUnit -> Text =
      λ(input : DurationUnit) ->
        merge
          { round = "round", minute = "minute", hour = "hour", day = "day" }
          input

let PositiveNatural : Type = { predecessor : Natural }

let positiveNatural : PositiveNatural -> Natural =
      λ(input : PositiveNatural) -> input.predecessor + 1

let EffectTerminationTrigger : Type =
      < invoker_turn_boundary_in_illumination :
          { turnBoundary : < start_or_end >
          , illumination : < bright_light >
          }
      | same_invoker_recasts_spell
      >

let InvocationDelta : Type =
      < transformation_form_creature_type_limit :
          { creatureTypes : NonEmpty CreatureType }
      | temporary_hit_points
      | concentration_requirement
      | effect_termination :
          { triggers : NonEmpty EffectTerminationTrigger }
      | created_substance_substitution
      | duration_override :
          { duration : { unit : DurationUnit, amount : PositiveNatural } }
      | target_limit
      | movement_trace_suppression
      | appearance_options : { sizes : NonEmpty Size }
      | armor_class_already_includes_effect
      | application_timing
      >

let EffectTerminationTriggerRecord : Type =
      { kind : Text
      , turnBoundary : Optional Text
      , illumination : Optional Text
      }

let effectTerminationTriggerRecord :
      EffectTerminationTrigger -> EffectTerminationTriggerRecord =
      λ(input : EffectTerminationTrigger) ->
        merge
          { invoker_turn_boundary_in_illumination =
              λ(payload :
                { turnBoundary : < start_or_end >
                , illumination : < bright_light >
                }
              ) ->
                { kind = "invoker_turn_boundary_in_illumination"
                , turnBoundary = Some
                    (merge { start_or_end = "start_or_end" } payload.turnBoundary)
                , illumination = Some
                    (merge { bright_light = "bright_light" } payload.illumination)
                }
          , same_invoker_recasts_spell =
              { kind = "same_invoker_recasts_spell"
              , turnBoundary = None Text
              , illumination = None Text
              }
          }
          input

let InvocationDeltaRecord : Type =
      { kind : Text
      , creatureTypes : Optional (List Text)
      , spellGrant : Optional Text
      , maintenanceRequirement : Optional Text
      , requirement : Optional Text
      , triggers : Optional (List EffectTerminationTriggerRecord)
      , replaces : Optional Text
      , substitute : Optional Text
      , duration : Optional { unit : Text, amount : Natural }
      , target : Optional Text
      , subject : Optional Text
      , whileCondition : Optional Text
      , trace : Optional Text
      , sizes : Optional (List Text)
      , bodyPlan : Optional Text
      , projection : Optional Text
      , timing : Optional Text
      }

let defaultInvocationDeltaRecord : InvocationDeltaRecord =
      { kind = ""
      , creatureTypes = None (List Text)
      , spellGrant = None Text
      , maintenanceRequirement = None Text
      , requirement = None Text
      , triggers = None (List EffectTerminationTriggerRecord)
      , replaces = None Text
      , substitute = None Text
      , duration = None { unit : Text, amount : Natural }
      , target = None Text
      , subject = None Text
      , whileCondition = None Text
      , trace = None Text
      , sizes = None (List Text)
      , bodyPlan = None Text
      , projection = None Text
      , timing = None Text
      }

let invocationDeltaRecord : InvocationDelta -> InvocationDeltaRecord =
      λ(input : InvocationDelta) ->
        merge
          { transformation_form_creature_type_limit =
              λ(payload : { creatureTypes : NonEmpty CreatureType }) ->
                defaultInvocationDeltaRecord
                //  { kind = "transformation_form_creature_type_limit"
                    , creatureTypes = Some
                        ( nonEmptyMap
                            CreatureType
                            Text
                            creatureTypeText
                            payload.creatureTypes
                        )
                    }
          , temporary_hit_points =
              defaultInvocationDeltaRecord
              //  { kind = "temporary_hit_points"
                  , spellGrant = Some "none"
                  , maintenanceRequirement = Some "not_required"
                  }
          , concentration_requirement =
              defaultInvocationDeltaRecord
              //  { kind = "concentration_requirement"
                  , requirement = Some "not_required"
                  }
          , effect_termination =
              λ(payload : { triggers : NonEmpty EffectTerminationTrigger }) ->
                defaultInvocationDeltaRecord
                //  { kind = "effect_termination"
                    , triggers = Some
                        ( nonEmptyMap
                            EffectTerminationTrigger
                            EffectTerminationTriggerRecord
                            effectTerminationTriggerRecord
                            payload.triggers
                        )
                    }
          , created_substance_substitution =
              defaultInvocationDeltaRecord
              //  { kind = "created_substance_substitution"
                  , replaces = Some "water"
                  , substitute = Some "wine"
                  }
          , duration_override =
              λ(payload :
                { duration : { unit : DurationUnit, amount : PositiveNatural } }
              ) ->
                defaultInvocationDeltaRecord
                //  { kind = "duration_override"
                    , duration = Some
                        { unit = durationUnitText payload.duration.unit
                        , amount = positiveNatural payload.duration.amount
                        }
                    }
          , target_limit =
              defaultInvocationDeltaRecord
              // { kind = "target_limit", target = Some "self" }
          , movement_trace_suppression =
              defaultInvocationDeltaRecord
              //  { kind = "movement_trace_suppression"
                  , subject = Some "invoker"
                  , whileCondition = Some "invisible"
                  , trace = Some "none"
                  }
          , appearance_options =
              λ(payload : { sizes : NonEmpty Size }) ->
                defaultInvocationDeltaRecord
                //  { kind = "appearance_options"
                    , sizes = Some
                        (nonEmptyMap Size Text sizeText payload.sizes)
                    , bodyPlan = Some "biped"
                    }
          , armor_class_already_includes_effect =
              defaultInvocationDeltaRecord
              //  { kind = "armor_class_already_includes_effect"
                  , projection = Some "already_included"
                  }
          , application_timing =
              defaultInvocationDeltaRecord
              //  { kind = "application_timing"
                  , timing = Some "before_combat"
                  }
          }
          input

let beastOrHumanoidTransformationForms : InvocationDelta =
      InvocationDelta.transformation_form_creature_type_limit
        { creatureTypes =
            { first = CreatureType.beast
            , rest = [ CreatureType.humanoid ]
            }
        }

let noTransformationTemporaryHitPoints : InvocationDelta =
      InvocationDelta.temporary_hit_points

let noConcentrationRequirement : InvocationDelta =
      InvocationDelta.concentration_requirement

let endsAtTurnBoundaryInBrightLight : InvocationDelta =
      InvocationDelta.effect_termination
        { triggers =
            { first = EffectTerminationTrigger.invoker_turn_boundary_in_illumination
                { turnBoundary = < start_or_end >.start_or_end
                , illumination = < bright_light >.bright_light
                }
            , rest = [] : List EffectTerminationTrigger
            }
        }

let endsWhenSameInvokerRecastsSpell : InvocationDelta =
      InvocationDelta.effect_termination
        { triggers =
            { first = EffectTerminationTrigger.same_invoker_recasts_spell
            , rest = [] : List EffectTerminationTrigger
            }
        }

let wineInsteadOfWater : InvocationDelta =
      InvocationDelta.created_substance_substitution

let twentyFourHourDuration : InvocationDelta =
      InvocationDelta.duration_override
        { duration =
            { unit = DurationUnit.hour, amount = { predecessor = 23 } }
        }

let selfTargetLimit : InvocationDelta = InvocationDelta.target_limit

let invisibleInvokerLeavesNoTracks : InvocationDelta =
      InvocationDelta.movement_trace_suppression

let largeOrMediumBipedAppearance : InvocationDelta =
      InvocationDelta.appearance_options
        { sizes = { first = Size.large, rest = [ Size.medium ] } }

let spellEffectAlreadyIncludedInArmorClass : InvocationDelta =
      InvocationDelta.armor_class_already_includes_effect

let appliedBeforeCombat : InvocationDelta = InvocationDelta.application_timing

let SpellInvocationRestriction : Type =
      { authoredExpression : Text, deltas : NonEmpty InvocationDelta }

let SpellInvocationRestrictionRecord : Type =
      { authoredExpression : Text, deltas : List InvocationDeltaRecord }

let SpellRef : Type =
      { spellId : Text
      , count : Optional Natural
      , castAtLevel : Optional Natural
      , restriction : Optional SpellInvocationRestrictionRecord
      }

let SpellRefInput : Type =
      { spellId : Text
      , count : Optional Natural
      , castAtLevel : Optional Natural
      }

let spellRef : SpellRefInput -> SpellRef =
      λ(reference : SpellRefInput) ->
        reference
        // { restriction = None SpellInvocationRestrictionRecord }

let RestrictedSpellRefInput : Type =
      { spellId : Text
      , count : Optional Natural
      , castAtLevel : Optional Natural
      , restriction : SpellInvocationRestriction
      }

let restrictedSpellRef : RestrictedSpellRefInput -> SpellRef =
      λ(reference : RestrictedSpellRefInput) ->
        { spellId = reference.spellId
        , count = reference.count
        , castAtLevel = reference.castAtLevel
        , restriction = Some
            { authoredExpression = reference.restriction.authoredExpression
            , deltas =
                nonEmptyMap
                  InvocationDelta
                  InvocationDeltaRecord
                  invocationDeltaRecord
                  reference.restriction.deltas
            }
        }

let Group : Type =
      { kind : Text
      , resourceRefs : ResourceRefs
      , spells : List SpellRef
      }

let atWill : { spells : NonEmpty SpellRef } -> Group =
      λ(input : { spells : NonEmpty SpellRef }) ->
        { kind = "at_will"
        , resourceRefs = noneRefs
        , spells = nonEmptyToList SpellRef input.spells
        }

let LimitedSpells : Type =
      { resourceOrdinals : NonEmpty Natural, spells : NonEmpty SpellRef }

let limited : LimitedSpells -> Group =
      λ(input : LimitedSpells) ->
        { kind = "limited"
        , resourceRefs = someRefs input.resourceOrdinals
        , spells = nonEmptyToList SpellRef input.spells
        }

let Components : Type = { v : Bool, s : Bool, m : Bool }
let spellDefinitionComponents : Optional Components = None Components
let noComponents : Optional Components = Some { v = False, s = False, m = False }
let noMaterialComponents : Optional Components = Some { v = True, s = True, m = False }

let Dispatch : Type =
      { count : { kind : Text, value : Integer }
      , procedureOrdinal : Natural
      }

let ChoiceDispatch : Type =
      { count : { kind : Text, value : Integer }
      , procedureOrdinals : AtLeastTwo Natural
      }

let DispatchChoice : Type = < Fixed : Dispatch | Choice : ChoiceDispatch >

let ProcedureDispatch : Type =
      { count : { kind : Text, value : Integer }
      , procedureOrdinal : Optional Natural
      , procedureOrdinals : Optional (List Natural)
      }

let fixedDispatch : Dispatch -> ProcedureDispatch =
      λ(dispatch : Dispatch) ->
        { count = dispatch.count
        , procedureOrdinal = Some dispatch.procedureOrdinal
        , procedureOrdinals = None (List Natural)
        }

let procedureDispatch : DispatchChoice -> ProcedureDispatch =
      λ(dispatch : DispatchChoice) ->
        merge
          { Fixed = fixedDispatch
          , Choice =
              λ(choice : ChoiceDispatch) ->
                { count = choice.count
                , procedureOrdinal = None Natural
                , procedureOrdinals = Some
                    (   [ choice.procedureOrdinals.first
                        , choice.procedureOrdinals.second
                        ]
                      # choice.procedureOrdinals.rest
                    )
                }
          }
          dispatch

let procedureDispatches =
      λ(input : Type) ->
      λ(project : input -> ProcedureDispatch) ->
      λ(dispatches : NonEmpty input) ->
        List/fold
          input
          (nonEmptyToList input dispatches)
          (List ProcedureDispatch)
          ( λ(dispatch : input) ->
            λ(projected : List ProcedureDispatch) ->
              [ project dispatch ] # projected
          )
          ([] : List ProcedureDispatch)

let ThrownWeapon : Type =
      { gearOrdinal : Optional Natural, kind : Text, to : Optional Text }

let thrownFromGear : { gearOrdinal : Natural } -> ThrownWeapon =
      λ(input : { gearOrdinal : Natural }) ->
        { gearOrdinal = Some input.gearOrdinal, kind = "gear", to = None Text }

let thrownAndReturnsTo : Text -> ThrownWeapon =
      λ(to : Text) ->
        { gearOrdinal = None Natural, kind = "returns", to = Some to }

let Procedure : Type =
      { ability : Optional Text
      , advantageWhen : Optional Text
      , ammunition : Optional Text
      , area : Optional Area
      , attackAbility : Optional Text
      , attackBonus : Optional { kind : Text, value : Integer }
      , attackType : Optional Text
      , components : Optional Components
      , dc : Optional { kind : Text, dc : Natural }
      , dispatches : Optional (List ProcedureDispatch)
      , groups : Optional (List Group)
      , kind : Text
      , name : Text
      , onFail : Optional Effect
      , onHit : Optional (List Effect)
      , onSuccess : Optional { kind : Text }
      , options : Optional (List Text)
      , perLivingHead : Optional Bool
      , rangeFeet : Optional Range
      , reachFeet : Optional Natural
      , spellAttackBonus : Optional { kind : Text, value : Integer }
      , spellSaveDc : Optional { kind : Text, dc : Natural }
      , thrownWeapon : Optional ThrownWeapon
      }

let defaultProcedure : Procedure =
      { ability = None Text
      , advantageWhen = None Text
      , ammunition = None Text
      , area = None Area
      , attackAbility = None Text
      , attackBonus = None { kind : Text, value : Integer }
      , attackType = None Text
      , components = None Components
      , dc = None { kind : Text, dc : Natural }
      , dispatches = None (List ProcedureDispatch)
      , groups = None (List Group)
      , kind = ""
      , name = ""
      , onFail = None Effect
      , onHit = None (List Effect)
      , onSuccess = None { kind : Text }
      , options = None (List Text)
      , perLivingHead = None Bool
      , rangeFeet = None Range
      , reachFeet = None Natural
      , spellAttackBonus = None { kind : Text, value : Integer }
      , spellSaveDc = None { kind : Text, dc : Natural }
      , thrownWeapon = None ThrownWeapon
      }

let MeleeAttack : Type =
      { name : Text
      , attackAbility : Text
      , attackBonus : Integer
      , reachFeet : Natural
      , onHit : NonEmpty Effect
      }

let meleeAttack : MeleeAttack -> Procedure =
      λ(input : MeleeAttack) ->
        defaultProcedure
        //  { attackAbility = Some input.attackAbility
            , attackBonus = Some { kind = "literal", value = input.attackBonus }
            , attackType = Some "melee"
            , kind = "attack_roll"
            , name = input.name
            , onHit = Some (nonEmptyToList Effect input.onHit)
            , reachFeet = Some input.reachFeet
            }

let RangedAttack : Type =
      { name : Text
      , attackAbility : Text
      , attackBonus : Integer
      , rangeFeet : Range
      , ammunition : Optional Text
      , onHit : NonEmpty Effect
      }

let rangedAttack : RangedAttack -> Procedure =
      λ(input : RangedAttack) ->
        defaultProcedure
        //  { ammunition = input.ammunition
            , attackAbility = Some input.attackAbility
            , attackBonus = Some { kind = "literal", value = input.attackBonus }
            , attackType = Some "ranged"
            , kind = "attack_roll"
            , name = input.name
            , onHit = Some (nonEmptyToList Effect input.onHit)
            , rangeFeet = Some input.rangeFeet
            }

let MeleeOrRangedAttack : Type =
      { name : Text
      , attackAbility : Text
      , attackBonus : Integer
      , reachFeet : Natural
      , rangeFeet : Range
      , thrownWeapon : Optional ThrownWeapon
      , onHit : NonEmpty Effect
      }

let meleeOrRangedAttack : MeleeOrRangedAttack -> Procedure =
      λ(input : MeleeOrRangedAttack) ->
        defaultProcedure
        //  { attackAbility = Some input.attackAbility
            , attackBonus = Some { kind = "literal", value = input.attackBonus }
            , attackType = Some "melee_or_ranged"
            , kind = "attack_roll"
            , name = input.name
            , onHit = Some (nonEmptyToList Effect input.onHit)
            , rangeFeet = Some input.rangeFeet
            , reachFeet = Some input.reachFeet
            , thrownWeapon = input.thrownWeapon
            }

let AttackAdvantageCircumstance : Type =
      < target_is_grappled_by_source
      | target_is_missing_hit_points
      | first_round_of_combat
      >

let withAdvantageWhen : AttackAdvantageCircumstance -> Procedure -> Procedure =
      λ(circumstance : AttackAdvantageCircumstance) ->
      λ(attack : Procedure) ->
            attack
        //  { advantageWhen = Some
                ( merge
                    { target_is_grappled_by_source =
                        "target_is_grappled_by_source"
                    , target_is_missing_hit_points =
                        "target_is_missing_hit_points"
                    , first_round_of_combat = "first_round_of_combat"
                    }
                    circumstance
                )
            }

let SaveArea : Type =
      { name : Text
      , ability : Text
      , dc : Natural
      , area : Area
      , onFail : Effect
      , onSuccess : { kind : Text }
      }

let saveArea : SaveArea -> Procedure =
      λ(input : SaveArea) ->
        defaultProcedure
        //  { ability = Some input.ability
            , area = Some input.area
            , dc = Some { kind = "fixed", dc = input.dc }
            , kind = "save"
            , name = input.name
            , onFail = Some input.onFail
            , onSuccess = Some input.onSuccess
            }

let Multiattack : Type = { name : Text, dispatches : NonEmpty Dispatch }

let multiattack : Multiattack -> Procedure =
      λ(input : Multiattack) ->
        defaultProcedure
        //  { dispatches =
                Some (procedureDispatches Dispatch fixedDispatch input.dispatches)
            , kind = "multiattack"
            , name = input.name
            }

let multiattackPerLivingHead : Multiattack -> Procedure =
      λ(input : Multiattack) ->
        multiattack input // { perLivingHead = Some True }

let MultiattackWithChoices : Type =
      { name : Text, dispatches : NonEmpty DispatchChoice }

let multiattackWithChoices : MultiattackWithChoices -> Procedure =
      λ(input : MultiattackWithChoices) ->
        defaultProcedure
        //  { dispatches =
                Some
                  ( procedureDispatches
                      DispatchChoice
                      procedureDispatch
                      input.dispatches
                  )
            , kind = "multiattack"
            , name = input.name
            }

let ActionOption : Type = { name : Text, options : NonEmpty Text }

let actionOption : ActionOption -> Procedure =
      λ(input : ActionOption) ->
        defaultProcedure
        //  { kind = "action_option"
            , name = input.name
            , options = Some (nonEmptyToList Text input.options)
            }

let Spellcasting : Type =
      { name : Text
      , ability : Text
      , spellSaveDc : Optional { kind : Text, dc : Natural }
      , spellAttackBonus : Optional { kind : Text, value : Integer }
      , components : Optional Components
      , groups : NonEmpty Group
      }

let spellcasting : Spellcasting -> Procedure =
      λ(input : Spellcasting) ->
        defaultProcedure
        //  { ability = Some input.ability
            , components = input.components
            , groups = Some (nonEmptyToList Group input.groups)
            , kind = "spellcasting"
            , name = input.name
            , spellAttackBonus = input.spellAttackBonus
            , spellSaveDc = input.spellSaveDc
            }

let Entry : Type =
      { description : Optional Text
      , kind : Text
      , name : Optional Text
      , procedure : Optional Procedure
      , procedureOrdinal : Natural
      , reason : Optional Text
      , resourceRefs : ResourceRefs
      }

let Executable : Type =
      { procedureOrdinal : Natural, procedure : Procedure }

let executable : Executable -> Entry =
      λ(input : Executable) ->
        { description = None Text
        , kind = "executable"
        , name = None Text
        , procedure = Some input.procedure
        , procedureOrdinal = input.procedureOrdinal
        , reason = None Text
        , resourceRefs = noneRefs
        }

let NonSpellProcedure : Type =
      < actionOption : ActionOption
      | meleeAttack : MeleeAttack
      | meleeOrRangedAttack : MeleeOrRangedAttack
      | multiattack : Multiattack
      | rangedAttack : RangedAttack
      | saveArea : SaveArea
      >

let nonSpellProcedure : NonSpellProcedure -> Procedure =
      λ(procedure : NonSpellProcedure) ->
        merge
          { actionOption
          , meleeAttack
          , meleeOrRangedAttack
          , multiattack
          , rangedAttack
          , saveArea
          }
          procedure

let ResourceExecutable : Type =
      { procedureOrdinal : Natural
      , procedure : NonSpellProcedure
      , resourceOrdinals : NonEmpty Natural
      }

let resourceExecutable : ResourceExecutable -> Entry =
      λ(input : ResourceExecutable) ->
        { description = None Text
        , kind = "executable"
        , name = None Text
        , procedure = Some (nonSpellProcedure input.procedure)
        , procedureOrdinal = input.procedureOrdinal
        , reason = None Text
        , resourceRefs = someRefs input.resourceOrdinals
        }

let TextOnly : Type =
      { procedureOrdinal : Natural
      , name : Text
      , description : Text
      , reason : Text
      }

let textOnly : TextOnly -> Entry =
      λ(input : TextOnly) ->
        { description = Some input.description
        , kind = "textOnly"
        , name = Some input.name
        , procedure = None Procedure
        , procedureOrdinal = input.procedureOrdinal
        , reason = Some input.reason
        , resourceRefs = noneRefs
        }

let ResourceTextOnly : Type =
      { procedureOrdinal : Natural
      , name : Text
      , description : Text
      , reason : Text
      , resourceOrdinals : NonEmpty Natural
      }

let resourceTextOnly : ResourceTextOnly -> Entry =
      λ(input : ResourceTextOnly) ->
        { description = Some input.description
        , kind = "textOnly"
        , name = Some input.name
        , procedure = None Procedure
        , procedureOrdinal = input.procedureOrdinal
        , reason = Some input.reason
        , resourceRefs = someRefs input.resourceOrdinals
        }

let TraitUses : Type =
      { kind : Text
      , uses : Optional Natural
      , usesOutsideLair : Optional Natural
      , additionalUsesInLair : Optional Natural
      }

let fixedUses : { uses : Natural } -> TraitUses =
      λ(input : { uses : Natural }) ->
        { kind = "fixed"
        , uses = Some input.uses
        , usesOutsideLair = None Natural
        , additionalUsesInLair = None Natural
        }

let lairBonusUses
    : { usesOutsideLair : Natural, additionalUsesInLair : Natural } -> TraitUses
    = λ(input : { usesOutsideLair : Natural, additionalUsesInLair : Natural }) ->
        { kind = "lair_bonus"
        , uses = None Natural
        , usesOutsideLair = Some input.usesOutsideLair
        , additionalUsesInLair = Some input.additionalUsesInLair
        }

let TraitEffect : Type =
      { kind : Text
      , growthPreventedByDamageType : Optional Text
      , headDiesAtDamageInTurn : Optional Natural
      , heads : Optional Natural
      , headsGrownPerDeadHead : Optional Natural
      , hitPointsRegainedOnGrowth : Optional Natural
      , radiusFeet : Optional Natural
      , uses : Optional TraitUses
      }

let traitEffect : Text -> TraitEffect =
      λ(kind : Text) ->
        { kind
        , growthPreventedByDamageType = None Text
        , headDiesAtDamageInTurn = None Natural
        , heads = None Natural
        , headsGrownPerDeadHead = None Natural
        , hitPointsRegainedOnGrowth = None Natural
        , radiusFeet = None Natural
        , uses = None TraitUses
        }

let Trait : Type =
      { name : Text
      , description : Text
      , effect : Optional TraitEffect
      }

let TraitInput : Type =
      { name : Text, description : Text, effectKind : Optional Text }

let trait : TraitInput -> Trait =
      λ(input : TraitInput) ->
        { name = input.name
        , description = input.description
        , effect =
            merge
              { None = None TraitEffect
              , Some =
                  λ(effectKind : Text) ->
                    Some (traitEffect effectKind)
              }
              input.effectKind
        }

let EmanationTraitInput : Type =
      { name : Text
      , description : Text
      , effectKind : Text
      , radiusFeet : Natural
      }

let emanationTrait : EmanationTraitInput -> Trait =
      λ(input : EmanationTraitInput) ->
        { name = input.name
        , description = input.description
        , effect = Some
            (   traitEffect input.effectKind
             // { radiusFeet = Some input.radiusFeet }
            )
        }

let SucceedOnFailedSaveInput : Type =
      { name : Text, description : Text, uses : TraitUses }

let succeedOnFailedSave : SucceedOnFailedSaveInput -> Trait =
      λ(input : SucceedOnFailedSaveInput) ->
        { name = input.name
        , description = input.description
        , effect = Some
            (   traitEffect "choose_success_on_failed_saving_throw"
             // { uses = Some input.uses }
            )
        }

let MultipleHeadsInput : Type =
      { name : Text
      , description : Text
      , heads : Natural
      , headDiesAtDamageInTurn : Natural
      , headsGrownPerDeadHead : Natural
      , growthPreventedByDamageType : Text
      , hitPointsRegainedOnGrowth : Natural
      }

let multipleHeads : MultipleHeadsInput -> Trait =
      λ(input : MultipleHeadsInput) ->
        { name = input.name
        , description = input.description
        , effect = Some
            (   traitEffect "multiple_heads"
             // { growthPreventedByDamageType =
                    Some input.growthPreventedByDamageType
                , headDiesAtDamageInTurn = Some input.headDiesAtDamageInTurn
                , heads = Some input.heads
                , headsGrownPerDeadHead = Some input.headsGrownPerDeadHead
                , hitPointsRegainedOnGrowth =
                    Some input.hitPointsRegainedOnGrowth
                }
            )
        }

in  { Effect
    , Trait
    , Dispatch
    , DispatchChoice
    , InvocationDelta
    , FlySpeed
    , SpeedAlternative
    , SpellRef
    , Group
    , Vulnerabilities
    , appliedBeforeCombat
    , advantageDamage
    , actionOption
    , meleeAttack
    , meleeOrRangedAttack
    , rangedAttack
    , AttackAdvantageCircumstance
    , withAdvantageWhen
    , atWill
    , beastOrHumanoidTransformationForms
    , applyCondition
    , applyConditionPreventingHitPointRegain
    , conditionIfSize
    , damageWithAlternative
    , rolledAmount
    , staticAmount
    , sourceIsBloodied
    , targetIsBloodied
    , targetIsGrappledBySource
    , sourceMovedStraightTowardTarget
    , straightMovementRider
    , straightMovementRiderGrantingAttack
    , grappleTarget
    , defaultGrappleTarget
    , smothering
    , upToFeet
    , exactlyFeet
    , pushTarget
    , pullTarget
    , nextAttackRollDisadvantage
    , nextAttackRollAgainstTargetAdvantage
    , nextAttackRollBySourceAdvantage
    , preventReactions
    , decreaseSpeed
    , decreaseHitPointMaximumByDamageTaken
    , damageOfChosenResistanceType
    , damageUnaffectedByUnderwaterResistance
    , startBurning
    , startBurningUnlessWornOrCarried
    , startBurningObjectUnlessWornOrCarried
    , attachAndDrain
    , attachAndShareDamage
    , attachAndCover
    , targetSavingThrow
    , SavingThrowFailure
    , conditionUntil
    , conditionUntilRepeatedSave
    , conditionForDuration
    , conditionUntilEndTurnSave
    , infernalWound
    , conditionUntilTimedSave
    , conditionUntilLongRestSave
    , DamageInput
    , cone
    , daily
    , damage
    , endsAtTurnBoundaryInBrightLight
    , endsWhenSameInvokerRecastsSpell
    , executable
    , NonSpellProcedure
    , ThrownWeapon
    , thrownFromGear
    , thrownAndReturnsTo
    , resourceExecutable
    , limited
    , largeOrMediumBipedAppearance
    , line
    , multiattack
    , multiattackPerLivingHead
    , multiattackWithChoices
    , multipleHeads
    , noComponents
    , noMaterialComponents
    , noConcentrationRequirement
    , noTransformationTemporaryHitPoints
    , recharge
    , resource
    , restrictedSpellRef
    , rest
    , saveArea
    , selfTargetLimit
    , spellRef
    , spellEffectAlreadyIncludedInArmorClass
    , spellDefinitionComponents
     , spellcasting
     , speed
     , gmSpeedChoice
    , staticDamage
    , twentyFourHourDuration
    , sourceNextTurnStart
    , sourceNextTurnEnd
    , targetNextTurnEnd
    , textOnly
    , resourceTextOnly
    , trait
    , emanationTrait
    , fixedUses
    , lairBonusUses
    , succeedOnFailedSave
    , invisibleInvokerLeavesNoTracks
    , vulnerabilityList
    , wineInsteadOfWater
    }
