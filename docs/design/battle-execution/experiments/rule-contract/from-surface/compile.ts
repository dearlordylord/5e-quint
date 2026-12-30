// From the mechanics of a Surface record to the statements of the contract. One
// function for each family, and one for each word in its place. None of them is
// told which Unit it reads.
import type {
  Amount,
  Condition,
  Cost,
  Lasts,
  Operation,
  Ref,
  SpellHeader,
  Statement,
} from "../prototype/schema";
import {
  compile,
  drop,
  glance,
  handedOver,
  knows,
  lasting,
  lookInto,
  need,
  nothing,
  now,
  place,
  strictly,
  unwrapped,
} from "./reading";
import type { Context, Dropped, Made, Moment, Report, Table } from "./reading";
import type { Published } from "./records";

/** The publisher puts the Unit's own name here. No compiler knows it. */
export const THIS_RULE = "this rule";
/** The Light property is no Unit. Its handwritten rule calls its limit so. */
const LIGHT_LIMIT = "light extra attack";

export type Compiled = Readonly<{
  spell?: SpellHeader;
  statements: readonly Statement[];
}>;
export type Result = Readonly<{
  /** Absent if any word had no compiler. */
  rule?: Compiled;
  needs: readonly string[];
  used: readonly string[];
  dropped: readonly Dropped[];
}>;

// ---- Amounts ----

const dice = (
  expr: any,
  c: Context,
  key: string,
  morePerSlotLevel?: number,
): Amount =>
  strictly(`${key} dice`, expr, c, ({ dice, dieSize, flat = 0 }) => ({
    kind: "dice",
    count: dice * (c.times ?? 1),
    sides: dieSize,
    plus: flat * (c.times ?? 1),
    ...(morePerSlotLevel === undefined ? {} : { morePerSlotLevel }),
  }));
const amounts = place<Amount>("amount", {
  fixed: ({ expr }, c) => dice(expr, c, "amount:fixed"),
  linear_per_level: ({ axis, base, perLevel, startingAtLevel }, c) => {
    if (c.level !== undefined && startingAtLevel !== c.level)
      need(c, "amount:linear_per_level[from another level]");
    if (axis !== "slot") need(c, `amount:linear_per_level[${axis}]`);
    if (c.caster === "source")
      need(c, "amount:linear_per_level inside a begun effect");
    if (
      perLevel.flat !== undefined ||
      !perLevel.dice ||
      (perLevel.dieSize ?? base.dieSize) !== base.dieSize
    )
      need(c, "amount:linear_per_level[more than dice of one size]");
    return dice(base, c, "amount:linear_per_level", perLevel.dice);
  },
  attack_ability_modifier: () => ({ kind: "attack_ability_modifier" }),
});
type Bonus = Readonly<{ sides: number; bonus: number }>;
/** One die, or a plain number, which Surface writes as dice with one side. */
const bonuses = place<Bonus>("bonus", {
  fixed_dice: ({ dice, dieSize, sign }, c) => {
    if (dieSize > 1 && dice > 1) need(c, "amount:fixed_dice[several dice]");
    return { sides: dieSize, bonus: sign === "-" ? -dice : dice };
  },
});
/** Amounts and bonuses share one place in Surface. */
place("amount", { ...amounts, ...bonuses } as never);

const dcs = place<{ kind: "spell_save_dc"; of: Ref }>("dc", {
  caster_spell_save_dc: (_, { caster }) => ({
    kind: "spell_save_dc",
    of: caster,
  }),
});

// ---- Effects ----

const inside = (c: Context): Context => ({
  ...c,
  caster: "source",
  subject: "me",
  some: undefined,
});
const effect = (word: any, c: Context) =>
  compile("effect", effects, word, c) ?? nothing;
export function together(words: readonly any[], c: Context): Made {
  const made = words.map((word) => effect(word, c));
  const lasts = made.find((one) => one.lasts)?.lasts;
  return {
    do: made.flatMap((one) => one.do),
    last: made.flatMap((one) => one.last),
    ...(made.some(({ wait }) => wait) ? { wait: true as const } : {}),
    ...(made.some(({ asks }) => asks) ? { asks: true as const } : {}),
    ...(lasts ? { lasts } : {}),
  };
}
/** What was made, as operations. What lasts is begun on its subject. */
function begun(made: Made, c: Context): Operation[] {
  if (made.last.length === 0) return [...made.do];
  const lasts = made.lasts ?? c.lasts;
  if (!lasts) {
    // Mostly the record says it with a word that has been refused by now.
    if (c.report.needs.size === 0)
      need(c, "duration:none for something that lasts");
    return [];
  }
  return [
    ...made.do,
    {
      kind: "begin",
      on: c.some ? { some: c.subject, upTo: c.some, by: c.caster } : c.subject,
      lasts,
      statements: [...made.last, ...(made.lasts ? [] : c.ends)],
    },
  ];
}
/** The parts of a save that a phase and an effect share. */
function save(word: any, c: Context): Made {
  const { ability, onFail, onSuccess, repeatSaves } = word;
  const dc = compile("dc", dcs, word.dc, c)!;
  const failed = together([onFail].flat(), c);
  const repeated = (repeatSaves ?? []).map((one: any): Statement => {
    strictly("repeatSaves", one, c, ({ cadence, onSuccess }) => {
      if (cadence !== "end_of_target_turn")
        need(c, `repeatSaves:cadence[${cadence}]`);
      if (onSuccess !== "ends_on_target")
        need(c, `repeatSaves:onSuccess[${onSuccess}]`);
    });
    return {
      kind: "after",
      event: { kind: "turn_ends", creature: "me" },
      do: [
        {
          ...{ kind: "save", who: "me", ability },
          dc: { ...dc, of: "source" },
          onFail: [],
          onSuccess: [{ kind: "end_this" }],
        },
      ],
    };
  });
  const isHalf = onSuccess.kind === "half_damage";
  if (isHalf) c.report.used.add("effect:half_damage");
  return now({
    ...{ kind: "save", who: c.subject, ability, dc },
    onFail: begun({ ...failed, last: [...failed.last, ...repeated] }, c),
    onSuccess: isHalf
      ? "half_damage"
      : begun(together([onSuccess].flat(), c), c),
  });
}
const take = (action: any, c: Context): Made => {
  if (!["dash", "disengage", "hide"].includes(action))
    need(c, `effect:take_standard_action[${action}]`);
  return now({ kind: "take", action, who: "me" });
};
/** Each of these actions as a Bonus Action. */
const cheaper = ({ from, to }: any, c: Context): Statement[] => {
  if (from.kind !== "standard_action" || to.kind !== "bonus_action")
    need(c, `cost:${from.kind} to ${to.kind}`);
  return from.actions.map((action: string) => ({
    kind: "give",
    effect: {
      ...{ kind: "option", pay: ["bonus_action"] },
      name: action[0]!.toUpperCase() + action.slice(1),
      do: take(action, c).do,
    },
  }));
};
const give = (effect: any): Made => lasting({ kind: "give", effect });
const scenery =
  (what: string, ...fields: readonly string[]) =>
  (word: any, c: Context): Made => {
    // No fight here asks how far a light shines.
    for (const field of fields) handedOver(word[field]);
    return drop(c, what, false);
  };
export const effects: Table<Made> = place<Made>("effect", {
  none: () => nothing,
  damage: ({ damageType, amount }, c) => {
    // Said of a hit, this word means more damage of the same attack. The record
    // does not tell the two apart, and the contract can't say the second.
    if (c.ofMyHit) {
      need(c, "effect:damage[more of this attack's]");
      lookInto({ damageType, amount }, c);
      return nothing;
    }
    if (typeof damageType !== "string") {
      need(c, `damageType:${unwrapped(damageType, c).kind}`);
      lookInto({ amount }, c);
      return nothing;
    }
    return now({
      ...{ kind: "damage", dealer: c.caster, to: c.subject },
      amount: compile("amount", amounts, amount, c)!,
      type: damageType as never,
    });
  },
  save_gate: (word, c) => save(word, c),
  modify_ac: ({ delta }, c) => {
    const { sides, bonus } = compile("amount", bonuses, delta, c) ?? {};
    if (sides !== 1) need(c, "effect:modify_ac[a die]");
    return give({ kind: "modify_ac", bonus });
  },
  modify_roll_numeric: ({ on, delta }, c) => {
    const { sides, bonus } =
      compile("amount", bonuses, delta, c) ?? ({} as Partial<Bonus>);
    for (const roll of on)
      if (!["attack_roll", "saving_throw"].includes(roll))
        need(c, `effect:modify_roll_numeric[${roll}]`);
    if (sides === undefined) return nothing;
    if (sides > 1)
      return give({
        ...{ kind: "roll_with_die", on: [...on], sides },
        sign: bonus! < 0 ? "-" : "+",
      });
    if (on.length !== 1 || on[0] !== "saving_throw")
      need(c, "effect:modify_roll_numeric[a number on an attack roll]");
    return give({ kind: "modify_saving_throws", bonus });
  },
  grant_resistance: ({ damageType }, c) => {
    if (typeof damageType === "string")
      return give({ kind: "resistance", to: damageType });
    const { kind } = unwrapped(damageType, c);
    if (kind !== "all_damage_types") need(c, `damageType:${kind}`);
    c.report.used.add("damageType:all_damage_types");
    return give({ kind: "resistance", to: "all" });
  },
  apply_condition: ({ condition }, c) => {
    if (typeof condition === "object") {
      for (const one of handedOver(condition).from)
        need(c, `effect:apply_condition[${one}]`);
      return nothing;
    }
    if (condition !== "paralyzed") {
      need(c, `effect:apply_condition[${condition}]`);
      return nothing;
    }
    return give({ kind: "condition", condition });
  },
  negate_named_effect: ({ spellId, scope }, c) => {
    if (scope !== "damage_only")
      need(c, `effect:negate_named_effect[${scope}]`);
    return lasting({
      ...{ kind: "change", amount: "damage_taken", by: "no_damage" },
      from: { spell: { id: spellId } },
    });
  },
  negate_triggering_spell: () => now({ kind: "cancel" }),
  feather_fall_mitigation: (word, c) => {
    if (word.landingOutcome !== "no_fall_damage_and_end_for_target")
      need(c, `effect:feather_fall_mitigation[${word.landingOutcome}]`);
    drop(c, `falls ${word.descentRateCapFeetPerRound} feet per round`, false);
    // A fall here takes no time, so nothing that is counted in minutes ends first.
    drop(c, `lasts until ${JSON.stringify(c.lasts)}`, false);
    return {
      ...lasting({
        ...{ kind: "change", amount: "damage_taken" },
        ...{ from: "this_fall", by: "no_damage" },
      }),
      lasts: { kind: "this_fall" },
    };
  },
  // Ruling A112: the flames answer the hit once the attack is over.
  retaliatory_damage: ({ target, damageType, amount }, c) => {
    if (target !== "triggering_attacker")
      need(c, `effect:retaliatory_damage[${target}]`);
    return {
      ...now({
        ...{ kind: "damage", dealer: "me", to: "attacker" },
        amount: compile("amount", amounts, amount, c)!,
        type: damageType,
      }),
      wait: true,
    };
  },
  share_damage_to_caster: ({ amount }, c) => {
    if (amount !== "same_as_attached_damage_taken")
      need(c, `effect:share_damage_to_caster[${amount}]`);
    return now({
      ...{ kind: "damage", dealer: "nobody", to: "source", type: "untyped" },
      amount: { kind: "same_as_damage_taken" },
    });
  },
  choose_new_target_or_lose: ({ subject }, c) => {
    if (subject !== "triggering_attack_or_spell")
      need(c, `effect:choose_new_target_or_lose[${subject}]`);
    return now(
      { kind: "cancel" },
      {
        ...{ kind: "attack", by: "attacker", weapon: "of_this_attack" },
        ...{ at: "another", orNobody: true },
      },
    );
  },
  push_creature: ({ maxDistanceFeet, direction }, c) => {
    if (direction !== "straight_away_from_self")
      need(c, `effect:push_creature[${direction}]`);
    return {
      ...now({
        ...{ kind: "push", who: "target", awayFrom: "me" },
        ...{ upTo: maxDistanceFeet, by: "me" },
      }),
      // No feet at all is one of the answers.
      asks: true,
    };
  },
  deal_weapon_damage: ({ amount, damageType, increaseLimit }, c) => {
    if (damageType.kind !== "weapon_damage_type")
      need(c, `damageType:${damageType.kind}`);
    c.report.used.add("damageType:weapon_damage_type");
    if (increaseLimit) drop(c, `increaseLimit: ${increaseLimit}`, true);
    return now({
      ...{ kind: "damage", dealer: "me", to: "target" },
      amount: compile("amount", amounts, amount, c)!,
      type: "weapon_damage_type",
    });
  },
  reroll_weapon_damage_dice: ({ diceScope, choose }, c) => {
    if (diceScope !== "weapon_damage_dice" || choose !== "either_roll")
      need(c, `effect:reroll_weapon_damage_dice[${diceScope}, ${choose}]`);
    return now({
      ...{ kind: "begin", on: "me", lasts: { kind: "this_attack" } },
      statements: [
        {
          ...{ kind: "change", amount: "damage_dice", from: "this_attack" },
          by: { kind: "roll_again", use: "either" },
        },
      ],
    });
  },
  prevent_drop_to_0_hp: ({ replacementHp }, c) => {
    if (replacementHp !== 1)
      need(c, `effect:prevent_drop_to_0_hp[${replacementHp}]`);
    return now({ kind: "stay_at_1", who: "me" });
  },
  composite: ({ effects: words }, c) => together(words, c),
  modify_roll_advantage: ({ mode, on, affects }, c) => {
    for (const roll of on)
      if (roll !== "attack_roll")
        need(c, `effect:modify_roll_advantage[on a ${roll}]`);
    if (mode !== "advantage") need(c, `effect:modify_roll_advantage[${mode}]`);
    // Blur means the attacks against the bearer and Vex the bearer's own. Both
    // records are silent, so silence is refused.
    if (on.includes("attack_roll") && affects !== "self_roll")
      need(
        c,
        `effect:modify_roll_advantage[${affects ?? "whose attack, not said"}]`,
      );
    return give({ kind: "advantage", on: ["attack_roll"] });
  },
  set_speed: ({ feet }, c) => {
    if (feet !== 0) need(c, "effect:set_speed[not 0]");
    return give({ kind: "no_speed" });
  },
  take_standard_action: ({ action, cost }, c) => {
    if (cost !== "included_in_effect")
      need(c, `effect:take_standard_action[${cost}]`);
    return take(action, c);
  },
  grant_alternate_action_cost: (word, c) => lasting(...cheaper(word, c)),
  emit_bright_and_dim_illumination: scenery(
    "light",
    "brightRadiusFeet",
    "dimAdditionalFeet",
  ),
  ignite_objects: scenery("burning objects", "filter"),
});

// ---- Moments ----

const near = (from: Ref, to: Ref, feet: number): Condition => ({
  ...{ kind: "within_feet", from, to, feet },
});
const seen = (whom: Ref): Condition => ({ kind: "sees", who: "me", whom });
const isMe = { target: "me" } as const;
export const moments = place<readonly Moment[]>("trigger", {
  any_of: ({ triggers }, c) =>
    triggers.flatMap((one: any) => compile("trigger", moments, one, c) ?? []),
  hit_by_attack_roll: ({ requiresVisibleAttacker }) => [
    {
      kind: "after",
      event: { kind: "attack_hit", attacker: "anyone", ...isMe, weapon: "any" },
      if: requiresVisibleAttacker ? [seen("attacker")] : [],
      subject: "attacker",
    },
  ],
  targeted_by_named_spell: ({ spellId }) => [
    {
      kind: "after",
      event: {
        ...{ kind: "spell_cast", spell: { id: spellId } },
        ...{ caster: "anyone", target: "me" },
      },
      if: [],
      subject: "caster",
    },
  ],
  creature_casts_spell: ({ components, requiresVisibleCaster }, c) => {
    if (new Set(components).size === 3)
      drop(c, "a spell with components", false);
    else need(c, "trigger:creature_casts_spell[some components]");
    return [
      {
        kind: "after",
        event: {
          ...{ kind: "spell_cast", spell: "any" },
          ...{ caster: "another", target: "anyone" },
        },
        if: requiresVisibleCaster ? [seen("caster")] : [],
        subject: "caster",
      },
    ];
  },
  takes_damage_from_creature: ({ requiresVisibleCreature, rangeFeet }) => [
    {
      kind: "after",
      event: { kind: "damage_dealt", dealer: "another", target: "me" },
      if: [
        ...(requiresVisibleCreature ? [seen("dealer")] : []),
        ...(rangeFeet ? [near("me", "dealer", rangeFeet)] : []),
      ],
      subject: "dealer",
    },
  ],
  self_or_visible_creature_falls: ({ rangeFeet }) => [
    {
      kind: "after",
      event: { kind: "falls", creature: "anyone" },
      if: [seen("creature"), near("me", "creature", rangeFeet)],
      subject: "creature",
    },
  ],
  on_attached_damaged: () => [
    {
      kind: "after",
      event: { kind: "damage_taken", target: "me" },
      if: [],
      subject: "me",
    },
  ],
  on_attached_hit_by_attack_roll: ({ attackKind, attackerWithinFeet }, c) => {
    if (attackKind !== "melee")
      need(c, `trigger:on_attached_hit_by_attack_roll[${attackKind}]`);
    return [
      {
        kind: "after",
        event: {
          ...{ kind: "attack_hit", attacker: "another", target: "me" },
          weapon: { is: "melee" },
        },
        if: [near("me", "attacker", attackerWithinFeet)],
        subject: "attacker",
      },
    ];
  },
  on_attached_targeted: ({ targeting, excludes }, c) => {
    // An attack roll never comes from an area.
    if (excludes !== "area_of_effect")
      need(c, `trigger:on_attached_targeted[not ${excludes}]`);
    if (!targeting.includes("attack_roll"))
      need(c, "trigger:on_attached_targeted[by no attack roll]");
    for (const by of targeting)
      if (by !== "attack_roll") drop(c, `targeted by a ${by}`, true);
    return [
      {
        kind: "before",
        event: {
          ...{ kind: "attack_aimed", attacker: "another", target: "me" },
          weapon: "any",
        },
        if: [],
        subject: "attacker",
      },
    ];
  },
  attack_outcome: ({ on, filter }, c) => {
    if (on !== "attack_hit" && on !== "attack_missed")
      need(c, `trigger:attack_outcome[${on}]`);
    const [facets, another] = filter
      ? strictly("trigger:attack_outcome.filter", filter, c, ({ anyOf }) =>
          handedOver(anyOf),
        )
      : [{}];
    if (another) need(c, "trigger:attack_outcome[one of several attacks]");
    strictly("trigger:attack_outcome", facets, c, (word) => {
      // Every attack here is one on a creature with something held.
      if ((word.target ?? "creature") !== "creature")
        need(c, `trigger:attack_outcome[on ${word.target}]`);
      if (word.attackSource !== "weapon")
        need(
          c,
          `trigger:attack_outcome[with ${word.attackSource ?? "anything"}]`,
        );
    });
    return [
      {
        kind: "after",
        event: {
          ...{ kind: on, attacker: "me", target: "anyone" },
          weapon: c.holder === "mastery" ? "this_item" : "any",
        },
        if: [],
        subject: "target",
      },
    ];
  },
  reduced_to_0_hp_not_killed_outright: () => [
    {
      kind: "before",
      event: { kind: "drops_to_0", creature: "me" },
      if: [],
      subject: "me",
    },
  ],
  light_property_extra_attack: () => [
    {
      kind: "after",
      event: {
        ...{ kind: "attack_over", attacker: "me", target: "anyone" },
        weapon: { is: "light", but: "this_item" },
      },
      if: [],
      subject: "target",
    },
  ],
});

const conditions = place<Condition>("condition", {
  attached_bond_within_range: (_, { bondFeet }) =>
    near("me", "source", bondFeet!),
});

// ---- Durations and endings ----

const by = (kind: "attack_hit" | "attack_missed"): Statement => ({
  kind: "end",
  when: { kind, attacker: "me", target: "anyone", weapon: "any" },
});
const recast = (target: "me" | "source"): Statement => ({
  kind: "end",
  when: { kind: "spell_cast", spell: "this_spell", caster: "anyone", target },
});
const endings = place<readonly Statement[]>("earlyEnd", {
  caster_drops_to_0_hp: () => [
    { kind: "end", when: [{ kind: "at_0_hit_points", who: "source" }] },
  ],
  attached_bond_exceeds_range: (_, { bondFeet }) => [
    {
      kind: "end",
      when: [
        {
          ...{ kind: "beyond_feet", from: "me", to: "source" },
          feet: bondFeet!,
        },
      ],
    },
  ],
  spell_cast_again_on_connected_creature: () => [
    recast("me"),
    recast("source"),
  ],
  caster_recasts_spell: () => [
    {
      kind: "end",
      when: {
        ...{ kind: "spell_cast", spell: "this_spell" },
        ...{ caster: "source", target: "anyone" },
      },
    },
  ],
  target_takes_damage: () => [
    { kind: "end", when: { kind: "damage_taken", target: "me" } },
  ],
  target_makes_attack_roll: () => [by("attack_hit"), by("attack_missed")],
  target_casts_spell: () => [
    {
      kind: "end",
      when: {
        ...{ kind: "spell_cast", spell: "any" },
        ...{ caster: "me", target: "anyone" },
      },
    },
  ],
  target_deals_damage: () => [
    {
      kind: "end",
      when: { kind: "damage_dealt", dealer: "me", target: "anyone" },
    },
  ],
});
const span = (value: any, c: Context, key: string) => {
  if (!["minute", "hour"].includes(value.unit)) {
    need(c, `duration:${key}[${value.unit ?? value.kind ?? "by slot"}]`);
    lookInto({ value }, c);
  }
  return { amount: value.amount, unit: value.unit };
};
type Duration = Readonly<{ lasts?: Lasts; ends: readonly Statement[] }>;
const durations = place<Duration>("duration", {
  instantaneous: () => ({ ends: [] }),
  concentration: ({ upTo, earlyEnd = [] }, c) => ({
    lasts: { kind: "concentration", upTo: span(upTo, c, "concentration") },
    ends: earlyEnd.flatMap(
      (one: any) => compile("earlyEnd", endings, one, c) ?? [],
    ),
  }),
  timed: ({ value, earlyEnd = [] }, c) => ({
    lasts:
      value.unit === "round" && value.amount === 1
        ? { kind: "until_start_of_next_turn", of: c.caster }
        : { kind: "timed", value: span(value, c, "timed") },
    ends: earlyEnd.flatMap(
      (one: any) => compile("earlyEnd", endings, one, c) ?? [],
    ),
  }),
});

// ---- Whom a spell concerns ----

type Targets = Readonly<{
  header: Pick<SpellHeader, "targets" | "area">;
  /** Whom the casting concerns, in the pattern of its event. */
  who: "me" | "anyone";
  subject: Ref;
  if?: readonly Condition[];
  times?: number;
  some?: number;
}>;
const feetOf = (range: any, c: Context) =>
  // A place that is only looked into has no spell around it.
  range === undefined
    ? 0
    : strictly(`range:${range.kind}`, range, c, ({ feet }) => {
        if (range.kind !== "touch" && range.kind !== "point")
          need(c, `range:${range.kind} of a chosen target`);
        return range.kind === "touch" ? 5 : feet;
      });
const onlySelf = (range: any, c: Context) =>
  strictly(`range:${range.kind}`, range, c, ({ kind }) => {
    if (kind !== "self") need(c, `range:${kind} of the caster`);
  });
const targets: Table<Targets> = place<Targets>("attachment", {
  self: () => ({ header: {}, who: "me", subject: "me" }),
  target: ({ selection }, c) => {
    const { count = 1, ...one } = selection;
    let more: number | undefined;
    let upTo: number = count;
    if (typeof count === "object") {
      if (count.kind !== "linear") {
        need(c, `count:${count.kind}`);
        handedOver(count);
      } else
        strictly("count:linear", count, c, (word) => {
          if (c.level !== undefined && word.baseLevel !== c.level)
            need(c, "count:linear[from another level]");
          upTo = word.base;
          more = word.perSlotAboveBase;
        });
    }
    return strictly("attachment:target", one, c, (word) => {
      if (!["one", "choose_up_to"].includes(word.mode))
        need(c, `attachment:target[${word.mode}]`);
      if (word.mode === "one" && count !== 1)
        need(c, "attachment:target[one of several]");
      const whom = (word.targetKinds ?? ["creature"]).join();
      if (whom === "creature,object") {
        const key = "attachment:target of creatures and objects";
        if (!knows(c, key)) need(c, key);
      } else if (whom !== "creature") need(c, `attachment:target[${whom}]`);
      if (word.disposition) drop(c, `${word.disposition} targets`, true);
      const types: readonly string[] = word.typeFilter ?? [];
      if (types.length > 0 && types.join() !== "humanoid")
        need(c, `attachment:target.typeFilter[${types.join()}]`);
      const falling = word.stateFilter?.join() === "falling";
      if (word.stateFilter && !falling)
        need(c, `attachment:target.stateFilter[${word.stateFilter}]`);
      const { repeatsAllowed } = word;
      if (repeatsAllowed) {
        drop(c, "a target of its own for each", true);
        if (more) drop(c, `${more} more for each higher slot`, true);
      }
      return {
        header: {
          targets: {
            who: "anyone",
            upTo: repeatsAllowed ? 1 : upTo,
            ...(more && !repeatsAllowed ? { morePerSlotLevel: more } : {}),
            if: [near("me", "target", feetOf(c.range, c))],
          },
        },
        ...{ who: "anyone", subject: "target" },
        ...(types.length > 0
          ? { if: [{ kind: "is_humanoid", who: "target" }] }
          : {}),
        ...(repeatsAllowed ? { times: upTo } : {}),
        ...(falling ? { some: upTo } : {}),
      } satisfies Targets;
    });
  },
  area: ({ shape, origin }, c) => {
    if (shape.kind !== "sphere") {
      need(c, `shape:${shape.kind}`);
      handedOver(shape);
      lookInto({ origin }, c);
      return undefined;
    }
    c.report.used.add("shape:sphere");
    if (origin.kind !== "point_within_range") {
      need(c, `origin:${origin.kind}`);
      handedOver(origin);
    }
    return strictly(`shape:${shape.kind}`, shape, c, ({ radiusFeet }) => ({
      header: { area: { radius: radiusFeet, within: feetOf(c.range, c) } },
      ...{ who: "anyone", subject: "target" },
    }));
  },
  caster_target_bond: (word, c) => {
    // How far it reaches is told by what the bond does.
    void word.range.feet;
    if (word.range.kind !== "within_feet")
      need(c, `range:${word.range.kind} of a bond`);
    const chosen = compile("attachment", targets, word.target, c);
    if (!chosen) return undefined;
    const { targets: header } = chosen.header;
    return { ...chosen, header: { targets: { ...header!, who: "another" } } };
  },
});

// ---- Phases of what is done at once ----

const phases = place<Made>("phase", {
  direct: (word, c) => {
    handedOver(word.attachment);
    const made = together(word.effects ?? [], c);
    const { mode } = word;
    if (!mode) return made;
    if (!knows(c, "phase:direct.mode")) {
      need(c, "phase:direct.mode");
      lookInto(mode, c);
      return made;
    }
    return strictly("phase:direct.mode", mode, c, ({ label, options }) => {
      void label;
      return {
        ...made,
        do: [
          ...made.do,
          {
            ...{ kind: "choose", by: c.caster },
            options: options.map((option: any) =>
              strictly("phase:direct.mode", option, c, (one) => {
                void one.id;
                if (!one.effects)
                  need(c, "phase:direct.mode[without an effect]");
                return {
                  name: one.displayName,
                  do: begun(together(one.effects ?? [], c), c),
                };
              }),
            ),
          },
        ],
      };
    });
  },
  save_gate: (word, c) => {
    handedOver(word.attachment);
    return save(word, c);
  },
});

// ---- Families ----

type Family = (mechanics: any, c: Context) => Compiled | undefined;
/** The casting of a spell, and what follows from it. */
function cast(
  mechanics: any,
  outside: Context,
  attachment: any,
  follows: (c: Context) => Operation[],
): Compiled | undefined {
  const { level, castingTime, range, duration } = mechanics;
  const c = { ...outside, level };
  const components = handedOver(mechanics.components);
  void mechanics.school;
  if (level === 0) need(c, "level:cantrip");
  const material = components?.m;
  if (typeof material === "object")
    strictly(
      "components:material",
      { ...material, word: material.kind },
      c,
      (m) => {
        if (m.word !== "paired_worn_items") need(c, `components:${m.word}`);
        const { itemKind, material, minimumValueGpEach, wornBy, requiredFor } =
          m;
        const by = wornBy.join(" and ");
        drop(
          c,
          `components: ${material} ${itemKind}, ${minimumValueGpEach} GP, worn by ${by}, for ${requiredFor}`,
          true,
        );
      },
    );
  else drop(c, "components", false);
  const time = compile("castingTime", times, castingTime, c);
  const { lasts, ends } = compile("duration", durations, duration, {
    ...{ ...c, bondFeet: glance(attachment).range?.feet },
  }) ?? { ends: [] };
  const chosen = compile("attachment", targets, attachment, { ...c, range });
  if (!chosen) {
    handedOver(range);
    follows({ ...c, lasts, ends, subject: "target" });
    return undefined;
  }
  if (chosen.who === "me") onlySelf(range, c);
  const operations = follows({
    ...{ ...c, lasts, ends, subject: chosen.subject, times: chosen.times },
    bondFeet: glance(attachment).range?.feet,
  });
  const isSaid = c.report.needs.size === 0;
  if (isSaid && lasts && !JSON.stringify(operations).includes('"begin"'))
    need(c, `duration:${duration.kind} of nothing that lasts`);
  if (isSaid && operations.length === 0)
    need(c, "effect:none and nothing else");
  return {
    spell: { level, time: time as never, ...chosen.header },
    statements: [
      {
        kind: "after",
        event: {
          ...{ kind: "spell_cast", spell: "this_spell" },
          ...{ caster: "me", target: chosen.who },
        },
        ...(chosen.if ? { if: chosen.if } : {}),
        do: operations,
      },
    ],
  };
}
const times = place<string>("castingTime", {
  action: (word, c) => {
    const key = "castingTime:action.ritual";
    if (word.ritual !== undefined) {
      if (knows(c, key)) drop(c, "casting it as a Ritual", false);
      else need(c, key);
    }
    return "action";
  },
  bonus_action: () => "bonus_action",
});
/** One answer to a moment. */
const answer = (
  { kind, event, if: conditions }: Moment,
  made: Made,
  c: Context,
  may?: { pay: "nothing" | readonly Cost[]; oncePerTurn?: string },
): Statement => ({
  ...{ kind, event },
  ...(conditions.length > 0 ? { if: conditions } : {}),
  ...(made.wait ? { wait: "until_the_attack_is_over" as const } : {}),
  ...(may ? { may: { by: "me" as const, ...may } } : {}),
  do: begun(made, c),
});
const limitOf = (usageLimit: any, c: Context) => {
  if (!usageLimit) return {};
  if (usageLimit.kind !== "once_per_turn")
    need(c, `usageLimit:${usageLimit.kind}`);
  c.report.used.add("usageLimit:once_per_turn");
  return { oncePerTurn: THIS_RULE };
};
/** Every choice from one table, as a record without that choice. */
function choices(mechanics: any, c: Context) {
  const tables: any[] = [];
  // The copies below have their own reader for every operation and phase.
  handedOver(mechanics.operations);
  handedOver(mechanics.phases);
  const find = (at: any): void => {
    if (typeof at !== "object" || at === null) return;
    if (at.kind === "choice_table") {
      c.report.used.add("damageType:choice_table");
      tables.push(at);
    }
    if (
      at.damageType?.kind === "hole" &&
      at.damageType.value?.kind === "choice"
    ) {
      const { holeId, value } = at.damageType;
      const same = tables.some((one) => one.holeId === holeId);
      if (knows(c, "damageType:choice") && !same)
        tables.push({
          holeId,
          options: value.options.map((id: string) => ({ id, displayName: id })),
        });
    }
    Object.values(at).forEach(find);
  };
  find(glance(mechanics));
  if (tables.length === 0) return undefined;
  if (tables.length > 1) need(c, "damageType:choice_table[several]");
  const [{ holeId, options }] = tables;
  const settle = (at: any, id: string): any => {
    if (typeof at !== "object" || at === null) return at;
    if (Array.isArray(at)) return at.map((one) => settle(one, id));
    const isTable = ["choice_table", "same_table_choice_as"].includes(at.kind);
    if (at.options && at.holeId === holeId && !isTable)
      need(c, `damageType:${at.kind}`);
    if (isTable && at.holeId === holeId) {
      const key = `damageType:${at.kind}`;
      c.report.used.add(key);
      return strictly(key, at, c, ({ holeId, label, options }) => {
        void holeId;
        void label;
        const [one, another] = options.filter(
          ({ id: name, displayName, damageType }: any) =>
            name === id && displayName && damageType,
        );
        if (!one || another) need(c, `${key}[no such choice]`);
        return one?.damageType;
      });
    }
    if (at.holeId === holeId && ["hole", "same_choice_as"].includes(at.kind)) {
      const word = at.kind === "hole" ? "choice" : at.kind;
      return knows(c, `damageType:${word}`) ? id : at;
    }
    return Object.fromEntries(
      Object.entries(at).map(([key, value]) => [key, settle(value, id)]),
    );
  };
  return options.map(({ id, displayName }: any) => ({
    ...{ name: displayName, mechanics: settle(glance(mechanics), id) },
  })) as readonly { name: string; mechanics: any }[];
}
/** `do` of the casting, or one `do` for each choice. */
const chosenOf = (
  mechanics: any,
  c: Context,
  read: (mechanics: any, c: Context) => Operation[],
): Operation[] => {
  const options = choices(mechanics, c);
  if (!options) return read(mechanics, c);
  return [
    {
      ...{ kind: "choose", by: c.caster },
      options: options.map(({ name, mechanics }) => ({
        ...{ name, do: read(mechanics, c) },
      })),
    },
  ];
};

const operationsOf = (mechanics: any, c: Context): Operation[] => {
  const within = inside(c);
  const statements = mechanics.operations.flatMap((operation: any) =>
    strictly("operation", operation, c, (word): Statement[] => {
      const { trigger, predicate, effect: done } = word;
      const only = predicate && compile("condition", conditions, predicate, c);
      if (trigger.kind === "passive") {
        strictly("trigger:passive", trigger, c, () => undefined);
        const made = effect(done, within);
        if (made.do.length > 0) need(c, "trigger:passive for something done");
        return made.last.map((one) => ({
          ...one,
          ...(only ? { while: [only] } : {}),
        })) as Statement[];
      }
      const answered = compile("trigger", moments, trigger, within);
      if (!answered) effect(done, within);
      return (answered ?? []).map((moment) => {
        const at = {
          ...{ ...within, subject: moment.subject },
          ofMyHit:
            moment.event.kind === "attack_hit" &&
            moment.event.attacker === "me",
        };
        const made = effect(done, at);
        return answer(
          only ? { ...moment, if: [...moment.if, only] } : moment,
          made,
          at,
        );
      });
    }),
  );
  return begun(lasting(...statements), c);
};

export const families: Readonly<Record<string, Family>> = {
  activation: (m, c) => {
    if (m.castingTime === undefined) {
      const { activationCost, resource, resetCadence } = m;
      const cost = compile("cost", costs, activationCost ?? "free", c);
      for (const one of [resource, resetCadence]) if (one) uses(one, c);
      const at = { ...c, subject: "me" as const };
      const done = m.phases.flatMap((phase: any) => {
        const whom = glance(unwrapped(phase.attachment, c));
        if (whom.kind !== "self") compile("attachment", targets, whom, c);
        return begun(compile("phase", phases, phase, at) ?? nothing, at);
      });
      const key = "family:activation of a feature";
      if (!knows(c, key)) need(c, key);
      return {
        statements: [
          {
            kind: "give",
            effect: {
              ...{ kind: "option", name: THIS_RULE, do: done },
              pay: [
                cost!,
                ...(resource || resetCadence ? ["use" as const] : []),
              ],
            },
          },
        ],
      };
    }
    const [first, ...others] = m.phases;
    const place = JSON.stringify(glance(first).attachment);
    if (
      others.some(
        (one: any) => JSON.stringify(glance(one).attachment) !== place,
      )
    )
      need(c, "family:activation[phases with different targets]");
    return cast(m, c, first.attachment, (at) =>
      chosenOf(m, at, ({ phases: all }, within) =>
        all.flatMap((phase: any) =>
          begun(compile("phase", phases, phase, within) ?? nothing, within),
        ),
      ),
    );
  },
  ongoing_effect: (m, c) =>
    cast(m, c, m.attachment, (at) => {
      const { initialPhase } = m;
      const key = `initialPhase:${initialPhase?.kind}`;
      // Whether what lasts depends on a first save or attack is not said.
      const isKnown =
        initialPhase && initialPhase.kind === "direct" && knows(c, key);
      if (initialPhase && !isKnown) need(c, key);
      const first = initialPhase
        ? begun(compile("phase", phases, initialPhase, at) ?? nothing, at)
        : [];
      return [...first, ...chosenOf(m, at, operationsOf)];
    }),
  passive: ({ condition, grants }, c) => {
    const only = condition && compile("condition", conditions, condition, c);
    const made = together(grants, c);
    if (made.do.length > 0) need(c, "family:passive for something done");
    return {
      statements: made.last.map((one) => ({
        ...one,
        ...(only ? { while: [only] } : {}),
      })) as Statement[],
    };
  },
  alternate_action_cost: ({ from, to }, c) => ({
    statements: cheaper({ from, to }, c),
  }),
  steady_aim: ({ activationCost, precondition, attackRoll, speed }, c) => {
    const pay = compile("cost", costs, activationCost, c)!;
    if (precondition?.kind === "no_movement_this_turn")
      drop(c, `precondition: ${precondition.kind}`, true);
    else if (precondition) need(c, `precondition:${precondition.kind}`);
    if (
      attackRoll.mode !== "advantage" ||
      attackRoll.appliesTo !== "next_attack_roll_current_turn"
    )
      need(c, `attackRoll:${attackRoll.appliesTo}`);
    if (speed.kind !== "set_to_zero" || speed.until !== "end_of_current_turn")
      need(c, `speed:${speed.kind}`);
    const untilTheEnd = (...statements: Statement[]): Operation => ({
      ...{ kind: "begin", on: "me", lasts: { kind: "until_end_of_turn" } },
      statements,
    });
    const aim = { kind: "advantage", on: ["attack_roll"] } as const;
    return {
      statements: [
        {
          kind: "give",
          effect: {
            ...{ kind: "option", name: THIS_RULE, pay: [pay] },
            do: [
              untilTheEnd(
                { kind: "give", effect: aim },
                by("attack_hit"),
                by("attack_missed"),
              ),
              untilTheEnd({ kind: "give", effect: { kind: "no_speed" } }),
            ],
          },
        },
      ],
    };
  },
  triggered_reaction: (m, outside) => {
    const { level, castingTime, range, duration, interruptsTrigger } = m;
    const c = { ...outside, level };
    void m.school;
    handedOver(m.components);
    drop(c, "components", false);
    const trigger = strictly("castingTime:reaction", castingTime, c, (word) => {
      if (word.kind !== "reaction") need(c, `castingTime:${word.kind}`);
      return handedOver(word.trigger);
    });
    const { lasts, ends } = compile("duration", durations, duration, c) ?? {
      ends: [],
    };
    const statements = (compile("trigger", moments, trigger, c) ?? []).map(
      (moment): Statement => {
        const reached = new Map(
          moment.if.map((one) => [JSON.stringify(one), one]),
        );
        const made = m.phases.map((phase: any) => {
          const whom = compile("attachment", targets, phase.attachment, {
            ...{ ...c, range },
          });
          const isSelf = whom?.who === "me";
          // No field says that the one target is the creature of the trigger.
          const subject = isSelf ? "me" : moment.subject;
          if (isSelf) onlySelf(range, c);
          else {
            const one = near("me", subject, feetOf(range, c));
            reached.set(JSON.stringify(one), one);
          }
          const at = { ...c, subject, some: whom?.some, lasts, ends };
          return begun(compile("phase", phases, phase, at) ?? nothing, at);
        });
        return {
          kind: interruptsTrigger ? "before" : "after",
          event: moment.event,
          ...(reached.size > 0 ? { if: [...reached.values()] } : {}),
          may: { by: "me", pay: ["reaction", "casting"] },
          do: made.flat(),
        } as Statement;
      },
    );
    return { spell: { level, time: "reaction" }, statements };
  },
  on_hit_trigger: (m, c) => triggered(m, c),
  weapon_attack_miss_damage: (m, c) => triggered(m, c),
  reaction_roll_or_damage_reduction: ({ modifiers }, c) => ({
    statements: modifiers.flatMap(
      (one: any) => compile("modifiers", reductions, one, c) ?? [],
    ),
  }),
  triggered_replacement: (m, c) => triggered(m, c),
  light_property_extra_attack_timing: (m, c) => {
    const { trigger, replacement, optional } = m;
    if (
      replacement.from !== "bonus_action" ||
      replacement.to !== "attack_action"
    )
      need(c, `replacement:${replacement.from} to ${replacement.to}`);
    limitOf(m.usageLimit, c);
    drop(c, "instead of as a Bonus Action", true);
    if (!optional) need(c, "optional:no");
    const [moment] = compile("trigger", moments, trigger, c) ?? [];
    return {
      statements: moment
        ? [
            answer(
              moment,
              now({
                ...{ kind: "attack", by: "me", weapon: "this_item" },
                ...{ at: "another", withoutModifier: true },
              }),
              c,
              { pay: "nothing", oncePerTurn: LIGHT_LIMIT },
            ),
          ]
        : [],
    };
  },
};
const reductions = place<readonly Statement[]>("modifiers", {
  attack_damage_reduction: ({ trigger, reduction }, c) => {
    if (reduction.kind !== "half_damage" || reduction.rounding !== "down")
      need(c, `reduction:${reduction.kind}`);
    c.report.used.add("reduction:half_damage");
    return (compile("trigger", moments, trigger, c) ?? []).map((moment) =>
      answer(
        moment,
        {
          ...lasting({
            ...{ kind: "change", amount: "damage_taken" },
            ...{ from: "this_attack", by: "half_damage" },
          }),
          lasts: { kind: "this_attack" },
        },
        { ...c, subject: "me" },
        { pay: ["reaction"] },
      ),
    );
  },
});
const costs = place<Cost>("cost", {
  bonus_action: () => "bonus_action",
});
/** The creature's sheet counts its uses. Nobody rests here. */
const uses = (word: any, c: Context) => {
  const known = [
    ...["use_count", "long_rest", "short_or_long_rest"],
    "partial_short_full_long",
  ];
  if (!known.includes(word.kind)) return need(c, `uses:${word.kind}`);
  c.report.used.add(`uses:${word.kind}`);
  // The rest of the word is counted out before the fight.
  handedOver(word.cap);
  const { shortRestRefill } = word;
  drop(
    c,
    `counted uses: ${word.kind}${shortRestRefill ? ` ${shortRestRefill}` : ""}`,
    false,
  );
};
/** Something happens to me or through me, and I answer. */
function triggered(m: any, c: Context): Compiled {
  const { trigger, effect: done, optional, usageLimit, resetCadence } = m;
  const limit = limitOf(usageLimit, c);
  if (resetCadence) uses(resetCadence, c);
  const answered = compile("trigger", moments, trigger, c);
  if (!answered && done) lookInto({ effect: done }, c);
  return {
    statements: (answered ?? []).map((moment) => {
      const at = {
        ...{ ...c, subject: moment.subject },
        ofMyHit: moment.event.kind === "attack_hit",
      };
      // How large the creature may be is a condition and no part of a push.
      const { maximumTargetSize, ...rest } = done;
      const made = effect(rest, at);
      if (maximumTargetSize && maximumTargetSize !== "large")
        need(c, `effect:push_creature.maximumTargetSize[${maximumTargetSize}]`);
      const sized: Moment = maximumTargetSize
        ? {
            ...moment,
            if: [...moment.if, { kind: "is_large_or_smaller", who: "target" }],
          }
        : moment;
      const mustAsk = (optional && !made.asks) || resetCadence || usageLimit;
      if (!optional && (mustAsk || made.asks))
        need(c, "optional:no, and yet a question");
      return answer(
        sized,
        made,
        at,
        mustAsk
          ? { pay: resetCadence ? ["use"] : "nothing", ...limit }
          : undefined,
      );
    }),
  };
}

/** `second` adds the words that no written Unit needed. */
export function compileRecord(
  { kind, mechanics }: Published,
  second = true,
): Result {
  const report: Report = {
    ...{ needs: new Set(), used: new Set(), dropped: [], second },
  };
  const c: Context = {
    ...{ report, holder: kind, caster: "me", subject: "me", ends: [] },
  };
  const { family } = mechanics;
  const compiler = families[family];
  let rule: Compiled | undefined;
  if (compiler && knows(c, `family:${family}`)) {
    rule = strictly(`family:${family}`, mechanics, c, (word) => {
      void word.family;
      return compiler(word, c);
    });
  } else {
    need(c, `family:${family}`);
    lookInto(mechanics, c);
  }
  // What a spell's header says is no word of a family.
  const needs = [...report.needs].toSorted();
  if (needs.length === 0 && !rule?.statements.length)
    throw new Error("Nothing was refused and nothing was said");
  const dropped = [
    ...new Map(report.dropped.map((one) => [one.what, one])).values(),
  ];
  return {
    ...(needs.length === 0 ? { rule: rule! } : {}),
    ...{ needs, used: [...report.used].toSorted(), dropped },
  };
}
