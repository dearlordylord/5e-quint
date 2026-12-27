// .references/srd-5.2.1/spells.md:254 (Combining Spell Effects): "the effects
// of the same spell cast multiple times don't combine. Instead, the most potent
// effect [...] from those castings applies while their durations overlap. The
// most recent effect applies if the castings are equally potent and their
// durations overlap." spells.md:3380 (Insect Plague): "A creature also makes
// this save when it enters the spell's area for the first time on a turn or
// ends its turn there. A creature makes this save only once per turn."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  failsSave,
  losesConcentration,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";
import {
  FIRST_CLERIC,
  WIZARD,
  chatGptReport,
  guards,
  regularEntry,
  swarms,
  twoClericsAndOgre,
  twoDruidsWizardAndOgre,
} from "./same-spell-areas.test-support.ts";

const FIRST_SWARM = "first-swarm";
const SECOND_SWARM = "second-swarm";
const SET_ASIDE =
  "A more potent, or as potent and more recent, casting of this spell also holds this creature: only that casting makes it save.";
const SAVED_ALREADY =
  "This creature already saved this turn against another casting of this spell whose area still holds it.";

const RefusalSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
});

/** What the tools refused the call with, if they did. */
const refusalOf = ({ json }: { readonly json: unknown }) => {
  const { result } =
    Schema.decodeUnknownSync(RefusalSchema)(json).operation.result;
  return result?.tag === "invalid" ? result.message : undefined;
};

/** Each 4d10 of the swarm rolls a 2. */
const rollsTwos = rollsSpellDamage(2, 2, 2, 2);

/** The table says that the other swarm holds the Ogre too. */
const holdsTheOgre = (effectRef: string) => ({ effectRef, holdsSaver: true });

/**
 * Starts the report that the Ogre entered the swarm, as each surface asks:
 * the table says that the other swarm holds the Ogre too. A regular host
 * answers the save with it.
 */
async function startsEntry(table: Table, surface: Surface, areaId: string) {
  if (surface === "chatgpt") {
    const report = await chatGptReport(
      table,
      `${OGRE} Enters Insect Plague`,
      areaId,
    );
    expect(report.kind).toBe("tableFactsRequired");
    expect(report.requiredArguments).toEqual(["sameSpellAreaMembership"]);
    const others = report.otherCastings ?? [];
    expect(others.map((casting) => casting.areaId)).toEqual([
      areaId === FIRST_SWARM ? SECOND_SWARM : FIRST_SWARM,
    ]);
    const [tool = ""] = report.routing?.tools ?? [];
    return table.call(tool, {
      ...report.arguments,
      sameSpellAreaMembership: others.map(({ effectRef }) =>
        holdsTheOgre(effectRef),
      ),
    });
  }
  const { subject, hole, others } = await regularEntry(table, OGRE, areaId);
  const fill: Json = {
    kind: hole["kind"],
    holeId: hole["holeId"],
    ...failsSave(OGRE)(hole),
  };
  // A regular host learns from the refusal that the other swarm counts.
  const unasked = await table.call("fill_battle_hole", { subject, fill });
  expect(refusalOf(unasked)).toBe(
    "Another casting of this spell may hold this creature too: supply sameSpellAreaMembership for every other casting of it.",
  );
  return table.call("fill_battle_hole", {
    subject: { ...subject, sameSpellAreaMembership: others.map(holdsTheOgre) },
    fill,
  });
}

describe.each(SURFACES)(
  "two castings of Insect Plague over the Ogre, on the %s surface",
  (surface) => {
    it("ask whether the other swarm holds it too, and the Ogre saves once", async () => {
      await Table.open(surface, async (table) => {
        await twoDruidsWizardAndOgre(table);
        const insectPlague = ({ label }: { readonly label: string }) =>
          label === "Insect Plague";
        await table.act(insectPlague, [swarms(FIRST_SWARM)]);
        await table.endTurn();
        await table.act(insectPlague, [swarms(SECOND_SWARM)]);
        await table.endTurn();
        await table.endTurn();
        const ogreHp = hitPointsOf(
          await table.played("read_battle_state", {}),
          OGRE,
        );
        if (ogreHp === undefined) throw new Error("Expected the Ogre.");

        // The Ogre walks into both swarms. They are as potent, so the more
        // recent one makes it save, and the earlier one doesn't.
        const older = await startsEntry(table, surface, FIRST_SWARM);
        expect(refusalOf(older)).toBe(SET_ASIDE);
        const entered = await startsEntry(table, surface, SECOND_SWARM);
        expect(refusalOf(entered)).toBeUndefined();
        const stung = await table.settle(
          Schema.decodeUnknownSync(PlayedSchema)(entered.json),
          surface === "chatgpt" ? [failsSave(OGRE), rollsTwos] : [rollsTwos],
        );
        expect(hitPointsOf(stung, OGRE)).toBe(ogreHp - 8);

        // It saved this turn against a swarm that still holds it, so the
        // earlier swarm doesn't make it save again.
        const again = await startsEntry(table, surface, FIRST_SWARM);
        expect(refusalOf(again)).toBe(SAVED_ALREADY);

        // The Ogre's Greatclub hits the Wizard, whose Shield stops it.
        const hit = await table.act(
          ({ summary }) => summary.includes("Greatclub"),
          [attacksFrom(WIZARD, 5), rolls(14)],
        );
        const shielded = await table.react(
          hit,
          "castTriggeredReactionSpell",
          [],
        );
        expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
        expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));
        expect(hitPointsOf(shielded, OGRE)).toBe(ogreHp - 8);

        await table.goesOn();
      });
    });
  },
);

const CancellationSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    cancellation: Schema.Struct({
      kind: Schema.Literal("available"),
      tool: Schema.String,
      arguments: Schema.Record(Schema.String, Schema.Unknown),
    }),
  }),
});

it("refuses each wrong answer of which swarms hold the Ogre, and the battle goes on", async () => {
  await Table.open("chatgpt", async (table) => {
    await twoDruidsWizardAndOgre(table);
    const insectPlague = ({ label }: { readonly label: string }) =>
      label === "Insect Plague";
    await table.act(insectPlague, [swarms(FIRST_SWARM)]);
    await table.endTurn();
    await table.act(insectPlague, [swarms(SECOND_SWARM)]);
    await table.endTurn();
    await table.endTurn();
    const report = await chatGptReport(
      table,
      `${OGRE} Enters Insect Plague`,
      SECOND_SWARM,
    );
    const [tool = ""] = report.routing?.tools ?? [];
    const [other] = report.otherCastings ?? [];
    if (other === undefined) throw new Error("Expected the first swarm.");
    const firstSwarmReport = await chatGptReport(
      table,
      `${OGRE} Enters Insect Plague`,
      FIRST_SWARM,
    );
    const secondSwarmRef = firstSwarmReport.otherCastings?.[0]?.effectRef ?? "";
    const tries = (sameSpellAreaMembership?: unknown) =>
      table.call(tool, {
        ...report.arguments,
        ...(sameSpellAreaMembership === undefined
          ? {}
          : { sameSpellAreaMembership }),
      });

    const missing = await tries();
    expect(missing.refused).toBe(true);
    expect(missing.text).toContain(
      "resolve_spell_save takes sameSpellAreaMembership beside actKey",
    );
    expect(refusalOf(await tries([]))).toBe(
      "Another casting of this spell may hold this creature too: supply sameSpellAreaMembership for every other casting of it.",
    );
    expect(
      refusalOf(
        await tries([
          holdsTheOgre(other.effectRef),
          holdsTheOgre(secondSwarmRef),
        ]),
      ),
    ).toBe(
      "Same-spell area facts name an area that isn't another casting of this spell that can affect this creature.",
    );
    expect(
      refusalOf(
        await tries([
          holdsTheOgre(other.effectRef),
          holdsTheOgre(other.effectRef),
        ]),
      ),
    ).toBe("Same-spell area facts name a casting more than once.");
    const shapeless = await tries([{ effectRef: other.effectRef }]);
    expect(shapeless.refused).toBe(true);
    expect(shapeless.text).toContain("holdsSaver");
    // Only an Emanation whose caster must see the creature takes sight facts.
    expect(
      refusalOf(
        await tries([
          {
            ...holdsTheOgre(other.effectRef),
            casterSightFacts: {
              distanceFeet: 30,
              cover: "none",
              hasSightLine: true,
              illumination: "brightLight",
            },
          },
        ]),
      ),
    ).toBe(
      "Rival caster sight facts require an Emanation holding the saver whose caster must see it.",
    );
    const [dash] =
      (await table.acts()).find(({ label }) => label === "Dash")?.readyCalls ??
      [];
    if (dash === undefined) throw new Error("Expected Dash.");
    const unasked = await table.call(dash.tool, {
      ...dash.arguments,
      sameSpellAreaMembership: [holdsTheOgre(other.effectRef)],
    });
    expect(unasked.refused).toBe(true);
    expect(unasked.text).toContain("takes no reported table fact");

    // The right answer opens the save, which the table can still withdraw.
    const opened = await tries([holdsTheOgre(other.effectRef)]);
    expect(refusalOf(opened)).toBeUndefined();
    const { cancellation } = Schema.decodeUnknownSync(CancellationSchema)(
      opened.json,
    ).chatGptBattleOperations;
    const cancelled = await table.call(
      cancellation.tool,
      cancellation.arguments,
    );
    expect(cancelled.refused, cancelled.text).toBe(false);
    await table.goesOn();
  });
});

// spells.md:5158 (Spirit Guardians): "Protective spirits flit around you in a
// 15-foot Emanation": its own caster is never in it.
it("asks a creature about the other spirits, but not a Cleric about its own", async () => {
  await Table.open("chatgpt", async (table) => {
    await twoClericsAndOgre(table);
    const spirits = ({ label }: { readonly label: string }) =>
      label === "Spirit Guardians";
    await table.act(spirits, guards("first-spirits"));
    await table.endTurn();
    await table.act(spirits, guards("second-spirits"));
    const entersSecond = (creature: string) =>
      chatGptReport(
        table,
        `${creature} Enters Spirit Guardians`,
        "second-spirits",
      );

    const ogre = await entersSecond(OGRE);
    expect(ogre.kind).toBe("tableFactsRequired");
    expect(ogre.otherCastings?.map(({ areaId }) => areaId)).toEqual([
      "first-spirits",
    ]);
    const cleric = await entersSecond(FIRST_CLERIC);
    expect(cleric.kind).toBe("ready");
    await table.act(
      ({ label, summary }) =>
        label === `${FIRST_CLERIC} Enters Spirit Guardians` &&
        summary.includes("(second-spirits)"),
      [failsSave(FIRST_CLERIC), rollsSpellDamage(2, 2, 2), losesConcentration],
    );
    // The first spirits are gone, so nothing is left to ask about.
    expect((await entersSecond(OGRE)).kind).toBe("ready");
    await table.goesOn();
  });
});
