// From a published record to a rule in which Core reads only the laws. The
// compilers are those of from-surface/compile.ts, unedited. Where they lack a
// word, or an argument of one, this puts the whole word into the rule unread, if
// classes.json calls what is lacking no law. A law that is lacking stays lacking.
import { families } from "../from-surface/compile";
import type { Compiled } from "../from-surface/compile";
import {
  compilers,
  handedOver,
  knows,
  lasting,
  now,
  strictly,
} from "../from-surface/reading";
import type { Compiler, Context, Report, Table } from "../from-surface/reading";
import { readJson, here as records } from "../from-surface/records";
import type { Unit } from "../from-surface/records";
import type { Rule } from "../prototype/schema";
import type { Tells, Words } from "./host";
import { asWritten, decodeRule, entryOf } from "./rules";

const classes = Object.entries(readJson(`${records}/classes.json`))
  .filter(([name]) => name !== "about")
  .flatMap(([name, { words }]: [string, any]) =>
    (words as string[]).map((word) => ({ name, word })),
  );
/** As in from-surface/curve.ts, which exports nothing. */
export function classOf(piece: string): string {
  const [first] = classes
    .filter(({ word }) =>
      word.endsWith("*") ? piece.startsWith(word.slice(0, -1)) : piece === word,
    )
    .toSorted(
      (one, other) =>
        Number(one.word.endsWith("*")) - Number(other.word.endsWith("*")) ||
        other.word.length - one.word.length,
    );
  if (!first) throw new Error(`No class for ${piece}`);
  return first.name;
}
export const isLaw = (piece: string) =>
  ["law", "surface"].includes(classOf(piece));

export type Split = Readonly<{
  /** Absent if a law or a place for the unread part is lacking. */
  rule?: Compiled;
  /** What nobody could hand on. */
  needs: readonly string[];
  /** Every part that Core carries and does not read. */
  unread: readonly Words[];
  dropped: Report["dropped"];
}>;
type TellsOfWords = (words: Words) => Tells;

/** In these places a word can be carried. Elsewhere there is nobody to do it. */
const carried = {
  effect:
    (tells: TellsOfWords) =>
    (words: Words, c: Context): any =>
      tells(words).lasts
        ? lasting({ kind: "give", effect: { kind: "host", words } } as never)
        : now({ kind: "host", to: c.subject, words } as never),
  dc:
    () =>
    (words: Words, { caster }: Context): any => ({
      ...{ kind: "host", of: caster, words },
    }),
  attachment:
    () =>
    (words: Words, c: Context): any => {
      const range = handedOver(c.range);
      const area = { kind: "host", words: { ...words, range } };
      return { header: { area }, who: "anyone", subject: "target" };
    },
  condition: () => (words: Words) => ({ kind: "host", words }),
} as const;

/** Runs with the compilers carrying what they can't read, and then as before. */
function carrying<R>(unread: Words[], tells: TellsOfWords, run: () => R): R {
  const before = new Map<Table<any>, Record<string, Compiler<any>>>();
  for (const [place, carry] of Object.entries(carried)) {
    const table = compilers.get(place) as Record<string, Compiler<any>>;
    before.set(table, { ...table });
    const handOn = (word: any, c: Context) => {
      const words = handedOver(word);
      unread.push(words);
      return carry(tells)(words, c);
    };
    for (const [name, compiler] of Object.entries(table))
      table[name] = (word, c) => {
        // First on a report of its own, to see whether it lacks anything.
        const key = `${place}:${name}`;
        const report: Report = {
          ...{ ...c.report, needs: new Set(), used: new Set(), dropped: [] },
        };
        const inner = unread.length;
        const made = strictly(key, handedOver(word), { ...c, report }, (one) =>
          compiler(one, { ...c, report }),
        );
        const lacks = [...report.needs];
        if (lacks.length > 0 && !lacks.some(isLaw)) {
          unread.length = inner;
          return handOn(word, c);
        }
        for (const one of lacks) c.report.needs.add(one);
        for (const one of report.used) c.report.used.add(one);
        c.report.dropped.push(...report.dropped);
        handedOver(word);
        return made;
      };
    Object.setPrototypeOf(
      table,
      new Proxy(
        {},
        {
          get: (_, name) =>
            typeof name === "string" && !isLaw(`${place}:${name}`)
              ? handOn
              : undefined,
        },
      ),
    );
  }
  try {
    return run();
  } finally {
    for (const [table, compilers] of before) {
      Object.setPrototypeOf(table, Object.prototype);
      Object.assign(table, compilers);
    }
  }
}

export function split(
  { kind, mechanics }: Pick<Unit, "kind" | "mechanics">,
  tells: TellsOfWords = (words) => asWritten(words, entryOf(words)),
): Split {
  const report: Report = {
    ...{ needs: new Set(), used: new Set(), dropped: [], second: true },
  };
  const c: Context = {
    ...{ report, holder: kind, caster: "me", subject: "me", ends: [] },
  };
  const unread: Words[] = [];
  const { family } = mechanics;
  const compiler = families[family];
  if (!compiler || !knows(c, `family:${family}`))
    return { needs: [`family:${family}`], unread, dropped: [] };
  const rule = carrying(unread, tells, () =>
    strictly(`family:${family}`, mechanics, c, (word) => {
      void word.family;
      return compiler(word, c);
    }),
  );
  // Level 0 stands in the header, and the host knows that it needs no slot.
  report.needs.delete("level:cantrip");
  // Nor can anybody cast this in a fight. What it began can be there already.
  if (report.needs.delete("castingTime:minutes") && rule?.spell)
    Object.assign(rule.spell, { time: "minutes" });
  const needs = [...report.needs].toSorted();
  return {
    ...(needs.length === 0 && rule ? { rule } : {}),
    ...{ needs, unread, dropped: report.dropped },
  };
}

const THIS_RULE = '"this rule"';
/** With its name, laid out and judged. */
export function ruleOf(unit: Unit): Rule {
  const { rule, needs, dropped } = split(unit);
  if (!rule) throw new Error(`${unit.id} lacks ${needs.join(", ")}`);
  const { id, name, provenance, rulesExcerpt } = unit;
  return decodeRule({
    ...{ id, name },
    ...JSON.parse(
      JSON.stringify(rule).replaceAll(THIS_RULE, JSON.stringify(name)),
    ),
    srd: [{ quote: rulesExcerpt, at: provenance.section }],
    omits: dropped.map(({ what }) => what),
  });
}
