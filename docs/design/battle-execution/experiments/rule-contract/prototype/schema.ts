// What a rule author may write. A rule is JSON made of five kinds of statement.
// Every place accepts only the words that mean something there, so a misplaced
// cost, decider or participant does not decode.
import { Schema } from "effect";

// ---- The types a decoded rule has ----

/** Who a pattern accepts. `another` is anyone but the bearer. */
export type Who = "me" | "source" | "another" | "anyone";
/** `me` has this rule. `source` began it. The rest are bound by the event. */
export type Ref =
  | "me"
  | "source"
  | "attacker"
  | "target"
  | "dealer"
  | "creature"
  | "caster";
export type Spell = "this_spell" | "any" | Readonly<{ id: string }>;
export type WeaponPattern =
  | "this_item"
  | "any"
  | Readonly<{ is: "melee" | "light"; but?: "this_item" }>;
export type Pattern =
  | Readonly<{
      kind: "attack_aimed" | "attack_hit" | "attack_missed" | "attack_over";
      attacker: Who;
      target: Who;
      weapon: WeaponPattern;
    }>
  | Readonly<{ kind: "damage_taken"; target: Who }>
  | Readonly<{ kind: "damage_dealt"; dealer: Who; target: Who }>
  | Readonly<{ kind: "drops_to_0" | "turn_ends" | "falls"; creature: Who }>
  | Readonly<{ kind: "spell_cast"; spell: Spell; caster: Who; target: Who }>;
export type EventKind = Pattern["kind"];

export type Condition =
  | Readonly<{ kind: "sees"; who: Ref; whom: Ref }>
  | Readonly<{
      kind: "within_feet" | "beyond_feet";
      from: Ref;
      to: Ref;
      feet: number;
    }>
  | Readonly<{ kind: "at_0_hit_points"; who: Ref }>
  | Readonly<{ kind: "is_humanoid"; who: Ref }>
  | Readonly<{ kind: "is_large_or_smaller"; who: Ref }>;

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";
const abilities = ["str", "dex", "con", "int", "wis", "cha"] as const;
const damageTypes = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
] as const;
export type DamageType = (typeof damageTypes)[number];
export type Amount =
  | Readonly<{ kind: "attack_ability_modifier" }>
  | Readonly<{ kind: "same_as_damage_taken" }>
  | Readonly<{
      kind: "dice";
      count: number;
      sides: number;
      plus: number;
      /** So many dice more for each slot level above the spell's own. */
      morePerSlotLevel?: number;
    }>;
export type Span = Readonly<{ amount: number; unit: "minute" | "hour" }>;
export type Lasts =
  /** Until the attack or the fall that this answers is over. */
  | Readonly<{ kind: "this_attack" | "this_fall" }>
  | Readonly<{ kind: "until_start_of_next_turn"; of: Ref }>
  | Readonly<{ kind: "until_end_of_turn" }>
  | Readonly<{ kind: "timed"; value: Span }>
  | Readonly<{ kind: "concentration"; upTo: Span }>;

/**
 * How a `casting` is paid for is the creature's affair: a slot or a free use.
 * A `use` is one of the uses that the creature's sheet has for this rule.
 */
export type Cost = "reaction" | "bonus_action" | "casting" | "use";
/** "You can", and its price. A price cannot be written without a decider. */
export type May = Readonly<{ by: Ref; pay: "nothing" | readonly Cost[] }> &
  Limit;
/** Rules that name the same limit share it. */
type Limit = Readonly<{ oncePerTurn?: string }>;
/** Up to so many of the creatures that the event concerns, as `by` chooses. */
export type Some = Readonly<{ some: Ref; upTo: number; by: Ref }>;
export type Operation =
  | Readonly<{
      kind: "damage";
      dealer: Ref | "nobody";
      to: Ref;
      amount: Amount;
      type: DamageType | "weapon_damage_type" | "untyped";
    }>
  | Readonly<{
      kind: "save";
      who: Ref;
      ability: Ability;
      dc: Readonly<{ kind: "spell_save_dc"; of: Ref }>;
      onFail: readonly Operation[];
      /** `half_damage` is half of what a failed save would take. */
      onSuccess: readonly Operation[] | "half_damage";
    }>
  | Readonly<{
      kind: "begin";
      on: Ref | Some;
      lasts: Lasts;
      statements: readonly Statement[];
    }>
  /** Up to so many feet, as `by` chooses. */
  | Readonly<{ kind: "push"; who: Ref; awayFrom: Ref; upTo: number; by: Ref }>
  | Readonly<{ kind: "end_this" }>
  /** The event that this rule answers does not happen. */
  | Readonly<{ kind: "cancel" }>
  | Readonly<{
      kind: "choose";
      by: Ref;
      options: readonly Readonly<{
        name: string;
        do: readonly Operation[];
      }>[];
    }>
  /** One attack, at a creature within reach that `by` chooses. */
  | Readonly<{
      kind: "attack";
      by: Ref;
      weapon: "this_item" | "of_this_attack";
      at: "another" | "anyone";
      orNobody?: true;
      /** Unless that modifier is negative. */
      withoutModifier?: true;
    }>
  | Readonly<{ kind: "take"; action: "dash" | "disengage" | "hide"; who: Ref }>
  | Readonly<{ kind: "stay_at_1"; who: Ref }>;

export type Option = Readonly<{
  kind: "option";
  name: string;
  pay: readonly Cost[];
  do: readonly Operation[];
}> &
  Limit;
export type D20Roll = "attack_roll" | "saving_throw";
export type Given =
  | Readonly<{ kind: "modify_ac"; bonus: number }>
  | Readonly<{ kind: "modify_saving_throws"; bonus: number }>
  | Readonly<{
      kind: "roll_with_die";
      on: readonly D20Roll[];
      sign: "+" | "-";
      sides: number;
    }>
  | Readonly<{ kind: "advantage"; on: readonly ["attack_roll"] }>
  | Readonly<{ kind: "resistance"; to: "all" | DamageType }>
  | Readonly<{ kind: "condition"; condition: "paralyzed" }>
  | Readonly<{ kind: "no_speed" }>
  /** Something the bearer may do on its turn, whenever it likes. */
  | Option;
export type Response = Readonly<{
  kind: "before" | "after";
  event: Pattern;
  if?: readonly Condition[];
  /** Owed now, and done after everything else that the attack causes. */
  wait?: "until_the_attack_is_over";
  may?: May;
  do: readonly Operation[];
}>;
export type Change = Readonly<{
  kind: "change";
  while?: readonly Condition[];
}> &
  (
    | Readonly<{
        amount: "damage_taken";
        from: "this_attack" | "this_fall" | Readonly<{ spell: Spell }>;
        by: "half_damage" | "no_damage";
      }>
    | Readonly<{
        amount: "damage_dice";
        from: "this_attack";
        by: Readonly<{ kind: "roll_again"; use: "either" }>;
      }>
  );
/** `give` and `change` concern the creature that has the rule. */
export type Statement =
  | Readonly<{ kind: "give"; effect: Given; while?: readonly Condition[] }>
  | Response
  | Change
  | Readonly<{
      kind: "end";
      when: readonly Condition[] | Pattern;
    }>;
/** Whom a casting concerns. Without either it is the caster, or the trigger. */
export type SpellHeader = Readonly<{
  level: number;
  time: "action" | "bonus_action" | "reaction";
  /** A target that fails a condition can't be chosen. Nothing is cast then. */
  targets?: Readonly<{
    who: "anyone" | "another";
    upTo: number;
    morePerSlotLevel?: number;
    if?: readonly Condition[];
  }>;
  /** Every creature within `radius` feet of a point at most `within` away. */
  area?: Readonly<{ radius: number; within: number }>;
}>;
export type Rule = Readonly<{
  id: string;
  name: string;
  srd: readonly Readonly<{ quote: string; at: string }>[];
  /** Sentences of the text that this vocabulary cannot say. For readers only. */
  omits: readonly string[];
  spell?: SpellHeader;
  statements: readonly Statement[];
}>;

// ---- Where each word has a meaning ----

type Scope = Readonly<{
  /** Written in a spell, so a casting and "this spell" exist. */
  spell: boolean;
  /** `held` came with the creature or its item. The others were begun. */
  life: "held" | "begun" | "begun_for_attack" | "begun_for_fall";
}>;

const roles = {
  attack_aimed: ["attacker", "target"],
  attack_hit: ["attacker", "target"],
  attack_missed: ["attacker", "target"],
  attack_over: ["attacker", "target"],
  // The same moment. Damage that no creature deals is taken and not dealt.
  damage_taken: ["target"],
  damage_dealt: ["dealer", "target"],
  drops_to_0: ["creature"],
  turn_ends: ["creature"],
  falls: ["creature"],
  spell_cast: ["caster", "target"],
} as const satisfies Record<EventKind, readonly Ref[]>;
/** The events that stand still while they are only proposed. */
const proposed = [
  "attack_aimed",
  "attack_hit",
  "spell_cast",
  "drops_to_0",
  "falls",
] as const satisfies readonly EventKind[];
const facts = [
  "attack_hit",
  "attack_missed",
  "attack_over",
  "damage_taken",
  "damage_dealt",
  "turn_ends",
  "spell_cast",
] as const satisfies readonly EventKind[];
/** What can fail to happen altogether, and not only turn into something else. */
const cancellable: readonly EventKind[] = ["attack_aimed", "spell_cast"];
/** One happening can concern several creatures. */
const many: readonly EventKind[] = ["spell_cast", "falls"];
const isAttack = (event: EventKind | undefined) =>
  event === "attack_aimed" ||
  event === "attack_hit" ||
  event === "attack_missed" ||
  event === "attack_over";
const isDamage = (event: EventKind | undefined) =>
  event === "damage_taken" || event === "damage_dealt";

const nonEmpty = <S extends Schema.Top>(item: S) =>
  Schema.Array(item).check(Schema.isMinLength(1));
const naturalNumber = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
const span = Schema.Struct({
  amount: naturalNumber,
  unit: Schema.Literals(["minute", "hour"]),
});
const only = (value: string) => Schema.Literal(value);
const when = <A>(applies: boolean, ...items: readonly A[]): readonly A[] =>
  applies ? items : [];

const spellWord = (scope: Scope) => {
  const named = Schema.Struct({ id: Schema.NonEmptyString });
  return scope.spell ? Schema.Union([only("this_spell"), named]) : named;
};
const isBegun = (scope: Scope) => scope.life !== "held";

function pattern(event: EventKind, scope: Scope) {
  const who = Schema.Literals([
    "me",
    ...when(isBegun(scope), "source" as const),
    "another",
    "anyone",
  ]);
  const participants = Object.fromEntries(
    roles[event].map((role) => [role, who] as const),
  );
  const extra: Record<string, Schema.Top> = {};
  // A spell has no item, so only the others can speak of one.
  if (isAttack(event))
    extra.weapon = Schema.Union([
      Schema.Literals([...when(!scope.spell, "this_item" as const), "any"]),
      Schema.Struct({
        is: Schema.Literals(["melee", "light"]),
        ...(scope.spell ? {} : { but: Schema.optionalKey(only("this_item")) }),
      }),
    ]);
  if (event === "spell_cast")
    extra.spell = Schema.Union([only("any"), spellWord(scope)]);
  return Schema.Struct({ kind: only(event), ...participants, ...extra });
}

const refs = (scope: Scope, event?: EventKind) =>
  Schema.Literals([
    "me",
    ...when(isBegun(scope), "source" as const),
    ...(event ? roles[event] : []),
  ] satisfies Ref[]);

function condition(ref: Schema.Top) {
  return Schema.Union([
    Schema.Struct({ kind: only("sees"), who: ref, whom: ref }),
    Schema.Struct({
      kind: Schema.Literals(["within_feet", "beyond_feet"]),
      from: ref,
      to: ref,
      feet: naturalNumber,
    }),
    Schema.Struct({ kind: only("at_0_hit_points"), who: ref }),
    Schema.Struct({
      kind: Schema.Literals(["is_humanoid", "is_large_or_smaller"]),
      who: ref,
    }),
  ]);
}

function amount(scope: Scope, event: EventKind | undefined) {
  return Schema.Union([
    Schema.Struct({
      kind: only("dice"),
      count: naturalNumber,
      sides: naturalNumber,
      plus: Schema.Int,
      // What a casting has begun no longer knows its slot.
      ...(scope.spell && !isBegun(scope)
        ? { morePerSlotLevel: Schema.optionalKey(naturalNumber) }
        : {}),
    }),
    ...when(
      isAttack(event),
      Schema.Struct({ kind: only("attack_ability_modifier") }),
    ),
    ...when(
      isDamage(event),
      Schema.Struct({ kind: only("same_as_damage_taken") }),
    ),
  ]);
}

/** `event` is absent in an option, which answers nothing. */
function operation(
  scope: Scope,
  event: EventKind | undefined,
  isBefore: boolean,
): Schema.Codec<Operation, unknown> {
  const ref = refs(scope, event);
  const inside = Schema.Array(
    Schema.suspend(() => operation(scope, event, isBefore)),
  );
  const begin = (lasts: Schema.Top, life: Scope["life"]): Schema.Top =>
    Schema.Struct({
      kind: only("begin"),
      on: many.includes(event!)
        ? Schema.Union([
            ref,
            Schema.Struct({ some: ref, upTo: naturalNumber, by: ref }),
          ])
        : ref,
      lasts,
      statements: nonEmpty(
        Schema.suspend(() => statement({ spell: scope.spell, life })),
      ),
    });
  return Schema.Union([
    Schema.Struct({
      kind: only("damage"),
      dealer: Schema.Union([ref, only("nobody")]),
      to: ref,
      amount: amount(scope, event),
      type: Schema.Literals([
        ...damageTypes,
        "untyped",
        ...when(isAttack(event), "weapon_damage_type" as const),
      ]),
    }),
    Schema.Struct({
      kind: only("save"),
      who: ref,
      ability: Schema.Literals(abilities),
      dc: Schema.Struct({ kind: only("spell_save_dc"), of: ref }),
      onFail: inside,
      onSuccess: Schema.Union([inside, only("half_damage")]),
    }),
    Schema.Struct({
      kind: only("push"),
      who: ref,
      awayFrom: ref,
      upTo: naturalNumber.check(Schema.isMultipleOf(5)),
      by: ref,
    }),
    Schema.Struct({
      kind: only("choose"),
      by: ref,
      options: Schema.Array(
        Schema.Struct({ name: Schema.NonEmptyString, do: inside }),
      ).check(Schema.isMinLength(2)),
    }),
    Schema.Struct({
      kind: only("attack"),
      by: ref,
      weapon: Schema.Literals([
        ...when(!scope.spell, "this_item" as const),
        ...when(isAttack(event), "of_this_attack" as const),
      ]),
      at: Schema.Literals(["another", "anyone"]),
      orNobody: Schema.optionalKey(Schema.Literal(true)),
      withoutModifier: Schema.optionalKey(Schema.Literal(true)),
    }),
    Schema.Struct({
      kind: only("take"),
      action: Schema.Literals(["dash", "disengage", "hide"]),
      who: ref,
    }),
    begin(
      Schema.Union([
        Schema.Struct({ kind: only("until_start_of_next_turn"), of: ref }),
        Schema.Struct({ kind: only("until_end_of_turn") }),
        Schema.Struct({ kind: only("timed"), value: span }),
        Schema.Struct({ kind: only("concentration"), upTo: span }),
      ]),
      "begun",
    ),
    ...when(
      event === "attack_hit",
      begin(Schema.Struct({ kind: only("this_attack") }), "begun_for_attack"),
    ),
    ...when(
      event === "falls",
      begin(Schema.Struct({ kind: only("this_fall") }), "begun_for_fall"),
    ),
    ...when(
      isBefore && cancellable.includes(event!),
      Schema.Struct({ kind: only("cancel") }),
    ),
    ...when(
      event === "drops_to_0",
      Schema.Struct({ kind: only("stay_at_1"), who: ref }),
    ),
    ...when(scope.life === "begun", Schema.Struct({ kind: only("end_this") })),
  ]) as never;
}

const costs = (scope: Scope) =>
  nonEmpty(
    Schema.Literals([
      "reaction",
      "bonus_action",
      "use",
      ...when(scope.spell, "casting" as const),
    ]),
  ).check(Schema.isUnique());
const limit = { oncePerTurn: Schema.optionalKey(Schema.NonEmptyString) };

function response(kind: "before" | "after", event: EventKind, scope: Scope) {
  const ref = refs(scope, event);
  return Schema.Struct({
    kind: only(kind),
    event: pattern(event, scope),
    if: Schema.optionalKey(nonEmpty(condition(ref))),
    ...(kind === "after" && isAttack(event) && event !== "attack_over"
      ? { wait: Schema.optionalKey(only("until_the_attack_is_over")) }
      : {}),
    may: Schema.optionalKey(
      Schema.Struct({
        by: ref,
        pay: Schema.Union([only("nothing"), costs(scope)]),
        ...limit,
      }),
    ),
    do: nonEmpty(operation(scope, event, kind === "before")),
  });
}

function given(scope: Scope) {
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literals(["modify_ac", "modify_saving_throws"]),
      bonus: Schema.Int,
    }),
    Schema.Struct({
      kind: only("roll_with_die"),
      on: nonEmpty(Schema.Literals(["attack_roll", "saving_throw"])),
      sign: Schema.Literals(["+", "-"]),
      sides: naturalNumber,
    }),
    Schema.Struct({
      kind: only("advantage"),
      on: Schema.Tuple([only("attack_roll")]),
    }),
    Schema.Struct({
      kind: only("resistance"),
      to: Schema.Literals(["all", ...damageTypes]),
    }),
    Schema.Struct({ kind: only("condition"), condition: only("paralyzed") }),
    Schema.Struct({ kind: only("no_speed") }),
    Schema.Struct({
      kind: only("option"),
      name: Schema.NonEmptyString,
      pay: costs(scope),
      do: nonEmpty(Schema.suspend(() => operation(scope, undefined, false))),
      ...limit,
    }),
  ]);
}

function statement(scope: Scope): Schema.Codec<Statement, unknown> {
  const lasting = {
    while: Schema.optionalKey(nonEmpty(condition(refs(scope)))),
  };
  const happening =
    scope.life === "begun_for_attack"
      ? "this_attack"
      : scope.life === "begun_for_fall"
        ? "this_fall"
        : undefined;
  const statements: Schema.Top[] = [
    Schema.Struct({ kind: only("give"), effect: given(scope), ...lasting }),
    Schema.Struct({
      kind: only("change"),
      amount: only("damage_taken"),
      from: happening
        ? only(happening)
        : Schema.Struct({ spell: spellWord(scope) }),
      by: Schema.Literals(["half_damage", "no_damage"]),
      ...lasting,
    }),
    ...when(
      happening === "this_attack",
      Schema.Struct({
        kind: only("change"),
        amount: only("damage_dice"),
        from: only("this_attack"),
        by: Schema.Struct({ kind: only("roll_again"), use: only("either") }),
        ...lasting,
      }),
    ),
  ];
  if (!happening)
    statements.push(
      ...proposed.map((event) => response("before", event, scope)),
      ...facts.map((event) => response("after", event, scope)),
    );
  if (scope.life === "begun")
    statements.push(
      Schema.Struct({
        kind: only("end"),
        when: Schema.Union([
          nonEmpty(condition(refs(scope))),
          ...facts.map((event) => pattern(event, scope)),
        ]),
      }),
    );
  return Schema.Union(statements) as never;
}

const header = {
  id: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  srd: nonEmpty(Schema.Struct({ quote: Schema.String, at: Schema.String })),
  omits: Schema.Array(Schema.String),
};
const cast = {
  level: naturalNumber,
  time: Schema.Literals(["action", "bonus_action"]),
};
const FeatureSchema = Schema.Struct({
  ...header,
  statements: nonEmpty(statement({ spell: false, life: "held" })),
});
const SpellSchema = Schema.Struct({
  ...header,
  spell: Schema.Union([
    Schema.Struct({
      ...cast,
      targets: Schema.Struct({
        who: Schema.Literals(["anyone", "another"]),
        upTo: naturalNumber,
        morePerSlotLevel: Schema.optionalKey(naturalNumber),
        if: Schema.optionalKey(
          nonEmpty(condition(Schema.Literals(["me", "target"]))),
        ),
      }),
    }),
    Schema.Struct({
      ...cast,
      area: Schema.Struct({ radius: naturalNumber, within: naturalNumber }),
    }),
    // On oneself, or whatever the trigger of the Reaction names.
    Schema.Struct({
      level: naturalNumber,
      time: Schema.Literals(["action", "bonus_action", "reaction"]),
    }),
  ]),
  statements: nonEmpty(statement({ spell: true, life: "held" })),
});

const options = { onExcessProperty: "error" } as const;
const decodeSpell = Schema.decodeUnknownSync(SpellSchema as never);
const decodeFeature = Schema.decodeUnknownSync(FeatureSchema as never);
const decoded = new Map<string, Rule>();
/** Decodes a rule. The same text is decoded once. */
export function decodeRule(json: unknown): Rule {
  const text = JSON.stringify(json);
  const known = decoded.get(text);
  if (known) return known;
  // A complaint about a feature should not be that it is no spell.
  const isSpell = typeof json === "object" && json !== null && "spell" in json;
  const rule = (isSpell ? decodeSpell : decodeFeature)(json, options) as Rule;
  decoded.set(text, rule);
  return rule;
}
