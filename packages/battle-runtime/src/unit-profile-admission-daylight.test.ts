// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-DAYLIGHT daylight
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-sunlight-emission
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { PositiveInteger } from "@dnd/shared/types";
import { StatBlockProcedureOrdinalSchema } from "@dnd/surface/surface/schema";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  battleEffectExecutionRefForTest,
  requireResolved,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import {
  battleAreaId,
  battleObjectId,
  type BattleEffectExecutionRef,
} from "./identity.ts";
import type { BattleFill, BattleRuntimeSession, BattleState } from "./index.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  battleFrontierInterruptDecisionForState,
  battleIlluminationFromLightEmitters,
  battleObscurementZones,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
} from "./index.ts";
import { projectionFactsAt } from "./level1-spatial-witness.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellTouchedObjectTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const daylightUnitId = "daylight";
const darknessUnitId = "darkness";
const sunlightAreaId = battleAreaId("sunlight-area");
const darknessAreaId = battleAreaId("darkness-area");
const lampId = battleObjectId("sunlit-lamp");

type SunlightAreaChoice = Extract<
  Extract<BattleFill, { readonly kind: "spellAreaChoice" }>["value"],
  { readonly kind: "sunlightArea" }
>;
type SunlightOrigin = SunlightAreaChoice["origin"];
type SlotLevel = 2 | 3 | 4;

const atPoint: SunlightOrigin = { kind: "point", areaId: sunlightAreaId };
const onLamp: SunlightOrigin = {
  kind: "object",
  objectId: lampId,
  wornOrCarried: false,
};

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> = {},
) {
  return spellBattle({
    preparedSpells: [
      spellRecord(daylightUnitId),
      spellRecord(darknessUnitId),
      spellRecord("continual_flame"),
      spellRecord("dispel_magic"),
      spellRecord("antimagic_field"),
      spellRecord("fog_cloud"),
    ],
    spellSlots: [
      { spellLevel: 2, count: 2 },
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 2 },
      { spellLevel: 8, count: 1 },
    ],
    ...input,
  });
}

function withState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The caster's next turn, a round after the given state. */
function nextCasterTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const targetTurn = requireResolved(
    endTurn({ state: session.state, actorId: spellCasterId }),
  );
  return withState(
    session,
    requireResolved(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
    ).state,
  );
}

function afterRounds(
  session: BattleRuntimeSession,
  rounds: number,
): BattleRuntimeSession {
  return Array.from({ length: rounds }).reduce<BattleRuntimeSession>(
    nextCasterTurn,
    session,
  );
}

function daylightCast(
  session: BattleRuntimeSession,
  input: {
    readonly origin?: SunlightOrigin;
    readonly darkness?: readonly BattleEffectExecutionRef[];
    readonly slotLevel?: 3 | 4;
  } = {},
) {
  const act = spellAct({
    session,
    spellId: daylightUnitId,
    slotLevel: input.slotLevel ?? 3,
  });
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
        value: {
          kind: "sunlightArea",
          origin: input.origin ?? atPoint,
          spellCreatedDarknessOverlaps: (input.darkness ?? []).map(
            (effectRef) => ({
              kind: "spellCreatedDarknessOverlapsArea",
              effectRef,
            }),
          ),
        },
      },
    ],
  });
}

function withDaylight(
  session: BattleRuntimeSession,
  input: Parameters<typeof daylightCast>[1] = {},
): BattleRuntimeSession {
  return withState(
    session,
    requireResolved(daylightCast(session, input)).state,
  );
}

function darknessCast(
  session: BattleRuntimeSession,
  input: {
    readonly slotLevel?: SlotLevel | "atWill";
    readonly light?: readonly BattleEffectExecutionRef[];
  } = {},
) {
  const act = spellAct({
    session,
    spellId: darknessUnitId,
    ...(input.slotLevel === "atWill"
      ? {}
      : { slotLevel: input.slotLevel ?? 2 }),
  });
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
        value: {
          kind: "magicalDarknessArea",
          areaId: darknessAreaId,
          originAnchor: { kind: "tableSelectedPoint" },
          spellCreatedLightOverlaps: (input.light ?? []).map((effectRef) => ({
            kind: "spellCreatedLightOverlapsArea",
            effectRef,
          })),
        },
      },
    ],
  });
}

function withDarkness(
  session: BattleRuntimeSession,
  input: Parameters<typeof darknessCast>[1] = {},
): BattleRuntimeSession {
  return withState(
    session,
    requireResolved(darknessCast(session, input)).state,
  );
}

function withFog(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = spellAct({ session, spellId: "fog_cloud", slotLevel: 2 });
  return withState(
    session,
    requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
            value: {
              kind: "persistentAreaTraitArea",
              areaId: battleAreaId("fog-area"),
              originAnchor: { kind: "tableSelectedPoint" },
            },
          },
        ],
      }),
    ).state,
  );
}

function darknessEffects(state: BattleState, casterId = spellCasterId) {
  return requireCombatant(state, casterId).activeEffects.filter(
    ({ kind }) => kind === "magicalDarknessPointOrigin",
  );
}

function darknessRef(
  state: BattleState,
  casterId = spellCasterId,
): BattleEffectExecutionRef {
  const [effect] = darknessEffects(state, casterId);
  if (effect === undefined) throw new Error("Expected magical Darkness.");
  return effect.effectRef;
}

function sunlight(state: BattleState) {
  const emitter = state.lightEmitters.find(
    (candidate) =>
      candidate.kind === "spellLightEmitter" &&
      candidate.emission.kind === "brightAndDim" &&
      candidate.emission.sunlight === true,
  );
  if (emitter === undefined) throw new Error("Expected sunlight.");
  return emitter;
}

function endDarknessAct(state: BattleState) {
  return discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endPersistentAreaTraitForEnvironment" &&
      subject.areaId === darknessAreaId,
  );
}

function spentSlots(state: BattleState, spellLevel: SlotLevel): number {
  const { origin } = requireCombatant(state, spellCasterId);
  if (origin.kind !== "character" || origin.spellcasting === undefined) {
    throw new Error("Expected a character spellcaster.");
  }
  const slot = origin.spellcasting.spellSlots.find(
    (candidate) => Number(candidate.spellLevel) === spellLevel,
  );
  if (slot === undefined) throw new Error("Expected the Spell Slot.");
  return Number(slot.expended);
}

/** The area as a glyph releases it: its full duration, no Concentration. */
function asReleasedByGlyph(cast: BattleRuntimeSession): BattleRuntimeSession {
  const caster = requireCombatant(cast.state, spellCasterId);
  return withState(cast, {
    ...cast.state,
    combatants: new Map(cast.state.combatants).set(spellCasterId, {
      ...caster,
      concentration: null,
      activeEffects: caster.activeEffects.map((effect) =>
        effect.kind === "magicalDarknessPointOrigin" ||
        effect.kind === "persistentAreaTrait"
          ? {
              ...effect,
              expiresAt: {
                kind: "duration",
                durationTicks: elapsedTimeTicks(100),
              },
            }
          : effect,
      ),
    }),
  });
}

describe("Daylight cast", () => {
  test("asks for a point or object within 60 feet at slot levels 3 and up", () => {
    const session = battle();
    const act = spellAct({ session, spellId: daylightUnitId, slotLevel: 4 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      { kind: "pointOrObjectOriginSphere", radiusFeet: movementFeet(60) },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "sunlightEmission",
      rangeFeet: movementFeet(60),
      dimAdditionalFeet: movementFeet(60),
      durationTicks: elapsedTimeTicks(600),
      dispelledSpellCreatedDarknessMaxSpellLevel: 3,
    });
    expect(() =>
      spellAct({ session, spellId: daylightUnitId, slotLevel: 2 }),
    ).toThrow();
  });

  test("puts sunlight at the point for an hour without Concentration", () => {
    const cast = requireResolved(daylightCast(battle()));
    expect(cast.state.lightEmitters).toEqual([
      expect.objectContaining({
        kind: "spellLightEmitter",
        sourceCombatantId: spellCasterId,
        sourceSpellLevel: 3,
        attachment: { kind: "area", areaId: sunlightAreaId },
        emission: {
          kind: "brightAndDim",
          brightRadiusFeet: movementFeet(60),
          dimAdditionalFeet: movementFeet(60),
          sunlight: true,
        },
        opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      }),
    ]);
    expect(
      requireCombatant(cast.state, spellCasterId).concentration,
    ).toBeNull();
    expect(canSpendAction(cast.state.currentTurnResources, "magic")).toBe(
      false,
    );
    expect(spentSlots(cast.state, 3)).toBe(1);
    assertBattleSnapshotCodecRoundTripForTest(cast.snapshot);
  });

  test("lights 60 feet brightly and 60 more dimly, whatever covers a point", () => {
    const { snapshot } = requireResolved(daylightCast(battle()));
    const lightAt = (distanceFeet: number) =>
      battleIlluminationFromLightEmitters(
        snapshot.lightEmitters,
        projectionFactsAt(
          snapshot.lightEmitters,
          sunlightAreaId,
          movementFeet(distanceFeet),
        ),
      );
    expect(lightAt(60)).toBe("brightLight");
    expect(lightAt(61)).toBe("dimLight");
    expect(lightAt(120)).toBe("dimLight");
    expect(lightAt(121)).toBe("darkness");
  });

  test("shines from an object until something opaque covers it", () => {
    const { snapshot, state } = requireResolved(
      daylightCast(battle(), { origin: onLamp }),
    );
    expect(sunlight(state)).toMatchObject({
      attachment: { kind: "object", objectId: lampId },
      opaqueCoverInteraction: { kind: "blocksEmission" },
    });
    const lightAt = (opaqueCover: boolean) =>
      battleIlluminationFromLightEmitters(
        snapshot.lightEmitters,
        projectionFactsAt(
          snapshot.lightEmitters,
          lampId,
          movementFeet(60),
          opaqueCover,
        ),
      );
    expect(lightAt(false)).toBe("brightLight");
    expect(lightAt(true)).toBe("darkness");
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
  });

  test("ends after its hour", () => {
    const almost = afterRounds(withDaylight(battle()), 599);
    expect(almost.state.lightEmitters).toHaveLength(1);
    expect(nextCasterTurn(almost).state.lightEmitters).toEqual([]);
  });

  test("a second casting leaves the first one shining", () => {
    const first = withDaylight(battle());
    const { state } = withDaylight(nextCasterTurn(first), {
      origin: onLamp,
      slotLevel: 4,
    });
    expect(state.lightEmitters).toMatchObject([
      { attachment: { kind: "area" }, sourceSpellLevel: 3 },
      { attachment: { kind: "object" }, sourceSpellLevel: 4 },
    ]);
    const ids = state.lightEmitters.map(({ effectRef }) => effectRef);
    expect(new Set(ids).size).toBe(2);
  });

  test("refuses a nameless origin", () => {
    expect(
      daylightCast(battle(), {
        origin: {
          kind: "point",
          areaId: "" as typeof sunlightAreaId,
        },
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("opens the window for Reactions to a casting", () => {
    const session = battle({
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const act = spellAct({ session, spellId: daylightUnitId, slotLevel: 3 });
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        {
          kind: "spellAreaChoice",
          holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
          value: {
            kind: "sunlightArea",
            origin: atPoint,
            spellCreatedDarknessOverlaps: [],
          },
        },
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(session)],
        },
      ],
    });
    expect(cast).toMatchObject({ frontier: { trigger: "spellCast" } });
    if (cast.tag !== "needsHoles") throw new Error("Expected a window.");
    expect(battleFrontierInterruptDecisionForState(cast.state)).not.toBeNull();
    expect(cast.state.lightEmitters).toEqual([]);
  });

  test("Dispel Magic ends it at the point it shines from", () => {
    const session = nextCasterTurn(withDaylight(battle()));
    const act = spellAct({ session, spellId: "dispel_magic", slotLevel: 3 });
    const hole = requireHole(act.initialHoles, "ongoingSpellTargetChoice");
    const target = {
      kind: "magicalEffect",
      effect: {
        kind: "spellLightEmitter",
        effectRef: sunlight(session.state).effectRef,
      },
    } as const;
    const { state } = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "ongoingSpellTargetChoice",
            holeId: hole.holeId,
            value: target,
            spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
          },
        ],
      }),
    );
    expect(state.lightEmitters).toEqual([]);
  });
});

describe("the sunlight area fill", () => {
  const fill = (origin: object) => ({
    kind: "spellAreaChoice",
    holeId: "spell-area",
    value: {
      kind: "sunlightArea",
      origin,
      spellCreatedDarknessOverlaps: [
        {
          kind: "spellCreatedDarknessOverlapsArea",
          effectRef: battleEffectExecutionRefForTest("darkness"),
        },
      ],
    },
  });

  test.each([atPoint, onLamp])("round-trips from $kind", (origin) => {
    const decoded = Schema.decodeUnknownSync(BattleFillSchema)(fill(origin));
    expect(Schema.encodeSync(BattleFillSchema)(decoded)).toEqual(fill(origin));
  });

  test("can't name an object that is worn or carried", () => {
    expect(() =>
      Schema.decodeUnknownSync(BattleFillSchema)(
        fill({ ...onLamp, wornOrCarried: true }),
      ),
    ).toThrow();
  });
});

describe("Daylight cast over magical Darkness", () => {
  test.each<SlotLevel>([2, 3])(
    "dispels Darkness of level %i with its caster's Concentration",
    (slotLevel) => {
      const session = nextCasterTurn(withDarkness(battle(), { slotLevel }));
      const { state } = withDaylight(session, {
        darkness: [darknessRef(session.state)],
      });
      expect(darknessEffects(state)).toEqual([]);
      expect(battleObscurementZones(state)).toEqual([]);
      expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
      expect(state.lightEmitters).toHaveLength(1);
    },
  );

  test("dispels Darkness a monster cast", () => {
    const { actions: _actions, ...goblinFacts } = statBlockRecord().statBlock;
    const session = battle({
      targetStatBlock: {
        ...statBlockRecord(),
        statBlock: {
          ...goblinFacts,
          actions: [
            {
              kind: "executable",
              procedureOrdinal: Schema.decodeSync(
                StatBlockProcedureOrdinalSchema,
              )(1),
              resourceRefs: { kind: "none" },
              procedure: {
                kind: "spellcasting",
                name: "Spellcasting",
                ability: "int",
                components: { v: true, s: true, m: false },
                spellSaveDc: { kind: "fixed", dc: PositiveInteger(16) },
                groups: [
                  {
                    kind: "at_will",
                    resourceRefs: { kind: "none" },
                    spells: [{ spellId: spellRecord(darknessUnitId).id }],
                  },
                ],
              },
            },
          ],
        },
      },
    });
    const monsterTurn = withState(
      session,
      requireResolved(endTurn({ state: session.state, actorId: spellCasterId }))
        .state,
    );
    const cast = withDarkness(monsterTurn, { slotLevel: "atWill" });
    const daylightTurn = withState(
      cast,
      requireResolved(endTurn({ state: cast.state, actorId: spellTargetId }))
        .state,
    );
    const { state } = withDaylight(daylightTurn, {
      darkness: [darknessRef(daylightTurn.state, spellTargetId)],
    });
    expect(darknessEffects(state, spellTargetId)).toEqual([]);
    expect(requireCombatant(state, spellTargetId).concentration).toBeNull();
  });

  test("leaves Darkness the table didn't report", () => {
    const session = nextCasterTurn(withDarkness(battle()));
    const { state } = withDaylight(session);
    expect(darknessEffects(state)).toHaveLength(1);
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  });

  test("can't dispel level 4 Darkness, even with a higher slot", () => {
    const session = nextCasterTurn(withDarkness(battle(), { slotLevel: 4 }));
    expect(
      daylightCast(session, {
        darkness: [darknessRef(session.state)],
        slotLevel: 4,
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A sunlight overlap must name spell-created Darkness of a level the sunlight dispels.",
    });
    const { state } = withDaylight(session);
    expect(darknessEffects(state)).toHaveLength(1);
    expect(endDarknessAct(state)).toBeUndefined();
  });

  test("refuses an unknown effect, another spell's area and a repeated one", () => {
    const foggy = nextCasterTurn(withFog(battle()));
    const [fogEffect] = requireCombatant(
      foggy.state,
      spellCasterId,
    ).activeEffects;
    if (fogEffect === undefined) throw new Error("Expected the fog.");
    const dark = nextCasterTurn(withDarkness(battle()));
    const ref = darknessRef(dark.state);
    const notDispelled =
      "A sunlight overlap must name spell-created Darkness of a level the sunlight dispels.";
    expect(
      [
        daylightCast(foggy, { darkness: [fogEffect.effectRef] }),
        daylightCast(dark, {
          darkness: [battleEffectExecutionRefForTest("no-such-darkness")],
        }),
        daylightCast(dark, { darkness: [ref, ref] }),
      ].map((result) =>
        result.tag === "invalid" ? result.message : result.tag,
      ),
    ).toEqual([
      notDispelled,
      notDispelled,
      "A sunlight overlap must name each area of Darkness once.",
    ]);
  });

  test("ends a glyph's Darkness and nothing its caster concentrates on", () => {
    const dark = nextCasterTurn(asReleasedByGlyph(withDarkness(battle())));
    const glyphDarkness = darknessRef(dark.state);
    const concentrating = nextCasterTurn(withFog(dark));
    const before = requireCombatant(concentrating.state, spellCasterId);
    expect(before.concentration).not.toBeNull();
    const { state } = withDaylight(concentrating, {
      darkness: [glyphDarkness],
    });
    const after = requireCombatant(state, spellCasterId);
    expect(darknessEffects(state)).toEqual([]);
    expect(after.concentration).toEqual(before.concentration);
    expect(after.activeEffects).toHaveLength(1);
  });

  test("a strong wind ends a glyph's fog and nothing its caster concentrates on", () => {
    const foggy = nextCasterTurn(asReleasedByGlyph(withFog(battle())));
    const concentrating = withDarkness(foggy).state;
    const { concentration } = requireCombatant(concentrating, spellCasterId);
    expect(concentration).not.toBeNull();
    const { state } = requireResolved(
      resolveBattleSubject({
        state: concentrating,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "endPersistentAreaTraitForEnvironment",
          areaId: battleAreaId("fog-area"),
        },
        fills: [],
      }),
    );
    const after = requireCombatant(state, spellCasterId);
    expect(after.concentration).toEqual(concentration);
    expect(after.activeEffects).toEqual(darknessEffects(state));
    expect(darknessEffects(state)).toHaveLength(1);
  });
});

describe("magical Darkness cast into Daylight", () => {
  test.each<SlotLevel>([2, 3])(
    "level %i Darkness is spent and dispelled at once",
    (slotLevel) => {
      const session = nextCasterTurn(withDaylight(battle()));
      const before = spentSlots(session.state, slotLevel);
      const { state } = withDarkness(session, {
        slotLevel,
        light: [sunlight(session.state).effectRef],
      });
      expect(darknessEffects(state)).toEqual([]);
      expect(battleObscurementZones(state)).toEqual([]);
      expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
      expect(state.lightEmitters).toEqual(session.state.lightEmitters);
      expect(spentSlots(state, slotLevel)).toBe(before + 1);
      expect(canSpendAction(state.currentTurnResources, "magic")).toBe(false);
    },
  );

  test("it still dispels the weaker light it reaches", () => {
    const lit = battle();
    const act = spellAct({
      session: lit,
      spellId: "continual_flame",
      slotLevel: 2,
    });
    const hole = requireHole(act.initialHoles, "objectTargetChoice");
    const withFlame = nextCasterTurn(
      withState(
        lit,
        requireResolved(
          resolveBattleSubject({
            state: lit.state,
            subject: act.subject,
            fills: [
              spellTouchedObjectTargetFill({
                hole,
                objectId: battleObjectId("continual-flame-torch"),
                spellId: "continual_flame",
                casterId: spellCasterId,
              }),
            ],
          }),
        ).state,
      ),
    );
    const session = nextCasterTurn(withDaylight(withFlame));
    const { state } = withDarkness(session, {
      light: session.state.lightEmitters.map(({ effectRef }) => effectRef),
    });
    expect(session.state.lightEmitters).toHaveLength(2);
    expect(state.lightEmitters).toEqual([sunlight(session.state)]);
    expect(darknessEffects(state)).toEqual([]);
  });

  test("level 4 Darkness holds, and can't name the sunlight", () => {
    const session = nextCasterTurn(withDaylight(battle()));
    expect(
      darknessCast(session, {
        slotLevel: 4,
        light: [sunlight(session.state).effectRef],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const { state } = withDarkness(session, { slotLevel: 4 });
    expect(darknessEffects(state)).toHaveLength(1);
    expect(state.lightEmitters).toHaveLength(1);
    expect(endDarknessAct(state)).toBeUndefined();
  });
});

describe("Daylight reaching magical Darkness later", () => {
  test("the table ends the Darkness once the sunlight reaches it", () => {
    const session = nextCasterTurn(withDarkness(battle()));
    expect(endDarknessAct(session.state)).toBeUndefined();
    const { state } = withDaylight(session, { origin: onLamp });
    const act = endDarknessAct(state);
    if (act === undefined) throw new Error("Expected the command.");
    const ended = requireResolved(
      resolveBattleSubject({ state, subject: act.subject, fills: [] }),
    ).state;
    expect(requireCombatant(ended, spellCasterId)).toMatchObject({
      activeEffects: [],
      concentration: null,
    });
    expect(ended.lightEmitters).toEqual(state.lightEmitters);
    expect(
      resolveBattleSubject({
        state: ended,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("not once the sunlight has ended or Antimagic holds it back", () => {
    const dark = withDarkness(afterRounds(withDaylight(battle()), 598));
    expect(endDarknessAct(dark.state)).toBeDefined();
    const { state: dusk } = afterRounds(dark, 2);
    expect(dusk.lightEmitters).toEqual([]);
    expect(darknessEffects(dusk)).toHaveLength(1);
    expect(endDarknessAct(dusk)).toBeUndefined();

    const later = nextCasterTurn(
      withDaylight(nextCasterTurn(asReleasedByGlyph(withDarkness(battle())))),
    );
    expect(endDarknessAct(later.state)).toBeDefined();
    const field = spellAct({
      session: later,
      spellId: "antimagic_field",
      slotLevel: 8,
    });
    const emitter = sunlight(later.state);
    const suppressed = requireResolved(
      resolveBattleSubject({
        state: later.state,
        subject: field.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: requireHole(field.initialHoles, "spellAreaChoice").holeId,
            value: {
              kind: "magicSuppressionSelfEmanation",
              areaId: battleAreaId("antimagic-area"),
              auraMembership: {
                kind: "magicSuppressionEmanationMembership",
                originIncluded: true,
                nonOriginCombatantIds: [],
              },
              affectedOngoingSpellEffects: [
                {
                  kind: "magicSuppressionAffectedOngoingSpellEffect",
                  effect: {
                    kind: "spellLightEmitter",
                    effectRef: emitter.effectRef,
                  },
                  sourceKind: "ordinarySpell",
                },
              ],
            },
          },
        ],
      }),
    );
    expect(suppressed.snapshot.lightEmitters).toEqual([]);
    expect(suppressed.state.lightEmitters).toHaveLength(1);
    expect(darknessEffects(suppressed.state)).toHaveLength(1);
    expect(endDarknessAct(suppressed.state)).toBeUndefined();
  });

  test("the Darkness ends with its Concentration whatever the light does", () => {
    const session = withDaylight(nextCasterTurn(withDarkness(battle())));
    const ended = breakBattleConcentration(session.state, spellCasterId);
    expect(darknessEffects(ended)).toEqual([]);
    expect(ended.lightEmitters).toHaveLength(1);
  });
});

describe("The area question names what stands on the battlefield", () => {
  function areaQuestion(
    session: BattleRuntimeSession,
    spellId: string,
    slotLevel: SlotLevel,
  ) {
    const act = spellAct({ session, spellId, slotLevel });
    const hole = requireHole(act.initialHoles, "spellAreaChoice");
    const asked = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    });
    expect(asked).toMatchObject({
      tag: "needsHoles",
      frontier: { holes: [hole] },
    });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    return hole;
  }

  test("neither list is there with nothing to overlap", () => {
    const session = battle();
    for (const spellId of [daylightUnitId, darknessUnitId]) {
      const hole = areaQuestion(session, spellId, 3);
      expect(hole).not.toHaveProperty("spellCreatedDarknessOverlapChoices");
      expect(hole).not.toHaveProperty("spellCreatedLightOverlapChoices");
    }
  });

  test("Daylight lists the Darkness it dispels, not level 4 or fog", () => {
    const dark = nextCasterTurn(withDarkness(battle()));
    expect(
      areaQuestion(dark, daylightUnitId, 3).spellCreatedDarknessOverlapChoices,
    ).toEqual([{ effectRef: darknessRef(dark.state), areaId: darknessAreaId }]);
    for (const session of [
      nextCasterTurn(withDarkness(battle(), { slotLevel: 4 })),
      nextCasterTurn(withFog(battle())),
    ]) {
      expect(areaQuestion(session, daylightUnitId, 4)).not.toHaveProperty(
        "spellCreatedDarknessOverlapChoices",
      );
    }
  });

  test("Darkness lists the sunlight with its place, unless cast at level 4", () => {
    const session = nextCasterTurn(withDaylight(battle(), { origin: onLamp }));
    const { effectRef } = sunlight(session.state);
    expect(
      areaQuestion(session, darknessUnitId, 3).spellCreatedLightOverlapChoices,
    ).toEqual([
      { effectRef, attachment: { kind: "object", objectId: lampId } },
    ]);
    expect(areaQuestion(session, darknessUnitId, 4)).not.toHaveProperty(
      "spellCreatedLightOverlapChoices",
    );
  });
});

type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;

// The decoder checks the changed record.
type MechanicsChange = (mechanics: OngoingMechanics) => object;

function admissionOf(change: MechanicsChange) {
  const base = spellRecord(daylightUnitId);
  if (base.mechanics.family !== "ongoing_effect") {
    throw new Error("Expected Daylight ongoing effect mechanics.");
  }
  return inspectRegisteredSpellMechanicsForTest(
    decodeSpellRecordForTest({
      ...base,
      id: "synthetic_sunlight",
      mechanics: { ...base.mechanics, ...change(base.mechanics) },
    }),
  );
}

function withEffect(
  mechanics: OngoingMechanics,
  kind: string,
  change: object,
): object {
  return {
    operations: mechanics.operations.map((operation) =>
      operation.effect.kind === kind
        ? { ...operation, effect: { ...operation.effect, ...change } }
        : operation,
    ),
  };
}

describe("sunlight emission admission", () => {
  test("admits the shape whatever its record is called", () => {
    expect(admissionOf(() => ({})).tag).toBe("admitted");
  });

  test.each<[string, MechanicsChange, [string, SpellMechanicsBranchPath][]]>([
    [
      "another level",
      () => ({ level: 4 }),
      [["level", spellMechanicsHeaderPath("level")]],
    ],
    [
      "another casting time",
      () => ({ castingTime: { kind: "bonus_action" } }),
      [["castingTime", spellMechanicsHeaderPath("castingTime")]],
    ],
    [
      "another range",
      () => ({ range: { kind: "point", feet: 90 } }),
      [["range", spellMechanicsHeaderPath("range")]],
    ],
    [
      "Concentration",
      () => ({
        duration: { kind: "concentration", upTo: { unit: "hour", amount: 1 } },
      }),
      [["durationValue", spellDurationValuePath()]],
    ],
    [
      "a point alone as its origin",
      ({ attachment }) => ({
        attachment:
          attachment.kind === "hole" && attachment.value.kind === "area"
            ? {
                ...attachment,
                value: {
                  ...attachment.value,
                  origin: { kind: "point_within_range" },
                },
              }
            : attachment,
      }),
      [["attachment", spellOngoingAttachmentPath()]],
    ],
    [
      "light that isn't sunlight",
      (mechanics) => ({
        operations: mechanics.operations.map((operation) =>
          operation.effect.kind === "emit_bright_and_dim_illumination"
            ? {
                ...operation,
                effect: {
                  kind: "emit_bright_and_dim_illumination",
                  brightRadiusFeet: 60,
                  dimAdditionalFeet: 60,
                },
              }
            : operation,
        ),
      }),
      [
        [
          "sunlightOperation",
          spellOngoingOperationEffectPath(PositiveInteger(1)),
        ],
        ["operationCount", spellOngoingOperationPath(PositiveInteger(1))],
      ],
    ],
    [
      "a wider Dim Light",
      (mechanics) =>
        withEffect(mechanics, "emit_bright_and_dim_illumination", {
          dimAdditionalFeet: 90,
        }),
      [
        [
          "sunlightOperation",
          spellOngoingOperationEffectPath(PositiveInteger(1)),
        ],
      ],
    ],
    [
      "stronger Darkness ended",
      (mechanics) =>
        withEffect(mechanics, "end_overlapping_spell_created_darkness", {
          maxSpellLevel: 4,
        }),
      [
        [
          "endDarknessOperation",
          spellOngoingOperationEffectPath(PositiveInteger(2)),
        ],
      ],
    ],
    [
      "no end of Darkness",
      ({ operations }) => ({ operations: operations.slice(0, 1) }),
      [
        [
          "endDarknessOperation",
          spellOngoingOperationEffectPath(PositiveInteger(2)),
        ],
      ],
    ],
    [
      "a repeated operation",
      ({ operations }) => ({ operations: [...operations, ...operations] }),
      [
        ["operationCount", spellOngoingOperationPath(PositiveInteger(3))],
        ["operationCount", spellOngoingOperationPath(PositiveInteger(4))],
      ],
    ],
  ])("rejects %s", (_name, change, expected) => {
    const result = admissionOf(change);
    if (result.tag !== "rejected") throw new Error("Expected a rejection.");
    // Another procedure may claim the changed record too.
    const issues = result.issues.filter(
      ({ procedure }) => procedure === "sunlightEmission",
    );
    expect(
      issues.map(({ failedFact, mechanicsPath }) => [
        failedFact,
        mechanicsPath,
      ]),
    ).toEqual(expected);
  });
});
