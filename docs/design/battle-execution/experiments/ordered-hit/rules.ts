import {
  apply,
  applyDamage,
  ask,
  endAura,
  read,
  resolveAttack,
  roll,
  roundDown,
  update,
  yesNo,
} from "./core";
import type { Attack, Hit, Procedure, Rules } from "./core";

export const shield: Rules = {
  *defend({ id, target }) {
    const canCast = yield* read(
      ({ creatures }) => creatures[target].reaction && creatures[target].slot,
    );
    if (canCast && (yield* yesNo(`${id} Shield?`))) {
      yield* update(target, (creature) => ({
        ...creature,
        ac: creature.ac + 5,
        reaction: false,
        slot: false,
      }));
    }
  },
};

export const brutalStrike: Rules = {
  // Fixture already has Reckless Attack Advantage and eligibility for the use.
  *beforeRoll(attack) {
    if (
      !(yield* yesNo(
        `${attack.id} forgo Advantage for Brutal Strike (Hamstring Blow)?`,
      ))
    ) {
      return { mode: "advantage" };
    }
    return {
      *damage(hit) {
        return {
          source: { name: "Brutal Strike", dice: { count: 1, sides: 10 } },
          *afterDamage() {
            yield* update(hit.attack.target, (creature) => ({
              ...creature,
              hamstringSpeedReduction: 15,
            }));
          },
        };
      },
    };
  },
};

function* readiedRay(hit: Hit, holder: string) {
  const available = yield* read(({ creatures }) => creatures[holder].reaction);
  if (
    available &&
    (yield* yesNo(`${hit.attack.id} readied Ray after failed save?`))
  ) {
    yield* update(holder, (creature) => ({ ...creature, reaction: false }));
    yield* resolveAttack(
      {
        id: `${hit.attack.id} Ray`,
        attacker: holder,
        target: hit.attack.attacker,
        bonus: 0,
        flatDamage: 0,
        baseDamage: { name: "Ray of Frost", dice: { count: 1, sides: 8 } },
      },
      [],
      () => undefined,
    );
  }
}

function* proneOnFailedSave(hit: Hit, save: string, holder: string) {
  if (yield* yesNo(`${hit.attack.id} ${save} fails?`)) {
    yield* update(hit.attack.target, (creature) => ({
      ...creature,
      prone: true,
    }));
    yield* readiedRay(hit, holder);
  }
}

export function topple(holder: string): Rules {
  return {
    *offer(hit) {
      return {
        name: "Topple",
        *resolve() {
          const { id, attacker, target } = hit.attack;
          const alive = yield* read(
            ({ creatures }) =>
              !creatures[target].dead && !creatures[attacker].dead,
          );
          if (alive && (yield* yesNo(`${id} Topple?`))) {
            yield* proneOnFailedSave(hit, "Topple Constitution DC 16", holder);
          }
        },
      };
    },
  };
}

export function sneakAttackWithTrip(holder: string): Rules {
  // This fixture supplies a qualifying ranged hit against a Medium target.
  return {
    *damage(hit) {
      const { id } = hit.attack;
      const available = yield* read((world) => world.turn !== world.sneakUsed);
      if (!available || !(yield* yesNo(`${id} Sneak Attack?`))) return;
      const trip = yield* yesNo(`${id} Trip?`);
      return {
        source: {
          name: "Sneak Attack",
          dice: { count: trip ? 2 : 3, sides: 6 },
        },
        *afterDamage() {
          yield* apply((world) => [
            { ...world, sneakUsed: world.turn },
            undefined,
          ]);
          if (trip)
            yield* proneOnFailedSave(hit, "Trip Dexterity DC 15", holder);
        },
      };
    },
  };
}

export const hellishRebuke: Rules = {
  *damageTaken({ attack: { id, attacker, target } }, loss) {
    if (loss === 0) return;
    const available = yield* read(
      ({ creatures }) =>
        !creatures[target].dead &&
        creatures[target].hp > 0 &&
        creatures[target].reaction &&
        creatures[target].slot,
    );
    // Sight and range are supplied true in the fixture. The save succeeds.
    if (available && (yield* yesNo(`${id} Hellish Rebuke?`))) {
      yield* update(target, (creature) => ({
        ...creature,
        reaction: false,
        slot: false,
      }));
      yield* ask(
        `${id} Hellish Rebuke save succeeds`,
        (answer): answer is true => answer === true,
      );
      const [first, second] = yield* roll(`${id} Hellish Rebuke damage`, 2, 10);
      yield* applyDamage({
        id: `${id} Hellish Rebuke`,
        source: target,
        target: attacker,
        amount: roundDown((first + second) / 2),
      });
    }
  },
};

export const holyAura: Rules = {
  *offer(hit) {
    // Attached only to a fixture with a Fiend's melee weapon hit.
    const { id, attacker, target } = hit.attack;
    const dc = yield* read(({ creatures }) => creatures[target].aura?.dc);
    if (dc === undefined) return;
    return {
      name: "Holy Aura",
      *resolve() {
        if (yield* yesNo(`${id} Holy Aura Constitution DC ${dc} fails?`)) {
          yield* update(attacker, (creature) => ({
            ...creature,
            blinded: true,
          }));
        }
      },
    };
  },
  *damageTaken({ attack: { id, target } }) {
    const auraId = yield* read(({ creatures }) => creatures[target].aura?.id);
    if (
      auraId &&
      (yield* yesNo(`${id} Concentration DC 10 at Advantage fails?`))
    ) {
      yield* endAura(target, auraId);
    }
  },
};

// Synthetic independent extension. The core dispatch does not know this name.
export const echoDie: Rules = {
  *damage() {
    return { source: { name: "Echo Die", dice: { count: 2, sides: 8 } } };
  },
};

export function* chooseOrbType(): Procedure<"fire" | "cold"> {
  return yield* ask(
    "Orb damage type",
    (answer): answer is "fire" | "cold" =>
      answer === "fire" || answer === "cold",
  );
}
