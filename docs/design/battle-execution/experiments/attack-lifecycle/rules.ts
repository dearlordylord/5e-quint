// Rule texts for the scenes. None names Core, a save, a pause or another rule.
import {
  ask,
  markSneakAttackUsed,
  roll,
  roundDown,
  yesNo,
} from "../ordered-hit/core";
import {
  Change,
  dealDamage,
  fighter,
  read,
  resolveAttack,
  set,
} from "./attack";
import type {
  Attack,
  AttackRoll,
  DamageType,
  Procedure,
  Rules,
} from "./attack";
import type { Fighter } from "./expectations";

// ---- Rules that ordered-hit/rules.ts already expresses ----

export const shield: Rules = {
  contest:
    ({ hits, attack: { target } }) =>
    () =>
      hits
        ? {
            name: "Shield",
            may: target,
            cost: ["reaction", "slot"],
            *effect() {
              yield* set(target, ({ ac }) => ({ ac: ac + 5 }));
            },
          }
        : undefined,
};

export const recklessAttack: Rules = {
  modifier:
    ({ rollFacts }) =>
    () =>
      rollFacts?.strengthBased && rollFacts.recklessAttackUsed
        ? { name: "Reckless Attack", mode: "advantage" }
        : undefined,
};

export const brutalStrike: Rules = {
  modifier:
    ({ attacker, rollFacts }) =>
    ({ creatures }) => {
      const { brutalStrikeUsed }: Fighter = creatures[attacker];
      if (
        brutalStrikeUsed ||
        !rollFacts?.strengthBased ||
        !rollFacts.ownTurn ||
        !rollFacts.recklessAttackUsed ||
        !rollFacts.brutalStrikeAvailable
      )
        return;
      return {
        name: "Brutal Strike (Hamstring Blow)",
        may: attacker,
        spend: set(attacker, { brutalStrikeUsed: true }),
        insteadOfAdvantage:
          ({ attack: { target } }) =>
          () => ({
            name: "Brutal Strike",
            damage: {
              adds: { count: 1, sides: 10 },
              *then() {
                yield* set(target, { hamstringSpeedReduction: 15 });
              },
            },
          }),
      };
    },
};

function* proneOnFailedSave(
  hit: AttackRoll,
  save: string,
  afterFailedSave?: (hit: AttackRoll) => Procedure<void>,
): Procedure<void> {
  if (!(yield* yesNo(`${hit.attack.id} ${save} fails?`))) return;
  yield* set(hit.attack.target, { prone: true });
  if (afterFailedSave) yield* afterFailedSave(hit);
}

export function topple(
  dc: number,
  afterFailedSave?: (hit: AttackRoll) => Procedure<void>,
): Rules {
  return {
    hit: (hit) => () => ({
      name: "Topple",
      may: hit.attack.attacker,
      effect: () =>
        proneOnFailedSave(hit, `Topple Constitution DC ${dc}`, afterFailedSave),
    }),
  };
}

export function hellishRebuke(holder: string): Rules {
  return {
    damaged:
      ({ id, source, target }) =>
      () =>
        target === holder
          ? {
              name: "Hellish Rebuke",
              may: holder,
              cost: ["reaction", "slot"],
              *effect() {
                yield* ask(
                  `${id} Hellish Rebuke save succeeds`,
                  (answer): answer is true => answer === true,
                );
                const [first, second] = yield* roll(
                  `${id} Hellish Rebuke damage`,
                  2,
                  10,
                );
                yield* dealDamage({
                  id: `${id} Hellish Rebuke`,
                  source: holder,
                  target: source,
                  parts: [
                    { type: "Fire", amount: roundDown((first + second) / 2) },
                  ],
                });
              },
            }
          : undefined,
  };
}

function endAura(id: string, effectId: string) {
  return set(id, ({ aura }) => ({
    aura: aura?.id === effectId ? undefined : aura,
  }));
}

// Attached to a Fiend's melee attack, as in ordered-hit/rules.ts.
export const holyAura: Rules = {
  hit:
    ({ attack: { id, attacker, target } }) =>
    ({ creatures }) => {
      const dc = creatures[target].aura?.dc;
      if (dc === undefined) return;
      return {
        name: "Holy Aura",
        *effect() {
          if (yield* yesNo(`${id} Holy Aura Constitution DC ${dc} fails?`))
            yield* set(attacker, { blinded: true });
        },
      };
    },
  damaged:
    ({ id, target }) =>
    ({ creatures }) => {
      const aura = creatures[target].aura?.id;
      if (aura === undefined) return;
      return {
        name: "Concentration",
        *effect() {
          if (yield* yesNo(`${id} Concentration DC 10 at Advantage fails?`))
            yield* endAura(target, aura);
        },
      };
    },
};

export function sneakAttack(pool: symbol, count: number): Rules {
  return {
    hit:
      ({ attack: { attacker } }) =>
      ({ turn, sneakUsed }) =>
        turn === sneakUsed
          ? undefined
          : {
              name: "Sneak Attack",
              may: attacker,
              spend: new Change(
                (world) => ({ ...world, sneakUsed: world.turn }),
                markSneakAttackUsed,
              ),
              damage: { pool, adds: { count, sides: 6 } },
            },
  };
}

export function cunningStrikeTrip(
  pool: symbol,
  dc: number,
  afterFailedSave?: (hit: AttackRoll) => Procedure<void>,
): Rules {
  return {
    hit: (hit) => () => ({
      name: "Trip",
      may: hit.attack.attacker,
      damage: {
        forgoes: { pool, count: 1 },
        then: () =>
          proneOnFailedSave(hit, `Trip Dexterity DC ${dc}`, afterFailedSave),
      },
    }),
  };
}

export const firesBurn: Rules = {
  hit:
    ({ attack: { attacker } }) =>
    ({ creatures }) => {
      const uses = creatures[attacker].fireBurnUses ?? 0;
      if (uses <= 0) return;
      return {
        name: "Fire's Burn",
        may: attacker,
        spend: set(attacker, { fireBurnUses: uses - 1 }),
        damage: { type: "Fire", adds: { count: 1, sides: 10 } },
      };
    },
};

// ---- Rules of the mastery and miss scenes ----

export const graze: Rules = {
  miss:
    ({ attack: { id, attacker, target, flatDamage, baseDamage } }) =>
    () => ({
      name: "Graze",
      may: attacker,
      *effect() {
        yield* dealDamage({
          id: `${id} Graze`,
          source: attacker,
          target,
          parts: [{ type: baseDamage.type, amount: flatDamage }],
        });
      },
    }),
};

export const concentration: Rules = {
  damaged:
    ({ id, target, amount }) =>
    ({ creatures }) => {
      const { hp, concentration: spell }: Fighter = creatures[target];
      if (spell === undefined) return;
      if (hp === 0) return set(target, { concentration: undefined });
      const dc = Math.max(10, roundDown(amount / 2));
      return {
        name: "Concentration",
        *effect() {
          if ((yield* fighter(target)).concentration !== spell) return;
          if (yield* yesNo(`${id} Concentration DC ${dc} fails?`))
            yield* set(target, { concentration: undefined });
        },
      };
    },
};

export const huntersMark: Rules = {
  hit:
    ({ attack: { attacker, target } }) =>
    ({ creatures }) => {
      const { concentration: spell, mark }: Fighter = creatures[attacker];
      if (spell !== "Hunter's Mark" || mark !== target) return;
      return {
        name: "Hunter's Mark",
        damage: { type: "Force", adds: { count: 1, sides: 6 } },
      };
    },
};

export function cleave(second: string): Rules {
  return {
    hit:
      ({ attack }) =>
      ({ creatures }) => {
        const { cleaveUsed }: Fighter = creatures[attack.attacker];
        if (cleaveUsed) return;
        return {
          name: "Cleave",
          may: attack.attacker,
          spend: set(attack.attacker, { cleaveUsed: true }),
          attack: {
            ...attack,
            id: `${attack.id} Cleave`,
            target: second,
            flatDamage: Math.min(0, attack.flatDamage),
          },
        };
      },
  };
}

export const ensnaringStrike: Rules = {
  hit:
    ({ attack: { id, attacker, target } }) =>
    () => ({
      name: "Ensnaring Strike",
      may: attacker,
      cost: ["bonusAction", "slot"],
      *effect() {
        yield* set(attacker, { concentration: "Ensnaring Strike" });
        if (yield* yesNo(`${id} Ensnaring Strike Strength DC 13 fails?`))
          yield* set(target, { restrained: true });
        else yield* set(attacker, { concentration: undefined });
      },
    }),
};

// Range is supplied: every attacker in these scenes is within 5 feet.
export const proneAdvantage: Rules = {
  modifier:
    ({ target }) =>
    ({ creatures }) =>
      creatures[target].prone
        ? { name: "Prone", mode: "advantage" }
        : undefined,
};

// The weapon's half and the effect's half. The turns alternate in the scenes.
export const vexWeapon: Rules = {
  damaged:
    ({ source, target }) =>
    ({ turn }) =>
      set(source, ({ vex }) => ({ vex: { ...vex, [target]: turn + 2 } })),
};
export const vexed: Rules = {
  modifier:
    ({ attacker, target }) =>
    ({ creatures, turn }) => {
      const { vex }: Fighter = creatures[attacker];
      if (turn > (vex?.[target] ?? 0)) return;
      return {
        name: "Vex",
        mode: "advantage",
        spent: set(attacker, ({ vex: { [target]: _spent, ...left } = {} }) => ({
          vex: left,
        })),
      };
    },
};

export const sapWeapon: Rules = {
  hit:
    ({ attack: { target } }) =>
    ({ turn }) =>
      set(target, { sappedUntil: turn + 1 }),
};
export const sapped: Rules = {
  modifier:
    ({ attacker }) =>
    ({ creatures, turn }) => {
      const { sappedUntil }: Fighter = creatures[attacker];
      if (turn > (sappedUntil ?? 0)) return;
      return {
        name: "Sap",
        mode: "disadvantage",
        spent: set(attacker, { sappedUntil: undefined }),
      };
    },
};

const d4 = { count: 1, sides: 4 };
export function addedDie(name: string, holder: string): Rules {
  return {
    modifier:
      ({ attacker }) =>
      () =>
        attacker === holder ? { name, adds: d4 } : undefined,
  };
}
export function bane(holder: string): Rules {
  return {
    modifier:
      ({ attacker }) =>
      () =>
        attacker === holder ? { name: "Bane", subtracts: d4 } : undefined,
  };
}

export const heroicInspiration: Rules = {
  rolled:
    ({ roller }) =>
    ({ creatures }) => {
      const { inspiration }: Fighter = creatures[roller];
      if (!inspiration) return;
      return {
        name: "Heroic Inspiration",
        may: roller,
        spend: set(roller, { inspiration: false }),
      };
    },
};

export const bardicInspiration: Rules = {
  contest:
    ({ hits, attack: { id, attacker } }) =>
    ({ creatures }) => {
      const { bardicDie }: Fighter = creatures[attacker];
      if (hits || !bardicDie) return;
      return {
        name: "Bardic Inspiration",
        may: attacker,
        spend: set(attacker, { bardicDie: false }),
        *effect() {
          const [die] = yield* roll(`${id} Bardic Inspiration d6`, 1, 6);
          return die;
        },
      };
    },
};

export function cuttingWords(bard: string): Rules {
  return {
    contest:
      ({ hits, attack: { id } }) =>
      ({ creatures }) => {
        const { bardicDie }: Fighter = creatures[bard];
        if (!hits || !bardicDie) return;
        return {
          name: "Cutting Words",
          may: bard,
          cost: ["reaction"],
          spend: set(bard, { bardicDie: false }),
          *effect() {
            const [die] = yield* roll(`${id} Cutting Words d6`, 1, 6);
            return -die;
          },
        };
      },
  };
}

export const sanctuary: Rules = {
  did:
    ({ by }) =>
    ({ creatures }) => {
      const { ward }: Fighter = creatures[by];
      return ward ? set(by, { ward: false }) : undefined;
    },
};

export function* aimPastSanctuary(
  attack: Attack,
): Procedure<Attack | undefined> {
  if (!(yield* fighter(attack.target)).ward) return attack;
  if (yield* yesNo(`${attack.id} Sanctuary Wisdom save succeeds?`))
    return attack;
  const target = yield* ask(
    `${attack.id} new target or lose the attack`,
    (answer): answer is string => typeof answer === "string",
  );
  return target === "lose" ? undefined : { ...attack, target };
}

export function push(caster: string, segmentsInGrowth: number): Rules {
  return {
    hit:
      ({ attack: { id, attacker, target } }) =>
      () => ({
        name: "Push",
        may: attacker,
        *effect() {
          for (let segment = 1; segment <= segmentsInGrowth; segment += 1) {
            if ((yield* fighter(caster)).concentration !== "Spike Growth")
              return;
            const occurrence = `${id} Push Spike Growth ${segment}`;
            const [first, second] = yield* roll(occurrence, 2, 4);
            yield* dealDamage({
              id: occurrence,
              source: caster,
              target,
              parts: [{ amount: first + second }],
            });
          }
        },
      }),
  };
}

export function rebukeWithSave(holder: string): Rules {
  return {
    damaged:
      ({ id, source, target }) =>
      () =>
        target === holder
          ? {
              name: "Hellish Rebuke",
              may: holder,
              cost: ["reaction", "slot"],
              *effect() {
                const [d20] = yield* roll(`${id} Rebuke Dexterity save`, 1, 20);
                const baned = (yield* fighter(holder)).concentration === "Bane";
                const [less] = baned ? yield* roll(`${id} Bane d4`, 1, 4) : [0];
                const dice = yield* roll(`${id} Rebuke damage`, 2, 10);
                const full = dice[0] + dice[1];
                const saved = d20 + 2 - less >= 13;
                yield* dealDamage({
                  id: `${id} Rebuke`,
                  source: holder,
                  target: source,
                  parts: [
                    {
                      type: "Fire",
                      amount: saved ? roundDown(full / 2) : full,
                    },
                  ],
                });
              },
            }
          : undefined,
  };
}

export function* sacredFlame(
  id: string,
  source: string,
  target: string,
): Procedure<void> {
  if (!(yield* yesNo(`${id} Dexterity DC 13 fails?`))) return;
  const [amount] = yield* roll(`${id} damage`, 1, 8);
  yield* dealDamage({ id, source, target, parts: [{ amount }] });
}

export const savageAttacker: Rules = {
  hit:
    ({ attack: { attacker } }) =>
    ({ creatures }) => {
      const { savageAttackerUsed }: Fighter = creatures[attacker];
      if (savageAttackerUsed) return;
      return {
        name: "Savage Attacker",
        may: attacker,
        spend: set(attacker, { savageAttackerUsed: true }),
        damage: { rollsWeaponTwice: true },
      };
    },
};

export const greatWeaponFighting: Rules = {
  hit: () => () => ({
    name: "Great Weapon Fighting",
    damage: { treatsLowDiceAs: 3 },
  }),
};

export function resistance(
  holder: string,
  resists: "all" | readonly DamageType[],
): Rules {
  return {
    defense:
      ({ target }) =>
      () =>
        target === holder ? { resists } : undefined,
  };
}

export function wardingBond(caster: string, bonded: string): Rules {
  return {
    ...resistance(bonded, "all"),
    damaged:
      ({ id, source, target, amount }) =>
      () =>
        target === bonded
          ? {
              name: "Warding Bond",
              *effect() {
                yield* dealDamage({
                  id: `${id} Warding Bond`,
                  source,
                  target: caster,
                  parts: [{ amount }],
                });
              },
            }
          : undefined,
  };
}

const rayOfFrost = {
  name: "Ray of Frost",
  dice: { count: 1, sides: 8 },
  type: "Cold",
} as const;

export function* releaseReadied(
  holder: string,
  prompt: string,
  attack: Attack,
): Procedure<void> {
  const ready = yield* read(({ creatures }) => creatures[holder].reaction);
  if (!ready || !(yield* yesNo(prompt))) return;
  yield* set(holder, { reaction: false });
  yield* resolveAttack(attack);
}

export function rayAt(
  id: string,
  attacker: string,
  target: string,
  bonus: number,
): Attack {
  return {
    id,
    attacker,
    target,
    bonus,
    flatDamage: 0,
    baseDamage: rayOfFrost,
  };
}

// Readied for "when that creature takes damage".
export function readiedRayOnDamage(holder: string, trigger: string): Rules {
  return {
    damaged:
      ({ id, source, target }) =>
      () =>
        target === trigger
          ? {
              name: "readied Ray",
              may: holder,
              cost: ["reaction"],
              *effect() {
                yield* resolveAttack(rayAt(`${id} Ray`, holder, source, 5));
              },
            }
          : undefined,
  };
}
