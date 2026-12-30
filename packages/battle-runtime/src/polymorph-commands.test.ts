// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// Polymorph on a caster with an image, a hound or reanimated creatures to
// command. ASSUMPTIONS.md A221.
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  oneSkeleton,
  ordering,
  reanimationBattle,
  skeletonId,
  withReanimated,
} from "./animate-dead.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  afterBiteDamage,
  afterBiteSave,
  afterStrikeAnswer,
  endedTurn,
  houndBattle,
  houndUnitId,
  TARGET_HP,
  withHound,
} from "./faithful-hound.test-support.ts";
import { settledSession } from "./gaseous-form.test-support.ts";
import {
  castImage,
  imageBattle,
  isMove,
  onlyImage,
  tryMove,
} from "./illusory-image.test-support.ts";
import {
  catalogStatBlocks,
  creatureOf,
  formOf,
  POLYMORPH,
  polymorphed,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { discoverBattleActs } from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const RAT = "stat_block_rat";
const CAN_POLYMORPH = {
  casterShapeShiftStatBlocks: catalogStatBlocks,
  casterClassLevels: [{ className: "wizard", level: 7 }],
} as const;

const afterNoBite = (play: BattlePlay) =>
  afterStrikeAnswer(play, { kind: "noEnemyWithinReach" });

describe("commands of earlier spells that need no speech", () => {
  test("a caster that is a Beast still moves its Major Image", () => {
    const image = castImage(
      imageBattle([spellRecord(POLYMORPH)], CAN_POLYMORPH),
      { slotLevel: 5 },
    );
    const rat = untilTurnOf(
      polymorphed(untilTurnOf(image, spellCasterId), RAT, spellCasterId),
      spellCasterId,
    );
    expect(formOf(rat, spellCasterId)).toBe(RAT);
    expect(onlyImage(rat.state).sourceCombatantId).toBe(spellCasterId);
    expect(discoverBattleActs(rat).some(({ subject }) => isMove(subject))).toBe(
      true,
    );
    expect(tryMove(rat).tag).toBe("accepted");
  });

  test("a caster that is a Beast still moves its Faithful Hound, which bites", () => {
    const hound = withHound(
      houndBattle({
        ...CAN_POLYMORPH,
        preparedSpells: [spellRecord(houndUnitId), spellRecord(POLYMORPH)],
      }),
    );
    // Both cast a spell with a slot, so on different turns.
    const later = afterNoBite(endedTurn(endedTurn(hound)));
    const rat = openedPlay(polymorphed(later.session, RAT, spellCasterId));
    const bites = endedTurn(endedTurn(rat));
    expect(formOf(bites.session, spellCasterId)).toBe(RAT);
    const bitten = afterBiteDamage(
      afterBiteSave(
        afterStrikeAnswer(bites, {
          kind: "strikesEnemyWithinReach",
          targetId: spellTargetId,
        }),
        spellTargetId,
        false,
      ),
      [1, 1, 1, 1],
    );
    expect(creatureOf(bitten.session).hp).toBe(TARGET_HP - 4);
    const move = discoverBattleActs(bitten.session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "movableZoneReposition",
    );
    if (move === undefined) throw new Error("Expected the hound's move.");
    const moving = begun(bitten, move);
    const { kind, holeId } = askedHole(moving, "movableZoneRepositionMovement");
    const moved = answered(moving, {
      kind,
      holeId,
      value: { moveFeet: movementFeet(30) },
    });
    expect(settledSession(moved)).toBeDefined();
  });

  test("a caster that is a Beast still orders its Animate Dead creatures", () => {
    const skeleton = withReanimated(
      oneSkeleton,
      reanimationBattle({
        ...CAN_POLYMORPH,
        preparedSpells: [spellRecord(POLYMORPH)],
        spellSlots: [
          { spellLevel: 3, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
    );
    const rat = untilTurnOf(
      polymorphed(untilTurnOf(skeleton, spellCasterId), RAT, spellCasterId),
      spellCasterId,
    );
    expect(formOf(rat, spellCasterId)).toBe(RAT);
    expect(ordering(rat, [skeletonId], "nextTurn").tag).toBe("settled");
  });
});
