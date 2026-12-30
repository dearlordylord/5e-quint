// The change contract, met for the first time. Same conditions as attack-side.ts.
import {
  begin,
  damage,
  reaction,
  rollDamage,
  roundDown,
  saves,
  yesNo,
} from "../change-lifecycle/core";
import type {
  DamageType,
  Id,
  Place,
  Procedure,
  Rule,
  World,
} from "../change-lifecycle/core";

// spells.md:2470 "The warm shield grants you Resistance to Cold damage, and the
// chill shield grants you Resistance to Fire damage."; :2472 "whenever a creature
// within 5 feet of you hits you with a melee attack roll, the shield erupts with
// flame. The attacker takes 2d8 Fire damage from a warm shield or 2d8 Cold damage
// from a chill shield."
type Shield = Readonly<{ warm: boolean }>;
export const fireShieldWrong: Rule<Shield> = {
  label: "Fire Shield",
  gives: ({ facts }) => ({ resistance: [facts.warm ? "cold" : "fire"] }),
  after: {
    damage: ({ on, facts }, { source, label }) =>
      source === undefined
        ? undefined
        : function* () {
            const type = facts.warm ? "fire" : "cold";
            const amount = yield* rollDamage(
              on,
              `${label} Fire Shield`,
              `${label} Fire Shield damage`,
              { count: 2, sides: 8 },
            );
            yield* damage({
              label: `${label} Fire Shield`,
              source: on,
              target: source,
              dealt: { [type]: amount },
            });
          },
  },
};

// spells.md:3229 "when a Fiend or an Undead hits an affected creature with a melee
// attack roll, the attacker must succeed on a Constitution saving throw or have
// the Blinded condition until the end of its next turn."
export const blinded: Rule = { label: "Blinded" };
export const holyAuraWrong: Rule = {
  label: "Holy Aura",
  concentration: true,
  after: {
    damage: ({ on }, { source, label }) =>
      source === undefined
        ? undefined
        : function* () {
            if (yield* yesNo(`${label} Holy Aura save fails?`))
              yield* begin(blinded, {
                by: on,
                on: source,
                until: { edge: "end", turnOf: source },
              });
          },
  },
};

// spells.md:4709 "The spell ends if the warded creature makes an attack roll,
// casts a spell, or deals damage."
export const sanctuary: Rule = {
  label: "Sanctuary",
  ends: ({ on }, _now, happened) =>
    (happened?.kind === "cast" && happened.creature === on) ||
    (happened?.kind === "damage" &&
      happened.source === on &&
      happened.amount > 0),
};

// spells.md:5160 "whenever the Emanation enters a creature's space and whenever a
// creature enters the Emanation or ends its turn there, the creature must make a
// Wisdom saving throw. On a failed save, the creature takes 3d8 Radiant damage
// [...] On a successful save, the creature takes half as much damage. A creature
// makes this save only once per turn."
const feet = (a: Place, b: Place) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
function within(world: World, center: Id): readonly Id[] {
  const at = world.creatures[center].at;
  return Object.entries(world.creatures).flatMap(([id, creature]) =>
    id !== center && at && creature.at && feet(at, creature.at) <= 15
      ? [id]
      : [],
  );
}
function* guardiansStrike(by: Id, target: Id): Procedure<void> {
  const label = `${target} Spirit Guardians`;
  const saved = yield* saves(target, label, `${label} save`, {
    bonus: 2,
    dc: 13,
  });
  const amount = yield* rollDamage(by, label, `${label} damage`, {
    count: 3,
    sides: 8,
  });
  yield* damage({
    label,
    source: by,
    target,
    dealt: { radiant: saved ? roundDown(amount / 2) : amount },
  });
}
// What the rule must remember has no other home: who is inside, who has saved
// this turn. Facts are read-only, so each change becomes another rule object.
export function spiritGuardians(
  inside: readonly Id[],
  saved: readonly Id[] = [],
): Rule {
  return {
    label: "Spirit Guardians",
    concentration: true,
    watching: {
      turnStart: (self) => () => self.become(spiritGuardians(inside)),
      moved: (self, _moved, now) => {
        const present = within(now, self.on);
        const due = present.filter(
          (id) => !inside.includes(id) && !saved.includes(id),
        );
        return function* () {
          yield* self.become(spiritGuardians(present, [...saved, ...due]));
          for (const id of due) yield* guardiansStrike(self.by, id);
        };
      },
      turnEnd: (self, { creature }, now) =>
        within(now, self.on).includes(creature) && !saved.includes(creature)
          ? () => guardiansStrike(self.by, creature)
          : undefined,
    },
  };
}

// spells.md:1667 "The first time the target would drop to 0 Hit Points before the
// spell ends, the target instead drops to 1 Hit Point, and the spell ends."
export const deathWard: Rule = {
  label: "Death Ward",
  instead: (self) =>
    function* () {
      yield* self.end();
      return 1;
    },
};

// spells.md:4434 "For the duration, the willing creature you touch has Resistance
// to one damage type of your choice: Acid, Cold, Fire, Lightning, or Thunder."
type Energy = Extract<
  DamageType,
  "acid" | "cold" | "fire" | "lightning" | "thunder"
>;
export const protectionFromEnergy: Rule<Readonly<{ type: Energy }>> = {
  label: "Protection from Energy",
  concentration: true,
  gives: ({ facts }) => ({ resistance: [facts.type] }),
};

// spells.md:697 "Whenever a target that fails this save makes an attack roll or a
// saving throw before the spell ends, the target must subtract 1d4 from the attack
// roll or save."
export const bane: Rule = {
  label: "Bane",
  concentration: true,
  gives: { savingThrows: { count: 1, sides: 4 } },
};

// classes.md:7087, for the crossing scenes. "Hits you with an attack roll" cannot
// be asked, so any damage with a source will do.
export const uncannyDodgeWrong: Rule = {
  label: "Uncanny Dodge",
  reduces: (_self, { label, source, dealt }) =>
    source === undefined
      ? undefined
      : reaction(`${label}: Uncanny Dodge?`, function* () {
          const all = Object.values(dealt).reduce((a, b) => a + b, 0);
          return all - roundDown(all / 2);
        }),
};
