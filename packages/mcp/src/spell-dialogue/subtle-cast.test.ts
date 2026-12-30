// SRD 5.2.1 classes.md, Sorcerer, "Subtle Spell": "When you cast a spell, you
// can spend 1 Sorcery Point to cast it without any Verbal, Somatic, or Material
// components, except Material components that are consumed by the spell or that
// have a cost specified in the spell."
import { combatantId, type BattleRuntimeSession } from "@dnd/battle-runtime";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { expect, test } from "vitest";
import {
  silencedBy,
  sorceryPointsLeft,
  subtleSorcerer,
} from "../../../battle-runtime/src/soundless-area.test-support.ts";
import { withKilledCreature } from "../../../battle-runtime/src/revivify.test-support.ts";
import { spellTargetId } from "../../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import { withState } from "../../../battle-runtime/src/confusion.test-support.ts";
import type { Act, Position } from "./position.test-support.ts";
import { walkAct } from "./round.test-support.ts";
import { battleWith, spellsOffered } from "./spell-battle.test-support.ts";

const CASTER = combatantId("caster");
const SORCERY_POINTS = 5;

const isSubtle = ({ subject }: Act): boolean =>
  subject.tag === "actionSpell" && subject.metamagic !== undefined;

/** The spells that a Sorcerer inside a soundless area can only cast subtly. */
const SUBTLE_SPELLS = spellsOffered((spell) => {
  const session = battleWithItsTarget(spell);
  return withState(
    session,
    silencedBy(session.state, combatantId("bystander"), [CASTER]),
  );
}).flatMap(({ id, start, casts }) => {
  const [cast] = casts.filter(isSubtle);
  return cast === undefined ? [] : [{ id, start, cast }];
});

/** Two spells need a creature that is dying or dead. */
function battleWithItsTarget(spell: SpellRecord): BattleRuntimeSession {
  const sorcerer = subtleSorcerer(SORCERY_POINTS);
  if (spell.id === "spare_the_dying")
    return battleWith(spell, { ...sorcerer, targetHp: 0 });
  const session = battleWith(spell, sorcerer);
  return spell.id === "revivify"
    ? withKilledCreature(session, spellTargetId)
    : session;
}

test("no subtle spell drops out of the sweep unseen", () => {
  expect(SUBTLE_SPELLS.length).toBeGreaterThanOrEqual(120);
  expect(SUBTLE_SPELLS.map(({ id }) => id)).toEqual(
    expect.arrayContaining([
      "blink",
      "daylight",
      "dimension_door",
      "faithful_hound",
      "phantasmal_force",
      "plant_growth",
      "polymorph",
      "remove_curse",
    ]),
  );
  expect(
    SUBTLE_SPELLS.map(({ id }) => id)
      .filter((id) => id === "revivify" || id === "spare_the_dying")
      .sort(),
  ).toEqual(["revivify", "spare_the_dying"]);
});

test.each(SUBTLE_SPELLS)(
  "$id, cast with Subtle Spell: it costs 1 Sorcery Point",
  ({ start, cast }) => {
    const { findings, ends } = walkAct(start, cast);
    expect(findings).toEqual([]);
    expect(ends.map(({ position }) => pointsLeft(position))).toEqual(
      ends.map(() => SORCERY_POINTS - 1),
    );
    expect(ends).not.toEqual([]);
  },
);

function pointsLeft({ root }: Position): number | undefined {
  const battle = root.sessionStore.battleSession;
  return battle === null ? undefined : sorceryPointsLeft(battle.state, CASTER);
}
