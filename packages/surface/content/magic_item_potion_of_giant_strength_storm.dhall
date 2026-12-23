-- Potion of Giant Strength (storm) — SRD 5.2.1 magic item (potion).

let potionOfGiantStrength = ./_potion_of_giant_strength.dhall

in  potionOfGiantStrength
      { giant = "storm"
      , idSuffix = "storm"
      , score = +29
      , rarity = "legendary"
      }
