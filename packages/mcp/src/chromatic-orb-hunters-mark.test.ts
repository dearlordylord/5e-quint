import { describe, expect, it } from "vitest";
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { fixedProgressionForClassPath } from "../../character-creation-runtime/src/support-gates.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  castsAt,
  inTurn,
  keepsConcentration,
  leapsTo,
  leapsToNobody,
  losesConcentration,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  Table,
  SURFACES,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";

const HUNTER = "orb-hunter";
const QUARRY = "marked-hunter";
const BYSTANDER = "bystander";

function hunter(id: string, initiative: number) {
  const wizard = classUnitId(unitId("class_wizard"));
  const ranger = classUnitId(unitId("class_ranger"));
  const spells = [
    "chromatic_orb",
    "burning_hands",
    "magic_missile",
    "mage_armor",
    "sleep",
    "detect_magic",
  ].map(creationChoiceOptionId);
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:${id}`,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: fixedProgressionForClassPath([wizard, ranger]),
      standardArrayAssignment: {
        str: 8,
        dex: 14,
        con: 12,
        int: 15,
        wis: 13,
        cha: 10,
      },
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(wizard, WIZARD_SPELLBOOK_CHOICE_KEY)]: spells,
        [testUnitChoiceSourceKey(wizard, WIZARD_PREPARED_SPELL_CHOICE_KEY)]:
          spells.slice(0, 4),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: finalized.build,
    initiative,
    unitLibrary,
  });
}

const acid: Answer = (hole) =>
  hole.kind === "damageTypeChoice" ? { value: "acid" } : undefined;

// .references/srd-5.2.1/spells.md:3240 grants Force on an attack roll hit.
// Only Chromatic Orb's d8s can cause its leap (spells.md:979).
const orbHit =
  (critical = false): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? {
          value: {
            total: critical ? 25 : 18,
            d20TestRoll: { tag: "single", naturalD20: critical ? 20 : 13 },
          },
        }
      : undefined;

const damageRoll =
  (orb: readonly number[], force?: readonly number[]): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice") return undefined;
    // Answer the extra die only after the tools ask for it.
    expect(hole.spellTargetDamageRiders ?? []).toEqual(
      force === undefined
        ? []
        : [
            expect.objectContaining({
              kind: "spellMarkedDamageRider",
              damage: expect.objectContaining({ damageType: "force" }),
            }),
          ],
    );
    return {
      value: [
        { results: orb },
        ...(force === undefined ? [] : [{ results: force }]),
      ],
    };
  };

const battle = () =>
  battleOf({
    battleIdText: "battle:orb-mark",
    characters: [hunter(HUNTER, 20), hunter(QUARRY, 15)],
    monsters: [ogre(BYSTANDER, 5)],
  });

async function markBoth(table: Table) {
  const marked = await table.act(castsSpell("Hunter's Mark"), [
    castsAt(QUARRY),
  ]);
  const before = hitPointsOf(marked, QUARRY);
  expect(before).toBeGreaterThan(9);
  await table.endTurn();
  await table.act(castsSpell("Hunter's Mark"), [castsAt(BYSTANDER)]);
  await table.endTurn();
  await table.endTurn();
  return Number(before);
}

describe.each(SURFACES)("Chromatic Orb with Hunter's Mark on %s", (surface) => {
  it.each([true, false])(
    "adds Force before the target's single Concentration save (success %s)",
    async (succeeds) => {
      await Table.play(surface, battle(), async (table) => {
        const before = await markBoth(table);
        const questions: Json[] = [];
        const result = await table.act(castsSpell("Chromatic Orb"), [
          noting(questions),
          acid,
          inTurn(castsAt(QUARRY, undefined, { distanceFeet: 30 })),
          orbHit(),
          damageRoll([1, 2, 3], [3]),
          succeeds ? keepsConcentration : losesConcentration,
        ]);
        expect(hitPointsOf(result, QUARRY)).toBe(before - 9);
        expect(
          questions.filter(({ kind }) => kind === "concentrationSavingThrow"),
        ).toMatchObject([{ damageAmount: 9, dc: 10 }]);
        expect(
          questions.filter(({ kind }) => kind === "rolledDice"),
        ).toHaveLength(1);
        expect(result.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    },
  );

  it("rechecks the mark when matching Orb d8s leap to another creature", async () => {
    await Table.play(surface, battle(), async (table) => {
      const before = await markBoth(table);
      const questions: Json[] = [];
      const result = await table.act(castsSpell("Chromatic Orb"), [
        noting(questions),
        acid,
        inTurn(
          castsAt(QUARRY, undefined, { distanceFeet: 30 }),
          leapsTo(BYSTANDER, 30),
        ),
        orbHit(),
        inTurn(damageRoll([2, 2, 2], [3]), damageRoll([1, 2, 3])),
        keepsConcentration,
      ]);
      expect(hitPointsOf(result, QUARRY)).toBe(before - 9);
      expect(hitPointsOf(result, BYSTANDER)).toBe(68 - 6);
      expect(
        questions.filter(({ kind }) => kind === "concentrationSavingThrow"),
      ).toMatchObject([{ damageAmount: 9, dc: 10 }]);
      expect(result.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  });

  it("doubles the Orb and Force dice on a Critical Hit", async () => {
    await Table.play(surface, battle(), async (table) => {
      const before = await markBoth(table);
      const questions: Json[] = [];
      const result = await table.act(castsSpell("Chromatic Orb"), [
        noting(questions),
        acid,
        inTurn(castsAt(QUARRY, undefined, { distanceFeet: 30 })),
        orbHit(true),
        damageRoll([1, 1, 1, 1, 1, 1], [1, 1]),
        keepsConcentration,
        leapsToNobody,
      ]);
      expect(hitPointsOf(result, QUARRY)).toBe(before - 8);
      expect(
        questions.filter(({ kind }) => kind === "concentrationSavingThrow"),
      ).toMatchObject([{ damageAmount: 8, dc: 10 }]);
      expect(result.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  });
});
