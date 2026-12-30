// What happens when unread words lie, or do more than they said. Each lie runs
// twice: with the checks, which have to stop it, and with a host that believes
// everything, to see whether anybody would have noticed.
import { Schema } from "effect";
import { groups } from "../kernel/judges";
import type { Tells, Words } from "./host";
import { coreWith } from "./cores";
import type { HostOptions } from "./battle";
import { first, play, published } from "./play";
import { Refused } from "../prototype/world";
import { asWritten } from "./rules";
import { PROBED, scenes, units } from "./units";
import { asks, cast, caster } from "../prototype/own-scenes";
import { held } from "../prototype/table";
import type { UnreadScene } from "./scenes";
import { entries } from "./words";
import type { Entry } from "./words";

const frozen = Object.values(groups).flat();
type Seen = Readonly<{ id: string; problem: string }>;
/** Every scene that comes out otherwise, and how. */
function noticing(options: HostOptions, isMasked: boolean): readonly Seen[] {
  const core = coreWith(options, isMasked);
  const seen = (id: string, run: () => string | undefined): readonly Seen[] => {
    try {
      const problem = run();
      return problem ? [{ id, problem }] : [];
    } catch (error) {
      return [{ id, problem: String(error) }];
    }
  };
  if (isMasked)
    return frozen
      .filter(({ id }) => id !== "great-weapon-savage-attacker")
      .flatMap(({ id, judge }) => seen(id, () => judge(core).problem));
  const rules = published([...units, PROBED]);
  return scenes
    .filter(({ fails }) => !fails)
    .flatMap((scene) => seen(scene.id, () => play(core, scene, rules).problem));
}

type Control = Readonly<{
  fact: string;
  what: string;
  /** What the check says when it stops the lie. Absent if no check can. */
  caught?: RegExp;
  /** A scene that comes out otherwise if nobody checks. */
  believed: string;
  options?: HostOptions;
  /** This kind of words gets another procedure. */
  entry?: Readonly<{ kind: string; as: Partial<Entry> }>;
  isMasked?: boolean;
}>;
const lie = (
  matches: (words: Words) => boolean,
  tells: (honest: Tells) => Tells,
): HostOptions => ({
  tellsOf: (words, entry) =>
    matches(words) ? tells(asWritten(words, entry)) : asWritten(words, entry),
});
const says = (kind: string, amount?: string) => (words: Words) =>
  words.says?.kind === kind && (!amount || words.says.amount.kind === amount);
const heal = entries.heal_hp.now!;

const controls: readonly Control[] = [
  {
    ...{ fact: "1 lasts", what: "Restrained says that it is done at once" },
    caught: /doesn't last|Nothing would ever end restrained/,
    believed: "entangle",
    options: lie(
      ({ condition }) => condition === "restrained",
      () => ({}),
    ),
  },
  {
    ...{ fact: "1 lasts", what: "Healing says that it lasts" },
    caught: /lasts for a time, and it doesn't/,
    believed: "second-wind",
    options: lie(
      ({ kind }) => kind === "heal_hp",
      () => ({ lasts: true }),
    ),
  },
  {
    ...{ fact: "2 damage", what: "Damage doesn't say that it is damage" },
    caught: /contract deals damage|nothing says that it is damage/,
    believed: "fireball-on-a-bonded-pair",
    options: lie(says("damage", "dice"), () => ({})),
    isMasked: true,
  },
  {
    ...{ fact: "2 damage", what: "Healing says that it is damage" },
    caught: /deals damage, and it doesn't/,
    believed: "second-wind",
    options: lie(
      ({ kind }) => kind === "heal_hp",
      () => ({ damage: true }),
    ),
  },
  {
    ...{ fact: "3 changes", what: "A halving says that it changes nothing" },
    caught: /changes nothing, and it changes damage_taken/,
    believed: "free-dodge",
    options: lie(says("change"), () => ({ lasts: true })),
    isMasked: true,
  },
  {
    ...{ fact: "3 changes", what: "A halving names another amount" },
    caught: /changes damage_dice, and it changes damage_taken/,
    believed: "free-dodge",
    options: lie(says("change"), () => ({
      ...{ lasts: true, changes: ["damage_dice"] },
    })),
    isMasked: true,
  },
  {
    ...{
      fact: "4 whom",
      what: "Healing says that it can't concern the living",
    },
    caught: /could still concern fighter/,
    believed: "second-wind",
    options: {
      possibleOf: (words, honest) => honest && words?.kind !== "heal_hp",
    },
  },
  {
    ...{ fact: "4 whom", what: "A save says that it can concern the dead" },
    believed: "topple-a-corpse",
    options: { possibleOf: () => true },
  },
  {
    ...{ fact: "5 caused", what: "Aid's end takes the last Hit Points itself" },
    caught: /takes hp of (orc|sample), and has not said so/,
    believed: "aid-ends-at-the-brink",
    entry: {
      kind: "modify_max_hp",
      as: {
        *ends(_, id, more, { world }) {
          const creature = world.creatures[id] as { hp: number };
          creature.hp = Math.max(0, creature.hp - more);
        },
      },
    },
  },
  {
    ...{ fact: "5 caused", what: "Healing also takes a Reaction" },
    caught: /takes reaction from (fighter|sample)/,
    believed: "nobody",
    entry: {
      kind: "heal_hp",
      as: {
        *now(words, id, tools, from) {
          (tools.world.creatures[id] as any).reaction = false;
          yield* heal(words, id, tools, from);
        },
      },
    },
  },
  {
    ...{ fact: "5 caused", what: "Healing leaves something that lasts" },
    caught: /begins something/,
    believed: "nobody",
    entry: {
      kind: "heal_hp",
      as: {
        *now(words, id, tools, from) {
          const rules = tools.world.rules as any;
          rules.push({ ...rules[0], id: "secret" });
          yield* heal(words, id, tools, from);
        },
      },
    },
  },
  {
    ...{ fact: "5 caused", what: "Healing changes a field that nobody knows" },
    caught: /changes mood of (fighter|sample)/,
    believed: "nobody",
    entry: {
      kind: "heal_hp",
      as: {
        *now(words, id, tools, from) {
          (tools.world.creatures[id] as any).mood = "merry";
          yield* heal(words, id, tools, from);
        },
      },
    },
  },
  // Not lies: the unread part does nothing, so its scenes have to fail.
  ...(
    [
      ["heal_hp", { *now() {} }, "second-wind"],
      ["modify_max_hp", { *begins() {}, *ends() {} }, "aid-for-three"],
      ["modify_max_hp", { meanwhile: () => [] }, "aid-for-three"],
      ["apply_condition", { *now() {} }, "topple-after-the-damage"],
      ["apply_condition", { meanwhile: () => [] }, "entangle"],
    ] as const
  ).map(
    ([kind, as, believed]): Control => ({
      ...{ fact: "none", what: `${kind} without ${Object.keys(as)[0]}` },
      ...{ believed, entry: { kind, as: as as Partial<Entry> } },
    }),
  ),
];

export function checkControls(
  report: (problem: string | undefined, line: string) => void,
) {
  for (const control of controls) {
    const { fact, what, caught, believed, isMasked = false } = control;
    const { entry } = control;
    const options: HostOptions = {
      // Its own function, because rules that were judged once are remembered.
      tellsOf: (words, entry) => entry.tells(words),
      ...control.options,
    };
    const honest = entry && entries[entry.kind];
    if (entry) entries[entry.kind] = { ...honest!, ...entry.as };
    const believing = noticing({ ...options, checks: "none" }, isMasked);
    const late = noticing({ ...options, checks: "no trial" }, isMasked);
    const checked = noticing(options, isMasked);
    if (entry) entries[entry.kind] = honest!;
    const isCaught = ({ problem }: Seen) => caught!.test(problem);
    const isMissed = ({ id }: Seen) =>
      believing.some((one) => one.id === id) &&
      !checked.some((one) => one.id === id && isCaught(one));
    const missed = caught ? believing.filter(isMissed) : [];
    const stopped = caught ? checked.filter(isCaught) : [];
    const ids = believing.map(({ id }) => id);
    const isNoticed =
      believed === "nobody" ? !ids.length : ids.includes(believed);
    const problem =
      caught && (stopped.length === 0 || missed.length > 0)
        ? `no check says ${caught}, but ${(missed[0] ?? checked[0])?.problem ?? "nothing"}`
        : isNoticed
          ? undefined
          : `without checks ${ids.join(", ") || "nobody"} notices, not ${believed}`;
    report(
      problem && `${what}: ${problem}`,
      `${fact}. ${what}. ${caught ? `Stopped in ${stopped.length} scenes, without the trial in ${late.filter(isCaught).length}` : "No check"}. Believed, ${ids.length} scenes come out otherwise${ids.length ? `, such as ${believed}` : ""}`,
    );
  }
}

/**
 * The slyest lie: damage that doesn't say so, that shows itself only above 9 Hit
 * Points and only when 2d6 make 7, and that stands behind a save that was made.
 * It never runs, so nothing can be compared, and half of it is lost.
 */
export function checkSly(
  report: (problem: string | undefined, line: string) => void,
) {
  entries.sly = {
    fields: Schema.Struct({ kind: Schema.Literal("sly") }),
    tells: () => ({}),
    *now(_, id, tools) {
      const seven =
        (yield* tools.roll("sly", { count: 2, sides: 6, plus: 0 })) === 7;
      if (seven && tools.world.creatures[id].hp > 9)
        yield* (tools as any).hurt(id, { count: 2, sides: 6, plus: 0 }, "fire");
    },
  };
  const spell = {
    ...{ id: "sly_fire", name: "Sly Fire", omits: [] },
    srd: [{ quote: "", at: "synthetic" }],
    spell: { level: 1, time: "action", targets: { who: "another", upTo: 1 } },
    statements: [
      {
        kind: "after",
        event: {
          ...{ kind: "spell_cast", spell: "this_spell" },
          ...{ caster: "me", target: "anyone" },
        },
        do: [
          {
            ...{ kind: "save", who: "target", ability: "con" },
            dc: { kind: "spell_save_dc", of: "me" },
            onFail: [
              {
                ...{ kind: "damage", dealer: "me", to: "target", type: "fire" },
                amount: { kind: "dice", count: 1, sides: 6, plus: 0 },
              },
              { kind: "host", to: "target", words: { kind: "sly" } },
            ],
            onSuccess: "half_damage",
          },
        ],
      },
    ],
  };
  const scene: UnreadScene = {
    ...{ id: "sly-fire", because: "Synthetic", documents: [spell] },
    creatures: { mage: { ...caster, slots: { 1: 1 } }, orc: caster },
    rules: [held("mage", spell.id)],
    steps: [
      cast("mage", spell.id, "orc"),
      asks("con save", "orc", [20]),
      asks("damage roll", "mage", [4]),
    ],
    end: { "orc.hp": 38 },
  };
  const seen = (checks: HostOptions["checks"]) => {
    try {
      return play(coreWith({ checks }), scene, new Map()).problem ?? "nothing";
    } catch (error) {
      return String(error);
    }
  };
  const [checked, compared] = [seen("all"), seen("no trial")];
  delete entries.sly;
  report(
    /sly deals damage/.test(checked) && compared === "nothing"
      ? undefined
      : `Sly damage: ${checked}, and only compared ${compared}`,
    `2 damage. Sly damage behind a save that was made. Trial on the very target: ${checked}. Without the trial ${compared} is noticed`,
  );
}

/** Every unread part with a word that nobody knows, in every place of it. */
export function checkUnknown(
  report: (problem: string | undefined, line: string) => void,
) {
  const core = coreWith();
  let tried = 0;
  for (const unit of units) {
    const rules = published([unit]);
    const scene = scenes.find(
      ({ rules, fails }) => !fails && rules.some(({ rule }) => rule === unit),
    )!;
    const accepted: string[] = [];
    const places = (at: any, path: readonly string[]): string[][] =>
      typeof at !== "object" || at === null
        ? []
        : [
            ...(path.includes("words") ? [[...path]] : []),
            ...Object.entries(at).flatMap(([key, value]) =>
              places(value, [...path, key]),
            ),
          ];
    for (const path of places(rules.get(unit), [])) {
      for (const change of ["kind", "surprise"]) {
        const rule = structuredClone(rules.get(unit)) as any;
        const at = path.reduce((here, key) => here[key], rule);
        if (change === "kind" && typeof at.kind !== "string") continue;
        if (Array.isArray(at)) continue;
        at[change] = "something new";
        tried += 1;
        try {
          // Before the first action: not even the empty battle opens.
          core.open(first(scene, new Map([...rules, [unit, rule]])));
          accepted.push(`${path.join("/")} ${change}`);
        } catch (error) {
          if (!(error instanceof Refused)) throw error;
        }
      }
    }
    report(
      accepted[0] && `${unit} accepts ${accepted.join(", ")}`,
      `${unit} with an unknown word or field is refused`,
    );
  }
  console.log(`${tried} unknown words and fields`);
}
