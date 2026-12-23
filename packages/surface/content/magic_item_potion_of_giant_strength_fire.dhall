-- Potion of Giant Strength (fire) — SRD 5.2.1 magic item (potion).

let potionOfGiantStrength = ./_potion_of_giant_strength.dhall

in  potionOfGiantStrength
      { giant = "fire"
      , idSuffix = "fire"
      , score = +25
      , rarity = "rare"
      }
