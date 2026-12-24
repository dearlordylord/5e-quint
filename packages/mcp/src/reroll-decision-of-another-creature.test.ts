// Several creatures save at once, and only some of them can reroll. A decision
// for one that has none is refused before it is accepted: no later answer could
// take it back, and every true one after it would be refused.
import { combatantId } from "@dnd/battle-runtime";
import { HEROIC_INSPIRATION_AVAILABLE, unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  noting,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Builder,
  battleOf,
  longswordFighterScenario,
  ogre,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  WIZARD,
  castsSpell,
  refuses,
  sorcerer,
} from "./impossible-spell-battle.test-support.ts";

const FIRST = "first";
const IN_THE_FIRE = [OGRE, FIRST, WIZARD] as const;
type Caught = (typeof IN_THE_FIRE)[number];
type Decisions = Partial<Readonly<Record<Caught, Json>>>;

const keeps = (effectKind: string): Json => ({ kind: "decline", effectKind });
const KEEPS_WITH_INSPIRATION = keeps("heroic_inspiration_reroll");
const KEEPS_WITH_FEATURE = keeps("failed_saving_throw_reroll");

/** Fireball catches everybody, and everybody fails, with these decisions. */
const everybodyFails =
  (decisions: Decisions): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            area: {
              kind: "pointOriginSphereSaveDamageArea",
              originAnchor: { kind: "combatant", combatantId: OGRE },
              affectedTargetIds: IN_THE_FIRE,
              objectIgnitionFacts: [],
            },
            outcomes: IN_THE_FIRE.map((targetId) => ({
              targetId,
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 2 },
              ...(decisions[targetId] === undefined
                ? {}
                : { d20TestRerolls: [decisions[targetId]] }),
            })),
          },
        }
      : undefined;

const wizard = () =>
  levelFiveWizardBuild({ preparedSpells: [unitId("mage_armor")] });

/** A Fighter 10 with Indomitable. */
const fighter = () =>
  createClassLevelPathBuild(longswordFighterScenario, unitLibrary, 10);

/**
 * A Sorcerer, an Ogre, this first character, and a Wizard who has Heroic
 * Inspiration.
 */
const inTheFire = (
  first: Builder,
  heroicInspiration?: typeof HEROIC_INSPIRATION_AVAILABLE,
): Battle =>
  battleOf({
    battleIdText: "battle:in-the-fire",
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: sorcerer(undefined, ["fireball"]),
      },
      {
        id: FIRST,
        initiative: 8,
        build: first,
        ...(heroicInspiration === undefined ? {} : { heroicInspiration }),
      },
      {
        id: WIZARD,
        initiative: 7,
        build: wizard(),
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        unitLibrary,
        ...character,
      }),
    ),
    monsters: [ogre(OGRE, 10)],
  });

const undecidedIn = (questions: readonly Json[]) =>
  questions
    .filter(({ kind }) => kind === "savingThrowOutcome")
    .map(({ undecidedRollerIds }) => undecidedRollerIds);

describe.each(SURFACES)(
  "a reroll decision on the %s surface when several creatures fail a save",
  (surface) => {
    it.each([
      {
        who: "two characters with Heroic Inspiration",
        battle: () => inTheFire(wizard(), HEROIC_INSPIRATION_AVAILABLE),
        firstKeeps: KEEPS_WITH_INSPIRATION,
      },
      {
        who: "a Fighter with Indomitable and a character with Heroic Inspiration",
        battle: () => inTheFire(fighter()),
        firstKeeps: KEEPS_WITH_FEATURE,
      },
    ])(
      "is refused for the Ogre, and asked of $who",
      async ({ battle, firstKeeps }) => {
        await Table.play(surface, battle(), async (table) => {
          const questions: Json[] = [];
          const saves = [
            everybodyFails({}),
            everybodyFails({ [OGRE]: KEEPS_WITH_INSPIRATION }),
          ];
          const open = await refuses(
            table,
            table.act(castsSpell("Fireball"), [
              noting(questions),
              (hole) =>
                hole.kind === "savingThrowOutcome"
                  ? saves.shift()?.(hole)
                  : undefined,
            ]),
            "Heroic Inspiration reroll needs a player character who has Heroic Inspiration.",
            "savingThrowOutcome",
          );
          const later = [
            everybodyFails({ [WIZARD]: KEEPS_WITH_INSPIRATION }),
            everybodyFails({
              [WIZARD]: KEEPS_WITH_INSPIRATION,
              [FIRST]: firstKeeps,
            }),
          ];
          const burnt = await table.settle(open, [
            noting(questions),
            (hole) =>
              hole.kind === "savingThrowOutcome"
                ? later.shift()?.(hole)
                : undefined,
            rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
          ]);
          expect(undecidedIn(questions)).toEqual([
            undefined,
            [FIRST, WIZARD],
            [FIRST, WIZARD],
            [FIRST],
          ]);
          expect(hitPointsOf(burnt, OGRE)).toBe(68 - 16);
          await table.goesOn();
        });
      },
    );
  },
);
