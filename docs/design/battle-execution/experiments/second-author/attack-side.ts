// The attack contract, met for the first time. Each rule was written from the
// quoted text, attack.ts's types and three examples. log.md has the questions
// that left open. Names ending in "Wrong" compile and break their own text.
import { roll } from "../ordered-hit/core";
import { set } from "../attack-lifecycle/attack";
import type { Rules, World } from "../attack-lifecycle/attack";
import type { Fighter } from "../attack-lifecycle/expectations";

// Facts the fixture's Fighter lacks (log A5, A10).
type Marked = Fighter & Readonly<{ duplicates?: number; slowedFeet?: number }>;
const marked = ({ creatures }: World, id: string): Marked => creatures[id];
const mark = (id: string, facts: Partial<Marked>) =>
  set(id, (now) => {
    const next: Marked = { hp: 0, maxHp: 0, ...now, ...facts };
    const { hp: _hp, maxHp: _maxHp, ...effects } = next;
    return effects;
  });

// classes.md:7087 "When an attacker that you can see hits you with an attack
// roll, you can take a Reaction to halve the attack's damage against you (round
// down)."
export function uncannyDodgeWrong(rogue: string): Rules {
  let halved: string | undefined;
  return {
    hit:
      ({ attack: { id, target } }) =>
      () =>
        target === rogue
          ? {
              name: "Uncanny Dodge",
              may: rogue,
              cost: ["reaction"],
              *effect() {
                halved = id;
              },
            }
          : undefined,
    defense:
      ({ target }) =>
      () =>
        target === rogue && halved !== undefined
          ? { resists: "all" }
          : undefined,
  };
}

// equipment.md:108 "If you hit a creature with this weapon and deal damage to
// it, you can reduce its Speed by 10 feet until the start of your next turn."
export const slow: Rules = {
  damaged:
    ({ hit, target, amount }) =>
    () =>
      hit && amount > 0
        ? {
            name: "Slow",
            may: hit.attack.attacker,
            *effect() {
              yield* mark(target, { slowedFeet: 10 });
            },
          }
        : undefined,
};

// monsters-A-Z.md:15147 "Trigger: An attack roll hits the wearer of the
// guardian's amulet while the wearer is within 5 feet of the guardian. Response:
// The wearer gains a +5 bonus to AC, including against the triggering attack and
// possibly causing it to miss, until the start of the guardian's next turn."
export function guardianProtection(guardian: string, wearer: string): Rules {
  return {
    contest:
      ({ hits, attack: { target } }) =>
      () =>
        hits && target === wearer
          ? {
              name: "Protection",
              may: guardian,
              cost: ["reaction"],
              *effect() {
                yield* set(wearer, ({ ac }) => ({ ac: ac + 5 }));
              },
            }
          : undefined,
  };
}

// spells.md:1877 "Bonus Action, which you take immediately after hitting a target
// with a Melee weapon or an Unarmed Strike"; :1882 "The target takes an extra 2d8
// Radiant damage from the attack."
export function divineSmite(paladin: string): Rules {
  return {
    hit:
      ({ attack: { attacker } }) =>
      () =>
        attacker === paladin
          ? {
              name: "Divine Smite",
              may: paladin,
              cost: ["bonusAction", "slot"],
              damage: { adds: { count: 2, sides: 8 } },
            }
          : undefined,
  };
}

// classes.md:858 "Once within the next hour when the creature fails a D20 Test,
// the creature can roll the Bardic Inspiration die and add the number rolled to
// the d20, potentially turning the failure into a success. A Bardic Inspiration
// die is expended when it's rolled."
export const bardicInspiration: Rules = {
  contest:
    ({ hits, attack: { id, attacker } }) =>
    (world) =>
      !hits && marked(world, attacker).bardicDie
        ? {
            name: "Bardic Inspiration",
            may: attacker,
            spend: set(attacker, { bardicDie: false }),
            *effect() {
              const [die] = yield* roll(`${id} Bardic Inspiration`, 1, 6);
              return die;
            },
          }
        : undefined,
};

// spells.md:865 "For the duration, any creature has Disadvantage on attack rolls
// against you."
export const blur: Rules = {
  modifier:
    ({ target }) =>
    (world) =>
      marked(world, target).concentration === "Blur"
        ? { name: "Blur", mode: "disadvantage" }
        : undefined,
};

// spells.md:3915 "Each time a creature hits you with an attack roll during the
// spell's duration, roll a d6 for each of your remaining duplicates. If any of the
// d6s rolls a 3 or higher, one of the duplicates is hit instead of you, and the
// duplicate is destroyed."
export const mirrorImageWrong: Rules = {
  contest:
    ({ hits, attack: { id, target } }) =>
    (world) => {
      const { duplicates = 0 } = marked(world, target);
      if (!hits || duplicates === 0) return;
      return {
        name: "Mirror Image",
        *effect() {
          const dice = yield* roll(`${id} Mirror Image`, duplicates, 6);
          if (dice.every((die) => die < 3)) return;
          yield* mark(target, { duplicates: duplicates - 1 });
          return -100;
        },
      };
    },
};

// monsters-A-Z.md:1091 "Trigger: The bandit is hit by a melee attack roll while
// holding a weapon. Response: The bandit adds 2 to its AC against that attack,
// possibly causing it to miss."
export function parry(bandit: string): Rules {
  return {
    contest:
      ({ hits, attack: { target } }) =>
      () =>
        hits && target === bandit
          ? {
              name: "Parry",
              may: bandit,
              cost: ["reaction"],
              *effect() {
                return -2;
              },
            }
          : undefined,
  };
}
