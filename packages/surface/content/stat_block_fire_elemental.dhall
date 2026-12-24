let T = ./_stat_block_types.dhall
in  { challengeRating = 5
    , id = "stat_block_fire_elemental"
    , kind = "statBlock"
    , name = "Fire Elemental"
    , provenance = { kind = "srd-5.2.1", section = "monsters-A-Z.md:6052-6133" }
    , statBlock =
        { abilityScores = { str = 10, dex = 17, con = 16, int = 6, wis = 10, cha = 7 }
        , ac = { value = { kind = "literal", value = 13 } }
        , actions =
            [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +2 } }, rest = [] : List T.Dispatch } } }
            , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Burn", attackAbility = "dex", attackBonus = +6, reachFeet = 5, onHit = { first = T.damage { damageType = "fire", dice = 2, dieSize = 6, flat = Some +3, static = 10 }, rest = [ T.startBurning ] } } }
            ]
        , traits =
            [ T.trait { name = "Fire Aura", description = "At the end of each of the elemental's turns, each creature in a 10-foot Emanation originating from the elemental takes 5 (1d10) Fire damage. Creatures and flammable objects in the Emanation start burning.", effectKind = None Text }
            , T.trait { name = "Fire Form", description = "The elemental can move through a space as narrow as 1 inch without expending extra movement to do so, and it can enter a creature's space and stop there. The first time it enters a creature's space on a turn, that creature takes 5 (1d10) Fire damage.", effectKind = None Text }
            , T.trait { name = "Illumination", description = "The elemental sheds Bright Light in a 30-foot radius and Dim Light for an additional 30 feet.", effectKind = None Text }
            , T.trait { name = "Water Susceptibility", description = "The elemental takes 3 (1d6) Cold damage for every 5 feet the elemental moves in water or for every gallon of water splashed on it.", effectKind = None Text }
            ]
        , alignment = { order = "neutral", morality = "neutral" }
        , communication = { kind = "spoken_and_understood", languages = { kind = "named", languages = [ "Primordial (Ignan)" ] } }
        , creatureType = "elemental"
        , hp = { kind = "literal", value = 93 }
        , initiative = { modifier = +3, score = 13 }
        , passivePerception = 10
        , savingThrowModifiers = [ { ability = "str", modifier = +0 }, { ability = "dex", modifier = +3 }, { ability = "con", modifier = +3 }, { ability = "int", modifier = -2 }, { ability = "wis", modifier = +0 }, { ability = "cha", modifier = -2 } ]
        , resistances = { kind = "fixed", damageTypes = [ "bludgeoning", "piercing", "slashing" ] }
        , immunities = { conditions = Some [ "exhaustion", "grappled", "paralyzed", "petrified", "poisoned", "prone", "restrained", "unconscious" ], damageTypes = Some [ "fire", "poison" ] }
        , senses = [ { kind = "darkvision", rangeFeet = 60, qualifier = None Text } ]
        , size = "large"
        , speeds = [ { kind = "walk", feet = { kind = "literal", value = 50 }, hover = None Bool } ]
        }
    }
