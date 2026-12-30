// A readied spell released at a target that the table places out of its reach
// ends, as if its trigger had been ignored. The MCP tests play it on; these
// cover what no surface shows.
import { describe, expect, test } from "vitest";
import {
  battleId,
  battleObjectId,
  battleResolutionHolesForTest,
  cantripSpellInvocationRef,
  characterSeed,
  combatantId,
  findHole,
  movementFeet,
  objectTargetFill,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireNeedsHoles,
  resolveBattleSubject,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  spellSlotInvocationRef,
  spellTargetAllocationFill,
  startBattleSessionRight,
  targetFill,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
} from "./battle-runtime.test-support.ts";
import { releaseReadiedSpellAfterHit } from "./readied-object-spell.test-support.ts";
import {
  protectedCreaturesFill,
  protectedCreaturesHole,
  sculptSpellsUnitRef,
} from "./sculpt-spells.test-support.ts";

const INVOCATIONS = {
  fire_bolt: cantripSpellInvocationRef("fire_bolt", "spellAttackDamage"),
  sacred_flame: cantripSpellInvocationRef("sacred_flame", "saveGatedDamage"),
  chromatic_orb: spellSlotInvocationRef(
    "chromatic_orb",
    1,
    "chainedSpellAttackDamage",
  ),
  magic_missile: spellSlotInvocationRef(
    "magic_missile",
    1,
    "repeatedDamageAllocation",
  ),
};
type Spell = keyof typeof INVOCATIONS;

/** The released spell, once its target is asked for. */
function released(
  spell: Spell,
  caster: Pick<
    Parameters<typeof releaseReadiedSpellAfterHit>[0],
    "characterUnitRefs"
  > = {},
) {
  const { releaseStart, releaseSubject } = releaseReadiedSpellAfterHit({
    battleIdValue: battleId("impossible-readied-spell"),
    spells: {
      cantrips: [spellRecord("fire_bolt"), spellRecord("sacred_flame")],
      preparedSpells: [
        spellRecord("chromatic_orb"),
        spellRecord("magic_missile"),
      ],
    },
    invocation: INVOCATIONS[spell],
    ...caster,
  });
  const { state } = releaseStart;
  const earlier: BattleFill[] = [];
  const answers = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state,
      subject: releaseSubject,
      fills: [...earlier, ...fills],
    });
  if (spell === "chromatic_orb") {
    const damageType = requireHole(answers(), "damageTypeChoice");
    earlier.push({
      kind: "damageTypeChoice",
      holeId: damageType.holeId,
      value: "fire",
    });
  }
  return { state, answers };
}

const nobody = combatantId("nobody");

/** Names the target, and reports the facts of it that `place` gives. */
function targets(
  spell: Spell,
  { answers }: ReturnType<typeof released>,
  targetId: typeof nobody,
  ...places: readonly {
    readonly distanceFeet?: number;
    readonly cover?: "none" | "total";
  }[]
): BattleFill {
  const hole = requireHole(answers(), "targetChoice");
  const request = hole.spellTargetSpatialFactRequest;
  if (request === undefined) throw new Error(`${spell} asks for no facts.`);
  const { casterId, sourceProcedureRef } = request;
  return targetFill(
    hole,
    targetId,
    places.map(({ distanceFeet, ...cover }) => ({
      kind: "spellTarget" as const,
      casterId,
      targetId,
      sourceProcedureRef,
      ...cover,
      ...(distanceFeet === undefined
        ? {}
        : { distanceFeet: movementFeet(distanceFeet) }),
    })),
  );
}

function expectReleaseEnded(result: ReturnType<typeof resolveBattleSubject>) {
  if (result.tag === "invalid") throw new Error(result.message);
  const caster = result.state.combatants.get(wizardId);
  expect(caster?.reactionAvailable).toBe(true);
  expect(caster?.concentration?.effectKind).toBe("readiedSpell");
  expect(result.state.readiedSpells.has(wizardId)).toBe(true);
}

describe.each(["fire_bolt", "sacred_flame", "chromatic_orb"] as const)(
  "a readied %s",
  (spell) => {
    test.each([
      ["out of range", { distanceFeet: 130 }],
      ["behind Total Cover", { distanceFeet: 5, cover: "total" }],
    ] as const)("ends at a target %s, and stays readied", (_where, place) => {
      const release = released(spell);
      const caster = release.state.combatants.get(wizardId);
      expect(caster?.reactionAvailable).toBe(false);
      expect(requireHole(release.answers(), "targetChoice")).toMatchObject({
        spellTargetSpatialFactRequest: { endsReactionIfImpossible: true },
      });
      expectReleaseEnded(
        release.answers(targets(spell, release, skeletonId, place)),
      );
    });

    test.each([
      ["no fact", skeletonId, []],
      ["a creature that isn't in the battle", nobody, [{ distanceFeet: 130 }]],
    ] as const)("is refused with %s", (_what, targetId, places) => {
      const release = released(spell);
      expect(
        release.answers(targets(spell, release, targetId, ...places)),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    });
  },
);

test("an Evoker's readied Sacred Flame ends at a target out of range, whatever is answered after it", () => {
  const release = released("sacred_flame", {
    characterUnitRefs: [sculptSpellsUnitRef()],
  });
  const near = targets("sacred_flame", release, skeletonId, {
    distanceFeet: 5,
  });
  const protection = protectedCreaturesFill(
    protectedCreaturesHole(
      battleResolutionHolesForTest(requireNeedsHoles(release.answers(near))),
    ),
    [],
  );
  const far = targets("sacred_flame", release, skeletonId, {
    distanceFeet: 130,
  });
  expectReleaseEnded(release.answers(far, protection));
});

test.each([
  ["out of range", { distanceFeet: movementFeet(130) }],
  ["behind Total Cover", { distanceFeet: movementFeet(5), cover: "total" }],
] as const)("a readied Fire Bolt ends at an object %s", (_where, place) => {
  const release = released("fire_bolt");
  const hole = findHole(
    battleResolutionHolesForTest(requireNeedsHoles(release.answers())),
    "objectTargetChoice",
  );
  expect(hole).toMatchObject({
    spellObjectTargetSpatialFactRequest: { endsReactionIfImpossible: true },
  });
  const inReach = objectTargetFill({
    hole,
    objectId: battleObjectId("a-door"),
    rangeFeet: movementFeet(120),
    distanceFeet: movementFeet(5),
  });
  expectReleaseEnded(
    release.answers({
      ...inReach,
      spatialFacts: inReach.spatialFacts.map((fact) =>
        fact.kind === "spellObjectTarget" ? { ...fact, ...place } : fact,
      ),
    }),
  );
});

describe("a readied magic_missile", () => {
  test("ends when it is allocated to nobody, and stays readied", () => {
    const release = released("magic_missile");
    const hole = requireHole(release.answers(), "spellTargetAllocation");
    expect(hole.spellTargetSpatialFactRequest.endsReactionIfImpossible).toBe(
      true,
    );
    expectReleaseEnded(release.answers(spellTargetAllocationFill(hole, [])));
  });

  test.each([
    ["a creature that isn't in the battle", nobody, {}],
    ["a creature behind Total Cover", skeletonId, { cover: "total" as const }],
  ])("is refused with darts at %s", (_what, targetId, cover) => {
    const release = released("magic_missile");
    const hole = requireHole(release.answers(), "spellTargetAllocation");
    const darts = spellTargetAllocationFill(hole, [{ targetId, count: 3 }]);
    expect(
      release.answers({
        ...darts,
        spatialFacts: darts.spatialFacts.map((fact) => ({ ...fact, ...cover })),
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });
});

test("Magic Missile cast on one's own turn needs a target", () => {
  const session = startBattleSessionRight({
    battleId: battleId("magic-missile-at-nobody"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        classLevel: 5,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("magic_missile")],
        }),
      }),
      skeletonCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = {
    tag: "actionSpell" as const,
    actorId: wizardId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      wizardId,
      INVOCATIONS.magic_missile,
    ),
    mode: { tag: "cast" as const },
  };
  const { state } = session;
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "spellTargetAllocation",
  );
  expect(hole.spellTargetSpatialFactRequest).not.toHaveProperty(
    "endsReactionIfImpossible",
  );
  expect(
    resolveBattleSubject({
      state,
      subject,
      fills: [spellTargetAllocationFill(hole, [])],
    }),
  ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
});
