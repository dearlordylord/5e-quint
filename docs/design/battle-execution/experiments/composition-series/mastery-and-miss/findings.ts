// Observed on the first run after the expectations were committed at b6eab5ca72.
// A case without an entry passed.
export const findings: Readonly<Record<string, string>> = {
  "attack+graze+rebuke+shield: without Shield":
    'turn 1, question 2: expected "swing Shield?", asked "swing damage greatsword"',
  "attack+concentration+graze+rebuke: Rebuke registered before the save":
    'turn 1, question 3: expected "swing Graze Concentration DC 10 fails?", asked "swing Graze Hellish Rebuke?"',
  "bane+concentration+rebuke+sacredFlame: Rebuke registered before the save":
    'turn 1, question 3: expected "flame Concentration DC 10 fails?", asked "flame Hellish Rebuke?"',
  "attack+cleave+shield: Cleave always follows damage":
    'turn 1, question 2: expected "swing damage greataxe", asked "swing damage first?"',
  "attack+cleave+ensnaringStrike+huntersMark+shield: an order with Cleave before damage is refused":
    'accepted the illegal answer, then asked "swing Cleave?"',
  "attack+cleave+ensnaringStrike+rebuke: without Rebuke":
    'turn 1, question 4: expected "swing Hellish Rebuke?", asked "swing Cleave?"',
  "attack+concentration+huntersMark+readyRay+topple: the hit keeps the die its roll earned":
    'turn 1, question 10: expected "swing damage Hunter\'s Mark", procedure ended',
  "attack+graze+readyWeapon+shield+topple: without Shield":
    'turn 1, question 7: expected "readied Shield?", asked "readied damage greatsword"',
  "attack+nick+sap+vex: a miss spends Vex and Sap together":
    'turn 3, question 2: expected "nick attack", asked "nick attack (disadvantage)"',
  "attack+nick+sap+vex: a miss spends Sap":
    'turn 2, question 2: expected "nick attack", asked "nick attack (disadvantage)"',
  "attack+bane+bless+heroicInspiration: Inspiration rerolls Bless under Bane":
    'turn 1, question 2: expected "swing Heroic Inspiration on the d20?", procedure ended',
  "attack+bane+bless+heroicInspiration: Bless alone":
    'turn 1, question 2: expected "swing Bless d4", procedure ended',
  "attack+nick+sanctuary+shield: casting Shield ends the caster's own ward":
    'turn 1, question 4: expected "nick attack", asked "nick Sanctuary Wisdom save succeeds?"',
  "attack+nick+rebuke+sanctuary: without the ward's ending rule":
    'turn 1, question 7: expected "nick attack", asked "nick Sanctuary Wisdom save succeeds?"',
  "attack+huntersMark+nick+sanctuary+vex: without Vex":
    'turn 3, question 6: expected "nick attack (advantage)", asked "nick attack"',
  "attack+concentration+push+spikeDamage: without Concentration":
    'turn 1, question 5: expected "swing Push Spike Growth 1 Concentration DC 10 fails?", asked "swing Push Spike Growth 2"',
  "attack+greatWeaponFighting+huntersMark+savageAttacker: roll twice, use one, floor every die":
    'turn 1, question 4: expected "swing damage greatsword again", asked "swing damage Hunter\'s Mark"',
  "attack+greatWeaponFighting+huntersMark+savageAttacker: Great Weapon Fighting alone":
    "target.hp: expected 13, got 16",
  "attack+critical+graze+huntersMark+shield: Shield cannot turn a natural 20 into Graze":
    'turn 1, question 3: expected "swing damage greatsword", asked "swing Graze?"',
  "attack+critical+graze+huntersMark+shield: a Critical Hit rolls the weapon dice twice":
    "turn 1, question 2: Invalid fixture answer: swing damage greatsword",
  "attack+huntersMark+rageResistance: Rage halves 8 Slashing and leaves 5 Force":
    "target.hp: expected 13, got 9",
  "attack+huntersMark+rageResistance: without Hunter's Mark":
    "target.hp: expected 18, got 14",
};
