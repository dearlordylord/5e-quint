import fs from 'node:fs';

const setups = {
  "9": {
    "about": "seed 9",
    "leanDeclines": [
      69059,
      128340,
      128341,
      70540,
      72940,
      73359,
      76340,
      80740,
      84740,
      122340,
      122341,
      123140,
      123141,
      86040,
      87440,
      92940,
      93640,
      96740
    ],
    "roster": [
      {
        "id": "ranger",
        "sheet": "caster-ranger",
        "with": {
          "content": true,
          "class": "ranger",
          "level": 5,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "str",
            "dex"
          ],
          "ac": 12,
          "uses": {},
          "speed": 30,
          "maxHp": 44,
          "features": [
            "extra-attack",
            "hunters-prey/horde-breaker"
          ],
          "spells": [
            "pass-without-trace",
            "entangle",
            "protection-from-poison",
            "longstrider"
          ],
          "cantrips": [],
          "slots": [
            4,
            2
          ],
          "subclass": "ranger_hunter",
          "answers": [],
          "huntersPrey": "nearbyDifferentTargetSameWeaponAttack",
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "ring-of-protection"
          ]
        },
        "init": 25,
        "team": "party"
      },
      {
        "id": "wizard",
        "sheet": "caster-wizard",
        "with": {
          "content": true,
          "class": "wizard",
          "level": 3,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "int",
            "wis"
          ],
          "ac": 12,
          "uses": {},
          "speed": 30,
          "maxHp": 20,
          "features": [
            "potent-cantrip"
          ],
          "spells": [
            "fireball",
            "shield",
            "enhance-ability",
            "enlarge-reduce",
            "mage-armor",
            "ice-knife",
            "dragons-breath"
          ],
          "cantrips": [
            "fire-bolt",
            "acid-splash",
            "true-strike",
            "ray-of-frost"
          ],
          "slots": [
            4,
            2
          ],
          "subclass": "wizard_evoker",
          "answers": [],
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "bracers-of-defense"
          ]
        },
        "init": 10,
        "team": "party"
      },
      {
        "id": "hillgiant",
        "sheet": "srd-hill-giant",
        "init": 15,
        "team": "foes",
        "tempHp": 5
      },
      {
        "id": "rangerb",
        "sheet": "ranger1",
        "init": 20,
        "team": "party"
      }
    ]
  },
  "89": {
    "about": "seed 89",
    "leanDeclines": [
      69059,
      128340,
      128341,
      70540,
      72940,
      73359,
      76340,
      80740,
      84740,
      122340,
      122341,
      123140,
      123141,
      86040,
      87440,
      92940,
      93640,
      96740
    ],
    "roster": [
      {
        "id": "warlock",
        "sheet": "caster-warlock",
        "with": {
          "content": true,
          "class": "warlock",
          "level": 15,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "wis",
            "cha"
          ],
          "ac": 12,
          "uses": {},
          "speed": 30,
          "maxHp": 108,
          "features": [
            "fiendish-resilience/cold",
            "dark-ones-blessing",
            "dark-ones-own-luck"
          ],
          "spells": [
            "enthrall",
            "hypnotic-pattern",
            "bane",
            "banishment",
            "blight"
          ],
          "cantrips": [
            "chill-touch",
            "true-strike"
          ],
          "slots": [
            0,
            0,
            0,
            0,
            3
          ],
          "subclass": "warlock_fiend_patron",
          "answers": [
            "dark-ones-own-luck"
          ],
          "resilience": "cold",
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "headband-of-intellect"
          ]
        },
        "init": 20,
        "team": "party"
      },
      {
        "id": "warlockb",
        "sheet": "caster-warlock",
        "with": {
          "content": true,
          "class": "warlock",
          "level": 9,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "wis",
            "cha"
          ],
          "ac": 12,
          "uses": {
            "wand-of-fear": 7
          },
          "speed": 30,
          "maxHp": 66,
          "features": [
            "dark-ones-own-luck",
            "dark-ones-blessing"
          ],
          "spells": [
            "bane",
            "hold-person",
            "expeditious-retreat",
            "invisibility",
            "hold-monster"
          ],
          "cantrips": [
            "true-strike",
            "chill-touch"
          ],
          "slots": [
            0,
            0,
            0,
            0,
            2
          ],
          "subclass": "warlock_fiend_patron",
          "answers": [
            "dark-ones-own-luck"
          ],
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "wand-of-fear"
          ]
        },
        "init": 10,
        "team": "party"
      },
      {
        "id": "centaurtrooper",
        "sheet": "srd-centaur-trooper",
        "init": 15,
        "team": "foes"
      },
      {
        "id": "ranger",
        "sheet": "caster-ranger",
        "with": {
          "content": true,
          "class": "ranger",
          "level": 7,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "str",
            "dex"
          ],
          "ac": 12,
          "uses": {},
          "speed": 30,
          "maxHp": 60,
          "features": [
            "extra-attack",
            "roving",
            "hunters-prey/horde-breaker",
            "favored-enemy",
            "defensive-tactics/escape-the-horde"
          ],
          "spells": [
            "entangle",
            "hunters-mark",
            "magic-weapon",
            "fog-cloud",
            "lesser-restoration"
          ],
          "cantrips": [],
          "slots": [
            4,
            3
          ],
          "subclass": "ranger_hunter",
          "answers": [],
          "huntersPrey": "nearbyDifferentTargetSameWeaponAttack",
          "defense": {
            "kind": "attackRollDefense",
            "selection": "opportunityAttackDisadvantage"
          },
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "stone-of-good-luck-luckstone"
          ]
        },
        "init": 25,
        "team": "foes",
        "hp": 30
      }
    ]
  },
  "3755": {
    "about": "seed 3755",
    "leanDeclines": [
      69059,
      128340,
      128341,
      70540,
      72940,
      73359,
      76340,
      80740,
      84740,
      122340,
      122341,
      123140,
      123141,
      86040,
      87440,
      92940,
      93640,
      96740
    ],
    "roster": [
      {
        "id": "ranger",
        "sheet": "caster-ranger",
        "with": {
          "content": true,
          "class": "ranger",
          "level": 11,
          "abilities": [
            10,
            14,
            14,
            16,
            16,
            16
          ],
          "saves": [
            "str",
            "dex"
          ],
          "ac": 12,
          "uses": {},
          "speed": 30,
          "maxHp": 92,
          "features": [
            "extra-attack",
            "roving",
            "hunters-prey/horde-breaker",
            "defensive-tactics/escape-the-horde"
          ],
          "spells": [
            "enhance-ability",
            "fog-cloud",
            "jump",
            "barkskin",
            "gust-of-wind"
          ],
          "cantrips": [],
          "slots": [
            4,
            3,
            3
          ],
          "subclass": "ranger_hunter",
          "answers": [],
          "huntersPrey": "nearbyDifferentTargetSameWeaponAttack",
          "defense": {
            "kind": "attackRollDefense",
            "selection": "opportunityAttackDisadvantage"
          },
          "weaponUse": "dex",
          "without": [
            "stunning-strike",
            "divine-smite",
            "deflect-attacks",
            "uncanny-dodge",
            "hellish-rebuke",
            "cutting-words",
            "cutting-words.damage",
            "sneak-attack"
          ],
          "items": [
            "bracers-of-defense"
          ]
        },
        "init": 25,
        "team": "party"
      },
      {
        "id": "warlock",
        "sheet": "warlock1",
        "init": 20,
        "team": "foes"
      },
      {
        "id": "adultgreendragon",
        "sheet": "srd-adult-green-dragon",
        "init": 15,
        "team": "foes"
      }
    ]
  }
};
export const setup = seed => structuredClone(setups[String(seed)]);
export function scenarios() {
  const hit = ['attack hillgiant', 'd20 20', 'dice 3 4'];
  const miss = ['jump/3 ranger', 'attack adultgreendragon', 'd20 12'];
  return [
    {name:'hit-decline', seed:9, inputs:[...hit, 'decline hunters-prey.horde']},
    {name:'hit-use', seed:9, inputs:[...hit, 'hunters-prey.horde @wizard:near-horde-breaker', 'd20 12', 'decline shield', 'dice 1']},
    {name:'miss-decline', seed:3755, inputs:[...miss, 'decline hunters-prey.horde']},
    {name:'miss-use', seed:3755, inputs:[...miss, 'hunters-prey.horde @warlock:near-horde-breaker', 'd20 12', ['dice 1', '?decline hellish-rebuke']]},
    {name:'seed9-remaining', seed:9, inputs:[[...hit, 'decline hunters-prey.horde'], 'move',
      ['attack-again hillgiant', 'd20 8', 'dice 4', 'decline hunters-prey.horde']]},
    {name:'seed89-damage', seed:89, inputs:['hunters-mark/2 warlock', 'leave-reach warlockb', 'opportunity-attack', 'd20 16 5',
      ['attack warlockb', 'd20 7', 'dice 4', 'hunters-prey.horde @warlock:near-horde-breaker', 'd20 20', 'dice 3 4 6 2']]},
    {name:'seed3755-completed', seed:3755, inputs:['jump/3 ranger',
      ['attack adultgreendragon', 'd20 12', 'hunters-prey.horde @warlock:near-horde-breaker', 'd20 12', 'dice 1', '?decline hellish-rebuke']]},
  ].map(x => ({...x, testCase:{...setup(x.seed), inputs:x.inputs}}));
}
export const negatives = ['hunters-prey', 'decline hunters-prey', 'divine-smite',
 'hunters-prey.horde/not-an-option', 'wizard:hunters-prey.horde',
 'hunters-prey.horde', 'hunters-prey.horde @hillgiant:near-horde-breaker'];

export function additionalControls() {
  const slayer = JSON.parse(fs.readFileSync(new URL('../../cases/port-colossus-slayer.json', import.meta.url)));
  delete slayer.known;
  const miss = scenarios().find(s => s.name === 'seed3755-completed').testCase;
  return [
    {name:'absent-offer', index:0, inputs:['hunters-prey.horde @wizard:near-horde-breaker',
      'attack hillgiant', 'd20 20', 'dice 3 4', 'decline hunters-prey.horde'], base:setup(9)},
    {name:'reuse', index:2, inputs:[...miss.inputs, 'hunters-prey.horde @warlock:near-horde-breaker',
      'attack-again adultgreendragon', 'd20 12'], base:miss},
    ...['hunters-prey.horde @ranger:near-horde-breaker', 'decline hunters-prey.horde'].map(invalid => ({
      name:'slayer-offered-' + invalid.split(' ')[0], index:5, inputs:[...slayer.inputs.slice(0,5),
        invalid, 'hunters-prey', 'dice 1 5'], base:slayer,
    })),
  ].map(({base,inputs,...rest}) => ({...rest,testCase:{...base,inputs}}));
}
