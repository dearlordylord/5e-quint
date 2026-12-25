// An answer that arrives again after a Reaction is compared in every field. The
// answers are built from the schema that reads them, so a new kind or a new
// field is tried here without being added.
import { Match, SchemaAST } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import type { BattleFill } from "./battle-state-execution.ts";

/** The lists whose order says nothing. Any other list is an order. */
const LISTS_IN_ANY_ORDER = [
  /^\w+\.(spatialFacts|relationshipFacts)$/,
  /^frightenedSourceSight\.value\.sourceFacts$/,
  /^rolledDice\.spellDamageReroll\.dice$/,
  /^rolledDice\.spellDamageRollAbilityModifiers$/,
  /^movement\.value\.(provokedOpportunityAttacks|frightenedSourceApproaches)$/,
  /^persistentAreaSourceTurnTranslation\.value\.sameSpellAreaMembership(\.\d+\.areas)?$/,
  /^statBlockRechargeRoll\.value$/,
];

type Change = {
  readonly what: string;
  readonly answer: unknown;
  readonly saysTheSame: boolean;
};

function withMember(
  list: readonly unknown[],
  index: number,
  member: unknown,
): readonly unknown[] {
  return list.map((other, at) => (at === index ? member : other));
}

let leaves = 0;

/**
 * Values of a schema's type. The first has every optional field, and each of
 * the others differs from it in one place: another member of a union, or an
 * optional field left out. The schema's filters aren't kept, since the
 * comparison doesn't read them. A schema that was built before gives only a new
 * first value, and none within itself.
 */
function examplesOf(
  ast: SchemaAST.AST,
  built: Map<SchemaAST.AST, boolean>,
): readonly unknown[] {
  const before = built.get(ast);
  if (before === false) return [];
  built.set(ast, false);
  const examples = newExamplesOf(ast, built);
  built.set(ast, true);
  return before === undefined ? examples : examples.slice(0, 1);
}

function newExamplesOf(
  ast: SchemaAST.AST,
  built: Map<SchemaAST.AST, boolean>,
): readonly unknown[] {
  return Match.value(ast).pipe(
    Match.tags({
      Literal: ({ literal }) => [literal],
      Boolean: () => [true, false],
      Number: () => [(leaves += 1)],
      String: () => [`text ${(leaves += 1)}`],
      Never: () => [],
      Suspend: (suspended) => examplesOf(suspended.thunk(), built),
      Union: ({ types }) => types.flatMap((type) => examplesOf(type, built)),
      Arrays: ({ elements, rest }) => {
        // Two of a repeated member, so that their order can change.
        const members = [...elements, ...rest, ...rest].flatMap((member) => {
          const examples = examplesOf(member, built);
          return examples.length === 0 ? [] : [examples];
        });
        const full = members.map(([first]) => first);
        return [
          full,
          ...members.flatMap(([, ...others], index) =>
            others.map((other) => withMember(full, index, other)),
          ),
        ];
      },
      Objects: ({ propertySignatures, indexSignatures }) => {
        if (indexSignatures.length > 0)
          throw new Error("Expected an answer's fields to have names.");
        const properties = propertySignatures.flatMap(({ name, type }) => {
          const [first, ...others] = examplesOf(type, built);
          return first === undefined
            ? []
            : [{ name, first, others, optional: SchemaAST.isOptional(type) }];
        });
        const full = Object.fromEntries(
          properties.map(({ name, first }) => [name, first]),
        );
        return [
          full,
          ...properties.flatMap(({ name, others, optional }) => [
            ...others.map((other) => ({ ...full, [name]: other })),
            ...(optional
              ? [
                  Object.fromEntries(
                    Object.entries(full).filter(([key]) => key !== name),
                  ),
                ]
              : []),
          ]),
        ];
      },
    }),
    Match.orElse(({ _tag }) => {
      throw new Error(`Expected no ${_tag} in an answer.`);
    }),
  );
}

/**
 * Each way to change one value or one list of an answer, or to add a field.
 * What the answer shares with `tried` is left as it is.
 */
function changesOf(
  value: unknown,
  field: string,
  tried?: unknown,
): readonly Change[] {
  if (value === tried) return [];
  const triedMember = (name: string | number): unknown =>
    typeof tried === "object" && tried !== null
      ? Reflect.get(tried, name)
      : undefined;
  if (Array.isArray(value)) {
    const members: readonly unknown[] = value;
    const inside = members.flatMap((member, index) =>
      changesOf(member, `${field}.${index}`, triedMember(index)).map(
        (change) => ({
          ...change,
          answer: withMember(members, index, change.answer),
        }),
      ),
    );
    if (members.length === 0) return inside;
    const reversed = [...members].reverse();
    return [
      ...inside,
      {
        what: `${field} with one more`,
        answer: [...members, members[0]],
        saysTheSame: false,
      },
      {
        what: `${field} in another order`,
        answer: reversed,
        saysTheSame:
          JSON.stringify(reversed) === JSON.stringify(members) ||
          LISTS_IN_ANY_ORDER.some((list) => list.test(field)),
      },
    ];
  }
  if (typeof value === "object" && value !== null) {
    return [
      {
        what: `${field} with a new field`,
        answer: { ...value, addedLater: true },
        saysTheSame: false,
      },
      ...Object.entries(value).flatMap(([name, member]) =>
        changesOf(member, `${field}.${name}`, triedMember(name)).map(
          (change) => ({
            ...change,
            answer: { ...value, [name]: change.answer },
          }),
        ),
      ),
    ];
  }
  return [{ what: field, answer: `not ${String(value)}`, saysTheSame: false }];
}

function kindsOfAnswer() {
  const answers = SchemaAST.isSuspend(BattleFillSchema.ast)
    ? BattleFillSchema.ast.thunk()
    : BattleFillSchema.ast;
  if (!SchemaAST.isUnion(answers)) throw new Error("Expected many kinds.");
  return answers.types.map((type) => {
    // Built from the schema of an answer, except for its filters.
    const fills = examplesOf(
      type,
      new Map([[BattleFillSchema.ast, false]]),
    ) as readonly BattleFill[];
    return { kind: fills[0]!.kind, fills };
  });
}

describe.each(kindsOfAnswer())("$kind", ({ kind, fills }) => {
  test("another value in any field makes another answer", () => {
    const [full, ...others] = fills;
    const changes = [
      ...others.map((answer) => ({
        from: full!,
        what: JSON.stringify(answer),
        answer,
        saysTheSame: false,
      })),
      ...fills.flatMap((from) =>
        changesOf(from, kind, from === full ? undefined : full).map(
          (change) => ({ ...change, from }),
        ),
      ),
    ];
    expect(
      changes
        .filter(
          ({ from, answer, saysTheSame }) =>
            battleContinuationFillEquals(from, answer as BattleFill) !==
            saysTheSame,
        )
        .map(({ what }) => what),
    ).toEqual([]);
  });

  test("the same answer after a save and load is the same", () => {
    for (const fill of fills) {
      const loaded = JSON.parse(JSON.stringify(fill)) as BattleFill;
      expect(battleContinuationFillEquals(fill, loaded)).toBe(true);
    }
  });
});

test.each([
  ["movement", "frightenedSourceApproaches"],
  ["persistentAreaSourceTurnTranslation", "sameSpellAreaMembership"],
] as const)("%s without %s says the same as with none", (kind, list) => {
  const fills = kindsOfAnswer().find((answers) => answers.kind === kind)?.fills;
  const without = fills?.find(
    (fill) => "value" in fill && !Object.hasOwn(Object(fill.value), list),
  );
  if (without === undefined || !("value" in without))
    throw new Error(`Expected an answer without ${list}.`);
  const empty = {
    ...without,
    value: { ...Object(without.value), [list]: [] },
  } as BattleFill;
  expect(battleContinuationFillEquals(without, empty)).toBe(true);
});
