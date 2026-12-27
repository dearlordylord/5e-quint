import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  AuthoredExecutableProcedureSchema,
  AuthoredStatBlockReactionTriggerSchema,
  CREATURE_RECHARGE_MINIMUM_ROLLS,
  CreatureNamedAttackRollSchema,
  CreatureStatBlockProjectionSchema,
  EffectAtomSchema,
  OngoingEffectSchema,
  StandaloneStatBlockSchema,
  StatBlockLegendaryActionSectionSchema,
  StatBlockProcedureEntrySchema,
  StatBlockProcedureResourceRefsSchema,
  StatBlockProcedureResourceSchema,
  StatBlockProcedureResourcesSchema,
  StatBlockProcedureSectionSchema,
  StatBlockReactionSectionSchema,
  StatBlockSpellcastingComponentsSchema,
} from "./schema-spell.ts";

const decode = <A, I>(
  schema: Schema.Codec<A, I, never, never>,
  input: unknown,
): A => Schema.decodeUnknownSync(schema, { onExcessProperty: "error" })(input);

const syntheticStandaloneStatBlock = {
  size: "medium",
  creatureType: "humanoid",
  alignment: { order: "lawful", morality: "neutral" },
  ac: { value: { kind: "literal", value: 16 } },
  hp: { kind: "literal", value: 22 },
  speeds: [{ kind: "walk", feet: { kind: "literal", value: 30 } }],
  abilityScores: { str: 12, dex: 14, con: 13, int: 10, wis: 11, cha: 9 },
  initiative: { modifier: 2, score: 12 },
  senses: [{ kind: "darkvision", rangeFeet: 60 }],
  passivePerception: 13,
  communication: {
    kind: "spoken_and_understood",
    languages: { kind: "named", languages: ["Common"] },
  },
  resources: [
    {
      ordinal: 1,
      ownership: "shared",
      limit: { kind: "daily", uses: 1 },
    },
    {
      ordinal: 2,
      ownership: "each",
      limit: { kind: "daily", uses: 2 },
    },
  ],
  actions: [
    {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: {
        kind: "multiattack",
        name: "Synthetic Routine",
        dispatches: [
          { procedureOrdinal: 2, count: { kind: "literal", value: 1 } },
        ],
      },
      resourceRefs: { kind: "none" },
    },
    {
      kind: "executable",
      procedureOrdinal: 2,
      procedure: {
        kind: "attack_roll",
        name: "Synthetic Echo",
        attackType: "melee",
        attackAbility: "str",
        attackBonus: { kind: "literal", value: 4 },
        reachFeet: 5,
        onHit: [
          {
            kind: "damage",
            damageType: "force",
            amount: { kind: "fixed", expr: { dice: 1, dieSize: 6 } },
          },
        ],
      },
      resourceRefs: { kind: "some", ordinals: [1] },
    },
    {
      kind: "textOnly",
      procedureOrdinal: 3,
      name: "Synthetic Echo",
      description: "The warden emits a pulse adjudicated by the table.",
      reason: "required_table_adjudication",
      resourceRefs: { kind: "none" },
    },
    {
      kind: "executable",
      procedureOrdinal: 4,
      procedure: {
        kind: "spellcasting",
        name: "Synthetic Spellcasting",
        ability: "int",
        spellSaveDc: { kind: "fixed", dc: 14 },
        spellAttackBonus: { kind: "literal", value: 6 },
        components: { v: true, s: true, m: false },
        groups: [
          {
            kind: "at_will",
            resourceRefs: { kind: "none" },
            spells: [
              {
                spellId: "unit_spell_synthetic_mending",
                restriction: {
                  authoredExpression: "restricted to the synthetic invoker",
                  deltas: [{ kind: "target_limit", target: "self" }],
                },
              },
            ],
          },
          {
            kind: "limited",
            resourceRefs: { kind: "some", ordinals: [2] },
            spells: [{ spellId: "unit_spell_synthetic_command" }],
          },
        ],
      },
      resourceRefs: { kind: "none" },
    },
  ],
  bonusActions: [
    {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: {
        kind: "action_option",
        name: "Synthetic Shift",
        options: ["disengage"],
      },
      resourceRefs: { kind: "none" },
    },
  ],
  reactions: [
    {
      kind: "textOnly",
      procedureOrdinal: 1,
      name: "Synthetic Intercept",
      description: "The warden redirects an attack using an unresolved rule.",
      reason: "unsupported_procedure_family",
      resourceRefs: { kind: "none" },
    },
  ],
  legendaryActions: {
    uses: { kind: "fixed", uses: 3 },
    entries: [
      {
        kind: "textOnly",
        procedureOrdinal: 1,
        name: "Synthetic Echo",
        description: "The warden takes a legendary action.",
        reason: "unparsed_prose",
        resourceRefs: { kind: "none" },
      },
    ],
  },
} as const;

describe("standalone Stat Block procedure sections", () => {
  test.each(CREATURE_RECHARGE_MINIMUM_ROLLS)(
    "accepts authored Recharge minimum roll %i",
    (minimumRoll) => {
      expect(
        decode(StatBlockProcedureResourceSchema, {
          ordinal: 1,
          ownership: "shared",
          limit: { kind: "recharge", minimumRoll },
        }),
      ).toMatchObject({ limit: { kind: "recharge", minimumRoll } });
    },
  );

  test.each([0, 1, 7] as const)(
    "rejects authored Recharge minimum roll %i",
    (minimumRoll) => {
      expect(() =>
        decode(StatBlockProcedureResourceSchema, {
          ordinal: 1,
          ownership: "shared",
          limit: { kind: "recharge", minimumRoll },
        }),
      ).toThrow();
    },
  );

  test("preserves ordered procedure resources and reports duplicate references precisely", () => {
    expect(
      decode(
        StatBlockProcedureResourcesSchema,
        syntheticStandaloneStatBlock.resources,
      ),
    ).toEqual(syntheticStandaloneStatBlock.resources);
    expect(() =>
      decode(StatBlockProcedureResourcesSchema, [
        syntheticStandaloneStatBlock.resources[1],
        syntheticStandaloneStatBlock.resources[0],
      ]),
    ).toThrow(
      "Stat Block procedure resources must have strictly increasing ordinals.",
    );
    expect(() =>
      decode(StatBlockProcedureResourceRefsSchema, {
        kind: "some",
        ordinals: [1, 1],
      }),
    ).toThrow(
      "A Stat Block procedure must not reference one resource more than once.",
    );
  });

  test("decodes recursive ongoing effects and typed reaction procedures", () => {
    const recursiveEffect = {
      kind: "composite_ongoing",
      effects: [{ kind: "none" }],
    } as const;
    expect(decode(OngoingEffectSchema, recursiveEffect)).toEqual(
      recursiveEffect,
    );
    const { kind: procedureKind, ...namedAttack } =
      syntheticStandaloneStatBlock.actions[1].procedure;
    expect(procedureKind).toBe("attack_roll");
    const limitedNamedAttack = {
      ...namedAttack,
      limitedUse: { kind: "daily", uses: 1 },
    } as const;
    expect(decode(CreatureNamedAttackRollSchema, limitedNamedAttack)).toEqual(
      limitedNamedAttack,
    );

    const spellcastingProcedure = {
      ...syntheticStandaloneStatBlock.actions[3].procedure,
      spellAttackBonus: { kind: "literal", value: -2 },
      components: { v: true, s: false, m: "a synthetic focus" },
    } as const;
    expect(
      decode(AuthoredExecutableProcedureSchema, spellcastingProcedure),
    ).toEqual(spellcastingProcedure);
    expect(
      decode(StatBlockSpellcastingComponentsSchema, {
        v: false,
        s: true,
        m: false,
      }),
    ).toEqual({ v: false, s: true, m: false });

    const reaction = {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: syntheticStandaloneStatBlock.actions[1].procedure,
      resourceRefs: { kind: "none" },
      trigger: {
        kind: "any_of",
        triggers: [
          { kind: "hit_by_attack_roll" },
          {
            kind: "takes_damage_from_creature",
            requiresVisibleCreature: true,
            rangeFeet: 30,
          },
        ],
      },
    } as const;
    expect(decode(StatBlockReactionSectionSchema, [reaction])).toEqual([
      reaction,
    ]);
  });

  test("keeps spellcasting resources on groups while non-spell procedures may own refs", () => {
    const spellcastingEntry = syntheticStandaloneStatBlock.actions[3];
    expect(decode(StatBlockProcedureEntrySchema, spellcastingEntry)).toEqual(
      spellcastingEntry,
    );
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...spellcastingEntry,
        resourceRefs: { kind: "some", ordinals: [2] },
      }),
    ).toThrow();

    const attackEntry = syntheticStandaloneStatBlock.actions[1];
    expect(decode(StatBlockProcedureEntrySchema, attackEntry)).toEqual(
      attackEntry,
    );
  });

  test("models fixed and additive in-lair Legendary Action uses without correlated totals", () => {
    const fixed = { kind: "fixed", uses: 3 } as const;
    const lairBonus = {
      kind: "lair_bonus",
      usesOutsideLair: 3,
      additionalUsesInLair: 1,
    } as const;

    const entries = syntheticStandaloneStatBlock.legendaryActions.entries;
    expect(
      decode(StatBlockLegendaryActionSectionSchema, { uses: fixed, entries }),
    ).toMatchObject({ uses: fixed });
    expect(
      decode(StatBlockLegendaryActionSectionSchema, {
        uses: lairBonus,
        entries,
      }),
    ).toMatchObject({ uses: lairBonus });
    expect(() =>
      decode(StatBlockLegendaryActionSectionSchema, {
        uses: { ...lairBonus, additionalUsesInLair: 0 },
        entries,
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockLegendaryActionSectionSchema, {
        uses: { ...lairBonus, usesInLair: 4 },
        entries,
      }),
    ).toThrow();
  });

  test("preserves mixed source order, ordinal dispatch, text-only reasons, and spell refs", () => {
    const decoded = decode(
      StandaloneStatBlockSchema,
      syntheticStandaloneStatBlock,
    );

    expect(decoded.actions?.map((entry) => entry.procedureOrdinal)).toEqual([
      1, 2, 3, 4,
    ]);
    expect(decoded.actions?.map((entry) => entry.kind)).toEqual([
      "executable",
      "executable",
      "textOnly",
      "executable",
    ]);
    expect(decoded.actions?.[0]).toMatchObject({
      kind: "executable",
      procedure: {
        kind: "multiattack",
        dispatches: [{ procedureOrdinal: 2 }],
      },
    });
    expect(decoded.actions?.[2]).toMatchObject({
      kind: "textOnly",
      name: "Synthetic Echo",
      reason: "required_table_adjudication",
    });
    expect(decoded.actions?.[3]).toMatchObject({
      procedure: {
        kind: "spellcasting",
        groups: [
          {
            kind: "at_will",
            resourceRefs: { kind: "none" },
            spells: [{ spellId: "unit_spell_synthetic_mending" }],
          },
          {
            kind: "limited",
            resourceRefs: { kind: "some", ordinals: [2] },
            spells: [{ spellId: "unit_spell_synthetic_command" }],
          },
        ],
      },
    });
    expect(decoded.resources).toEqual(syntheticStandaloneStatBlock.resources);
  });

  test("rejects duplicate and missing dispatch or resource ordinals", () => {
    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        actions: [
          syntheticStandaloneStatBlock.actions[0],
          {
            ...syntheticStandaloneStatBlock.actions[1],
            procedureOrdinal: 1,
          },
          syntheticStandaloneStatBlock.actions[2],
          syntheticStandaloneStatBlock.actions[3],
        ],
      }),
    ).toThrow();

    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        actions: [
          {
            ...syntheticStandaloneStatBlock.actions[0],
            procedure: {
              ...syntheticStandaloneStatBlock.actions[0].procedure,
              dispatches: [
                { procedureOrdinal: 2, count: { kind: "literal", value: 1 } },
                { procedureOrdinal: 2, count: { kind: "literal", value: 1 } },
              ],
            },
          },
          syntheticStandaloneStatBlock.actions[1],
          syntheticStandaloneStatBlock.actions[2],
          syntheticStandaloneStatBlock.actions[3],
        ],
      }),
    ).toThrow();

    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        actions: [
          {
            ...syntheticStandaloneStatBlock.actions[0],
            procedure: {
              ...syntheticStandaloneStatBlock.actions[0].procedure,
              dispatches: [
                { procedureOrdinal: 3, count: { kind: "literal", value: 1 } },
              ],
            },
          },
          syntheticStandaloneStatBlock.actions[1],
          syntheticStandaloneStatBlock.actions[2],
          syntheticStandaloneStatBlock.actions[3],
        ],
      }),
    ).toThrow();

    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        actions: [
          {
            ...syntheticStandaloneStatBlock.actions[0],
            procedure: {
              ...syntheticStandaloneStatBlock.actions[0].procedure,
              dispatches: [
                { procedureOrdinal: 4, count: { kind: "literal", value: 1 } },
                { procedureOrdinal: 3, count: { kind: "literal", value: 1 } },
              ],
            },
          },
          { ...syntheticStandaloneStatBlock.actions[1], procedureOrdinal: 4 },
          { ...syntheticStandaloneStatBlock.actions[2], procedureOrdinal: 3 },
          { ...syntheticStandaloneStatBlock.actions[3], procedureOrdinal: 5 },
        ],
      }),
    ).toThrow();

    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        actions: [
          {
            ...syntheticStandaloneStatBlock.actions[0],
            procedure: {
              ...syntheticStandaloneStatBlock.actions[0].procedure,
              dispatches: [
                { procedureOrdinal: 99, count: { kind: "literal", value: 1 } },
              ],
            },
          },
          syntheticStandaloneStatBlock.actions[1],
          syntheticStandaloneStatBlock.actions[2],
          syntheticStandaloneStatBlock.actions[3],
        ],
      }),
    ).toThrow();

    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        resources: syntheticStandaloneStatBlock.resources.slice(0, 1),
      }),
    ).toThrow();
  });

  test("retains executable Multiattack references and rejects text-only children", () => {
    const saveEntry = {
      kind: "executable",
      procedureOrdinal: 3,
      procedure: {
        kind: "save",
        name: "Synthetic Save",
        ability: "dex",
        dc: { kind: "fixed", dc: 14 },
        onFail: {
          kind: "damage",
          damageType: "force",
          amount: { kind: "fixed", expr: { dice: 1, dieSize: 6 } },
        },
        onSuccess: { kind: "half_damage" },
        target: { kind: "one_creature_in_range", rangeFeet: 30 },
      },
      resourceRefs: { kind: "none" },
    } as const;
    const multiattackEntry = {
      ...syntheticStandaloneStatBlock.actions[0],
      procedure: {
        ...syntheticStandaloneStatBlock.actions[0].procedure,
        dispatches: [
          { procedureOrdinal: 2, count: { kind: "literal", value: 1 } },
          { procedureOrdinal: 3, count: { kind: "literal", value: 1 } },
          { procedureOrdinal: 4, count: { kind: "literal", value: 1 } },
        ],
      },
    } as const;
    const executableEntries = [
      multiattackEntry,
      syntheticStandaloneStatBlock.actions[1],
      saveEntry,
      syntheticStandaloneStatBlock.actions[3],
    ];

    expect(decode(StatBlockProcedureSectionSchema, executableEntries)).toEqual(
      executableEntries,
    );

    expect(() =>
      decode(StatBlockProcedureSectionSchema, [
        {
          ...multiattackEntry,
          procedure: {
            ...multiattackEntry.procedure,
            dispatches: [
              ...multiattackEntry.procedure.dispatches,
              { procedureOrdinal: 5, count: { kind: "literal", value: 1 } },
            ],
          },
        },
        ...executableEntries.slice(1),
        { ...syntheticStandaloneStatBlock.actions[2], procedureOrdinal: 5 },
      ]),
    ).toThrow();
  });

  test("retains Multiattack choices between distinct executable procedures", () => {
    const multiattackEntry = syntheticStandaloneStatBlock.actions[0];
    const withDispatches = (dispatches: readonly unknown[]) => [
      {
        ...multiattackEntry,
        procedure: { ...multiattackEntry.procedure, dispatches },
      },
      ...syntheticStandaloneStatBlock.actions.slice(1),
      {
        ...syntheticStandaloneStatBlock.actions[1],
        procedureOrdinal: 5,
        procedure: {
          ...syntheticStandaloneStatBlock.actions[1].procedure,
          name: "Synthetic Second Attack",
        },
      },
    ];
    const choice = (...procedureOrdinals: readonly number[]) => ({
      procedureOrdinals,
      count: { kind: "literal", value: 2 },
    });
    const fixed = (procedureOrdinal: number) => ({
      procedureOrdinal,
      count: { kind: "literal", value: 1 },
    });
    const valid = withDispatches([choice(2, 5)]);

    expect(decode(StatBlockProcedureSectionSchema, valid)).toEqual(valid);
    expect(
      decode(
        StatBlockProcedureSectionSchema,
        withDispatches([fixed(2), choice(4, 5)]),
      ),
    ).toEqual(withDispatches([fixed(2), choice(4, 5)]));
    for (const dispatches of [
      [choice(5, 2)],
      [choice(2, 2)],
      [choice(2)],
      [choice(2, 5), fixed(5)],
      [fixed(5), choice(2, 4)],
      [choice(1, 2)],
      [choice(2, 3)],
    ]) {
      expect(() =>
        decode(StatBlockProcedureSectionSchema, withDispatches(dispatches)),
      ).toThrow();
    }
  });

  test("requires a precise reason for every text-only entry", () => {
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        kind: "textOnly",
        procedureOrdinal: 1,
        name: "Synthetic Omission",
        description: "The source procedure remains inspectable.",
        resourceRefs: { kind: "none" },
      }),
    ).toThrow();
  });

  test("lets only Tremorsense depend on what its bearer touches", () => {
    const onStone = (sense: string) => ({
      kind: "grant_sense",
      sense,
      rangeFeet: 60,
      requiresContactWith: "stone",
    });
    expect(decode(EffectAtomSchema, onStone("tremorsense"))).toEqual(
      onStone("tremorsense"),
    );
    for (const sense of ["blindsight", "darkvision", "truesight"]) {
      expect(() => decode(EffectAtomSchema, onStone(sense))).toThrow();
    }
  });

  test("distinguishes source- and target-turn Stat Block condition expiration from spell duration", () => {
    const effects = [
      {
        kind: "apply_condition",
        condition: "incapacitated",
        expiresAt: { kind: "target_next_turn_end" },
      },
      {
        kind: "apply_condition",
        condition: "poisoned",
        expiresAt: { kind: "source_next_turn_end" },
      },
      {
        kind: "apply_condition",
        condition: "poisoned",
        expiresAt: { kind: "source_next_turn_start" },
        preventsHitPointRegain: true,
      },
    ] as const;

    for (const effect of effects) {
      expect(() => decode(EffectAtomSchema, effect)).toThrow();
      expect(
        decode(StatBlockProcedureEntrySchema, {
          kind: "executable",
          procedureOrdinal: 1,
          procedure: {
            kind: "attack_roll",
            name: "Synthetic Condition Attack",
            attackType: "melee",
            attackAbility: "str",
            attackBonus: { kind: "literal", value: 4 },
            reachFeet: 5,
            onHit: [effect],
          },
          resourceRefs: { kind: "none" },
        }),
      ).toMatchObject({ procedure: { onHit: [effect] } });
    }

    const spellRelativeEffect = {
      kind: "apply_condition",
      condition: "incapacitated",
      duration: "end_of_next_turn",
    } as const;
    expect(decode(EffectAtomSchema, spellRelativeEffect)).toEqual(
      spellRelativeEffect,
    );
    const unsupportedDuration = {
      ...spellRelativeEffect,
      duration: "end_of_target_next_turn",
    };
    expect(() => decode(EffectAtomSchema, unsupportedDuration)).toThrow();
    const unsupportedExpiration = {
      ...effects[0],
      expiresAt: { kind: "current_turn_end" },
    };
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        kind: "executable",
        procedureOrdinal: 1,
        procedure: {
          kind: "attack_roll",
          name: "Synthetic Condition Attack",
          attackType: "melee",
          attackAbility: "str",
          attackBonus: { kind: "literal", value: 4 },
          reachFeet: 5,
          onHit: [unsupportedExpiration],
        },
        resourceRefs: { kind: "none" },
      }),
    ).toThrow();

    const damageWithAmbiguousTiming = {
      ...syntheticStandaloneStatBlock.actions[1].procedure.onHit[0],
      timing: "end_of_next_turn",
    } as const;
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...syntheticStandaloneStatBlock.actions[1],
        procedure: {
          ...syntheticStandaloneStatBlock.actions[1].procedure,
          onHit: [damageWithAmbiguousTiming],
        },
      }),
    ).toThrow();

    const extraField = { ...effects[0], unsupported: true };
    expect(() => decode(EffectAtomSchema, extraField)).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        kind: "executable",
        procedureOrdinal: 1,
        procedure: {
          kind: "attack_roll",
          name: "Synthetic Condition Attack",
          attackType: "melee",
          attackAbility: "str",
          attackBonus: { kind: "literal", value: 4 },
          reachFeet: 5,
          onHit: [extraField],
        },
        resourceRefs: { kind: "none" },
      }),
    ).toThrow();
  });

  test("rejects runtime-derived, level-scaled, and hole-valued authored procedure facts", () => {
    const attackEntry = syntheticStandaloneStatBlock.actions[1];
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          attackBonus: {
            kind: "caster_derived",
            source: "proficiency_bonus",
          },
        },
      }),
    ).toThrow();
    for (const attackBonus of [-31, 31] as const) {
      expect(
        decode(StatBlockProcedureEntrySchema, {
          ...attackEntry,
          procedure: {
            ...attackEntry.procedure,
            attackBonus: { kind: "literal", value: attackBonus },
          },
        }),
      ).toMatchObject({ procedure: { attackBonus: { value: attackBonus } } });
    }
    for (const attackBonus of [1.5, NaN, Infinity, -Infinity] as const) {
      expect(() =>
        decode(StatBlockProcedureEntrySchema, {
          ...attackEntry,
          procedure: {
            ...attackEntry.procedure,
            attackBonus: { kind: "literal", value: attackBonus },
          },
        }),
      ).toThrow();
    }
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          attackBonus: {
            kind: "linear_per_level",
            axis: "character",
            base: 1,
            perLevel: 1,
            startingAtLevel: 1,
          },
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          onHit: [
            {
              ...attackEntry.procedure.onHit[0],
              damageType: {
                kind: "hole",
                holeId: "synthetic-damage-type",
                value: "force",
              },
            },
          ],
        },
      }),
    ).toThrow();

    const multiattackEntry = syntheticStandaloneStatBlock.actions[0];
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...multiattackEntry,
        procedure: {
          ...multiattackEntry.procedure,
          dispatches: [
            {
              ...multiattackEntry.procedure.dispatches[0],
              count: {
                kind: "caster_derived",
                source: "proficiency_bonus",
              },
            },
          ],
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...multiattackEntry,
        procedure: {
          ...multiattackEntry.procedure,
          dispatches: [
            {
              ...multiattackEntry.procedure.dispatches[0],
              count: { kind: "literal", value: 0 },
            },
          ],
        },
      }),
    ).toThrow();
    expect(
      decode(StatBlockProcedureEntrySchema, {
        ...multiattackEntry,
        procedure: {
          ...multiattackEntry.procedure,
          dispatches: [
            {
              ...multiattackEntry.procedure.dispatches[0],
              count: { kind: "literal", value: 1001 },
            },
          ],
        },
      }),
    ).toMatchObject({
      procedure: { dispatches: [{ count: { value: 1001 } }] },
    });
    for (const count of [-1, 1.5, NaN, Infinity, -Infinity] as const) {
      expect(() =>
        decode(StatBlockProcedureEntrySchema, {
          ...multiattackEntry,
          procedure: {
            ...multiattackEntry.procedure,
            dispatches: [
              {
                ...multiattackEntry.procedure.dispatches[0],
                count: { kind: "literal", value: count },
              },
            ],
          },
        }),
      ).toThrow();
    }

    const spellcastingEntry = syntheticStandaloneStatBlock.actions[3];
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...spellcastingEntry,
        procedure: {
          ...spellcastingEntry.procedure,
          spellSaveDc: { kind: "caster_spell_save_dc" },
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...spellcastingEntry,
        procedure: {
          ...spellcastingEntry.procedure,
          spellAttackBonus: {
            kind: "linear_per_level",
            axis: "character",
            base: 1,
            perLevel: 1,
            startingAtLevel: 1,
          },
        },
      }),
    ).toThrow();

    const saveEntry = {
      kind: "executable",
      procedureOrdinal: 5,
      procedure: {
        kind: "save",
        name: "Synthetic Save",
        ability: "dex",
        dc: { kind: "fixed", dc: 14 },
        onFail: {
          kind: "damage",
          damageType: "force",
          amount: { kind: "fixed", expr: { dice: 1, dieSize: 6 } },
        },
        onSuccess: { kind: "half_damage" },
        area: { kind: "cone", lengthFeet: 30 },
      },
      resourceRefs: { kind: "none" },
    } as const;
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...saveEntry,
        procedure: {
          ...saveEntry.procedure,
          description: "Executable prose must use a text-only entry.",
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...saveEntry,
        procedure: {
          ...saveEntry.procedure,
          dc: { kind: "caster_spell_save_dc" },
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...saveEntry,
        procedure: {
          ...saveEntry.procedure,
          area: {
            kind: "sphere",
            radiusFeet: {
              kind: "linear_per_level",
              axis: "character",
              base: 1,
              perLevel: 1,
              startingAtLevel: 1,
            },
          },
        },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...saveEntry,
        procedure: {
          ...saveEntry.procedure,
          dc: { kind: "fixed", dc: 0 },
        },
      }),
    ).toThrow();
    expect(
      decode(StatBlockProcedureEntrySchema, {
        ...saveEntry,
        procedure: {
          ...saveEntry.procedure,
          dc: { kind: "fixed", dc: 1001 },
        },
      }),
    ).toMatchObject({ procedure: { dc: { dc: 1001 } } });
    for (const dc of [-1, 1.5, NaN, Infinity, -Infinity] as const) {
      expect(() =>
        decode(StatBlockProcedureEntrySchema, {
          ...saveEntry,
          procedure: {
            ...saveEntry.procedure,
            dc: { kind: "fixed", dc },
          },
        }),
      ).toThrow();
    }
  });

  test("keeps authored positive procedure quantities finite and uncapped", () => {
    const attackEntry = syntheticStandaloneStatBlock.actions[1];
    expect(
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          reachFeet: 1001,
        },
      }),
    ).toMatchObject({
      procedure: {
        reachFeet: 1001,
      },
    });

    const rangedAttackEntry = {
      ...attackEntry,
      procedure: {
        ...attackEntry.procedure,
        attackType: "ranged",
        rangeFeet: { normal: 1001, long: 1002 },
      },
    } as const;
    const { reachFeet: _meleeReachFeet, ...rangedProcedure } =
      rangedAttackEntry.procedure;
    expect(
      decode(StatBlockProcedureEntrySchema, {
        ...rangedAttackEntry,
        procedure: rangedProcedure,
      }),
    ).toMatchObject({
      procedure: { rangeFeet: { normal: 1001, long: 1002 } },
    });

    for (const value of [0, -1, 1.5, NaN, Infinity, -Infinity] as const) {
      expect(() =>
        decode(StatBlockProcedureEntrySchema, {
          ...attackEntry,
          procedure: {
            ...attackEntry.procedure,
            reachFeet: value,
          },
        }),
      ).toThrow();
    }

    const { reachFeet: _requiredReachFeet, ...meleeWithoutReach } =
      attackEntry.procedure;
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: meleeWithoutReach,
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          rangeFeet: { normal: 30, long: 120 },
        },
      }),
    ).toThrow();
    const { rangeFeet: _requiredRangeFeet, ...rangedWithoutRange } =
      rangedProcedure;
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...rangedAttackEntry,
        procedure: rangedWithoutRange,
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...rangedAttackEntry,
        procedure: { ...rangedProcedure, reachFeet: 5 },
      }),
    ).toThrow();
    expect(() =>
      decode(StatBlockProcedureEntrySchema, {
        ...attackEntry,
        procedure: {
          ...attackEntry.procedure,
          description: "Executable prose must use a text-only entry.",
        },
      }),
    ).toThrow();
  });

  test("requires a parsed trigger for executable reactions while retaining text-only reactions", () => {
    const executableReaction = {
      kind: "executable",
      procedureOrdinal: 1,
      procedure: syntheticStandaloneStatBlock.actions[1].procedure,
      trigger: { kind: "hit_by_attack_roll" },
      resourceRefs: { kind: "none" },
    } as const;
    expect(
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        reactions: [executableReaction],
      }).reactions,
    ).toEqual([executableReaction]);
    expect(() =>
      decode(StandaloneStatBlockSchema, {
        ...syntheticStandaloneStatBlock,
        reactions: [
          {
            kind: "executable",
            procedureOrdinal: 1,
            procedure: syntheticStandaloneStatBlock.actions[1].procedure,
            resourceRefs: { kind: "none" },
          },
        ],
      }),
    ).toThrow();
    expect(
      decode(StandaloneStatBlockSchema, syntheticStandaloneStatBlock).reactions,
    ).toEqual(syntheticStandaloneStatBlock.reactions);
  });

  test("preserves authored reaction trigger variants with finite positive ranges", () => {
    const validTriggers = [
      { kind: "hit_by_attack_roll" },
      {
        kind: "hit_by_attack_roll",
        weaponFilter: { kind: "weapon_category", category: "melee" },
      },
      { kind: "takes_damage_from_creature", rangeFeet: 1001 },
      { kind: "self_or_visible_creature_falls", rangeFeet: 60 },
      {
        kind: "targeted_by_named_spell",
        spellId: "unit_spell_synthetic_mending",
      },
      { kind: "creature_casts_spell", components: ["V"] },
      { kind: "spell_save_outcome", outcome: "success" },
      {
        kind: "any_of",
        triggers: [
          { kind: "takes_damage_from_creature", rangeFeet: 1 },
          { kind: "spell_save_outcome", outcome: "failure" },
        ],
      },
    ] as const;
    for (const trigger of validTriggers) {
      expect(decode(AuthoredStatBlockReactionTriggerSchema, trigger)).toEqual(
        trigger,
      );
    }

    for (const rangeFeet of [-1, 0, 1.5, NaN, Infinity, -Infinity] as const) {
      expect(() =>
        decode(AuthoredStatBlockReactionTriggerSchema, {
          kind: "takes_damage_from_creature",
          rangeFeet,
        }),
      ).toThrow();
    }
    expect(() =>
      decode(AuthoredStatBlockReactionTriggerSchema, {
        kind: "takes_damage_from_creature",
        rangeFeet: { kind: "hole", holeId: "synthetic-range" },
      }),
    ).toThrow();
    expect(() =>
      decode(AuthoredStatBlockReactionTriggerSchema, {
        kind: "targeted_by_named_spell",
        spellId: "",
      }),
    ).toThrow();
  });

  test("keeps ordered authored entries out of the grouped projection boundary", () => {
    expect(() =>
      decode(CreatureStatBlockProjectionSchema, {
        displayName: "Synthetic Projection",
        size: "medium",
        creatureType: "humanoid",
        ac: { kind: "literal", value: 15 },
        hp: { kind: "literal", value: 10 },
        speeds: [{ kind: "walk", feet: { kind: "literal", value: 30 } }],
        abilityScores: { str: 16, dex: 10, con: 10, int: 3, wis: 3, cha: 1 },
        actions: syntheticStandaloneStatBlock.actions,
      }),
    ).toThrow();
  });
});
