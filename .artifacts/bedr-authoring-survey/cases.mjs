const hit = { hit: true },
  miss = { hit: false };
const pass = { success: true },
  fail = { success: false };
const damage = { taken: 4 },
  zero = { taken: 0 };
const small = { largeOrSmaller: true },
  huge = { largeOrSmaller: false };
const fresh = { unused: true },
  spent = { unused: false };
const once = (step) => [
  [step, hit, null, fresh],
  ["", hit, null, spent],
  ["", miss, null, fresh],
];
const paid = { paidHit: 2 };
const sear = { sear: true, use: 7 },
  ordinary = { sear: false, use: 7 };
export const cases = {
  approach: [
    ["endTurn", { enteredFive: true }],
    ["", { enteredFive: false }],
  ],
  whispers: [
    ["useReactionToMove", damage, { reaction: true }, { failed: true }],
    ["", damage, { reaction: false }, { failed: true }],
    ["", damage, { reaction: true }, { failed: false }],
  ],
  orb: [
    ["attackNewTarget", { x: 2, y: 5, z: 2 }],
    ["", { x: 2, y: 3, z: 4 }],
  ],
  sleepSecondSave: [
    ["unconscious", fail],
    ["", pass],
  ],
  polymorph: [
    ["endEffect", damage, { temporaryHP: 0 }],
    ["", damage, { temporaryHP: 1 }],
  ],
  bond: [
    ["damageCasterByAmountTaken", damage],
    ["", zero],
  ],
  contingency: [
    ["releaseBoundSpell endEffect", { matches: true }, null, { armed: true }],
    ["", { matches: true }, null, { armed: false }],
    ["", { matches: false }, null, { armed: true }],
  ],
  rebuke: [
    ["offerReaction", damage, { visible: true, inRange: true }],
    ["", damage, { visible: false, inRange: true }],
    ["", damage, { visible: true, inRange: false }],
    ["", zero, { visible: true, inRange: true }],
  ],
  forceful: [
    ["offerMove", { pushComplete: true }],
    ["", { pushComplete: false }],
  ],
  relentless: [
    ["setHPToTwiceLevel", pass],
    ["", fail],
  ],
  peerless: [
    ["spendUse", pass],
    ["", fail],
  ],
  turn: [
    ["", damage, null, { use: 7 }, sear],
    ["endEffect", damage, null, { use: 7 }, ordinary],
    ["endEffect", damage, null, { use: 8 }, sear],
    ["", zero, null, { use: 7 }, ordinary],
  ],
  deflect: [
    ["offerRedirect", { remaining: 0 }],
    ["", { remaining: 1 }],
  ],
  stunning: [
    ["halveSpeed advantageNext", pass],
    ["stunned", fail],
  ],
  trip: [
    ["dexSave", { dealt: true, hit: 2 }, small, paid],
    ["", { dealt: true, hit: 2 }, small, { paidHit: 3 }],
    ["", { dealt: true, hit: 2 }, huge, paid],
    ["", { dealt: false, hit: 2 }, small, paid],
  ],
  blessing: [
    [
      "grantTemporaryHP",
      { enemyDropped: true, byOwner: false, withinTen: true },
    ],
    ["", { enemyDropped: true, byOwner: false, withinTen: false }],
    [
      "grantTemporaryHP",
      { enemyDropped: true, byOwner: true, withinTen: false },
    ],
    ["", { enemyDropped: false, byOwner: true, withinTen: true }],
  ],
  cleave: once("offerAttack"),
  graze: [
    ["offerDamage", miss],
    ["", hit],
  ],
  push: [
    ["offerPush", hit, small],
    ["", hit, huge],
    ["", miss, small],
  ],
  sap: [
    ["disadvantageNext", hit],
    ["", miss],
  ],
  slow: [
    ["offerSlow", { ...hit, ...damage }],
    ["", { ...hit, ...zero }],
    ["", { ...miss, ...zero }],
  ],
  topple: [
    ["offerConSave", hit],
    ["", miss],
  ],
  manacles: [
    ["bind", pass],
    ["", fail],
  ],
  savage: once("offerTwoRolls"),
};
