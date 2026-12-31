export type Cast = Readonly<{ actor: string; spell: "Orb" | "Shield" }>;
export type Payment = Readonly<{ cast: Cast }>;
export type Result = "Done" | "Retry";

export const orb: Cast = { actor: "wizard", spell: "Orb" };
export const shield: Cast = { actor: "wizard", spell: "Shield" };
export const otherShield: Cast = { actor: "other wizard", spell: "Shield" };

export class Ledger {
  private readonly open = new Map<Cast, Payment>();
  private readonly settled = new Set<Cast>();
  spent = 0;

  reserve(cast: Cast): Payment {
    if (this.open.has(cast) || this.settled.has(cast))
      throw new Error("cast already declared");
    const payment = { cast };
    this.open.set(cast, payment);
    return payment;
  }

  settle(cast: Cast, payment: Payment, spend: boolean): void {
    if (this.open.get(cast) !== payment)
      throw new Error("wrong or closed reservation");
    this.open.delete(cast);
    this.settled.add(cast);
    if (spend) this.spent++;
  }

  run(cast: Cast, payment: Payment, procedure: () => Result): Result {
    if (this.open.get(cast) !== payment)
      throw new Error("entry reservation mismatch");
    const spent = this.spent;
    const result = procedure();
    if (
      result === "Retry" &&
      (this.open.get(cast) !== payment || this.spent !== spent)
    ) {
      throw new Error("Retry changed payment");
    }
    if (result === "Done" && this.open.has(cast))
      throw new Error("unsettled payment");
    return result;
  }
}

export function spend(ledger: Ledger, cast: Cast, payment: Payment): void {
  ledger.settle(cast, payment, true);
}

export function release(ledger: Ledger, cast: Cast, payment: Payment): void {
  ledger.settle(cast, payment, false);
}

export class Hit {
  private ac = 14;
  private tasks: Array<() => void> = [];
  hp = 30;

  readAC(): number {
    return this.ac;
  }

  applyShield(): void {
    this.ac += 5;
  }

  damage(roll: number, ac: number): void {
    if (roll >= ac) this.hp -= 6;
  }

  withAC(callback: (read: () => number) => void): void {
    const ac = this.ac;
    let active = true;
    try {
      callback(() => {
        if (!active || this.ac !== ac) throw new Error("expired AC view");
        return ac;
      });
    } finally {
      active = false;
    }
  }

  defer(callback: () => void): void {
    this.tasks.push(callback);
  }

  flush(): void {
    for (const callback of this.tasks.splice(0)) callback();
  }
}

export function runNow(callback: () => void): void {
  callback();
}

export function sameStack(callback: () => void): void {
  callback();
}

export function readHistory(roll: number, priorAC: number) {
  return { roll, priorAC } as const;
}

export type Reaction = Readonly<{ owner: string }>;

export class ReactionWindow {
  readonly offered: Reaction = { owner: "defender" };
  used = false;

  run(reaction: Reaction, procedure: () => Result): Result {
    if (reaction !== this.offered || this.used)
      throw new Error("wrong or used Reaction");
    const result = procedure();
    if (result === "Done" && !this.used)
      throw new Error("Reaction was not spent");
    if (result === "Retry" && this.used)
      throw new Error("Retry spent Reaction");
    return result;
  }
}

export function spendReaction(
  window: ReactionWindow,
  reaction: Reaction,
): void {
  if (window.offered !== reaction || window.used)
    throw new Error("wrong or used Reaction");
  window.used = true;
}
