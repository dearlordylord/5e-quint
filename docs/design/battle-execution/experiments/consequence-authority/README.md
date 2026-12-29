# Who owns an application and its responses?

This experiment separates applying a consequence from deciding how its caller
continues. It starts at `ea29fa23bcd81d458bb2ac9eedd70aca5f4d467a`. The
[frozen composition series](../composition-series/README.md#which-rule-did-each-control-reach)
found three separate problems. An observer attached to a weapon hit missed
Hellish Rebuke. Spike Growth returned only HP lost. Replaying the same Spark
under a new author ID took another 4 HP.

## What changes within the trial?

[The experiment](trial.ts) uses the existing ordered hit, die cost and
damage calculation. The fixture host binds a damage call to an occurrence,
source and target. A rule receives the bound call and supplies damage facts.
A display name and any extra fields in the proposal cannot mint an
occurrence or assert a hit. The hit-specific call receives the actual hit
from the ordered hit procedure. Both calls return the source, target,
damage amount and actual HP lost. Only the hit-specific result carries a hit.

The local caller chooses its response procedures. It applies the consequence,
runs work already owed by the caller, then runs the selected responses on
the result before returning. A completed application bypasses those responses
on repeat. The [response runner](consequences.ts) does not depend on damage
fields. Damage alone calculates and distinguishes amount, HP lost and
death. The fixture uses the existing HP loss record to recognize a repeat.
An already-applied call returns no new result. It does not regenerate a
receipt from a new proposal.

Creature IDs are still the ordered-hit fixture's string keys. A bound call
rejects a proposal with different participants, and the shared damage
procedure rejects a negative or invalid HP amount before applying it.

| Scenario                                                                                                                                        | Observation                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A weapon hits the Wizard at 22 HP. The Wizard accepts Hellish Rebuke and the attacker succeeds on the save.                                     | The observer receives the weapon hit and the 10 Fire retaliation. It sees 18 HP on the Wizard and 12 HP on the striker. The retaliation has no hit. The Wizard expends its Reaction and slot.                                                                                         |
| Trip takes one of the three Sneak Attack dice. The target fails Trip and an ally releases Ray.                                                  | The weapon and Sneak Attack remove 12 HP before the Trip save is asked. The failed save leaves the target Prone. Ray removes 4 HP before the original attack reaches the damage observer and offers Hellish Rebuke. Accepted Rebuke removes 5 HP. The three losses are recorded once. |
| The fixture supplies one measured 5-foot segment of Spike Growth at a target with 3 HP. The roll is 2 and 2.                                    | The caller and observer receive the ally as source, the target, 4 damage and 3 HP lost. The target reaches 0 HP. The result has no hit.                                                                                                                                               |
| Spark applies 4 damage and the fixture serializes its world. The same host binding is reopened with a renamed proposal. A distinct Ray follows. | HP runs 22, 18, 18, 14. The renamed Spark neither mutates HP nor invokes the observer. The Ray deals the same amount between the same two creatures and still reaches the observer.                                                                                                   |

Hellish Rebuke responds to damage from a visible creature in range. It
does not require an attack hit. Trip spends a die before the roll and asks a
Dexterity save once the attack's damage has been dealt. Spike Growth deals
2d4 for each 5 feet traveled. This experiment supplies sight, range,
eligibility and the measured movement segment. [Hellish Rebuke](../../../../../.references/srd-5.2.1/spells.md#L3129) · [Cunning Strike and Trip](../../../../../.references/srd-5.2.1/classes.md#L7073) · [Spike Growth](../../../../../.references/srd-5.2.1/spells.md#L5145)

The Spike rule needs its own die roll, facts about movement and a bound
damage call. The observer receives the same result for Spike, a weapon and
Rebuke. A new response procedure can be passed at the local call without
adding a case to attack or HP calculation. This is a TypeScript fixture
extension. It leaves Surface authoring and Runtime discovery open.

## Where does Runtime admission stop?

[Operation admission](../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L2424)
checks that the submitted operation can address the current transaction
layer. Its successful value is that operation. The transaction
[replays accepted fills and newly submitted fills](../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L3885)
under the owned subject. [Pending replay](../../../../../packages/battle-runtime/src/battle-runtime-transaction.ts#L2957)
remembers input operations when a new pending transaction is created. That
history can reconstruct the call, but the admission result grants no
particular internal consequence. A roll or save can lead to several
applications, or to none.

The first gap is at the handoff from the concrete admitted call and validated
answer to the internal application. For example, the native
[movement damage request](../../../../../packages/battle-runtime/src/battle-reducer/movement-procedures.ts#L1197)
identifies a target, effect, source procedure and distance. The question
key repeats for the same target, effect and distance. That is appropriate
for reopening the question in its context. Using that key alone for
settlement would also merge separate legal passages through the same effect.
The native [after-damage event](../../../../../packages/battle-runtime/src/battle-state-execution.ts#L1465)
carries source, target and damage amount for a response window. It does not
provide an application permit or actual HP loss. Neither the question key nor
the event is a substitute for the admitted internal execution occurrence.

The smallest next boundary to try is inside the existing Runtime owner. When
a selected procedure reaches a validated application, let the owner supply a
binding for that specific action, child call and consequence. The binding
must authorize the proposed operation and its subject or recipients before
writing. A retry must resolve the same binding, and a later legal application
with equal inputs must resolve another. Keep any needed occurrence or
derivation in Runtime's owned continuation and publish the committed change
once through the same owner. If a local response can pause, recovery must
distinguish application still due, response still due and both finished.
This is a contract for any consequence. The receipt and calculation belong
to the operation being applied.

The trial's host reopens Spark with the same string by construction. The
saved fixture world records HP and loss but does not establish where
that binding came from. The old fixture entry can still apply caller-named
damage directly. The experiment does not establish Runtime admission,
exclusive publication, or recovery halfway through responses. It does not
establish a sandbox for TypeScript rule authors.

## What would catch the wrong implementation?

From the repository root with Node 22 and workspace dependencies:

```sh
experiment=docs/design/battle-execution/experiments/consequence-authority
pnpm exec tsx "$experiment/trial.ts"
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --module NodeNext --moduleResolution NodeNext "$experiment/"*.ts
```

Remove the response list from the non-hit call. The first observed difference
is a missing 10-damage receipt after Rebuke. Put the attack's response list
before its already-owed work. The first wrong question is Hellish Rebuke
in place of Trip's Dexterity save, and the trial stops before feeding its
answer. Reopen Spark with a fresh admission named by the proposed display
label. The renamed replay first diverges at 14 HP instead of 18. These
controls change copies of the experiment. The frozen series continues to
reproduce the original failures on its direct entry.
