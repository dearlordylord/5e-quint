// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt character-creation.feat-grant-occurrences
// KERNEL-COVERAGE: parity-witness CREATION.FEAT_GRANT_OCCURRENCE.CHOICE_LIFECYCLE
import { unitId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { expect, test } from "vitest";
import { z } from "zod";
import {
  advanceCharacterBuildClassLevel,
  creationChoiceOptionId,
  type CharacterBuild,
  type CharacterBuildClassLevelGain,
} from "./index.ts";
import {
  built,
  finishedDraft,
  openFeats,
  unitLibrary,
  withoutFeats,
} from "./mixed-class-feats.test-support.ts";
import { classId } from "./new-class-level-gain.test-support.ts";
import { CLASS_FEATURE_FEAT_CHOICE_KEY } from "./phase1-manifest.ts";
import { listPreparedSpellGainForNextLevel } from "./repeated-feat-grants.test-support.ts";

const questionSchema = z.object({
  way: z.enum(["creation", "levelGain"]),
  characterLevel: z.coerce.number(),
  held: z.string(),
});
type Question = z.infer<typeof questionSchema>;

const IMPROVEMENT = "fighter_ability_score_improvement_l4";
const PALADIN_STYLE = "paladin_fighting_style";
/** Every question of the spec once. */
const QUESTIONS = 16;

/** The feats that creation lists for one grant once its choice is taken back. */
function offeredAtCreation(
  draft: ReturnType<typeof finishedDraft>,
  grant: readonly [string, number?],
): readonly string[] {
  const [open, ...others] = openFeats(withoutFeats(draft, grant));
  if (open === undefined || others.length > 0)
    throw new Error("Expected one open feat choice.");
  return open.options;
}

/** The feats that a level gain without its feat is told to choose from. */
function offeredAtLevelGain(
  build: CharacterBuild,
  levelGain: CharacterBuildClassLevelGain,
): readonly string[] {
  const result = advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain,
  });
  if (Result.isSuccess(result) || !("openChoices" in result.failure))
    throw new Error(`Expected open choices: ${JSON.stringify(result)}`);
  const [open, ...others] = (result.failure.openChoices?.holes ?? []).filter(
    ({ source }) =>
      source.tag === "unitChoice" &&
      source.choiceKey === CLASS_FEATURE_FEAT_CHOICE_KEY,
  );
  if (open === undefined || others.length > 0)
    throw new Error("Expected one open feat choice.");
  return open.options.map(({ optionId }) => optionId);
}

function offeredImprovements({ way, characterLevel, held }: Question) {
  const draft = (fighterLevel: number) =>
    finishedDraft(
      [
        ["ranger", characterLevel - 6],
        ["fighter", fighterLevel],
      ],
      {
        fighter_fighting_style: ["feat_archery"],
        ranger_fighting_style: ["defense"],
        [IMPROVEMENT]: [held, "feat_ability_score_improvement"],
      },
    );
  return way === "creation"
    ? offeredAtCreation(draft(6), [IMPROVEMENT, 6])
    : offeredAtLevelGain(built(draft(5)), {
        tag: "classLevelGain",
        classUnitId: classId("fighter"),
        hitPointRule: { tag: "fixedHigherLevelGain" },
      });
}

function offeredStyles({ way, held }: Question) {
  const draft = (paladinLevel: number) =>
    finishedDraft(
      [
        ["fighter", 1],
        ["paladin", paladinLevel],
      ],
      {
        fighter_fighting_style: [held],
        [PALADIN_STYLE]: [held === "defense" ? "feat_archery" : "defense"],
      },
    );
  if (way === "creation") return offeredAtCreation(draft(2), [PALADIN_STYLE]);
  const build = built(draft(1));
  const classUnitId = classId("paladin");
  return offeredAtLevelGain(build, {
    tag: "classLevelGainWithListPreparedSpellcasting",
    classUnitId,
    hitPointRule: { tag: "fixedHigherLevelGain" },
    preparedSpellcasting: listPreparedSpellGainForNextLevel({
      build,
      classUnitId,
      unitLibrary,
    }),
    gainedChoices: [
      {
        kind: "unitChoice",
        featureUnitId: unitId(PALADIN_STYLE),
        choiceKey: PALADIN_STYLE,
        optionIds: [creationChoiceOptionId("fighting_style_feat")],
      },
    ],
  });
}

const driver = defineDriver(
  {
    init: {},
    doAskImprovement: { question: questionSchema },
    doAskFightingStyle: { question: questionSchema },
  },
  () => {
    type Asked = { readonly question: Question };
    let offered: readonly string[] = [];
    return {
      init: () => {
        offered = [];
      },
      doAskImprovement: ({ question }: Asked) => {
        offered = offeredImprovements(question);
      },
      doAskFightingStyle: ({ question }: Asked) => {
        offered = offeredStyles(question);
      },
      getState: () => new Set(offered),
    };
  },
);

test(
  "creation and level gains offer the feats that Quint offers",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "character-creation-feat-offers.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver,
      maxSteps: QUESTIONS,
      needsAllSteps: true,
      stateCheck: stateCheck(
        (raw) => z.object({ qOffered: z.set(z.string()) }).parse(raw).qOffered,
        (spec, impl) => {
          expect(impl).toEqual(spec);
          return true;
        },
      ),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
