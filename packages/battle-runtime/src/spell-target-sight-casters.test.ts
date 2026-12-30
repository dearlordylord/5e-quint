// Who else needs "a creature you can see" for its spell: a wand's holder, a
// Stat Block, and a caster that a ward sends to another target. The rule is in
// spell-target-sight.test.ts.
import { statBlockId } from "@dnd/shared/game-facts";
import {
  movementFeet,
  OwnedItemInstanceIdSchema,
  resourceCount,
} from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { expect, test } from "vitest";
import {
  characterSeed,
  statBlockCatalog,
  statBlockCreatureInit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { LIT, senseUnitRefs } from "./creature-sight-cases.test-support.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import {
  castAt,
  names,
  targetHole,
} from "./hunt-surface-ambiguity-table.test-support.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** The creatures that the darts on offer now can strike. */
const dartTargets = (t: HuntTable) =>
  t
    .acts()
    .flatMap(({ initialHoles }) => initialHoles)
    .flatMap((hole) =>
      hole.kind === "spellTargetAllocation" ? [hole.choices] : [],
    );

const invisible = person(C, 40, 40, spells(["invisibility"], 2));

/** A holds a Wand of Magic Missiles, and has no spell of its own. */
function wandHolder() {
  const wand = unitLibrary.requireUnit("magic_item_wand_of_magic_missiles");
  if (
    wand.kind !== "magic_item" ||
    !("mechanics" in wand) ||
    wand.mechanics.family !== "spellcasting_charge_pool"
  )
    throw new Error("Expected the wand.");
  const { id, mechanics } = wand;
  const seed = characterSeed({
    combatantId: A,
    displayName: "A",
    initiative: 30,
    attack: null,
    selectedLoadout: {
      heldItem: {
        instanceId: OwnedItemInstanceIdSchema.make("wand:held"),
        hand: "left",
      },
    },
    spellcasting: {
      ...wizardSpellcasting({ cantrips: [], preparedSpells: [] }),
      spellSlots: [],
      spellAccesses: [
        {
          source: { tag: "heldItem", sourceUnit: { id, mechanics } },
          spellcastingAbilityModifier: 0,
          spells: [spellRecord("magic_missile")],
        },
      ],
    },
  });
  return {
    ...seed,
    creatureInit: {
      ...seed.creatureInit,
      heldItemChargePool: {
        definitionId: id,
        mechanics,
        lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
        remaining: resourceCount(3),
      },
    },
  };
}

const nightHag = () =>
  statBlockCreatureInit({
    combatantId: A,
    initiative: 30,
    statBlock: assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_night_hag"),
    ),
  });

test.each([
  ["a Wand of Magic Missiles", wandHolder],
  ["a Night Hag", nightHag],
] as const)("the darts of %s pass an Invisible creature by", (_who, holder) => {
  const offered = (hides: boolean) => {
    const t = battleOf(false, invisible, holder(), person(B, 20, 40));
    if (hides) castAt(t, C, "invisibility", B);
    t.endTurn(C);
    return dartTargets(t);
  };
  const seen = offered(false);
  expect(seen.length).toBeGreaterThan(0);
  for (const choices of seen) expect(choices).toContain(B);
  const left = offered(true);
  expect(left).toHaveLength(seen.length);
  for (const choices of left) {
    expect(choices).not.toContain(B);
    expect(choices).toContain(C);
  }
});

// spells.md, "Sanctuary": the caster that fails its save "must either choose a
// new target or lose the attack or spell".
test("a ward's new target has to be seen too, and its question takes the table's facts", () => {
  const t = battleOf(
    false,
    person(C, 40, 40, spells(["invisibility"], 2)),
    person(D, 35, 40, spells(["sanctuary"])),
    person(A, 30, 40, {
      ...spells(["magic_missile"]),
      characterUnitRefs: senseUnitRefs("truesight", "wizard"),
    }),
    person(B, 20, 40),
  );
  castAt(t, C, "invisibility", C);
  t.endTurn(C);
  castAt(t, D, "sanctuary", B);
  t.endTurn(D);
  t.cast("magic_missile");
  const atC = names(targetHole(t), A, C);
  t.answer(names(targetHole(t), A, B));
  const ward = t.hole("targetingSaveInterdictionOutcome");
  expect(ward).toMatchObject({
    targetSightRequest: {
      kind: "actorSeesTarget",
      actorId: A,
      sightFactsRequiredFor: [C],
    },
  });
  const refused = (feet?: number) =>
    t.refusal({
      kind: "ordinarySubject",
      subject: t.holes().replaySubject,
      fills: [movedTo(ward, atC, feet)],
    });
  expect(refused()).toMatch(/supply distanceFeet and targetSightFacts/);
  expect(refused(35)).toMatch(/can't see C/);
  expect(refused(30)).toBeNull();
});

/** The save fails, and the darts go to C, at this distance. */
function movedTo(
  hole: Extract<
    BattleHole,
    { readonly kind: "targetingSaveInterdictionOutcome" }
  >,
  darts: BattleFill,
  feet: number | undefined,
): BattleFill {
  if (darts.kind !== "spellTargetAllocation")
    throw new Error("Expected the darts.");
  return {
    kind: "targetingSaveInterdictionOutcome",
    holeId: hole.holeId,
    value: {
      succeeded: false,
      withoutRoll: true,
      failedOutcome: {
        kind: "newTarget",
        replacementTargetKind: "nonAttack",
        targetId: C,
        spatialFacts: darts.spatialFacts.map((fact) =>
          fact.kind !== "spellTarget" || feet === undefined
            ? fact
            : {
                ...fact,
                distanceFeet: movementFeet(feet),
                targetSightFacts: LIT,
              },
        ),
      },
    },
  };
}

// spells.md, "Counterspell": "which you take when you see a creature within 60
// feet of yourself casting a spell". The table's word alone counts here, and the
// battle asks for it though it knows that B sees nobody.
test.fails(
  "RED a Blinded creature isn't asked whether it sees a casting to counter",
  () => {
    const t = battleOf(
      false,
      person(C, 40, 40, spells(["blindness_deafness"], 2)),
      person(A, 30, 40, spells(["command"])),
      person(B, 20, 40, spells(["counterspell"], 3)),
    );
    castAt(t, C, "blindness_deafness", B, { until: "spellCast" });
    if (t.asks() !== "nothing") t.pass(B);
    castRest(t);
    t.endTurn(C);
    expect(
      t
        .acts()
        .flatMap(({ initialHoles }) => initialHoles)
        .flatMap((hole) =>
          "spellCastReactionRequests" in hole
            ? (hole.spellCastReactionRequests ?? [])
            : [],
        ),
    ).toEqual([]);
  },
);

/** B fails its save against the blindness. */
function castRest(t: HuntTable) {
  t.save(B);
}
