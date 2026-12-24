let T = ./_stat_block_types.dhall
in  { challengeRating = 8
    , id = "stat_block_cloaker"
    , kind = "statBlock"
    , name = "Cloaker"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:3811-3897" }
    , statBlock =
        { abilityScores = { str = 17, dex = 15, con = 12, int = 13, wis = 14, cha = 7 }
        , ac = { value = { kind = "literal", value = 14 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +1 } }, rest = [ { procedureOrdinal = 3, count = { kind = "literal", value = +2 } } ] } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Attach", attackAbility = "str", attackBonus = +6, reachFeet = 5, onHit = { first = T.damage { damageType = "piercing", dice = 3, dieSize = 6, flat = Some +3, static = 13 }, rest = [ T.attachAndShareDamage { maxCreatureSize = "large", targetCondition = "blinded", detachFeet = 5, detachDc = 14 } ] } } }
            , T.executable { procedureOrdinal = 3, procedure = T.meleeAttack { name = "Tail", attackAbility = "str", attackBonus = +6, reachFeet = 10, onHit = { first = T.damage { damageType = "slashing", dice = 1, dieSize = 10, flat = (Some +3), static = 8 }, rest = [] : List T.Effect } } }
            ]
        , bonusActions =
            [ T.textOnly { procedureOrdinal = 1, name = "Moan", description = "Wisdom Saving Throw: DC 13, each creature in a 60-foot Emanation originating from the cloaker. Failure: The target has the Frightened condition until the end of the cloaker's next turn. Success: The target is immune to this cloaker's Moan for the next 24 hours.", reason = "unsupported_action_shape" }
            , T.executable { procedureOrdinal = 2, procedure = T.spellcasting { name = "Phantasms", ability = "wis", spellSaveDc = (None { kind : Text, dc : Natural }), spellAttackBonus = (None { kind : Text, value : Integer }), components = T.noComponents, groups = { first = T.limited { resourceOrdinals = { first = 1, rest = [] : List Natural }, spells =
                      { first = -- RAW: monsters-A-Z.md:3811-3897 — Phantasms, Recharge after a Short or Long Rest: Mirror Image; ends early in Bright Light.
                        T.restrictedSpellRef { spellId = "mirror_image", count = (None Natural), castAtLevel = (None Natural), restriction = { authoredExpression = "The spell ends early if the cloaker starts or ends its turn in Bright Light", deltas = { first = T.endsAtTurnBoundaryInBrightLight, rest = [] : List T.InvocationDelta } } }
                      , rest = [] : List T.SpellRef
                      } }
                  , rest = [] : List T.Group } } }
            ]
        , traits = [ T.trait { name = "Light Sensitivity", description = "While in Bright Light, the cloaker has Disadvantage on attack rolls.", effectKind = Some "attack_roll_disadvantage_in_bright_light" } ]
        , alignment = { order = "chaotic", morality = "neutral" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Deep Speech", "Undercommon" ] } }
        , creatureType = "aberration"
        , hp = { kind = "literal", value = 91 }
        , initiative = { modifier = +5, score = 15 }
        , passivePerception = 12
        , savingThrowModifiers = [ { ability = "str", modifier = +3 }, { ability = "dex", modifier = +2 }, { ability = "con", modifier = +1 }, { ability = "int", modifier = +1 }, { ability = "wis", modifier = +2 }, { ability = "cha", modifier = -2 } ]
        , immunities = { conditions = Some [ "frightened" ], damageTypes = None (List Text) }
        , senses = [ { kind = "darkvision", rangeFeet = 120, qualifier = None Text } ]
        , skillModifiers = [ { skill = "stealth", modifier = 5 } ]
        , size = "large"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 10 }, hover = None Bool }, { kind = "fly", feet = { kind = "literal", value = 40 }, hover = None Bool } ]
        , resources = [ T.resource { ordinal = 1, ownership = "shared", limit = (T.rest) } ]
        }
    }
