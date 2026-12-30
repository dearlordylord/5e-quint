// Is a casting that is refused refused before the caster's old spell ends?
//
// rules-glossary.md:455: "You lose Concentration on an effect the moment you
// start casting a spell that requires Concentration or activate another effect
// that requires Concentration."
//
// A casting that cannot be made never starts, whatever act the spell is a part
// of. So the old spell still decides whether the new one can be cast, even when
// the old spell is itself what forbids it, and it goes on after the refusal.
import {
  hasCondition,
  applyCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  spendAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "./antimagic-field.test-support.ts";
import { combatantIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import { soundlessAreas } from "./battle-reducer/soundless-area.ts";
import { SOUNDLESS_AREA_CAST_MESSAGE } from "./battle-reducer/soundless-area-spellcasting.ts";
import { markSpellSlotExpendedThisTurn } from "./battle-reducer/spell-turn-resources.ts";
import { submitToBattle } from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  battleStateWithAllocatedEffectForTest,
  testBattleCreatureStateWithConditions,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import {
  answersFor,
  CASTING_ROUTES,
  isCast,
  isQuickened,
  offeredCasting,
  routeCasterId,
  routeTargetId,
  sorcererWith,
  type CastingRoute,
  type CastingRouteName,
} from "./casting-routes.test-support.ts";
import { withState } from "./confusion.test-support.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import { play } from "./hunt-concentration-table.test-support.ts";
import { battleAreaId, type CombatantId } from "./identity.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { silencedBy } from "./soundless-area.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetListFill } from "./unit-profile-admission-spell-fill.test-support.ts";

type Hindrance = (state: BattleState, casterId: CombatantId) => BattleState;

/** The caster concentrates on a Silence that is somewhere else. */
const silenceElsewhere: Hindrance = (state, casterId) =>
  silencedBy(state, casterId, []);

/** The caster concentrates on the effect that this gives it. */
const concentratingOn =
  (give: Hindrance): Hindrance =>
  (state, casterId) => {
    const given = give(state, casterId);
    const caster = requireCombatant(given, casterId);
    const effect = caster.activeEffects.at(-1);
    if (effect === undefined || !("sourceProcedureRef" in effect))
      throw new Error("Expected the caster's own spell.");
    return {
      ...given,
      combatants: new Map(given.combatants).set(casterId, {
        ...caster,
        concentration: {
          sourceProcedureRef: effect.sourceProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
  };

/** The caster's own Resilient Sphere is around this creature. */
function concentratingOnSphere(
  state: BattleState,
  casterId: CombatantId,
  enclosedId: CombatantId,
): BattleState {
  const enclosed = withEnclosingBarrier(state, enclosedId, casterId);
  const barrier = requireCombatant(enclosed, enclosedId).activeEffects.at(-1);
  if (barrier?.kind !== "enclosingBarrier")
    throw new Error("Expected the barrier.");
  return {
    ...enclosed,
    combatants: new Map(enclosed.combatants).set(casterId, {
      ...requireCombatant(enclosed, casterId),
      concentration: {
        sourceProcedureRef: barrier.sourceProcedureRef,
        effectKind: "spellEffect",
      },
    }),
  };
}

const withTurnResources =
  (
    change: (
      resources: BattleState["currentTurnResources"],
      casterId: CombatantId,
    ) => BattleState["currentTurnResources"],
  ): Hindrance =>
  (state, casterId) => ({
    ...silenceElsewhere(state, casterId),
    currentTurnResources: change(state.currentTurnResources, casterId),
  });

/** No slot, use or charge is left for the spell. */
const nothingToSpend: Hindrance = (state, casterId) => {
  const silenced = silenceElsewhere(state, casterId);
  const caster = requireCombatant(silenced, casterId);
  if (caster.origin.kind !== "character")
    throw new Error("Expected a character.");
  const { spellcasting, heldItemChargePool: pool } = caster.origin;
  return {
    ...silenced,
    combatants: new Map(silenced.combatants).set(casterId, {
      ...caster,
      origin: {
        ...caster.origin,
        ...(spellcasting === undefined
          ? {}
          : {
              spellcasting: {
                ...spellcasting,
                spellSlots: spellcasting.spellSlots.map((slot) => ({
                  ...slot,
                  expended: slot.count,
                })),
              },
            }),
        resources: caster.origin.resources.map((resource) =>
          "usesRemaining" in resource
            ? { ...resource, usesRemaining: resourceCount(0) }
            : resource,
        ),
        ...(pool === undefined
          ? {}
          : {
              heldItemChargePool: {
                ...pool,
                disposition: {
                  kind: "live" as const,
                  remaining: resourceCount(0),
                },
              },
            }),
      },
    }),
  };
};

const HINDRANCES = {
  // spells.md:4978: "Casting a spell that includes a Verbal component is
  // impossible there."
  "inside its own Silence": (state, casterId) =>
    silencedBy(state, casterId, [casterId]),
  // spells.md:495: "No one can cast spells, take Magic actions, or create other
  // magical effects inside the aura".
  "inside its own Antimagic Field": concentratingOn((state, casterId) =>
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: casterId,
      effect: magicSuppressionEmanationEffectTemplateForTest({
        areaId: battleAreaId("own-antimagic-field"),
        aura: magicSuppressionEmanationMembershipForTest({
          sourceCombatantId: casterId,
          originIncluded: true,
          nonOriginCombatantIds: [],
        }),
      }),
    }),
  ),
  // spells.md:2682: "the target can't attack or cast spells."
  "in its own Gaseous Form": concentratingOn(withMistCloudForm),
  // No battle gets here: the condition ends Concentration itself. The state
  // only shows that the refusal comes first.
  Incapacitated: (state, casterId) => {
    const silenced = silenceElsewhere(state, casterId);
    const caster = requireCombatant(silenced, casterId);
    return {
      ...silenced,
      combatants: new Map(silenced.combatants).set(
        casterId,
        testBattleCreatureStateWithConditions(
          caster,
          applyCondition(caster.standaloneConditions, "incapacitated"),
        ),
      ),
    };
  },
  "without its action and Bonus Action": withTurnResources((resources) =>
    Result.getOrThrow(
      spendActivationResource(
        Result.getOrThrow(spendAction(resources, "magic")),
        { kind: "bonusAction" },
      ),
    ),
  ),
  // spells.md:167: "On a turn, you can expend only one spell slot to cast a
  // spell."
  "after another spell with a slot": withTurnResources((resources, casterId) =>
    Result.getOrThrow(markSpellSlotExpendedThisTurn(resources, casterId)),
  ),
  "with nothing left to spend": nothingToSpend,
} satisfies Readonly<Record<string, Hindrance>>;

type HindranceName = keyof typeof HINDRANCES;

const EVERY_HINDRANCE = Object.keys(HINDRANCES) as readonly HindranceName[];

/** The hindrances that leave a route's casting lawful. All others refuse it. */
const LAWFUL: Readonly<Record<CastingRouteName, readonly HindranceName[]>> = {
  "Magic action": [],
  "Bonus Action": [],
  "Bonus Action that Dashes": [],
  "Quickened Spell": [],
  "Ready action": [],
  // spells.md:167 counts spell slots, and a free use takes none.
  "free use": ["after another spell with a slot"],
  // magic-items.md:233: the spell "doesn't expend any of the user's spell
  // slots, and requires no components".
  "charged item": ["inside its own Silence", "after another spell with a slot"],
  "Stat Block": ["after another spell with a slot"],
  "1 minute": ["after another spell with a slot"],
};
const NOT_TRIED: Partial<Record<CastingRouteName, readonly HindranceName[]>> = {
  // At will, there is nothing to run out of. And the check for magic
  // suppression passes a Stat Block's casting that the battle does not offer
  // (magic-suppression-action-interdiction.ts), whatever the old spell is.
  "Stat Block": [
    "with nothing left to spend",
    "inside its own Antimagic Field",
  ],
  "1 minute": ["with nothing left to spend"],
};

const ROUTE_NAMES = Object.keys(CASTING_ROUTES) as readonly CastingRouteName[];

const cast = (
  session: BattleRuntimeSession,
  { subject }: { readonly subject: Parameters<typeof play>[1] },
) =>
  submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject,
    fills: [],
  });

function opening(route: CastingRoute) {
  const { session, casterId } = route;
  const free = withState(session, silenceElsewhere(session.state, casterId));
  const act = offeredCasting(free, route);
  if (act === undefined) throw new Error("Expected the casting to be offered.");
  return { free, act };
}

describe.each(ROUTE_NAMES)("a casting by %s", (name) => {
  test("ends the old spell when it is made", () => {
    const route = CASTING_ROUTES[name]();
    const { free, act } = opening(route);
    const played = play(free, act.subject, answersFor(route));
    expect(soundlessAreas(played.session.state)).toEqual([]);
    expect(
      requireCombatant(played.session.state, route.casterId).concentration
        ?.sourceProcedureRef,
    ).toBe(
      "procedureRef" in act.subject ? act.subject.procedureRef : undefined,
    );
  });

  const applicable = EVERY_HINDRANCE.filter(
    (hindrance) => NOT_TRIED[name]?.includes(hindrance) !== true,
  );
  test.each(
    applicable.filter((hindrance) => !LAWFUL[name].includes(hindrance)),
  )("is refused %s, and the old spell goes on", (hindrance) => {
    const route = CASTING_ROUTES[name]();
    const { act } = opening(route);
    const hindered = withState(
      route.session,
      HINDRANCES[hindrance](route.session.state, route.casterId),
    );
    const before = requireCombatant(hindered.state, route.casterId);
    expect(before.concentration).not.toBeNull();
    expect(offeredCasting(hindered, route)).toBeUndefined();
    const refused = cast(hindered, act);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { reason: "staleSubject" },
    });
    if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
    if (hindrance === "inside its own Silence" && name !== "1 minute")
      expect(refused.resolution.message).toBe(SOUNDLESS_AREA_CAST_MESSAGE);
    expect(
      requireCombatant(refused.resolution.session.state, route.casterId),
    ).toEqual(before);
  });

  test.each(LAWFUL[name])("is lawful %s", (hindrance) => {
    const route = CASTING_ROUTES[name]();
    const hindered = withState(
      route.session,
      HINDRANCES[hindrance](route.session.state, route.casterId),
    );
    const act = offeredCasting(hindered, route);
    if (act === undefined) throw new Error("Expected the casting.");
    const played = play(hindered, act.subject, answersFor(route));
    expect(soundlessAreas(played.session.state)).toEqual([]);
  });
});

// spells.md:228: "To target something with a spell, a caster must have a clear
// path to it". Nothing passes a Resilient Sphere, and the caster's own still
// stands when it picks the targets of the spell that will end it.
describe("a caster whose own Resilient Sphere stands", () => {
  const holdPerson = CASTING_ROUTES["Magic action"];
  // An area that stays can't be put down past the barrier.
  test.each([
    ["cast", isCast],
    ["cast with Quickened Spell", isQuickened],
  ])("around itself is refused Darkness, %s", (_how, casts) => {
    const route = sorcererWith("darkness", casts);
    const { casterId, session } = route;
    const { act } = opening(route);
    const hindered = withState(
      session,
      concentratingOnSphere(session.state, casterId, casterId),
    );
    expect(offeredCasting(hindered, route)).toBeUndefined();
    const refused = cast(hindered, act);
    expect(refused.tag).toBe("invalid");
    expect(refused.resolution.session.state).toEqual(hindered.state);
  });
  test.each([
    ["itself", routeCasterId],
    ["the target", routeTargetId],
  ])("around %s can target nobody past it", (_who, enclosedId) => {
    const route = holdPerson();
    const { casterId, session } = route;
    const enclosing: Hindrance = (state) =>
      concentratingOnSphere(state, casterId, enclosedId);
    const hindered = withState(session, enclosing(session.state, casterId));
    const act = offeredCasting(hindered, route);
    const asked = act === undefined ? undefined : cast(hindered, act);
    if (
      asked?.tag !== "needsHoles" ||
      asked.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected Hold Person to ask for its target.");
    const { frontier } = asked.resolution.envelope;
    const [question] = frontier.holes;
    for (const hole of [question, act?.initialHoles[0]]) {
      if (hole?.kind !== "spellTargetList")
        throw new Error("Expected a target list.");
      expect(hole.choices).toEqual([casterId]);
    }
    const refused = submitToBattle(
      asked.resolution.session,
      asked.transaction,
      {
        kind: "ordinarySubject",
        subject: frontier.replaySubject,
        fills: [
          spellTargetListFill(question, casterId, route.spellId, [
            routeTargetId,
          ]),
        ],
      },
    );
    if (refused.tag !== "invalid") throw new Error("Expected a refusal.");
    const { state } = refused.resolution.session;
    expect(combatantIsEnclosed(state, enclosedId)).toBe(true);
    expect(requireCombatant(state, casterId).concentration).not.toBeNull();
  });
});

test("no Reaction spell requires Concentration", () => {
  const reactions = unitLibrary
    .listUnits()
    .flatMap((unit) =>
      unit.kind === "spell" && unit.mechanics.castingTime.kind === "reaction"
        ? [[unit.id, unit.mechanics.duration.kind]]
        : [],
    );
  expect(reactions.length).toBeGreaterThan(0);
  expect(reactions.filter(([, kind]) => kind === "concentration")).toEqual([]);
});
