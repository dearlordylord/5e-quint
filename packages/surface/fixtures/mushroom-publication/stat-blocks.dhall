{ synthetic_paper_comet =
  { kind = "statBlock"
  , name = "Synthetic Paper Comet"
  , challengeRating = 0
  , statBlock =
    { creatureType = "construct"
    , alignment = "unaligned"
    , size = "tiny"
    , ac.value = { kind = "literal", value = 13 }
    , hp = { kind = "literal", value = 3 }
    , speeds = [ { kind = "walk", feet = { kind = "literal", value = 15 } } ]
    , abilityScores = { str = 4, dex = 12, con = 10, int = 3, wis = 8, cha = 4 }
    , initiative = { modifier = +1, score = 11 }
    , passivePerception = 9
    , communication.kind = "none"
    }
  }
}
