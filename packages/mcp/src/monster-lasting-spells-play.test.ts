import { describe, expect, it } from "vitest";
import { Result, Schema } from "effect";
import { BattlePresentedSnapshotSchema } from "@dnd/battle-runtime";
import { accepted } from "./character-over-tools.test-support.ts";
import {
  failsSave,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  ifAsked,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

const PresentedCheckpointSchema = Schema.toCodecIso(
  BattlePresentedSnapshotSchema,
);

async function environmentalCheckpoint(table: Table) {
  const {
    envelope: { checkpoint },
  } = Schema.decodeUnknownSync(
    Schema.Struct({
      envelope: Schema.Struct({ checkpoint: PresentedCheckpointSchema }),
    }),
  )(await accepted(table, "read_battle_state", {}));
  const encoded = Schema.decodeUnknownSync(
    Schema.StructWithRest(
      Schema.Struct({
        obscurementZones: Schema.Array(
          Schema.Record(Schema.String, Schema.Unknown),
        ),
        lightEmitters: Schema.Array(
          Schema.Record(Schema.String, Schema.Unknown),
        ),
      }),
      [Schema.Record(Schema.String, Schema.Unknown)],
    ),
  )(Schema.encodeSync(PresentedCheckpointSchema)(checkpoint));
  const caster = checkpoint.combatants.find(
    ({ combatantId }) => combatantId === "caster",
  );
  const nonspell =
    caster?.origin.kind === "statBlock"
      ? caster.origin.execution.procedureBindings.find(
          ({ procedure }) => procedure.kind === "attack",
        )
      : undefined;
  if (nonspell === undefined)
    throw new Error("Expected an offered monster attack binding.");
  for (const invalid of [
    { sourceCombatantId: "missing-caster" },
    { sourceProcedureRef: "missing-casting" },
    { sourceProcedureRef: nonspell.procedureRef },
  ]) {
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(PresentedCheckpointSchema)({
          ...encoded,
          obscurementZones: encoded.obscurementZones.map((zone) => ({
            ...zone,
            ...invalid,
          })),
          lightEmitters: encoded.lightEmitters.map((emitter) => ({
            ...emitter,
            ...invalid,
          })),
        }),
      ),
    ).toBe(true);
  }
  return checkpoint;
}

async function entersWeb(table: Table, surface: string) {
  if (surface === "chatgpt") {
    return table.act(
      ({ label }) => label === "ogre Enters Web",
      [failsSave("ogre")],
    );
  }
  const { envelope } = Schema.decodeUnknownSync(
    Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.Array(
            Schema.Struct({
              label: Schema.String,
              subject: Schema.Record(Schema.String, Schema.Unknown),
              initialHoles: Schema.Array(
                Schema.Record(Schema.String, Schema.Unknown),
              ),
              otherActorIds: Schema.optionalKey(Schema.Array(Schema.String)),
            }),
          ),
        }),
      }),
    }),
  )(await accepted(table, "discover_battle_acts", {}));
  const offer = envelope.frontier.acts.find(
    ({ label, subject, otherActorIds }) =>
      label.endsWith(" Enters Web") &&
      (subject.actorId === "ogre" || otherActorIds?.includes("ogre")),
  );
  const hole = offer?.initialHoles[0];
  if (offer === undefined || hole === undefined)
    throw new Error("Expected offered Ogre Web entry save.");
  const answer = failsSave("ogre")(hole);
  if (answer === undefined)
    throw new Error("Expected Web saving throw question.");
  return table.settle(
    await table.answer(
      { ...offer.subject, actorId: "ogre" },
      {
        kind: hole.kind,
        holeId: hole.holeId,
        ...answer,
      },
    ),
    [],
  );
}

async function startsMonsterBattle(table: Table, monster: string) {
  const listed = Schema.decodeUnknownSync(
    Schema.Struct({
      isError: Schema.optionalKey(Schema.Boolean),
      content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
    }),
  )(
    await table.connection.client.callTool({
      name: "list_stat_blocks",
      arguments: {
        query: monster.replace("stat_block_", "").replaceAll("_", " "),
      },
    }),
  );
  expect(listed.isError, listed.content[0].text).not.toBe(true);
  const summary = Schema.decodeUnknownSync(
    Schema.Struct({
      statBlocks: Schema.Array(
        Schema.Struct({
          statBlockId: Schema.String,
          size: Schema.Struct({
            kind: Schema.String,
            options: Schema.optionalKey(Schema.Array(Schema.String)),
          }),
          usesDependOnLair: Schema.Boolean,
        }),
      ),
    }),
  )(JSON.parse(listed.content[0].text)).statBlocks.find(
    ({ statBlockId }) => statBlockId === monster,
  );
  if (summary === undefined)
    throw new Error(`Missing offered monster ${monster}.`);
  const [size] = summary.size.options ?? [];

  const started = await table.call("start_battle", {
    battleId: "battle:monster-lasting-spells",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "statBlock",
        statBlockId: summary.statBlockId,
        ...(summary.size.kind === "alternatives" ? { size } : {}),
        ...(summary.usesDependOnLair ? { inLair: false } : {}),
        combatantId: "caster",
        initiative: 20,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: "ogre",
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  expect(started.refused, started.text).toBe(false);
}

describe.each(SURFACES)("monster lasting spells on %s", (surface) => {
  it.each([
    {
      monster: "stat_block_cloud_giant",
      spell: "Fog Cloud",
      kind: "persistentAreaTraitArea",
      expected: "heavilyObscured",
    },
    {
      monster: "stat_block_mummy_lord",
      spell: "Insect Plague",
      kind: "anchoredPointOriginSphereArea",
      expected: "lightlyObscured",
    },
    {
      monster: "stat_block_drider",
      spell: "Web",
      kind: "pointOriginCubeArea",
      expected: "lightlyObscured",
    },
    {
      monster: "stat_block_drider",
      spell: "Darkness",
      kind: "magicalDarknessArea",
      expected: "magicalDarkness",
    },
  ])(
    "$spell cast by $monster remains an area",
    async ({ monster, spell, kind, expected }) => {
      await Table.open(surface, async (table) => {
        await startsMonsterBattle(table, monster);
        await table.act(
          ({ label }) => label.includes(spell),
          [
            (hole) =>
              hole.kind === "spellAreaChoice"
                ? {
                    value: {
                      kind,
                      ...(kind === "magicalDarknessArea"
                        ? { spellCreatedLightOverlaps: [] }
                        : {}),
                      areaId: "fog",
                      originAnchor: { kind: "tableSelectedPoint" },
                    },
                  }
                : undefined,
          ],
        );
        expect((await environmentalCheckpoint(table)).obscurementZones).toEqual(
          [
            expect.objectContaining({
              kind:
                spell === "Darkness"
                  ? "spellMagicalDarknessZone"
                  : "spellObscurementZone",
              sourceCombatantId: "caster",
              ...(spell === "Darkness" ? {} : { obscurement: expected }),
              area:
                spell === "Web"
                  ? { kind: "pointOriginCube", areaId: "fog", sideFeet: 20 }
                  : {
                      kind: "pointOriginSphere",
                      areaId: "fog",
                      radiusFeet: spell === "Darkness" ? 15 : 20,
                    },
            }),
          ],
        );
        if (spell === "Web") {
          const entered = await entersWeb(table, surface);
          expect(
            entered.operation.result.envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === "ogre",
            )?.conditions,
          ).toContain("restrained");
          await table.endTurn();
          const restrained = await table.act(
            ({ label }) => label === "ogre Starts Its Turn in Web",
            [
              (hole) => {
                if (hole.kind !== "savingThrowOutcome") return undefined;
                expect(hole.targetRollModes).toEqual(
                  expect.arrayContaining([
                    expect.objectContaining({
                      targetId: "ogre",
                      rollMode: "disadvantage",
                    }),
                  ]),
                );
                return {
                  value: {
                    outcomes: [
                      {
                        targetId: "ogre",
                        succeeded: false,
                        d20TestRoll: {
                          tag: "multiple",
                          first: 2,
                          second: 2,
                          rollMode: "disadvantage",
                        },
                      },
                    ],
                  },
                };
              },
            ],
          );
          expect(
            restrained.operation.result.envelope.checkpoint.combatants.find(
              ({ combatantId }) => combatantId === "ogre",
            )?.conditions,
          ).toContain("restrained");
        }
        if (spell === "Web") {
          await table.act(
            ({ label }) => label === "End Turn",
            [
              ifAsked((hole) => {
                if (hole.kind !== "statBlockRechargeRoll") return undefined;
                const { rechargeTargets } = Schema.decodeUnknownSync(
                  Schema.Struct({
                    rechargeTargets: Schema.Array(Schema.String),
                  }),
                )(hole);
                return {
                  value: rechargeTargets.map((target) => ({ target, roll: 1 })),
                };
              }),
            ],
          );
          await accepted(table, "end_battle", {});
        } else await table.goesOn();
      });
    },
  );
  it("the Glabrezu's Confusion asks its behavior die and repeat save", async () => {
    await Table.open(surface, async (table) => {
      await startsMonsterBattle(table, "stat_block_glabrezu");
      await table.act(
        ({ label }) => label.includes("Confusion"),
        [
          failsSave("ogre", {
            originAnchorId: "caster",
            affectedTargetIds: ["ogre"],
          }),
        ],
      );
      const turn = await table.act(
        ({ label }) => label === "End Turn",
        [rollsSpellDamage(2)],
      );
      expect(turn.operation.result.envelope.checkpoint.currentActorId).toBe(
        "ogre",
      );
      const acts = await table.acts();
      expect(acts.some(({ label }) => label.includes("Greatclub"))).toBe(false);
      await table.act(
        ({ label }) => label === "End Turn",
        [
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    outcomes: [
                      {
                        targetId: "ogre",
                        succeeded: true,
                        d20TestRoll: { tag: "single", naturalD20: 20 },
                      },
                    ],
                  },
                }
              : undefined,
        ],
      );
      await table.goesOn();
    });
  });
  it("object-only Faerie Fire expires after 20 offered End Turn acts", async () => {
    await Table.open(surface, async (table) => {
      await startsMonsterBattle(table, "stat_block_drider");
      // The table's scene contains a brass lantern in the selected cube;
      // neither creature is in that cube. Report it only when asked.
      const objectId = "brass-lantern";
      await table.act(
        ({ label }) => label.includes("Faerie Fire"),
        [
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    area: {
                      kind: "saveGatedTargetProjectionArea",
                      originAnchorId: "caster",
                      affectedTargetIds: [],
                      affectedObjectIds: [objectId],
                    },
                    outcomes: [],
                  },
                }
              : undefined,
        ],
      );
      const assertObjectClock = async (active: boolean) => {
        const {
          envelope: { checkpoint },
        } = Schema.decodeUnknownSync(
          Schema.Struct({
            envelope: Schema.Struct({ checkpoint: PresentedCheckpointSchema }),
          }),
        )(await accepted(table, "read_battle_state", {}));
        const caster = checkpoint.combatants.find(
          ({ combatantId }) => combatantId === "caster",
        );
        expect(caster?.concentrating).toBe(active);
        expect(
          caster?.activeEffectOccurrences.filter(
            ({ activeEffectKind }) =>
              activeEffectKind === "spellConcentrationDuration",
          ),
        ).toHaveLength(active ? 1 : 0);
        expect(checkpoint.lightEmitters).toEqual(
          active
            ? [
                expect.objectContaining({
                  kind: "spellLightEmitter",
                  sourceCombatantId: "caster",
                  attachment: { kind: "object", objectId },
                  emission: { kind: "dim", radiusFeet: 10 },
                }),
              ]
            : [],
        );
      };
      await assertObjectClock(true);
      const endTurn = () =>
        table.act(
          ({ label }) => label === "End Turn",
          [
            ifAsked((hole) => {
              if (hole.kind !== "statBlockRechargeRoll") return undefined;
              const { rechargeTargets } = Schema.decodeUnknownSync(
                Schema.Struct({ rechargeTargets: Schema.Array(Schema.String) }),
              )(hole);
              return {
                value: rechargeTargets.map((target) => ({ target, roll: 1 })),
              };
            }),
          ],
        );
      for (let end = 0; end < 19; end++) {
        await endTurn();
        await assertObjectClock(true);
      }
      await endTurn();
      await assertObjectClock(false);
      const ended = await table.call("end_battle", {});
      expect(ended.refused, ended.text).toBe(false);
    });
  });
  it("the Drider's Faerie Fire makes the outlined Ogre emit dim light", async () => {
    await Table.open(surface, async (table) => {
      await startsMonsterBattle(table, "stat_block_drider");
      await table.act(
        ({ label }) => label.includes("Faerie Fire"),
        [
          failsSave("ogre", {
            originAnchorId: "caster",
            affectedTargetIds: ["ogre"],
          }),
        ],
      );
      expect((await environmentalCheckpoint(table)).lightEmitters).toEqual([
        expect.objectContaining({
          kind: "spellLightEmitter",
          sourceCombatantId: "caster",
          attachment: { kind: "combatant", combatantId: "ogre" },
          emission: { kind: "dim", radiusFeet: 10 },
        }),
      ]);
      await table.goesOn();
    });
  });
});
