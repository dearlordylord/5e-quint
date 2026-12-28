// An answer that arrives again after a Reaction is compared in every field. The
// answers are built from the schema that reads them, so a new kind, field or
// list is tried here without being added. What a list means is in
// `BATTLE_FILL_LISTS`, which the comparison reads too.
import { Match, SchemaAST } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import {
  BATTLE_FILL_LISTS,
  battleFillListHolder,
  battleFillListKey,
} from "./battle-reducer/battle-fill-lists.ts";
import type { BattleFill } from "./battle-state-execution.ts";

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
 * comparison doesn't read them. A schema within itself gives no value.
 */
function examplesOf(
  ast: SchemaAST.AST,
  within: readonly SchemaAST.AST[],
): readonly unknown[] {
  return Match.value(ast).pipe(
    Match.tags({
      Literal: ({ literal }) => [literal],
      Null: () => [null],
      Boolean: () => [true, false],
      Number: () => [(leaves += 1)],
      String: () => [`text ${(leaves += 1)}`],
      Never: () => [],
      Suspend: (suspended) =>
        within.includes(suspended)
          ? []
          : examplesOf(suspended.thunk(), [...within, suspended]),
      Union: ({ types }) => types.flatMap((type) => examplesOf(type, within)),
      Arrays: ({ elements, rest }) => {
        // Two of a repeated member, so that their order can change. Only the
        // first of them is varied.
        const members = [
          ...[...elements, ...rest].map((member) => examplesOf(member, within)),
          ...rest.map((member) => examplesOf(member, within).slice(0, 1)),
        ].filter((examples) => examples.length > 0);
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
          const [first, ...others] = examplesOf(type, within);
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

function kindsOfAnswer() {
  const answers = SchemaAST.isSuspend(BattleFillSchema.ast)
    ? BattleFillSchema.ast.thunk()
    : BattleFillSchema.ast;
  if (!SchemaAST.isUnion(answers)) throw new Error("Expected many kinds.");
  return answers.types.map((type) => {
    // Built from the schema of an answer, except for its filters.
    const fills = examplesOf(type, [
      BattleFillSchema.ast,
    ]) as readonly BattleFill[];
    return { kind: fills[0]!.kind, fills };
  });
}

const KINDS_OF_ANSWER = kindsOfAnswer();

type Change = {
  readonly what: string;
  readonly answer: unknown;
  readonly saysTheSame: boolean;
};
type Place = {
  /** The field's path, without the positions in lists. */
  readonly path: string;
  readonly field: string;
  readonly holder: string;
};

function placeWithin({ path, field, holder }: Place, member: string): Place {
  return {
    path: `${path}.${member}`,
    field: member,
    holder: battleFillListHolder(field, holder),
  };
}

function changesInside(
  value: object,
  place: Place,
  tried: Set<string>,
): readonly Change[] {
  return Array.isArray(value)
    ? value.flatMap((member, index) =>
        changesOf(member, place, tried).map((change) => ({
          ...change,
          answer: withMember(value, index, change.answer),
        })),
      )
    : Object.entries(value).flatMap(([field, member]) =>
        changesOf(member, placeWithin(place, field), tried).map((change) => ({
          ...change,
          answer: { ...value, [field]: change.answer },
        })),
      );
}

/** A list that reads the same backwards is left for another example to reverse. */
function listChanges(list: readonly unknown[], place: Place): Change[] {
  const { path, field, holder } = place;
  const key = battleFillListKey(field, holder);
  const meaning = key === undefined ? undefined : BATTLE_FILL_LISTS.get(key);
  const reversed = [...list].reverse();
  return [
    {
      what: `${path} with one more`,
      answer: [...list, list[0]],
      saysTheSame: false,
    },
    ...(JSON.stringify(reversed) === JSON.stringify(list)
      ? []
      : [
          {
            what: `${path} in another order`,
            answer: reversed,
            saysTheSame: meaning === "set" || meaning === "setOrAbsent",
          },
        ]),
  ];
}

function changesHere(value: unknown, place: Place): Change[] {
  if (Array.isArray(value))
    return value.length === 0 ? [] : listChanges(value, place);
  return typeof value === "object" && value !== null
    ? [
        {
          what: `${place.path} with a new field`,
          answer: { ...value, addedLater: true },
          saysTheSame: false,
        },
      ]
    : [
        {
          what: place.path,
          answer: `not ${String(value)}`,
          saysTheSame: false,
        },
      ];
}

/**
 * Each way to change one value or one list of an answer, or to add a field,
 * that isn't in `tried` yet.
 */
function changesOf(
  value: unknown,
  place: Place,
  tried: Set<string>,
): readonly Change[] {
  const here = changesHere(value, place).filter(({ what }) => !tried.has(what));
  here.forEach(({ what }) => tried.add(what));
  return typeof value === "object" && value !== null
    ? [...here, ...changesInside(value, place, tried)]
    : here;
}

describe.each(KINDS_OF_ANSWER)("$kind", ({ kind, fills }) => {
  test("another value in any field makes another answer", () => {
    const [full, ...others] = fills;
    const tried = new Set<string>();
    const changes = [
      ...others.map((answer) => ({
        from: full!,
        what: JSON.stringify(answer),
        answer,
        saysTheSame: false,
      })),
      ...fills.flatMap((from) =>
        changesInside(from, { path: kind, field: "value", holder: kind }, tried)
          .concat(
            changesHere(from, { path: kind, field: "value", holder: kind }),
          )
          .map((change) => ({ ...change, from })),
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

/** Every list in an answer: its path, and what it is called and held by. */
function listsIn(value: unknown, place: Place): readonly Place[] {
  if (typeof value !== "object" || value === null) return [];
  return Array.isArray(value)
    ? [place, ...value.flatMap((member) => listsIn(member, place))]
    : Object.entries(value).flatMap(([field, member]) =>
        listsIn(member, placeWithin(place, field)),
      );
}

test("every list of an answer has a meaning, and every meaning has a list", () => {
  const lists = KINDS_OF_ANSWER.flatMap(({ kind, fills }) =>
    fills.flatMap((fill) =>
      listsIn(fill, { path: kind, field: "value", holder: kind }),
    ),
  );
  const unknown = lists.filter(
    ({ field, holder }) => battleFillListKey(field, holder) === undefined,
  );
  expect(
    [...new Set(unknown.map(({ path }) => path))],
    "Say in BATTLE_FILL_LISTS (battle-reducer/battle-fill-lists.ts) whether each list here is an order or a set to the engine.",
  ).toEqual([]);

  const used = lists.map(({ field, holder }) =>
    battleFillListKey(field, holder),
  );
  expect(new Set(used)).toEqual(new Set(BATTLE_FILL_LISTS.keys()));
});

describe("a field left out", () => {
  const sayTheSame = (first: object, second: object) =>
    battleContinuationFillEquals(first as BattleFill, second as BattleFill);

  test("says the same as an empty one where no facts are none", () => {
    const save = { kind: "savingThrowOutcome", holeId: "save", value: {} };
    expect(sayTheSame(save, { ...save, spatialFacts: [] })).toBe(true);
    const move = (segment: object) => ({
      kind: "movement",
      holeId: "move",
      value: { additionalSpeedSegments: [segment] },
    });
    expect(sayTheSame(move({}), move({ frightenedSourceApproaches: [] }))).toBe(
      true,
    );
  });

  test("says the same as a field that is undefined", () => {
    const target = { kind: "targetChoice", holeId: "target", value: "goblin" };
    expect(sayTheSame(target, { ...target, spatialFacts: undefined })).toBe(
      true,
    );
  });

  test("differs from an empty one where the question then stays open", () => {
    const held = (value: object) => ({
      kind: "heldObjectFacts",
      holeId: "held",
      value: { objectIds: [], ...value },
    });
    expect(sayTheSame(held({}), held({ droppedThrownGear: [] }))).toBe(false);
  });
});
