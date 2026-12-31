import { Hit, readHistory, runNow, sameStack } from "./domain.ts";

export function synchronous(hit: Hit, roll: number): void {
  hit.withAC((read) => runNow(() => hit.damage(roll, read())));
  hit.applyShield();
}

export function deferred(hit: Hit, roll: number): void {
  hit.withAC((read) => hit.defer(() => hit.damage(roll, read())));
  hit.applyShield();
}

export function otherSynchronousHelper(hit: Hit, roll: number): void {
  hit.withAC((read) => sameStack(() => hit.damage(roll, read())));
  hit.applyShield();
}

export function indirectDeferred(hit: Hit, roll: number): void {
  const defer = (callback: () => void) => hit.defer(callback);
  hit.withAC((read) => defer(() => hit.damage(roll, read())));
  hit.applyShield();
}

export function readAfterShield(hit: Hit, roll: number): void {
  const before = hit.readAC();
  if (roll < before) return;
  hit.applyShield();
  const after = hit.readAC();
  hit.damage(roll, after);
}

export function readBeforeShield(hit: Hit, roll: number): void {
  const before = hit.readAC();
  if (roll < before) return;
  hit.applyShield();
  hit.damage(roll, before);
}

export function copyBeforeShield(hit: Hit, roll: number): void {
  const before = hit.readAC();
  const copied = before + 0;
  hit.applyShield();
  hit.damage(roll, copied);
}

export function archiveHistory(
  hit: Hit,
  roll: number,
  record: (roll: number, ac: number) => void,
): void {
  const history = readHistory(roll, hit.readAC());
  hit.applyShield();
  hit.defer(() => record(history.roll, history.priorAC));
  hit.damage(roll, hit.readAC());
}

export function historyAsCurrent(
  hit: Hit,
  roll: number,
  record: (roll: number, ac: number) => void,
): void {
  const history = readHistory(roll, hit.readAC());
  hit.applyShield();
  hit.defer(() => record(history.roll, history.priorAC));
  hit.damage(history.roll, history.priorAC);
}
