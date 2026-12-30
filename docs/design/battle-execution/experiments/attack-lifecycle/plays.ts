// How each expected scene is played with rules.ts. Questions, Hit Points and
// costs are not here: they come from the frozen sets and from expectations.ts.
import { resolveAttack, set } from "./attack";
import type { Attack, Procedure, Rules } from "./attack";
import type { expected } from "./expectations";
import {
  addedDie,
  aimPastSanctuary,
  bane,
  bardicInspiration,
  brutalStrike,
  cleave,
  concentration,
  cuttingWords,
  ensnaringStrike,
  graze,
  greatWeaponFighting,
  hellishRebuke,
  heroicInspiration,
  huntersMark,
  proneAdvantage,
  push,
  rayAt,
  readiedRayOnDamage,
  rebukeWithSave,
  recklessAttack,
  releaseReadied,
  resistance,
  sacredFlame,
  sanctuary,
  sapWeapon,
  sapped,
  savageAttacker,
  shield,
  topple,
  vexWeapon,
  vexed,
  wardingBond,
} from "./rules";

export type Play = Readonly<{
  /** Rules on the table. The attack brings its own. */
  rules: readonly Rules[];
  turns: readonly (() => Procedure<unknown>)[];
}>;

function weapon(
  id: string,
  name: string,
  count: number,
  sides: number,
  rules: readonly Rules[] = [],
  change: Partial<Attack> = {},
): Attack {
  return {
    id,
    attacker: "striker",
    target: "target",
    bonus: 5,
    flatDamage: 3,
    baseDamage: { name, dice: { count, sides }, type: "Slashing" },
    rules,
    ...change,
  };
}

const greatsword = (...rules: Rules[]) =>
  weapon("swing", "greatsword", 2, 6, rules);
const greataxe = (...rules: Rules[]) =>
  weapon("swing", "greataxe", 1, 12, rules);
const battleaxe = (...rules: Rules[]) =>
  weapon("swing", "battleaxe", 1, 8, rules);
const longsword = (...rules: Rules[]) =>
  weapon("swing", "longsword", 1, 8, rules);
const shortsword = weapon("swing", "shortsword", 1, 6, [vexWeapon]);
const nick = weapon("nick", "scimitar", 1, 6, [], { flatDamage: 0 });
const riposte = weapon("riposte", "longsword", 1, 8, [sapWeapon], {
  attacker: "target",
  target: "striker",
});
const lunge = { ...shortsword, id: "lunge" };

const one = (rules: readonly Rules[], attack: Attack): Play => ({
  rules,
  turns: [() => resolveAttack(attack)],
});

function* aimed(...attacks: Attack[]): Procedure<void> {
  for (const attack of attacks) {
    const chosen = yield* aimPastSanctuary(attack);
    if (chosen) yield* resolveAttack(chosen);
  }
}

const cleaving = greataxe(cleave("second"));
const rebuke = hellishRebuke("target");
const flame = (...rules: Rules[]): Play => ({
  rules,
  turns: [() => sacredFlame("flame", "striker", "target")],
});
const flameRules = [rebukeWithSave("target"), concentration];

const toppleThenRay = topple(13, () =>
  releaseReadied(
    "ally",
    "swing release readied Ray?",
    rayAt("swing Ray", "ally", "striker", 5),
  ),
);
const readiedGreatsword = weapon("readied", "greatsword", 2, 6, [graze], {
  attacker: "ally",
});
const toppleThenGreatsword = battleaxe(
  topple(13, () =>
    releaseReadied("ally", "swing release readied greatsword?", {
      ...readiedGreatsword,
    }),
  ),
);

function vexAndSap(rules: readonly Rules[], withVexTurn = true): Play {
  return {
    rules,
    turns: [
      ...(withVexTurn ? [() => resolveAttack(shortsword)] : []),
      () => resolveAttack(riposte),
      function* () {
        yield* resolveAttack(lunge);
        yield* resolveAttack({ ...nick, target: "second" });
      },
    ],
  };
}

const retarget = (rules: readonly Rules[]): Play => ({
  rules,
  turns: [
    () => resolveAttack(shortsword),
    function* () {
      yield* set("target", { ward: true });
    },
    () => aimed(lunge, nick),
  ],
});

const bless = addedDie("Bless", "striker");
const rage = resistance("target", ["Bludgeoning", "Slashing"]);

/** Set of mechanics, then case name, as in composition-series/mastery-and-miss. */
export const frozenPlays: Readonly<
  Record<string, Readonly<Record<string, Play>>>
> = {
  "attack+graze+rebuke+shield": {
    "Shield spends the Reaction that Rebuke needs": one(
      [shield, rebuke],
      greatsword(graze),
    ),
    "without Shield": one([rebuke], greatsword(graze)),
  },
  "attack+concentration+graze+rebuke": {
    "Rebuke registered before the save": one(
      [rebuke, concentration],
      greatsword(graze),
    ),
    "save registered before Rebuke": one(
      [concentration, rebuke],
      greatsword(graze),
    ),
    "without Rebuke": one([concentration], greatsword(graze)),
  },
  "bane+concentration+rebuke+sacredFlame": {
    "Rebuke registered before the save": flame(...flameRules),
    "save registered before Rebuke": flame(...flameRules.toReversed()),
    "Rebuke first, played to its own end": flame(...flameRules),
  },
  "attack+cleave+shield": {
    "Cleave always follows damage": one([shield], cleaving),
    "without Cleave": one([shield], greataxe()),
  },
  "attack+cleave+ensnaringStrike+huntersMark+shield": Object.fromEntries(
    [
      "Cleave rolls the mark, then Ensnaring Strike ends it",
      "Ensnaring Strike first removes the mark die",
      "an order with Cleave before damage is refused",
    ].map((name) => [
      name,
      one([shield, huntersMark, ensnaringStrike], cleaving),
    ]),
  ),
  "attack+cleave+ensnaringStrike+rebuke": {
    "a dropped attacker begins neither follow-up": one(
      [rebuke, ensnaringStrike],
      cleaving,
    ),
    "without Rebuke": one([ensnaringStrike], cleaving),
  },
  "attack+concentration+huntersMark+readyRay+topple": {
    "the hit keeps the die its roll earned": one(
      [huntersMark, concentration],
      battleaxe(toppleThenRay),
    ),
    "the Concentration save succeeds": one(
      [huntersMark, concentration],
      battleaxe(toppleThenRay),
    ),
  },
  "attack+graze+readyWeapon+shield+topple": {
    "a nested Shield leaves the outer hit standing": one(
      [shield, proneAdvantage],
      toppleThenGreatsword,
    ),
    "without Shield": one([proneAdvantage], toppleThenGreatsword),
  },
  "attack+nick+sap+vex": {
    "a miss spends Vex and Sap together": vexAndSap([vexed, sapped]),
    "a miss spends Sap": vexAndSap([vexed, sapped], false),
    "without Sap": vexAndSap([vexed]),
  },
  "attack+bane+bless+heroicInspiration": {
    "Inspiration rerolls Bless under Bane": {
      rules: [bless, bane("striker"), heroicInspiration],
      turns: [
        function* () {
          // The frozen world does not state that the striker has it.
          yield* set("striker", { inspiration: true });
          yield* resolveAttack(longsword());
        },
      ],
    },
    "Bless alone": one([bless], longsword()),
    "without any added die": one([], longsword()),
  },
  "attack+nick+sanctuary+shield": {
    "casting Shield ends the caster's own ward": {
      rules: [shield, sanctuary],
      turns: [() => aimed(shortsword, nick)],
    },
    "without Sanctuary": {
      rules: [shield, sanctuary],
      turns: [() => aimed(shortsword, nick)],
    },
  },
  "attack+nick+rebuke+sanctuary": {
    "dealing Rebuke damage ends the ward": {
      rules: [rebuke, sanctuary],
      turns: [() => aimed(shortsword, nick)],
    },
    "without the ward's ending rule": {
      rules: [rebuke],
      turns: [() => aimed(shortsword, nick)],
    },
  },
  "attack+huntersMark+nick+sanctuary+vex": {
    "riders stay with the warded creature": retarget([vexed, huntersMark]),
    "without Vex": retarget([huntersMark]),
  },
  "attack+concentration+push+spikeDamage": {
    "the first 5 feet end the second 5 feet's hazard": one(
      [concentration],
      weapon("swing", "warhammer", 1, 8, [push("target", 2)]),
    ),
    "without Concentration": one(
      [],
      weapon("swing", "warhammer", 1, 8, [push("target", 2)]),
    ),
  },
  "attack+greatWeaponFighting+huntersMark+savageAttacker": {
    "roll twice, use one, floor every die": one(
      [huntersMark],
      greatsword(savageAttacker, greatWeaponFighting),
    ),
    "Great Weapon Fighting alone": one([], greatsword(greatWeaponFighting)),
    "without either feat": one([huntersMark], greatsword()),
  },
  "attack+critical+graze+huntersMark+shield": {
    "Shield cannot turn a natural 20 into Graze": one(
      [shield, huntersMark],
      greatsword(graze),
    ),
    "a Critical Hit rolls the weapon dice twice": one([], greatsword(graze)),
    "a 19 that Shield does stop": one([shield, huntersMark], greatsword(graze)),
  },
  "attack+huntersMark+rageResistance": {
    "Rage halves 8 Slashing and leaves 5 Force": one(
      [huntersMark, rage],
      longsword(),
    ),
    "without Hunter's Mark": one([rage], longsword()),
    "without Rage": one([huntersMark], longsword()),
  },
};

const twoReactions = one(
  [rebuke, readiedRayOnDamage("ally", "target")],
  longsword(),
);
const twoContests = one([shield, cuttingWords("ally")], longsword());
const inspired = one([shield, bardicInspiration], longsword());
const reckless: Attack = {
  ...greataxe(cleave("second"), brutalStrike, recklessAttack),
  rollFacts: {
    strengthBased: true,
    ownTurn: true,
    recklessAttackUsed: true,
    brutalStrikeAvailable: true,
  },
};
const helped: Rules = {
  modifier: () => () => ({ name: "Help", mode: "advantage" }),
};

export const addedPlays: Readonly<Record<keyof typeof expected, Play>> = {
  "Shield makes a hit miss, and Bardic Inspiration makes it hit again":
    inspired,
  "the Bardic Inspiration die is one short of Shield": inspired,
  "Cutting Words first leaves no hit for Shield": twoContests,
  "Cutting Words falls short and Shield is still offered": twoContests,
  "Shield first leaves no hit for Cutting Words": twoContests,
  "the turn's creature puts Hellish Rebuke before a readied Ray": twoReactions,
  "the turn's creature puts the readied Ray before Hellish Rebuke":
    twoReactions,
  "Warding Bond before the target's own Concentration save": one(
    [concentration, wardingBond("ally", "target")],
    longsword(),
  ),
  "a natural 1 misses AC 5 and still Grazes": one([], greatsword(graze)),
  "Heroic Inspiration rerolls one of two d20s": one(
    [heroicInspiration],
    longsword(helped),
  ),
  "Heroic Inspiration rerolls a damage die": one(
    [heroicInspiration],
    longsword(),
  ),
  "two equal added dice are ordered by the turn's creature": one(
    [bless, addedDie("Second die", "striker")],
    longsword(),
  ),
  "Cleave does not inherit the Brutal Strike of the first roll": one(
    [],
    reckless,
  ),
  "a warded creature's missed attack roll ends its ward": one(
    [sanctuary],
    longsword(),
  ),
};
