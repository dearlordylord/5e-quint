// KERNEL-COVERAGE: parity-witness SHEET.SPELL_ACCESS.LONG_REST_PREPARED_REPLACEMENT
import { isDeepStrictEqual } from "node:util";
import { unitId } from "@dnd/shared/game-facts";
import { spellSlotLevel, type SpellSlotLevel } from "@dnd/shared/types";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  fixture,
  incomingPolarGrantFixture,
  rested,
} from "./long-rest-prepared-spells.test-support.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";
import type {
  CharacterSheetLongRestInput,
  CharacterSheetLongRestPreparationSourceChoice,
} from "./sheet-types.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";

const actions = { init: {}, step: {} } as const;
type Replacements =
  CharacterSheetLongRestPreparationSourceChoice["replacements"];
type Preparation = Pick<
  ReturnType<typeof fixture>,
  "sheet" | "selected" | "spellcastingSourceUnitId"
>;
type Scenario = {
  readonly input: Preparation;
  readonly replacements: Replacements;
  readonly spentSlotLevel?: SpellSlotLevel;
  readonly incomingLand?: CharacterSheetLongRestInput["druidCircleLandChoice"];
};

function selectedAfter(
  selected: Preparation["selected"],
  replacements: Replacements,
) {
  return selected.map(
    (spell) =>
      replacements.find(
        ({ removedSpellUnitId }) => spell === removedSpellUnitId,
      )?.addedSpellUnitId ?? spell,
  );
}

test(
  "replays Long Rest class allowances, eligibility and always-prepared exclusion",
  async () => {
    const driver = defineDriver(actions, () => {
      const ranger = fixture("ranger");
      const rangerWithSecondLevelSlots = fixture("ranger", 5);
      const polar = incomingPolarGrantFixture();
      const paladin = fixture("paladin");
      const cleric = fixture("cleric");
      const druid = fixture("druid");
      const secondLevelSpell = unitId("spike_growth");
      const rangerGrant = unitId("hunters_mark");
      expect(ranger.rules.eligible.has(secondLevelSpell)).toBe(false);
      expect(ranger.selected).not.toContain(secondLevelSpell);
      expect(ranger.rules.alwaysPrepared.has(secondLevelSpell)).toBe(false);
      expect(
        rangerWithSecondLevelSlots.rules.eligible.has(secondLevelSpell),
      ).toBe(true);
      expect(rangerWithSecondLevelSlots.selected).not.toContain(
        secondLevelSpell,
      );
      expect(
        rangerWithSecondLevelSlots.rules.alwaysPrepared.has(secondLevelSpell),
      ).toBe(false);
      expect(ranger.rules.eligible.has(rangerGrant)).toBe(true);
      expect(ranger.selected).not.toContain(rangerGrant);
      expect(ranger.rules.alwaysPrepared.has(rangerGrant)).toBe(true);

      const scenarios: readonly Scenario[] = [
        { input: ranger, replacements: [ranger.first] },
        { input: ranger, replacements: [ranger.second, ranger.first] },
        {
          input: ranger,
          replacements: [
            { ...ranger.first, addedSpellUnitId: secondLevelSpell },
          ],
        },
        {
          input: rangerWithSecondLevelSlots,
          replacements: [
            {
              ...rangerWithSecondLevelSlots.first,
              addedSpellUnitId: secondLevelSpell,
            },
          ],
          spentSlotLevel: spellSlotLevel(2),
        },
        {
          input: ranger,
          replacements: [{ ...ranger.first, addedSpellUnitId: rangerGrant }],
        },
        { input: paladin, replacements: [paladin.first] },
        { input: paladin, replacements: [paladin.second, paladin.first] },
        { input: cleric, replacements: [cleric.second, cleric.first] },
        { input: druid, replacements: [druid.second, druid.first] },
        {
          input: polar,
          replacements: [polar.replacement],
          incomingLand: "polar",
        },
        {
          input: polar,
          replacements: [polar.replacement],
          incomingLand: "temperate",
        },
      ];

      const initial = {
        accepted: true,
        exactSelectedOrder: true,
        slotLifecycle: true,
        landSettlement: true,
      };
      let state = initial;
      let replayIndex = 0;
      return {
        init: () => {
          state = initial;
          replayIndex = 0;
        },
        step: () => {
          const scenario = scenarios[replayIndex];
          if (scenario === undefined)
            throw new Error("Expected a Long Rest preparation scenario.");
          const { input, replacements, spentSlotLevel, incomingLand } =
            scenario;
          const { sheet, spellcastingSourceUnitId, selected } = input;
          const spent = success(
            spendCharacterSheetSpellSlot({
              sheet,
              spellLevel: spentSlotLevel ?? spellSlotLevel(1),
              spellSlotSource: undefined,
            }),
          );
          const selectedBefore = [...selected];
          const expendituresBefore = structuredClone(
            spent.spellSlotExpenditures,
          );
          const landBefore = structuredClone(spent.druidCircleLand);
          expect(expendituresBefore).toHaveLength(1);

          const result = rested(
            spent,
            [{ spellcastingSourceUnitId, replacements }],
            incomingLand,
          );
          const accepted = Result.isSuccess(result);
          const retained = accepted ? result.success : spent;
          const source = retained.build.spellcasting?.sources.find(
            (candidate) => candidate.sourceUnitId === spellcastingSourceUnitId,
          );
          state = {
            accepted,
            exactSelectedOrder: isDeepStrictEqual(
              source?.preparedSpells,
              accepted
                ? selectedAfter(selectedBefore, replacements)
                : selectedBefore,
            ),
            slotLifecycle: isDeepStrictEqual(
              retained.spellSlotExpenditures,
              accepted ? [] : expendituresBefore,
            ),
            landSettlement: isDeepStrictEqual(
              retained.druidCircleLand,
              accepted && incomingLand !== undefined
                ? { land: incomingLand }
                : landBefore,
            ),
          };
          replayIndex += 1;
        },
        getState: () => ({ ...state, replayIndex }),
      };
    });
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "character-sheet-long-rest-prepared-spells.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver,
      maxSteps: 11,
      stateCheck: stateCheck(
        (raw) => {
          if (
            typeof raw !== "object" ||
            raw === null ||
            !("qState" in raw) ||
            !("qReplayIndex" in raw) ||
            typeof raw.qState !== "object" ||
            raw.qState === null
          ) {
            throw new Error("Expected the Long Rest preparation replay state.");
          }
          return { ...raw.qState, replayIndex: Number(raw.qReplayIndex) };
        },
        (spec, impl) => {
          expect(impl).toEqual(spec);
          return true;
        },
      ),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
