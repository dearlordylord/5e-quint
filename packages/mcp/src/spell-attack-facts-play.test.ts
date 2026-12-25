// A spell's attack asks the table who sees whom, as any attack does, and a melee
// one how far away the caster is. The table answers only what is asked.
// .references/srd-5.2.1/playing-the-game.md:1031 and 1033 (Unseen Attackers and
// Targets): "When you make an attack roll against a target you can't see, you have
// Disadvantage on the roll." "When a creature can't see you, you have Advantage on
// attack rolls against it."
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { casterAndOgre } from "./cancelled-battle-action.test-support.ts";
import {
  castsAt,
  misses,
  noting,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import { placesForce } from "./nowhere-to-go-battle.test-support.ts";

const BAT = "bat";

const AskingSchema = Schema.Struct({
  spellAttackFactRequests: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.String,
      field: Schema.optionalKey(Schema.String),
    }),
  ),
});
const asksIn = (hole: Json) =>
  Schema.decodeUnknownSync(AskingSchema)(hole).spellAttackFactRequests.map(
    ({ kind, field }) => field ?? kind,
  );

type Around = {
  readonly casterSees: boolean;
  readonly targetSees: boolean;
};
const BEHIND_FOG = {
  hasSightLine: true,
  illumination: "brightLight",
  obscuredBy: "heavyObscurement",
};

/** What the question's requests get, if things stand so around the target. */
const tellsAsked =
  (targetId: string, around: Around, answer: Answer): Answer =>
  (hole) => {
    const fill = answer(hole);
    if (fill === undefined) return undefined;
    const asked = asksIn(hole);
    const facts = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
      fill.spatialFacts,
    );
    return {
      ...fill,
      spatialFacts: [
        ...facts.map((fact) =>
          fact.kind === "spellTarget" &&
          asked.includes("targetSightFacts") &&
          !around.casterSees
            ? { ...fact, targetSightFacts: BEHIND_FOG }
            : fact,
        ),
        ...(asked.includes("attackTargetCannotSeeAttacker") &&
        !around.targetSees
          ? [
              {
                kind: "attackTargetCannotSeeAttacker",
                attackerId: CASTER,
                targetId,
              },
            ]
          : []),
      ],
    };
  };

/** Nobody has cover, which the table says if it is asked. */
const coveredAsAsked =
  (answer: Answer): Answer =>
  (hole) => {
    const fill = answer(hole);
    if (fill === undefined) return undefined;
    const covers = asksIn(hole).filter((field) => /cover$/iu.test(field));
    return {
      ...fill,
      spatialFacts: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
        fill.spatialFacts,
      ).map((fact) =>
        fact.kind === "spellTarget"
          ? {
              ...fact,
              ...Object.fromEntries(covers.map((field) => [field, "none"])),
            }
          : fact,
      ),
    };
  };

const FactRequestSchema = Schema.Struct({
  targetSpatialFactRequest: JsonSchema,
});
/** The force's target, and how far from it the caster stands. */
const forceStrikes =
  (positionId: string, distanceFeet: number): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice") return undefined;
    const { targetSpatialFactRequest: request } =
      Schema.decodeUnknownSync(FactRequestSchema)(hole);
    const { casterId, sourceProcedureRef } = request;
    return {
      value: OGRE,
      spatialFacts: [
        { ...request, targetId: OGRE, forcePositionId: positionId },
        {
          kind: "spellTarget",
          casterId,
          sourceProcedureRef,
          targetId: OGRE,
          distanceFeet,
        },
      ],
    };
  };

const rollModeIn = (questions: readonly Json[]) =>
  questions.find(({ kind }) => kind === "attackRoll")?.rollMode;

const PLACES = [
  ["in good light", { casterSees: true, targetSees: true }, undefined],
  [
    "at a target behind fog",
    { casterSees: false, targetSees: true },
    "disadvantage",
  ],
  [
    "at a target that can't see the caster",
    { casterSees: true, targetSees: false },
    "advantage",
  ],
  [
    "when neither sees the other",
    { casterSees: false, targetSees: false },
    "normal",
  ],
] as const;

const atOgre = (distanceFeet: number) =>
  castsAt(OGRE, undefined, { distanceFeet });

const wizardAndBat = () =>
  battleOf({
    battleIdText: "battle:spell-attack-facts",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: levelFiveWizardBuild({ preparedSpells: [] }),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(BAT),
        10,
        srdStatBlock(statBlockId("stat_block_giant_bat")),
      ),
    ],
  });

describe.each(SURFACES)(
  "the facts of a spell's attack on the %s surface",
  (surface) => {
    it.each(PLACES)("Fire Bolt %s", async (_where, around, rollMode) => {
      const battle = casterAndOgre("class_sorcerer");
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        await table.act(casts("Fire Bolt"), [
          noting(questions),
          tellsAsked(OGRE, around, atOgre(30)),
          misses,
        ]);
        expect(rollModeIn(questions)).toBe(rollMode);
        await table.goesOn();
      });
    });

    it("Chill Touch at a target behind fog, and how far away its caster is", async () => {
      const battle = casterAndOgre("class_warlock");
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const around = { casterSees: false, targetSees: true };
        await table.act(casts("Chill Touch"), [
          noting(questions),
          tellsAsked(OGRE, around, atOgre(5)),
          misses,
        ]);
        expect(asksIn(questions[0] ?? {})).toEqual([
          "distanceFeet",
          "targetSightFacts",
          "cover",
          "attackTargetCannotSeeAttacker",
        ]);
        expect(rollModeIn(questions)).toBe("disadvantage");
        await table.goesOn();
      });
    });

    it("Spiritual Weapon at a target that its caster doesn't see", async () => {
      const battle = casterAndOgre("class_cleric");
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const around = { casterSees: false, targetSees: true };
        await table.act(casts("Spiritual Weapon"), [
          noting(questions),
          placesForce("force"),
          tellsAsked(OGRE, around, forceStrikes("force", 30)),
          misses,
        ]);
        expect(rollModeIn(questions)).toBe("disadvantage");
        await table.goesOn();
      });
    });

    // Blindsight turns on the cover between the two, so the bat's asks for it.
    it("Fire Bolt at a Giant Bat asks for the caster's cover from it", async () => {
      await Table.play(surface, wizardAndBat(), async (table) => {
        const questions: Json[] = [];
        await table.act(casts("Fire Bolt"), [
          noting(questions),
          coveredAsAsked(castsAt(BAT, undefined, { distanceFeet: 30 })),
          misses,
          // The Evoker's Potent Cantrip.
          rollsSpellDamage(2, 2),
        ]);
        expect(rollModeIn(questions)).toBeUndefined();
        await table.goesOn();
      });
    });
  },
);
