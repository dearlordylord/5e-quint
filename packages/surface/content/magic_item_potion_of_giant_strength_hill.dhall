-- Potion of Giant Strength (hill) — SRD 5.2.1 magic item (potion).

let potionOfGiantStrength = ./_potion_of_giant_strength.dhall

in  potionOfGiantStrength
      { giant = "hill"
      , idSuffix = "hill"
      , score = +21
      , rarity = "uncommon"
      }
