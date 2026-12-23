-- Potion of Giant Strength (frost or stone) — SRD 5.2.1 magic item (potion).

let potionOfGiantStrength = ./_potion_of_giant_strength.dhall

in  potionOfGiantStrength
      { giant = "frost or stone"
      , idSuffix = "frost_or_stone"
      , score = +23
      , rarity = "rare"
      }
