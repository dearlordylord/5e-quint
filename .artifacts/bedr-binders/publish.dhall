let rules = ./rules.dhall
let Duty = { at : Text, capture : Text, owe : Text }
let Offer = { at : Text, check : Text, rangeFeet : Natural }
in rules Text Text Text Duty Offer
  { casterDCAtHit = "casterSpellSaveDC"
  , sightAtHit = "sightAtHit"
  , canSeeDamageSource = "canSeeDamageSource"
  , oweAttackerSave = λ(dc : Text) →
      { at = "qualifyingHit", capture = dc, owe = "attackerSave" }
  , offerReaction = λ(test : Text) → λ(feet : Natural) →
      { at = "damageResponseOffer", check = test, rangeFeet = feet }
  }
