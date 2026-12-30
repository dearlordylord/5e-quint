# Where does one application get its identity?

Three shapes were compared before implementation. They are type sketches. The [expected rows](expectations.md) judge them. All keep `applyDamage` free of any identity argument except the second, which shows the cost of adding one.

## A. The owner numbers the admission and keeps its answers (chosen)

```ts
type Battle = Readonly<{
  world: World; // before the waiting admission, if there is one
  settled: number; // admissions are numbered from 1 and settle in order
  waiting?: { answers: readonly unknown[] };
}>;
type Question = Readonly<{ admission: Admission; index: number; prompt: string }>;

admit(battle, procedure): Turn;
revisit(battle, admission, procedure): Turn; // settled: the procedure does not run
answer(battle, question, value, procedure): Turn; // another question's answer is refused
```

A finished admission never runs again. A waiting admission runs from the world it was admitted to, with the answers already accepted, up to its owed question. Each application happens once in that single run, so its place in the run is its identity. Two applications with equal labels and payloads are two places.

## B. The owner numbers each application and remembers which ones wrote

```ts
type Battle = Readonly<{
  world: World; // includes the waiting admission's writes
  applied: Readonly<Record<`${Admission}/${number}`, DamageResult>>;
}>;
```

On return the procedure runs against the world that already took the damage, and the owner answers known applications from the record. The first read then sees 18 HP where the original saw 22. A Shield that spent its slot before the pause would not be offered again, so later answers would meet different questions. Fixing that requires recording every read and every other change. The record is also the applied-marker ledger that the admission question rules out.

## C. The owner hands the procedure a one-use permit

```ts
type Permit = { readonly [once]: true };
type AdmittedRule = (permit: Permit) => Procedure<void>;
applyDamage(permit, { source, target, amount }): Procedure<DamageResult>;
```

This also separates equal payloads. Every rule must accept, forward and avoid reusing permits. A parent with two applications needs two. A response such as Hellish Rebuke needs one that nobody had when the attack was admitted. The permit must also be rebuilt after a save. The author would be handling recovery.

## Choice

A. It is the only one of the three where the author has nothing to name, forward or forge, and where a pause inside a response needs no special case. It removes the label check from Core and adds no check in its place. The save grows by one number and the accepted answers.

The cost is that restoring a waiting admission executes its rules again on a discarded copy of the world. A rule that acts outside the fixture world would act again. The caller must also supply the same procedure, since a fixture procedure is a function and cannot be saved.
