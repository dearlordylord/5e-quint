let T = ./_stat_block_types.dhall
in
{ challengeRating = 11
, id = "stat_block_sphinx_of_lore"
, kind = "statBlock"
, name = "Sphinx of Lore"
, provenance =
  { kind = "srd-5.2.1", section = "monsters-A-Z.md:15978-16072" }
, statBlock =
  { abilityScores =
    { cha = 18, con = 16, dex = 15, int = 18, str = 18, wis = 18 }
  , ac.value = { kind = "literal", value = 17 }
  , actions =
    [ T.executable { procedureOrdinal = 1, procedure = T.multiattack { name = "Multiattack", dispatches = { first = { procedureOrdinal = 2, count = { kind = "literal", value = +3 } }, rest = [] : List T.Dispatch } } }
    , T.executable { procedureOrdinal = 2, procedure = T.meleeAttack { name = "Claw", attackAbility = "str", attackBonus = +8, reachFeet = 5, onHit = { first = T.damage { damageType = "slashing", dice = 3, dieSize = 6, flat = Some +4, static = 14 }, rest = [] : List T.Effect } } }
    , T.resourceTextOnly { procedureOrdinal = 3, name = "Mind-Rending Roar", description = "Wisdom Saving Throw: DC 16, each enemy in a 300-foot Emanation originating from the sphinx. Failure: 35 (10d6) Psychic damage, and the target has the Incapacitated condition until the start of the sphinx's next turn.", reason = "unsupported_action_shape", resourceOrdinals = { first = 1, rest = [] : List Natural } }
    , T.executable { procedureOrdinal = 4, procedure = T.spellcasting { name = "Spellcasting", ability = "int", spellSaveDc = Some { kind = "fixed", dc = 16 }, spellAttackBonus = None { kind : Text, value : Integer }, components = Some { v = True, s = True, m = False }, groups = { first = T.atWill { spells = { first = T.spellRef { spellId = "detect_magic", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "identify", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "mage_hand", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "minor_illusion", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "prestidigitation", count = None Natural, castAtLevel = None Natural } ] } }, rest = [ T.limited { resourceOrdinals = { first = 2, rest = [] : List Natural }, spells = { first = T.spellRef { spellId = "dispel_magic", count = None Natural, castAtLevel = None Natural }, rest = [ T.spellRef { spellId = "legend_lore", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "locate_object", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "plane_shift", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "remove_curse", count = None Natural, castAtLevel = None Natural }, T.spellRef { spellId = "tongues", count = None Natural, castAtLevel = None Natural } ] } } ] } } }
    ]
  , alignment = { morality = "neutral", order = "lawful" }
  , communication =
    { kind = "spoken_and_understood"
    , languages = { kind = "named", languages = [ "Celestial", "Common" ] }
    }
  , creatureType = "celestial"
  , hp = { kind = "literal", value = 170 }
  , immunities =
    { conditions = [ "charmed", "frightened" ], damageTypes = [ "psychic" ] }
  , initiative = { modifier = 10, score = 20 }
  , legendaryActions =
    { entries =
      [ { description =
            "The sphinx can teleport up to 30 feet to an unoccupied space it can see, and it makes one Claw attack."
        , kind = "textOnly"
        , name = "Arcane Prowl"
        , procedureOrdinal = 1
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      , { description =
            "Constitution Saving Throw: DC 16, one creature the sphinx can see within 120 feet. Failure: The target gains 1 Exhaustion level. While the target has any Exhaustion levels, it appears 3d10 years older. Failure or Success: The sphinx can't take this action again until the start of its next turn."
        , kind = "textOnly"
        , name = "Weight of Years"
        , procedureOrdinal = 2
        , reason = "unsupported_action_shape"
        , resourceRefs.kind = "none"
        }
      ]
    , uses =
      { additionalUsesInLair = 1, kind = "lair_bonus", usesOutsideLair = 3 }
    }
  , passivePerception = 18
  , resistances = { damageTypes = [ "necrotic", "radiant" ], kind = "fixed" }
  , resources =
    [ { limit = { kind = "recharge", minimumRoll = Some 5, uses = None Natural }
      , ordinal = 1
      , ownership = "shared"
      }
    , { limit = { kind = "daily", minimumRoll = None Natural, uses = Some 1 }
      , ordinal = 2
      , ownership = "each"
      }
    ]
  , savingThrowModifiers =
    [ { ability = "cha", modifier = 4 }
    , { ability = "con", modifier = 3 }
    , { ability = "dex", modifier = 2 }
    , { ability = "int", modifier = 4 }
    , { ability = "str", modifier = 4 }
    , { ability = "wis", modifier = 4 }
    ]
  , senses = [ { kind = "truesight", rangeFeet = 120 } ]
  , size = "large"
  , skillModifiers =
    [ { modifier = 12, skill = "arcana" }
    , { modifier = 12, skill = "history" }
    , { modifier = 8, skill = "perception" }
    , { modifier = 12, skill = "religion" }
    ]
  , speeds =
    [ { feet = { kind = "literal", value = 40 }, kind = "walk" }
    , { feet = { kind = "literal", value = 60 }, kind = "fly" }
    ]
  , traits =
    [ T.trait
          { name = "Inscrutable"
          , description =
              "No magic can observe the sphinx remotely or detect its thoughts without its permission. Wisdom (Insight) checks made to ascertain its intentions or sincerity are made with Disadvantage."
          , effectKind = None Text
          }
    , T.succeedOnFailedSave
          { name = "Legendary Resistance (3/Day, or 4/Day in Lair)"
          , description =
              "If the sphinx fails a saving throw, it can choose to succeed instead."
          , uses = T.lairBonusUses { usesOutsideLair = 3, additionalUsesInLair = 1 }
          }
    ]
  }
}
