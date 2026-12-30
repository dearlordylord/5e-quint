import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { Result } from "effect";
import { statBlockProcedurePresentationsForActor } from "../../../packages/battle-runtime/src/stat-block-presentation.ts";
import { hasCondition } from "../../../packages/shared-algebras/src/conditions-algebra.ts";
import { combatantConditions } from "../../../packages/battle-runtime/src/battle-reducer/combatant-conditions.ts";
import {
  d20Roll,
  movementFeet,
  proficiencyBonus,
} from "../../../packages/shared/src/types.ts";
import { settleBattleRuntimeTransaction } from "../../../packages/battle-runtime/src/battle-runtime-transaction.ts";
import {
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleSubject,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  attackDamageDispositionFill,
  attackRollFill,
  damageRollFillWithGroups,
  expendedSlotsForSpellLevel,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  testMovementPath,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import { spellBattle } from "../../../packages/battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  summonedCreaturePlacementFill,
} from "../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId as rider,
  spellTargetId as foe,
  spellRecord,
} from "../../../packages/battle-runtime/src/unit-profile-admission.test-support.ts";
import {
  catalogStatBlock,
  longCastingAct,
} from "../../../packages/battle-runtime/src/animate-dead.test-support.ts";
import { combatantId } from "../../../packages/battle-runtime/src/identity.ts";
import { currentActorId } from "../../../packages/battle-runtime/src/battle-reducer/creature-state-leaves.ts";
const mount = combatantId("mounted-interruption-steed");
type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Result = ReturnType<typeof settleBattleRuntimeTransaction>;
type Frontier = Extract<
  Result,
  { tag: "needsHoles" }
>["resolution"]["envelope"]["frontier"];
const serialize = (_key: string, value: unknown) =>
  value instanceof Map
    ? { map: [...value] }
    : value instanceof Set
      ? { set: [...value] }
      : value;
for (const id of ["find-lethal", "phantom-lethal", "find-declined"] as const)
  test(id, () => {
    const phantom = id === "phantom-lethal",
      spellId = phantom ? "phantom_steed" : "find_steed",
      level = phantom ? 3 : 2;
    let session = spellBattle({
      casterClassLevels: [
        { className: phantom ? "wizard" : "paladin", level: 5 },
      ],
      casterSpellcastingSourceClassName: phantom ? "wizard" : "paladin",
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel: level, count: 1 }],
      casterSummonableStatBlocks: [catalogStatBlock("stat_block_riding_horse")],
      targetStatBlock: catalogStatBlock("stat_block_fire_giant"),
      casterProficiencyBonus: proficiencyBonus(3),
      casterHp: 100,
      casterMaxHp: 100,
    });
    let transaction: Input["transaction"] = null,
      frontier: Frontier | null = null;
    const rows: unknown[] = [],
      observations: Record<string, unknown> = {};
    const output = path.join(process.env.START_TURN_EVIDENCE!, `${id}.json`);
    const write = () =>
      fs.writeFileSync(
        output,
        JSON.stringify(
          {
            id,
            spellId,
            level,
            roles: { rider, caster: rider, mount, foe },
            observations,
            rows,
          },
          serialize,
          2,
        ) + "\n",
      );
    const submit = (operation: Input["operation"], refused = false) => {
      const before = structuredClone({ state: session.state, transaction });
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      rows.push({ operation, before, result: structuredClone(result) });
      write();
      if (refused) {
        expect(result.tag).toBe("invalid");
        if (result.tag !== "invalid") throw new Error("Expected refusal");
        expect(result.resolution.session.state).toEqual(before.state);
        expect(result.transaction).toEqual(before.transaction);
        return;
      }
      if (result.tag === "invalid")
        throw new Error(`Runtime refused: ${result.resolution.message}`);
      if (result.tag === "defect")
        throw new Error(`Runtime defect: ${JSON.stringify(result.issue)}`);
      session = result.resolution.session;
      transaction = result.tag === "needsHoles" ? result.transaction : null;
      frontier =
        result.tag === "needsHoles"
          ? result.resolution.envelope.frontier
          : null;
    };
    const offered = (p: (s: BattleSubject) => boolean) => {
      const a = discoverBattleActs(session).find(({ subject }) => p(subject));
      if (!a) throw new Error("Expected actual offered subject");
      return a.subject;
    };
    const act = (subject: BattleSubject) =>
      submit({ kind: "ordinarySubject", subject, fills: [] });
    const command = (name: string) =>
      act(offered((s) => s.tag === "runtimeCommand" && s.command === name));
    const pending = (): Frontier | null => frontier;
    const hole = (): BattleHole => {
      const f = pending();
      if (f?.kind !== "holes" || !f.holes[0])
        throw new Error("Expected actual question");
      return f.holes[0];
    };
    const answer = (fill: BattleFill) => {
      const f = pending();
      if (f?.kind !== "holes") throw new Error("Expected ordinary question");
      submit({
        kind: "ordinarySubject",
        subject: f.replaySubject,
        fills: [fill],
      });
    };
    const end = () => command("endTurn");
    const nextRiderTurn = () => {
      for (let n = 0; n < 4; n++) {
        end();
        if (currentActorId(session.state) === rider) return;
      }
      throw new Error("Caster did not get next turn");
    };
    const pay = () => expendedSlotsForSpellLevel(session.state, rider, level);
    try {
      expect(pay()).toBe(0);
      if (phantom)
        for (let n = 0; n < 10; n++) {
          if (n) nextRiderTurn();
          const cast = longCastingAct(
            session,
            n ? "continueSpellCasting" : "startSpellCasting",
            level,
            spellId,
          );
          if (!cast) throw new Error("Expected actual long casting command");
          act(cast.subject);
          if (pending()) {
            const q = hole();
            expect(q.kind).toBe("targetSpatialFacts");
            answer({
              kind: "targetSpatialFacts",
              holeId: q.holeId,
              spatialFacts: [],
            });
          }
          expect(pending()).toBeNull();
        }
      const castSubject = spellAct({
        session,
        spellId,
        slotLevel: level,
      }).subject;
      observations.castSubject = castSubject;
      act(castSubject);
      const placement = hole();
      if (placement.kind !== "summonedCreaturePlacement")
        throw new Error("Expected placement");
      answer(
        summonedCreaturePlacementFill(placement, {
          combatantId: mount,
          ...(phantom ? { initiativeD20: d20Roll(10) } : {}),
        }),
      );
      expect(pending()).toBeNull();
      expect(pay()).toBe(1);
      const fresh = structuredClone(session.state.combatants.get(mount)!);
      expect(fresh.hp).toBe(phantom ? 13 : 25);
      expect(fresh.summoning?.summonerId).toBe(rider);
      expect(fresh.summoning?.sourceProcedureRef).toBe(
        castSubject.procedureRef,
      );
      observations.fresh = fresh;
      command("mountCreature");
      const reach = hole();
      if (!("mountReachRequest" in reach))
        throw new Error("Expected mount reach question");
      answer({
        kind: "targetSpatialFacts",
        holeId: reach.holeId,
        spatialFacts: [reach.mountReachRequest],
      });
      expect(pending()).toBeNull();
      expect(session.state.combatants.get(rider)?.riding?.mountId).toBe(mount);
      const riderBefore = structuredClone(session.state.combatants.get(rider)!),
        mountBefore = structuredClone(session.state.combatants.get(mount)!),
        resourcesBefore = structuredClone(session.state.currentTurnResources);
      expect(riderBefore.movementSpentFeet).toBe(15);
      expect(mountBefore.movementSpentFeet).toBe(0);
      observations.beforeDeparture = {
        rider: riderBefore,
        mount: mountBefore,
        resources: resourcesBefore,
      };
      const presentations = statBlockProcedurePresentationsForActor(
        session.state,
        session.context,
        foe,
      );
      if (presentations === null)
        throw new Error("Expected actual giant presentation");
      const flameSword = Result.getOrThrow(presentations).find(
        (p) => p.kind === "attack" && p.name === "Flame Sword",
      );
      if (!flameSword) throw new Error("Expected actual Flame Sword procedure");
      observations.attackPresentation = flameSword;
      command("moveMount");
      const move = hole();
      if (move.kind !== "movement") throw new Error("Expected movement");
      answer(
        movementFill(move, {
          path: testMovementPath({ distanceFeet: 10, activity: "ordinary" }),
          provokedOpportunityAttacks: [
            {
              reactorId: foe,
              distanceFeet: movementFeet(10),
            },
          ],
        }),
      );
      const window = pending();
      if (window?.kind !== "interruptDecision")
        throw new Error("Expected actual OA window");
      observations.window = structuredClone(window);
      const choice = window.choices.find(
        (c) =>
          c.kind === "nestedProcedure" &&
          c.subject.command === "opportunityAttack" &&
          c.subject.procedureRef === flameSword.procedureRef &&
          battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
            c.subject,
            "rolled",
          ),
      );
      if (
        !choice ||
        choice.kind !== "nestedProcedure" ||
        choice.subject.command !== "opportunityAttack"
      )
        throw new Error("Expected actual OA choice");
      expect(choice.subject.actorId).toBe(rider);
      expect(choice.subject.reactorId).toBe(foe);
      expect(choice.subject.targetId).toBe(mount);
      expect(choice.subject.procedureRef).toBe(flameSword.procedureRef);
      expect(session.state.combatants.get(foe)?.reactionAvailable).toBe(true);
      if (id !== "find-declined")
        submit(
          {
            kind: "interruptDecision",
            fill: interruptDecisionFill(window.decisionHole, {
              kind: "resolve",
              responderId: rider,
              choice: opportunityAttackProcedureSelectionForTest(choice),
            }),
          },
          true,
        );
      submit({
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          window.decisionHole,
          id === "find-declined"
            ? { kind: "decline", responderId: foe }
            : {
                kind: "resolve",
                responderId: foe,
                choice: opportunityAttackProcedureSelectionForTest(choice),
              },
        ),
      });
      if (id !== "find-declined") {
        const roll = hole();
        if (roll.kind !== "attackRoll")
          throw new Error("Expected actual OA roll");
        expect(roll.attackBonus).toBe(11);
        answer(
          attackRollFill(roll, {
            total: 26,
            naturalD20: 15,
            ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
          }),
        );
        const dice = hole();
        if (dice.kind !== "rolledDice")
          throw new Error("Expected actual damage dice");
        observations.damageQuestion = dice;
        answer(
          damageRollFillWithGroups(dice, [
            [6, 6, 6, 6],
            [6, 6, 6],
          ]),
        );
      }
      if (id !== "find-declined") {
        const disposition = hole();
        if (disposition.kind !== "attackDamageDisposition")
          throw new Error("Expected actual damage disposition");
        expect(disposition.attackerId).toBe(foe);
        expect(disposition.targetId).toBe(mount);
        answer(
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        );
      }
      observations.afterInterruption = structuredClone({
        state: session.state,
        transaction,
        frontier,
      });
      write();
      expect(pending()).toBeNull();
      expect(pay()).toBe(1);
      expect(session.state.combatants.get(rider)?.hp).toBe(100);
      expect(
        hasCondition(
          combatantConditions(
            session.state,
            session.state.combatants.get(rider)!,
          ),
          "prone",
        ),
      ).toBe(false);
      expect(session.state.combatants.get(rider)?.movementSpentFeet).toBe(
        riderBefore.movementSpentFeet,
      );
      expect(session.state.combatants.get(rider)?.reactionAvailable).toBe(
        riderBefore.reactionAvailable,
      );
      expect(session.state.combatants.get(foe)?.reactionAvailable).toBe(
        id === "find-declined",
      );
      if (id === "find-declined") {
        expect(session.state.combatants.get(mount)?.hp).toBe(25);
        expect(session.state.combatants.get(mount)?.movementSpentFeet).toBe(
          Number(mountBefore.movementSpentFeet) + 10,
        );
        expect(session.state.combatants.get(rider)?.riding?.mountId).toBe(
          mount,
        );
        command("dismount");
        expect(pending()).toBeNull();
        expect(session.state.combatants.get(rider)?.movementSpentFeet).toBe(30);
        expect(session.state.combatants.get(rider)?.riding).toBeUndefined();
        observations.recovery = structuredClone({
          state: session.state,
          transaction,
          frontier,
        });
      } else if (!phantom) {
        expect(session.state.combatants.has(mount)).toBe(false);
        expect(session.state.combatants.get(rider)?.riding).toBeUndefined();
        command("move");
        const recoveryMove = hole();
        if (recoveryMove.kind !== "movement")
          throw new Error("Expected rider movement");
        answer(
          movementFill(recoveryMove, {
            path: testMovementPath({ distanceFeet: 5, activity: "ordinary" }),
            provokedOpportunityAttacks: [],
          }),
        );
        expect(pending()).toBeNull();
        expect(session.state.combatants.get(rider)?.movementSpentFeet).toBe(20);
        observations.recovery = structuredClone({
          state: session.state,
          transaction,
          frontier,
        });
      } else {
        const dead = session.state.combatants.get(mount)!;
        expect(dead.hp).toBe(0);
        expect(dead.movementSpentFeet).toBe(mountBefore.movementSpentFeet);
        expect(dead.summoning?.fading?.goneInRound).toBe(
          Number(session.state.initiative.round) + 10,
        );
        expect(session.state.combatants.get(rider)?.riding?.mountId).toBe(
          mount,
        );
        expect(
          discoverBattleActs(session).some(
            ({ subject: s }) =>
              s.tag === "runtimeCommand" && s.command === "moveMount",
          ),
        ).toBe(false);
        offered((s) => s.tag === "runtimeCommand" && s.command === "dismount");
        const goneInRound = dead.summoning!.fading!.goneInRound,
          from = rows.length;
        for (let n = 0; n < 35 && session.state.combatants.has(mount); n++)
          end();
        observations.lifecycle = {
          operations: rows.length - from,
          goneInRound,
          state: structuredClone(session.state),
          transaction,
          frontier,
        };
        expect(session.state.initiative.round).toBe(goneInRound);
        expect(session.state.combatants.has(mount)).toBe(false);
        expect(session.state.combatants.get(rider)?.riding).toBeUndefined();
      }
      expect(pending()).toBeNull();
      expect(pay()).toBe(1);
      expect(
        hasCondition(
          combatantConditions(
            session.state,
            session.state.combatants.get(rider)!,
          ),
          "prone",
        ),
      ).toBe(false);
      observations.complete = true;
    } finally {
      write();
    }
  });
