// SRD 5.2.1 classes.md, Sorcerer, "Subtle Spell": "When you cast a spell, you
// can spend 1 Sorcery Point to cast it without any Verbal, Somatic, or Material
// components, except Material components that are consumed by the spell or that
// have a cost specified in the spell."
import { combatantId } from "@dnd/battle-runtime";
import { expect, test } from "vitest";
import {
  silencedBy,
  subtleSorcerer,
} from "../../../battle-runtime/src/soundless-area.test-support.ts";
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
  const session = battleWith(spell, subtleSorcerer(SORCERY_POINTS));
  return withState(
    session,
    silencedBy(session.state, combatantId("bystander"), [CASTER]),
  );
}).flatMap(({ id, start, casts }) => {
  const [cast] = casts.filter(isSubtle);
  return cast === undefined ? [] : [{ id, start, cast }];
});

test("no subtle spell drops out of the sweep unseen", () => {
  expect(SUBTLE_SPELLS.length).toBeGreaterThanOrEqual(100);
});

test.each(SUBTLE_SPELLS)(
  "$id, cast with Subtle Spell: it costs 1 Sorcery Point",
  ({ start, cast }) => {
    const { findings, ends } = walkAct(start, cast);
    expect(findings).toEqual([]);
    expect(ends.map(({ position }) => sorceryPointsLeft(position))).toEqual(
      ends.map(() => SORCERY_POINTS - 1),
    );
    expect(ends).not.toEqual([]);
  },
);

function sorceryPointsLeft({ root }: Position): number | undefined {
  const origin =
    root.sessionStore.battleSession?.state.combatants.get(CASTER)?.origin;
  if (origin?.kind !== "character") return undefined;
  return origin.resources.flatMap((resource) =>
    "pointsRemaining" in resource ? [Number(resource.pointsRemaining)] : [],
  )[0];
}
