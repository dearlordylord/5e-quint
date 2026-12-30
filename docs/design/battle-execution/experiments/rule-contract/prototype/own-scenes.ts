// Scenes the frozen fight does not have, in the interpreter author's own
// expectation, written from the SRD before they ran.
import { isDeepStrictEqual } from "node:util";
import type {
  Action,
  Answer,
  ConcentrationReading,
  Creature,
  Instance,
} from "./core";
import { battle, begun, documents, held, saved, take } from "./table";
import type { Core } from "./table";

type Asks = Readonly<{
  /** `about` and the decider of the only question that may be open now. */
  asks: readonly [about: string, decider: string];
  /** For a choice, the label of the chosen option, or the labels. */
  answer: Answer;
  options?: readonly string[];
}>;
export type OwnScene = Readonly<{
  id: string;
  /** What the SRD says, with the line that decides it. */
  because: string;
  creatures: Record<string, Partial<Creature>>;
  rules: readonly Instance[];
  documents?: readonly unknown[];
  reading?: ConcentrationReading;
  steps: readonly (
    | Action
    | Asks
    | Readonly<{ refused: Action }>
    /** The table says whose turn it is. */
    | Readonly<{ turn: string }>
    /** Uses what a rule lets this creature do now, by its name. */
    | Readonly<{ uses: string; who: string; among: readonly string[] }>
  )[];
  /** The part of the final world that matters. */
  end: Record<string, unknown>;
}>;

export const swordsman: Partial<Creature> = {
  hp: 50,
  maxHp: 50,
  weapons: {
    mace: {
      attackBonus: 5,
      abilityModifier: 3,
      dice: { count: 1, sides: 6 },
      type: "bludgeoning",
      melee: true,
    },
  },
};
export const caster: Partial<Creature> = { hp: 40, maxHp: 40, spellSaveDc: 13 };
export const attack = (attacker: string, target: string): Action => ({
  kind: "attack",
  attacker,
  target,
  weapon: "mace",
});
export const cast = (
  caster: string,
  spell: string,
  ...targets: string[]
): Action => ({
  kind: "cast",
  caster,
  spell,
  targets,
});
export const endTurn: Action = { kind: "end_turn" };
export const asks = (
  about: string,
  decider: string,
  answer: Answer,
  options?: readonly string[],
): Asks => ({ asks: [about, decider], answer, options });

/** Uncanny Dodge without its Reaction. No SRD rule does this. */
const freeDodge = JSON.parse(
  JSON.stringify(documents.get("rogue_uncanny_dodge")),
);
freeDodge.id = "synthetic_free_dodge";
freeDodge.name = "Free Dodge";
freeDodge.statements[0].may.pay = "nothing";

export const ownScenes: readonly OwnScene[] = [
  {
    id: "owed-share",
    because:
      "Each time it takes damage, you take the same amount (spells.md:5880). The Rebuke comes at once and ends the Bond (5882), but the Tiefling took its 4 while the Bond was there. Damage at 0 Hit Points is a failed Death Saving Throw (playing-the-game.md:1241).",
    creatures: {
      cleric: { ...swordsman, hp: 12, maxHp: 40 },
      tiefling: { ...caster, freeCastings: { hellish_rebuke: 1 } },
    },
    rules: [
      held("tiefling", "hellish_rebuke"),
      begun("warding_bond", "tiefling", "cleric", 600),
    ],
    steps: [
      attack("cleric", "tiefling"),
      asks("attack roll", "cleric", [15]),
      asks("damage roll", "cleric", [6]),
      asks("Hellish Rebuke", "tiefling", true),
      asks("dex save", "cleric", [2]),
      asks("damage roll", "tiefling", [6, 6]),
    ],
    end: {
      "tiefling.hp": 36,
      "cleric.hp": 0,
      "cleric.deathSaveFailures": 1,
      begun: [],
    },
  },
  {
    id: "repeated-save-dropped",
    because:
      "The target repeats the save, ending the spell on itself on a success (spells.md:3216). Once the share has broken the Concentration there is no spell to end.",
    creatures: {
      brute: { hp: 40, maxHp: 40 },
      cleric: { ...caster, at: [30, 0] },
      wizard: { ...caster, at: [60, 0] },
      sphere: { at: [5, 0], humanoid: false },
    },
    rules: [
      begun("hold_person", "brute", "cleric", 10),
      begun("warding_bond", "brute", "cleric", 600),
      begun("flaming_sphere", "sphere", "wizard", 10),
    ],
    steps: [
      endTurn,
      asks("what happens next", "brute", "Flaming Sphere (sphere)", [
        "Flaming Sphere (sphere)",
        "Hold Person (brute)",
      ]),
      asks("damage roll", "wizard", [4, 4]),
      asks("con save", "cleric", [5]),
    ],
    end: {
      "brute.hp": 36,
      "cleric.hp": 36,
      begun: ["flaming_sphere", "warding_bond"],
    },
  },
  {
    id: "free-dodge",
    because:
      "Synthetic. A change to this attack's damage comes before the damage even if it costs no Reaction, so the attacker is never asked to put it later.",
    creatures: { fighter: swordsman, rogue: { hp: 40, maxHp: 40 } },
    rules: [{ ...held("rogue", freeDodge.id) }],
    documents: [freeDodge],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("Free Dodge", "rogue", true),
      asks("damage roll", "fighter", [4]),
    ],
    end: { "rogue.hp": 37 },
  },
  {
    id: "shield-against-magic-missile",
    because:
      "Shield answers being targeted by Magic Missile, and you take no damage from it (spells.md:4909, 4915). Only one slot can be spent on a turn (spells.md:167), but the Wizard is on nobody's turn but the Sorcerer's.",
    creatures: {
      sorcerer: { ...caster, slots: { 1: 2 } },
      wizard: { ...caster, slots: { 1: 1, 2: 1 }, freeCastings: { shield: 1 } },
    },
    rules: [held("sorcerer", "magic_missile"), held("wizard", "shield")],
    steps: [
      cast("sorcerer", "magic_missile", "wizard"),
      asks("Shield", "wizard", true),
      asks("Shield slot", "wizard", "2", ["1", "2", "without a slot"]),
      asks("damage roll", "sorcerer", [4, 4, 4]),
      { refused: cast("sorcerer", "magic_missile", "wizard") },
    ],
    end: {
      "wizard.hp": 40,
      "wizard.reaction": false,
      "wizard.slots": { 1: 1, 2: 0 },
      "wizard.freeCastings": { shield: 1 },
      "sorcerer.slots": { 1: 1 },
      begun: ["shield"],
    },
  },
  {
    id: "magic-missile-without-shield",
    because: "The same casting with Shield declined. 3d4 + 3 (spells.md:3655).",
    creatures: {
      sorcerer: { ...caster, slots: { 1: 2 } },
      wizard: { ...caster, slots: { 1: 1 } },
    },
    rules: [held("sorcerer", "magic_missile"), held("wizard", "shield")],
    steps: [
      cast("sorcerer", "magic_missile", "wizard"),
      asks("Shield", "wizard", false),
      asks("damage roll", "sorcerer", [4, 4, 4]),
    ],
    end: { "wizard.hp": 25, "wizard.reaction": true, begun: [] },
  },
  {
    id: "casting-hold-person",
    because:
      "A failed Wisdom save paralyzes (spells.md:3216). Paralyzed is Incapacitated (rules-glossary.md:1127), so the Sorcerer's own Hold Person ends (459). A second casting ends the first the moment it starts (455). Someone Incapacitated takes no action (927).",
    creatures: {
      cleric: { ...caster, slots: { 2: 2 } },
      sorcerer: { ...swordsman, ...caster },
      guard: swordsman,
      beast: { humanoid: false },
    },
    rules: [
      held("cleric", "hold_person"),
      begun("hold_person", "guard", "sorcerer", 10),
    ],
    steps: [
      { refused: attack("guard", "cleric") },
      cast("cleric", "hold_person", "sorcerer"),
      asks("wis save", "sorcerer", [12]),
      { refused: attack("sorcerer", "cleric") },
      endTurn,
      endTurn,
      asks("wis save", "sorcerer", [1]),
      endTurn,
      endTurn,
      cast("cleric", "hold_person", "beast"),
    ],
    end: { begun: [], "cleric.slots": { 2: 0 } },
  },
  {
    id: "hold-person-runs-out",
    because: "Up to 1 minute (spells.md:3214), ten rounds of failed saves.",
    creatures: {
      cleric: { ...caster, slots: { 2: 1 } },
      guard: swordsman,
    },
    rules: [held("cleric", "hold_person")],
    steps: [
      cast("cleric", "hold_person", "guard"),
      asks("wis save", "guard", [1]),
      ...Array(10)
        .fill([endTurn, endTurn, asks("wis save", "guard", [1])])
        .flat(),
      endTurn,
      attack("guard", "cleric"),
      asks("attack roll", "guard", [1]),
    ],
    end: { begun: [] },
  },
  ...["rogue", "cleric"].map(
    (target): OwnScene => ({
      id: `bond-cast-again-on-${target}`,
      because:
        "It also ends if the spell is cast again on either of the connected creatures (spells.md:5882). Only the second Bond is left.",
      creatures: {
        other: { ...caster, slots: { 2: 1 } },
        cleric: caster,
        rogue: caster,
      },
      rules: [
        held("other", "warding_bond"),
        begun("warding_bond", "rogue", "cleric", 600),
      ],
      steps: [cast("other", "warding_bond", target)],
      end: { begun: ["warding_bond"] },
    }),
  ),
  {
    id: "shield-of-a-hit-stops-magic-missile",
    because:
      "Until the start of your next turn, you take no damage from Magic Missile (spells.md:4914), whatever Shield was cast for.",
    creatures: {
      fighter: swordsman,
      sorcerer: { ...caster, slots: { 1: 1 } },
      wizard: { ...caster, freeCastings: { shield: 1 } },
    },
    rules: [held("sorcerer", "magic_missile"), held("wizard", "shield")],
    steps: [
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [6]),
      asks("Shield", "wizard", true),
      endTurn,
      cast("sorcerer", "magic_missile", "wizard"),
      asks("damage roll", "sorcerer", [4, 4, 4]),
    ],
    end: { "wizard.hp": 40, begun: ["shield"] },
  },
  {
    id: "shield-of-magic-missile-stops-a-hit",
    because:
      "Until the start of your next turn, you have a +5 bonus to AC (spells.md:4914). 6 + 5 misses 10 + 5.",
    creatures: {
      sorcerer: { ...caster, slots: { 1: 1 } },
      fighter: swordsman,
      wizard: { ...caster, freeCastings: { shield: 1 } },
    },
    rules: [held("sorcerer", "magic_missile"), held("wizard", "shield")],
    steps: [
      cast("sorcerer", "magic_missile", "wizard"),
      asks("Shield", "wizard", true),
      asks("damage roll", "sorcerer", [1, 1, 1]),
      endTurn,
      attack("fighter", "wizard"),
      asks("attack roll", "fighter", [6]),
    ],
    end: { "wizard.hp": 40, begun: ["shield"] },
  },
  {
    id: "miss-with-another-weapon",
    because:
      "If your attack roll with this weapon misses (equipment.md:100). The Fighter has a Greatsword with Graze and swings a mace.",
    creatures: { fighter: swordsman, rogue: caster },
    rules: [held("fighter", "mastery_graze", "greatsword")],
    steps: [attack("fighter", "rogue"), asks("attack roll", "fighter", [1])],
    end: { "rogue.hp": 40 },
  },
  {
    id: "warded-save",
    because:
      "It gains a +1 bonus to saving throws (spells.md:5880). 9 + 0 + 1 meets the DC of 10.",
    creatures: {
      fighter: swordsman,
      rogue: caster,
      cleric: caster,
      guard: {},
    },
    rules: [
      begun("warding_bond", "rogue", "cleric", 600),
      begun("hold_person", "guard", "rogue", 10),
    ],
    steps: [
      attack("fighter", "rogue"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [5]),
      asks("what happens next", "fighter", "Warding Bond (rogue)", [
        "Concentration (rogue)",
        "Warding Bond (rogue)",
      ]),
      asks("con save", "rogue", [9]),
    ],
    end: {
      "rogue.hp": 36,
      "cleric.hp": 36,
      begun: ["hold_person", "warding_bond"],
    },
  },
  {
    id: "out-of-reach",
    because:
      "Choose a Humanoid that you can see within range (spells.md:3216, range 60 feet at 3212). You touch another creature (5880). None of these targets can be chosen, so nothing is cast and nothing is paid.",
    creatures: {
      cleric: { ...caster, slots: { 2: 4 }, cannotSee: ["ghost"] },
      far: { at: [65, 0] },
      ghost: { at: [30, 0] },
    },
    rules: [
      held("cleric", "hold_person"),
      held("cleric", "warding_bond"),
      held("cleric", "flaming_sphere"),
      begun("flaming_sphere", "far", "cleric", 10),
    ],
    steps: [
      { refused: cast("cleric", "hold_person", "far") },
      { refused: cast("cleric", "hold_person", "ghost") },
      { refused: cast("cleric", "hold_person", "cleric", "cleric") },
      { refused: cast("cleric", "warding_bond", "cleric") },
      { refused: cast("cleric", "warding_bond", "ghost") },
    ],
    end: { begun: ["flaming_sphere"], "cleric.slots": { 2: 4 } },
  },
  {
    id: "turn-owner-orders",
    because:
      "The third reading. The person whose turn it is decides the order (rules-glossary.md:1297), here between the Concentration save and the Reaction.",
    creatures: {
      fighter: { ...swordsman },
      tiefling: { ...caster, freeCastings: { hellish_rebuke: 1 } },
      guard: {},
    },
    rules: [
      held("tiefling", "hellish_rebuke"),
      begun("hold_person", "guard", "tiefling", 10),
    ],
    reading: "turn_owner_orders",
    steps: [
      attack("fighter", "tiefling"),
      asks("attack roll", "fighter", [15]),
      asks("damage roll", "fighter", [4]),
      asks("what happens next", "fighter", "Concentration (tiefling)", [
        "Concentration (tiefling)",
        "Hellish Rebuke (tiefling)",
      ]),
      asks("con save", "tiefling", [5]),
      asks("Hellish Rebuke", "tiefling", false),
    ],
    end: { "tiefling.hp": 33, begun: [] },
  },
];

/** The first difference from what the scene expects. */
export function playOwn(
  core: Core,
  scene: OwnScene,
  installed: readonly Instance[] = scene.rules,
  published = documents,
) {
  let save = battle({
    creatures: scene.creatures,
    order: Object.keys(scene.creatures).filter((id) => id !== "sphere"),
    rules: installed,
    published,
    ...(scene.documents ? { documents: scene.documents } : {}),
    ...(scene.reading ? { reading: scene.reading } : {}),
  });
  const asked: string[] = [];
  const problem = (what: string, seen: unknown, expected: unknown) =>
    `${scene.id} after ${asked.length} questions: ${what} is ${JSON.stringify(seen)}, not ${JSON.stringify(expected)}`;
  for (const step of scene.steps) {
    const now = core.open(save);
    const question = now.state === "asks" ? now.question : undefined;
    if (!("asks" in step)) {
      if (question) return problem("the open question", question.id, "none");
      if ("uses" in step) {
        const { who, uses, among } = step;
        const options = core.options(
          { world: now.world, rules: save.rules },
          who,
        );
        const names = options.map(({ name }) => name).toSorted();
        if (!isDeepStrictEqual(names, among))
          return problem(`what ${who} may use`, names, among);
        const option = options.find(({ name }) => name === uses)!.id;
        const action = { kind: "use", who, option } as const;
        save = saved(take(core, save, { action }));
        continue;
      }
      if ("turn" in step) {
        save = saved(take(core, save, step));
        continue;
      }
      if (!("refused" in step)) {
        save = saved(take(core, save, { action: step }));
        continue;
      }
      try {
        core.open(take(core, save, { action: step.refused }));
      } catch (error) {
        if (error instanceof core.Refused) continue;
        throw error;
      }
      return problem("an impossible action", "accepted", "refused");
    }
    const seen = question && [question.about, question.decider];
    if (!isDeepStrictEqual(seen, step.asks))
      return problem("the question", seen, step.asks);
    asked.push(question!.id);
    let { answer } = step;
    if (question!.kind === "choose" || question!.kind === "choose_some") {
      const { among } = question!;
      const labels = among.map(({ label }) => label).toSorted();
      if (!isDeepStrictEqual(labels, step.options))
        return problem("what is offered", labels, step.options);
      const idOf = (wanted: unknown) =>
        among.find(({ label }) => label === wanted)!.id;
      answer = Array.isArray(answer) ? answer.map(idOf) : idOf(answer);
    }
    save = saved(take(core, save, { answer, to: question!.id }));
  }
  const last = core.open(save);
  if (last.state === "asks")
    return problem("the open question", last.question.id, "none");
  for (const [key, expected] of Object.entries(scene.end)) {
    const [id, field] = key.split(".");
    const seen =
      key === "begun"
        ? last.world.rules
            .filter(({ at }) => at)
            .map(({ rule }) => rule)
            .toSorted()
        : last.world.creatures[id][field as keyof Creature];
    if (!isDeepStrictEqual(seen, expected)) return problem(key, seen, expected);
  }
  return undefined;
}
