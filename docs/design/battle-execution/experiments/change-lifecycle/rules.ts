// Each rule as its own author would write it, knowing the rule's text and the
// types in core.ts. No rule names another one.
import {
  cast,
  damage,
  fallProne,
  gainTemporaryHitPoints,
  isIncapacitated,
  named,
  reaction,
  regain,
  roll,
  rollDamage,
  roundDown,
  saves,
  spend,
  yesNo,
} from "./core";
import type { Happened, Id, Place, Procedure, Rule, World } from "./core";

// ---- Traits ----------------------------------------------------------------

// character-origins.md:323
export const relentlessEndurance: Rule = {
  label: "Relentless Endurance",
  instead: (self, { label, killsOutright }) =>
    killsOutright
      ? undefined
      : function* () {
          if (!(yield* yesNo(`${label}: ${self.on} Relentless Endurance?`)))
            return undefined;
          yield* self.end();
          return 1;
        },
};
// character-origins.md, "Stone's Endurance", and A201
export const stonesEndurance: Rule<{ constitution: number }> = {
  label: "Stone's Endurance",
  reduces: ({ facts }, { label }) =>
    reaction(`${label}: Stone's Endurance?`, function* () {
      const [die] = yield* roll(`${label}: Stone's Endurance`, {
        count: 1,
        sides: 12,
      });
      return die + facts.constitution;
    }),
};
// spells.md, "Hellish Rebuke". The fixture's save is +2 against DC 13.
export const hellishRebuke: Rule = {
  label: "Hellish Rebuke",
  after: {
    damage({ on }, { label, source }, now) {
      if (source === undefined || !now.creatures[on].slot) return undefined;
      return reaction(`${label}: Hellish Rebuke?`, function* () {
        yield* spend(on, "slot");
        const saved = yield* saves(
          source,
          label,
          `${label}: Rebuke Dexterity save`,
          { bonus: 2, dc: 13 },
        );
        const fire = yield* rollDamage(on, label, `${label}: Rebuke damage`, {
          count: 2,
          sides: 10,
        });
        yield* damage({
          label: `${label} Rebuke`,
          source: on,
          target: source,
          dealt: { fire: saved ? roundDown(fire / 2) : fire },
        });
      });
    },
  },
};
export const defenses = (gives: Exclude<Rule["gives"], undefined>): Rule => ({
  label: "Defenses",
  gives,
});

// ---- Spells and what they leave --------------------------------------------

// spells.md:964
export const chillTouch: Rule = {
  label: "Chill Touch",
  gives: { regain: "prevented" },
};
// spells.md:3216
export const holdPerson: Rule = {
  label: "Hold Person",
  concentration: true,
  gives: { condition: "incapacitated" },
  after: {
    turnEnd: (self) =>
      named("Hold Person save", function* () {
        if (!(yield* yesNo(`${self.on} Hold Person save fails?`)))
          yield* self.end();
      }),
  },
};
// spells.md:5020
const endsOnDamage = ({ on }: { on: Id }, _now: World, happened?: Happened) =>
  happened?.kind === "damage" && happened.creature === on;
const asleep: Rule = {
  label: "Sleep",
  gives: { condition: "unconscious" },
  ends: endsOnDamage,
};
export const sleep: Rule = {
  label: "Sleep",
  gives: { condition: "incapacitated" },
  ends: endsOnDamage,
  after: {
    turnEnd: (self) =>
      named("Sleep save", function* () {
        if (yield* yesNo(`${self.on} second Sleep save fails?`))
          yield* self.become(asleep);
        else yield* self.end();
      }),
  },
};
// spells.md:271
export const acidArrow: Rule = {
  label: "Acid Arrow",
  after: {
    turnEnd: (self) =>
      function* () {
        yield* self.end();
        const acid = yield* rollDamage(
          self.by,
          "acid",
          "Acid Arrow at turn end",
          { count: 2, sides: 4 },
        );
        yield* damage({
          label: "acid",
          source: self.by,
          target: self.on,
          dealt: { acid },
        });
      },
  },
};
// spells.md:3160
export const heroism: Rule<{ modifier: number }> = {
  label: "Heroism",
  concentration: true,
  after: {
    turnStart:
      ({ on, facts }) =>
      () =>
        gainTemporaryHitPoints(on, facts.modifier),
  },
};
// spells.md:5880
export const wardingBond: Rule = {
  label: "Warding Bond",
  gives: { resistance: "all", armorClass: { bonus: 1 } },
  ends: ({ by }, { creatures }) => creatures[by].hp === 0,
  after: {
    damage: ({ by }, { label, source, taken }) =>
      function* () {
        yield* damage({
          label: `${label} shared`,
          ...(source !== undefined && { source }),
          target: by,
          dealt: taken,
        });
      },
  },
};
export const bless: Rule = { label: "Bless", concentration: true };
export const bane: Rule = {
  label: "Bane",
  concentration: true,
  gives: { savingThrows: { count: 1, sides: 4 } },
};
export const rayOfEnfeeblement: Rule = {
  label: "Ray of Enfeeblement",
  concentration: true,
  gives: { damageRolls: { count: 1, sides: 8 } },
};
export const shieldOfFaith: Rule = {
  label: "Shield of Faith",
  concentration: true,
  gives: { armorClass: { bonus: 2 } },
};
export const barkskin: Rule = {
  label: "Barkskin",
  gives: { armorClass: { atLeast: 17 } },
};
export const shield: Rule = {
  label: "Shield",
  gives: { armorClass: { bonus: 5 } },
};
export const aid: Rule = { label: "Aid", gives: { hitPoints: 5 } };
// spells.md:1667
export const deathWard: Rule = {
  label: "Death Ward",
  instead: (self) =>
    function* () {
      yield* self.end();
      return 1;
    },
};
// spells.md, "Fly", and rules-glossary.md:800
export const fly: Rule<{ feet: number }> = {
  label: "Fly",
  concentration: true,
  over:
    ({ on, facts }) =>
    () =>
      fall(on, facts.feet),
};

export function* fall(id: Id, feet: number): Procedure<void> {
  const label = `${id} fall`;
  const dice = { count: roundDown(feet / 10), sides: 6 };
  const bludgeoning = (yield* roll(label, dice)).reduce((a, b) => a + b, 0);
  yield* damage({
    label,
    target: id,
    dealt: { bludgeoning },
    *then({ amount }) {
      if (amount > 0) yield* fallProne(id);
    },
  });
}
export function* castFalseLife(id: Id) {
  const [first, second] = yield* roll("False Life", { count: 2, sides: 4 });
  yield* gainTemporaryHitPoints(id, first + second + 4);
}
export const healingWord = (by: Id, on: Id) =>
  cast(by, "Healing Word", function* () {
    const [a, b] = yield* roll("Healing Word", { count: 2, sides: 4 });
    yield* regain(on, a + b + 3, "Healing Word");
  });

// ---- Conditions and hazards ------------------------------------------------

// rules-glossary.md:367
export const burning: Rule = {
  label: "Burning",
  after: {
    turnStart: ({ on }) =>
      function* () {
        const [fire] = yield* roll("Burning", { count: 1, sides: 4 });
        yield* damage({ label: "burn", target: on, dealt: { fire } });
      },
  },
};
// rules-glossary.md:1006
export const knockedOut: Rule = {
  label: "Knocked out",
  gives: { condition: "unconscious" },
  ends: ({ on }, _now, happened) =>
    happened?.kind === "regained" && happened.creature === on,
};
// rules-glossary.md:842. The range of a grapple here is 5 feet.
export const feetBetween = (a: Place, b: Place) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
export const grappled: Rule = {
  label: "Grappled",
  ends({ on, by }, now) {
    const { [on]: target, [by]: grappler } = now.creatures;
    return (
      isIncapacitated(now, by) ||
      (!!target.at && !!grappler.at && feetBetween(target.at, grappler.at) > 5)
    );
  },
};

// ---- Readied actions -------------------------------------------------------

type Trigger = (happened: Happened, now: World) => boolean;
// "you can either take your Reaction right after the trigger finishes or
// ignore the trigger", rules-glossary.md:1206. `ask` words the question.
export function readied(
  label: string,
  kind: Exclude<Happened["kind"], "turnStart" | "turnEnd">,
  trigger: Trigger,
  ask: (label: string) => string,
  action: (holder: Id, label: string) => Procedure<void>,
): Rule {
  const answer = ({ on }: { on: Id }, happened: Happened, now: World) =>
    trigger(happened, now)
      ? reaction(ask(happened.label), () => action(on, happened.label))
      : undefined;
  return { label, watching: { [kind]: answer } };
}
export const cureWounds = (on: Id) =>
  function* (_by: Id): Procedure<void> {
    const [a, b] = yield* roll("Cure Wounds", { count: 2, sides: 8 });
    yield* regain(on, a + b + 3, "Cure Wounds");
  };
