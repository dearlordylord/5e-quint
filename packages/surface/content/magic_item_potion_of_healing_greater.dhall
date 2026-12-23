-- Potion of Healing (greater) — SRD 5.2.1 magic item (potion).

let potionOfHealing = ./_potion_of_healing.dhall

in  potionOfHealing
      { tier = "greater", rarity = "uncommon", dice = 4, flat = 4 }
