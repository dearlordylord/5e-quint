// What I expect each decoded rule to play, written from the SRD and the JSON
// alone, before opening the Core, its runner or the frozen ten rules.
// `core` is what I expect this contract's JSON to do. `srd` is what the rules
// text wants, given only where the two differ.
export type Prediction = Readonly<{
  id: string;
  rules: readonly string[];
  setup: string;
  play: readonly string[];
  core: string;
  srd?: string;
  /** What I could not tell from the outside. */
  unsure?: string;
}>;

export const predictions: readonly Prediction[] = [
  {
    id: "fireball-one-concentrating-target",
    rules: ["fireball", "bless"],
    setup:
      "Wizard, save DC 15. Rogue 40 HP, Dex save +2, Con save +1, concentrates on Bless.",
    play: [
      "Wizard casts Fireball at the Rogue",
      "Dex save 10 + 2 = 12, fails",
      "8d6 = 28 Fire damage",
      "Concentration save, DC 14: 12 + 1 = 13, fails",
    ],
    core: "Rogue 12 HP. Bless is over.",
  },
  {
    id: "fireball-saved",
    rules: ["fireball"],
    setup: "As above, without Bless.",
    play: ["Dex save 13 + 2 = 15, succeeds", "8d6 = 29"],
    core: "Half of 29 rounded down is 14. Rogue 26 HP.",
  },
  {
    id: "fireball-two-castings",
    rules: ["fireball"],
    setup:
      "Rogue and Cleric both stand in the area. The only way to say it is to cast twice.",
    play: [
      "Cast at the Rogue, 8d6 = 28, failed save",
      "Cast at the Cleric, 8d6 = 20, failed save",
    ],
    core: "Rogue -28, Cleric -20. Two actions, two slots, two rolls.",
    srd: "One casting, one roll of 28 for both. Rogue -28, Cleric -28.",
  },
  {
    id: "counterspell-does-nothing",
    rules: ["counterspell", "fireball"],
    setup: "Sorcerer has Counterspell, 30 feet from the Wizard and sees them.",
    play: [
      "Wizard casts Fireball at the Rogue",
      "Sorcerer is asked and accepts",
      "Wizard's Con save fails",
      "Fireball goes on: Dex save fails, 8d6 = 28",
    ],
    core: "Sorcerer has paid a Reaction and a casting. Rogue 12 HP.",
    srd: "The spell dissipates. Rogue 40 HP. The Wizard keeps the slot and loses the action.",
    unsure:
      "Whether somebody who is neither the caster nor the target is asked at a proposed spell_cast. I expect so, because the pattern says `anyone`.",
  },
  {
    id: "counterspell-as-immunity",
    rules: ["wrong/counterspell_as_immunity", "fireball"],
    setup: "As above. A second Wizard casts Fireball later in the same round.",
    play: [
      "First Fireball: the Wizard's Con save fails",
      "Dex save fails, 8d6 = 28, nobody is hurt",
      "Second Wizard's Fireball: 8d6 = 28, still nobody is hurt",
    ],
    core: "Rogue 40 HP after both Fireballs. The first Wizard has lost the slot.",
    srd: "The first Fireball is stopped before the Dex save and its slot is kept. The second does 28.",
  },
  {
    id: "fire-shield-warm",
    rules: ["fire_shield"],
    setup: "Fighter 40 HP stands 5 feet from the Wizard, who has 40 HP.",
    play: [
      "Fighter hits with a longsword",
      "Fighter's turn, so the Fighter orders the weapon damage and the flames",
      "Weapon damage 9",
      "Flames 2d8 = 11",
    ],
    core: "Wizard 31 HP, Fighter 29 HP, whichever order.",
    unsure:
      "Whether the weapon's own damage is in the tie. README rule 4 calls all else a tie, so I expect the question.",
  },
  {
    id: "fire-shield-ranged",
    rules: ["fire_shield"],
    setup: "The same, but the Fighter shoots a bow from 5 feet away.",
    play: ["Weapon damage 6", "Flames 2d8 = 11"],
    core: "The Fighter burns: 29 HP.",
    srd: "Not a melee attack roll, so the Fighter keeps 40 HP.",
  },
  {
    id: "fire-shield-two-offers",
    rules: ["wrong/fire_shield_two_offers"],
    setup: "The Wizard casts it on themselves.",
    play: ["Accepts both offers", "Is hit once"],
    core: "Resistance to Cold and Fire, and the attacker burns twice.",
    srd: "Warm or chill, exactly one.",
  },
  {
    id: "bless-with-bane",
    rules: ["bless", "bane"],
    setup:
      "Fighter has Bless from the Cleric and Bane from the Warlock. +6 to hit, Wis save +1.",
    play: [
      "Attack roll 11 + 6 + 3 (Bless) - 2 (Bane) = 18 against AC 18: a hit",
      "Hold Person, DC 15: Wis save 13 + 1 + 4 (Bless) - 3 (Bane) = 15, succeeds",
    ],
    core: "The hit lands and the Fighter is not Paralyzed. Nobody is asked about the order of the two dice.",
  },
  {
    id: "sanctuary-only-ends",
    rules: ["sanctuary"],
    setup: "Cleric wards the Rogue. A Bandit attacks the Rogue.",
    play: ["Bandit hits without any save", "Rogue attacks and misses"],
    core: "The Rogue takes full damage. The ward ends with the Rogue's miss.",
    srd: "The Bandit makes a Wis save when targeting, before the attack roll.",
  },
  {
    id: "sanctuary-at-the-hit",
    rules: ["wrong/sanctuary_at_the_hit", "push"],
    setup: "As above, the Bandit's weapon has Push.",
    play: [
      "Attack roll hits",
      "Wis save fails",
      "Weapon damage is rolled and becomes 0",
      "Push still moves the Rogue 10 feet",
    ],
    core: "Rogue unhurt but pushed.",
    srd: "A failed save loses the attack or moves it to a new target. No roll, no Push.",
  },
  {
    id: "rebuke-kills-before-extra-attack",
    rules: ["hellish_rebuke"],
    setup: "Fighter 11 HP has two attacks. Warlock 40 HP.",
    play: [
      "First attack hits for 9",
      "Warlock accepts Hellish Rebuke",
      "Fighter's Dex save fails, 2d10 = 12",
      "The Fighter has 0 HP and is Unconscious",
    ],
    core: "The second attack never happens. Warlock 31 HP, Fighter 0 HP.",
    unsure:
      "Nothing in the contract mentions Extra Attack, or says who stops the second attack. It may be the table that simply does not ask for it.",
  },
  {
    id: "feather-fall-as-resistance",
    rules: ["wrong/feather_fall_as_resistance"],
    setup:
      "The Rogue is warded in advance and a Bandit hits with a club for 6.",
    play: ["Bludgeoning damage 6"],
    core: "The Rogue takes 3.",
    srd: "The Rogue takes 6. Feather Fall has nothing to do with a club.",
  },
  {
    id: "savage-as-extra-dice",
    rules: ["wrong/savage_attacker_as_extra_dice"],
    setup: "Fighter with a Greatsword, +4 damage, attacks twice in one turn.",
    play: ["Hit: 2d6 = 7, + 4, and 2d6 = 9 more", "Hit again: offered again"],
    core: "20 damage from the first hit, and the second hit is offered too.",
    srd: "7 or 9, + 4: at most 13. The second hit gets no offer.",
  },
];
