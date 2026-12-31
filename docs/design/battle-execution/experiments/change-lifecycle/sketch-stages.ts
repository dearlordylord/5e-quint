// Shape 1, "stages". Types only, nothing here runs. A change passes through
// named stages in Core. A rule is a record of functions, one for each stage it
// cares about. The caller installs a list of rules for the battle.
type Procedure<A> = Generator<unknown, A, unknown>;
type Creature = Readonly<{
  hp: number;
  dead: boolean;
  relentless: boolean;
  cannotRegain: boolean;
  concentration?: string;
  effects: Readonly<Record<string, Readonly<{ caster: string }>>>;
}>;
type Damage = Readonly<{
  label: string;
  target: string;
  taken: number;
  hpLost: number;
}>;

export type StageRules = Readonly<{
  adjustDamage?: (damage: Damage) => number;
  beforeLoss?: (damage: Damage) => Procedure<number>;
  replaceDrop?: (
    damage: Damage & { killsOutright: boolean },
  ) => Procedure<number | undefined>;
  settle?: (damage: Damage) => Procedure<void>;
  damageTaken?: (damage: Damage) => Procedure<void>;
  beforeRegain?: (target: string, amount: number) => number;
  regained?: (target: string, amount: number) => Procedure<void>;
  died?: (target: string) => Procedure<void>;
  effectEnded?: (target: string, effect: string) => Procedure<void>;
  turnStart?: (creature: string) => Procedure<void>;
  turnEnd?: (creature: string) => Procedure<void>;
}>;

declare function look(id: string): Procedure<Creature>;
declare function patch(id: string, fields: Partial<Creature>): Procedure<void>;
declare function yesNo(prompt: string): Procedure<boolean>;
declare function endEffect(id: string, effect: string): Procedure<void>;
declare function incapacitated(id: string): Procedure<boolean>;
declare function creatures(): Procedure<readonly [string, Creature][]>;
declare function creature(id: string): Creature;

// "When you are reduced to 0 Hit Points but not killed outright, you can drop
// to 1 Hit Point instead." character-origins.md:323
export const relentlessEndurance: StageRules = {
  *replaceDrop({ label, target, killsOutright }) {
    if (killsOutright || !(yield* look(target)).relentless) return undefined;
    if (!(yield* yesNo(`${label}: ${target} Relentless Endurance?`)))
      return undefined;
    yield* patch(target, { relentless: false });
    return 1;
  },
};

// "it can't regain Hit Points until the end of your next turn." spells.md:964
// The hit that sets `cannotRegain` belongs to the attack. The author of the
// spell also has to clear it, at a turn end that names no caster.
export const chillTouch: StageRules = {
  beforeRegain: (target, amount) =>
    creature(target).cannotRegain ? 0 : amount,
  *turnEnd() {
    // Whose turn, and which of two casters? The flag cannot say.
  },
};

// "At the end of each of its turns, the target repeats the save, ending the
// spell on itself on a success." spells.md:3216
export const holdPerson: StageRules = {
  *turnEnd(target) {
    if (!("Hold Person" in (yield* look(target)).effects)) return;
    if (!(yield* yesNo(`${target} Hold Person save fails?`)))
      yield* endEffect(target, "Hold Person");
  },
  // The caster may be dropped by damage, by a lost Hit Point maximum or by
  // another caster's Hold Person. Each needs its own stage or a shared one that
  // every condition must remember to announce.
  *settle({ target }) {
    if (!(yield* incapacitated(target))) return;
    for (const [id, { effects }] of yield* creatures())
      if (effects["Hold Person"]?.caster === target)
        yield* endEffect(id, "Hold Person");
  },
};

// Mistakes that compile.
export const compiles: Readonly<Record<string, StageRules>> = {
  "right rule in the wrong stage, so its result depends on installation": {
    *damageTaken({ target }) {
      if ((yield* look(target)).hp === 0) yield* endEffect("held", "Bless");
    },
  },
  "stage that can never see the case": {
    // A teleport or Hold Person on the grappler takes no damage.
    *damageTaken({ target }) {
      yield* endEffect(target, "Grappled");
    },
  },
  "effect named by a string that nothing defines": {
    *turnEnd(target) {
      yield* endEffect(target, "Hold Persn");
    },
  },
  "obsolete work, because the author forgot to look again": {
    *turnEnd(target) {
      yield* yesNo(`${target} Hold Person save fails?`);
    },
  },
  "second casting ended by the first one's cleanup": {
    *settle({ target }) {
      yield* endEffect(target, "Hold Person");
    },
  },
};
// The order in which these two are written is the order in which they run.
export const installed: readonly StageRules[] = [
  holdPerson,
  relentlessEndurance,
];
