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
export type Spell = "this_spell" | Readonly<{ id: string }>;
export type Pattern =
  | Readonly<{
      kind: "attack_hit" | "attack_missed";
      attacker: Who;
      target: Who;
      weapon: "this_item" | "any";
    }>
  | Readonly<{ kind: "damage_taken"; target: Who }>
  | Readonly<{ kind: "damage_dealt"; dealer: Who; target: Who }>
  | Readonly<{ kind: "turn_ends"; creature: Who }>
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
  | Readonly<{ kind: "dice"; count: number; sides: number; plus: number }>
  | Readonly<{ kind: "half_of"; amount: Amount }>;
export type Span = Readonly<{ amount: number; unit: "minute" | "hour" }>;
export type Lasts =
  | Readonly<{ kind: "this_attack" }>
  | Readonly<{ kind: "until_start_of_next_turn"; of: Ref }>
  | Readonly<{ kind: "timed"; value: Span }>
  | Readonly<{ kind: "concentration"; upTo: Span }>;

/** How a `casting` is paid for is the creature's affair: a slot or a free use. */
export type Cost = "reaction" | "casting";
/** "You can", and its price. A price cannot be written without a decider. */
export type May = Readonly<{ by: Ref; pay: "nothing" | readonly Cost[] }>;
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
      onSuccess: readonly Operation[];
    }>
  | Readonly<{
      kind: "begin";
      on: Ref;
      lasts: Lasts;
      statements: readonly Statement[];
    }>
  /** Up to so many feet, as `by` chooses. */
  | Readonly<{ kind: "push"; who: Ref; awayFrom: Ref; upTo: number; by: Ref }>
  | Readonly<{ kind: "end_this" }>;

export type Given =
  | Readonly<{ kind: "modify_ac"; bonus: number }>
  | Readonly<{ kind: "modify_saving_throws"; bonus: number }>
  | Readonly<{
      kind: "roll_with_die";
      on: readonly ("attack_roll" | "saving_throw")[];
      sign: "+" | "-";
      sides: number;
    }>
  | Readonly<{ kind: "resistance"; to: "all" | DamageType }>
  | Readonly<{ kind: "condition"; condition: "paralyzed" }>;
export type Response = Readonly<{
  kind: "before" | "after";
  event: Pattern;
  if?: readonly Condition[];
  may?: May;
  do: readonly Operation[];
}>;
export type Change = Readonly<{
  kind: "change";
  amount: "damage_taken";
  from: "this_attack" | Readonly<{ spell: Spell }>;
  by: "half_damage" | "no_damage";
}>;
/** `give` and `change` concern the creature that has the rule. */
export type Statement =
  | Readonly<{ kind: "give"; effect: Given; while?: readonly Condition[] }>
  | Response
  | Change
  | Readonly<{
      kind: "end";
      when: readonly Condition[] | Pattern;
    }>;
export type Rule = Readonly<{
  id: string;
  name: string;
  srd: readonly Readonly<{ quote: string; at: string }>[];
  /** Sentences of the text that this vocabulary cannot say. For readers only. */
  omits: readonly string[];
  spell?: Readonly<{ level: number }>;
  statements: readonly Statement[];
}>;

// ---- Where each word has a meaning ----

type Scope = Readonly<{
  /** Written in a spell, so a casting and "this spell" exist. */
  spell: boolean;
  /** `held` came with the creature or its item. The others were begun. */
  life: "held" | "begun" | "begun_for_attack";
}>;

const roles = {
  attack_hit: ["attacker", "target"],
  attack_missed: ["attacker", "target"],
  // The same moment. Damage that no creature deals is taken and not dealt.
  damage_taken: ["target"],
  damage_dealt: ["dealer", "target"],
  turn_ends: ["creature"],
  spell_cast: ["caster", "target"],
} as const satisfies Record<EventKind, readonly Ref[]>;
const isAttack = (event: EventKind) =>
  event === "attack_hit" || event === "attack_missed";
const isDamage = (event: EventKind) =>
  event === "damage_taken" || event === "damage_dealt";

const nonEmpty = <S extends Schema.Top>(item: S) =>
  Schema.Array(item).check(Schema.isMinLength(1));
const naturalNumber = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
const span = Schema.Struct({
  amount: naturalNumber,
  unit: Schema.Literals(["minute", "hour"]),
});
const spellWord = (scope: Scope) => {
  const named = Schema.Struct({ id: Schema.NonEmptyString });
  return scope.spell
    ? Schema.Union([Schema.Literal("this_spell"), named])
    : named;
};

function pattern(event: EventKind, scope: Scope) {
  const who = Schema.Literals([
    "me",
    ...(scope.life === "held" ? [] : (["source"] as const)),
    "another",
    "anyone",
  ]);
  const participants = Object.fromEntries(
    roles[event].map((role) => [role, who] as const),
  );
  const extra: Record<string, Schema.Top> = {};
  if (isAttack(event))
    extra.weapon = Schema.Literals(
      scope.life === "held" ? ["this_item", "any"] : ["any"],
    );
  if (event === "spell_cast") extra.spell = spellWord(scope);
  return Schema.Struct({
    kind: Schema.Literal(event),
    ...participants,
    ...extra,
  });
}

function refs(scope: Scope, event?: EventKind) {
  return Schema.Literals([
    "me",
    ...(scope.life === "held" ? [] : (["source"] as const)),
    ...(event ? roles[event] : []),
  ] satisfies Ref[]);
}

function condition(scope: Scope, event?: EventKind) {
  const ref = refs(scope, event);
  return Schema.Union([
    Schema.Struct({ kind: Schema.Literal("sees"), who: ref, whom: ref }),
    Schema.Struct({
      kind: Schema.Literals(["within_feet", "beyond_feet"]),
      from: ref,
      to: ref,
      feet: naturalNumber,
    }),
    Schema.Struct({ kind: Schema.Literal("at_0_hit_points"), who: ref }),
    Schema.Struct({
      kind: Schema.Literals(["is_humanoid", "is_large_or_smaller"]),
      who: ref,
    }),
  ]);
}

function amount(event: EventKind): Schema.Codec<Amount, unknown> {
  const dice = Schema.Struct({
    kind: Schema.Literal("dice"),
    count: naturalNumber,
    sides: naturalNumber,
    plus: Schema.Int,
  });
  const half = Schema.Struct({
    kind: Schema.Literal("half_of"),
    amount: Schema.suspend(() => amount(event)),
  });
  const own = isAttack(event)
    ? [Schema.Struct({ kind: Schema.Literal("attack_ability_modifier") })]
    : isDamage(event)
      ? [Schema.Struct({ kind: Schema.Literal("same_as_damage_taken") })]
      : [];
  return Schema.Union([dice, half, ...own]) as never;
}

function operation(
  scope: Scope,
  event: EventKind,
): Schema.Codec<Operation, unknown> {
  const ref = refs(scope, event);
  const branch = Schema.Array(Schema.suspend(() => operation(scope, event)));
  const begin = (
    lasts: Schema.Top,
    life: "begun" | "begun_for_attack",
  ): Schema.Top =>
    Schema.Struct({
      kind: Schema.Literal("begin"),
      on: ref,
      lasts,
      statements: nonEmpty(
        Schema.suspend(() => statement({ spell: scope.spell, life })),
      ),
    });
  return Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("damage"),
      dealer: Schema.Union([ref, Schema.Literal("nobody")]),
      to: ref,
      amount: amount(event),
      type: Schema.Literals([
        ...damageTypes,
        "untyped",
        ...(isAttack(event) ? (["weapon_damage_type"] as const) : []),
      ]),
    }),
    Schema.Struct({
      kind: Schema.Literal("save"),
      who: ref,
      ability: Schema.Literals(["str", "dex", "con", "int", "wis", "cha"]),
      dc: Schema.Struct({ kind: Schema.Literal("spell_save_dc"), of: ref }),
      onFail: branch,
      onSuccess: branch,
    }),
    Schema.Struct({
      kind: Schema.Literal("push"),
      who: ref,
      awayFrom: ref,
      upTo: naturalNumber.check(Schema.isMultipleOf(5)),
      by: ref,
    }),
    begin(
      Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("until_start_of_next_turn"),
          of: ref,
        }),
        Schema.Struct({ kind: Schema.Literal("timed"), value: span }),
        Schema.Struct({ kind: Schema.Literal("concentration"), upTo: span }),
      ]),
      "begun",
    ),
    ...(event === "attack_hit"
      ? [
          begin(
            Schema.Struct({ kind: Schema.Literal("this_attack") }),
            "begun_for_attack",
          ),
        ]
      : []),
    ...(scope.life === "begun"
      ? [Schema.Struct({ kind: Schema.Literal("end_this") })]
      : []),
  ]) as never;
}

function response(kind: "before" | "after", event: EventKind, scope: Scope) {
  return Schema.Struct({
    kind: Schema.Literal(kind),
    event: pattern(event, scope),
    if: Schema.optionalKey(nonEmpty(condition(scope, event))),
    may: Schema.optionalKey(
      Schema.Struct({
        by: refs(scope, event),
        pay: Schema.Union([
          Schema.Literal("nothing"),
          nonEmpty(
            Schema.Literals(
              scope.spell ? ["reaction", "casting"] : ["reaction"],
            ),
          ).check(Schema.isUnique()),
        ]),
      }),
    ),
    do: nonEmpty(operation(scope, event)),
  });
}

const events = Object.keys(roles) as EventKind[];
/** The events that stand still while they are only proposed. */
const proposed: readonly EventKind[] = ["attack_hit", "spell_cast"];

function statement(scope: Scope): Schema.Codec<Statement, unknown> {
  const forAttack = scope.life === "begun_for_attack";
  const lasting = Schema.optionalKey(nonEmpty(condition(scope)));
  const statements: Schema.Top[] = [
    Schema.Struct({
      kind: Schema.Literal("give"),
      effect: Schema.Union([
        Schema.Struct({
          kind: Schema.Literals(["modify_ac", "modify_saving_throws"]),
          bonus: Schema.Int,
        }),
        Schema.Struct({
          kind: Schema.Literal("roll_with_die"),
          on: nonEmpty(Schema.Literals(["attack_roll", "saving_throw"])),
          sign: Schema.Literals(["+", "-"]),
          sides: naturalNumber,
        }),
        Schema.Struct({
          kind: Schema.Literal("resistance"),
          to: Schema.Literals(["all", ...damageTypes]),
        }),
        Schema.Struct({
          kind: Schema.Literal("condition"),
          condition: Schema.Literal("paralyzed"),
        }),
      ]),
      while: lasting,
    }),
    Schema.Struct({
      kind: Schema.Literal("change"),
      amount: Schema.Literal("damage_taken"),
      from: forAttack
        ? Schema.Literal("this_attack")
        : Schema.Struct({ spell: spellWord(scope) }),
      by: Schema.Literals(["half_damage", "no_damage"]),
    }),
  ];
  if (!forAttack) {
    statements.push(
      ...proposed.map((event) => response("before", event, scope)),
      ...events.map((event) => response("after", event, scope)),
    );
  }
  if (scope.life === "begun") {
    statements.push(
      Schema.Struct({
        kind: Schema.Literal("end"),
        when: Schema.Union([
          nonEmpty(condition(scope)),
          ...events.map((event) => pattern(event, scope)),
        ]),
      }),
    );
  }
  return Schema.Union(statements) as never;
}

const header = {
  id: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  srd: nonEmpty(Schema.Struct({ quote: Schema.String, at: Schema.String })),
  omits: Schema.Array(Schema.String),
};
export const RuleSchema = Schema.Union([
  Schema.Struct({
    ...header,
    spell: Schema.Struct({ level: naturalNumber }),
    statements: nonEmpty(statement({ spell: true, life: "held" })),
  }),
  Schema.Struct({
    ...header,
    statements: nonEmpty(statement({ spell: false, life: "held" })),
  }),
]);

const decode = Schema.decodeUnknownSync(RuleSchema);
const decoded = new Map<string, Rule>();
/** Decodes a rule. The same text is decoded once. */
export function decodeRule(json: unknown): Rule {
  const text = JSON.stringify(json);
  const known = decoded.get(text);
  if (known) return known;
  const rule: Rule = decode(json, { onExcessProperty: "error" });
  decoded.set(text, rule);
  return rule;
}
