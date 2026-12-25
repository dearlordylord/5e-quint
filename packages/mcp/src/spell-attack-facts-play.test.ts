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
import {
  casterAndOgre,
  twoClericsAndOgre,
} from "./cancelled-battle-action.test-support.ts";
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
import { placesForce, touches } from "./nowhere-to-go-battle.test-support.ts";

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
const RequestsSchema = Schema.Struct({
  spellAttackFactRequests: Schema.Array(JsonSchema),
});
/** Each request for a fact of this kind, or for this field of one, to copy. */
const asked = (hole: Json, name: string): readonly Json[] =>
  Schema.decodeUnknownSync(RequestsSchema)(
    hole,
  ).spellAttackFactRequests.flatMap(
    ({ field, required: _always, ...request }) =>
      (field ?? request.kind) === name ? [request] : [],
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
    const names = asksIn(hole);
    const facts = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
      fill.spatialFacts,
    );
    return {
      ...fill,
      spatialFacts: [
        ...facts.map((fact) =>
          fact.kind === "spellTarget" &&
          names.includes("targetSightFacts") &&
          !around.casterSees
            ? { ...fact, targetSightFacts: BEHIND_FOG }
            : fact,
        ),
        ...(around.targetSees
          ? []
          : asked(hole, "attackTargetCannotSeeAttacker").map((request) => ({
              ...request,
              targetId,
            }))),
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
/** The force's target, and what is asked about it and the caster. */
const forceStrikes =
  (positionId: string, distanceFeet: number, targetId = OGRE): Answer =>
  (hole) =>
    hole.kind === "targetChoice"
      ? {
          value: targetId,
          spatialFacts: forceFacts(hole, targetId, positionId, distanceFeet),
        }
      : undefined;

function forceFacts(
  hole: Json,
  targetId: string,
  forcePositionId: string,
  distanceFeet: number,
): readonly Json[] {
  const { targetSpatialFactRequest: request } =
    Schema.decodeUnknownSync(FactRequestSchema)(hole);
  return [
    { ...request, targetId, forcePositionId },
    ...asked(hole, "distanceFeet").map((aboutCaster) => ({
      ...aboutCaster,
      targetId,
      distanceFeet,
    })),
  ];
}

/** The ward holds, and the force strikes the Ogre instead. */
const forceTurnsToOgre =
  (positionId: string): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? {
          value: {
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
            failedOutcome: {
              kind: "newTarget",
              replacementTargetKind: "attackRoll",
              targetId: OGRE,
              spatialFacts: forceFacts(hole, OGRE, positionId, 30).map(
                (fact) =>
                  fact.kind === "spellTarget"
                    ? { ...fact, cover: "none" }
                    : fact,
              ),
            },
          },
        }
      : undefined;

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
          coveredAsAsked(tellsAsked(OGRE, around, atOgre(30))),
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
          coveredAsAsked(tellsAsked(OGRE, around, atOgre(5))),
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
          coveredAsAsked(tellsAsked(OGRE, around, forceStrikes("force", 30))),
          misses,
        ]);
        expect(rollModeIn(questions)).toBe("disadvantage");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:4709 (Sanctuary): "must succeed on a Wisdom
    // saving throw or either choose a new target or lose the attack or spell."
    it("Spiritual Weapon at a warded creature asks the same about its new target", async () => {
      await Table.play(surface, twoClericsAndOgre(), async (table) => {
        await table.act(casts("Sanctuary"), [touches(CASTER)]);
        await table.endTurn();
        const questions: Json[] = [];
        await table.act(casts("Spiritual Weapon"), [
          noting(questions),
          placesForce("force"),
          coveredAsAsked(forceStrikes("force", 30, CASTER)),
          forceTurnsToOgre("force"),
          misses,
        ]);
        expect(questions.map(({ kind }) => kind)).toContain("attackRoll");
        await table.endTurn();
        await table.endTurn();
        // A spell of the Cleric's own ends the ward, which a battle can't end with.
        await table.act(casts("Guiding Bolt"), [
          coveredAsAsked(castsAt(OGRE, undefined, { distanceFeet: 30 })),
          misses,
        ]);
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
