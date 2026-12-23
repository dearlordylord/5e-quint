let T = ./_stat_block_types.dhall
in  { challengeRating = 1
    , id = "stat_block_bugbear_warrior"
    , kind = "statBlock"
    , name = "Bugbear Warrior"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:3230-3305" }
    , statBlock =
        { abilityScores = { str = 15, dex = 14, con = 13, int = 8, wis = 11, cha = 9 }
        , ac = { value = { kind = "literal", value = 14 } }
        , actions =
            [ T.executable
                { procedureOrdinal = 1
                , procedure =
                    T.meleeAttack
                      { name = "Grab"
                      , attackAbility = "str"
                      , attackBonus = +4
                      , reachFeet = 10
                      , onHit =
                        { first =
                            T.damage
                              { damageType = "bludgeoning"
                              , dice = 2
                              , dieSize = 6
                              , flat = Some +2
                              , static = 9
                              }
                        , rest =
                          [ T.grappleTarget
                              (   T.defaultGrappleTarget
                              //  { escapeDc = 12
                                  , maxCreatureSize = Some "medium"
                                  }
                              )
                          ]
                        }
                      }
                }
            , T.executable { procedureOrdinal = 2, procedure = T.withAdvantageWhen T.AttackAdvantageCircumstance.target_is_grappled_by_source (T.meleeOrRangedAttack { name = "Light Hammer", attackAbility = "str", attackBonus = +4, reachFeet = 10, rangeFeet = { normal = 20, long = 60 }, thrownWeapon = Some (T.thrownFromGear { gearOrdinal = 2 }), onHit = { first = T.damage { damageType = "bludgeoning", dice = 3, dieSize = 4, flat = Some +2, static = 9 }, rest = [] : List T.Effect } }) }
            ]
        , traits = [ T.trait { name = "Abduct", description = "The bugbear needn't spend extra movement to move a creature it is grappling.", effectKind = None Text } ]
        , alignment = { order = "chaotic", morality = "evil" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Common", "Goblin" ] } }
        , creatureType = "fey"
        , creatureTypeTags = [ "goblinoid" ]
        , gear = [ { item = "Hide Armor", quantity = None Natural }, { item = "Light Hammer", quantity = Some 3 } ]
        , hp = { kind = "literal", value = 33 }
        , initiative = { modifier = +2, score = 12 }
        , passivePerception = 10
        , savingThrowModifiers = [ { ability = "str", modifier = +2 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +1 }, { ability = "int", modifier = -1 }, { ability = "wis", modifier = +0 }, { ability = "cha", modifier = -1 } ]
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , skillModifiers = [ { skill = "stealth", modifier = 6 }, { skill = "survival", modifier = 2 } ]
        , size = "medium"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 30 }, hover = None Bool } ]
        }
    }
