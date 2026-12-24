// An answer that can never lead to a finished cast is refused as it is given:
// the message says what is allowed, and the same question takes the next one.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { BattleRuntimeSession } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  fighterId,
  secondSkeletonId,
  skeletonId,
  unitLibrary,
  wizardId,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { evokerBattle } from "../../battle-runtime/src/sculpt-spells.test-support.ts";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

const SURFACES = ["regular", "chatgpt"] as const;
type Surface = (typeof SURFACES)[number];
type Json = Readonly<Record<string, unknown>>;

const LOCAL_HOST = { tag: "localProcess" } as const;

const HoleSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const OfferSchema = Schema.Struct({
  label: Schema.String,
  subject: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
  initialHoles: Schema.optionalKey(Schema.Array(HoleSchema)),
  readyCalls: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        tool: Schema.String,
        arguments: Schema.Record(Schema.String, Schema.Unknown),
      }),
    ),
  ),
});
const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.optionalKey(Schema.Array(OfferSchema)),
          holes: Schema.optionalKey(Schema.Array(HoleSchema)),
        }),
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({ combatantId: Schema.String, hp: Schema.Number }),
          ),
        }),
      }),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
  // Only the ChatGPT surface adds what its host acts on.
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ acts: Schema.optionalKey(Schema.Array(OfferSchema)) }),
  ),
});

/** Casts one spell of a battle through an MCP client, one answer at a time. */
async function castOver(
  surface: Surface,
  session: BattleRuntimeSession,
  act: string,
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(
    createMcpApplicationServices(),
    undefined,
    { toolSurface: surface, requestIdentity: LOCAL_HOST },
  );
  const client = new Client({ name: "refused-answers", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);

  const call = async (name: string, args: Json): Promise<unknown> => {
    const { content } = Schema.decodeUnknownSync(
      Schema.Struct({
        content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
      }),
    )(await client.callTool({ name, arguments: args }));
    return JSON.parse(content[0].text);
  };
  const { playSessionId } = Schema.decodeUnknownSync(
    Schema.Struct({ playSessionId: PlaySessionIdSchema }),
  )(await call("create_play_session", {}));
  const dealt = await host.playSessions.run(playSessionId, LOCAL_HOST, (root) =>
    root.sessionStore.storeActiveBattle(session),
  );
  expect(Result.isSuccess(dealt)).toBe(true);
  const play = async (name: string, args: Json) => {
    const json = await call(name, { playSessionId, ...args });
    try {
      return Schema.decodeUnknownSync(PlayedSchema)(json);
    } catch {
      throw new Error(`${name}: ${JSON.stringify(json)}`);
    }
  };

  const played = await play("discover_battle_acts", {});
  const offers =
    played.chatGptBattleOperations?.acts ??
    played.operation.result.envelope.frontier.acts ??
    [];
  const offer = offers.find(({ label }) => label === act);
  if (offer === undefined) {
    throw new Error(
      `${act} isn't among ${offers.map(({ label }) => label).join("; ")}.`,
    );
  }
  const [ready] = offer.readyCalls ?? [];
  const opened =
    ready === undefined ? undefined : await play(ready.tool, ready.arguments);
  let questions =
    opened?.operation.result.envelope.frontier.holes ??
    offer.initialHoles ??
    [];

  return {
    /** Answers the cast's question of this kind. */
    async answer(kind: string, value: Json | readonly Json[] | string) {
      const question = questions.find((hole) => hole.kind === kind);
      if (question === undefined) {
        throw new Error(
          `${kind} isn't among ${questions.map((hole) => hole.kind).join("; ")}.`,
        );
      }
      const fill = {
        kind,
        holeId: question.holeId,
        value,
        ...(kind === "spellTargetList" ? { spatialFacts: [] } : {}),
      };
      const { envelope, result } = (
        await (surface === "chatgpt"
          ? play("provide_battle_input", { fill })
          : play("fill_battle_hole", { subject: offer.subject, fill }))
      ).operation.result;
      if (result?.tag === "needsHoles") {
        questions = envelope.frontier.holes ?? [];
      }
      return {
        tag: result?.tag,
        message: result?.message,
        hp: (id: string) =>
          envelope.checkpoint.combatants.find(
            ({ combatantId }) => combatantId === id,
          )?.hp,
      };
    },
    async close() {
      await client.close();
      await host.server.close();
    },
  };
}

/** A multiclass Sorcerer, an ally and two Skeletons. */
function sorcererBattle() {
  return evokerBattle({
    evoker: {
      characterUnitRefs: [],
      classLevels: [
        { className: "wizard", level: 6 },
        { className: "sorcerer", level: 3 },
      ],
      resources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(3),
        },
      ],
      metamagic: {
        sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: "saving_throw_protection",
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(1),
          },
        ],
      },
    },
  });
}

function hpAtStart(session: BattleRuntimeSession, id: typeof fighterId) {
  return Number(session.state.combatants.get(id)?.hp);
}

const burningHands = (
  outcomes: readonly (Json & { readonly targetId: string })[],
) => ({
  area: {
    originAnchorId: wizardId,
    affectedTargetIds: outcomes.map(({ targetId }) => targetId),
  },
  outcomes,
});

describe.each(SURFACES)("a wrong answer on the %s surface", (surface) => {
  it("Sculpt Spells names whom it can protect, and the cast finishes", async () => {
    const battle = evokerBattle();
    const cast = await castOver(surface, battle, "Burning Hands");
    try {
      for (const targetIds of [["ogre one"], [fighterId, fighterId]]) {
        expect(
          await cast.answer("spellTargetList", { targetIds }),
        ).toMatchObject({
          tag: "invalid",
          message: `Choose 0 to 2 different creatures from: ${fighterId}, ${skeletonId}, ${secondSkeletonId}.`,
        });
      }
      await cast.answer("spellTargetList", { targetIds: [fighterId] });
      await cast.answer(
        "savingThrowOutcome",
        burningHands([
          { targetId: fighterId, succeeded: true, withoutRoll: true },
          { targetId: skeletonId, succeeded: false, withoutRoll: true },
        ]),
      );
      const settled = await cast.answer("rolledDice", [{ results: [4, 3, 2] }]);
      expect(settled.tag).toBe("resolved");
      expect(settled.hp(fighterId)).toBe(hpAtStart(battle, fighterId));
      expect(settled.hp(skeletonId)).toBe(hpAtStart(battle, skeletonId) - 9);
    } finally {
      await cast.close();
    }
  });

  it("Careful Spell names whom it can protect, and the cast finishes", async () => {
    const battle = sorcererBattle();
    const cast = await castOver(
      surface,
      battle,
      "Burning Hands — Careful Spell",
    );
    try {
      for (const targetIds of [[], ["ogre one"], [fighterId, fighterId]]) {
        expect(
          await cast.answer("spellTargetList", { targetIds }),
        ).toMatchObject({
          tag: "invalid",
          message: `Choose 1 to 3 different creatures from: ${fighterId}, ${skeletonId}, ${secondSkeletonId}.`,
        });
      }
      await cast.answer("spellTargetList", { targetIds: [fighterId] });
      // The Cone then misses the protected ally.
      await cast.answer(
        "savingThrowOutcome",
        burningHands([
          { targetId: skeletonId, succeeded: false, withoutRoll: true },
        ]),
      );
      const settled = await cast.answer("rolledDice", [{ results: [4, 3, 2] }]);
      expect(settled.tag).toBe("resolved");
      expect(settled.hp(skeletonId)).toBe(hpAtStart(battle, skeletonId) - 9);
    } finally {
      await cast.close();
    }
  });

  it("Spirit Guardians names its area, and the cast finishes", async () => {
    const cast = await castOver(
      surface,
      spellBattle({
        preparedSpells: [spellRecord("spirit_guardians")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
      "Spirit Guardians",
    );
    try {
      expect(
        await cast.answer("spellAreaChoice", {
          kind: "selfEmanationArea",
          areaId: "guardians",
        }),
      ).toMatchObject({
        tag: "invalid",
        message:
          "The spell's area is a casterDesignatedSelfEmanationArea: its areaId, and the unaffectedCreatureIds the caster designates.",
      });
      await cast.answer("spellAreaChoice", {
        kind: "casterDesignatedSelfEmanationArea",
        areaId: "guardians",
        unaffectedCreatureIds: [],
      });
      expect(await cast.answer("damageTypeChoice", "radiant")).toMatchObject({
        tag: "resolved",
      });
    } finally {
      await cast.close();
    }
  });
});
