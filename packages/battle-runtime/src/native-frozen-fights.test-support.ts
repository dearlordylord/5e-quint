// Plays the 36 frozen fights of the rule contract on the present Battle
// Runtime. The driver reads a scene, gives exactly its dice and choices, and
// reports every way in which the battle asks, offers, charges or ends
// differently. It never changes an answer to make a scene fit.
import { isDeepStrictEqual } from "node:util";
import { deserialize } from "node:v8";
import { damageAmount, DieRollResult, movementFeet } from "@dnd/shared/types";
import type {
  CreatureId,
  Field,
  Key,
  Scene,
  SpellId,
  State,
  Step,
  Value,
  WrongAnswer,
} from "../../../docs/design/battle-execution/experiments/rule-contract/expectations/types.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleId,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  holeId,
  interruptDecisionFill,
  pushedTargetFill,
  rolledDiceGroup,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleRuntimeTransactionOperation } from "./battle-runtime-transaction.ts";
import {
  interruptChoiceResponderId,
  type BattleInterruptProcedureChoice,
  type BattleInterruptProcedureSelection,
  type BattleSavingThrowBonusProjection,
} from "./battle-state-execution.ts";
import { battleTablePositionId } from "./identity.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import { participant } from "./native-frozen-fights-sheets.test-support.ts";
import {
  stages,
  type Before,
  type Stage,
} from "./native-frozen-fights-stages.test-support.ts";
import {
  SPELL_RECORD,
  damageSourceFacts,
  openTable,
  type Act,
  type FightTable,
  type HoleOf,
} from "./native-frozen-fights-table.test-support.ts";

/**
 * How a difference counts. Only `c` and `d` leave a scene right.
 * - a: a wrong result
 * - b: an option or a question is missing, or there is one too many
 * - c: the same questions in another order or grouping, with the same outcome
 * - d: the battle asks for a fact that the scene has in its words or positions
 */
export type DifferenceClass = "a" | "b" | "c" | "d";
export type Difference = {
  readonly class: DifferenceClass;
  /** The scene's step, or `end`. */
  readonly at: string;
  readonly what: string;
};
/** One question of the battle in the scene's words. */
export type Question = {
  readonly decider: string;
  readonly asks: string;
  /** A set. Its order means nothing. */
  readonly options: readonly string[];
  /** The scene's steps that it stands for. */
  readonly steps: readonly string[];
};
export type Played = {
  readonly questions: readonly Question[];
  readonly differences: readonly Difference[];
  /** The scene's keys after the last answer. */
  readonly end: State;
  /** Why the frozen wrong answer was refused; null if it was accepted. */
  readonly refused?: string | null;
};
export type PlayOptions = {
  /** Every list on every sheet in the opposite order. */
  readonly reversed?: boolean;
  /** Save to bytes and load at every question, twice. */
  readonly restart?: boolean;
  /** Give wrong answers at every question first. */
  readonly wrongAnswers?: boolean;
  /** Send one of the frozen wrong answers where it says. */
  readonly wrong?: WrongAnswer;
};

type QuestionStep = Extract<Step, { readonly step: "choice" | "roll" }>;
type ChoiceStep = Extract<Step, { readonly step: "choice" }>;
type RollStep = Extract<Step, { readonly step: "roll" }>;
type OpenHole = BattleHole;

const isQuestion = (step: Step): step is QuestionStep =>
  step.step === "choice" || step.step === "roll";
const isChoice = (step: Step): step is ChoiceStep => step.step === "choice";
const isRoll = (step: Step): step is RollStep => step.step === "roll";
const isLegal =
  (...options: readonly string[]) =>
  (step: Step): step is ChoiceStep =>
    isChoice(step) && options.every((option) => step.legal.includes(option));
const stepName = (step: Step, index: number) =>
  isQuestion(step) ? step.id : `event ${index}`;
const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);
const asSet = (values: readonly string[]) => [...values].sort();
const words = (values: readonly string[]) => asSet(values).join(", ");
const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0);

/** The flat part of what the scene adds to a roll. */
const flat = ({ add = [] }: RollStep) =>
  sum(add.filter(({ die }) => die === undefined).map(({ amount }) => amount));
/** The dice that the scene adds to a roll, as `+1d4` or `-1d4`. */
const addedDice = ({ add = [] }: RollStep) =>
  add.flatMap(({ die, amount }) =>
    die === undefined ? [] : [`${amount < 0 ? "-" : "+"}${die}`],
  );
const natural = ({ values, ...roll }: RollStep) =>
  "mode" in roll && roll.mode === "advantage"
    ? Math.max(...values)
    : (values[0] ?? 0);

type Delta = Extract<
  BattleSavingThrowBonusProjection,
  { readonly kind: "rollModifier" }
>["delta"];
const deltaInWords = (delta: Delta) =>
  "dice" in delta
    ? `${delta.sign}${delta.dice}d${delta.dieSize}`
    : JSON.stringify(delta);

/** The scene's name for a Reaction that the battle offers. */
const REACTION_SPELLS: Readonly<Record<string, string>> = {
  shield: "shield",
  hellish_rebuke: "hellishRebuke",
  counterspell: "counterspell",
  feather_fall: "featherFall",
};

/** What the battle shows on its own labels of a hit's uses. */
const USE_GRAZE = "Use Graze";
const USE_PUSH = "Use Push";
const USE_HORDE_BREAKER = "Use Horde Breaker";
const USE_SAVAGE_ATTACKER = "Use with this hit's damage roll";
const ATTACK_DAMAGE = "The attack's damage";

/**
 * What stands in the scene for each kind of question of the battle. This is
 * the whole translation. `playFrozenFight` compares each side of it.
 */
export const TRANSLATION = {
  attackRoll: "The d20 of an attack: a `roll` of kind `attack`",
  interruptDecision:
    "Who may take a Reaction, and which: the `choice` with the same Reactions and `decline`",
  triggeredUseDecision:
    "Use Graze: `deal` or `decline`. Use Push: `decline` is a push of 0 feet. Savage Attacker: `twice` or `decline`",
  unitFeatureDecision:
    "Use Horde Breaker: no step. Nobody else stands within 5 feet, so the scene leaves it out",
  simultaneousEffectOrder: "The order of push and damage: `a1.order`",
  simultaneousDamageOrder:
    "Whose damage, with the save it calls for, comes first: `fireball.order`",
  targetChoice:
    "Where the push ends: the distance in `a1.push`. The target of an attack or spell: the scene's words",
  rolledDice:
    "Damage dice: a `roll` of kind `dice`. With Savage Attacker and Great Weapon Fighting also both rolls, the 1 that counts as 3 and which roll is used",
  concentrationSavingThrow:
    "A `save` against losing Concentration. The table says if it succeeds",
  savingThrowOutcome:
    "A `save`, or one `save` for each creature in an area. The table says who succeeds",
  attackDamageDisposition:
    "What a drop to 0 Hit Points becomes: `knockOut`, or `endurance`",
  targetingSaveInterdictionOutcome:
    "The save against Sanctuary and, if it fails, the new target",
  spellTargetList: "Feather Fall's targets, or the scene's words",
  fallDamageLanding: "The falling damage. The battle asks for the total",
} as const;

/**
 * Every difference that may count as agreement, and why. A difference of class
 * `c` or `d` that matches no row is not accepted.
 */
export const ACCEPTED: readonly {
  readonly class: "c" | "d";
  readonly what: RegExp;
  readonly why: string;
}[] = [
  {
    class: "d",
    what: /^the table answers "(Attack target|Spell targets)"$/,
    why: "The scene names the target in its step or its words. The battle knows no positions and asks for the target and the distance.",
  },
  {
    class: "d",
    what: /^Horde Breaker is offered\./,
    why: "The scene says that nobody else stands within 5 feet of the target, so the only right answer is no.",
  },
  {
    class: "d",
    what: /^the order also lists Horde Breaker/,
    why: "The same. Its place after the damage is fixed, so the attacker still orders only push and damage.",
  },
  {
    class: "d",
    what: /^the table reports that the rings are more than 60 feet apart/,
    why: "The scene has positions. The battle takes the distance as a report, which it accepts only between acts. Where that is too late, the end differs and counts as `a`.",
  },
  {
    class: "d",
    what: /^the table names who stands in the area/,
    why: "The scene's words say whom Fireball covers. One answer holds a separate outcome for each creature.",
  },
  {
    class: "d",
    what: /^the battle has the failure without a roll confirmed$/,
    why: "The scene has it as an event. The battle takes no other answer than the failure.",
  },
  {
    class: "d",
    what: /^the battle offers this as acts of the turn, not as a question$/,
    why: "The scene asks a player at one moment what the battle offers at any moment of the turn. The options are compared.",
  },
  {
    class: "d",
    what: /^the battle names the DC only as cleric's spell save DC$/,
    why: "The table reads the number on the Cleric's sheet. It is the scene's 15.",
  },
  {
    class: "d",
    what: /^the battle asks for the total of the falling dice/,
    why: "The scene has the height and the dice. The table rolls them.",
  },
  {
    class: "d",
    what: /^(enemyWizard level 3|warlock level 1|tough\.conditions): /,
    why: "The scene has the casting or the end of the spell, and no key for this.",
  },
  {
    class: "c",
    what: /^asked after .*, which the scene has later$/,
    why: "Both questions are asked with the same options. The end and every number of the later question are compared.",
  },
  {
    class: "c",
    what: /^2 questions are open together: /,
    why: "Either can be answered first, and the driver answers in the scene's order.",
  },
  {
    class: "c",
    what: /^(whether to push and how far are two questions|the failed save and the new target are one answer|both rolls, the die that counts as 3 and the roll to use are one question)$/,
    why: "The same choices, divided otherwise. Every option of the scene can be given.",
  },
  {
    class: "c",
    what: /^booked only when the act goes on or ends: /,
    why: "The battle holds the change back while the act is open. Each question's options, dice and DC are compared, and the values at the end of the act.",
  },
];

const SPELL_OF_RECORD = new Map(
  Object.entries(SPELL_RECORD).map(([spell, record]) => [record, spell]),
);
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Changes that a scene has in its words or effects and not among its keys.
 * Anything else that changes counts as a wrong result.
 */
const IMPLIED: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "fireball-blesser-saves-first": {
    "enemyWizard level 3": "the enemy Wizard casts Fireball from this slot",
    "tough.conditions": "`effect.holdPerson` ends, and this is its target",
  },
  "fireball-holder-saves-first": {
    "enemyWizard level 3": "the enemy Wizard casts Fireball from this slot",
  },
  "bless-with-bane": {
    "warlock level 1": "the enemy's spell that calls for the Wisdom save",
  },
};

/** What a scene's `start` says of one field, or nothing. */
const startOf = (scene: Scene, who: CreatureId, field: Field) =>
  scene.start[`${who}.${field}` as Key];

function openScene(
  scene: Scene,
  stage: Stage,
  reversed: boolean,
): {
  readonly table: FightTable;
  readonly lastBefore: BattleRuntimeTransactionOperation | null;
} {
  const session = startBattleSessionRight({
    battleId: battleId(`frozen-${scene.id}`),
    combatants: stage.order.map((who, place) =>
      participant(
        who,
        {
          hp:
            stage.hpAtFirst?.[who] ??
            (startOf(scene, who, "hp") as number | undefined),
          tempHp: (startOf(scene, who, "tempHp") as number | undefined) ?? 0,
          initiative: 60 - 10 * place,
          reversed,
        },
        stage.loadouts?.[who] ?? {},
        scene.id,
      ),
    ),
  });
  const table = openTable(session, stage.castingsAnswered);
  let lastBefore: BattleRuntimeTransactionOperation | null = null;
  for (const before of stage.before)
    lastBefore = playBefore(table, before) ?? lastBefore;
  // The start says that a Reaction is spent and not on what. Nothing in the
  // scene asks, so this one fact is written into the battle.
  table.seed((current) =>
    battleRuntimeSessionWithState(current, {
      ...current.state,
      combatants: new Map(
        [...current.state.combatants].map(([id, creature]) => [
          id,
          startOf(scene, String(id) as CreatureId, "reaction") === "spent"
            ? { ...creature, reactionAvailable: false }
            : creature,
        ]),
      ),
    }),
  );
  return { table, lastBefore };
}

/**
 * An act before the scene, with every question answered from the stage.
 * Returns its last answer.
 */
function playBefore(
  table: FightTable,
  before: Before,
): BattleRuntimeTransactionOperation | null {
  const { fails = [], breaks, ...act } = before;
  let last: BattleRuntimeTransactionOperation | null = null;
  table.begin(act as Act);
  for (let asked = 0; asked < 12; asked += 1) {
    table.tellFacts();
    const next = table.frontier();
    if (next === null) return last;
    if (next.kind === "interruptDecision") {
      const [responderId] = next.decisionHole.eligibleResponders;
      if (responderId === undefined) throw new Error("Expected a responder.");
      table.submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(next.decisionHole, {
          kind: "decline",
          responderId,
        }),
      });
      continue;
    }
    const [hole] = next.holes;
    const failing = fails.map((who) => ({
      targetId: combatantId(who),
      succeeded: false,
      withoutRoll: true as const,
    }));
    const fill =
      hole?.kind === "savingThrowOutcome" && failing.length > 0
        ? savingThrowOutcomeFill(hole, failing)
        : breaks === undefined || hole === undefined
          ? undefined
          : hole.kind === "attackRoll"
            ? attackRollFill(hole, {
                total: breaks.natural + Number(hole.attackBonus),
                naturalD20: breaks.natural,
              })
            : hole.kind === "rolledDice"
              ? damageRollFillWithGroups(hole, [breaks.dice])
              : hole.kind === "concentrationSavingThrow"
                ? concentrationSavingThrowFill(hole, false)
                : hole.kind === "unitFeatureDecision"
                  ? unitFeatureDecisionFill(hole, "decline")
                  : undefined;
    if (fill === undefined)
      throw new Error(
        `Nobody answers before the scene: ${JSON.stringify(next.holes)}`,
      );
    last = {
      kind: "ordinarySubject",
      subject: next.replaySubject,
      fills: [fill],
    };
    table.submit(last);
  }
  throw new Error("The act before the scene never ends.");
}

/** Reads the scene's keys off the battle and off the table's own map. */
function observer(scene: Scene, table: FightTable) {
  const place = new Map<string, number>();
  const everLasted = new Set<SpellId>();
  for (const [key, value] of Object.entries(scene.start)) {
    const [who, field] = key.split(".") as [string, string];
    if (field === "x") place.set(who, Number(value));
    if (who === "effect" && value !== "none") everLasted.add(field as SpellId);
  }
  function read(key: Key): Value {
    const [who, field] = key.split(".") as [string, string];
    if (who === "effect") {
      const spell = field as SpellId;
      if (table.spellLasts(spell)) {
        everLasted.add(spell);
        return "active";
      }
      return everLasted.has(spell) ? "ended" : "none";
    }
    const sheet = table.sheetOf(who as CreatureId);
    const readings: Record<Field, () => Value | undefined> = {
      hp: () => sheet.hp,
      tempHp: () => sheet.tempHp,
      ac: () => sheet.ac,
      reaction: () => (sheet.reaction ? "ready" : "spent"),
      bonusAction: () => (table.bonusActionLeft() ? "ready" : "spent"),
      conditions: () => sheet.conditions.map(capital),
      concentration: () =>
        SPELL_OF_RECORD.get(sheet.concentration as "none") ??
        sheet.concentration,
      resistsAllDamage: () =>
        sheet.effects.includes("linkedDefenseResistanceDamageShare"),
      deathFailures: () => sheet.deathFailures,
      dead: () => sheet.dead,
      x: () => place.get(who),
      shieldCastings: () => sheet.uses["shield"],
      rebukeCastings: () => sheet.uses["hellish_rebuke"],
      enduranceUses: () => sheet.uses["orc_relentless_endurance"],
      slots1: () => sheet.slots["level 1"],
      slots3: () => sheet.slots["level 3"],
    };
    return readings[field as Field]() ?? "unknown";
  }
  return {
    read,
    all: () =>
      Object.fromEntries(
        Object.keys(scene.start).map((key) => [key, read(key as Key)]),
      ) as State,
    /** The table moves the marker of a pushed creature. */
    push(who: string, feet: number) {
      place.set(who, (place.get(who) ?? 0) + feet);
    },
    apart: (one: string, other: string) =>
      Math.abs((place.get(one) ?? 0) - (place.get(other) ?? 0)),
  };
}

/** The changes to a creature that no key of the scene stands for. */
function unlistedChanges(
  scene: Scene,
  before: ReadonlyMap<CreatureId, ReturnType<FightTable["sheetOf"]>>,
  table: FightTable,
): readonly string[] {
  return [...before].flatMap(([who, then]) => {
    const now = table.sheetOf(who);
    const listed = (field: Field) => startOf(scene, who, field) !== undefined;
    const fields = [
      "hp",
      "tempHp",
      "ac",
      "reaction",
      "conditions",
      "concentration",
      "deathFailures",
      "dead",
    ] as const;
    return [
      ...fields.flatMap((field) =>
        listed(field) || same(then[field], now[field])
          ? []
          : [
              `${who}.${field}: ${JSON.stringify(then[field])} -> ${JSON.stringify(now[field])}`,
            ],
      ),
      ...(["slots", "uses"] as const).flatMap((field) =>
        Object.keys({ ...then[field], ...now[field] }).flatMap((name) => {
          const key = (
            {
              "level 1": "slots1",
              "level 3": "slots3",
              shield: "shieldCastings",
              hellish_rebuke: "rebukeCastings",
              orc_relentless_endurance: "enduranceUses",
            } as Readonly<Record<string, Field>>
          )[name];
          return (key !== undefined && listed(key)) ||
            then[field][name] === now[field][name]
            ? []
            : [`${who} ${name}: ${then[field][name]} -> ${now[field][name]}`];
        }),
      ),
    ];
  });
}

export function playFrozenFight(
  scene: Scene,
  {
    reversed = false,
    restart = false,
    wrongAnswers = false,
    wrong,
  }: PlayOptions = {},
): Played {
  const stage = stages[scene.id];
  if (stage === undefined) throw new Error(`No stage for ${scene.id}.`);
  const { table, lastBefore } = openScene(scene, stage, reversed);
  const seen = observer(scene, table);
  const { steps } = scene;
  const questions: Question[] = [];
  const differences: Difference[] = [];
  const answered = new Set<number>();
  const overtaken = new Map<number, string>();
  const late = new Set<string>();
  let lastOperation: BattleRuntimeTransactionOperation | null = null;
  /** Every answer given, by the step or, without one, by the question's words. */
  const given = new Map<string, BattleRuntimeTransactionOperation>();
  /** Every way to take a Reaction that was ever offered, by its scene name. */
  const everOffered = new Map<string, BattleInterruptProcedureSelection>();
  let refused: string | null | undefined;
  if (lastBefore !== null) given.set("before", lastBefore);
  let at = "start";

  const differ = (kind: DifferenceClass, what: string, where = at) => {
    const difference = { class: kind, at: where, what };
    if (!differences.some((known) => same(known, difference)))
      differences.push(difference);
  };
  const compare = (
    kind: DifferenceClass,
    what: string,
    expected: unknown,
    observed: unknown,
  ) => {
    if (!same(expected, observed))
      differ(
        kind,
        `${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(observed)}`,
      );
  };

  for (const [key, value] of Object.entries(scene.start))
    compare("a", `the start's ${key}`, value, seen.read(key as Key));
  const sheetsAtStart = new Map(
    stage.order.map((who) => [who, table.sheetOf(who)] as const),
  );

  // The scene's state after every step before the current act, and every value
  // that a key may have while the act is still open.
  let expected: Record<string, Value> = { ...scene.start } as Record<
    string,
    Value
  >;

  /** Compares while a question is open: a change may be booked later. */
  function compareWhileOpen(from: number, to: number) {
    const reached = Math.max(-1, ...answered);
    for (const key of Object.keys(scene.start)) {
      const values: Value[] = [expected[key] as Value];
      let due = expected[key];
      steps.slice(from, to).forEach((step, offset) => {
        const value = "then" in step ? step.then?.[key as Key] : undefined;
        if (value === undefined) return;
        values.push(value);
        if (from + offset <= reached) due = value;
      });
      const observed = seen.read(key as Key);
      if (!values.some((value) => same(value, observed)))
        differ(
          "a",
          `${key} is ${JSON.stringify(observed)} while the next question is open`,
        );
      else if (!same(observed, due)) late.add(key);
    }
  }

  const range = { from: 0, to: 0 };
  /** The first step of the current act that waits for this kind of question. */
  function find<Found extends QuestionStep>(
    matches: (step: Step) => step is Found,
  ): { readonly step: Found; readonly index: number } | undefined {
    for (let index = range.from; index < range.to; index += 1) {
      const step = steps[index];
      if (step !== undefined && !answered.has(index) && matches(step))
        return { step, index };
    }
    return undefined;
  }
  const byRoller =
    (kind: RollStep["kind"], who: string | undefined, against?: string) =>
    (step: Step): step is RollStep =>
      isRoll(step) &&
      step.kind === kind &&
      (who === undefined || step.by === who) &&
      (against === undefined ||
        (step.kind === "save" && step.against === against));

  type Reading = {
    readonly decider: string;
    readonly asks: string;
    readonly options?: readonly string[];
    readonly indexes: readonly number[];
    readonly fill: () => BattleFill;
    /** What is compared once the question is the one that gets answered. */
    readonly check?: () => void;
    /** Why there is no step for it, if that is right. */
    readonly fact?: string;
    readonly after?: () => void;
  };
  const place = (found: { readonly index: number } | undefined) =>
    found === undefined ? [] : [found.index];

  /** The roll modifiers that the battle lists for one creature's save. */
  const listedDice = (
    bonuses: readonly BattleSavingThrowBonusProjection[],
    who: string,
  ) =>
    bonuses.flatMap((bonus) =>
      bonus.targetId === who && bonus.kind === "rollModifier"
        ? [deltaInWords(bonus.delta)]
        : [],
    );
  const dcOf = (hole: OpenHole) =>
    "dc" in hole
      ? typeof hole.dc === "object" && "dc" in hole.dc
        ? Number(hole.dc.dc)
        : Number(hole.dc)
      : undefined;
  const saved = (step: RollStep) =>
    step.kind === "save" && step.outcome === "success";

  /** One question of the battle in the scene's words, with its answer. */
  function readHole(hole: OpenHole, act: Act | null): Reading {
    switch (hole.kind) {
      case "attackRoll": {
        const by = act !== null && "by" in act ? act.by : "nobody";
        const found = find(byRoller("attack", by));
        return {
          decider: by,
          asks: `attack roll ${hole.rollMode ?? "normal"}`,
          indexes: place(found),
          check() {
            const step = found?.step;
            if (step === undefined || step.kind !== "attack") return;
            compare(
              "a",
              "the attack bonus",
              flat(step),
              Number(hole.attackBonus),
            );
            compare(
              "a",
              "the roll mode",
              step.mode ?? "normal",
              hole.rollMode ?? "normal",
            );
            compare(
              "a",
              "the dice added to the attack",
              asSet(addedDice(step)),
              asSet(
                (hole.d20RollModifiers ?? []).map(({ delta }) =>
                  deltaInWords(delta),
                ),
              ),
            );
            compare(
              "a",
              `the Armor Class of ${step.target}`,
              step.ac,
              table.sheetOf(step.target).ac,
            );
          },
          fill() {
            if (found === undefined) throw new Error("No attack in the scene.");
            const { step } = found;
            const [first = 0, second] = step.values;
            return attackRollFill(hole, {
              total: step.total,
              naturalD20: natural(step),
              ...(second === undefined
                ? {}
                : {
                    rollMode: hole.rollMode ?? "normal",
                    rolledD20s: { first, second },
                  }),
            });
          },
        };
      }
      case "rolledDice":
        return readDice(hole);
      case "concentrationSavingThrow": {
        const who = String(hole.combatantId);
        const found = find(byRoller("save", who, "losing Concentration"));
        return {
          decider: who,
          asks: "Concentration save",
          indexes: place(found),
          check() {
            if (found === undefined || found.step.kind !== "save") return;
            compare("a", "the DC", found.step.dc, dcOf(hole));
            compare(
              "a",
              `the dice added to ${who}'s save`,
              asSet(addedDice(found.step)),
              asSet(listedDice(hole.targetBonuses, who)),
            );
          },
          fill: () =>
            found === undefined
              ? concentrationSavingThrowFill(hole, true)
              : concentrationSavingThrowFill(hole, {
                  succeeded: saved(found.step),
                  naturalD20: natural(found.step),
                }),
        };
      }
      case "savingThrowOutcome":
        return readSave(hole, act);
      case "triggeredUseDecision":
      case "unitFeatureDecision":
        return readUse(hole);
      case "simultaneousEffectOrder": {
        const found = find(isLegal("damage", "push"));
        const names = hole.effects.map(({ label }) =>
          label === ATTACK_DAMAGE
            ? "damage"
            : label === USE_PUSH
              ? "push"
              : label,
        );
        return {
          decider: String(hole.actorId),
          asks: "order",
          options: names.filter((name) => name !== USE_HORDE_BREAKER),
          indexes: place(found),
          check() {
            if (names.includes(USE_HORDE_BREAKER))
              differ(
                "d",
                "the order also lists Horde Breaker, which always follows the damage and has no second target here",
              );
          },
          fill: () =>
            simultaneousEffectOrderFill(hole, [
              ...(found?.step.answer === "push"
                ? [USE_PUSH, ATTACK_DAMAGE]
                : [ATTACK_DAMAGE, USE_PUSH]),
              ...(names.includes(USE_HORDE_BREAKER) ? [USE_HORDE_BREAKER] : []),
            ]),
        };
      }
      case "simultaneousDamageOrder": {
        const [one, other] = hole.damagedIds;
        const found = find(isLegal(String(one), String(other)));
        return {
          decider: String(hole.actorId),
          asks: "order",
          options: hole.damagedIds.map(String),
          indexes: place(found),
          check() {},
          fill: () => ({
            kind: hole.kind,
            holeId: hole.holeId,
            value: {
              damagedIds:
                found?.step.answer === other ? [other, one] : [one, other],
            },
          }),
        };
      }
      case "targetChoice": {
        const push = hole.pushRequest;
        if (push === undefined) break;
        const index = steps.findIndex(isLegal("0", "5", "10"));
        const step = steps[index];
        const feet =
          step !== undefined && isChoice(step) ? Number(step.answer) : 0;
        return {
          decider: String(push.pusherId),
          asks: "where the push ends",
          options: ["0", "5", "10"].filter(
            (distance) => Number(distance) <= Number(push.upToFeet),
          ),
          indexes: index < 0 ? [] : [index],
          check: () =>
            differ("c", "whether to push and how far are two questions"),
          fill: () =>
            pushedTargetFill(hole, {
              kind: "pushed",
              distanceFeet: movementFeet(feet),
              destinationId: battleTablePositionId(`pushed-${feet}-feet`),
              provokesOpportunityAttacks: false,
            }),
          after: () => seen.push(String(push.targetId), feet),
        };
      }
      case "attackDamageDisposition": {
        const endures = hole.choices.find(
          ({ kind }) => kind === "zeroHitPointReplacement",
        );
        const found = find(
          endures === undefined
            ? isLegal("reduce to 0", "knock out")
            : isLegal("drop to 1", "decline"),
        );
        const name = (kind: (typeof hole.choices)[number]["kind"]) =>
          kind === "ordinaryDamage"
            ? endures === undefined
              ? "reduce to 0"
              : "decline"
            : kind === "knockOut"
              ? "knock out"
              : "drop to 1";
        return {
          decider:
            endures === undefined
              ? String(hole.attackerId)
              : String(hole.targetId),
          asks: "what a drop to 0 becomes",
          options: hole.choices.map(({ kind }) => name(kind)),
          indexes: place(found),
          fill() {
            const wanted = found?.step.answer ?? name("ordinaryDamage");
            const choice = hole.choices.find(
              ({ kind }) => name(kind) === wanted,
            );
            if (choice === undefined) throw new Error(`No ${wanted}.`);
            return attackDamageDispositionFill(hole, choice);
          },
        };
      }
      case "targetingSaveInterdictionOutcome":
        return readWard(hole);
      case "spellTargetList": {
        const found = find(
          (step): step is ChoiceStep =>
            isChoice(step) && step.id === "featherFall.targets",
        );
        const request =
          "targetSpatialFactRequest" in hole
            ? hole.targetSpatialFactRequest
            : undefined;
        const caught = (found?.step.answer.split(", ") ?? []).map((who) =>
          combatantId(who),
        );
        return {
          decider: "wizard",
          asks: "who the spell catches",
          options: listsOf(
            stage?.falling ?? [],
            Number(hole.minTargets),
            Number(hole.maxTargets),
          ),
          indexes: place(found),
          fill: () => ({
            kind: "spellTargetList",
            holeId: hole.holeId,
            value: { targetIds: caught },
            spatialFacts:
              request === undefined
                ? []
                : caught.map((targetId) => ({ ...request, targetId })),
          }),
        };
      }
      case "fallDamageLanding": {
        const who = String(hole.targetId);
        const found = find(byRoller("dice", who));
        return {
          decider: who,
          asks: "falling damage",
          indexes: place(found),
          check: () =>
            differ(
              "d",
              "the battle asks for the total of the falling dice, not for the dice of 40 feet",
            ),
          fill: () => ({
            kind: "fallDamageLanding",
            holeId: hole.holeId,
            value: {
              kind: "rawFallDamage",
              amount: damageAmount(found?.step.total ?? 0),
            },
          }),
        };
      }
      default:
        break;
    }
    throw new Error(
      `Untranslated at ${at}: ${JSON.stringify(hole).slice(0, 1500)}`,
    );
  }

  function readDice(hole: HoleOf<"rolledDice">): Reading {
    const savage =
      "weaponDamageDiceRollChoiceProcedureRefs" in hole
        ? hole.weaponDamageDiceRollChoiceProcedureRefs?.[0]
        : undefined;
    const floor =
      "attackDamageDieFloorChoiceProcedureRefs" in hole
        ? hole.attackDamageDieFloorChoiceProcedureRefs?.[0]
        : undefined;
    const found = find(byRoller("dice", undefined));
    const shown =
      "damageDice" in hole && hole.damageDice !== undefined
        ? hole.damageDice.groups
            .map(({ dice, dieSize }) => `${dice}d${dieSize}`)
            .join("+")
        : "movableZone" in hole
          ? `${hole.movableZone.damage.expr.dice}d${hole.movableZone.damage.expr.dieSize}`
          : (/\d+d\d+/.exec(hole.label)?.[0] ?? hole.label);
    const base: Reading = {
      decider: found?.step.by ?? "nobody",
      asks: `damage ${shown}`,
      indexes: place(found),
      check: () => compare("a", "the damage dice", found?.step.dice, shown),
      fill() {
        if (found === undefined) throw new Error("No dice in the scene.");
        return damageRollFillWithGroups(hole, [found.step.values]);
      },
    };
    if (savage === undefined) return base;
    // Both rolls, the die that counts as 3 and the choice are one answer.
    const indexOf = (id: string) =>
      steps.findIndex((step) => isQuestion(step) && step.id === id);
    const values = (id: string) => {
      const step = steps[indexOf(id)];
      if (step === undefined || !isRoll(step))
        throw new Error(`Expected the roll ${id}.`);
      const [first = 0, second = 0] = step.values;
      return [first, second] as const;
    };
    const answer = (id: string) => {
      const step = steps[indexOf(id)];
      return step !== undefined && isChoice(step) ? step.answer : "";
    };
    const ids = [
      "a1.dice.first",
      "a1.dice.second",
      "a1.dice.second.floor",
      "a1.which",
    ];
    return {
      ...base,
      asks: `damage ${shown}, rolled twice`,
      options: [
        ...(floor === undefined ? [] : ["treat as 3", "leave at 1"]),
        "first: 6",
        "second: 7",
      ],
      indexes: ids.map(indexOf),
      check() {
        base.check?.();
        const second = steps[indexOf("a1.dice.second")];
        if (second !== undefined && isRoll(second))
          compare("a", "the dice of the second roll", second.dice, shown);
        differ(
          "c",
          "both rolls, the die that counts as 3 and the roll to use are one question",
        );
      },
      fill() {
        const rolls = [
          values("a1.dice.first"),
          values("a1.dice.second"),
        ] as const;
        const which = answer("a1.which").startsWith("second") ? 1 : 0;
        const floored = answer("a1.dice.second.floor") === "treat as 3";
        const pair = ([first, second]: readonly [number, number]) => ({
          results: [DieRollResult(first), DieRollResult(second)] as const,
        });
        return {
          ...damageRollFillWithGroups(hole, [rolls[which]]),
          weaponDamageDiceRollChoice: {
            procedureRef: savage,
            selection: which === 1 ? "second" : "first",
            candidates: [pair(rolls[0]), pair(rolls[1])],
          },
          ...(floor === undefined
            ? {}
            : {
                attackDamageDieFloorChoice: {
                  procedureRef: floor,
                  dice: [
                    rolls[which].map((die) =>
                      die < 3 && floored
                        ? ("apply" as const)
                        : ("decline" as const),
                    ),
                  ],
                },
              }),
        } as BattleFill;
      },
    };
  }

  function readSave(
    hole: HoleOf<"savingThrowOutcome">,
    act: Act | null,
  ): Reading {
    const area = "outcomeTargeting" in hole && hole.outcomeTargeting === "area";
    const cast = act?.act === "cast" ? act : null;
    const failures =
      "targetAutomaticFailures" in hole ? hole.targetAutomaticFailures : [];
    const bonuses = "targetBonuses" in hole ? hole.targetBonuses : [];
    const found: { readonly step: RollStep; readonly index: number }[] = [];
    if (area && cast !== null)
      for (const who of cast.on) {
        const one = find(
          (step): step is RollStep =>
            byRoller("save", who)(step) &&
            step.kind === "save" &&
            step.against !== "losing Concentration",
        );
        if (one !== undefined) found.push(one);
      }
    else {
      const one = find(
        (step): step is RollStep =>
          byRoller("save", undefined)(step) &&
          step.kind === "save" &&
          step.against !== "losing Concentration",
      );
      const [failure] = failures;
      if (
        one !== undefined &&
        (failure === undefined || failure.targetId !== one.step.by)
      )
        found.push(one);
    }
    const fact =
      found.length === 0 && failures.length > 0
        ? `the battle has the failure without a roll confirmed`
        : undefined;
    const who = [
      ...found.map(({ step }) => step.by),
      ...(fact === undefined ? [] : failures.map(({ targetId }) => targetId)),
    ].join(", ");
    return {
      decider: who,
      asks: `save ${hole.ability}`,
      indexes: found.map(({ index }) => index),
      ...(fact === undefined ? {} : { fact }),
      check() {
        if (area)
          differ(
            "d",
            "the table names who stands in the area and gives all their saves in one answer",
          );
        for (const { step } of found) {
          if (step.kind !== "save") continue;
          compare("a", `the DC for ${step.by}`, step.dc, dcOf(hole));
          compare(
            "a",
            `the dice added to ${step.by}'s save`,
            asSet(addedDice(step)),
            asSet(listedDice(bonuses, step.by)),
          );
        }
      },
      fill() {
        const outcomes =
          fact === undefined
            ? found.map(({ step }) => ({
                targetId: combatantId(step.by),
                succeeded: saved(step),
                naturalD20: natural(step),
              }))
            : failures.map(({ targetId }) => ({
                targetId,
                succeeded: false,
                withoutRoll: true as const,
              }));
        const fill = savingThrowOutcomeFill(hole, outcomes);
        const facts = damageSourceFacts(hole);
        return {
          ...fill,
          ...(facts.length === 0 ? {} : { spatialFacts: facts }),
          ...(!area
            ? {}
            : {
                value: {
                  ...fill.value,
                  area: {
                    kind: "pointOriginSphereSaveDamageArea",
                    originAnchor: {
                      kind: "combatant",
                      combatantId: outcomes[0]?.targetId,
                    },
                    affectedTargetIds: outcomes.map(({ targetId }) => targetId),
                    objectIgnitionFacts: [],
                  },
                },
              }),
        } as BattleFill;
      },
    };
  }

  function readUse(
    hole: HoleOf<"triggeredUseDecision"> | HoleOf<"unitFeatureDecision">,
  ): Reading {
    const decide = (value: "use" | "decline") =>
      hole.kind === "unitFeatureDecision"
        ? unitFeatureDecisionFill(hole, value)
        : triggeredUseDecisionFill(hole, value);
    const decider = "actorId" in hole ? String(hole.actorId) : "attacker";
    if (hole.label === USE_HORDE_BREAKER)
      return {
        decider,
        asks: hole.label,
        indexes: [],
        fact: "Horde Breaker is offered. The battle knows no positions, so the table must know that nobody else stands within 5 feet",
        fill: () => decide("decline"),
      };
    const row = {
      [USE_GRAZE]: { use: "deal", decline: "decline" },
      [USE_PUSH]: { use: "10", decline: "0" },
      [USE_SAVAGE_ATTACKER]: { use: "twice", decline: "decline" },
    }[hole.label];
    if (row === undefined) throw new Error(`Untranslated use ${hole.label}`);
    const pushes = hole.label === USE_PUSH;
    const found = find(
      pushes ? isLegal("0", "5", "10") : isLegal(row.use, row.decline),
    );
    return {
      decider,
      asks: hole.label,
      // The distances are the next question.
      ...(pushes ? {} : { options: [row.use, row.decline] }),
      indexes: place(found),
      fill: () =>
        decide(found?.step.answer === row.decline ? "decline" : "use"),
    };
  }

  function readWard(hole: HoleOf<"targetingSaveInterdictionOutcome">): Reading {
    const who = String(hole.triggeringCombatantId);
    const found = find(byRoller("save", who, "Sanctuary"));
    const failed = found !== undefined && !saved(found.step);
    const next = failed ? find(isLegal("lose the attack")) : undefined;
    return {
      decider: who,
      asks: "save wis against Sanctuary",
      ...(failed
        ? { options: [...hole.choices.map(String), "lose the attack"] }
        : {}),
      indexes: [...place(found), ...place(next)],
      check() {
        if (hole.dc.kind === "caster_spell_save_dc")
          differ(
            "d",
            `the battle names the DC only as ${hole.sourceCombatantId}'s spell save DC`,
          );
        else if (found?.step.kind === "save")
          compare("a", "the DC", found.step.dc, dcOf(hole));
        if (found !== undefined)
          compare(
            "a",
            "the dice added to the save",
            asSet(addedDice(found.step)),
            asSet(
              (hole.d20RollModifiers ?? []).map(({ delta }) =>
                deltaInWords(delta),
              ),
            ),
          );
        if (failed)
          differ("c", "the failed save and the new target are one answer");
      },
      fill() {
        if (found === undefined) throw new Error("No ward in the scene.");
        const outcome = {
          succeeded: saved(found.step),
          d20TestRoll: {
            tag: "single" as const,
            naturalD20: DieRollResult(natural(found.step)),
          },
        };
        const target = next?.step.answer;
        const attack = "attack" in hole ? hole.attack : undefined;
        return {
          kind: "targetingSaveInterdictionOutcome",
          holeId: hole.holeId,
          value: !failed
            ? outcome
            : {
                ...outcome,
                failedOutcome:
                  target === undefined || target === "lose the attack"
                    ? { kind: "loseAttackOrSpell" }
                    : {
                        kind: "newTarget",
                        targetId: combatantId(target),
                        replacementTargetKind: "attackRoll",
                        spatialFacts: [
                          ...(attack === undefined
                            ? []
                            : [
                                attackTargetDistanceSpatialFact(
                                  attack.actorId,
                                  combatantId(target),
                                  attack.selection,
                                  movementFeet(5),
                                ),
                              ]),
                          ...damageSourceFacts(hole),
                        ],
                      },
              },
        } as BattleFill;
      },
    };
  }

  /** The Reactions of one window, by the creature that may take them. */
  function readWindow(
    choices: readonly BattleInterruptProcedureChoice[],
  ): readonly {
    readonly who: string;
    readonly names: readonly string[];
    readonly choiceNamed: (
      name: string,
    ) => BattleInterruptProcedureChoice | undefined;
  }[] {
    const nameOf = (choice: BattleInterruptProcedureChoice): string => {
      if (choice.kind === "reactionModifier")
        return choice.modifier.kind === "attackDamageReduction"
          ? "uncannyDodge"
          : choice.modifier.kind;
      const { subject } = choice;
      if (subject.command !== "castTriggeredReactionSpell")
        return subject.command;
      const spell = table.invocationOf(
        interruptChoiceResponderId(choice),
        subject.procedureRef,
      );
      const name = REACTION_SPELLS[spell?.spellId ?? ""] ?? "unknown spell";
      return spell?.tag === "spellSlot" && name === "shield"
        ? "shield from a slot"
        : name;
    };
    const responders = [
      ...new Set(choices.map((choice) => interruptChoiceResponderId(choice))),
    ];
    return responders.map((responder) => {
      const own = choices.filter(
        (choice) => interruptChoiceResponderId(choice) === responder,
      );
      return {
        who: String(responder),
        names: own.map(nameOf),
        choiceNamed: (name) => own.find((choice) => nameOf(choice) === name),
      };
    });
  }

  function selection(
    choice: BattleInterruptProcedureChoice,
  ): BattleInterruptProcedureSelection {
    if (choice.kind === "reactionModifier")
      return {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        fills: [],
      };
    const { subject } = choice;
    if (subject.command !== "castTriggeredReactionSpell")
      throw new Error(`Untranslated Reaction ${subject.command}`);
    return {
      kind: "castTriggeredReactionSpell",
      procedureRef: subject.procedureRef,
      fills: table.factFills(choice.initialHoles),
    };
  }

  /** Marks the steps that one question answers, and what it overtook. */
  function settleSteps(indexes: readonly number[]) {
    const last = Math.max(-1, ...indexes);
    for (let index = range.from; index < last; index += 1) {
      const step = steps[index];
      if (
        step !== undefined &&
        isQuestion(step) &&
        !answered.has(index) &&
        !indexes.includes(index)
      )
        overtaken.set(index, stepName(steps[last] as Step, last));
    }
    for (const index of indexes) {
      const before = overtaken.get(index);
      if (before !== undefined && !answered.has(index))
        differ(
          "c",
          `asked after ${before}, which the scene has later`,
          stepName(steps[index] as Step, index),
        );
      overtaken.delete(index);
      answered.add(index);
    }
  }

  /** Records the question, compares it with its steps and gives the answer. */
  function record(reading: Reading) {
    const { decider, asks, options = [], indexes, fact } = reading;
    const asked = indexes.map((index) => steps[index]).filter(isQuestionStep);
    at = asked[0]?.id ?? at;
    questions.push({
      decider,
      asks,
      options: asSet(options),
      steps: asked.map(({ id }) => id),
    });
    if (asked.length === 0) {
      if (fact === undefined)
        differ("b", `a question the scene doesn't have: ${decider}, ${asks}`);
      else differ("d", fact);
    }
    for (const step of asked)
      if (isChoice(step)) compare("b", "who decides", step.decider, decider);
    const legal = asked.filter(isChoice).flatMap(({ legal: set }) => set);
    if (options.length > 0 && legal.length > 0)
      compare("b", "the options", words(legal), words(options));
    reading.check?.();
  }

  /** The save of a Cleric that the shared damage dropped is never asked. */
  function unaskedConcentrationSave(
    meantFor: string,
  ): BattleRuntimeTransactionOperation | undefined {
    const next = table.frontier();
    return meantFor === "a1.share.concentration" && next?.kind === "holes"
      ? {
          kind: "ordinarySubject",
          subject: next.replaySubject,
          fills: [
            {
              kind: "concentrationSavingThrow",
              holeId: holeId(
                "battle:concentration:saving-throw:cleric:shared-with:rogue",
              ),
              value: { succeeded: true, withoutRoll: true },
            },
          ],
        }
      : undefined;
  }

  /** The frozen wrong answer, in the form the battle takes. */
  function frozenWrongAnswer({
    submitted: { meantFor, answer },
  }: WrongAnswer): BattleRuntimeTransactionOperation {
    // A question that this scene never asks was asked before it, or has no step.
    const operation: BattleRuntimeTransactionOperation | undefined =
      given.get(meantFor) ??
      (typeof answer === "string"
        ? undefined
        : (given.get(
            meantFor.includes("concentration")
              ? "cleric: Concentration save"
              : "before",
          ) ?? unaskedConcentrationSave(meantFor)));
    if (operation === undefined && !everOffered.has(String(answer)))
      throw new Error(`Nothing was ever asked as ${meantFor}.`);
    const next = table.frontier();
    if (operation === undefined || operation.kind === "interruptDecision") {
      const hole =
        operation?.fill.holeId ??
        (next?.kind === "interruptDecision"
          ? next.decisionHole.holeId
          : holeId("battle:interrupt:decision"));
      const choice = everOffered.get(String(answer));
      const responderId = combatantId("rogue");
      return {
        kind: "interruptDecision",
        fill: {
          kind: "interruptDecision",
          holeId: hole,
          value:
            choice === undefined
              ? { kind: "decline", responderId }
              : { kind: "resolve", responderId, choice },
        },
      };
    }
    // The same answer with the number that the scene gives.
    const rolled = Number(answer);
    const d20TestRoll = {
      tag: "single" as const,
      naturalD20: DieRollResult(rolled),
    };
    return {
      ...operation,
      fills: operation.fills.map((fill): BattleFill => {
        if (fill.kind === "concentrationSavingThrow")
          return { ...fill, value: { succeeded: rolled >= 8, d20TestRoll } };
        if (fill.kind === "savingThrowOutcome")
          return {
            ...fill,
            value: {
              ...fill.value,
              outcomes: fill.value.outcomes.map(({ targetId }) => ({
                targetId,
                succeeded: rolled >= 15,
                d20TestRoll,
              })),
            },
          } as BattleFill;
        return fill;
      }),
    };
  }
  function tryFrozenWrongAnswer(answer: WrongAnswer) {
    const before = face();
    const reason = table.refusal(frozenWrongAnswer(answer));
    refused = reason;
    compare("a", "the battle after the wrong answer", before, face());
  }

  function give(
    operation: BattleRuntimeTransactionOperation,
    reading: Pick<Reading, "decider" | "asks" | "indexes">,
  ) {
    const names = reading.indexes.map((index) =>
      stepName(steps[index] as Step, index),
    );
    if (
      wrong !== undefined &&
      wrong.kind !== "sent twice" &&
      names.includes(wrong.at)
    )
      tryFrozenWrongAnswer(wrong);
    for (const name of [`${reading.decider}: ${reading.asks}`, ...names])
      given.set(name, operation);
    if (wrongAnswers) tryWrongAnswers(operation);
    if (restart) tryRestart();
    table.submit(operation);
    lastOperation = operation;
  }

  /** What the open question and every sheet look like from outside. */
  const face = () => ({
    question: JSON.stringify(table.frontier()),
    sheets: JSON.stringify(stage?.order.map((who) => table.sheetOf(who))),
  });

  function tryRestart() {
    const before = face();
    const once = table.restart();
    const twice = table.restart();
    compare("a", "the battle after two restarts", before, face());
    if (!isDeepStrictEqual(deserialize(once), deserialize(twice)))
      differ("a", "the second save holds something else than the first");
  }

  function tryWrongAnswers(right: BattleRuntimeTransactionOperation) {
    const before = face();
    const another = holeId("battle:another-question");
    const wrong: (readonly [string, BattleRuntimeTransactionOperation])[] = [];
    if (right.kind === "ordinarySubject") {
      wrong.push([
        "an answer to another question",
        {
          ...right,
          fills: right.fills.map((fill) => ({ ...fill, holeId: another })),
        },
      ]);
      const [fill] = right.fills;
      if (fill?.kind === "rolledDice") {
        const spoiled = ({ results }: (typeof fill.value)[number]) =>
          rolledDiceGroup(results.map(() => 99));
        const [first, ...others] = fill.value;
        wrong.push([
          "a die that shows 99",
          {
            ...right,
            fills: [
              { ...fill, value: [spoiled(first), ...others.map(spoiled)] },
            ],
          },
        ]);
      }
      // The battle says that this save fails without a roll.
      if (
        fill?.kind === "savingThrowOutcome" &&
        fill.value.outcomes.some(
          (outcome) =>
            "withoutRoll" in outcome &&
            outcome.withoutRoll === true &&
            !outcome.succeeded,
        )
      )
        wrong.push([
          "a success where only a failure is possible",
          {
            ...right,
            fills: [
              {
                ...fill,
                value: {
                  ...fill.value,
                  outcomes: fill.value.outcomes.map((outcome) => ({
                    ...outcome,
                    succeeded: true,
                  })),
                },
              } as BattleFill,
            ],
          },
        ]);
    } else {
      const passer = stage?.order.find(
        (who) =>
          !(
            table.frontier() as { decisionHole?: HoleOf<"interruptDecision"> }
          ).decisionHole?.eligibleResponders.includes(combatantId(who)),
      );
      if (passer !== undefined)
        wrong.push([
          "a Reaction of somebody who has none",
          {
            kind: "interruptDecision",
            fill: {
              ...right.fill,
              value: { kind: "decline", responderId: combatantId(passer) },
            },
          },
        ]);
    }
    if (lastOperation !== null)
      wrong.push(["the last answer sent again", lastOperation]);
    for (const [what, operation] of wrong) {
      const refused = table.refusal(operation);
      if (refused === null)
        differ("a", `${what} is accepted instead of refused`);
      else if (refused.startsWith("defect"))
        differ("a", `${what} causes a ${refused}`);
      compare("a", `the battle after ${what}`, before, face());
    }
  }

  /** Answers the open question, and says what it was. */
  function answerNext(act: Act | null) {
    for (const label of table.tellFacts())
      differ("d", `the table answers "${label}"`);
    const next = table.frontier();
    if (next === null) return;
    compareWhileOpen(range.from, range.to);
    if (next.kind === "interruptDecision") {
      const windows = readWindow(next.choices);
      const read = windows.map((window) => ({
        window,
        found: find(
          (step): step is ChoiceStep =>
            isChoice(step) &&
            step.decider === window.who &&
            step.legal.includes("decline") &&
            step.legal.some(
              (option) => option !== "decline" && window.names.includes(option),
            ),
        ),
      }));
      const first = read.find(({ found }) => found !== undefined) ?? read[0];
      if (first === undefined) throw new Error("A window without Reactions.");
      if (windows.length > 1)
        differ(
          "c",
          `one window asks ${windows.map(({ who }) => who).join(", ")}`,
        );
      const { window, found } = first;
      record({
        decider: window.who,
        asks: `Reaction to ${next.trigger}`,
        options: [...window.names, "decline"],
        indexes: place(found),
        fill: () => {
          throw new Error("A window takes a decision.");
        },
      });
      const answer = found?.step.answer ?? "decline";
      const choice =
        answer === "decline" ? undefined : window.choiceNamed(answer);
      if (answer !== "decline" && choice === undefined)
        throw new Error(`${window.who} isn't offered ${answer}.`);
      for (const name of window.names) {
        const offered = window.choiceNamed(name);
        if (offered !== undefined) everOffered.set(name, selection(offered));
      }
      give(
        {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            next.decisionHole,
            choice === undefined
              ? { kind: "decline", responderId: combatantId(window.who) }
              : {
                  kind: "resolve",
                  responderId: combatantId(window.who),
                  choice: selection(choice),
                },
          ),
        },
        { decider: window.who, asks: "Reaction", indexes: place(found) },
      );
      settleSteps(place(found));
      return;
    }
    const readings = next.holes.map((hole) => readHole(hole, act));
    if (readings.length > 1)
      differ(
        "c",
        `${readings.length} questions are open together: ${readings.map(({ decider, asks }) => `${decider}, ${asks}`).join("; ")}`,
      );
    const [reading] = [...readings].sort(
      (left, right) =>
        Math.min(Infinity, ...left.indexes) -
        Math.min(Infinity, ...right.indexes),
    );
    if (reading === undefined) throw new Error("No question is open.");
    record(reading);
    give(
      {
        kind: "ordinarySubject",
        subject: next.replaySubject,
        fills: [reading.fill()],
      },
      reading,
    );
    reading.after?.();
    settleSteps(reading.indexes);
  }

  /** A choice that the battle offers as acts of the turn, not as a question. */
  function choiceOfActs(step: ChoiceStep, index: number) {
    const acts = table.acts();
    const named = acts.flatMap(({ subject }): readonly string[] => {
      if (step.id === "a1.nick")
        return subject.tag === "attackActionOffHandAttack" ? ["attack"] : [];
      if (subject.tag === "bonusActionStandardAction") return [subject.action];
      if (subject.tag === "unitFeature") return ["steadyAim"];
      return subject.tag.startsWith("bonusAction") ? [subject.tag] : [];
    });
    if (named.length === 0) return;
    at = step.id;
    const options = [...new Set([...named, "decline"])];
    questions.push({
      decider: String(table.actor()),
      asks: "an act of the turn",
      options: asSet(options),
      steps: [step.id],
    });
    differ(
      "d",
      "the battle offers this as acts of the turn, not as a question",
    );
    compare("b", "who decides", step.decider, String(table.actor()));
    compare("b", "the options", words(step.legal), words(options));
    if (step.answer === "disengage")
      table.begin({ act: "disengage", by: step.decider });
    settleSteps([index]);
  }

  const starts = steps.flatMap((step, index) =>
    stage.acts[stepName(step, index)] === undefined ? [] : [index],
  );
  const bounds = [...new Set([0, ...starts, steps.length])];
  for (const [place_, from] of bounds.slice(0, -1).entries()) {
    range.from = from;
    range.to = bounds[place_ + 1] ?? steps.length;
    at = stepName(steps[from] as Step, from);
    let act: Act | null = null;
    for (const next of stage.acts[at] ?? []) {
      act = next;
      table.begin(next, stage.falling);
      for (let asked = 0; !table.settled(); asked += 1) {
        if (asked > 40) throw new Error(`${scene.id} never ends.`);
        answerNext(act);
      }
    }
    // The table reports what its map shows: more than 60 feet between the rings.
    if (
      scene.start["effect.wardingBond"] === "active" &&
      table.spellLasts("wardingBond") &&
      seen.apart("rogue", "cleric") > 60
    ) {
      differ(
        "d",
        "the table reports that the rings are more than 60 feet apart, after the attack",
      );
      table.begin({ act: "tooFarApart" });
    }
    for (let index = range.from; index < range.to; index += 1) {
      const step = steps[index] as Step;
      if (isChoice(step) && !answered.has(index)) choiceOfActs(step, index);
    }
    for (let index = range.from; index < range.to; index += 1) {
      const step = steps[index] as Step;
      if (isQuestion(step) && !answered.has(index))
        differ("b", "the battle never asks this", step.id);
      if ("then" in step && step.then !== undefined)
        expected = { ...expected, ...step.then } as typeof expected;
    }
    at = `after ${stepName(steps[range.to - 1] as Step, range.to - 1)}`;
    if (range.to < steps.length)
      for (const [key, value] of Object.entries(expected))
        compare("a", key, value, seen.read(key as Key));
  }

  if (wrong?.kind === "sent twice") tryFrozenWrongAnswer(wrong);
  at = "end";
  const end = seen.all();
  const frozen = { ...scene.start, ...scene.end } as Record<string, Value>;
  for (const [key, value] of Object.entries(frozen))
    compare("a", key, value, end[key as Key]);
  for (const change of unlistedChanges(scene, sheetsAtStart, table)) {
    const reason = IMPLIED[scene.id]?.[change.split(": ")[0] ?? ""];
    if (reason === undefined)
      differ("a", `a change that the scene doesn't have: ${change}`);
    else differ("d", `${change}: ${reason}`);
  }
  if (late.size > 0)
    differ(
      "c",
      `booked only when the act goes on or ends: ${[...late].sort().join(", ")}`,
      "costs",
    );
  return {
    questions,
    differences,
    end,
    ...(refused === undefined ? {} : { refused }),
  };
}

function isQuestionStep(step: Step | undefined): step is QuestionStep {
  return step !== undefined && isQuestion(step);
}

/** Every list of creatures of an allowed length, in the scene's spelling. */
function listsOf(
  creatures: readonly string[],
  least: number,
  most: number,
): readonly string[] {
  const lists = creatures.reduce<readonly (readonly string[])[]>(
    (all, creature) => [...all, ...all.map((list) => [...list, creature])],
    [[]],
  );
  return lists
    .filter(({ length }) => length >= least && length <= most)
    .map((list) => list.join(", "));
}

/**
 * The same scene with one expected value changed, once for each value that the
 * driver compares. A driver that compares it must report something new.
 */
export function withOneWrongValue(
  scene: Scene,
): readonly { readonly what: string; readonly scene: Scene }[] {
  const changed = (value: Value): Value =>
    typeof value === "number"
      ? value + 1
      : typeof value === "boolean"
        ? !value
        : typeof value === "string"
          ? `not ${value}`
          : [...value, "Blinded"];
  const withStep = (index: number, step: Step): Scene => ({
    ...scene,
    steps: scene.steps.map((old, place) => (place === index ? step : old)),
  });
  return [
    ...Object.entries({ ...scene.start, ...scene.end }).map(([key, value]) => ({
      what: `end ${key}`,
      scene: {
        ...scene,
        end: { ...scene.end, [key]: changed(value as Value) } as State,
      },
    })),
    ...scene.steps.flatMap((step, index) => {
      if (step.step === "choice")
        return [
          {
            what: `${step.id} has one option more`,
            scene: withStep(index, {
              ...step,
              legal: [...step.legal, "something else"],
            }),
          },
          {
            what: `${step.id} is decided by somebody else`,
            scene: withStep(index, {
              ...step,
              decider: step.decider === "tough" ? "rogue" : "tough",
            }),
          },
        ];
      if (step.step !== "roll") return [];
      const added = {
        what: `${step.id} adds a die`,
        scene: withStep(index, {
          ...step,
          add: [
            ...(step.add ?? []),
            { from: "nothing", amount: 1, die: "1d4" as const },
          ],
        }),
      };
      if (step.kind === "dice")
        return [
          {
            what: `${step.id} rolls other dice`,
            scene: withStep(index, { ...step, dice: `1${step.dice}` }),
          },
        ];
      if (step.kind === "attack")
        return [
          added,
          {
            what: `${step.id} meets another Armor Class`,
            scene: withStep(index, { ...step, ac: step.ac + 1 }),
          },
          {
            what: `${step.id} has another bonus`,
            scene: withStep(index, {
              ...step,
              add: [...(step.add ?? []), { from: "nothing", amount: 1 }],
            }),
          },
        ];
      return [
        added,
        {
          what: `${step.id} has another DC`,
          scene: withStep(index, { ...step, dc: step.dc + 1 }),
        },
      ];
    }),
  ];
}
