-- Only the temporal relationships. Core still owns the procedures.
λ(HitDC : Type) →
λ(SightAtHit : Type) →
λ(SightAtOffer : Type) →
λ(Duty : Type) →
λ(Offer : Type) →
λ(api :
  { casterDCAtHit : HitDC
  , sightAtHit : SightAtHit
  , canSeeDamageSource : SightAtOffer
  , oweAttackerSave : HitDC → Duty
  , offerReaction : SightAtOffer → Natural → Offer
  }) →
{ aura = api.oweAttackerSave api.casterDCAtHit
, rebuke = api.offerReaction api.canSeeDamageSource 60
}
