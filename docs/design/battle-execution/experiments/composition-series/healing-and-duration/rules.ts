import {
  applyDamage,
  heal,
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
  Procedure,
  Rules,
} from "../../ordered-hit/core";

// Each rule below is written as its own author would write it: through Core's
// public operations, knowing the general rules and its own text only.

export type Effect = Readonly<{
  incapacitated?: true;
  unconscious?: true;
  acBonus?: number;
}>;
// Core's Creature is a closed type. These fields survive only because `update`
// spreads what it receives, so reading them back needs the cast in `look`.
export type Own = Readonly<{
  tempHp?: number;
  deathFailures?: number;
  relentless?: boolean;
  cannotRegain?: boolean;
  concentration?: string;
  effects?: Readonly<Record<string, Effect>>;
}>;
export type Being = Creature & Own;

export const look = (id: string) =>
  read(({ creatures }) => creatures[id] as Being);
const patch = (id: string, change: (being: Being) => Own & Partial<Creature>) =>
  update(id, (creature) => {
    const {
      hp: _hp,
      maxHp: _maxHp,
      dead: _dead,
      ...next
    } = change(creature as Being);
    return { ...creature, ...next };
  });

export function isUnconscious({ hp, dead, effects }: Being) {
  return (
    !dead &&
    (hp === 0 || Object.values(effects ?? {}).some((e) => e.unconscious))
  );
}
function isIncapacitated(being: Being) {
  return (
    isUnconscious(being) ||
    Object.values(being.effects ?? {}).some((e) => e.incapacitated)
  );
}

function giveEffect(id: string, name: string, effect: Effect) {
  return patch(id, ({ ac, effects }) => ({
    ac: ac + (effect.acBonus ?? 0),
    effects: { ...effects, [name]: effect },
  }));
}
function* endEffect(id: string, name: string) {
  const { effects = {} } = yield* look(id);
  if (!(name in effects)) return;
  const { [name]: ended, ...rest } = effects;
  yield* patch(id, ({ ac }) => ({
    ac: ac - (ended.acBonus ?? 0),
    effects: rest,
  }));
}
function* endConcentration(id: string) {
  const { concentration: name } = yield* look(id);
  if (name === undefined) return;
  yield* patch(id, () => ({ concentration: undefined }));
  const ids = yield* read(({ creatures }) => Object.keys(creatures));
  for (const holder of ids) yield* endEffect(holder, name);
}

export const concentration: Rules = {
  *damageTaken({ id, target, amount }) {
    const being = yield* look(target);
    if (being.concentration === undefined) return;
    if (being.dead || isIncapacitated(being)) {
      yield* endConcentration(target);
      return;
    }
    const dc = Math.min(30, Math.max(10, roundDown(amount / 2)));
    if (yield* yesNo(`${id}: ${target} Concentration DC ${dc} fails?`))
      yield* endConcentration(target);
  },
};

function* failDeathSave(id: string, count: number) {
  const { deathFailures = 0 } = yield* look(id);
  const failures = Math.min(3, deathFailures + count);
  yield* patch(id, () => ({ deathFailures: failures }));
  if (failures === 3) {
    // "On your third failure, you die." No exported operation writes death.
    yield* update(id, (creature) => ({ ...creature, dead: true }) as never);
  }
}
// Regaining Hit Points resets the count, but healing notifies nobody. The
// author can only reset it on the next drop from above 0.
export function dying({ resets = true, fallsProne = true } = {}): Rules {
  return {
    *damageTaken({ target, hpLoss }) {
      const { hp, dead } = yield* look(target);
      if (hp > 0 || dead) return;
      if (hpLoss === 0) return yield* failDeathSave(target, 1);
      if (fallsProne) yield* patch(target, () => ({ prone: true }));
      if (resets) yield* patch(target, () => ({ deathFailures: 0 }));
    },
  };
}
export function* deathSave(id: string) {
  const [die] = yield* roll(`${id} Death Saving Throw`, 1, 20);
  if (die === 20) yield* heal(id, 1);
  else if (die < 10) yield* failDeathSave(id, die === 1 ? 2 : 1);
}

export function* gainTemporaryHitPoints(id: string, amount: number) {
  const { tempHp = 0 } = yield* look(id);
  if (
    tempHp > 0 &&
    !(yield* yesNo(
      `${id} replace ${tempHp} Temporary Hit Points with ${amount}?`,
    ))
  )
    return;
  yield* patch(id, () => ({ tempHp: amount }));
}
// Core offers no point before Hit Points are lost. The best an author can do
// is hand the loss back afterwards.
export const temporaryHitPointsByRefund: Rules = {
  *damageTaken({ target, hpLoss }) {
    const { tempHp = 0 } = yield* look(target);
    const absorbed = Math.min(tempHp, hpLoss);
    if (absorbed === 0) return;
    yield* patch(target, () => ({ tempHp: tempHp - absorbed }));
    yield* heal(target, absorbed);
  },
};
export function* castFalseLife(id: string) {
  const [first, second] = yield* roll("False Life", 2, 4);
  yield* gainTemporaryHitPoints(id, first + second + 4);
}
export function* heroismTurnStart(id: string) {
  const { effects = {} } = yield* look(id);
  if ("Heroism" in effects) yield* gainTemporaryHitPoints(id, 3);
}

export const relentlessEndurance: Rules = {
  *damageTaken({ id, target }) {
    const { hp, dead, relentless } = yield* look(target);
    if (!relentless || hp > 0 || dead) return;
    if (!(yield* yesNo(`${id}: ${target} Relentless Endurance?`))) return;
    yield* patch(target, () => ({ relentless: false }));
    yield* heal(target, 1);
  },
};
export const chillTouch: Rules = {
  *damageTaken({ target, hit }) {
    if (hit?.attack.id === "Chill Touch")
      yield* patch(target, () => ({ cannotRegain: true }));
  },
};

export function* healingWord(healer: string, target: string) {
  yield* patch(healer, () => ({ slot: false }));
  const [first, second] = yield* roll("Healing Word", 2, 4);
  yield* heal(target, first + second + 3);
}
export function readiedCure(
  healer: string,
  patient: string,
  trigger: "falls" | "is struck",
): Rules {
  return {
    *damageTaken({ id, target, hpLoss }) {
      if (target !== patient) return;
      const { hp } = yield* look(patient);
      if (trigger === "falls" && (hp > 0 || hpLoss === 0)) return;
      const { reaction } = yield* look(healer);
      if (!reaction || !(yield* yesNo(`${id}: readied Cure Wounds?`))) return;
      yield* patch(healer, () => ({ reaction: false }));
      const [first, second] = yield* roll("Cure Wounds", 2, 8);
      yield* heal(patient, first + second + 3);
    },
  };
}

// Save bonus +2 against DC 13. A saving throw has no Core procedure.
export const hellishRebuke: Rules = {
  *damageTaken({ id, source, target }) {
    if (target !== "warlock") return;
    const being = yield* look(target);
    if (being.dead || isIncapacitated(being)) return;
    if (!being.reaction || !being.slot) return;
    if (!(yield* yesNo(`${id}: Hellish Rebuke?`))) return;
    yield* patch(target, () => ({ reaction: false, slot: false }));
    const [save] = yield* roll(`${id}: Rebuke Dexterity save`, 1, 20);
    const [first, second] = yield* roll(`${id}: Rebuke damage`, 2, 10);
    const damage = first + second;
    yield* applyDamage({
      id: `${id} Rebuke`,
      source: target,
      target: source,
      amount: save + 2 >= 13 ? roundDown(damage / 2) : damage,
    });
  },
};
export function readiedShot(
  archer: string,
  watched: string,
  victim: string,
): Rules {
  return {
    *damageTaken({ id, target }) {
      if (target !== watched) return;
      const { reaction } = yield* look(archer);
      if (!reaction || !(yield* yesNo(`${id}: readied shot?`))) return;
      yield* patch(archer, () => ({ reaction: false }));
      yield* strike("shot", archer, victim, ["shortbow", 1, 6]);
    },
  };
}

export function wardingBond({ resistance = true } = {}): Rules {
  return {
    *damageTaken({ id, source, target, amount, hpLoss }) {
      const { hp, effects = {} } = yield* look(target);
      if (!("Warding Bond" in effects)) return;
      const taken = resistance ? roundDown(amount / 2) : amount;
      const before = hp + hpLoss;
      yield* heal(target, hpLoss - Math.min(before, taken));
      yield* applyDamage({
        id: `${id} shared`,
        source,
        target: "cleric",
        amount: taken,
      });
      if ((yield* look("cleric")).hp === 0)
        yield* endEffect(target, "Warding Bond");
    },
  };
}

export function* aid(id: string, amount: 5 | -5) {
  // Both maximum and current Hit Points move; the maximum bounds the current.
  yield* update(id, (creature) => {
    const { hp, maxHp } = creature as Being;
    const next = maxHp + amount;
    return {
      ...creature,
      maxHp: next,
      hp: Math.min(next, amount > 0 ? hp + amount : hp),
    } as never;
  });
}

export function* castShieldOfFaith(caster: string, target: string) {
  yield* endConcentration(caster);
  yield* patch(caster, () => ({ concentration: "Shield of Faith" }));
  yield* giveEffect(target, "Shield of Faith", { acBonus: 2 });
}
export function* castBless(caster: string, target: string) {
  yield* endConcentration(caster);
  yield* patch(caster, () => ({ concentration: "Bless" }));
  yield* giveEffect(target, "Bless", {});
}
export function* castBarkskin(target: string) {
  yield* patch(target, ({ ac }) => ({ ac: Math.max(ac, 17) }));
  yield* giveEffect(target, "Barkskin", {});
}

export const sleepEndsOnDamage: Rules = {
  *damageTaken({ target }) {
    yield* endEffect(target, "Sleep");
  },
};
export function* sleepSecondSave(id: string) {
  const { effects = {} } = yield* look(id);
  if (!("Sleep" in effects)) return;
  if (!(yield* yesNo(`${id} second Sleep save fails?`)))
    return yield* endEffect(id, "Sleep");
  yield* giveEffect(id, "Sleep", { unconscious: true });
  yield* patch(id, () => ({ prone: true }));
}
export function* holdPersonSave(id: string) {
  const { effects = {} } = yield* look(id);
  if (!("Hold Person" in effects)) return;
  if (!(yield* yesNo(`${id} Hold Person save fails?`)))
    yield* endEffect(id, "Hold Person");
}
export function* acidArrowTurnEnd(source: string, target: string) {
  const [first, second] = yield* roll("Acid Arrow at turn end", 2, 4);
  yield* applyDamage({ id: "acid", source, target, amount: first + second });
}
export function* burn(target: string) {
  const [amount] = yield* roll("Burning", 1, 4);
  yield* applyDamage({ id: "burn", source: "fire", target, amount });
}

// Core has no turn boundary. Independent authors' pieces then run in the order
// they were installed, as `damageTaken` responses do.
export function* inInstallationOrder(
  pieces: readonly (() => Procedure<void>)[],
) {
  for (const piece of pieces) yield* piece();
}

export function attackRolls(withinFiveFeet: boolean): Rules {
  return {
    rollSources:
      ({ target }) =>
      ({ creatures }) => {
        const being = creatures[target] as Being;
        return [
          ...(isUnconscious(being)
            ? [{ source: "Unconscious", mode: "advantage" } as const]
            : []),
          ...(being.prone
            ? [
                {
                  source: "Prone",
                  mode: withinFiveFeet ? "advantage" : "disadvantage",
                } as const,
              ]
            : []),
        ];
      },
  };
}
export function* strike(
  id: string,
  attacker: string,
  target: string,
  [name, count, sides]: readonly [string, number, number],
  rules: readonly Rules[] = [],
  flatDamage = 3,
) {
  const attack: Attack = {
    id,
    attacker,
    target,
    bonus: 7,
    flatDamage,
    baseDamage: { name, dice: { count, sides } },
  };
  yield* resolveAttack(attack, rules, () => undefined);
}
