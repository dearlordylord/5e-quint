let c = ./library.dhall
let decide = ./decisions.dhall
let a = c.Step
let Hit = { hit : Bool }
let Save = { success : Bool }
let Damage = { taken : Natural }
in  { approach = λ(r : { enteredFive : Bool }) → c.when r.enteredFive [ a.endTurn ]
    , whispers = λ(r : Damage) → λ(now : { reaction : Bool }) →
        λ(held : { failed : Bool }) →
          decide.whispers held.failed now.reaction
    , orb = λ(r : { x : Natural, y : Natural, z : Natural }) →
        c.when (c.pair r) [ a.attackNewTarget ]
    , sleepSecondSave = λ(r : Save) → c.onFailure r [ a.unconscious ]
    , polymorph = λ(r : Damage) → λ(now : { temporaryHP : Natural }) →
        c.when (Natural/isZero now.temporaryHP) [ a.endEffect ]
    , bond = λ(r : Damage) → c.onDamage r [ a.damageCasterByAmountTaken ]
    , contingency = λ(r : { matches : Bool }) → λ(held : { armed : Bool }) →
        c.when (r.matches && held.armed) [ a.releaseBoundSpell, a.endEffect ]
    , rebuke = λ(r : Damage) → λ(now : { visible : Bool, inRange : Bool }) →
        c.onDamage r (c.when (now.visible && now.inRange) [ a.offerReaction ])
    , forceful = λ(r : { pushComplete : Bool }) → c.when r.pushComplete [ a.offerMove ]
    , relentless = λ(r : Save) → c.when r.success [ a.setHPToTwiceLevel ]
    , peerless = λ(r : { success : Bool }) → c.when r.success [ a.spendUse ]
    , turn = λ(r : Damage) → λ(origin : { sear : Bool, use : Natural }) → λ(held : { use : Natural }) →
        decide.turn (Natural/isZero r.taken == False) origin.sear (c.same origin.use held.use)
    , deflect = λ(r : { remaining : Natural }) →
        c.when (Natural/isZero r.remaining) [ a.offerRedirect ]
    , stunning = λ(r : Save) →
        if r.success then [ a.halveSpeed, a.advantageNext ] else [ a.stunned ]
    , trip = λ(r : { dealt : Bool, hit : Natural }) → λ(now : { largeOrSmaller : Bool }) → λ(held : { paidHit : Natural }) →
        decide.trip r.dealt now.largeOrSmaller (c.same r.hit held.paidHit)
    , blessing = λ(r : { enemyDropped : Bool, byOwner : Bool, withinTen : Bool }) →
        c.when (r.enemyDropped && (r.byOwner || r.withinTen)) [ a.grantTemporaryHP ]
    , cleave = λ(r : Hit) → λ(held : { unused : Bool }) →
        c.onHit r (c.when held.unused [ a.offerAttack ])
    , graze = λ(r : Hit) → c.when (r.hit == False) [ a.offerDamage ]
    , push = λ(r : Hit) → λ(now : { largeOrSmaller : Bool }) →
        c.onHit r (c.when now.largeOrSmaller [ a.offerPush ])
    , sap = λ(r : Hit) → c.onHit r [ a.disadvantageNext ]
    , slow = λ(r : { hit : Bool, taken : Natural }) →
        c.onHit r.{ hit } (c.onDamage r.{ taken } [ a.offerSlow ])
    , topple = λ(r : Hit) → c.onHit r [ a.offerConSave ]
    , manacles = λ(r : { success : Bool }) → c.when r.success [ a.bind ]
    , savage = λ(r : Hit) → λ(held : { unused : Bool }) →
        c.onHit r (c.when held.unused [ a.offerTwoRolls ])
    }
