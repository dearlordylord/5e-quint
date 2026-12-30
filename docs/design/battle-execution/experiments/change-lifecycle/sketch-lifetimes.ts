// Shape 2, "lifetimes". Types only, nothing here runs. A rule is something a
// creature has: a trait, a condition, a spell on it, a readied action. The world
// holds it from the moment it begins until it is over, and there is no other
// list of rules. Its author says what it gives, what ends it, what happens
// instead of something and what happens after something.
type Procedure<A> = Generator<unknown, A, unknown>;
type World = Readonly<{
  creatures: Readonly<Record<string, Readonly<{ hp: number }>>>;
}>;
type Damage = Readonly<{ label: string; target: string; hpLost: number }>;
type Drop = Readonly<{ label: string; killsOutright: boolean }>;
type Happenings = {
  damage: Damage;
  regained: Readonly<{ creature: string; amount: number }>;
  turnStart: Readonly<{ creature: string }>;
  turnEnd: Readonly<{ creature: string }>;
};
// One occurrence. Two castings of a spell are two of these.
type Self<Facts> = Readonly<{
  on: string;
  by: string;
  facts: Facts;
  end: () => Procedure<void>;
}>;
// What to do, or nothing. Core asks for it when the thing happens, puts what is
// due in an order the table chooses, and asks again when its turn comes.
type Due<A> = (() => Procedure<A>) | undefined;

export type Rule<Facts = unknown> = Readonly<{
  label: string;
  concentration?: true;
  gives?: Readonly<{
    condition?: "incapacitated" | "unconscious";
    regain?: "prevented";
    resistance?: "all";
    armorClass?: number;
  }>;
  ends?: (self: Self<Facts>, now: World) => boolean;
  instead?: (self: Self<Facts>, drop: Drop) => Due<number | undefined>;
  after?: {
    [Kind in keyof Happenings]?: (
      self: Self<Facts>,
      happened: Happenings[Kind],
    ) => Due<void>;
  };
}>;

declare function yesNo(prompt: string): Procedure<boolean>;

// character-origins.md:323. Using it up ends it.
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

// spells.md:964. Whoever begins it says until when.
export const chillTouch: Rule = {
  label: "Chill Touch",
  gives: { regain: "prevented" },
};

// spells.md:3216. Losing Concentration ends it because it says "Concentration".
export const holdPerson: Rule = {
  label: "Hold Person",
  concentration: true,
  gives: { condition: "incapacitated" },
  after: {
    turnEnd: (self) =>
      function* () {
        if (!(yield* yesNo(`${self.on} Hold Person save fails?`)))
          yield* self.end();
      },
  },
};

// Mistakes that compile.
export const compiles: readonly Rule[] = [
  {
    label: "ending that belongs in `ends`, asked about in an order instead",
    after: {
      damage: (self) =>
        function* () {
          yield* self.end();
        },
    },
  },
  {
    label: "cost that is never paid",
    instead: () =>
      function* () {
        return 1;
      },
  },
  {
    label: "drop replaced by a number that is no Hit Point total",
    instead: () =>
      function* () {
        return -3;
      },
  },
];

// Mistakes that do not.
export const ownerless: Rule = {
  label: "ending another effect by name",
  after: {
    turnEnd: (self) =>
      function* () {
        // @ts-expect-error An occurrence ends itself and nothing else.
        yield* self.end("Hold Person");
      },
  },
};
export const unscheduled: Rule = {
  label: "choosing a stage",
  // @ts-expect-error There is no stage to choose.
  *settle() {},
};
