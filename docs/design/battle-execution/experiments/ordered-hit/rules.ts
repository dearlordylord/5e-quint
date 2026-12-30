import {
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
import type { Hit, Procedure, Rules } from "./core";
import {
  fixtureObserverSight,
  type FixtureSightBySource,
} from "./fixture-observer-sight";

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

export const recklessAttack: Rules = {
  rollSources:
    ({ rollFacts }) =>
    () =>
      rollFacts?.strengthBased && rollFacts.recklessAttackUsed
        ? [{ source: "Reckless Attack", mode: "advantage" }]
        : [],
};

export const brutalStrike: Rules = {
  forgoAdvantage: {
    eligible:
      ({ rollFacts }) =>
      () =>
        rollFacts !== undefined &&
        rollFacts.strengthBased &&
        rollFacts.ownTurn &&
        rollFacts.recklessAttackUsed &&
        rollFacts.brutalStrikeAvailable,
    *choose({ id }) {
      if (
        !(yield* yesNo(
          `${id} forgo Advantage for Brutal Strike (Hamstring Blow)?`,
        ))
      ) {
        return { kind: "decline" };
      }
      return {
        kind: "forgoAdvantage",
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

export function* proneOnFailedSave(hit: Hit, save: string, holder: string) {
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

export function hellishRebuke(
  holder: string,
  sightBySource: FixtureSightBySource,
): Rules {
  return {
    *damageTaken({ id, source, target }) {
      if (target !== holder) return;
      const sourceSight = sightBySource[source];
      if (sourceSight === undefined) return;
      const distance = sourceSight.spatial?.distanceFeet;
      if (distance === undefined || distance > 60) return;
      // The damage source is the spell's target, and a target "can't be behind
      // Total Cover" (spells.md:228), even where the holder can see it.
      if (sourceSight.spatial?.cover === "total") return;
      const sight = yield* read(
        fixtureObserverSight(holder, source, sourceSight),
      );
      if (sight.tag !== "sees") return;
      const available = yield* read(
        ({ creatures }) =>
          !creatures[holder].dead &&
          creatures[holder].hp > 0 &&
          creatures[holder].reaction &&
          creatures[holder].slot,
      );
      if (available && (yield* yesNo(`${id} Hellish Rebuke?`))) {
        yield* update(holder, (creature) => ({
          ...creature,
          reaction: false,
          slot: false,
        }));
        yield* ask(
          `${id} Hellish Rebuke save succeeds`,
          (answer): answer is true => answer === true,
        );
        const [first, second] = yield* roll(
          `${id} Hellish Rebuke damage`,
          2,
          10,
        );
        yield* applyDamage({
          id: `${id} Hellish Rebuke`,
          source: holder,
          target: source,
          amount: roundDown((first + second) / 2),
        });
      }
    },
  };
}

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
  *damageTaken({ id, target }) {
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
