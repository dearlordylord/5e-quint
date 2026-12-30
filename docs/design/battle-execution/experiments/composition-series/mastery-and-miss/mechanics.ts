import {
  applyDamage,
  ask,
  read,
  resolveAttack,
  roll,
  roundDown,
  update,
  yesNo,
} from "../../ordered-hit/core";
import type {
  Attack,
  Creature,
  Hit,
  Procedure,
  Rules,
} from "../../ordered-hit/core";

// Facts that the shared fixture Creature does not declare. Core keeps unknown
// keys when it copies a creature, so these rules need no Core edit.
export type Facts = Readonly<{
  concentration?: string;
  mark?: string;
  vex?: Readonly<Record<string, number>>;
  sappedUntil?: number;
  ward?: boolean;
  restrained?: boolean;
  bonusAction?: boolean;
  cleaveUsed?: boolean;
  savageAttackerUsed?: boolean;
}>;
export type Combatant = Creature & Facts;

function facts(id: string) {
  return read((world): Combatant => world.creatures[id]);
}

export function setFacts(
  id: string,
  change: Facts & Pick<Creature, "prone" | "slot" | "reaction">,
) {
  return update(id, (current) => {
    const next = { ...current, ...change };
    return next;
  });
}

export function concentration(holder: string): Rules {
  return {
    *damageTaken({ id, target, amount }) {
      if (target !== holder) return;
      if ((yield* facts(holder)).concentration === undefined) return;
      const dc = Math.max(10, roundDown(amount / 2));
      if (yield* yesNo(`${id} Concentration DC ${dc} fails?`)) {
        yield* setFacts(holder, { concentration: undefined });
      }
    },
  };
}

export function huntersMark(caster: string): Rules {
  return {
    *damage({ attack: { attacker, target } }) {
      if (attacker !== caster) return;
      const { concentration: spell, mark } = yield* facts(caster);
      if (spell !== "Hunter's Mark" || mark !== target) return;
      return {
        source: { name: "Hunter's Mark", dice: { count: 1, sides: 6 } },
      };
    },
  };
}

export function* attackWithGraze(
  attack: Attack,
  rules: readonly Rules[],
): Procedure<void> {
  const hit = yield* resolveAttack(attack, rules, () => true);
  if (hit) return;
  if (!(yield* yesNo(`${attack.id} Graze?`))) return;
  yield* applyDamage({
    id: `${attack.id} Graze`,
    source: attack.attacker,
    target: attack.target,
    amount: attack.flatDamage,
  });
}

export function cleave(second: string, rules: () => readonly Rules[]): Rules {
  return {
    *offer({ attack }) {
      if ((yield* facts(attack.attacker)).cleaveUsed) return;
      return {
        name: "Cleave",
        *resolve() {
          const attacker = yield* facts(attack.attacker);
          const other = yield* facts(second);
          // Ruling A190: an attacker at 0 Hit Points begins no other attack.
          if (attacker.hp === 0 || attacker.dead || other.dead) return;
          if (!(yield* yesNo(`${attack.id} Cleave?`))) return;
          yield* setFacts(attack.attacker, { cleaveUsed: true });
          yield* resolveAttack(
            {
              ...attack,
              id: `${attack.id} Cleave`,
              target: second,
              flatDamage: Math.min(0, attack.flatDamage),
            },
            rules(),
            () => undefined,
          );
        },
      };
    },
  };
}

export const ensnaringStrike: Rules = {
  *offer({ attack: { id, attacker, target } }) {
    const caster = yield* facts(attacker);
    if (!caster.bonusAction || !caster.slot) return;
    return {
      name: "Ensnaring Strike",
      *resolve() {
        const now = yield* facts(attacker);
        if (now.hp === 0 || !now.bonusAction || !now.slot) return;
        if (!(yield* yesNo(`${id} Ensnaring Strike?`))) return;
        // Casting a second Concentration spell ends the first one.
        yield* setFacts(attacker, {
          bonusAction: false,
          slot: false,
          concentration: "Ensnaring Strike",
        });
        if (yield* yesNo(`${id} Ensnaring Strike Strength DC 13 fails?`)) {
          yield* setFacts(target, { restrained: true });
        } else {
          yield* setFacts(attacker, { concentration: undefined });
        }
      },
    };
  },
};

export function topple(afterProne: (hit: Hit) => Procedure<void>): Rules {
  return {
    *offer(hit) {
      const { id, target } = hit.attack;
      return {
        name: "Topple",
        *resolve() {
          if ((yield* facts(target)).dead) return;
          if (!(yield* yesNo(`${id} Topple?`))) return;
          if (!(yield* yesNo(`${id} Topple Constitution DC 13 fails?`))) return;
          yield* setFacts(target, { prone: true });
          yield* afterProne(hit);
        },
      };
    },
  };
}

export function* readiedAttack(
  holder: string,
  prompt: string,
  attack: () => Procedure<void>,
): Procedure<void> {
  if (!(yield* facts(holder)).reaction) return;
  if (!(yield* yesNo(prompt))) return;
  yield* setFacts(holder, { reaction: false });
  yield* attack();
}

// Range is supplied as a fact: every attacker in these scenes is within 5 feet.
export const proneAdvantage: Rules = {
  rollSources:
    ({ target }) =>
    ({ creatures }) =>
      creatures[target].prone ? [{ source: "Prone", mode: "advantage" }] : [],
};

// Core offers a rule no step on a miss, so `offer` can spend the effect only on
// a hit. That is the most either rule can do through the present interface.
export function vex(owner: string, weapon: string): Rules {
  return {
    rollSources:
      ({ attacker, target }) =>
      ({ creatures, turn }) => {
        const { vex: effects = {} } = creatures[owner] as Combatant;
        return attacker === owner && turn <= (effects[target] ?? 0)
          ? [{ source: "Vex", mode: "advantage" }]
          : [];
      },
    *offer({ attack: { attacker, target } }) {
      if (attacker !== owner) return undefined;
      const { [target]: _spent, ...others } = (yield* facts(owner)).vex ?? {};
      yield* setFacts(owner, { vex: others });
      return undefined;
    },
    *damageTaken({ hit, target }) {
      if (
        hit?.attack.attacker !== owner ||
        hit.attack.baseDamage.name !== weapon
      )
        return;
      const now = yield* read(({ turn }) => turn);
      // These scenes alternate the owner's turn with one other turn.
      const { vex: others } = yield* facts(owner);
      yield* setFacts(owner, { vex: { ...others, [target]: now + 2 } });
    },
  };
}

export function sap(owner: string, weapon: string): Rules {
  return {
    rollSources:
      ({ attacker }) =>
      ({ creatures, turn }) => {
        const { sappedUntil } = creatures[attacker] as Combatant;
        return sappedUntil !== undefined && turn <= sappedUntil
          ? [{ source: "Sap", mode: "disadvantage" }]
          : [];
      },
    *offer({ attack: { attacker, target, baseDamage } }) {
      if ((yield* facts(attacker)).sappedUntil !== undefined) {
        yield* setFacts(attacker, { sappedUntil: undefined });
      }
      if (attacker === owner && baseDamage.name === weapon) {
        const now = yield* read(({ turn }) => turn);
        yield* setFacts(target, { sappedUntil: now + 1 });
      }
      return undefined;
    },
  };
}

export function* aimPastSanctuary(
  attack: Attack,
): Procedure<Attack | undefined> {
  if (!(yield* facts(attack.target)).ward) return attack;
  if (yield* yesNo(`${attack.id} Sanctuary Wisdom save succeeds?`))
    return attack;
  const target = yield* ask(
    `${attack.id} new target or lose the attack`,
    (answer): answer is string => typeof answer === "string",
  );
  return target === "lose" ? undefined : { ...attack, target };
}

export const sanctuaryEndsOnDamageDealt: Rules = {
  *damageTaken({ source }) {
    if ((yield* facts(source)).ward) yield* setFacts(source, { ward: false });
  },
};

export function push(caster: string, segmentsInGrowth: number): Rules {
  return {
    *offer({ attack: { id, target } }) {
      return {
        name: "Push",
        *resolve() {
          if (!(yield* yesNo(`${id} Push?`))) return;
          for (let segment = 1; segment <= segmentsInGrowth; segment += 1) {
            if ((yield* facts(caster)).concentration !== "Spike Growth") return;
            const occurrence = `${id} Push Spike Growth ${segment}`;
            const dice = yield* roll(occurrence, 2, 4);
            yield* applyDamage({
              id: occurrence,
              source: caster,
              target,
              amount: dice[0] + dice[1],
            });
          }
        },
      };
    },
  };
}

// The shared hellishRebuke fixture supplies a successful save. This one rolls
// it, so that Bane from the same caster can change the result.
export function rebukeWithSave(holder: string): Rules {
  return {
    *damageTaken({ id, source, target }) {
      if (target !== holder) return;
      const { hp, reaction, slot } = yield* facts(holder);
      if (hp === 0 || !reaction || !slot) return;
      if (!(yield* yesNo(`${id} Hellish Rebuke?`))) return;
      yield* setFacts(holder, { reaction: false, slot: false });
      const [d20] = yield* roll(`${id} Rebuke Dexterity save`, 1, 20);
      const baned = (yield* facts(holder)).concentration === "Bane";
      const [bane] = baned ? yield* roll(`${id} Bane d4`, 1, 4) : [0];
      const dice = yield* roll(`${id} Rebuke damage`, 2, 10);
      const full = dice[0] + dice[1];
      yield* applyDamage({
        id: `${id} Rebuke`,
        source: holder,
        target: source,
        amount: d20 + 2 - bane >= 13 ? roundDown(full / 2) : full,
      });
    },
  };
}

export function* sacredFlame(
  id: string,
  source: string,
  target: string,
): Procedure<void> {
  if (!(yield* yesNo(`${id} Dexterity DC 13 fails?`))) return;
  const [amount] = yield* roll(`${id} damage`, 1, 8);
  yield* applyDamage({ id, source, target, amount });
}

// Core lets a rule ask in the damage step but not roll the pool a second time.
export const savageAttacker: Rules = {
  *damage({ attack: { id, attacker } }) {
    if ((yield* facts(attacker)).savageAttackerUsed) return;
    if (yield* yesNo(`${id} Savage Attacker?`)) {
      yield* setFacts(attacker, { savageAttackerUsed: true });
    }
    return undefined;
  },
};
