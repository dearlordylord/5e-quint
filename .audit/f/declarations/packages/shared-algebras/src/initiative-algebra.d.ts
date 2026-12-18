import * as Option from "effect/Option";
import { Result } from "effect";
import type {
  Index,
  Initiative,
  ReadonlyNonEmptyArray,
  Round,
} from "@dnd/shared/types";
export type InitiativeStack<T> = {
  readonly round: Round;
  readonly alreadyActed: ReadonlyArray<InitiativeEntry<T>>;
  readonly stillToAct: ReadonlyNonEmptyArray<InitiativeEntry<T>>;
};
export declare const createInitiativeStack: <T>(
  order: ReadonlyNonEmptyArray<InitiativeEntry<T>>,
  round: Round,
) => InitiativeStack<T>;
export declare const nextInitiative: <T>(
  s0: InitiativeStack<T>,
) => InitiativeStack<T>;
export declare const currentActing: <T>(stack: InitiativeStack<T>) => T;
export declare const initiativeOrder: <T>(
  stack: InitiativeStack<T>,
) => ReadonlyArray<T>;
export declare const initiativeEntries: <T>(
  stack: InitiativeStack<T>,
) => ReadonlyArray<InitiativeEntry<T>>;
export declare const swapInitialInitiativeScores: <T>(
  stack: InitiativeStack<T>,
  left: T,
  right: T,
) => Option.Option<InitiativeStack<T>>;
export declare const insertAtOrderIndex: <T>(
  stack: InitiativeStack<T>,
  index: number,
  value: InitiativeEntry<T>,
) => InitiativeStack<T>;
export declare const removeFromInitiative: <T>(
  stack: InitiativeStack<T>,
  predicate: (value: T) => boolean,
) => Option.Option<InitiativeStack<T>>;
export type InitiativeEntry<T> = {
  readonly creature: T;
  readonly initiative: Initiative;
};
export declare const createScoredInitiativeStack: <T>(
  order: ReadonlyNonEmptyArray<InitiativeEntry<T>>,
  round: Round,
) => Result.Result<InitiativeStack<T>, string>;
export type InsertWithInitiativeResult<T> =
  | {
      readonly status: "ok";
      readonly stack: InitiativeStack<T>;
    }
  | {
      readonly status: "error";
      readonly reason: "decision_supplied_without_tie";
    }
  | {
      readonly status: "decide";
      readonly tie: ReadonlyNonEmptyArray<T>;
    };
export type InitiativeTieDecision<T> = readonly [
  ReadonlyNonEmptyArray<T>,
  Index,
];
export declare const insertByInitiative: <T>(
  stack: InitiativeStack<T>,
  creature: T,
  initiative: Initiative,
  decision?: InitiativeTieDecision<T>,
) => InsertWithInitiativeResult<T>;
