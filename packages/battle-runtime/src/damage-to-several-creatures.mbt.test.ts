// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// RAW trace: .references/srd-5.2.1/playing-the-game.md, "Damage against Multiple
// Targets"; rules-glossary.md, "Simultaneous Effects" and "Concentration";
// spells.md, "Warding Bond" and "Protection from Energy"; character-origins.md,
// "Relentless Endurance"; ASSUMPTIONS.md A172. The model says what one roll's
// damage to two creatures asks and does; the driver casts the spells.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  spellTargetAllocationFill,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  hitPointState,
  type HitPointState,
} from "./hit-point-state.test-support.ts";
import {
  A as warder,
  B as ward,
  W as caster,
  attack,
  bonded,
  cast,
  concentrates,
  dice,
  effectKinds,
  endTurn,
  inArea,
  inOrder,
  keeps,
  loses,
  nextTurnOf,
  play,
  relentless,
  started,
  who,
} from "./hunt-areas-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  damageTypeChoiceFill,
  knownWillingSpellTargetFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type SceneStart = {
  readonly warderHitPoints: number;
  readonly wardHitPoints: number;
  readonly canEndure: boolean;
  readonly blesses: boolean;
};

/** The warder's protection on the ward is up, and the caster's turn comes. */
function openingPlay(
  startsBonded: boolean,
  { warderHitPoints, wardHitPoints, canEndure, blesses }: SceneStart,
): BattlePlay {
  let session = started(
    who(
      warder,
      30,
      "cleric",
      ["warding_bond", "bless", "protection_from_energy"],
      {
        currentHp: warderHitPoints,
        ...(canEndure ? relentless() : {}),
      },
    ),
    who(caster, 20, "wizard", ["burning_hands", "ice_knife", "magic_missile"]),
    who(ward, 5, "fighter", [], { currentHp: wardHitPoints }),
  );
  if (!startsBonded)
    return openedPlay(endTurn(protectedByWarder(session)).session);
  if (blesses) {
    session = play(session, cast(session, "bless"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, warder, "bless", [warder]),
    }).session;
    session = nextTurnOf(endTurn(session).session, warder);
  }
  return openedPlay(bonded(session, warder, ward));
}

const protectedByWarder = (session: BattleRuntimeSession) =>
  play(session, cast(session, "protection_from_energy"), {
    targetChoice: (hole) =>
      knownWillingSpellTargetFill(hole, "protection_from_energy", warder, ward),
    damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
  }).session;

/** What the damage itself asks: these are the model's steps. */
const asksOfDamage = ({ pending }: BattlePlay) =>
  pending?.holes.some(
    ({ kind }) =>
      kind === "concentrationSavingThrow" || kind === "attackDamageDisposition",
  ) === true;

/** Casts the spell and answers everything up to what its damage asks. */
function castAt(
  opened: BattlePlay,
  spellId: "burning_hands" | "ice_knife" | "magic_missile",
  warderFirst: boolean,
  answer: (hole: BattleHole) => BattleFill,
): BattlePlay {
  let current = begun(
    opened,
    spellAct({ session: opened.session, spellId, slotLevel: 1 }),
  );
  while (current.pending !== null && !asksOfDamage(current)) {
    const [hole] = current.pending.holes;
    if (hole === undefined) throw new Error("Expected a question.");
    current = answered(
      current,
      hole.kind === "simultaneousDamageOrder"
        ? inOrder(...order(warderFirst))(hole)
        : answer(hole),
    );
  }
  return current;
}

/** Dice of one size that add up to the total. */
const diceTo = (total: number, count: number, size: number) =>
  Array.from({ length: count }, (_, index) => index).reduce<number[]>(
    (rolled, index) => {
      const left = total - rolled.reduce((sum, die) => sum + die, 0);
      return [...rolled, Math.min(size, left - (count - index - 1))];
    },
    [],
  );

const order = (warderFirst: boolean): readonly [CombatantId, CombatantId] =>
  warderFirst ? [warder, ward] : [ward, warder];

type AreaPicks = {
  readonly warderFirst: boolean;
  readonly warderSaves: boolean;
  readonly wardSaves: boolean;
  readonly roll: number;
};
const areaSaves = (
  hole: BattleHole,
  originId: CombatantId,
  { warderFirst, warderSaves, wardSaves }: AreaPicks,
) => {
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  const saves = { [warder]: warderSaves, [ward]: wardSaves };
  return inArea(
    originId,
    ...order(warderFirst).map(
      (id) => [id, saves[id] === true ? "succeeds" : "fails"] as const,
    ),
  )(hole);
};

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

const start = {
  warderHitPoints: mbtPickSchemas.int,
  wardHitPoints: mbtPickSchemas.int,
  canEndure: mbtPickSchemas.bool,
  blesses: mbtPickSchemas.bool,
};
const areaPicks = {
  warderFirst: mbtPickSchemas.bool,
  warderSaves: mbtPickSchemas.bool,
  wardSaves: mbtPickSchemas.bool,
  roll: mbtPickSchemas.int,
};
const driverSchema = {
  initBonded: start,
  initProtected: start,
  doNextScene: start,
  doBurningHands: areaPicks,
  doIceKnife: areaPicks,
  doMagicMissile: {
    warderFirst: mbtPickSchemas.bool,
    onWarder: mbtPickSchemas.int,
    onWard: mbtPickSchemas.int,
  },
  doAnswerSave: { succeeded: mbtPickSchemas.bool },
  doAnswerEndurance: { endures: mbtPickSchemas.bool },
} as const;

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let startsBonded = true;
    let current: BattlePlay | undefined;
    const battle = () => {
      if (current === undefined) throw new Error("Expected an opened battle.");
      return current;
    };
    const opens = (withBond: boolean) => (scene: SceneStart) => {
      startsBonded = withBond;
      current = openingPlay(withBond, scene);
    };
    return {
      initBonded: opens(true),
      initProtected: opens(false),
      doNextScene: (scene) => opens(startsBonded)(scene),
      doBurningHands: (picks) => {
        current = castAt(
          battle(),
          "burning_hands",
          picks.warderFirst,
          (hole) =>
            hole.kind === "rolledDice"
              ? dice(hole, diceTo(picks.roll, 3, 6))
              : areaSaves(hole, caster, picks),
        );
      },
      doIceKnife: (picks) => {
        current = castAt(battle(), "ice_knife", picks.warderFirst, (hole) => {
          if (hole.kind === "targetChoice") return targetFill(hole, ward);
          if (hole.kind === "attackRoll") return attack(hole, 1);
          return hole.kind === "rolledDice"
            ? dice(hole, diceTo(picks.roll, 2, 6))
            : areaSaves(hole, ward, picks);
        });
      },
      doMagicMissile: ({ warderFirst, onWarder, onWard }) => {
        // Each dart adds 1 to its die.
        const darts = new Map([
          [warder, [onWarder - 1]],
          [ward, diceTo(onWard - 2, 2, 4)],
        ]);
        const struck = order(warderFirst).map((targetId) => ({
          targetId,
          rolled: darts.get(targetId) ?? [],
        }));
        current = castAt(battle(), "magic_missile", warderFirst, (hole) => {
          if (hole.kind === "rolledDice")
            return dice(hole, ...struck.map(({ rolled }) => rolled));
          if (hole.kind !== "spellTargetAllocation")
            throw unexpectedQuestion(hole);
          return spellTargetAllocationFill(
            hole,
            struck.map(({ targetId, rolled }) => ({
              targetId,
              count: rolled.length,
            })),
            caster,
          );
        });
      },
      doAnswerSave: ({ succeeded }) => {
        const hole = askedHole(battle(), "concentrationSavingThrow");
        current = answered(battle(), (succeeded ? keeps : loses)(hole));
      },
      doAnswerEndurance: ({ endures }) => {
        const hole = askedHole(battle(), "attackDamageDisposition");
        const choice = hole.choices.find(
          ({ kind }) => (kind === "zeroHitPointReplacement") === endures,
        );
        if (choice === undefined)
          throw new Error("Expected the trait to be offered and declinable.");
        current = answered(battle(), attackDamageDispositionFill(hole, choice));
      },
      getState: () => projection(battle()),
    };
  });

type Projection =
  | {
      readonly asks: readonly {
        readonly kind: BattleHole["kind"];
        readonly creatureId: CombatantId;
        /** The damage that a Concentration save is for. */
        readonly damage?: number;
      }[];
    }
  | {
      readonly warder: Pick<HitPointState, "hitPoints" | "deathSaves">;
      readonly wardHitPoints: number;
      readonly bonded: boolean;
      readonly protected: boolean;
      readonly concentrates: boolean;
    };

function projection({ session, pending }: BattlePlay): Projection {
  if (pending !== null) return { asks: pending.holes.map(askedOf) };
  const { hitPoints, deathSaves } = hitPointState(
    requireCombatant(session.state, warder),
  );
  const onWard = effectKinds(session, ward);
  return {
    warder: { hitPoints, deathSaves },
    wardHitPoints: Number(requireCombatant(session.state, ward).hp),
    bonded: onWard.includes("linkedDefenseResistanceDamageShare"),
    protected: onWard.some(
      (kind) => kind !== "linkedDefenseResistanceDamageShare",
    ),
    concentrates: concentrates(session, warder),
  };
}

function askedOf(hole: BattleHole) {
  if (hole.kind === "concentrationSavingThrow")
    return {
      kind: hole.kind,
      creatureId: hole.combatantId,
      damage: Number(hole.damageAmount),
    };
  if (hole.kind === "attackDamageDisposition")
    return { kind: hole.kind, creatureId: hole.targetId };
  throw unexpectedQuestion(hole);
}

function quintProjection(raw: unknown): Projection {
  const scene = quintRecordField(quintStateRecord(raw), "qScene");
  const question = quintField(scene, "question");
  const asked = quintVariantTag(question, "question");
  if (asked === "ConcentrationSave")
    return {
      asks: [
        {
          kind: "concentrationSavingThrow",
          creatureId: warder,
          damage: numberFromQuintInt(
            quintVariantValue(question, asked),
            "the damage saved against",
          ),
        },
      ],
    };
  if (asked === "Endurance")
    return { asks: [{ kind: "attackDamageDisposition", creatureId: warder }] };
  const pair = quintRecordField(scene, "pair");
  const int = (field: string) => numberFromQuintInt(pair[field], field);
  return {
    warder: {
      hitPoints: int("warderHitPoints"),
      deathSaves: { successes: 0, failures: int("warderFailures") },
    },
    wardHitPoints: int("wardHitPoints"),
    bonded: booleanField(pair, "bonded"),
    protected: booleanField(pair, "protected"),
    concentrates: booleanField(pair, "concentrates"),
  };
}

it.each([
  ["Warding Bond", "initBonded"],
  ["Protection from Energy", "initProtected"],
])(
  "one roll hurts two creatures as the model says while %s lasts",
  async (_protection, init) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-damage-to-several-creatures.mbt.qnt",
      ),
      init,
      step: "step",
      driver: createDriver(),
      // Each scene takes 2 to 6 steps.
      maxSteps: 32,
      stateCheck: stateCheck(quintProjection, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
