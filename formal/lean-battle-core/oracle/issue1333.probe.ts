import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  attackRollFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  expendedSlotsForSpellLevel,
  interruptDecisionFill,
  targetFill,
  wizardSpellcasting,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import { spellBattle } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  flamingSphereAreaFill,
  singleTargetSavingThrowOutcomeFill,
} from "../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId as a,
  spellTargetId as b,
  spellRecord,
} from "../../../packages/battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  battleAreaId,
  combatantId,
} from "../../../packages/battle-runtime/src/identity.ts";
import { proficiencyBonus } from "../../../packages/shared/src/types.ts";

type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Frontier = Extract<
  ReturnType<typeof settleBattleRuntimeTransaction>,
  { tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
const c = combatantId("issue1333-ready"),
  d = combatantId("issue1333-ending");
const cloud = battleAreaId("issue1333-cloud"),
  sphere = battleAreaId("issue1333-sphere");
const cases = [
  {
    id: "sphere-loss",
    ray: "sphere",
    lose: true,
    targets: [d],
    windows: 1,
    hp: [100, 99, 100, 93],
  },
  {
    id: "sphere-kept",
    ray: "sphere",
    lose: false,
    targets: [d],
    windows: 1,
    hp: [100, 99, 100, 93],
  },
  {
    id: "two-zone-declined",
    ray: "none",
    lose: false,
    targets: [d],
    windows: 2,
    hp: [100, 100, 100, 93],
  },
  {
    id: "cloud-loss",
    ray: "cloud",
    lose: true,
    targets: [d, b],
    windows: 2,
    hp: [99, 100, 100, 93],
  },
  {
    id: "cloud-kept",
    ray: "cloud",
    lose: false,
    targets: [d, b],
    windows: 2,
    hp: [99, 95, 100, 93],
  },
  {
    id: "cloud-two-declined",
    ray: "none",
    lose: false,
    targets: [d, b],
    windows: 3,
    hp: [100, 95, 100, 93],
  },
  {
    id: "cloud-three-declined",
    ray: "none",
    lose: false,
    targets: [d, b, c],
    windows: 3,
    hp: [100, 95, 95, 95],
  },
  {
    id: "two-zone-no-ready",
    ray: "none",
    lose: false,
    targets: [d],
    windows: 0,
    hp: [100, 100, 100, 93],
  },
] as const;
const serialize = (_key: string, value: unknown) =>
  value instanceof Map
    ? { map: [...value] }
    : value instanceof Set
      ? { set: [...value] }
      : value;

for (const profile of cases)
  test(profile.id, () => {
    const withSphere = profile.id !== "cloud-three-declined",
      ready = profile.id !== "two-zone-no-ready";
    let session: BattleRuntimeSession = spellBattle({
      casterClassLevels: [{ className: "wizard", level: 9 }],
      casterProficiencyBonus: proficiencyBonus(4),
      preparedSpells: [spellRecord("cloudkill")],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      targetClassLevels: [{ className: "wizard", level: 3 }],
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("flaming_sphere")],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      extraTargetIds: [c, d],
      extraTargetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord("ray_of_frost")],
        preparedSpells: [],
        spellSlots: [],
      }),
      casterHp: 100,
      casterMaxHp: 100,
      targetHp: 100,
      targetMaxHp: 100,
      extraTargetHp: 100,
      extraTargetMaxHp: 100,
    });
    let transaction: Input["transaction"] = null,
      frontier: Frontier | null = null;
    const current = (): Frontier | null => frontier;
    const rows: unknown[] = [],
      questions: BattleHole[] = [];
    let windows = 0;
    const choices: unknown[] = [];
    const output = path.join(
      process.env.START_TURN_EVIDENCE!,
      profile.id + ".json",
    );
    const write = () =>
      fs.writeFileSync(
        output,
        JSON.stringify(
          {
            profile,
            roles: {
              cloudCaster: a,
              sphereCaster: b,
              readyOwner: c,
              endingActor: d,
            },
            rows,
            questions,
            windows,
            choices,
          },
          serialize,
          2,
        ) + "\n",
      );
    const submit = (operation: Input["operation"]) => {
      const before = structuredClone({ state: session.state, transaction });
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      rows.push({ operation, before, result: structuredClone(result) });
      write();
      if (result.tag === "invalid")
        throw new Error(`Runtime refused: ${result.resolution.message}`);
      session = result.resolution.session;
      transaction = result.tag === "needsHoles" ? result.transaction : null;
      frontier =
        result.tag === "needsHoles"
          ? result.resolution.envelope.frontier
          : null;
    };
    const offered = (predicate: (s: BattleSubject) => boolean) => {
      const act = discoverBattleActs(session).find((x) => predicate(x.subject));
      if (!act) throw new Error("Expected actual offered subject");
      return act.subject;
    };
    const act = (subject: BattleSubject) =>
      submit({ kind: "ordinarySubject", subject, fills: [] });
    const hole = () => {
      const pending = current();
      if (pending?.kind !== "holes" || !pending.holes[0])
        throw new Error("Expected actual question");
      return pending.holes[0];
    };
    const answer = (fill: BattleFill) => {
      const pending = current();
      if (pending?.kind !== "holes")
        throw new Error("Expected actual question frontier");
      submit({
        kind: "ordinarySubject",
        subject: pending.replaySubject,
        fills: [fill],
      });
    };
    const end = () =>
      act(
        offered((s) => s.tag === "runtimeCommand" && s.command === "endTurn"),
      );
    const effects = (id: typeof a) =>
      session.state.combatants
        .get(id)!
        .activeEffects.filter((e) => e.kind === "persistentAreaSaveDamage");
    const castArea = (owner: typeof a, area: typeof cloud) => {
      act(
        offered(
          (s) =>
            s.tag === "actionSpell" &&
            s.actorId === owner &&
            s.mode.tag === "cast",
        ),
      );
      const q = hole();
      if (q.kind !== "spellAreaChoice")
        throw new Error("Expected offered area choice");
      answer(
        owner === a
          ? cloudkillAreaFill(q, area)
          : flamingSphereAreaFill(q, area),
      );
      expect(current()).toBeNull();
    };
    castArea(a, cloud);
    end();
    if (withSphere) castArea(b, sphere);
    end();
    if (ready) {
      act(
        offered(
          (s) =>
            s.tag === "actionSpell" &&
            s.actorId === c &&
            s.mode.tag === "ready" &&
            s.mode.trigger === "saveFailed",
        ),
      );
      expect(current()).toBeNull();
      expect(session.state.readiedSpells.has(c)).toBe(true);
    }
    end();
    const setup = structuredClone(session.state);
    const cloudEffect = effects(a)[0],
      sphereEffect = effects(b)[0];
    expect(cloudEffect).toMatchObject({ areaId: cloud, sourceCombatantId: a });
    if (withSphere)
      expect(sphereEffect).toMatchObject({
        areaId: sphere,
        sourceCombatantId: b,
      });
    expect(expendedSlotsForSpellLevel(session.state, a, 5)).toBe(1);
    expect(expendedSlotsForSpellLevel(session.state, b, 2)).toBe(
      withSphere ? 1 : 0,
    );
    if (withSphere)
      act(
        offered(
          (s) =>
            s.tag === "runtimeCommand" &&
            s.command === "movableZoneSave" &&
            s.actorId === d &&
            s.areaId === sphere &&
            s.effectRef === sphereEffect!.effectRef &&
            s.trigger === "endsTurnWithinFiveFeetOfSphere",
        ),
      );
    else end();
    let lastSave: "sphere" | "cloud" | null = null;
    let rayUsed = false,
      rayTarget: typeof a | null = null;
    let damage: {
      source: "sphere" | "cloud" | "ray";
      target: typeof a;
    } | null = null;
    for (let step = 0; current() !== null && step < 64; step++) {
      const pending = current();
      if (pending?.kind === "interruptDecision") {
        windows++;
        expect(pending.trigger).toBe("saveFailed");
        expect(pending.decisionHole.eligibleResponders).toEqual([c]);
        const choice = pending.choices.find(
          (x) =>
            x.kind === "nestedProcedure" &&
            x.subject.command === "releaseReadiedSpell" &&
            x.subject.readiedSpellCasterId === c,
        );
        if (
          !choice ||
          choice.kind !== "nestedProcedure" ||
          choice.subject.command !== "releaseReadiedSpell"
        )
          throw new Error("Expected Ready owner's offered release");
        expect(choice.subject.procedureRef).toBe(
          setup.readiedSpells.get(c)!.procedureRef,
        );
        const take = !rayUsed && profile.ray === lastSave;
        choices.push({
          lastSave,
          take,
          subject: choice.subject,
          decision: pending.decisionHole,
        });
        if (take) {
          rayUsed = true;
          rayTarget = lastSave === "sphere" ? b : a;
        }
        submit({
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            pending.decisionHole,
            take
              ? {
                  kind: "resolve",
                  responderId: c,
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: choice.subject.procedureRef,
                    fills: [],
                  },
                }
              : { kind: "decline", responderId: c },
          ),
        });
        continue;
      }
      const q = hole();
      questions.push(structuredClone(q));
      write();
      if (q.kind === "startTurnOccurrenceOrder") {
        const [first, second, ...rest] = q.occurrences;
        answer({
          kind: q.kind,
          holeId: q.holeId,
          value: {
            occurrenceIds: [
              first.occurrenceId,
              second.occurrenceId,
              ...rest.map((x) => x.occurrenceId),
            ],
          },
        });
      } else if (q.kind === "persistentAreaSourceTurnTranslation") {
        expect(q).toMatchObject({
          sourceCombatantId: a,
          effectRef: cloudEffect!.effectRef,
          areaId: cloud,
          distanceFeet: 10,
          directionRequirement: "awayFromSource",
        });
        answer({
          kind: q.kind,
          holeId: q.holeId,
          value: { affectedCombatantIdsInResolutionOrder: profile.targets },
        });
      } else if (q.kind === "savingThrowOutcome") {
        if ("movableZone" in q) {
          expect(q.movableZone).toMatchObject({
            sourceCombatantId: b,
            effectRef: sphereEffect!.effectRef,
            areaId: sphere,
            targetId: d,
          });
          lastSave = "sphere";
          answer(singleTargetSavingThrowOutcomeFill(q, d, false));
        } else if ("persistentAreaSaveDamage" in q) {
          expect(q.persistentAreaSaveDamage).toMatchObject({
            sourceCombatantId: a,
            effectRef: cloudEffect!.effectRef,
            areaId: cloud,
          });
          expect(profile.targets).toContain(
            q.persistentAreaSaveDamage.targetId,
          );
          lastSave = "cloud";
          answer(
            singleTargetSavingThrowOutcomeFill(
              q,
              q.persistentAreaSaveDamage.targetId,
              false,
            ),
          );
        } else throw new Error("Unexpected save source");
      } else if (q.kind === "targetChoice") {
        if (!rayTarget)
          throw new Error("Ray target not selected from accepted response");
        expect(q.spellTargetSpatialFactRequest?.casterId).toBe(c);
        answer(targetFill(q, rayTarget));
      } else if (q.kind === "attackRoll") {
        answer(
          attackRollFill(q, {
            naturalD20: 15,
            total: 15 + Number(q.attackBonus),
          }),
        );
      } else if (q.kind === "rolledDice") {
        if ("movableZone" in q) {
          damage = { source: "sphere", target: d };
          answer(damageRollFillWithGroups(q, [[1, 1]]));
        } else if ("persistentAreaSaveDamage" in q) {
          damage = {
            source: "cloud",
            target: q.persistentAreaSaveDamage.targetId,
          };
          answer(damageRollFillWithGroups(q, [[1, 1, 1, 1, 1]]));
        } else {
          if (!rayTarget) throw new Error("Unexpected unbound damage");
          damage = { source: "ray", target: rayTarget };
          answer(damageRollFillWithGroups(q, [[1]]));
        }
      } else if (q.kind === "concentrationSavingThrow") {
        expect(Number(q.dc)).toBe(10);
        if (!damage || q.combatantId !== damage.target)
          throw new Error(
            "Concentration owner does not match actual preceding damage",
          );
        if (damage.source === "ray") {
          expect(q.combatantId).toBe(profile.ray === "sphere" ? b : a);
          answer(concentrationSavingThrowFill(q, !profile.lose));
        } else if (q.combatantId === b) {
          expect(
            setup.combatants.get(b)!.concentration?.sourceProcedureRef,
          ).toBe(sphereEffect!.sourceProcedureRef);
          answer(concentrationSavingThrowFill(q, true));
        } else if (
          q.combatantId === c &&
          profile.id === "cloud-three-declined"
        ) {
          expect(session.state.readiedSpells.get(c)?.procedureRef).toBe(
            setup.readiedSpells.get(c)!.procedureRef,
          );
          answer(concentrationSavingThrowFill(q, true));
        } else throw new Error("Unexpected Concentration obligation");
      } else throw new Error(`Unexpected question ${q.kind}`);
    }
    rows.push({
      setup,
      choices,
      windows,
      final: structuredClone(session.state),
      transaction,
      pending: current(),
    });
    write();
    expect(current()).toBeNull();
    expect(transaction).toBeNull();
    expect(session.state.combatants.get(c)!.reactionAvailable).toBe(!rayUsed);
    expect(session.state.readiedSpells.has(c)).toBe(ready && !rayUsed);
    expect(expendedSlotsForSpellLevel(session.state, a, 5)).toBe(1);
    expect(expendedSlotsForSpellLevel(session.state, b, 2)).toBe(
      withSphere ? 1 : 0,
    );
    expect(effects(a).map((e) => e.effectRef)).toEqual(
      profile.ray === "cloud" && profile.lose ? [] : [cloudEffect!.effectRef],
    );
    expect(effects(b).map((e) => e.effectRef)).toEqual(
      !withSphere || (profile.ray === "sphere" && profile.lose)
        ? []
        : [sphereEffect!.effectRef],
    );
    const next = offered(
      (s) =>
        s.tag === "runtimeCommand" &&
        s.actorId === a &&
        s.command === "endTurn",
    );
    rows.push({ next });
    write();
    act(next);
    expect(current()).toBeNull();
    rows.push({
      recovered: structuredClone(session.state),
      next: offered(
        (s) =>
          s.tag === "runtimeCommand" &&
          s.actorId === b &&
          s.command === "endTurn",
      ),
    });
    write();
    expect.soft(windows).toBe(profile.windows);
    expect
      .soft(
        [a, b, c, d].map((id) => Number(session.state.combatants.get(id)!.hp)),
      )
      .toEqual(profile.hp);
  });
