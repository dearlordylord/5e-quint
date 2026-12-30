// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// RAW trace: .references/srd-5.2.1/rules-glossary.md, "Simultaneous Effects" and
// "Concentration"; spells.md, "Bless"; ASSUMPTIONS.md A172. The model says when
// somebody must order the damages, who, and what each creature then saves with;
// the driver casts the spells.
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
import {
  A as blesser,
  B as holder,
  C as bystander,
  W as caster,
  cast,
  concentrates,
  dice,
  endTurn,
  inArea,
  inOrder,
  keeps,
  loses,
  play,
  started,
  who,
} from "./hunt-areas-table.test-support.ts";
import type { CombatantId } from "./identity.ts";
import type { BattleHole } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

type SceneStart = {
  readonly blesserHitPoints: number;
  readonly holderHitPoints: number;
  readonly blesserConcentrates: boolean;
  readonly coversHolder: boolean;
  readonly holderConcentrates: boolean;
};

/** Both have cast what they concentrate on, and the caster's turn comes. */
function openingPlay(scene: SceneStart): BattlePlay {
  const opened = started(
    who(blesser, 30, "cleric", ["bless"], {
      currentHp: scene.blesserHitPoints,
    }),
    who(holder, 25, "cleric", ["bless"], { currentHp: scene.holderHitPoints }),
    who(caster, 20, "wizard", ["burning_hands"]),
    who(bystander, 5, "fighter"),
  );
  // A Bless on the caster, who stands outside its own cone, is just a spell to
  // concentrate on.
  const blessings = [
    [
      blesser,
      scene.blesserConcentrates
        ? [scene.coversHolder ? holder : caster]
        : undefined,
    ],
    [holder, scene.holderConcentrates ? [caster] : undefined],
  ] as const;
  return openedPlay(
    blessings.reduce(
      (session, [casterId, blessed]) =>
        endTurn(
          blessed === undefined
            ? session
            : play(session, cast(session, "bless"), {
                spellTargetList: (hole) =>
                  spellTargetListFill(hole, casterId, "bless", blessed),
              }).session,
        ).session,
      opened,
    ),
  );
}

/** Dice of 1 to 6 that add up to the total. */
const threeDice = (total: number) => {
  const first = Math.min(6, total - 2);
  const second = Math.min(6, total - first - 1);
  return [first, second, total - first - second];
};

const LISTINGS: readonly (readonly CombatantId[])[] = [
  [blesser, holder, bystander],
  [blesser, bystander, holder],
  [holder, blesser, bystander],
  [holder, bystander, blesser],
  [bystander, blesser, holder],
  [bystander, holder, blesser],
];

const start = {
  blesserHitPoints: mbtPickSchemas.int,
  holderHitPoints: mbtPickSchemas.int,
  blesserConcentrates: mbtPickSchemas.bool,
  coversHolder: mbtPickSchemas.bool,
  holderConcentrates: mbtPickSchemas.bool,
};
const driverSchema = {
  init: start,
  doNextScene: start,
  doBurningHands: {
    place: mbtPickSchemas.int,
    blesserSaves: mbtPickSchemas.bool,
    holderSaves: mbtPickSchemas.bool,
    roll: mbtPickSchemas.int,
  },
  doAnswerOrder: { blesserFirst: mbtPickSchemas.bool },
  doAnswerSave: { succeeded: mbtPickSchemas.bool },
} as const;

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let current: BattlePlay | undefined;
    const battle = () => {
      if (current === undefined) throw new Error("Expected an opened battle.");
      return current;
    };
    const opens = (scene: SceneStart) => {
      current = openingPlay(scene);
    };
    return {
      init: opens,
      doNextScene: opens,
      doBurningHands: ({ place, blesserSaves, holderSaves, roll }) => {
        const listed = LISTINGS[place];
        if (listed === undefined) throw new Error("Expected a listing.");
        const saves = new Map([
          [blesser, blesserSaves],
          [holder, holderSaves],
        ]);
        const { session } = battle();
        const saving = begun(
          battle(),
          spellAct({ session, spellId: "burning_hands", slotLevel: 1 }),
        );
        const rolling = answered(
          saving,
          inArea(
            caster,
            ...listed.map(
              (id) =>
                [id, saves.get(id) === true ? "succeeds" : "fails"] as const,
            ),
          )(askedHole(saving, "savingThrowOutcome")),
        );
        current = answered(
          rolling,
          dice(askedHole(rolling, "rolledDice"), threeDice(roll)),
        );
      },
      doAnswerOrder: ({ blesserFirst }) => {
        const hole = askedHole(battle(), "simultaneousDamageOrder");
        current = answered(
          battle(),
          inOrder(...(blesserFirst ? [blesser, holder] : [holder, blesser]))(
            hole,
          ),
        );
      },
      doAnswerSave: ({ succeeded }) => {
        const hole = askedHole(battle(), "concentrationSavingThrow");
        current = answered(battle(), (succeeded ? keeps : loses)(hole));
      },
      getState: () => projection(battle()),
    };
  });

type Projection =
  | {
      readonly orders: readonly CombatantId[];
      readonly decider: CombatantId;
    }
  | {
      readonly saves: CombatantId;
      readonly dc: number;
      readonly addsDie: boolean;
    }
  | {
      readonly hitPoints: Readonly<Record<string, number>>;
      readonly blesserConcentrates: boolean;
      readonly holderConcentrates: boolean;
    };

function projection({ session, pending }: BattlePlay): Projection {
  if (pending !== null) return askedOf(pending.holes);
  const left = (id: CombatantId) =>
    Number(requireCombatant(session.state, id).hp);
  return {
    hitPoints: {
      blesser: left(blesser),
      holder: left(holder),
      bystander: left(bystander),
    },
    blesserConcentrates: concentrates(session, blesser),
    holderConcentrates: concentrates(session, holder),
  };
}

function askedOf(holes: readonly BattleHole[]): Projection {
  const [hole] = holes;
  if (holes.length === 1 && hole?.kind === "simultaneousDamageOrder")
    // The question names a set: the table's order in it means nothing.
    return { orders: [...hole.damagedIds].sort(), decider: hole.actorId };
  if (holes.length === 1 && hole?.kind === "concentrationSavingThrow")
    return {
      saves: hole.combatantId,
      dc: Number(hole.dc),
      addsDie: hole.targetBonuses.some(({ kind }) => kind === "rollModifier"),
    };
  throw new Error(
    `Unexpected questions: ${holes.map(({ kind }) => kind).join(", ")}.`,
  );
}

const CREATURES: Readonly<Record<string, CombatantId>> = {
  Blesser: blesser,
  Holder: holder,
  Bystander: bystander,
};

function quintProjection(raw: unknown): Projection {
  const scene = quintRecordField(quintStateRecord(raw), "qScene");
  const question = quintField(scene, "question");
  const asked = quintVariantTag(question, "question");
  if (asked === "Order")
    return { orders: [blesser, holder].sort(), decider: caster };
  if (asked === "SaveDue") {
    const save = quintStateRecord(quintVariantValue(question, asked));
    const creature = CREATURES[quintVariantTag(save["who"], "who saves")];
    if (creature === undefined) throw new Error("Expected a known creature.");
    return {
      saves: creature,
      dc: numberFromQuintInt(save["dc"], "dc"),
      addsDie: booleanField(save, "addsDie"),
    };
  }
  const table = quintRecordField(scene, "table");
  const left = (creature: string) =>
    numberFromQuintInt(table[`${creature}HitPoints`], creature);
  return {
    hitPoints: {
      blesser: left("blesser"),
      holder: left("holder"),
      bystander: left("bystander"),
    },
    blesserConcentrates: booleanField(table, "blesserConcentrates"),
    holderConcentrates: booleanField(table, "holderConcentrates"),
  };
}

it(
  "the turn's owner orders one damage exactly when the model says that it matters",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-damage-order.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver(),
      // Each scene takes 2 to 5 steps.
      maxSteps: 40,
      stateCheck: stateCheck(quintProjection, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
